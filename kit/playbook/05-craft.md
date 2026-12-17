# 05 Craft: type, colour, spacing, copy, details

Read during the build. The scenes make the page perform; this file makes it look made by hand.
Look reference: Wispr Flow (cream, ink, one green, italic serif, text on curves, rounded sheets).

A tool (`Kind: tool`): the override table and the motion budget of `07-panels.md` replace C1,
measure, section padding, radius ladder, colour shares, layout vocabulary, micro-interactions and
details 2, 5, 6, 9, 10 and 12. C2, C3, C5, the tokens, the focus ring and the copy rules still hold.

## Type

Two families: one display, one text (`01-direction.md` names them per sector); the italic of either
counts as the same family. Put the scale in CSS custom properties once.

Rules of type that every first pass broke (the audits: small faint text), each measured by `check.py`:

**C1. Body copy at 17 px, never under 16.** Any text of 40 characters or more is body copy, on the
phone too; captions, notes inside panels and footers included. `live.text-size` fails under 15 px and
warns under 16. Cut copy before shrinking type.

**C2. Contrast 4.5:1, opacity included** (3:1 from 24 px). Secondary text uses `--el-muted` at full
opacity; never `opacity` on text for a softer look, never a light grey on paper. `live.text-contrast`
reads each text's best moment along the scroll, so text that fades in is fine and text that stays faint
is not.

**C3. Text never overprints text**, at rest or during an overlap, on desktop and phone
(`live.text-collision`), and each text is seen whole at some point (`live.text-edge`). Over a field or
art a headline gets a ground or the field keeps out (`04-art.md` A4).

**C4. Scene headlines at scene scale.** A sentence that carries a scene is set at the scene headline
size of the table below, not as a paragraph floating in an empty stage.

| Role | Size | Line height | Tracking | Weight |
|---|---|---|---|---|
| Hero headline | `clamp(2.75rem, 7.2vw, 6.5rem)` | 0.95 | -0.03em | 400 serif, 600 to 800 grotesk |
| Scene headline | `clamp(2.25rem, 5vw, 4.5rem)` | 0.98 | -0.03em | same |
| Section headline | `clamp(1.75rem, 3.4vw, 3rem)` | 1.05 | -0.02em | same |
| Lede | `clamp(1.125rem, 1.5vw, 1.375rem)` | 1.45 | 0 | 400 |
| Body | 1.0625rem (17 px), never under 1rem | 1.55 | 0 | 400 |
| Kicker above a headline | 0.875rem, uppercase | 1.2 | 0.04em | 600 |
| Hero number | `clamp(3rem, 8vw, 7rem)` | 1 | -0.02em | 200 to 300, `font-variant-numeric: tabular-nums` |

- The second half of a headline in italic serif: `<h2>Trees that grow <em>with you</em></h2>`.
  The italic is the only ornament type needs. Once per headline, on the words that carry feeling.
- Headlines are short: 3 to 8 words. Balance them with `text-wrap: balance`; body with
  `text-wrap: pretty`.
- Measure: body lines of 45 to 65 characters (`max-width: 34rem`).
- Hierarchy by size and weight, not by colour. Secondary text uses `--el-muted`, never opacity.
- No text over a busy photo or a field without a solid or blurred ground behind it.
- Every number that changes or aligns uses `tabular-nums`.

## Colour rationing

| Share of any screen | Token | Rule |
|---|---|---|
| About 70 % | `--el-bg` | The paper. Tinted, never `#fff` or `#000` |
| Text | `--el-ink`, `--el-muted` | Two text colours, no third |
| Whole panels or worlds | the deep colour (a theme) | Only as a full world, never as a card tint |
| Under 5 % | `--el-accent` | Buttons, one word, the leader in a field, a marker |

- Sections alternate as chapters through themes (paper, deep, paper), not through grey stripes.
- No gradients between two hues as a background. Light comes from the `light` and `nebula`
  fields and from grain.
- Every colour in CSS, fields and art is a token, so morphs and dark mode reach it.
- Dark mode is designed, not inverted: check the film in both modes.

## Space and shape

- One spacing unit of 0.5rem; use 1, 2, 3, 4, 6, 8, 12, 16 units and nothing between.
- Section padding `clamp(4rem, 10vw, 10rem)` top and bottom. Sides `clamp(1.25rem, 4vw, 2.5rem)`.
  Container up to 77.5rem. Generous space is the cheapest sign of care. Inside a stage on the phone the
  844 px rule of `03-scenes.md` wins over this padding.
- A radius ladder, not one radius: sheets 48 to 80 px (through `data-el-corners`), cards 20 to
  24, buttons 8 or fully round, tags 6. Pick one button shape for the site.
- Big panels are sheets of paper: rounded top corners that flatten as the sheet fills the screen.
  `<section class="sheet" data-el-corners="80">`. Stack them with `data-el-overlap="1 above"`.
- Shadows: one soft, long shadow for things that float (`0 12px 32px` at 8 to 12 % ink). Borders:
  `1px solid var(--el-line)`. Never both on one element.
- Layout vocabulary: a centred headline over one object; two columns, visual and copy,
  alternating; one sticky visual beside scrolling copy. Not three equal cards in a row.

## Copy that sounds human

The agent writes the copy from the real content in `BRIEF.md`. Rules:

- Short and concrete. A fact with a number beats an adjective: "raised outdoors for nine years",
  not "premium quality trees".
- No slogans, no "welcome to", no three-adjective lists, no "solutions", no rhetorical question.
- Say what happens next on every button: "Book a table for tonight", not "Get started".
- Sentence case everywhere. One exclamation mark per site at most. No long dash.
- The voice of a person in the trade speaking to a neighbour. Read each line aloud; cut what
  nobody would say.
- Real names, real places, real prices, real hours. Unknown facts are asked for or marked
  `[to confirm]` in the report, never invented.
- Microcopy counts: the empty state, the form error, the footer line. One of them may smile.
- The language of the site is the language of its visitors; set `lang` on `<html>`.

## Micro-interactions

All from the engine; all rest when the pointer rests and are off on touch.

| Detail | Attribute | Ration |
|---|---|---|
| Primary button pulls toward the pointer | `data-el-magnetic="0.35"` | The one or two main actions only |
| Card tilts with a glare from `--mx --my` | `data-el-tilt="6"` | At most three cards on screen |
| Hero layers shift in depth | `data-el-depth="0.6 40"` | 3 to 5 layers, rising values |
| Cursor follower with a word | `data-el-cursor` + `data-el-cursor-text` | Only if it says something ("Drag", "Open") |
| Text on a curve, with a ribbon | `data-el-curve="loop"` + `data-el-ribbon` | Once or twice; the text is real content |
| Number that rolls | `data-el-count` | Every figure that is proof |
| Marquee that follows scroll speed | `data-el-marquee="60 follow pause"` | One band, real words, not a logo wall |
| Sheet corners that flatten | `data-el-corners="80"` | Every big panel |

Write in the site's CSS, under `@media (hover: hover)`:

- Buttons press: `transform: scale(.98)` over 0.2 s on hover or active. A press, not a lift.
- Links: an underline that draws from the left with `background-size`, 0.3 s.
- One house easing for every transition: `cubic-bezier(.2, .8, .2, 1)`.
- A custom property animated in your own `@keyframes` needs `@property` (with `syntax` and
  `initial-value`), or it jumps instead of easing.

## Motion a graphics card can hold

**C5. Move only transform and opacity, on layers no larger than they need to be.** Reason: a mask,
a blend or a changing filter on a moving layer is re-rasterised on every frame, and on a real
graphics card that shows as the whole scene blinking. Software rendering, and so every headless
check before this one, never shows it: Selva's descent blinked on its owner's screen while every
capture of it was clean (14 Dec 2026).

1. No `mask`, `mix-blend-mode` or `backdrop-filter` on an element the engine moves
   (`data-el-anim`, `data-el-depth`, `will-change`), on its parent, or on anything over 1.5
   screens. Bake a mask into a picture already painted in its colour, one per theme (Selva's
   `assets/make_flats.py`); a grain or tint is a plain semi-transparent layer.
2. An element the engine moves spans at most 2.5 screens with its children. A tall strip is two
   or three pieces with the same `data-el-anim`, each continuing the pattern.
3. No filter or mask value that changes while scrolling: no `blur`, `brightness` or `saturate` in
   `data-el-anim`, no custom property inside a `filter` or `mask` written every frame. Fade a
   fixed-filter copy with opacity instead (a black copy at falling opacity is a brightness ramp).
4. A spot of light that follows something is a canvas drawn when it moves, or a gradient element
   moved by transform, never a mask whose centre is a custom property.

5. Keep the composited area of a scene small. Big moving art (a forest strip, a leaf a screen
   wide, a sun that scales) goes in a `<canvas>` of small fixed pixel size (the picture's own
   size, at most about 1024 a side) with its large size set in CSS, drawn once by script and
   redrawn when the colour mode changes; the CSS picture stays for no script and reduced motion.
   Never animate `scale` on content Chrome must re-raster: put it in a canvas, or draw it at its
   largest size with `will-change: transform` and only scale it down. Reason: every painted layer is tiled
   at its on-screen size, 4 bytes a pixel, 4 times that on a 2x screen; a canvas is one texture of
   its own size whatever its transform. Selva's fall measured about 320 MB, and even with rules 1
   to 4 kept, every leaf layer vanished in rectangles for a few frames at a time on an
   Apple Silicon Mac: Chrome evicts tiles over its budget.

`check.py live` measures all of it (`live.gpu-effects`, `live.filter-churn` and `live.gpu-memory`
fail, `live.gpu-layer-size` warns; `live.gpu-memory` reads Chrome's layer tree on a 1920 by 1080
window at 2x, warns over 128 MB and fails over 256 MB at one scroll position). Before shipping,
scroll the page once on a real machine with a real GPU.

## The details list

Small things that visitors feel and auditors check. All are required.

1. Navigation is a small pill or bar that takes the world's colours; it flips with the page
   because it uses the tokens (`html.el-on-dark` when it needs more).
2. A light and dark button: `<button data-el-mode-toggle></button>` in the navigation.
3. Favicon as SVG plus 32 px PNG and 180 px touch icon; `<meta name="theme-color">` for both
   schemes; a real `<title>` and description.
4. One visible focus ring on everything focusable: `outline: 2px solid var(--el-accent);
   outline-offset: 2px`. Never removed.
5. Touch targets of 44 px; `check.py` fails under 24.
6. The first screen holds the name, the one sentence, and the one action. On a phone too.
7. Text is selectable everywhere, including text revealed by characters.
8. Images never shift the layout: width and height set.
9. The footer is designed: a large wordmark or a last line of the story, contact, credits, and
   the legal links. It is the last frame of the film.
10. One hand-made surprise that only this subject would have (a drag that adds a leaf, a number
    that is today's real figure, a ribbon with members' first names).
11. Empty, error and success states of any form are written and styled. Under the strict CSP
    (`form-action 'none'`) a form cannot post: handle it in JavaScript (a `mailto:` link built from
    the fields, or a message saying where to write) and say so in the report.
12. Nothing moves when nobody acts, except the field's calm idle and one ambient layer.
13. The page title, the hero and the footer use the same name for the thing.
14. `scroll-margin-top` on anchor targets so the navigation does not cover them.
15. Print the page once in the mind: with reduced motion and no images it must still read as a
    complete, well-set document.

## Order of work

1. Tokens and type scale in CSS (from the Direction block).
2. All content in plain HTML, top to bottom, readable with no CSS classes for motion.
3. Scenes and the horizontal track; then the flood and themes.
4. The field and the intro.
5. Reveals and micro-interactions.
6. Details list. Then `06-verify.md`.
