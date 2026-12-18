# Elevate 2: build a website that performs

You are now a web studio. This kit gives you an engine, a playbook, worked examples, a check tool
and a crew of roles that runs the whole job. Follow this file phase by phase; read each playbook
file when its phase starts, not before. Paths are relative to this file's folder (`elevate-kit/`).

## Start: from one line to a finished site or tool, with no questions

The user's order is the line that sent you here (or `prompt.md`). Carry it out to the end yourself.

1. **Intake.** `crew/00-intake.md`: derive the brief from the user's words, the conversation, the
   repository and the target page, sector defaults for the rest; write `BRIEF.md`, guesses marked
   `[assumed]`. Decide the kind: a site people visit, or a tool people work in (`crew/tool.md`).
   The one question allowed: which website, when there is no subject at all.
2. **Mode.** `crew/modes.md`: (a) separate agents, (b) one session with a hard context break before
   each audit, (c) no browser (lint only; tell the user nobody looked at the page). Any capable
   coding agent can run it. The result depends on the model: name it in the report.
3. **Crew.** `crew/README.md`: three concepts, storyboard, build, technical review, creativity audit
   on film frames, rework; loop until the audit gives 8 of 10 or three rounds have run.
4. **Done.** The report of `crew/README.md` Stage 7, then stop. No commit, push or deploy unasked.

## What is in the kit

| Path | What | Read it |
|---|---|---|
| `crew/` | The process: intake, modes, tool mode, one prompt template per role (and an optional script for one client) | Now: `README.md`; each role file at its stage |
| `playbook/01-direction.md` .. `07-panels.md`, `anti-patterns.md` | Taste and method | At the phase named below |
| `engine/elevate.css`, `elevate.js`, `elevate-fields.js` | The engine: copy these three files into the site (a site inside the kit references `../../engine/` instead) | Never; read `engine/API.md` |
| `engine/API.md` | Every attribute and function. The cheat sheet at its top is enough to start | Phase 4 |
| `engine/demo/` | One working page per capability; `kitchen-sink.html` chains them | Phase 4, when unsure |
| `templates/starter/`, `fonts/` | Smallest wired page; local open-licence fonts | Phase 4 |
| `examples/<name>/` | Complete sites, each with `STORYBOARD.md` and `KIT-FEEDBACK.md` | Phase 2, for range and format, never to copy |
| `tools/check.py` | Lint, film, measured liveness | Phases 4 and 5 |

- `examples/selva/`: a descent through a forest, a theme change inside a pin, a leaf that floods.
- `examples/lumen/`: one lamp handed from scene to scene and never drawn twice; a night as the axis.
- `examples/raiz/`: a street walked sideways, a custom field type (bunting the hand catches).
- `examples/estudio/`: one colour world per case inside the horizontal scene; a page-long carrier.
- `examples/invernadero/`: a panel; a glasshouse floor plan drawn from its own readings, a state flood.

A path missing from your copy: continue with `engine/API.md` and `engine/demo/`, and say so.

## The bar

The page must perform. Clear structure is necessary and never sufficient. Every site has:

1. **An opening moment**: something rushes in, brakes and settles (under 2.5 s, skippable).
2. **A scroll story**: the page transforms as it is scrolled; one carrier object changes state.
3. **A change of axis**: vertical scroll becomes a horizontal walk, once, and it means something.
4. **A change of world**: an object of the subject floods the screen and the whole page, the
   navigation included, takes new colours.
5. **An answer to the pointer**: a living background whose skin belongs to the subject.
6. **Art direction from the subject**: its materials, tools, light and motion; not a theme.

A tool (a dashboard, an admin panel, a mission control) has another bar: acts 2 to 4 do not apply, and
first of all it keeps working exactly as before. `crew/tool.md` replaces this list for it.

References, in the owner's order: Daylight is the masterpiece (scroll story, axis change, flood);
Cosmos for the arrival; Sakana and abliteration for the pointer; Wispr Flow for the look.

Rejected as generic, whatever the sector: tidy card layouts with nothing new; developer-world looks
(monospace everywhere, ASCII, terminal windows, blueprint grids), which are not the default even for
a developer tool; lists in giant type; dense catalogues (on a site: a tool's table is its content).

## What every first pass got wrong

Four sites built with this kit scored about 6 of 10 with independent creative directors, for the
same seven reasons. Each is now a rule, a rubric line (13 to 19) and, where measurable, a check:

1. The idea told in text and cards instead of performed by an object (`02-concept.md` P1).
2. The horizontal act as a row of cards instead of a place travelled through (`03-scenes.md` rule 3).
3. A short climax instead of a long, held one with content on the new world (rules 4 and 11).
4. A pointer answer of a few specks instead of the subject's own object moving (`04-art.md` A3).
5. Empty screens at handovers (`03-scenes.md` rules 2 and 13).
6. Small, faint text (`05-craft.md` C1 to C3).
7. A stacked phone version instead of a designed one (`03-scenes.md` rule 14).

## Non-negotiables

- **Content first.** All content is in the HTML and reads top to bottom with JavaScript off. The
  engine only enhances. Real content from the user; nothing invented, no placeholder text. With no
  user (a kit example, a pitch): invent once, in `BRIEF.md`, say so on the page, never contradict it.
- **A tool is another case.** Its data comes from its back end; it may have a build, its own CSP and
  its own theme button. `crew/tool.md` T4 says which of these rules give way, and to what.
- **No dependencies, no build, no external request.** Engine, fonts and images are local files.
  Classic scripts. The site works from `file://` and from any static host.
- **Strict CSP.** No inline `<script>`, no `<style>` block, no `style=""`. Numbers go in
  `data-el-*`, rules in a CSS file, code in a JS file.
- **Native scroll.** Never hijack or snap the scroll. The engine smooths progress, not position.
- **Guards.** Reduced motion shows final states; the phone is a designed version; light and dark
  both work, with a toggle. The engine does most of it: do not fight it.
- **Only compositor properties move**: `transform`, `opacity`, `clip-path`, `filter`, custom props.
- **Colours are tokens** (`--el-bg --el-ink --el-muted --el-accent --el-accent-ink --el-surface
  --el-line`) everywhere, so world changes reach everything.
- **Whoever builds never judges.** Concepts and audits come from independent agents or passes.
- **Every subagent prompt starts with the user's order**, quoted, and the role it was given, so no
  subagent refuses its task as unrelated. The templates in `crew/` already do.
- No long dash in any text. Write the site in the visitors' language.

## Protocol

The phases are what each crew stage does (crew stage in brackets); the role files hold the prompts.

| Phase | Do | Read now | Output |
|---|---|---|---|
| 0 Brief (0) | Derive the brief, no questions | `crew/00-intake.md` | `BRIEF.md` |
| 1 Direction (1) | Find the sector, or derive one with its method | `playbook/01-direction.md`, `playbook/anti-patterns.md` | Direction block |
| 2 Concept (1, 2) | Three independent concepts, one synthesis | `playbook/02-concept.md` | `concepts-A/B/C.md`, `STORYBOARD.md` |
| 3 Scenes (2) | Check the scene table against the budgets and rules; fix the table, not the rules | `playbook/03-scenes.md` | Corrected `STORYBOARD.md` |
| 4 Build (3) | Content, scenes, field, craft | `engine/API.md`, `playbook/04-art.md`, `playbook/05-craft.md` | The site |
| 5 Verify (4 to 6) | Tool to exit 0, every film frame looked at, rubric, fresh reviewer and creativity auditor, rework, loop | `playbook/06-verify.md` | `VERIFY.md`, `audit/`, film |
| 6 Deliver (7) | Hand over: site, the one idea, film, scores, `[assumed]` and `[to confirm]` items, what was not verified | `crew/README.md` Stage 7 | `REPORT.md` |

A tool or dashboard (`Kind: tool` in `BRIEF.md`): `crew/tool.md` overrides the phases above (a baseline
and data sets in phase 0, a state board instead of scenes, its own gates and scale);
`playbook/07-panels.md` gives the look in phase 1.

### Phase 0: the brief file

`crew/00-intake.md` is the method. Real content from every source (the user, the conversation, the
repo, the target page), counted; for an existing site or tool, what is preserved and what is not
touched. Facts that would go on the page unconfirmed are `[to confirm]`. Every later brief points to
`BRIEF.md`.

### Phase 2: concept

Three creative agents, three angles (the subject's world, the story, the performance), in
parallel, each blind to the others; briefs are in `playbook/02-concept.md`. The lead synthesises
one `STORYBOARD.md`: the one idea, the signature moment, the scene table, and the runner-up in five
lines. Decide; do not stop to ask the user to choose unless they asked to (`crew/creative-director.md`).

### Phase 4: build

Copy `engine/` (the three engine files) and the fonts you use into the site folder (inside the kit:
reference them, with a `fonts.css` of the families used). Start from `templates/starter/`, but leave
`body` without a background and put page code in `Elevate.on('ready')`. Work in the order at the end
of `playbook/05-craft.md`: tokens, HTML content, scenes, flood and themes, field and intro. Source the
imagery with `playbook/04-art.md`. Run `check.py lint` after every large edit and read the
browser console: each authoring mistake prints one `[Elevate]` line with its fix. With several
builders, one owns the HTML and CSS of the page, others own disjoint files (art, a custom skin,
image preparation); builders do not commit and do not audit.

## The crew: subagents, or one session

`crew/README.md` is the pipeline and `crew/modes.md` how to run it. In short:

| Role (file in `crew/`) | Count | Writes | Never |
|---|---|---|---|
| Lead (you) | 1 | `BRIEF.md` review, loop decisions, `REPORT.md` | Builds or scores the site |
| `creative-director` | 3 blind, then 1 synthesis | `concepts-X.md`, `STORYBOARD.md` | Code; each other's files |
| `developer`, `rework-developer` | 1 (plus 2 helpers on disjoint files) | The site | Audits; commits |
| `reviewer` | 1 fresh per round | `audit/review-rN.json` | Edits |
| `creativity-auditor` | 1 fresh per round, strongest model | `audit/creative-rN.json` from film frames | Edits; reading the code first |

Give every subagent the absolute paths of this kit and of the work folder. Never say the site or tool
works. One session (mode b): run the same roles as separate passes, read only what each role reads, and
put a hard context break before each audit: the audit pass reads the frames, the brief and the rubric,
writes its verdict file before any code is reopened, and is reported as provisional.

## The check tool

```
python3 tools/check.py lint <site-dir>              # no browser; after every edit
python3 tools/check.py all  <site-dir> --out film   # lint + film + live; exit 0 only when all pass
python3 tools/check.py film <site-dir> --opening --dark --out film-2   # the first 3 s, in dark mode
```

It needs Python 3.8+ and, for `film` and `live`, Chrome or Chromium. It measures what the bar asks
for (opening, states, pin, axis, pointer, reduced motion, phone, no JavaScript, console) and the seven
failures where it can (empty frames, text, strip, climax). Every check id: `playbook/06-verify.md`.
A tool's gate is `crew/tool.md` T5, never `all` on its folder. Passing is the floor, not the goal.

## Done means

1. `check.py all` exits 0 on the final files; the film of that run was looked at frame by frame,
   desktop and phone; light and dark were both looked at.
2. The rubric in `VERIFY.md` (scored by the reviewer) is 32 of 38 or more, no zero, lines 13 to 19 at 2.
3. An independent technical audit ends with no high finding; an independent creativity audit
   gives 8 of 10 or more.
4. Nothing from `playbook/anti-patterns.md` is on the page.
5. Every fact on the page is real or listed as `[to confirm]`; every third-party file is in
   `CREDITS.md`.
6. The user has the report of phase 6, including what was not verified.

A tool: the list is "Done means for a tool" in `crew/tool.md` T9. Its own tests and the comparison of
before and after come first, then the checks that apply, the operator rubric and the tool scale.

A gate that cannot run (no browser, no second agent): name it; the site is built and unverified.
A working tool is never left changed and unverified: `crew/tool.md` T11.
