# Spec: Countdown to deletion on the Done screen

## Goal
The Done screen's footnote now counts down to when the Run is deleted, e.g. "Deleted automatically in 7 days (23 Dec 2026)", instead of only giving a date. People see at a glance how long they have left to download their CV. The count comes from the Run's own `expiresAt`, so it is right for Guest Runs and Owned Runs.

## Goals in plain words
- AC1: The Done screen says how many days are left before the Run is deleted, and the date.
- AC2: When one day is left it says "in 1 day", and on the last day it says "today".
- AC3: The count never goes below zero, and it follows the viewer's own calendar days.

## Acceptance criteria
- [ ] AC1: For a completed Run whose `expiresAt` is N calendar days after today (N ≥ 2), the Done footnote reads "Deleted automatically in N days (<medium date>)", e.g. "Deleted automatically in 7 days (23 Dec 2026)". The date uses the app's existing `formatExpiry` format (day month year, not "Dec 23, 2026").
- [ ] AC2: With 1 calendar day left it reads "Deleted automatically in 1 day (<date>)" (singular). When `expiresAt` falls on today's calendar date it reads "Deleted automatically today (<date>)".
- [ ] AC3: Days are whole calendar days between today's date and the `expiresAt` date, both in the viewer's time zone (not 24-hour blocks). If `expiresAt` is already past, the count is clamped to 0 and the footnote reads "today"; no negative or "-1" text is ever shown.
- [ ] AC4: The number comes from `run.expiresAt` (no hard-coded 7). Nothing else changes: the My Runs list, the backend and other screens keep their current expiry text, and `formatExpiry` is unchanged.

## Screens
- AC1: Done screen (completed Run, `expiresAt` 7 days ahead) · 390px and 1280px · footnote at the bottom of the screen reads "Deleted automatically in 7 days (<date>)" on one muted small line, fully visible, no overflow or horizontal scroll.
- AC2: Done screen (completed Run, `expiresAt` today) · 390px · footnote reads "Deleted automatically today (<date>)".

## Approach
- `frontend/src/features/done/stats.ts`: add a pure `daysUntil(iso, now = new Date(), timeZone?)` that takes the calendar date (year, month, day) of each in the time zone (via `Intl.DateTimeFormat` with `timeZone`, defaulting to the browser's), and returns the whole-day difference clamped to ≥ 0 (compute with `Date.UTC` of those parts). Add `expiryLine(iso, now?, locale?, timeZone?)` returning "Deleted automatically in N days (date)" / "in 1 day (date)" / "today (date)", built with `formatExpiry`. Keep `formatExpiry` as is (My Runs uses it).
- `frontend/src/features/done/DoneScreen.tsx` line ~200: render `<p …>{expiryLine(run.expiresAt)}</p>` in place of the old text (keep classes).
- Tests:
  - `frontend/test/features/done/stats.test.ts`: `daysUntil` and `expiryLine` with fixed `now`, `locale` "en-GB" and zone "UTC": 7 days, 2 days, 1 day, same day, past date (clamped), a case where fewer than 24 hours but a different calendar date gives 1 day, and a case in a non-UTC zone (e.g. "Pacific/Auckland") where the calendar date differs from UTC.
  - `frontend/test/features/done/DoneScreen.test.tsx`: replace the `/^Deleted automatically on .+\.$/` assertion with one on `/^Deleted automatically (in \d+ days? |today )\(.+\)$/`; use `vi.useFakeTimers({ toFake: ["Date"] })` / `vi.setSystemTime` (or set `expiresAt` relative to now in the `runView` override) to assert the 7-day, 1-day and today wordings. Keep the axe check.
- Update the footnote line in `docs/slices/07b-frontend-core/design-system/pages/done.md` only if wanted; not required.

## Out of scope
Backend, time-to-live values, the My Runs list, any other screen that shows expiry, live updating of the label while the page stays open, locale changes.

## Risks
Time-zone and daylight-saving edges: avoid dividing milliseconds by 86 400 000 on local times; use UTC of calendar parts. Fake timers must not break MSW or TanStack Query in the screen test (fake only `Date`). Must not change `formatExpiry`'s output or the `RunRow` My Runs text. `frontend/test/architecture.test.ts` rules apply (use `@/` imports, no raw hex).
