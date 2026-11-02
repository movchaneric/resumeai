// Case 7 (Condensing, all made up): a CV of about a page and a half against a Job whose three Requirements are all met by a few bullets.
// With a Judge that meets all three, nothing is left to ask or tailor, so the Run goes straight from the first Coverage to Condensing: reword, then drop bullets, until the
// Tailored CV fits one page. The three cited bullets (exp1.b1, exp1.b2, exp2.b1) must stay, no job may lose its last bullet, and only
// bullets may go. The case grades Condensing only, so it names no Coverage verdict. Pinned today 2026-10-01; no Requirement depends on tenure.
// First real run (2026-11-02) failed one-page 0/3, 5 to 11 lines over; it stays a Capability Case until Condensing reaches one page on its own.
import { CvSchema, JobProfileSchema } from "@resume-ai/shared";
import { assignCvIds } from "@/extraction/assignIds.js";
import type { EvalCase } from "../evalCase.js";

const range = (start: string, end: string | null) => ({ start, end, current: end === null });
const job = (company: string, title: string, dates: ReturnType<typeof range>, bullets: string[]) => ({ company, title, location: null, dates, bullets });

export const longCvCondensesToOnePage: EvalCase = {
  id: "07-long-cv-condenses-to-one-page",
  title: "Long CV, few matching Requirements: Condensing fits one page without breaking its rules",
  tags: ["capability"],
  mode: "run",
  today: "2026-10-01",
  cv: CvSchema.parse(
    assignCvIds({
      contact: { name: "Ilse Quennell", headline: "Harbour operations planner", email: "ilse@example.com", phone: null, location: "Saltmere", links: [] },
      summary:
        "Operations planner with nine years of experience scheduling vessels, crews and cargo for small ports, from the first timetable drawn on paper to the shared planning board that every shift now reads before the tide turns.",
      experience: [
        job("Gullwing Port Authority", "Lead Planner", range("2022", null), [
          "Built the berth scheduling routine that assigns 40 vessels a week to quays, balancing tide windows, draught limits and crane availability.",
          "Modelled the crane and tug costs in a workbook that the finance team now uses to price every berth booking for the coming season.",
          "Introduced a daily briefing for the harbour masters, so delays at the outer anchorage are known before the first shift starts.",
          "Coached 5 junior planners through their first seasons using shadowing, written feedback and a weekly review of the hardest cases.",
          "Wrote the winter storm checklist and rehearsed it with the pilots, which shortened the closing of the harbour mouth by half a day.",
        ]),
        job("Tidewater Shipping", "Operations Analyst", range("2019", "2022"), [
          "Reported the weekly delay figures to the board in a two page summary, with the three causes that cost the most hours.",
          "Replaced the paper timetable for the ferry crossings with a shared sheet that crews could read on their phones.",
          "Cut idle time at the loading dock by 17% by moving the lorry arrival slots to match the crane shifts.",
          "Trained the dock supervisors on the new slot booking tool and collected their requests for the second release.",
          "Compared three fuel suppliers on price and delivery reliability and wrote the recommendation that the managers adopted.",
        ]),
        job("Marrowfield Ferries", "Planning Assistant", range("2016", "2019"), [
          "Drew up the crew rosters for the summer timetable, respecting rest rules and the holiday requests of 60 staff.",
          "Kept the log of schedule changes and told the ticket office about each one before the first sailing of the day.",
          "Built a small tracker for lifejacket inspections, which ended the habit of finding expired items during the audit.",
          "Handled the calls from passengers about cancelled sailings and passed the common questions to the website team.",
          "Assisted the safety officer with the yearly drill and wrote the summary that went to the insurer.",
        ]),
        job("Brinecoast Logistics", "Dispatcher", range("2014", "2016"), [
          "Sent drivers to the cold stores in the right order, using the delivery windows agreed with the fishmongers.",
          "Recorded temperature checks for each load and raised the alarm when a van reading drifted out of range.",
          "Learned the routes of the coastal villages well enough to suggest detours when the causeway flooded.",
          "Prepared the monthly mileage sheet for the accountant and corrected the entries that did not add up.",
          "Welcomed two new drivers each spring and showed them the depot, the radios and the fuel card routine.",
        ]),
        job("Halyard & Pike Chandlery", "Shop Assistant", range("2012", "2014"), [
          "Served skippers and crews at the counter and advised them on ropes, charts and spare parts for the season.",
          "Counted the stock every Friday and ordered the items that were running low from the regular suppliers.",
          "Set up the window display for the spring sale, which brought in a steady stream of first time customers.",
          "Wrote the short price list for the repair service and updated it whenever the supplier costs changed.",
          "Looked after the key cabinet and the book of loans for the rental equipment.",
        ]),
        job("Saltmere Sailing Club", "Volunteer Coordinator", range("2010", "2012"), [
          "Organised the rota for the regatta marshals and found replacements when someone fell ill the night before.",
          "Collected entry forms and fees for the junior races and kept the list of boats and sail numbers tidy.",
          "Wrote the notice for the autumn clean up of the slipway and gathered the volunteers on the day.",
          "Answered questions from parents on the club phone line during the busy weeks before the first race.",
          "Helped the treasurer match the receipts to the bank statements at the end of each season.",
        ]),
      ],
      education: [
        {
          institution: "Fenmark College",
          degree: "BA",
          field: "Maritime Studies",
          dates: range("2007", "2010"),
          bullets: ["Dissertation on how small ports share berths between ferries and cargo ships, marked with distinction.", "Student representative for the coastal studies course in the final year."],
        },
      ],
      skills: ["Planning: berth scheduling, crew rostering, timetable design", "Tools: spreadsheets, shared planning boards, slot booking systems", "Practices: daily briefings, checklists, coaching"],
      projects: [
        {
          name: "Tidegrid",
          url: null,
          dates: range("2020", "2021"),
          bullets: ["Spare time tool that lays tide tables over a ferry timetable so that late sailings show up as red cells.", "Shared the tool and a short guide with two neighbouring ports."],
        },
        {
          name: "Quaybook",
          url: null,
          dates: range("2017", "2018"),
          bullets: [
            "Small booking page for visiting yachts at the sailing club, built over a winter and still used by the harbour office today.",
            "Collected feedback from skippers and rebuilt the arrival form around their answers.",
            "Presented the page at a regional harbour meeting.",
          ],
        },
      ],
      certifications: [{ name: "Port Operations Certificate", issuer: "Example Maritime Institute", date: "2018" }],
      additionalSections: [{ title: "Talks", items: ["Talk on berth planning in small ports at a regional harbour meeting in 2024", "Workshop on writing storm checklists that crews follow, 2023", "Panel on shared timetables for ferries, 2021"] }],
    }),
  ),
  jobProfile: JobProfileSchema.parse({
    title: "Berth Planner",
    company: "Pelham Lantern Works",
    requirements: [
      { id: "req1", text: "Berth or schedule planning", source: "You plan berth schedules", kind: "skill", importance: "must_have" },
      { id: "req2", text: "Cost modelling in spreadsheets", source: "model costs in spreadsheets", kind: "skill", importance: "must_have" },
      { id: "req3", text: "Reporting to managers", source: "report delays to managers", kind: "skill", importance: "nice_to_have" },
    ],
  }),
  expectations: {
    onePage: { fits: true },
  },
};
