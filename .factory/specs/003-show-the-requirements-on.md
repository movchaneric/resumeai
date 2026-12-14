# Spec: Requirements on the Done screen

## Goal
After a Run, the Done screen names the must-haves that are not fully met, with their verdicts. It also lets the user open the full Requirement list on the same page. Each row in the list shows the verdicts before and after, the reason and the cited Evidence. Today Done shows only "5/8 must-haves met", and the checklist is only in the Review, which is over by then. Frontend only: the `completed` `RunView` already carries `requirements`, `cv`, `originalCv` and `userEvidence`.

## Acceptance criteria
- [ ] AC1: With 5 of 8 must-haves met, Done shows a plain surface card (`bg-surface`, `ring-1 ring-line`, no warning color) headed "3 must-haves not fully met". It sits under the three stat tiles and above the links row. The card lists exactly those three must-haves, unmet before partially met, with ties in the order of `requirements`. Each line has the text and the verdict after tailoring, as "unmet" or "partially met", in the Review checklist's words and colors. The number is must-haves total minus must-haves met, so it always agrees with the "must-haves met" tile.
- [ ] AC2: A must-have that is a Confirmed Gap and not met shows the "Confirmed Gap" chip, in the summary and in the full list.
- [ ] AC3: With exactly five must-haves not met, all five show and there is no "and N more". With ten, five show, followed by a button "and 5 more" (N is the number not shown).
- [ ] AC4: With one must-have not met, the heading is "1 must-have not fully met".
- [ ] AC5: When no must-have is unmet, one line of text replaces the card, with no card. Every Requirement met gives "Your CV meets every Requirement." All must-haves met and 2 nice-to-haves not met gives "All must-haves met. 2 nice-to-haves are not fully met." No must-haves in the job and 2 nice-to-haves not met gives "2 nice-to-haves are not fully met." For one, "1 nice-to-have is not fully met." applies in both of the last two cases.
- [ ] AC6: A button "See all Requirements" comes first in the links row, before "See what changed", in every case. While the list is open it reads "Hide Requirements". The list starts closed. The button has a correct `aria-expanded` and `aria-controls` pointing at the list's id.
- [ ] AC7: The open list sits under the links row, with the heading "Requirements" (focusable programmatically). It has two groups, "Must-have" then "Nice-to-have", and an empty group is not shown. In each group the rows run unmet, partially met, met, keeping the order of `requirements` within a verdict. Each row shows the text, the verdict before and after, and the "Confirmed Gap" chip where it applies. Rows start closed.
- [ ] AC8: "Why this verdict" opens the reason and the Evidence texts: the Item's text in the Tailored CV (or the original CV, as in the Review), or the user's own Answer for User Evidence. An Evidence ID with no text is skipped. A row with no reason and no Evidence text does not show the button.
- [ ] AC9: "and N more" opens the list if it is closed and moves keyboard focus to the list's heading. If the list is already open, it only moves the focus.
- [ ] AC10: "Requirements" and "See what changed" open and close independently, each with its own button. With both open, the Requirements come above the CV.
- [ ] AC11: The existing Review tests pass without being edited. The Review checklist keeps the order of `requirements`, its hover/focus highlighting, its "May change" chip and its drawer.
- [ ] AC12: Everything new works with the keyboard alone, and at 375px wide nothing scrolls sideways (long Requirement text wraps).
- [ ] AC13: The Done screen passes the axe check (serious or critical) with the list closed, with it open and a row expanded, and in the no-gaps case. It still has exactly one `role="status"` region.

## Approach
- `frontend/src/features/done/stats.ts`: add pure functions next to `doneStats`. They give:
  - the must-have gap list in summary order (unmet, then partially met, then original order);
  - the heading text, with the singular and plural forms;
  - the count not shown beyond five;
  - the no-gap line for the three cases of the table in AC5, with singular and plural nice-to-have forms;
  - the two grouped, gap-first lists for the full list.
  Count must-haves as `importance === "must_have"` and nice-to-haves as every other importance, as `doneStats` and `ChecklistDrawer` do.
- `frontend/src/features/review/`: move `Row` and `Verdict` out of `topbar/ChecklistDrawer.tsx` into a shared file, for example `RequirementRow.tsx`. Move the Evidence-text lookup with them: the `itemTexts(originalCv)` + `itemTexts(cv)` + `userEvidence` map, as a pure helper or hook. Export both from `features/review/index.ts`.
  - The hover/focus highlight (`citing`, `onHighlight`) and the "May change" chip become optional props.
  - Keep the Review's markup and behaviour identical.
  - Hide "Why this verdict" when there is no reason and no Evidence text. If that would change the Review, make it opt-in (a prop that Done sets) so Review behaviour stays unchanged.
  - `ChecklistDrawer` imports the shared row and lookup. Do not copy the row.
- `frontend/src/features/done/DoneScreen.tsx`:
  - Add the gap summary card, or the no-gap line, between the tiles and the links row.
  - Add the `showRequirements` state and the "See all Requirements" / "Hide Requirements" button, first in the links row.
  - Render the list under the links row, above the "what-changed" block, with a heading ref (`tabIndex={-1}`) for focus.
  - "and N more" sets the list open and focuses the heading after render (effect or `flushSync`).
  - The Done component may be split into small files in `features/done/` (for example `GapSummary.tsx`, `RequirementList.tsx`), PascalCase.
- Use color tokens only, `@/` imports, and no network access. Use the words Requirement, Evidence, Confirmed Gap and Run.
- Tests:
  - Add to `frontend/test/features/done/stats.test.ts` for the pure functions: ordering, ties, counts, singular and plural forms, the three no-gap cases, grouping, and an empty group.
  - Extend `frontend/test/features/done/DoneScreen.test.tsx` for AC1–AC10 and AC13, with made-up views from `test/fixtures/runViews.ts` (`runView("completed", { requirements, ... })`; add a small helper there if needed). Use no real CV text. Include the User Evidence Answer case (a `userEvidence` entry cited by `evidenceIds`).
  - Existing Review tests stay unedited and must pass.
- Docs: update `docs/slices/07b-frontend-core/design-system/pages/done.md`. Add the gap summary, the line shown without gaps, the full list and the new first link.

## Out of scope
- API, shared schemas, database, prompts, the Match Score.
- How the Review screen looks or behaves.
- Advice on closing a gap.
- My Runs and the downloaded CV.
- A new glossary term or an ADR.

## Risks
- The row refactor can break the Review's highlight, its "May change" chip or its drawer. The builder must not edit the existing Review tests, and `frontend/test/architecture.test.ts` must still pass.
- `ChecklistDrawer` already imports types from `@/features/review` (the index). A new export from the index must not create a runtime import cycle. Import the shared row directly from its file inside `features/review`.
- A second `role="status"` region would break AC13. Do not add one.
- Focus moving on "and N more" can fail if the heading is not mounted yet. Focus after the list has rendered.
- The row ids (`req-<id>-detail`) must stay unique if a row is rendered in the Review and on Done. They are never on screen together.

## Changes from the plan
- None.
