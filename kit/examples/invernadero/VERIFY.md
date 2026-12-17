# Verify: Invernadero

All commands run from `kit/`. Film output lives outside the kit tree. The last full run is the round 2
rework (see "Rework round 2" at the end for what changed and how each change was driven).

## Machine gate

```
python3 tools/check.py lint examples/invernadero --profile panel
Result: PASS (0 failed, 0 inconclusive, 0 warnings, 18 passed, 2 skipped). Exit 0.

STATES='--state empty=?state=empty --state loading=?state=loading|main[data-ready]
        --state error=?state=failing --state stale=?state=stale --state frost=?state=frost --state calm=?state=calm'

python3 tools/check.py live examples/invernadero --profile panel --wait-for "main[data-ready]" $STATES
Result: PASS (0 failed, 0 inconclusive, 2 warnings, 29 passed, 2 skipped). Exit 0.
Warnings: live.pacing (median 30 fps on a shared host with software rendering), live.hover-answer (5 of 6 targets answer).

python3 tools/check.py film examples/invernadero --profile panel --wait-for "main[data-ready]" $STATES --opening
Result (desktop and phone, light, with the opening strip): Result: PASS (0 failed, 0 inconclusive, 0 warnings, 8 passed, 2 skipped). Exit 0.

python3 tools/check.py film examples/invernadero --profile panel --wait-for "main[data-ready]" $STATES --dark
Result (desktop and phone, dark): Result: PASS (0 failed, 0 inconclusive, 0 warnings, 8 passed, 2 skipped). Exit 0.

python3 tools/check.py film examples/invernadero --profile panel --wait-for "main[data-ready]" --steps steps.json
Result (9 scripts, desktop and phone): Result: PASS (0 failed, 0 inconclusive, 0 warnings, 9 passed, 2 skipped). Exit 0.
```

`steps.json` (kept with the rework evidence, not shipped) drives every act: drill (`hover`, `click`,
`j`, `Esc`, `W`, `U`, `A`, `U`), lens (`l`, hover a strip, `ArrowDown`, `ArrowLeft`, `Enter`, `Esc`,
`n`, click a strip), past (`[` five times, open a bench), table (click a row, `Esc`), thr (mouse
`drag` of the water-at line 20 px up with a held frame, `U`, `ArrowUp`, `U`), phone (tap Pause, touch
`swipe` on the ribbon with a held frame, `Now`, lens, tap a strip), phone-thr (touch `swipe` of the
water-at line 30 px up), touch-b7 (phone, `drag` with `"touch": true`, 24 px down across bench 7's
soil reading, held frame, release, `U`) and touch-b5-desk (desktop with touch, 50 px up across bench
5's soil reading). No step is without a visible answer.

Live notes. Keyboard reach covers every control, the lens strips included; focus is visible and in
view; no overflow at 390, 1366 and 2560 px; every phone tap target is 40 px or more (the drill
buttons, the toast's Undo, the alert buttons, chips and time buttons are 44 px); reduced motion
0.00 % change; the no-JS shell shows a message and no stray time head; no console errors under the
strict CSP; no failed or external requests. `live.pacing` warns on this host (headless software
rendering, a shared machine); it says nothing about a real GPU.

## The water-at line under the hand (round 1 and round 2 high findings)

While the line is held only the line, its tag and its slider value move; nothing else on the page is
redrawn and the 10 s packet waits for the release. The value is the press value minus the distance
travelled since the press, on a scale taken at the press. Release commits with an undo toast; `Esc`
while held, a cancelled touch and a lost capture put the line back.

`drag.py` (rework evidence) drags bench 7 down across its soil reading (41 %) and back up across it,
and bench 5 up across its soil reading (69 %) and back down, in 3 px moves, by mouse at 1440 and
1366 px and by touch and by mouse at 390 px. After every move it reads the value against the travel
(within 1.5 points) and the chart's top (it must not move). After release the toast, the facts line
and the table row must say the last value shown, and `U` must restore it. Then `Esc` while held and
a cancelled touch must leave the line where it was.

- Before (commit 3b52090): on the phone, touch and mouse alike, bench 7 goes 44, 42, 40, 54, 37, then
  5 to the end and saves "45 % to 5 %"; bench 5 goes up to 68, then 90, and saves "50 % to 90 %". `Esc`
  closes the drill and keeps the held value; a cancelled touch commits it. `RESULT FAIL`.
- After: phone bench 7 44, 42, 41, 39, 38, 37, 35, 34, then back up to 53; bench 5 up to 67, back to
  55; the chart never moves; every release saves the value shown; `Esc` and a cancelled touch leave
  50. Desktop and laptop the same. `RESULT PASS`.

## Acts, driven

| Act | Steps | Result |
|---|---|---|
| Arrival | `--opening`, 13 frames over 3 s | leaves grow from 0.5 s; once per session |
| Drill | click bench 5; `j`; `Esc`; from a table row | big tile, house map, chart with the line; from a row the drill comes under the bar with its chart in view, `Esc` returns to the row, focused |
| Log a watering | `W`, then `U` | toast at the top right, "69 % to 88 %", the drill says 88 %; undo |
| Acknowledge | `A`, then `U` | greyed with "Acknowledged by you at"; `U` takes it back |
| Lens | `L` | 12 tiles travel (12 running transform transitions right after the key); focus on the first strip |
| Lens, the hand | hover strip 4; `↓`; `←` x3; `Enter`; `Esc`; click strip 6 | reading at the hour under the pointer; next strip; the one head moves 3 h back on every strip and on the ribbon together; the drill opens at that hour; back to the strip; the clicked bench opens |
| Looking back | `[` x5, click bench 4 | the bench, its label and its facts all at 09:20 ("At 09:20" chip), the present in one muted line |
| Ribbon | hover bench 7; touch drag on the phone | soil of bench 7 with its line and its hours under the line; the readout wraps to two lines inside the screen |
| States | every `?state=`, light and dark, desktop and phone | loading sentence clear of the gateway chip; empty: every bench frame and number in sight, the pairing card under the plan in the time bar's place, "No sensors"; failing WATER and LIGHT "last, 13:50:", lens strips dimmed and "last 13:50:"; `W` in failing says why |
| Escalation | bench 5's line to 90 % (8 x `PageUp`) | under its line 2 d: "Act now: over 6 h under its line", pill critical "2 benches dry, act now" |
| Phone | tap Pause | 44 px icon button in the top bar; play icon while paused, and "Paused at 14:20" above the hero |
| Table | Tab to a row, wait two packets; `/` `fer` `Esc` | the row keeps the focus and the columns keep their place; `Esc` clears box, filter, URL and count |
| Night | `[` x7, open bench 4, light and dark | the open bench's label keeps the page ink (13.9:1 light, 14.5:1 dark) |
| Wall | `?wall` at 1440 x 900 | plan and ribbon inside the screen (ribbon bottom at 880 px) |

## Operator rubric (`playbook/07-panels.md`)

Round 1 audit: 19 of 24. Round 2 audit: 21 of 24, with line 5 at 1 (the touch drag), line 7 at 1 (Esc
in the filter) and line 9 at 1 (row focus lost at a packet, columns shifting). All three causes are
fixed in round 2 and driven above.

Round 3 audit (independent): **23 of 24, pass**, lines 4, 5 and 6 at 2; creativity **8.5 of 10** on the
tool scale, no cap. Its one medium (fixed table columns too narrow under about 1300 px) is fixed: the
columns are fixed only from 1400 px, where every column fits its longest text.

## Declared exception

No data set ten times the largest: the house has twelve benches by construction (`STORYBOARD.md`,
"Declared exception").

## Rework rounds 1 and 2

The evidence of both rounds (drag logs before and after, probe logs, films) was kept outside the
kit, in the build's own scratch folder. Every number above can be made again with the commands in
this file and the drivers named in the rework reports.
