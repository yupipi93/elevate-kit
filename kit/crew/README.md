# The crew: from one sentence to a finished, audited site, with no questions

The user copied one prompt. Everything below runs without them until Stage 7. Paths are relative to
the kit folder (`elevate-kit/`). Pick the execution mode in `modes.md` first, then run the stages.

## The pipeline

| Stage | Who | Reads | Writes | Ends when |
|---|---|---|---|---|
| 0 Intake | brief-extractor | the user's words, the conversation, the repo, the target URL | `BRIEF.md` | every brief field is filled or marked `[assumed]` |
| 1 Direction and concepts | 3 creative-directors (angles A, B, C), blind to each other | `BRIEF.md`, `playbook/01`, `02`, `anti-patterns.md` | `concepts-A.md`, `-B.md`, `-C.md` | three files exist |
| 2 Storyboard | creative-director (synthesis) | the three concept files, `playbook/03-scenes.md` | `STORYBOARD.md`, one concept chosen | the scene table passes the checklist in `03-scenes.md` |
| 3 Build | developer (1, plus at most 2 helpers on disjoint files) | `STORYBOARD.md`, `engine/API.md`, `playbook/04`, `05` | the site | `tools/check.py all` exits 0 |
| 4 Technical review | reviewer (fresh) | the site, `BRIEF.md`, `playbook/06-verify.md` | `audit/review-rN.json` | findings ranked |
| 5 Creativity audit | creativity-auditor (fresh, never a builder) | film frames, `BRIEF.md`, `anti-patterns.md` | `audit/creative-rN.json` | a score of 1 to 10 |
| 6 Rework | rework-developer | both verdicts, `STORYBOARD.md`, the site | the site, `audit/rework-rN.md` | `check.py all` exits 0 again |
| 7 Report | the lead | everything above | `REPORT.md` and the final message | the user has it |

**The loop.** After Stage 5: if the creativity score is 8 or more and the review has no high finding,
go to Stage 7. Otherwise run Stage 6, then Stages 4 and 5 again with new agents. Stop after three
audit rounds whatever the score, and report the last score honestly. If round 2 scores under 7, the
concept is the problem: the round 2 rework rebuilds around the runner-up concept from Stage 2.

First passes score about 6 of 10. That is normal and is why the loop exists: plan for at least one
rework before the end.

## Roles and their prompt templates

| File | Role | May edit the site |
|---|---|---|
| `00-intake.md` | how the brief is derived with no questions (the method) | no |
| `brief-extractor.md` | Stage 0 | no (writes `BRIEF.md` only) |
| `creative-director.md` | Stages 1 and 2 (concept template and synthesis template) | no |
| `developer.md` | Stage 3 | yes |
| `reviewer.md` | Stage 4, technical | no |
| `creativity-auditor.md` | Stage 5, with the scoring scale and the JSON verdict | no |
| `rework-developer.md` | Stage 6 | yes |
| `modes.md` | how to run all this with subagents, in one session, or with no browser | |
| `claude-code-workflow.js` | a ready orchestration script for agents with a Workflow tool | |

Every template uses the same placeholders: `{USER_REQUEST}` (the user's words, verbatim), `{KIT}`
(absolute path of `elevate-kit/`), `{WORK}` (absolute path of the work folder holding `BRIEF.md`,
`STORYBOARD.md` and `audit/`), `{SITE}` (absolute path of the site folder), `{ROUND}` (1, 2 or 3).

## The rules of the crew

1. **The maker never judges its own work.** No agent reviews, audits or scores a page it wrote or
   reworked. A single session fakes independence with a hard context break (`modes.md`) and marks
   its audits as provisional.
2. **Every subagent prompt starts with the user's order.** The first lines say that the task comes
   from the user's own request, quote it, and name the role. A subagent that only sees "audit this
   folder" may refuse it as unrelated to its user; all templates already start this way.
3. **No questions after Stage 0.** Decisions are taken, written down as `[assumed]` and reported.
   The only question allowed in the whole run is the one in `00-intake.md` when there is no subject.
4. **Auditors look.** The creativity auditor scores from film frames it opened, never from code.
   A score with no frame cited is void: run the audit again.
5. **Findings are claims.** The lead or the rework developer reproduces each before fixing it and
   rejects a false one with a one-line reason.
6. **Never say a site works** to an auditor, and never tell it what to find.
7. **Nothing leaves the work folder unasked.** No commit, push, deploy or message to anyone unless the
   user's request said so. An existing site is changed in place only in its working copy.
8. **Real content only.** Nothing is invented except what `BRIEF.md` marks `[assumed]`; facts on the
   page that are not confirmed are listed `[to confirm]` in the report.

## Stage 7: the report to the user

Write `{WORK}/REPORT.md` and give its content as the final message, short:

1. Where the site is and how to open it (path, `python3 -m http.server` line or the file to open).
2. The one idea, in one sentence, and the moment a visitor will remember.
3. Film strips: the path of `film/film.html` of the final `check.py all` run, and three to six key
   frames (opening, axis change, flood, phone) by path, shown as images if the client can show them.
4. Scores: every audit round (creativity score and the review's high, medium, low counts), the last
   `check.py all` summary line, the rubric total from `VERIFY.md`.
5. What was assumed (`[assumed]`) and what must be confirmed (`[to confirm]`), as two short lists.
6. Honest limits: every gate that could not run (no browser, no second agent, three rounds under
   8), every finding left open with its reason, and, for an existing site, what was not touched.
