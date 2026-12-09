import { describe, it } from "node:test";
import { gradeFit } from "./grader.ts";

describe("grader", () => {
  it("runs", () => {
    gradeFit({ foo: "foo" });
  });
});
