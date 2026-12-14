# Page: Done (`/runs/:id`, status `completed`)

Direction B. Mockup board: "B · Done".

## Purpose
Hand over the Tailored CV and show the outcome honestly, including when the Review lowered the score.

## Layout
- One centred column, 640px max, text centred.
- A 56px green check circle, then **"Your tailored CV is ready"**, with "Senior Backend Engineer at Northwind Labs · one page" below it.
- **The score:**
  - before (24px, `--fg-3`) → the final after (64px, 700), with the delta chip;
  - the caption: "Match Score, before and after".
  - **When the delta is ≤ 0,** a neutral chip instead of a green one, plus the line "Your Review kept fewer of the Changes, so the score moved less. The CV still says only what's true."
- **Two full-width buttons side by side:** "Download PDF" (primary) and "Download Word" (secondary). They are links to `download.pdf` and `download.docx` with `download` attributes, and show a short busy state.
  - **A 409 `CV_TOO_LONG`:** "This CV can't fit on one page with your choices." / "Download it anyway as Word, or start a new Run with a shorter CV."
- **Three stat tiles,** counted from the kept Changes and `requirements`: "rewordings kept", "bullets added" and "must-haves met".
- **Gap summary** (under the tiles, above the links): a plain surface card headed "3 must-haves not fully met" in a 17px bold heading (singular: "1 must-have not fully met"; the number is must-haves total minus met). It lists up to five must-haves not met, unmet before partially met, in the order of `requirements` within a verdict. Each row has the text, then the "Confirmed Gap" chip where it applies, then the verdict after tailoring. Rows are separated by a thin `line` divider, with none above the first. The verdict is right-aligned and wraps below the text on a narrow screen. Past five, a button "and N more", at least 44px high, opens the full list and moves focus to its heading.
- **Without must-have gaps,** one line of text replaces the card: "Your CV meets every Requirement.", "All must-haves met. 2 nice-to-haves are not fully met." or, with no must-haves in the job, "2 nice-to-haves are not fully met." ("1 nice-to-have is not fully met." for one). The line starts with an 18px green check icon, hidden from screen readers.
- **Links:**
  - "See all Requirements" (first; "Hide Requirements" while open) opens the full list under the links row, above the CV. It has the heading "Requirements" and two groups, "Must-have" and "Nice-to-have" (an empty group is left out). Rows run unmet, partially met, met. Each row shows the text, the verdict before and after, the "Confirmed Gap" chip and a "Why this verdict" disclosure with the reason and the Evidence texts (hidden when there is neither). It opens and closes independently of "See what changed";
  - "See what changed" opens the CV in read-only suggesting mode, kept Changes only;
  - "Tailor for another job" goes to `/`;
  - "Delete this Run now" (danger) confirms first.
- **Footnote:** "Deleted automatically on 3 Nov." (from `expiresAt`).
