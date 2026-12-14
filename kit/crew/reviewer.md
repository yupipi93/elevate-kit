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
{KIT}. Read {WORK}/BRIEF.md (intent, "Preserve", declared exceptions) and STORYBOARD.md, then every
HTML, CSS and JS file of the site, and {KIT}/engine/API.md section 13 (common mistakes).
Follow the technical auditor brief in {KIT}/playbook/06-verify.md ("Brief: technical auditor"):
run python3 {KIT}/tools/check.py all {SITE} --out {WORK}/audit/film-review-r{ROUND} --json, then test
what the tool does not (keyboard, light and dark, five widths, mid-scroll load, resize while pinned,
reduced motion, JavaScript off, zoom, forms, contrast, alt texts, headings, credits, external hosts).
For an existing site, also check that every URL, form, link and analytics tag in "Preserve" still
works as before.
Write only under {WORK}/audit/. Never edit the site, commit, or contact anyone. Treat a check that
fails once on timing as unproven until re-run.
Write {WORK}/audit/review-r{ROUND}.json with the JSON below, then return the same JSON.
"Nothing more found" is a valid answer; do not pad.
```

## Verdict schema

```json
{
  "round": 1,
  "check_exit": 0,
  "check_summary": "the last summary line of check.py all",
  "findings": [
    {
      "severity": "high | medium | low",
      "where": "file:line, or a film frame path",
      "what": "the defect in one sentence",
      "repro": "steps to see it",
      "fix": "a concrete fix"
    }
  ],
  "not_checked": ["anything that could not be tested, and why"]
}
```

High: broken, inaccessible, content lost, a preserved URL or form changed, a CSP breach or an
undeclared external request. Medium: wrong on one device or mode. Low: polish.
