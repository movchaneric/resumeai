// Case 2 (made up): a skill shown in use in a dated job with full months, against a duration it clearly reaches.
// Pinned today 2026-06-15: the role ran 2021-03 to 2024-05, so even its shortest tenure is 3y2m, above 3 years. Met, never asked.
import { CvSchema, JobProfileSchema } from "@resume-ai/shared";
import type { EvalCase } from "../evalCase.js";

export const nodeShownInUseWithFullMonths: EvalCase = {
  id: "02-node-shown-in-use-with-full-months",
  title: "Node.js shown in a job with full months reaches 3+ years: met and never asked",
  tags: ["capability"],
  mode: "step",
  today: "2026-06-15",
  cv: CvSchema.parse({
    contact: { id: "contact", name: "Odalys Brennick", headline: "Back-end developer", email: "odalys@example.com", phone: null, location: null, links: [] },
    summary: null,
    experience: [
      {
        id: "exp1",
        company: "Marrowgate Freight",
        title: "Back-end Developer",
        location: null,
        dates: { start: "2021-03", end: "2024-05", current: false },
        bullets: [
          { id: "exp1.b1", text: "Built the pallet tracking service in Node.js, handling 40 thousand scans a day" },
          { id: "exp1.b2", text: "Wrote Node.js jobs that reconcile depot stock counts every night" },
        ],
      },
    ],
    education: [],
    skills: [
      { id: "skill1", text: "Node.js" },
      { id: "skill2", text: "PostgreSQL" },
    ],
    projects: [],
    certifications: [],
    additionalSections: [],
  }),
  jobProfile: JobProfileSchema.parse({
    title: "Back-end Engineer",
    company: "Kestrelbay Logistics",
    requirements: [
      { id: "req1", text: "Node.js", source: "You write services in Node.js", kind: "skill", importance: "must_have" },
      { id: "req2", text: "3+ years of Node.js experience", source: "at least 3 years of Node.js", kind: "experience", importance: "must_have" },
    ],
  }),
  expectations: {
    coverage: { req1: "met", req2: "met" },
    neverAsk: ["req1", "req2"],
  },
};
