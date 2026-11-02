import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AnswerSchema, type RunId } from "@resume-ai/shared";
import { createMemoryCheckpointer } from "@/graph/memoryCheckpointer.js";
import { LangGraphRunner } from "@/graph/runner.js";
import { parseCv } from "@/parsing/parseCv.js";
import { loadConfig } from "@/utils/config.js";
import { InProcessRunEvents } from "@/utils/runEvents.js";
import { FakeJobProfileCache } from "../fakes/jobProfileCache.js";
import { FakeLlmClient } from "../fakes/fakeLlmClient.js";
import { extractedCv, extractedJob } from "../runFixtures.js";

const config = loadConfig({ DATABASE_URL: "x", OPENAI_API_KEY: "k", BETTER_AUTH_SECRET: "s".repeat(32) });
const cvText = await parseCv(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../fixtures/cv.pdf")), config.limits);
const runId = "22222222-2222-4222-8222-222222222222" as RunId;
const input = { runId, cvText, jobDescriptionText: "Backend developer" };

const job = { ...extractedJob, requirements: [{ text: "Node.js", source: "Node.js", kind: "skill", importance: "must_have" }] };
const coverage = (verdict: string, evidenceIds: string[]) => ({ verdicts: [{ requirementId: "req1", reason: "r", evidenceIds, verdict }] });
const addChange = {
  op: "add",
  targetItemId: null,
  parentId: "exp1",
  text: "Operated Node.js services since 2021",
  orderedItemIds: null,
  evidenceIds: ["ue1"],
  requirementIds: ["req1"],
  rationale: "The user said so.",
};

const durationJob = { ...extractedJob, requirements: [{ text: "2+ years of Node.js", source: "2 years", kind: "experience", importance: "must_have" }] };

/** The Question the Run asks for a "2+ years" Requirement against the 2021 role, as of the given clock. */
async function questionText(today?: () => Date): Promise<string> {
  const judge = new FakeLlmClient().enqueue("extract_job_profile", durationJob).enqueueVoted("assess_coverage", coverage("partially_met", ["exp1"]));
  const runner = new LangGraphRunner(
    { llm: new FakeLlmClient().enqueue("extract_cv", extractedCv), judgeLlm: judge, judgeModel: "test-judge", jobProfileCache: new FakeJobProfileCache(), checkpointer: createMemoryCheckpointer(), ...(today ? { today } : {}) },
    { setStatus: async () => undefined },
    new InProcessRunEvents(),
  );
  return (await runner.start(input)).questions[0]!.text;
}

/** Calls every node that judges Coverage: first Coverage, the Answers, a round's re-judge and the final re-judge after a rejected Change. */
async function runAll(today?: () => Date): Promise<string[]> {
  const judge = new FakeLlmClient()
    .enqueue("extract_job_profile", job)
    .enqueueVoted("assess_coverage", coverage("partially_met", ["exp1"]), coverage("met", ["ue1"]), coverage("met", ["exp1.b1"]))
    .enqueue("tailor", { changes: [addChange] }, { changes: [] })
    .enqueue("claim_check", { verdicts: [{ id: "r1.c1", reason: "stated by the user", verdict: "supported" }] })
    .enqueueVoted("assess_coverage", coverage("partially_met", ["ue1"]));
  const runner = new LangGraphRunner(
    { llm: new FakeLlmClient().enqueue("extract_cv", extractedCv), judgeLlm: judge, judgeModel: "test-judge", jobProfileCache: new FakeJobProfileCache(), checkpointer: createMemoryCheckpointer(), ...(today ? { today } : {}) },
    { setStatus: async () => undefined },
    new InProcessRunEvents(),
  );
  await runner.start(input);
  const atReview = await runner.answer(runId, [AnswerSchema.parse({ kind: "has_experience", questionId: "q1", text: "Ran Node.js services since 2021." })]);
  await runner.review(runId, atReview.changes.map((c) => ({ changeId: c.id, decision: "reject" as const })), []);
  return judge.calls.filter((c) => c.name === "assess_coverage").map((c) => c.messages.map((m) => m.content).join("\n"));
}

describe("the graph's clock", () => {
  it("gives every Coverage call the injected today, and Question selection too", async () => {
    const prompts = await runAll(() => new Date("2024-03-10T00:00:00Z"));
    expect(prompts).toHaveLength(12); // first Coverage, the Answers, round 1 and the final re-judge, 3 votes each
    for (const prompt of prompts) expect(prompt).toContain("Today: 2024-03-10");
    expect(prompts[0]).toContain("2y3m to 3y2m as of Mar 2024"); // the 2021 role, as of the injected date
  });

  it("uses the real date when none is injected", async () => {
    const prompts = await runAll();
    const realToday = new Date().toISOString().slice(0, 10);
    for (const prompt of prompts) expect(prompt).toContain(`Today: ${realToday}`);
  });

  it("selects the start-month Question as of the injected today, not the real one", async () => {
    // As of mid 2023 the 2021 role has 1y6m to 2y5m, which straddles 2 years; as of the real date it has 4 years or more.
    expect(await questionText(() => new Date("2023-06-15T00:00:00Z"))).toContain("Which month in 2021 did you start?");
    expect(await questionText()).not.toContain("Which month in 2021 did you start?");
  });
});
