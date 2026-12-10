import assert from "node:assert";
import { describe, it } from "node:test";

import { gradeFit } from "./grader.ts";
import type { ReportCard } from "./grader.ts";

describe("grader", () => {
  it("runs", () => {
    gradeFit([], [], { placements: [] });
  });

  it("checks for unknown buckets,objs", () => {
    const rc = gradeFit(
      [
        {
          id: "b1",
          n: 1,
          attrs: [],
          fuzzyReqs: [],
        },
      ],
      [
        {
          id: "o1",
          attrs: [],
        },
      ],
      {
        placements: [
          {
            bucketId: "b2",
            objId: "o2",
          },
        ],
      },
    );

    assert.deepEqual(rc, {
      verdict: "invalid",
      errors: ["Placement refers to unknown bucket or obj: (b2, o2)"],
    } satisfies ReportCard);
  });

  it("checks for clearly invalid assignment", () => {
    const rc = gradeFit(
      [
        {
          id: "b1",
          n: 1,
          attrs: ["blue"],
          fuzzyReqs: [],
        },
      ],
      [
        {
          id: "o1",
          attrs: ["green"],
        },
      ],
      {
        placements: [
          {
            bucketId: "b1",
            objId: "o1",
          },
        ],
      },
    );

    assert.deepEqual(rc, {
      verdict: "invalid",
      errors: ["Placement is missing at least one required attribute: (b1, o1)"],
    } satisfies ReportCard);
  });

  it("tracks incomplete progress with warnings", () => {
    const rc = gradeFit(
      [
        {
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
        },
      ],
      [
        {
          id: "o1",
          attrs: ["green", "striped"],
        },
      ],
      {
        placements: [
          {
            bucketId: "b1",
            objId: "o1",
          },
        ],
      },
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
