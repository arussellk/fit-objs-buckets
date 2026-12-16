import { initializeFitTracker, type Fit, type FitTracker, type Placement } from "./fit.ts";

export interface Bucket {
  id: `b${number}`;
  /** the number of objects we want assigned to this bucket */
  n: number;
  /** objects placed in this bucket must have the following attributes */
  attrs: Attr[];
  /** objects placed in this bucket should have the following attribute distribution, as close as possible */
  fuzzyReqs: Req[];
}
export interface Req {
  attr: Attr;
  min: number; // inclusive
  max: number; // inclusive
}

/**
 * Attributes that our Objs can have.
 * Closed set to simplify this example and delegate checks to the compiler.
 */
export type Attr = "red" | "green" | "blue" | "striped" | "spotted" | "small" | "medium" | "large";
export interface Obj {
  id: `o${number}`;
  attrs: Attr[];
}

export type ReportCard =
  | { verdict: "invalid"; errors: string[] } // the fit has serious problems; DO NOT USE THIS FIT
  | { verdict: "incomplete"; score: number; warnings: string[] } // the fit is incomplete
  | { verdict: "complete"; score: 1 }; // the fit has filled every bucket

export function gradeFitTracker(tracker: FitTracker): ReportCard {
  const placements: Placement[] = Object.values(tracker.bucketById).flatMap((bucket) =>
    Array.from(bucket.objIds).map(
      (objId) =>
        ({
          bucketId: bucket.id,
          objId,
        }) satisfies Placement,
    ),
  );

  // check for placements that refer to unknown buckets or unknown objects
  const knownBucketIds = new Set(Object.keys(tracker.bucketById));
  const knownObjIds = new Set(Object.keys(tracker.objById));
  const badRefs = placements.filter(
    (x) => !knownBucketIds.has(x.bucketId) || !knownObjIds.has(x.objId),
  );
  if (badRefs.length > 0) {
    return {
      verdict: "invalid",
      errors: badRefs.map(
        (x) => `Placement refers to unknown bucket or obj: (${x.bucketId}, ${x.objId})`,
      ),
    };
  }

  // check for objects that are placed more than once
  const reusedObjs = Object.entries(Object.groupBy(placements, (x) => x.objId)).filter(
    ([_id, objs]) => (objs ?? []).length > 1,
  );
  if (reusedObjs.length > 0) {
    return {
      verdict: "invalid",
      errors: reusedObjs.map(
        ([id, objs]) =>
          `Obj is placed more than once. ${id} is placed in ${objs?.map((x) => x.bucketId).join()}.`,
      ),
    };
  }

  // check for placements that violate absolute attribute requirements
  const placementsMissingRequiredAttr = placements.filter((x: Placement) => {
    const bucket = tracker.bucketById[x.bucketId];
    const obj = tracker.objById[x.objId];

    const objAttrs = new Set(obj.attrs);
    return !bucket.attrs.every((req) => objAttrs.has(req));
  });
  if (placementsMissingRequiredAttr.length > 0) {
    return {
      verdict: "invalid",
      errors: placementsMissingRequiredAttr.map(
        (x) => `Placement is missing at least one required attribute: (${x.bucketId}, ${x.objId})`,
      ),
    };
  }

  const bucketAndObjsInBuckets: {
    bucket: Bucket;
    objsInBucket: Obj[];
  }[] = Object.values(tracker.bucketById).map((bucket: Bucket) => {
    const objsInBucket: Obj[] = placements
      .filter((p: Placement) => p.bucketId === bucket.id)
      .map((p: Placement) => p.objId)
      .map((objId: Obj["id"]) => tracker.objById[objId]);

    return { bucket, objsInBucket };
  });

  // check for overfilled buckets
  const overfilledBuckets = bucketAndObjsInBuckets.filter(
    ({ bucket, objsInBucket }) => objsInBucket.length > bucket.n,
  );
  if (overfilledBuckets.length > 0) {
    return {
      verdict: "invalid",
      errors: overfilledBuckets.map(
        (x) =>
          `Bucket is overfilled: ${x.bucket.id} has ${x.objsInBucket.length} placements, should have max ${x.bucket.n}`,
      ),
    };
  }

  const gradedBuckets = bucketAndObjsInBuckets.map(({ bucket, objsInBucket }) => {
    const gradedReqs = bucket.fuzzyReqs.map((r: Req) => {
      const objsWithReq = objsInBucket.filter((x) => x.attrs.includes(r.attr));

      let reqMiss: number;
      let reqWarnings: string[];
      if (objsWithReq.length < r.min) {
        reqMiss = r.min - objsWithReq.length;
        reqWarnings = [`Bucket req '${r.attr}' is below desired range [${r.min}-${r.max}]`];
      } else if (objsWithReq.length > r.max) {
        reqMiss = objsWithReq.length - r.max;
        reqWarnings = [`Bucket req '${r.attr}' is above desired range [${r.min}-${r.max}]`];
      } else {
        reqMiss = 0;
        reqWarnings = [];
      }

      return {
        req: r,
        objsWithReq,
        reqMiss,
        reqWarnings,
      };
    });

    let bucketMiss: number;
    let bucketWarnings: string[];
    if (objsInBucket.length < bucket.n) {
      bucketMiss = bucket.n - objsInBucket.length;
      bucketWarnings = [
        `Bucket '${bucket.id}' is underfilled (have ${objsInBucket.length}, want ${bucket.n})`,
      ];
    } else if (objsInBucket.length > bucket.n) {
      throw new Error(`Overfilled bucket ${bucket.id} should have been checked earlier.`);
    } else {
      bucketMiss = 0;
      bucketWarnings = [];
    }

    return {
      bucket,
      bucketMiss,
      bucketWarnings,
      gradedReqs,
    };
  });

  const score = getScore(gradedBuckets);
  const warnings = gradedBuckets.flatMap((gb) => [
    ...gb.bucketWarnings,
    ...gb.gradedReqs.flatMap((gr) => gr.reqWarnings),
  ]);
  if (warnings.length > 0) {
    return {
      verdict: "incomplete",
      score,
      warnings,
    };
  }

  return {
    score: 1,
    verdict: "complete",
  };
}

export function gradeFit(buckets: Bucket[], objs: Obj[], fit: Fit): ReportCard {
  const tracker = initializeFitTracker(buckets, objs, fit);
  return gradeFitTracker(tracker);
}

interface GradedBucket {
  bucket: Pick<Bucket, "n">;
  bucketMiss: number;
  bucketWarnings: string[];
  gradedReqs: GradedReq[];
}
interface GradedReq {
  reqMiss: number;
  reqWarnings: string[];
}

function getScore(gradedBuckets: GradedBucket[]): number {
  const totalN = sum(gradedBuckets.map((gb) => gb.bucket.n));

  // Root Mean Square Error (RMSE)
  // - misses are proportional to their 'size'
  // - misses are squared to penalize concentrating misses in one location
  // - final unit is 'missed obj' instead of 'missed obj squared' to be more interpretable
  const bucketMiss = Math.sqrt(
    sum(gradedBuckets.map((gb) => (gb.bucket.n / totalN) * gb.bucketMiss ** 2)),
  );
  const reqMiss = Math.sqrt(
    sum(
      gradedBuckets.flatMap((gb) =>
        gb.gradedReqs.map((gr) => (1 / gb.gradedReqs.length) * gr.reqMiss ** 2),
      ),
    ),
  );

  // NOTE: it is not necessary to scale by this fit's N, but it makes the scores more comparable between fits.
  // NOTE: we can get a negative score because we include the sub-requirement misses.
  const loss = bucketMiss + reqMiss;
  return 1 - loss / totalN;
}
function sum(ns: number[]) {
  return ns.reduce((acc, n) => acc + n, 0);
}
