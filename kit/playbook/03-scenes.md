# 03 Scenes: choreography grammar and pacing

Read with `STORYBOARD.md` open, before building. Every rule names the attribute that implements it
(all in `engine/API.md`). The numbers come from the measured references in the kit's research:
Daylight for choreography, Wispr Flow for pacing.

## Budgets

| Quantity | Target | Why |
|---|---|---|
| Total scroll, desktop | 14 to 20 viewport heights (vh) | Daylight is 20.9, Wispr 21.8; under 10 there is no story |
| Scenes (pinned) | 4 to 6 | Fewer: no transformation. More: fatigue |
| Pinned share of the page | 50 to 70 % | The rest is calm reading |
| Horizontal scenes | exactly 1 | A second one removes the surprise |
| Floods | 1, at most 2 | It is the signature |
| The climax (flood scene) | 4 to 5 vh, the longest held vertical scene | `check.py` fails under 4 (rule 11) |
| Worlds (themes) | 2 to 4, `base` included | Each must last at least 2 vh |
| Calm epilogue, not pinned | 2 to 5 vh | Contact, proof, footer: plain and fast |
| Distinct visual states | 6 or more | `check.py` fails under 4 |
| Empty screens | 0 | `check.py` fails any film frame with almost nothing on it (rule 13) |

## Rhythm of lengths

Alternate long and short. Never two neighbours of the same length.

| Scene kind | `data-el-length` | Holds |
|---|---|---|
| Arrival (hero) | not a scene, or 2 | The intro plays in time, not in scroll |
| Thesis (one sentence) | 2.5 to 3.5 | Text in, hold, text out |
| Steps | 1 + 0.5 per step, at most 3 | Each step changes the scene, not only a card (rule 7) |
| Horizontal | computed | (track width - viewport) / ratio; aim for a pin of 5 to 8 vh |
| Flood (the climax) | 4 to 5 | Build-up, flood, then the new world held with content (rule 11) |
| After-world | 2.5 to 3 | One reveal and one number |

The pin lasts `length - 1`. A scene of length 2 pins for one viewport, the minimum that `check.py`
counts as a pinned scene.

## Rule 1: one change per viewport of pin

Inside a pin, each viewport of scroll carries exactly one event: a sentence arrives, an object
grows, a step swaps. Two at once is noise; none is a dead stop. Split the scene's progress into
windows with `data-el-range="a b"` on each child and write them in the storyboard.

Timing of a text beat (Daylight): in over 20 % of the scene, hold 6 % or more, out over 10 %.

```html
<section data-el-scene data-el-length="3">
  <div class="el-stage">
    <h2 data-el-reveal="chars" data-el-range=".05 .40" data-el-wipe="left out .76 .98">One sentence.</h2>
  </div>
</section>
```

## Rule 2: handover by overlap, never a dead stop

The next scene starts moving while the last one is still leaving. Use `data-el-overlap` on the
incoming scene.

| Handover | Overlap | Outgoing scene does |
|---|---|---|
| Text scene into horizontal | `1.1` to `1.3` | Wipes out: `data-el-wipe="left out .76 .98"` |
| Horizontal into flood scene | `1` | Its last panel holds the object the flood grows from (rule 3, the exit) |
| Flood scene into its new world | `"0.5 above"` | Holds the flooded colour with content on it |
| Scene into scene, same world | `.3` to `.6` | Fades or scales out in its last 15 % |
| A sheet sliding over the last scene | `"1 above"` | Stays still underneath |

No handover may leave an empty screen: every frame of the film shows content (rule 13). Three
handovers cause almost all of them:

- **Into a horizontal scene.** Do not open the track with a wide empty spacer: a 100vw spacer is a
  full empty viewport while it crosses the screen. The lead panel holds the scene's heading and the
  start of its ground, and the words of the outgoing scene wipe out above it before the first content
  panel arrives. A short spacer (under 40vw) only where words would collide. See
  `engine/demo/overlap.html`.
- **Out of a flood.** The incoming scene uses `data-el-overlap="0.5 above"`: without `above` it is
  painted under the finished flood and its headline is hidden (the first films showed two empty screens
  of pure colour). Do not also put `data-el-theme` on it: the flood already sets the world (rule 4).
- **With a fixed field.** Every section stays transparent so the field shows, so two overlapped stages
  show through each other: the incoming stage is empty for the length of the overlap, or its content
  sits where the outgoing one has already left.

On the phone a scene that nothing overlaps must not wipe out: `data-el-wipe-phone="none"` on its exit.

## Rule 3: the axis change is a place travelled through

The horizontal scene is not a row of cards that moves sideways. It is a place or a journey the visitor
travels through, with its own change along the way. Every first pass built a row of same-shaped cards;
every audit called it the rejected "tidy card layout", even moving.

- **Place it** in the second quarter of the page: it starts between 15 % and 35 % of the total scroll
  and it is the longest scene.
- **It means something**: things side by side (rooms, a street, works) or time (a day, a night, a
  route). If the content is not a row or a timeline, find other content for it.
- **One continuous ground**: a drawn street, a shore, a horizon, a frieze, a ribbon of light runs under
  every panel, so the panels are stops on it, not boxes. Panels have no container (no card background,
  no border), full-bleed art, and shaped edges where they meet (a façade, a wave, a hill).
- **Scene-scale art**: at least one element on the strip is larger than half the viewport; each stop
  has an object at the scale of the scene, and one hero number at most.
- **A change along the strip**: colour, light, time of day or scale changes as it travels. Put
  `data-el-theme` on panels so the page itself changes world panel by panel (one world per case, a day
  that warms).
- **Different widths and anatomies**: 5 to 8 panels from about 24vw to 120vw (`--el-panel-w` per panel,
  gap `--el-gap`); no two neighbours with the same markup. `check.py` fails a strip of equal widths and one
  anatomy (`live.strip-cards`) and warns on either.
- **Rejected even when moving**: a row of same-anatomy cards, a timeline of big numbers, a chart with
  axis labels, a list of names in giant type.
- **Ratio** `data-el-ratio="1.5"` (track px per scrolled px while pinned); 1.2 for a slow walk, 2 for a
  rush, never 1. `data-el-length` is ignored on a horizontal scene: change the ratio or the track.
- **Inside a panel**, animate by the panel's own progress: `data-el-by="panel"` with `data-el-anim`.
- **The exit**: when the walk ends at the object of the next scene (a door, a shutter, a screen), the
  next scene starts from that same object (rule P2 in `02-concept.md`): end the track on it and make the
  flood element the same drawing at the same place, or push the camera into it (scale the stage around
  its centre in the last 20 % of the scene). Never draw it twice on one screen.

```html
<section data-el-scene="horizontal" data-el-ratio="1.4" data-el-overlap="1.1" data-el-phone="pin">
  <div class="el-track">                                  <!-- a street: one ground under every panel -->
    <div class="el-panel lead"><h2>Walk down calle Moradas</h2></div>
    <article class="el-panel facade w-120" data-el-theme="morning">
      <svg class="facade-art" viewBox="0 0 1200 800" aria-hidden="true">...</svg>
      <h3 data-el-by="panel" data-el-anim="0: y 40 | .5: y 0">The garden</h3></article>
    <article class="el-panel facade w-40"><p class="hero-num" data-el-count>312</p><p>tools lent</p></article>
    <article class="el-panel facade w-90" data-el-theme="dusk">...</article>
  </div>
</section>
```

## Rule 4: the flood is the reveal

- The flooding element is the carrier of the story (a screen, a sun, a leaf, a door), present in
  the scene before it grows. Not a plain circle added for the effect.
- `data-el-flood="<theme>"` with `data-el-range=".70 .97"` when the scene has a build-up, or the
  default `.25 .75` when the flood is the whole scene.
- The world continues by itself: a flood's theme lasts until the next themed section. The next
  section carries `data-el-theme="<same theme>"` (so the page without JS shows that world) unless it is
  pulled up under the flood scene by an overlap: an overlapped themed section crosses the theme line
  early and switches the page before the flood covers it, so leave it unthemed and give it the no-JS
  colours with a class.
- Content inside the flooding element fades with `opacity: calc(1 - var(--el-flood))`.
- The headline of the new world arrives as the flood completes, not after a pause: start its
  reveal range where the flood range ends.
- **A flood must reveal something.** At the moment the surface reaches full screen it already carries
  content: the next scene's wall, the product at full size, the headline of the new world. Flat colour
  with nothing on it for more than 200 px of scroll is a fail.
- **Light, not a wipe.** The flooding object is at least 35 % of the viewport (height or width) before it
  grows; a 9 % door reads as a wipe. Let it be seen, large, for a viewport before it floods.
- **The world after a flood has its own depth**: a gradient, a light field (`light`, `nebula`), grain,
  texture or inhabitants (the fish of an underwater world, the stars of a night). A flat fill is the end
  of the story, not the start of a world.
- Return to the first world once, at the end, with `data-el-theme="base"`. A page that ends in its
  flood world also works; a page that flips back and forth does not.

## Rule 5: world changes include the chrome

A theme morph recolours every token on `:root`, so navigation, buttons and fields follow when they
use the tokens. Use `html.el-on-dark` in CSS for anything that needs a different asset on dark
(a logo). For a change that is not a colour (a nav that hides, a field that changes skin), use a
waypoint:

```html
<i data-el-at=".5" data-el-at-class="nav-compact" data-el-at-target="html"></i>
```

For logic, `Elevate.scenes.at('#story', 0.4, onFn, offFn)` in the page's own script, for example
to call `reskin` on a field instance.

## Rule 6: one reveal system for type

Pick once, use everywhere.

| Text | Reveal | Where |
|---|---|---|
| Headline up to about 60 characters | `data-el-reveal="chars"` | Scrubbed in scenes with `data-el-range`, timed outside |
| Longer headline | `data-el-reveal="words"` | Same |
| Paragraph | `data-el-reveal="lines"` | Outside scenes |
| Images, cards | `data-el-reveal="clip"` or `mask`, one kind per site | With `data-el-stagger="0.08"` on the group |

The default tilt (y -10 px, rotateX 10 deg) is the Daylight value: do not enlarge it. Whole
blocks leave with `data-el-wipe`; they do not un-type.

## Rule 7: steps change the scene, not a card

A pinned stack of cards that swap is the most generic block of every first pass. Use
`data-el-steps="N"` with `data-el-stack` only when three or four things share one stage, and then:

- **Each step changes the scene itself**: the carrier moves or grows, the light changes, the art gains a
  part (`.is-step-N` on the scene drives it). A step that only swaps a card of text is a dead viewport.
- **Short**: `data-el-length` about 2.5 for three steps, at most 3 (`check.py` warns above 3).
- More than four steps: make them the horizontal scene, or a place the carrier travels through.

## Rule 8: ambient light on the calm screens

One slow layer is shared by all screens of a world: `data-el-field="light"`, or `nebula`, or a
grain overlay (`<body data-el-grain="layer">`). It makes flat colour feel physical and ties scenes
together. It is not the pointer field; it sits under it.

## Rule 9: smoothing is not yours to change

The engine smooths progress, never the scroll position. Leave `data-el-smooth` alone except: `0.08`
on one heavy object scene (a product turning), `0.3` on a scene of quick text. Never `off`.

## Rule 10: sequences need room

An image sequence needs 5 px of scroll per frame. 120 frames need a pin of 600 px: `data-el-length`
2 or more. Give `data-el-sequence-phone` a lighter set. No frames available: do not fake one, use
`data-el-anim` on layers.

## Rule 11: the climax is long and held

The flood scene is the longest held vertical scene: `data-el-length` 4 to 5 (`check.py` fails under 4,
`lint.climax-length`). Split it in three: about one viewport of build-up (the carrier large and alive),
about one of flood, then at least one held in the new world while its content arrives on the flooded
surface (rule 4). The next scene slides over it (`data-el-overlap="0.5 above"`) only after that hold.

## Rule 12: world changes are directional

A bare cross-fade between a light and a dark world passes through grey mud (every audit saw it). A
world changes by an object or a direction: the flood; a sky that descends (a tall gradient layer moved by
`data-el-anim`); a wipe that starts from an object; panels of the horizontal scene with their own
`data-el-theme`. Keep the plain section blend (`data-el-theme` on a section) for two worlds of similar
lightness.

## Rule 13: no empty screen, no dead stretch

Every frame of the film shows content, desktop and phone, including the frames between two scenes
(`check.py` `film.empty`). The same picture for 1.5 viewports or more is a dead stretch (`film.still`):
shorten the scene or give it an event per viewport (rule 1).

## Rule 14: the phone is a designed version, not a stack

- Keep every pin: pinned scenes are cheap and they are the story.
- The horizontal scene keeps walking: `data-el-phone="pin"` (a real pinned walk) is the default choice,
  and the only one when panels carry themes or the strip is a place. `swipe` hides content from anyone
  who scrolls down and drops the colour changes; use it only for a strip of visual items with no themes.
  Never `stack` the axis scene.
- Panel widths for the phone through `--el-panel-w` in a phone media query (with `pin`): the text of
  each panel must be seen whole at some point of the walk (`check.py` `live.text-edge`).
- No two text blocks may overprint during an overlap (`live.text-collision`): on a phone the outgoing
  copy wipes out before the incoming copy arrives, or they sit in different halves of the stage.

## Rule 15: the arrival has an order

The opening plays in this order: the stage (art, field) arrives, then the headline, then the copy and
the actions. Nothing static is visible at frame 0 except what the intro moves; art never fades in from
transparent (it arrives, grows, unrolls). A field-led arrival is the strongest form: the custom field
performs it (strings thrown across the street, flags that unroll, a school that bursts and brakes) and
the headline settles in its hollow centre. Film it with `check.py film --opening` and look at the strip.

## The arc of a page

| Part of page | What happens | Reference |
|---|---|---|
| 0 to 8 % | Arrival: intro plays in time; first scroll already moves something | Cosmos burst |
| 8 to 25 % | Thesis: one sentence, typed by scroll, then wiped | Daylight intro |
| 20 to 55 % | Axis change, entered under an overlap | Daylight gallery |
| 50 to 70 % | Flood: the signature moment, long and held (rule 11) | Daylight amber |
| 65 to 85 % | The new world as a place: the numbers are objects in it (`02-concept.md` P3) | Daylight night |
| 85 to 100 % | Calm epilogue in that same place, not pinned; the last frame answers the first | Daylight footer |

## Phone translation

| Desktop | Phone (under the engine's phone width) |
|---|---|
| Horizontal scene | `data-el-phone="pin"`: a real pinned walk (rule 14); `swipe` only for visual items without themes; never `stack` |
| Pinned text scenes | Keep: they are cheap and they are the story |
| Flood | Keep |
| Image sequence | Lighter set through `data-el-sequence-phone`, or the poster |
| Field | The engine lowers counts; do not raise them back |
| Pointer toys (`data-el-tilt`, `data-el-magnetic`, `data-el-cursor`) | Off on touch by design; no replacement needed |
| Side-by-side layout in a stage | One column; the carrier on top at 40 to 50 % of the height, text below |

Check every stage at 390 x 844: a stage is one viewport high, so its content must fit in 844 px
without scrolling inside. Cut copy before shrinking type under 16 px. Where the section padding of
`05-craft.md` and an 844 px stage disagree, this table wins.

## Reduced motion and no JavaScript

Scenes do not pin, `--p` is 1, every element shows its final state, horizontal tracks become a
stack (`data-el-reduced="stack"`, the default). So the final state of every scene must be a
complete, readable layout:

- Always write `var(--p, 1)` with the fallback.
- No content may exist only at mid-progress. Text that wipes out must still be in the flow.
- A flooded scene must read well as a plain block in its target colours: add the no-JS rules for
  themed sections from `engine/API.md` section 4.

## Before building, check the storyboard

1. Sum of lengths is 14 to 20 vh (overlaps subtracted: write both); pinned share 50 to 70 %.
2. Exactly one horizontal scene, starting before 35 % of the page.
3. One flood between 50 % and 70 %, and its element is the carrier.
4. Every handover has an overlap or an exit.
5. No two neighbours with the same length; no viewport of pin without an event.
6. The pointer has an answer in at least half of the scenes.
7. Each scene has a phone line and a still state.
8. Every row's change is performed by a named object, not by copy (`02-concept.md` P1).
9. The flood scene is 4 vh or more and the flooded surface carries content (rules 4 and 11).
10. The horizontal scene is a place: one ground, varied widths, art over half the viewport (rule 3).
11. The second half ends in state B as a place, with the numbers as objects in it (`02-concept.md` P3).
