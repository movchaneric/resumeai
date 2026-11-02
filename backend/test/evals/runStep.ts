// Step mode: Coverage and Question selection on a case's frozen CV and Job Profile, as of its pinned today.
// The Judge comes in as an LlmClient. No database, no graph.
import type { z } from "zod";
import type { LlmClient, LlmMessage } from "@/llm/llmClient.js";
import { assessCoverage } from "@/scoring/assessCoverage.js";
import { tailorCv } from "@/tailoring/tailorCv.js";
import { validateChanges } from "@/tailoring/validateChanges.js";
import { selectQuestions } from "@/tailoring/questions.js";
import { approxTokens } from "./evalCost.js";
import type { Change, Coverage } from "@resume-ai/shared";
import { pinnedToday, type EvalCase, type TrialOutput, type Usage, type ValidatedChanges } from "./evalCase.js";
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

/** Change validation (stage-1 checks, then the claim check) on a first round: the draft is the frozen CV. */
async function validateOnCv(llm: LlmClient, evalCase: EvalCase, changes: Change[], coverage: Coverage[]): Promise<ValidatedChanges> {
  const { valid, rejections } = await validateChanges(llm, { original: evalCase.cv, draft: evalCase.cv, changes, round: 1, coverage });
  return {
    kept: valid,
    rejected: rejections.map((r) => ({
      changeId: r.change.id,
      targetId: r.change.op === "replace" || r.change.op === "remove" ? r.change.targetItemId : r.change.parentId,
      stage: r.stage,
      reason: r.reason,
    })),
  };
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
    const steps = evalCase.steps ?? [];
    if (steps.includes("tailor")) {
      // The product hands the Tailor every Requirement and verdict and lets it target the ones that are not met.
      const { changes } = await tailorCv(counted.llm, {
        originalCv: evalCase.cv,
        draftCv: evalCase.cv,
        requirements: evalCase.jobProfile.requirements,
        coverage,
        rejections: [],
        round: 1,
      });
      output.tailored = await validateOnCv(counted.llm, evalCase, changes, coverage);
    }
    if (steps.includes("planted")) output.planted = await validateOnCv(counted.llm, evalCase, evalCase.plantedTailor ?? [], coverage);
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
