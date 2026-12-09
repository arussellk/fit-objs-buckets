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

interface ReportCard {
  score: number;
  verdict:
    | "invalid" // the fit contains serious problems; DO NOT USE THIS FIT
    | "incomplete" // the fit is incomplete
    | "complete"; // the fit has filled each bucket
}

export function gradeFit(buckets: Bucket[], objects: Obj[], fit: Fit): ReportCard {
  // TODO: find any placements that refer to unknown buckets or unknown objects

  // TODO: find invalid assignments; exit if any

  // TODO: define object+loss function

  return {
    score: 1,
    verdict: "complete",
  };
}
