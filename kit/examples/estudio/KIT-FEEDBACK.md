# Kit feedback from the `estudio` build (Marea Studio)

Written by the first real user of the kit, building this example in single-agent pass mode with
`ELEVATE.md`, the playbook and `engine/API.md`. The engine source was read only where the docs ran
out; each place is named below. Severity: **high** (wrong result or a check that lies), **medium**
(cost real time, or a fresh agent would get it wrong), **low** (polish).

## 1. Tool bugs (`tools/check.py`)

### 1.1 high: `live.axis` passes on a page with no horizontal scene

`live.axis` credited the flood of this page, not its horizontal reel: "div.water.el-flooding
[data-el-flood] moved 10786 px sideways (7.5 viewports)". A full-width strip that floods in place
(`data-el-flood-center="false"`) grows its box by a scale of about 16, and the check reads the
growing box as sideways travel. Negative control, run and confirmed (exit of the group: `live.axis`
PASS with no axis change on the page):

```html
<!-- neg.css: .strip { position: absolute; left: 0; right: 0; bottom: 0; height: 12vh; background: #0B3355; }
     [data-el-theme-def="deep"] { --el-bg: #0B3355; --el-ink: #F1F5EE; } .pad { min-height: 100vh; } -->
<section class="pad"><h1>No horizontal scene on this page</h1></section>
<section data-el-scene data-el-length="3"><div class="el-stage">
  <h2>Only a flood grows in place here.</h2>
  <div class="strip" data-el-flood="deep" data-el-flood-center="false" data-el-range=".3 .8"></div>
</div></section>
<section class="pad" data-el-theme="deep"><h2>The end</h2></section>
```

`check.py live <that page> --only scroll` printed: `PASS live.axis div.strip.el-flooding
[data-el-flood] moved 10666 px sideways (7.4 viewports) while the page scrolled, 7.94 px per
scrolled px`. Suggested fix: measure the translation of an element's centre (or the track's
`transform`), never the edges of its box, and ignore elements whose size changes; add this page to
`tools/tests/` as a negative control. A centred flood (the default) probably passes the same way.

### 1.2 medium: no way to film dark mode

`ELEVATE.md` "Done means" 1 and `06-verify.md` ask for light and dark to be looked at, and the
film only records the default (light) scheme. I wrote a 25-line probe that imports `check.py` and
emulates `prefers-color-scheme: dark` to look at dark frames. Wish: `check.py film --dark` (or
both schemes in one contact sheet).

### 1.3 low: `film --out` keeps stale frames

Frames from an older run in the same folder stay beside the new ones with the same name pattern
(`desktop-030-y13500.jpg` from another page next to my `desktop-030-y13345.jpg`). `film.html`
lists only the new ones, but anyone globbing the folder (as the playbook invites: "open every frame
in the film folder") mixes two sites. Wish: empty the frame files of the out folder first, or write
into a fresh sub-folder per run.

### 1.4 low: pacing on this machine

`live.pacing` warned on every run (median 6 fps, software rendering, a shared busy machine). The
warning text already says so; noted only because it can never be confirmed here.

## 2. Engine bugs and limitations (`engine/`)

### 2.1 high: a flood element that is `display: none` turns the whole page into the flood world

Under reduced motion I hid the water with `display: none` (it has no meaning as a still). The
page was then sea blue from the very top: hero, counter and reel all in the flood theme. Cause
(read in `elevate.js` `layoutTheme`): for a scene that is not pinned the flood's theme stop is
`docTop(fl.el) + fl.el.offsetHeight`, which is 0 for an element with no box, so the stop sits at
the top of the page. Repro: any page with a flood, `?el-reduced`, and `.flood { display: none }`
under `html.el-reduced`. Workaround in this site: `visibility: hidden` (css/marea.css, end).
Suggested fix: when the flood element has no box, use its scene's bottom (or skip the stop and
let the next `data-el-theme` section switch). Worth one line in API.md section 3.6 either way.

### 2.2 medium: a theme cannot be switched from inside a horizontal scene

The studio sector asks for "one theme per case" and the reel is where the cases are, but themes
switch on `[data-el-theme]` elements by their position in the document, and a pinned horizontal
panel has no position of its own. There is also no `Elevate.theme.set(name)` to drive it from
`onProgress`. Workaround (js/marea.js, section 4): empty `<i data-el-theme="salitre">` markers
appended to the tall horizontal section, each placed at the scroll offset where its panel crosses
the centre, then `Elevate.refresh()`, recomputed on resize and removed on the phone strip. It works
(the whole page, navigation included, takes each client's colours as its panel arrives) and it is
the strongest moment of the page, so it should be an engine feature: honour `data-el-theme` on an
`.el-panel` inside an `hpin` scene, switching when the panel's `--pc` crosses 0.

### 2.3 medium: `onProgress` runs before the engine writes the frame

`Elevate.scenes.onProgress(el, fn)` callbacks are called in `updateScene` before the anims,
floods and wipes of the same frame are written. Reading the flood's transform inside the callback
therefore lags by a frame, and after a jump in the scroll (a link, the film tool) the callback sees
the state from before the jump: my crest stayed at the bottom while the water had risen. I had to
copy the engine's flood maths (range, `inOut2`, the in-place scale factor) into js/marea.js.
Wish: call the callbacks after the writes, or expose the flood's progress (`--el-flood` is written on
the element, but after the callback) as an argument or a documented scene field.

### 2.4 medium: the flood has one shape

A flood is a box or a disc that scales. "The tide comes in" needed an edge that climbs from the
bottom. I got it with a full-width strip, `data-el-flood-center="false"` (it grows in place, so its
top edge rises), plus a separate SVG crest and a foam copy of the headline clipped at the
waterline, both positioned by my own copy of the flood maths. Wish: `data-el-flood-from="bottom"`
(and top, left, right): the flood as a moving edge, writing `--el-flood-edge` in px so a crest or a
clip can follow it in CSS alone.

### 2.5 medium: the `scene` object is undocumented

`Elevate.scenes.get(el)` returns an object whose fields the starter itself relies on
(`scene.mode !== 'hpin'` in `templates/starter/site.js`), but API.md never lists them. I needed
`mode` (`pin`, `hpin`, `swipe`, `static`...), and would have used `dist`, `top` and `travel` instead
of measuring the section myself. Wish: one table in API.md section 3.

### 2.6 low: no per-device switch for a wipe

The counter scene wipes its words out to the left because the reel slides in under it on desktop.
On a phone the reel is a static swipe strip, nothing overlaps, and the wipe leaves one empty screen.
I cancelled the mask and the anim opacity with `!important` rules under `html.el-phone`
(css/marea.css, phone block). Wish: `data-el-wipe-phone="none"`, or the engine skipping an exit wipe
when the next scene does not overlap.

### 2.7 low: `stream` sprites and web fonts

Sprites are rendered once to canvases; a sprite that draws text bakes the fallback font if the web
fonts are not loaded yet. Workaround: `stream.set({ sprites: A.sprites.slice() })` after
`document.fonts.ready`. Also undocumented: what `pal` holds in `sprites: [(ctx, w, h, i, pal) => {}]`,
and that a card's aspect comes from three built-in card sizes, not from the sprite.

### 2.8 low: `registerSkin` `variants`

API.md lists `variants` among the skin meta but not how a variant is chosen per agent. It works
as `i % variants` for `flock` (that is how the chips get five client colours); one sentence would
save the guess.

## 3. Docs that are wrong, vague or contradictory

| Where | Problem | Suggestion |
|---|---|---|
| `templates/starter/site.css` | Paints `body { background: var(--el-bg) }`, which API.md rule 8 and common mistake 19 forbid (a painted body hides fixed fields). This site has a fixed field; following the starter would have hidden it | Remove the body background from the starter |
| `templates/starter/site.js` | Uses `document.addEventListener('DOMContentLoaded', ...)`, while API.md rule 7 says page code goes in `Elevate.on('ready', ...)` | Use `Elevate.on('ready')` in the starter |
| `templates/starter/index.html` | The comment says "`data-el-theme-toggle` is the one check.py lint looks for"; `check.py` looks for `data-el-mode-toggle` (`THEME_TOGGLE`) | Fix the comment, drop `data-el-theme-toggle` |
| `01-direction.md` sector 3 and `fonts/pairings.css` `studio` | Three families (Bricolage, Instrument Serif italic, Figtree) against "Two families per site" in the same file and in 05-craft | Say once whether the italic accent counts as a family |
| `01-direction.md` sector 3 vs `03-scenes.md` budgets | "One theme per case (3 to 5)" against "Worlds 2 to 4, base included; each must last at least 2 vh". A studio with five cases breaks one or the other | State the exception for case worlds inside the horizontal scene (they last about a panel) |
| `02-concept.md` storyboard format | The Engine column wants attributes in phase 2, but `ELEVATE.md` says to read API.md in phase 4 | Read the API cheat sheet in phase 2 |
| `ELEVATE.md` protocol vs this task | The protocol's outputs include `concepts-A/B/C.md` and `VERIFY.md`; examples ship them, the example spec in SPEC section 5 names only `STORYBOARD.md` | Say which files an example must ship |
| `06-verify.md` gate 3 | Single agent: "use a fresh session for 7 and 8 if you can". A subagent-less builder cannot, and the rubric honesty rules cannot stop a builder grading its own film | Say plainly that a single agent's audits are provisional |
| `03-scenes.md` phone table | Says pinned scenes are kept on phones; nothing warns that an exit wipe meant for an overlap becomes an empty screen there (2.6) | One line |

## 4. What sector 3 (marketing or brand studio) got right and wrong

Right:
- "Every case owns a full colour world, so the page changes colour as the work changes": the best
  advice in the file. It is the moment the page is built around.
- "The work within five seconds" and the `stream` of the studio's own work as the arrival: the hero
  shows forty pieces of invented work before a word is read.
- The two cliches are the real ones.

Wrong or missing:
- The type row breaks the two-family rule (table above).
- It assumes the studio has photographs of its work. An invented or new studio has none; a line on
  drawing the work as flat poster art (what this example does) would help.
- The case-theme count contradicts the world budget (table above), and the engine cannot do it in
  the horizontal walk without the workaround in 2.2.
- `stream` as the main field leaves the pointer answer to `data-el-depth`, which is weak (the
  section says so). Two fields (a `stream` in the hero, a `flock` with a custom skin fixed behind
  the page) worked here; say that this is allowed and costs little.

## 5. Workarounds in this site's code that should be engine features

1. Theme markers for horizontal panels (js/marea.js section 4) -> 2.2.
2. A copy of the flood maths to place a crest and clip a foam headline (js/marea.js section 5) -> 2.3, 2.4.
3. `visibility: hidden` instead of `display: none` on the flood under reduced motion -> 2.1.
4. `!important` overrides of the wipe mask and anim opacity on phones -> 2.6.
5. Re-setting `stream` sprites after the fonts load -> 2.7.
6. A scroll listener that writes the tide level: a documented "page progress" custom property on
   `:root` (`--el-page-p`) would make a page-long carrier pure CSS.

## 6. What I wished the kit had

- A `--dark` film and a `probe` subcommand: scroll to y, evaluate an expression, save one frame.
  Half of my debugging was a script that imported `check.py` to do exactly that.
- A worked example of a custom skin with variants and of `stream` sprites that draw text.
- An honest note on cost: `check.py all` took about 10 minutes per run on this machine.

## 7. Outside the kit (the workflow brief)

The brief for this build listed "a brand studio `estudio`" among the parallel examples to differ
from, while naming `examples/estudio/` as this build's own folder. Read as a template slip; this
example differs from `selva`, `raiz`, `lumen` and the kitchen sink.

## Round 2: the rework after creativity audit r1 (score 6.4)

What changed, and what the kit could have made easier. Severity as above.

### R2.1 high: the curtain intro cannot carry the page's own carrier

The audit asked for the curtain to leave as the tide going out. The engine's curtain is two flat
panels with a fixed clock (`--el-curtain` moves from 0.2 s to 1.0 s, total 1.7 s). The rework keeps
`data-el-intro="curtain"` only for its semantics (pending class, skip on input, once per session,
`introend`, `?el-intro` for the film), hides its panels (`html.el-intro-curtain::before, ::after
{ content: none }`) and runs its own clock inside the 1.7 s window (`--ebb`, `--ebb2` in
`js/marea.js`), so the word holds 0.4 s before the water draws back. Wish: `data-el-intro="custom"`
that only gives the window and a `--el-intro-t` (0..1) variable, so any page can draw its own opening
object without fighting the panels. Without it every page with a carrier repeats this hack.

### R2.2 medium: the reel exit leaves the reel stage scrolling up behind the next pinned stage

With `data-el-overlap="1"` on the scene after a horizontal one, the next stage pins at the moment the
horizontal stage unpins, and the horizontal stage then scrolls up for one viewport behind it (both
transparent). Anything in the next stage's first 25 % of progress overprints the leaving panel (the
first build had "The same four people" over Viento's signpost). The fix here: the next scene's words
start at .24, and a waypoint (`data-el-at=".01 reel-gone"`) fades the panel's ground objects (dunes,
sign) whose straight bottom edge would otherwise float up. Worth one line in `03-scenes.md` rule 2:
"after a horizontal scene with overlap 1, the next scene's first (1 / pin length) of progress is the
horizontal stage leaving: keep it free of text".

### R2.3 medium: shared scratch folders between sibling agents

Several agents run `check.py film --out <scratchpad>/f1` at the same time. One of them wrote lumen's
frames into a folder this agent had just filmed estudio into, and the contact sheet showed the wrong
site. `06-verify.md` could say: name the `--out` folder after the example. A second effect of shared
machines: `Emulation.setVirtualTimePolicy timed out after 30 s` once while three other Chromes ran; the
same command passed on the re-run.

### R2.4 medium: `film --opening` frame 0 is already inside the intro

On this page `opening-desktop-00-t0000` showed the ebb half way and frame 1 (250 ms) showed it done:
the page's intro clock (wall clock, capped per frame) runs before the virtual-time capture starts.
An opening shorter than about 1.5 s of page time is barely seen by the film. Wish: pause virtual time
before navigation, or report the intro's own `t` on each frame.

### R2.5 low: patterns that worked and could be kit recipes

- A world panel: `.el-panel` with its theme class painting `background: var(--el-bg)`, `--el-gap: 0`,
  full stage height (`.el-track { height: 100%; align-items: stretch }`) and a 4vw SVG wave strip at
  its left edge (`left: -4vw`, fill `var(--el-bg)`, a foam stroke) so worlds meet at a shaped edge.
- A field that reads the boxes of the words (and of art that must stay clear) every few frames and
  pushes its agents out, fading any agent inside a box: a generic `keepOut` selector option on every
  field would make 04-art A4 one attribute.
- A fixed `deep` layer behind the content (`z-index: -1`) shown with
  `html[data-el-theme-now="sea"] .deep { opacity: 1 }`, plus `.water.is-flooded { background-color:
  transparent !important }`: the world after the flood gets depth without touching the flood.
- The tide level as a piecewise map of scene anchors (`E.scenes.get(el).top/dist`) rather than
  `--el-page-p`: the page progress is not linear in scenes, and the audit asked for set levels per
  scene (5 %, 10 %, 16 to 22 %). A `data-el-by="page"` track keyed by scene names would cover it.

### R2.6 high: phone horizontal walks cut every text (`live.text-edge`, 22 elements)

With 124 to 160vw panels on a 390 px phone, the copy sat on a panel that never stopped, so the
craft sampler (every half viewport) never saw a block whole. The fix that worked: phone panels of
250vw and the words held still on the screen while the panel moves (`translateX` of
`clamp(0, -panelLeft, panelW - W)` on the copy blocks, in an `onProgress` handler), so the art travels
and the text stays. That is a sticky-inside-a-panel; an engine attribute (`data-el-hold` on a panel
child) would give every phone walk readable text for free.

### R2.7 medium: the full gate exceeds the default 600 s browser timeout on this machine

`check.py all` stopped at "text 18/38" with the default timeout while two sibling gates ran; the same
page passed `live` with `--timeout 2800`. The message names the flag, which helped; the default
could scale with page height or the number of stops.
