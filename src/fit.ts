import { gradeFit, type Bucket, type Obj, type Req } from "./grader.ts";
import { prng, type Prng } from "./rand.ts";

export interface Fit {
  placements: Placement[];
  constructedWithCtx?: FitCtx;
  additionalConstructionInfo?: string;
}
/** The assignment of an object to a bucket. */
export interface Placement {
  bucketId: Bucket["id"];
  objId: Obj["id"];
}

/** mutable */
export interface FitTracker {
  bucketById: BucketWithTrackingById;
  objById: Record<Obj["id"], Obj>;
}
type BucketWithTrackingById = Record<Bucket["id"], BucketWithTracking>;
interface BucketWithTracking extends Bucket {
  objIds: Set<Obj["id"]>;
  fuzzyReqs: ReqWithTracking[];
}
interface ReqWithTracking extends Req {
  objIds: Set<Obj["id"]>;
}

type FitCtxGenetic = { strategy: "genetic"; prng: Prng };
export type FitCtx =
  | { strategy: "greedy_pick_first_bucket" }
  | { strategy: "greedy_pick_random_bucket"; prng: Prng }
  | FitCtxGenetic;

export function initializeFitTracker(buckets: Bucket[], objs: Obj[], fit?: Fit): FitTracker {
  const tracker: FitTracker = {
    bucketById: Object.fromEntries(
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
    ),
    objById: Object.fromEntries(objs.map((x) => [x.id, x])),
  };

  for (const p of fit?.placements ?? []) {
    const b = tracker.bucketById[p.bucketId];
    const o = tracker.objById[p.objId];

    // NOTE: There are two grading entrypoints: Fit and FitTracker.
    // FitTracker uses Sets interally, so it is trickier to find this situation without a 'runtime' check like this.
    if (b === undefined || o === undefined) {
      throw new Error(`Placement refers to unknown bucket or obj: (${p.bucketId}, ${p.objId})`);
    }
    insertObj(b, o);
  }

  return tracker;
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

function fillObjs(ctx: FitCtx, tracker: FitTracker) {
  for (const obj of Object.values(tracker.objById)) {
    const placements = validPlacements(tracker.bucketById, obj);
    if (isNonEmpty(placements)) {
      const { bucketId } = pickPlacement(ctx, placements);
      const bucket = tracker.bucketById[bucketId];

      // side-effects for bookkeeping
      insertObj(bucket, obj);
    }
  }
}

export function findFit(ctx: FitCtx, buckets: Bucket[], objs: Obj[]): Fit {
  const { strategy } = ctx;
  const isGreedy =
    strategy === "greedy_pick_first_bucket" || strategy === "greedy_pick_random_bucket";
  if (isGreedy) {
    // const bucketById = initializeFitBucketById(buckets);

    const tracker = initializeFitTracker(buckets, objs);
    fillObjs(ctx, tracker);

    const fit = convertToFit(ctx, tracker.bucketById);
    return fit;
  } else if (strategy === "genetic") {
    return findFitGenetic(ctx, buckets, objs);
  }

  throw new Error(`Unsupported fit strategy: ${strategy}`);
}

const [startGeneration, maxGenerationInclusive] = [1, 10];
const evictionRate = 0.2;
const familySize = 10;
function findFitGenetic(ctx: FitCtxGenetic, buckets: Bucket[], objs: Obj[]): Fit {
  // initialize a family
  const trackers: FitTracker[] = Array(familySize)
    .fill(null)
    .map((_) => {
      const t = initializeFitTracker(buckets, objs);
      fillObjs(ctx, t);
      return t;
    });

  for (let gen = startGeneration; gen <= maxGenerationInclusive; gen++) {
    // We could cull the worst-performing fits at the start of each generation.
    // This can help escape local minima.
    for (const [idx, tracker] of trackers.entries()) {
      if (gen > startGeneration) {
        mutate(ctx, tracker, gen);
      }

      const fit = convertToFit(ctx, tracker.bucketById);
      const g = gradeFit(buckets, objs, fit);
      // if (g.verdict === "incomplete") {
      //   console.log(`gen=${gen};i=${idx}: ${g.score}`);
      // }
      if (g.verdict === "complete") {
        // console.log(`found a complete fit gen=${gen};i=${idx}`);
        return {
          ...fit,
          additionalConstructionInfo: `Fit found at generation=${gen}; i=${idx}.`,
        };
      }
    }
  }

  throw new Error("Multiple generations not impelemented yet.");
}

// NOTE: if mutate instead returns a new FitTracker, the entire search can probably be side-effect free.
// There will be more array and set allocations; will need to check performance implications.
function mutate(
  ctx: FitCtxGenetic,
  tracker: FitTracker,
  // objs: Obj[],
  // bucketWithTrackingById: BucketWithTrackingById,
  generation: number,
): void {
  if (generation > maxGenerationInclusive) {
    return;
  }

  // evict
  for (const bucket of Object.values(tracker.bucketById)) {
    for (const objId of bucket.objIds) {
      const r = ctx.prng();
      if (r < evictionRate) {
        removeObj(bucket, tracker.objById[objId]);
      }
    }
  }

  // make new picks
  const usedObjIds = Object.values(tracker.bucketById)
    .map((bucket) => bucket.objIds)
    .reduce((acc, bucket) => {
      return acc.union(bucket);
    }, new Set<Obj["id"]>());
  const unusedObjs: Obj[] = Object.values(tracker.objById)
    .map((obj) => obj)
    .filter((x) => !usedObjIds.has(x.id));
  const shuffledUnused = shuffled(ctx.prng, unusedObjs);
  for (const obj of shuffledUnused) {
    const placements = validPlacements(tracker.bucketById, obj);
    if (isNonEmpty(placements)) {
      const { bucketId } = pickPlacement(ctx, placements);
      const bucket = tracker.bucketById[bucketId];

      // side-effects for bookkeeping
      insertObj(bucket, obj);
    }
  }

  return;
}

function validPlacements(bucketById: BucketWithTrackingById, obj: Obj): Placement[] {
  const objAttrs = new Set(obj.attrs);
  const allowedBuckets = Object.values(bucketById)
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

function convertToFit(ctx: FitCtx, bucketById: BucketWithTrackingById): Fit {
  const fit: Fit = {
    placements: Object.values(bucketById).flatMap((b) =>
      Array.from(b.objIds).map(
        (objId: Obj["id"]) =>
          ({
            bucketId: b.id,
            objId,
          }) satisfies Placement,
      ),
    ),
    constructedWithCtx: ctx,
  };
  return fit;
}

// https://en.wikipedia.org/wiki/Fisher%E2%80%93Yates_shuffle
function shuffled<T>(rng: Prng, original: T[]): T[] {
  const copy = [...original];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
