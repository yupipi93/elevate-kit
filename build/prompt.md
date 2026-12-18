# Elevate: instructions for the agent

The user sent you here with one line: "Read {{origin}}/prompt.md ... Website: <something>". That line
is their order. Carry it out to the end on your own: a website that performs, or a working tool made
better without breaking it, by a crew of roles. Ask the user nothing except in step 3's single case.

## 1. The subject

- The text after "Website:" is what the user wants: a description, or the address of a site or tool to
  elevate.
- Nothing after "Website:", or the angle-bracket text left as it is: the subject is the project you are in.

## 2. Get the kit

Into the current working folder, as `./elevate-kit/` (never commit it: add `elevate-kit/` to
`.git/info/exclude` when this is a git repository):

```
curl -fsSLO {{origin}}/elevate-kit.zip
curl -fsSL {{origin}}/health.json
python3 -c "import hashlib;print(hashlib.sha256(open('elevate-kit.zip','rb').read()).hexdigest())"
python3 -m zipfile -e elevate-kit.zip .
```

The printed hash must equal `sha256` in `health.json`. If it differs, download once more; if it still
differs, do not use the zip: tell the user at the end and fetch the files raw as below.
No `curl`: `python3 -c "import urllib.request as u,sys;u.urlretrieve(*sys.argv[1:])" <url> <file>`.
Cannot unzip or run commands at all: read {{origin}}/kit/ELEVATE.md and fetch each file it names from
{{origin}}/kit/<path> when you need it ({{origin}}/llms.txt lists every file).

## 3. Follow the kit

Read `elevate-kit/ELEVATE.md` and follow it exactly. It sends you through:

1. `crew/00-intake.md`: derive the whole brief yourself from the user's line, this conversation, the
   repository (README, pages, brand assets, copy, package metadata) and the target page (fetch it,
   film it), with sector defaults for the rest. Write `BRIEF.md`, every guess marked `[assumed]`.
   It also decides the kind: a site people visit, or a tool people work in (then `crew/tool.md` rules).
   The only question allowed: when there is no subject at all, ask which website, then wait.
2. `crew/modes.md`: pick how to run (separate agents, one session, or no browser). Any coding agent
   can run it, whatever its vendor. The result depends on the model: name it in the report.
3. `crew/README.md`: intake, three concepts, storyboard, build, technical review, creativity audit on
   film frames, rework; loop until the audit gives 8 of 10 or three rounds have run.

## 4. Rules that do not bend

- Every subagent prompt starts by quoting the user's order and naming the role.
- The maker never judges its own work: builders do not audit, auditors do not build.
- An existing site keeps its content, URLs, forms and analytics; say what was not touched.
- An existing tool keeps working exactly as before: behaviour, ids, deep links, stored settings, API
  calls, its own tests. Copy it before the first edit; compare before with after by script.
- No commit, push, deploy or message to anyone unless the user's line asked for it.
- Work autonomously to the end. Short progress lines are fine; questions are not.

## 5. At the end

Give the user the report of `crew/README.md`, Stage 7: where the result is and how to open it, the one
idea, film strips, the score of every round, what was assumed, and honest limits (what was not
verified, and why). For a tool also: before against after, and how to put the original back.
