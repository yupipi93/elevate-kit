# Raíz: verification

Built in single-agent mode. The two audits below are separate written passes by the same agent
that built the site, each starting from its brief in `06-verify.md` and the files only. They are
**not independent**: read them as a self-review, not as gate 3.

## Gate 1: check.py (final run)

```
python3 kit/tools/check.py all kit/examples/raiz --out film6 --port 8353 --timeout 1800
```

```
PASS  lint.csp-inline-script   no inline script or on* handler (1 page(s))
PASS  lint.csp-style-attribute no style attribute (1 page(s))
PASS  lint.csp-style-element   no <style> element (1 page(s))
PASS  lint.external-host       no external host in src, href or url() (1 page(s))
PASS  lint.missing-asset       every local reference exists (1 page(s))
PASS  lint.fonts-exist         every @font-face file exists (1 page(s))
PASS  lint.meta-viewport       meta viewport present (1 page(s))
PASS  lint.lang                lang attribute on <html> (1 page(s))
PASS  lint.one-h1              exactly one h1 (1 page(s))
PASS  lint.img-alt             every image has alt (1 page(s))
PASS  lint.img-dimensions      every image has width and height (1 page(s))
PASS  lint.theme-toggle        a visible theme toggle hook (1 page(s))
PASS  lint.reduced-motion      reduced motion handled (1 page(s))
PASS  lint.keyframes-layout    keyframes animate only compositor properties (1 page(s))
PASS  lint.no-lorem            no placeholder text (1 page(s))
PASS  lint.long-dash           no long dash (character, HTML entity or escape) (1 page(s))
PASS  lint.page-weight         heaviest page index.html is 952 KB
PASS  lint.asset-size          largest file ../../fonts/files/newsreader-latin-italic.woff2 is 147 KB
PASS  film.frames              38 desktop + 31 phone frames
PASS  live.intro               30.1 % of the viewport changed in the opening (20 frames over 19.5 s after fonts were ready), idle page later: up to 1.2 %
PASS  live.pointer             with the pointer, 9.7 levels more change near it than far (alone: -1.0), 45.3 overall (alone: 1.8), share of ink that went where the pointer went 0.22 (legs 0.23 and 0.21)
PASS  live.states              24 distinct visual states over 38 scroll stops (page 17423 px tall); the page changed in place at 35 stops
PASS  live.pinned              div.el-stage held its position for 6.0 viewports (y 2688 to 8064) through 13 states of its own content
PASS  live.axis                div.el-track moved 6883 px sideways (4.8 viewports) while the page scrolled, 1.10 px per scrolled px
WARN  live.pacing              scripted scroll of 3600 px: median 6 fps, p95 frame 333 ms, 100 % frames over 50 ms
PASS  live.reduced-still       with prefers-reduced-motion: reduce, 0.00 % of the viewport changed between two frames 1 s apart
PASS  live.reduced-content     4315 of 4319 visible text characters (with motion, after scrolling: 2528), ratio 1.71
PASS  live.phone-overflow      no horizontal page overflow at 390 px
PASS  live.phone-taps          22 tap targets, all at least 24 px
PASS  live.phone-text          no clipped text at 390 px
PASS  live.nojs-content        without JavaScript 3830 visible text characters, with JavaScript 2528, ratio 1.52
PASS  live.console             no console errors (served with the strict CSP)
PASS  live.failed-requests     no failed requests
PASS  live.external-requests   no external requests
Result: PASS (0 failed, 0 inconclusive, 1 warnings, 33 passed). Exit 0.
```

History of the gate. Run 3 failed `live.pointer` (the first bunting answered the hand only near
the strings, at the top of the screen) and `live.phone-taps` (18 px checkboxes). Run 4 stopped
with exit 3: the browser hit the default 600 s timeout during the film, with the machine at load
36 from other agents' checks. Run 5 (`--timeout 1800`) failed only `live.pointer`, after the tug
was added but before the flags bunched. Run 6, above, passes.

The pacing warning is not trusted either way: during every run the machine carried 12 to 18 other
headless Chromes (load average 32 to 36 on 8 threads). The page writes only transforms, opacity
and custom properties per frame, the field draws about 110 flags with no allocation in `step`,
and the canvas DPR is the engine's. Smoothness on a real machine is **not verified**.

## Films looked at

Film 1 and 2 (earlier sessions, notes in KIT-FEEDBACK), film 3 (`film3`),
film 6 (`film6`), each through contact sheets of six desktop and eight
phone frames; plus targeted probe shots of the pointer tug, dark mode, phone fixes and reduced
motion. Fixes that came from film 3: phone sign-up form wider than the screen, the bonfire off
centre on the phone, a comma alone at the start of a line in the numbers sentence, unreadable
painted letters (street sign, plaque, shutter) in dark mode.

## Gate 2: the rubric (from the film 6 frames)

| # | Question | Score | Evidence |
|---|---|---|---|
| 1 | The one idea | 2 | "You walk down calle Moradas, and when Lola lifts the shutter of number 14 its light becomes the page." Frames desktop-008 to desktop-023 tell it without words. |
| 2 | What is remembered | 2 | The shutter rising and the yellow doorway taking the screen: desktop-020, 021, 022, 023. |
| 3 | The scroll changes the world | 2 | Rubble leaves the lot and beds grow (desktop-002 to 005); paper to `luz` (023); `luz` to `verbena` night (029); back to whitewash (036). |
| 4 | Axis change that means something | 2 | The street is a row of real places with hours, 8:00 to 18:00, and a sun that crosses it (desktop-009 to 017). |
| 5 | The flood is the carrier | 2 | The flood is the lit doorway of number 14, the end of the street (desktop-022 to 023). |
| 6 | Pointer answer of the subject | 2 | The hand catches the garland and pulls it down; flags bunch and flash. Not in the film (it has no pointer); probe shot `tug` with the pointer at the lede, and `live.pointer` 9.7 levels near vs far. |
| 7 | The opening arrives | 1 | `live.intro` measures 30 % change, strings snap and flags drop; the film shows only the settled frame (desktop-000), and the phone film never shows the intro (once per session). |
| 8 | Could a screen sit elsewhere | 1 | The street, the lot and the shutter could not. The money bar (desktop-027) and the form (desktop-034) could sit on any association site. |
| 9 | Anti-patterns | 2 | None found by name. Invented names and figures are there by the task's own rule, listed in BRIEF.md and said in the footer. |
| 10 | Copy concrete and human | 2 | "Carmen abre la verja a las ocho", "la escalera de cuatro metros, 61 préstamos" (desktop-011, 013), the numbers sentence (024). |
| 11 | Phone designed | 1 | Pinned street with one façade per screen, plan above its sentence, one-column numbers (phone-004 to 019). But in phone-007 and phone-008 two notes compete at the top and are cut at the edges while panels slide. |
| 12 | Next to Daylight | 1 | Same level of intent in the street and the shutter; two rough handovers lower it: an almost empty frame before the street (desktop-006, only the sun and a stray kicker), and a full yellow frame with nothing on it (desktop-023). |

Total **20 / 24**, no zero. Lines 8, 11 and 12 share one reason: the handovers and the "data"
screens are less designed than the street.

## Technical pass (self-review, not independent)

Done: everything `check.py` covers; light and dark at 1440 (probe shots, after fixing the painted
letters); 390 px phone in light and dark; reduced motion at 1440; JavaScript off (`live.nojs`);
form states read in `js/raiz.js` (empty name, empty contact, success message, button disabled
after success, `role="status"` with `aria-live`); one h1 and heading order h1, h2, h3 x5, h2 x4;
`:focus-visible` outline in the accent; no long dash in any file; nothing from another host.

Findings, all low:

- `input#f-contacto` has `autocomplete="email"` while it accepts a phone too: browsers will only
  offer emails. Leave or drop the hint.
- In reduced motion the engine lays the street out without the pin and the façades leave tall
  empty gaps between them (probe `r1`): readable, not designed.
- Notes' tape renders as round blobs in dark mode (probe `d1`), rectangles in light.
- While the garland is pulled over a headline, the flags pass behind the text; the halo keeps it
  legible, but a reader who rests the mouse on the headline gets moving colour behind it. Resting
  on links, buttons, fields and notes releases it.

**Not verified**: a keyboard walk in a real browser, 360, 768 and 1920 px widths, 200 % zoom,
resizing while pinned, a page loaded mid-scroll, a slow first load, a real touch device, and
frame pacing on an unloaded machine.

## Creativity pass (self-review, not independent)

1. The idea from the frames alone: a walk down one Spanish street from the garden gate to the
   association's door, whose shutter opens into light. Clear.
2. The moment: the green shutter with "Raíz" painted on it going up (desktop-020 to 022).
3. Opening: present and the subject's own (bunting strung over the street), but quiet in the
   film. Scroll story: present. Axis change: present and meaningful. Flood: present, the
   subject's own object. Pointer: present and the subject's own.
4. Anti-patterns by name: none.
5. Resemblance: the flat façades recall editorial illustration of Spanish streets; not a template.
6. Phone: designed, with two rough frames (phone-007, 008).
7. Intended and not fully visible: "the sky warms per panel" became a sun disc; the colour gain of
   the bunting with scroll is visible (desktop-000 pale, desktop-024 full) but subtle.

Score: **7 / 10**. The street and the shutter would be shown to someone; the rest is competent.
Three changes that would raise it most, not built in this pass:

1. Fill desktop-023: let the bulb of the doorway stay as a small object at the centre while the
   yellow takes the screen, so the flood carries something to the next scene.
2. Replace the lead spacer of the street (desktop-006) with the lot's fence sliding away, so the
   handover from the lot to the street is a single motion.
3. Draw the money as objects of the place (four labelled jars on the pegboard shelf, filled by
   scroll) instead of a bar, so desktop-027 could not sit on another site.
