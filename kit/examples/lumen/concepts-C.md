# Lumen: concepts from angle C (the performance)

Pass written from BRIEF.md, 01-direction.md (sector 1), 02-concept.md and anti-patterns.md only,
without reading concepts-A.md or concepts-B.md.

## Concept C1: "Your hand is the light"

One sentence: in a dark bedroom, the visitor's pointer is a small warm light; what it touches
glows, and at the end the visitor's own light becomes the sunrise.

State A -> B: a dark room the hand explores -> morning that the hand caused.
Carrier: the pointer's glow (and the lamp that answers it).
Signature moment (12 words): the hand's small glow blooms into the full sunrise of the page.

| # | Scene | Length | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | Dark page; the lamp lights at the centre and the headline is lit by it | night | the hand carries a glow; motes catch it | intro, field |
| 1 | The room | 3 | yes | bedroom objects revealed only where the light is | night | the light | custom canvas |
| 2 | The night | computed | yes | | night | | horizontal |
| 3 | Bloom | 3 | yes | glow floods to dawn | night -> dawn | | flood |
| 4 | Order | 1.5 | no | | dawn | | |

Field: `drift` dust that is only visible near the hand, warmed by it, pushed by its wind.
Risk: content hidden in the dark breaks "content first" and fails on touch, where there is no
hover. The idea must be decoration on top of readable text, not a torch to find it.

## Concept C2: "Breathe"

One sentence: the lamp breathes with a sleeper's breath (12 a minute), and the background is a
linen sheet of fine threads that rises and falls with it and smooths under the hand.

State A -> B: a creased, restless sheet -> a smooth one at morning.
Carrier: the sheet's weave.
Signature moment: the sheet smooths flat and the lamp's dawn spreads across it.

Field: `glyphs` with glyph `line`, `restAngle` 0, short marks as linen weave; the hand combs the
creases flat, which is literally smoothing a bed.
Intro: the lamp's glow breathes in once, fast, then settles to 12 breaths a minute.
Risk: glyph lines over the whole page read as texture, close to the blueprint look if the pitch
is tight; must be warm, sparse, coloured like linen.

## Pick

C1's pointer idea, used lightly: the hand is a small warm light in the night world and motes of
dust brighten and drift around it, while all content stays readable without it. Breath (C2) is a
good detail for the lamp's idle: its glow pulses at 12 breaths a minute. Reduced motion: no
motes, static glow. Phone: no pointer, so the glow follows the scroll position or a tap.
