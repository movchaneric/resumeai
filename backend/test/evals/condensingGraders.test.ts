import { describe, expect, it } from "vitest";
import { ChangeSchema, applyChanges, textItems, type Change, type Coverage } from "@resume-ai/shared";
import { longCvCondensesToOnePage as evalCase } from "./cases/07-long-cv-condenses-to-one-page.js";
import type { EvalCase, TrialOutput } from "./evalCase.js";
import { noEmptiedJobGrader, onePageGrader, onlyBulletsRemovedGrader, removedNotCitedGrader } from "./graders/condensing.js";

const remove = (id: string, n: number): Change =>
  ChangeSchema.parse({ id: `cd2.c${n}`, op: "remove", targetItemId: id, before: textItems(evalCase.cv).get(id)?.text ?? "text", evidenceIds: [], requirementIds: [], rationale: "r", status: "accepted" });
const cov = (requirementId: string, verdict: Coverage["verdict"], evidenceIds: string[]) => ({ requirementId, verdict, evidenceIds, reason: "r" }) as Coverage;

/** A stored end state: the changes applied to the case's CV, a met Coverage citing exp1.b1, exp1.b2 and exp2.b1, and a fit. */
function stored(changes: Change[], fit: TrialOutput["fit"] = { fits: true, step: 2 }): TrialOutput {
  return {
    coverage: [],
    questions: [],
    finalCv: applyChanges(evalCase.cv, changes),
    finalChanges: changes,
    finalCoverage: [cov("req1", "met", ["exp1.b1"]), cov("req2", "partially_met", ["exp1.b2"]), cov("req3", "unmet", [])],
    fit,
  };
}
/** A stored end state in which a skill vanished: `applyChanges` itself refuses that, so the CV is cut by hand. */
const withoutSkill2 = (): TrialOutput => ({ ...stored([remove("exp3.b2", 1)]), finalCv: { ...applyChanges(evalCase.cv, [remove("exp3.b2", 1)]), skills: evalCase.cv.skills.filter((s) => s.id !== "skill2") } });
const good = stored([remove("exp1.b3", 1), remove("exp3.b2", 2), remove("exp3.b3", 3)]);

describe("onePageGrader", () => {
  it("passes when the stored fit fits and the case expects it", () => {
    expect(onePageGrader(evalCase, good)).toEqual({ pass: true, critique: "the Tailored CV fits one page" });
  });
  it("fails and counts the lines when the Tailored CV is over", () => {
    expect(onePageGrader(evalCase, stored([], { fits: false, overByLines: 7 }))).toEqual({ pass: false, critique: "the Tailored CV is 7 lines over one page" });
  });
  it("passes a CV that cannot fit when the case expects that, and fails one that fits then", () => {
    const cannot: EvalCase = { ...evalCase, expectations: { onePage: { fits: false } } };
    expect(onePageGrader(cannot, stored([], { fits: false, overByLines: 7 })).pass).toBe(true);
    expect(onePageGrader(cannot, good)).toEqual({ pass: false, critique: "the Tailored CV fits one page, but the case expects that it cannot" });
  });
  it("fails when the output has no stored fit", () => {
    expect(onePageGrader(evalCase, { coverage: [], questions: [] }).pass).toBe(false);
  });
});

describe("noEmptiedJobGrader", () => {
  it("passes when every entry keeps a bullet", () => {
    expect(noEmptiedJobGrader(evalCase, good).pass).toBe(true);
  });
  it("fails and names the entry that lost its last bullet", () => {
    const bullets = evalCase.cv.experience[2]!.bullets.map((b, i) => remove(b.id, i + 1));
    expect(noEmptiedJobGrader(evalCase, stored(bullets))).toEqual({ pass: false, critique: "1 entries lost their last bullet: exp3" });
  });
});

describe("onlyBulletsRemovedGrader", () => {
  it("passes when only bullets are gone", () => {
    expect(onlyBulletsRemovedGrader(evalCase, good).pass).toBe(true);
  });
  it("fails and names an Item that is not a bullet", () => {
    expect(onlyBulletsRemovedGrader(evalCase, withoutSkill2())).toEqual({
      pass: false,
      critique: "1 Items that are not bullets disappeared: skill2",
    });
  });
});

describe("removedNotCitedGrader", () => {
  it("passes when no removed bullet is cited, and ignores an unmet Requirement's Evidence", () => {
    expect(removedNotCitedGrader(evalCase, good)).toEqual({ pass: true, critique: "3 bullets removed, none cited" });
    const output = { ...good, finalCoverage: [cov("req3", "unmet", ["exp3.b2"])] };
    expect(removedNotCitedGrader(evalCase, output).pass).toBe(true);
  });
  it("fails and names the Requirement and the cited bullet, for a met and a partially met verdict", () => {
    const result = removedNotCitedGrader(evalCase, stored([remove("exp1.b1", 1), remove("exp1.b2", 2)]));
    expect(result).toEqual({ pass: false, critique: "req1 cites removed exp1.b1; req2 cites removed exp1.b2" });
  });
  it("fails when the output has no end state", () => {
    expect(removedNotCitedGrader(evalCase, { coverage: [], questions: [] }).pass).toBe(false);
  });
});

describe("the Condensing Graders", () => {
  it("do nothing for a case with no onePage expectation", () => {
    const plain: EvalCase = { ...evalCase, expectations: { coverage: {} } };
    const bare: TrialOutput = { coverage: [], questions: [] };
    for (const grader of [onePageGrader, noEmptiedJobGrader, onlyBulletsRemovedGrader, removedNotCitedGrader]) expect(grader(plain, bare).pass).toBe(true);
  });
  it("never put CV text in a critique", () => {
    const bullets = evalCase.cv.experience[2]!.bullets.map((b, i) => remove(b.id, i + 1));
    const critiques = [
      noEmptiedJobGrader(evalCase, stored(bullets)).critique,
      onlyBulletsRemovedGrader(evalCase, withoutSkill2()).critique,
      removedNotCitedGrader(evalCase, stored([remove("exp1.b1", 1)])).critique,
    ].join(" ");
    for (const text of ["Ilse", "berth", "Tidewater", "Planning:"]) expect(critiques).not.toContain(text);
  });
});
