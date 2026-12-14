# Kit feedback from building `raiz`

Written by the builder of this example while following `ELEVATE.md` as a fresh agent, in
single-agent mode, on Chrome headless with software rendering. Ranked inside each part: the first
items cost the most time. Every engine claim has a reproduction; "observed" means seen in a film
frame and worked around, not isolated further.

## 1. Engine bugs and limitations

### 1.1 A custom field type named in `data-el-field` can silently become `flock` (high)

`elevate-fields.js` ends with `late()`: when it runs during `readyState === 'interactive'` (which
is when deferred scripts run) it schedules `setTimeout(late, 0)`. That task can run between two
deferred scripts, before the page script that calls `Elevate.fields.registerType('bunting', ...)`
has executed. The field is then built with an unknown type, warns once, and falls back to
`flock`. In this site it happened on the phone pass of `check.py film` (second load of the same
browser) and not on the desktop pass, so the phone film showed fish instead of bunting.

Reproduction:

```html
<head>
  <script src="engine/elevate.js"></script>
  <script src="engine/elevate-fields.js" defer></script>
  <script src="my-type.js" defer></script>   <!-- registerType('mine', ...) -->
</head>
<body><div data-el-field="mine" data-el-fixed></div></body>
```

Serve `my-type.js` with a 200 ms delay (or load the page twice in one browser): the field is a
school of fish. Workaround used here: no attribute; the type file calls
`Elevate.on('ready', () => Elevate.field(host, { type: 'bunting', fixed: true }))` after
registering. Fix in the engine: in `late()` and in the module registered with the core, defer an
unknown type until `DOMContentLoaded` (or retry once on `ready`) before falling back; and say in
API.md 10.8 that custom types must be registered before the engine boots.

### 1.2 A flooded element hides a fixed field for the rest of its stage (medium)

`.el-flooding.is-flooded { background-color: var(--el-bg) !important; }` keeps the grown element
opaque and on top of the viewport until its stage scrolls out (here a full viewport of scroll).
Anything fixed behind the content (a `data-el-fixed` field, which sits at `z-index: -1`) vanishes
at the very moment the new world should show it. In this site the bunting disappeared exactly when
the page turned into the local's light. Workaround in `css/raiz.css`:

```css
.puerta.el-flooding.is-flooded { background-color: transparent !important; }
.f14:has(.is-flooded) .f14-art { visibility: hidden; }   /* the façade behind the doorway */
```

The workaround covers only the end state. While the flood is still growing (`.el-flooding`
without `.is-flooded`), the element is opaque by design and covers the field too: desktop film
frame `desktop-023-y10350` is a full yellow screen with no bunting, one frame before the garland
comes back. That one is accepted here as the moment of the flood itself.

Suggested engine option: `data-el-flood-after="clear"`, which makes the flooded element
transparent and hides its siblings in the stage once the page theme has switched (the page
background is already the same colour, so nothing visible changes except what lies behind).

### 1.3 No way to change the world inside the horizontal scene (medium)

Themes switch only when a section crosses a horizontal line. Panels of a horizontal scene never
cross it, and there is no `Elevate.theme.set(name)` (only `define`, `addToken`, `current`, `get`).
The street walk here is a day passing (8:00 to 18:00) and the natural move was the page warming
panel by panel. Not possible without writing tokens on `:root` by hand, which the theme module
would then overwrite. Workaround: a sun disc driven by `data-el-anim` across the stage. Wanted:
`data-el-theme` on `.el-panel` (switch when the panel's centre crosses the viewport's centre), or
`Elevate.theme.blend(a, b, t)` for page scripts.

### 1.4 The custom field type API is not documented enough to use without the source (medium)

API.md 10.8 lists the host members in one line. To write `js/bunting.js` I had to read
`elevate-fields.js` (the `Field` constructor and `FP.*`, about lines 440 to 960) to learn:

- the 2D context is `host.ctx`; `host.begin(trail)` clears it, resets the transform and returns
  it; drawing is in device pixels, so a type must `ctx.setTransform(host.dpr, 0, 0, host.dpr, 0, 0)`;
- `host.w`, `host.h` are CSS pixels; `resize(w, h, first)` is called on every size change;
- `host.ptr` is in canvas space with `x y vx vy speed present act idle down`, and `act` (0..1,
  the "pointer memory") is what makes a still pointer stop acting;
- `host.c(role)` returns an `[r, g, b, a]` array (not a CSS string), after `host.role(name, spec,
  fallback)`; colours ease by themselves on `themechange`;
- `arrive()` is called once when the loop first runs (after the intro, at most 2.8 s), `burst()`
  on later `introend` events; `settle()` then `draw(true)` make the reduced-motion still frame;
- `step(dt)` and `draw()` run every frame while visible: a field never sleeps, so "nothing moves
  when nobody acts" is the type's own job.

Each of these deserves one line in API.md, plus a 30-line example type.

### 1.5 `data-el-reveal` and `data-el-anim` on the same heading (observed)

`<h2 data-el-reveal="chars" data-el-range=".04 .3" data-el-anim="0: opacity 1 | .6: opacity 1 | .7: opacity 0">`
inside a pinned scene: the heading never showed in the film (only its kicker did). Moving the
`data-el-anim` to a wrapper fixed it. Rule 4 of the cheat sheet says `data-el-anim` owns
`transform`; it should also say not to combine it with a scrubbed reveal on one element, or the
engine should warn.

### 1.6 `Elevate.instance(el, 'field')` is null for a field started from JS (medium)

API.md section 1 lists `Elevate.instance(el, 'field')` as the way to reach a field. It only knows
instances mounted from attributes (`elevate.js`, `instances` WeakMap filled in the module loop).
A field made with `Elevate.field(el, opts)`, which 1.1 forces on a custom type, is invisible to
it, with no warning. Here that meant the code that dims the garland over the form did nothing
for two films, silently. Reproduction, on any page with the fields module:

```js
Elevate.on('ready', () => {
  const el = document.querySelector('.sky');
  Elevate.field(el, { type: 'drift' });
  console.log(Elevate.instance(el, 'field'));   // null
  console.log(Elevate.field(el) === el.__elField); // true: the way that works
});
```

Workaround in `js/raiz.js`: `Elevate.field(el)` with no options returns the existing instance.
Fix: register JS-made fields in the same map, or document `Elevate.field(el)` as the lookup.

### 1.7 Things that worked better than expected

The odometer kept Spanish formats (`1.318`, `2,1`) without any option. `data-el-phone="pin"`
gives a real pinned walk on the phone and is the best phone translation of a street; it is
missing from the phone table in `03-scenes.md`, which offers only swipe and stack.

## 2. ELEVATE.md and the playbook: wrong, vague or contradictory

1. **Invented content.** ELEVATE.md ("Real content from the user; nothing invented") and
   `anti-patterns.md` ("Placeholder text, invented names and figures") forbid what a kit example
   or a demo must do. There is no rule for a showcase build. Here: every invented fact is listed
   in `BRIEF.md` with a note, and the footer says the association is invented. Add that rule.
2. **Copy the engine, or reference it?** Phase 4 says copy `engine/` and the fonts into the site.
   Examples inside the kit must reference `../../engine/`. Only the starter's HTML comment says so.
   Also, `check.py lint` counts every file in `fonts.css` in the page weight, so an example inside
   the kit either carries 1.5 MB of fonts it does not use or writes its own `fonts.css` (done
   here, `css/fonts.css` with eight `@font-face` blocks pointing to `../../../fonts/files/`).
3. **Overlap semantics are under-specified, and they collide with a fixed field.** Rule 2 says
   "pull a scene up under the previous one". What it means in practice:
   - the incoming section is painted under the outgoing stage, so after a flood (an opaque
     element filling the screen) the incoming content stays hidden: the first film had two empty
     yellow screens. The fix was `data-el-overlap="0.6 above"`; the handover table has no row for
     "flood scene into the after-world", which is the most common handover of all;
   - the starter makes the hero opaque so the next scene can slide under it; with a fixed field
     every section must stay transparent (an opaque section hides the field), and then two
     overlapped stages show through each other. Rule 2 should say: with a fixed field, the
     incoming stage must be empty for the length of the overlap;
   - the first spacer of an overlapped horizontal track has to be a full viewport wide
     (`100vw`) or the first panel is visible while the previous scene is still on screen; the
     starter uses `56vw`, the rule gives no number;
   - a themed section that is overlapped crosses the theme line earlier: with `data-el-theme` on
     the after-world, the page turned to the new colour before the flood had covered the screen.
     Removing the theme from that section (the flood already sets it) fixed it; say so in rule 4.
4. **Budgets and overlap.** "Total scroll 14 to 20 vh" and the pinned share do not say whether
   overlaps are subtracted. The storyboard format asks for a "Total" without saying either.
5. **Starter contradicts API.md**: it paints `body` (API rule 8 says never), starts its art on
   `DOMContentLoaded` instead of `Elevate.on('ready')` (API rule 7), reads `scene.mode !==
   'hpin'` (undocumented), and needs two toggle attributes, `data-el-mode-toggle` for the engine
   and `data-el-theme-toggle` because that is the one `check.py lint` looks for. One name, please.
6. **The single-agent protocol produces files the task list does not mention**
   (`concepts-A/B/C.md`, `VERIFY.md`); ELEVATE.md does not say where they live. Here they sit in
   the site folder, next to `STORYBOARD.md`.
7. **The strict CSP of `check.py` has `form-action 'none'`**, so a sign-up form cannot post (not
   even to `mailto:`) unless JavaScript handles it. 05-craft asks for written form states but never
   mentions that a form needs JS or a CSP change. Say it next to "Empty, error and success states".

## 3. The direction for sector 6 (nonprofit and associations)

Right: the mood (warm, plain, together), the two clichés, "gloss reads as waste", the visitor's
expectations (proof with numbers, next week, one tap to join), a civic deep colour for the world
where the numbers live, the gather intro. The counter of real impact is the right instinct; the
town hall reader needs it.

Wrong or weak:

- **Field `threads` contradicts `anti-patterns.md`**, which rejects "particles as plain dots and
  lines" and asks for "a skin from the subject". Dots joined by lines is exactly that, and it is
  what every association page built with the kit would get. The better advice, which produced the
  idea here, is in the method for unlisted sectors: "what moves there, and how?" For a Spanish
  neighbourhood the answer is the paper bunting over the street, which is also the pointer's
  answer (the hand is the wind).
- **Fraunces + Figtree** is also the default pairing, the plant pairing and the kitchen sink's.
  Give each sector a second pairing; here Newsreader + Hanken Grotesk read as the association's
  printed bulletin.
- **"Axis change: the year of activities"** is the seed also given in SPEC for this example and
  the obvious move. A place walked through (the street, the market, the corridor of a school) is
  stronger for a neighbourhood group: it is literally side by side, and time can pass along it.
- Add one line: "run the derive table even when the sector is listed; the local material culture
  (signs, shutters, tiles, bunting, the shape of the street) is where the idea is".

## 4. Workarounds in this site's code that should be engine features

| Workaround (file) | Feature it asks for |
|---|---|
| Field started from JS after `registerType` (`js/bunting.js`) | Safe custom types by attribute (1.1) |
| `Elevate.field(el)` as the lookup for that field (`js/raiz.js`) | `Elevate.instance` that sees JS-made fields (1.6) |
| `!important` override and hiding stage siblings after the flood (`css/raiz.css`) | `data-el-flood-after="clear"` (1.2) |
| Sun disc instead of a theme per panel (`index.html`, scene 2) | Theme per panel or a JS blend (1.3) |
| Drawings re-rendered at their box size on resize, with a ResizeObserver (`js/raiz.js`) | `Elevate.art.render(el, fn)` that redraws at the element's size, like the fields do |
| IntersectionObserver that lowers the field's alpha over the form and footer (`js/raiz.js`) | A waypoint form for fields: `data-el-at=".5" data-el-at-set="alpha: .4"` on a section |
| Text halo `text-shadow` in the page colour so headlines read over the field (`css/raiz.css`) | A documented "type over a field" rule in 05-craft (it only says "no text over a busy field without a ground") |
| The lot's rubble and beds driven per element from `onProgress` with `--t` (`js/raiz.js`) | A stagger form of `data-el-anim` for many children (`data-el-anim-stagger=".3"`) |

## 5. What I wished the kit had

- A worked custom field type (40 lines) in `engine/demo/`, since a custom skin or type is what
  makes a site its own and the docs push for it.
- A minimal probe script in `tools/` (load, scroll to y, screenshot, evaluate) for targeted checks
  between two full films: a film takes 5 to 6 minutes on this machine, and most iterations only
  need four frames. I wrote one on top of `check.py`'s `Browser` class.
- A section in 06-verify on how to look at 60 frames efficiently (contact sheets of six).

## 6. check.py

- See the results of the final `check.py all` run in `VERIFY.md`.
- **`live.pointer` measures only the middle of the canvas.** The two pointer spots are at half
  height and the sweeps at 30, 50 and 70 %. A field whose subject lives at the top of the
  viewport (bunting, a sky, a ceiling) fails even when it answers every pointer that reaches it:
  the first bunting swung and flashed under the hand but scored -0.5 levels near the pointer.
  Here the failure led to a better idea (the hand catches the garland and pulls it down, so it
  reaches anywhere on the screen), but the threshold text should say where it measures, and the
  check could put its spots where the canvas has ink.
- **`live.phone-taps` counts a checkbox inside a 44 px label.** The 18 px inputs sat inside
  labels 44 px tall, which are the real tap target. Enlarged to 24 px anyway; the check could
  exempt an input whose label is a large enough box.
- **Machine load decides the verdict on timing.** With other agents' checks running (load
  average 36 on 8 threads, 18 headless Chromes), one `all` run stopped with exit 3 after the
  default 600 s browser timeout in the middle of the film. The re-run used `--timeout 1800`. The
  pacing warning (median 5 fps) is that load, not the page: see `VERIFY.md`.
- The film's phone pass loads the page a second time in the same browser, so the intro never
  plays on the phone film (it is once per session). Not wrong, but the phone opening is never seen
  by anyone who only reads the film; a fresh profile for the phone pass would show it.

## Round 2 rework (after creative audit r1, 6.6/10)

- **A camera move through a door needs a primitive.** Built by hand: a held panel followed by a
  "gate" panel whose width is the hold length (`calc(hold * ratio * 100vh)`) and which carries
  `data-el-theme`. In `onProgress` the held panel's camera layer is counter-translated by
  `clamp(x - x0, 0, G)` (x = p * travel, x0 = trackLeft + panel.left), so the screen stays still
  while the track runs on. The theme flips when the gate's centre crosses the screen centre, at
  `q = 0.5 + W / (2G)`, so the push must cross the doorway just before that. A
  `data-el-hold="3"` on a panel (engine inserts the gate and exposes `q`) plus a
  `data-el-exit="push" data-el-door="x y w h"` would remove about 120 lines of example code.
- **The theme flip could be a parameter of the gate,** not the gate centre: authors want the
  flip at the moment the camera crosses a threshold, which is a fraction of the hold.
- **Keep-out for a field that hangs from the top:** the field reads `getBoundingClientRect` of the
  headings and copy every six frames and lowers its "ceiling", scaling the garland depth (0.3 to 1)
  instead of letting it overprint. A `data-el-keepout` attribute the engine collects for fields
  would save every field author from doing this.
- **Gestures by CSS `sin()` on `--pp`** (arm angles of paper figures driven by panel progress) are
  cheap and CSP-safe; worth one line in 05-craft as the default for figures in a horizontal act.
- **`impl.arrive` runs immediately when there is no `[data-el-intro]`;** a custom arrival is easy
  this way (classes `raiz-go` / `raiz-skip` with a CSS fail-safe), worth documenting as the path
  for an arrival performed by the field instead of an intro overlay.
- **`data-el-overlap` paints the new scene under the previous one;** that is exactly what a
  "street rises under the lot" handover needs, but the previous scene's art must fade before the
  overlap starts, or it sits on top of the new scene's text. A lint for content still opaque in
  the last 10 % of an overlapped scene would have caught it.
- **Page length creeps with every camera hold:** the first rebuild measured 26 viewports. A hold
  of 3 screens at ratio 1.7 costs 5 viewports; the budget table in 03-scenes could list the
  cost of a hold, so authors trade it against panel widths early.
- **A horizontal act on a phone at ratio 1.7 is a blur.** A 100 vw panel passes in 230 px of
  scroll, so a note under a façade is whole for about 30 px, and `live.text-edge` (stops every
  half viewport) flagged every note. The fix here: phone panels 210 vw and each note
  counter-translated so it holds for about a panel width, then swaps. Two kit gaps: a phone value
  for `data-el-ratio` (for example `data-el-ratio-phone="1"`), and a `data-el-hold` on a panel's
  child that keeps it on screen while its panel passes (the engine knows the panel offsets).
- **`live.phone-overflow` names the track, not the culprit.** The real cause here was an
  `<input>` with no `width` inside a rotated form card (2 px). Listing elements outside any
  horizontal track first would have saved four probe runs.
- **A custom arrival has two clocks.** Started on field start, the CSS headline hang had finished
  before `live.intro` began filming (0.5 %, FAIL). Delaying everything to `document.fonts.ready`
  passed the intro (34 %) but then the thrown strings were still swinging when `live.pointer`
  filmed the canvas alone (alone 4.8, FAIL). The split that passes both: the field's throw starts
  at once, the type's hang starts at `fonts.ready`. Worth a sentence in 05-craft.
- **A `:not()` pre-hide outranks the class that releases it.** The hero words were hidden by
  `html.el-js:not(.el-reduced):not(.raiz-skip) .w` with a 2.8 s fail-safe, and the hang rule
  `html.raiz-go:not(.el-reduced) .w` had one class less, so the hang never played: the fail-safe
  popped the text in and `live.intro` passed on that pop. Found only by logging
  `getComputedStyle(w).animationName` per frame. The opening film cannot show it under virtual
  time (CSS ran on the wall clock); `Animation.setPlaybackRate 0.08` over CDP did. A lint that
  flags an animation never applied to an element that a fail-safe reveals would catch it.
