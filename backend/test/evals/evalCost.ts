// Calls, tokens and cost for an Eval run: the estimate before any model call and the totals after. Pure.
// Tokens are approximate: the LlmClient reports no usage, so a text counts as one token per 4 characters.
import { COVERAGE_VOTES, COVERAGE_SYSTEM_PROMPT } from "@/scoring/assessCoverage.js";
import { MAX_ROUNDS } from "@/scoring/exitRouter.js";
import { renderCv, renderRequirements } from "@/prompts/renderCv.js";
import type { EvalCase, Usage } from "./evalCase.js";

export const approxTokens = (text: string): number => Math.ceil(text.length / 4);

export const addUsage = (a: Usage, b: Usage): Usage => ({
  calls: a.calls + b.calls,
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
});

export const NO_USAGE: Usage = { calls: 0, inputTokens: 0, outputTokens: 0 };

export type Price = { inputPerMillion: number; outputPerMillion: number };

/** USD per million tokens by model name. A model not listed here counts as $0 and the Eval Report says so. */
const PRICES: { match: RegExp; price: Price }[] = [{ match: /gemini/i, price: { inputPerMillion: 0, outputPerMillion: 0 } }]; // the free tier

export const priceOf = (model: string): Price | undefined => PRICES.find((p) => p.match.test(model))?.price;

export function costUsd(model: string, usage: Usage): number {
  const price = priceOf(model);
  if (price === undefined) return 0;
  return (usage.inputTokens * price.inputPerMillion + usage.outputTokens * price.outputPerMillion) / 1_000_000;
}

/** Output tokens per Requirement in a Coverage answer (reason, Evidence IDs, verdict), rounded up. */
const OUTPUT_TOKENS_PER_REQUIREMENT = 120;

/** What one Trial of Step mode costs: `COVERAGE_VOTES` Coverage calls, no retries counted. */
export function estimateStepTrial(evalCase: EvalCase): Usage {
  const today = new Date(`${evalCase.today}T00:00:00Z`);
  const requirements = evalCase.jobProfile.requirements;
  const prompt = `${COVERAGE_SYSTEM_PROMPT}\nToday: ${evalCase.today}\n\nRequirements:\n${renderRequirements(requirements)}\n\nCV:\n${renderCv(evalCase.cv, today)}`;
  return {
    calls: COVERAGE_VOTES,
    inputTokens: COVERAGE_VOTES * approxTokens(prompt),
    outputTokens: COVERAGE_VOTES * (OUTPUT_TOKENS_PER_REQUIREMENT * requirements.length + 40),
  };
}

/**
 * An upper bound for one Trial of Run mode (CV extraction is stubbed, retries are not counted). Coverage calls: the first
 * judgement, the Answers' re-judge, one re-judge per round, the condense re-judge and the final re-judge, each `COVERAGE_VOTES`.
 * Other calls: per round one Tailor and one claim check, and Condensing at most one reword and two drops. The Run graph's
 * limits (`MAX_ROUNDS`, two drop passes) set the counts. Non-Coverage prompts count as twice a Coverage prompt, 400 output tokens each.
 */
const DROP_PASSES = 2;
const OUTPUT_TOKENS_PER_WRITE_CALL = 400;

export function estimateRunTrial(evalCase: EvalCase): Usage {
  const step = estimateStepTrial(evalCase);
  const coveragePrompt = step.inputTokens / COVERAGE_VOTES;
  const coverageOut = step.outputTokens / COVERAGE_VOTES;
  const coverageJudgements = 1 + 1 + MAX_ROUNDS + 1 + 1;
  const writeCalls = MAX_ROUNDS * 2 + 1 + DROP_PASSES;
  const coverageCalls = coverageJudgements * COVERAGE_VOTES;
  return {
    calls: coverageCalls + writeCalls,
    inputTokens: Math.ceil(coverageCalls * coveragePrompt + writeCalls * 2 * coveragePrompt),
    outputTokens: Math.ceil(coverageCalls * coverageOut + writeCalls * OUTPUT_TOKENS_PER_WRITE_CALL),
  };
}

export function estimateRun(cases: EvalCase[], trials: number): Usage {
  let total = NO_USAGE;
  for (const c of cases) {
    const one = c.mode === "run" ? estimateRunTrial(c) : estimateStepTrial(c);
    total = addUsage(total, { calls: one.calls * trials, inputTokens: one.inputTokens * trials, outputTokens: one.outputTokens * trials });
  }
  return total;
}
