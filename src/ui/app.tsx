import React, { useState } from "react";

import { pool1 } from "../fit-comparison/pool1.ts";
import { findFit, type Fit } from "../fit.ts";
import { gradeFit, type Attr, type Bucket, type Obj, type ReportCard } from "../grader.ts";
import { prng } from "../rand.ts";

export const App = () => {
  const objs: Obj[] = pool1;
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

  const fits: Fit[] = [
    findFit(
      {
        strategy: "greedy_pick_first_bucket",
      },
      buckets,
      objs,
    ),
    findFit(
      {
        strategy: "greedy_pick_random_bucket",
        prng: prng(10),
      },
      buckets,
      objs,
    ),

    findFit(
      {
        strategy: "genetic",
        prng: prng(10),
      },
      buckets,
      objs,
    ),
  ];
  return (
    <>
      <h1>App</h1>
      <p>Some descriptive text</p>

      <BucketList buckets={buckets} />
      <ObjList objs={objs} />
      <FitList buckets={buckets} objs={objs} fits={fits} />
    </>
  );
};

const BucketList = ({ buckets }: { buckets: Bucket[] }) => {
  return (
    <>
      <h2>Buckets</h2>
      <table>
        <thead>
          <tr>
            <th>Id</th>
            <th>N</th>
            <th>Required attrs</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((x) => (
            <tr key={x.id}>
              <td>{x.id}</td>
              <td>{x.n}</td>
              <td>{toAttrsDisplay(x.attrs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};

function toAttrsDisplay(attrs: Attr[]) {
  return attrs.length ? attrs.join() : "(no attrs)";
}

const ObjList = ({ objs }: { objs: Obj[] }) => {
  const [showList, setShowList] = useState<boolean>(false);

  const summary = Object.entries(Object.groupBy(objs, (x) => toAttrsDisplay(x.attrs))).map(
    ([id, objs]) => [id, (objs ?? []).length],
  );

  return (
    <>
      <h2>Objects</h2>
      <>
        <h3>Object attributes summary</h3>
        <table>
          <thead>
            <tr>
              <th>Attrs</th>
              <th>Count</th>
            </tr>
          </thead>
          <tbody>
            {summary.map(([attrs, count]) => (
              <tr key={attrs}>
                <td>{attrs}</td>
                <td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
      <>
        <h3>Full object list</h3>
        <button
          onClick={() => {
            setShowList(!showList);
          }}
        >
          Toggle show/hide
        </button>
        {showList && (
          <table>
            <thead>
              <tr>
                <th>Id</th>
                <th>Attrs</th>
              </tr>
            </thead>
            <tbody>
              {objs.map((x) => (
                <tr key={x.id}>
                  <td>{x.id}</td>
                  <td>{toAttrsDisplay(x.attrs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </>
    </>
  );
};

interface FitListProps {
  buckets: Bucket[];
  objs: Obj[];
  fits: Fit[];
}
function FitList({ buckets, objs, fits }: FitListProps) {
  const fitWithGrades: { fit: Fit; grade: ReportCard }[] = fits.map((x) => ({
    fit: x,
    grade: gradeFit(buckets, objs, x),
  }));
  return (
    <>
      <h2>Fits</h2>
      <table>
        <thead>
          <th>Construction strategy</th>
          <th>Verdict</th>
          <th>Score</th>
          <th>Additional info</th>
        </thead>
        <tbody>
          {fitWithGrades.map(({ fit, grade }) => {
            const score = grade.verdict !== "invalid" ? grade.score.toFixed(2) : "";
            const extraInfo =
              grade.verdict === "invalid" ? grade.errors.join() : fit.additionalConstructionInfo;
            return (
              <tr>
                <td>{fit.constructedWithCtx?.strategy}</td>
                <td>{grade.verdict}</td>
                <td>{score}</td>
                <td>{extraInfo}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
