# The crew: from one sentence to a finished, audited site or tool, with no questions

The user copied one prompt. Everything below runs without them until Stage 7. Paths are relative to
the kit folder (`elevate-kit/`). Any capable coding agent can run it: the files are plain Markdown and
the tool is one Python file. Pick the execution mode in `modes.md` first, then run the stages.
When `BRIEF.md` says `Kind: tool`, `tool.md` changes every stage; each role file sends its role to
the section of `tool.md` it needs.

## The pipeline

| Stage | Who | Reads | Writes | Ends when |
|---|---|---|---|---|
| 0 Intake | brief-extractor | the user's words, the conversation, the repo, the target URL | `BRIEF.md` | every brief field is filled or marked `[assumed]` |
| 0b Baseline (an existing tool only) | baseline maker, never a builder | `BRIEF.md`, the tool as it is, `tool.md` T0 to T2 | `before/`, `baseline/`, `fixtures/`, `stub/`, `behaviour.py` | the before copy runs on every data set and the script passed its negative control |
| 1 Direction and concepts | 3 creative-directors (angles A, B, C), blind to each other | `BRIEF.md`, `playbook/01`, `02`, `anti-patterns.md` | `concepts-A.md`, `-B.md`, `-C.md` | three files exist |
| 2 Storyboard | creative-director (synthesis) | the three concept files, `playbook/03-scenes.md` | `STORYBOARD.md`, one concept chosen | the scene table passes the checklist in `03-scenes.md` (a tool: the state board passes the checklist of `tool.md`, T3) |
| 3 Build | developer (1, plus at most 2 helpers on disjoint files) | `STORYBOARD.md`, `engine/API.md`, `playbook/04`, `05` | the site | `tools/check.py all` exits 0 (a tool: the three gates of `tool.md`, T4) |
| 4 Technical review | reviewer (fresh) | the site, `BRIEF.md`, `playbook/06-verify.md` | `audit/review-rN.json` | findings ranked |
| 5 Creativity audit | creativity-auditor (fresh, never a builder) | film frames, `BRIEF.md`, `anti-patterns.md` | `audit/creative-rN.json` | a score of 1 to 10 |
| 6 Rework | rework-developer | both verdicts, `STORYBOARD.md`, the site | the site, `audit/rework-rN.md` | `check.py all` exits 0 again (a tool: T4 again) |
| 7 Report | the lead | everything above | `REPORT.md` and the final message | the user has it |

**The loop.** After Stage 5: if the creativity score is 8 or more and the review has no high finding
(a tool: none that is not `pre_existing`, `tool.md` T6), go to Stage 7. Otherwise run Stage 6, then Stages 4 and 5 again with new agents. Stop after three
audit rounds whatever the score, and report the last score honestly. A site: if round 2 scores under
7, the concept is the problem and the round 2 rework rebuilds around the runner-up concept from
Stage 2. A tool: the concept changes only in the round 1 rework (`tool.md`, T8).

**The fix-only pass.** When the last audit round leaves a high finding open, the run does not end
there: one more rework fixes only the high findings, each with the smallest change, with no design
change and no must_fix item; then a fresh reviewer (`{ROUND}` = `fix`) confirms only those findings
and that nothing else moved (a tool: its own gates and the behaviour comparison), and rescores the
rubric lines those findings touched. No creativity audit follows and the score stays as it was. After a passing round (8 or more, no high) with medium findings open, the lead may
run the same pass once for those mediums. Most a run can hold: three audit rounds, one fix-only
pass, one confirmation.

First passes score about 6 of 10. That is normal and is why the loop exists: plan for at least one
rework before the end. Tell the user in the first progress line that a full run takes hours, not
minutes; a tool with many data sets takes a working day or more (`tool.md` T8 has the budget).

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
| `claude-code-workflow.js` | optional: the recipe of `modes.md` as a script for one client (the Workflow tool of Claude Code). No other agent needs it | |
| `tool.md` | tool mode: what changes in every stage when `BRIEF.md` says `Kind: tool`; the baseline maker | no |
| `behaviour-skeleton.md` | tool mode: a starting `behaviour.py` (T2), with the traps it avoids and the browser lock | |

Every template uses the same placeholders: `{USER_REQUEST}` (the user's words, verbatim), `{KIT}`
(absolute path of `elevate-kit/`), `{WORK}` (absolute path of the work folder holding `BRIEF.md`,
`STORYBOARD.md` and `audit/`; by default `./elevate-work/` at the project root, in `.git/info/exclude`,
never inside a folder the project serves or builds from), `{SITE}` (absolute path of the site or tool
folder that is edited), `{ROUND}` (1, 2 or 3; `fix` for the confirmation pass), `{GATE}` (the check
the role runs, below).

| `{GATE}` for | A site | A tool (`Kind: tool`) |
|---|---|---|
| developer, rework-developer, reviewer | `python3 {KIT}/tools/check.py all {SITE} --out <folder>`; passes at exit 0 | the commands of `tool.md` T5 on every data set; passes as T5 says. Never `check.py all` on a folder: it runs the story checks and can not pass |
| creativity-auditor | `python3 {KIT}/tools/check.py film {SITE} --out <folder>`, again with `--opening` and with `--dark` | the film commands of `tool.md` T5, as T7 lists them |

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
6. **Never say a site or tool works** to an auditor, and never tell it what to find.
7. **Nothing leaves the work folder unasked.** No commit, push, deploy or message to anyone unless the
   user's request said so. An existing site or tool is changed only in a working copy that nothing
   serves live; when its folder is served live, saving a file is a deploy: work in a copy (`tool.md`,
   T0). Stop every server the run started, by its PID. Never `pkill -f`, `killall` or any kill by name
   or pattern: another agent's browser or server may match.
8. **Real content only.** Nothing is invented except what `BRIEF.md` marks `[assumed]`; facts on the
   page that are not confirmed are listed `[to confirm]` in the report.

## Stage 7: the report to the user

Write `{WORK}/REPORT.md` and give its content as the final message, short:

1. Where the site is and how to open it (path, `python3 -m http.server` line or the file to open).
2. The one idea, in one sentence, and the moment a visitor will remember.
3. Film strips: the path of `film/film.html` of the final `check.py all` run, and three to six key
   frames (opening, axis change, flood, phone) by path, shown as images if the client can show them.
4. Scores: every audit round (creativity score and the review's high, medium, low counts), the last
   `check.py all` summary line, the rubric total from `VERIFY.md` (the reviewer scores it in its last
   verdict and the lead copies it there; the lead never scores).
5. What was assumed (`[assumed]`) and what must be confirmed (`[to confirm]`), as two short lists.
6. Honest limits: the mode that ran and the model behind each role (the result depends on it), every
   gate that could not run (no browser, no second agent, no image viewing, three rounds under 8),
   every finding left open with its reason, and, for an existing site, what was not touched.

For a tool the same six points, changed as `tool.md` T10 says: how to run it (stub and real back end),
before and after frames in pairs, its own tests before and after, the behaviour comparison, the files
changed, the data sets seen and not seen, and the command that puts the original back.
