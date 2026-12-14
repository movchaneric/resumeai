# Spec: Polish the gap summary on the Done screen

## Goal
The gap summary card on the Done screen reads more cleanly: verdicts line up on the right, rows are separated by a thin line, the Confirmed Gap chip leads the verdict, the heading is stronger, the "and N more" button is easy to tap, and the no-gap line carries a green check. Texts, order and behaviour do not change.

## Acceptance criteria
- [ ] AC1: In each gap row the verdict sits at the right end of the row. On a narrow screen (375px) it wraps below the text. Nothing scrolls sideways at 375px.
- [ ] AC2: Rows in the gap list are separated by a 1px line in the normal line color (`line` token). The first row has no line above it.
- [ ] AC3: Where a row has the Confirmed Gap chip, it comes before the verdict in DOM order. The visible texts, the sr-only "Verdict after tailoring: " text and the row order stay the same.
- [ ] AC4: The card heading ("N must-haves not fully met") is 17px and bold.
- [ ] AC5: The "and N more" button is at least 44px high. Its text and its behaviour (open the full list, move focus to its heading) stay the same.
- [ ] AC6: When there are no must-have gaps, the line (same text from `noGapLine`) starts with an 18px green (`text-ok`) check icon with `aria-hidden="true"`. The accessible text of the line is unchanged.
- [ ] AC7: Existing Done screen tests still pass, and the axe check in them still finds no serious or critical violations.

## Approach
- Edit `frontend/src/features/done/DoneScreen.tsx` only, in the gap summary block (about lines 125–155).
  - `<ul>`: use `divide-y divide-line` and drop the gap between rows. Give each `<li>` vertical padding (for example `py-2`) so the first row has no top border.
  - `<li>`: put the text in a flexible block (`min-w-0 flex-1`, keeping `[overflow-wrap:anywhere]`). Put the chip and the verdict in a wrapper placed after it, with the chip first. Use `flex-wrap` and `sm:justify-between`, with the verdict right-aligned and wrapping under the text on a narrow screen.
  - `<h2>`: change `text-[15px]` to `text-[17px]`. Keep `font-semibold` or change it to `font-bold`; the result must be bold.
  - "and N more" button: add `min-h-11` (44px) and `inline-flex items-center`.
  - No-gap line: render `<p className="flex items-center gap-2 text-[15px] text-fg-2">` with `<Check aria-hidden="true" size={18} strokeWidth={2.5} className="text-ok" />` before `{line}`. `Check` is already imported from `lucide-react`. The existing `ProgressScreen` `StepIcon` uses the same pattern.
  - Use only theme tokens and no raw hex colors.
- Tests in `frontend/test/features/done/DoneScreen.test.tsx`, in the existing gap summary `describe` (near lines 181–225 and 283):
  - Add a test that the Confirmed Gap chip comes before the verdict in the row.
  - Add a test that the no-gap line has an `svg` with `aria-hidden="true"`, and that the line's text is unchanged.
  - Add tests for the heading and button classes (`text-[17px]`, `font-bold`, `min-h-11`) and the list's `divide-y divide-line` class.
  - Keep the existing assertions unchanged.
- Docs: update the Gap summary and "Without must-have gaps" bullets in `docs/slices/07b-frontend-core/design-system/pages/done.md`. They should say: 17px bold heading; rows separated by a thin `line` divider with none above the first; the Confirmed Gap chip before the verdict, and the verdict right-aligned, wrapping below the text on a narrow screen; the "and N more" button at least 44px high; and the no-gap line starting with an 18px green check icon hidden from screen readers.

## Out of scope
- Anything under `frontend/src/features/review`, including the `Verdict`, `RequirementRow` and `Chip` components.
- Other screens, `stats.ts` logic, the API, shared types or data.
- Changing any text, ordering or behaviour.

## Risks
- Reordering the chip and verdict must not change the accessible reading of the row, and the `Verdict` component must be used as it is.
- Wide text must still wrap, so nothing scrolls sideways at 375px. Keep `min-w-0` and `overflow-wrap`.
- Existing tests may find rows by `listitem` role and by text, so keep the `<ul>` and `<li>` structure.
- Do not touch `features/review`. `frontend/test/architecture.test.ts` still has to pass, so use `@/` imports and no raw hex colors.

## Changes from the plan
None
