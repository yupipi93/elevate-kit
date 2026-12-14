# 07 Panels: live tools and dashboards

Read only when the brief is a tool someone works in (a dashboard, an admin panel, a monitor), not
a page someone visits. A panel does not tell a scroll story. It performs in another way: the state
is visible at a glance, it is calm when nothing is wrong, and it visibly lives when data moves.
The question it answers: "what needs me first?"

Everything in `05-craft.md` still applies. From the protocol, skip the storyboard's axis change
and flood; keep the brief, the direction, three concepts, the build and both audits.

## The look: a calm living instrument

| Element | Recipe |
|---|---|
| Ground | Warm paper, tinted dark at night. One slow `data-el-field="nebula"` behind everything (4 fps by design) |
| Cards | Translucent `--el-surface` (about 70 % alpha), 18 px radius, one soft shadow. Glass blur only where content passes beneath |
| One hero number | The figure the tool exists for: weight 200, `clamp(44px, 6vw, 72px)`, `tabular-nums`, rolling with `data-el-count`; one line of context under it |
| Accent | One colour for this tool; status colours are separate and never reused as decoration |
| Type | A calm sans; monospace for keys, ids and code only |
| Top bar | Sticky: a brand mark that shows life, the name, one status pill; right side search, one primary action, the `data-el-mode-toggle` button |

The developer-world look stays out here too: a panel is an instrument, not a terminal.

## Layout order

1. **What needs you** first: an accent-tinted box above everything, shown only when not empty.
2. The hero number and its evidence (one hand-drawn chart beside it).
3. Filters: one segmented control whose selected segment inverts (ink background, paper text);
   toggles as chips with `aria-pressed`. On a phone the row scrolls, it does not wrap.
4. The list or grid. Two panes from 960 px (list and sticky detail); below that the detail
   replaces the list.
5. A footer line with release, commit and date, so a screenshot proves its build.

## State honesty (the part that earns trust)

- Empty, loading, error, stale and unknown are five different pictures. A failing source never
  looks like "nothing to do".
- Stale data: dashed border and a pill with the time of the last good value.
- A partial count shows an ellipsis until every source has answered.
- Status is said three ways: colour, an icon or shape, and words ("ran OK 02:00", "slow: 41 s").
- Empty states have a drawing and a sentence that says what will appear.
- Errors say what happened and what happens next ("Retrying in 15 s"), with a retry button.
- Formatting lives in one tested module: never print `0` for a small non-zero value (`<0.01`),
  switch duration units sensibly, show relative times with the exact date on hover.

## Alive, cheaply

| Technique | How |
|---|---|
| Arrival | Rows and tiles rise with `data-el-reveal` and `data-el-stagger="0.045"`, once. Later renders do not replay it |
| A number changes | `Elevate.text.odometer(el, value)`: the digits roll, growth is visible |
| Something new arrived | A ring on the row that fades over 1.8 s; old events do not flash again on reload |
| The tool is alive | A brand mark that beats on refresh and stops, grey, when offline; a pill that says live, syncing or offline |
| A chart | Drawn by hand in SVG or canvas from the tokens; a tooltip that sorts its rows; no chart library |
| Beyond the page | Tab title with the count; `theme-color` per scheme |

Cost rules: an idle panel uses almost no GPU. Infinite animations touch `transform` and `opacity`
only; pause polling and motion when the tab is hidden; re-render only when the data changed; keep
scroll and focus where they were across a refresh.

## Comfort that users ask for every time

Keyboard: `/` search, `?` help, `Esc` close, never while typing. Tooltips that name the shortcut.
Deep links to an item. Undo by toast instead of a confirm dialog. Copy buttons beside ids. Pressed
and busy states on every control. Works at 360 px with no sideways scroll and 40 px targets.

## Verifying a panel

`check.py lint` applies in full. From `live`, run `--only pointer,reduced,phone,nojs,pacing`: the
scroll-story checks (pinned scene, axis change, visual states) do not apply to a one-screen tool,
and the report must say so. The rubric of `06-verify.md` is replaced by five questions, scored
the same way: is the first thing to do obvious in three seconds; do stale and failing look
different from calm; does a change in the data show as motion; is it calm when nothing is wrong;
could it be told apart from a generic admin template. Both auditors still run, with real data at
its largest and with a failing source.
