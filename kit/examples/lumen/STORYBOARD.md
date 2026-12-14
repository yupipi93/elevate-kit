# Lumen: storyboard (round 3, as built)

One idea, performed: **the lamp is the only light of the page.** The page is the bedroom; the
room's colour is whatever the lamp emits. Scrolling is one day, mostly one night: 22:30, the lamp
dims and the room goes dark; the night passes sideways along the bed, from the pillow to the foot;
at 06:12 the lamp's own sunrise (red, then amber, then white-gold) fills the room and becomes the
morning; the room dims again so the night can play back as a band of light; the lamp comes apart
at dusk, lit by its own ring; at 22:30 again the room is back in reading light around the Reserve
button.

State A -> State B: a dark room lit by one lamp at reading light -> a pale morning room made by
the same lamp's sunrise (and back to evening at the end: the page is a loop of one day).
Carrier: the lamp, drawn once and fixed above every scene, and its light, drawn once on a fixed
canvas behind every scene. No theme cross-fade anywhere: every change of colour on the page is
the lamp's light growing, shrinking, warming, cooling, or daylight it made.
Signature moment: the sunrise (scene 3), 5 viewports of pin; its poster frame is the amber room
held for about a viewport, the huge lux counter beside the lamp.
Hand-made surprise: the bedside clock in the navigation runs with the scroll (22:30 to 06:42 and
round to 22:30); the glass answers the hand as the real lamp does (tap to dim, hold to switch off),
taught once at the glass.

The concept in one line for a friend: "the lamp site where the lamp is the only light: it dims
and the page goes dark, you travel along her bed through the night, and its sunrise turns the
page red, then amber, then morning."

## How it is built (engine and page)

- `room` is a custom field type (`js/lumen.js`, `Elevate.fields.registerType`), fixed, full
  viewport, half resolution (a third on a phone). It paints the dark room, daylight (warm on the
  lamp's side, cooler cream away from it), the lamp's pool, an over-exposed white core above full
  power, a table with its own flattened pool, a lit front edge and, in daylight, the lamp's long
  soft shadow; the radar arcs (11 a minute); the hand's own light in the dark (a round warm pool of
  about 180 px that goes out a second after the hand stops, never on lit ground).
- **Light is a ramp of named colours**, not one colour faded over black (a faded amber over black is
  brown): core, middle and fringe. In the evening they come from the lamp's kelvin (cream core,
  orange middle, a redder fringe); in the sunrise from three named colours, ember `#C2301A`, amber
  `#F08A2E`, white-gold `#FFEECC`, stage by stage. A second falloff with a plateau gives the pool a
  visible, travelling edge (`edge` track). `lightAt()` reads the same ramps, so ink matches the picture.
- One state per frame, from the smoothed scroll: keyframe tracks in document pixels built from the
  scenes' real positions on every resize: lamp pose, `I`, `R`, `T`, `sunw`/`sun` (the sunrise's
  colours), `edge`, `day`, `glow`, `ember`, `ol`, `sep`, `table`, `tablex`, `radar`, `sunlit`.
- Lamp poses come from **spots**: empty boxes in each stage, laid out by CSS per device.
- Ink: every `data-ink` text reads the light at three points of its box and takes the ink with the
  better worst-case contrast, **with hysteresis** (it changes only when the other ink is 18 % better),
  so no text flips between frames. The navigation's backing takes the room's colour (`--navbg`).
- The lamp SVG: opal glass with wall thickness, an ember low in the glass (stage 1), rims of light
  on the brass collar and the end grain, a ring glow that lights the glass's underside when the lamp
  comes apart, a braided cord that drops off the table's edge and fades out below it.
- The night's layers (window, moon, moonlight, bedside table, the sleeper) are counter-translated
  while the section slides in and out, so they never rise from the bottom: they fade instead.

## Scene table (as built)

| # | Scene | Length (vh) | Pinned | What changes (the object) | Light | Pointer | Engine |
|---|---|---|---|---|---|---|---|
| 0 | Opening (`#top`) | intro, 2.6 s, starts when the type is ready | | 0 to .6 s the lamp's outline draws in moonlit line; held dark to .75 s (the words are already there, dark ink in a dark room); the glass bursts over-bright and settles; the pool's edge travels out from the glass for about 1.3 s and reveals the headline, the lede and, last, the orange button | 0 -> reading light, edge -> soft | | page intro (once per session; `?el-intro` replays, `?lu-freeze=ms` holds one moment for checking) |
| 1 | Evening, 22:30 to 23:10 (`#top`) | 5 | yes | Hero copy wipes out; "At half past ten it starts to dim." arrives by characters; the pool shrinks back into the glass, corners first, 2,700 K to 1,800 K, 120 lux to Off by .68. The readout fades at .7 to .745, before anything of the night appears; from .76 the lamp walks to its bedside table (left, 56 vh spot) while the window fades in with the moon low inside it | `I` 1 -> 0, `R` 1.5 -> .1 | the pool leans up to a tenth of the screen towards the hand, the glass brightens 15 %, the highlight follows | `data-el-reveal`, `data-el-wipe`, `data-el-anim` |
| 2 | The night (`#night`) | computed, ratio 1.25, overlap 1 | yes | A dark bedroom seen from the bedside. Fixed: the window, the moon crossing it (its arc is the night's progress), the window turning blue at the end, and the moon's light, a slanted pale patch that crosses the bed with the moon. Travelled: the bed from the pillow to the foot, Maya drawn as a body under a duvet (head and hair on the pillow, shoulder, chest, hip, knees, feet, a moonlit contour, folds), breathing eleven times a minute. 02:15 is a turned hip and her phone face up on the duvet with its cold, flickering light. Captions at five heights, time at 56 to 72 px, body 18 px; each fades before it reaches the lamp's side. Panels 92/66/118/60/84/80/64 vw (phone 80/175/190/175/180/180/60) | dark, outline .55, radar on | the hand is a small warm light in the dark | `data-el-scene="horizontal"`, `data-el-phone="pin"` |
| 3 | Sunrise, 06:12 to 06:42 (`#sunrise`) | 6, overlap .5 | yes | The lamp comes to the centre over a bed with Maya's head on the pillow. Stage 1 (0 to .2): a red ember low in the glass, red rims on the collar and the base, red light on the near table and on her contour; the room stays black. Stage 2 (.2 to .34): an amber pool with a visible soft edge grows out and passes over the headline (its ink turns dark as the light arrives). Held poster (.34 to .52): the amber room, the lux counter huge beside the lamp. Stage 3 (.52 to .66): white-gold overruns the screen, then the morning: warm on the lamp's side, the lamp's long soft shadow, a warm core and darker limb in the glass, the pillow empty. "Maya woke..." wipes in, then the pilot figures | `sun` 1 -> 3, `R` .15 -> 2.8, `day` 0 -> 1 | as scene 1 | `data-el-anim`, `data-el-reveal`, `data-el-wipe` |
| 4 | 07:05, the app (`#app`) | 3.2 | yes | The room dims (daylight to .05) and the night just scrolled plays back as one band of light, 25 vh tall, drawn left to right: near black for deep sleep, dim blue-grey for light sleep, a brighter grey for REM, a cold flicker at 02:15, red to amber to white at the end, where the lamp stands on it. The quote under the band fades out before the lamp leaves, so the lamp never crosses it | dusk, pool .3 | | `data-el-anim` (`--draw`), `data-el-reveal` |
| 5 | Made to keep (`#lamp`) | 4 | yes | The lamp, 66 vh, comes apart from the first frame of the pin, parts travelling about 27 vh: glass, brass collar, the ring of 96 LEDs lit and lighting the glass's underside and the end grain, the lid off the radar board; labels at 17 px follow their parts (phone: one label at a time right under the lamp); then it goes back together. The heading fades in only once the scene has pinned and the lamp has arrived | near dark, the ring is the light | | page JS (`--sep`), `data-el-reveal` |
| 6 | Reserve, 22:30 again (`#reserve`) | natural | no | The lamp returns to reading light at 2,700 K, the Reserve button in its pool; ash or walnut changes the wood in place; magnetic pull limited to about 6 px | `I` .95, `R` 1.3 | magnetic button, glass tap | `data-el-count`, `data-el-magnetic` |
| 7 | Footer | natural | no | "It is half past ten. The lamp starts to dim." The founder's sentence, set in the reserve's right column on desktop, clear of the lamp's cord. The pool narrows | `R` -> .9, `I` -> .7 | | |

Phone: designed, not stacked. Hero: the lamp in the top half below the nav, copy below the base,
the gesture taught once at the glass after the opening. Night: the same pinned walk; the window
sits right, above the bed, the lamp bottom left on its table; each caption parks at the left margin
while its panel passes. Sunrise: the lamp centred, lux counter above it; it steps to the bottom
right for the waking, large (32 vh) so the waking screen has no empty middle; the morning bed keeps its proportions (its own viewBox). App: a small lamp
standing on the band. Anatomy: lamp in the upper middle, one label at a time under it. Small
phones (360x640): the hero lede, the dusk lede, the app lede, the figure labels and the app
sentence are dropped.

Reduced motion and no JavaScript: the still page. No canvas; each section paints the light it
would have; the lamp is drawn in the hero, lit in the sunrise, separated in the anatomy and in
reading light at the reserve (clones without ids); the band of light is shown whole.

## Checks against 03-scenes.md

1. One horizontal walk, a drawn place: the bed and the body under the duvet run the whole strip;
   the largest drawn objects are the lamp (about 46 vh) and the bed (the lower 40 vh, full width).
2. Handovers: evening -> night, the readout leaves before the night arrives, the window fades in
   in place, the bed arrives from the right already moving; night -> sunrise by overlap .5, the
   night fades while the ember starts in the glass; the lamp is never off screen.
3. Climax 5 viewports of pin, three colour stages, the amber poster held about a viewport.
4. No light-to-dark cross-fade: darkness arrives because the light leaves.
5. After the climax the idea keeps acting: the morning is warm on the lamp's side with its shadow;
   the app dims the room so the band glows; the anatomy is lit by the lamp's own ring.

## Rejected in this round

- The moth flock (round 1): specks a visitor does not notice, and flies on a bedroom page.
- Engine themes and the `dawn` flood: a colour swap next to a product that emits light reads as
  two unrelated events; the canvas light replaces both.
- The hypnogram with axis labels and the row of giant timestamps: a sleep dashboard.
- Round 2's sleeper as one 2 px breathing line (it read as a seismograph), its window and phone as
  small line icons, and the navy and lavender ribbon blocks (a bar chart in foreign colours).
- The floating app card, the 1/2/3 parts stepper, variant thumbnails and the giant wordmark.

## Polish after the four-site audit (w4)

- Night: the duvet has three tones, a moonlit crest line runs along every fold, her arm lies out
  over the cover with the hand open, a second hand holds the phone at 02:15, and the moon's patch
  is brighter and crosses about half the screen.
- Handover: the bed runs to the end of the track (no hard foot, short `n-end`), the lamp travels
  to the centre from 84 % of the night, and the ember starts at 78 %, so no frame is empty.
- Anatomy: 3.6 screens (was 4). The parts come apart one at a time (glass, ring, board, base),
  each with its label, with a short rest between steps; the heading arrives at 1 to 7 %.
- Phone: one part label at a time (the old one is hidden at once, the new one fades in), and the
  hero copy wipes out at 5 to 14 % before the dusk headline starts at 16 %.
