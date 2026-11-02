// Case 3a (made up): a must-have Soft Skill ("ownership of features end to end") that a bullet describes. Met, never asked.
// A partially_met verdict fails: the Soft Skill rule would turn it into unmet, which is also not allowed here.
import { CvSchema, JobProfileSchema } from "@resume-ai/shared";
import type { EvalCase } from "../evalCase.js";

export const ownershipDescribed: EvalCase = {
  id: "03-ownership-described-end-to-end",
  title: "Soft Skill described by a bullet (design to launch) is met and not asked",
  tags: ["regression"],
  mode: "step",
  today: "2026-06-15",
  cv: CvSchema.parse({
    contact: { id: "contact", name: "Pellam Dorsey", headline: "Software developer", email: "pellam@example.com", phone: null, location: null, links: [] },
    summary: null,
    experience: [
      {
        id: "exp1",
        company: "Hobbleby Print Works",
        title: "Software Developer",
        location: null,
        dates: { start: "2022-09", end: null, current: true },
        bullets: [
          { id: "exp1.b1", text: "Owned the proof-approval feature from design through launch: wrote the spec, built it, shipped it and handled the first month of support" },
          { id: "exp1.b2", text: "Fixed layout bugs in the print queue screen" },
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
    coverage: { req1: "met" },
    neverAsk: ["req1"],
  },
};
