# Spec: Tailor a CV button above the My Runs list

## Goal
On My Runs, a person who already has Runs sees the same "Tailor a CV" button above the list that the empty state shows. Starting a new Run is then one click from the list.

## Goals in plain words
- AC1: With Runs, a "Tailor a CV" button sits above the list.
- AC2: The button looks the same as the empty-state one and goes to the start page.
- AC3: The empty, loading and error views stay as they are.
- AC4: The page still passes the accessibility check.

## Acceptance criteria
- [ ] AC1: When My Runs has at least one Run, a link named "Tailor a CV" shows after the "My Runs" heading and before the list of Runs.
- [ ] AC2: That link goes to `/` and uses the same classes as the empty-state link. Both links come from one shared definition.
- [ ] AC3: The empty state (no Runs) still shows "No Runs yet" and one "Tailor a CV" link to `/`. The loading and error states show no such link.
- [ ] AC4: The list still has one `listitem` per Run, and the page has no serious or critical axe violations.

## Screens
- AC1, AC2: My Runs (`/runs`), signed in, with two Runs from `serveMyRuns` · 390px and 1280px · the "Tailor a CV" button sits between the "My Runs" heading and the first row. It is at least 48px tall, left-aligned, with a dark fill and light text, the same as the empty state. It does not overlap the rows.

## Approach
- Edit `frontend/src/features/myRuns/MyRunsScreen.tsx`. Move the link's markup into a small local component, for example `TailorLink`, in the same file. Use it in the empty branch and in the list branch, where it goes before the `<ul>`. The `Frame` gap spaces it from the list. The link must stay outside the `<ul>`, so the listitem count stays correct.
- Change `frontend/test/features/myRuns/myRuns.test.tsx`:
  - In the "lists rows newest first…" test, or in a new test, assert that the "Tailor a CV" link has `href="/"`. Also assert that it comes before the first row, for example with `compareDocumentPosition`, and that `expectNoSeriousViolations` passes.
  - Keep the empty-state test. Add an assertion that exactly one link is found.

## Out of scope
Run rows, the start page, the account menu, and any backend, API or shared change.

## Risks
Moving the link into the `<ul>` would break the `listitem` counts in existing tests. Don't change the empty-state markup or text. No new `fetch` calls and no raw hex colors.
