# Resume AI

An app that takes a candidate's CV and a job description and produces a tailored CV that better fits that specific job, without inventing facts.

## Language

**CV**:
The candidate's original uploaded document (PDF or Word), and its standardized structured form once extracted. The original layout is discarded; the candidate's own headings guide which field content belongs to.
_Avoid_: Resume (in code and docs, pick one), profile

**Parsing**:
Reading the uploaded CV file into plain text. No model is involved; a file that cannot be read is rejected before a Run exists.
_Avoid_: Extraction (that is the next step), reading

**Extraction**:
Turning the CV text into the structured CV, and the Job Description into the Job Profile, with a model. Text is copied verbatim; dates, companies, titles and degrees must match the uploaded document.
_Avoid_: Parsing, structuring

**Section**:
A titled group of content in the CV. Core sections (contact, summary, experience, education, skills, projects, certifications) are typed; any other heading the candidate used becomes an additional section carrying that heading as its title.
_Avoid_: Block, category

**Item**:
A single addressable piece of CV content, such as one job, one bullet, or one skill. Every Item has a stable ID that never changes during a run, and Changes and Evidence refer to Items by that ID.
_Avoid_: Entry, node, element

**Headline**:
The line under the candidate's name that says what they are ("Software engineer"). Part of the contact details, extracted verbatim, and never changed or removed by tailoring.
_Avoid_: Title (that is a job's title), tagline

**Job Description**:
The raw text of the target job posting supplied by the candidate.
_Avoid_: JD, posting, vacancy

**Job Profile**:
The Job Description in structured form: title, company, and its list of Requirements. It is cached per Job Description text (ADR 0007), so every Run on the same text gets the same Requirements.
_Avoid_: Parsed job, job data

**Run**:
One end-to-end tailoring session for a single CV and Job Description, from upload to exported Tailored CV. A Run is either a Guest Run or an Owned Run, is addressed by an unguessable ID, and is deleted after its time-to-live or on demand.
_Avoid_: Session, job, task, thread

**Guest Run**:
A Run with no Account. Anyone with its link can open it, and it is deleted after the short time-to-live.
_Avoid_: Anonymous run, public run

**Owned Run**:
A Run that belongs to an Account: one started while signed in, or a Guest Run that the same browser started and handed over at sign-in. Only that Account, signed in, can open it; to anyone else it does not exist. It lives longer than a Guest Run, is listed in My Runs, and is deleted with its Account.
_Avoid_: Saved run, private run

**Account**:
A person's sign-in identity: a name, an email, and one or more ways to sign in (a password, Google). Accounts are optional; a guest can do everything except keep a list of Runs.
_Avoid_: User (the plain word for whoever uses the app), profile (clashes with Job Profile), member

**My Runs**:
The list of an Account's Owned Runs, newest first.
_Avoid_: History, dashboard

**Pause**:
A point where a Run waits for the user: for Answers to its Questions, or for review of its Changes. A Pause is durable; it ends only when the user acts or the Run's time-to-live runs out.
_Avoid_: Interrupt, wait, hold

**Review**:
The Pause where the user decides on every Change at once: accept, reject, or revise it. A Run has one Review, and it is final: the Tailored CV is built from the accepted and revised Changes, and the Match Score is brought up to date for it. The user may also drop bullets in the Review (never a job's last), and the result must fit one page unless no choice of decisions could make it fit; a preview shows the fit before submitting.
_Avoid_: Approval, sign-off, edit (edit means a user's revision of one Change)

**Interrupted Run**:
A Run that a server stop cut off and that could not be resumed from where it was. It is final: the user starts a new Run. A Run a stop cut off that could be resumed simply carries on and is not an Interrupted Run.
_Avoid_: Crashed run, paused run, failed run (failed means the work itself broke)

**Confirmed Gap**:
A Requirement the user has said they cannot satisfy. It is not asked about again, the tailor does not target it, and it counts toward the point where no further improvement is possible. Its Coverage verdict is unchanged.
_Avoid_: Skipped question, missing skill

**Tailored CV**:
A new CV generated from the candidate's CV, adjusted to fit one Job Description and rendered into a template, always on one page (by Condensing when the layout cannot shrink enough). It never invents facts. It is downloaded as DOCX or PDF, rendered on demand and never stored (ADR 0008).
_Avoid_: Improved CV, optimized CV, rewritten CV

**Change**:
One proposed modification to a single text Item of the CV (reword it, add a new Item, reorder a list, or remove a bullet), linked to the Evidence that supports it. A remove applies only to a bullet and only to fit one page (see Condensing); it has no Evidence. Its text may reword the Evidence and use the Job Description's wording, but states nothing the Evidence does not state: no new technologies, numbers, scope, roles or achievements. Dates, companies, titles and degrees are never changed. The user accepts, rejects, or revises each Change in the Review; a revised Change carries the user's own text, is trusted (not checked against Evidence), and goes into the Tailored CV exactly as written.
_Avoid_: Suggestion, edit (edit means the user's own revision of a Change)

**Condensing**:
The step after tailoring that makes a CV too long for one page fit: it first rewords bullets and the summary shorter, then removes bullets that no met or partially met Requirement cites, never a job's last bullet. Nothing but bullets is ever removed. Its Changes are decided in the Review like any other, and the user may drop further bullets there.
_Avoid_: Condense round (a round is a tailoring round), trimming

**Evidence**:
A piece of the CV, or a fact the user supplied during the session, that supports a Change or a Requirement Coverage verdict.
_Avoid_: Proof, source, reference

**User Evidence**:
Evidence the user supplied by answering a Question. The fact is trusted: we never question whether it is true. A Change built on it is still checked against its text, like any Change against CV Evidence. After the Answers, the Requirements the user described are judged again with their User Evidence as citable Evidence (`ueN`), so an Answer can make a Requirement met and raise the Match Score; every later re-judge sees it too.
_Avoid_: User input, user claim

**Question**:
A prompt asking the user about a must-have Requirement that the CV leaves unmet or only partially met (Soft Skills included). A skill partially met only through a Claim is not asked: the CV already says what it can. When the only doubt is a duration and the cited job starts in a bare year, the Question asks for the start month ("Your CV shows <role> from 2024 to now. Which month in 2024 did you start?"). At most five are asked, once, before tailoring.
_Avoid_: Prompt, query

**Answer**:
The user's reply to a Question: either a description of their experience, which becomes User Evidence, or a statement that they have none, which makes the Requirement a Confirmed Gap.
_Avoid_: Response, input

**Requirement**:
A single skill, qualification, responsibility or Soft Skill extracted from the Job Description, marked must-have or nice-to-have.
_Avoid_: Keyword, criterion

**Soft Skill**:
A Requirement (kind `soft_skill`) that asks for a behaviour or way of working, such as ownership, attention to detail, collaboration or iterating quickly, rather than a tool, task or duty. Its Coverage is met or unmet, never partially met.
_Avoid_: Trait, quality, people skill

**Requirement Coverage**:
A judgment of how well the CV satisfies one Requirement (met, partially met, unmet), with the CV evidence cited. A Requirement is met only when an Item shows it in use; a Claim alone makes it partially met at most, except for a language, which a Claim can meet. A duration ("3+ years") is met only when the shortest tenure of a cited Item reaches it; tenure is computed in code as of today, as a range when a date is only a year (January to December). A range that straddles the duration is partially met, and code corrects a met the dates cannot prove, unless a User answer gives the start date. A Soft Skill is met only when an Item describes the behaviour; otherwise it is unmet.
_Avoid_: Match, hit

**Claim**:
A mention of a skill or quality in the candidate's skills list or summary, without an Item that shows it in use (a job, project, education entry, certification, or an entry in another section).
_Avoid_: Keyword, buzzword, self-reported skill

**Match Score**:
A reproducible number from 0 to 100, aggregated deterministically from all Requirement Coverage verdicts, weighting must-haves above nice-to-haves, and responsibilities and Soft Skills below the other kinds of Requirement. It is not an ATS score and is not keyword-based.
_Avoid_: ATS score, rating, fit

**Judge**:
The in-product model that makes the Run's judgements: the Job Profile, Coverage, the Tailor, the claim check and Condensing. Only CV Extraction uses the other model. It is part of the product, not of evals; an eval scores its work with a Grader.
_Avoid_: Grader, evaluator (those score outputs in an eval)

**Eval Case**:
A made-up CV and Job Description, written for the eval and never a real person's, with the owner's expected results for the steps it tests. Its inputs are frozen at the stage it tests: a Coverage, Questions, Tailor or Condensing case starts from a fixed structured CV and Job Profile, so Requirements stay the same between Trials; it may carry scripted Answers. Each case is a Regression Case or a Capability Case, and may also be a Holdout Case.
_Avoid_: Test case (that is a unit test), example, sample

**Eval Set**:
All the Eval Cases, kept in the repo as the one source of truth.
_Avoid_: Dataset, benchmark, golden set

**Regression Case**:
An Eval Case that must pass; a failing one blocks the change that broke it. A Capability Case that passes reliably becomes one.
_Avoid_: Golden case, must-pass test

**Capability Case**:
An Eval Case that does not pass yet: a known failure or a goal to climb toward. It is reported, never a blocker.
_Avoid_: Stretch case, failing test

**Holdout Case**:
An Eval Case kept out of sight when a prompt change is proposed, and used only to check that change. A change that passes the cases it was shaped on but fails a Holdout Case is overfitted and rejected.
_Avoid_: Test split, hidden case

**Trial**:
One run of one Eval Case. The model is not deterministic, so each case runs several Trials and passes only when every Trial passes.
_Avoid_: Attempt, iteration, run (a Run is the product's tailoring session)

**Grader**:
The code that decides whether one Trial's output meets an Eval Case's expectation, returning pass or fail with a short critique. A Code Grader decides with rules alone; a Model Grader asks a model and must first agree with the owner's own labels.
_Avoid_: Judge (the in-product model), evaluator, scorer, metric

**Eval Report**:
The result of running the Eval Set: pass or fail per case and Grader across Trials, and the cost. It never contains CV text beyond the made-up cases, and a change to a prompt or a model setting quotes the report from before and after.
_Avoid_: Scorecard, benchmark results
