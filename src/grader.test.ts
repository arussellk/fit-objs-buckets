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
});
