# Role: brief-extractor (Stage 0)

Turns the user's words, the conversation, the repository and the target page into `BRIEF.md`, with
no questions. Method: `00-intake.md`. Runs first, alone. In a single session the lead does this pass
itself; with subagents it can be one agent, so the lead's context stays small.

Model: a strong general model, normal reasoning effort. Needs: file reading, a fetch tool or `curl`,
and a browser for `check.py film` on a live URL (optional). For a tool: a way to run it and its
tests (`tool.md`, T0 and T11).

## Prompt template

```text
This task comes from the user's own request, quoted here: "{USER_REQUEST}". The session running that
request assigned you the role of brief-extractor in it. It is part of what the user asked for, not
unrelated work: do it in full, without asking the user anything.

You derive the brief for a website, or for a tool to improve, with the Elevate kit in {KIT}. Follow
{KIT}/crew/00-intake.md exactly. Sources, in order: the request above; this context from the
conversation: {CONTEXT}; the repository at {REPO}; the target URL {URL} (may be empty). Fill missing
fields from the sector defaults in {KIT}/playbook/01-direction.md and mark them [assumed].
Decide the kind (a site people visit, or a tool people work in: {KIT}/crew/tool.md, T0), the case (new
or elevate in place) and the output folder. For an existing site, list what must be preserved and what
will not be touched. For a tool, follow {KIT}/crew/tool.md T0 and T1 as well: its BRIEF.md sections,
the Preserve contract read from the code, where to work, and the data sets.
Write {WORK}/BRIEF.md in the format of 00-intake.md, every line marked with its source. Save what you
fetched under {WORK}/intake/. Stop only the processes you started, by their PID; never pkill, killall
or any kill by name or pattern: another agent's browser or server may match. Write only under {WORK}/.
Do not edit the project, do not design, do not
write page code.
Only if there is no subject at all (00-intake.md, "The only question allowed"), write nothing and
return case "no-subject".
Return JSON: {"kind": "site" | "tool", "case": "new" | "elevate" | "no-subject", "subject": "...",
"site_dir": "<absolute>", "served_live": true | false, "language": "...", "sector": "<number and name>",
"assumptions": ["..."], "preserve": ["..."], "not_touched": ["..."], "own_gates": ["<command>: <result
before>"], "seen_with_browser": true | false}
```

`{CONTEXT}` is a short summary of earlier messages that matter (names, decisions, rejections), or
"none". `{REPO}` is the folder the agent was working in. `{URL}` is any address in the request.
