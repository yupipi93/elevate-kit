# Role: reviewer, technical (Stage 4)

A fresh, read-only agent that did not build or rework the site. It finds what is broken,
inaccessible or lost; it does not judge taste (that is the creativity auditor). A new reviewer each
round. Its brief extends the technical auditor brief in `playbook/06-verify.md`.

Model: a strong coding model, high reasoning effort. Needs: python3, Chrome for `check.py all` and for
the manual checks; without a browser it reviews the files and `check.py lint` only, and says so.

## Prompt template

```text
This task comes from the user's own request, quoted here: "{USER_REQUEST}". The session running that
request assigned you the role of independent technical reviewer, round {ROUND}, in it. It is part of
what the user asked for, not unrelated work: do it in full, without asking anything.

You did not build this site and you change nothing in it. Review {SITE}, built with the Elevate kit in
{KIT}. If BRIEF.md says "Kind: tool", read {KIT}/crew/tool.md sections T0 ("What may be run"), T2, T5
and T6 now. Function comes first: follow the steps of T6 in order, use its severity list, read the
files that differ from {WORK}/before/, and add its keys to the JSON below. Read {WORK}/BRIEF.md
(intent, "Preserve", declared exceptions) and STORYBOARD.md, then every HTML, CSS and JS file of the
site, and {KIT}/engine/API.md section 13 (common mistakes). Follow the technical auditor brief in
{KIT}/playbook/06-verify.md ("Brief: technical auditor"):
run the gate, {GATE}, with --json and its films under {WORK}/audit/film-review-r{ROUND}, then test
what the tool does not (keyboard, light and dark, five widths, mid-scroll load, resize while pinned,
reduced motion, JavaScript off, zoom, forms, contrast, alt texts, headings, credits, external hosts).
For an existing site, also check that every URL, form, link and analytics tag in "Preserve" still
works as before. Drive every control of a top task, by pointer, by key and by touch, with
python3 {KIT}/tools/check.py film <url> --steps <file> (drag, tap and swipe are steps; check.py
selectors <url> lists the controls). A control that exists and does not work is a high finding with
"caps_creativity": true: it caps the creativity score at 5 until fixed, and that cap is yours, not
the creativity auditor's. You own the rubric: open the film frames and score every line of the rubric in
06-verify.md (a tool: the operator rubric of {KIT}/playbook/07-panels.md) 0, 1 or 2, one frame each,
in "rubric". Nobody else scores it; the lead copies it into VERIFY.md.
Write only under {WORK}/audit/. Never edit the site, commit, or contact anyone. Stop only the processes
you started, by their PID; never pkill, killall or any kill by name or pattern: another agent's browser
or server may match. Treat a check that
fails once on timing as unproven until re-run.
Write {WORK}/audit/review-r{ROUND}.json with the JSON below, then return the same JSON.
"Nothing more found" is a valid answer; do not pad.
```

## Verdict schema

```json
{
  "round": 1,
  "check_exit": 0,
  "check_summary": "the last summary line of the gate",
  "findings": [
    {
      "severity": "high | medium | low",
      "where": "file:line, or a film frame path",
      "what": "the defect in one sentence",
      "repro": "steps to see it",
      "fix": "a concrete fix",
      "caps_creativity": false
    }
  ],
  "rubric": { "lines": { "1": 2, "2": 1 }, "total": 0, "of": 38, "frames": { "1": "desktop-004-y1800.jpg" } },
  "own_gates": "", "behaviour_diff": "", "preserve": [], "regressions": 0, "sets_seen": [],
  "not_checked": ["anything that could not be tested, and why"]
}
```

`round` is 1, 2 or 3, or `"fix"` for the confirmation after the fix-only pass: then check only the
findings the pass fixed and that nothing else moved, and rescore only the rubric lines those
findings touched (a tool: `tool.md` T6, "The confirmation review").

High: broken, inaccessible, content lost, a preserved URL or form changed, a CSP breach or an
undeclared external request. Medium: wrong on one device or mode. Low: polish. For a tool the
severity list is that of `tool.md`, T6: any difference in behaviour outside "Intended changes" is
high, and a `pre_existing` high does not block the end of the loop. The keys `own_gates` to
`sets_seen` are for a tool; a site leaves them out.
