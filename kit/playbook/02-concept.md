# 02 Concept: the one idea, the signature moment, the storyboard

Read after `01-direction.md`. Output: `STORYBOARD.md`. No code is written before it exists.

## The one idea

A site that performs has one idea that the visitor can repeat ten minutes later. Find it in this
order.

1. **The verb.** Complete: "<subject> is where <something> <verb>". Keep the verb physical:
   grows, opens, gathers, lights, pours, travels, fills, joins, clears, turns.
2. **The transformation.** Name state A and state B: seed and tree, day and night, alone and
   together, raw and finished, closed and open, noise and quiet. The page starts in A and ends in
   B. A and B are the two worlds (two colour sets).
3. **The carrier.** One object that is on screen through the whole story and changes: the tree,
   the product, the thread, the sun, the number. Everything else serves it.
4. **The one sentence.** "As you scroll, <carrier> <verb> until <state B>." Example for Daylight:
   "as you scroll, the day passes until the page is the amber screen at night".

Three tests, all must pass:

| Test | How | Fail means |
|---|---|---|
| Swap | Put a competitor's name on the page | Still works: the idea is generic, start again |
| Removal | Delete the idea, keep the content | Nothing is lost but charm: it is decoration |
| Ten minutes | Say what a visitor will tell a friend | "It had cards and a nice font": no idea yet |

## Rules of the idea: what every first pass got wrong

Four sites were built with this kit and judged by independent creative directors. All four scored
about 6 of 10, for the same reasons. These rules exist so the first pass gets them right. Each has a
scored line in the `06-verify.md` rubric.

**P1. Perform the idea; never tell it.** Every change in the scene table happens to an object on
screen (the carrier grows, the light moves, the street fills); copy only names what the visitor sees.
Test: blur every word in the film. If the story can no longer be followed, it was told in text and
cards. A scene whose only change is "a headline arrives" or "a card swaps" is not a scene: give it an
object that changes, or cut it.

**P2. One carrier, drawn once.** The carrier is on screen from the hero to the end and is never drawn
twice on one screen. When a scene ends at the object of the next one (a strip that ends at the shutter
that floods), the next scene reuses that same element: a camera push (scale the stage around the
object's centre) or a hand-off with waypoints (`data-el-at` hides one copy as the other lands). Write in
the storyboard which element carries each scene.

**P3. The second half is a place, not a template.** The first passes spent the idea by 60 % and ended
with a row of stats, a form and a giant wordmark. State B is a place the visitor could stand in, shown
full screen (the fiesta on the same lot as scene 1, the flat full of plants, the room at sunrise). The
numbers are objects in that place (lamps lit, chairs counted, plants on the sill) and the action (form,
order, booking) sits inside it. The story closes or loops: the last frame answers the first.

**P4. People where the promise is belonging.** For associations, schools, clubs, hospitality, sport and
any brief that says "this is my place", the procedural art includes human figures (faceless cut-paper
figures are enough, `04-art.md` rule A2) and at least one of them makes a scroll-driven gesture (a wave,
a lift, a step). A place without people fails a "this is my place" brief, however beautiful.

**P5. The climax is long and held.** The signature moment is the longest held picture of the page: a
build-up, the flood, then the new world held with content arriving on it (`03-scenes.md` rule 11).

**P6. The pointer answers with the carrier.** The pointer moves the subject's own object (the light,
the bunting, the water), large enough to notice at a glance; a few specks following the mouse is not an
answer (`04-art.md` rule A3).

## The signature moment

One frame of the page that could be its poster. It is almost always the flood: the instant the
carrier fills the screen and the world changes (Daylight: the amber screen at full size). Rules:

- Describe it in 12 words or fewer and sketch it as a thumbnail before anything else.
- The colour change and the reveal are the same event (`data-el-flood`), never a fade between two
  sections.
- It sits between 50 % and 70 % of the page, after the axis change, so the visitor has earned it.
- The opening moment and the signature moment are different things. The opening says "this is
  alive"; the signature says "this is what it means".

## The five parts every concept must name

| Part | Question | Engine |
|---|---|---|
| Arrival | What rushes in and settles in the first 2.4 s? | `data-el-intro`, field burst |
| Scroll story | What does the carrier do, scene by scene? | `data-el-scene`, `data-el-anim`, `data-el-steps` |
| Axis change | What is naturally side by side or in time? | `data-el-scene="horizontal"` |
| World change | What floods, and into which world? | `data-el-flood`, `data-el-theme` |
| Pointer | What answers the hand, and why that? | `data-el-field`, `data-el-depth` |

## Three creative agents, three angles

Launch three fresh agents at the same time. Each reads `BRIEF.md`, `playbook/01-direction.md`
(its sector only), this file and `playbook/anti-patterns.md`. Each writes one file,
`concepts-A.md`, `concepts-B.md` or `concepts-C.md`, and nothing else. They never see each other.

| Agent | Angle | Starts from |
|---|---|---|
| A | The subject's own world | Its materials, tools, light and motion (the table at the end of 01) |
| B | The story | A journey in time or space: a day, a season, a making, a route |
| C | The performance | One moment the visitor causes: the pointer, the flood, the arrival |

Brief for each (fill the brackets):

```text
You are creative agent <A|B|C> for <site>, <one line: what and for whom>. Read <path>/BRIEF.md,
then elevate-kit/playbook/01-direction.md (sector <n> only), 02-concept.md and anti-patterns.md.
Your angle: <angle from the table>. Deliver <path>/concepts-<letter>.md, under 150 lines, no code:
two distinct concepts. For each: the one sentence, state A and state B, the carrier, the signature
moment in 12 words, the storyboard table in the format of 02-concept.md, the field and what the
pointer does, the intro, and what on this page could exist for no other subject. Then recommend
one, with its risks on a phone and with reduced motion. Use only real content from BRIEF.md.
Forbidden: anything in anti-patterns.md, developer-world looks, lists in giant type, card grids
as a section. Your final message: five lines, both concepts and your pick.
```

Synthesis (the lead): read all six. An idea two agents reached alone is probably right. Pick one
backbone, graft at most two parts from others, name them ("B concept 1, with C's flood and A's
field"). Write the rejected ones in one line each at the end of `STORYBOARD.md`.

Single agent: write the three files in three separate passes, each time starting from the angle
only and without rereading the previous file. Then synthesise.

## STORYBOARD.md format

```
# <Site>: storyboard
One idea: <the one sentence>
State A -> State B: <...> -> <...>      Carrier: <object>
Signature moment: <12 words>            at <percent of page>
<the Direction block from 01-direction.md>

| # | Scene | Length (vh) | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
...
Total: <sum> vh desktop. Pinned share: <percent>. Phone: <what changes>.
Reduced motion: <what each scene shows as a still>.
Rejected concepts: <one line each>
```

Column rules:
- **Length** in viewport heights, the value of `data-el-length`. For a horizontal scene write the
  expected pin (track width minus one viewport, divided by 1.5) and mark it "computed".
- **Pinned**: yes or no, plus the overlap if any ("yes, overlap 1.1").
- **What changes**: one change per viewport of pin, in order, with progress ranges
  (".05-.40 headline by chars; .75-.98 wipes out left"). Each change names the object that performs
  it (rule P1); a row whose changes are only text is rewritten before building.
- **World**: the theme name the page has during the scene, and "-> name" where it floods.
- **Pointer**: what the hand does here, or "rests" (allowed in at most half of the scenes).
- **Engine**: the attributes, enough for a builder to start.

Check the table against `03-scenes.md` before building.

## Worked storyboard 1: a wood-fired bakery (food)

One idea: as you scroll, the night's dough becomes the morning's bread, and the page goes from
flour white to the oven's ember. A -> B: cold dough -> baked. Carrier: one loaf. Signature: the
oven mouth grows until the page glows ember red.

| # | Scene | Length | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | Headline assembles; flour dust bursts and settles | linen | Stirs the flour | `data-el-intro="assemble"`, `drift` preset `dust` |
| 1 | The dough | 3 | yes | .05-.40 sentence by chars; loaf shape rises (scale .8 to 1); .75-.98 wipe out left | linen | Stirs the flour | `data-el-reveal="chars"` + `data-el-range`, `data-el-wipe="left out .75 .98"` |
| 2 | The bench | computed, about 5.5 | yes, overlap 1.1 | Six breads pass sideways, widths differ, each with weight and hours | linen | Depth on photos | `data-el-scene="horizontal"`, `data-el-depth` |
| 3 | The oven | 3.5 | yes, overlap .5 | Steps: shape, score, load; .70-.97 oven mouth floods | linen -> `ember` | Embers flee the hand | `data-el-steps="3"`, `data-el-flood="ember"` |
| 4 | Morning | 2.5 | yes | Count of loaves rolls; opening hours rise by words | `ember` | Embers | `data-el-count`, `drift` preset `embers` |
| 5 | Find the door | 1.5 | no | Map, hours, order by message; page returns to linen | base | rests | `data-el-theme="base"`, `data-el-reveal` |

Total about 17 vh. Pinned share 65 %. Phone: bench becomes a swipe strip. Reduced motion: every
scene is a still at its final state, the oven section is simply ember red.

## Worked storyboard 2: a neighbourhood music festival (culture)

One idea: as you scroll, the evening goes from doors to dawn and the poster's two inks trade
places. A -> B: daylight poster -> the stage at night. Carrier: a spotlight circle. Signature: the
spotlight grows until the page is the violet stage.

| # | Scene | Length | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | Curtain with the edition name lifts; artist cards rush in on a ring and brake | paper | Hero cards shift in depth | `data-el-intro="curtain"`, `stream` path `ring`, `data-el-depth` |
| 1 | Three nights | 2.5 | yes | Date and place by chars; ribbon of artist names runs on a curve | paper | rests | `data-el-reveal="chars"`, `data-el-curve="wave"` + `data-el-ribbon` |
| 2 | The timetable | computed, about 7 | yes, overlap 1.2 | Hours move left to right; each act a panel sized by its length | paper | Tilt on act cards | `data-el-scene="horizontal"`, `data-el-tilt` |
| 3 | Lights down | 3 | yes, overlap 1 | Spotlight circle follows the headline, then floods .55-.90 | paper -> `stage` | Sparks follow | `data-el-flood="stage"`, `flock` skin `spark` |
| 4 | Headliner | 3 | yes | Name by chars; photo duotone scales 1.15 to 1; ticket button arrives | `stage` | Sparks follow | `data-el-anim`, `data-el-magnetic` |
| 5 | Dawn | 2 | no | How to get there, tickets; page returns to paper | base | rests | `data-el-theme="base"` |

Total about 18.5 vh. Phone: timetable becomes a vertical stack by hour (`data-el-phone="stack"`).

## Worked storyboard 3: a savings cooperative (finance)

One idea: as you scroll, twenty years pass and a small monthly number becomes a large one, in
full view. A -> B: one coin today -> the result. Carrier: one curve. Signature: the last bar of the
chart rises until the page is the vault blue and the final figure rolls.

| # | Scene | Length | Pinned | What changes | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | The monthly figure assembles; a dot grid lies still | stone | Combs the grid | `data-el-intro="assemble"`, `glyphs` glyph `dot` |
| 1 | The promise | 2.5 | yes | One sentence by words; the rate and the regulator named | stone | Combs the grid | `data-el-reveal="words"` + `data-el-range` |
| 2 | Twenty years | computed, about 6 | yes, overlap 1.1 | Years as panels; the curve draws across all of them | stone | rests | `data-el-scene="horizontal"`, `data-el-anim` with `--draw` |
| 3 | The result | 3 | yes, overlap .5 | Last bar floods .60-.92; the total rolls once flooded | stone -> `vault` | rests | `data-el-flood="vault"`, `data-el-at`, `data-el-count` |
| 4 | How it works | 3.5 | yes | Three steps swap in place: join, set, watch | `vault` | Threads gather | `data-el-steps="3"`, `threads` |
| 5 | Who answers | 1.5 | no | Faces, phone, fees table; page returns to stone | base | rests | `data-el-theme="base"` |

Total about 17.5 vh. Phone: the years become a swipe strip; the curve is one static SVG above it.

The examples in `examples/` each ship their own `STORYBOARD.md`. Read one for the format in full,
never to copy its idea:

| Example | What it demonstrates |
|---|---|
| `examples/selva/` (plant shop) | A descent as the scroll story, a theme change inside a pin, a leaf that floods |
| `examples/lumen/` (lamp) | One object handed from scene to scene (the carrier docked, never drawn twice), a night as the axis |
| `examples/raiz/` (neighbourhood association) | A street walked sideways, a custom field type (bunting the hand catches), a shutter that floods |
| `examples/estudio/` (brand studio) | One colour world per case inside the horizontal scene, a page-long carrier (the tide), a rising-edge flood |

Each folder also has `KIT-FEEDBACK.md`: what its first build got wrong, which is where the rules above came from.
