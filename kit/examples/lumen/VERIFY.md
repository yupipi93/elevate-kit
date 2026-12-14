# Lumen: verification (round 2)

Round 2 rebuilt the page after the creativity audit `.audit/handoff/creative-lumen-r1.json`
(score about 6). One agent did the rebuild and these checks. They are **not an independent
review**: the next creativity audit decides the score.

## Gate 1: `check.py all`

Command: `python3 kit/tools/check.py all kit/examples/lumen --port 8362 --out <scratch>`.

Exit 0 on the final code:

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
  PASS  lint.climax-length       the flood scene is long and held (1 page(s))
  PASS  lint.steps-length        stacked steps stay short (1 page(s))
  PASS  lint.page-weight         heaviest page index.html is 949 KB
  PASS  lint.asset-size          largest file ../../fonts/files/newsreader-latin-italic.woff2 is 147 KB
  PASS  film.frames              95 frames in 2 strip(s), contact sheet film/film.html
  PASS  film.empty.desktop       49 desktop frames, every one shows content
  PASS  film.still.desktop       desktop: no stretch of 1.5 viewports or more without a visible change
  PASS  film.empty.phone         46 phone frames, every one shows content
  PASS  film.still.phone         phone: no stretch of 1.5 viewports or more without a visible change
  PASS  live.intro               9.2 % of the viewport changed in the opening (3 frames over 3.2 s after fonts were ready), idle page later: up to 0.0 %
  PASS  live.pointer             canvas.el-field-canvas in [data-el-field=room] (1440x900 px visible) (the engine's fields stepped at 60 Hz): with the pointer, 0.5 levels more change near it than far (alone: 0.0), 6.9 overall (alone: 0.0), share of ink that went where the pointer went 0.07 (legs 0.03 and 0.10); answers: the whole canvas changes
  PASS  live.states              16 distinct visual states over 50 scroll stops (page 22451 px tall); the page changed in place (not by plain scrolling) at 44 stops
  PASS  live.pinned              div.el-stage held its position for 5.0 viewports (y 4032 to 8512) through 11 states of its own content
  PASS  live.axis                svg moved 6509 px sideways (4.5 viewports) while the page scrolled, 1.21 px per scrolled px
  WARN  live.pacing              scripted scroll of 3600 px: median 3 fps, p95 frame 583 ms, 71 % frames over 50 ms
  PASS  live.reduced-still       with prefers-reduced-motion: reduce, 0.00 % of the viewport changed between two frames 1 s apart (worst of top and middle; canvas: None, None)
  PASS  live.reduced-content     3576 of 3613 visible text characters (with motion, after scrolling: 2370), ratio 1.51
  PASS  live.phone-overflow      no horizontal page overflow at 390 px
  PASS  live.phone-taps          13 tap targets, all at least 24 px
  PASS  live.phone-text          no clipped text at 390 px
  PASS  live.nojs-content        without JavaScript 3538 visible text characters, with JavaScript 2370, ratio 1.49
  PASS  live.text-size           all body copy at 16 px or more, desktop and phone
  PASS  live.text-contrast       every text element reaches 4.5:1 (large text 3.0:1) at some scroll position, opacity included
  PASS  live.text-collision      no two visible text boxes overprint, desktop and phone, inside pins and overlaps
  PASS  live.text-edge           every text element is seen whole at some scroll position
  PASS  live.strip-cards         track 1: 5 panels, widths 749 to 1699 px, 4 anatomies
  PASS  live.console             no console errors (served with default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; manifest-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none')
  PASS  live.failed-requests     no failed requests
  PASS  live.external-requests   no external requests
Result: PASS (0 failed, 0 inconclusive, 1 warnings, 44 passed). Exit 0.
```

The machine was shared with other agents' headless Chromes all through this round (load average
20 to 50 on 8 threads). Two checks depend on timing:

- `live.pacing` (median 2 to 10 fps while scripted scrolling) is a warning, not a failure. The
  page has no GPU here; the costly layers are named in KIT-FEEDBACK item 12.
- `live.intro` failed once at 0.0 % with only 3 screencast frames while the load average was 35.
  On the final code it passed in four runs, the gate run above included (3.6 %, 5.3 %, 9.2 %,
  18.3 %). One revision earlier, with the same opening, it passed twice (14.4 %, 23.6 %).

## Gate 2: the film and the opening, looked at

- Film strips, desktop and phone, looked at three times (rounds f1, f2 and f3 to f4), each time
  fixing what they showed. The fixes are listed in STORYBOARD.md and KIT-FEEDBACK.md.
- The opening, frame by frame (`film --opening`): on the phone it shows the black room, the
  outline drawing, the glass lighting with a burst, the pool spreading and the words arriving.
  Desktop screenshots run at 250 ms steps and catch only the start and the end on this machine.
- The axis change at fine steps (300 px, phone): the hand-over from the dusk to the night strip,
  every caption parked and whole, the hand-over from the strip to the sunrise.

## Gate 3: the basics, by hand

| What | How | Result |
|---|---|---|
| Keyboard | Tab 24 times on desktop (`keys.py`) | skip link, nav, mode, Reserve, the glass button, hero actions, then the reserve controls. Each focused element is on screen at full opacity. The pinned scenes hold no controls |
| Phone 390x844 | film and screenshots at 300 px steps | designed per scene; captions parked; the moon clear of the captions |
| Small phone 360x640 | screenshots every 4 % of the page | readable; the moon lowered to 48 vh after the first pass showed it on a caption |
| Reduced motion | `live.reduced-still`, `live.reduced-content` | 0.00 % idle change; the still page shows 3576 of 3613 characters |
| JavaScript off | `live.nojs-content` | 3538 visible characters |
| Console | `live.console` | no errors under the strict CSP |
| Layout jump on load | the headline box and the lamp's rect read every 200 ms from load (`jump.py`) | unchanged from the first reading (590x238 and 528 px wide) |
| Dark mode | screenshots after the mode button | the room dims and the morning turns parchment; the accent stays amber (it was mint before this round, from the engine's dark block) |
| Typos, dashes, first person plural | grep and a doubled-word scan | none found |

## Not verified

- Real devices and a real GPU: every number here comes from headless Chrome with software
  rendering on a loaded machine.
- Screen readers: the markup carries `aria-hidden` on the drawings and `role="status"` on the
  reserve message, but no screen reader was run.
