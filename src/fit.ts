import { gradeFit, type Bucket, type Obj, type Req } from "./grader.ts";
import { prng, type Prng } from "./rand.ts";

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

type FitCtxGenetic = { strategy: "genetic"; prng: Prng };
export type FitCtx =
  | { strategy: "greedy_pick_first_bucket" }
  | { strategy: "greedy_pick_random_bucket"; prng: Prng }
  | FitCtxGenetic;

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

// has side-effects
function fillObjs(ctx: FitCtx, bucketById: BucketWithTrackingById, objects: Obj[]) {
  for (const obj of objects) {
    const placements = validPlacements(bucketById, obj);
    if (isNonEmpty(placements)) {
      const { bucketId } = pickPlacement(ctx, placements);
      const bucket = bucketById[bucketId];

      // side-effects for bookkeeping
      insertObj(bucket, obj);
    }
  }
}

export function findFit(ctx: FitCtx, buckets: Bucket[], objects: Obj[]): Fit {
  const { strategy } = ctx;
  const isGreedy =
    strategy === "greedy_pick_first_bucket" || strategy === "greedy_pick_random_bucket";
  if (isGreedy) {
    const bucketById = initializeFitBucketById(buckets);

    fillObjs(ctx, bucketById, objects);

    const fit = convertToFit(bucketById);
    return fit;
  } else if (strategy === "genetic") {
    return findFitGenetic(ctx, { buckets, objs: objects });
  }

  throw new Error(`Unsupported fit strategy: ${strategy}`);
}

interface Problem {
  buckets: Bucket[];
  objs: Obj[];
}

const [startGeneration, maxGenerationInclusive] = [1, 10];
const evictionRate = 0.2;
const familySize = 10;
function findFitGenetic(ctx: FitCtxGenetic, p: Problem): Fit {
  // initialize a family
  const family: BucketWithTrackingById[] = Array(familySize)
    .fill(null)
    .map((_) => {
      const b = initializeFitBucketById(p.buckets);
      fillObjs(ctx, b, p.objs);
      return b;
    });

  for (let gen = startGeneration; gen <= maxGenerationInclusive; gen++) {
    // We could cull the worst-performing fits at the start of each generation.
    // This can help escape local minima.
    for (const [idx, bucketWithTrackingById] of family.entries()) {
      if (gen > startGeneration) {
        mutate(ctx, p, bucketWithTrackingById, gen);
      }

      const fit = convertToFit(bucketWithTrackingById);
      const g = gradeFit(p.buckets, p.objs, fit);
      if (g.verdict === "incomplete") {
        console.log(`gen=${gen};i=${idx}: ${g.score}`);
      }
      if (g.verdict === "complete") {
        console.log(`found a complete fit gen=${gen};i=${idx}`);
        return fit;
      }
    }
  }

  throw new Error("Multiple generations not impelemented yet.");
}
function mutate(
  ctx: FitCtxGenetic,
  p: Problem,
  bucketWithTrackingById: BucketWithTrackingById,
  generation: number,
): BucketWithTrackingById {
  if (generation > maxGenerationInclusive) {
    return bucketWithTrackingById;
  }

  // TODO problem statement could hold objById and bucketById
  const objById = Object.fromEntries(p.objs.map((x) => [x.id, x]));

  // evict
  for (const [id, bucket] of Object.entries(bucketWithTrackingById)) {
    for (const objId of bucket.objIds) {
      const r = ctx.prng();
      if (r < evictionRate) {
        removeObj(bucket, objById[objId]);
      }
    }
  }

  // make new picks
  const usedObjIds = Object.entries(bucketWithTrackingById)
    .map(([_, bucket]) => bucket.objIds)
    .reduce((acc, bucket) => {
      return acc.union(bucket);
    }, new Set<Obj["id"]>());
  const unusedObjs: Obj[] = p.objs.filter((x) => !usedObjIds.has(x.id));
  const shuffledUnused = shuffled(ctx.prng, unusedObjs);
  for (const obj of shuffledUnused) {
    const placements = validPlacements(bucketWithTrackingById, obj);
    if (isNonEmpty(placements)) {
      const { bucketId } = pickPlacement(ctx, placements);
      const bucket = bucketWithTrackingById[bucketId];

      // side-effects for bookkeeping
      insertObj(bucket, obj);
    }
  }

  return bucketWithTrackingById;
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

// https://en.wikipedia.org/wiki/Fisher%E2%80%93Yates_shuffle
function shuffled<T>(rng: Prng, original: T[]): T[] {
  const copy = [...original];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
