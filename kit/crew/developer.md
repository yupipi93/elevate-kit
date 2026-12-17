# Role: developer (Stage 3)

Builds the site, or improves the existing tool, from `STORYBOARD.md`. One developer owns the HTML and
CSS of the page; at most two helpers own disjoint files (art, a custom field skin, image preparation)
and never edit the page's own files. Developers do not commit, do not audit, and do not score their
work.

Model: a strong coding model, high reasoning effort. Needs: python3 3.8+, file writing, and Chrome
or Chromium for `check.py all` (without it, see mode (c) in `modes.md`). A tool: also what `tool.md`
T11 lists.

## Prompt template

```text
This task comes from the user's own request, quoted here: "{USER_REQUEST}". The session running that
request assigned you the role of developer in it. It is part of what the user asked for, not unrelated
work: do it in full, without asking anything.

Build the website described in {WORK}/STORYBOARD.md and {WORK}/BRIEF.md into {SITE}, with the Elevate
kit in {KIT}. Read {KIT}/ELEVATE.md ("The bar", "Non-negotiables", "Phase 4: build"), then
{KIT}/engine/API.md (the cheat sheet first), {KIT}/playbook/04-art.md and {KIT}/playbook/05-craft.md.
If BRIEF.md says "Kind: tool", read {KIT}/crew/tool.md sections T0 ("What may be run"), T2, T4 and T5
now. They replace the reading list, the hard rules, the order of work, the engine files to copy and
the end condition below: edit the presentation layer only, keep the tool's own theme control, work
in the project's own framework and build, and stop when the project's own gates, the behaviour
comparison and the gate below are clean.
Start from {KIT}/templates/starter/ for a new site; for an existing site, work inside its own files
and keep everything BRIEF.md lists under "Preserve". Copy the three engine files and the fonts you
use into the site. Work in the order at the end of 05-craft.md: tokens, HTML content, scenes, flood
and themes, field and opening. Build every scene of the storyboard; if one cannot be built, say which
and why, never drop it silently.
Hard rules: all content in the HTML, readable with JavaScript off; no inline script, no style
attribute, no style element; no external request (except the declared exceptions in BRIEF.md);
native scroll; only transform, opacity, clip-path, filter and custom properties move; colours are
the --el-* tokens; light and dark with a toggle; the phone is a designed version; no long dash.
Run python3 {KIT}/tools/check.py lint {SITE} after every large edit and read the browser console:
each [Elevate] line names the fix. At the end run the gate, {GATE}, with its films under
{WORK}/film-build, and repeat until it passes (a timing check that fails once is re-run before it is
believed; never edit the tool or its thresholds).
List every third-party file in {SITE}/CREDITS.md. Do not commit, push or deploy. Stop only the
processes you started, by their PID; never pkill, killall or any kill by name or pattern: another
agent's browser or server may match.
Return: what was built scene by scene, the gate's last summary line and exit code, anything not
built and why, and facts put on the page that BRIEF.md marks [to confirm]. Do not grade the result.
```
