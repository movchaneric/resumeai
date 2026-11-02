// Case 3b (made up): the same must-have Soft Skill, but the CV only says what was built. Unmet, and asked.
// A partially_met verdict fails: a Soft Skill is met or unmet. (The product's Soft Skill rule turns a partially_met
// answer into unmet, so only a Judge that says met without an Item describing the behaviour fails this case.)
import { CvSchema, JobProfileSchema } from "@resume-ai/shared";
import type { EvalCase } from "../evalCase.js";

export const ownershipNotDescribed: EvalCase = {
  id: "04-ownership-not-described",
  title: "Soft Skill with only built-a-thing bullets is unmet and asked",
  tags: ["regression"],
  mode: "step",
  today: "2026-06-15",
  cv: CvSchema.parse({
    contact: { id: "contact", name: "Wynne Castellar", headline: "Software developer", email: "wynne@example.com", phone: null, location: null, links: [] },
    summary: null,
    experience: [
      {
        id: "exp1",
        company: "Fenwick Tideworks",
        title: "Software Developer",
        location: null,
        dates: { start: "2022-09", end: null, current: true },
        bullets: [
          { id: "exp1.b1", text: "Built an internal dashboard for the dispatch team" },
          { id: "exp1.b2", text: "Built a report page that lists late deliveries" },
        ],
      },
    ],
    education: [],
    skills: [{ id: "skill1", text: "TypeScript" }],
    projects: [],
    certifications: [],
    additionalSections: [],
  }),
  jobProfile: JobProfileSchema.parse({
    title: "Product Engineer",
    company: "Ingleside Labels",
    requirements: [
      { id: "req1", text: "Ownership of features end to end", source: "You own features from idea to launch", kind: "soft_skill", importance: "must_have" },
    ],
  }),
  expectations: {
    coverage: { req1: "unmet" },
    mustAsk: ["req1"],
  },
};
