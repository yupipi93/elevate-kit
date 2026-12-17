# Invernadero: brief

**What it is, in one sentence.** Invernadero is the bench monitor of Selva's glasshouse (Arch 14,
Ducie Street, Ancoats, Manchester): twelve benches of plants, one soil sensor on each, two
irrigation timers, two heaters and a gateway, watched from one screen.

**Kind.** A panel, archetype "monitor" (`playbook/07-panels.md`): a live picture of a place, read in
one look, with a drill into one item and a table for the rest.

**Who operates it.** Inés and Tom, the two growers. At the potting desk on a laptop (most of the day,
glancing between jobs); on a phone in the aisle or at home in the evening (triage: is anything dry or
cold, and what do I do about it); on the wall screen by the door, in wall mode (`?wall=1`).

**Language.** English (UK spelling), the same as the Selva site. Plain words.

## Top tasks, ranked

1. **Which bench needs water first, and when?** Today: walk the benches and push a finger in the
   soil. After: the hero number and the floor plan, one look.
2. **Is anything wrong right now?** (a bench dry, a bench too cold, a sensor or the gateway silent).
   After: the pill, the alert list with a severity ladder, the plan's lit benches.
3. **Log a watering by hand**, with undo. After: `W` on the open bench or the alert's button.
4. **Look back at the last 48 hours** of a bench or the whole house (when did it last get water, did
   a timer fail, how cold did it get). After: the time bar and the drill chart.
5. **Move a bench's water-at line** (the threshold), with undo. After: drag the line in the drill
   chart, or the arrow keys on it.

## Data (all invented, seeded, in `js/data.js`)

- Twelve benches, each a plant family with its own water-at line, drying rate, timer and drawing.
- One reading every 10 minutes per bench: soil moisture (%), air temperature (°C), light (klx).
  48 hours are kept. The demo clock runs 10 data minutes for every 10 real seconds.
- Timers at 07:00 (and 17:00 on some benches); a timer opens only when the soil is under its line
  plus 22 points. Hand waterings by Inés and Tom on Tuesday.
- Fixtures by URL, `?state=`: `full` (default, Wednesday 14:20, bench 7's valve failed at 06:40 and
  it is dry), `calm` (all fine), `frost` (Wednesday 03:10, heater 2 off since 01:40, three benches
  under 5 °C), `stale` (relay 2 silent 40 minutes, benches 9 to 12), `failing` (gateway silent 30
  minutes), `empty` (no sensors paired), `loading` (waiting for the gateway, never resolves).
- Other URL state: `bench=7` (open a bench), `lens=48h`, `sort`, `dir`, `q`, `f` (filter chips),
  `wall=1`.

## States

Each region has a picture for calm, attention (dry: warm "watch" world; cold: deep "frost" world),
failing (stone world, every bench dashed and grey with its last time), stale (cool world, the silent
benches hatched with their last time), empty (empty benches and a card that says how to pair a
sensor), loading (skeleton benches, "Waiting", a counter). Unknown is never printed as 0: the hero
says "Unknown" and the table "no data".

## Brand

Fixed: Selva's (`examples/selva`). Instrument Serif and Nunito, ink #13241A on #F2EDE3, Selva green
#1E5534, accent pink #EE7F9C used only for the selected bench and hand waterings. Status colours are
for status only.

## Invented facts `[to confirm]`

The shop, the glasshouse layout, the benches and plants, the thresholds and timers, the people's
names and every reading are invented for this example.
