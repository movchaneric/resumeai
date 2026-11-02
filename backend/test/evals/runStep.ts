// Step mode: Coverage and Question selection on a case's frozen CV and Job Profile, as of its pinned today.
// The Judge comes in as an LlmClient. No database, no graph.
import type { z } from "zod";
import type { LlmClient, LlmMessage } from "@/llm/llmClient.js";
import { assessCoverage } from "@/scoring/assessCoverage.js";
import { selectQuestions } from "@/tailoring/questions.js";
import { approxTokens } from "./evalCost.js";
import { pinnedToday, type EvalCase, type TrialOutput, type Usage } from "./evalCase.js";
import { gradeStepTrial, type NamedGraderResult } from "./graders/index.js";

/** Wraps an LlmClient and counts its calls and (approximate) tokens. */
export function countingLlm(inner: LlmClient): { llm: LlmClient; usage: () => Usage } {
  const usage: Usage = { calls: 0, inputTokens: 0, outputTokens: 0 };
  const llm: LlmClient = {
    async structured<T>(schema: z.ZodType<T>, messages: LlmMessage[], options: { name: string }): Promise<T> {
      usage.calls += 1;
      usage.inputTokens += approxTokens(messages.map((m) => m.content).join("\n"));
      const result = await inner.structured(schema, messages, options);
      usage.outputTokens += approxTokens(JSON.stringify(result));
      return result;
    },
  };
  return { llm, usage: () => ({ ...usage }) };
}

export type TrialResult = {
  /** The error's class name when the Trial could not finish (never its message, which can echo model output). */
  error?: string;
  output?: TrialOutput;
  graders: NamedGraderResult[];
  usage: Usage;
};

export async function runStepTrial(judge: LlmClient, evalCase: EvalCase): Promise<TrialResult> {
  const counted = countingLlm(judge);
  try {
    const today = pinnedToday(evalCase);
    const { coverage } = await assessCoverage(counted.llm, evalCase.cv, evalCase.jobProfile.requirements, { today });
    const questions = selectQuestions(evalCase.jobProfile.requirements, coverage, evalCase.cv, today);
    const output: TrialOutput = { coverage, questions };
    return { output, graders: gradeStepTrial(evalCase, output), usage: counted.usage() };
  } catch (error) {
    return { error: error instanceof Error ? error.name : "Error", graders: [], usage: counted.usage() };
  }
}

export function runTrial(judge: LlmClient, evalCase: EvalCase): Promise<TrialResult> {
  if (evalCase.mode !== "step") throw new Error(`Run mode is not implemented yet (${evalCase.id})`);
  return runStepTrial(judge, evalCase);
}

export const trialPassed = (trial: TrialResult): boolean => trial.error === undefined && trial.graders.every((g) => g.pass);
