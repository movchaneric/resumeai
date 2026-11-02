import { describe, expect, it } from "vitest";
import { bulletParents, keptChanges, textItems } from "@resume-ai/shared";
import { fitOf } from "@/export/fit.js";
import { FakeLlmClient } from "../fakes/fakeLlmClient.js";
import { longCvCondensesToOnePage as evalCase } from "./cases/07-long-cv-condenses-to-one-page.js";
import { runTrial, trialPassed } from "./runStep.js";

const verdict = (requirementId: string, evidenceIds: string[]) => ({ requirementId, reason: "r", evidenceIds, verdict: "met" });
/** Every Requirement met; exp1.b1, exp1.b2 and exp2.b1 are the cited Evidence, so nothing is left to ask or tailor. */
const ALL_MET = { verdicts: [verdict("req1", ["exp1.b1"]), verdict("req2", ["exp1.b2"]), verdict("req3", ["exp2.b1"])] };
const CITED = new Set(["exp1.b1", "exp1.b2", "exp2.b1"]);

const items = [...textItems(evalCase.cv).keys()];
/** Items the reword may shorten: the summary and bullets that carry no number and that nothing cites. */
const REWORD_IDS = items.filter((id) => (id === "summary" || /\.b[0-9]+$/.test(id)) && !CITED.has(id) && !/[0-9]/.test(textItems(evalCase.cv).get(id)!.text));
const shortened = (id: string) => `${textItems(evalCase.cv).get(id)!.text.split(" ").slice(0, 7).join(" ")}.`;
const reword = { rewordings: REWORD_IDS.map((id) => ({ targetItemId: id, text: shortened(id) })) };
const supported = { verdicts: REWORD_IDS.map((_, i) => ({ id: `cd1.c${i + 1}`, reason: "r", verdict: "supported" })) };
const drops = (ids: string[]) => ({ drops: ids.map((id) => ({ targetItemId: id, rationale: "Least relevant" })) });
const allBullets = items.filter((id) => /\.b[0-9]+$/.test(id));

const scripted = (...dropAnswers: unknown[]) =>
  new FakeLlmClient().enqueueVoted("assess_coverage", ALL_MET).enqueue("condense_reword", reword).enqueue("claim_check", supported).enqueue("condense_drop", ...dropAnswers);

const names = (graders: { name: string; pass: boolean }[]) => graders.filter((g) => !g.pass).map((g) => g.name);

// The full Run with fitOf/measureFit on a long CV took 10 s under load (about 1 s unloaded), so give these tests 30 s instead of the 5 s default.
describe("the Condensing Eval Case in Run mode", { timeout: 30_000 }, () => {
  it("is too long for one page as uploaded", async () => {
    expect((await fitOf(evalCase.cv)).fits).toBe(false);
  });

  it("reaches Condensing, ends on one page and passes every Grader", async () => {
    const judge = scripted(drops(allBullets));
    const trial = await runTrial(judge, evalCase);
    expect(trial.error).toBeUndefined();
    expect(trial.graders.filter((g) => !g.pass)).toEqual([]);
    expect(trial.graders.map((g) => g.name).slice(-4)).toEqual(["one-page", "no-job-emptied", "only-bullets-removed", "removed-not-cited"]);
    expect(trialPassed(trial)).toBe(true);

    const output = trial.output!;
    expect(output.questions).toEqual([]);
    expect(output.fit).toEqual({ fits: true, step: expect.any(Number) });
    const changes = keptChanges(output.finalChanges!);
    expect(changes.some((c) => c.op === "replace")).toBe(true);
    expect(changes.some((c) => c.op === "remove")).toBe(true);
    // 3 Coverage votes, then the reword, its claim check and one drop step (the re-judge is skipped: no cited Item was touched).
    expect(judge.calls.map((c) => c.name)).toEqual(["assess_coverage", "assess_coverage", "assess_coverage", "condense_reword", "claim_check", "condense_drop"]);
    expect(trial.usage.calls).toBe(6);
  });

  it("holds Condensing's rules even when the model asks to drop every bullet", async () => {
    // The drop answer lists the cited bullets and every job's first bullet too; the product's stage 1 refuses them, so every Grader still passes.
    const trial = await runTrial(scripted(drops(allBullets), drops(allBullets)), evalCase);
    expect(trial.error).toBeUndefined();
    expect(trial.graders.filter((g) => !g.pass)).toEqual([]);
    const final = trial.output!.finalCv!;
    for (const parent of bulletParents(final)) expect(parent.bullets.length).toBeGreaterThan(0);
    for (const id of CITED) expect(textItems(final).has(id)).toBe(true);
  });

  it("fails only the one-page Grader when the model drops too little", async () => {
    const trial = await runTrial(scripted(drops(["exp3.b5"]), drops(["exp3.b4"])), evalCase);
    expect(trial.error).toBeUndefined();
    expect(trialPassed(trial)).toBe(false);
    const failing = trial.graders.filter((g) => !g.pass);
    expect(names(failing)).toEqual(["one-page"]);
    expect(failing[0]!.critique).toMatch(/^the Tailored CV is [0-9]+ lines over one page$/);
    expect(trial.output!.fit).toEqual({ fits: false, overByLines: expect.any(Number) });
  });

  it("still reaches Condensing when the Judge leaves a must-have unmet and the case has no Answer for its Question", async () => {
    // The product records no Answer for a Question nobody answered (no evidence, no Confirmed Gap), so the Run goes on to
    // its two tailoring rounds (empty here) and then to Condensing; the runner needs no filler Answer.
    const unmet = { verdicts: [{ requirementId: "req1", reason: "r", evidenceIds: [], verdict: "unmet" }, verdict("req2", ["exp1.b2"]), verdict("req3", ["exp2.b1"])] };
    const empty = { changes: [] };
    const judge = new FakeLlmClient()
      .enqueueVoted("assess_coverage", unmet)
      .enqueue("tailor", empty, empty)
      .enqueue("condense_reword", reword)
      .enqueue("claim_check", supported)
      .enqueue("condense_drop", drops(allBullets));
    const trial = await runTrial(judge, evalCase);
    expect(trial.error).toBeUndefined();
    expect(trial.output!.questions.map((q) => q.requirementId)).toEqual(["req1"]);
    expect(trial.output!.exitReason).toBe("ceiling");
    expect(trial.output!.fit?.fits).toBe(true);
    expect(trial.graders.filter((g) => !g.pass)).toEqual([]);
    expect(judge.calls.filter((c) => c.name === "tailor")).toHaveLength(2);
    expect(judge.calls.some((c) => c.name === "condense_drop")).toBe(true);
  });
});
