# Execution modes: run the crew with what the agent has

Any capable coding agent can run the crew, whatever its vendor or model: it needs the things in this
table and nothing else. Choose the first mode the agent can run. Say in the report which mode ran and
which model did each role: the result depends on the model, and the user should know both.

| Needs | (a) Subagents | (b) One session | (c) No browser |
|---|---|---|---|
| python3 3.8+ | yes | yes | yes (`check.py lint`) |
| Chrome or Chromium (for `check.py film`, `live`, `all`) | yes | yes | absent |
| A way to start other agents | yes | no | either |
| A fetch tool or `curl` (only for a target URL) | when there is one | when there is one | when there is one |
| Image viewing (the auditor opens PNG frames) | yes | yes | not needed: no frames |
| A tool only: a way to run it (its dev server, its container, or the stub of `tool.md` T1) and its own tests | yes | yes | tests only; see `tool.md` T11 |

Check them in one go: `python3 --version`, then `python3 {KIT}/tools/check.py lint {KIT}/templates/starter`
(exit 0 proves the tool runs), then try a film of the starter with a 120 s timeout: exit 3 means no
browser. `--chrome <path>` or `CHROME_PATH` points the tool at a browser it did not find.

A model that cannot open images: the films can be made but nobody can look at them. Build and review
as in (a) or (b), skip Stage 5 and report as in (c): an audit from code is not an audit.

## (a) Subagents available

For agents that can start other agents. Any of these counts: a subagent or task tool, a workflow
tool, or a command that runs a second session of the agent without a window (most command-line
agents have one, for example `claude -p "<prompt>"`, `codex exec "<prompt>"` or `gemini -p "<prompt>"`).
None of them: use mode (b).

- Run each role as its own agent with the prompt template of its file, placeholders filled
  (`{GATE}` from the table in `README.md`).
- Models: auditors (creativity, and the concept directors) on the strongest model the client offers,
  at its highest reasoning effort; developers and the reviewer on a strong coding model at high
  effort. With one model only, use it for every role: the separate agents still give independence.
- At most three agents at once, but one Chrome at a time: reviewer, auditor, developer and a tool's
  `behaviour.py` share one browser lock (`tool.md` T11), so a third agent mostly waits. On a slow or
  shared machine (software rendering, a load above the core count, other agents running) run every
  agent one at a time, the reviewer and the auditor included.
- The lead (the session the user talks to) never builds and never audits. It runs the stages, reads
  the verdicts, decides the loop, writes `REPORT.md`.
- A subagent returns JSON or a short text; the lead reads verdict files, not long transcripts.

Orchestration recipe, for any agent. `spawn(role)` means: start one new agent, by whatever means the
client has, with the prompt template of that role's file:

```text
1. brief    = spawn(brief-extractor)                      -> stop and ask only if case is "no-subject"
1b. if brief.kind is "tool" and it exists: spawn(baseline maker, template in tool.md T2) -> before/, baseline/, stub
2. concepts = spawn 3 at once: creative-director concept A, B, C
3. story    = spawn(creative-director synthesis)
4. build    = spawn(developer)                            -> check.py all exit 0 (a tool: gate 1 of tool.md T5)
5. for round in 1..3:
     review, creative = spawn at once: reviewer(round), creativity-auditor(round)   (fresh agents)
     if creative has frames_looked_at 0, cites no frame, or skipped a required frame: spawn a new auditor, once
     if creative.score >= 8 and review has no high finding: break
     if round == 3: break
     spawn(rework-developer, round; concept note: a site after round 2 under 7, a tool after round 1 under 6)
6. if the last review has a high finding (or, optionally, open mediums after a passing round):
     spawn(rework-developer, fix-only), then spawn(reviewer, confirmation)
7. the lead writes REPORT.md (README.md, Stage 7) and gives it to the user
```

That recipe is all a run needs. **Optional, for one client only:** `claude-code-workflow.js` in this
folder is the same recipe written as a script for the Workflow tool of Claude Code. Every other agent
ignores that file. To use it, run it as the script with args `{"request": "<the user's words>",
"kit": "<abs path of elevate-kit>", "work": "<abs path of the work folder>", "repo": "<abs path of the
project, if any>", "url": "<target address, if any>"}`.
Optional args: `auditorModel`, `developerModel` (model names your client accepts), `rounds` (default
3), `oneBrowser` (true runs reviewer and auditor one after the other), `fixMediums` (false skips
the fix-only pass for mediums left open after a passing round). It returns the brief, the
rounds with their scores, and the paths; the lead then writes Stage 7.

## (b) No subagents: one session, roles in sequence

Run every stage yourself, as separate passes, in the order of `README.md`. Independence comes from
what each pass reads:

- Concepts: three passes, each from its angle only, without rereading the previous concept file.
- **A hard context break before each audit.** End the build pass by writing everything to files. The
  audit pass reads only the filmed frames, `BRIEF.md`, `anti-patterns.md` and the rubric and brief in
  `06-verify.md`. It writes its verdict to `audit/creative-rN.json` (and the review to
  `audit/review-rN.json`) **before any code file is reopened**. If the client can start a fresh
  session or clear the context (a new chat, a clear-context command, a run without a window), use it
  for the audit pass.
- The rework pass then reads the verdicts and the code.
- Report every audit as **provisional**: one mind wrote and judged it. Gate 3 of `06-verify.md` is not
  signed in this mode; say so in the report.

## (c) No browser

`check.py lint` still runs; `film`, `live` and `all` exit 3. What is lost: the opening, the scroll
states, the pin, the axis change, the pointer, reduced motion, the phone, text size and contrast are
not measured, and there is no film, so **the creativity audit cannot run** (an audit from code is not
an audit).

Do: build as in (a) or (b); run `check.py lint` to exit 0; have the reviewer review the files; skip
Stage 5. Tell the user plainly, in the first lines of the report: "The page was built and linted, but
nobody looked at it: no browser was available here. Open it in a browser, or run
`python3 elevate-kit/tools/check.py all <site> --out film` on a machine with Chrome, and run the
creativity audit on that film." Never report it as verified.

## A tool in any mode

`tool.md` T11. In short: the tool's own tests and the scripted comparison are facts, not opinions,
and are signed in every mode that can run them. A working tool is never left changed and unverified:
with no browser, or when the tool can not be run at all, the changes go to a copy or a patch file and
the original stays as it was.
