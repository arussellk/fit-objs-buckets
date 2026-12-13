import assert from "node:assert";
import { describe, it } from "node:test";

import { findFit, type FitCtx } from "../fit.ts";
import { gradeFit, type Bucket, type ReportCard } from "../grader.ts";
import { prng } from "../rand.ts";
import { pool1 } from "./pool1.test.ts";

describe("fit comparison", () => {
  const objs = pool1;
  it("different strategies have different grades", () => {
    const firstCtx: FitCtx = {
      strategy: "greedy_pick_first_bucket",
    };
    const randCtx: FitCtx = {
      strategy: "greedy_pick_random_bucket",
      prng: prng(10),
    };

    const buckets: Bucket[] = [
      {
        id: "b1",
        n: 35,
        attrs: ["blue"],
        fuzzyReqs: [],
      },
      {
        id: "b2",
        n: 35,
        attrs: ["blue", "striped"],
        fuzzyReqs: [],
      },
    ];

    const fitFirst = findFit(firstCtx, buckets, objs);
    const gradeFirst = gradeFit(buckets, objs, fitFirst);
    const fitRand = findFit(randCtx, buckets, objs);
    const gradeRand = gradeFit(buckets, objs, fitRand);

    assert(gradeFirst.verdict === "incomplete");
    assert(0.86 < gradeFirst.score && gradeFirst.score < 0.87);
    assert(gradeRand.verdict === "incomplete");
    assert(0.89 < gradeRand.score && gradeRand.score < 0.9);
  });
});
