# Lumen: concepts from angle B (the story)

Pass written from BRIEF.md, 01-direction.md (sector 1), 02-concept.md and anti-patterns.md only,
without reading concepts-A.md.

## Concept B1: "One night, 23:10 to 06:42"

One sentence: as you scroll, one night passes from left to right under the lamp, and at its
lightest moment the lamp's sunrise fills the page and you wake.

State A -> B: the lamp at reading light, evening paper -> morning, the page the colour of a
sunrise at 06:42.
Carrier: the lamp, always at the bed's edge; its glow is the only light in the night.
Signature moment (12 words): at 06:12 the lamp's sunrise swells until the whole page is morning.

| # | Scene | Length (vh) | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1.2 | no | The lamp lights from nothing; glow rushes out and brakes; headline assembles | evening paper | motes in the glow follow the hand | intro, field |
| 1 | Dusk | 3 | yes | 40 minutes of Dusk: glow shrinks reading to amber to off; three lines by words | evening -> night | motes | anim on glow, theme night |
| 2 | The night | computed ~6 | yes, overlap 1 | Maya's night left to right: 23:10 asleep, 01:30 deep, 03:50 REM, 05:20 light, the radar reading breath; one hypnogram line runs through every panel | night | breath ripples where the hand is | horizontal, SVG line with --pp |
| 3 | 06:12 | 3 | yes, overlap .5 | the sunrise starts: glow grows, lux counts 0.3 to 320; .6-.92 floods | night -> dawn | rests | flood, count |
| 4 | 06:42 | 2.5 | yes | "Maya woke in light sleep, eight minutes before her alarm"; the app ribbon draws | dawn | motes | steps, reveal |
| 5 | The object | 2.5 | no | ash, opal glass, linen; price, batch of 1,200, pre-order | dawn -> base | magnetic button | theme base |

Total about 18 vh. Pinned share about 70 %.
Why horizontal means something: a night is read left to right, like the sleep lab's chart
(a hypnogram). Every panel is an hour.
Field: `drift` dust motes in the lamp's glow, or stars outside the window at night.
Could exist for no other subject: the hypnogram as the walk; waking as the flood.
Risk on phone: the night strip must stay readable at 390 px; one hour per screen, swipe.
Reduced motion: each hour is a still; the dawn section is simply gold.

## Concept B2: "From the lab to the bedside"

One sentence: as you scroll, Ines walks out of the sleep lab, past the wires and alarms, into a
quiet bedroom where only a lamp is left.

State A -> B: the lab, cables and beeps -> a bedside with one lamp.
Carrier: a cable that becomes the linen cord.

| # | Scene | Length | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | ten years of night shifts in one line | lab white | rests | intro |
| 1 | The lab | 3 | yes | wires on a patient, alarms at 06:00, ten years | lab | | anim |
| 2 | Unplugging | computed | yes | wires fall away panel by panel | lab | | horizontal |
| 3 | The lamp | 3 | yes | the last wire is the linen cord; lamp lights; flood | lab -> glow | | flood |
| 4 | Order | 1.5 | no | | | | |

Risk: a hospital is not a desire; the founder story belongs in one panel, not the backbone.

## Pick

B1. The night is the product's job, it is naturally horizontal, and waking is naturally a flood
of light. Risks: three worlds (evening, night, dawn) need a palette the sector table does not
give in one row; dark mode must still read as night versus dawn.
