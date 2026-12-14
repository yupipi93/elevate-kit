# Concepts A: the subject's own world

Angle: the materials, tools, light and motion of a brand studio that works for food, culture
and travel. A studio's real materials: colour swatches and chips, print proofs, labels, tiles,
menus, posters, tickets, stickers, the light table, the pin wall of the crit room.

## A1. The swatch fan

**One sentence.** As you scroll, a fan of colour swatches opens, and each swatch, pulled out,
becomes the whole page of one client.

- State A -> State B: a closed swatch fan on the studio's paper -> the page dyed in a client's
  colour, five times, ending on the studio's own sea blue.
- Carrier: the swatch fan (seven strips riveted at one end, like a printer's guide).
- Signature (12 words): the tomato swatch grows until the whole page is wine-label red.

| # | Scene | Length (vh) | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | Fan bursts open from closed, brakes, settles a little ajar | paper | Chips follow the hand | `data-el-intro`, `flock` chip skin |
| 1 | The fan | 3 | yes | .05-.40 sentence by words; fan opens strip by strip; .80 one strip slides out | paper | Chips follow | `data-el-anim`, `data-el-reveal="words"` |
| 2 | Five strips | computed, about 6 | yes, overlap 1 | Each case is a strip laid flat: name, problem, result | paper | Depth on strips | horizontal |
| 3 | The pull | 3 | yes | Tomato strip grows into the page | paper -> `ojo` | Chips recolour | `data-el-flood="ojo"` |
| 4 | Prices | 2 | no | Three prices, the team | `ojo` | rests | reveals |
| 5 | Call | 1.5 | no | Phone, address | base | rests | `data-el-theme` |

Field: `flock` with a custom chip skin: small rounded colour chips with a white label band,
each painted in the current world's accent and ink. They school after the hand like fish.
Pointer: the chips follow and gather; the leader chip is the accent.
Intro: the fan opens (rotate of each strip, staggered), the chips burst out of the rivet.
Only this subject: a swatch fan is the colour studio's tool; no plant shop has one.

## A2. The pin wall

**One sentence.** As you scroll, the crit-room wall fills with pinned proofs until one proof is
pulled off the wall and fills the room.

- A -> B: an empty cork-coloured wall -> a full wall of work, then one proof as the page.
- Carrier: a pushpin in the studio's coral.
- Signature: a festival poster unpins and floods the page sodium orange.

Field: `drift` of paper scraps blown by the hand. Pointer pushes paper.
Risk: a pin wall can read as a grid of cards; and paper scraps are weak as a pointer answer.

## Pick: A1, the swatch fan

It is the studio's own instrument, it holds every case's colour at once (the visitor sees the
range in the first second), and pulling one strip is a natural flood.
Phone: the fan sits smaller and vertical; the five strips become a swipe strip.
Reduced motion: the fan is drawn open, each world is a still section in its colour.
Risks: a fan made of SVG strips must stay sharp at every size; seven saturated colours on one
screen can shout. Ration: the fan is the only colourful object on paper.
