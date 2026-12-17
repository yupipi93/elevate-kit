# 06 Verify: the check tool, the rubric, the two auditors

Read when the build is complete. Three gates, in this order. A site is not done until all three
are passed, and the builder is never the judge of gates 2 and 3.

1. The machine: `tools/check.py all` exits 0 (a tool: gate 1 of `crew/tool.md` T5; `check.py all` on
   a tool's folder runs the story checks and can never pass).
2. The rubric: filled honestly from the film, 32 of 38 or more, no zero, and lines 13 to 19 at 2.
3. Two independent auditors: no high finding, creativity 8 of 10 or more.

In the crew (`crew/README.md`) gate 3 is Stages 4 and 5: `crew/reviewer.md` and
`crew/creativity-auditor.md` wrap the two briefs below in ready prompts, add the scoring scale and
the JSON verdicts, and score against rubric lines 13 to 19. The loop at the end of this file is
Stage 6, capped at three audit rounds.

A tool (`Kind: tool`): gate 1 runs `check.py` with `--profile panel` (lint with `--root`, film with
`--wait-for` and `--steps`), gate 2 is the operator rubric, and both are in `07-panels.md`,
"Verifying a tool". Gate 3 and the loop follow `crew/tool.md`. The scroll-story checks in the table
below (`live.intro`, `live.pointer`, `live.states`, `live.pinned`, `live.axis`, `live.strip-cards`,
`lint.climax-length`, `lint.steps-length`) do not apply to a tool.

## Gate 1: check.py

Python 3.8+, no packages. It finds Chrome or Chromium itself (`--chrome <path>` or `CHROME_PATH`
to point at one). A directory target is served locally with the strict Content-Security-Policy.

```
python3 elevate-kit/tools/check.py lint <site-dir>                 # seconds, no browser: run after every edit
python3 elevate-kit/tools/check.py film <site-dir> --out film      # frames every half viewport + film/film.html
python3 elevate-kit/tools/check.py film <site-dir> --out film-open --opening   # also the first 3 s, every 250 ms
python3 elevate-kit/tools/check.py film <site-dir> --out film-dark --dark      # the same film in dark mode
python3 elevate-kit/tools/check.py live <site-dir>                 # measured liveness
python3 elevate-kit/tools/check.py all  <site-dir> --out film      # all three; exit 0 only if nothing fails
```

Options: `--json` (one report on stdout), `--only intro,pointer,scroll,pacing,gpu,reduced,phone,nojs,craft`
(some `live` groups), `--strict-fps` (slow frames fail instead of warn), `--timeout <s>`,
`--port <n>`; for `film` and `all`: `--dark`, `--opening` (virtual time, so a slow machine films the
same frames), `--device desktop|phone` (one device, for quick iterations). Exit codes: 0 pass, 1 a
check failed, 2 bad target, 3 no browser, 4 nothing failed but a check was INCONCLUSIVE (the machine
was too slow to decide: re-run it, on a quieter machine if possible). With exit 3, run `lint`, say in
the report that `film` and `live` could not run, and do not claim done. A timing check that fails once
on a loaded machine is re-run before it is believed.

Each line of output is `STATUS  id  summary`; a `FAIL` or `WARN` adds `threshold:` and `fix:`.
Do what `fix:` says, then run again. Never edit the tool or its thresholds to pass.

| Check id | It measures | Usual cause of a fail |
|---|---|---|
| `lint.csp-inline-script`, `lint.csp-style-attribute`, `lint.csp-style-element` | No inline script, `style=""` or style block | Numbers belong in `data-el-*`, rules in the CSS file |
| `lint.external-host`, `live.external-requests` | Nothing loads from another host | A font or image linked from a CDN: download it |
| `lint.missing-asset`, `lint.fonts-exist`, `live.failed-requests` | Every referenced file exists | A wrong relative path |
| `lint.one-h1`, `lint.lang`, `lint.meta-viewport`, `lint.img-alt`, `lint.img-dimensions` | Document basics | A second `h1` inside a scene |
| `lint.theme-toggle` | A light and dark button is present | See the mode toggle in `engine/API.md` section 2 |
| `lint.reduced-motion`, `lint.keyframes-layout` | Motion is guarded and animates no layout property | Own keyframes on `width`, `top`, `margin` |
| `lint.no-lorem`, `lint.long-dash` | Real copy, no long dash | Placeholder text left in |
| `lint.asset-size`, `lint.page-weight` | Files under 600 KB, page under 3 MB | A photo that was not resized |
| `lint.climax-length` | The scene holding the flood has `data-el-length` 4 or more | A climax that is over in two viewports (`03-scenes.md` rule 11) |
| `lint.steps-length` (warn) | A stacked steps scene is at most 3 long | The pinned card swap (`03-scenes.md` rule 7) |
| `film.empty.<device>` | Every film frame has at least 0.5 % of its pixels off its background | An empty handover, a flat flood, a wide lead spacer (rules 2, 4, 13) |
| `film.still.<device>` | No 1.5 viewports of scroll with the same picture | A steps scene that only swaps text, a hold with no event (rules 1, 7, 13) |
| `live.intro` | The first 3 s change at least 2 % of the screen, more than the idle page | No `data-el-intro`, or the hero has nothing to move |
| `live.pointer` | A pointer path changes the background at least twice as much as idle | The field ignores the pointer (`stream`, `nebula`, `light` alone) |
| `live.states` | 4 or more distinct visual states along the scroll | No world change: add the flood and a theme |
| `live.pinned` | A stage holds for a viewport while its inside changes | No `data-el-scene`, or `overflow: hidden` on an ancestor |
| `live.axis` | Scroll moves content sideways by half a viewport or more | No horizontal scene, or a track too short |
| `live.console` | No console error | Read the `[Elevate]` line: it names the element and the fix |
| `live.pacing` | Median 50 fps, under 5 % long frames (warns on slow machines) | Too many agents, a blur over a moving canvas |
| `live.gpu-effects`, `live.filter-churn`, `live.gpu-layer-size` (warn) | No mask, blend or backdrop filter on a moving or oversized element; no filter or mask value changing while scrolling; no moving layer over 2.5 screens | A masked strip moved by `data-el-anim`, `blur` or `brightness` in `data-el-anim`: it blinks on real GPUs only (`05-craft.md` C5) |
| `live.gpu-memory` | GPU texture at any scroll position, on a 1920 by 1080 window at 2x, at most 256 MB (over 128 warns); names the scroll position and the five largest layers | Big moving pictures as CSS backgrounds, a scale animation on painted content: put the art in a canvas of small fixed pixel size (`05-craft.md` C5) |
| `live.reduced-content`, `live.reduced-still` | With reduced motion all text shows and nothing moves | `var(--p)` without `, 1`; own CSS animation without a guard |
| `live.phone-overflow`, `live.phone-taps`, `live.phone-text` | No sideways scroll at 390 px, targets 24 px, text readable | A fixed width, a stage taller than the screen |
| `live.nojs-content` | 90 % of the text shows without JavaScript | Content created in JS or inside `data-el-art` |
| `live.text-size` | Body copy (40 characters or more) at 16 px or more along the whole scroll, desktop and phone; under 15 fails | Small notes in panels, captions (`05-craft.md` C1) |
| `live.text-contrast` | Each text reaches 4.5:1 (3:1 from 24 px), opacity included, at its best moment | Faint text, opacity on muted copy (C2) |
| `live.text-collision` | No two visible text boxes overprint, inside pins and overlaps, desktop and phone | An incoming headline over outgoing copy (C3, rule 2) |
| `live.text-edge` | Every text is seen whole at some scroll position | Panel notes wider than the phone screen (rule 14) |
| `live.strip-cards` | The horizontal panels differ in width and in anatomy; equal widths and one anatomy fails | A row of cards moving sideways (rule 3) |

A pass here means the page moves and breaks nothing. It does not mean the page is good.

### Look at the film

Open every frame in the `film` folder (desktop and phone), in order. This is not optional and a
summary of the file names is not looking. For each frame ask:

- Is anything cut, overlapping or unreadable? Is a stage empty?
- Would this frame alone tell which subject the site is about?
- Is it different from the frame two before it? Three similar frames in a row is a dead stretch.
- On the phone: does everything fit in the stage, with text at 16 px or more?
- Without reading a word: what object changed since the last frame? If only text changed, the scene
  tells instead of performing (`02-concept.md` P1).

Also look at the opening strip (`--opening`): the stage arrives first, then the headline, then the copy
and actions (`03-scenes.md` rule 15); and at the dark film (`--dark`). The tool does not move the
pointer in the film: open the page and move it yourself, slowly, fast, then still.

Also run the page once with `?el-debug` (scene bounds and progress), `?el-reduced` (the still
version) and `?el-intro` (replay the opening), in light and in dark mode.

## Gate 2: the self-critique rubric

Fill it in writing, in `VERIFY.md`, after looking at the film. Score each line 0, 1 or 2 and cite
the frame that proves it. Under 20, or any 0: go back to the phase named in the last column.

| # | Question | 0 | 2 | If low, go to |
|---|---|---|---|---|
| 1 | What is the one idea, in one sentence? | Cannot say, or it fits any site | A visitor could repeat it | `02-concept.md` |
| 2 | What does the visitor remember ten minutes later? | "Nice colours" | One named moment | `02-concept.md` |
| 3 | Does the scroll change the world or only move it? | Sections slide past | Colours, axis and carrier transform | `03-scenes.md` |
| 4 | Is there an axis change, and does it mean something? | None, or arbitrary | The content is a row or a timeline | `03-scenes.md` rule 3 |
| 5 | Is the flood the carrier, and is it the reveal? | A fade, or a plain shape | The subject's object fills the screen | `03-scenes.md` rule 4 |
| 6 | What answers the pointer, and is it the subject's own? | Nothing, or generic dots | A skin and a behaviour that belong | `01-direction.md` |
| 7 | Does the opening arrive (burst, then settle)? | It fades in, or just is | Rush, brake, calm idle | `engine/API.md` section 7 |
| 8 | Could any screen sit on a competitor's site unchanged? | Most could | None could | `01-direction.md`, `04-art.md` |
| 9 | Is anything from `anti-patterns.md` on the page? | Two or more | None | `anti-patterns.md` |
| 10 | Is the copy concrete and human? | Slogans, adjectives | Facts, numbers, a voice | `05-craft.md` |
| 11 | Is the phone a designed version? | A squeezed desktop | Every stage fits and performs | `03-scenes.md` phone table |
| 12 | Would it survive next to Daylight? | Looks like a template beside it | Different, but the same level of intent | all |

Lines 13 to 19 are the seven reasons every first-pass site scored about 6 of 10. Each must score 2
(a 1 is a fail of the gate, like a 0), with the frame that proves it.

| # | Question | 0 | 1 | 2 (the pass mark) | If low, go to |
|---|---|---|---|---|---|
| 13 | With every word blurred, can the story be followed frame to frame? | Cards and headlines only | Half the scenes | Every scene changes an object (cite the frames) | `02-concept.md` P1 |
| 14 | Is the horizontal scene a place travelled through? | A row of same-shaped cards | Cards on a ground | One ground, varied panels, art over half the viewport, a change along it | `03-scenes.md` rule 3 |
| 15 | Is the climax long and held, with content on the flooded world? | Over in two frames, or flat colour | Long but empty | 4 vh or more, the new world held with content and depth | `03-scenes.md` rules 4, 11 |
| 16 | Does the pointer move the subject's own object, visibly? | Nothing, or specks | Visible but generic | The carrier or material answers, noticed at a glance (cite a frame or the live page) | `04-art.md` A3 |
| 17 | Is any frame of the film empty, or the same picture for 1.5 viewports? | Two or more | One | None, desktop and phone (`film.empty`, `film.still` pass) | `03-scenes.md` rules 2, 13 |
| 18 | Is every text large and solid? | Body under 15 px or faint | One small note | Body 16 px or more, contrast passes, no overprint (`live.text-*` pass) | `05-craft.md` C1 to C3 |
| 19 | Is the phone a designed version? | Stacked: the walk and the colour changes are gone | Squeezed | Pins kept, the walk walks, every stage fits | `03-scenes.md` rule 14 |

Honesty rules: score from the frames, not from the code or the intention. A moment that exists
in the code but is not visible in a frame scores 0. If two lines score 1 for the same reason, that
reason is the next thing to fix. For every horizontal panel write what is on screen besides text. The
first builders gave themselves 2 on nearly every line for pages the auditors scored 6: a self-score is
provisional, and a single agent reports its audits as provisional (gate 3), never as independent.

## Gate 3: independent auditors

Two fresh agents that did not build the site, read-only, launched after gate 1 passes. Give them
the site folder, `BRIEF.md`, `STORYBOARD.md` and the film. Never tell them it works or what to
find. "Nothing found" is a valid answer. A single agent runs each audit as a separate pass that
starts from the brief below and the files only, and reports both audits as provisional: it may sign
gate 1 and the rubric, not gate 3.

### Brief: technical auditor

```text
You are an independent, read-only technical auditor of the website in <site-dir>, built with the
Elevate kit in <kit-dir>. Read <site-dir>/BRIEF.md and STORYBOARD.md for the intent, then every
HTML, CSS and JS file of the site, and elevate-kit/engine/API.md section 13 (common mistakes).
Run: python3 <kit-dir>/tools/check.py all <site-dir> --out <scratch>/film --json (a tool: the T5 commands)
Then test what the tool does not: keyboard walk (tab order, visible focus, the mode toggle, every
link); light and dark; 360, 390, 768, 1440 and 1920 px widths; the page loaded mid-scroll and
resized while pinned; reduced motion (?el-reduced); JavaScript off; a slow first load; long words
and a 200 % zoom; forms with empty and wrong input; contrast of every text and token pair (4.5:1);
alt texts; one h1 and a sane heading order; no content only inside a canvas or data-el-art;
CREDITS.md covers every third-party file; nothing loads from another host.
You may read files, run the check tool and a headless browser, write under <scratch> only.
You must never edit the site, commit, or contact anyone.
Output: findings ranked high (broken, inaccessible, content lost, CSP or external request),
medium (wrong on one device or mode), low (polish). Each with file:line or a frame, steps to
reproduce, and a suggested fix. "Nothing more found" is a valid answer; do not pad.
```

### Brief: creativity auditor

```text
You are an independent creative director judging the website in <site-dir> for one owner whose
taste is strict. You judge the result, not the effort. Read elevate-kit/playbook/anti-patterns.md
and <site-dir>/BRIEF.md. Do not read the site's code or STORYBOARD.md first.
Look at every frame in <film-dir> (desktop and phone), in order, then open the page yourself if
you can and move the pointer.
The owner's taste: the page must perform. Daylight (daylightcomputer.com) is the masterpiece: the
scroll changes the whole page and turns from vertical to horizontal. Cosmos for the arrival, Sakana
and abliteration for a background that follows the pointer, Wispr Flow for the look. He rejects
as generic: tidy card layouts with nothing new, developer-world looks (monospace, ASCII, terminal,
blueprint), lists in giant type, dense catalogues.
Answer, citing frames:
1. The one idea, in your words, from the frames alone. If you cannot state it, say so.
2. The moment a visitor will remember. If none, say so.
3. Opening, scroll story, axis change, flood, pointer answer: for each, present or absent, and
   whether it belongs to this subject or could be on any site.
4. Every anti-pattern you see, by its name in anti-patterns.md.
5. Which other site or template this resembles, if any.
6. Phone: designed, or squeezed?
7. The seven known failures, each present or absent with a frame: the idea told in text and cards;
   the horizontal act as a row of cards; a short climax; a pointer answer of a few specks; an empty
   screen at a handover; small or faint text; a stacked phone version.
8. Now read STORYBOARD.md: what was intended and is not visible?
Score 1 to 10: "would the owner call this impressive?" 8 means he would show it to someone.
5 means competent and generic. Then the three changes that would raise the score most, concrete
enough to build. Do not soften. A valid answer is "8 or more, change nothing".
```

## The loop

1. Treat findings as claims: reproduce each; reject false ones with a one-line reason.
2. Fix every high and medium finding. Apply the creativity auditor's three changes unless one
   contradicts the brief (say which and why).
3. Run `check.py all` again and look at the new film.
4. A new auditor (never the same agent) when a fix was high or the creative score was under 8.
   Stop when technical reports no high and creativity gives 8 or more. If creativity stays under
   7 after two rounds, the concept is the problem: return to `02-concept.md` with the runner-up.

## What the user receives

The site folder; `STORYBOARD.md`; `VERIFY.md` with the last `check.py` output, the rubric with
scores, both auditors' final verdicts; the film folder; `CREDITS.md`; and a list of anything not
verified or marked `[to confirm]`.
