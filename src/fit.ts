import type { Bucket, Obj, Req } from "./grader.ts";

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

export function findFit(buckets: Bucket[], objects: Obj[]): Fit {
  const bucketById: Record<Bucket["id"], BucketWithTracking> = Object.fromEntries(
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

  for (const obj of objects) {
    const placements = validPlacements(bucketById, obj);
    if (placements.length > 0) {
      // TODO we can order valid placements in different ways to have different fill strategies
      const { objId, bucketId } = placements[0];
      const bucket = bucketById[bucketId];

      // side-effects for bookkeeping
      bucket.objIds.add(objId);
      for (const attr of obj.attrs) {
        bucket.fuzzyReqs.find((x) => x.attr === attr)?.objIds.add(objId);
      }
    }
  }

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

function validPlacements(
  bucketById: Record<Bucket["id"], BucketWithTracking>,
  obj: Obj,
): Placement[] {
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
