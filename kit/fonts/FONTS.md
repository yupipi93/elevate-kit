# Fonts

Ten open-licence families, self-hosted as woff2, for every direction in `playbook/01-direction.md`.
All are under the SIL Open Font License 1.1: free to use, embed and redistribute with the site,
as long as the licence text travels with the files (it is in `licenses/`) and the fonts are not
sold on their own.

## Use

```html
<link rel="stylesheet" href="fonts/fonts.css">     <!-- the @font-face rules -->
<link rel="stylesheet" href="fonts/pairings.css">  <!-- named pairings as CSS variables -->
<html lang="en" data-el-type="studio">              <!-- pick a pairing; default "naturalist" -->
```

```css
h1, h2 { font-family: var(--el-font-display); font-weight: var(--el-display-weight);
         letter-spacing: var(--el-display-tracking); line-height: var(--el-display-leading); }
h1 em, h2 em { font-family: var(--el-font-accent); font-style: italic; }
body { font-family: var(--el-font-body); }
.kicker { font-family: var(--el-font-label); text-transform: var(--el-label-case); }
```

Copy `fonts.css`, `pairings.css`, `files/` and `licenses/` into the site, keeping them side by side
(the `url()`s are relative). A browser downloads only the faces a page uses, but `check.py lint`
counts every file `fonts.css` references in the page weight: delete the `@font-face` blocks and
files of the families you do not use. `specimen.html` shows every face and pairing; if a line
there looks like Georgia or a system sans, its file is missing.

Each style ships as two files split by `unicode-range`: `latin` (Western European, punctuation,
the euro sign) and `latin-ext` (Central and Eastern European, Turkish, Welsh and others), so
`latin-ext` is fetched only when a character needs it. Optical size (`opsz`) follows the font size
on its own (`font-optical-sizing: auto` is the browser default). Bricolage width: `font-stretch:
75%` to `100%`.

## Families

| Family | Role, good for | Axes | Files | Size | Licence | Source |
|---|---|---|---|---|---|---|
| Fraunces | Literary serif with a soft, wonky italic. Warm display: plants, food, associations | wght 100-900, opsz 9-144, italic | `fraunces-{latin,latin-ext}-{normal,italic}.woff2` | 279 KB | [OFL](licenses/fraunces-OFL.txt) | https://github.com/undercasetype/Fraunces via https://cdn.jsdelivr.net/npm/@fontsource-variable/fraunces@5.3.2/ |
| Newsreader | Reading serif: display and long text. Nature, culture, hotels, health, finance | wght 200-800, opsz 6-72, italic | `newsreader-{latin,latin-ext}-{normal,italic}.woff2` | 461 KB | [OFL](licenses/newsreader-OFL.txt) | https://github.com/productiontype/Newsreader via https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.1/ |
| Instrument Serif | Sharp condensed serif, one weight. Large display only, italic for contrast: fashion, objects, portfolios, the italic word of a grotesk headline | static 400, italic | `instrument-serif-{latin,latin-ext}-{normal,italic}.woff2` | 67 KB | [OFL](licenses/instrument-serif-OFL.txt) | https://github.com/Instrument/instrument-serif via https://cdn.jsdelivr.net/npm/@fontsource/instrument-serif@5.3.1/ |
| Bricolage Grotesque | Characterful grotesk, loud at heavy weights, condensable. Studios, schools, trades, culture | wght 200-800, opsz 12-96, wdth 75-100 | `bricolage-grotesque-{latin,latin-ext}-normal.woff2` | 185 KB | [OFL](licenses/bricolage-grotesque-OFL.txt) | https://github.com/ateliertriay/bricolage via https://cdn.jsdelivr.net/npm/@fontsource-variable/bricolage-grotesque@5.3.2/ |
| Space Grotesk | Technical sans with distinctive figures. Products, devices, numbers. No italic | wght 300-700 | `space-grotesk-{latin,latin-ext}-normal.woff2` | 41 KB | [OFL](licenses/space-grotesk-OFL.txt) | https://github.com/floriankarsten/space-grotesk via https://cdn.jsdelivr.net/npm/@fontsource-variable/space-grotesk@5.3.1/ |
| Figtree | Calm geometric sans. The default text and UI face | wght 300-900, italic | `figtree-{latin,latin-ext}-{normal,italic}.woff2` | 62 KB | [OFL](licenses/figtree-OFL.txt) | https://github.com/erikdkennedy/figtree via https://cdn.jsdelivr.net/npm/@fontsource-variable/figtree@5.3.1/ |
| Hanken Grotesk | Calm grotesk for text and UI, tabular figures. Finance, culture, developer tools | wght 100-900, italic | `hanken-grotesk-{latin,latin-ext}-{normal,italic}.woff2` | 110 KB | [OFL](licenses/hanken-grotesk-OFL.txt) | https://github.com/marcologous/hanken-grotesk via https://cdn.jsdelivr.net/npm/@fontsource-variable/hanken-grotesk@5.3.1/ |
| Nunito | Rounded humanist sans. Warm brands: communities, families, children, care | wght 200-1000, italic | `nunito-{latin,latin-ext}-{normal,italic}.woff2` | 156 KB | [OFL](licenses/nunito-OFL.txt) | https://github.com/googlefonts/nunito via https://cdn.jsdelivr.net/npm/@fontsource-variable/nunito@5.3.1/ |
| Big Shoulders Display | Condensed display. Posters, festivals, sport, huge numbers. No italic | wght 100-900 | `big-shoulders-display-{latin,latin-ext}-normal.woff2` | 64 KB | [OFL](licenses/big-shoulders-display-OFL.txt) | https://github.com/xotypeco/big_shoulders via https://cdn.jsdelivr.net/npm/@fontsource-variable/big-shoulders-display@5.3.1/ |
| JetBrains Mono | Mono for small labels, code and ids only; never headlines or body | wght 100-800 | `jetbrains-mono-{latin,latin-ext}-normal.woff2` | 56 KB | [OFL](licenses/jetbrains-mono-OFL.txt) | https://github.com/JetBrains/JetBrainsMono via https://cdn.jsdelivr.net/npm/@fontsource-variable/jetbrains-mono@5.3.1/ |

Total: 32 files, about 1.5 MB, of which a typical page loads two families, 100 to 300 KB.
The woff2 files are the Fontsource builds of the Google Fonts releases (already subset by
`unicode-range`), downloaded as plain files; the licence texts come from
`https://raw.githubusercontent.com/google/fonts/main/ofl/<family>/OFL.txt`.

## Pairings (`pairings.css`)

| `data-el-type` | Display | Body | Label | Italic accent | Sectors |
|---|---|---|---|---|---|
| `naturalist` (default) | Fraunces 400 | Figtree | Figtree | Fraunces | Plants and gardens, nonprofits, food |
| `literary` | Newsreader 400 | Hanken Grotesk | Hanken Grotesk | Newsreader | Nature and outdoors, food, culture, finance |
| `hospitable` | Newsreader 350 | Figtree | Figtree | Newsreader | Hospitality and travel, health and wellbeing |
| `gallery` | Instrument Serif | Hanken Grotesk | Hanken Grotesk | Instrument Serif | Fashion and objects, finance, portfolios |
| `studio` | Bricolage Grotesque 700 | Figtree | Figtree | Instrument Serif | Studios, education, local trades, culture |
| `product` | Space Grotesk 500 | Figtree | Figtree | Instrument Serif | Technology products |
| `developer` | Space Grotesk 600 | Hanken Grotesk | JetBrains Mono | Hanken Grotesk | Developer tools |
| `warm` | Nunito 800 | Nunito | Nunito | Fraunces | Communities, families, care |
| `poster` | Big Shoulders Display 800 | Hanken Grotesk | Big Shoulders Display | Instrument Serif | Festivals, concerts, sport |

Each sets `--el-font-display --el-font-body --el-font-label --el-font-accent`,
`--el-display-weight --el-display-tracking --el-display-stretch --el-display-leading` and
`--el-label-weight --el-label-tracking --el-label-case`. The attribute also works on a wrapper to
scope a pairing to part of a page (not on a `[data-el-field]` host). To make your own, copy a block
in `pairings.css` and rename it.
