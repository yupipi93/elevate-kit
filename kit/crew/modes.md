# Execution modes: run the crew with what the agent has

Choose the first mode the agent can run. Say in the report which mode ran.

| Needs | (a) Subagents | (b) One session | (c) No browser |
|---|---|---|---|
| python3 3.8+ | yes | yes | yes (`check.py lint`) |
| Chrome or Chromium (for `check.py film`, `live`, `all`) | yes | yes | absent |
| A way to start other agents | yes | no | either |
| A fetch tool or `curl` (only for a target URL) | when there is one | when there is one | when there is one |
| Image viewing (the auditor opens PNG frames) | yes | yes | not needed: no frames |

Check them in one go: `python3 --version`, then `python3 {KIT}/tools/check.py lint {KIT}/templates/starter`
(exit 0 proves the tool runs), then try a film of the starter with a 120 s timeout: exit 3 means no
browser. `--chrome <path>` or `CHROME_PATH` points the tool at a browser it did not find.

## (a) Subagents available

For agents that can start other agents: a Task or Agent tool, a Workflow tool, or a command that runs
a headless session (for example `claude -p "<prompt>"` or `codex exec "<prompt>"`).

- Run each role as its own agent with the prompt template of its file, placeholders filled.
- Models: auditors (creativity, and the concept directors) on the strongest model at the highest
  reasoning effort; developers and the reviewer on a strong coding model at high effort.
- At most three agents at once, and at most one Chrome at a time on a small machine (run the reviewer
  and the auditor one after the other there).
- The lead (the session the user talks to) never builds and never audits. It runs the stages, reads
  the verdicts, decides the loop, writes `REPORT.md`.
- A subagent returns JSON or a short text; the lead reads verdict files, not long transcripts.

Orchestration recipe, for any agent with a spawn tool:

```text
1. brief    = spawn(brief-extractor)                      -> stop and ask only if case is "no-subject"
2. concepts = spawn 3 at once: creative-director concept A, B, C
3. story    = spawn(creative-director synthesis)
4. build    = spawn(developer)                            -> must report check.py all exit 0
5. for round in 1..3:
     review, creative = spawn at once: reviewer(round), creativity-auditor(round)   (fresh agents)
     if creative has frames_looked_at 0 or cites no frame: spawn a new auditor, once
     if creative.score >= 8 and review has no high finding: break
     if round == 3: break
     spawn(rework-developer, round; after a round-2 score under 7, with the runner-up concept note)
6. the lead writes REPORT.md (README.md, Stage 7) and gives it to the user
```

With a Workflow tool (Claude Code): run `claude-code-workflow.js` from this folder as the script,
with args `{"request": "<the user's words>", "kit": "<abs path of elevate-kit>", "work": "<abs path of
the work folder>", "repo": "<abs path of the project, if any>", "url": "<target address, if any>"}`.
Optional args: `auditorModel`, `developerModel` (model names your client accepts), `rounds` (default
3), `oneBrowser` (true runs reviewer and auditor one after the other). It returns the brief, the
rounds with their scores, and the paths; the lead then writes Stage 7.

## (b) No subagents: one session, roles in sequence

Run every stage yourself, as separate passes, in the order of `README.md`. Independence comes from
what each pass reads:

- Concepts: three passes, each from its angle only, without rereading the previous concept file.
- **A hard context break before each audit.** End the build pass by writing everything to files. The
  audit pass reads only the filmed frames, `BRIEF.md`, `anti-patterns.md` and the rubric and brief in
  `06-verify.md`. It writes its verdict to `audit/creative-rN.json` (and the review to
  `audit/review-rN.json`) **before any code file is reopened**. If the client can start a fresh
  session or clear the context (a new chat, `/clear`, a headless run), use it for the audit pass.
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
