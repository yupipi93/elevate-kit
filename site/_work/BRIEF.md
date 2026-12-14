# BRIEF: the Elevate 2 home page (elevate.scv.multitecua.com)

Case: new site, in `site/` of the elevate repository [from the order]. Built by `build/build.py`
into `dist/` with the kit served beside it at `/kit/` [from build.py].

## The user's order (verbatim, condensed by the main session, 12 and 13 Dec 2026)

"The Elevate page, this second version, must be an example of it. An impressive example, the page
itself. Also show the example pages, each adapted to its style. A user arrives, knows what it is,
simply copies a small prompt. Super simple." [from the order]

## Subject and visitor

- What: Elevate 2, a free kit (engine, playbook by sector, crew of roles, check tool, four example
  sites) that any AI coding agent downloads from one short prompt and uses to build a website that
  performs like the owner's references, then reviews, audits and reworks it on its own. [SPEC 2, 6]
- Visitor: a person who wants a better website and has an AI agent (Claude Code, Codex, Cursor, any
  session). Not necessarily a developer. [from the order]
- The one action: copy the one-line prompt. Second: open an example. Third: download the zip. [SPEC 6]

## Real content (counted)

- The one-line prompt, filled by the build: `{{prompt}}` (1 line). [build.py PROMPT_LINE]
- Served paths: `/prompt.md`, `/elevate-kit.zip` (`{{zip_size}}`), `/health.json` (sha256),
  `/kit/ELEVATE.md`, `/llms.txt`, `/examples/<name>/`. [SPEC 6]
- Version `{{version}}`, release `{{release}}`, `{{kit_files}}` kit files, sha256 `{{sha256}}`. [build.py]
- The automatic process, 8 stages: intake (BRIEF.md, guesses marked [assumed], one question only when
  there is no subject), three blind concepts, storyboard, build, technical review, creativity audit on
  film frames (1 to 10, needs 8), rework, report; at most three rounds. [kit/crew/README.md]
- First passes score about 6 of 10 (four sites, 6.0 to 6.6): the loop exists for that. [ELEVATE.md, crew]
- Four examples (each has its own STORYBOARD.md), real one-line ideas: [kit/examples/*/STORYBOARD.md]
  - Selva: houseplants for flats, Manchester. A descent from sunlit canopy to the forest floor, whose
    last patch of light is the window of your flat.
  - Lumen: a bedside lamp that wakes you with light. The lamp is the only light of the page; one night
    passes sideways.
  - Raíz: a neighbourhood association, Las Eras. A street walked at six in the afternoon until the
    shutter of number 14 rolls up.
  - Marea Studio: brands for restaurants, festivals and night trains. The tide comes in; each client is
    a sea of its own colour.
  - All four are invented clients made to test the kit; the page says so. [kit/examples BRIEFs]
- What the kit holds: `engine/` (elevate.css, elevate.js, elevate-fields.js, API.md), `playbook/`
  (direction by sector, concept, scenes, art, craft, verify, panels, anti-patterns), `crew/` (intake,
  modes, six role prompts, a Workflow script), `tools/check.py` (lint, film, measured liveness),
  `examples/`, `fonts/`, `templates/starter/`. [kit tree]
- Works with: any agent that can read a URL and write files; Python 3.8+ and Chrome for the check
  tool; without a browser it runs lint only and says nobody looked. [kit/crew/modes.md]

## Direction

- Sector: derived, "a tool that makes other people's pages perform". Mood: assured, light, alive.
- Look: Wispr Flow [owner's reference]: cream paper, near-black ink, one deep green, an italic serif for
  the words that carry feeling, rounded sheets. Instrument Serif (display, italic) + Figtree (text),
  both in `kit/fonts`. [assumed]
- Never: monospace headings, terminal windows, ASCII, blueprint or dot grids, giant-type lists, card
  grids, dense catalogues. The prompt is one real code line, set as a precious object. [SPEC 1]

## Language and modes

English by default, Spanish switch (remembered, `html lang` updated). Light and dark. Phone 390x844
and 360x640. Strict CSP from `deploy/headers.conf` (no frames, no inline code), no external request.

## Assumed

- The page invents no testimonial, user count or score beyond the real ones above. [assumed]
- "Website: <...>" in the prompt stays as the build writes it. [assumed]
- The examples are shown as filmed stills taken from the examples themselves (the CSP has no
  `frame-src`, so no live iframes). [assumed]
