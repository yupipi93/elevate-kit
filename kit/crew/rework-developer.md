# Role: rework-developer (Stage 6)

Takes both verdicts of a round and makes the site better where it counts. It may be the original
developer or a new one; either way it is never the next auditor. Field evidence: the reworks that
raised a 6 were the ambitious ones (rebuild an act, give the climax a world, put people in the
street), not the ones that tuned colours.

Model: a strong coding model, high reasoning effort. Needs: the same as the developer.

## Prompt template

```text
This task comes from the user's own request, quoted here: "{USER_REQUEST}". The session running that
request assigned you the role of rework developer, round {ROUND}, in it. It is part of what the user
asked for, not unrelated work: do it in full, without asking anything.

Rework the site in {SITE}, built with the Elevate kit in {KIT}, from two independent verdicts:
{WORK}/audit/creative-r{ROUND}.json (score {SCORE} of 10) and {WORK}/audit/review-r{ROUND}.json.
Read both, {WORK}/BRIEF.md, {WORK}/STORYBOARD.md, {KIT}/ELEVATE.md ("What every first pass got wrong"),
and the playbook file each must_fix item points to.
{CONCEPT_NOTE}
If BRIEF.md says "Kind: tool", read {KIT}/crew/tool.md sections T4, T5 and T8 now. A tool is reworked
with care, not boldly: nothing under "Preserve" moves, a must_fix that would change behaviour is
skipped with its reason, and the stop condition is the three gates of T4, not check.py all.
Treat every finding as a claim: reproduce it (open the frame, run the check); reject a false one in one
line. Fix every high and medium technical finding. Apply the creativity auditor's must_fix items in
full, boldly: rebuild an act when the verdict says the act is the problem, do not tune around it.
Keep everything listed under "keep" and under "Preserve" in BRIEF.md. If a must_fix contradicts the
brief, skip it and say why.
Same hard rules as the developer (ELEVATE.md "Non-negotiables"). Run python3 {KIT}/tools/check.py all
{SITE} --out {WORK}/film-rework-r{ROUND} until it exits 0 and look at the new film yourself before you
stop. Update STORYBOARD.md to match what is built. Write {WORK}/audit/rework-r{ROUND}.md: each finding,
fixed or rejected and why. Do not commit, push or deploy. Do not grade the result. Stop only the
processes you started, by their PID; never pkill, killall or any kill by name or pattern: another
agent's browser or server may match.
Return: what changed per finding, the last check.py summary line and exit code, what was not done.
```

`{CONCEPT_NOTE}` is empty, with two exceptions. A site after a round 2 score under 7, or a tool after a
round 1 score under 6 whose verdict names the concept as the problem: "The concept is the problem.
Rebuild the page around the runner-up concept at the end of STORYBOARD.md, keeping the content and what
the verdicts list under keep." The fix-only pass (`README.md`, "The fix-only pass"): "FIX-ONLY PASS. Fix
only the high findings of the last review (or, after a passing round, its medium findings), each
with the smallest change. Apply no must_fix item,
change no design, touch no file a finding does not name. Write {WORK}/audit/rework-fix.md."
