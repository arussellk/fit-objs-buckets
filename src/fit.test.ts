import assert from "node:assert";
import { describe, it } from "node:test";

import { findFit, type Fit } from "./fit.ts";
import { makeBucket, makeObj, makePlacement } from "./grader.test.ts";

describe("findFit", () => {
  it("runs", () => {
    const fit = findFit([], []);

    assert.deepEqual(fit, {
      placements: [],
    } satisfies Fit);
  });

  it("places a single obj", () => {
    const fit = findFit([makeBucket({ id: "b1", n: 1 })], [makeObj({ id: "o1" })]);

    assert.deepEqual(fit, {
      placements: [makePlacement("b1", "o1")],
    } satisfies Fit);
  });

  it("does not overfill", () => {
    const fit = findFit(
      [makeBucket({ id: "b1", n: 1 })],
      [makeObj({ id: "o1" }), makeObj({ id: "o2" })],
    );

    assert.deepEqual(fit, {
      placements: [makePlacement("b1", "o1")],
    } satisfies Fit);
  });

  it("places objs in matching buckets", () => {
    const fit = findFit(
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
});
