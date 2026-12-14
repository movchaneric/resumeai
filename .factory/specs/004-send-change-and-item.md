# Spec: Change and Item IDs on INVALID_REVIEW errors

## Goal
When the server rejects a Review (submit, `POST /runs/:id/review`) or a fit preview (`POST /runs/:id/review/preview`) with 400 `INVALID_REVIEW`, the browser today works out which Change or Item the problem concerns by searching the message text (`invalidReviewTarget` in `frontend/src/features/review/useFitPreview.ts`). Rewording a message in `backend/src/tailoring/review.ts` or `shared/src/review.ts` would then silently stop the Review screen from selecting the named Change card. This Job has the server send the IDs as fields of the error body (`changeId`, `itemId`, through `ApiError`'s existing `details`), and the frontend reads those fields instead of parsing the message. The user sees exactly what they see today. The status, the code and every message text stay as they are.

## Acceptance criteria
- [ ] AC1: For a decision problem about a Change the Run has, the 400 `INVALID_REVIEW` body has `changeId` equal to that Change's ID, on both submit and preview. This covers a repeated decision, a missing decision ("No decision for Change …"), the wrong revision fields, empty `after`, revising a remove, and a stage-1 rejection of a revision. A decision for a Change the Run does not have ("this Run has no such Change") has no `changeId`.
- [ ] AC2: For a drop problem, the body has `itemId` equal to the dropped Item the message names, but only when that ID is an Item of the Run's CV (the original CV, or the CV with every Change applied). When the message also names a Change ("Change c3 already removes it", "reject its Change c5 to drop it"), the body also has that `changeId`. For the last-bullet rule, `itemId` is the dropped bullet the message names. A drop of an ID that is in neither CV has no `itemId`.
- [ ] AC3: Errors that concern no Change or Item have no `changeId` and no `itemId` in the body: `decisions` or `drops` not a list, "Decision N is not valid", "This Run has nothing to review". In every case the body's `code` (`INVALID_REVIEW`), the HTTP status (400) and the `message` are the same as before this Job.
- [ ] AC4: On a 400 `INVALID_REVIEW` at submit, `ReviewTopBar` selects the Change given by the response's `changeId` field and shows the message in the alert, as it does today. When the body has no `changeId`, or its message names a Change ID but the `changeId` field is absent, no Change is selected and the message is still shown.
- [ ] AC5: On a 400 `INVALID_REVIEW` from the preview, `useFitPreview` returns `{ kind: "invalid", message, changeId, itemId }`, with `changeId` and `itemId` taken from the response fields (`null` when a field is absent or not a string). The message text is never parsed. `invalidReviewTarget` no longer exists.
- [ ] AC6: The drop refusal words shown in the browser are unchanged. `canDrop(...).reason` is still the shared drop rule's message string, and `explainDrop` (`dropCopy.ts`) maps every drop message to the same kind and words as before.

## Approach
- **Shared (`shared/src/review.ts`):** add and export a type for a review problem, `{ message: string; changeId?: ChangeId; itemId?: ItemId }`, using the existing ID types from `common.js`/`change.js`. `dropProblem` returns that type, or `null`. Each `return` keeps its message text exactly as it is now and adds `itemId` (the drop ID, only when it is in `allIds(original)` or `allIds(applyChanges(original, changes))` from `cvItems.ts`). It also adds `changeId` where the message names `removing.id` or `rewriting.id`. For the last-bullet rule, `itemId` is `dropped.id`. Update the JSDoc.
- **Backend rules (`backend/src/tailoring/review.ts`):** `reviewProblem` returns the same problem type, or `null`. Messages stay byte-for-byte the same. Add `changeId` for the decision rules about a known Change: the repeated decision only when the ID is known, then the missing decision, the field and op checks, and the stage-1 rejection. The unknown-Change rule carries no `changeId`. Pass `dropProblem`'s result through.
- **Service (`backend/src/services/runs.ts`, `validateReview`):** when `reviewProblem` returns a problem, throw `new ApiError("INVALID_REVIEW", problem.message, { details })`. `details` holds only the `changeId`/`itemId` that are present. The schema-level `invalid(...)` throws stay without details. `errorHandler.ts` already spreads `details` into the body, so it needs no change. Submit and preview both go through `validateReview`, so both routes get the fields.
- **Frontend:**
  - `frontend/src/features/review/rules.ts`: `dropsProblem` returns the problem's `message` (or `null`), so `canDrop`, `state.ts` and `dropCopy.ts` keep working on strings. Alternatively, `dropsProblem` returns the object and `canDrop` takes `.message`; either is fine as long as `CanDrop.reason` stays a string.
  - `useFitPreview.ts`: delete `invalidReviewTarget` and its `TOKEN` regex. `toPreviewError` reads `error.details.changeId` / `error.details.itemId`, and uses each one only if it is a string, else `null`. Remove the `invalidReviewTarget` export from `features/review/index.ts`.
  - `topbar/ReviewTopBar.tsx`: read `changeId` from `error.details` in the same way. Update the doc comments that say the backend sends no `details`.
- **Tests:**
  - `shared/src/review.test.ts`: `dropProblem` cases assert `message` plus `itemId`/`changeId` for each rule, including an unknown ID with no `itemId`. Existing `toMatch` checks move to `.message`.
  - `backend/test/tailoring/review.test.ts`: adapt the assertions to `.message`. Add `changeId`/`itemId` assertions per rule, and check that unknown-Change and schema problems have none.
  - `backend/test/routes/review.test.ts` and `backend/test/routes/reviewFit.test.ts`: assert `res.body.changeId` / `res.body.itemId` on submit and preview for a decision problem and a drop problem. Assert they are absent for "decisions not a list" and for an unknown changeId. Assert that the code and messages are unchanged.
  - `frontend/test/features/review/useFitPreview.test.tsx`: the MSW handlers return `changeId`/`itemId` fields. Add a case where the message names `c5` but the body has no `changeId`, and expect `changeId: null`. Delete the `invalidReviewTarget` describe block.
  - `frontend/test/features/review/topbar/ReviewTopBar.test.tsx` and `ReviewScreenSubmit.test.tsx`: the 400 handlers send `changeId`. Add a case with no `changeId` in which no card is selected.
  - `ReviewScreen.test.tsx` (preview 400 handler): add `changeId`.
  - `dropCopy.test.ts` and `state.test.ts`: adapt to the new `dropProblem` return shape. Their expectations stay the same.
- Postman example (`postman/resume-ai.postman_collection.json`): optionally add the fields to the `INVALID_REVIEW` example. Note in `docs/slices/07c-review/handoff.md` item 1 that it is resolved only if the repo's workflow expects it.

## Out of scope
- Rewording any message, or changing the `INVALID_REVIEW` status or code.
- New validation rules or changes to the existing ones.
- Anything the user sees changing: no new UI, no item-level highlight for `itemId`.
- `frontend/src/features/done` (not touched at all).
- `INVALID_ANSWERS` and other error codes.
- Changes to `errorHandler.ts` or `ApiError` itself.

## Risks
- **`dropCopy.ts` matches on message text.** Any change to the drop message strings breaks the refusal words. The messages must stay byte-for-byte identical, so `dropCopy.test.ts` must pass with its expectations unchanged.
- **The shared `dropProblem` changes return type.** Every caller must be updated: backend `reviewProblem`; frontend `rules.ts`, `state.ts` (it compares against `null`) and `dropCopy.test.ts`. A missed caller that checks the result for truthiness or uses it as a string would fail typecheck, so run `pnpm typecheck` across all packages. Rebuild shared before the backend and frontend tests.
- **Leaking user data.** The messages never echo the user's text, and `details` must not either. Only IDs go in, and an `itemId` goes in only when it is an Item of the Run's CV, so an arbitrary string sent as a drop is never reflected back.
- **Layer rules.** `tailoring/` must not import Express. Only the service builds `ApiError`. The frontend reads `details` only through the `ApiError` from `@/api`. `backend/test/architecture.test.ts` and `frontend/test/architecture.test.ts` must still pass.
- **No other behaviour changes.** The Review flow, `reviewFit`, `CV_TOO_LONG` handling and the preview debounce stay as they are.
