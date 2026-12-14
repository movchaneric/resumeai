# Spec: Fix three small flaws on the Done screen and in review problems

## Goal
Three small fixes. On the Done screen the verdict no longer squeezes the requirement text on a phone, the "and N more" button is tall enough to tap, and a review problem about a whole list (like `skills`) no longer names it as an Item.

## Goals in plain words
- AC1: On a phone, each requirement's verdict sits on its own line under the text; on wider screens it stays beside it.
- AC2: The "and N more" button is at least 44px tall whatever the root font size.
- AC3: A review problem about a dropped whole list does not name an Item.
- AC4: Problems about real Items still name the Item.

## Acceptance criteria
- [ ] AC1: In the Done screen's must-have gap list, the verdict group wraps below the requirement text at narrow widths (full-width row) and is beside it from the `sm` breakpoint up; the requirement text keeps its full width on a phone.
- [ ] AC2: The "and N more" button has a fixed pixel minimum height of 44px (`min-h-[44px]`), not a rem-based class like `min-h-11`.
- [ ] AC3: `dropProblem` / `reviewProblem` with `drops: ["skills"]` (or any reserved list ID: experience, education, projects, certifications) returns a problem whose message is unchanged and which has no `itemId` key.
- [ ] AC4: Drops of real Items (e.g. `exp1`, `skill1`, `exp9.b1`-style known bullets, duplicates, "would be left with no bullet") still return `itemId` as before.

## Approach
- `frontend/src/features/done/DoneScreen.tsx`: on the gap `<li>`, make the verdict wrapper `basis-full` (full row) on mobile and `sm:basis-auto` from `sm`; keep the text span `min-w-0 flex-1` with `sm:` behaviour so they sit side by side on wider screens. Change the button's `min-h-11` to `min-h-[44px]`.
- `shared/src/review.ts` `dropProblem`: build `known` from item IDs only, i.e. exclude `LIST_IDS` (exported from `./cvItems.js`) from the set of IDs that earn an `itemId`. Leave messages and the validation logic untouched.
- Tests: update `frontend/test/features/done/DoneScreen.test.tsx` (line ~218) to expect `min-h-[44px]`, and assert the verdict wrapper has the narrow-screen full-row class and the `sm:` class. Add a `dropProblem` test in `shared/src` (next to the existing review tests) for `drops: ["skills"]` having no `itemId` while `skill1`/`exp1` keep it. Check `backend/test/tailoring/review.test.ts` and `backend/test/routes/reviewFit.test.ts` (drops `skill1`, `exp1`) still pass; add a `skills` case to the review test.

## Out of scope
Other Done screen content, any change to review message wording, and any change to how drops are chosen or validated.

## Risks
Jest-style class assertions are brittle; keep them to the classes named above. The builder must not change message text or the order of checks in `dropProblem`.
