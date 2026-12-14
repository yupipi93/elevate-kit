# Raíz: concepts from angle A, the subject's own world

Materials of a Spanish neighbourhood association: whitewash and brick, the corrugated metal
shutter (persiana) of a ground-floor local, soil and raised beds, paper notices pinned with tape,
the paper bunting strung between balconies for every fiesta, the hand-lettered sign over a door.
Light: low afternoon sun on a façade, then the yellow bulb inside an open local, then a night
street under bunting. What moves: bunting in the wind, swifts over the roofs in summer, people.

## Concept A1: "La persiana"

- **One sentence:** as you scroll, you walk down calle Moradas and the shutter of number 14 rises
  until the light of the local fills the page.
- **State A -> B:** a closed street at siesta time -> an open door full of light.
- **Carrier:** the metal shutter of the local, seen first in the street walk, then close.
- **Signature moment (12 words):** the shutter rolls up and the local's yellow light floods everything.
- **Field:** bunting (`glyphs` with a custom flag skin): rows of paper flags strung across the top
  of every screen; the hand passing through makes them swing and flash the accent.
- **Intro:** the strings of bunting whip in from both sides, the flags drop on them and swing to
  rest; the headline assembles under them.

| # | Scene | Length | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | Bunting drops and swings; headline assembles | cal | Flags swing | intro `assemble`, custom glyph skin |
| 1 | The lot, 2009 | 3 | yes | Empty lot fills with beds, step by step | huerto | Flags | `data-el-steps` |
| 2 | Calle Moradas | computed | yes | Façades pass: garden gate, club, tools, plaza | huerto -> tarde | Depth on façades | horizontal |
| 3 | Number 14 | 3.5 | yes | Shutter rises (clip), light floods | -> luz | Flags | `data-el-flood` |
| 4 | Numbers | 2.5 | yes | Counters roll | luz | rests | `data-el-count` |
| 5 | Join | 2 | no | Form | base | rests | |

Exists for no other subject: a Spanish street, its shutter, its bunting. Swap test passes: a shop
also has a shutter, but not bunting, a garden gate and a homework club on the same street.

## Concept A2: "Tierra"

- **One sentence:** as you scroll, a cross-section of the soil under the lot shows roots spreading
  until they join every house of the barrio.
- **State A -> B:** rubble -> roots under every doorway.
- **Carrier:** one root (the name Raíz), drawn as a growing SVG path.
- **Signature:** the root reaches the surface and a tomato floods the page red.
- **Field:** `drift` preset seeds, pushed by the hand.
- **Intro:** `draw` on the root.

Risk: roots and soil are the plant shop's territory, and "growing root" is the kit's orchard tree
in other clothes. Abstract for a town hall reader.

## Pick: A1

Bunting and the shutter belong only to this subject and are joyful without pity. Phone: the street
becomes a swipe strip of façades, the shutter flood is cheap (clip-path). Reduced motion: the
façades stack, the shutter is drawn open, the light world is a plain yellow block.
