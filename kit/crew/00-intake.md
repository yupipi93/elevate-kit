# 00 Intake: the brief, derived, with no questions

The user gave one line, maybe less. The brief is not asked for: it is found. Read the sources below in
order, take what each gives, decide what is missing from sector defaults, write `BRIEF.md` with every
decision marked, and go on. The brief-extractor role (`brief-extractor.md`) runs this file.

## The only question allowed

Ask the user one question, and only when there is **no subject at all**: the text after "Website:" is
empty (or still the placeholder in angle brackets), the conversation names no site, product or
organisation, the folder holds no web page, README or package metadata, and there is no URL. Then ask:
"Which website: describe it in one line, or give its address?" and stop until the answer. In every
other case, never ask: decide, mark the decision `[assumed]`, and proceed.

## Which case

| Signal | Case | Output folder |
|---|---|---|
| A live URL is given, or the repo already holds a website (an `index.html`, templates, a static site or framework config) and the user says improve, redesign, elevate or nothing | **Elevate in place** | the site's own folder in the repo (never a folder that is being served live: then work in a copy, `tool.md` T0, "Where to work"); with only a URL and no source: a new static folder `./elevated-<host>/` (the live site is never touched) |
| A description of something that has no site yet, or an empty folder | **New site** | `./<slug>/` next to `elevate-kit/` (for example `./selva-site/`), or the folder the user named |

When unsure, the repo wins: a request made inside a project that holds a website is about that site.

## Resume an interrupted run

When the folder already holds work of an earlier run (`BRIEF.md`, concept files, `STORYBOARD.md`, a
built site, `audit/`), continue it: do not start again. Fix every absolute path in `BRIEF.md` to
the folder as it is now, then resume at the first stage whose output is missing or not verified
(`README.md`, the "Ends when" column). A build with no audit after it gets its gate run again first.

## Which kind

A **site** is visited. A **tool** (a dashboard, an admin panel, a monitor, a mission control) is worked
in, again and again, on data that comes from a back end. Signals, the tie-break and the four
combinations of kind and case: `tool.md`, T0. Write `Kind: site | tool` on the second line of
`BRIEF.md`. For a tool, `tool.md` T0 replaces "What must be preserved" below, decides where to work,
says what may be run, and adds a baseline that ends Stage 0.

## The sources, in order

1. **The user's sentence.** The subject, the sector, the one action, the language they wrote in, any
   name, address, colour, tone or "like X" they gave. Their words go verbatim into `BRIEF.md`.
2. **The conversation.** Earlier messages in the same session: names, decisions, things rejected,
   files already discussed. These outrank defaults.
3. **The repository at hand.** Read, do not run (a tool is run, within the limits of `tool.md`, T0):
   `README*`, `package.json` / `pyproject.toml` / `composer.json` / `Cargo.toml` (name, description,
   homepage, keywords), existing pages (`index.html`, `public/`, `src/pages`, `templates/`, `content/`,
   `_posts/`), brand assets (`logo*`, `favicon*`, `brand/`, `*.svg`), CSS custom properties and colours
   in use, `@font-face` and font files, copy in any i18n file, `sitemap.xml`, `robots.txt`, `CNAME`,
   deploy config, photos. Count the real content: products, people, dates, prices, photos,
   testimonials.
4. **The target URL** (when one is given, or found in `CNAME`, `homepage` or the README):
   - Fetch the HTML (any fetch tool, `curl -fsSL`, or `python3 -c` with `urllib`). Extract: `<title>`,
     meta description, Open Graph tags, `lang`, canonical, structured data (`application/ld+json`),
     the headings in order, nav and footer links, body copy, every form (action, method, field names),
     every third-party script (analytics, tag managers, chat, payments), images with their alt text,
     the logo (`<img>` or inline `<svg>` in the header, or the favicon), colours and fonts from the CSS.
   - With a browser: film it, desktop and phone, for the look and what must be recognisable:
     `python3 {KIT}/tools/check.py film <url> --out {WORK}/intake-film` and open the frames. With no
     browser, say in `BRIEF.md` that the target was read, not seen.
   - Save what you fetched under `{WORK}/intake/` (the HTML, the logo, a list of URLs) so later roles
     read files, not the network. Respect `robots.txt` and fetch only the pages of that one site.
5. **Sector defaults.** For everything still missing, find the sector in
   `playbook/01-direction.md` (or derive one with its "Sectors not listed" method) and take its
   audience, mood, palette logic and type pairing as `[assumed]`.

## What must be preserved (elevate in place)

List these in `BRIEF.md` under "Preserve" before any design work, and keep them:

- **URLs**: every existing page keeps its path; nothing is renamed or removed; new pages are only added.
- **Function**: forms (same `action`, `method` and field `name`s), links and anchors other sites use,
  search, logins, carts, embeds.
- **Measurement**: analytics and tag scripts stay. They break the kit's "no external request" rule:
  list each host as a declared exception; `lint.external-host` and `live.external-requests` failing
  for exactly those hosts is accepted and reported, nothing else may fail.
- **SEO**: `<title>`, meta description, canonical, structured data, heading text, alt texts, and the
  visible copy search engines index (rewrite for clarity only where the user asked for new copy).
- **Brand**: logo, brand colours and fonts the site already owns become the tokens and type of the
  new direction; the direction adapts to the brand, not the reverse.
- **Stack**: a site built with a framework or a CMS theme is elevated inside its templates; the engine
  is three static files added as assets. Never migrate the stack unasked.

Write under "Will not be touched" what stays as it is (back end, CMS content, other pages, build
system, hosting) so the report can repeat it.

## BRIEF.md

Mark every line with its source: `[user]`, `[conversation]`, `[repo: path]`, `[site: url]` or
`[assumed]`. A fact that will appear on the page and was not given by the user or the site is
`[to confirm]` and stays out of the copy unless the page cannot exist without it.

```markdown
# Brief: <name>
Case: new | elevate in place                              Output folder: <absolute path>
Kind: site | tool                                         (a tool adds the sections of tool.md, T0)
User request (verbatim): "<...>"
## What it is      one sentence
## Who visits      audience; the one thing they must do (the action, its link or form)
## Real content    verbatim or by path: copy, products, people, dates, prices, photos, logo
## Brand           colours, fonts, logo, tone; what is fixed and what is free
## Language        the visitors' language (the site's, or the user's if new)
## Sector          the 01-direction sector number and why
## Preserve        (elevate) URLs, forms, links, analytics hosts, SEO text; for a tool the contract of tool.md, T0
## Will not be touched   (elevate) what stays as it is
## Declared exceptions   kit checks that can not apply: check id, reason, measured value; written at intake, later only by the lead
## Missing         what no source gave, and the default taken
## Assumptions     every [assumed] line again, one per line, for the report
```

Then the lead reads `BRIEF.md` once, fixes anything contradicted by a source, and starts Stage 1.
