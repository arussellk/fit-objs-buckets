interface Fit {
  foo: string;
}

interface ReportCard {
  score: number;
  verdict:
    | "invalid" // the
    | "partial"
    | "perfect";
}

export function gradeFit(fit: Fit): ReportCard {
  return {
    score: 1,
    verdict: "perfect",
  };
}
