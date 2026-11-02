// Run mode: the real Run graph (through `LangGraphRunner`) driven from a case's frozen inputs, with the Judge as an LlmClient.
// What is stubbed, and where:
//  - the Job Profile cache returns the frozen Job Profile for any key, so the Job Profile is never extracted;
//  - the extraction client answers `extract_cv` with the frozen CV, and the Run's CV text is written from that CV (`runCvStub.ts`),
//    so the real `extractCv` (verbatim check, ID assignment) still runs;
//  - the clock is the case's pinned today, so tenure is the same in every Coverage call and in Question selection;
//  - the checkpointer is in memory, so no database is needed.
// "After the Answers" is read from the in-memory checkpoint history, right after `rejudge_answers`.
// The scripted Answers resume the Questions Pause; every Change is accepted at the Review Pause.
import { randomUUID } from "node:crypto";
import type { JobProfile, RunId } from "@resume-ai/shared";
import type { BaseCheckpointSaver } from "@langchain/langgraph";
import { applyChanges, keptChanges, type Coverage } from "@resume-ai/shared";
import { fitOf } from "@/export/fit.js";
import { createMemoryCheckpointer } from "@/graph/memoryCheckpointer.js";
import type { JobProfileCache } from "@/graph/jobProfileCache.js";
import { LangGraphRunner } from "@/graph/runner.js";
import type { LlmClient } from "@/llm/llmClient.js";
import { pinnedToday, type EvalCase, type TrialOutput } from "./evalCase.js";
import { gradeRunTrial } from "./graders/index.js";
import { cvSourceText, stubExtractionLlm } from "./runCvStub.js";
import { countingLlm, type TrialResult } from "./runStep.js";

/** A Job Profile cache that always holds the frozen Job Profile. */
export function frozenJobProfileCache(profile: JobProfile): JobProfileCache {
  return { get: async () => profile, put: async () => undefined };
}

/**
 * The Coverage and Match Score the Run held right after the `rejudge_answers` node. `list` goes newest first and a checkpoint's
 * `versions_seen` names every node that has run by then, so the oldest checkpoint that names `rejudge_answers` is the one that node
 * wrote; later rounds cannot move what it holds. Null when the node never ran (no Question was answered).
 */
export async function afterAnswersState(checkpointer: BaseCheckpointSaver, runId: RunId): Promise<{ coverage: Coverage[]; score: number | null } | null> {
  let found: { coverage: Coverage[]; score: number | null } | null = null;
  for await (const tuple of checkpointer.list({ configurable: { thread_id: runId } })) {
    if (!Object.hasOwn(tuple.checkpoint.versions_seen, "rejudge_answers")) continue;
    const values = tuple.checkpoint.channel_values as { coverage?: Coverage[] | null; scoreAfter?: number | null };
    found = { coverage: values.coverage ?? [], score: values.scoreAfter ?? null };
  }
  return found;
}

export async function runRunTrial(judge: LlmClient, evalCase: EvalCase): Promise<TrialResult> {
  const counted = countingLlm(judge);
  try {
    const today = pinnedToday(evalCase);
    const checkpointer = createMemoryCheckpointer();
    const runner = new LangGraphRunner(
      {
        llm: stubExtractionLlm(evalCase.cv),
        judgeLlm: counted.llm,
        judgeModel: "eval-judge",
        jobProfileCache: frozenJobProfileCache(evalCase.jobProfile),
        checkpointer,
        today: () => today,
      },
      { setStatus: async () => undefined },
      { publish: () => undefined },
    );
    const runId = randomUUID() as RunId;
    const paused = await runner.start({ runId, cvText: cvSourceText(evalCase.cv), jobDescriptionText: `Eval case ${evalCase.id}` });
    // A Run with no Questions goes straight to Review (nothing to answer, so the Answers' fields stay the first Coverage).
    const atReview = paused.position === "answers" ? await runner.answer(runId, evalCase.answers ?? []) : paused;
    if (atReview.position !== "review") throw new Error(`The Run did not reach Review (${atReview.position ?? "still running"})`);
    const ended = await runner.review(runId, atReview.changes.map((c) => ({ changeId: c.id, decision: "accept" as const })), []);
    const finalCv = applyChanges(ended.cv ?? evalCase.cv, keptChanges(ended.changes));
    // "After the Answers" is the checkpoint of `rejudge_answers`, not Review: tailoring rounds can move the score too.
    const answered = await afterAnswersState(checkpointer, runId);
    const output: TrialOutput = {
      coverage: paused.coverageBefore ?? [],
      questions: paused.questions,
      coverageAfterAnswers: answered?.coverage ?? atReview.coverage ?? [],
      ...(paused.scoreBefore !== null ? { scoreBefore: paused.scoreBefore } : {}),
      ...((answered ? answered.score : atReview.scoreAfter) !== null ? { scoreAfterAnswers: (answered ? answered.score : atReview.scoreAfter)! } : {}),
      ...(atReview.scoreAfter !== null ? { scoreAtReview: atReview.scoreAfter } : {}),
      exitReason: atReview.exitReason,
      finalCv,
      finalChanges: ended.changes,
      finalCoverage: ended.coverage ?? [],
      fit: await fitOf(finalCv),
    };
    return { output, graders: gradeRunTrial(evalCase, output), usage: counted.usage() };
  } catch (error) {
    return { error: error instanceof Error ? error.name : "Error", graders: [], usage: counted.usage() };
  }
}
