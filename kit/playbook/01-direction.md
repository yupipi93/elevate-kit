# 01 Direction: from sector to art direction

Read this after `BRIEF.md` exists and before any concept. Output: the `Direction` block of
`STORYBOARD.md` (format at the end). A direction is not a theme to apply. It is the answer to one
question: what would this page look like if it were made of the subject's own stuff?

## How to use this file

1. Find the sector below. If the brief sits between two, take the one whose visitor it shares.
2. Take ONE palette. Never mix two. If the brand already has a colour, it replaces the palette's
   `accent` (small objects) or its flood `bg` (the deep colour), and the rest stays.
3. Take the field, the scroll story, the axis change, the flood and the intro as seeds. Change at
   least two of them so the site is not the kit's example for that sector.
4. Read the two cliches. If the plan contains either, the plan is wrong.
5. Sector not listed: use the method in the last section.

A tool (`Kind: tool`): start from `07-panels.md`. The rules below that ask for a scroll story, an
axis change, a flood, a pointer field and no dense catalogue do not apply; the sector gives at most
the accent and the type, and a fixed brand gives neither. The Direction block may read "Brand: fixed,
see BRIEF.md".

## Rules that hold for every sector

- The page performs: an opening moment, a scroll story that transforms the page, one change of
  axis, one flood into another world, a background that answers the pointer. A tidy page of cards
  with nothing new is the generic result this kit exists to prevent.
- The developer-world look is not a default for any sector: no monospace body or headings, no ASCII
  art, no terminal windows, no blueprint or dot grids. Monospace is allowed for real code only.
- No list set in giant type as a section (services, names, line-ups). No dense catalogue grid.
- Colour is rationed: paper about 70 % of the surface, one ink, one deep colour used for whole
  worlds, one sweet accent on small objects only (under 5 % of any screen).
- The field skin is an object of the subject (a leaf, a note, a spark), never abstract dots chosen
  because they are easy. Dots joined by lines (`threads` as it ships) is that cliche too.
- Run the derive table of the last section even when the sector is listed: the local material
  culture (signs, shutters, tiles, bunting, the shape of the street) and the buyer's real fear (for
  houseplants, light, not water) are where the idea is. The sector seeds are the kit's own examples;
  following them unchanged rebuilds the example.
- A story with two deep worlds (evening, then sunrise) keeps the palette's paper and ink and derives
  the second deep colour with the method at the end of this file; check its ratios.
- A sector whose promise is belonging (associations, schools, clubs, hospitality) puts people in the
  art (`02-concept.md` rule P4).
- Procedural and drawn art is a valid first choice, not a fallback for missing photos.

## Palette tables: how to read them

Each row is a full set of the engine tokens. `light` goes on `:root`, `dark` on
`:root[data-el-mode="dark"]`, and the flood row is a theme: `[data-el-theme-def="<name>"]`, reached
by `data-el-flood="<name>"` and continued by a section with `data-el-theme="<name>"`.

- Columns map to `--el-bg --el-ink --el-muted --el-accent --el-accent-ink --el-surface`.
- `--el-line` is always the ink at 14 % alpha (`rgba(r, g, b, .14)`), 22 % in a flood world.
- Every row was checked: ink on bg at 7:1 or more (4.5:1 in flood worlds), muted on bg 4.5:1,
  accent-ink on accent 4.5:1. If a hex is changed, check it again.
- A light accent (yellow, apricot, pink) is a fill with `--el-accent-ink` text on it. Never use it
  as text or as a thin line on paper: use the ink there.
- In dark mode the flood world may stay as it is, or get a deeper bg with the per-mode rule shown
  in `engine/API.md` section 4.

## Type: the families

Use the fonts in `fonts/` (see `fonts/pairings.css` when it exists). The pairings below name
open-licence families by role; they are to be confirmed against the files the kit ships. If a
family is missing, take the nearest one of the same role from `fonts/`. Never load a font from
another host.

| Role | Families (open licence) | Use |
|---|---|---|
| Literary serif | Fraunces, Newsreader | Warm display, italic second half of a headline |
| Sharp serif | Instrument Serif | Large display only, italic for contrast |
| Characterful grotesk | Bricolage Grotesque | Loud display, posters, studios |
| Calm sans | Figtree, Hanken Grotesk | Body, UI, quiet display |
| Technical sans | Space Grotesk | Display for products, numbers |
| Mono | JetBrains Mono | Code and ids only |

Two families per site, three with a mono for code. One display, one text.

## Field affinity: quick table

| The subject is about | Field | Skin or preset | The pointer does |
|---|---|---|---|
| Living things that move together | `flock` | `leaf`, `bird`, `fish`, `petal`, `seed` | They follow, or circle (`mode` `orbit`) |
| People, links, community, trust | `threads` | dots and lines | Nodes gather near the hand |
| Flow, precision, fabric, grain, grass | `glyphs` | `line`, `arrow`, `leaf`, `dot`, `char` | Marks comb along the hand's travel |
| Air, weather, heat, calm | `drift` | `pollen snow dust embers bubbles leaves petals seeds` | A wind pushes the particles |
| A collection, a body of work | `stream` | the site's own images, or skins | Scroll speed feeds it (no pointer) |
| A room, a morning, paper | `light` | window bands | Tilts with the scroll |
| Breath, mood, quiet tools | `nebula` | soft colour | Leans toward the hand |

`stream`, `light` and `nebula` answer the pointer weakly or not at all. When one of them is the main
field, add a second pointer answer in the hero: `data-el-depth` layers, or a small `drift` or
`flock` on an inner element. One strong pointer answer per site is mandatory.

---

## 1. Technology product (a device, an app)

- **Visitors expect (2026)**: to see the product doing its one thing within five seconds, real UI
  or real hardware (not a mock-up floating at an angle), one thing to try, a clear price or next step.
- **Mood**: precise, calm, luminous.
- **Colour logic**: a quiet porcelain page so the product is the only saturated object; the flood
  world is the product's own light (its screen, its LED, its brand colour).
- **Type**: Space Grotesk or Bricolage Grotesque display, Figtree text. For a humane product:
  Instrument Serif display with an italic second half.
- **Imagery**: the product itself. Real UI rebuilt in HTML, a cut-out product photo, a turn or
  an opening as `data-el-sequence` if frames exist. No abstract 3D shapes.
- **Field**: `glyphs`, glyph `line` or `dot`, in the hero and around the product. Why: fine marks
  combed by the hand read as precision and as a surface that senses touch.
- **Scroll story**: the product opens. It lies closed, turns, comes apart into its three ideas,
  closes again, lights up.
- **Axis change**: a day with the product, left to right: morning, commute, desk, night. One panel
  per use, widths vary.
- **Flood**: the product's screen grows until it is the page; the page is now inside the product.
- **Intro**: `assemble` on the headline while the product settles from scale 1.07.
- **Cliches**: a purple-to-blue gradient on black with glowing orbs; a bento grid of feature cards
  with an icon each.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Porcelain | light | `#F6F4EF` | `#15171A` | `#5E636A` | `#FF5B2E` | `#15171A` | `#FFFFFF` |
| Porcelain | dark | `#0E1013` | `#F2F0EA` | `#9BA1A9` | `#FF7A52` | `#0E1013` | `#181B20` |
| Porcelain | flood `glow` | `#FF6A3D` | `#15171A` | `#3F2318` | `#15171A` | `#FFF3EC` | `#FF8A63` |
| Glacier | light | `#EEF1F4` | `#101418` | `#56606C` | `#2B50FF` | `#FFFFFF` | `#FFFFFF` |
| Glacier | dark | `#0A0C12` | `#EDF0F5` | `#98A2B3` | `#8098FF` | `#0A0C12` | `#131722` |
| Glacier | flood `deep` | `#1A2FB8` | `#F3F5FF` | `#C3CBF5` | `#C8F25C` | `#10141F` | `#2740D6` |

## 2. Developer tool (a library, an API, a CLI, a platform)

- **Visitors expect (2026)**: the install line with a copy button on the first screen, one real
  code sample that runs, numbers with units (latency, size), a link to docs and source.
- **Mood**: sharp, quiet, exact.
- **Colour logic**: paper and ink like a well-set technical book, one hot signal colour. Light is
  the default world; the dark world is the reward of the flood, not the starting point.
- **Type**: Space Grotesk display, Hanken Grotesk text, JetBrains Mono for code only. Headlines
  and body are never mono.
- **Imagery**: one code block treated as the precious object (large, well spaced, 12 lines at
  most); diagrams drawn as inline SVG strokes that draw on.
- **Field**: `glyphs` with glyph `arrow` and `restAngle` 0. Why: arrows that turn along the hand
  show data taking a path, which is what the tool does. For distributed systems: `threads`.
- **Scroll story**: one request travels. A line of code leaves the editor, passes each stage, and
  arrives as the running result.
- **Axis change**: the pipeline, left to right, one stage per panel. Pipelines are horizontal by
  nature, so the axis change means something.
- **Flood**: the code block grows until it fills the screen; the page is now inside the runtime
  (dark world) and the result appears there.
- **Intro**: `draw` on the diagram lines, then the headline rises.
- **Cliches**: a fake terminal window with three dots typing commands; monospace everywhere with
  ASCII borders or a blueprint grid behind.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Paper lab | light | `#F7F5F0` | `#16181D` | `#5C626E` | `#EA5236` | `#16181D` | `#FFFFFF` |
| Paper lab | dark | `#0F1115` | `#ECEAE4` | `#9AA0AB` | `#FF6B4F` | `#0F1115` | `#181B21` |
| Paper lab | flood `core` | `#14213D` | `#EEF2FF` | `#AEB9D6` | `#FFB454` | `#14213D` | `#1D2D52` |
| Graphite | light | `#F1EFEA` | `#121316` | `#5B5F66` | `#F2B33D` | `#121316` | `#FFFFFF` |
| Graphite | dark | `#101114` | `#ECEAE4` | `#9C9FA6` | `#F2B33D` | `#101114` | `#1A1C21` |
| Graphite | flood `run` | `#F2B33D` | `#121316` | `#4D3A10` | `#121316` | `#F2B33D` | `#F6C767` |

## 3. Marketing or brand studio

- **Visitors expect (2026)**: the work within five seconds, a point of view in one sentence, proof
  with names and results, a person to write to.
- **Mood**: bold, witty, assured.
- **Colour logic**: a neutral poster paper for the studio's own voice; every case owns a full
  colour world, so the page changes colour as the work changes. Define one theme per case (3 to 5).
- **Type**: Bricolage Grotesque display at heavy weight, with Instrument Serif italic for one word
  of contrast; Figtree text.
- **Imagery**: the studio's work, large, one piece per screen. Nothing else.
- **Field**: `stream` with path `ring` or `spiral`, fed with the studio's own work as cards. Why:
  the background is the portfolio, arriving with a burst (the Cosmos lesson). Add `data-el-depth`
  on the hero thumbnails so the pointer has an answer.
- **Scroll story**: the reel. Each case takes over the whole page: its colour, its type colour,
  the navigation with it.
- **Axis change**: the reel of work, panels of very different widths (a poster is narrow, a film
  frame is wide), ratio 1.5.
- **Flood**: a case thumbnail grows until its dominant colour is the page.
- **Intro**: `curtain` with the studio name as label, then the stream bursts.
- **Cliches**: the list of services set in giant type down the page; a black page with white
  grotesk, a wall of client logos and an arrow on every link.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Poster | light | `#F4EFE6` | `#141210` | `#615A52` | `#FF3D2E` | `#141210` | `#FFFBF3` |
| Poster | dark | `#121110` | `#F4EFE6` | `#A39C93` | `#FF5A4A` | `#121110` | `#1D1B19` |
| Poster | flood `cobalt` | `#2337F5` | `#FFFFFF` | `#D0D5FF` | `#D7F23F` | `#141210` | `#3A4CFF` |
| Candy | light | `#FBF3F1` | `#1B1420` | `#675B6E` | `#6B2BFF` | `#FFFFFF` | `#FFFFFF` |
| Candy | dark | `#120E17` | `#F6EEF5` | `#A89DB0` | `#B79BFF` | `#120E17` | `#1D1724` |
| Candy | flood `lime` | `#D7F23F` | `#1B1420` | `#4B5416` | `#6B2BFF` | `#FFFFFF` | `#E4F772` |

## 4. Plant nursery and gardening

- **Visitors expect (2026)**: what is in season now, whether it will survive at their place, real
  photos of real plants, visit hours and delivery area.
- **Mood**: patient, earthy, sunlit.
- **Colour logic**: warm paper (seed packets, kraft labels), leaf green as the deep world, one
  flower or terracotta accent.
- **Type**: Fraunces display with italic, Figtree text.
- **Imagery**: the owner's plant photos first; `Elevate.art` trees and branches that grow; public
  domain botanical plates as duotone.
- **Field**: `flock` with skin `leaf`, 40 to 50 agents, `calm` 0.4. Why: leaves that drift and
  then follow the hand feel like a breeze the visitor makes. Second choice: `drift` preset `pollen`.
- **Scroll story**: something grows. A seed, a stem, a tree drawn with `data-el-art="tree"` and
  `data-el-grow="scene"`, season by season.
- **Axis change**: a walk along the rows: one species per panel, each with its grown tree.
- **Flood**: a leaf (or the low sun) grows until the page is canopy green or golden hour.
- **Intro**: `draw` on a branch that draws itself, or `gather` with leaves as pieces.
- **Cliches**: a stock monstera on white with a slogan about bringing nature home; a shop grid of
  identical plant cards as the whole page.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Greenhouse | light | `#F5F0E4` | `#1E2A1F` | `#5A6856` | `#B8452E` | `#FFFFFF` | `#FFFDF6` |
| Greenhouse | dark | `#131A14` | `#EEE9DA` | `#A0AB98` | `#E98A6C` | `#131A14` | `#1C251D` |
| Greenhouse | flood `canopy` | `#1F4A33` | `#F5F0E4` | `#B9CDBB` | `#F2C14E` | `#1E2A1F` | `#2A5C41` |
| Seedling | light | `#FAF7EE` | `#23291C` | `#5F6652` | `#E0A21A` | `#23291C` | `#FFFFFF` |
| Seedling | dark | `#151910` | `#F1EEDD` | `#A5AA93` | `#F0B93A` | `#151910` | `#1F2417` |
| Seedling | flood `gold` | `#F0B93A` | `#23291C` | `#54431A` | `#2F5D3A` | `#FFFFFF` | `#F5CB66` |

## 5. Nature and outdoors (parks, trails, guides, conservation)

- **Visitors expect (2026)**: scale and weather at first sight, the route or the place on a map,
  season, effort and how to get there.
- **Mood**: vast, quiet, weathered.
- **Colour logic**: rock and fog neutrals, one colour of low sun or lichen, and the day as the
  journey: dawn paper to blue hour.
- **Type**: Newsreader display, Hanken Grotesk text.
- **Imagery**: one real landscape, wide and tightly cropped; contour lines from `Elevate.art.waves`;
  an elevation profile as an SVG stroke.
- **Field**: `flock` with skin `bird`, `mode` `orbit`, 25 to 35 agents. Why: birds that circle the
  hand give the sky depth and a centre. For snow or desert: `drift` preset `snow` or `dust`.
- **Scroll story**: an ascent. The horizon drops, the air thins (fewer marks), the light changes
  from dawn to dusk.
- **Axis change**: the traverse along the ridge: stages of the route as panels with the elevation
  line running through all of them.
- **Flood**: the sun disc grows until the page is the colour of the hour; night follows with stars.
- **Intro**: `curtain` as fog lifting, or `draw` on contour lines.
- **Cliches**: a drone video hero with a slogan about adventure; a topographic pattern wallpaper
  with a mountain badge logo.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Granite dawn | light | `#EFEDE8` | `#1C2226` | `#59636A` | `#E0662F` | `#1C2226` | `#FAF9F6` |
| Granite dawn | dark | `#0F1417` | `#E9E7E1` | `#97A1A8` | `#F08A55` | `#0F1417` | `#182024` |
| Granite dawn | flood `bluehour` | `#23364A` | `#F0EDE6` | `#B4C0CC` | `#F6B26B` | `#1C2226` | `#2E455C` |
| Moss and fog | light | `#E9ECE4` | `#1A241C` | `#56624F` | `#C9B21F` | `#1A241C` | `#F6F7F2` |
| Moss and fog | dark | `#10160F` | `#E6EADF` | `#9AA690` | `#D9C63A` | `#10160F` | `#192016` |
| Moss and fog | flood `forest` | `#21382A` | `#EEF1E6` | `#B3C2B1` | `#E9D758` | `#1A241C` | `#2C4936` |

## 6. Nonprofit and associations

- **Visitors expect (2026)**: who you are, proof that it is real (faces, numbers with a source),
  what happens next week, how to join or give in one tap. Gloss reads as waste.
- **Mood**: warm, plain, together.
- **Colour logic**: a warm paper like a notice board, a sun or clay accent, one civic deep colour
  for the world where the numbers live.
- **Type**: Fraunces display with a soft italic, Figtree text. Friendly, never corporate.
- **Imagery**: the members' own photos, unified with duotone and grain; first names; hand-drawn
  marks. Never stock people.
- **Field**: `threads`, 60 to 80 nodes. Why: points that join when near are the association
  itself, and nodes that gather round the hand say "you are one of them".
- **Scroll story**: one becomes many. One dot, then a street, then the whole neighbourhood joined;
  a counter of real impact fills with `data-el-count`.
- **Axis change**: the year of activities, month by month, left to right.
- **Flood**: one member's dot grows until the page is the warm deep world where the impact
  numbers roll.
- **Intro**: `gather`, pieces coming together from all sides.
- **Cliches**: a stock photo of hands in a circle with a slogan about making a difference; a red
  donate button with guilt copy over a sad image.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Plaza | light | `#FBF4EA` | `#2A1F1A` | `#6C5D53` | `#F5B82E` | `#2A1F1A` | `#FFFFFF` |
| Plaza | dark | `#18120F` | `#F6ECDF` | `#B0A195` | `#F5B82E` | `#18120F` | `#231B17` |
| Plaza | flood `together` | `#23407A` | `#FFF8EC` | `#C3CFE8` | `#F5B82E` | `#2A1F1A` | `#2E4F94` |
| Clay and sky | light | `#F6EFE9` | `#231A1C` | `#6B5D60` | `#C2452D` | `#FFFFFF` | `#FFFFFF` |
| Clay and sky | dark | `#161112` | `#F3EAE6` | `#AC9EA0` | `#F08467` | `#161112` | `#211A1B` |
| Clay and sky | flood `warm` | `#E8623D` | `#231A1C` | `#3A160C` | `#FFF1D6` | `#231A1C` | `#F07B59` |

## 7. Food and restaurants

- **Visitors expect (2026)**: the menu as readable text on a phone, hours, address, booking in one
  tap, photos of the real dishes and the real room.
- **Mood**: warm, generous, unhurried.
- **Colour logic**: linen and wood neutrals, one ingredient colour (tomato, olive, saffron), and
  the fire or the evening as the deep world.
- **Type**: Fraunces or Newsreader display with italic, Hanken Grotesk text.
- **Imagery**: the owner's dish photos, cropped close and unified with duotone or a warm grade;
  ingredients as simple inline SVG drawings.
- **Field**: `light` on the calm screens (a table by a window) plus `drift` preset `embers` in the
  fire world or `dust` (flour) in the hero. Why: heat and light are what a kitchen is made of.
- **Scroll story**: a dish comes together. Ingredient by ingredient with `data-el-steps`, or the
  day from market to fire to table.
- **Axis change**: the menu as one long table: courses left to right.
- **Flood**: the oven mouth (or a tomato, a plate) grows until the page glows ember red; dinner
  service happens in that world.
- **Intro**: `curtain` as kitchen doors, or `assemble`.
- **Cliches**: a dark page with a gold script font and a parallax steak; a link to a PDF menu and
  the words "culinary journey".

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Hearth | light | `#F7EFE3` | `#2B1810` | `#705649` | `#C2361B` | `#FFFFFF` | `#FFF9F0` |
| Hearth | dark | `#17100C` | `#F3E7D6` | `#B19F8E` | `#F0692E` | `#17100C` | `#221813` |
| Hearth | flood `ember` | `#A82A14` | `#FFF1E0` | `#F6CDBB` | `#FFC857` | `#2B1810` | `#BD3A22` |
| Olive and linen | light | `#F2EEE2` | `#20241A` | `#5E6350` | `#697A1C` | `#FFFFFF` | `#FBF8EE` |
| Olive and linen | dark | `#14170F` | `#EDE9DA` | `#A4A892` | `#B9C750` | `#14170F` | `#1E2217` |
| Olive and linen | flood `grove` | `#3B4A1E` | `#F5F1E3` | `#C6CDAA` | `#F2B950` | `#20241A` | `#4A5C27` |

## 8. Hospitality and travel (hotels, rural houses, tours)

- **Visitors expect (2026)**: the feeling of the place at first sight, real rooms, dates and
  prices, where it is, direct booking without a detour.
- **Mood**: slow, bright, inviting.
- **Colour logic**: lime-wash and stone neutrals, the colour of the view as the deep world (sea,
  blue hour), one terracotta or brass accent.
- **Type**: Newsreader display with italic, Figtree text.
- **Imagery**: the owner's photos of light in the rooms, details over wide shots, one view.
- **Field**: `light`, 7 to 9 bands. Why: sun through shutters is the first thing a guest remembers;
  it also tilts with the scroll. Add `drift` preset `dust` in the hero for the pointer.
- **Scroll story**: a day of the stay: morning light, the long afternoon, dusk on the terrace,
  night. The window opens.
- **Axis change**: walking through the house, room after room, like an enfilade of open doors.
- **Flood**: a window grows until the view is the page: the sea, or the blue hour.
- **Intro**: `curtain`, as shutters opening.
- **Cliches**: a hero slider of five photos with a welcome slogan; a booking bar laid over the
  hero as the main design, with gold on black to say luxury.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Lime wash | light | `#F6F1E7` | `#23201B` | `#665F54` | `#1F6F8B` | `#FFFFFF` | `#FFFFFF` |
| Lime wash | dark | `#13161A` | `#EFEAE0` | `#A1A6AB` | `#6FC0DA` | `#13161A` | `#1C2026` |
| Lime wash | flood `sea` | `#155E75` | `#F4FBFC` | `#B6DCE4` | `#FFD27A` | `#23201B` | `#1D7490` |
| Dusk terrace | light | `#F3EBDD` | `#2A1E1A` | `#6C5B52` | `#D9653B` | `#2A1E1A` | `#FFF8EC` |
| Dusk terrace | dark | `#181214` | `#F2E6DA` | `#AE9E9A` | `#EE8A5F` | `#181214` | `#231B1E` |
| Dusk terrace | flood `bluehour` | `#2B2F4A` | `#F5EEE6` | `#BBBED6` | `#F4A261` | `#2A1E1A` | `#383D5E` |

## 9. Health and wellbeing (clinics, therapy, physio, yoga)

- **Visitors expect (2026)**: who will treat them and why to trust them, what happens in the first
  visit, price, booking in one tap. Calm, plain words, high legibility.
- **Mood**: calm, clear, kind.
- **Colour logic**: linen neutrals, one muted plant or dawn colour; the deep world is rest
  (evening). No clinical blue on white.
- **Type**: Newsreader display, Figtree text at a generous size (18 px or more).
- **Imagery**: real faces of the real team, soft daylight; one continuous line drawing in SVG.
- **Field**: `drift` preset `petals` or `pollen`, count 40 to 50, slow. Why: a slow air that the
  hand can stir is a breath. On quiet sections: `nebula`.
- **Scroll story**: tension lets go. A shape breathes with `--p` (scale .92 to 1.06), the pace
  slows, the page gets lighter and simpler toward the end.
- **Axis change**: the path of care, left to right: first visit, week four, week twelve.
- **Flood**: a circle (the breath, the low sun) grows until the page is the rest world.
- **Intro**: `draw` on one calm line, then the text rises.
- **Cliches**: a stock stethoscope or a perfect smile on clinical blue; a lotus logo with stacked
  stones.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Linen and sage | light | `#F4F1EA` | `#1F2A27` | `#596663` | `#2F6F62` | `#FFFFFF` | `#FFFFFF` |
| Linen and sage | dark | `#111816` | `#E9EEE9` | `#9BAAA5` | `#7CC4B3` | `#111816` | `#1A2421` |
| Linen and sage | flood `rest` | `#24544B` | `#F2F7F3` | `#B5D0C8` | `#F6C9A8` | `#1F2A27` | `#2E675C` |
| Morning | light | `#FBF6F0` | `#2A2330` | `#675E6E` | `#E98A6B` | `#2A2330` | `#FFFFFF` |
| Morning | dark | `#15121A` | `#F3EDF2` | `#A99FB0` | `#F2A489` | `#15121A` | `#201B27` |
| Morning | flood `evening` | `#3E3A6B` | `#F6F2FA` | `#C5C1E0` | `#F7B79E` | `#2A2330` | `#4C4782` |

## 10. Finance (an app, an adviser, an accountancy, a cooperative)

- **Visitors expect (2026)**: what it costs, who regulates it, real numbers, how it works in three
  steps, who is behind it. Clarity is the trust signal, not neon.
- **Mood**: steady, exact, open.
- **Colour logic**: stone paper and deep ink like a ledger; one deep vault colour as the world of
  the result; one bright accent for the single number that matters.
- **Type**: Instrument Serif or Newsreader display, Hanken Grotesk text with tabular numbers.
- **Imagery**: numbers as the image: one hero figure with `data-el-count`, one curve drawn as an
  SVG stroke. No stock charts.
- **Field**: `glyphs` with glyph `dot`, wide pitch. Why: a quiet grid that the hand combs reads as
  a ledger that reacts. For cooperatives and networks of members: `threads`.
- **Scroll story**: time passes and a number grows. Years go by on the axis; the curve draws; the
  figure rolls.
- **Axis change**: the years, left to right, with the curve crossing every panel.
- **Flood**: one bar of the chart rises until it fills the screen; the page is now the result.
- **Intro**: `assemble` on the headline figure, or `draw` on the curve.
- **Cliches**: a 3D credit card floating on a neon gradient; three icons saying secure, fast,
  simple over a rising candlestick chart.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Stone and cobalt | light | `#F1F0EC` | `#111827` | `#555D6B` | `#1D3FD8` | `#FFFFFF` | `#FFFFFF` |
| Stone and cobalt | dark | `#0B0F1A` | `#ECEEF3` | `#98A1B2` | `#8AA0FF` | `#0B0F1A` | `#141A29` |
| Stone and cobalt | flood `vault` | `#0E1A3A` | `#F1F3FA` | `#AEB8D4` | `#F4C95D` | `#111827` | `#17274F` |
| Ledger | light | `#F5F3EE` | `#14201B` | `#55625C` | `#0E6B47` | `#FFFFFF` | `#FFFFFF` |
| Ledger | dark | `#0D1512` | `#EAF0EC` | `#98A8A0` | `#B4EA7A` | `#0D1512` | `#16211C` |
| Ledger | flood `yield` | `#0F3D2E` | `#F0F5EC` | `#AFC8BC` | `#D8F36A` | `#14201B` | `#175240` |

## 11. Education (schools, courses, academies)

- **Visitors expect (2026)**: what they will be able to do afterwards, the syllabus, dates and
  price, who teaches, proof from people who finished.
- **Mood**: curious, bright, encouraging.
- **Colour logic**: notebook paper, marker or highlighter accent, the board (deep blue or green)
  as the world of the "after".
- **Type**: Bricolage Grotesque display, Figtree text; a Fraunces italic word for warmth.
- **Imagery**: students' real work, handwriting and underlines as SVG strokes that draw on.
- **Field**: `flock` with skin `note`, 30 to 40 agents. Why: paper notes that follow the hand are
  ideas gathering round a question. Alternative: `glyphs` with glyph `char` and the course's own
  letters or signs.
- **Scroll story**: a blank page fills. A sketch becomes a finished piece, step by step, with the
  student's level rising.
- **Axis change**: the course as a path, week by week, left to right.
- **Flood**: a highlighted word (or a doorway) grows until the page is the board world.
- **Intro**: `draw` on a hand-drawn underline and doodle, or `gather` with notes as pieces.
- **Cliches**: a graduation cap icon over stock students laughing at a laptop; a catalogue grid of
  course cards with star ratings.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Chalk and marker | light | `#FAF6EC` | `#1D2433` | `#5A6272` | `#FF6B3D` | `#1D2433` | `#FFFFFF` |
| Chalk and marker | dark | `#10141D` | `#F1EEE4` | `#9DA5B5` | `#FF8358` | `#10141D` | `#1A2030` |
| Chalk and marker | flood `board` | `#23358C` | `#FBF7EE` | `#C3CAEC` | `#FFD23F` | `#1D2433` | `#2F44A8` |
| Notebook | light | `#F3F5EF` | `#1B2A22` | `#57655C` | `#F2C12E` | `#1B2A22` | `#FFFFFF` |
| Notebook | dark | `#0F1713` | `#E8EEE6` | `#9AAA9F` | `#F2C12E` | `#0F1713` | `#18231D` |
| Notebook | flood `ink` | `#0F5C4D` | `#F3F7F1` | `#B2D4CA` | `#FFD966` | `#1B2A22` | `#15705E` |

## 12. Culture and events (festivals, theatres, museums, concerts)

- **Visitors expect (2026)**: date and place at once, the programme, tickets in one tap, and the
  identity of this edition as strong as its poster.
- **Mood**: vivid, rhythmic, communal.
- **Colour logic**: the poster's two inks. Paper plus one loud ink for the day, a second ink as the
  stage world at night.
- **Type**: Bricolage Grotesque display, heavy and tight; Instrument Serif italic for dates;
  Hanken Grotesk text.
- **Imagery**: this edition's poster art cut into pieces; artists' photos as duotone in the
  poster inks.
- **Field**: `stream` with path `wave` or `ring`, fed with artist or poster cards, arriving with
  its burst. Why: the programme rushes in like a crowd. Add `drift` preset `embers` at night for
  the pointer.
- **Scroll story**: the night unfolds: doors, first act, headliner, dawn. Light and colour follow.
- **Axis change**: the timetable. Hours run left to right, which is how a programme is read.
- **Flood**: a spotlight circle grows until the page is the stage world.
- **Intro**: `curtain`, with the edition name as `data-el-intro-label`.
- **Cliches**: a countdown timer as the hero; the line-up as a list of names in giant type on a
  neon grid.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Poster night | light | `#F5EDE0` | `#15121A` | `#625A66` | `#D92B18` | `#FFFFFF` | `#FFF8EC` |
| Poster night | dark | `#0F0D13` | `#F5F0E6` | `#A8A0AE` | `#FF5436` | `#0F0D13` | `#1A1720` |
| Poster night | flood `stage` | `#5B2BE0` | `#FFFFFF` | `#D9CCFF` | `#FFE14D` | `#15121A` | `#6E42F0` |
| Riso | light | `#F7F2E7` | `#1A1A1A` | `#5F5F5A` | `#FF5FA2` | `#1A1A1A` | `#FFFFFF` |
| Riso | dark | `#121212` | `#F4EFE4` | `#A5A29B` | `#FF7DB5` | `#121212` | `#1D1D1D` |
| Riso | flood `blue` | `#1438C8` | `#FFFFFF` | `#C9D3FA` | `#FFE45C` | `#1A1A1A` | `#2A4EDF` |

## 13. Fashion and objects (clothing, ceramics, furniture, jewellery)

- **Visitors expect (2026)**: the object large enough to see its material, who made it and how,
  price, and a mood they would like to live in.
- **Mood**: tactile, spare, slow.
- **Colour logic**: the raw material as paper (clay, ecru, undyed wool), the dye or glaze as the
  deep world, one oxide accent.
- **Type**: Instrument Serif display, large and light; Hanken Grotesk text, small and well spaced.
- **Imagery**: the maker's own photos, close on texture and hands; one object per screen.
- **Field**: `glyphs` with glyph `line`, `restAngle` 0, short marks at a wide pitch. Why: they read
  as stitches or brush marks, and the hand strokes them like cloth. For workshops: `drift` `dust`.
- **Scroll story**: the making: thread to cloth to garment, clay to fired piece. Or one object
  turning with `data-el-sequence`.
- **Axis change**: the rail: pieces pass sideways like hangers on a rack, widths differ.
- **Flood**: a swatch or a drop of glaze grows until the collection's colour is the page.
- **Intro**: `draw` on the pattern outline or a single thread.
- **Cliches**: a grid of product cards whose image swaps on hover, as the whole page; tiny
  tracked capitals on pure white with a discount pop-up on arrival.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Raw clay | light | `#EFE9E1` | `#1E1B18` | `#635B53` | `#A6452C` | `#FFFFFF` | `#F8F4EE` |
| Raw clay | dark | `#151312` | `#ECE5DB` | `#A59C92` | `#D9805F` | `#151312` | `#1F1C1A` |
| Raw clay | flood `glaze` | `#2E4A5A` | `#F1EDE6` | `#B7C6CF` | `#E8B48A` | `#1E1B18` | `#3A5C6F` |
| Indigo and ecru | light | `#F2EEE6` | `#141826` | `#585D6C` | `#25349B` | `#FFFFFF` | `#FBF9F4` |
| Indigo and ecru | dark | `#0E111B` | `#EDE9E0` | `#9EA3B2` | `#93A0F0` | `#0E111B` | `#171B29` |
| Indigo and ecru | flood `dye` | `#1B2A7A` | `#F4F1EA` | `#BAC2EC` | `#F0C987` | `#141826` | `#2638A0` |

## 14. Local services and trades (plumber, electrician, carpenter, salon, workshop)

- **Visitors expect (2026)**: phone and area served at the top, what is done and roughly for how
  much, photos of real jobs, hours, proof of licence, a tap to call or message.
- **Mood**: straight, handy, proud.
- **Colour logic**: workshop neutrals, one tool colour (safety yellow, brick), workwear blue or
  slate as the deep world.
- **Type**: Bricolage Grotesque display, Figtree text. Sturdy, not cute.
- **Imagery**: the tradesperson's own before and after photos; the tool as a clean SVG drawing.
- **Field**: taken from the material. Electrician or welder: `flock` skin `spark`. Plumber or
  cleaner: `drift` preset `bubbles`. Carpenter: `glyphs` glyph `line`, `restAngle` 0, as wood
  grain the hand planes. Why: the visitor touches the trade.
- **Scroll story**: a job from before to after. A soft `data-el-wipe` uncovers the finished work;
  or the piece assembles from its parts.
- **Axis change**: the job timeline: call, visit, quote, work, guarantee, left to right.
- **Flood**: for an electrician the bulb grows and the dark page becomes light (a flood into a
  light world); otherwise the tool colour fills the page for the call to action.
- **Intro**: `draw` on a measuring line with its dimension, then the headline.
- **Cliches**: a stock handyman with crossed arms on a blue and orange template; a wall of rating
  badges with a slogan about quality.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Workshop | light | `#F3EFE7` | `#1C1A17` | `#605A52` | `#F2A900` | `#1C1A17` | `#FFFFFF` |
| Workshop | dark | `#141311` | `#EFEAE0` | `#A69F95` | `#F2A900` | `#141311` | `#1E1C19` |
| Workshop | flood `workwear` | `#1F3A5F` | `#F6F2EA` | `#B5C4D8` | `#F2A900` | `#1C1A17` | `#2A4B79` |
| Brick and chalk | light | `#F5F1EA` | `#221C1A` | `#665C58` | `#B93A25` | `#FFFFFF` | `#FFFFFF` |
| Brick and chalk | dark | `#171312` | `#F1EBE4` | `#AAA09B` | `#EE7A62` | `#171312` | `#211C1A` |
| Brick and chalk | flood `slate` | `#25423A` | `#F2F0E8` | `#B3C8C0` | `#F4B860` | `#221C1A` | `#30554B` |

## 15. Personal portfolio

- **Visitors expect (2026)**: who this is and what they do in one sentence, three to five best
  works (not all of them), a way to write, and a personality. A recruiter gives it 30 seconds.
- **Mood**: personal, precise, playful.
- **Colour logic**: a desk-paper neutral for the person; each selected work may own a world, as in
  a studio. Take the accent from the person's own work, not from a trend.
- **Type**: one display with character (Instrument Serif or Bricolage Grotesque), Hanken Grotesk
  text.
- **Imagery**: the work, large. One honest portrait, duotone.
- **Field**: `flock` with a custom skin: the person's initial or mark as an SVG path string. Why:
  the mark becomes the sprite (the Sakana lesson) and no other site can have it. For visual work:
  `stream` of the pieces.
- **Scroll story**: the path so far as a journey, not a CV: each project takes over the page.
- **Axis change**: the selected work as a reel, five panels at most.
- **Flood**: one project thumbnail grows until its colour is the page.
- **Intro**: `assemble` on the name.
- **Cliches**: a typed-text greeting with a waving hand and skill bars in percent; a terminal or
  code-editor theme for the whole site.

| Palette | World | bg | ink | muted | accent | accent-ink | surface |
|---|---|---|---|---|---|---|---|
| Desk | light | `#F4F1EC` | `#17171A` | `#5D5D63` | `#FF5A36` | `#17171A` | `#FFFFFF` |
| Desk | dark | `#111113` | `#EFECE6` | `#A0A0A6` | `#FF7352` | `#111113` | `#1B1B1E` |
| Desk | flood `work` | `#FF5A36` | `#17171A` | `#4A1E12` | `#17171A` | `#FFF1EC` | `#FF7A5C` |
| Night desk | light | `#EFF0EB` | `#14181A` | `#566063` | `#0F766E` | `#FFFFFF` | `#FFFFFF` |
| Night desk | dark | `#0D1112` | `#E8ECE9` | `#98A4A6` | `#5FD4C4` | `#0D1112` | `#161C1E` |
| Night desk | flood `focus` | `#123C3A` | `#EFF6F3` | `#AFCFCA` | `#FFC96B` | `#14181A` | `#1A504D` |

---

## Sectors not listed: derive the direction

Do this on paper before choosing anything. Each answer must be a physical fact about the subject.

| Question | Answer becomes |
|---|---|
| What is it made of? Name three materials. | Paper colour, surface, grain strength (`data-el-grain`) |
| What tool or instrument does the work? | The intro shape, icon style, the object that floods |
| What is the light where it happens? (window, neon, forge, screen, open sky) | Light world, dark world, `light` or `nebula` or none |
| What moves there, and how? (falls, flows, flocks, sparks, drifts, connects) | Field type and skin |
| What changes from start to finish? | The scroll story and the two worlds |
| What is laid out side by side or runs in time? | The axis change |
| What single object could fill the frame? | The flood |
| What colour would a child use to draw it? | The accent |

Then build the palette: paper = the lightest material, tinted (never pure white or pure grey);
ink = the darkest material, tinted (never pure black); deep = the colour of the place at its most
intense hour; accent = the one small bright thing (a flower, a flame, a signal). Check the ratios
listed above. Pick type by voice: literary serif for care and craft, grotesk for energy, calm sans
for service.

Examples of the method in one line each:
- Bookshop: paper and cloth; `flock` skin `note` as loose pages; shelves as the horizontal walk; a
  book cover floods to its endpaper colour; `draw` intro on a ribbon marker.
- Bike repair: steel and rubber; `glyphs` with glyph `ring` at a wide pitch as bearings; the ride as the
  axis; the wheel floods; `gather` intro with parts.
- Law firm: paper and seal wax; `light` field; a clause that is underlined as the story; a seal
  floods to deep red; text on a ribbon with `data-el-curve`.
- Choir: breath and voices; `drift` `petals` rising; the score as the horizontal walk; one open
  mouth (a circle) floods.

## Two sites of one sector must not match

If the brief is in a sector that `examples/` already covers, the example is the thing to differ
from: take the other palette, a different field, a different flood object. State the three
differences in `STORYBOARD.md`.

## Output: the Direction block

```
## Direction
Sector: <name, or "derived"> | Mood: <three words>
Palette: <name> (light / dark / flood `<theme>`), brand colour replaces: <token or none>
Type: <display> + <text>
Imagery: <source, treatment>
Field: <type>, <skin or preset>, <two options>, because <one physical reason>
Pointer answer: <what the visitor's hand does>
Cliches avoided: <the two for this sector>
Differs from the kit example in: <three things, or "no example for this sector">
```

A tool with a free brand writes the same block with `Field:` and `Pointer answer:` replaced by
`Ground: <flat tint, and what the state flood does to it>` and `Hand: <the gesture on the hero
instrument>`; the palette gives the accent and the neutrals only (`07-panels.md`, the look for
eight hours).
