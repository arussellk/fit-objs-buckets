import assert from "node:assert";
import { describe, it } from "node:test";

import { findFit, type Fit, type FitCtx } from "../fit.ts";
import { gradeFit, type Bucket, type ReportCard } from "../grader.ts";
import { prng } from "../rand.ts";
import { pool1 } from "./pool1.test.ts";

describe("fit comparison", () => {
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
  const objs = pool1;
  it("different strategies have different grades", () => {
    const ctxs: FitCtx[] = [
      {
        strategy: "greedy_pick_first_bucket",
      },
      {
        strategy: "greedy_pick_random_bucket",
        prng: prng(10),
      },
      {
        strategy: "genetic",
        prng: prng(10),
      },
    ];
    const fits: Fit[] = ctxs.map((ctx) => findFit(ctx, buckets, objs));
    const grades: ReportCard[] = fits.map((fit) => gradeFit(buckets, objs, fit));

    const [gradeFirst, gradeRand, gradeGenetic] = grades;

    assert(gradeFirst.verdict === "incomplete");
    assert(0.86 < gradeFirst.score && gradeFirst.score < 0.87);
    assert(gradeRand.verdict === "incomplete");
    assert(0.89 < gradeRand.score && gradeRand.score < 0.9);
    assert(gradeGenetic.verdict, "complete");
  });
});
