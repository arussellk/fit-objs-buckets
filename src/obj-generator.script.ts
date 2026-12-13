import { type Attr, type Obj } from "./grader.ts";
import { prng } from "./rand.ts";

const objGenerator = getObjGenerator([
  { p: 0.1, attrs: ["blue"] },
  { p: 0.2, attrs: ["green", "striped"] },
  { p: 0.2, attrs: ["red", "spotted"] },
  { p: 0.4, attrs: ["blue", "medium"] },
]);

const objs = Array(100)
  .fill(undefined)
  .map((_) => objGenerator());
console.log(objs);

function getObjGenerator(attrDistribution: { p: number; attrs: Attr[] }[]): () => Obj {
  const sum = attrDistribution.reduce((acc, x) => acc + x.p, 0);
  if (sum > 1) {
    throw new Error(`Sum of probabilities is > 1: ${sum}.`);
  }

  let id = 0;
  const getNext = prng(42);

  return function () {
    id++;

    const r = getNext();
    let attrs: Attr[] = [];
    let cumulativeP = 0;
    for (const attrDist of attrDistribution) {
      cumulativeP += attrDist.p;
      if (cumulativeP > r) {
        attrs = attrDist.attrs;
        break;
      }
    }

    return {
      id: `o${id}`,
      attrs,
    };
  };
}
