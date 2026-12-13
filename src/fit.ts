import type { Bucket, Obj, Req } from "./grader.ts";
import type { Prng } from "./rand.ts";

export interface Fit {
  placements: Placement[];
}
/** The assignment of an object to a bucket. */
export interface Placement {
  bucketId: Bucket["id"];
  objId: Obj["id"];
}

interface BucketWithTracking extends Bucket {
  objIds: Set<Obj["id"]>;
  fuzzyReqs: ReqWithTracking[];
}
interface ReqWithTracking extends Req {
  objIds: Set<Obj["id"]>;
}

export type FitCtx =
  | { strategy: "greedy_pick_first_bucket" }
  | { strategy: "greedy_pick_random_bucket"; prng: Prng }
  | { strategy: "genetic"; prng: Prng };

type BucketWithTrackingById = Record<Bucket["id"], BucketWithTracking>;
function initializeFitBucketById(buckets: Bucket[]): BucketWithTrackingById {
  return Object.fromEntries(
    buckets
      .map((b: Bucket) => ({
        ...b,
        objIds: new Set<Obj["id"]>(),
        fuzzyReqs: b.fuzzyReqs.map((r: Req) => ({
          ...r,
          objIds: new Set<Obj["id"]>(),
        })),
      }))
      .map((x) => [x.id, x]),
  );
}

// has side-effects
function insertObj(bucket: BucketWithTracking, obj: Obj) {
  bucket.objIds.add(obj.id);
  for (const attr of obj.attrs) {
    bucket.fuzzyReqs.find((x) => x.attr === attr)?.objIds.add(obj.id);
  }
}

// has side-effects
function removeObj(bucket: BucketWithTracking, obj: Obj) {
  bucket.objIds.delete(obj.id);
  for (const attr of obj.attrs) {
    bucket.fuzzyReqs.find((x) => x.attr === attr)?.objIds.delete(obj.id);
  }
}

export function findFit(ctx: FitCtx, buckets: Bucket[], objects: Obj[]): Fit {
  const bucketById = initializeFitBucketById(buckets);

  for (const obj of objects) {
    const placements = validPlacements(bucketById, obj);
    if (isNonEmpty(placements)) {
      const { bucketId } = pickPlacement(ctx, placements);
      const bucket = bucketById[bucketId];

      // side-effects for bookkeeping
      insertObj(bucket, obj);
    }
  }

  const fit = convertToFit(bucketById);
  return fit;
}

function validPlacements(bucketById: BucketWithTrackingById, obj: Obj): Placement[] {
  const objAttrs = new Set(obj.attrs);
  const allowedBuckets = Object.entries(bucketById)
    .map(([_id, b]) => b)
    .filter((b: Bucket) => b.attrs.every((x) => objAttrs.has(x)))
    .filter((b: BucketWithTracking) => b.objIds.size < b.n);

  const placements = allowedBuckets.map(
    (x) =>
      ({
        bucketId: x.id,
        objId: obj.id,
      }) satisfies Placement,
  );
  return placements;
}

/** greedy pick; only valid for certain strategies */
function pickPlacement(ctx: FitCtx, placements: [Placement, ...Placement[]]): Placement {
  const { strategy } = ctx;
  if (strategy === "greedy_pick_first_bucket") {
    return placements[0];
  } else if (strategy === "greedy_pick_random_bucket" || strategy === "genetic") {
    // Fit strategy and placement strategy are _separate_ but _related_ ideas.
    // Fit is the global logic, and a genetic fit strategy wants random placement
    // picks too.
    const r = ctx.prng();
    const idx = Math.floor(r * placements.length);
    return placements[idx];
  } else {
    const s: never = strategy;
    throw new Error(`Unknown strategy: ${strategy}`);
  }
}

function isNonEmpty<T>(l: T[]): l is [T, ...T[]] {
  return l.length > 0;
}

function convertToFit(bucketById: BucketWithTrackingById): Fit {
  const fit: Fit = {
    placements: Object.entries(bucketById).flatMap(([_id, b]) =>
      Array.from(b.objIds).map(
        (objId: Obj["id"]) =>
          ({
            bucketId: b.id,
            objId,
          }) satisfies Placement,
      ),
    ),
  };
  return fit;
}
