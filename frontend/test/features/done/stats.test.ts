import { describe, expect, it } from "vitest";
import { doneStats, formatExpiry, gapHeading, hiddenGapCount, mustHaveGaps, noGapLine, requirementGroups } from "@/features/done/stats";
import { req, runView } from "../../fixtures/runViews";
import type { RequirementCoverageSummary } from "@resume-ai/shared";

const R = (...rs: ReturnType<typeof req>[]) => rs as unknown as RequirementCoverageSummary[];
const ids = (rs: { id: string }[]) => rs.map((r) => r.id);

describe("formatExpiry", () => {
  it("formats the medium date in a fixed locale and zone", () => {
    expect(formatExpiry("2026-11-03T10:00:00.000Z", "en-GB", "UTC")).toBe("3 Nov 2026");
  });
});

describe("doneStats", () => {
  it("counts only kept rewordings and additions, and the met must-haves", () => {
    const base = { rationale: "r", evidenceIds: ["b1"], requirementIds: ["r1"] };
    const run = runView("completed", {
      changes: [
        { ...base, id: "c1", op: "replace", targetItemId: "b1", before: "a", after: "b", status: "accepted" },
        { ...base, id: "c2", op: "replace", targetItemId: "b1", before: "a", after: "b", status: "revised" },
        { ...base, id: "c3", op: "replace", targetItemId: "b1", before: "a", after: "b", status: "rejected" },
        { ...base, id: "c4", op: "add", parentId: "exp1", after: "x", status: "accepted" },
        { ...base, id: "c5", op: "add", parentId: "exp1", after: "x", status: "rejected" },
      ],
    });
    expect(doneStats(run)).toEqual({ rewordingsKept: 2, bulletsAdded: 1, mustHavesMet: 1, mustHaves: 1 });
  });
});

describe("gap helpers", () => {
  it("orders must-have gaps unmet first, ties in the original order, and skips met and nice-to-have", () => {
    const rs = R(req("a", "partially_met"), req("b", "unmet"), req("c", "met"), req("d", "unmet"), req("e", "unmet", { importance: "nice_to_have" }), req("f", "partially_met"));
    expect(ids(mustHaveGaps(rs))).toEqual(["b", "d", "a", "f"]);
  });

  it("words the heading in singular and plural", () => {
    expect(gapHeading(1)).toBe("1 must-have not fully met");
    expect(gapHeading(3)).toBe("3 must-haves not fully met");
  });

  it("counts the gaps not shown beyond five", () => {
    expect([0, 5, 6, 10].map(hiddenGapCount)).toEqual([0, 0, 1, 5]);
  });

  it("gives the three no-gap lines with singular and plural", () => {
    const nice = (id: string) => req(id, "unmet", { importance: "nice_to_have" });
    expect(noGapLine(R(req("a", "met"), req("b", "met", { importance: "nice_to_have" })))).toBe("Your CV meets every Requirement.");
    expect(noGapLine(R(req("a", "met"), nice("b"), nice("c")))).toBe("All must-haves met. 2 nice-to-haves are not fully met.");
    expect(noGapLine(R(req("a", "met"), nice("b")))).toBe("All must-haves met. 1 nice-to-have is not fully met.");
    expect(noGapLine(R(nice("b"), nice("c")))).toBe("2 nice-to-haves are not fully met.");
    expect(noGapLine(R(nice("b")))).toBe("1 nice-to-have is not fully met.");
    expect(noGapLine(R(req("a", "unmet")))).toBe("");
  });

  it("groups gap-first and leaves out an empty group", () => {
    const rs = R(req("a", "met"), req("b", "partially_met"), req("c", "unmet"), req("d", "met", { importance: "nice_to_have" }), req("e", "unmet", { importance: "nice_to_have" }));
    const groups = requirementGroups(rs);
    expect(groups.map((g) => [g.label, ids(g.items)])).toEqual([
      ["Must-have", ["c", "b", "a"]],
      ["Nice-to-have", ["e", "d"]],
    ]);
    expect(requirementGroups(R(req("a", "met"))).map((g) => g.label)).toEqual(["Must-have"]);
  });
});
