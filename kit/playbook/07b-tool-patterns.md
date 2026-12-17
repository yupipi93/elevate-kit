# 07b Tool patterns: numbers, tables, charts, live data, the operator's comfort

Read before building a tool, after `07-panels.md`. Each section is a list of checkable rules for one
part of a data-heavy tool. Numbers set by judgement say "starting value"; tune them in a field test.
On an existing tool "Preserve" wins over every rule here (`crew/tool.md` T0): a rule that changes
behaviour, adds a control or merges a figure the tool shows twice is built only when `BRIEF.md`
lists it under "Intended changes", and otherwise reported as not built.

## Many numbers at once

1. A KPI tile has one anatomy, the same for every tile: label, value with unit, a comparison (against
   the previous period, a target or the usual range, with sign and arrow), a sparkline of the same
   window, and a state edge only when the value is not normal.
2. 4 to 7 tiles in a row (starting value), grouped by the question they answer, ordered by importance
   from the top left. More goes in a second row with a group label, or in a table.
3. Equal tiles are correct in a strip; the strip sits beside or under the hero instrument, never in
   its place.
4. A hero number only in the single-purpose and wall archetypes, and only if no tile repeats it. One
   figure appears once per screen.
5. A number never changes meaning under the pointer. A hovered value shows in the tooltip or in a
   labelled readout beside the chart.
6. Every number can explain itself: hover, focus or tap gives its time window, source, formula and
   when it was read.
7. A sparkline carries the normal band behind it and marks its last point.

## Tables and long lists

The table is where an operator spends the day: find records, compare them, open one, act on many.

1. A real `<table>` with `<th scope>`. `role="grid"` only when cells are edited or walked by arrow keys.
2. The first column is a name a person reads, never a generated id; it stays frozen when the table
   scrolls sideways. Columns by importance; related columns side by side.
3. Text left, numbers right, never centred; each header aligns as its column. Numbers use
   `tabular-nums` and one precision per column; the unit is in the header.
4. The header sticks inside the scrolling pane, and the filter bar sticks with it. Sticky parts never
   cover the focused row (`scroll-margin-top`).
5. A default sort that answers the archetype's question (most urgent or most recent first). The sorted
   header shows an arrow and `aria-sort`; a click cycles ascending, descending. Sorting never reorders
   columns.
6. Active filters show as removable chips above the table, with "Clear all". The count reads "42 of
   1,280". Search marks its match inside the rows.
7. Density: three row heights, compact 32, regular 40, relaxed 48 px (starting values), chosen by the
   user and remembered. Dividers are 1 px lines. No zebra stripes together with hover, selected and
   disabled colours.
8. Hover, keyboard focus, selected and "changed just now" are four different pictures.
9. One click on a row opens its detail. At most two inline row actions; more go in a menu.
10. Row detail: a side pane that keeps the table visible is the default; an inline expansion for a
    few lines; a modal only for a short, blocking question. The open row is in the URL.
11. Selection: checkboxes, shift-click for a range, a bar with the count ("3 selected") and its
    actions. "Select all 1,280" is explicit when only a page is loaded.
12. Over about 200 rows (starting value): virtualise, or `content-visibility: auto`; set
    `aria-rowcount` and `aria-rowindex` when not every row is in the DOM. Use pages when positions
    are cited or totals matter. Back keeps the scroll position.
13. Text truncates with the full value on hover and focus; ids truncate in the middle; numbers never.
    Test with the longest real name.
14. Sums go in a sticky footer row. Over about 8 columns (starting value) columns can be hidden and
    reordered, with a marker that some are hidden and a reset.
15. A long list has a shape: ranked, grouped, or the tail folded ("Other 28 resources"), with every
    row still reachable and searchable.

## Charts for dense time

Pick the form from the question:

| Question | Form |
|---|---|
| A trend | Line |
| Parts of a whole over time | Stacked bars or stacked area (parts only, never independent lines) |
| A ranking | Bars, or a table with in-cell bars |
| A distribution | Histogram or heat map |
| State over time | A status timeline (bands per state) |
| Many entities | Small multiples: same axes, same size, one series each |

1. One colour means one thing on the whole screen: a series keeps its colour in the chart, legend,
   list and tooltip. Series colours never reuse status colours.
2. At most 6 series plus a neutral "other"; beyond that, small multiples or a ranked table with
   sparklines.
3. Time runs left to right. A bar chart starts at zero; a log scale says so. Ticks on round values;
   the unit on the axis; the time zone stated once.
4. Context is drawn: the normal range or threshold as a band or line, deploys and incidents as
   markers, "now" as a line.
5. Missing data is a gap, never a zero and never a line drawn across it. A partial last bucket is
   hatched or lighter.
6. Never more points than pixels: downsample per pixel column keeping min and max. Canvas above
   about 2,000 points (starting value).
7. One crosshair and one time range shared by every chart on the page. Drag selects a range; presets
   1 h, 24 h, 7 d, 30 d plus custom; the range is in the URL.
8. The tooltip sits beside the pointer, never over the hovered data or the axis; rows sorted by value;
   nothing already printed nearby. On touch a tap pins it.
9. Direct labels at line ends when there is room; the legend is also a filter.
10. Arrow keys move the crosshair; a "Show as a table" twin exists; a one-sentence summary is the
    chart's accessible name.
11. "By hand" still means axes, ticks, a hit area per bucket, hover, focus, and empty and error
    states.

## Live data

1. A live update never moves what the operator points at, has focused or has selected. New rows wait
   behind a pill ("12 new") while the pointer is in the list or the list is scrolled; they merge on a
   click or a return to the top.
2. One global control: live or paused, and the refresh interval. Paused shows since when; resuming
   jumps to now.
3. Every source shows "as of" with its time. A source is stale after twice its expected interval
   (starting value) and says so, after a second failed read confirms it.
4. Text changes at most once a second; faster data is a chart or a rate. When more than 5 rows change
   in a second (starting value), no ring per row: one counter.
5. Five connection pills: connecting, live, reconnecting (with the next retry time), offline, paused.
6. Historical and live are two modes with a visible switch; a fixed past range never scrolls itself.
7. An optimistic action changes the row at once, shows "saving", and rolls back with an error and a
   retry if it fails.
8. Screen readers get one `aria-live="polite"` region with a batched summary ("3 new alerts");
   `assertive` only for critical.
9. In-memory history is capped; 30 minutes of live data leave the heap flat (starting value).
10. Polling follows the data's own refresh: no faster than the source changes, slower after a failure.

## Alerts and severity

1. A fixed ladder of at most four levels, each with a colour, a shape and a word: critical (act now),
   warning (act today), info (know it), ok. Unknown and stale are states, not severities.
2. Normal is quiet: a healthy item shows no colour, so there is no wall of green.
3. Every alert line says what, where, since when, how bad against normal, and the next action as a
   button or link. An alert with no action is not shown as an alert.
4. Order by severity, then age. Repeats group ("runner: 14 alerts in 10 min"); a group takes the
   colour of its worst member.
5. The attention box holds at most 5 lines (starting value), then "and 12 more" opens the full list.
   A storm of more than 20 at once (starting value) collapses to a summary by source.
6. Acknowledge, snooze and resolve are three states, each with who and when. An acknowledged alert
   stays visible, dimmed.
7. Nothing blinks. No sound by default.
8. The count is in the tab title; on a wall it reads at 5 m.

## Finding your way

| Size of the tool | Navigation |
|---|---|
| One page | The top bar only |
| 2 to 5 sections | Tabs or a segmented control in the top bar |
| 6 or more, or nested | A left sidebar of 220 to 260 px, grouped, collapsible to icons, with counts and status dots; the current item marked by more than colour |
| Views of one object | Tabs inside the page; the tab in the URL |
| Depth | Breadcrumbs; Back always works |
| More than about 15 destinations or actions (starting value) | A command palette on Ctrl or Cmd+K: fuzzy search over pages, records and actions, each with its shortcut shown |

Keyboard map, listed in `?` and in each control's tooltip: `/` search, `?` help, `Esc` close or back,
`j`/`k` or arrows move in a list, `Enter` open, `x` select, `g` then a letter go to a section, `[`/`]`
change pane, `r` refresh, `.` pause live. Single keys never fire while typing. Everything a pointer
reaches, the keyboard reaches; focus returns to its origin when a pane or dialog closes.

The URL holds the section, filters, sort, time range, open record and tab: a pasted link rebuilds the
screen.

Filters: a segmented control for up to 5 exclusive options, its selected segment inverted (ink
ground, paper text); toggles as chips with `aria-pressed`; beyond that a filter bar with facets.
Active filters are always visible and the result count is always shown. Saved views once the same
filter set repeats.

Remember per user: theme, density, columns, pane widths, last time range and sort; offer "Reset
view". On an existing tool, the storage keys are part of the Preserve contract.

## Panes

1. Three splits: navigation, list, detail; list and detail; main and inspector.
2. Each pane scrolls on its own with its own sticky header.
3. A splitter that drags and is reachable by keyboard; its position is remembered.
4. Minimum widths: navigation 220, list 360, detail 400 px (starting values). As the window narrows
   the inspector collapses first, then navigation to icons, then the detail replaces the list.
5. Two panes from 960 px; below that the detail replaces the list and Back returns to the same row.
6. The selected row stays visible and marked while its detail is open. `j`/`k` in the list updates
   the detail without moving focus out of the list.
7. The detail never opens as a modal when the operator compares rows.

## Forms and dangerous actions

| Action | Guard |
|---|---|
| Reversible (toggle, archive, move) | Do it at once; a toast with Undo for at least 6 s (starting value) |
| Irreversible, one object | A dialog that names the object and the effect; buttons say the outcome ("Delete 3 keys", "Keep them"); the safe button has focus |
| Irreversible and wide (production, many objects, money) | Type the object's name; show the count and the first names |
| Bulk | State the exact number, and what is excluded |

- A destructive control is never next to the most used control and never the default.
- Dialogs say what happens, in the trade's terms ("Sends SIGTERM to PID 1234 and its children").
- Every field has a label. Errors sit beside the field; on submit the first one takes focus.
- Submit is not disabled before the first attempt. A busy button keeps its label and shows progress.
- Warn before leaving with unsaved changes.
- Inline edit for low-stakes cells; a form in a side pane for high-stakes ones.
- Where audit matters, show who changed what and when.

## Accessibility

1. Table semantics (`<th scope>`, `aria-sort`); the grid keyboard pattern only for a real grid.
2. Status marks, chart lines and focus rings reach 3:1 against what is behind them; text 4.5:1.
3. Never red against green alone: every status has a shape and a word.
4. One polite live region with batched summaries; a pause control for anything that updates itself.
5. Focus order follows the panes left to right; focus is never hidden under a sticky bar.
6. 200 % zoom works; the parts that are not tables reflow at 320 px.
7. Every chart has a text twin (a table) and a one-sentence summary.
8. Targets: 24 px with a pointer in a dense table, 44 px on touch; the whole row is the target.

## The phone is for glance and triage

Nobody administers a thousand records on a phone, but the person on call checks state and acts on
one alert there. The phone version is a different job, not a squeezed desktop.

1. The archetype table of `07-panels.md` says what the phone is for. First screen: the state pill,
   what needs you, the top numbers in two columns. No paragraph above them.
2. A table becomes two-line rows: name and state on line one, the key number and one secondary on
   line two; the rest in the detail. A comparison table keeps its shape, scrolls sideways with the
   first column frozen, and shows a cut-off column so the scroll is seen.
3. Detail opens full screen with Back, or as a bottom sheet for short content. Filters open in a
   sheet whose button counts ("Show 42").
4. Charts: fewer ticks; tap for the crosshair; previous and next buttons; nothing hover-only.
5. Primary actions within thumb reach; destructive ones never where the thumb rests.
6. Inputs at 16 px so the browser does not zoom; no sideways page scroll at 360 px.
7. The sidebar becomes a drawer, or a bottom bar of at most five items.

## Three one-idea concepts (the level, never to copy)

**A monitor: scheduled jobs for a small company.** "This tool is a 24-hour clock face on which every
job is a tick; when a job runs late, the hand drags an arc behind it and the dial warms from that
hour." Instrument: a ring with midnight at the top, ticks at each job's time as long as its usual
duration, a hand at now. Arrival: the hand sweeps to now and each tick it passes takes its colour.
Drill: a tick opens outward into its last fourteen runs. Lens: the ring unrolls into a week of seven
strips. State flood: calm is a cool, closed ring; alarm warms the ground from the failed hour's
angle. Hand: drag the hand back to see 03:00. Faster: "what failed last night" is one look.

**An analysis tool: the water a town's public fountains draw, under the town hall's fixed brand.**
"This tool is the town's street plan with a basin at each fountain, filled to this week's water;
when a fountain draws far more than its usual week, its basin spills onto the street and the street
darkens under it." Instrument: the streets in the brand's line colour, one basin per fountain, its
usual week as a ring. Drill: the picked basin tips into a strip of seven days, and the days become
the rows. Lens: group by district and the basins line up on one shelf, ranked, each keeping its
fill. State flood: the brand's own red at 6 % under the spilling street. Brand: untouched. Faster:
the leaking fountain shows before any click.

**An admin queue: membership requests waiting for a decision.** "This tool is a column whose height
is the work left; when a request is decided, its slice leaves and the column drops, until the
ground is clear." Instrument: a stack at the left, one slice per pending item, as thick as its age;
the open item beside it at reading size. Drill: the top slice opens into the request; approve sends
it right, reject left, and the next opens with no click. State flood: slices older than the promise
warm the base. The empty queue is the calm picture with the day's count. Hand: `a` approves, `r`
rejects, `u` undoes. Faster: zero clicks between items.
