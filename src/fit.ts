import type { Bucket, Obj } from "./grader.ts";

export interface Fit {
  placements: Placement[];
}
/** The assignment of an object to a bucket. */
export interface Placement {
  bucketId: Bucket["id"];
  objId: Obj["id"];
}
