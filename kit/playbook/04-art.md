# 04 Art: imagery without a photographer

Read at the start of the build. The site needs images that belong to its subject and no budget
buys them. Take sources in this order and stop at the first that is good enough for each slot.

| Order | Source | Use it for | Treatment |
|---|---|---|---|
| 1 | The user's own photos, logo, documents | Everything they can cover | Crop hard, unify (below) |
| 2 | Procedural art from the engine | Carriers that grow, backgrounds, shapes | `Elevate.art.*`, fields |
| 3 | Inline SVG drawn for this site | Tools, objects, icons, diagrams | Strokes that draw on |
| 4 | Free-licence photographs | A place, a material, a mood the user cannot supply | Download, resize, credit |
| 5 | Public domain archives | Botanical plates, maps, engravings, old posters | Duotone |

Never: hotlinked images, pictures made to look like stock, 3D blobs, isometric illustration
packs, emoji as icons, a photo of people who are not the people.

## The user's photos first

Ask for them in the brief. Phone photos are fine: imperfect and real beats perfect and stock.

- Crop to the detail. A hand on dough, bark, a seam. A tight crop hides a weak photo and reads as
  intent.
- One image per screen, large. Never a grid of small ones as a section.
- Resize to 1600 px on the long side at most (2400 for a full-bleed hero), save as WebP or JPEG.
  `check.py` fails any file over 600 KB and any page over 3 MB.
- Every `<img>` has `width`, `height` and `alt`. Decorative images take `alt=""`.
- Use whatever the machine has to resize (Pillow, ImageMagick, `cwebp`, `sips`). If nothing is
  available, say so in the final report instead of shipping originals.

## Unify mixed sources: duotone, multiply, grain

Photos from five phones look like five sites. Three treatments, all in the stylesheet (no inline
styles), make them one. Pick one per site.

**Duotone in the palette.** Shadows take the ink, highlights take the paper or the accent:

```css
.duo { position: relative; background: var(--el-bg); isolation: isolate; }
.duo img { display: block; filter: grayscale(1) contrast(1.12); mix-blend-mode: multiply; }
.duo::after { content: ""; position: absolute; inset: 0; background: var(--el-ink);
              mix-blend-mode: lighten; pointer-events: none; }
```

Because it reads the tokens, the photo changes with every theme morph. For a coloured duotone put
`var(--el-accent)` as the `.duo` background.

**Printed on the paper (the Daylight trick).** `mix-blend-mode: multiply` on a photo with a light
background makes its whites become the page colour, so it sits in the page instead of on it.
Light worlds only; in a dark world use `screen` on a photo with a dark background.

**Grain.** `data-el-grain="0.06"` on a panel, or `<body data-el-grain="layer">` for one overlay
over everything. Between 0.04 and 0.08. It hides compression, joins photo and flat colour, and
makes a flat world feel like material.

## A photo-led hero without a great photo

| Move | How |
|---|---|
| Many small beat one large | 12 to 24 modest photos in a `stream` field (they cycle through 60 slots), headline in the hollow centre |
| Blur as atmosphere | The photo fills the hero at `filter: blur(24px)` and scale 1.1, sharp content sits on top (Wispr Flow) |
| A shape instead of a rectangle | Clip the photo to an arch, a circle or an organic blob (`Elevate.art.blob` gives the path) |
| Scale as drama | Crop to 20 % of the frame and show it full-bleed with a duotone |
| Depth from one photo | Cut it into 3 layers (far, subject, near) and give each `data-el-depth` with rising values |
| Let it grow | The photo starts as a small rounded card and scales to full screen in a scene, corners flattening with `data-el-corners` |

If no photograph is good enough, do not use one in the hero. Procedural art and type carry it.

## Procedural art with `Elevate.art`

Generators: `tree`, `branch`, `leaf`, `blob`, `waves`. They take token names as colours, so they
follow theme morphs, and a `seed`, so the same drawing comes back every time.

```html
<div data-el-art="tree" data-el-seed="2" data-el-grow="scene" data-el-width="400" data-el-height="400"></div>
```

| Need | Use |
|---|---|
| A carrier that grows with the scroll | `data-el-art="tree"` or `branch` with `data-el-grow="scene"` |
| Art that draws on as it enters | `data-el-grow="view"` |
| Organic masks and soft shapes | `blob`, different `data-el-seed` per shape |
| Water, hills, contour lines, sound | `waves` |
| Full control | `Elevate.art.svg(Elevate.art.tree({...}), {...})` then `Elevate.art.grow(svg, p)` from `Elevate.scenes.onProgress` |

Rules: try at least 6 seeds and keep the best; an art element renders nothing without JavaScript,
so it never holds content; when the drawing
carries meaning, put a text alternative next to it. Demo: `engine/demo/art.html`. Masks and drawings
over about 50 KB of SVG on tall layers go raster (WebP): they stall painting and the film.

The field is art too. A custom skin makes it the site's own: pass an SVG path string as `skin`
(the logo mark, a tool, a letter) or register a draw function with `Elevate.fields.registerSkin`.
Sakana's whole identity is its logo used as the fish.

## Inline SVG drawn for the site

For the objects of the subject (a trowel, a loaf, a bulb, a window):

- One stroke width (1.5 or 2 at 24 px), `stroke="currentColor"`, round caps, no fill or one flat
  token fill. Draw 5 to 9 of them in one sitting so they are a family.
- Geometry first: build from circles, arcs and straight lines. An honest simple drawing beats a
  failed realistic one.
- Stroked shapes inside a hero with `data-el-intro="draw"` draw themselves on arrival.
- Hand-drawn accents (an underline, a circle round a word, an arrow) as one wobbly path in the
  accent colour; one or two per page.
- One drawing reused with `<use>` (the carrier in six scenes) has two traps: selectors with an ancestor
  (`.lamp .shadow`) do not match inside the `<use>` tree, and a gradient resolves its `var()` stops where
  it is defined, so a per-instance colour needs `fill: var(--fill, url(#a))` with `--fill` set on the
  instance.
- A studio without photographs of its work draws the work as flat poster art: invented clients get
  invented posters, never mock-ups at an angle.

## Rules of the art: what every first pass got wrong

**A1. A desired object has depth.** When the brief's goal is desire for an object (a lamp, a plant, a
loaf), a flat two-shape drawing is not enough. Give it tones (three values of its colour), overlap,
a contact shadow on the surface it stands on, the light it casts, and one idle motion (a leaf that
sways, a glow that breathes). A drawn product hero is about 70 % of the viewport height, with its
material in layers (body, thickness, a secondary highlight). Procedural plants: overlapping leaves in
two or three greens, never one flat silhouette.

**A2. People where the promise is belonging** (`02-concept.md` P4). Faceless cut-paper figures are
enough: a head circle, a body from one rounded path, arms as separate paths so they can move. One of
them makes a scroll-driven gesture:

```html
<svg class="figure" viewBox="0 0 120 240" aria-hidden="true">
  <circle cx="60" cy="34" r="22" fill="var(--el-ink)"/>
  <path d="M28 90 Q60 64 92 90 L100 210 Q60 226 20 210 Z" fill="var(--el-accent)"/>
  <g class="arm" data-el-anim="0: rotate 0 | .5 out3: rotate -130 | 1: rotate -110" data-el-range=".2 .7">
    <path d="M88 96 Q118 130 108 168" stroke="var(--el-ink)" stroke-width="12" stroke-linecap="round" fill="none"/>
  </g>
</svg>
```

```css
.figure .arm { transform-box: fill-box; transform-origin: 10% 5%; }  /* the shoulder */
```

Vary them by seed: height, the body colour from the palette, one prop each (a bag, a ball, a tray).
Three to seven figures in a scene read as a group; one alone reads as a mascot.

**A3. The pointer answer is visible and belongs.** It moves the carrier or the subject's own material
(the light, the bunting, the water, the leaves), and a visitor notices it at a glance: it changes a
region at least the size of a hand on screen, not a dozen 12 px specks. A field that is invisible at rest
does not count as a living background on its own. Tuning that the audits asked for:
- `flock` in `follow` mode piles into a clump on the pointer and on text: use `data-el-mode="orbit"`
  with a wider `data-el-orbit-radius` (220 to 300) and `data-el-inner-radius` (140 or more), a higher
  `data-el-sep-r`, and a skin large enough to read (`data-el-size` 24 or more).
- On phones there is no pointer: the field answers the scroll (its `scrollV`) or the touch.
- `check.py live.pointer` measures that something answers, not that it reads; look at the film.

**A4. Fields keep off the text.** A field draws under the content; marks over a headline make it
unreadable and the gate does not see it. Keep the field's subject in a band away from the copy (a
garland across the top, a school in the lower third), or give the type a keep-out (`engine/API.md`
section 10.8). For `stream`, keep the hollow centre over the headline and widen it until no card
crosses the `h1` at rest (`data-el-hollow-size` .55 to .65, `data-el-attenuation` .5); check the
phone too, where the hollow is smaller.
A text halo is the fallback, never the design.

## Free-licence photographs

When the direction needs a place or a material the user cannot supply.

- Sources: Unsplash, Pexels, Wikimedia Commons, Openverse, and open-access collections (museums
  with CC0 programmes, biodiversity and space agency archives).
- Read the licence of each image, not of the site. Accept CC0, public domain, CC BY, CC BY-SA and
  the Unsplash and Pexels licences. Reject anything non-commercial or no-derivatives.
- Download it, resize it, store it in the site folder. Never link to the source host.
- Credit every one in `CREDITS.md`: file name, title, author, source URL, licence name and URL.
- Pick photos without recognisable people, without logos, and with the light of the palette.
  Avoid the first page of results: those are the images every other site uses.

## Images as motion

- `data-el-sequence` when the user has frames (a turntable, a time-lapse): the strongest
  product moment there is. See `03-scenes.md` rule 10 for the room it needs.
- `<video data-el-lazy muted loop playsinline>` with a `poster` for a short ambient loop under
  2 MB. Never with sound, never as the only carrier of meaning.
- Before and after: two images stacked, the top one with `data-el-wipe` scrubbed in a scene.

## Checklist

1. Every image is local, resized, with dimensions and alt.
2. One treatment unifies all photographs.
3. No image could sit unchanged on a competitor's site.
4. `CREDITS.md` lists every file that the user did not supply.
5. With images blocked, every screen still makes sense.
