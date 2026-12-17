# Elevate 2: specification

Elevate 1 was a prompt. Elevate 2 is a **kit**: an engine, a playbook, worked examples and
a check tool, downloaded by any coding agent from one short prompt, so that the agent can
build a website that performs like the reference sites for **any sector**.

## 1. What the owner asked for (his words, condensed)

- References, in order: **daylightcomputer.com** ("a masterpiece": the scroll changes the
  whole page, then turns from vertical to horizontal; good on phone), **cosmos.so** (the
  opening animation), **sakana.ai** and **abliteration.ai** (a background that follows the
  cursor), **wisprflow.ai** (the look of the whole page), **igloo.inc** (documented extreme,
  not the target).
- Rejected as "generic" or worse: tidy card layouts with nothing new, developer-world looks
  (monospace, ASCII, terminal, blueprint), giant-type lists, dense catalogues.
- "Not exactly those effects, but similar ones depending on what the site is": technology,
  marketing, selling plants and trees, something naturalist, a nonprofit association, any
  field. The agent must know the trend for that kind of site and make it as impressive as
  the best seen.
- A complete tool, not only a skill. A page with a short prompt that tells any agent what
  to download (zip or public files). Validated and tested.

Reading of the intent: the page must **perform**. Clear structure is necessary and never
sufficient. Every site built with the kit has (a) an opening moment, (b) a scroll story in
which the page transforms, including at least one change of axis or of world, (c) something
that answers the pointer, (d) art direction that belongs to its subject, and (e) all of it
fast, readable, and working on a phone and with reduced motion.

Research inputs: the maintainer's private notes on each reference site (not part of this repository).

## 2. The kit (what an agent downloads)

```
kit/
  ELEVATE.md              entry point: the protocol, under 200 lines, routes to the crew and the rest
  crew/
    README.md             the autonomous pipeline the one-line prompt starts, role by role
    00-intake.md          what to ask, what to read, which mode (modes.md)
    brief-extractor.md, creative-director.md, developer.md, reviewer.md,
    creativity-auditor.md, rework-developer.md   one brief per role
    tool.md               tool mode: what every stage changes for a dashboard or admin panel
    claude-code-workflow.js   the same pipeline as a Claude Code Workflow script
  playbook/
    01-direction.md       sector -> direction: mood, colour logic, type pairing, imagery
                          source, background skin, scroll story archetype, intro archetype
    02-concept.md         the one idea, the signature moment, the storyboard format
    03-scenes.md          scroll choreography grammar and pacing rules
    04-art.md             imagery without a photographer: the user's photos, free-licence
                          photos with credit, procedural SVG and canvas, duotone, grain
    05-craft.md           type, colour, spacing, copy, micro-interactions, details
    06-verify.md          the checks, the self-critique rubric, the audit briefs
    07-panels.md          tools people work in: archetypes, the hero instrument, the operator rubric;
                          the process is crew/tool.md
    07b-tool-patterns.md  tables, charts, live data, alerts, forms, panes, the phone, for tools
    anti-patterns.md      the generic look, named item by item
  engine/
    elevate.css           tokens, scene scaffolding, reveal states, fallbacks
    elevate.js            core: env, frame loop, scenes, theme morph, reveal, text, intro
    elevate-fields.js     living backgrounds on canvas and procedural art helpers
    API.md                every attribute and function, with a 5-line example each
    demo/                 one page per engine feature (kitchen-sink.html shows them all)
    tests/                the engine's own suites; kept in the repo, not shipped
  fonts/                  a small set of open-licence variable fonts (woff2) + pairings.css
  templates/starter/      the smallest page wired to the engine, ready to copy
  examples/               complete sites, one per sector, each a different direction, and
                          invernadero/, a panel (a glasshouse monitor) built in tool mode
  tools/check.py          lint + headless film + liveness metrics, Python stdlib only; films
                          go to ./.elevate-film, never inside the kit (tools/tests: its own
                          suite and fixtures, kept in the repo, not shipped)
  VERSION  LICENSE  CREDITS.md
```

Hard rules for everything in `kit/`:

- **Zero dependencies, no build step.** Classic scripts (no ES modules) so a page works
  from `file://` and from any static host. No CDN, no external request at runtime.
- **Content first.** With JavaScript off, every page shows all its content in a sane
  vertical layout. The engine only enhances. No scroll hijacking: native scroll always
  drives; smoothing is applied to the derived progress, never to the scroll position.
- **Guards built in, not optional:** `prefers-reduced-motion` (final states, no scrub, no
  canvas motion), phones (lower counts, horizontal scenes become native swipe or a vertical
  stack), hidden tab and off-screen pause, device pixel ratio capped at 2, automatic
  degrade when frames get slow.
- Only `transform`, `opacity`, `clip-path`, `filter` and CSS custom properties are animated
  per frame. No layout thrash: read rects once per frame, then write.
- **Strict CSP compatible.** The live site sends `script-src 'self'; style-src 'self'`.
  So no inline `<script>`, no `<style>` block, no `style=""` attribute in any HTML of the
  kit, the examples or the site. Styles set from JavaScript through the CSSOM
  (`el.style.setProperty`) are allowed and are how the engine works. Per-element numbers
  go in `data-*` attributes that the engine turns into custom properties.
- English in code and docs. No long dash character. No names of clients or internal hosts.

## 3. Engine contract

Namespace `window.Elevate`. `elevate.js` works alone; `elevate-fields.js` requires it.
Auto-initialises on `DOMContentLoaded` from attributes; everything also has a JS API.

**Core (`elevate.js`)**

- `Elevate.env`: `{ reduced, phone, touch, dpr, saveData }`, live.
- `Elevate.onFrame(fn)`: one shared `requestAnimationFrame` loop; `fn(t, dt)`.
- **Scenes.** `<section data-el-scene data-el-length="3">` becomes a tall section (length
  in viewport heights) with a sticky full-height stage inside. The engine writes smoothed
  progress to CSS as `--p` (0..1) on the scene, so simple effects are pure CSS
  (`transform: scale(calc(.8 + .2 * var(--p)))`). Children can declare keyframes:
  `data-el-anim="0: y 40vh, opacity 0 | .5: y 0, opacity 1 | 1: scale 1.2"` with
  `data-el-ease`. Named steps: `data-el-steps="3"` exposes `--step` and toggles
  `.is-step-N`, for content that swaps while pinned.
- **Axis change.** `data-el-scene="horizontal"` with a `.el-track` of `.el-panel`s: vertical
  scroll moves the track sideways; each panel receives its own `--pp`. On phones it
  becomes a native horizontal scroll-snap strip (configurable to a vertical stack).
- **World change.** `data-el-theme="name"` on any section: as sections cross the middle of
  the viewport the engine interpolates the colour tokens on `:root` (background, ink,
  accent, surface) so the whole page, navigation included, changes colour with the story.
  Themes are declared in CSS as `[data-el-theme-def="name"] { --el-bg: ...; }` or by JS.
- **Reveal.** `data-el-reveal` (fade-rise, clip, mask, scale) with stagger by `--i`; runs
  once; `data-el-reveal="lines|words|chars"` splits text safely (keeps it selectable and
  readable by screen readers).
- **Text.** `Elevate.text.curve(el, opts)` text along an SVG path, optionally moving;
  `Elevate.text.odometer(el, value)` rolling digits; marquee that follows scroll velocity.
- **Intro.** `data-el-intro="gather|curtain|draw|assemble"`: an opening sequence under
  2.5 s, once per session, skippable by any input, never blocking content or LCP.
- **Micro.** magnetic buttons, tilt cards, custom cursor follower, parallax by pointer.
- **Media.** lazy canvas and video start, image sequence scrubbing on scroll.

**Fields (`elevate-fields.js`)**: `<canvas data-el-field="flock" ...>` or
`Elevate.field(el, { type, skin, ... })`. One canvas, behind content, pointer-reactive.

- `flock`: boids that school and react to the pointer (follow, avoid, orbit). Skins are
  small draw functions: fish, birds, leaves, seeds, petals, paper notes, sparks, custom
  SVG path. This is the Sakana family.
- `glyphs`: a grid of marks (lines, dots, arrows, characters, tiny leaves) that rotate,
  scale and recolour along a flow field disturbed by the pointer, with decay. This is the
  abliteration family.
- `drift`: slow particles with depth (pollen, snow, dust, embers, bubbles) pushed by a
  pointer wind and by scroll velocity.
- `threads`: points joined by lines when near (networks, communities, constellations).
- `nebula`: three soft gradients drifting very slowly behind translucent surfaces, stepped
  at a low frame rate (from the panel study).
- Art helpers `Elevate.art.*`: seeded random, grain texture, organic blob paths, simple
  botanical generators (leaf, branch, tree that can grow by a 0..1 parameter), wave lines.

The research reports may add or correct parameters; where they disagree with this section
on a number, the research wins and this file is updated.

## 4. Check tool (`tools/check.py`)

Python 3.8+, standard library only (it carries its own minimal WebSocket client for the
Chrome DevTools Protocol). Finds Chrome or Chromium by itself; says clearly when absent.

- `check.py lint <dir>`: static rules, no browser. Examples: reduced-motion handling
  present, no external hosts, no animated layout properties in keyframes, images have
  dimensions and alt, one `h1`, a theme toggle, font files present, no long dash,
  page weight budget.
- `check.py film <url> --out <dir>`: screenshots along the scroll on desktop 1440x900 and
  phone 390x844, plus `film.html`, a contact sheet to look at.
- `check.py live <url>`: measured liveness. Number of distinct visual states along the
  scroll, presence of a pinned scene and of an axis change, pointer response of the
  background (canvas pixels before and after a pointer path), opening sequence detected,
  console errors, frame pacing during a scripted scroll, the same run with reduced motion
  emulated (content must be visible, nothing may move), phone overflow.
- `check.py all <dir|url>`: everything, exit code 0 only when all pass, JSON with `--json`.
- Panels: `--profile panel` (or `<html data-el-profile="panel">`) skips the story checks
  and runs panel checks (hover answer, keyboard reach and focus, dense numbers, theme, wide
  screens, DOM size, no-JS shell); `--state name=URL` films and judges each declared state;
  `film --steps steps.json` films a scripted path of hover, click and type; `--wait-for`,
  `--root`, `--map` and `--route` let it read a tool served by its own back end.
- Tests in `tools/tests/` with **negative controls**: a static page must fail `live`; a
  page with an external font must fail `lint`.

## 5. Examples (the proof, and the test bench)

Four complete one-page sites in `kit/examples/<name>/`, each a **different** direction so
an agent sees range, not a template. Each has: opening moment, at least four scenes of
which one changes axis, a theme morph, a living background with its own skin, a phone
layout, reduced-motion behaviour, light and dark. Each ships `STORYBOARD.md` (the concept
and scene table that produced it).

A fifth example, `invernadero` (a glasshouse monitor panel), shows tool mode
(`crew/tool.md`, `playbook/07-panels.md`, `playbook/07b-tool-patterns.md`): a hero
instrument, a floor plan, a drill, a table, seven states (full, calm, empty, loading,
frost, failing, stale), each its own picture, and its checks run with `--profile panel`.

| Name | Sector | Seed of the direction (the builder may beat it) |
|------|--------|--------------------------------------------------|
| `vivero` | A tree and plant nursery | Naturalist, warm paper and deep greens, a tree that grows with the scroll, leaves that school around the pointer, a horizontal walk through the species |
| `raiz` | A nonprofit neighbourhood association (in Spanish) | Human and warm, threads joining people, a counter of real impact, a horizontal year of activities |
| `lumen` | A technology product (a device or an app) | Product as hero that turns and opens with the scroll, glyph field, crisp light page that turns to night |
| `estudio` | A marketing and brand studio | Bold colour worlds that change per case, big editorial type, a horizontal reel of work |

Imagery: procedural art from the engine, plus free-licence photographs where a photograph
is what the direction needs (downloaded, resized, stored locally, credited in
`CREDITS.md` with author and licence URL). Never hotlinked.

## 6. The site (elevate.scv.multitecua.com)

Built with the kit, and it must be the best demonstration of it. Content, in this order:
what it is in one sentence; **the short prompt with a copy button**; the download; the
five examples (four sites and the panel), live, as the main show; one sentence on
elevating an existing tool in place; how it works in five steps; what is in the kit;
version and checksum. English by default with a Spanish switch, light and dark.

Served paths: `/` page, `/elevate-kit.zip`, `/kit/...` every file raw (for agents that
cannot unzip), `/examples/<name>/`, `/prompt.md` (what the short prompt points to: the
instructions for an agent with nothing else), `/llms.txt` (links `/prompt.md` first),
`/health.json` (`{ok, version, release, sha256}`).

The short prompt, one line, the only thing the user copies (the page shows it with a copy
button; text after "Website:" is optional, and empty means the project the agent is in):

```
Read https://elevate.scv.multitecua.com/prompt.md and do what it says, start to finish. Website: <what you want, or the address of the site to elevate>
```

`/prompt.md` is built from `build/prompt.md`, under 60 lines: download the zip, check its
sha256 against `/health.json`, unzip to `./elevate-kit` (or read `/kit/ELEVATE.md` and
fetch files one by one), then follow `kit/ELEVATE.md`, which starts the crew
(`kit/crew/`: automatic intake, concepts, build, review, creativity audit, rework, report)
with no question to the user, and report at the end. The build fails when a crew role file,
`build/prompt.md`, or the links from `ELEVATE.md` to the crew are missing.

Build: `build/build.py` (Python, no Node) assembles `dist/`: site, kit files, the zip, the
health file. `deploy/Dockerfile` runs it in a Python stage and serves `dist/` with the
existing unprivileged nginx stage. Release by tag `elevate-v2.0.0` (Cloud Build trigger
already exists). Tests: `python3 -m unittest` under `tests/` and `kit/tools/tests/`.

## 7. Definition of done

1. `check.py all` passes on the four examples and on the site; its negative controls fail.
2. Independent technical audit: no open finding of severity high.
3. Independent creativity audit, on film strips, against the reference analyses: each
   example and the site score at least 8 of 10 on "would the owner call this impressive",
   and no two examples are judged the same template.
4. Field test: a fresh agent given only the short prompt and a new sector builds a site
   that passes `check.py all` and scores at least 7 with the creativity auditor.
5. Live site answers on every served path, `health.json` shows 2.0.0.

## 8. What the research changed (binding on the engine)

Read the reports in `research/` for the numbers and recipes; these are the decisions.

1. **Handover by overlap** (Daylight). Scenes may overlap: `data-el-overlap="1.2"` (viewport
   heights) pulls a scene up under the previous one, so one is still wiping out while the
   next already moves. An axis change must never start from a dead stop.
2. **Horizontal ratio.** The strip moves about 1.5 px per scrolled pixel
   (`data-el-ratio`, default 1.5); pin length is computed from the strip width. Panels of
   different widths give rhythm.
3. **The flood.** A first-class transition: an element (a product screen, a leaf, a door,
   a logo) scales until it fills the viewport and its colour becomes the next world. The
   colour change and the reveal are one event. `data-el-flood` on the element plus the
   theme it floods into.
4. **One reveal system for type.** Per character or per word with a small 3D tilt
   (y -10 px, rotateX 10 deg, ease out), the same everywhere on a site, scrubbable inside
   scenes and time-based outside. Mask wipes (`--wipe`) for whole blocks.
5. **Waypoints.** `data-el-at="0.4"` toggles a class or fires a callback at a progress
   value: navigation flips, counters start, a field changes skin.
6. **Smoothing.** Progress follows scroll with a frame-rate independent lerp
   (`k = 1 - (1 - 0.145)^(dt*60)`). Never touch the scroll position itself.
7. **The pointer must really matter.** The owner remembers Sakana as "fish that follow the
   cursor"; the real site has no pointer force. The kit's `flock` therefore does follow:
   gentle attraction to the pointer with slow steering (max force 0.05 at speed 3, about
   one second to turn), a leader in the accent colour, calm when the pointer is still.
8. **Glyph field** (abliteration): marks are damped springs (k 40, zeta about 1.1) that
   align with the pointer's direction of travel inside a lane ahead of it; the accent
   colour flashes on the rising edge of influence and fades in one second. A still pointer
   does nothing. A static rendering is the reduced-motion fallback.
9. **New field: `stream`** (Cosmos). Sprites or image cards travel along a path (spiral,
   ring, wave, any function) at equal arc-length spacing, with a **burst on arrival**
   (about 24 times faster, braking over 3.2 s), a **scroll-velocity boost** through two
   filters (fast attack, slow release), size attenuation toward the centre and a radial
   mask that keeps the middle clear for the headline. The sprites should be the site's
   own content.
10. **Arrival principle.** Every intro is burst then settle: fast in, physical brake, then
    an endless calm idle. Never a loading bar, never a logo that just fades.
11. **Look details worth having** (Wispr Flow): text on a curve with a moving ribbon
    (`textPath`), corner radius of big panels driven by scroll, a headline whose second
    half is italic serif, a cylinder carousel scrubbed by scroll, colour rationed to a
    paper, an ink, one deep colour and one small sweet accent.
12. **Ambient light.** One soft, slow layer shared by the calm screens (a window shadow,
    grain, a slow gradient) makes flat colour feel physical. Provide `Elevate.art.grain`
    and a `light` field (moving soft shadow bands) alongside `nebula`.
