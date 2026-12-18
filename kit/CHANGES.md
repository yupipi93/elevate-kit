# Elevate 2 kit: changes from the first field round

Four developers built real sites with the kit (`examples/selva`, `lumen`, `raiz`, `estudio`), four
more reworked them after creativity audits, and independent creative directors scored all four first
passes at about 6 of 10, for the same seven reasons. This round turns that evidence into rules, checks
and engine fixes, so an agent that follows the kit gets those seven right the first time.

## 2.1.2: any agent, any model

- `crew/modes.md`, `crew/README.md`, `ELEVATE.md` and the prompt name no harness: mode (a) needs a
  subagent or task tool, a workflow tool, or a command that runs a second session; without one, use
  mode (b). `crew/claude-code-workflow.js` is an optional helper for one client.
- New cases: a model that cannot open images skips the creativity audit and says so; with one model,
  use it for every role. The report names the mode and the model.

## 2.1.1: field test fixes

A second tool field run (an existing panel, nine data sets, three audit rounds, about 13 hours)
passed the done rule of `crew/tool.md` T9 and left 36 notes on the kit. These are the fixes.

### Crew and playbook

- **One `{GATE}` per role template** (`crew/README.md` has the table): a site gets `check.py all`, a
  tool gets the commands of `tool.md` T5. No role sends a tool to `check.py all` on its folder,
  which runs the story checks and can never pass. The Workflow script fills it.
- **Preserve wins over every playbook rule** (`tool.md` T0, echoed in `07-panels.md`, `07b` and
  `anti-patterns.md`): a rule that would change a Preserve item is not built, and the report says so.
- **Special scopes are driven** (T2): every control again in each scope `BRIEF.md` "States" names,
  one keystroke in each input, zero or blank figures counted as differences. The reviewer probes one.
- **The stale set has a recipe** (T1): the stub answers the first request and fails the rest; a
  state reached by an action is filmed by steps. A `calm` set when `typical` holds an alert.
- **Pre-existing highs** do not block done or the loop; the report lists them (T6, T9, `README.md`).
- **The confirmation review** has its scope and its round name `fix`, and rescores the rubric lines
  its findings touched (T6, `reviewer.md`).
- **Operator rubric**: "n/a" for lines 9 and 10 with a reason, 2 points off both sides; lines 4 to 6
  never n/a; a state shown for the wrong scope scores 1, unknown shown as a figure 0; soak for a tool
  with no polling (`07-panels.md`).
- **Blind concepts stay blind**: the worked example of `07b` that matched a real tool is replaced by
  one no user is likely to bring.
- **Time and the machine**: a time budget and a priority order of data sets (T1, T8); a rework
  re-records only what it changed; timing lines judged only under the core count (T2); one browser
  lock for every role (T11, `modes.md`).
- **`crew/behaviour-skeleton.md`**: a starting `behaviour.py` with its traps (state attributes,
  text cut in a `<select>`, closed `<details>`, static files, ticking text), the browser lock and the
  zero-figure check; its negative control was run before it shipped.
- Wording: the Kind line, one concept and one variant (variant defined), the `07b` sections a
  director reads, the three boards of the storyboard (Watch and Refreshing columns, a phone board,
  the step that proves each task), the tool Direction block, the auditor's keys for a tool, the
  driven row-to-instrument shot, fewer dark films and paired before shots, the order of work and
  the engine as an add-on, and a change made only for a check declared in the rework report.

### Check tool

- **`film --steps`** drives what a tool needs: `select` (an option by `value` or `label`, fires input
  and change), `focus`, `clear` (empties a field, fires input), `move` (a point, a selector or
  `"away"`), `navigate` (a hash-only change returns at once), keys with modifiers (`Shift+Tab`,
  `Ctrl+a`), `"blur"` on a shot, and `"wait_ready": false` to act during the arrival.
- **Fewer false "no visible answer"**: a per-step `"region"` (selector or box) judges an answer drawn
  elsewhere; a click on a control already pressed or checked, a hover on an element already under the
  pointer, the option already chosen and an empty field cleared are notes; a covered point is named.
- **Same-document navigation**: `Browser.navigate` to a URL that differs only by its hash no longer
  waits 45 s for a load that never comes.
- **A state reached by actions**: `--state stale=@stale-steps.json` runs a steps file, then judges
  and films that state (film, state coverage, phone text, text checks). The URL form is unchanged.
- **Text checks by state**: phone-text, text-size, text-contrast, text-collision and text-edge print
  `(by state: default 3, stale 2)` and give `per_state` in JSON. Text in a closed `<details>` (its
  summary excepted) and visually hidden screen-reader text (clip, clip-path, a one pixel box) is not
  visible text.
- **`live.nojs-shell`** no longer fails on `aria-busy="true"` alone in static HTML; it lists it.
  Loading words and `data-state="loading"` still fail.
- **An API that never answers**: `film --opening` fails its own check (`film.opening.<device>`) in
  seconds, names the request, films the rest on the real clock and writes the contact sheet,
  instead of exit 3 with an empty folder.
- **`selectors`** lists the SVG hit shapes of a chart; the human list stops at 120 rows and says how
  to see the rest: `--all` (hidden controls too, with why) and `--match TEXT`.
- **Devices** `tablet` 820x1180, `small` 1024x768 and `zoom200` (the desktop window at 200 % zoom);
  `--help` names the dark frame files; panel lint that finds every asset missing prints one hint
  naming `--root` and `--map`.
- **One browser at a time**: a lock file in the system temp folder, held while Chrome runs, prints
  "waited N s for the browser" (`--no-browser-lock` or `ELEVATE_NO_BROWSER_LOCK=1` turns it off).
  Progress lines are flushed one by one, with their time in a log file.
- **`check.py jscheck <files>`**: JavaScript syntax without node, parsed in the browser and never
  run, as a classic script or a module; a SyntaxError with its line and column exits 1.

## 2.1.0: tools and panels

The kit now improves an existing data-heavy tool (a dashboard, an admin panel, a mission control) as
well as it builds a story site. The sections from "The seven first-pass failures" to "The examples
against the new checks" describe 2.0.0; "Tool mode" below is part of 2.1.0.

- **Tool mode** (`crew/tool.md`, every role routed to it): the kind is decided at intake, the tool's
  behaviour is the specification (Preserve contract, before copy, behaviour comparison by script with
  its negative control), and the presentation layer is the only thing that changes. Details in "Tool
  mode" below.
- **The panel playbook**: `playbook/07-panels.md` rewritten for data-heavy tools (the operator's bar,
  an existing tool and a fixed brand, archetypes, the five panel acts, the look for eight hours, the
  motion budget, state honesty, the nine panel failures, the operator rubric, verifying a tool) and a
  new reference, `playbook/07b-tool-patterns.md` (numbers, tables, charts, live data, alerts, panes,
  forms, accessibility, the phone as triage).
- **The panel profile of the check tool** (`tools/check.py --profile panel`, chosen by
  `<html data-el-profile="panel">`): the story checks are skipped with their reason; panel checks for
  hover answers, keyboard reach, visible focus, focus in view, data text size, table numerals, the
  theme, overflow at laptop and wide sizes, long lists, declared states (`--state`) and the no-JS
  shell; lint over HTTP for a tool served by its back end (`--root`, `--map`, `--route`);
  `--wait-for` a data selector; scripted film steps (`film --steps`: hover, click, type, key, scroll,
  each judged for a visible answer).
- **The engine panel layer**: the engine is an add-on for tools (`engine/API.md` section 15): nothing
  hidden without it, `data-el-live` containers set up content that lands later, a state flood held
  from data (`Elevate.theme.hold`), a CSS failsafe; and the optional `engine/elevate-panel.js` +
  `elevate-panel.css` (live counts, value flash, stale marker, in-cell bars, sparklines, shortcuts,
  `.el-table`, skeletons), held under 8 KB gzip by a test.
- **The Invernadero example** (`examples/invernadero`): the first panel example, a glasshouse bench
  monitor (a floor plan, alerts with a severity ladder, a drill chart, a time bar, a table, wall and
  phone modes, seeded fixtures by URL). Its builder's `KIT-FEEDBACK.md` gave the fixes below.

From the Invernadero feedback:

- `check.py film --dark`: the `--state` and `--steps` loads now emulate the dark scheme too (they
  were filmed light); their frames are named `dark-state-*` and `dark-steps-*`. Test:
  `test_film_dark_carries_the_scheme_into_state_and_step_loads`, with a light run as its control.
- `live.table-numerals` skips a table with no visible header whose rows are laid out as cards (the
  phone layout aligns its numbers to the start on purpose). Test with a plain table as its control.
- `Elevate.panel.patch(list, html)`: updates a live list in place and keeps every child whose key
  (`data-key`, `data-id` or `id`) is unchanged, so the keyboard focus survives a re-render
  (`engine/API.md` 15.4). Core test `patch`, with `innerHTML` as its negative control.
- `engine/API.md`: start live timers inside the `ready` handler.
- `07-panels.md` motion budget, rule 9: a held theme keeps blurs small and big surfaces on plain
  tokens. `07-panels.md` and `crew/tool.md` now say explicitly never to key a hidden tool part
  on `html.el-js` or `html:not(.el-js)` (`engine/API.md` 15.1); a test in `tools/tests` reads the
  playbook and crew for such advice.

From the first panel audit (Invernadero, round 1: 14 kit gaps):

- `film --steps` drives the hand: `{"drag": sel or [x, y], "to": sel or [x, y] | "by": [dx, dy],
  "moves": 10, "at": [fx, fy], "touch": false, "shot_held": label}`, `{"tap": sel}` and
  `{"swipe": sel, "by": [dx, dy]}` (touch), each judged like a click over the whole path. A step that
  answered earlier and not on a repeat (a second "1 h back" at an end stop) warns instead of failing;
  a tint under the pixel tolerance answers by its mean change (`step_answer_level`);
  `"expect": "none"` marks a step silent on purpose. `--device` wins over a script's `"devices"`.
  Test `test_film_steps_drag_tap_swipe_and_repeat`, with a dead knob and a row with no hover as
  controls.
- `film --opening` no longer leaks its virtual clock into the later loads of the run ("ready after
  15034300 ms"): the run moves to a fresh page after the opening. Test
  `test_opening_virtual_time_does_not_leak`, with the old single page as its control.
- `live.phone-text`, `live.text-collision`, `live.text-edge` and `live.text-contrast` also run on
  every declared `--state`, and on a panel they judge `aria-hidden` text too (a visual readout is
  read by every sighted operator); on a panel `live.phone-text` also fails a chip or readout whose
  own ground crosses the screen edge while its words still fit. Test
  `test_text_checks_run_on_every_state`, with the default state alone as its control. On the audited
  copy of Invernadero the new check fails `p#head-read` at 390 px, where the check of 2.1.0 passed.
- `--state failing=...` counts as `error`; one list of state names in `check.py live --help` and
  `crew/tool.md` T1. Test `test_failing_counts_as_error`.
- `check.py selectors <url>`: the controls of the rendered page with a selector that matches each
  alone, role, name, box and what the hand can do, so an auditor who may not read the code can write
  a steps file. Referenced from `crew/tool.md`, `creativity-auditor.md` and `reviewer.md`. Test
  `test_selectors_lists_the_controls`.
- Docs: a broken control of a top task is the reviewer's high finding and caps the creativity score
  at 5 until fixed (`crew/tool.md` T6 and T7, `reviewer.md`); a new tool's required frames and
  `jump_from_before` with no before copy; `must_fix` may hold up to five ranked items when the order
  asks; `full` for a count fixed by a place; which data sets are required (`07-panels.md` now matches
  T1); a monitor that is also worked at a desk (`07-panels.md` archetypes).
- Not changed in the kit: the dark `--state` frames (feedback item 1) were already fixed above and
  did not reproduce in the audit; the workaround note in `examples/invernadero/VERIFY.md` belongs to
  the example and is left to its developer.

- `live.reduced-still` takes a second pair of frames before it fails: a live panel that repaints its
  numbers when data lands is one step, not motion. Motion is still there a second later.

## The seven first-pass failures, now rules, rubric lines and checks

| Failure | Rule | Rubric | Check |
|---|---|---|---|
| The idea told in text and cards, not performed | `02-concept.md` P1, P2, P3 | 13 | `film.still` (text-only steps), storyboard check 8 |
| The horizontal act as a row of cards | `03-scenes.md` rule 3 (rewritten) | 14 | `live.strip-cards` (fail: equal widths and one anatomy; warn: one of the two) |
| A short climax | `03-scenes.md` rules 4 and 11 | 15 | `lint.climax-length` (flood scene under 4 viewports fails) |
| A pointer answer of a few specks | `04-art.md` A3, `02-concept.md` P6 | 16 | none new (see "Left alone") |
| Empty screens at handovers | `03-scenes.md` rules 2 and 13 | 17 | `film.empty.<device>`, `film.still.<device>` |
| Small, faint text | `05-craft.md` C1 to C4 | 18 | `live.text-size`, `live.text-contrast`, `live.text-collision`, `live.text-edge` |
| A stacked phone version | `03-scenes.md` rule 14 | 19 | `live.text-edge`, `live.text-collision` (phone, inside pins) |

`ELEVATE.md` lists the seven at the top, points to the examples (one line each), and its gate 2 is now
32 of 38 with lines 13 to 19 at 2 (a 1 there fails the gate). It stays under 170 lines (168).

## Playbook

- `02-concept.md`: rules P1 to P6 (perform, carrier drawn once, the second half is a place, people
  where the promise is belonging, a held climax, a pointer that moves the carrier); the "What changes"
  column must name the object; a table of the four examples and what each demonstrates.
- `03-scenes.md`: new budgets (climax 4 to 5 vh, steps at most 3, zero empty screens); rule 2 names the
  three handovers that made every empty screen (wide lead spacer, after a flood without `above`, with a
  fixed field); rule 3 rewritten as "a place travelled through" with the world-panel recipe, rejected
  patterns and the exit into the next scene's object; rule 4 adds "a flood must reveal something", a
  source of at least 35 % of the viewport and depth after the flood; rule 7 caps steps; new rules 11
  (held climax), 12 (directional world changes, no bare light-to-dark cross-fade), 13 (no empty screen),
  14 (the phone keeps the walk: `data-el-phone="pin"`, never stack), 15 (arrival order and the field-led
  arrival); the arc and the storyboard checklist follow.
- `04-art.md`: rules A1 (depth for a desired object, a drawn product hero at about 70 % of the
  viewport), A2 (faceless cut-paper figures with a scroll-driven gesture, worked SVG), A3 (a visible
  pointer answer, with `flock` tuning against clumping), A4 (fields keep off the text); the `<use>`
  traps, heavy SVG masks go raster, poster art for a studio without photos.
- `05-craft.md`: rules C1 to C4 (body 17 px, contrast with opacity, no overprint, scene headlines at
  scene scale); the italic counts as the same family; the phone stage beats section padding; forms need
  JavaScript under the CSP; `@property` for animated custom properties.
- `01-direction.md`: run the derive table even for a listed sector; the buyer's fear is the subject;
  a second deep world by the derive method; people for belonging sectors; procedural art is a first
  choice.
- `06-verify.md`: the new check ids, `film --dark --opening --device`, exit code 4 (INCONCLUSIVE),
  re-running timing checks, a frame-looking question ("what object changed?"), rubric lines 13 to 19
  with a 0/1/2 anchor each, the self-score and single-agent audits marked provisional, and the seven
  failures in the creativity auditor's brief.

## Engine (each with a test in `engine/tests/core/round2.html` or `engine/tests/fields/late-type.html`)

Bugs:
- A custom field type or skin named in HTML but registered by a deferred page script became a `flock`
  (raiz 1.1, lumen's moth skin). Such a field now waits until every deferred script has run, then is
  built or falls back with the warning.
- `Elevate.instance(el, 'field')` was `null` for a field made with `Elevate.field(el, opts)` (raiz 1.6).
- A custom type that never called `host.opt` crashed the field (`this.o` undefined).
- `onProgress` callbacks ran before the frame's writes, so they read the previous frame and, after a
  jump, a stale state (estudio 2.3). They now run after anims, floods, wipes and `--p`.
- A flood hidden with `display: none` (reduced motion) put its theme stop at the top of the page and
  turned the whole page into the flood world (estudio 2.1). Its world now starts where its scene ends.
- The odometer left gaps with proportional figures (selva 1.2): each column now takes the width of its
  settled digit (a hidden sizer after the strip; the strip stays the column's first child).
- The `curtain` intro set its wordmark at body size; it is now at display scale with
  `--el-curtain-size`, `--el-curtain-font`, `--el-curtain-weight`.

Features (needed by two sites or more, or badly by one):
- Themes inside pinned scenes (selva, raiz, estudio): `data-el-theme` on a horizontal panel switches
  the page when the panel's centre crosses the screen's centre; `data-el-theme-at="p"` on an element in a
  vertical stage switches at that progress. In a swipe strip the scene's own theme rules.
- A page-long carrier (estudio, the raiz audit, lumen's hand-off): `--el-page-p` on `:root` and
  `data-el-by="page"` for a keyframe track on the progress of the whole page.
- A horizontal scene whose panels carry `data-el-theme` walks pinned on a phone by default (the raiz
  audit: a swipe strip hid the walk and dropped the colour changes); `data-el-phone` still overrides.
- `data-el-wipe-phone="none"` (estudio, the kitchen sink): an exit wipe made for an overlap is skipped
  on a phone where nothing slides in.
- Demo: `engine/demo/horizontal.html` now shows panel themes, `data-el-phone="pin"` and a page carrier.
  `demo/flood.html` and `demo/kitchen-sink.html` have climaxes of 4 and 4.2 viewports.

Documentation (`engine/API.md`): the scene object and its `mode` values, the callback order, ratio's
meaning, `--el-panel-w-phone` versus `pin`, spacer panels, the flood element's own style (solid colour,
`!important`, transparent once flooded for a fixed field, rising-edge floods), theme markers in pins
and the grey of a bare light-to-dark blend, when to register skins, types and tokens, skin `variants`,
the custom type host contract as a table, keeping fields off the text, the `draw` intro details, the
order of arrival, `glyphs` at rest (the doc said nothing is drawn; the grid is drawn in `color`), and
common mistakes 22 to 26.

## Check tool (`tools/check.py`, fixtures in `tools/tests/fixtures/`)

| Check | What | Fixture (fails) | Negative control (passes) |
|---|---|---|---|
| `film.empty.<device>` | Frames with under 0.5 % ink below the nav band | `dead-screens`, synthetic blank frame | `alive`, synthetic text line |
| `film.still.<device>` | The same picture for 1.5 viewports | `dead-screens`, four equal synthetic frames | moving frames; a 1-viewport hold |
| `lint.climax-length` | Flood scene `data-el-length` under 4 | generated page (length 3) | same page at 4.5 |
| `lint.steps-length` (warn) | Stacked steps scene over 3 | generated page (length 5) | same page at 2.5 |
| `live.text-size` | Body copy under 16 px warns, under 15 fails, desktop and phone, whole scroll | `craft-bad` | `craft-good` |
| `live.text-contrast` | Best contrast of each text along the scroll, opacity included | `craft-bad` | `craft-good` |
| `live.text-collision` | Two visible text boxes overprinting, inside pins and overlaps | `craft-bad` | `craft-good` |
| `live.text-edge` | Text never seen whole (a panel sliding in is fine) | `craft-bad` | `craft-good` |
| `live.strip-cards` | `.el-track` panels of equal width and one anatomy | `craft-bad` | `craft-good` |

Also: `film --opening` films the first 3 s in virtual time, one frame per 250 ms of page time, desktop
and phone (when a page stops asking for frames, one capture lets time run, since the opening is over);
`film --dark`; `film --device desktop|phone`; stale frames are cleared from the `--out` folder; the
contact sheet shows each strip. `live` has a new group `craft`.

## Left alone, and why

- A flood that grows from an edge (`data-el-flood-from`), `data-el-flood-after="clear"`, a light-source
  primitive, `Elevate.theme.set`/`blend`, `Elevate.art.render` at element size, an anim stagger, a
  field waypoint: each was asked by one site and has a documented workaround in API.md 3.6 or the
  playbook. They wait for a second request.
- `data-el-exit="push"` for a horizontal walk that ends at the next scene's object: the playbook gives
  the recipe (end on the object, reuse the node, scale the stage); a primitive needs a design for
  scaling a stage around a point in another scene and was not attempted in this round.
- A lead spacer of zero by default: spacers are the author's markup, not the engine's. Rule 2 and
  `film.empty` cover it.
- A vertical "one world per viewport" phone fallback: `data-el-phone="pin"` already gives a real walk with
  its colour changes, is now the default for themed panels, and rule 14 makes it the choice.
- `stream` hollow and size falloff, `flock` minimum orbit, text obstacles and theme-aware skins: field
  tuning that changes every existing page; the existing options are documented in `04-art.md` A3 and A4.
- A check for field ink over heading boxes, a pointer film (`film --pointer`) and automatic swiping of
  phone overflow strips in the film: not built in this round. `live.text-edge` exempts native swipe
  strips, so their text is still only seen in the film frames.
- Renaming `lint.theme-toggle` to `mode-toggle`: the id is in reports and docs already; the check reads
  the right attribute.
- `templates/starter/` still paints `body` and waits for `DOMContentLoaded` (three sites hit it). It was
  outside this round's files; `ELEVATE.md` phase 4 now says to correct both.

How the text checks read the page, so their verdicts are trusted: colours go through a 1 px canvas
(so `color-mix()` and `oklab()` values are read right); the background is the first opaque colour in
the paint stack at the text's centre, and text seen only over art (an image, svg, canvas, background
image) is not judged for contrast; boxes are clipped to the element and to ancestors that hide overflow
(odometer strips), and the background is sampled on the element's own words; the opacity that counts is
the one between the text and its own background (a fading card fades its chip too); collisions compare line by line, on the band where the letters are (a line box of
display type at line-height .8 is taller than its ink), at 35 % of the smaller line; fixed chrome (the
navigation) and ghost layers (contrast under 1.5:1) do not count as overprints. The first versions of
these checks flagged buttons, odometers and wrapped links; every such false positive found on the four
examples and the kitchen sink was fixed in the check, not hidden by a threshold.

Demo fixes found by the new checks: in `kitchen-sink.html` the gold headline overprinted the last
step (it now has its own step), the amber world's muted ink and the card captions were under 4.5:1.

## The examples against the new checks: the next rework

`check.py all` before this round passed on all four. Now each fails for real reasons, listed for the
next rework (no threshold was lowered to let an example pass):

| Example | Fails | What to do |
|---|---|---|
| selva | `lint.climax-length` (3), `film.empty.phone` (y 3376, 0.3 % ink), `live.text-size` (13 to 15 px kickers, hero foot, small print), `live.text-contrast` (step kickers 4.32:1); warns `lint.steps-length` (4) | Climax to 4 or more; fill the phone handover; body copy 16 px or more; darker muted ink |
| lumen | `lint.climax-length` (3.6), `live.text-size` (13 px kicker and figure labels, 15 px fine print), `live.text-contrast` (phone fine print 2.61:1), `live.text-edge` (7 texts in the phone night walk, such as the 23:24 clock, never whole on screen); warns `lint.steps-length` (3.6) | Climax 4 or more; labels 16 px; fine print solid; phone panels no wider than the screen |
| raiz | `lint.climax-length` (3.5), `live.text-size` (13 px kicker, 15 px notes and form status), `live.text-edge` (13 texts in the phone street walk cut by the edge, the defect the audit saw at phone y 2954 to 3798); `tests/test_build.py` also fails on raiz's invented e-mail addresses (BRIEF.md line 27, index.html lines 186, 217, 246) | Climax 4 or more; sizes; use a reserved domain (example.org) for invented addresses |
| estudio | `lint.climax-length` (3.5); warns `lint.steps-length` (4), `live.text-size` (15 px notes) | Climax 4 or more; shorten the steps; notes at 16 px |
| kitchen sink (demo) | passes `check.py all` (warns `lint.steps-length` 4.2, `live.pacing`) | |

`live.pacing` warns on all four on this machine (software rendering), as before.

## Tool mode: improving an existing dashboard, admin panel or mission control

A second field run put the one-line prompt on an existing tool (a cloud costs panel). The tool came
out better and its 75 own tests still passed, but only because the test agent invented a before copy,
a stub, a scripted comparison and a list of exceptions; the gates could not be passed, the scale
judged a vendor brand as a fault, and the last rework left a high finding with no pass to fix it.
The one-line prompt does not change. What changed in the crew:

- `crew/tool.md` (new): tool mode, one section per role. T0 decides the kind (site or tool), where to
  work (never a folder served live), what may be run, the tool's `BRIEF.md` sections and the Preserve
  contract (behaviour, hooks, addresses, storage, API calls, content, places, its own gates); a
  baseline ends Stage 0. T1 data sets and the stub; T2 the behaviour comparison by script, with its
  negative control, and the baseline maker's template; T3 concepts (angles: the instrument, the shape
  of the data, the hand), a state board and a task board in place of the scene table; T4 the build
  (presentation layer only, the project's own framework and build, no new point of failure, load or
  figure); T5 gate 1 with `check.py --profile panel`; T6 the review, function first; T7 the tool scale
  (pass mark 8, function caps, fixed brand never a charge, driven shots, required frames); T8 the loop
  (the concept changes only in round 1); T9 done means; T10 the report; T11 modes. Values from one
  field run are marked as starting values.
- Every role file routes a tool to its section of `tool.md` from inside its prompt template.
  `00-intake.md` and `brief-extractor.md` decide `Kind: site | tool` and return `kind`,
  `served_live` and `own_gates`.
- The fix-only pass, for sites and tools: when the last round leaves a high finding, one rework fixes
  only those findings and a fresh reviewer confirms them. In `crew/README.md`, `modes.md`,
  `rework-developer.md` and `claude-code-workflow.js`.
- The rubric has an owner: the reviewer scores it in its verdict (`rubric`), the operator rubric of
  `07-panels.md` for a tool; the lead copies it into `VERIFY.md` and never scores. A creativity
  verdict under `frames_required` is void.

From the bakery field run (a new site, resumed after an interruption):

- `00-intake.md`: "Resume an interrupted run": continue earlier work, fix stale absolute paths in
  `BRIEF.md`, resume at the first stage whose output is missing or not verified.
- Every role template and crew rule 7: stop only your own processes, by PID; never `pkill -f`,
  `killall` or a kill by pattern (a reviewer's pattern kill could end another agent's browser).
- `modes.md`: on a slow or shared machine every agent runs one at a time.
- After a passing round with medium findings open, one optional fix-only pass for them
  (`fixMediums` in the Workflow script, on by default).
- `claude-code-workflow.js`: `kind` in the brief schema, the baseline maker, the tool angles, the
  kind passed to every role, the void test with required frames and driven steps, the fix-only pass,
  the rubric in the review schema.
- `ELEVATE.md` and `prompt.md`: a tool is named as a valid subject and routed to `crew/tool.md`; its
  bar, its non-negotiables and its done means point there. `tests/test_build.py`: every role routes a
  tool to `crew/tool.md`, with negative controls.
