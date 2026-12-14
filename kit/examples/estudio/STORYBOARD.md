# Marea Studio: storyboard (rework after creativity audit r1, polished after the four-site audit w4)

One idea: as you scroll, the tide comes in. The page opens under the sea and the tide goes out,
leaving the studio's work on the wet paper; the water rises through the page, each client is a sea of
its own colour, high water floods everything, the prices float up from the deep, and at the end the
tide goes out again and the studio's name is written on the sand.
State A -> State B: low tide on poster paper -> high water, the page under the sea -> low tide again.
Carrier: the waterline. It is drawn once and changes all the way: the opening's retreating sea, the
fixed tide (5 % of the screen at the top, 7 % in the counter, drained below the screen through the
reel, where each world fills the whole screen), the high water scene's own water (the flood), the surface seen from below, the beach.
Signature moment: the sea rises into Viento's sky and climbs over "The same four people", the letters
under the line turning to foam; it holds for 0.8 viewport on the deep before the prices float up.

## Direction
Sector: 3, Marketing or brand studio | Mood: bold, salty, assured
Palette: Poster (paper, ink, sea blue `#0B3355`, foam `#F1F5EE`, coral), saturated colour rationed to
five case worlds (salitre, hondo, tren, ojo, viento) and the flood world `sea`.
Type: Bricolage Grotesque (display, 800, width 76 to 84 %) + Fraunces (text and the italic word).
Imagery: procedural, the studio's own work drawn as flat poster art (SVG in the worlds, canvas pieces
rasterised once in `js/art.js`). No photographs.
Fields (all custom types in `js/fields.js`):
- `shore`: 14 pieces of work (10 on a phone) left on the paper by the ebb; hollow round the copy
  (pushed out of its box, then a radial mask inner .46 outer .88; on a phone a band above and below).
- `school`: 30 paint chips (16 on a phone). On paper they mill in the tide band (three quarters wait
  below the edge); in a case world or the sea the whole screen is water and they school as one
  ellipse in that world's palette. A moving hand calls them out: they circle it at 125 to about
  370 px, never closer. They read the boxes of the words, the hire objects and the art with
  labels (ticket, bottles, signpost, fish tile, the four) every 2 frames, keep out of them and are
  never drawn inside one. A finger works like a hand; the scroll throws them up on a phone.
- `deep`: the underwater world: a gradient that darkens with depth, six caustic bands that drift and
  lean to the hand, a light pool at the pointer, the surface from below for the first screen, seven
  pieces of work sinking past, large and tinted.
Pointer answer: the school circles the hand; the shore pieces lean away and lift; the caustics lean.
Cliches avoided: services in giant type; a wall of client logos; tidy cards (the reel has none).

## Scenes

| # | Scene | Length (vh) | Pinned | What changes (the object) | World | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Low tide | 1 (hero) | no | The sea covers the screen with "Marea" at 34vw in foam; it holds 0.7 s (its own clock, summed per frame and capped like the engine's), then draws back over 1.1 s to the foot of the screen (two layers, foam crest); each piece of work appears where the water uncovers it, slides with the backwash, settles with an overshoot, dark with water, then dries; the headline builds by words, then the copy | base | School comes out of the tide to circle the hand; pieces lean and lift | `data-el-intro="curtain"` as the clock only (its panels hidden), own `--ebb` clock in `js/marea.js`, `shore` field |
| 1 | The counter | 3, overlap .5 | yes | .04-.34 sentence by words; the three places it names draw in a frieze as their words arrive (counter .12, box office .18, platform .24); .28-.52 twelve people walk in; at .5 four of them turn coral and step forward; .38-.52 Inés's note | base | School | `data-el-reveal="words"`, `data-el-anim` per place, `data-el-at=".5 is-four"` |
| 2 | Five seas | computed: 7 viewports desktop | yes, overlap 1.1 | No cards. Salitre (130vw) washes over the counter from the right with a wave edge; then Hondo (112vw), Tren Lento (140vw), Ojo de Pez (104vw), Viento (156vw), each full-bleed and meeting the next at a foam wave edge; the page and nav take each world's colours; one hero number each at 22 to 34vh, each placed differently (left column, behind the sun, under the window, above the copy, alone in the sky) | salitre -> hondo -> tren -> ojo -> viento | School in each world's palette | `data-el-scene="horizontal"` ratio 1.4, `data-el-theme` on panels, `data-el-phone="pin"`, `--pc` parallax |
| 3 | High water | 5, overlap 1 | yes | .00-.25 the Viento world rises away (kites fly up, dunes and sign fade), the sea laps at 22 %; .10-.22 the four step up into the surf, drawn large with faces and their tools as the art (strategist with the plan board, designer with a giant pencil, writer with the long page, producer with megaphone and run sheet), headline in a left column; .15-.32 "The same four people" by words on the sky; .34-.74 the sea climbs through the four and then the words as one slow move, the words under it turn to foam; .64-.72 the last of the four go under, .63-.70 the copy sinks; .71-.84 "Prices are published. Here they are." centred, by chars; .80-1 held on the deep: surface from below, caustics, work sinking past | viento -> `sea` | School; caustics lean | `data-el-flood="sea"` rising edge, crest and foam copy in `js/marea.js`, `.water.is-flooded` transparent so `deep` shows |
| 4 | Three ways to hire | 4.5 | yes | One offer per screen at full size, its piece of work at 54vh and its price as the big number (12.5vw): menu (identity, 18,000) 0-.18, launch poster (identity and launch, 42,000) .25-.46, billboard (campaign, 24,000) .53-.72, each rising out as the next rises in, never two at once; .72-.87 the billboard shrinks into the right slot and the other two rise into theirs: one compare frame of three, bodies faded, note below | `sea` | School keeps off the objects | `data-el-anim` per offer with a `--k` track; CSS turns `--k` into the shrink (per-device slots) on `.offer-in`, bob on `.bob` |
| 5 | Call | about 1.5, not pinned | no | The twelve names ride a wave ribbon; the phone number is the one coral button | `sea` | Magnetic button | `data-el-curve="wave"` + ribbon, `data-el-reveal="chars"` |
| 6 | The beach | about 1, not pinned | no | The sand comes up with a foam edge; pieces of work lie on it; "Marea" in sea blue at 30vw | base | School swims in the water above the sand | marker `data-el-theme="base"` 40vh into the beach, `shore` layout `foot` |

Total, measured at 1440 x 900: about 20 viewports (18,224 px of film after the w4 polish: run
`check.py film` for the current figure). Pinned share about 70 %.
Headline mark (own recipe, w4 same-template risk): no italic swap anywhere; the words that matter stay
in the display face and ride a wavy underline in the world's accent, the tide's line again.

Phone (390 x 844): every pin kept. The reel walks pinned (themes); each world is 250vw and its words
and number are held still on the screen (`js/marea.js`) while its art runs past in the lower half, so
every text is read whole; the counter fades as Salitre washes over it. The counter
frieze is sliced to the middle (box office) at 34vh. Hire: one offer per screen, object above, price at 23vw; the compare frame is three rows (object and price).
Reduced motion: no ebb; pieces settled; tide still at 5 %; every scene at its final state; the reel is
a vertical stack of five full-height worlds; high water is the sea block with the headline in foam;
the chips and the deep are one still frame.
No JavaScript: paper hero with the copy, the counter and its frieze, the five worlds one under the
other in their own colours, the sea sections in sea blue, the beach.

## Scene check (03-scenes.md)

1. Sum about 19 vh, inside 14 to 20; pinned about 70 %, the top of the band.
2. One horizontal scene, starting at about 15 % of the scroll, the longest scene.
3. One flood, the climax, length 5: build-up (.24-.42), flood (.42-.72), held new world (.80-1).
4. Handovers: hero -> counter overlap .5; counter -> reel: Salitre washes the counter away from the
   right (no wipe, no empty screen); reel -> high: the high stage pins under the leaving reel, its
   words wait until .15 (the reel gone, the four on the shore) (no overprint); high -> hire: normal flow, the first offer rises
   with its stage; hire -> call -> beach: normal flow.
5. Lengths alternate 1, 3, 7, 5, 4.5, 1.5, 1.
6. Pointer: answered in every scene.
7. Worlds: seven (base, five cases, sea), over the budget of 2 to 4, because the brief asks for one
   colour world per case; the case worlds each hold about 1.4 vh of travel.

Rejected concepts (first pass, unchanged): A1 swatch fan, A2 pin wall, B2 overnight train, C1 alone,
C2 colour hand. Rejected in this rework: the stepped price cards (the audit's most generic block), a
spiral of 56 cards (confetti over the headline), a 15-chip flock that piled on the pointer.
