# Tool mode: dashboards, admin panels, monitors, mission controls

Read this file when `BRIEF.md` says `Kind: tool`. A site is a page someone visits. A tool is a page
someone works in, again and again, on data from a back end. For a tool, each section below replaces
the parts of a role file that it names; everything else in the crew stays as written. Each role
reads only its own section and the sections it names. The look, the archetypes, the patterns and the
operator rubric: `playbook/07-panels.md`.

| Role | Reads |
|---|---|
| brief-extractor | T0, T1 |
| baseline maker (a tool that exists) | T0 "What may be run" and "Baseline", T1, T2, T5 |
| creative-director | T3 |
| developer, rework-developer | T0 "What may be run", T2, T4, T5 (rework: T8 as well) |
| reviewer | T0 "What may be run", T2, T5, T6 |
| creativity-auditor | T7, and the film commands of T5 |
| the lead | T8 to T11 |

Order of duty for an existing tool. A gain lower in the list never pays for a loss higher up:

1. It works exactly as before.
2. The operator is faster or surer at the top tasks.
3. It looks better and it lives.

Values marked (starting value) come from one field run and are to be calibrated by the next.

## T0 Intake: kind, case, where to work, the brief, the baseline

**Kind.** Decide it in Stage 0 and write it on the `Kind:` line of `BRIEF.md`, under `Case:`.

| Signal | Kind |
|---|---|
| The page gets its content from a back end at run time (`fetch`, XHR, a websocket, server templates filled from a database); tables, filters, forms that change data, a login; the repo holds a server or an app framework; the README or the user says dashboard, panel, admin, console, monitor, mission control, back office; the same people come back every day | **tool** |
| The content is written into the pages; people arrive from a search or a link, read and leave; one action (buy, book, write) | **site** |

One test when unsure: turn the back end off. A site still says what it has to say; a tool is empty.
A project with both (a public landing page and an app behind a login): the subject is the one the
user named, or the one the session was working on; they are two jobs, never one. Still unsure: tool,
because its rules are the stricter ones.

| | New | Elevate in place |
|---|---|---|
| Site | `00-intake.md` as written | `00-intake.md` as written |
| Tool | Start from `templates/starter/`. Data enters through one small module with a written contract (routes, shapes). Sample data is called sample on the page until a real source exists. T2 has no "before" and is skipped | Everything below |

**Where to work (existing tool).** First find out whether the folder is served live: a process or a
container that serves this folder, a mounted volume, a watcher that deploys on save, a path named in
a server config or a crontab. Then:

- Not served live, and under git: work in the tool's own folder.
- Served live, or not sure: never edit it. Work in a copy (`git worktree add`, or a plain copy in
  `./elevated-<name>/`) and say in the report that the live folder was not touched.
- Only a URL and no source: do not rebuild the tool. Deliver a static prototype of the new look in
  `./elevated-<host>/`, fed by answers saved at intake, and say in the first line of the report that
  it is a prototype, not the tool.

`elevate-kit/` and the work folder `elevate-work/` sit at the project root, never inside a folder
the tool serves or builds from, and both go in `.git/info/exclude`.

**What may be run.** Running is allowed and needed: the tool's own tests, its dev server, its build.
Four limits:

- Against a real back end, only read. Controls that create, change, send or delete are pressed only
  against the stub or a throwaway database (T1).
- No credential is asked for, guessed, searched for or copied. Use the project's own dev or test
  mode, or the stub. If neither exists, the tool was read, not seen: say so.
- Never install, upgrade or remove a dependency of the project, and never change a lock file.
- Stop every server the run started, by its PID, never by name or pattern (`pkill -f`, `killall`).
  List in the report any that could not be stopped.

**BRIEF.md for a tool.** The format of `00-intake.md`, with these sections added or changed:

```markdown
Kind: tool
## Archetype         from playbook/07-panels.md, one per page when the tool mixes two
## Who operates it   roles; how often, how long; on what (desk, phone, wall screen); what they already know
## Top tasks         three to five, ranked. For each: what the operator wants to see or do; the path today (screens, clicks, scroll); where it hurts
## Data              each source: route and method, shape, refresh interval, size at its largest, who may read it
## States            for each region, which of full, empty, loading, partial, failing, stale it can be in and how each looks today; the special scopes that change what it shows (an account that can not be read, a role, a filter, one source down)
## Stack and build   framework and template engine; source and generated files; the build command and its tool; where static files go; the cache-bust habit; the page's own CSP
## How to run        command, port and settings for the before copy and the working copy on each data set (T1)
## Its own gates     every test and check the project has, the exact command, and the result BEFORE any edit
## Brand             what is fixed (it is not judged) and what is free
## Preserve          the contract below, item by item
## May be edited     the presentation files, by path. Everything else is "Will not be touched"
## Intended changes  every difference in behaviour or content the work may make. Empty by default
## Declared exceptions   kit checks that can not apply here: check id, reason, measured value (T5)
```

"Who visits" becomes "Who operates it". "Sector" names the operator's field of work; use only "Rules
that hold for every sector" of `01-direction.md`, and with a fixed brand take nothing from a
sector's palette or type.

**The Preserve contract.** Read the code that drives the page and list, by name:

- **Behaviour**: every control and what it does; sorting, filtering, search, paging; refresh and
  polling with their intervals; keyboard shortcuts; what is remembered between visits.
- **Hooks**: every element `id`, `name`, class and `data-*` attribute that a script, a test or
  another page reads. Each stays, on an element of the same kind.
- **Addresses**: routes, query and hash parameters, deep links, anchors.
- **Storage**: every `localStorage` and `sessionStorage` key and cookie, with its format.
- **API calls**: every request the page makes (method, path, parameters, body) and what it expects
  back. No request is added, dropped, changed or made more often.
- **Forms**: `action`, `method`, field names, hidden fields, CSRF tokens, validation.
- **Content**: every figure, label, note and warning, and in how many clicks. Nothing shown before
  is hidden, cut short or moved behind a click, and no new figure is computed in the page, unless
  "Intended changes" lists it.
- **Places**: where each daily control sits. A control moves only when the report says why.
- **Outputs**: downloads, print, copy buttons, the tab title, messages the tool sends.
- **Access**: ARIA roles and names, focus order, language, the existing theme control and its key.
- **Its own gates**: they pass exactly as before. A test is never edited to make it pass.
- **Honesty rules** the project states (for example "unreadable is never shown as 0").

**Preserve wins over every playbook rule.** When a rule of `07-panels.md`, `07b-tool-patterns.md` or
`anti-patterns.md` would change an item above (a new storage key, key or control, a repeated figure
merged, a hint moved behind a click, a retry or countdown the tool did not have), it is not built,
unless "Intended changes" lists it. The report names each such rule as "not built: Preserve".

**Baseline.** Stage 0 ends with it, and no design or edit starts before it. It is made by an agent
that will not build (the baseline maker, template in T2):

1. Copy every file under "May be edited", and the files they load, to `{WORK}/before/` with the
   same layout. Write `{WORK}/before/SHA256SUMS`.
2. Run "Its own gates"; save the output in `{WORK}/baseline/gates.txt`.
3. Build the data sets and the stub (T1). Start the before copy on each set.
4. Film each set into `{WORK}/baseline/film-<set>` (T5 commands), the full set in dark as well.
   Open the frames.
5. Write the behaviour script (T2), prove it with its negative control, run it on the before copy.
6. Run the checks of T5 on the before copy and save the output. A check that fails here was failing
   before the work: it is pre-existing, and a candidate for "Declared exceptions".

## T1 Data sets and the stub

A tool is judged on what it shows in every state, so every state is put on screen on purpose.

| Set | What it holds | Required |
|---|---|---|
| `typical` | A normal day, as the operator sees it most. When it holds an alert, add `calm`: the same day with nothing that needs the operator (the calm picture) | yes |
| `full` | The largest real size times ten (starting value): most rows, longest names, biggest numbers, every kind of item | yes |
| `empty` | A valid answer with nothing in it (a new account, a quiet day) | yes |
| `failing` | A source answers with an error or not at all; with several sources, one failing and all failing | yes |
| `stale` | A good load, then every refresh fails; or data with an old time stamp. A fixture switch with no cache can not make the first kind: the stub counts requests per route and answers the first from `typical`, every later one with an error | yes |
| `loading` | The first answer has not come yet (a route that never answers, or the `slow` set caught early) | yes, for `check.py live` |
| `one`, `slow`, `partial`, `storm` | One item; answers after 3 s or more; some sources answered and some not; an alert storm | only when the tool can be in that state; say which in `BRIEF.md` "States" |

`full` when the count is fixed by a place or a thing (12 benches in one glasshouse, 8 pumps on one
skid): times ten applies to what can grow, not to what can not. Keep the real count, and push
everything else to its largest: the longest name, the biggest number with its unit, every alert at
once, the longest history the tool keeps. Write in `BRIEF.md` "Data" which counts are fixed and why.

The names given to `check.py --state` are the set names above. `live.state-coverage` counts four of
them: `empty`, `loading` and `error` are required, `stale` is recommended. `failing` is the same state
as `error`: pass either name, not both. Any other name (`typical`, `full`, `frost`) is filmed and
compared with the others, not counted. A state reached only by an action (stale after a failed
refresh) is filmed with `film --steps` (a step that waits for the refresh, then a shot); for
`--state`, give it a URL whose first answer is already stale (an old time stamp).

Order of priority, when time is short or a set must wait for the browser: `typical`, `failing`,
`stale`, `empty`, `full`, `loading`, then the optional sets. Record, film and review in that order.

Where the data comes from, the first that exists:

1. The project's own fixtures, seeds, test mode or mock server.
2. Real answers recorded by GET from a development back end. Before saving, replace secrets, tokens,
   names, addresses and any personal data. Recorded data stays in `{WORK}/fixtures/`, is never
   committed and never quoted in the report.
3. Synthetic data shaped like the real answer (from the API code, its types, its tests). Mark it
   `[assumed] synthetic` in `BRIEF.md`; the report says real data was never seen.

How the page is fed, the first that works:

1. The project's own switch (a test setting, an environment variable, a mock it already ships).
2. A stub server in `{WORK}/stub/`, Python standard library only: it serves the tool's static files
   and answers each API route from `{WORK}/fixtures/<set>/`. One port for each set, or one switch.
3. A tool rendered on the server (Jinja, Django, Rails, Laravel, PHP): run the app itself with its
   test settings and a throwaway database loaded from the fixtures.

The stub lives in the work folder, never in the project, and the project's code is not changed to
reach it. For each set two servers answer, the before copy and the working copy, on the same data;
ports go in "How to run". A stub is right only when the before copy renders it with no console error
and looks like the real tool. If the page can not be fed at all, T11 applies.

## T2 Behaviour comparison: before against after, by script

The before copy is the specification. The script is `{WORK}/behaviour.py`; when the project already
has a browser test tool (Playwright, Cypress, Selenium), use that one, never install one. Start from
`crew/behaviour-skeleton.md`: its traps cost a field run hours.
`behaviour.py record <base-url> <set> > <file>.json` records, at 1440 px and at 390 px:

- After load: which hooks of "Preserve" are present; every visible line of text; the count of rows;
  the requests made (method, path, how many); storage keys and cookies written; console errors; the
  tab title; the time until the first data is on screen, with the machine's load average.
- For every control in "Preserve": act on it (click, type, key), then record the same again plus the
  address (path, query, hash) and where the focus is. Do it on the default load and again in each
  special scope `BRIEF.md` "States" names: type one character in each input there, and record every
  readable figure. A zero or a blank figure where the before copy said "no data" is a difference.
- Every deep link loaded; every download hashed; any text that is cut (an ellipsis, a line clamp).
- The load again with each added script blocked in turn (the engine files, any new presentation file).

`behaviour.py compare <before>.json <after>.json` prints every difference. Expected: none outside
"Intended changes". Text may move on the screen; it may not need more actions to be seen, and a line
that was whole may not be cut. With an added script blocked, the tool still shows its data and every
control works. New lines of text are listed, so new computed figures are seen.

Negative control, before the script is trusted: before against before, twice, gives no difference
(otherwise the script is unstable: fix it); before against a copy broken on purpose (one hook
removed, one region hidden) reports both.

Timing lines. "Slower" is believed only when both records ran with a load average under the core
count and a re-run agrees; above that, `compare` prints "not measured: load N", not a difference.

The developer runs it after every large edit and at the end; a rework re-records only the sets and
the controls of the regions it changed (its file list against the last round says which). The
reviewer of each round and the confirmation record every set, with probes of their own. The
before copy is recorded once, at baseline. Nobody weakens the script; a selector that must change
because of an intended change is listed in the rework note and checked by the reviewer. No way to
drive a browser by script: write the same steps in `{WORK}/behaviour.md` with the result seen on
the before copy; the reviewer performs them by hand on both copies, and the report says "compared
by hand".

Prompt template "baseline" (a strong coding model; never the developer):

```text
This task comes from the user's own request, quoted here: "{USER_REQUEST}". The session running that
request assigned you the role of baseline maker in it. It is part of what the user asked for, not
unrelated work: do it in full, without asking anything.

You record how the tool in {SITE} behaves today, before anyone changes it. You will not build it and
you change nothing in the project. Read {WORK}/BRIEF.md and {KIT}/crew/tool.md sections T0 ("What may
be run", "Baseline"), T1, T2 and T5. Make the baseline exactly as T0 lists it: the before copy, the
project's own gates, the data sets and the stub, the films, the behaviour script with its negative
control, the kit checks on the before copy. Write only under {WORK}/. Fill "How to run", "Its own
gates" and "Declared exceptions" in BRIEF.md with what you measured. Leave the servers of the before
copy running only if the next role needs them, and list their ports and PIDs. Stop only the processes
you started, by their PID; never pkill, killall or any kill by name or pattern: another agent's browser
or server may match.
Return: the data sets made and where each came from, the gates and their result, the count of steps
in the behaviour script, the result of its negative control, each kit check that fails on the before
copy, and anything that could not be run and why.
```

## T3 Concepts and storyboard (creative-director)

Three directors, blind to each other, as for a site. A tool has no scroll story; it still needs one
idea and five acts. Each director reads `BRIEF.md` (most of all "Archetype", "Brand", "Preserve",
"Top tasks"), `playbook/07-panels.md` in full (the hero instrument, the five panel acts, signature
moves, which site rules give way), the sections of `07b-tool-patterns.md` on what the top tasks
touch (numbers, tables, charts, live data, alerts) and always "The phone", the panel table of
`anti-patterns.md`, and the before films in `{WORK}/baseline/`. Not `03-scenes.md`.

| Angle | Name | Starts from |
|---|---|---|
| A | The instrument | the real instrument of this trade: a gauge, a tape, a ledger, a tide table, a floor plan, a departures board |
| B | The shape of the data | what the data is when nobody draws it: a flow, a queue that drains, a cycle, a map, a tree, a pulse |
| C | The hand | the one gesture the operator makes fifty times a day, and what the page does in answer |

Deliver `concepts-{ANGLE}.md`: one concept and one variant of it, under 100 lines, no code. A variant
keeps the one sentence and the hero instrument and changes one act, the drill or the lens: a part
the synthesis can graft. Return five lines: both in one sentence each, the pick, its biggest risk.
For it:

- The one sentence: "This tool is <an instrument made of its own data>; when <the event that
  matters> happens, <the instrument> <visibly does what>."
- The hero instrument: what it draws, from which real fields, how much of the first screen it takes
  (the share the archetype table of `07-panels.md` gives), and why no other tool could have it.
- The five panel acts of `07-panels.md`, one line each; at most one may be "none, because <reason
  from the data>".
- At most three signature moves from `07-panels.md`, each with the data or state it carries.
- What the operator does faster than today, in clicks or seconds; the phone version for one hand;
  what the brand fixes and where the idea lives outside it.
- Three tests, and how they pass. Swap: in another tool the instrument stops making sense. Removal:
  delete it and information is lost, not only charm. Hundredth visit: still quick, still pleasant.
- Use only fields the data has; never invent precision. Keep everything under "Preserve". A fixed
  brand is material: no new font, colour or radius; the idea lives in the instrument, the drill, the
  motion, the grounds, the arrival and the calm picture.
- Forbidden: the panel table of `anti-patterns.md`; a chart inside a card as the hero; motion that
  carries no data; the developer-world look.

The synthesis writes `STORYBOARD.md`: the one sentence, the hero instrument, the Direction block (or
"Brand: fixed, see BRIEF.md"; a free brand: the tool form of the block in `01-direction.md`), the
five acts each with the step that will prove it, the three boards below in place of the scene
table, and the runner-up in five lines (T8 says when it may be used).

```markdown
## State board
| Region | Calm | Watch | Needs attention | Data changes | Refreshing | Failing | Stale | Empty | Loading |
## Phone board
| Region | Phone job (07b "The phone") | Calm | Needs attention | Failing |
## Task board
| Top task | Path before (clicks, scroll) | Path after | What moves | Hooks kept | Step that proves it |
```

"Step that proves it" names the steps of `{WORK}/steps.json` (T5), one name per act and per top task;
the developer writes that file from the board.

Checklist before building (it replaces the checklist of `03-scenes.md`):

1. Every region has a cell for every state it can be in; no two states share a picture.
2. Every top task has a path no longer than before.
3. Every item of "Preserve" is in "Hooks kept" or untouched; nothing shown before is missing,
   unless "Intended changes" lists it.
4. The hero instrument takes its archetype's share of the first screen and belongs to no other tool.
5. The arrival is 1.5 s or less and does not replay on refresh.
6. One accent; status colours used for status only.
7. A change in the data has a named motion; an idle screen has none.
8. The long list has a shape (ranked, grouped, folded), and every row can still be reached and searched.
9. The phone board is a designed version for one hand, not a stack.
10. The page works with the engine files missing.

A concept is rejected when its hero instrument could be dropped into another tool unchanged, or when
any act slows the first action.

## T4 Build (developer, rework-developer)

The developer reads `playbook/07-panels.md` and `07b-tool-patterns.md` in full before the build, in
place of `03-scenes.md`, and `05-craft.md` only where `07-panels.md` says it still holds.

- **Edit the presentation layer only**: the files under "May be edited". Styles, the markup of
  templates and components, new presentation scripts in new files. Never the data fetching, the
  state logic, the routes, the back end, the tests, the build setup or a lock file. A bug that was
  there before is reported, not fixed.
- **Work in the project's own way.** A component framework (React, Vue, Svelte, Angular): change
  markup and styles inside the components, in the styling system the project uses; never wrap or
  move a mounted root from outside. Server templates (Jinja, Django, ERB, Blade, PHP): edit the
  templates and partials; keep every block, include, loop, form token and translation tag. The
  engine files are classic scripts: put them where the project keeps static files and load them the
  way it loads its others, with its cache-bust habit. After the tool renders new nodes that carry
  `data-el-*` attributes, call `Elevate.init(node)` (`engine/API.md`).
- **The build.** Run the project's own build command with its own tool. If that tool is not
  installed, do not install it: edit the sources, say the build was not run, and T11 applies.

| Rule for a site | For a tool |
|---|---|
| All content in the HTML, readable with JavaScript off | The shell (title, headings, help) reads with JavaScript off, and one sentence says the data needs it |
| No inline script, no style attribute, no style element | None added. What the before copy had may stay; never loosen the page's own CSP |
| No external request | The same hosts as before, no new one |
| Colours are the `--el-*` tokens | Map the tool's own tokens onto the `--el-*` tokens; rename nothing other pages use |
| Light and dark with the engine's toggle | Keep the tool's own theme control and storage key and make the engine follow it; add a toggle only when the tool has none and the brand allows a second theme |
| Works from `file://`, no build | Works the way it worked before |

- **No new point of failure.** With the engine files or any new script missing, the tool shows its
  data and every control works. No rule hides a working part until a script has run: never key a
  hidden tool part on `html.el-js` or `html:not(.el-js)` (`el-js` means the engine runs, not that the
  data is there; `engine/API.md` 15.1). Script-only parts hide with the `hidden` attribute the tool's own script
  removes, or from a stylesheet inside `<noscript>`.
- **No new load.** No new request, no shorter polling interval, no retry the tool did not have.
- **No new figure.** Nothing is computed in the page that the back end did not send, unless
  "Intended changes" lists it and the page says how it is made.
- **Speed.** The first data is on screen no later than before; the arrival never waits for motion.
- Order of work (it replaces the order of `05-craft.md`): tokens mapped; the state board region by
  region; the drill; the hero instrument; arrival and motion last. The engine is an add-on: load
  only the engine files the storyboard uses, never because a site template says "copy the three".
- **No change made for a check.** A change whose only effect is on what a kit check measures (text
  hidden from the check but not from the operator, a closed `<details>` made to count differently)
  is declared in the rework report with the check it moves, and the reviewer judges it.
- After every large edit and at the end, in this order: the project's own gates, `behaviour.py`
  against the baseline, then gate 1 of T5. The stage ends when all three are clean. The rework
  developer runs the same three before it stops.

## T5 Gate 1 for a tool: the machine

`check.py all` on a site folder is the gate for a site. For a tool it runs the story profile and can
never pass: never run it. A role template's `{GATE}` is, for a tool, this section: the check tool with
the panel profile, on the working copy served on each data set (`python3 {KIT}/tools/check.py --help`
gives the exact flags of this version):

```
python3 {KIT}/tools/check.py lint <static folder> --profile panel --root <dir> --map <prefix>=<dir> --route <pattern>
python3 {KIT}/tools/check.py film <url of set> --profile panel --wait-for <first data selector> --out {WORK}/film-<round>-<set>
python3 {KIT}/tools/check.py film <url of set> --profile panel --wait-for <selector> --dark --out {WORK}/film-<round>-<set>-dark
python3 {KIT}/tools/check.py film <url of typical> --profile panel --wait-for <selector> --opening --out {WORK}/film-<round>-opening
python3 {KIT}/tools/check.py selectors <url of typical> --profile panel --wait-for <selector> [--device phone]
python3 {KIT}/tools/check.py film <url of typical> --profile panel --steps {WORK}/steps.json --out {WORK}/film-<round>-steps
python3 {KIT}/tools/check.py live <url of full> --profile panel --wait-for <selector> \
  --state empty=<url> --state loading=<url> --state error=<url of failing> --state stale=<url>
```

`--root` is the folder `/` maps to, `--map` each URL prefix served from another folder, `--route`
each path a server route answers. `steps.json` drives every act of the storyboard (hover, click,
type, keys, inner scroll, a drag with the pointer, a tap and a swipe by touch) and films each step;
`check.py film --help` gives the fields. `check.py selectors <url>` lists the controls of the
rendered page, each with a selector that matches it alone, its role, its name and what the hand can
do with it (drag, click, type, key): the selectors for a steps file, without reading the code. A
step that answered once and not on a repeat (a second "1 h back" at an end stop) warns; a step that
is silent on purpose says `"expect": "none"`. `--device` wins over a script's `"devices"`.
The profile skips the scroll-story checks and says so, judges the shell with JavaScript off
(`live.nojs-shell`), the answer to the hand on the data (`live.hover-answer`), the state coverage
(the names of T1), and runs the text checks (`live.phone-text`, `live.text-collision`,
`live.text-edge`, `live.text-contrast`) on every declared `--state` as well as on the default page.
Films: every set in light; `full`, `empty`, `failing` and `stale` in dark as well (T9 point 4); the
opening once, on `typical`.
Open the first frame of the dark film: if it is not dark, the tool's theme is a stored choice; set it
the tool's own way and film again.

**Declared exceptions.** A check that fails on the before copy, and only for the same reason after
(a CSP line or an external host the tool already had, a theme control of its own), goes in "Declared
exceptions" with its measured value, so the count is never higher than before. It is measured with
the same command, set and `--state` list as gate 1, so the two counts compare. They are written at
intake, by the baseline maker. Later only the lead may add one, with the reason, and the report lists
it as added late. The developer never declares one. A failure not in the list is a failure. The tool
and its thresholds are never edited.

Gate 1 passes when: the project's own gates give the baseline result; `behaviour.py compare` shows no
difference outside "Intended changes"; lint, each film and `live` pass, or fail only on declared
exceptions.

## T6 Technical review (reviewer)

Function first. The reviewer works in this order and writes the result of each step:

1. Run the project's own gates. Compare with `{WORK}/baseline/gates.txt`.
2. Run `behaviour.py record` on the working copy for every set and `compare` with the baseline. Add
   at least five probes of its own (a deep link, a key, a filter after a refresh, a narrow screen, a
   blocked script, one keystroke in a special scope of "States").
3. Walk the "Preserve" list item by item: each gets "holds" or "broken", with the evidence.
4. Content: everything the before copy showed is shown, whole, in no more clicks. Every new figure
   is in "Intended changes".
5. States: every set of T1 the tool can be in gives its own picture, and none of them lies.
6. Then gate 1 of T5, and what the tool does not check: keyboard, both themes, five widths, zoom,
   reduced motion, contrast.
7. The operator rubric of `playbook/07-panels.md`, line by line, 0, 1 or 2, a frame or a step each,
   in `rubric` (of 24). The reviewer owns it; the lead copies it into `VERIFY.md`.

It reads the files that differ from `{WORK}/before/` and what they load, not vendored or generated
files. It presses changing controls only against the stub.

Severity. High: any difference in behaviour, hooks, addresses, storage or API calls outside
"Intended changes"; a project gate that passed before and fails now; information lost, cut or moved
behind a click; a state that lies (failing looks calm, unknown shown as zero); a new point of
failure; new load on the back end; an undeclared failing check; a control of a top task that exists
and does not work (a drag that jumps to the wrong value, a button that does nothing), on any device.
Medium: wrong in one state, on one device or in one theme. Low: polish. A defect the before copy
also has is `pre_existing`: listed, not a regression, fixed only when the brief asks. A
`pre_existing` high does not block "done" (T9) and the loop does not count it; the report lists it
under honest limits. It stops being `pre_existing` when the work made it worse, or when "Intended
changes" lists its fix.

**The confirmation review** (after the fix-only pass, `{ROUND}` = `fix`, `"round": "fix"`): it
checks only the findings the pass fixed, runs steps 1 and 2 above on every set, and rescores the
rubric lines those findings touched, with a frame each; the other lines are copied from the last
review and marked "copied". It writes `review-fix.json` with the same keys.

**The broken-control cap is the reviewer's.** A high finding on a control of a top task caps the
creativity score of the same round at 5 until a later review marks it fixed. The reviewer writes it
in `findings` with `"caps_creativity": true`; the lead applies the cap to the audit score in the
report. The auditor does not lower its own score for a defect; it reports what it saw (T7).
Drive such a control with `film --steps` (`drag`, `tap`, `swipe`), never only by reading the code.

Keys added to `review-rN.json`:

```
"own_gates": "before: 75 passed; after: 75 passed",
"behaviour_diff": "0 differences outside Intended changes (62 steps, 4 sets), or the list",
"preserve": [ { "item": "...", "result": "holds | broken", "evidence": "..." } ],
"regressions": 0,
"sets_seen": ["typical", "full", "empty", "failing", "stale"],
"rubric": { "lines": { "1": 2 }, "total": 0, "of": 24, "frames": { "1": "shot path" } },
"findings[].pre_existing": true | false,
"findings[].caps_creativity": true | false
```

## T7 Creativity audit (creativity-auditor)

The auditor is a creative director who has judged interface awards and has also sat an on-call
shift. The role rules do not change: a fresh agent each round, never a builder; it must look; its
score is written before it opens any code or `STORYBOARD.md`.

**The question.** "Would the owner open this tool to show it to someone, and would the person who
works in it all day refuse to go back?" Both halves count. A show that slows the operator fails; a
fast tool nobody would show is a 6.

**What it films and drives.** `BRIEF.md` (archetype, top tasks, what the brand fixes), the before
films in `{WORK}/baseline/`, and the working copy on every data set. It films each set itself (the
film commands of T5, into `{WORK}/audit/film-creative-r{ROUND}-<set>`), desktop and phone, with the
dark films and the opening T5 lists. Then it drives the page with `film --steps` (a steps file of
its own in `{WORK}/audit/`), on the before copy and on the working copy, and keeps every shot in
`{WORK}/audit/creative-r{ROUND}-shots/`: load and wait; press a key during the arrival; move slowly
over the hero instrument, then fast, then hold still; point at a row while the instrument is in view
(does the instrument answer?); pick an item with the pointer and with the keyboard; go back; change
the lens if there is one; refresh twice; each top task of the brief; the same pick on the phone by
touch; the first screen in calm and in alarm with every text blurred.
The selectors come from `check.py selectors <url>` (T5), which reads the rendered page, not the
code: running it is allowed before the score. Drags, taps and swipes are steps of the file
(`"drag"`, `"tap"`, `"swipe"`); a private browser script is never needed.
An auditor that could not drive the page says so; the lead reports its verdict as provisional.

**Required frames.** Not every frame of a long list. Required: the first screen of every set,
desktop and phone; the dark films of T5; the opening strip; every driven shot; and the before frame
of the same set, device and step for the first screens and the top-task shots only. The before
shots are driven once, by the round 1 auditor, into `{WORK}/audit/before-shots/`; later rounds reuse
them and say so. `frames_required` is their count. A new tool has no before copy:
there are no before frames, `frames_required` counts the rest, the before side of `tasks` is a plain
table of the same data (T7 caps), and `jump_from_before` is "no before".

**The tool scale.**

| Score | Means |
|---|---|
| 9 to 10 | The operator would refuse to go back, and people who never use the tool ask to see it. An instrument that exists nowhere else; the mark itself opens; calm and alarm are two worlds |
| 8 | **The pass mark.** The owner would show it. One hero instrument no other tool could have; with the text blurred the state reads from three metres; one drill or lens keeps context; clearly better than before at the top tasks; no cap applies |
| 7 | One real signature move and honest states; the rest is the brand's stock list |
| 6 | A careful restyle with one moment; the state told in banners; cleaner than before, the same tool (the usual first pass) |
| 5 | A tidy admin template in good colours: new colours on the old layout |
| 4 | Decoration added (glass, glow, motion with no data), or prettier and slower |
| 3 | A state lies, or motion blocks the task |
| 1 to 2 | Broken, or data lost or hidden behind effects |

Half scores are allowed. The scale and the caps are starting values: one field run, to calibrate.

**Caps.** Check them first, by driving; each caps the score whatever the look. Failing or stale
looks like calm: 3. Something under "Preserve" broken, or information lost or cut: 5. A top task
takes more steps or time than before (a new tool: than a plain table): 5. The first thing to do is
not obvious in three seconds: 5. An animation makes the operator wait, runs over 1.5 s, can not be
skipped, or replays on refresh: 6. A move with no key or no touch path, or a fact shown only on
hover: 6. Motion or polling while idle or hidden: 6. Fewer rows or values reachable on one screen
than before, unasked: 6.

A defect is not a cap of this list. A control that exists and does not work (a broken drag, a dead
button) is a high finding of the reviewer, and that finding caps the score at 5 until it is fixed
(T6): the reviewer owns it and the lead applies it. The auditor scores what the design does when it
works, and writes the defect it saw under `review_defects_seen` with its shot, so the reviewer and
the lead can find it. A move whose key or touch path is missing is still the cap of 6 above.

**The brand rule.** What the brief marks as fixed (colours, fonts, a house look, likeness to a vendor
console) is never a charge and never lowers the score. The charge is "nothing was added on top of
the brand": say in one sentence what this tool does that the vendor's own screen does not, or write
"nothing". No font, colour or radius outside the brand is ever rewarded.

**Never reward decoration.** For each move praised, name the data or the state it carries. If none,
it is decoration: failure 3, life as wallpaper.

**The nine panel failures** of `07-panels.md` replace the seven of a site. Each is "absent" or
"present: frame", under the keys `chart_in_a_card`, `state_told_by_banner`, `life_as_wallpaper`,
`stock_list`, `swap_drill`, `never_calm`, `performance_that_taxes`, `vendor_clone`,
`small_faint_or_squeezed`.

**The questions**, each answered with frames or shots, in place of the eight of `06-verify.md`: the
one sentence in your words; the hero instrument and whether another tool could have it; each of the
five acts (arrival, drill, change of lens, state flood, the hand); each top task before and after,
in clicks and seconds; typical, empty, failing and stale as four pictures (which two look alike?);
the nine failures; what the operator will remember; what this adds on top of the brand; the phone.
Score with the tool scale. The operator rubric is the reviewer's (T6), not this role's.

**Verdict.** The schema of `creativity-auditor.md`, with `seven_failures` replaced by `nine_failures`
and `acts` holding `arrival`, `drill`, `lens`, `state_flood`, `hand`. Added keys:

```
"hero_instrument": "what it is, its share of the first screen, could another tool have it; frame",
"caps": { "failing_differs_from_calm": "pass | fail: frames", "...": "one key per cap above" },
"tasks": [ { "task": "...", "before": "clicks, seconds", "after": "clicks, seconds", "verdict": "faster | equal | slower" } ],
"on_top_of_the_brand": "one sentence, or 'nothing'",
"jump_from_before": "what a person would notice in five seconds, or 'no before'",
"review_defects_seen": ["a control that did not work: what, the shot; the reviewer judges it"],
"sets_seen": ["typical", "full", "empty", "failing", "stale"],
"frames_required": 30, "driven_steps": 14,
"optional_polish": ["at 8 or more, in place of must_fix: what would lift it further"],
"before_shots_reused": "the round whose before shots were used, or 'none'"
```

`driven_steps` counts the steps run on the working copy whose shot it opened; before shots are not
counted. Cap keys, one each: `failing_differs_from_calm`, `preserve_intact`, `tasks_not_slower`,
`first_action_obvious`, `no_wait_on_motion`, `key_and_touch_path`, `still_when_idle`,
`rows_reachable`.

A tool verdict is void when `frames_looked_at` is under `frames_required` or `driven_steps` is 0: a
tool performs under the hand, and stills of a scrolled page do not show it. `must_fix` items never
ask for a change to anything under "Preserve" or to the fixed brand.

## T8 The loop for a tool (the lead)

- Each round starts only when gate 1 (T5) is clean on the developer's side. A broken tool is not
  sent to the creativity auditor.
- **The concept changes early or never.** Only the round 1 rework may rebuild around the runner-up,
  and only when round 1 scored under 6 and the verdict names the concept as the problem (starting
  value). Later reworks apply the must_fix items and the findings; they do not restructure a region
  the verdict lists under `keep`. A tool is reworked with care, not boldly: a must_fix that would
  change behaviour is skipped with its reason.
- Three audit rounds at most, then the fix-only pass of `README.md` when a high finding is open, then
  one confirmation review. A high finding that survives the fix-only pass: put that region back from
  `{WORK}/before/`, run gate 1 again, and report it.
- When in doubt between the new design and the old behaviour, the old behaviour wins.
- **Time.** A tool with many data sets is a working day or more (one field run, nine sets: about
  13 hours). Budget (starting values): baseline 1 h plus 5 to 8 min a set for each copy; build 2 to
  3 h; a review or an audit 1.5 to 3 h; a rework 0.5 to 1.5 h. Say so in the first progress line.
  A step at twice its budget: the lead cuts to the priority order of sets (T1) and reports it.

## T9 Done means for a tool

1. The project's own gates give the same result as the baseline, run by the reviewer on the final files.
2. `behaviour.py compare` shows no difference outside "Intended changes" on every data set, and its
   negative control was run.
3. Every item of "Preserve" is marked "holds" by an independent reviewer.
4. Gate 1 of T5 passes, or fails only on declared exceptions; the required frames of full, empty,
   failing and stale were looked at, desktop and phone, light and dark.
5. The operator rubric of `playbook/07-panels.md` passes (20 of 24 or more, or its "n/a" form; no
   zero; lines 4, 5 and 6 at 2), scored by the reviewer and copied by the lead into `VERIFY.md`.
6. The last independent review, or the confirmation after the fix-only pass, has no high finding
   other than `pre_existing` ones (T6); an independent creativity audit gives 8 of 10 or more on the
   tool scale.
7. Nothing from the panel table of `anti-patterns.md` is on the page; every figure comes from the
   data or is listed in "Intended changes".
8. The way back exists and was tried once: `{WORK}/before/` holds the original files and the report
   gives the command that restores them.
9. Every server the run started is stopped. The user has the report of T10.

A point that could not be met is named. Points 1 to 3 are never traded for points 5 or 6.

## T10 The report for a tool

The six points of `README.md` Stage 7, changed like this:

1. Where the tool is (the folder, and whether it is the project or a copy), how to run it on the stub
   and on its real back end; first line, when it applies: "This is a prototype, not the tool."
2. The one sentence, and what the operator can now do sooner.
3. Frames in pairs, before and after: the first screen, a top task, the failing state, the phone.
4. Scores of every round (tool scale, the review's counts, regressions), the fix-only pass, the
   operator rubric; the project's own gates before and after; the behaviour comparison in one line
   (steps, sets, differences).
5. What was assumed, what must be confirmed, every intended change in behaviour or content, every
   declared exception and who declared it.
6. Honest limits: data sets never seen (real data above all), states never filmed, gates that could
   not run, findings left open, defects that were there before, what was not touched. Then the files
   changed (a list against `{WORK}/before/`), the command that puts the original back, and that
   nothing was committed or deployed.

## T11 Modes for a tool

- Besides the needs in `modes.md`: a way to run the tool (its dev server, its container, or the
  stub), its test runner, and its build tool when it has a build. Check them at intake; write what is
  missing in `BRIEF.md`.
- The project's own gates and `behaviour.py` are facts, not opinions: they are signed in mode (a)
  and in mode (b) alike; only the audits are provisional in mode (b).
- **One browser at a time.** `check.py` takes the machine's browser lock while Chrome runs and
  prints "waited N s"; a `behaviour.py` built on `crew/behaviour-skeleton.md` shares it, and any
  other browser tool runs under its `lock` command. A wait over 10 minutes is a progress line. One
  server for each data set and copy; on a small machine the reviewer and the auditor run one after
  the other.
- **A working tool is never left changed and unverified.** With no browser (mode c), a build that
  can not run, or a page that can not be fed at all: make the changes in a copy (`./elevated-<name>/`)
  or leave them as `{WORK}/elevate.patch`, leave the original as it was, run what can be run (the
  project's tests, `check.py lint`), and say in the first line of the report: "The changes are in
  <place>. They were not seen in a browser and not compared with the original."
