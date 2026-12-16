import assert from "node:assert";
import { describe, it } from "node:test";

import type { Fit, Placement } from "./fit.ts";
import { gradeFit } from "./grader.ts";
import type { Bucket, Obj, ReportCard } from "./grader.ts";

describe("gradeFit", () => {
  it("runs", () => {
    gradeFit([], [], { placements: [] });
  });

  it("checks for unknown buckets,objs", () => {
    assert.throws(() => {
      gradeFit(
        [makeBucket({ id: "b1", n: 1 })],
        [makeObj({ id: "o1" })],
        makeFit({ placements: [makePlacement("b2", "o2")] }),
      );
    }, Error("Placement refers to unknown bucket or obj: (b2, o2)"));
  });

  it("checks for clearly invalid assignment", () => {
    const rc = gradeFit(
      [makeBucket({ id: "b1", n: 1, attrs: ["blue"] })],
      [
        makeObj({
          id: "o1",
          attrs: ["green"],
        }),
      ],
      makeFit({
        placements: [makePlacement("b1", "o1")],
      }),
    );

    assert.deepEqual(rc, {
      verdict: "invalid",
      errors: ["Placement is missing at least one required attribute: (b1, o1)"],
    } satisfies ReportCard);
  });

  it("checks for overfilled bucket", () => {
    const rc = gradeFit(
      [makeBucket({ id: "b1", n: 1 })],
      [makeObj({ id: "o1" }), makeObj({ id: "o2" })],
      makeFit({
        placements: [makePlacement("b1", "o1"), makePlacement("b1", "o2")],
      }),
    );

    assert.deepEqual(rc, {
      verdict: "invalid",
      errors: ["Bucket is overfilled: b1 has 2 placements, should have max 1"],
    } satisfies ReportCard);
  });

  it("checks for reused obj", () => {
    const rc = gradeFit(
      [makeBucket({ id: "b1" }), makeBucket({ id: "b2" })],
      [makeObj({ id: "o1" })],
      makeFit({
        placements: [makePlacement("b1", "o1"), makePlacement("b2", "o1")],
      }),
    );

    assert.deepEqual(rc, {
      verdict: "invalid",
      errors: ["Obj is placed more than once. o1 is placed in b1,b2."],
    } satisfies ReportCard);
  });

  it("tracks incomplete progress with warnings", () => {
    const rc = gradeFit(
      [
        makeBucket({
          id: "b1",
          n: 4,
          attrs: ["green"],
          fuzzyReqs: [
            {
              attr: "striped",
              min: 2,
              max: 3,
            },
          ],
        }),
      ],
      [makeObj({ id: "o1", attrs: ["green", "striped"] })],
      makeFit({ placements: [makePlacement("b1", "o1")] }),
    );

    assert.deepEqual(rc, {
      verdict: "incomplete",
      score: 0,
      warnings: [
        "Bucket 'b1' is underfilled (have 1, want 4)",
        "Bucket req 'striped' is below desired range [2-3]",
      ],
    } satisfies ReportCard);
  });
});

export const makeBucket = (b: Partial<Bucket>): Bucket => ({
  id: b.id ?? "b0",
  n: b.n ?? 0,
  attrs: b.attrs ?? [],
  fuzzyReqs: b.fuzzyReqs ?? [],
});
const makeFit = (f: Partial<Fit>): Fit => ({
  placements: f.placements ?? [],
  constructedWithCtx: f.constructedWithCtx ?? undefined,
});
export const makeObj = (o: Partial<Obj>): Obj => ({
  id: o.id ?? "o0",
  attrs: o.attrs ?? [],
});
export const makePlacement = (
  bucketId: Placement["bucketId"],
  objId: Placement["objId"],
): Placement => ({
  bucketId,
  objId,
});
