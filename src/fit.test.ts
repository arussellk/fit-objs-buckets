import assert from "node:assert";
import { describe, it } from "node:test";

import { findFit, type Fit, type FitCtx } from "./fit.ts";
import { makeBucket, makeObj, makePlacement } from "./grader.test.ts";
import type { Bucket, Obj } from "./grader.ts";
import { prng } from "./rand.ts";

describe("findFit", () => {
  it("runs", () => {
    const fit = findFit(makeCtx(), [], []);

    assert.deepEqual(fit, {
      placements: [],
    } satisfies Fit);
  });

  it("places a single obj", () => {
    const fit = findFit(makeCtx(), [makeBucket({ id: "b1", n: 1 })], [makeObj({ id: "o1" })]);

    assert.deepEqual(fit, {
      placements: [makePlacement("b1", "o1")],
    } satisfies Fit);
  });

  it("does not overfill", () => {
    const fit = findFit(
      makeCtx(),
      [makeBucket({ id: "b1", n: 1 })],
      [makeObj({ id: "o1" }), makeObj({ id: "o2" })],
    );

    assert.deepEqual(fit, {
      placements: [makePlacement("b1", "o1")],
    } satisfies Fit);
  });

  it("places objs in matching buckets", () => {
    const fit = findFit(
      makeCtx(),
      [
        makeBucket({ id: "b1", n: 4, attrs: ["blue"] }),
        makeBucket({ id: "b2", n: 4, attrs: ["striped"] }),
      ],
      [makeObj({ id: "o1", attrs: ["blue"] }), makeObj({ id: "o2" })],
    );

    assert.deepEqual(fit, {
      placements: [makePlacement("b1", "o1")],
    } satisfies Fit);
  });

  it("places objs randomly from ctx", () => {
    const buckets: Bucket[] = [
      makeBucket({ id: "b1", n: 4, attrs: ["blue"] }),
      makeBucket({ id: "b2", n: 4, attrs: ["striped"] }),
    ];
    const objs: Obj[] = [
      makeObj({ id: "o1", attrs: ["blue", "striped"] }),
      makeObj({ id: "o2", attrs: ["blue", "striped"] }),
    ];

    const ctx1: FitCtx = {
      strategy: "greedy_pick_random_bucket",
      prng: prng(5),
    };
    const ctx2: FitCtx = {
      strategy: "greedy_pick_random_bucket",
      prng: prng(6),
    };

    const fit1 = findFit(ctx1, buckets, objs);
    const fit2 = findFit(ctx2, buckets, objs);

    assert.deepEqual(fit1, {
      placements: [makePlacement("b2", "o1"), makePlacement("b2", "o2")],
    } satisfies Fit);
    assert.deepEqual(fit2, {
      placements: [makePlacement("b1", "o2"), makePlacement("b2", "o1")],
    } satisfies Fit);
  });
});

const makeCtx = (): FitCtx => ({
  strategy: "greedy_pick_first_bucket",
});
