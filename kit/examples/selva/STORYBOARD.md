# Selva: storyboard (third pass, after the creativity audit of round 2, 7.2 of 10)

One idea: as you scroll, you sink from the sunlit top of a rainforest to its dim floor, and the
floor's last patch of light turns out to be the window of your flat.
State A -> State B: full sun in the canopy -> a flat full of plants that were born in the shade.
Carrier: one patch of sunlight. It is the pointer from the first frame (a warm dappled patch that
follows the hand), the forest fleck that shrinks to a coin in the descent, the window that grows
into the hallway wall, the patch each window throws on the floor of the walk, the light that
swings through the visitor's own window in the order section.
Signature moment: a round striped calathea leaf turns from its pink underside to its striped face
and swells until its stripes and veins are the ground of a green world.   at about 62 to 66 %
Second reveal: the fleck sharpens into a window, which grows past the screen into a hallway wall,
while the ZZ plant in it stays, takes its colour and steps down to the floor.   at about 24 to 30 %

The concept in one line for a friend: "the plant shop that told me my flat is a forest floor,
and then walked me through my own rooms, window by window."

## Direction

Sector: 4, plant nursery and gardening (houseplants, delivered) | Mood: lush, reassuring, alive
Palette: derived "Understory" (light / dark / worlds `canopy`, `floor`, five rooms `hall`, `bath`,
`bed`, `living`, `balcony`, flood `selva`), brand colour replaces: none
Type: Instrument Serif (display, italic second half) + Nunito (text)
Imagery: procedural. Cut-paper jungle leaves (`assets/make_art.py`); the five plants redrawn with depth
(`assets/make_plants.py`): three tones per leaf (body, dark half away from the light, light midrib
and sheen), cut-paper shadows on the leaves behind, the pot in three tones with a soft contact shadow
on the floor, foliage and pot in separate files so the foliage sways and leans; forest-floor plants in
a dark and a lit version; the orbifolia underside; a dappled fleck mask; third pass (`assets/make_round3.py`): the round striped orbifolia face in three
tones with a curl and a pink rim, and the Manchester skyline as two masks; the cargo bike and rider
are inline SVG in the same three tones. Grain layer, lighter (alpha .032).
Field: a custom `sunfleck` type (js/selva.js): a warm near-white patch of light with thirteen crisp
leaf shadows in it, drawn under the type (z -1); it follows the hand with a slow lag, keeps swaying at rest,
drifts and answers the scroll on a phone, and hands over to the forest's own fleck in the descent.
Pointer answer: the light. In the hero the cut leaves brighten and cast their shadows away from it; in
the descent the hand moves the forest fleck; in the flat the hand is the sun outside (patches, wall
light, shadows, the balcony sun) and plants lean 11 degrees; in the promise it parks behind the drawing.
Cliches avoided: a stock monstera on white; a shop grid of identical plant cards; a "how it works"
block of three numbered cards.
Differs from the kit example (kitchen-sink orchard): the carrier is light falling, not a tree
growing; chartreuse, deep teal-moss and anthurium pink, not cream and amber; the flood is a turning
striped leaf into leaf green, not a sun disc into gold; Instrument Serif + Nunito; a light field.

### Palette "Understory" (light mode; dark mode values in css/selva.css)

| World | bg | ink | muted | accent |
|---|---|---|---|---|
| base (the flat, plaster) | `#F2EDE3` | `#13241A` | `#4E5C4B` | `#EE7F9C` |
| `canopy` | `#DCE6A8` | `#13241A` | `#3F4D29` | `#E8577E` |
| `floor` | `#0D1D19` | `#E8EEDF` | `#A6BAAD` | `#F4A3B8` |
| `hall` 80 lux | `#BCC5B3` | `#13241A` | `#384536` | `#E8577E` |
| `bath` 400 lux | `#D3DDD5` | `#13241A` | `#3F4E45` | `#E8577E` |
| `bed` 1,500 lux | `#E7E3D5` | `#13241A` | `#475244` | `#EA6F8E` |
| `living` 3,000 lux | `#F4EBD6` | `#13241A` | `#505A46` | `#EE7F9C` |
| `balcony` 20,000 lux | `#FFF8DF` | `#13241A` | `#54583F` | `#EE7F9C` |
| flood `selva` | `#1E5534` | `#F4F1E4` | `#C2D8C3` | `#F7A8BC` |

## Scenes (as built; desktop 1440 x 900)

| # | Scene | Length | Pinned | What changes (the object) | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Arrival | hero, 1 vh | no | Frame 0 is closed canopy: a deep shade wall of leaf silhouettes covers the whole screen, with large cut leaves in three depths pulled in at about twice their size, and no type. 0.1 to 1.4 s: a coin of sun opens in the wall at the sun patch's place and grows to the whole sky; the wall falls away; every leaf parts outward from the gap and brakes hard with a 5 % overshoot. The headline drops in letter by letter inside the light from 0.5 s; kicker, lede, buttons, nav after; the pink anthurium falls in last (1.1 to 1.95 s) | `canopy` | The sun patch: a warm near-white pool 33 vw wide with crisp, swaying leaf-shadow dapple, drawn under the type; the cut leaves brighten near it and throw longer shadows away from it | One clock (`--t`, js) and per-piece easing in CSS; `Elevate.reveal.split` for the letters; `data-el-depth` |
| 1 | The descent | 4 | yes | Figures 44 vh tall count down 100 -> 5 -> 2 inside the leaf layers; the fleck shrinks from a pool to a coin and lands on a seedling; the forest-floor band rises; three captions, the last one leaves before the window scene starts | `canopy` -> `floor` at .4 | The hand moves the fleck; the lit floor plants show only under it | `data-el-anim`, `data-el-theme-at` |
| 2 | The window | 3, overlap .5 | yes | The blurred window already glows at 30 % under the outgoing descent (so the handover is never a half-empty screen); the window's own fleck fades in only once the descent has left (no doubled disc), sharpens into an arched window with a ZZ in silhouette; the window grows past the screen into the hallway wall; the ZZ stays, takes its colour and steps down; the floor, the hallway window, the coat on its hook, the umbrella and the mat, the headline and "80 lux" assemble round it | `floor` -> `hall` | The fleck | `data-el-anim` (scale 7, `--wf`, `--zk`, `--zc`) |
| 3 | One flat, five windows | computed, ratio 1.5 (phone .42), overlap 1 above | yes | One wall and one floor; door frames; every wall lit from its own window (`.wash`); each window throws its patch on the floor. Room things in the plant style: hall (coat, umbrella, mat), bathroom (tiles, frosted glass, steam, a round mirror, a striped towel on its rail), bedroom (east window, bedside table and lamp, shelf, books, the pothos unrolling), living room (big window, a sofa with arms, seat and cushions, a rug, a record player on a cabinet). Lux as the numeral (20 vh), with the unit in italic. The balcony ends in the open air: the last 100 vw is the brightest frame of the page, a white sun over Manchester (mill chimneys, a viaduct of brick arches, terraces, towers, a crane), the railing, and the lemon tree with "20,000 lux" | `hall`, `bath`, `bed`, `living`, `balcony` on panels | The hand is the sun outside: every floor patch swings (skew up to 34 degrees), the wall light and the plant shadows slide away from it, the balcony sun moves with it, and the plants lean up to 11 degrees toward it with a 1.2 s lag | `data-el-scene="horizontal"`, panel themes, `data-el-by="panel"`, `data-el-count` |
| 4 | The leaf (climax) | 4.5, overlap 1 above | yes | Its first frame is the balcony at noon drawn again (`.bal-view`, same classes), so the swap from the walk is not seen. Over the brightest light of the page: "Most plants that die in flats are not short of light. They drown." (.04 to .26, by words) while an orbifolia leaf swings up on its stalk from below (.02 to .12) with its pink underside, turns to its striped face (.16 to .3) in front of the lemon tree and the city; .32 to .52 the round striped leaf floods the screen, round to the last frame; the headline wipes out .37 to .44; from .4 the flooded world IS the leaf: its striped face, crisp and three times the screen, centred where the leaf grew, keeps turning slowly with the scroll (`.leafworld`). On it the watering day is performed, not told: .445 to .53 the headline; .45 to .58 the ZZ of the card rises into the green at 70 vh; .5 to .64 Inés's card lands tucked against its pot; .64 to .72 the morning's text drops in like a notification; .69 a glass arrives over the pot, .72 to .78 it tips, .78 to .86 one glass of water falls into the soil (a stream, a splash, the soil darkens), and the glass leaves. The text message leaves at .95, under the promise, which slides over it with an opaque stage, so the green is never bare | balcony -> `selva` | The sun outside until .4, then the sun patch | `data-el-flood="selva"` on a resting copy of the leaf outside every transform, `data-el-anim` (`--face`, the leaf world, the glass and the pour), `data-el-wipe` |
| 5 | The promise | 3.2, overlap .3 above | yes | Performed with what the visitor has met, at 60 to 70 vh. Beat 1 (0 to .33): the arched window, large, fills with light and throws a beam down across the leaf; a compass disc marked N on the sill. Beat 2 (.3 to .66): the calathea in its pot rises, three folds of kraft paper close round it (left, right, front), a red string, a tuft of wool, and Inés's card tucked in. Beat 3 (.62 to 1): Tom's cargo bike, drawn in the same three tones with a faceless rider, rides in under the parcel; the parcel drops into its wooden box; bike and parcel ride toward the right edge and are still half on screen when the pin ends, so the scene leaves on the bike, never on bare green. Step captions in the display serif at about 5.8 vh beside the drawings | `selva` | The sun patch parks behind the drawing of the moment when the hand rests | `data-el-anim` |
| 6 | Your window | not pinned | no | Pick N, E, S or W: the whole section relights (wall tint, beam angle and strength, the sill shadow's angle) over about a second, the old plant sinks behind the sill and the new one grows up out of its pot (a clip from the bottom), the answer and its order button appear. 11,400 and 212 under the window. The two quotes are written on grower's cards | relit `base` | Plants lean; buttons magnetic | page JS, CSS transitions |
| - | Footer | short, then 1 vh | no | Address, delivery, care; then the canopy closes over a whole screen as it scrolls in (seven leaves from every edge, the shade wall returning) and the order sits in the last gap of light: "The canopy closes. Your window is still open." and the button | `base` | | `data-el-anim` outside a scene |

Measured (scene list in the browser): page 19,548 px at 1440 x 900 (21.7 vh); pinned scenes 14,007 of it.
The walk keeps a sixth "screen" (the open air) inside the balcony panel, which keeps the total above
the 14 to 20 vh budget.

Phone (390 x 844, 360 x 640): every pin is kept. The opening covers the whole 844 px with phone-sized
leaves and leaves five at the top and the right edge in the last frame. The walk is a real pinned walk
at ratio .42 (set by js/selva.js before the engine boots; about 900 px of scroll per room), panel widths
100 to 150 vw. Each room's words are painted on its wall at full strength, in a band from 11 vh to
about 39 vh that no door or window crosses; the plant stands below it. The words hold still in
that band for 60 vw of track while their room is centred (about 560 px of scroll) and fade over the
last 30 % of the hold, so the next room's words never print over them (`--pc`, css/selva.css). The leaf scene arrives before the
balcony panel is fully in, so in the walk the balcony's words sit 30 vw further left and are whole
while its last 50 vw arrive; the leaf scene's copy of the view keeps the plain geometry. The leaf, the card and the text message stack in one column (the card and the text leave at .9 to
.95, before the promise slides over); the
promise drawings are centred between the headline and the caption. On 360 x 640 the care lines in the
walk are dropped so the band stays clear.

Reduced motion and no JS (the glass, the pour and the turning leaf world are dropped there): no opening (the clock rests at its last frame); the descent is a still forest
floor with the three captions and their numbers; the window is the lit window with the ZZ in
silhouette; the rooms stack, each in its own colour, the balcony as its open-air view; the leaf is drawn
whole above the held content; the promise shows the wrapped calathea and its three captions; the sill
shows the ZZ; the closing canopy stands in its closed state.

Rejected concepts (round 1, unchanged): A2 the fiddlehead, B1 the ride (kept as the promise's third
drawing), B2 six months with a pothos, C2 misting.

## Polish after the four-site audit (w4)

- Headlines never end in italics here: the stressed words stay upright, underlined in the pink of
  the calathea's underside (breaks the shared "italic ending" recipe).
- Leaf flood: the leaf has three tones on both sides (shaded half along the midrib, a lit cup),
  turns larger (scale 1.3) and slower (2 to 34 %), and its veins stay visible in the green world.
- Watering day: 4 screens (was 4.5), one real change per step: the card is written line by line,
  the glass pours, the soil darkens, the ZZ's leaves lift.
- Descent floor: the window scene waits fully under the descent (overlap 1), with the fleck and a
  barely blurred window already in place, so no half-empty screen.
- Ending: the order is the visitor's room, full width: a floor, and the window's light thrown
  across it, sweeping to where each direction's sun would put it. The two quotes are gone.
