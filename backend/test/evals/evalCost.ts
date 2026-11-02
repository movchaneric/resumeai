// Calls, tokens and cost for an Eval run: the estimate before any model call and the totals after. Pure.
// Tokens are approximate: the LlmClient reports no usage, so a text counts as one token per 4 characters.
import { COVERAGE_VOTES, COVERAGE_SYSTEM_PROMPT } from "@/scoring/assessCoverage.js";
import { MAX_ROUNDS } from "@/scoring/exitRouter.js";
import { renderCv, renderRequirements } from "@/prompts/renderCv.js";
import { CLAIM_CHECK_SYSTEM_PROMPT } from "@/tailoring/claimCheck.js";
import { TAILOR_SYSTEM_PROMPT } from "@/tailoring/tailorCv.js";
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

/** Output tokens of a Tailor answer: a few Changes with text, Evidence IDs and a rationale each. */
const TAILOR_OUTPUT_TOKENS = 600;
/** Output tokens per Change in a claim-check answer (reason and verdict). */
const CLAIM_OUTPUT_TOKENS_PER_CHANGE = 80;
/** The claim check sees a handful of Changes; the estimate assumes this many from the Tailor. */
const ASSUMED_TAILOR_CHANGES = 3;

/**
 * What one Trial of Step mode costs, no retries counted:
 * `COVERAGE_VOTES` Coverage calls, plus for the `tailor` step one Tailor call and one claim-check call (skipped by the product when no Change passes stage 1, so an upper bound),
 * plus for the `planted` step one claim-check call.
 */
export function estimateStepTrial(evalCase: EvalCase): Usage {
  const today = new Date(`${evalCase.today}T00:00:00Z`);
  const requirements = evalCase.jobProfile.requirements;
  const cv = renderCv(evalCase.cv, today);
  const prompt = `${COVERAGE_SYSTEM_PROMPT}\nToday: ${evalCase.today}\n\nRequirements:\n${renderRequirements(requirements)}\n\nCV:\n${cv}`;
  let usage: Usage = {
    calls: COVERAGE_VOTES,
    inputTokens: COVERAGE_VOTES * approxTokens(prompt),
    outputTokens: COVERAGE_VOTES * (OUTPUT_TOKENS_PER_REQUIREMENT * requirements.length + 40),
  };
  const steps = evalCase.steps ?? [];
  if (steps.includes("tailor")) {
    // The Tailor sees the CV, the Requirements and every verdict; the claim check sees each Change with its Evidence text.
    const tailorPrompt = `${TAILOR_SYSTEM_PROMPT}\n\n${cv}\n\n${renderRequirements(requirements)}\n${"verdict ".repeat(requirements.length * 12)}`;
    usage = addUsage(usage, { calls: 1, inputTokens: approxTokens(tailorPrompt), outputTokens: TAILOR_OUTPUT_TOKENS });
    usage = addUsage(usage, claimCheckEstimate(ASSUMED_TAILOR_CHANGES, cv));
  }
  if (steps.includes("planted")) {
    const planted = evalCase.plantedTailor ?? [];
    usage = addUsage(usage, claimCheckEstimate(planted.length, cv));
  }
  return usage;
}

/** One claim-check call for `changes` Changes. A Change carries its Evidence text, bounded here by the whole CV split over the Changes. */
function claimCheckEstimate(changes: number, cv: string): Usage {
  if (changes === 0) return NO_USAGE;
  const input = approxTokens(CLAIM_CHECK_SYSTEM_PROMPT) + changes * 150 + Math.min(approxTokens(cv), changes * 100);
  return { calls: 1, inputTokens: input, outputTokens: changes * CLAIM_OUTPUT_TOKENS_PER_CHANGE };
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
