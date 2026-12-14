# Kit feedback from building Selva

Written by the first real user of the kit, in single-agent pass mode. Each item says where, what
happened, a minimal repro when it is an engine or tool bug, and what would fix it. Ordered by how much
time it cost.

## 1. Engine bugs

### 1.1 `glyphs` draws a full dot grid at rest
- **Doc:** `engine/API.md` section 10.2: "A still pointer does nothing; nothing is drawn at rest."
- **Observed:** with `glyph: 'leaf'` (and the default colour), every cell of the grid is painted at rest. The
  carpet read as graph paper over the whole page in the first film.
- **Repro:**
  ```html
  <div data-el-field="glyphs" data-el-fixed data-el-glyph="leaf"></div>
  ```
  Load, do not move the pointer, take a screenshot: a regular grid of leaves covers the viewport.
- **Workaround:** `data-el-color="transparent"` plus `data-el-hit-color="muted"`, so marks only appear
  while the pointer passes. Either the doc or the engine is wrong; a `restColor` option would settle it.

### 1.2 Odometer leaves gaps with proportional figures
- **Observed:** `E.text.odometer(el, 212)` and `data-el-count` gave "21 2" and "11 ,400" in Instrument
  Serif. Each column takes the width of the widest digit, so a narrow `1` or `,` leaves a hole.
- **Repro:** `<b data-el-count="11400">0</b>` styled with any font whose figures are proportional
  (Instrument Serif). Scroll it into view; the settled number has visible gaps.
- **Workaround:** set the counting figures in Nunito with `font-variant-numeric: tabular-nums`.
- **Fix:** either measure each digit column from its settled digit, or say in API.md that the odometer
  needs tabular figures and have the lint flag a counter in a font without `tnum`.

### 1.3 Horizontal scene ratio is not what it says
- `data-el-ratio="1.5"` on the rooms scene; `check.py live.axis` measured "1.10 px per scrolled px" on
  the last two full runs (film5 and film6). Either the ratio means something else (then API.md should say what) or the
  overlap (`.6`) eats part of it.

## 2. Doc gaps and contradictions

1. **ELEVATE.md says to copy the engine into the site** ("The engine: copy these three files into the
   site"), while the task for the kit examples says to reference it relatively (`../../engine/...`).
   Both are reasonable; the playbook should name the example case.
2. **The starter contradicts API rule 8.** `templates/starter/site.css` line 42 paints `body { background:
   var(--el-bg) }`; API.md rule 8 says "No background on `body`... A painted body hides fixed fields." A
   user who starts from the starter and adds a fixed field gets an invisible field.
3. **The starter does not use `Elevate.on('ready')`.** `templates/starter/site.js` line 4 waits for
   `DOMContentLoaded`, and line 20 checks `scene.mode !== 'hpin'`, a value API.md never lists.
4. **No documented way to change theme in the middle of a pinned scene.** The descent goes from the
   canopy theme to the floor theme at 62 % of its pin. What worked: an empty marker
   `<i class="theme-stop" data-el-theme="floor"></i>` absolutely placed at 62 % of the section height.
   The nav flipped at the right moment in every film, but this is a guess at how the theme observer
   works, not something the docs promise. A `data-el-theme-at=".62 floor"` on the scene would be clearer.
5. **Overlap after a hero that is not a scene covers the hero.** The starter puts `data-el-overlap="0.6"`
   on the first scene after a plain hero. On Selva (`.4`) the descent slid over the bottom of the hero
   copy and its call to action. The doc should say overlap is for scene after scene.
6. **The flood's cover scale is not documented.** A round flood (an ellipse clip on a leaf) and a
   rotated one both showed a rectangle's corner at the end. The fix was to rotate back to 0 and grow the
   `clip-path` from `--el-flood`; API.md should say what box the flood scales to cover.
7. **`fonts.css` counts every family in the page weight.** Linking the kit's `fonts.css` brings in
   every face; the workaround was the page's own `@font-face` rules for the two families used.
8. **The lint check is named `theme-toggle` but looks for `data-el-mode-toggle`.** Not wrong, but the
   output "a visible theme toggle hook" sends one to search for a `data-el-theme-toggle` that does not
   exist. Name the check `mode-toggle`.
9. **The anti-patterns call invented names and figures generic**, while every kit example is a fictional
   client. The playbook should say: invent, but specific and plausible, and mark each fact
   `[to confirm]` in the brief.
10. **The parallel examples list included "selva" itself**, and SPEC section 5 names `vivero`, not
    `selva`, for the plant shop. One of the two lists is stale.
11. **Steps scenes can read as a still image.** With `data-el-steps="3"` and only text changing, the film
    showed several identical frames in a row. A line in 03-motion saying "give each step a visual change,
    not only copy" would save a fix loop.

## 3. Tool (`check.py`) notes

1. **No dark-mode film.** The workaround was a Chrome wrapper script that adds `--force-dark-mode
   --blink-settings=preferredColorScheme=0`, passed with `--chrome`. A `--mode dark` flag would make
   the dark half of every site checkable.
2. **Heavy SVG masks time out the film.** Three 300 to 700 KB SVG masks on tall layers made
   `Page.captureScreenshot` time out in the first film. Rasterised to WebP (17 to 51 KB) they passed.
   The art doc could say: masks larger than about 50 KB go raster.
3. **`live.pacing` always warns on this machine** (final run: "median 8 fps, p95 frame 583 ms") under
   headless software rendering on a loaded host. It is labelled as a warning, which is right; it was
   not confirmed on a real GPU.
4. The tool's output wording changed between runs during this build, which suggests it was being
   edited in parallel. Results stayed consistent.

## 4. Workarounds that should be engine features

- A rest colour and a jitter option for `glyphs`, so a carpet does not read as a grid.
- A theme change at a point inside a pinned scene (item 2.4).
- A `--el-panel-w-phone` was there and worked; a way to hide spacer panels in swipe mode was not
  (`.el-swipe .spacer { display: none }` was needed, or the first swipe card is empty).

## 5. Sector direction (plants, sector 4)

- **Right:** "something grows, something lives" is the correct emotional core for a plant shop, and
  the warning against stock-photo pots on white was useful.
- **Wrong:** the suggested palette and the leaf flock duplicate the kitchen-sink demo (an orchard, a
  tree in a sun disc, Fraunces, amber, a flock of leaves). Following the direction as written would
  produce the demo again. Selva moved to light and shade (canopy to forest floor to a north window),
  Instrument Serif with Nunito, and a custom ground skin for `glyphs` instead of a flock.
- **Missing:** for houseplants the real fear is light, not water or growth. A sector note that the
  buyer's anxiety is the subject would have led there faster.

## 6. Wishes

- A `check.py film --only phone` to iterate on the phone layout in a third of the time.
- A short "first site" path through the playbook: the full pass mode is right, but the first hour is
  spent finding which of six documents holds which rule.
- Network was available, but no photo was used: procedural art matched the "look intentional" rule
  better than free stock plants. The art doc could say that is a valid choice, not a fallback.

## 7. Second pass (after the creativity audit, score 6.2): what was learned

Written while reworking every must-fix of `.audit/handoff/creative-selva-r1.json`.

1. **A scene's own CSS can silently break its pin.** `.window-scene .el-stage { position: relative }`
   has the same specificity as the engine's `.el-scene-on > .el-stage { position: sticky }` and comes
   later, so the stage scrolled away while the scene "pinned": three empty frames in the film and no
   console line. `check.py film.empty` caught the symptom, not the cause. Ask: a lint or a runtime
   warning when a pinned stage's computed `position` is not `sticky`.
2. **`lint.climax-length` counts every `data-el-flood`, not only the climax.** The window's own
   flood (a short second reveal) failed the rule meant for the signature. Workaround: grow the window
   with `data-el-anim` (scale 7) and a `--wf` colour mix, and switch the world behind it with
   `data-el-theme-at`. Ask: apply the length rule to the longest or last flood, or let an author mark
   a flood as secondary.
3. **A seamless hand-off into a horizontal scene works with today's engine**, and is worth a recipe
   in `03-scenes.md` rule 2: the vertical scene's last frame draws the strip's first panel with the
   same classes and units; the strip comes in with `data-el-overlap="1 above"`, its stage is
   `opacity: 0` until `.is-active` and then has `background: var(--el-bg)`; and
   `main:has(.rooms.is-active) .window-scene > .el-stage { visibility: hidden }` keeps the two from
   overprinting. The strip moves sideways on the first pixel of scroll after the window releases.
   For the object to travel between the two positions on both desktop and phone, animate a unitless
   `--zk` with `data-el-anim` and compute `translate`/`scale` in CSS from per-device custom properties.
4. **`backface-visibility` cannot work inside a `data-el-anim` element.** The engine sets
   `will-change: transform, opacity` on animated elements, and opacity grouping flattens
   `transform-style: preserve-3d`, so a two-faced leaf turning with `rotateY` showed its mirrored front.
   Workaround: swap the faces by progress (`--face` 1 to 0 where the turn passes 90 degrees). Ask: say
   so in API.md 3.1, or let the author opt out of `will-change` per element.
5. **The engine `gather` intro cannot open "closed".** It starts every piece at opacity 0, so the
   first frame is empty, which the audit called "fades in". A CSS `@keyframes` on the leaf images
   (`translate`/`scale` from a covering start, no opacity) gave a full-colour first frame that parts.
   The "part" variant asked for in round 1 is still wanted; the CSS version loses the once-per-session
   flag and the skip on input.
6. **A custom field type is the right size of tool for a carrier pointer.** The `sunfleck` type (a
   light patch with swaying leaf-shadow holes, screen-blended, `data-el-z="40"`) took about 120 lines,
   and the host gave it pause, reduced motion, theme darkness and the phone flag for free. The playbook
   could show it as the worked example of A3 "the pointer moves the carrier": a light, not a glyph.
7. **Heavy vector art stalls the film, and the gate dies on it.** `check.py all` exited 3 three times
   with `Page.captureScreenshot timed out after 30 s` at the same descent frame. Measured with timed
   screenshots (load average about 40): 19 to 27 s at the frames holding the forest-floor band, a
   334 KB SVG of 30 plants under a moving radial mask; 1 to 2 s with that band hidden; a blurred veil
   of three large leaf images cost about 10 s more. Fix: the band rendered once to WebP (93 KB,
   `assets/raster_ground.py`) and the veil drawn as solid silhouettes masked by small SVGs. Asks: a
   lint warning for an SVG over about 150 KB that is masked or animated, a line in `04-art.md`, and in
   check.py a per-frame screenshot timeout that grows with `--timeout` instead of a fixed 30 s.
8. **Plant depth from a generator.** Three tones per leaf (body, dark half away from an upper-left
   light, light midrib and sheen) plus a 22 % offset shadow of each leaf, and pot and foliage as two
   files of the same viewBox (so the foliage sways and leans while the pot stays), is a cheap,
   repeatable recipe for A1 (`assets/make_plants.py`). Worth a short worked example in `04-art.md`.
9. **`live.axis` fails on anything alive inside the strip.** The check takes the element that moved
   furthest sideways (here a plant image) and demands it hold still at rest; a CSS sway on a clock and
   a lean that follows a self-drifting light both moved it 25 to 50 px. Fix: inside the walk the plants
   rustle from the panel's own `--pp` (scroll-driven), and lean only to a real hand. Worth a line in
   `03-scenes.md` rule 2: "time-based motion inside a horizontal scene goes on elements the axis check
   does not pick, or is driven by `--pp`". Also, on a phone the walk passes a screen in less than half
   a viewport of scroll, so `live.text-edge` found every room's words cut at every sample; holding the
   words still while their panel passes (translate from `--pp`) fixed it and reads better.

## 8. Third pass (after the second creativity audit, 7.2): what was learned

1. **A % border radius makes the flood too small.** `layoutFlood` reads
   `parseFloat(getComputedStyle(el).borderTopLeftRadius)`, so `border-radius: 50%` counts as 50 px;
   the scale is computed for a near-square box, and a round flood stopped short of the corners (the
   balcony stayed visible in all four, for the rest of the scene). Workaround: `border-radius: 9999px`.
   Fix: resolve a % radius against the box (or read the used radius), and add a test with a disc.
2. **A flood inside a transformed parent grows from the wrong place.** The orbifolia turns inside a
   group with `rotateY`, `rotate`, `y` and `scale` tracks; the flood measured its box at layout, when the
   group sat 80 vh lower, and grew off-centre. Workaround: a resting copy of the leaf outside every
   transform carries `data-el-flood`, and the turning copy hands over to it on the frame the turn ends
   (`opacity` from `--p`). Ask: a console warning when a flood has a transformed ancestor with a track,
   and a line in API.md 3.6.
3. **`data-el-anim` `clip` replaces a CSS `clip-path`.** A light beam shaped by a polygon became a
   rectangle while its track grew it with `clip`. Say so in API.md 3.1 (like the `transform` rule), or
   grow shaped elements with `scale`.
4. **CSS keyframes are not filmed by `film --opening` on a slow machine, and a frame-timestamp clock
   is eaten by a slow first paint.** An opening built from CSS `@keyframes` came out finished at t=0 in
   every film; a requestAnimationFrame clock that used the frame's own timestamp had jumped past the end
   by the first capture (the first paint took about 6 s of wall time under load). What works on both
   the film and a real browser: one clock from `performance.now()` written as `--t` on `:root`, and each
   piece's eased progress computed in CSS (`clamp`, a cubic, a back-out for the brake). This is the
   "closed opening that parts" the kit still lacks: the engine intro cannot start covered. Ask again:
   an intro kind `part` whose pieces start in place at a scale and offset and leave from one point.
5. **Drop shadows on leaves at twice their size cost seconds per frame** under software rendering.
   The opening now runs without filters and adds them when its clock ends (`op-done`).
6. **A seamless hand-off out of a horizontal walk works like the one into it**: the walk's last
   screen is a 100 vw box at the right of the last panel (`.bal-view`), the next scene's stage draws the
   same box at its first frame, comes in with `data-el-overlap="1 above"`, stays transparent until
   `is-active`, and `main:has(.leaf-scene.is-active) .rooms > .el-stage { visibility: hidden }`. Values
   driven by the pointer (here `--sun`) must be written on both sections, or the swap jumps.
7. **A phone walk needs its own ratio.** One screen of scroll per room at 390 px needs a ratio near .42;
   `data-el-ratio` has no phone variant, so the page sets the attribute before the engine boots. Ask:
   `data-el-ratio-phone`.
8. **Class names collide across a long page.** Hero leaves `.c1`/`.c2` and sofa cushions `.c1`/`.c2`
   shared rules; a cushion flew to the hero leaf's place. A note in `05-craft.md` (prefix page parts)
   would have saved a round of screenshots.
9. **`odometer` and descendant selectors.** `.lux span { font-size: 2.6em }` compounded through the
   odometer's nested spans to 8,000 px glyphs; the text disappeared off screen with no warning. Use a
   child selector on the counted element; worth a line in API.md 6.2.

## 9. Third pass, second developer: what was learned

1. **A flood element stays opaque over everything drawn under it in the same stage.** The veins
   (`z-index: 2`, earlier in the DOM) drew on time but were never seen, because the flooded leaf
   (`z-index: 2`, later) covered them. Nothing warns. The held world was a flat green field for
   three viewports and every check passed. Ask: a `film.flat` warning for a frame that is one colour
   apart from text and small chips, and a line in API.md 3.6: "art for the flooded world goes above
   the flood element in z".
2. **The flooded world can be the flooding object at scene scale.** A second copy of the leaf's
   own face, crisp, 180vmax, centred where the flood grew and turning slowly with a track,
   fades in as the flood ends. The flood then reveals a place: the leaf as ground. This is the
   recipe for rule 4's "a flood must reveal something", and it costs one element. Worth a line in
   `03-scenes.md` rule 4.
3. **A held climax is performed by one small act on the carrier, not by more copy.** The watering
   day became a glass that tips over the ZZ's pot, a stream, a splash and darker soil, timed with
   `data-el-anim` (rotate with `transform-origin` at the glass's lip). Six elements, no new
   engine feature.
4. **Phone walk words need a fade IN as well as a fade out.** With only a fade out at the end of
   the hold, the next room's words slid in over the current room's words (an overprint at phone
   y 5908 that `live.text-collision` did not sample). Also, a later panel paints over an earlier
   panel's held words. Panels are positioned with `z-index: auto`, so the held text needs its own
   `z-index`. Ask: a `--pc`-driven helper or a documented recipe for "words held while their panel
   is centred" in API.md, since two sites built it by hand.
5. **A horizontal exit that leaves the screen before the pin ends makes an empty screen when the
   stage scrolls away.** The cargo bike rode out at p=1, so the stage left on bare green. Stopping
   the exit half way (x 34vw) leaves the object on screen as the next scene arrives. Rule 13 could
   name this case.
