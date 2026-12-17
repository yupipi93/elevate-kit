# Anti-patterns: the generic look, item by item

Read before the concept and again before calling the site done. Each row is something the owner of
this kit has rejected, or that marks a page as made on autopilot. If it is on the page, replace it.
"It is clean" is not a defence: clear structure is necessary and never sufficient.

A tool someone works in (`07-panels.md`) skips four site rows (the grid of equal cards, the dense
catalogue, monospace headings or body, the background that ignores the visitor) and adds the panel
table at the end. The override table of `07-panels.md` says what replaces them. Resembling the brand
the tool must keep is never an anti-pattern.

## Structure

| Generic | Replace with |
|---|---|
| Hero, three feature cards, testimonials, pricing, footer: sections that slide past | A storyboard: scenes in which one carrier transforms (`02-concept.md`) |
| A grid of equal cards as a section (features, services, team) | A horizontal walk with panels of different widths, or steps that swap in one stage |
| A list set in giant type (services, names, line-up) | One sentence revealed by characters; the list becomes panels or a ribbon on a curve |
| A dense catalogue: many small items, filters, badges | Five chosen items, one per screen or per panel, and a link to the rest |
| Everything centred, every section the same height | Alternating long and short scenes; asymmetry; one object off-centre |
| A page that looks the same at 20 % and at 80 % of the scroll | Two or more worlds and a flood between them |
| A wall of client or partner logos as proof | One named result with a number; logos small, once, in the epilogue |
| A carousel with arrows and dots | The horizontal scene, driven by the scroll |
| Sections separated by grey stripes or divider lines | Sheets with rounded corners (`data-el-corners`) and theme changes |

## Look

| Generic | Replace with |
|---|---|
| Purple-to-blue gradient, glowing orbs, glass cards on black | A tinted paper, one ink, one deep world, one small accent |
| Pure white or pure black backgrounds, pure grey text | Tinted neutrals from the sector palette |
| The same radius and the same shadow on every block | A radius ladder; shadow or border, never both |
| One default sans for everything | A display family with character plus a calm text family; italic serif second half |
| Colour spread evenly over the page | Rationing: 70 % paper, accent under 5 % |
| Emoji or a stock icon set as section markers | Five to nine icons drawn as one family, or none |
| Stock photos of smiling people, handshakes, laptops | The user's own photos, duotone; or procedural art |
| Abstract 3D blobs and isometric illustrations | An object of the subject, drawn simply |
| A gradient mesh as hero background | A field whose skin is the subject's own object |

## The developer-world look (wrong for every sector, not the default even for developer tools)

| Generic | Replace with |
|---|---|
| Monospace headings or body | Monospace for real code only |
| ASCII art, box-drawing borders, slashes and brackets as decoration | Typography and one hand-drawn mark |
| A fake terminal window that types | One real code block, set like a precious object, with a copy button |
| Blueprint grid, dot grid or graph paper background | `glyphs` that answer the hand, or `light` |
| Green or amber phosphor on black | Paper by default; a dark world as the flood's reward |
| Version numbers, coordinates and labels scattered as texture | Only data that is true and useful |

## Motion

| Generic | Replace with |
|---|---|
| Every block fades up the same way on scroll | One reveal system for type; scenes scrubbed by scroll |
| A logo or a loading bar as the intro | Burst then settle: content rushes in, brakes, idles |
| Parallax layers as the only scroll idea | A pinned scene where something happens |
| A background that moves but ignores the visitor | A field that follows, parts or combs under the pointer |
| Particles as plain dots and lines "for technology" | A skin from the subject: leaf, note, spark, the brand mark |
| Hover lifts and glows on every card | A press on buttons; magnetic on the one main action |
| Motion that loops for ever to look busy | Calm idle; motion as an answer to scroll or pointer |
| A cut or a fade between two colours | The flood: an object grows into the new world |
| Scroll hijacking, snap on every section | Native scroll; smoothing on the progress only |
| A typed-text effect cycling adjectives | One headline that assembles once |

## Copy

| Generic | Replace with |
|---|---|
| "Welcome to", "passionate about", "solutions" | What it is, for whom, with a number |
| Three adjectives ("fast, simple, secure") | One fact that proves one of them |
| "Get started", "Learn more" | What happens: "Book for tonight", "See the nine species" |
| A slogan as the headline | A plain sentence a person in the trade would say |
| Placeholder text, invented names and figures | Real content from the brief, or `[to confirm]` in the report |
| The long dash | A comma, a colon or two sentences |

## Engineering shortcuts that show

| Generic | Replace with |
|---|---|
| Fonts or scripts from a CDN | Local files from the kit |
| Inline styles and scripts | `data-el-*` numbers, a CSS file, a JS file |
| A phone version that is the desktop squeezed | The phone table of `03-scenes.md` |
| Reduced motion that hides content or breaks layout | Final states: every scene readable as a still |
| A canvas that carries content | Content in HTML; the canvas only enhances |
| Only a dark mode, or a light mode that is an afterthought | Both designed; the toggle in the navigation |

## Panels and tools (`07-panels.md`)

On an existing tool, "Preserve" wins over this table (`crew/tool.md` T0): a figure it shows twice
stays twice unless "Intended changes" says otherwise.

| Generic | Replace with |
|---|---|
| A row of equal KPI tiles as the top of the page, a chart in a card below | The hero instrument on the ground at its share of the first screen; tiles as a strip beside or under it |
| A doughnut or gauge as the hero; a pie with more than three slices | A number with a sparkline and its normal band; bars for parts |
| 3D, gradient-filled or a chart library's default look | Hand-drawn marks from the tokens; an existing tool's library styled through its options |
| A drifting colour wash or glass behind tables, charts or forms | A flat tinted ground; opaque surfaces where data sits |
| A wall of green; traffic lights with no words | Normal is quiet; colour, shape and a word for the exception only |
| A number with no unit, window or age; one figure shown twice | Unit, window, comparison and "as of"; each figure once per screen |
| A number that changes meaning under the pointer | A labelled readout beside the reading head |
| `0` or a blank cell for unknown; a spinner that blanks good data | "no data"; old data kept and marked refreshing |
| Centred numbers; proportional digits in a column | Numbers right-aligned in `tabular-nums` |
| A modal over the table for row detail | A side pane that keeps the table and the row in sight |
| A confirm dialog on every click | Undo for what can be undone; the guard ladder of `07b-tool-patterns.md` |
| Rows that jump under the pointer on refresh | New rows wait behind a "12 new" pill |
| A skeleton shimmer on every poll; a looping pulse in side vision | Still when idle; one sign of life |
| Confetti for an all-clear | The calm picture: the instrument at rest, one sentence, a real time |
| A globe or map when the data has no place | The shape the data really has |
| A sidebar of twelve bare icons; "Dashboard" as the page title | Grouped navigation with words and counts; the tool's own name |
| A scroll story or a pitch above the data | The state and the work on the first screen |

## The one-line test

Cover the logo. If the frame could belong to another business in another sector, it is generic,
however tidy it is.
