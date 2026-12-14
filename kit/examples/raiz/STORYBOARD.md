# Raíz: storyboard

One idea: as you scroll, you walk down calle Moradas at six in the afternoon, past the garden,
the tool library and the homework club, until Lola rolls up the shutter of number 14 and the
camera walks in through the door. Inside, the back wall of the local tells the year. At eight
she turns the light off, the camera walks out the same door into the night, and the night is
San Juan on the lot.
State A -> State B: a street seen from outside, shutter down, afternoon -> inside the local,
lights on -> the street at night around the bonfire, under full bunting.
Carrier: the street itself, one continuous frieze of façades with its neighbours doing things.
Companion: the paper bunting strung over the street, which answers the hand (and the thumb on a
phone) from the first frame, stays off the words, and is lit by the door and by the fire.
Signature moment: la persiana del 14 sube lama a lama y la cámara entra por la puerta. It is a
held camera move of about 3 screens of scroll in the middle of the horizontal act (about 30 to 42 %).
Second reveal: the empty lot of 2009 empties of rubble and fills with raised beds (5 to 16 %).
Climax: the verbena, a 3.5 screen pinned scene: bonfire half the screen tall, sparks, a ring of
neighbours, the charanga with its tuba, the six fiestas of the year lit one by one (75 to 92 %).

The concept in one line for a friend: "you walk down their street, the old lady opens the
shutter and you walk in; then you walk out and it is night and there is a bonfire".

## Direction

Sector: 6, nonprofit and associations (a neighbourhood association in Spain) | Mood: warm, plain, festive
Palette: derived "Cal y farolillo" (light / dark / themes `luz` inside the local, `verbena` night).
Type: Newsreader (display, italic second half, like the association's printed bulletin) + Hanken
Grotesk (text). Handwritten names on the drawing (svg-hand) for the neighbours.
Imagery: procedural SVG from `js/street.js` (one generator, cut-paper style): façades with
whitewash, ochre, almagra red, azulejo blue, green shutters, iron balconies, geraniums; faceless
paper neighbours with gestures driven by scroll; the shutter, the room, the night street, the
fiesta. No photographs: none exist and stock people are forbidden.
Field: custom type `bunting` (`js/bunting.js`): strings of paper flags across the top of the
viewport, each flag a damped pendulum. Keep-out: it reads the bounding boxes of the headings and
copy every few frames and lifts and shrinks the garland so no flag crosses a word.
Pointer answer: the hand (or a touch) catches the garland; the string above it dips in a soft bump
that follows sideways and springs back.

## Arrival (no engine intro)

0.0 s the strings are thrown in from the sides with overshoot, flags unroll, full colour.
0.3 to 1.1 s the headline is hung word by word (each word drops and settles like a flag).
1.2 s the lede, the two buttons and the street row rise. Fail-safe at 2.8 s; skipped when the page
loads scrolled or with a hash, and under reduced motion.

## Scenes (desktop, about 22 viewports total; phone about 20)

1. Hero, static. Headline, lede, two actions; the street row at the foot.
2. Solar, pinned 3.5. "En 2009 esto era un solar con once años de escombro." The top-down plan:
   rubble clears in turn (scrubbed), beds appear in turn, the year chip turns 2009 -> hoy. The
   copy wipes out left; the plan tilts flat to 84 degrees and fades before the street arrives.
3. Calle, horizontal, ratio 1.7, overlap 1 (the street rises under the lot; no spacer).
   - Huerto: whitewashed party wall with the painted heading "Todo Raíz cabe en calle Moradas.",
     the garden in elevation: beds, canes, teepees, sunflowers, a vine pergola, the water tank,
     la higuera; Carmen waters (her can tilts with scroll), a man hoes, a child waves.
   - Herramientas: Lola walks out carrying the ladder; a neighbour with a drill box.
   - Club: the lit window with six kids, a raised hand, Youssef 23, the bike with the red bag.
   - Plaza: the swap of a lamp for a pot, the hand-written label.
   - 14 (held, gate `luz` 3 x ratio wide). The camera pushes to the doorway (scale 1 -> 2.6),
     Lola pulls the chain, the shutter rolls up in 14 quantised slats, the light spills on the
     pavement and lights the bunting from the door, the headline "A las seis, Lola sube la
     persiana." is wiped in, then the camera goes through the door (exponential push, the door
     frame becomes the screen edge) and the theme flips to `luz` at the moment of crossing.
     Inside: the chalk tally of the year's loans is drawn in, the 212 / 1.318 odometers run.
   - Dentro (the back wall, walked): 46 coats on the rack, crates and the scale with the kilos,
     641 card slots with the empty one, the four jars of the budget filled by scroll, the ledger
     and the button "Pedir las cuentas de 2025".
   - Salida (held, gate `verbena` 1.8 x ratio; 1.3 on phone): "A las ocho Lola apaga la luz.
     Pero una noche al año nadie se va a casa." The camera walks back out of the door; behind it
     the street at night with the bell tower, the moon, the smoke of the fire and a festoon.
4. Verbena, pinned 3.5. Night with sky, the lot, bulbs, the far ring of neighbours, the bonfire
   (half the viewport tall, flames flicker, sparks are bunting particles that also light the
   flags), the charanga with the tuba, the near ring of silhouettes. Six fiestas of the year as
   lanterns that light in turn (Trueque, Carnaval, San Juan, Cine de verano, La calabaza,
   Chocolatada). Copy left, fire right of centre.
5. Socio. The wall of 640 card slots with yours empty; "Serías el socio 641."; the carnet form.
6. Footer at night: the azulejo of number 14, hours, contacts, the street row asleep.

## Phone

The street pins and travels like desktop (`data-el-phone="pin"`), with panels 210 vw wide (the
lot 260 vw, the budget 300 vw) so the walk is not a blur at ratio 1.7. Each façade's note sits
under the ground floor and is held in place while its façade passes, then swaps for the next
(`holdNotes` in `js/raiz.js`); the back-wall figures do the same, and the budget wall holds as
its panel leaves. Phone length about 20 viewports. The camera moves use a phone door rect and centre. The
verbena stacks the fiesta captions to one at a time (`is-last`), the fire at 22 % height under
the copy. Touch drives the garland.

## Fallbacks

Reduced motion: no arrival, no camera; the street still travels with the scroll; the shutter
is up, the light is on, numbers are final, all lantern captions visible.
No JavaScript: the street is a vertical column of façades; the 14 shows open; the local, the
salida and the verbena are static screens in their themes; the form posts by mail.

## Polish after the four-site audit (w4)

- Navigation is the street's own furniture: the name on a glazed street plate, the sections on a
  painted board, "Hazte socio" on a raffle ticket. No floating pill.
- Solar: the section is the earth of the lot under the hero's kerb (no empty paper), and the plan
  arrives tilted 62 degrees and settles flat by 16 %: the camera drops from the street onto the plot.
- Inside the local: ceiling shadow on the back wall, the light of the open door on the left and
  floor boards under the benches on every wall panel; the "abrigos" figure sits on its own paper
  tag, clear of the bench labels.
- Night: the verbena overlaps the street by one screen, so the night street lifts off a fire that
  is already there instead of a hard band over an empty sky.
- Phone: the façades take 62 % of the height, the notes are compact objects at the foot, and the
  wall heading is full width and whole (its lede is left to the desktop).
