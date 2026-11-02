import { describe, expect, it } from "vitest";
import { CvSchema, JobProfileSchema } from "@resume-ai/shared";
import { EVAL_CASES } from "./cases/index.js";

describe.each(EVAL_CASES.map((c) => [c.id, c] as const))("Eval Case %s", (_id, c) => {
  it("parses against the shared schemas", () => {
    expect(CvSchema.safeParse(c.cv).success).toBe(true);
    expect(JobProfileSchema.safeParse(c.jobProfile).success).toBe(true);
  });
  it("has a pinned today", () => {
    expect(c.today).toMatch(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
    expect(Number.isNaN(new Date(`${c.today}T00:00:00Z`).getTime())).toBe(false);
  });
  it("has exactly one of regression and capability, and a mode", () => {
    expect(c.tags.filter((t) => t === "regression" || t === "capability")).toHaveLength(1);
    expect(["step", "run"]).toContain(c.mode);
  });
  it("has at least one expectation, and only names Requirements of its Job Profile", () => {
    const e = c.expectations;
    const named = [...Object.keys(e.coverage ?? {}), ...(e.mustAsk ?? []), ...(e.neverAsk ?? []), ...(e.startMonthQuestionFor ?? []), ...Object.keys(e.afterAnswers?.coverage ?? {})];
    const plantedIds = Object.keys(e.plantedRejectedBy ?? {});
    expect(named.length + plantedIds.length + (e.keptPassStage1 ? 1 : 0) + (e.onePage ? 1 : 0)).toBeGreaterThan(0);
    const known = new Set<string>(c.jobProfile.requirements.map((r) => r.id));
    for (const id of named) expect(known.has(id), id).toBe(true);
  });
});

describe.each(EVAL_CASES.filter((c) => c.steps !== undefined).map((c) => [c.id, c] as const))("Eval Case %s steps", (_id, c) => {
  it("plants Changes that its expectation names, and only when it validates them", () => {
    const planted = new Set((c.plantedTailor ?? []).map((p) => p.id as string));
    const named = Object.keys(c.expectations.plantedRejectedBy ?? {});
    for (const id of named) expect(planted.has(id), id).toBe(true);
    if (planted.size > 0) expect(c.steps).toContain("planted");
    if (c.expectations.keptPassStage1) expect(c.steps).toContain("tailor");
  });
});

describe("EVAL_CASES", () => {
  it("is non-empty, with unique ids that start with their number", () => {
    expect(EVAL_CASES.length).toBeGreaterThan(0);
    expect(new Set(EVAL_CASES.map((c) => c.id)).size).toBe(EVAL_CASES.length);
    for (const c of EVAL_CASES) expect(c.id).toMatch(/^[0-9]{2}-[a-z0-9-]+$/);
  });
});
