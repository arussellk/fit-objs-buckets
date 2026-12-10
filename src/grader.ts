interface Bucket {
  id: `b${number}`;
  /** objects placed in this bucket must have the following attributes */
  attrs: Attr[];
  fuzzyReqs: Req[];
}
interface Req {
  attr: Attr;
  min: number; // inclusive
  max: number; // inclusive
}

/**
 * Attributes that our Objs can have.
 * Closed set to simplify this example and delegate checks to the compiler.
 */
type Attr = "red" | "green" | "blue" | "striped" | "spotted" | "small" | "medium" | "large";
interface Obj {
  id: `o${number}`;
  attrs: Attr[];
}

interface Fit {
  placements: Placement[];
}
/** The assignment of an object to a bucket. */
interface Placement {
  bucketId: Bucket["id"];
  objId: Obj["id"];
}

export type ReportCard =
  | { verdict: "invalid"; errors: string[] } // the fit has serious problems; DO NOT USE THIS FIT
  | { verdict: "incomplete"; score: number } // the fit is incomplete
  | { verdict: "complete"; score: 1 }; // the fit has filled every bucket

export function gradeFit(buckets: Bucket[], objects: Obj[], fit: Fit): ReportCard {
  // check for placements that refer to unknown buckets or unknown objects
  const knownBuckets = new Set(buckets.map((x) => x.id));
  const knownObjs = new Set(objects.map((x) => x.id));
  const badRefs = fit.placements.filter(
    (x) => !knownBuckets.has(x.bucketId) || !knownObjs.has(x.objId),
  );
  if (badRefs.length > 0) {
    return {
      verdict: "invalid",
      errors: badRefs.map(
        (x) => `Placement refers to unknown bucket or obj: (${x.bucketId}, ${x.objId})`,
      ),
    };
  }

  // check for placements that violate absolute attribute requirements
  const bucketById = Object.fromEntries(buckets.map((x) => [x.id, x]));
  const objById = Object.fromEntries(objects.map((x) => [x.id, x]));
  const placementsMissingRequiredAttr = fit.placements.filter((x: Placement) => {
    const bucket = bucketById[x.bucketId];
    const obj = objById[x.objId];

    const requirements = new Set(bucket.attrs);
    const objAttrs = new Set(obj.attrs);
    return !objAttrs.isSubsetOf(requirements);
  });
  if (placementsMissingRequiredAttr.length > 0) {
    return {
      verdict: "invalid",
      errors: placementsMissingRequiredAttr.map(
        (x) => `Placement is missing at least one required attribute: (${x.bucketId}, ${x.objId})`,
      ),
    };
  }

  // TODO: define object+loss function

  return {
    score: 1,
    verdict: "complete",
  };
}
