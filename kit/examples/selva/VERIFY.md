# Verify: Selva

## Machine gate

`python3 tools/check.py all examples/selva --out <scratch>/film6 --port 8341` (run from `kit/`):

```
Result: PASS (0 failed, 0 inconclusive, 1 warnings, 33 passed). Exit 0.
```

Highlights: lint 18 of 18; page weight 870 KB; intro 21.4 % of the viewport changed; pointer 49.3 levels
more change near the pointer than far (alone 0.0); 25 distinct states over 37 stops; a stage pinned for
2.5 viewports; the track moved 3456 px sideways; reduced motion 0.00 % change; phone overflow, taps and
text clean; no JS keeps 4237 visible characters; no console errors, failed or external requests.
The one warning is `live.pacing` (median 8 fps under headless software rendering on a loaded host);
not confirmed on a real GPU.

Films: six full film rounds (film1 to film6, desktop and phone), plus one dark-mode film (film4d).

## Rubric (0 to 2, citing film6 frames)

| # | Line | Score | Evidence |
|---|---|---|---|
| 1 | One idea, held end to end | 2 | Canopy to floor to window: desktop 000 to 011 |
| 2 | Opening moment | 2 | Leaves gather into the hero, 21.4 % change |
| 3 | Scenes and axis change | 2 | Seven scenes; rooms move sideways, desktop 014 to 019 |
| 4 | Theme morph | 2 | Canopy to floor mid-descent (006 to 008), base, selva green (023) |
| 5 | Flood or reveal | 2 | Window floods (011 to 012); the orbifolia leaf floods the screen (022 to 025) |
| 6 | Living background answers the pointer | 2 | `live.pointer` PASS, ink share 0.75 along the pointer path |
| 7 | Copy is real and specific | 2 | Lux per room, prices, 11,400 and 212, bike radius, quotes |
| 8 | Imagery looks intentional | 1 | Coherent procedural set; the plants are flat illustration, not as rich as photography |
| 9 | Phone is designed | 1 | Swipe rooms with a peeking card, own hero cut; phone 013 to 014 is a near-empty flood frame |
| 10 | Reduced motion and no JS | 2 | 0.00 % change, content ratios 1.25 and 1.31 |
| 11 | Light and dark | 2 | Toggle present; dark film4d reviewed |
| 12 | Unlike the kitchen sink and the sibling examples | 2 | No orchard, sun disc, Fraunces, amber or flock |

## Technical audit pass (separate pass by the builder)

Found and fixed: hover scale fighting the engine's magnetic transform on `.btn` (now
`:not([data-el-magnetic])`); hero footnote unreadable over leaves (now on a surface chip); room
panels read as cards, not walls (now a gradient wall with a floor line); odometer gaps (tabular
Nunito); phone kicker covered by the pink anthurium (`.c7` moved); phone answer card squeezed (one
column). Left as is: pacing warning (tool environment), horizontal ratio 1.10 vs 1.5 (filed in
KIT-FEEDBACK 1.3).

## Creativity audit pass (written from the film first)

Verdict: the descent and the window are the strongest minutes, and the round leaf flood is a real
signature. Weak spots that remain: one nearly empty frame right after each flood (desktop 012,
phone 012 to 014), a seam when the leaf stage scrolls into the promise (desktop 025 to 026), and the
promise scene is mostly type on green. One copy line was fixed ("It forgives anything except a wet
pot").

## Honest limits

- Both audits were the builder's own separate passes, not independent agents, so the
  independent-auditor gate of 06-verify is not met.
- Pacing was measured only under headless software rendering.
- Dark mode was checked from one forced-dark film, not by the tool's own checks.
