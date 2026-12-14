# Elevate 2 home page: storyboard

One idea: as you scroll, a plain page is lifted, tile by tile, into a page that performs; the page
you are reading is the proof, and the last page lifted is yours.
State A -> State B: the grey template every agent builds, lying flat -> a page in the air, lit.
Carrier: the tiles of a plain page (bars, boxes, buttons). They are the field from the first frame,
the wall of identical pages, the sheet the crew works on, the plain page at the end of the road
that floods, and the city of plain pages far below at the end.
Signature moment: the plain sheet rises and grows until the page is its lit sky. At about 62 %.

Synthesis: C1 backbone (the page breaks out of its template; the tiles field), with A1's lift for
the crew scene, and B2's road through four worlds ending at a plain page that floods.
Rejected: A2 proof sheet (photography, not websites); B1 one night (it is Lumen's idea); C2 copy and
watch (the story must work for someone who only scrolls).

## Direction
Sector: derived, a tool that makes other pages perform | Mood: assured, light, alive.
Palette: paper `#F2EEE5`, ink `#17160F`, deep green `#0E5A45` (accent); the lift world deep green
`#0D2B23` with lime `#C9EF7A`; one world per example on the road (selva leaf, lumen night amber, raíz
afternoon wall, marea sea). Type: Instrument Serif (display, italic for the words that carry feeling)
+ Figtree (text). The prompt is the only code: one line set large on a solid ground, copy button.
Field: `tiles` (custom type): about 300 skeleton blocks of a page. Plain at rest; the hand lifts the
ones in reach (they rise, take a shadow, scale, and take the colour of one example world).
Cliches avoided: cards grid (the crew is one sheet that changes), giant-type list, terminal look.

## Scenes

| # | Scene | Length (vh) | Pinned | What changes (object) | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | 1 | no | 0-.6 s grey blocks stand as a stiff template (the generic page); .6-1.9 s they burst upward with shadows, scatter, brake and settle round a hollow; the headline assembles; then copy, prompt and actions rise | base | blocks lift and colour under the hand | `data-el-intro="assemble"`, `tiles` field `arrive()` |
| 1 | The same page | 3 | yes | the wall starts to form while the scene arrives (55 %); .0-.30 the blocks fly into a wall of identical small pages filling the screen; headline by words on a paper ground as it enters; .46-.62 one page in the wall lifts out; .68-.90 the wall breaks upward; .80-.97 copy wipes left | base | the hand lifts a page of the wall | `data-el-scene`, field formation from `onProgress`, `data-el-wipe` |
| 2 | The crew | 5, overlap .5 | yes | four captions take turns (intake, three concepts, build, judged then reworked), each over a window of at least .16; the sheet rises from below (.0-.07); .06-.23 the brief slides out of it; .23-.37 three ghost copies fan out in three palettes, two fall; .38-.50 the sheet builds: deep colour, a serif headline, a strip; .54-.74 a strip of real film frames runs under it and a score badge reads 6, then the sheet dips a floor and rises higher while the badge turns to 8 | base | rests (field quiet behind the sheet) | `--p` driven CSS on the sheet, captions per window |
| 3 | The road | computed, about 5 | yes, no overlap (an overlap moved the track while hidden and cut the lead text) | lead, then Selva, Lumen, Raíz, Marea, each a full-height world with a shaped edge and its own ground; filmed still over half the viewport, masked as the site's own object (arch window, lamp glow, shutter that rolls up, wave); the page takes each world's colours; the road ends on paper at a queue of plain pages standing on the ground | selva -> lumen -> raiz -> marea -> base | stills shift in depth | `data-el-scene="horizontal"` ratio 1.4, `data-el-theme` per panel, `data-el-by="panel"`, phone `pin` |
| 4 | Yours | 5.5, overlap 1 | yes | .03-.17 the plain page rises from under the road; its address bar types "Website: your page" while every block of the field lifts and takes colour; .20-.48 it grows until it is the page: world lift (the flood turns transparent so the lit field shows); .36-.50 headline by chars on the flooded surface; .55-.83 the five parts of the kit arrive one by one as objects in the new world | base -> lift | the lit blocks brighten under the hand | `data-el-flood="lift"` `.22 .55`, `data-el-reveal="chars"` + range |
| 5 | Top floor | 3 | no | the city of plain pages far below in perspective; the prompt again with copy; the zip with sha256 checked against /health.json; prompt.md, ELEVATE.md, llms.txt; footer line | lift | lit blocks | plain section, `data-el-reveal` |

Total as built: 1 + 3 + 5 + 6 + 5.5 + 3 = 23.5, minus overlaps 1.5 = about 21 vh desktop (page 18,747 px at
1440 x 900), a little over the 20 vh budget. Pinned share about 72 %.
Phone: the road's worlds are 250vw and their still and copy hold on screen while the ground passes.
Stacking: each pinned scene sits above the next (z-index 3, 2, 1, 0), so an overlapped scene always
arrives underneath, also when it is itself overlapped (the road).
Phone: every pin kept; the road walks (`data-el-phone="pin"`), panels 100vw to 150vw, still on top and
copy below; the crew sheet sits in the top half with the caption below; blocks follow a finger.
Reduced motion: the blocks rest scattered (lit in the lift world); the same page shows its wall; the
crew shows the finished sheet and all five captions as a list; the road is a vertical stack of the four
worlds; Yours is a lift-green block with the headline and the five kit parts; Top floor as is.
JavaScript off: the same as reduced motion without the field; every word is in the HTML.

## Rework after creativity audit r1 (6.2)
- Arrival: the grey template is held 0.85 s with its title readable; its blocks then settle as one
  lifted page in colour beside the headline, and stay. The prompt slab has an editable slot after
  "Website:"; copying lifts the slab.
- Field: pointer reach about 22 % of the viewport, tilt, 1.5 s wake, bounce; lit world uses fewer,
  larger, opaque blocks; on the top floor the blocks are the city of plain pages in perspective.
- Crew: the sheet is the stage (two thirds of the screen). Intake types the line and labels the
  blocks; three real concept strips (Lumen, Selva, Marea crops), two leave; the winner widens into
  the filmed Selva page; the auditor's red pen, a 6.0 to 6.2 dial, the rework dip, 8.4. Six roles
  are seals on the sheet edge, lit when at work.
- Road: text-free art crops; each world owns the screen with its name in its own face (Instrument
  Serif, Newsreader italic, Newsreader, Bricolage) and one gesture (leaves part, lamp brightens,
  shutter rolls up, tide rises). The road ends on the same grey template at full size.
- Signature: the template grows into the screen while it changes: the paper rolls up from below,
  a lime sun rises, the cards slide apart, the headline is set on the green. Then the five kit
  parts drop in as floors of a tower; the top floor looks down on the city. Hash and files sit in
  a "For agents" disclosure.

## Rework 3 (after the 7.3 audit)

- Hero at rest: a real page built by the kit (`.hero-art`) floats beside the headline, tilts up to
  8 degrees toward the hand, and turns every 4 s through Selva, Lumen, Raíz and Marea, each name in
  its own face. The opening's blocks settle into its frame, then it takes their place. On a phone
  it sits between the lede and the prompt, 86 % wide and cropped low.
- Background: no resting blocks. Warm paper, fine grain, one large lime and peach light that
  follows the hand with a lag (it drifts on a phone), and the kit's `glyphs` field: the lines of a
  page appear where the hand passes, combed along its path, and fade. Blocks show only in the
  opening, the wall of identical pages and the city.
- Signature: the template grows and every block changes in place: the address pill becomes a nav,
  the title is re-set as the headline, the grey cards become Selva, Lumen and Marea, a grained lime
  sun rises and the paper's gradient moves from cream to deep green. Held, then the cards drop out.
- Kit: five opaque floors slide up from below; each new one lifts the ones above it, the sun sinks
  behind. Each floor is a lit window with the real thing (scenes, playbook pages, the six roles,
  the red pen and 8.4, the four stills).
- Road: an entrance (the page the crew built, 8.4, grows into the arch) and four compositions:
  Selva 92vw (85vh arch, fronds growing past it, name low), Lumen 130vw (black until the lamp
  lights the panel and the name), Raíz 110vw (full-height shutter, name in the brick band), Marea
  140vw (full-height sun, client tickets falling over the type).
