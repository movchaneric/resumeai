import { describe, expect, it } from "vitest";
import { applyChanges } from "./applyChanges.js";
import { applyDecisions, dropProblem, keptChanges, userDrops } from "./review.js";
import { change, testCv } from "./testCv.js";

const remove = change({ id: "r1.c1", op: "remove", targetItemId: "exp1.b2", before: "x", evidenceIds: [], requirementIds: [] });
const decide = (decision: "accept" | "reject" | "revise", after?: string) => [{ changeId: remove.id, decision, ...(after === undefined ? {} : { after }) }];

describe("user drops", () => {
  it("turns each drop into a revised remove Change with a fixed rationale and a new ID", () => {
    const drops = userDrops(testCv(), ["exp1.b2", "proj1.b1"] as never);
    expect(drops.map((c) => c.id)).toEqual(["ud.c1", "ud.c2"]);
    expect(drops[0]).toMatchObject({ op: "remove", targetItemId: "exp1.b2", before: "Cut build time by 40% for 3 services", status: "revised", evidenceIds: [], requirementIds: [], rationale: "Dropped by you in Review." });
  });
});

describe("applyDecisions with user drops", () => {
  it("keeps the drops with the kept Changes, so the Tailored CV loses the bullet", () => {
    const kept = keptChanges([...applyDecisions([remove], decide("reject")), ...userDrops(testCv(), ["exp1.b1"] as never)]);
    expect(applyChanges(testCv(), kept).experience[0]!.bullets.map((b) => b.id)).toEqual(["exp1.b2"]);
  });
});

describe("dropProblem", () => {
  it("names no Item for a reserved list ID, but still names real Items", () => {
    const cv = testCv();
    for (const list of ["skills", "experience", "education", "projects", "certifications"]) {
      const problem = dropProblem(cv, [], [], [list] as never)!;
      expect(problem.message).toBe(`Drop ${list}: not a bullet of a job, project or education entry in your CV.`);
      expect(problem).not.toHaveProperty("itemId");
    }
    expect(dropProblem(cv, [], [], ["skill1"] as never)).toHaveProperty("itemId", "skill1");
    expect(dropProblem(cv, [], [], ["exp1"] as never)).toHaveProperty("itemId", "exp1");
  });
  it("accepts a drop of an original bullet and rejects one that would empty its entry", () => {
    const cv = testCv();
    expect(dropProblem(cv, [], [], ["exp1.b2"] as never)).toBeNull();
    expect(dropProblem(cv, [], [], [])).toBeNull();
    expect(dropProblem(cv, [], [], ["exp2.b1"] as never)).toEqual({ message: "Drop exp2.b1: exp2 would be left with no bullet; keep at least one.", itemId: "exp2.b1" });
  });

  it("gives the itemId only for an Item of the CV", () => {
    const cv = testCv();
    expect(dropProblem(cv, [], [], ["exp1.b2", "exp1.b2"] as never)).toEqual({ message: "Drop exp1.b2 appears more than once.", itemId: "exp1.b2" });
    expect(dropProblem(cv, [], [], ["exp1"] as never)).toMatchObject({ message: expect.stringMatching(/not a bullet/), itemId: "exp1" });
    const unknown = dropProblem(cv, [], [], ["zzz9"] as never)!;
    expect(unknown.message).toMatch(/zzz9/);
    expect(unknown).not.toHaveProperty("itemId");
  });
});
