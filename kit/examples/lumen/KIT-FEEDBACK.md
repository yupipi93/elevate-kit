# Lumen: kit feedback from its first real user

Written while building `examples/lumen` by following `ELEVATE.md` in single-agent mode, with
`engine/API.md` as the only engine reference. Each item says where, what happened, and what would
fix it. Severity: **blocker** (cost a rebuild or a wrong result), **gap** (had to read engine or
tool source, or guess), **nit**.

## ELEVATE.md

1. **gap: "Real content from the user; nothing invented" has no mode for an example or a mock
   brief.** A kit example, a pitch or a speculative redesign has no user content. The
   non-negotiable and `anti-patterns.md` ("invented names and figures") both forbid what the brief
   required. I wrote every invented fact once in `BRIEF.md`, said so in the footer of the page,
   and kept the page consistent with that file. Suggest: "No user content: invent once, in
   `BRIEF.md`, label it as invented on the page, and never contradict it."
2. **gap: phase 4 says copy `engine/` and the fonts into the site.** Examples inside the kit
   must reference `../../engine/` and `../../fonts/` instead; nothing says so except the comment
   at the top of `templates/starter/index.html`. One line in ELEVATE.md for "building inside the
   kit" would save a question.
3. **gap: "light and dark were both looked at" (Done means 1) cannot be done with the tool.**
   `check.py film` has no colour-scheme option, and the engine has no URL switch to force dark
   (it has `?el-reduced`, `?el-intro`, `?el-debug`, but no `?el-mode=dark`). I had to import
   `check.py` and replace `open_page` to add `prefers-color-scheme: dark` to
   `Emulation.setEmulatedMedia` (a 20-line script). Suggest `check.py film --dark` or `?el-mode=dark`.
4. **nit: single-agent mode and "Whoever builds never judges".** The protocol is honest that one
   agent cannot be independent; it would help to say which gates a single agent may sign
   (rubric) and which it must report as not done (the two auditors).

## Playbook

5. **gap (01-direction, sector 1): one palette gives one deep world, and a product whose story is
   evening, night, then sunrise needs two.** "Take ONE palette. Never mix two" leaves no way to
   add a third world. I derived a palette with the method at the end of the file and checked the
   ratios myself. Suggest: "A story with two deep worlds: keep the palette's paper and ink, derive
   the second deep world with the method, check its ratios."
6. **sector 1 got right:** "the flood world is the product's own light" is exactly the right
   idea for a lamp (here the flood is the lamp's sunrise), and "real hardware, not a mock-up at an
   angle" pushed me to draw the object properly.
7. **sector 1 got wrong, or too narrow:** it assumes a screen device (UI rebuilt in HTML, "the
   product's screen grows", "a day: morning, commute, desk, night"). A physical, screenless
   object (a lamp, a kettle, a speaker) needs: the object as an SVG drawing with a few material
   tokens, a light or sound as the flood, and time (a night) as the axis. The field advice
   (`glyphs` line or dot) fits a screen gadget; for a lamp the oldest picture is a moth circling
   a light. The field affinity table has no row for "light sources" (moths, motes in a beam).
8. **gap (02-concept): the three-concept brief asks for "real content from BRIEF.md" and five
   parts, but not for the carrier's continuity between scenes.** The hardest part of this page
   was keeping ONE lamp on screen from the hero to the night to the sunrise (see 15). A line in
   02 or 03 ("the carrier must not be drawn twice on one screen; hand it from scene to scene")
   would point builders at the problem before the film shows two lamps.
9. **gap (03-scenes rule 2): "overlap pulls a scene up under the previous one" does not say what
   "under" means for painting.** It means the previous stage paints on top, so anything opaque in
   it (a flood disc, a light overlay) hides the next scene's first words. After a flood the next
   scene must use `"N above"`, or its headline is revealed behind the flood. Worth a row in the
   handover table: "Flood into its world: `N above` with N about .5".
10. **gap (03-scenes, reduced motion): exits.** The playbook says "whole blocks leave with
    `data-el-wipe`" and the starter fades a kicker out with `data-el-anim` (`.95: opacity 0`). With
    reduced motion the final state of a track is shown, so an exit written as a track hides the
    content in the still version. I guarded every exit with `.el-scene-on` in CSS. The playbook
    should say: exits with `data-el-anim` must be guarded; `data-el-wipe` is the safe one (and
    say whether it is, see the reduced film result below).
11. **nit (04-art): reusing one SVG drawing with `<use>`** (the lamp appears six times) has two
    traps worth one paragraph: selectors with an ancestor (`.lamp .shadow`) do not match inside a
    `<use>` tree, and a gradient resolves its `var()` stops where the gradient is defined, not where
    it is used, so a per-instance colour (walnut vs ash) needs `fill: var(--fill, url(#a))` with the
    variable set on the instance.
12. **nit (05-craft): "Section padding clamp(4rem, 10vw, 10rem)"** and "a stage must fit 844 px"
    fight on the phone; the phone table in 03 is the one that wins. Say so.

## engine/API.md and the engine

13. **gap: when to register a custom skin.** API rule 7 says put page code inside
    `Elevate.on('ready')`, but fields named in HTML (`data-el-field` with `data-el-skin="moth"`)
    initialise before `ready` callbacks run, so a skin registered there is too late. What worked:
    call `Elevate.fields.registerSkin` at the top level of the deferred page script (it runs
    after `elevate-fields.js`, before `DOMContentLoaded`). Same for `Elevate.theme.addToken`: the
    API does not say when it must be called. Add one line to each.
14. **gap: `draw` intro details.** Undocumented, learnt by reading `elevate.js`: only shapes whose
    computed `stroke` is not `none` draw (or with `data-el-draw`); shapes inside `<use>` never
    draw; fills fade in after the strokes (`--el-fill`); the non-SVG children of the intro
    element rise. The demo text says "draw themselves, fill"; API section 7 only says "draw
    themselves, then the text rises". Also undocumented: whether an intro may sit inside a pinned
    stage. It may (this page does it, and the film shows it working).
15. **feature: hand a carrier from one scene to the next.** Daylight's whole trick is that the
    object never disappears. I wrote about 40 lines (`dock()` in `js/lumen.js`) that measure a
    moving element and a target spot in another scene, write `--dx --dy --ds`, and animate a
    `--m` 0..1 track, plus two classes on `<html>` so only one copy shows at a time. Suggest
    `data-el-dock="<selector>"` + `data-el-range`: move and scale this element onto the target's
    box over the range, and hide the target until it lands.
16. **gap: `scene.mode`.** The starter tests `E.scenes.get(el).mode !== 'hpin'` to know whether a
    horizontal scene is really pinned; API section 3.5 never names `mode` or its values (`hpin`,
    swipe, stack). I used it too (night clock anchors).
17. **gap: phone panel width with `data-el-phone="pin"`.** API documents `--el-panel-w`; the
    starter uses `--el-panel-w-phone`, which (from `elevate.css`) only applies to `swipe`. With
    `pin` the desktop variable applies. Document both and which mode reads which.
18. **gap: the flood element's own styles.** `elevate.css` sets `background-color` with
    `!important` and the engine owns `transform` on the flood element, so a radial-gradient glow
    cannot be the flood and cannot be scaled by your own CSS. Say it in 3.6: "give the flood
    element a solid background colour; add softness with `filter: blur()`".
19. **nit: `Elevate.util.docTop` and the other util functions** are listed by name only, without
    a signature.
20. **nit: `@property` for animated custom properties.** To fade the lamp's glow in after the
    intro I registered `--glow` with `@property` and animated it in a keyframe. It works and the
    lint accepts it; a line in 05-craft would help others ("custom property keyframes need
    `@property`").

## tools/check.py

21. **gap: the film samples every half viewport, so a short flood can fall between two frames.**
    On this page the flood lasts about 0.7 viewport heights of scroll; in two of four films the
    signature frame (the disc half grown) was not filmed at all, though the rubric asks to cite
    it. Suggest denser frames inside pinned scenes, or `--at y1,y2`.
22. **nit: `film` and `live` are slow here** (about 3.5 minutes for a film, software rendering on
    a busy machine); `--only` exists for `live` but not a "desktop only" film.

23. **gap: `live.phone-text` judges a horizontal track in its resting layout at scroll 0.** The
    test (`JS_PHONE` in `check.py`) runs once at scroll 0 and flags any text whose range rect
    crosses the right edge (`tr.left < vw && tr.right > vw + tol`), with no test of the vertical
    position. A horizontal scene far below the fold whose first panel starts half on screen (the
    normal entry state of a track) fails, though nobody sees that layout until the pin starts.
    On this page: `FAIL live.phone-text: p.hour-stage ... runs off the screen edge`, three times,
    for the first hour panel of the night. It is also fair: the panel did straddle the edge at
    the moment the pin begins. Workaround: a wider leading spacer on the phone (104vw instead of
    84vw), so the first panel enters fully from the right. Suggest: skip elements outside the
    viewport vertically, or say in the fix text "a horizontal track's first panel straddles the
    edge; start it off screen with a spacer".
24. **nit: `live.pacing` WARN on software rendering.** Every run here reported a median of about
    6 fps. The machine has no GPU and other agents ran Chrome at the same time, so the number says
    more about the machine than the page. The WARN does not fail `all`, which is right; the
    message could say "software rendering detected" when it is (the GPU info is available over CDP).
25. **doc conflict: the starter paints `body`.** `templates/starter/site.css` line 42 sets
    `body { background: var(--el-bg); }`; API rule 8 and anti-pattern 19 say a painted body hides a
    fixed field. A builder who copies the starter and adds `data-el-fixed` gets the warning the API
    describes. This page gives `body` no background.
26. **missed in the docs, then found: `data-el-at` with `data-el-at-target="html"`** (API 3.3) can
    toggle a class on `<html>` at a scene's progress point. I wrote the same thing in JS with
    `onProgress` (`has-night`, `has-sun`) before I noticed it. Not the docs' fault (it is in the
    table at the top), but a pointer from the carrier hand-off problem (item 15) to waypoints
    would have found it sooner.

## Results recorded during the build

See `VERIFY.md` for the final `check.py all` output. Short form:

- The first lint failed on missing favicons (my error; the lint message was clear).
- Film 1 showed two lamps on screen at both handovers and the dusk lamp over the night panels.
  Fixed by merging hero and dusk into one pinned scene and docking the lamp (item 15).
- Film 2 showed the hypnogram not spanning the track (an absolutely positioned SVG with `left`
  and `right` does not stretch; it needs a width) and a dash-draw that looked like a moving window
  under `vector-effect: non-scaling-stroke`. Fixed with an explicit width and a `clip-path` reveal.
- Film 3 showed the awake headline revealed behind the flood (item 9). Fixed with `"0.5 above"`.
- Film 4 run of `check.py all` exited 1 only on `live.phone-text` (item 23); all other live checks
  passed (intro, pointer, states, pinned, horizontal axis, both reduced checks, overflow, taps,
  no-JS, console, requests), with the pacing WARN of item 24.
- Film 5, the final `check.py all`: exit 0, 33 passed, 1 WARN (pacing, median 7 fps). The dark
  film (own script, item 3) showed every scene legible in dark mode. The rubric scored 20 of 24
  (self-scored); the creativity pass gave 7 of 10, under the gate's 8, and neither audit was
  independent (item 4).

## Round 2 (rework after the creativity audit, 6 of 10)

The audit's central finding was right and is general: the product emits light, and round 1 showed
that light as theme cross-fades and a `dawn` flood next to the lamp, so the page changed colour
*beside* the product instead of *because of* it. The rework drops engine themes and the flood
entirely and makes the lamp the only light source. What that taught about the kit:

1. **A light-source primitive is the missing piece, and a custom field type is a good enough home
   for it.** `registerType('room', ...)` gave the fixed canvas, the pause, the deterministic
   stepping that `live.pointer` uses and the reduced-motion hook for free. The page computes one
   state per frame inside the type's `step()` (so the light, the lamp drawing and the ink all read
   the same frame) and draws only when the state changed. A kit version would take: a source
   position (or an element to follow), intensity, reach, kelvin, falloff table, ambient colour, and
   expose `lightAt(x, y)` for ink decisions. Asked by lumen; any product that emits (light, heat,
   sound) needs the same.
2. **Ink from the light, not from a theme.** Every `data-ink` text samples the light at three points
   of its box (same falloff table the canvas paints) and takes the ink with the better worst-case
   contrast. Text near the lamp stays dark while text far from it turns light, which is the
   performance the audit asked for. `live.text-contrast` cannot judge text over a canvas (it is
   "over art"), so this logic is the only guard: the kit should either ship it or let the check
   sample the canvas pixels under the text.
3. **Spots instead of docking maths.** Round 1 computed dock offsets by hand. Round 2 places an
   empty, CSS-sized box (a "spot") in each stage, per device in the stylesheet, and the one fixed
   lamp interpolates between spots along keyframe tracks built from `E.scenes.get(el).top/dist`.
   Phone layouts then cost only CSS. A `data-el-carrier` + `data-el-spot` pair in the engine would
   remove about 120 lines from the page.
4. **Keyframe tracks in document pixels across scenes.** `data-el-by="page"` covers one track over
   the whole page; a carrier needs stops anchored to scene progress (`#sunrise .62`) across
   several scenes with easings. The page builds them in JS on every resize; an attribute syntax
   such as `data-el-anim="#top .76: ... | #night 1: ..."` would make it declarative.
5. **A fixed carrier must leave the stage.** `.el-scene-on` sections are stacking contexts
   (`z-index: 1`), so a fixed element inside a stage is painted under later scenes. The lamp is
   moved to `body` at ready; worth one line in API.md under the page carrier.
6. **The still page needs the carrier more than once.** Under reduced motion one fixed lamp cannot
   follow; the page clones it (without its `<defs>`) into the still scenes' spots. A documented
   pattern would help.
7. **`data-el-wipe` exits left tiny remnants of character-split headings** (a few marks at the top
   left of desktop y 10800 in film 1). Replaced by a track on the wrapper (`opacity 0, y -50`) with
   the `.el-reduced` guard. Probably the soft edge of the mask over split characters; worth a test.
8. **Reveal ranges at a pinned scene's start leave the arrival empty.** `data-el-range="0 .16"` on a
   scene that scrolls in means its headline is hidden while the stage arrives (desktop y 14400 in
   film 1). Without a range the reveal plays on entry, which is what a scene after a scroll-in
   handover wants. A note in 03-scenes rule 2.
9. **`film.empty` thresholds and a dark room.** A page whose idea is darkness can still pass: the
   Off moment keeps the lamp's moonlit outline, the standby LED and the readout. The check pushed
   the design the right way.
10. **A fixed canvas with `pointer-events: none` is invisible to the contrast check.**
   `elementsFromPoint` skips it, so the check measured dark ink in the pale morning against the
   page's black `--el-bg` (1.09:1). The honest fix here: the page script sets the root background
   to the mean light under the visible words on every ink pass, which also gives the right colour
   on overscroll and before the canvas redraws after a resize. A kit note worth adding to
   05-craft: a full-page field should keep the root colour in step with what it paints.
11. **Captions in a phone strip must be readable for longer than the check's step.** With a
   ratio of 1.25 a 312 px caption on a 112 vw panel was whole for about 60 px of scroll; the
   check (half-viewport stops) never saw it whole, and neither does a thumb. Parking the caption at
   the margin while its panel passes (a few lines of page JS, `translate3d` only) gives each hour
   a screen of scroll. A `data-el-hold` on panel children would make this an engine feature.
12. **Frame cost under software rendering.** The live pacing warning (median 9 fps) came from
   three layers repainting together: the lamp SVG (clip paths, filters), the night sleeper path
   and the canvas. Putting the canvas on its own layer and dropping the glass clip path and the
   blurred glow path roughly doubled the idle frame rate in the night; the scroll rate stays low
   on this machine, which has no GPU. Recorded as a warning, not hidden.

13. **Dark mode silently swaps the accent.** The engine's `:root[data-el-mode="dark"]` block sets
   its own mint `--el-accent`; a page that only defines tokens in `:root` gets a green CTA in dark
   mode. Lumen now defines its own dark block. The playbook (04-art) could say: every page that
   sets tokens sets them for both modes, and lint could flag a page that overrides `--el-accent`
   in `:root` but not in the dark block.
14. **The opening must change pixels in its first rendered frames.** On a loaded machine the
   screencast got four frames in the first second and then nothing for two seconds (one heavy
   frame when the lamp lit). An outline drawn on black changes 0.4 % of the screen, so the
   check failed although the intro played. Warming the room from the first frame (a faint pool
   while the line draws) made the opening read on any machine (14 to 24 %). Also: take
   `document.fonts.ready` at script parse time; asked again later it can wait on a second,
   later load cycle.

## Round 3 (after the creativity audit of round 2, score 7.0)

1. **A light faded over black is brown.** Round 2 painted the pool as one colour at falling alpha
   over a near-black room, so every sunrise colour passed through mud (4.7 lux was dark brown,
   18 to 49 lux khaki). The fix that worked: paint light as a ramp of named, saturated colours
   (core, middle, fringe) and let the fringe go redder instead of darker, and give the growing
   pool a second falloff with a plateau, so its edge is visible and travels. 04-art could carry
   both rules and a named sunrise (ember `#C2301A`, amber `#F08A2E`, white-gold), and a
   light-source primitive should take a ramp, not a colour.
2. **A pool that only reaches a text half-way makes its ink flip.** The hero copy stood where the
   light was at about 50 %: dark and light ink were within 3 % of each other, so the ink changed
   between frames. A wider reach (the copy sits in the bright part) plus hysteresis (change only
   when the other ink is 18 % better) cured it. Any light-reading ink in the kit needs hysteresis.
3. **An overlapped scene's own layers rise from the bottom.** With `data-el-overlap="1"` the
   night section scrolls up for one viewport before it pins, so its window and moon rose through
   the dusk readout. Counter-translating the section's fixed layers by the stage's offset
   (`max(0, top - scrollY)`), then fading them, keeps them in place. The engine could offer
   `data-el-overlap-layers="fade"` for elements that should not travel with the section.
4. **The opening could not be seen in the film.** `film --opening` returned one dark frame and
   twelve finished ones. A page parameter that freezes the intro at a given millisecond
   (`?lu-freeze=800`) gave deterministic frames at any step on this slow machine and showed the
   beats (outline, dark hold, burst, the light's edge crossing the headline). The kit could make
   this a convention (`?el-freeze=ms` read by the engine intro and by page intros).
5. **Words revealed by light, not by a fade.** Keeping the hero copy in dark ink during the
   opening, over a dark room, means the light's edge reveals each line as it arrives, with no
   opacity animation at all. Only an element that glows by itself (the orange button) needs to
   wait. A good playbook example of performing instead of animating.
6. **A drawn body beats a line for a sleeper.** A filled duvet landscape built from a few
   Gaussian hills over the strip's panel centres (head and pillow, shoulder, chest, hip, knees,
   feet), a moonlit contour and two dashed folds, breathing as one `scaleY` from the bottom
   (`transform-box: fill-box`), reads as a person at any scale; a polyline reads as a chart.
7. **The SVG outline draw breaks with `vector-effect: non-scaling-stroke`.** With `pathLength="1"`
   and a dash of 1, the non-scaling stroke made the dash pattern wrong (half the outline shown at
   t = 0, less later). Drop the vector effect and scale the stroke width instead.
8. **`preserveAspectRatio="none"` distorts drawn figures on a phone.** The morning bed became
   spikes at 390 px. Setting a narrower `viewBox` on the phone from page JS keeps the proportions.
9. **Magnetic strength is a share of the pointer's offset, not a distance.** A 300 px button at
   0.35 travelled over 50 px and rode over the line above it; 0.04 to 0.05 gives about 6 px. The
   API table could say "about strength x half the element's width, in px".
10. **The full check needs more than 600 s here.** `check.py all` stopped at the browser limit on
    a loaded machine; `--timeout 3200` was needed. The message says so, which helped.
