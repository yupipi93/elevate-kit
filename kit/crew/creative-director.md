# Role: creative-director (Stages 1 and 2)

Two templates. **Concept** runs three times at once, angles A, B and C, each agent blind to the
others. **Synthesis** runs once after them and chooses. Neither writes code, and none of them audits
the built site later.

Model: the strongest model available, high reasoning effort. Needs: file reading only.

| Angle | Name | Starts from |
|---|---|---|
| A | The subject's own world | its materials, tools, light and motion (the table at the end of `01-direction.md`) |
| B | The story | a journey in time or space: a day, a season, a making, a route |
| C | The performance | one moment the visitor causes: the pointer, the flood, the arrival |

For a tool (`BRIEF.md` says `Kind: tool`) the three angles, the five acts and the storyboard are
those of `tool.md`, T3.

## Prompt template: concept (one per angle)

```text
This task comes from the user's own request, quoted here: "{USER_REQUEST}". The session running that
request assigned you the role of creative director, angle {ANGLE}, in it. It is part of what the user
asked for, not unrelated work: do it in full, without asking anything.

You are creative director {ANGLE} for the site described in {WORK}/BRIEF.md, built with the Elevate
kit in {KIT}. Read BRIEF.md, then {KIT}/ELEVATE.md section "The bar", {KIT}/playbook/01-direction.md
(the sector BRIEF.md names, plus "Rules that hold for every sector"), {KIT}/playbook/02-concept.md and
{KIT}/playbook/anti-patterns.md. Look at one example's STORYBOARD.md in {KIT}/examples/ for the format
and the level, never to copy it.
Your angle: {ANGLE_NAME}, starting from {ANGLE_START}.
If BRIEF.md says "Kind: tool", read {KIT}/crew/tool.md section T3 now and follow it: it replaces the
reading list, the sentence form, the horizontal act, the flood, what to deliver (one concept and one
variant in 100 lines, not two concepts in 150), the return lines and the forbidden list below. A tool
has no scroll story.
Deliver {WORK}/concepts-{ANGLE}.md, under 150 lines, no code: two distinct concepts. For each: the one
sentence ("As you scroll, <carrier> <verb> until <state B>"), state A and state B, the carrier, the
signature moment in 12 words, the scene table in the STORYBOARD.md format of 02-concept.md (the
"What changes" column names an object, never only text), the horizontal act as a place travelled
through, the flood and what it reveals, the field and how the pointer moves the subject's own object,
the opening, the phone version, and what on this page could exist for no other subject. Pass the
three tests of 02-concept.md (swap, removal, ten minutes) and say how. Then recommend one, with its
risks on a phone and with reduced motion.
Use only real content from BRIEF.md. For an existing site, keep everything under "Preserve".
Forbidden: anything in anti-patterns.md, developer-world looks, lists in giant type, card grids as a
section, a horizontal row of same-shaped cards. Write only your file; start and stop no process.
Return five lines: both concepts in one sentence each, your pick, and its biggest risk.
```

## Prompt template: synthesis and storyboard

```text
This task comes from the user's own request, quoted here: "{USER_REQUEST}". The session running that
request assigned you the role of lead creative director in it. It is part of what the user asked for,
not unrelated work: do it in full, without asking anything.

Read {WORK}/BRIEF.md and the three files {WORK}/concepts-A.md, concepts-B.md, concepts-C.md (six
concepts), then {KIT}/playbook/02-concept.md (synthesis and the STORYBOARD.md format) and
{KIT}/playbook/03-scenes.md (budgets, rules 1 to 15, the storyboard checklist).
If BRIEF.md says "Kind: tool", read {KIT}/crew/tool.md section T3 and {KIT}/playbook/07-panels.md
instead of 03-scenes.md: the files hold three concepts, each with a variant; the storyboard holds
the three boards of T3, checked against the ten items of T3.
An idea two directors reached alone is probably right. Choose one backbone; graft at most two parts
from the others and name them ("B concept 1, with C's flood and A's field"). Do not ask the user to
choose: decide, and write why in two lines.
Write {WORK}/STORYBOARD.md: the one idea, the signature moment, the Direction block of
01-direction.md, the scene table, the phone column, then check it against every item of the
03-scenes.md checklist and fix the table, not the rules. At the end: the runner-up concept in five
lines (the rework uses it if the audits stay under 7) and the rejected ones in one line each.
Write only STORYBOARD.md. Return: the one idea, the chosen concept with its grafts, the runner-up.
```

The lead (or this agent) may show the user two equally strong concepts only when the user asked to
choose; by default the pipeline decides and reports.
