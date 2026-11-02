// The Eval Report: markdown from fixed results. Pure, no model, no database.
// It takes case IDs, titles, tags, Requirement IDs (inside Grader critiques), verdicts and counts only. It never takes CV
// text, Question text or Coverage reasons, so none can leak into the output.
import { costUsd, priceOf } from "./evalCost.js";
import type { EvalTag, Usage } from "./evalCase.js";
import type { TrialResult } from "./runStep.js";
import { trialPassed } from "./runStep.js";

export type CaseResult = { id: string; title: string; tags: EvalTag[]; trials: TrialResult[] };

export type EvalReportInput = {
  judgeModel: string;
  trials: number;
  cases: CaseResult[];
  estimate: Usage;
  actual: Usage;
};

const money = (usd: number) => `$${usd.toFixed(4)}`;
const usageLine = (label: string, model: string, usage: Usage) =>
  `- ${label}: ${usage.calls} calls, ${usage.inputTokens} input and ${usage.outputTokens} output tokens (approximate), ${money(costUsd(model, usage))}`;

function renderCase(result: CaseResult): string[] {
  const passed = result.trials.filter(trialPassed).length;
  const holdout = result.tags.includes("holdout") ? " (holdout)" : "";
  const lines = [`### ${result.id}${holdout}: ${result.title}`, "", `Trials passed: ${passed}/${result.trials.length}`];

  const errors = result.trials.filter((t) => t.error !== undefined);
  if (errors.length > 0) lines.push("", `- Trial errors: ${errors.length} (${[...new Set(errors.map((t) => t.error))].join(", ")})`);

  const byGrader = new Map<string, { failed: number; critiques: string[] }>();
  for (const trial of result.trials) {
    for (const g of trial.graders.filter((x) => !x.pass)) {
      const entry = byGrader.get(g.name) ?? { failed: 0, critiques: [] };
      entry.failed += 1;
      if (!entry.critiques.includes(g.critique)) entry.critiques.push(g.critique);
      byGrader.set(g.name, entry);
    }
  }
  if (byGrader.size > 0) lines.push("");
  for (const [name, { failed, critiques }] of byGrader) {
    lines.push(`- Failing Grader \`${name}\` (${failed}/${result.trials.length} Trials)`);
    for (const critique of critiques) lines.push(`  - ${critique}`);
  }
  return lines;
}

export function renderEvalReport(input: EvalReportInput): string {
  const { judgeModel, trials, cases, estimate, actual } = input;
  const out: string[] = ["# Eval Report", "", `Trials per case: ${trials}`, ""];

  for (const [title, tag] of [["Regression", "regression"], ["Capability", "capability"]] as const) {
    const group = cases.filter((c) => c.tags.includes(tag));
    out.push(`## ${title}`, "");
    if (group.length === 0) out.push("No cases run.", "");
    for (const c of group) out.push(...renderCase(c), "");
  }

  out.push("## Models and cost", "", `- Judge: ${judgeModel}`);
  out.push(usageLine("Estimated", judgeModel, estimate), usageLine("Actual", judgeModel, actual));
  if (priceOf(judgeModel) === undefined) out.push(`- Note: no known price for ${judgeModel}, so its cost counts as $0.`);
  return out.join("\n").replace(/\n+$/, "");
}

/** 2 when any Regression Case has a failing Trial (an error counts as failing), else 0. The script uses 1 for its own failures. */
export function exitCodeOf(cases: CaseResult[]): 0 | 2 {
  return cases.some((c) => c.tags.includes("regression") && c.trials.some((t) => !trialPassed(t))) ? 2 : 0;
}
