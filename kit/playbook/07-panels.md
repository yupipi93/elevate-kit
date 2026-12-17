# 07 Panels: tools people work in

Read in phase 1, in full, when `BRIEF.md` says `Kind: tool`: a dashboard, an admin panel, a monitor,
a mission control, a work queue. A site is visited; a tool is worked in, for hours, again and again.
The process (intake, the baseline, data sets, the before copy, who may declare an exception) is
`crew/tool.md`. The reference patterns (numbers, tables, charts, live data, alerts, navigation,
forms, panes, accessibility, the phone, three example concepts) are `07b-tool-patterns.md`: the
builder reads it in full before the build; a director reads the sections `crew/tool.md` T3 names.

Numbers here are of two kinds. Sourced or measured ones stand alone. Numbers set by judgement say
"starting value": tune them in a field test, never treat them as measured.

## The operator's bar

For a tool these six lines replace "The bar" of `ELEVATE.md`:

1. The state is read in five seconds, from one look at the first screen.
2. The exception stands out, and normal is quiet.
3. Every number carries its unit, its window, a comparison and its age.
4. The top task takes the fewest steps, by pointer and by keyboard; never more than before.
5. It never lies: stale, partial, failing, unknown and empty each look different from fine.
6. It is still when nothing changes, and it is plainly this tool: one instrument made of its data.

A tool that is only calm, honest and tidy scores 6 or 7. The pass mark of 8 needs the one idea below:
the operator would refuse to go back, and the owner would open it to show someone.

## An existing tool, and a fixed brand

Order of duty. A gain lower in the list never pays for a loss higher up:

1. It works exactly as before (`crew/tool.md` keeps the contract and compares by script).
2. The operator is faster or surer at the top tasks.
3. It looks better and it lives.

- The recipes in this file are the default for what the brief leaves free. **Preserve wins over
  every rule here and in `07b` and `anti-patterns.md`** (`crew/tool.md` T0): a recipe that changes
  what the tool does or stores (a new shortcut or storage key, undo in place of a confirm dialog, a
  moved control, a retry button, a hint moved into `?`, one figure of two merged) is an intended
  change, built only if `BRIEF.md` lists it, and otherwise reported as not built.
- A control, a column or a shortcut keeps its place unless the report says why it moved. Filters
  stay above what they scope.
- An existing tool keeps its chart library and is styled through its options. A new tool draws its
  charts by hand in SVG or canvas from the tokens.
- **The fixed brand.** When the brief fixes a brand (a vendor's console, a company's design system),
  its palette, type, radius, logo and chrome win over every recipe here, with no declared deviation.
  Resembling the brand the tool must keep is never a fault, for the builder or for an auditor. The
  fault is nothing added on top. The idea lives where a brand does not reach: the hero instrument,
  the drill, the motion, the state of the ground, the arrival, the calm picture. Test: one sentence
  that says what this tool does that the vendor's own screen does not.
- **The engine is an add-on.** With the engine file blocked, the tool shows its data and every
  control works. No rule hides a working part until a script has run: never key a hidden tool part on
  `html.el-js` or `html:not(.el-js)` (`el-js` means the engine runs, not that the data is there;
  `engine/API.md` 15.1). Script-only parts hide with the `hidden` attribute the tool's own script
  removes, or from a stylesheet inside `<noscript>`. Rows rendered after a fetch sit inside a
  `data-el-live` container (or get `Elevate.init(node)`), or their reveals never start.
  The optional `engine/elevate-panel.js` holds the panel helpers (`engine/API.md`); a tool needs no
  canvas field, and loads `elevate-fields.js` only for a hero ground.

## Pick the archetype

Write the archetype in `BRIEF.md` before any design, one per page: a tool may mix two (a monitor
home and admin pages). Every later rule is read through that choice.

| Archetype | Operator and session | First screen answers | Density | Hero instrument | Live | Phone is for |
|---|---|---|---|---|---|---|
| Monitor wall | Nobody touches it; read at 3 to 6 m, all day | Is everything fine? What is not? | Few items, very large type | Half the screen or more | Yes, automatic | Not a target; a status page |
| Mission control | Trained operator, hours, acts under pressure | What needs me now, and what do I do? | High, in levels | A third of the first screen | Streaming | Triage one alert, acknowledge |
| Analytics dashboard | Analyst or manager, minutes, explores | How are the measures moving, and why? | Medium | A third of the first screen | Periodic | Read the key numbers |
| Admin (records) | Staff, the same tasks all day | Where is the record, how do I change it? | High | Inside the table, or a band of at most 25 % of the height (starting value) | Rarely | Look up one record, one edit |
| Work queue | One person clearing items one by one | What is next? | Medium to high | The queue itself, beside the open item | Items arrive | Process a few items |
| Single-purpose | Anyone, short visits | The one figure, and is it normal? | Low to medium | A third or more, with the hero number on it | Yes or periodic | The whole tool |

A monitor that is also worked in at a desk (read from across the room most of the day, then used up
close to drill, log or fix): write "Monitor wall, worked at a desk" in `BRIEF.md`. The first screen
follows the monitor wall (state readable from 3 m, few items, very large type, live); every control
follows mission control (keys, drill, focus, hover answers), and the wall view hides no control the
desk needs. This pair is the one exception to "one per page"; any other mix is two pages.

What differs:

- **Monitor wall.** Smallest text 24 px at 1920 by 1080 for 3 m (starting value). Dark by default.
  No pointer, no hover, no menus. Change is a colour, a shape and a count; motion is almost none.
  Wall mode is the same DOM at another scale, never a second design.
- **Mission control.** Four display levels: overview, unit, detail, diagnosis. The overview shows
  every unit at once with the abnormal ones marked; one click goes one level down, `Esc` one up.
  Alerts and the controls that answer them sit on the same screen.
- **Analytics dashboard.** One question per page. One time range shared by every chart. Drill down
  by link to another page or a side pane, never by stacking more charts.
- **Admin (records).** The table is the content. Speed of the repeated task is the design: search,
  filter, open, edit, back, with the place kept. The hero instrument never pushes the table down:
  the first 10 rows show at 1366 by 768 (starting value).
- **Work queue.** Keyboard first. The next item opens with no click; the decided item leaves with a
  motion that says where it went; undo is one key.
- **Single-purpose.** The house finish: the hero number standing on the instrument, one list, the
  state honesty below. The only archetype where an ambient ground may live behind the top area.

## What changes from `05-craft.md` and `anti-patterns.md`

For a tool this table replaces the rows it names. Everything else in `05-craft.md` holds: C2
contrast, C3 no overprint (an opaque sticky header over scrolled rows is not an overprint), C5 motion
a graphics card can hold, the tokens, the focus ring, the house easing, `tabular-nums`, the copy rules.

| Topic | Site rule | Tool rule |
|---|---|---|
| Text size | C1: body 17 px, fail under 15, notes in panels included | Cells, controls and list text 13 to 14 px; labels 12 px; nothing under 12. Prose (help, empty states, dialogs) 15 to 16 px. Contrast 4.5:1 unchanged |
| Measure | 45 to 65 characters | Prose only. A table or a log uses the width it needs |
| Spacing | Section padding up to 10rem; "generous space" | A 4 px unit; pane padding 12 to 24 px; three row heights chosen by the user (`07b`, tables). In a tool, density is the care |
| Radius | Sheets 48 to 80, cards 20 to 24 | Rows, inputs, tiles 4 to 8 px; panels 12 px; pills for status only |
| Colour | 70 % paper, accent under 5 %, two text colours | A neutral ground; three text levels (ink, muted, disabled); four status colours used for status only; a separate series palette |
| Layout | "Not three equal cards"; a grid of equal cards is generic | Equal tiles in a KPI strip and equal rows in a table are correct: equal anatomy makes comparison fast. A strip of tiles as the whole first screen is still failure 1 below |
| Catalogue | A dense catalogue becomes five chosen items | The list is the job. It gets a shape (ranked, grouped, the tail folded) and every row stays reachable and searchable |
| Monospace | Real code only | Code, ids, hashes, log lines, timestamps in logs, and numeric columns of a font without tabular figures |
| Pointer | A field that follows the pointer | Nothing behind the data answers the pointer. The data answers: hover, scrub, focus |
| Micro-interactions | Magnetic, tilt, depth, cursor follower, text on a curve, marquee | None of them. Press, focus, busy, done |
| Rolling numbers | Every figure that is proof | The one or two numbers that matter, and only when they change less often than every 5 s (starting value) |
| First screen | The name, the one sentence, the one action | The state and the work. No pitch, no paragraph above the data |
| Details 6, 9, 10 | A designed footer; one hand-made surprise | One footer line (release, commit, date, and the data's "as of"); the surprise is the hero instrument |
| Targets | 44 px | 24 px with a pointer in a dense table; 44 px on touch; the row is the target, not only its icon |
| Theme toggle | `data-el-mode-toggle` in the navigation | An existing tool keeps its own theme control and storage key; the engine follows it. A tool with one theme locks it |

The tool's own anti-patterns are the panel table in `anti-patterns.md`.

## The one idea and the hero instrument

Write one sentence before any layout: "This tool is <an instrument made of its own data>; when <the
event that matters> happens, <the instrument> <visibly does what>."

The **hero instrument** is that sentence drawn: one drawing of this tool's own data, on the ground and
not inside a card, at the share of the first screen the archetype table gives. It is to a tool what
the carrier is to a story. Examples of the kind: a river whose width is traffic, a ring of the day's
jobs, a floor plan whose rooms carry their state, a column whose height is the work left.

- It is drawn from real fields. No invented precision (no hourly curve from daily data).
- The figure the tool exists for stands on it, said once per screen. A readout of the hand sits
  beside the reading head with its own label ("Sun 13: 7.53"); the main figure never changes
  meaning under the pointer.
- Three tests. **Swap:** put another tool's data in and it stops making sense. **Removal:** delete
  it and information is lost, not only charm. **Monday:** on the hundredth visit it is still quick.
- It is not a picture of the subject (a rocket beside the telemetry), and it never pushes the first
  action or the first rows below the fold.

## The five panel acts

A tool still has five acts. The data and the hand drive them, never the scroll.

| Act | Replaces | What to build | Limit |
|---|---|---|---|
| Arrival | Opening | The instrument reads the data in, in the data's own order, and rests on what needs the operator | Once per session; under 1.5 s; any input ends it; data is never held back; a refresh never replays it |
| The drill | Scroll story | The picked mark itself opens into its parts and folds back; the overview stays in sight | Under 300 ms; `Esc` returns the same way; `j` and `k` step |
| Change of lens | Axis change | The same data re-projected (time to composition, list to map, desk to wall); every mark travels to its new place | Only when the data has a second true shape. A tab that swaps one chart for another is not a lens |
| State flood | Flood | Calm, watch and alarm are three grounds, readable from 3 m with every word blurred | Caused only by data; never the only signal; text contrast holds; nothing flashes; calm is the default |
| The hand | Pointer field | Scrub, brush or drag on the instrument; the readout follows | Every gesture has a key and a touch path; nothing is hover-only |

At most one act may be left out, with a reason from the data (admin pages often have no lens).
The times in the Limit column are starting values.

## Signature moves

One hero instrument and at most three other moves; more is a demo reel. Every move carries data or
state (delete it and information is lost), has a key and a touch path, and costs nothing while idle.

| Move | What it is | Fits when | Harms when |
|---|---|---|---|
| Arrival that reads in | The instrument draws itself in data order and brakes on the item that needs the operator | First load of a session; data with an order | It replays on refresh, delays numbers, or runs over 1.5 s |
| Reading head | A cursor on the instrument with a labelled readout; arrow keys step it | Time series, sequences | Values only on hover; the readout covers neighbours |
| The mark opens | The picked bar, row or cell expands into its parts and folds back | Hierarchies: day to resources, job to runs | Fast comparison of many items: a side pane with `j`/`k` is faster |
| State as atmosphere | The ground and the brand mark carry health; an alarm tints the ground from where the fault is | Monitors; anything glanced at from across a room | It is the only signal; it tints text areas; it flashes |
| Ground on the data's clock | Paper by day, deep by night by the data's own clock; stale data cools and dims | Tools tied to a day: jobs, energy, shifts | The user picked a theme by hand |
| Heartbeat | A pulse on each real event; grey and still when offline | "Is it still connected" is a real question | A timer dressed as a pulse; a loop with no event |
| Refresh as a diff | Only what changed moves; changed values roll; a new row gets a ring that fades once | Anything that polls | The page re-staggers on each poll; scroll or focus is lost |
| Ghost of normal | The usual band, yesterday or the budget drawn behind today | Anything with a baseline | The baseline is invented or too noisy to be honest |
| Brush and ask | Drag over a range and the rest of the page answers for it | Analysis, logs, costs, latency | A monitor with one answer; it fights page scroll on a phone |
| Draggable threshold | The alert line is a handle; dragging shows what would have fired | Budgets, quotas, alert tuning | It changes production with no confirm or undo |
| Replay | A scrubber plays an incident back through the same instrument | Post-mortems, deliveries | Replay can be mistaken for live: mark the mode on the ground itself |
| Command palette | One key; the trade's own verbs; each row shows its shortcut | More than about 15 actions (starting value) | It is the only path to an action |
| Wall mode | `?wall` or one key: chrome gone, the instrument full screen, numbers readable at 3 m | Mission controls, a screen in a room | A second design that drifts from the desk view |
| The calm picture | "Nothing needs you" designed: the instrument at rest, one sentence, a real time | Always; it is the state seen most | Confetti; or absent, so the page always looks half-worried |
| Units you can see | Each real event is one mark that travels to where it counts | Low event rates | High rates (snow); GPU burned while idle |
| State beyond the page | Tab title with the count, a favicon with a badge, `theme-color` per state | Tools left open in a background tab | It blinks |

## The look for eight hours

A tool is looked at all day. The ground is calm so the exception can be found.

| Element | Rule |
|---|---|
| Ground | A flat tinted neutral in both modes. The state flood tints it (at most 6 % of a status colour, starting value) and holds still. An ambient field only in the single-purpose archetype or a wall, only behind the top area, never behind a table, a chart or a form |
| Surfaces | Opaque where data sits. Glass only on the sticky top bar. Elevation by one step of tone or a 1 px line; a shadow only for what floats (menus, dialogs, toasts) |
| Hero number | `clamp(44px, 6vw, 72px)`, `tabular-nums`; the lightest weight the brand font has that keeps 3:1 stroke contrast, never under 300 below 48 px; 500 or more on a wall |
| Accent | One colour for the tool. Status colours are separate and never decoration; series colours are a third, separate set |
| Tokens | Ground, surface, line; ink, muted, disabled; accent; ok, warn, bad, info, each with a soft tint; series 1 to 6 plus "other"; focus |
| Type | A calm sans with tabular figures; monospace by the override table |
| Top bar | Sticky: a brand mark that shows life, the name, one status pill; then search, one primary action, the theme control |
| Words | At most two lines of text above the instrument. Hints live in `?` and in tooltips, not on the page |
| Modes | A wall or an operations room is dark by default; an office tool follows the system. Both are designed |
| Identity | From the type, the accent, the icon family, the chart style, the microcopy and the instrument; never from decoration behind the data |

The developer-world look stays out: a tool is an instrument, not a terminal. Monospace for data
where the table allows it is not that look; green on black and ASCII borders are.

## Motion budget

1. **Calm test.** With no data change and no input the screen is still, except one sign of life (the
   brand mark or the live pill). Two frames 10 s apart differ in one small region only.
2. Motion has two causes: the data changed, or the operator acted. Decoration never moves.
3. Durations: feedback 70 to 150 ms; panels, sheets and toasts 150 to 240 ms; nothing over 400 ms
   except the arrival. Entrance stagger for the first 8 items only and 400 ms in total (starting
   values), once per load; later renders never replay it.
4. One thing asks for attention at a time. A change tint lasts 1 to 2 s and never repeats for the
   same value. A critical alert may pulse three times on arrival, then holds. Nothing blinks or loops
   in side vision.
5. Layout never shifts on refresh: rows and skeletons keep their height; a number that changes width
   moves no neighbour (`tabular-nums`, fixed column widths).
6. Never in a tool: magnetic buttons, tilt, cursor followers, marquees, text on curves, parallax,
   pointer-following fields, scroll-driven scenes, a skeleton shimmer on every poll.
7. Reduced motion: values swap with no roll; the sign of life becomes a static word.
8. Cost: an idle tool uses almost no GPU. Infinite animations touch `transform` and `opacity` only;
   polling and motion pause when the tab is hidden; motion the operator cannot see (a collapsed pane,
   a row scrolled away) is paused; re-render only when the data changed; scroll and focus stay where
   they were across a refresh.
9. A held theme (the state flood) keeps blurs small and big surfaces on plain tokens: its fade repaints
   the whole page every frame, and large `box-shadow` blurs or `color-mix()` on big areas drop a slow
   machine to a few frames a second.

| Technique | How, and its ration |
|---|---|
| Arrival | `data-el-reveal` with a stagger on the first 8 items, once per session |
| A number changes | `Elevate.text.odometer(el, value)` on the one or two numbers that matter; others swap with a 1 s tint. Text written into a `data-el-count` element from outside kills its roll |
| A list re-renders | `Elevate.panel.patch(list, html)`, not `innerHTML`: kept items keep their element, so the keyboard focus survives the packet. Live timers start inside `Elevate.on('ready', ...)` |
| Something new | A ring on the row that fades over 1.8 s; old events never flash again on reload |
| It is alive | A brand mark that beats on each refresh and stops, grey, when offline; a pill for the connection state |
| Beyond the page | Tab title with the count; `theme-color` per scheme |

## State honesty

This is the part that earns trust; keep all of it on every tool.

- A failing source never looks like "nothing to do". Unknown is not empty and not zero.
- Status is said three ways: colour, an icon or shape, and words ("ran OK 02:00", "slow: 41 s").
- A partial count shows an ellipsis until every source has answered, and says what is missing.
- Errors say what happened and what happens next ("Retrying in 15 s"), with a retry button.
- Errors are per region: one failing source breaks its tile, not the page.
- Warn of stale only after a second check agrees, at least 60 s later.

| State | Picture | Words |
|---|---|---|
| Loading, first | A skeleton in the final layout, shown after 150 to 300 ms, then for at least 300 ms | Over 10 s: what it is waiting for |
| Refreshing | The old data stays, marked refreshing; never a blank screen | None, or "Updating" in the pill |
| Empty, first run | A page-level drawing and the action | "No jobs yet. Add the first one" |
| Empty, filtered | One sentence, no drawing | "Nothing matches. Clear filters" |
| Empty, truly none | Calm: the calm picture | "No alerts in the last 24 h" |
| Partial | Ellipsis on totals, a count of what is missing | "Without 1 project it cannot read" |
| Stale | Dashed border; a pill with the time of the last good value | "Last data 17:05" |
| Failing | Status colour, shape and a banner with the cause and the countdown | "No answer (HTTP 404). Retrying in 15 s" |
| No permission | Its own picture, never an empty one | "You cannot see billing for X. Ask <owner>" |
| Unknown value | The cell prints "no data" | Never `0`, never a blank cell |

## Formatting

One tested module formats every number and time, used by the page and its tests:

- Never print `0` for a small non-zero value (`<0.01`). One precision per column.
- Durations switch units sensibly: `<1 min`, `46 min`, `1 h 22 min`, `3 d 11 h`.
- Relative times in summaries, with the exact date on hover. Logs and incident timelines use
  absolute times with seconds and the time zone.
- Deltas carry a sign, a direction and what they compare against ("+12 % against last week").
- One locale per tool, in text and tooltips alike. The unit is in the column header, not every cell.
- Ids in monospace with a copy button; long ids truncate in the middle. A number is never truncated.

## The nine panel failures

The tool's version of the seven failures. An auditor marks each absent or present, with a frame.

| # | Name | What it looks like |
|---|---|---|
| 1 | Chart in a card | The main instrument is one widget among equals; nothing takes its share of the first screen |
| 2 | State told by a banner | Blur the text: calm and alarm are the same picture |
| 3 | Life as wallpaper | Ambient motion that carries no data, or motion too faint to be seen |
| 4 | Stock list under the fold | After the instrument the page falls back to the framework's table, chips and links |
| 5 | Swap drill | A pick replaces the view or opens a modal with no continuity; a tooltip covers its data |
| 6 | Never calm | No designed all-clear; a warning always on; or a calm page that is only an empty one |
| 7 | Performance that taxes | Arrival that delays data or replays; motion on repeated actions; hover-only facts |
| 8 | Vendor clone | The fixed brand read as "rebuild the vendor's screen", with nothing on top |
| 9 | Small, faint, squeezed | Meta lines under 12 px or faint; a phone view that is the desktop stacked |

## The operator rubric

It replaces gate 2 of `06-verify.md` for a tool. Score each line 0, 1 or 2 in `VERIFY.md` with a
frame or a step of the task run. **Pass: 20 of 24 or more, no zero, and lines 4, 5 and 6 at 2.** A
line that can not apply is "n/a" with its reason from the brief, never a free 2: line 9 when the tool
has no polling, push or refresh while open; line 10 when no control creates, changes, sends or
deletes. Each n/a takes 2 points off both sides: 18 of 22 with one, 16 of 20 with two. Lines 4 to 6
are never n/a. The
creativity audit stays on top of it with the tool scale of `crew/tool.md` (pass 8).

| # | Question | 0 | 2 | If low, see |
|---|---|---|---|---|
| 1 | Is the state read in five seconds? | Must scroll or read prose | One look | The archetype table |
| 2 | Does the exception stand out, and is normal quiet? | Colour everywhere | Only the abnormal has colour | `07b`, alerts |
| 3 | Does every number have unit, window, comparison and age? | Bare numbers | All four, or one hover away | `07b`, numbers |
| 4 | Do loading, empty, partial, stale, failing and unknown differ from fine and from each other? | Failing looks calm | Each its own picture and words | State honesty |
| 5 | Are the top tasks as short as before or shorter, and keyboard-complete? | One is slower | All equal or faster, one clearly faster | `07b`, navigation |
| 6 | Is everything shown before still shown, whole, in no more clicks? | Something lost or cut | Nothing lost, or only intended changes | `crew/tool.md` |
| 7 | Does the main table sort and filter, with a sticky header and a detail that keeps its place? | A static list | All of it, the state in the URL | `07b`, tables |
| 8 | Does each chart carry its answer (one colour one meaning, the normal band, gaps, shared time)? | Decorative | A stranger reads the cause from it | `07b`, charts |
| 9 | Do live updates leave the operator's place alone, with a pause? | Rows jump under the pointer | New rows wait; pause works | `07b`, live data |
| 10 | Are dangerous actions guarded in proportion, and safe ones undoable? | Confirm on all, or on none | The ladder of `07b` | `07b`, forms |
| 11 | Is it still when idle, every motion caused by data or the operator? | Ambient motion | The calm test passes | Motion budget |
| 12 | Is the phone a triage version? | The desktop squeezed | The phone job of the archetype, by thumb | `07b`, phone |

For a new tool, lines 5 and 6 compare against a plain table of the same data. Line 4: a state picture
right in kind but drawn for the wrong scope (the whole page failing when one source failed, a
marker that ignores the account picked) is 1; a scope that turns unknown into a figure (unreadable
shown as 0) is 0.

## Verifying a tool

Gate 1 for a tool is `check.py` with `--profile panel` on every subcommand. The profile skips the
scroll-story checks (intro, pinned scene, axis change, visual states along the scroll, strip cards,
climax length) and the report lists each skipped check and why. A tool served by its back end is
filmed by URL, and lint is pointed at the folder that `/` maps to with `--root`.

```
python3 elevate-kit/tools/check.py lint <static-dir> --profile panel --root <dir that / maps to>
python3 elevate-kit/tools/check.py film <url> --profile panel --wait-for "<first data selector>" --out film-<set>
python3 elevate-kit/tools/check.py film <url> --profile panel --steps steps.json --out film-steps
python3 elevate-kit/tools/check.py live <url> --profile panel --wait-for "<first data selector>"
```

- `--wait-for` names the element that proves the data is on screen, so no film shows the loading
  state by accident. `--steps` drives hover, click, type, keys, inner scroll, drag (pointer), tap
  and swipe (touch) and films each step: the panel acts appear only there, so every act of the
  storyboard has a step that proves it, the hand's drag included. `check.py selectors <url>` lists
  the controls with a selector each.
- **Data sets**, each filmed on desktop and phone, and in dark for the sets `crew/tool.md` T5 names.
  Required: typical; full (the largest real size times ten with the longest names and largest
  numbers; a count fixed by a place
  stays real and the rest is pushed to its largest); empty; failing (one source, and all); stale;
  loading. Only when the tool can be in that state: one item, slow (3 s answers), partial, an alert
  storm. `crew/tool.md` T1 has the table, the names `--state` takes and how to feed them.
- **Five-second test.** A fresh agent sees the first screen of the typical set once and answers: what
  is the state, what needs action first, how old is the data. Three right answers, or line 1 is 0.
- **Task run.** The top tasks of the brief, performed in the browser by script, once by pointer and
  once by keyboard only; count steps and seconds; compare with the before copy (or a plain table).
- **Soak.** 30 minutes open on `typical` (starting value): no layout shift on refresh, memory flat,
  GPU idle near zero with the tab visible and nothing changing. A tool with no polling has no
  refresh to watch: it soaks 5 minutes idle, for memory and GPU only.
- Checks the profile cannot settle are judged by eye in the review: keyboard reach and visible focus,
  both themes, 1366 by 768 and 2560 by 1440, 200 % zoom, reduced motion.
- After the last audit round, a fix-only pass with no new design, then one confirmation review.
