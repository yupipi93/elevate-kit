# Invernadero: storyboard

One idea: the glasshouse is drawn from above, and every bench is drawn from its own readings, so
a thirsty bench looks thirsty. Its leaves droop and pale, its soil dries from dark to sand, frost
rims a cold bench with ice, and a silent sensor greys and hatches its bench.

The concept in one line for a friend: "the dashboard is a picture of the glasshouse, and the plant
that needs you is the one that looks sad."

Hero instrument: the floor plan (`#plan`), a top-down drawing of the glasshouse with the door on the
left, twelve benches in two rows, the aisle, the heaters, the gateway and relay 2. It takes about
half of the first screen on desktop and the whole width on the phone. No other tool could have it:
each tile is the bench's own plants (fronds for kentias, sprout trays for cuttings, marbled ovals
for calatheas), painted by `drawBench` from moisture, temperature, light and sensor age.

Brand: fixed, see `BRIEF.md`.

## The five acts

| Act | What happens | Step that proves it |
|---|---|---|
| Arrival | Leaves grow onto the benches from the door to the back; the bench that needs water settles last and sways once. 1.5 s, once per session, any input ends it, none under reduced motion | `check.py film --opening`, frames `opening-desktop-00` to `-06` |
| Drill | Click a bench (or Enter, or `j`/`k`): it grows top left, the house shrinks to a map top right, the detail below has a 48 h chart with the water-at line. `Esc` returns; `j`/`k` step benches in table order; the URL keeps `bench=` | drive: click `#bench-7`, frame `a3-drill` |
| Lens | `L`: the bench tiles travel (0.34 s, by transform) to the starts of 48 h strips, one strip per bench in table order, with each bench's moisture line, waterings and line. Each strip is a button: hover reads that bench at the hour under the pointer ("Bench 11, yesterday 09:40 soil 83 %, line 40 %"), a click or `Enter` opens it, `↑` `↓` move between strips, `←` `→` move the one time head that runs through all twelve strips, the same head as the time bar | steps `lens`: `l`, hover strip 4, `ArrowDown`, `ArrowLeft`, `Enter`, `Esc`, click strip 6 |
| State flood | A state change floods the page from the bench that caused it, through `Elevate.theme.hold`: watch (warm), frost (deep night blue), failing (stone), stale (cool). Calm releases the hold | `?state=` fixtures, frames `state-*` |
| The hand | The time bar is a 72 px ribbon with its own scale: daylight, nights, the coldest bench's air on its 48 h range (ticks 5 and 15 °C written on it, the 5 °C frost line dashed red), waterings as dots. Hovering or opening a bench adds its soil, its line and its hours under the line; with no hand there is no soil line. Dragging the ribbon scrubs the whole house back up to 48 h ("Looking back", `n` returns); an open bench then tells every fact at the head's time and the present in one muted line. The water-at line of an open bench drags by mouse or touch and follows the pointer (the chart is not rebuilt while it is held). Every gesture has a key (`[` `]` `n`, arrows on the sliders) and a touch path (`1 h back`, `Now`, `1 h on`) | steps `drill`, `past`, `thr`, `phone-thr`; `drag.py` |

## State board

| Region | Calm | Data changes | Needs attention | Failing | Stale | Empty | Loading | Phone |
|---|---|---|---|---|---|---|---|---|
| Top bar pill | "All benches fine", green tick | heartbeat on the leaf mark | "Bench 7 is dry" (warning; critical with "act now" once escalated) or "3 benches too cold" (critical) | "Gateway silent 30 min" (critical) | "4 sensors silent" | "No sensors yet" | "Connecting" | same, shorter ("Gateway 30 min"); Pause is an icon button beside it, and while paused a dark line above the hero says "Paused at 14:20" |
| Hero | hours and minutes to the next bench's line | odometer roll | "Now" in warning colour, the time under the line | "Unknown", last known reading and its time | the time, with "…" and "without 4 silent benches" | "No sensors" | "Waiting" | first on the page |
| Plan | wet dark soil, upright leaves | tiles redraw only when their key changes | dry bench pale, drooped, lit ring and "Dry" flag; cold bench iced, lit, temperature flag | every bench grey, dashed, "13:50" flag; fixtures silent | silent benches hatched with their last time | empty benches "No sensor", every frame and number in sight; the pairing card takes the time bar's place under the plan | skeleton benches, "Waiting for the gateway: 3 s" in the aisle, clear of the gateway chip | portrait plan, door at the top |
| Alerts | "All clear" card | patched in place with `Elevate.panel.patch`, buttons keep focus | "Act now" / "Today" cards with the next action; a dry bench is "Today" and turns "Act now" after 6 h under its line or when a timer misses it while dry, the rule written in the card; Acknowledge undoes with `U` | "Act now", Retry with a countdown; WATER and LIGHT say "last, 13:50:" | "Today": silent relay | "Know": pair a sensor | "Know": connecting | under the hero |
| Time bar | sun hill, night bands, coldest line on its own scale (5 and 15 °C labelled), waterings | head at now | the bench under the hand: its soil, its line (named on the right end, "soil, water at 45 %"), its hours under the line shaded | no line after 13:50 | gap after the silence | hidden: the pairing card stands in its place | empty, no head | three buttons for thumbs; the readout wraps to two lines inside the screen |
| Table | ranked by state, then time to water; header sticks under the bar; soil bar in its own 80 px box before the figure | rows update in place and keep the focus across a packet; the columns keep their width | row tinted, state word with icon | every row "Silent since 13:50" | four rows "Silent" | one row: how to pair | skeleton rows | two-line rows, no header |

## Task board

| Top task | Path before (plain table) | Path after | What moves | Hooks kept |
|---|---|---|---|---|
| Which bench needs water first | sort by "needs water in", read row 1 | read the hero (0 clicks) | hero odometer | table still sorts by any column |
| Is anything wrong | scan the state column | pill and the lit bench (0 clicks) | flood, lit ring | state chips filter the table |
| Log a watering | find the row, open, log | alert button or `W` (1 click) | soil darkens, leaves lift, calm flood, undo toast | `U` undoes |
| Look back 48 h | open a bench chart | drag the time bar or `[` `]` (1 gesture) | the whole plan redraws at that time | `n` back to now |
| Move a bench's line | edit a number | drag the line in the drill chart (mouse or touch): while it is held only the line and its tag move, read from the distance travelled since the press, and the rest of the page waits; release commits, `Esc` or a cancelled touch puts it back. Or arrows, PageUp/PageDown, Home/End | line and "under the line" area | undo toast |
| Open a bench from the table | find the row | click or `Enter` on the row: the drill comes into view under the bar; `Esc` returns to the row | the bench grows in place | sort and filter kept |

## Runner-up

A single "water clock": a ring of twelve benches around a dial, each bench's hand pointing at the
hour it will need water. Strong for task 1, weak for tasks 2 and 4 (place is lost: the grower thinks
in "the bench by the door", not "the bench at 3 o'clock"). Rejected for the floor plan.

## Declared exception: the large data set

The house has twelve benches by construction (two rows of six, one sensor each), so a fixture with ten
times the benches would be a different tool. The largest real values are already in the fixtures: the
longest plant name ("Cuttings, propagation tray", in the drill title), the longest wait ("over 3 d"),
durations past a day ("2 d 23 h"). `?state=full` is the typical day.
