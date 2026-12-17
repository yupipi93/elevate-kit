"""Tests for build/build.py, deploy/ and the public text of site/ and kit/.

    python3 -m unittest discover -s tests -v

Builds dist/ into temporary folders (the repository's own dist/ is never touched), serves it
with tests/serve_dist.py (the headers and MIME map of deploy/nginx.conf) and asks for every
served path. Every rule that can pass by accident has a negative control next to it.
"""

import ast
import hashlib
import html.parser
import http.client
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import urllib.parse
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(REPO, "build"))
sys.path.insert(0, HERE)

import build as B  # noqa: E402
import serve_dist as S  # noqa: E402

BUILT = "2026-12-13T10:00:00Z"
ORIGIN = "https://elevate.scv.multitecua.com"
# The one line the page shows; SPEC.md section 6 must hold it verbatim.
SPEC_LINE = ("Read https://elevate.scv.multitecua.com/prompt.md and do what it says, start to finish. "
             "Website: <what you want, or the address of the site to elevate>")
ROLE_FILES = ("brief-extractor", "creative-director", "developer", "reviewer", "creativity-auditor",
              "rework-developer")
ORDER_OPENING = "This task comes from the user's own request"
TEXT_EXT = (".md", ".html", ".htm", ".css", ".js", ".py", ".txt", ".svg", ".json", ".webmanifest")
LONG_DASH = "\u2014"

# Ported from the Elevate 1 test (tests/site.test.mjs, "nothing private leaks into the public
# site"): the public site must not name clients, colleagues, hosts or internal tools. Applied
# to everything that is served: site/, kit/ and the generated text.
# The names that are private to the maintainer are not written here, because this file is public:
# they live one regular expression per line in tests/private_names.local (ignored by git).
# Without that file the rule still refuses home paths and e-mail addresses.
BANNED = [r"sergio", r"multitec", r"/Users/", r"/home/[a-z]", r"@[a-z0-9-]+\.(com|es|it)\b"]
_LOCAL_NAMES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "private_names.local")
if os.path.exists(_LOCAL_NAMES):
    with open(_LOCAL_NAMES, encoding="utf-8") as _fh:
        BANNED += [ln.strip() for ln in _fh if ln.strip() and not ln.startswith("#")]
BANNED_RE = [re.compile(p, re.I) for p in BANNED]
# The site's own public address is the one allowed mention.
ALLOWED_TEXT = [ORIGIN]
# The copyright holder in the licence is the author, not a client, colleague, host or tool.
# Listed exactly, so any other mention still fails.
ALLOWED_LINES = {"LICENSE": {"Copyright (c) 2026 Sergio Conejero"}}


def private_hits(rel, text):
    for allowed in ALLOWED_TEXT:
        text = text.replace(allowed, "")
    allowed_lines = ALLOWED_LINES.get(rel.rsplit("/", 1)[-1], set())
    hits = []
    for n, line in enumerate(text.splitlines(), 1):
        if line.strip() in allowed_lines:
            continue
        for rx in BANNED_RE:
            if rx.search(line):
                hits.append("%s:%d matches %s" % (rel, n, rx.pattern))
    return hits


def text_files(top, prefix):
    """(label, text) for every shipped text file under top."""
    out = []
    for rel in B.walk(top, B.SKIP_KIT_PATHS if prefix == "kit/" else ()):
        if rel.lower().endswith(TEXT_EXT) or "." not in rel.rsplit("/", 1)[-1]:
            with open(os.path.join(top, rel), "rb") as fh:
                out.append((prefix + rel, fh.read().decode("utf-8", "replace")))
    return out


def sha256(path):
    with open(path, "rb") as fh:
        return hashlib.sha256(fh.read()).hexdigest()


def tree_digest(top):
    out = {}
    for root, _, files in os.walk(top):
        for f in files:
            p = os.path.join(root, f)
            out[os.path.relpath(p, top)] = sha256(p)
    return out


def csp_from_headers_conf():
    with open(os.path.join(REPO, "deploy", "headers.conf"), encoding="utf-8") as fh:
        m = re.search(r'add_header Content-Security-Policy "([^"]+)" always;', fh.read())
    return m.group(1) if m else None


def strict_csp_of_check_py():
    with open(os.path.join(REPO, "kit", "tools", "check.py"), encoding="utf-8") as fh:
        tree = ast.parse(fh.read())
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "STRICT_CSP" for t in node.targets):
            return ast.literal_eval(node.value)
    return None


class Tags(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = []

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    handle_startendtag = handle_starttag


def tags_of(text):
    p = Tags()
    p.feed(text)
    return p.tags


def csp_problems(text):
    """Strict CSP rules for one HTML page: no inline script, style element, style attribute or handler."""
    out = []
    for tag, a in tags_of(text):
        if tag == "script" and "src" not in a and a.get("type") not in ("application/json", "application/ld+json"):
            out.append("inline <script>")
        if tag == "style":
            out.append("<style> element")
        if "style" in a:
            out.append('style="" on <%s>' % tag)
        out += ["%s= on <%s>" % (k, tag) for k in a if k.startswith("on")]
    return out


def local_refs(text):
    refs = []
    for tag, a in tags_of(text):
        for attr in ("src", "href", "poster"):
            v = a.get(attr)
            if v:
                refs.append(v)
        for attr in ("srcset",):
            if a.get(attr):
                refs += [part.strip().split()[0] for part in a[attr].split(",") if part.strip()]
    out = []
    for r in refs:
        u = urllib.parse.urlsplit(r)
        if u.scheme or u.netloc or r.startswith(("#", "data:", "mailto:", "javascript:")):
            continue
        out.append(r)
    return out


def fetch(port, path, method="GET"):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=30)
    try:
        c.request(method, path)
        r = c.getresponse()
        return r.status, {k.lower(): v for k, v in r.getheaders()}, r.read()
    finally:
        c.close()


def templates_of(text):
    """The ```text blocks of a role file: its ready-to-paste prompt templates."""
    return re.findall(r"```text\n(.*?)```", text, re.S)


def templates_missing_the_order(text):
    """Templates that do not open with the user's order (crew rule 2). Empty list when none."""
    blocks = templates_of(text)
    if not blocks:
        return ["no prompt template"]
    return [b.splitlines()[0][:60] for b in blocks if not b.startswith(ORDER_OPENING)]


def example_gaps(page, names):
    """What the home page misses for each example: its link and its art image."""
    out = []
    for name in names:
        if page.count('href="/examples/%s/"' % name) < 2:
            out.append("%s: linked fewer than twice (road and skyline)" % name)
        if 'src="/img/art-%s.webp"' % name not in page:
            out.append("%s: no /img/art-%s.webp" % (name, name))
    return out


def i18n_gaps(page, i18n_js, site_js):
    """Keys of the page with no Spanish entry, and script keys missing from either language."""
    es_part, en_part = i18n_js.split("var EN", 1)
    es = set(re.findall(r"'([a-z0-9.]+)':", es_part))
    en = set(re.findall(r"'([a-z0-9.]+)':", en_part.split("function", 1)[0]))
    page_keys = set(re.findall(r'data-i18n="([^"]+)"', page))
    out = ["%s: no Spanish" % k for k in sorted(page_keys - es)]
    for k in sorted(set(re.findall(r"t\.t\('([a-z0-9.]+)'\)", site_js))):
        if k not in es:
            out.append("%s: script key with no Spanish" % k)
        if k not in en and k not in page_keys:
            out.append("%s: script key with no English" % k)
    return out


def copy_sources(dst):
    """A private copy of what the build reads, to try variations without touching the repo."""
    for d in ("kit", "site", "build"):
        shutil.copytree(os.path.join(REPO, d), os.path.join(dst, d),
                        ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "shots", ".film", ".audit", "tests")
                        if d == "kit" else shutil.ignore_patterns("__pycache__"))
    shutil.copyfile(os.path.join(REPO, "RELEASE"), os.path.join(dst, "RELEASE"))


class BuildTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="elevate-build-")
        cls.d1 = os.path.join(cls.tmp, "d1")
        cls.d2 = os.path.join(cls.tmp, "d2")
        cls.health = B.build(REPO, cls.d1, BUILT)
        B.build(REPO, cls.d2, BUILT)
        cls.kit_files = B.walk(os.path.join(REPO, "kit"), B.SKIP_KIT_PATHS)
        cls.server = S.start_background(cls.d1)
        cls.port = cls.server.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def get(self, path, method="GET"):
        return fetch(self.port, path, method)

    def follow(self, path, hops=4):
        for _ in range(hops):
            status, h, body = self.get(path)
            if status not in (301, 302, 307, 308):
                return path, status, h, body
            self.assertNotIn("://", h["location"], "redirects stay relative (absolute_redirect off)")
            path = urllib.parse.urljoin(path, h["location"])
        self.fail("too many redirects from %s" % path)

    # -- the served paths -------------------------------------------------------------------

    def served_paths(self):
        paths = ["/", "/index.html", "/elevate-kit.zip", "/prompt.md", "/llms.txt", "/health.json",
                 "/robots.txt", "/favicon.svg", "/favicon-32.png", "/apple-touch-icon.png",
                 "/manifest.webmanifest", "/site.css", "/site.js"]
        paths += ["/kit/" + rel for rel in self.kit_files]
        return paths

    def test_every_served_path_answers_with_type_and_headers(self):
        csp = csp_from_headers_conf()
        self.assertTrue(csp)
        conf = S.Conf()
        for path in self.served_paths():
            status, h, body = self.get(path)
            self.assertEqual(status, 200, path)
            self.assertEqual(h.get("content-security-policy"), csp, path)
            self.assertEqual(h.get("x-content-type-options"), "nosniff", path)
            self.assertIn("cache-control", h, path)
            ext = os.path.splitext(path)[1][1:].lower()
            if ext:
                self.assertIn(ext, conf.types, "no MIME type in nginx.conf for .%s (%s)" % (ext, path))
            self.assertNotEqual(h["content-type"], "application/octet-stream", path)
            with open(os.path.join(self.d1, path.lstrip("/") or "index.html"), "rb") as fh:
                self.assertEqual(body, fh.read(), path)

    def test_mime_and_cache_rules(self):
        want = {
            "/": ("text/html; charset=utf-8", "no-cache"),
            "/elevate-kit.zip": ("application/zip", "public, max-age=300"),
            "/prompt.md": ("text/markdown; charset=utf-8", "public, max-age=300"),
            "/kit/ELEVATE.md": ("text/markdown; charset=utf-8", "public, max-age=300"),
            "/llms.txt": ("text/plain; charset=utf-8", "public, max-age=300"),
            "/health.json": ("application/json; charset=utf-8", "no-store"),
            "/kit/tools/check.py": ("text/plain; charset=utf-8", "public, max-age=3600"),
            "/kit/VERSION": ("text/plain; charset=utf-8", "public, max-age=3600"),
            "/kit/engine/elevate.js": ("application/javascript; charset=utf-8", "public, max-age=3600"),
            "/kit/engine/elevate.css": ("text/css; charset=utf-8", "public, max-age=3600"),
            "/kit/templates/starter/index.html": ("text/html; charset=utf-8", "no-cache"),
            "/kit/engine/demo/": ("text/html; charset=utf-8", "no-cache"),
        }
        woff = next(p for p in self.served_paths() if p.endswith(".woff2"))
        want[woff] = ("font/woff2", "public, max-age=3600")
        for path, (ctype, cache) in want.items():
            status, h, _ = self.get(path)
            self.assertEqual(status, 200, path)
            self.assertEqual(h["content-type"], ctype, path)
            self.assertEqual(h["cache-control"], cache, path)
        _, h, _ = self.get("/elevate-kit.zip")
        self.assertEqual(h.get("content-disposition"), 'attachment; filename="elevate-kit.zip"')
        for path in ("/prompt.md", "/kit/ELEVATE.md", "/llms.txt"):
            self.assertEqual(self.get(path)[1].get("access-control-allow-origin"), "*", path)

    def test_errors_are_not_cached_and_keep_security_headers(self):
        for path in ("/nope", "/kit/", "/kit/engine", "/kit/engine/tests/core/nav.html",
                     "/kit/tools/tests/fixtures/static/index.html"):
            status, h, _ = self.get(path)
            self.assertEqual(status, 404, path)
            self.assertNotIn("cache-control", h, path)
            self.assertEqual(h.get("content-security-policy"), csp_from_headers_conf(), path)
        self.assertEqual(self.get("/%2e%2e/RELEASE")[0], 400)

    def test_examples_redirect_and_index(self):
        for name in self.examples():
            final, status, h, _ = self.follow("/examples/%s/" % name)
            self.assertEqual((final, status), ("/kit/examples/%s/" % name, 200))
            self.assertEqual(h["content-type"], "text/html; charset=utf-8")
            self.assertEqual(self.follow("/examples/%s" % name)[:2], ("/kit/examples/%s/" % name, 200))
            self.assertEqual(self.follow("/kit/examples/%s" % name)[:2], ("/kit/examples/%s/" % name, 200))
        status, h, _ = self.get("/examples/")
        self.assertEqual((status, h["location"]), (301, "/#examples"))

    def examples(self):
        d = os.path.join(REPO, "kit", "examples")
        return sorted(n for n in os.listdir(d) if os.path.isdir(os.path.join(d, n))) if os.path.isdir(d) else []

    def test_every_local_reference_of_every_page_resolves(self):
        """A page's src/href, and url() in its CSS, reach a file through the served layout."""
        broken = []
        for root, _, files in os.walk(self.d1):
            for f in files:
                full = os.path.join(root, f)
                rel = os.path.relpath(full, self.d1).replace(os.sep, "/")
                if rel.startswith("kit/tools/tests/"):
                    continue  # check.py fixtures are broken on purpose
                url = "/" + rel
                with open(full, "rb") as fh:
                    text = fh.read().decode("utf-8", "replace")
                if f.endswith(".html"):
                    refs = local_refs(text)
                elif f.endswith(".css"):
                    refs = [r.strip("'\" ") for r in re.findall(r"url\(([^)]+)\)", re.sub(r"/\*.*?\*/", "", text, flags=re.S))]
                    refs = [r for r in refs if r and not r.startswith(("data:", "#", "http:", "https:"))]
                else:
                    continue
                for ref in refs:
                    target = urllib.parse.urljoin(url, ref).split("#")[0]
                    code = S.resolve(self.server.conf, self.d1, "GET", target)[0]
                    if code in (301, 302):
                        code = self.follow(target)[1]
                    if code != 200:
                        broken.append("%s -> %s (%d)" % (url, ref, code))
        self.assertEqual(broken, [])

    # -- the kit tree and the zip --------------------------------------------------------------

    def test_kit_tree_holds_exactly_the_shipped_files(self):
        got = sorted(os.path.relpath(os.path.join(r, f), os.path.join(self.d1, "kit")).replace(os.sep, "/")
                     for r, _, fs in os.walk(os.path.join(self.d1, "kit")) for f in fs)
        self.assertEqual(got, self.kit_files)
        self.assertIn("ELEVATE.md", got)
        self.assertIn("tools/check.py", got)
        for rel in got:
            parts = rel.split("/")
            self.assertFalse(rel.startswith(("engine/tests/", "tools/tests/")), rel)
            self.assertNotIn("elevate-film", parts, rel)
            self.assertFalse(set(parts) & {"__pycache__", "shots", ".film", ".audit"}, rel)
            self.assertFalse(any(p.startswith(".") for p in parts), rel)
            self.assertFalse(rel.endswith(".pyc"), rel)

    def test_skip_rules_negative_control(self):
        for rel in ("engine/x/__pycache__/a.pyc", "examples/v/shots/a.png", "examples/v/.film/a.jpg",
                    ".audit/a.json", "a/.DS_Store", "tools/b.pyc"):
            self.assertTrue(B.skipped(rel), rel)
        for rel in ("ELEVATE.md", "examples/v/index.html", "tools/tests/fixtures/static/index.html"):
            self.assertFalse(B.skipped(rel), rel)

    def test_kit_ships_what_a_user_needs_and_not_its_own_suites(self):
        tops = {rel.split("/")[0] for rel in self.kit_files}
        for need in ("engine", "playbook", "crew", "tools", "templates", "examples", "fonts", "ELEVATE.md"):
            self.assertIn(need, tops)
        self.assertIn("engine/demo/kitchen-sink.html", self.kit_files)
        self.assertEqual([r for r in self.kit_files if r.startswith("tools/")], ["tools/check.py"])
        # the suites stay in the repository
        self.assertTrue(os.path.isfile(os.path.join(REPO, "kit", "tools", "tests", "test_check.py")))

    def test_build_refuses_film_big_files_and_scratch_paths(self):
        top = os.path.join(self.tmp, "shippable")
        os.makedirs(os.path.join(top, "elevate-film"))
        cases = {
            "elevate-film/a.txt": b"x",
            "examples/v/film.html": b"<p>film</p>",
            "examples/v/desktop-003-y1350.jpg": b"x",
            "big.bin": b"0" * (B.MAX_FILE_BYTES + 1),
            "VERIFY.md": b"see /tmp/claude-1000/s/1/scratchpad/film.html\n",
            "notes.txt": b"one\ntwo /home/someone/x\n",
        }
        for rel, data in cases.items():
            path = os.path.join(top, *rel.split("/"))
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as fh:
                fh.write(data)
        for rel in cases:
            with self.assertRaises(B.BuildError, msg=rel) as cm:
                B.check_shippable(top, [rel], "kit")
            self.assertIn(rel, str(cm.exception))
        self.assertIn("notes.txt:2", str(self.capture(B.check_shippable, top, ["notes.txt"], "kit")))
        # negative control: clean files pass
        with open(os.path.join(top, "ok.md"), "w", encoding="utf-8") as fh:
            fh.write("film it with check.py film --out film/ (a relative name)\n")
        B.check_shippable(top, ["ok.md"], "kit")
        B.check_shippable(os.path.join(REPO, "kit"), B.walk(os.path.join(REPO, "kit"), B.SKIP_KIT_PATHS), "kit")

    def capture(self, fn, *a):
        try:
            fn(*a)
        except B.BuildError as e:
            return e
        return None

    def test_llms_txt_does_not_promise_a_kit_index(self):
        with open(os.path.join(self.d1, "llms.txt"), encoding="utf-8") as fh:
            llms = fh.read()
        self.assertNotIn("served raw under %s/kit/." % ORIGIN, llms)
        self.assertIn("/kit/<path>", llms)

    def test_zip_unpacks_to_a_kit_whose_starter_passes_lint(self):
        zpath = os.path.join(self.d1, "elevate-kit.zip")
        with zipfile.ZipFile(zpath) as z:
            names = z.namelist()
            self.assertEqual(names, sorted(names))
            self.assertEqual(names, ["elevate-kit/" + r for r in self.kit_files])
            for info in z.infolist():
                self.assertEqual(info.date_time, (1980, 1, 1, 0, 0, 0), info.filename)
                with open(os.path.join(self.d1, "kit", info.filename[len("elevate-kit/"):]), "rb") as fh:
                    self.assertEqual(z.read(info), fh.read(), info.filename)
            out = os.path.join(self.tmp, "unzipped")
            z.extractall(out)
        kit = os.path.join(out, "elevate-kit")
        self.assertTrue(os.path.isfile(os.path.join(kit, "ELEVATE.md")))
        r = subprocess.run([sys.executable, os.path.join(kit, "tools", "check.py"), "lint",
                            os.path.join(kit, "templates", "starter")],
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=300)
        self.assertEqual(r.returncode, 0, r.stdout.decode("utf-8", "replace")[-3000:])

    def test_zip_is_deterministic(self):
        a, b = sha256(os.path.join(self.d1, "elevate-kit.zip")), sha256(os.path.join(self.d2, "elevate-kit.zip"))
        self.assertEqual(a, b)
        self.assertEqual(a, self.health["sha256"])
        self.assertEqual(tree_digest(self.d1), tree_digest(self.d2), "the whole dist/ is reproducible")

    # -- generated files -----------------------------------------------------------------------

    def test_health_json(self):
        with open(os.path.join(self.d1, "health.json"), encoding="utf-8") as fh:
            h = json.load(fh)
        with open(os.path.join(REPO, "kit", "VERSION"), encoding="utf-8") as fh:
            version = fh.read().strip()
        with open(os.path.join(REPO, "RELEASE"), encoding="utf-8") as fh:
            release = int(fh.read().strip())
        self.assertEqual(set(h), {"ok", "version", "release", "sha256", "built"})
        self.assertIs(h["ok"], True)
        self.assertEqual(h["version"], version)
        self.assertIsInstance(h["release"], int)
        self.assertEqual(h["release"], release)
        self.assertGreaterEqual(h["release"], 8)
        self.assertEqual(h["sha256"], sha256(os.path.join(self.d1, "elevate-kit.zip")))
        self.assertEqual(h["built"], BUILT)
        self.assertEqual(B.iso_utc("2026-12-13T11:00:00+01:00"), BUILT)
        with self.assertRaises(B.BuildError):
            B.iso_utc("yesterday")

    def test_prompt_and_llms(self):
        with open(os.path.join(REPO, "build", "prompt.md"), encoding="utf-8") as fh:
            source = fh.read()
        with open(os.path.join(self.d1, "prompt.md"), encoding="utf-8") as fh:
            prompt = fh.read()
        self.assertEqual(prompt, source.replace("{{origin}}", ORIGIN))
        self.assertLess(len(prompt.splitlines()), 60, "prompt.md must stay under 60 lines")
        for needle in (ORIGIN + "/elevate-kit.zip", ORIGIN + "/health.json", "sha256", "./elevate-kit",
                       ORIGIN + "/kit/ELEVATE.md", "elevate-kit/ELEVATE.md", "Website:",
                       "crew/00-intake.md", "crew/README.md", "Stage 7"):
            self.assertIn(needle, prompt)
        self.assertEqual(B.PROMPT_LINE.format(origin=ORIGIN), SPEC_LINE + "\n")
        with open(os.path.join(REPO, "SPEC.md"), encoding="utf-8") as fh:
            self.assertIn("\n" + SPEC_LINE + "\n", fh.read(), "SPEC.md section 6 and the built prompt differ")
        with open(os.path.join(self.d1, "llms.txt"), encoding="utf-8") as fh:
            llms = fh.read()
        self.assertTrue(llms.startswith("# Elevate\n"))
        self.assertIn("\n" + SPEC_LINE + "\n", llms)
        self.assertIn("- [prompt.md](%s/prompt.md): " % ORIGIN, llms)
        self.assertIn("- [crew/README.md](%s/kit/crew/README.md): " % ORIGIN, llms)
        self.assertLess(llms.index("(%s/prompt.md)" % ORIGIN), llms.index("## Kit files"))
        section = llms.split("\n## Kit files\n", 1)[1]
        lines = [l for l in section.splitlines() if l.startswith("- [")]
        self.assertEqual(len(lines), len(self.kit_files))
        for rel in self.kit_files:
            mine = [l for l in lines if l.startswith("- [%s](%s/kit/%s): " % (rel, ORIGIN, rel))]
            self.assertEqual(len(mine), 1, rel)
            self.assertGreater(len(mine[0].split("): ", 1)[1]), 2, rel)
        with open(os.path.join(self.d1, "index.html"), encoding="utf-8") as fh:
            page = fh.read()
        self.assertIn(ORIGIN + "/prompt.md and do what it says", page)

    # -- the crew: what the one-line prompt relies on ------------------------------------------

    def test_crew_ships_and_elevate_md_starts_it(self):
        for rel in B.CREW_FILES:
            self.assertIn(rel, self.kit_files, rel)
            self.assertTrue(os.path.isfile(os.path.join(self.d1, "kit", rel)), rel)
        with zipfile.ZipFile(os.path.join(self.d1, B.ZIP_NAME)) as z:
            names = set(z.namelist())
        for rel in B.CREW_FILES:
            self.assertIn(B.ZIP_TOP + "/" + rel, names)
        with open(os.path.join(REPO, "kit", "ELEVATE.md"), encoding="utf-8") as fh:
            entry = fh.read()
        self.assertLess(len(entry.splitlines()), 190, "ELEVATE.md must stay under 190 lines")
        for rel in B.ELEVATE_LINKS:
            self.assertIn(rel, entry)
        start = entry.index("## Start")
        self.assertLess(start, entry.index("## The bar"), "ELEVATE.md opens with the crew start")

    def test_every_role_template_opens_with_the_users_order(self):
        for name in ROLE_FILES:
            with open(os.path.join(REPO, "kit", "crew", name + ".md"), encoding="utf-8") as fh:
                text = fh.read()
            self.assertEqual(templates_missing_the_order(text), [], name)
            self.assertIn("{USER_REQUEST}", text, name)
        with open(os.path.join(REPO, "kit", "crew", "claude-code-workflow.js"), encoding="utf-8") as fh:
            js = fh.read()
        self.assertTrue(js.startswith("export const meta = {"), "the Workflow script starts with meta")
        self.assertIn(ORDER_OPENING, js)
        # negative controls: a template without the order, and a role file without a template
        self.assertTrue(templates_missing_the_order("x\n```text\nAudit the site in {SITE}.\n```\n"))
        self.assertTrue(templates_missing_the_order("# Role with no template\n"))

    def test_every_role_routes_a_tool_to_tool_md(self):
        """A tool (Kind: tool) must reach crew/tool.md from every role and from the entry files."""
        def unrouted(text):
            return not any("crew/tool.md" in b for b in templates_of(text))
        for name in ROLE_FILES:
            with open(os.path.join(REPO, "kit", "crew", name + ".md"), encoding="utf-8") as fh:
                text = fh.read()
            # the routing line sits inside the prompt template the role actually receives
            self.assertFalse(unrouted(text), name)
        for rel in ("kit/ELEVATE.md", "build/prompt.md", "kit/crew/00-intake.md", "kit/crew/README.md",
                    "kit/crew/modes.md", "kit/crew/claude-code-workflow.js", "kit/playbook/07-panels.md"):
            with open(os.path.join(REPO, rel), encoding="utf-8") as fh:
                self.assertIn("tool.md", fh.read(), rel)
        self.assertIn("crew/tool.md", self.kit_files)
        with open(os.path.join(REPO, "kit", "crew", "tool.md"), encoding="utf-8") as fh:
            tool = fh.read()
        heads = re.findall(r"^## (T\d+)\b", tool, re.M)
        self.assertEqual(heads, ["T%d" % i for i in range(12)])
        self.assertEqual(templates_missing_the_order(tool), [], "the baseline template opens with the order")
        # negative controls: a role file with its routing line removed, and a tool.md missing a section
        with open(os.path.join(REPO, "kit", "crew", "developer.md"), encoding="utf-8") as fh:
            dev = fh.read()
        self.assertTrue(unrouted(dev.replace("crew/tool.md", "crew/README.md")))
        cut = re.sub(r"^## T7\b", "## Creativity", tool, flags=re.M)
        self.assertNotEqual(re.findall(r"^## (T\d+)\b", cut, re.M), ["T%d" % i for i in range(12)])

    def test_creativity_verdict_schema_is_json_and_demands_frames(self):
        with open(os.path.join(REPO, "kit", "crew", "creativity-auditor.md"), encoding="utf-8") as fh:
            text = fh.read()
        blocks = re.findall(r"```json\n(.*?)```", text, re.S)
        self.assertEqual(len(blocks), 1)
        verdict = json.loads(blocks[0])
        for key in ("round", "score", "frames_looked_at", "one_line", "must_fix", "keep", "seven_failures"):
            self.assertIn(key, verdict)
        self.assertIn("must not have built", text)
        self.assertIn("never scores from code", text)
        with open(os.path.join(REPO, "kit", "crew", "reviewer.md"), encoding="utf-8") as fh:
            review = json.loads(re.findall(r"```json\n(.*?)```", fh.read(), re.S)[0])
        self.assertIn("findings", review)

    def test_build_fails_without_the_crew_or_the_prompt(self):
        """Negative controls: each missing piece stops the build; the intact copy passes the check."""
        root = os.path.join(self.tmp, "crew-contract")
        copy_sources(root)
        kit = os.path.join(root, "kit")
        B.check_contract(root, B.walk(kit, B.SKIP_KIT_PATHS))  # the intact copy passes
        for rel in B.CREW_FILES:
            path = os.path.join(kit, *rel.split("/"))
            os.rename(path, path + ".off")
            try:
                with self.assertRaises(B.BuildError, msg=rel) as cm:
                    B.build(root, os.path.join(root, "dist"), BUILT)
                self.assertIn(rel, str(cm.exception))
            finally:
                os.rename(path + ".off", path)
        prompt = os.path.join(root, "build", "prompt.md")
        os.rename(prompt, prompt + ".off")
        with self.assertRaises(B.BuildError) as cm:
            B.build(root, os.path.join(root, "dist"), BUILT)
        self.assertIn("prompt.md", str(cm.exception))
        os.rename(prompt + ".off", prompt)
        entry = os.path.join(kit, "ELEVATE.md")
        with open(entry, encoding="utf-8") as fh:
            text = fh.read()
        for rel in B.ELEVATE_LINKS:
            with open(entry, "w", encoding="utf-8") as fh:
                fh.write(text.replace(rel, "crew/"))
            with self.assertRaises(B.BuildError, msg=rel) as cm:
                B.build(root, os.path.join(root, "dist"), BUILT)
            self.assertIn("does not link the crew", str(cm.exception))
        with open(entry, "w", encoding="utf-8") as fh:
            fh.write(text)
        B.check_contract(root, B.walk(kit, B.SKIP_KIT_PATHS))
        self.assertFalse(os.path.exists(os.path.join(root, "dist")), "a refused build writes nothing")

    def test_no_placeholder_left(self):
        for root, _, files in os.walk(self.d1):
            for f in files:
                rel = os.path.relpath(os.path.join(root, f), self.d1)
                if rel.startswith("kit" + os.sep) or not f.endswith((".html", ".txt", ".md", ".json", ".webmanifest")):
                    continue
                with open(os.path.join(root, f), encoding="utf-8") as fh:
                    text = fh.read()
                self.assertIsNone(re.search(r"\{\{\s*[a-z0-9_]+\s*\}\}", text), rel)
                self.assertIsNone(re.search(r"__[A-Z_]+__", text), rel)

    def test_unknown_placeholder_stops_the_build(self):
        root = os.path.join(self.tmp, "bad-placeholder")
        copy_sources(root)
        with open(os.path.join(root, "site", "index.html"), "a", encoding="utf-8") as fh:
            fh.write("<!-- {{nope}} -->\n")
        with self.assertRaises(B.BuildError):
            B.build(root, os.path.join(root, "dist"), BUILT)

    def test_build_refuses_a_dangerous_output_folder(self):
        for out in (REPO, os.path.dirname(REPO), os.path.join(REPO, "kit")):
            with self.assertRaises(B.BuildError, msg=out):
                B.safe_out(out, REPO)

    def test_site_may_not_ship_names_the_build_owns(self):
        root = os.path.join(self.tmp, "clash")
        copy_sources(root)
        with open(os.path.join(root, "site", "health.json"), "w") as fh:
            fh.write("{}")
        with self.assertRaises(B.BuildError):
            B.build(root, os.path.join(root, "dist"), BUILT)

    def test_example_layout_with_a_synthetic_example(self):
        """An example in kit/examples/<name>/ with ../../engine/ paths works at both addresses."""
        root = os.path.join(self.tmp, "with-example")
        copy_sources(root)
        ex = os.path.join(root, "kit", "examples", "demo-site")
        os.makedirs(os.path.join(ex, "shots"))
        with open(os.path.join(ex, "index.html"), "w", encoding="utf-8") as fh:
            fh.write('<!doctype html><html lang="en"><head><title>Demo site</title>'
                     '<link rel="stylesheet" href="../../engine/elevate.css">'
                     '<script src="../../engine/elevate.js"></script></head>'
                     '<body><h1>Demo</h1><a href="STORYBOARD.md">story</a></body></html>\n')
        with open(os.path.join(ex, "STORYBOARD.md"), "w", encoding="utf-8") as fh:
            fh.write("# Demo site storyboard\n")
        with open(os.path.join(ex, "shots", "a.png"), "wb") as fh:
            fh.write(b"x")
        dist = os.path.join(root, "dist")
        health = B.build(root, dist, BUILT)
        self.assertNotEqual(health["sha256"], self.health["sha256"], "a new file must change the checksum")
        self.assertFalse(os.path.exists(os.path.join(dist, "kit", "examples", "demo-site", "shots")))
        self.assertFalse(os.path.exists(os.path.join(dist, "examples")), "examples are served in place, not copied")
        conf = S.Conf()

        def follow(path):
            for _ in range(4):
                code, h, body = S.resolve(conf, dist, "GET", path)
                if code != 301:
                    return path, code, dict(h)
                path = urllib.parse.urljoin(path, dict(h)["Location"])
            return path, code, dict(h)

        self.assertEqual(follow("/examples/demo-site/")[:2], ("/kit/examples/demo-site/", 200))
        self.assertEqual(follow("/examples/demo-site")[:2], ("/kit/examples/demo-site/", 200))
        self.assertEqual(follow("/examples/demo-site/STORYBOARD.md")[:2], ("/kit/examples/demo-site/STORYBOARD.md", 200))
        for ref in ("../../engine/elevate.css", "../../engine/elevate.js", "STORYBOARD.md"):
            self.assertEqual(S.resolve(conf, dist, "GET", urllib.parse.urljoin("/kit/examples/demo-site/", ref))[0], 200, ref)
        with open(os.path.join(dist, "llms.txt"), encoding="utf-8") as fh:
            self.assertIn("/kit/examples/demo-site/): live example site", fh.read())
        os.remove(os.path.join(ex, "index.html"))
        with self.assertRaises(B.BuildError):
            B.build(root, dist, BUILT)

    # -- public text: privacy, long dash, CSP ---------------------------------------------------

    def public_texts(self):
        texts = text_files(os.path.join(REPO, "site"), "site/") + text_files(os.path.join(REPO, "kit"), "kit/")
        for f in ("prompt.md", "llms.txt", "index.html", "health.json"):
            with open(os.path.join(self.d1, f), encoding="utf-8") as fh:
                texts.append(("dist/" + f, fh.read()))
        return texts

    def test_nothing_private_in_the_public_site(self):
        hits = []
        for rel, text in self.public_texts():
            hits += private_hits(rel, text)
        self.assertEqual(hits, [])

    def test_private_rule_negative_control(self):
        self.assertTrue(private_hits("x.md", "built for Multitec by the team"))
        self.assertTrue(private_hits("x.md", "mail someone@example.com"))
        self.assertTrue(private_hits("LICENSE", "Copyright (c) 2027 Sergio Conejero and friends"))
        self.assertFalse(private_hits("x.md", "see %s/kit/ELEVATE.md" % ORIGIN))
        self.assertFalse(private_hits("kit/LICENSE", "Copyright (c) 2026 Sergio Conejero"))

    def test_no_long_dash_in_site_and_kit(self):
        bad = []
        for rel, text in self.public_texts():
            if LONG_DASH in text:
                bad.append(rel)
            if rel.endswith(".html") and re.search(r"&mdash;|&#8212;|&#x2014;", text, re.I):
                bad.append(rel + " (entity)")
        self.assertEqual(bad, [])

    def test_html_is_strict_csp_clean(self):
        bad = []
        for rel, text in self.public_texts():
            if rel.endswith((".html", ".htm")) and not rel.startswith("kit/tools/tests/"):
                bad += ["%s: %s" % (rel, p) for p in csp_problems(text)]
        self.assertEqual(bad, [])
        self.assertTrue(csp_problems('<p style="color:red" onclick="x()"></p><style></style><script>1</script>'))

    def test_csp_header_matches_check_py_and_covers_what_ships(self):
        csp = csp_from_headers_conf()
        self.assertTrue(csp and csp.startswith("default-src 'none'"), csp)
        self.assertEqual(csp, strict_csp_of_check_py(),
                         "deploy/headers.conf and STRICT_CSP in kit/tools/check.py must stay identical")
        directives = {d.split()[0]: d.split()[1:] for d in (x.strip() for x in csp.split(";")) if d}
        for need in ("script-src", "style-src"):
            self.assertEqual(directives[need], ["'self'"], need)
        html_text = " ".join(t for r, t in self.public_texts() if r.endswith(".html") and not r.startswith("kit/tools/tests/"))
        js_text = " ".join(t for r, t in self.public_texts() if r.endswith(".js"))
        if re.search(r"<(video|audio)\b", html_text, re.I):
            self.assertIn("'self'", directives.get("media-src", []), "a page ships video or audio: add media-src 'self'")
        if re.search(r"<iframe\b", html_text, re.I):
            self.assertIn("'self'", directives.get("frame-src", []), "a page frames another: add frame-src 'self'")
            self.assertIn("'self'", directives.get("frame-ancestors", []), "a framed page needs frame-ancestors 'self'")
        if "createObjectURL" in js_text:
            self.assertIn("blob:", directives.get("img-src", []) + directives.get("media-src", []),
                          "a script makes blob: URLs; allow blob: where they are used")

    # -- the home page: its examples and its two languages ----------------------------------------

    def test_every_example_ships_and_is_on_the_home_page(self):
        """Each kit example is served, linked from the road and the skyline, with its own art."""
        names = self.examples()
        self.assertIn("invernadero", names, "the panel example ships")
        self.assertGreaterEqual(len(names), 5)
        with open(os.path.join(self.d1, "index.html"), encoding="utf-8") as fh:
            page = fh.read()
        self.assertEqual(example_gaps(page, names), [])
        self.assertTrue(os.path.isfile(os.path.join(self.d1, "kit", "examples", "invernadero", "index.html")))
        self.assertTrue(os.path.isfile(os.path.join(self.d1, "img", "art-invernadero.webp")))
        # negative control: an example the page does not show
        self.assertTrue(example_gaps(page, names + ["vivero"]))

    def test_spanish_covers_every_english_string(self):
        with open(os.path.join(REPO, "site", "index.html"), encoding="utf-8") as fh:
            page = fh.read()
        with open(os.path.join(REPO, "site", "i18n.js"), encoding="utf-8") as fh:
            js = fh.read()
        with open(os.path.join(REPO, "site", "site.js"), encoding="utf-8") as fh:
            site_js = fh.read()
        self.assertEqual(i18n_gaps(page, js, site_js), [])
        # negative controls: a new English string with no Spanish, a script key with no English
        self.assertTrue(i18n_gaps(page + '<p data-i18n="new.key">New</p>', js, site_js))
        self.assertTrue(i18n_gaps(page, js, site_js + "t.t('only.es');"))

    # -- deploy files ---------------------------------------------------------------------------

    def test_deploy_rules(self):
        with open(os.path.join(REPO, "deploy", "nginx.conf"), encoding="utf-8") as fh:
            conf = fh.read()
        with open(os.path.join(REPO, "deploy", "Dockerfile"), encoding="utf-8") as fh:
            docker = fh.read()
        self.assertNotRegex(conf, r"add_header Cache-Control[^;]*always")
        self.assertRegex(conf, r"location = /health\.json")
        self.assertNotRegex(conf, r"location = /healthz")
        self.assertRegex(conf, r"absolute_redirect off;")
        self.assertRegex(docker, r"FROM nginxinc/nginx-unprivileged:[^\s@]+@sha256:[0-9a-f]{64}")
        self.assertRegex(docker, r"FROM python:3-alpine@sha256:[0-9a-f]{64} AS build")
        self.assertIn("RUN python3 build/build.py --out /src/dist", docker)
        self.assertIn("COPY --from=build /src/dist /usr/share/nginx/html", docker)
        locs = S.Conf().locations
        self.assertTrue(locs)
        for loc in locs:
            names = [n for n, _, _ in loc.headers]
            self.assertIn("Content-Security-Policy", names, loc)
            self.assertIn("Strict-Transport-Security", names, loc)
        with open(os.path.join(REPO, ".dockerignore"), encoding="utf-8") as fh:
            ignore = fh.read().split()
        for name in ("research", ".audit", "**/.audit", "dist", ".git"):
            self.assertIn(name, ignore)

    def test_serve_dist_refuses_directives_it_does_not_know(self):
        path = os.path.join(self.tmp, "odd.conf")
        with open(path, "w") as fh:
            fh.write("server { listen 8080; gzip on; location / { try_files $uri =404; } }\n")
        with self.assertRaises(S.ConfError):
            S.Conf(path)
        with open(path, "w") as fh:
            fh.write("server { location / { proxy_pass http://x; } }\n")
        with self.assertRaises(S.ConfError):
            S.Conf(path)


if __name__ == "__main__":
    unittest.main()
