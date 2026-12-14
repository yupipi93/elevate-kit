# Marea Studio: verification

Built in single-agent pass mode. The rubric and the two audit passes below are written by the
agent that built the site. They are **not independent** and do not count as gate 3. Read them as
a self-review.

## Gate 1: check.py (final run)

```
python3 kit/tools/check.py all kit/examples/estudio --out <scratch>/est-all3 --port 8375
```

```
PASS  lint.* (16 checks)       CSP, hosts, assets, fonts, viewport, lang, one h1, alt, dimensions,
                               theme toggle, reduced motion, keyframes, no lorem, no long dash
PASS  lint.page-weight         heaviest page index.html is 804 KB
PASS  lint.asset-size          largest file ../../engine/elevate.js is 137 KB
PASS  film.frames              30 desktop + 24 phone frames
PASS  live.intro               99.7 % of the viewport changed in the opening, idle page later: up to 22.3 %
PASS  live.pointer             with the pointer, 46.4 levels more change near it than far (alone: 1.9),
                               share of ink that went where the pointer went 0.68
PASS  live.states              23 distinct visual states over 30 scroll stops (page 13633 px tall)
PASS  live.pinned              div.el-stage held its position for 3.5 viewports through 8 states
PASS  live.axis                div.water.el-flooding[data-el-flood] moved 10786 px sideways
WARN  live.pacing              median 7 fps, p95 frame 400 ms (software rendering on this machine)
PASS  live.reduced-still       0.00 % of the viewport changed between two frames 1 s apart
PASS  live.reduced-content     3665 of 3850 visible text characters, ratio 1.26
PASS  live.phone-overflow      no horizontal page overflow at 390 px
PASS  live.phone-taps          11 tap targets, all at least 24 px
PASS  live.phone-text          no clipped text at 390 px
PASS  live.nojs-content        without JavaScript 3269 visible characters, with JavaScript 2920
PASS  live.console             no console errors (strict CSP)
PASS  live.failed-requests     no failed requests
PASS  live.external-requests   no external requests
Result: PASS (0 failed, 0 inconclusive, 1 warnings, 33 passed). Exit 0.
```

Note on `live.axis`: in this run the tool credited the flood element, not the reel track. The
reel does move sideways (desktop frames 005 to 012 show five panels passing), and an earlier run
(est-all2) credited `div.el-track`. The tool picks a different element from run to run. See
KIT-FEEDBACK.md 1.1.

## Gate 2: rubric (provisional, scored by the builder)

Frames are from the est-all3 film (`desktop-NNN`, `phone-NNN`) and from extra probes at 768 and
1920 px.

| # | Question | Score | Evidence |
|---|---|---|---|
| 1 | The one idea | 2 | "The tide comes in; each case is a sea of colour; high water turns the page the studio's blue." Visible in desktop-005 to 017. |
| 2 | What is remembered | 2 | The water rising over "The same four people" and leaving the page navy (desktop-014 to 017). |
| 3 | World changes, not only moves | 2 | Cream, then teal, orange, plum, tomato, sky, cream, navy (desktop-004, 006, 008, 009, 010, 011, 014, 017). |
| 4 | Axis change that means something | 2 | The five clients are a row of work, read sideways (desktop-006 to 012). Phone swipes the same row. |
| 5 | Flood is the carrier and the reveal | 1 | The tide is the subject's carrier and reveals the prices (desktop-016 to 017), but its shape is a plain wave band, not a drawn object. |
| 6 | Pointer answers with the subject's own skin | 1 | Colour chips (swatches) flock to the pointer (desktop-000, 001). The skin belongs to a studio; the flock behaviour is the engine's generic one. |
| 7 | The opening arrives | 1 | `live.intro` 99.7 %, the curtain reads "Marea". The film frame 000 shows only the settled state, so the burst is proven by the measure, not by a frame. |
| 8 | No screen fits a competitor | 2 | The case panels carry their own art and colour (desktop-007 Hondo, 009 Tren Lento, 010 Ojo de Pez). |
| 9 | Anti-patterns | 1 | None seen in the frames, but desktop-013 is a near-empty cream screen between the reel and high water: a dead screen. |
| 10 | Copy concrete and human | 2 | Names, prices (18,000, 42,000, 24,000 EUR), a phone number, "never in a meeting room" (desktop-003, 020, 022, 024, 028). |
| 11 | Phone is designed | 1 | Every stage fits at 390 px (phone-000 to 005) and the price chip turns horizontal, but the counter scene is a plain stacked text block. |
| 12 | Next to Daylight | 1 | Different from selva, raiz and lumen; the level of intent is close, the hero is the weakest screen. |

**Total: 18 of 24, no zero.** Under the 20 needed. The two reasons shared by more than one 1:
the flood and pointer use the engine's stock shape and behaviour (lines 5, 6), and the gap and
plain screens around the scene joins (lines 9, 11). Those are the next things to fix.

## Gate 3: audits (self-review, not independent)

Technical pass, from the 06 brief and the files:

- Light and dark: checked with the probe in both modes; no unreadable text found.
- Widths: 390 (film), 768 and 1920 probed. At 768 px the counter headline is cut by the arriving
  reel for one frame (a transition state, not a resting one). At 1920 the case titles sit close
  to the next panel's edge. No overflow.
- Reduced motion: `?el-reduced` shows all text, nothing moves, the flood world does not leak to
  the top of the page (the `display:none` bug in KIT-FEEDBACK 2.1 was worked around).
- No high finding found by this pass. Medium: the dead screen at desktop-013.

Creativity pass: 7 of 10 by the builder's own reading. The tide and the case colours carry the
idea; the hero and the call section are conventional.

## Not verified

- No independent technical or creativity auditor was run (gate 3 is open).
- No fresh-session review.
- No keyboard walk (tab order, visible focus, every link).
- Pacing on a real machine with a GPU: this machine renders in software (7 fps median).
- 360 px width and 200 % zoom.
- The rubric total (18) is under the 20 that `ELEVATE.md` asks for, so by the kit's own
  definition this site is **not done**.
