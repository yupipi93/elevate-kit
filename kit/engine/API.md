# Elevate 2 engine API

The only reference you need for `elevate.js` + `elevate.css` (the core), `elevate-fields.js`
(living backgrounds and procedural art) and `elevate-panel.js` + `elevate-panel.css` (primitives for
data-heavy tools, section 15). Every attribute and function is here with its default and a
short example. Working pages for each capability live in `kit/engine/demo/` (start at `demo/index.html`;
`demo/kitchen-sink.html` chains everything).

## Cheat sheet (one page)

```html
<html lang="en">                                               <!-- add data-el-mode-lock="light" for one mode -->
<head>
  <link rel="stylesheet" href="engine/elevate.css">
  <script src="engine/elevate.js"></script>                   <!-- head, NO defer: adds el-js before paint -->
  <script src="engine/elevate-fields.js" defer></script>      <!-- optional, after the core, defer -->
  <script src="page.js" defer></script>                       <!-- your code: last, defer -->
</head>
```

```js
// page.js: every example in this file that calls Elevate from JS assumes this wrapper.
Elevate.on('ready', () => {          // sticky: runs even if ready already fired
  Elevate.field('.sky', { type: 'drift', preset: 'snow' });
  Elevate.scenes.onProgress('#walk', (p) => { /* ... */ });
});
```

| I want | Write |
|---|---|
| A pinned scene, progress `--p` 0..1 | `<section data-el-scene data-el-length="3"><div class="el-stage">...</div></section>` |
| A keyframe track inside it | `data-el-anim="0: y 40vh, opacity 0 \| .5 out3: y 0, opacity 1"` (+ `data-el-range=".2 .6"`) |
| Content that swaps while pinned | scene `data-el-steps="3"`, children `data-el-step="1"`, wrapper `data-el-stack` |
| A class at a progress point | `data-el-at=".4 is-lit"` or `data-el-at=".4" data-el-at-class="nav-dark" data-el-at-target="html"` |
| A soft mask wipe | `data-el-wipe="left out .78 .99"` |
| Axis change (sideways strip) | `<section data-el-scene="horizontal"><div class="el-track"><article class="el-panel">` |
| Slide a scene up over the last one | `data-el-overlap="1"` (add `above` to cover it) |
| Grow a shape into a new world | `<div data-el-flood="night" data-el-range=".25 .75">` inside a scene |
| Page colours change by section | `<section data-el-theme="night">` + CSS `[data-el-theme-def="night"] { --el-bg: ... }` |
| Page colours change inside a pin | a horizontal `.el-panel` with `data-el-theme`, or `<i data-el-theme="night" data-el-theme-at=".6">` in a stage |
| One carrier across the whole page | `var(--el-page-p)` in CSS, or `data-el-anim="..." data-el-by="page"` on a fixed element |
| An exit wipe that a phone must skip | `data-el-wipe="left out .78 .99" data-el-wipe-phone="none"` |
| Light/dark button | `<button data-el-mode-toggle></button>` |
| Reveal on entry | `data-el-reveal="fade\|clip\|mask\|scale\|blur\|lines\|words\|chars"`, `data-el-stagger="0.08"` |
| Text on a curve / ribbon | `data-el-curve="wave\|loop\|arc\|circle\|line" data-el-ribbon data-el-speed="50"` |
| Rolling number | `<span data-el-count>12,480</span>` |
| Velocity marquee | `data-el-marquee="60 reverse follow pause"` |
| Opening moment | hero `data-el-intro="gather\|curtain\|draw\|assemble"` |
| Pointer toys | `data-el-magnetic` `data-el-tilt` `data-el-cursor` `data-el-depth` `data-el-drift` `data-el-corners` |
| Scroll-scrubbed frames | `<img data-el-sequence="seq/f_{000}.webp" data-el-frames="120">` |
| Living background | `data-el-field="flock\|glyphs\|drift\|threads\|stream\|nebula\|light"` + `data-el-*` options |
| Procedural art | `data-el-art="tree\|branch\|leaf\|blob\|waves" data-el-grow="view\|scene\|0.5"`, `data-el-grain="0.06"` |
| Rows that land after a fetch | container `data-el-live` (or `<html data-el-profile="panel">`): set up on insert (section 15) |
| Page ground from data (state flood) | `<html data-el-theme-hold="failing">` or `Elevate.theme.hold('failing')` |
| Live number, flash, stale marker, bar, sparkline, keys | `elevate-panel.js`: `data-el-count="live"`, `data-el-flash`, `data-el-updated`, `data-el-bar`, `data-el-spark`, `data-el-key` |
| A live list that keeps the keyboard focus | `Elevate.panel.patch(list, html)` instead of `list.innerHTML = html` (section 15.4) |
| Debug overlay | `?el-debug` in the URL; `?el-reduced` forces reduced motion; `?el-intro` replays the intro |

JS in one breath: `Elevate.on('ready'|'introend'|'themechange'|..., fn)`, `Elevate.onFrame((ms, dt) => {})`,
`Elevate.scenes.onProgress(el, p => {})`, `Elevate.theme.setMode('dark')`, `Elevate.field(el, opts)`,
`Elevate.instance(el, 'field')`, `Elevate.art.svg(Elevate.art.tree({...}), {...})`, `Elevate.init(root)`.

Rules that prevent most bugs (details in "Common mistakes" at the end):
1. Core in `<head>` without `defer`; fields after it with `defer`.
2. Numbers go in `data-el-*`, never in `style=""`: the site runs under a strict CSP.
3. Colours come from the tokens `--el-bg --el-ink --el-muted --el-accent --el-accent-ink --el-surface --el-line`.
4. `data-el-anim` owns `transform`: put your own CSS transform on a wrapper.
5. No `overflow: hidden` on an ancestor of a stage (use `overflow: clip`).
6. Read the console: every authoring mistake prints one `[Elevate]` line that names the element and the fix.
7. Your own script goes last with `defer`, and its code inside `Elevate.on('ready', () => { ... })`. A plain
   `<script>` in `<head>` runs before `elevate-fields.js`, so `Elevate.field` and `Elevate.art` do not exist yet.
8. No background on `body`: `elevate.css` paints `html` with `var(--el-bg)`. A painted body hides fixed fields.

---

## 1. Wiring and global state

```html
<head>
  <link rel="stylesheet" href="engine/elevate.css">
  <script src="engine/elevate.js"></script>
  <script src="engine/elevate-fields.js" defer></script>
</head>
```

`elevate.js` adds `el-js` to `<html>` before first paint. Every hidden or moved state in `elevate.css`
depends on that class, so with JavaScript off the page shows everything. Everything works from `file://`
and under `script-src 'self'; style-src 'self'`: the engine writes styles through the CSSOM only.

Classes on `<html>`: `el-js` (at once), `el-ready` (after the first layout), `el-reduced`, `el-phone`,
`el-touch`, `el-slow` (frames got slow), `el-on-dark` (current background is dark), `el-intro-pending` /
`el-intro-playing` / `el-intro-done`. Attributes: `data-el-mode="light|dark"`, `data-el-theme-now="<name>"`.

URL switches: `?el-debug` (draws scene boundaries, waypoints, steps, theme stops, live progress; same as
`Elevate.debug(true)`), `?el-reduced`, `?el-intro`.

Forgiving values: `0.5`, `.5` and `50%` are the same progress; easings accept `out3`, `ease-out`,
`power2.out`, `easeOutCubic` (built in: `linear`, `in2..in5`, `out2..out5`, `inOut2..inOut5`, `inExpo outExpo inOutExpo`,
`inSine outSine inOutSine`, `outBack`, `outBackSoft`, `smooth`); times accept `0.08`, `80ms` and `80`.

## 2. Tokens and colour mode

Seven colour tokens live on `:root`; use them for every colour. The theme module interpolates them.

```css
:root { --el-bg: #faf5f2; --el-ink: #18190f; --el-muted: #6b6a5e; --el-accent: #ff9d00;
        --el-accent-ink: #18190f; --el-surface: #fff; --el-line: rgba(24,25,15,.14); }
:root[data-el-mode="dark"] { --el-bg: #18190f; --el-ink: #faf5f2; /* ... */ }
body { color: var(--el-ink); }   /* no background here: html already has it (rule 8) */
```

| Attribute / call | Meaning | Default |
|---|---|---|
| `<button data-el-mode-toggle>` | Flips light/dark, remembers it (`localStorage` key `el-mode`), sets `aria-pressed` and `aria-label`, inserts a sun/moon icon when empty; without JS it is hidden only when empty | follows the system until clicked |
| `data-el-mode-toggle="system"` (also `light`, `dark`) | Button that sets that mode; hidden without JS | |
| `data-el-mode-toggle="external"` | The page's own button with its own handler: the engine binds no click, adds no icon, never hides it, and only mirrors `aria-pressed` | |
| `<html data-el-mode-lock="light">` | Site with one mode only | none |
| `Elevate.theme.setMode('light'\|'dark'\|'system')` | Set the mode; colours fade over 0.45 s | |
| `Elevate.theme.toggle()`, `Elevate.theme.mode` | Flip; current choice | |

```html
<nav class="nav">
  <a href="#top">Vivero</a>
  <button data-el-mode-toggle></button>
  <button data-el-mode-toggle="system">Auto</button>
</nav>
```

Event `modechange`. Demo: `demo/theme.html`.

## 3. Scenes (pinned stages)

```html
<section data-el-scene data-el-length="3">
  <div class="el-stage">                                       <!-- optional: created if missing -->
    <h2 data-el-anim="0: y 40vh, opacity 0 | .5: y 0, opacity 1 | 1: scale 1.2">Hello</h2>
  </div>
</section>
```

| Attribute | On | Meaning | Default |
|---|---|---|---|
| `data-el-scene` | section | Pinned vertical scene; `="horizontal"` for an axis change | |
| `data-el-length` | scene | Total height in viewport heights, a plain number (`"3"`, not `"300vh"`); the pin lasts `length - 1` | `2` |
| `data-el-overlap` | scene | Pull the scene up under the previous one by N viewport heights; `"1 above"` slides over it | `0` |
| `data-el-smooth` | scene | Own lerp factor (`0.08` heavy, `0.3` light) or `off` | page lerp `0.145` per 60 Hz frame |
| `data-el-ease` | scene or child | Default easing of keyframe segments | `inOut2` |
| `data-el-steps` | scene | Number of named steps | none |
| `data-el-range` | child | `"a b"` (or `"a-b"`): remap scene progress for this element | `0 1` |

The scene gets `--p` (0..1, smoothed) and classes `is-active` (0 < p < 1) and `is-done`. Events
`scene:enter`, `scene:leave`. With reduced motion there is no pin and `--p` is `1`, the final state.
Scenes do not nest: a `data-el-scene` inside another scene's stage is not pinned (a warning says so).
The pinned stage is `overflow: clip`, sized to cover the visible viewport even when a phone's URL bar
retracts; give a scene its background on the section, not only on the stage.

When the viewport changes (a resize, a rotation that changes width and height, phone to desktop) every
scene is measured again and the page scrolls so the reader stays in the same scene at the same progress.
The place is kept continuously while scrolling, so it is the place from before the page reflowed. A
phone's URL bar showing or hiding is not a resize: it moves nothing.

```css
.hero-title { transform: scale(calc(0.8 + 0.2 * var(--p, 1))); }  /* always give var(--p, 1) a fallback */
```

JS: `Elevate.scenes.list`, `Elevate.scenes.get(el)`, `Elevate.scenes.progress(el)`,
`Elevate.scenes.onProgress(el, (p, scene) => {})` (returns an unsubscribe), `Elevate.refresh()` after a
layout change you made. `onProgress` and `at` called before the engine has built its scenes wait for it;
`get` returns `null` until then, so read it inside `Elevate.on('ready', ...)`. Demo: `demo/scenes.html`.

`onProgress` callbacks run after the engine has written the frame (keyframes, floods, wipes, `--p`), so a
callback reads the state of the same frame, also right after a jump in the scroll (a link, a reload).

The scene object (`Elevate.scenes.get(el)`, the second argument of `onProgress`) is read-only:

| Field | Meaning |
|---|---|
| `el`, `stage`, `track`, `panels` | The section, its stage, and for a horizontal scene its track and `[{ el, left, w }]` |
| `kind` | `pin` or `horizontal`, from the markup |
| `mode` | What it does now: `pin` (pinned vertical), `hpin` (pinned horizontal), `swipe` (native strip on a phone), `stack` (horizontal laid out vertically), `static` (reduced motion: no pin) |
| `p`, `active`, `step` | Smoothed progress 0..1, `0 < p < 1`, current step |
| `top`, `dist`, `height` | Document y where the pin starts, scroll distance of the pin (px), section height |
| `travel`, `ratio` | Horizontal only: track distance in px, and track px per scrolled px |

Test `scene.mode === 'hpin'` before measuring a horizontal track: on a phone it may be a swipe strip.

### 3.1 Keyframe tracks, `data-el-anim`

Stops separated by `|`, each `position [easing]: property value, property value`. Positions are scene
progress 0..1 (or `50%`). The easing after a position applies to the segment that arrives at that stop.

Properties: `x y z` (px default, or `% vw vh rem em`), `scale scaleX scaleY`, `rotate rotateX rotateY skewX
skewY` (deg default), `opacity`, `blur` (px), `brightness saturate grayscale`, `clip` (1 to 4 inset lengths),
`circle` (radius of a centred circle clip), `wipe` (writes `--wipe`), any `--custom-property`.
A property holds its last value after its last stop; a property that first appears at a later stop starts
from its resting value (x 0, scale 1, opacity 1) at the stop before.

```html
<img src="device.webp" alt="" data-el-anim="0: scale .8, rotate -6 | .6 out3: scale 1, rotate 0 | 1: y -20vh">
<p data-el-anim="0: opacity 0, blur 12 | .3: opacity 1, blur 0" data-el-range=".2 .6">20 to 60 %</p>
<div data-el-anim="0: --glow 0 | 1: --glow 1">CSS reads var(--glow)</div>
<!-- outside a scene: 0 when its top enters at the bottom, 1 when its bottom leaves at the top -->
<div data-el-anim="0: y 60 | 1: y -60">plain parallax</div>
<!-- the page's carrier: a fixed element driven by the progress of the whole page (0 top, 1 bottom) -->
<div class="waterline" data-el-anim="0: y 90vh | .55: y 40vh | 1: y 8vh" data-el-by="page"></div>
```

`data-el-by="page"` makes one element the page's carrier: its track runs on the page's own progress,
written as `--el-page-p` on `:root` (0..1), so a fixed object can rise, turn or change through the whole
story (a waterline, a sun, a thread) and CSS can read the same number (`calc(var(--el-page-p, 1) * ...)`).
It may sit inside a scene. Under reduced motion it rests in its CSS state; write that state as the end.

### 3.2 Steps

```html
<section data-el-scene data-el-length="4" data-el-steps="3">
  <div class="el-stage"><div data-el-stack>
    <p data-el-step="1">Speak</p><p data-el-step="2">Edit</p><p data-el-step="3 4">Send</p>
  </div></div>
</section>
```

The scene gets `--step` (1..N), `--step-p` (progress inside the step) and the class `is-step-N`. Children
with `data-el-step` (one or more numbers) get `is-active` while current. `data-el-stack` puts children in
one grid cell. While pinned, inactive steps are transparent and ignore the pointer, but stay in the tab
order: when keyboard focus lands in an inactive step, the page scrolls the scene to that step at once, so
the focused link is always on the active, visible step and Tab walks through every step in order. A link
to an element inside a step also scrolls to that step. When the scene is not pinned (reduced motion)
every step shows. Event `scene:step`. Demo: `demo/steps.html`.

### 3.3 Waypoints, `data-el-at`

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-at` | `"0.4"` or `"0.4 class-name"`: toggle at that progress, both directions | class `is-at` |
| `data-el-at-class` | Class to toggle | `is-at` |
| `data-el-at-target` | Selector of the element that gets the class (`html` for the nav) | the element itself |

```html
<i data-el-at="0.4" data-el-at-class="nav-dark" data-el-at-target="html"></i>
<div data-el-at=".7 is-lit">...</div>
<script src="page.js" defer></script>  <!-- page.js: Elevate.scenes.at('#story', 0.4, onFn, offFn); -->
```

Fires a bubbling DOM event `el:at` and the `at` event. Outside a scene the progress is the element's
passage through the viewport (0.5 = its centre at the viewport centre).

### 3.4 Mask wipe, `data-el-wipe`

GPU cost: a wipe changes a mask on every frame. On an element that covers an eighth of the screen or
more, `check.py` fails it (`live.filter-churn`, and `live.gpu-effects` when the element also moves or
spans over 1.5 screens). Keep wipes on headlines and small pieces; for a large exit use a `clip` track
(section 16).

`"direction [in|out] [a b]"`, direction `left right up down`. Driven by `--wipe` (1 shows all, 0 hides
all). Edge softness `--el-wipe-soft` (default `10%`). `data-el-wipe-phone="none"` keeps the element
whole on a phone: an exit wipe made for an overlap leaves an empty screen where nothing slides in (a
horizontal scene that is a swipe strip on the phone does not overlap). A wipe is the safe exit under
reduced motion (the final state is the element shown); an exit written as a `data-el-anim` track to
`opacity 0` hides the element in the still version, so guard it in CSS with `.el-scene-on`.

```html
<h2 data-el-wipe="left out .78 .99">wipes out to the left from 78 % to 99 % of the scene</h2>
<h2 data-el-wipe="up in .1 .3">wipes in upwards</h2>
<div data-el-wipe="right" data-el-anim="0: wipe 0 | .4: wipe 1">or drive it with a track</div>
```

### 3.5 Horizontal scene (axis change)

Vertical scroll moves a track sideways. The pin length comes from the track width, so `data-el-length`
is ignored (a warning says so).

| Attribute / variable | Meaning | Default |
|---|---|---|
| `data-el-scene="horizontal"` | The scene type | |
| `data-el-ratio` | Sideways px of track per px scrolled while pinned (overlap and the smoothing lag of the first frames do not change it; a measure over the whole section reads lower) | `1.5` |
| `data-el-phone` | Phones: `swipe` (native snap strip), `stack` (vertical), `pin` (a real pinned walk; use it when the strip is a place) | `swipe`, or `pin` when a panel has `data-el-theme` |
| `data-el-reduced` | Reduced motion: `stack` or `swipe` | `stack` |
| `data-el-by="panel"` | On a child: its keyframes follow its own panel's `--pp` | scene `--p` |
| `--el-panel-w`, `--el-gap`, `--el-track-pad` | Panel width, gap, side padding | `min(78vw, 64rem)` |
| `--el-panel-w-phone` | Panel width in the phone `swipe` strip only; `data-el-phone="pin"` reads `--el-panel-w` | |
| `data-el-theme` on an `.el-panel` | The page takes that theme when the panel's centre crosses the screen's centre (pinned only; in a `swipe` strip the scene's own theme rules) | |

Each `.el-panel` gets `--pp` (0 entering at the right, 1 leaving at the left) and `--pc` (-1..1, 0 centred).
A spacer panel (`aria-hidden="true"`) is an empty viewport while it crosses the screen: keep the lead
panel for the heading over the start of the strip, and hide spacers in a swipe strip
(`.el-swipe .spacer { display: none; }`) or the first swipe card is empty.

Keyboard and links work: when Tab moves focus into a panel, or a link (`#id`, also on page load) points
into one, the page scrolls to the progress where that panel is centred. The strip itself never scrolls.
A link to a scene pulled up by `data-el-overlap` lands where the previous scene has gone.

```html
<section data-el-scene="horizontal" data-el-ratio="1.5" data-el-overlap="1">
  <div class="el-track">
    <article class="el-panel wide"><h3 data-el-by="panel" data-el-anim="0: x 80 | .5: x 0">One</h3></article>
    <article class="el-panel narrow">Two</article>
  </div>
</section>
```

Demos: `demo/horizontal.html`, `demo/overlap.html`.

### 3.6 The flood, `data-el-flood`

An element inside a scene grows (and moves to the centre) until it covers the screen while its colour
turns into the target theme's `--el-bg`; on the frame it covers the screen the page switches to that
theme, so the switch is never seen. The moment is measured from the element's real shape (a disc
covers the corners later than its box), often before the end of `data-el-range`, so text that rises
over the finished flood is already in the new world's ink. To avoid an empty screen of pure colour,
let the next content arrive over the flood: pull the next section up under the scene's last screen
(`margin-top` negative, as the starter does) or put that content in the stage.

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-flood="<theme>"` | Target theme name | |
| `data-el-range` | Growth window in scene progress | `.25 .75` |
| `data-el-ease` | Growth easing | `inOut3` |
| `data-el-flood-center="false"` | Grow in place instead of moving to the centre | `true` |

It writes `--el-flood` (0..1), `--el-flood-bg` and the class `is-flooded`.

The flooding element's own style: give it a solid `background-color` (the engine overrides it with
`!important` during the flood and owns its `transform`); add softness with `filter: blur()` on it or a
glow on a sibling, never a gradient on the element itself. It scales to cover the viewport from its box
(a rounded or rotated shape still covers at the end: rotate it back to 0 inside the range). Hidden under
reduced motion: use `visibility: hidden`, or `display: none` (the world then starts where its scene ends).
The finished flood stays opaque over its stage until the stage scrolls away and hides a fixed field
behind it; for a world whose field must show, make it transparent once flooded:
`.my-flood.is-flooded { background-color: transparent !important; }` (the page is already that colour).
A flood that grows as a rising edge (a tide) is a full-width strip with `data-el-flood-center="false"`.

```html
<section data-el-scene data-el-length="3">
  <div class="el-stage"><div class="screen" data-el-flood="night" data-el-range=".2 .7">
    <p class="fades">opacity: calc(1 - var(--el-flood)) in CSS</p></div></div>
</section>
<section data-el-theme="night">...</section>
```

Demo: `demo/flood.html`.

## 4. Theme morph (world change)

As a themed section crosses the theme line, the tokens on `:root` blend in OKLab from the previous theme,
so the whole page, navigation included, changes colour. A theme lasts until the next themed section.

| Attribute / call | Meaning | Default |
|---|---|---|
| `data-el-theme="<name>"` | Section that switches the page to a theme; `base` = the `:root` colours | |
| `data-el-theme-at="p"` | With `data-el-theme`, on an element inside a pinned scene: switch at scene progress `p` | |
| `[data-el-theme-def="<name>"]` | CSS rule that defines a theme's tokens | |
| `<html data-el-theme-blend>` | Blend band in viewport heights | `0.35` |
| `<html data-el-theme-line>` | Where the switch happens (share of viewport height) | `0.5` |
| `Elevate.theme.define(name, { bg, ink, muted, accent, accentInk, surface, line })` | Define from JS | |
| `Elevate.theme.addToken('--brand')` | Morph an extra colour token too | |
| `Elevate.theme.current` / `.get(name)` | `{ name, tokens, rgb, dark }` | |
| `<html data-el-theme-hold="<name>">` / `Elevate.theme.hold(name)` | Hold the page in a theme chosen by data, not by the scroll (a tool's state flood); `hold(null)` or removing the attribute releases it; `Elevate.theme.held` reads it | none |
| `<html data-el-theme-fade>` / `hold(name, { duration })` | Seconds of the calm fade into a held theme; one step under reduced motion | `1.2` |

```css
[data-el-theme-def="night"],
html:not(.el-js) [data-el-theme="night"] { --el-bg: #18190f; --el-ink: #f5efe6; --el-accent: #ff9d00; }
html:not(.el-js) [data-el-theme] { background: var(--el-bg); color: var(--el-ink); }  /* no-JS look */
[data-el-mode="dark"] [data-el-theme-def="night"] { --el-bg: #0d0e08; }              /* per mode */
```

Text stays readable during a blend: `--el-bg`, `--el-accent` and `--el-surface` blend with the scroll, but
the text tokens never blend against their own background. Each one is paired with what it is read on:
`--el-ink` and `--el-muted` with `--el-bg`, `--el-accent-ink` (button labels) with `--el-accent`. Each
switches in about 0.2 s at the point where its blending background gives the old and the new colour the
same contrast, and through the whole blend (the switch and a colour-mode change included) it is held to
the contrast the theme gives it at both ends, at most 4.5:1, by moving toward black or white when needed.
The themes' own colours at rest are never altered. `--el-line` (rules, not text) follows the ink. With
reduced motion the theme switches in one step at the line.

Inside a pinned scene a section's position in the document means nothing, since the stage holds still.
Two ways to change world there: `data-el-theme` on a panel of a horizontal scene (it switches when the
panel's centre crosses the screen's centre: one world per case, a day that warms panel by panel), and an
empty marker `<i data-el-theme="floor" data-el-theme-at=".62"></i>` anywhere in a vertical stage. A
bare blend between a light and a dark world passes through grey: prefer a flood (the world arrives
behind an object) or a dark world reached by panels, and keep a bare blend for two worlds of similar
lightness. `Elevate.theme.addToken` and `define` go at the top level of a deferred page script, before
the engine reads the themes on `DOMContentLoaded`.

A held theme goes through the same contrast guard as the scroll blend, so the text stays readable
during the fade. The attribute and the call are the same switch (each mirrors the other), so a tool
can set the attribute from its own code without loading anything else. Event `statechange`
`{ name, previous }` on each hold or release.

Event `themechange` `{ name, tokens: {'--el-bg': 'rgb(...)'}, rgb: {'--el-bg': [r, g, b, a]}, dark }`,
at most once per frame. Demo: `demo/theme.html` (`theme.js` shows `define`).

## 5. Reveal

| Attribute / variable | Meaning | Default |
|---|---|---|
| `data-el-reveal` | `fade`, `clip`, `mask`, `scale`, `blur`, `lines`, `words`, `chars` | `fade` |
| `data-el-stagger` | On the element or an ancestor: seconds between elements entering together | `0.07` |
| `data-el-delay` | Extra delay in seconds | `0` |
| `data-el-range` | Inside a scene: scrub the reveal with the scroll instead of playing it | none |
| `--el-reveal-dur`, `--el-rise`, `--el-tilt-y`, `--el-tilt-x` | CSS tunables | `0.9s`, `28px`, `-10px`, `10deg` |

Each element reveals once, when it enters. Text kinds split safely: inline children stay, headings get
`aria-label`, other elements a visually hidden copy, pieces are `aria-hidden`. Elements in the intro hero
are shown by the intro; elements visible at load wait for `introend`. No JS shows everything; if the
engine fails a CSS failsafe shows everything (mask reveals included) after 3 s. `chars` splits by
grapheme, so an accented letter or a joined emoji stays one piece. The screen-reader copy of a split
paragraph (and of curved text and an odometer) is an empty `.el-sr` span whose sentence lives in
`data-el-text` and is shown as CSS generated content: screen readers read it, while `innerText`, copy
and find in page see the sentence once, in the visible pieces.

```html
<h2 data-el-reveal="chars">Per character, with a small 3D tilt</h2>
<p data-el-reveal="lines">Lines rise from behind their own edge.</p>
<div class="grid" data-el-stagger="0.08">
  <article data-el-reveal>...</article><article data-el-reveal="clip">...</article></div>
<h2 data-el-reveal="chars" data-el-range=".1 .4">Letters arrive with the scroll</h2>
```

JS: `Elevate.reveal.split(el, 'chars')` returns `{ words, chars, inners }`; `Elevate.reveal.show(el)`.
Demo: `demo/reveal.html`.

## 6. Text

### 6.1 Curved text and ribbon, `data-el-curve`

| Attribute / variable | Meaning | Default |
|---|---|---|
| `data-el-curve` | Preset `wave loop arc circle line`, `points: x,y x,y ...` (0..1 of the box), or a raw SVG path | |
| `data-el-viewbox` | viewBox for a raw path | box size |
| `data-el-ribbon` | Draw a band under the text; empty = auto width, or px | off |
| `data-el-speed` | px/s along the path, negative reverses, 0 still | `40` |
| `data-el-boost` | Scroll velocity boost | `2` |
| `data-el-gap` | Separator between repeats | ` • ` |
| `--el-curve-aspect`, `--el-ribbon`, `--el-ribbon-ink` | Box aspect, ribbon colour, ribbon text | `3`, ink, bg |

```html
<div data-el-curve="loop" data-el-ribbon data-el-speed="50">Words that flow along a ribbon</div>
<div data-el-curve="wave" data-el-speed="-30">Reverse, no ribbon</div>
<div data-el-curve="points: 0,.6 .3,.1 .7,.9 1,.3">Through your own points</div>
<div data-el-curve="M0 51 C17 143 62 300 399 360" data-el-viewbox="0 0 1048 594">Raw path</div>
```

JS: `Elevate.text.curve(el, { path, speed, ribbon })` returns `{ setText(s) }`; `Elevate.text.path(spec, w, h)` gives the SVG path.

### 6.2 Odometer, `data-el-count`

The text is the final number; it rolls from 0 when it enters the viewport and keeps the format.

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-count` | Empty, or a target number different from the text | text |
| `data-el-duration` | Seconds | `1.8` |

```html
<span data-el-count>12,480</span>
<span data-el-count data-el-duration="2.4">98.6%</span>
<script src="page.js" defer></script>  <!-- Elevate.text.odometer(el, 13021) rolls to a new value -->
```

A new value that arrives while the number is still rolling carries on from where each digit is (no
restart from zero), and a value that falls rolls down. `Elevate.text.odometer(el, value, { duration,
instant })`: `instant: true` sets the value with no roll. For a number that a tool updates, use
`data-el-count="live"` from `elevate-panel.js` (section 15): it never counts up from zero.

Each digit column takes the width of its settled digit, so proportional figures (a narrow `1`) leave no
gap; the rolling digits are centred over it. Tabular figures (`font-variant-numeric: tabular-nums`) still
read best for numbers that align in a column.

### 6.3 Velocity marquee, `data-el-marquee`

`"speed [reverse] [follow] [pause]"`: px/s, reverse direction, direction follows the scroll, slows to a
stop on hover. `data-el-boost` scroll boost (default `4`). Copies are `aria-hidden` and `inert`.

```html
<div data-el-marquee="60"><span>Seeds</span><span>Saplings</span><span>Old oaks</span></div>
<div data-el-marquee="40 reverse follow pause" data-el-boost="6">
  <span>Water</span><span>Prune</span></div>
```

JS: `Elevate.text.marquee(el, opts)`, `Elevate.text.split(el, kind)`. Demo: `demo/reveal.html`.

## 7. Intro (opening moment)

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-intro` | `gather`, `curtain`, `draw`, `assemble` on the hero | |
| `data-el-intro-label` | Word shown on the `curtain` panels | none |
| `data-el-intro-text` | On a child: the headline used by `assemble` / `gather` | first heading |
| `data-el-piece` | On children: what `gather` moves | the hero's children, or its words if few |
| `data-el-seed` | Changes the scatter | fixed |

- `gather`: pieces fly in from around and settle with a soft overshoot.
- `curtain`: panels in `--el-ink` and `--el-accent` lift away; the hero settles from scale 1.07.
- `draw`: stroked inline SVG shapes draw themselves, then the text rises. Only shapes whose computed
  `stroke` is not `none` (or that carry `data-el-draw`) draw; shapes inside `<use>` never draw; fills fade
  in after the strokes (`--el-fill`); the intro element's non-SVG children rise. An intro may sit inside a
  pinned stage.
- `assemble`: the headline's letters come together in 3D from a scatter, with blur.

Order of arrival (playbook `03-scenes.md` rule 15): the stage (art, field) first, then the headline, then
the copy and the actions. Nothing static is visible at frame 0 except what the intro moves: hide the
copy and buttons while `html` has `el-intro-pending` or `el-intro-playing`, and let them rise with a
short transition when it gets `el-intro-done` (or give them a `data-el-reveal`), so they arrive after the
headline. `curtain`: its label is set at display scale (`--el-curtain-size`, default
`clamp(3.5rem, 13vw, 12rem)`; `--el-curtain-font` and `--el-curtain-weight` set the face: use the
display family). The curtain's exit is a flat bar; when the page has a carrier shape (a wave, a door),
prefer `gather` or `draw` with that shape as the arriving object.
Film the opening with `check.py film --opening` to see it in 250 ms steps.

Always burst then settle, at most 2.4 s of wall-clock time (a slow machine does not stretch it), once per
browser session (`sessionStorage` key `el-intro-seen`), skipped by any wheel, key, touch or click, never
played with reduced motion, when the page loads scrolled down, or when the URL's `#anchor` points
below the hero (then the once-per-session flag is not spent). Without JS the hero is simply there; if
JS fails, CSS shows it after 2.5 s.

```html
<section class="hero" data-el-intro="assemble" data-el-intro-label="Vivero">
  <h1>Trees that grow with you</h1><p>...</p><a class="btn" href="#shop">Shop</a>
</section>
<script src="page.js" defer></script>  <!-- Elevate.on('introend', d => { if (d.played) myField.burst(); }); -->
```

Events: `introstart { kind, duration }`, `introend { played, kind, skipped }`. `introend` fires once per
page load, with `played: false` when no intro ran, and is sticky: a listener added later still gets it.
JS: `Elevate.intro.skip()`, `.replay()`, `.done`, `.playing`. Demos: `demo/intro-*.html`.

## 8. Micro-interactions (pointer)

All are off on touch screens and with reduced motion, and they rest when the pointer rests.

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-magnetic` | Pull strength towards the pointer, 0..1.5; child `data-el-magnetic-inner` moves more | `0.35` |
| `data-el-tilt` | Max tilt in degrees; writes `--mx --my` (0..1) for a glare | `8` |
| `data-el-cursor` | Follower element, fixed for you; value = follow tightness; gets `is-active`, `is-hover`, `data-label` | `18` |
| `data-el-cursor-text` | On a target: word shown in the follower | none |
| `data-el-depth` | `"depth [range px]"` pointer parallax | `0.5 30` |
| `data-el-drift` | Scroll parallax factor, outside scenes only | `0.15` |
| `data-el-corners` | Max corner radius px; flattens as the element fills the screen (`--el-rt`, `--el-rb`) | `48` |

```html
<a class="btn" data-el-magnetic="0.35" href="#">Order <span data-el-magnetic-inner>now</span></a>
<article class="card" data-el-tilt="8">glare from --mx --my</article>
<div class="cursor-dot" data-el-cursor></div>
<img src="leaf.webp" alt="" data-el-depth="0.6 40">
<section class="sheet" data-el-corners="80">...</section>
```

JS: `Elevate.micro.magnetic(el, { strength })`, `.tilt(el, { max })`, `.cursor(el, { lag })`,
`.depth(el, { depth, range })`, `Elevate.corners(el, 80)`. Demo: `demo/micro.html`.

## 9. Media

### 9.1 Image sequence, `data-el-sequence`

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-sequence` | Pattern with `{000}`, `###` or `{i}` | |
| `data-el-frames` | Frame count | required |
| `data-el-range` | Scrub window | `0 1` |
| `data-el-sequence-phone` | Lighter set for phones (which also load every other frame) | same |

Frames go to a canvas (cover fit, DPR capped at 2). Every 4th frame loads first, the rest when idle and
only near the viewport. The `<img>` is the poster with reduced motion, data saver or no JS.

```html
<section data-el-scene data-el-length="3"><div class="el-stage">
  <img src="seq/f_000.webp" width="1600" height="900" alt="The device opening"
       data-el-sequence="seq/f_{000}.webp" data-el-frames="120" data-el-range="0 .9">
</div></section>
```

### 9.2 Lazy video and visibility

```html
<video data-el-lazy data-src="loop.mp4" muted loop playsinline autoplay poster="loop.jpg"></video>
<div data-el-lazy>gets el:visible / el:hidden events and is-loaded</div>
<script src="page.js" defer></script>  <!-- const off = Elevate.media.watch(el, visible => {}, '100px'); -->
```

Plays only while visible and the tab is visible; never autoplays with reduced motion.
The kit's deployed CSP (`default-src 'none'` with no `media-src`) blocks every video: the video keeps its
poster and the engine warns once with the fix. Either add `media-src 'self'` to the CSP header, or use an
image sequence (9.1), which `img-src 'self'` already allows.
JS: `Elevate.media.sequence(el, opts)`, `.lazy(el)`, `.watch(el, fn, margin)` (returns an unsubscribe).

## 10. Fields: living backgrounds (`elevate-fields.js`)

Attribute form: any element with `data-el-field="<type>"`, options as `data-el-*` (kebab case becomes
camel case: `data-el-max-speed="2"` is `maxSpeed: 2`). JS form: `Elevate.field(elOrSelector, options)`
returns the instance (the same one if the element already has a field; options then go through `set`).
`Elevate.instance(el, 'field')` returns it too.

```html
<section class="hero" data-el-field="flock" data-el-skin="leaf" data-el-count="50">
  <h1>Content stays in the HTML</h1>
</section>
<section class="comb"><h2>Made from JS</h2></section>
<script src="page.js" defer></script>
<!-- page.js, inside Elevate.on('ready', () => { ... }):
     const f = Elevate.field('.comb', { type: 'glyphs', glyph: 'arrow' }); f.set({ glyph: 'leaf' });
     Elevate.instance(document.querySelector('.hero'), 'field').set({ count: 70 });  -->
```

What the host does for every type:

| Behaviour | Detail |
|---|---|
| Canvas | A `div` host gets `canvas.el-field-canvas` as first child, absolute, `z-index:-1`; the host gets `isolation:isolate` (and `position:relative` if static). A `canvas` host is used as is. On a `data-el-scene` host the canvas goes into the `.el-stage`, so it pins with the stage. |
| Fixed | `data-el-fixed` (`fixed: true`): `position:fixed`, full viewport, `z-index:-1` (option `z`). Give `body` no background (`html` has it); a warning names a painted body. |
| Resolution | DPR capped at 2, canvas side capped at 4096 px. |
| Pause | Off screen (IntersectionObserver, 120 px margin) and hidden tab: no work at all. |
| Degrade | Frame time above 24 ms for 50 frames drops quality 25 % (never below 0.3); climbs back after 6 s under 13.5 ms. `degrade: false` turns it off. |
| Reduced motion | No loop; one settled static frame. Follows `Elevate.env.reduced` live. |
| Phones | Lower counts and lighter settings per type. |
| Colours | Tokens read on the host, re-read on `themechange` and eased over about 0.3 s. A colour option takes a token name (`accent`, `muted`, `accent-ink`...) or any CSS colour. |
| Scroll | Each type reacts to `Elevate.scroll.v`. |
| Intro | Types with a burst run it on `introend` only when an intro really played (`burst: false` opts out). `stream` arrives on its own without `[data-el-intro]`, and waits for `introend` (at most 2.8 s) when there is one. |
| Fade in | Canvas fades in over 0.9 s after its first frame (`fade: false`). |
| Seeded | `seed` makes the layout repeatable. |

Instance members:

| Member | Meaning |
|---|---|
| `canvas`, `el`, `type`, `o` | The canvas, the host, the type name, the live options |
| `set(options)` | Change options at runtime; `skin`/`glyph`/`preset` crossfade, colours ease |
| `reskin(skin)` | Same as `set({ skin })` |
| `burst()` | The type's burst now |
| `pause()`, `resume()` | Stop and restart the loop |
| `step(dt)` | One deterministic step of `dt` seconds plus a draw (tests: `pause()` first, then set `Elevate.pointer`) |
| `redraw()` | Draw once now |
| `stats()` | Small numbers per type, for tests |
| `running`, `q` | Loop active; quality 0.3..1 |
| `destroy()` | Remove listeners and the canvas the host created |

```js
const f = Elevate.fields.list()[0];
f.pause();
Elevate.pointer.x = 600; Elevate.pointer.y = 300; Elevate.pointer.active = true;
for (let i = 0; i < 120; i++) f.step(1 / 60);
console.log(f.stats());
```

`Elevate.fields`: `list()`, `types()`, `skins()`, `registerSkin`, `registerType`, `presets` (drift), `paths` (stream), `util`.

Every type looks finished with no options. Numbers are CSS px at 1440 x 900; distances scale with
`u = clamp(min(w, h) / 900, 0.6, 1.4)`. Demos: `demo/field-<type>.html`.

### 10.1 `flock`: a school that follows the pointer

Boids on a spatial grid with an accent leader that wanders. Each fish aims at its own turning spot around
the pointer, so the school gathers and mills there; a still pointer lets it go back to calm schooling.

| Option | Default | Meaning |
|---|---|---|
| `count` | 70 (phone 40) | Agents; `maxCount` 250 caps drag spawning |
| `skin` | `fish` | Any skin (10.8) or an SVG path string |
| `size` | 18 (phone 16) | Agent length |
| `color`, `alpha` | `muted`, 0.85 | Agent colour |
| `leader`, `leaderColor`, `leaderScale` | true, `accent`, 1.2 | The coloured agent |
| `maxSpeed`, `maxForce` | 3, 0.05 | px per 1/60 s; steering force |
| `calm` | 0.55 | Share of `maxSpeed` while the pointer is away; full speed when it engages |
| `sepR`, `aliR`, `cohR` | 20, 40, 50 | Rule radii |
| `sepW`, `aliW`, `cohW` | 1.5, 1, 1 | Rule weights |
| `wander` | 1 | Leader noise steering |
| `mode` | `follow` | `follow`, `avoid`, `orbit`, `none` |
| `pointerRadius`, `pointerStrength`, `pointerMemory` | 560, 1, 1400 ms | Reach, weight, how long a still pointer pulls |
| `innerRadius`, `orbitRadius`, `avoidRadius` | 85, 170, 170 | Cloud size, orbit radius, avoid radius |
| `start` | `center` | `center` (a knot that spills out) or `random` |
| `spawn` | true (phone false) | Mouse drag adds agents |
| `edge` | `wrap` | `wrap` or `bounce` |
| `trail` | 0 | 0..0.98, fade instead of clear |
| `scroll` | 0.5 | Push against the scroll |

Burst: half the school pulled into a knot at the centre, then spilling out.

```html
<section data-el-field="flock" data-el-skin="bird" data-el-mode="orbit" data-el-calm="0.4">
  <h2>Birds circle the pointer</h2>
</section>
```

### 10.2 `glyphs`: iron filings combed by the pointer

A grid of marks on damped springs that align with the pointer's travel inside a lane cast ahead of it; the
accent flashes on contact and fades in 1 s. A still pointer moves nothing. At rest the whole grid is
drawn in `color` (default `line`), so a carpet of marks reads as a grid: for marks that appear only
where the pointer passes, set `data-el-color="transparent"` and a `data-el-hit-color`.

| Option | Default | Meaning |
|---|---|---|
| `glyph` | `line` | `line` (fast path) or any skin: `dot`, `arrow`, `char`, `leaf`, path string... |
| `chars`, `font`, `fontWeight` | `+` | For `glyph: 'char'`, cycled |
| `pitchX`, `pitchY` | 10, 14 (phone 11, 15) | Grid pitch at 900 px height |
| `len`, `width` | 8, 1 | Mark length and stroke |
| `restAngle` | 90 | Degrees; 90 vertical rain, 0 horizontal grass |
| `color`, `hitColor` | `line`, `accent` | Rest and flash colours |
| `radius`, `laneWidth`, `laneMax` | 60, 56, 3 (phone 1.5) | Pointer disc, lane half width, lane length |
| `turnAhead`, `staggerSpeed` | 0.75, 100 | Lane bending; front speed in pitches/s |
| `followHold`, `trail`, `hitRelease`, `hitAmount` | 0.5, 1, 1, 0.5 | Hold, decay, flash fade, width boost |
| `k`, `zeta`, `speedScale` | 40, 1.1, 0.55 | Spring, damping, physics clock |
| `minSpeed` | 20 | px/s below which the pointer has no heading |
| `alignOffset` | 0 | Degrees; 90 lays marks across the motion |
| `maxMarks` | 25000 | Pitch grows until the grid fits |
| `swoosh` | true | Frozen swoosh in the static frame |

Burst: an autopilot S sweep across the lower half.

```html
<section data-el-field="glyphs" data-el-glyph="arrow" data-el-rest-angle="0">
  <h2>Comb me</h2>
</section>
```

### 10.3 `drift`: slow particles with depth

| Option | Default | Meaning |
|---|---|---|
| `preset` | `pollen` | `pollen snow dust embers bubbles leaves petals seeds`; sets the options below unless given; `set({ preset })` switches live |
| `count` | 90 (phone x 0.55) | Particles |
| `skin`, `size`, `sizeVar` | `glow`, 11, 0.6 | Look and spread |
| `layers` | 3 | Depth layers (far = smaller, slower, fainter) |
| `speed`, `angle`, `wobble` | 12, -80, 1 | px/s, wind direction degrees, sway |
| `color`, `accentColor`, `accentShare` | `accent`, `muted`, 0.3 | Two colours, share of the second |
| `alpha` | 0.75 | Nearest-layer alpha |
| `wind`, `windRadius`, `drag` | 1, 220, 1.4 | Pointer wind strength, reach, settling |
| `scroll` | 1 | Scroll push |

Burst: a gust outwards from the centre.

```html
<div class="sky" data-el-field="drift" data-el-fixed data-el-preset="snow"></div>
<button data-demo-set="preset: embers">Embers</button>  <!-- demo.js calls f.set({ preset: 'embers' }) -->
```

### 10.4 `threads`: points joined when near

| Option | Default | Meaning |
|---|---|---|
| `count` | 80 (phone 36) | Nodes |
| `linkDist` | 160 (phone 120) | Link distance |
| `speed` | 9 | px/s wander |
| `nodeSize`, `hubShare` | 3, 0.1 | Dot size; share of larger hubs |
| `color`, `lineColor`, `pointerColor` | `muted`, `muted`, `accent` | Colours |
| `lineAlpha`, `lineWidth` | 0.55, 1 | Strongest link alpha, stroke |
| `pointerRadius`, `pull` | 230, 0.28 | Gather reach and strength |
| `scroll` | 0.5 | Scroll push |

Burst: every node starts at the centre and drifts home.

```html
<section data-el-field="threads" data-el-link-dist="200" data-el-count="60">
  <h2>A network</h2>
</section>
```

### 10.5 `stream`: sprites along a path, burst on arrival

Cards or sprites at equal arc-length spacing, rotated along the tangent, with an arrival rush, a scroll
boost, size attenuation toward the centre and a hollow centre that keeps the headline clear. Sources, in
order: images inside the host (a plain gallery without JS), `data-el-images`, `skin` sprites, `sprites`
draw functions; with none, quiet procedural cards from the tokens.

| Option | Default | Meaning |
|---|---|---|
| `count` | 60 (phone 40) | Slots on the path |
| `path` | `spiral` | `spiral ring wave arc`, or `fn(u) -> [x, y]` in unit space |
| `turns` | 8 (wave 1.5, ring 1) | Spiral turns or wave periods |
| `reach` | 1.12 | Spiral radius vs half diagonal |
| `spacing`, `spread`, `attenuation` | 1, 0.95, 0.35 | Path share filled; radial remap; shrink to centre |
| `speed` | 0.32 | Percent of path per second |
| `burst`, `burstMs`, `rampMs` | 24, 3200, 700 | Arrival rush; `burst: false` arrives calm |
| `scrollBoost` | 8 | Speed x (1 + v/1000 x 8) |
| `fadeIn`, `fadeOut` | 8, 8 | Percent of an open path at each end |
| `hollow`, `hollowSize`, `hollowInner`, `hollowOuter` | true, 0.45, 0.505, 0.9 | Radial mask |
| `size`, `radius`, `stroke`, `shadow` | 1, 20, `line`, 0.14 | Card scale, corner radius, hairline, shadow |
| `cameraSize`, `stageMin`, `phoneScale` | 2500, 2000, 0.62 | Card scale `max(stageMin, w) / cameraSize` |
| `rotate` | `tangent` | `tangent` or `none` |
| `crossfade`, `arrival` | 850, 1250 | ms for a set change; ms of arrival fade |

```html
<div data-el-field="stream"><img src="a.jpg" alt=""><img src="b.jpg" alt=""></div>
<div data-el-field="stream" data-el-images="a.jpg, b.jpg, c.jpg"></div>
<div data-el-field="stream" data-el-path="ring" data-el-skin="leaf,petal,seed"></div>
<script src="page.js" defer></script>
<!-- page.js, inside Elevate.on('ready', ...): Elevate.field('#hero', { type: 'stream', sprites: [(ctx, w, h, i, pal) => {}] }); -->
```

### 10.6 `nebula`: three soft gradients, very slow

Drawn at a quarter resolution and stepped at 4 fps. Leans toward the pointer; additive in dark themes.

| Option | Default | Meaning |
|---|---|---|
| `colors` | accent, accent turned 48 degrees, muted | Comma list of tokens or colours |
| `alpha` | 0.14 light, 0.22 dark | Peak alpha |
| `fps`, `period` | 4, 48 | Steps/s; seconds per cycle |
| `size`, `blobs` | 0.6, 3 | Radius vs longest side; count |
| `follow`, `scroll` | 0.04, 0.5 | Pointer lean; scroll speed-up |

```html
<section data-el-field="nebula" data-el-colors="accent, muted" data-el-alpha="0.2">
  <h2>Quiet colour</h2>
</section>
```

### 10.7 `light`: window light through blinds

Soft shadow bands through a soft window patch, swaying and tilting with the scroll; 0.35 resolution, 8 fps.

| Option | Default | Meaning |
|---|---|---|
| `bands`, `angle` | 9, -32 | Band count; degrees |
| `width`, `gap`, `softness` | 0.055, 0.075, 0.55 | Shares of the diagonal; edge softness |
| `color`, `alpha` | `ink`, 0.075 (dark 0.05) | Shadow colour and strength |
| `fps`, `period`, `sway` | 8, 26, 0.05 | Steps/s, sway cycle, sway radians |
| `tilt`, `scroll` | 0.06, 1 | Tilt per viewport scrolled |
| `glow` | true | The warm patch |

```html
<section data-el-field="light" data-el-grain="0.06">
  <h2>Morning in the greenhouse</h2>
</section>
```

### 10.8 Skins

A skin is `draw(ctx, size, variant, colour)`, centred at the origin and pointing to +x; drawn once into a
sprite cache and blitted. Built in: `fish`, `bird`, `leaf`, `seed`, `petal`, `note`, `spark` (additive),
`glow`, `dot`, `ring`, `line`, `arrow`, `char` (uses `chars`). Any skin option also takes an SVG path string
(`pathAngle` degrees to point it to +x, `pathStroke` to stroke instead of fill).

```js
Elevate.fields.registerSkin('kite', (ctx, s) => {
  ctx.beginPath(); ctx.moveTo(s / 2, 0); ctx.lineTo(0, -s / 4); ctx.lineTo(-s / 2, 0); ctx.lineTo(0, s / 4); ctx.fill();
}, { directional: true, variants: 1 });
Elevate.field('.hero', { type: 'flock', skin: 'kite' });
// meta: variants, fps, box, blend ('lighter'), directional, spin, round, upright
```

`variants` in the meta: agent `i` draws variant `i % variants` (five client colours on five chips).

When to register: a skin or type named in HTML (`data-el-skin="moth"`, `data-el-field="bunting"`) may be
registered by any page script that runs before `DOMContentLoaded` (top level of a deferred script):
a field whose type or skin is still unknown when the engine scans waits until every deferred script has
run, then is built (or falls back with a warning). Put `registerSkin` and `registerType` at the top level
of the deferred script, not inside `Elevate.on('ready')`, so the first frame already uses them.
`Elevate.instance(el, 'field')` finds every field, also one made with `Elevate.field(el, opts)`.

New types: `Elevate.fields.registerType(name, (host, options) => impl)`; `impl` has `resize(w, h, first)`,
`step(dt)`, `draw(force)` and optional `settle`, `burst`, `arrive`, `configure`, `quality`, `reskin`,
`stats`. What the host gives a type, in the order a type uses it:

| Member | What it is |
|---|---|
| `host.opt(defaults, phoneDefaults)` | Merges defaults, phone overrides and the user's `data-el-*` options; returns `o`. Call it first |
| `host.role(name, spec, fallback)`, `host.c(name)` | Declare a colour role from a token (`'ink'`, `'accent'`...); `c` returns `[r, g, b, a]`, eased on `themechange` |
| `host.w`, `host.h`, `host.dpr` | Canvas size in CSS px and the device pixel ratio; `resize(w, h, first)` runs on every size change |
| `host.begin(trail)` | Clears (or fades by `trail`) and returns the 2D context in device pixels: call `ctx.setTransform(host.dpr, 0, 0, host.dpr, 0, 0)` to draw in CSS px |
| `host.ptr` | Pointer in canvas px: `x y vx vy speed present down idle` and `act` (0..1, the pointer's memory: 0 means a still pointer, so act on it) |
| `host.scrollV`, `host.time`, `host.q` | Scroll speed, seconds alive, quality 0..1 (lower it with counts) |
| `host.useSkin`, `host.paint(x, y, angle, size, colour, alpha, i)` | Draw a skin sprite |
| `arrive()` / `burst()` | Once on the first frame after the intro (at most 2.8 s), then on later `introend` events |
| `settle()` then `draw(true)` | The reduced-motion still frame |

`step(dt)` and `draw()` run every frame while the canvas is visible: a field never sleeps, so "nothing
moves when nobody acts" is the type's own job. A worked type: `examples/raiz/js/bunting.js` (paper bunting
that the hand catches).

Keep text clear of a field: a field draws under the content, so a busy field under a headline makes it
unreadable. Give each type a keep-out: read the headings' boxes on `resize` (`h1`, `h2`, `.kicker`) and
skip or fade marks inside them, or keep the field's subject in a band away from the copy. A text halo in
the page colour (`text-shadow: 0 0 .4em var(--el-bg)`) is the fallback, not the design.

## 11. Procedural art, `Elevate.art`

Generators return a drawing: an array of `{ d, fill, stroke, width, alpha, t0, t1 }`. Colours may be
token names (they become `var(--el-*)` in SVG, so theme morphs recolour the art). `t0`/`t1` is the item's
growth window in 0..1.

| Function | Returns |
|---|---|
| `rng(seed)` | Seeded random `() -> [0,1)` with `.range(a, b)`, `.int(a, b)`, `.pick(arr)`, `.sign()` |
| `noise(seed)` | Smooth 1D noise `x -> [-1, 1]` |
| `blob({ x, y, r, points, wobble, seed })` | Closed organic path string |
| `leafPath(x, y, angleRad, length, breadth)` | Leaf outline path string |
| `leaf({ x, y, length, angle, breadth, color, veinColor, seed })` | Drawing: blade and veins |
| `branch({ x, y, length, angle, bend, leaves, leafSize, thickness, color, leafColor, seed })` | Drawing: a sprig; `leafSize` up to 1 is a share of `length` (0.2), above 1 px |
| `tree({ x, y, length, angle, depth, spread, shrink, thickness, leaves, leafSize, color, leafColor, seed })` | Drawing: recursive tree |
| `waves({ width, height, count, amp, freq, phase, strokeWidth, color, seed })` | Drawing: wave lines |
| `svg(drawing, { width, height, viewBox, into, grow, className })` | Inline `<svg class="el-art">`, aria-hidden |
| `grow(svg, g)` | Growth 0..1; strokes draw on, leaves scale in. Writes only what changed, fine per frame |
| `draw(ctx, drawing, { grow, tokens })` | Render into a 2D context |
| `render(el, name, options)` | Any generator straight into an element |
| `generators` | `{ blob, leaf, branch, tree, waves }` |
| `grain(opts)`, `grain.url(opts, cb)`, `grain.apply(el, opts)`, `grain.layer(el, opts)` | Grain tile (`size` 160, `alpha` 0.07, `seed`), its `data:` URL (returned, and passed to `cb`), `--el-grain` on an element, drawn overlay |

```js
Elevate.on('ready', () => {                       // page.js, loaded last with defer
  const into = document.querySelector('.tree');
  const svg = Elevate.art.svg(Elevate.art.tree({ x: 200, y: 395, length: 95, seed: 3 }),
    { width: 400, height: 400, into });
  Elevate.scenes.onProgress('#walk', (p) => Elevate.art.grow(svg, p));
});
```

Attribute forms (render nothing without JS, so put no content that matters in them):

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-art` | Generator name | `blob` |
| `data-el-grow` | `view` (crosses the viewport), `scene` (follows `--p`), or a number | grown |
| `data-el-seed`, `data-el-width`, `data-el-height`, `data-el-color` | Generator options | 400 x 400 |
| `data-el-grain` | A number sets `--el-grain` on the element; `layer` adds a fixed overlay | |

```html
<div data-el-art="tree" data-el-seed="2" data-el-grow="view" data-el-width="400" data-el-height="400"></div>
<div data-el-art="branch" data-el-grow="scene"></div>
<div data-el-art="blob" data-el-color="accent"></div>
<div class="paper" data-el-grain="0.06"></div>
<body data-el-grain="layer">
```

Reduced motion shows the grown state. A `view` or `scene` growth runs on the shared loop only while it is
catching up, then sleeps until the next scroll, resize or scene progress, so a grown tree costs nothing.
Demo: `demo/art.html`.

## 12. JavaScript API (shared contract)

```js
Elevate.version                          // '2.0.0'
Elevate.env                              // { reduced, phone, touch, dpr, saveData, slow, vw, vh }, live
Elevate.setReduced(true | false | null)  // manual override; null follows the system again
Elevate.onFrame((timeMs, dt) => {})      // shared rAF; dt seconds, clamped to 0.05; returns unsubscribe
Elevate.pointer                          // { x, y, nx, ny, vx, vy, speed, active, down, lastMove, type }
Elevate.scroll                           // { y, smoothY, v, speed, dir, progress }
Elevate.util                             // clamp lerp invLerp damp smoothstep wrap ease getEase rng
                                         // parseNumberList docTop warn splitText parseColor mixColor cssColor watch
Elevate.register('name', (el, Elevate) => instance, { selector: '[data-x]' })
Elevate.init(root)                       // run every module on new content; Elevate.refresh() re-measures
Elevate.destroy(root)                    // drop every instance inside root (and any removed from the page);
                                         // scenes and split text left in the page go back to plain
Elevate.instance(el, 'name')             // what a module's init returned for el ('field' for fields)
Elevate.on(event, fn) / Elevate.off(event, fn) / Elevate.emit(event, detail)
Elevate.debug(true | false)
```

- The loop runs only while something moves and pauses while the tab is hidden. `onFrame` subscribers must
  unsubscribe when they have nothing to draw, or the loop never sleeps.
- Each frame: internal reads (scroll, pointer, a few rects), then writes, then `onFrame` callbacks. Scene
  positions are measured on resize only; per frame the engine writes only `transform`, `opacity`, `filter`,
  `clip-path` and custom properties, and only when a value changed.
- `pointer.v*` px/s smoothed over about 0.08 s; `active` false until the first move. `scroll.v` px/s through
  two filters (attack 0.022 s, release 0.227 s); `scroll.smoothY` is the lerped position all scenes follow.
- `env.slow` turns true once (event `degrade`) when the average frame rate stays under 40 fps.
- Content that comes and goes (client-side routing, a modal): call `Elevate.destroy(oldRoot)` before you
  remove it, then `Elevate.init(newRoot)` after you insert the new content. `destroy` stops the scenes,
  reveals, text effects, pointer toys and fields inside `oldRoot` (event `destroy`); with no argument it
  drops only what is no longer in the document.
- To take an effect off an element that stays: remove its `data-el-*` attribute, then
  `Elevate.destroy(el)`. A scene still in the page loses its pin, height, classes and `--p` and shows every
  step; split text gets its original nodes back (and any `aria-label` the split added is removed).
  `Elevate.destroy(el)` then `Elevate.init(el)` with the attribute kept sets the effect up again, once.

Events: `ready` (sticky), `introstart`, `introend` (sticky), `resize`, `reduced`, `themechange`,
`modechange`, `statechange`, `scene:enter`, `scene:leave`, `scene:step`, `at`, `degrade`, `destroy`. Each is also dispatched on
`document` as `el:<event>`.

## 13. Common mistakes

1. **Core loaded with `defer` or at the end of `<body>`.** The page flashes its final state, then hides and
   animates. Put `elevate.js` in `<head>` without `defer`.
2. **Fields loaded before the core, or without `defer`.** `elevate-fields.js` needs `window.Elevate`: load it
   after the core, with `defer`.
3. **Numbers in `style=""` or an inline `<script>`/`<style>`.** The CSP blocks them. Use `data-el-*`, CSS
   files, and external `.js` files.
4. **A CSS transform on an element with `data-el-anim`, `data-el-tilt` or `data-el-magnetic`.** The engine
   owns `transform` there; put yours on a wrapper.
5. **`overflow: hidden` on an ancestor of a stage.** `position: sticky` cannot pin. Use `overflow: clip`.
6. **`var(--p)` without a fallback.** Without JS or with reduced motion the value is missing; write
   `var(--p, 1)` so the final state shows.
7. **`data-el-length` on a horizontal scene.** Ignored; change `data-el-ratio` instead.
8. **`data-el-drift` inside a scene.** It fights the scene; use a `data-el-anim` track.
9. **`data-el-count` or `data-el-tilt` on a field host expecting an odometer or a tilt.** On a
   `[data-el-field]` element they are field options (agent count, tilt); wrap the number or card in its own
   element.
10. **Bursting a field on every `introend`.** It fires on every load with `played: false` when no intro ran.
    Check `d.played` (the built-in burst already does).
11. **A field on a scene section expected to cover the whole tall section.** The canvas goes into the
    `.el-stage`, so it is viewport sized and pinned. That is the intended look; put the field on an inner
    element for something else.
12. **Colours hard coded in a field or art.** They do not follow theme morphs or dark mode. Use token names
    (`accent`, `muted`, `ink`...).
13. **Expecting the intro on every reload.** It plays once per session. Use `?el-intro` while building.
14. **`onFrame` subscribers that never unsubscribe.** The loop never sleeps and the battery drains.
15. **`Elevate.field(el, opts)` called again to change options.** It returns the existing instance and
    applies `set`; that is fine, but `type` cannot change. `destroy()` first for another type.
16. **`data-el-art` holding real content.** Without JS nothing renders; put meaningful text elsewhere.
17. **Layout changed by your own JS without `Elevate.refresh()`.** Scene positions are measured on resize
    only, so pins start at the wrong place.
18. **A page script without `defer`, or calling the engine at the top level.** It runs before
    `elevate-fields.js` (`Elevate.field is not a function`) and before the scenes exist. Load it last with
    `defer` and wrap it in `Elevate.on('ready', () => { ... })`.
19. **A background on `body` with a `data-el-fixed` field.** The body paints over the fixed canvas.
    `elevate.css` already paints `html`; leave `body` transparent.
20. **`data-el-length="300vh"`, `data-el-steps="three"`, `data-el-ratio="fast"`.** Lengths are plain
    numbers of viewport heights and the others are numbers; each mistake prints a warning.
21. **A scene inside another scene.** The outer stage is one screen tall, so the inner one is not pinned;
    make them siblings.
22. **`data-el-reveal` and `data-el-anim` on one heading.** Both write the element's opacity and transform;
    the heading can stay hidden. Put the track on a wrapper and the reveal on the heading.
23. **`data-el-overlap` on the first scene after a plain hero.** The scene slides over the hero's copy and
    its call to action. Overlap is for a scene after a scene.
24. **An overlapped scene after a flood without `above`.** The incoming scene is painted under the
    outgoing stage, so the finished flood hides its headline: use `data-el-overlap="0.5 above"`.
25. **A themed section that is also overlapped.** It crosses the theme line early, so the page changes
    colour before the flood covers the screen. Let the flood set the theme and leave the section unthemed.
26. **Heavy SVG masks** (over about 50 KB) on tall layers. Painting them stalls software rendering and the
    film; rasterise them to WebP.

## 14. Testing

- Core: `python3 kit/engine/tests/core/run_core_tests.py` serves the engine with a strict CSP and drives
  headless Chrome: scenes, horizontal, steps, waypoints, wipe, flood and theme colours, reduced motion,
  JS off, phone, reveals, text, corners, sequence, colour mode, the four intros, authoring warnings,
  `file://`, contrast of every text token against its background across a theme blend, Tab and deep
  links through a strip, Tab through every step of a pinned scene, resize and rotation keeping the reader
  in place, the screen-reader copy counted once by `innerText`, early API calls, `destroy` (scenes and
  split text back to plain), the failsafe with a dead engine, a deep link not playing the intro.
- Fields: `python3 kit/engine/tests/fields/test_fields.py` (one headless Chrome, port 8212, served with
  exactly the deployed CSP, so `blob:` images and video are blocked as in production;
  `FIELDS_SHOTS=<dir>` keeps the screenshots). The pages load the real `elevate.js`, so they also test
  the contract: intro bursts, the stream waiting for a played intro, a field on a scene host, dark mode.
- Live content, add-on layer and panels: the same runner, `--only live,addon,panel,panelsize`. Rows
  inserted after boot in a live container are revealed (negative control: the same rows in a plain
  container stay hidden), a re-render does not replay, the stagger stops after six rows, the late-row
  failsafe with a dead engine, the panel profile, the state flood (calm fade, contrast, reduced
  motion), the tool's own ground winning, toggles with JS off, the page with `elevate.js` blocked, and
  every panel primitive; `panelsize` holds `elevate-panel.js` under 8 KB gzip (negative control: 9 KB of
  random bytes fails the same rule).
- Demos: `kit/engine/demo/`, one page per capability; `kitchen-sink.html` chains them;
  `panel.html` shows every panel primitive with seeded data, light and dark.

## 15. Panels: the engine as an add-on layer for tools

A dashboard or admin panel already works before the engine arrives: it fetches data and renders rows
after boot. The rule is "the tool works first, the engine adds".

### 15.1 The add-on contract

What the engine promises a working tool:

1. **Nothing hidden without the engine.** With `elevate.js` blocked, failing or switched off, no
   content, number or control is hidden: every hidden state is keyed on `html.el-js`, which only the
   script sets, and the only rule that hides anything without it covers the engine's own toggles (an
   empty `data-el-mode-toggle` it fills with its icon, and the `system`, `light` and `dark` buttons). A
   button with its own content keeps showing; mark it `data-el-mode-toggle="external"` when it has its
   own handler (the engine then binds no click and only mirrors `aria-pressed`).
2. **Nothing inserted late stays hidden.** Content inserted inside `data-el-live` (or anywhere under
   `<html data-el-profile="panel">`) is set up when it lands. If the script dies after it started, a
   CSS failsafe shows any reveal there 3 s after it landed.
3. **The tool's ground wins.** `elevate.css` paints `html` through `:where(html)` (zero specificity),
   so a tool's own `html { background: ... }` wins wherever its stylesheet sits. A tool with one look
   sets `<html data-el-mode-lock="light">`; a tool with its own theme system calls
   `Elevate.theme.setMode` from it.
4. **Never hide from your own CSS under `html.el-js`.** That class means "the engine runs", not "the
   tool's data is there". Hide script-only parts from a stylesheet inside `<noscript>`, or with the
   `hidden` attribute that your own script removes.
5. **The optional panel file adds, never takes away.** `elevate-panel.js` reads text and attributes
   the tool already writes; without it the numbers, bars' values and times stay plain text.

Load order for a tool:

```html
<html lang="en" data-el-profile="panel">
<head>
  <link rel="stylesheet" href="engine/elevate.css">
  <link rel="stylesheet" href="engine/elevate-panel.css">
  <link rel="stylesheet" href="app.css">                      <!-- the tool's own CSS, after -->
  <script src="engine/elevate.js"></script>
  <script src="engine/elevate-panel.js" defer></script>
  <script src="app.js" defer></script>
</head>
```

### 15.2 Live containers, `data-el-live`

| Attribute | Meaning | Default |
|---|---|---|
| `data-el-live` | Watch this container: elements added after boot are set up (reveals, counts, bars, every `data-el-*`), removed ones are let go, once per frame | off |
| `data-el-live="each"` | Every batch plays its reveals (a feed), not only the first | first batch only |
| `<html data-el-profile="panel">` | The whole body is a live container, and reveals arrive short | off |

Only the container's first batch (and anything within 0.4 s of it) plays its reveals: that is the
arrival. Later batches appear at once, so a table that re-renders on every poll never replays its
entrance. In a live container the stagger stops after six items (the whole arrival takes about 0.4 s),
reveals last 0.32 s and rise 6 px (`--el-reveal-dur`, `--el-rise` on the container). A container that
already holds reveals at boot has had its arrival. A new `data-el-live` container inserted outside any
other one still needs `Elevate.init(root)`.

```html
<tbody id="rows" data-el-live></tbody>
<script src="app.js" defer></script>  <!-- rows.innerHTML = ...: each new <tr data-el-reveal> is set up -->
```

### 15.3 State flood from data

The ground of the whole page carries the system's state: calm, watch, alarm. Define the worlds as
themes, then hold one from the data (section 4). Calm is the default; the change fades in 1.2 s, in one
step under reduced motion; the text keeps its contrast through the fade. Never the only signal: say
the state in words too.

```css
[data-el-theme-def="watch"]   { --el-bg: #f6efe0; --el-ink: #1d1a12; --el-accent: #9a6400; }
[data-el-theme-def="failing"] { --el-bg: #3d0f0c; --el-ink: #fbe9e4; --el-accent: #ffb199; }
```

```js
document.documentElement.setAttribute('data-el-theme-hold', failing ? 'failing' : 'calm');  // or
Elevate.theme.hold(failing ? 'failing' : null);                                             // null = base
```

### 15.4 Panel primitives, `elevate-panel.js` + `elevate-panel.css`

Optional, about 6 KB gzip (a test holds it under 8 KB), after the core with `defer`. Everything below
also works on content that lands later inside a live container.

| Attribute / class | Meaning | Default |
|---|---|---|
| `data-el-count="live"` | A number the tool updates: write its text as usual (`el.textContent = '1,300'`) or call `Elevate.panel.set(el, v)`. The first value shows as written; each change rolls from the current digits (down when it falls); `data-el-value` keeps the plain number (`1300`) for tests and copy | roll `0.6` s (`data-el-duration`) |
| `data-el-flash` | On a text change, adds `el-up`, `el-down` (a number moved) or `el-changed` for 1.2 s (`data-el-flash="2s"`); at most 8 flashes a second on the page (`Elevate.panel.flashLimit`); a still tint under reduced motion | `1.2s` |
| `data-el-updated="<ISO time or epoch ms>"` | Freshness of a source. Sets `data-el-age="fresh\|aging\|stale\|unknown"` (aging from half the limit) and `--el-age` 0..1; fills `[data-el-ago]` ("3 min ago", with the full time as `title`), `[data-el-at]` (the last good time) and shows `[data-el-stale-chip]` only when stale | |
| `data-el-stale-after` | Limit for stale: `90s`, `2m`, `1h`, or seconds | `120` s |
| `.el-table` | Dense table: sticky header on an opaque ground (`--el-sticky-top`), tabular numerals, 1 px dividers, hover, `aria-selected`, focus ring, `scroll-margin` | rows 40 px |
| `.el-table[data-el-density="compact\|relaxed"]` | Row height 32 or 48 px (`--el-row-h`) | regular |
| `data-el-num` | On a `th` or `td`: end aligned, tabular, no wrap | |
| `data-el-bar="0.62"` | In-cell bar behind the content: `0.62`, `62%` or `31/50`; becomes `--el-v`; `--el-bar-h: 3px` for a thin underline, `--el-bar-color` | full height |
| `data-el-spark="3,5,4,9,12"` | Sparkline (inline SVG): line, last point marked, `role="img"` and a label with first, last, low and high (`data-el-label` names it); `data-el-spark-fill` adds the area, `data-el-spark-range="0 100"` fixes the scale; a new value list of the same length slides in 0.3 s | |
| `.el-skeleton` | Placeholder that keeps the final size, a slow pulse (still under reduced motion); on a `tr`, every empty cell gets a bar (`--el-skeleton-w`) | |
| `data-el-key="/"` | Shortcut: the key focuses a field or clicks a button or link; sets `aria-keyshortcuts` | |

```html
<span id="src" data-el-updated="2026-12-16T10:02:00Z" data-el-stale-after="90s">
  as of <time data-el-ago></time>, last good <span data-el-at></span>
  <span data-el-stale-chip hidden>Stale</span></span>
<strong data-el-count="live" data-el-flash>1,240</strong>
<table class="el-table"><thead><tr><th scope="col">Machine</th><th scope="col" data-el-num>Cost (EUR)</th><th scope="col">7 days</th></tr></thead>
  <tbody data-el-live>
    <tr><td>runner-01</td><td data-el-num data-el-bar="0.62">41.20</td><td><span data-el-spark="3,5,4,9,12" data-el-label="Cost"></span></td></tr>
  </tbody></table>
<input type="search" data-el-key="/" aria-label="Filter"> <button type="button" data-el-key="r">Refresh</button>
```

```js
Elevate.panel.set('#total', '1,300');                  // same as writing textContent
Elevate.panel.touch('#src');                           // data-el-updated = now (after each good read)
Elevate.panel.spark('#trend', [4, 6, 5, 9]);           // or change data-el-spark
const off = Elevate.panel.keys({ '?': { run: openHelp, label: 'Help' }, Escape: closeDetail });
Elevate.panel.keys.list();                             // [{ key, label }] for a "?" help sheet
Elevate.panel.format.ago = (ms) => '...';              // words for another language; also .at(date)
```

**A live list keeps the keyboard focus with `Elevate.panel.patch(list, html)`.** A list rebuilt with
`innerHTML` on every packet throws away the button a keyboard user is on, and `live.keyboard-reach`
then fails with no hint why. `patch` takes the same HTML string and changes the list in place: a child
whose key (`data-key`, `data-id` or `id`) is still there keeps its element, and only the attributes,
words and nodes the new HTML changed are written; new keys are added, gone keys removed, the order
follows the new HTML. Children without a key match by tag and order (a "more" button at the end). The
engine's own `el-*` classes, `data-el-*` attributes and inline style on a kept element stay. When a
kept child's inner structure changes (another number of nodes), its content is replaced as before.

```js
Elevate.panel.patch('#alerts', alerts.map((a) =>
  `<li data-id="${a.id}"><p>${a.what}</p><button type="button" data-act="ack">Acknowledge</button></li>`).join(''));
```

**Start live timers inside the `ready` handler.** A poll, a clock or a simulated feed started at the top
of a script can render into a page that is not built yet (it showed only under the virtual time of
`check.py film --opening`). Start them in `Elevate.on('ready', () => { ... })`, which runs at once if
ready already fired.

Shortcuts never fire while typing in a field (except `Escape`) and ignore Ctrl, Alt and Meta
combinations. The stale timer runs at most every 5 s, only while something carries `data-el-updated`,
and pauses while the tab is hidden. Nothing here loops while the data is still.

Kept out on purpose (copy a recipe instead): a command palette, charts with axes, data grids (sort,
resize, virtual scroll), toasts, modals, fetch and polling.

Demo: `demo/panel.html` (seeded data, every primitive, light and dark, the state flood).

## 16. GPU cost: what the check tool rejects

`check.py live` walks the page and fails effects that a software renderer draws fine and a real graphics
card answers with flicker (`playbook/05-craft.md` rule C5). These engine features are the usual cause:

| Engine feature | Check that fails | When | Safe alternative |
|---|---|---|---|
| `data-el-wipe` (mask wipe) and a `wipe` track | `live.filter-churn` | the mask changes on 6 scroll steps in a row on an element of an eighth of the screen or more | keep wipes on headlines and small pieces; for a large element use a `clip` track or `data-el-reveal="clip"` (clip-path is not a mask) |
| `data-el-reveal="mask"` on a large block | `live.gpu-effects` | the element also moves (`data-el-anim`, `data-el-depth`, `will-change`), holds one that moves, or is over 1.5 screens | `clip` or `fade` reveal |
| `mix-blend-mode` (your CSS, often on a flood or a field) | `live.gpu-effects` | same as above | a plain semi-transparent layer, or a picture pre-coloured once per theme |
| `backdrop-filter` (glass bars) | `live.gpu-effects` | same as above | an opaque or semi-transparent surface colour; glass only on a small sticky bar that does not move |
| `blur`, `brightness`, `saturate`, `grayscale` in `data-el-anim` | `live.filter-churn` | the filter value changes on 6 scroll steps in a row, at any size | crossfade with an `opacity` track over a copy that has the fixed filter |
| An engine-moved element whose box spans over 2.5 screens | `live.gpu-layer-size` (warn) | | split it into pieces that each carry their own track |
| Heavy SVG masks (section 13, mistake 26) | `live.gpu-memory` | estimated texture memory over 256 MB at 2x | rasterise to WebP |

