# Elevate 2 kit: changes from the first field round

Four developers built real sites with the kit (`examples/selva`, `lumen`, `raiz`, `estudio`), four
more reworked them after creativity audits, and independent creative directors scored all four first
passes at about 6 of 10, for the same seven reasons. This round turns that evidence into rules, checks
and engine fixes, so an agent that follows the kit gets those seven right the first time.

## The seven first-pass failures, now rules, rubric lines and checks

| Failure | Rule | Rubric | Check |
|---|---|---|---|
| The idea told in text and cards, not performed | `02-concept.md` P1, P2, P3 | 13 | `film.still` (text-only steps), storyboard check 8 |
| The horizontal act as a row of cards | `03-scenes.md` rule 3 (rewritten) | 14 | `live.strip-cards` (fail: equal widths and one anatomy; warn: one of the two) |
| A short climax | `03-scenes.md` rules 4 and 11 | 15 | `lint.climax-length` (flood scene under 4 viewports fails) |
| A pointer answer of a few specks | `04-art.md` A3, `02-concept.md` P6 | 16 | none new (see "Left alone") |
| Empty screens at handovers | `03-scenes.md` rules 2 and 13 | 17 | `film.empty.<device>`, `film.still.<device>` |
| Small, faint text | `05-craft.md` C1 to C4 | 18 | `live.text-size`, `live.text-contrast`, `live.text-collision`, `live.text-edge` |
| A stacked phone version | `03-scenes.md` rule 14 | 19 | `live.text-edge`, `live.text-collision` (phone, inside pins) |

`ELEVATE.md` lists the seven at the top, points to the examples (one line each), and its gate 2 is now
32 of 38 with lines 13 to 19 at 2 (a 1 there fails the gate). It stays under 170 lines (168).

## Playbook

- `02-concept.md`: rules P1 to P6 (perform, carrier drawn once, the second half is a place, people
  where the promise is belonging, a held climax, a pointer that moves the carrier); the "What changes"
  column must name the object; a table of the four examples and what each demonstrates.
- `03-scenes.md`: new budgets (climax 4 to 5 vh, steps at most 3, zero empty screens); rule 2 names the
  three handovers that made every empty screen (wide lead spacer, after a flood without `above`, with a
  fixed field); rule 3 rewritten as "a place travelled through" with the world-panel recipe, rejected
  patterns and the exit into the next scene's object; rule 4 adds "a flood must reveal something", a
  source of at least 35 % of the viewport and depth after the flood; rule 7 caps steps; new rules 11
  (held climax), 12 (directional world changes, no bare light-to-dark cross-fade), 13 (no empty screen),
  14 (the phone keeps the walk: `data-el-phone="pin"`, never stack), 15 (arrival order and the field-led
  arrival); the arc and the storyboard checklist follow.
- `04-art.md`: rules A1 (depth for a desired object, a drawn product hero at about 70 % of the
  viewport), A2 (faceless cut-paper figures with a scroll-driven gesture, worked SVG), A3 (a visible
  pointer answer, with `flock` tuning against clumping), A4 (fields keep off the text); the `<use>`
  traps, heavy SVG masks go raster, poster art for a studio without photos.
- `05-craft.md`: rules C1 to C4 (body 17 px, contrast with opacity, no overprint, scene headlines at
  scene scale); the italic counts as the same family; the phone stage beats section padding; forms need
  JavaScript under the CSP; `@property` for animated custom properties.
- `01-direction.md`: run the derive table even for a listed sector; the buyer's fear is the subject;
  a second deep world by the derive method; people for belonging sectors; procedural art is a first
  choice.
- `06-verify.md`: the new check ids, `film --dark --opening --device`, exit code 4 (INCONCLUSIVE),
  re-running timing checks, a frame-looking question ("what object changed?"), rubric lines 13 to 19
  with a 0/1/2 anchor each, the self-score and single-agent audits marked provisional, and the seven
  failures in the creativity auditor's brief.

## Engine (each with a test in `engine/tests/core/round2.html` or `engine/tests/fields/late-type.html`)

Bugs:
- A custom field type or skin named in HTML but registered by a deferred page script became a `flock`
  (raiz 1.1, lumen's moth skin). Such a field now waits until every deferred script has run, then is
  built or falls back with the warning.
- `Elevate.instance(el, 'field')` was `null` for a field made with `Elevate.field(el, opts)` (raiz 1.6).
- A custom type that never called `host.opt` crashed the field (`this.o` undefined).
- `onProgress` callbacks ran before the frame's writes, so they read the previous frame and, after a
  jump, a stale state (estudio 2.3). They now run after anims, floods, wipes and `--p`.
- A flood hidden with `display: none` (reduced motion) put its theme stop at the top of the page and
  turned the whole page into the flood world (estudio 2.1). Its world now starts where its scene ends.
- The odometer left gaps with proportional figures (selva 1.2): each column now takes the width of its
  settled digit (a hidden sizer after the strip; the strip stays the column's first child).
- The `curtain` intro set its wordmark at body size; it is now at display scale with
  `--el-curtain-size`, `--el-curtain-font`, `--el-curtain-weight`.

Features (needed by two sites or more, or badly by one):
- Themes inside pinned scenes (selva, raiz, estudio): `data-el-theme` on a horizontal panel switches
  the page when the panel's centre crosses the screen's centre; `data-el-theme-at="p"` on an element in a
  vertical stage switches at that progress. In a swipe strip the scene's own theme rules.
- A page-long carrier (estudio, the raiz audit, lumen's hand-off): `--el-page-p` on `:root` and
  `data-el-by="page"` for a keyframe track on the progress of the whole page.
- A horizontal scene whose panels carry `data-el-theme` walks pinned on a phone by default (the raiz
  audit: a swipe strip hid the walk and dropped the colour changes); `data-el-phone` still overrides.
- `data-el-wipe-phone="none"` (estudio, the kitchen sink): an exit wipe made for an overlap is skipped
  on a phone where nothing slides in.
- Demo: `engine/demo/horizontal.html` now shows panel themes, `data-el-phone="pin"` and a page carrier.
  `demo/flood.html` and `demo/kitchen-sink.html` have climaxes of 4 and 4.2 viewports.

Documentation (`engine/API.md`): the scene object and its `mode` values, the callback order, ratio's
meaning, `--el-panel-w-phone` versus `pin`, spacer panels, the flood element's own style (solid colour,
`!important`, transparent once flooded for a fixed field, rising-edge floods), theme markers in pins
and the grey of a bare light-to-dark blend, when to register skins, types and tokens, skin `variants`,
the custom type host contract as a table, keeping fields off the text, the `draw` intro details, the
order of arrival, `glyphs` at rest (the doc said nothing is drawn; the grid is drawn in `color`), and
common mistakes 22 to 26.

## Check tool (`tools/check.py`, fixtures in `tools/tests/fixtures/`)

| Check | What | Fixture (fails) | Negative control (passes) |
|---|---|---|---|
| `film.empty.<device>` | Frames with under 0.5 % ink below the nav band | `dead-screens`, synthetic blank frame | `alive`, synthetic text line |
| `film.still.<device>` | The same picture for 1.5 viewports | `dead-screens`, four equal synthetic frames | moving frames; a 1-viewport hold |
| `lint.climax-length` | Flood scene `data-el-length` under 4 | generated page (length 3) | same page at 4.5 |
| `lint.steps-length` (warn) | Stacked steps scene over 3 | generated page (length 5) | same page at 2.5 |
| `live.text-size` | Body copy under 16 px warns, under 15 fails, desktop and phone, whole scroll | `craft-bad` | `craft-good` |
| `live.text-contrast` | Best contrast of each text along the scroll, opacity included | `craft-bad` | `craft-good` |
| `live.text-collision` | Two visible text boxes overprinting, inside pins and overlaps | `craft-bad` | `craft-good` |
| `live.text-edge` | Text never seen whole (a panel sliding in is fine) | `craft-bad` | `craft-good` |
| `live.strip-cards` | `.el-track` panels of equal width and one anatomy | `craft-bad` | `craft-good` |

Also: `film --opening` films the first 3 s in virtual time, one frame per 250 ms of page time, desktop
and phone (when a page stops asking for frames, one capture lets time run, since the opening is over);
`film --dark`; `film --device desktop|phone`; stale frames are cleared from the `--out` folder; the
contact sheet shows each strip. `live` has a new group `craft`.

## Left alone, and why

- A flood that grows from an edge (`data-el-flood-from`), `data-el-flood-after="clear"`, a light-source
  primitive, `Elevate.theme.set`/`blend`, `Elevate.art.render` at element size, an anim stagger, a
  field waypoint: each was asked by one site and has a documented workaround in API.md 3.6 or the
  playbook. They wait for a second request.
- `data-el-exit="push"` for a horizontal walk that ends at the next scene's object: the playbook gives
  the recipe (end on the object, reuse the node, scale the stage); a primitive needs a design for
  scaling a stage around a point in another scene and was not attempted in this round.
- A lead spacer of zero by default: spacers are the author's markup, not the engine's. Rule 2 and
  `film.empty` cover it.
- A vertical "one world per viewport" phone fallback: `data-el-phone="pin"` already gives a real walk with
  its colour changes, is now the default for themed panels, and rule 14 makes it the choice.
- `stream` hollow and size falloff, `flock` minimum orbit, text obstacles and theme-aware skins: field
  tuning that changes every existing page; the existing options are documented in `04-art.md` A3 and A4.
- A check for field ink over heading boxes, a pointer film (`film --pointer`) and automatic swiping of
  phone overflow strips in the film: not built in this round. `live.text-edge` exempts native swipe
  strips, so their text is still only seen in the film frames.
- Renaming `lint.theme-toggle` to `mode-toggle`: the id is in reports and docs already; the check reads
  the right attribute.
- `templates/starter/` still paints `body` and waits for `DOMContentLoaded` (three sites hit it). It was
  outside this round's files; `ELEVATE.md` phase 4 now says to correct both.

How the text checks read the page, so their verdicts are trusted: colours go through a 1 px canvas
(so `color-mix()` and `oklab()` values are read right); the background is the first opaque colour in
the paint stack at the text's centre, and text seen only over art (an image, svg, canvas, background
image) is not judged for contrast; boxes are clipped to the element and to ancestors that hide overflow
(odometer strips), and the background is sampled on the element's own words; the opacity that counts is
the one between the text and its own background (a fading card fades its chip too); collisions compare line by line, on the band where the letters are (a line box of
display type at line-height .8 is taller than its ink), at 35 % of the smaller line; fixed chrome (the
navigation) and ghost layers (contrast under 1.5:1) do not count as overprints. The first versions of
these checks flagged buttons, odometers and wrapped links; every such false positive found on the four
examples and the kitchen sink was fixed in the check, not hidden by a threshold.

Demo fixes found by the new checks: in `kitchen-sink.html` the gold headline overprinted the last
step (it now has its own step), the amber world's muted ink and the card captions were under 4.5:1.

## The examples against the new checks: the next rework

`check.py all` before this round passed on all four. Now each fails for real reasons, listed for the
next rework (no threshold was lowered to let an example pass):

| Example | Fails | What to do |
|---|---|---|
| selva | `lint.climax-length` (3), `film.empty.phone` (y 3376, 0.3 % ink), `live.text-size` (13 to 15 px kickers, hero foot, small print), `live.text-contrast` (step kickers 4.32:1); warns `lint.steps-length` (4) | Climax to 4 or more; fill the phone handover; body copy 16 px or more; darker muted ink |
| lumen | `lint.climax-length` (3.6), `live.text-size` (13 px kicker and figure labels, 15 px fine print), `live.text-contrast` (phone fine print 2.61:1), `live.text-edge` (7 texts in the phone night walk, such as the 23:24 clock, never whole on screen); warns `lint.steps-length` (3.6) | Climax 4 or more; labels 16 px; fine print solid; phone panels no wider than the screen |
| raiz | `lint.climax-length` (3.5), `live.text-size` (13 px kicker, 15 px notes and form status), `live.text-edge` (13 texts in the phone street walk cut by the edge, the defect the audit saw at phone y 2954 to 3798); `tests/test_build.py` also fails on raiz's invented e-mail addresses (BRIEF.md line 27, index.html lines 186, 217, 246) | Climax 4 or more; sizes; use a reserved domain (example.org) for invented addresses |
| estudio | `lint.climax-length` (3.5); warns `lint.steps-length` (4), `live.text-size` (15 px notes) | Climax 4 or more; shorten the steps; notes at 16 px |
| kitchen sink (demo) | passes `check.py all` (warns `lint.steps-length` 4.2, `live.pacing`) | |

`live.pacing` warns on all four on this machine (software rendering), as before.
