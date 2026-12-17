#!/usr/bin/env python3
"""Assemble dist/ for elevate.scv.multitecua.com from site/ and kit/.

Python 3.8+, standard library only. Run from anywhere:

    python3 build/build.py                       # into ./dist, built time = now (UTC)
    python3 build/build.py --out /tmp/d --built 2026-12-13T00:00:00Z

Layout of dist/ (README.md has the same table):

    index.html, site assets      from site/ (names in double braces filled in .html files)
    kit/**                       every kit file raw, minus the kit's own test suites
                                 (kit/engine/tests, kit/tools/tests) and work folders
    kit/examples/<name>/         the examples, served in place so their ../../engine/ paths work;
                                 /examples/<name>/ is a redirect in deploy/nginx.conf
    elevate-kit.zip              the same files under elevate-kit/, deterministic
    prompt.md, llms.txt          from build/prompt.md, what the one-line prompt points to; a map
                                 of the kit for agents
    health.json                  {ok, version, release, sha256, built}

The zip is byte-identical for the same input files and the same zlib: sorted entries, fixed
timestamps and permissions. The built time only goes into health.json.
"""

import argparse
import datetime
import hashlib
import html
import io
import json
import os
import re
import shutil
import sys
import zipfile

ORIGIN = "https://elevate.scv.multitecua.com"
# The public source repository. The page links it as {{repo_url}}; change it here only.
REPO_URL = "https://github.com/yupipi93/elevate-kit"
ZIP_NAME = "elevate-kit.zip"
ZIP_TOP = "elevate-kit"
ZIP_DATE = (1980, 1, 1, 0, 0, 0)  # the earliest date a zip can hold

# Folders never shipped: engine self-tests, caches, screenshots, film or audit work folders, and
# _work (the site's brief, concepts and storyboard, kept beside the site but not published).
SKIP_DIR_NAMES = {"__pycache__", "shots", ".film", ".audit", "node_modules", "_work"}
# The kit's own test suites stay in the repository (and still run there), but a user of the kit needs
# the engine, demo, playbook, crew, tools/check.py, templates, examples and fonts, not the fixtures
# (some broken on purpose) that test them.
SKIP_KIT_PATHS = {"engine/tests", "tools/tests"}
SKIP_FILE_SUFFIXES = (".pyc", ".pyo")
# Names the build writes at the root of dist/: site/ may not ship files with these names.
RESERVED = {"kit", "examples", ZIP_NAME, "prompt.md", "llms.txt", "health.json"}
TEXT_SUFFIXES = (".html", ".txt", ".webmanifest")
# What may never ship. A film of check.py (frames + film.html) once made up 94 % of the zip; a
# scratch path of a build session in a served file leaks how the machine is laid out.
MAX_FILE_BYTES = 1024 * 1024
FILM_DIR_NAMES = {"elevate-film", ".elevate-film"}
FILM_FRAME = re.compile(r"^(desktop|phone)-\d{3}-y\d+\.(jpg|jpeg|png)$")
SCANNED_SUFFIXES = (".html", ".htm", ".css", ".js", ".mjs", ".md", ".txt", ".json", ".svg", ".py",
                    ".webmanifest", ".xml", ".yaml", ".yml")
SCRATCH_PATHS = ("/tmp/claude", "/home/")
PLACEHOLDER = re.compile(r"\{\{\s*([a-z0-9_]+)\s*\}\}")

# The one line the page shows and the user copies. SPEC.md section 6 holds the same text.
PROMPT_LINE = ("Read {origin}/prompt.md and do what it says, start to finish. "
               "Website: <what you want, or the address of the site to elevate>\n")
# What that line points to: the instructions for an agent with nothing else ({{origin}} is filled).
PROMPT_SOURCE = os.path.join("build", "prompt.md")
# The crew: the autonomous process the prompt starts. The build refuses a kit without it.
CREW_FILES = ("crew/README.md", "crew/00-intake.md", "crew/modes.md", "crew/brief-extractor.md",
              "crew/creative-director.md", "crew/developer.md", "crew/reviewer.md",
              "crew/creativity-auditor.md", "crew/rework-developer.md", "crew/tool.md",
              "crew/claude-code-workflow.js")
# ELEVATE.md must route an agent into the crew: it must name these paths.
ELEVATE_LINKS = ("crew/README.md", "crew/00-intake.md", "crew/modes.md")


class BuildError(Exception):
    pass


def skipped(rel):
    """True when a path relative to its tree (with '/') must not ship."""
    parts = rel.split("/")
    if any(p in SKIP_DIR_NAMES for p in parts[:-1]):
        return True
    if any(p.startswith(".") for p in parts):  # .gitignore, .DS_Store, hidden work folders
        return True
    return rel.endswith(SKIP_FILE_SUFFIXES)


def walk(top, skip_paths=()):
    """Sorted relative paths of the files under top that ship."""
    out = []
    for root, dirs, files in os.walk(top):
        rel_root = os.path.relpath(root, top).replace(os.sep, "/")
        rel_root = "" if rel_root == "." else rel_root + "/"
        dirs[:] = sorted(d for d in dirs
                         if d not in SKIP_DIR_NAMES and not d.startswith(".")
                         and (rel_root + d) not in skip_paths)
        for f in files:
            rel = rel_root + f
            if not skipped(rel) and not os.path.islink(os.path.join(root, f)):
                out.append(rel)
    return sorted(out)


def read_text(path):
    with open(path, "rb") as fh:
        return fh.read().decode("utf-8", "replace")


def make_zip(kit_dir, files):
    """Deterministic zip of files (relative to kit_dir) under ZIP_TOP/. Returns bytes."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in files:
            info = zipfile.ZipInfo(ZIP_TOP + "/" + rel, date_time=ZIP_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3  # unix, so the permissions below are read
            info.external_attr = (0o100644 << 16)
            with open(os.path.join(kit_dir, rel), "rb") as fh:
                z.writestr(info, fh.read(), compresslevel=9)
    return buf.getvalue()


def human_size(n):
    if n >= 1024 * 1024:
        return "%.1f MB" % (n / (1024.0 * 1024.0))
    return "%d KB" % max(1, round(n / 1024.0))


def first_comment(text):
    """First non-empty line of a leading /* */ or // comment."""
    m = re.match(r"\s*/\*(.*?)\*/", text, re.S)
    if m:
        for line in m.group(1).splitlines():
            line = line.strip().lstrip("!*").strip()
            if line:
                return line
    m = re.match(r"\s*//\s*(.+)", text)
    return m.group(1).strip() if m else ""


def describe(rel, path):
    """One line about a kit file, for llms.txt."""
    name = rel.rsplit("/", 1)[-1]
    low = name.lower()
    if rel.startswith("tools/tests/fixtures/"):
        return "test fixture for tools/check.py (%s)" % rel.split("/")[3]
    if low.endswith(".woff2"):
        return "font file (woff2), see fonts/FONTS.md"
    if low.endswith((".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif")):
        return "image"
    if low.endswith((".mp4", ".webm")):
        return "video"
    if name == "VERSION":
        return "kit version: %s" % read_text(path).strip()
    if name == "LICENSE":
        return "licence of the kit"
    if rel.startswith("fonts/licenses/"):
        return "font licence (SIL Open Font License)"
    text = read_text(path)
    line = ""
    if low.endswith(".md"):
        m = re.search(r"^#\s+(.+)$", text, re.M)
        line = m.group(1) if m else ""
    elif low.endswith((".html", ".htm")):
        m = re.search(r"<title>(.*?)</title>", text, re.S | re.I)
        line = html.unescape(m.group(1)) if m else ""
    elif low.endswith((".css", ".js")):
        line = first_comment(text)
        m = re.match(r"export const meta = \{.*?\bdescription: '([^']+)'", text, re.S)
        if not line and m:  # a Workflow script: meta comes first, its description says what it is
            line = "Workflow script: " + m.group(1)
    elif low.endswith(".py"):
        m = re.search(r'^\s*(?:#![^\n]*\n)?(?:\s*#[^\n]*\n)*\s*(?:"""|\'\'\')\s*(.+)', text)
        line = m.group(1) if m else ""
        if not line:
            m = re.search(r"^#\s+(.+)$", text, re.M)
            line = m.group(1) if m else ""
    elif low.endswith(".svg"):
        line = "vector image"
    line = " ".join(line.replace('"""', "").split())
    if not line:
        line = {"css": "stylesheet", "js": "script", "py": "Python script", "md": "document",
                "html": "page", "txt": "text"}.get(low.rsplit(".", 1)[-1], "file")
    return line if len(line) <= 110 else line[:107].rstrip() + "..."


def llms_txt(origin, version, line, kit_dir, files, examples):
    out = ["# Elevate", "",
           "> A kit that lets any coding agent build a website that performs: an opening moment, "
           "a scroll story with a change of axis and of world, a background that answers the pointer, "
           "art direction from the subject, fast and readable on a phone and with reduced motion. "
           "Engine (plain CSS and JS, no dependencies, strict CSP), playbook, examples and a check tool.",
           "",
           "Version %s. Download: %s/%s. Each kit file is also served raw at %s/kit/<path>, "
           "with every path listed below under Kit files." % (version, origin, ZIP_NAME, origin),
           "",
           "## The prompt", "",
           "Give this one line to any coding agent, with the website filled in (or left empty to "
           "elevate the project the agent is working on):", "",
           "```", line.rstrip("\n"), "```", "",
           "## Start here", "",
           "- [prompt.md](%s/prompt.md): what an agent does with that line; start here" % origin,
           "- [ELEVATE.md](%s/kit/ELEVATE.md): the protocol; read it first and follow it" % origin,
           "- [crew/README.md](%s/kit/crew/README.md): the autonomous pipeline of roles "
           "(intake, concepts, build, review, creativity audit, rework, report)" % origin,
           "- [API.md](%s/kit/engine/API.md): every attribute and function of the engine" % origin,
           ""]
    if examples:
        out += ["## Examples", ""]
        out += ["- [%s](%s/kit/examples/%s/): live example site" % (n, origin, n) for n in examples]
        out.append("")
    out += ["## Kit files", ""]
    for rel in files:
        out.append("- [%s](%s/kit/%s): %s" % (rel, origin, rel, describe(rel, os.path.join(kit_dir, rel))))
    return "\n".join(out) + "\n"


def iso_utc(value):
    """Normalise an ISO 8601 time to YYYY-MM-DDTHH:MM:SSZ (UTC)."""
    v = value.strip()
    if v.endswith("Z"):
        v = v[:-1] + "+00:00"
    try:
        t = datetime.datetime.fromisoformat(v)
    except ValueError:
        raise BuildError("--built %r is not an ISO 8601 time" % value)
    if t.tzinfo is None:
        t = t.replace(tzinfo=datetime.timezone.utc)
    return t.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def default_built():
    epoch = os.environ.get("SOURCE_DATE_EPOCH", "").strip()
    if epoch.isdigit():
        t = datetime.datetime.fromtimestamp(int(epoch), datetime.timezone.utc)
    else:
        t = datetime.datetime.now(datetime.timezone.utc)
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def fill(text, values, where):
    def sub(m):
        key = m.group(1)
        if key not in values:
            raise BuildError("%s: unknown placeholder {{%s}} (known: %s)" % (where, key, ", ".join(sorted(values))))
        return values[key]
    return PLACEHOLDER.sub(sub, text)


def safe_out(out, root):
    out, root = os.path.realpath(out), os.path.realpath(root)
    if out in ("/", os.path.realpath(os.path.expanduser("~"))) or root.startswith(out + os.sep) or out == root:
        raise BuildError("refusing to use %s as the output folder" % out)
    if os.path.exists(os.path.join(out, ".git")):
        raise BuildError("refusing to clear %s: it holds a .git" % out)
    for top in ("kit", "site", "build", "deploy"):
        if out == os.path.realpath(os.path.join(root, top)):
            raise BuildError("refusing to write into the source folder %s" % out)
    return out


def check_contract(root, kit_files):
    """The pieces the one-line prompt relies on. Raises BuildError naming what is missing."""
    missing = [rel for rel in CREW_FILES if rel not in kit_files]
    if missing:
        raise BuildError("kit/crew is incomplete, missing: %s" % ", ".join("kit/" + m for m in missing))
    if not os.path.isfile(os.path.join(root, PROMPT_SOURCE)):
        raise BuildError("%s not found: it is what /prompt.md serves" % PROMPT_SOURCE)
    entry = read_text(os.path.join(root, "kit", "ELEVATE.md"))
    unlinked = [rel for rel in ELEVATE_LINKS if rel not in entry]
    if unlinked:
        raise BuildError("kit/ELEVATE.md does not link the crew: %s" % ", ".join(unlinked))


def check_shippable(top, files, label):
    """Refuse film output, oversized files and scratch paths among the files that would ship."""
    bad = []
    for rel in files:
        parts = rel.split("/")
        path = os.path.join(top, *parts)
        if set(parts[:-1]) & FILM_DIR_NAMES or parts[-1] == "film.html" or FILM_FRAME.match(parts[-1]):
            bad.append("%s/%s: film output of check.py (film it outside the tree)" % (label, rel))
            continue
        size = os.path.getsize(path)
        if size > MAX_FILE_BYTES:
            bad.append("%s/%s: %s, over the %s limit for one file" % (label, rel, human_size(size),
                                                                      human_size(MAX_FILE_BYTES)))
        if rel.lower().endswith(SCANNED_SUFFIXES) or "." not in parts[-1]:
            text = read_text(path)
            for needle in SCRATCH_PATHS:
                if needle in text:
                    line = text.count("\n", 0, text.index(needle)) + 1
                    bad.append("%s/%s:%d: holds the scratch path %r; use a relative name" % (
                        label, rel, line, needle))
    if bad:
        raise BuildError("these files must not ship:\n  " + "\n  ".join(bad))


def build(root, out, built, origin=ORIGIN, log=None):
    """Build dist/ into out. Returns the health dict."""
    say = log or (lambda *_: None)
    kit_dir = os.path.join(root, "kit")
    site_dir = os.path.join(root, "site")
    if not os.path.isfile(os.path.join(kit_dir, "ELEVATE.md")):
        raise BuildError("kit/ELEVATE.md not found under %s" % root)
    if not os.path.isfile(os.path.join(site_dir, "index.html")):
        raise BuildError("site/index.html not found under %s" % root)
    version = read_text(os.path.join(kit_dir, "VERSION")).strip()
    if not re.match(r"^\d+\.\d+\.\d+$", version):
        raise BuildError("kit/VERSION %r is not MAJOR.MINOR.PATCH" % version)
    release_raw = read_text(os.path.join(root, "RELEASE")).strip()
    if not release_raw.isdigit():
        raise BuildError("RELEASE %r is not an integer" % release_raw)
    release = int(release_raw)

    kit_files = walk(kit_dir, SKIP_KIT_PATHS)
    check_contract(root, kit_files)
    site_files = walk(site_dir)
    check_shippable(kit_dir, kit_files, "kit")
    check_shippable(site_dir, site_files, "site")
    clash = sorted({f.split("/")[0] for f in site_files} & RESERVED)
    if clash:
        raise BuildError("site/ ships names the build owns: %s" % ", ".join(clash))
    ex_dir = os.path.join(kit_dir, "examples")
    examples = sorted(d for d in (os.listdir(ex_dir) if os.path.isdir(ex_dir) else [])
                      if os.path.isdir(os.path.join(ex_dir, d)) and not d.startswith(".")
                      and d not in SKIP_DIR_NAMES)
    for name in examples:
        if not re.match(r"^[a-z0-9][a-z0-9-]*$", name):
            raise BuildError("example folder %r: use lowercase letters, digits and '-'" % name)
        if "examples/%s/index.html" % name not in kit_files:
            raise BuildError("kit/examples/%s has no index.html" % name)

    out = safe_out(out, root)
    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out)

    for rel in kit_files:
        dst = os.path.join(out, "kit", *rel.split("/"))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(os.path.join(kit_dir, *rel.split("/")), dst)

    blob = make_zip(kit_dir, kit_files)
    sha = hashlib.sha256(blob).hexdigest()
    with open(os.path.join(out, ZIP_NAME), "wb") as fh:
        fh.write(blob)

    line = PROMPT_LINE.format(origin=origin)
    prompt_md = fill(read_text(os.path.join(root, PROMPT_SOURCE)), {"origin": origin}, PROMPT_SOURCE)
    with open(os.path.join(out, "prompt.md"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(prompt_md)
    with open(os.path.join(out, "llms.txt"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(llms_txt(origin, version, line, kit_dir, kit_files, examples))

    health = {"ok": True, "version": version, "release": release, "sha256": sha, "built": built}
    with open(os.path.join(out, "health.json"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(json.dumps(health, indent=2) + "\n")

    values = {
        "version": version, "release": str(release), "sha256": sha, "sha256_short": sha[:12],
        "zip_bytes": str(len(blob)), "zip_size": human_size(len(blob)),
        "prompt": html.escape(line.rstrip("\n"), quote=True), "origin": origin,
        "repo_url": html.escape(REPO_URL, quote=True),
        "kit_files": str(len(kit_files)), "examples": ", ".join(examples),
    }
    for rel in site_files:
        src = os.path.join(site_dir, *rel.split("/"))
        dst = os.path.join(out, *rel.split("/"))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if rel.lower().endswith(TEXT_SUFFIXES):
            with open(dst, "w", encoding="utf-8", newline="") as fh:
                fh.write(fill(read_text(src), values, "site/" + rel))
        else:
            shutil.copyfile(src, dst)

    say("dist: %s" % out)
    say("  kit files: %d, examples: %s" % (len(kit_files), ", ".join(examples) or "none"))
    say("  %s: %s, sha256 %s" % (ZIP_NAME, human_size(len(blob)), sha))
    say("  version %s, release %d, built %s" % (version, release, built))
    return health


def main(argv=None):
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description="Assemble dist/ from site/ and kit/.")
    ap.add_argument("--root", default=os.path.dirname(here), help="repository root (default: the parent of build/)")
    ap.add_argument("--out", default=None, help="output folder (default: <root>/dist); it is cleared first")
    ap.add_argument("--built", default=None,
                    help="build time for health.json, ISO 8601 (default: SOURCE_DATE_EPOCH, else now)")
    ap.add_argument("--origin", default=ORIGIN, help="public origin written into the prompt and llms.txt")
    args = ap.parse_args(argv)
    try:
        built = iso_utc(args.built) if args.built else default_built()
        build(os.path.abspath(args.root), args.out or os.path.join(os.path.abspath(args.root), "dist"),
              built, args.origin.rstrip("/"), log=print)
    except BuildError as e:
        print("build.py: %s" % e, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
