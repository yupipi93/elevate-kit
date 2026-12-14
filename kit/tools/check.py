#!/usr/bin/env python3
"""Elevate check: lint, film and measured liveness for a web page.

Python 3.8+, standard library only. Drives Chrome or Chromium over the Chrome
DevTools Protocol with its own minimal WebSocket client.

  check.py lint <dir>             static rules, no browser
  check.py film <url|dir> --out D screenshots along the scroll + film.html
  check.py live <url|dir>         measured liveness (motion, pointer, phone, ...)
  check.py all  <url|dir>         everything; exit 0 only when all pass

Every subcommand takes --json. Exit codes: 0 all checks pass (warnings allowed),
1 at least one check failed, 2 bad usage or unreachable target, 3 no browser or
browser failure, 4 no check failed but at least one was inconclusive because the
machine was too slow to decide (re-run it, ideally on a less loaded machine).

Verdicts do not depend on how fast the machine is. Waits are counted in rendered
frames and in the page's own simulated time (frame steps capped at 0.05 s, as the
engine caps them), not in wall-clock seconds; scroll positions are read once the
page has settled (unchanged over consecutive frames). Only live.pacing measures
speed, and it only warns.
"""

import argparse
import atexit
import base64
import hashlib
import html
import html.parser
import http.server
import json
import math
import os
import re
import shutil
import signal
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import zlib

VERSION = "2.0.0"

# Every number the checks compare against, in one place. Each says why.
THRESHOLDS = {
    # Lint
    "page_weight_bytes": 3000000,     # about 2 s on a decent 4G phone link; heavier pages lose the opening moment
    "asset_bytes": 600000,            # one photo resized to 1600 px wide fits; a larger file is an unresized original
    # Film
    "film_step_viewports": 0.5,       # half a viewport between frames: no scene can hide between two frames
    "film_settle_ms": 700,            # the engine lerp (k 0.145 per 60 Hz frame) is within 0.5 % of target after 0.6 s
    "film_max_frames": 120,           # per device; long pages get a wider step instead of an endless film
    "jpeg_quality": 72,               # readable contact sheet at about 60 KB per desktop frame
    # Pixel comparison (tiny PNG screenshots decoded in pure Python)
    "tiny_scale": 0.125,              # 1440x900 becomes 180x112: enough to see motion, cheap to decode
    "pixel_tolerance": 24,            # channel delta (0-255) that counts as a change; absorbs software-raster dither (validated: identical frames give 0.0)
    "state_grid": [16, 10],           # coarse colour layout used to tell visual states apart
    "state_distance": 12.0,           # mean RGB distance on that grid for a new state; scrolled plain text stays below 6
    "min_states": 4,                  # opening, two scenes and an ending: fewer means the page never transforms
    "unexplained_change": 0.12,       # share of the overlap that differs from the previous frame moved by the scroll: a transformation, not plain scrolling (text resampling stays under 5 %)
    "min_transforms": 3,              # stops where the page changed in place; coloured static sections give 0
    # Scroll story
    "pin_min_viewports": 1.0,         # SPEC: a pinned scene holds for at least one viewport of scroll
    "pin_position_tolerance_px": 2,   # sub-pixel rounding of sticky positioning
    "pin_min_height_viewports": 0.5,  # a sticky nav bar is not a scene
    "pin_inner_states": 3,            # distinct states of the stage's own content while held (start, middle, end of one viewport)
    "axis_min_shift_viewports": 0.5,  # a horizontal move of half a screen is a change of axis, not a reveal nudge
    "time_drift_px": 2,               # movement while the scroll is still means a time-driven marquee, not scroll-driven
    "axis_repeat_tolerance": 0.03,    # back at an earlier stop the strip must be within 3 % of the viewport width of where it was
    "settle_min_frames": 30,          # after a scroll, at least this many rendered frames: the engine lerp leaves under 1 % of the jump (0.855^30)
    "settle_every_frames": 3,         # settled = the measured position is identical across this many frames, twice in a row
    "settle_max_frames": 240,         # still moving after this many frames with the scroll still: time-driven, not scroll-driven (a lerp needs about 55)
    "settle_max_s": 25.0,             # wall-clock cap of one settle; hit before the frame cap, the machine was too slow to decide (inconclusive)
    "axis_hold_s": 1.2,               # and it must stay still this long (a 2 s carousel timer is caught by the hold or by the return trip)
    "axis_hold_frames": 60,           # and for at least this many frames, so a slow machine holds as long in page time
    # Pointer and opening
    "pointer_hold_s": 4.5,            # the pointer circles one spot this long, then another: a school turns in about 1 s, then swims 576 px (measured: arrives in 3.5 to 4 s)
    "pointer_near_radius": 0.3,       # "near the pointer" is within this share of the canvas' shorter side (at least 120 px); a following school mills 60 to 250 px around it
    "canvas_sample_width": 160,       # canvas read back at this width (area averaged): soft gradients still register
    "pointer_min_level": 2.0,         # mean channel change (0-255) the pointer must cause near itself, or over the whole canvas
    "pointer_vs_idle_ratio": 2.0,     # and at least twice what the canvas does alone in the same time, so idle animation is ruled out
    "pointer_min_gather": 0.2,        # or the ink goes where the pointer goes: mean of the two legs (share near the spot with the pointer there minus with it away)
    "pointer_min_leg": 0.05,          # and both legs agree: the ink came to A and then to B
    "sim_step_cap_s": 0.05,           # the engine's per-frame time step cap: holds and pointer paths are timed in this page time, not wall clock
    "pointer_sweep_s": 1.0,           # a sweep across 70 % of the canvas in 1 s of page time (about 1000 px/s on a desktop: a hand flicking the mouse)
    "pointer_sweep_rest_s": 0.4,      # the pointer rests at the end of the sweep, so pushed marks finish moving (drift's drag is 1.4/s)
    "pointer_sweep_calm_s": 1.5,      # page time with the pointer away between sweeps: a wind's push decays (drift: to 12 %)
    "pointer_sweep_band": 0.2,        # the band around the sweep line, as a share of the canvas height, where the ink is followed
    "pointer_persist_px": 3,          # ink that has ink within 3 canvas samples afterwards persisted (about 27 px on a desktop: slow drift stays within it)
    "pointer_min_disrupt": 0.25,      # or a quarter more of the ink near the sweep line went elsewhere than far from it, every sweep
    "pointer_min_shift": 0.02,        # the ink in that band must move at least 2 % of the canvas width in the sweep's direction, every sweep
    "pointer_shift_vs_idle": 2.0,     # and at least twice the largest shift the canvas makes alone over the same time and band
    "pointer_retry_below_fps": 20,    # a canvas that did not answer at a lower frame rate is measured again with longer holds
    "pointer_judge_min_fps": 10,      # below this, a canvas that changes but did not answer is inconclusive, not failed
    "intro_window_s": 3.0,            # SPEC: an opening sequence lives in the first 3 s after fonts are ready
    "intro_cap_s": 40.0,              # on a slow machine wait for fonts and the engine's introend up to this long after DOMContentLoaded (a page event ends the window, not this cap)
    "intro_quiet_s": 0.5,             # keep watching this long after introend, so the settle is part of the film
    "intro_min_frames": 4,            # fewer screencast frames than this cannot show an opening: the machine is too slow to judge
    "intro_max_frames": 60,           # frames decoded for the opening (evenly subsampled): pure Python PNG decoding is slow
    "intro_min_change": 0.02,         # 2 % of the viewport must change after fonts are ready
    "intro_vs_idle_ratio": 1.5,       # the opening must move more than the idle page does later, filmed the same way for as long
    "intro_idle_max_s": 6.0,          # the idle film lasts as long as the opening window, up to this
    # Errors and network
    "max_console_errors": 0,          # an error is a broken promise to the visitor
    "max_failed_requests": 0,         # a 404 is a missing font, image or script
    "max_external_requests": 0,       # SPEC: no external request at runtime
    # Frame pacing (warn only unless --strict-fps: CI and headless software rendering are slow)
    "fps_min_median": 50,             # 60 Hz displays with some slack
    "long_frame_ms": 50,              # a frame this long is visible as a hitch
    "long_frame_max_share": 0.05,     # more than 1 in 20 frames hitching is jank
    "scripted_scroll_ms": 2000,       # long enough to sample about 120 frames at 60 Hz
    # GPU layers (playbook/05-craft.md rule C5): software rendering never shows these faults, a real
    # graphics card does (Selva, 14 Dec 2026: the whole descent blinked on scroll, static it was fine)
    "gpu_step_viewports": 0.1,        # the walk scrolls a tenth of a screen per step, two frames each
    "gpu_max_steps": 400,             # a page of 40 screens is still walked whole
    "gpu_effect_viewports": 1.5,      # a mask, blend or backdrop filter on an element this large (either side)
    "gpu_layer_viewports": 2.5,       # an engine-moved element whose box with its children spans this much
    "gpu_churn_steps": 6,             # a filter or mask value that changes on this many consecutive steps
    "gpu_churn_mask_share": 0.125,    # masks, blends and changing masks count on elements covering this share of the screen
    # GPU texture memory (live.gpu-memory): the walk reads Chrome's own layer tree on a 2x screen.
    # Selva's descent held about 500 MB and every forest layer vanished for a few frames at a time on
    # an Apple Silicon Mac (Chrome 158, 14 Dec 2026): tiles evicted and re-rastered.
    "gpu_mem_fail_mb": 256,           # estimated texture memory at one scroll position, at 2x
    "gpu_mem_warn_mb": 128,
    "gpu_mem_step_viewports": 0.25,   # a quarter screen per step
    "gpu_mem_max_steps": 240,
    # Reduced motion, phone, no JavaScript
    "reduced_max_change": 0.001,      # nothing may move: allows a stray pixel of caret or subpixel noise
    "reduced_text_ratio": 0.9,        # 90 % of the text seen with motion must be visible without it
    "nojs_text_ratio": 0.9,           # SPEC: content first, the engine only enhances
    "overflow_tolerance_px": 1,       # rounding of fractional widths
    "tap_min_px": 24,                 # WCAG 2.2 target size minimum (2.5.8), inline text links exempt
    # Film analysis (the field-tested defects every creativity audit of the first four sites found)
    "film_empty_ink": 0.005,          # a frame where under 0.5 % of the pixels differ from its own background colour is an empty screen (measured: blank 0.0 %, one heading and a line 0.65 %, one 56 px sentence 1.1 %, a hero 2 to 4 %)
    "film_ink_tolerance": 32,         # channel distance from the background colour that counts as ink (absorbs grain and soft light layers)
    "film_nav_band": 0.1,             # the top 10 % of a frame holds the navigation: it does not count as content
    "film_still_change": 0.01,        # two consecutive frames that differ on under 1 % of their pixels are the same picture
    "film_still_viewports": 1.5,      # the same picture for 1.5 viewports of scroll or more is a dead stretch (the audits found 2.5 viewports with two states)
    "opening_step_ms": 250,           # film --opening: one frame per 250 ms of page time (virtual time, so a slow machine gives the same frames)
    "opening_ms": 3000,               # and the first 3 s, the window of the opening moment
    # Story lint (static, from the HTML)
    "climax_min_length": 4.0,         # the scene that holds the flood lasts 4 viewports or more: build-up, flood, and a held new world (first-pass sites at 3 to 3.6 read as short)
    "steps_max_length": 3.0,          # a stacked steps scene longer than 3 viewports is the pinned card swap all four audits called the most generic block
    # Craft (text read along the whole scroll, desktop and phone)
    "craft_step_viewports": 0.5,      # text is sampled every half viewport, inside pins too
    "body_text_chars": 40,            # an element with 40 characters of its own text or more is body copy, not a label
    "body_text_min_px": 16,           # 05-craft: body never under 1rem; under it warns
    "body_text_fail_px": 15,          # under 15 px body copy fails (the audits: small faint text)
    "text_contrast_body": 4.5,        # WCAG AA for body text, opacity included (faint text is low contrast text)
    "text_contrast_large": 3.0,       # WCAG AA for text of 24 px and more
    "large_text_px": 24,
    "text_collision_share": 0.35,     # two visible lines of text overlapping on 35 % of the smaller one are overprinted (stacked lines at line-height .9 overlap about 22 %)
    "text_opaque": 0.8,               # only text at 80 % opacity or more counts in a collision (a cross-fade is not an overprint)
    "strip_equal_width": 1.1,         # panels within 10 % of each other's width are equal
    "strip_min_panels": 3,            # with three content panels or more a row of equals reads as a card row
}

DESKTOP = {"name": "desktop", "width": 1440, "height": 900, "scale": 1, "mobile": False}
PHONE = {"name": "phone", "width": 390, "height": 844, "scale": 2, "mobile": True}
RETINA = {"name": "retina", "width": 1920, "height": 1080, "scale": 2, "mobile": False}  # the window that blinked
PHONE_UA = ("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")
LONG_DASH = chr(0x2014)  # built, so this file never contains the character it hunts
# The character, its HTML entities and its JS and CSS escapes (written so this file holds none of them).
LONG_DASH_RE = re.compile("|".join([re.escape(LONG_DASH), "&" + "mdash;", "&#0*8212;", "&#x0*2014;",
                                    r"\\u2014", r"\\u\{2014\}", r"\\0*2014(?![0-9a-fA-F])"]), re.I)
# Exactly what the Elevate site sends (deploy/headers.conf). default-src 'none' also blocks media,
# workers, frames and blob: images, so a page that passes here works when deployed.
STRICT_CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; "
              "manifest-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
# link rel values that make the browser fetch or connect; canonical, alternate and friends fetch nothing.
FETCHING_RELS = {"stylesheet", "preload", "modulepreload", "icon", "apple-touch-icon", "mask-icon", "manifest",
                 "prefetch", "preconnect", "dns-prefetch", "prerender"}

THEME_TOGGLE = "data-el-mode-toggle"  # the engine's light/dark switch (elevate.js register('mode-toggle'))

EXIT_OK, EXIT_FAIL, EXIT_USAGE, EXIT_BROWSER, EXIT_INCONCLUSIVE = 0, 1, 2, 3, 4
INCONCLUSIVE = "inconclusive"  # a status: the machine was too slow to decide; never a pass, never a fail


class UsageError(Exception):
    """Bad arguments or an unreachable target (exit 2)."""


class BrowserError(Exception):
    """No browser, or the browser failed (exit 3)."""


# ---------------------------------------------------------------------------
# Results


def result(check_id, status, summary, measured=None, threshold=None, fix=None, details=None):
    """One check outcome. status is pass, fail, warn, skip or inconclusive."""
    out = {"id": check_id, "status": status, "summary": summary}
    if measured is not None:
        out["measured"] = measured
    if threshold is not None:
        out["threshold"] = threshold
    if fix and status in ("fail", "warn", INCONCLUSIVE):
        out["fix"] = fix
    if details:
        out["details"] = details
    return out


def overall_ok(checks):
    return all(c["status"] not in ("fail", INCONCLUSIVE) for c in checks)


def exit_code(checks):
    """1 when a check failed; otherwise 4 when one could not be decided; otherwise 0."""
    if any(c["status"] == "fail" for c in checks):
        return EXIT_FAIL
    if any(c["status"] == INCONCLUSIVE for c in checks):
        return EXIT_INCONCLUSIVE
    return EXIT_OK


# ---------------------------------------------------------------------------
# Lint


LAYOUT_PROPS = re.compile(
    r"^(width|height|min-width|min-height|max-width|max-height|top|left|right|bottom|inset"
    r"|margin(-\w+)?|padding(-\w+)?|font-size|line-height|gap|border(-\w+)?-width)$")
URL_IN_CSS = re.compile(r"url\(\s*(['\"]?)([^'\")]+)\1\s*\)", re.I)
IMPORT_IN_CSS = re.compile(r"@import\s+(?:url\()?\s*['\"]([^'\"]+)['\"]", re.I)
FETCHING_ATTRS = {"src", "href", "poster", "data", "srcset", "xlink:href", "imagesrcset"}
SKIP_DIRS = {".git", "node_modules", "__pycache__", ".treehouse"}
TEXT_EXT = {".html", ".htm", ".css", ".js", ".md", ".txt", ".svg", ".json"}


def is_external(url):
    """True when loading url would reach another host (or any host from file://)."""
    u = url.strip()
    if u.startswith("//"):
        return True
    scheme = urllib.parse.urlsplit(u).scheme.lower()
    return scheme in ("http", "https", "ws", "wss", "ftp")


def is_local_ref(url):
    u = url.strip()
    if not u or u.startswith("#") or is_external(u):
        return False
    scheme = urllib.parse.urlsplit(u).scheme.lower()
    return scheme == ""


def local_path(base_file, ref):
    path = urllib.parse.unquote(urllib.parse.urlsplit(ref).path)
    if not path:
        return None
    if path.startswith("/"):
        return None  # root-relative: resolved against the site root by the caller
    return os.path.normpath(os.path.join(os.path.dirname(base_file), path))


class PageParser(html.parser.HTMLParser):
    """Collects what the lint rules need from one HTML file."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = []          # (tag, attrs dict, line)
        self.text = []          # (text, line) outside script/style
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v if v is not None else "") for k, v in attrs}
        self.tags.append((tag.lower(), a, self.getpos()[0]))
        if tag.lower() in ("script", "style", "template"):
            self._skip += 1

    def handle_startendtag(self, tag, attrs):
        a = {k.lower(): (v if v is not None else "") for k, v in attrs}
        self.tags.append((tag.lower(), a, self.getpos()[0]))

    def handle_endtag(self, tag):
        if tag.lower() in ("script", "style", "template") and self._skip:
            self._skip -= 1

    def handle_data(self, data):
        if not self._skip and data.strip():
            self.text.append((data, self.getpos()[0]))


def find_pages(target):
    if os.path.isfile(target):
        return [os.path.abspath(target)]
    pages = []
    for root, dirs, files in os.walk(target):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for f in sorted(files):
            if f.lower().endswith((".html", ".htm")):
                pages.append(os.path.abspath(os.path.join(root, f)))
    return pages


def read_text(path):
    with open(path, "rb") as fh:
        return fh.read().decode("utf-8", "replace")


def css_blocks(css, at_rule):
    """Yield (name, body) for each @at_rule name { body } with brace matching."""
    for m in re.finditer(r"@" + at_rule + r"\s+([^{\s]+)\s*\{", css, re.I):
        depth, i = 1, m.end()
        while i < len(css) and depth:
            depth += {"{": 1, "}": -1}.get(css[i], 0)
            i += 1
        yield m.group(1), css[m.end():i - 1]


def strip_css_comments(css):
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def strip_js_comments(js):
    """Rough: block comments, and line comments not preceded by ':' (keeps URLs in strings)."""
    return re.sub(r"(?<![:\\])//[^\n]*", "", re.sub(r"/\*.*?\*/", "", js, flags=re.S))


def line_of(text, index):
    return text.count("\n", 0, index) + 1


def lint_page(page, root, fails):
    """Run the per-page rules; append (rule, where, note) to fails. Returns assets."""
    raw = read_text(page)
    parser = PageParser()
    parser.feed(raw)
    rel = os.path.relpath(page, root)
    assets = {page}
    css_files, js_files = [], []

    def add(rule, line, note):
        fails.setdefault(rule, []).append("%s:%s %s" % (rel, line, note))

    def resolve(ref):
        path = urllib.parse.unquote(urllib.parse.urlsplit(ref).path)
        if path.startswith("/"):
            return os.path.normpath(os.path.join(root, path.lstrip("/")))
        return local_path(page, ref)

    html_attrs = {}
    h1 = 0
    for tag, a, line in parser.tags:
        if tag == "html":
            html_attrs = a
        if tag == "h1":
            h1 += 1
        if tag == "script" and "src" not in a:
            add("csp-inline-script", line, "<script> without src")
        if tag == "style":
            add("csp-style-element", line, "<style> element")
        if "style" in a:
            add("csp-style-attribute", line, '<%s style="...">' % tag)
        for attr in [k for k in a if k.startswith("on")]:
            add("csp-inline-script", line, "%s handler on <%s>" % (attr, tag))
        if tag == "img":
            if "alt" not in a:
                add("img-alt", line, "<img src=%r> has no alt" % a.get("src", ""))
            if not a.get("width") or not a.get("height"):
                add("img-dimensions", line, "<img src=%r> lacks width/height" % a.get("src", ""))
        for attr, val in a.items():
            if attr not in FETCHING_ATTRS or not val:
                continue
            refs = [p.strip().split()[0] for p in val.split(",") if p.strip()] if "srcset" in attr else [val]
            if tag in ("a", "area") and attr == "href":
                continue  # a link is navigation, not a request
            if tag == "link" and attr == "href" and not set(a.get("rel", "").lower().split()) & FETCHING_RELS:
                continue  # canonical, alternate, author...: metadata, nothing is fetched
            for ref in refs:
                if is_external(ref):
                    add("external-host", line, "<%s %s=%r>" % (tag, attr, ref))
                elif is_local_ref(ref) and not ref.startswith("data:"):
                    path = resolve(ref)
                    if path is None:
                        continue
                    if tag == "a":
                        continue
                    if not os.path.exists(path):
                        add("missing-asset", line, "<%s %s=%r> does not exist" % (tag, attr, ref))
                        continue
                    assets.add(path)
                    if tag == "link" and "stylesheet" in a.get("rel", "").lower():
                        css_files.append(path)
                    if tag == "script":
                        js_files.append(path)

    if not html_attrs.get("lang"):
        add("lang", 1, "<html> has no lang attribute")
    if not any(t == "meta" and a.get("name", "").lower() == "viewport" for t, a, _ in parser.tags):
        add("meta-viewport", 1, "no <meta name=viewport>")
    if h1 != 1:
        add("one-h1", 1, "found %d <h1> elements" % h1)
    toggles = [(a, l) for t, a, l in parser.tags if THEME_TOGGLE in a]
    if not toggles:
        add("theme-toggle", 1, "no element with %s" % THEME_TOGGLE)
    elif all("hidden" in a for a, _ in toggles):
        add("theme-toggle", toggles[0][1], "the theme toggle has the hidden attribute")

    text = " ".join(t for t, _ in parser.text)
    for t, line in parser.text:
        # \s also matches the no-break space that &nbsp; becomes
        if re.search(r"lorem\s+ipsum|dolor\s+sit\s+amet", t, re.I):
            add("no-lorem", line, "placeholder text: %r" % t.strip()[:60])

    seen_css = set()
    css_texts = []
    queue = list(css_files)
    while queue:
        css_path = queue.pop(0)
        if css_path in seen_css:
            continue
        seen_css.add(css_path)
        css_raw = read_text(css_path)
        css = strip_css_comments(css_raw)
        css_texts.append(css)
        crel = os.path.relpath(css_path, root)
        for m in IMPORT_IN_CSS.finditer(css):
            ref = m.group(1)
            if is_external(ref):
                fails.setdefault("external-host", []).append("%s:%d @import %s" % (crel, line_of(css, m.start()), ref))
            elif is_local_ref(ref):
                p = local_path(css_path, ref)
                if p and os.path.exists(p):
                    assets.add(p)
                    queue.append(p)
        for fm in re.finditer(r"@font-face\s*\{([^}]*)\}", css, re.I):
            for um in URL_IN_CSS.finditer(fm.group(1)):
                ref = um.group(2)
                if is_local_ref(ref):
                    p = local_path(css_path, ref)
                    if p and not os.path.exists(p):
                        fails.setdefault("fonts-exist", []).append(
                            "%s:%d font %s does not exist" % (crel, line_of(css, fm.start()), ref))
        for um in URL_IN_CSS.finditer(re.sub(r"@import[^;]*;", lambda m: " " * len(m.group(0)), css)):
            ref = um.group(2).strip()
            where = "%s:%d" % (crel, line_of(css, um.start()))
            if is_external(ref):
                fails.setdefault("external-host", []).append("%s url(%s)" % (where, ref))
            elif is_local_ref(ref):
                p = local_path(css_path, ref)
                if p and os.path.exists(p):
                    assets.add(p)
                elif p and not ref.lower().split("?")[0].endswith((".woff2", ".woff", ".ttf", ".otf")):
                    fails.setdefault("missing-asset", []).append("%s url(%s) does not exist" % (where, ref))
        for name, body in css_blocks(css, "keyframes"):
            for pm in re.finditer(r"([a-z-]+)\s*:", body, re.I):
                if LAYOUT_PROPS.match(pm.group(1).lower()):
                    fails.setdefault("keyframes-layout", []).append(
                        "%s @keyframes %s animates %s" % (crel, name, pm.group(1)))
                    break

    story_lint(parser.tags, add)
    js_texts = [strip_js_comments(read_text(p)) for p in js_files]
    engine = any(re.search(r"elevate(\.min)?\.js$", p) for p in js_files)
    rm = any("prefers-reduced-motion" in t for t in css_texts + js_texts)  # comments stripped: a TODO is not handling
    if not (engine or rm):
        add("reduced-motion", 1, "no elevate.js and no prefers-reduced-motion in its CSS or JS")
    return assets, text


def scene_length(a):
    try:
        return float((a.get("data-el-length") or "2").split()[0])
    except ValueError:
        return 2.0


def story_lint(tags, add):
    """Story rules read from the HTML alone: an element belongs to the last scene opened before it
    (scenes are siblings; the engine refuses nested ones)."""
    scene = None
    flood_scenes, steps_seen = [], []
    for tag, a, line in tags:
        if "data-el-scene" in a:
            scene = (a, line)
        if "data-el-flood" in a and scene and (not flood_scenes or flood_scenes[-1] is not scene):
            flood_scenes.append(scene)
        if "data-el-stack" in a and scene and "data-el-steps" in scene[0] and scene not in steps_seen:
            steps_seen.append(scene)
            n = scene_length(scene[0])
            if n > THRESHOLDS["steps_max_length"] + 1e-9:
                add("steps-length", scene[1], "a stacked steps scene of data-el-length=%g holds a card swap for %g viewports"
                    % (n, n - 1))
    for a, line in flood_scenes:
        n = scene_length(a)
        if n < THRESHOLDS["climax_min_length"] - 1e-9:
            add("climax-length", line, "the flood scene has data-el-length=%g: the signature moment is over in %g viewport(s) of pin"
                % (n, n - 1))


def lint(target):
    """Static rules over every HTML page under target. Returns a list of results."""
    if not os.path.exists(target):
        raise UsageError("lint needs a directory or an HTML file: %s does not exist" % target)
    root = target if os.path.isdir(target) else os.path.dirname(os.path.abspath(target))
    root = os.path.abspath(root)
    pages = find_pages(target)
    if not pages:
        raise UsageError("no .html file found under %s" % target)
    fails = {}
    weights = []
    for page in pages:
        assets, _ = lint_page(page, root, fails)
        sizes = {p: os.path.getsize(p) for p in assets if os.path.isfile(p)}
        weights.append((page, sum(sizes.values()), sizes))
    long_dash = []
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for f in sorted(files):
            if os.path.splitext(f)[1].lower() in TEXT_EXT:
                path = os.path.join(dirpath, f)
                body = read_text(path)
                m = LONG_DASH_RE.search(body)
                if m:
                    long_dash.append("%s:%d %s" % (os.path.relpath(path, root), line_of(body, m.start()),
                                                   "character" if m.group(0) == LONG_DASH else m.group(0)))
    if long_dash:
        fails["long-dash"] = long_dash
    return lint_results(fails, weights, root, len(pages))


LINT_RULES = [
    # id, what passing means, threshold, fix
    ("csp-inline-script", "no inline script or on* handler", "0 inline scripts",
     "move the code into a .js file and load it with <script src>; bind events with addEventListener"),
    ("csp-style-attribute", "no style attribute", "0 style attributes",
     "move the rule into the stylesheet, or put per-element numbers in data-* attributes the engine turns into custom properties"),
    ("csp-style-element", "no <style> element", "0 style elements",
     "move the rules into an external .css file linked with <link rel=stylesheet>"),
    ("external-host", "no external host in src, href or url()", "0 external references",
     "download the file (font, image, script) into the site folder and reference it relatively"),
    ("missing-asset", "every local reference exists", "0 missing files",
     "fix the path or add the file; paths are relative to the referencing file"),
    ("fonts-exist", "every @font-face file exists", "0 missing fonts",
     "copy the woff2 into the site (for example from kit/fonts/) or fix the url() path in @font-face"),
    ("meta-viewport", "meta viewport present", "1 per page",
     'add <meta name="viewport" content="width=device-width, initial-scale=1"> to <head>'),
    ("lang", "lang attribute on <html>", "present",
     'add lang="en" (or the page language) to <html>'),
    ("one-h1", "exactly one h1", "1 per page",
     "keep one <h1> for the page title and demote the others to <h2>"),
    ("img-alt", "every image has alt", "0 missing",
     'add alt="what the image shows" (alt="" only for pure decoration)'),
    ("img-dimensions", "every image has width and height", "0 missing",
     "add width and height attributes with the intrinsic size so the layout does not jump"),
    ("theme-toggle", "a visible theme toggle hook", THEME_TOGGLE + " present and not hidden",
     'add <button type="button" ' + THEME_TOGGLE + '></button> to the navigation (the engine wires it)'),
    ("reduced-motion", "reduced motion handled", "elevate.js loaded or a prefers-reduced-motion rule",
     "load engine/elevate.js, or add @media (prefers-reduced-motion: reduce) rules that stop the motion"),
    ("keyframes-layout", "keyframes animate only compositor properties", "transform, opacity, clip-path, filter",
     "animate transform (translate/scale) instead of width, height, top, left, margin or padding"),
    ("no-lorem", "no placeholder text", "0 occurrences",
     "write the real copy for this sector; placeholder text is never shipped"),
    ("long-dash", "no long dash (character, HTML entity or escape)", "0 occurrences",
     "replace the long dash with a comma, a colon, parentheses or a short hyphen"),
    ("climax-length", "the flood scene is long and held", "data-el-length >= %g on the scene that holds data-el-flood"
     % THRESHOLDS["climax_min_length"],
     "give the signature scene room: a build-up, the flood, then the new world held with content on it "
     "(playbook/03-scenes.md rule 11); data-el-length=\"4\" or more on that scene"),
    ("steps-length", "stacked steps stay short", "data-el-length <= %g on a data-el-steps scene with data-el-stack"
     % THRESHOLDS["steps_max_length"],
     "a pinned card swap is the most generic block: shorten it to about 2.5 viewports and make every step change "
     "the scene, not only a card (playbook/03-scenes.md rule 7)", "warn"),
]


def lint_results(fails, weights, root, n_pages):
    out = []
    for rule_spec in LINT_RULES:
        rule, ok_text, threshold, fix = rule_spec[:4]
        severity = rule_spec[4] if len(rule_spec) > 4 else "fail"
        hits = fails.get(rule, [])
        if hits:
            out.append(result("lint." + rule, severity, "%d problem(s): %s" % (len(hits), hits[0]),
                              measured=len(hits), threshold=threshold, fix=fix, details=hits[:20]))
        else:
            out.append(result("lint." + rule, "pass", ok_text + " (%d page(s))" % n_pages,
                              measured=0, threshold=threshold))
    budget, asset_budget = THRESHOLDS["page_weight_bytes"], THRESHOLDS["asset_bytes"]
    heavy = [(p, w) for p, w, _ in weights if w > budget]
    worst = max(weights, key=lambda x: x[1])
    if heavy:
        out.append(result("lint.page-weight", "fail", "%s weighs %s" % (os.path.relpath(heavy[0][0], root), kb(heavy[0][1])),
                          measured=heavy[0][1], threshold="<= %s per page (HTML + CSS + JS + images + fonts it references)" % kb(budget),
                          fix="resize photos to at most 1600 px wide JPEG/WebP at quality 75 and drop unused fonts",
                          details=["%s %s" % (os.path.relpath(p, root), kb(w)) for p, w in heavy]))
    else:
        out.append(result("lint.page-weight", "pass", "heaviest page %s is %s" % (os.path.relpath(worst[0], root), kb(worst[1])),
                          measured=worst[1], threshold="<= %s" % kb(budget)))
    big = sorted({(p, s) for _, _, sizes in weights for p, s in sizes.items() if s > asset_budget}, key=lambda x: -x[1])
    if big:
        out.append(result("lint.asset-size", "fail", "%s is %s" % (os.path.relpath(big[0][0], root), kb(big[0][1])),
                          measured=big[0][1], threshold="<= %s per file" % kb(asset_budget),
                          fix="resize or recompress the file (images 1600 px wide max, fonts subset to the needed glyphs)",
                          details=["%s %s" % (os.path.relpath(p, root), kb(s)) for p, s in big[:10]]))
    else:
        largest = max(((p, s) for _, _, sizes in weights for p, s in sizes.items()), key=lambda x: x[1])
        out.append(result("lint.asset-size", "pass", "largest file %s is %s" % (os.path.relpath(largest[0], root), kb(largest[1])),
                          measured=largest[1], threshold="<= %s" % kb(asset_budget)))
    return out


def kb(n):
    return "%.0f KB" % (n / 1000.0) if n < 1000000 else "%.2f MB" % (n / 1000000.0)


# ---------------------------------------------------------------------------
# PNG decoding (for pixel comparison without third-party libraries)


class Image:
    """Decoded 8-bit pixels: data is bytes of length w*h*channels (RGB from screenshots, RGBA from canvases)."""

    def __init__(self, width, height, data, channels=3):
        self.width, self.height, self.data, self.channels = width, height, data, channels

    def crop(self, x0, y0, x1, y1):
        x0, y0 = max(0, int(x0)), max(0, int(y0))
        x1, y1 = min(self.width, int(x1)), min(self.height, int(y1))
        if x1 <= x0 or y1 <= y0:
            return None
        n = self.channels
        rows = [self.data[(y * self.width + x0) * n:(y * self.width + x1) * n] for y in range(y0, y1)]
        return Image(x1 - x0, y1 - y0, b"".join(rows), n)


def decode_png(blob):
    """Decode an 8-bit non-interlaced PNG (grey, RGB, grey+alpha, RGBA) to RGB."""
    if blob[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG")
    pos, idat, ihdr = 8, [], None
    while pos < len(blob):
        length, ctype = struct.unpack(">I4s", blob[pos:pos + 8])
        chunk = blob[pos + 8:pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            ihdr = struct.unpack(">IIBBBBB", chunk)
        elif ctype == b"IDAT":
            idat.append(chunk)
        elif ctype == b"IEND":
            break
    width, height, depth, color, _, _, interlace = ihdr
    channels = {0: 1, 2: 3, 4: 2, 6: 4}.get(color)
    if depth != 8 or channels is None or interlace:
        raise ValueError("unsupported PNG: depth %d colour %d interlace %d" % (depth, color, interlace))
    raw = zlib.decompress(b"".join(idat))
    stride = width * channels
    out = bytearray(height * stride)
    prev = bytearray(stride)
    i = 0
    for y in range(height):
        ftype = raw[i]
        line = bytearray(raw[i + 1:i + 1 + stride])
        i += 1 + stride
        unfilter(ftype, line, prev, channels)
        out[y * stride:(y + 1) * stride] = line
        prev = line
    return Image(width, height, to_rgb(bytes(out), channels))


def unfilter(ftype, line, prev, bpp):
    n = len(line)
    if ftype == 0:
        return
    if ftype == 1:
        for x in range(bpp, n):
            line[x] = (line[x] + line[x - bpp]) & 255
    elif ftype == 2:
        for x in range(n):
            line[x] = (line[x] + prev[x]) & 255
    elif ftype == 3:
        for x in range(n):
            left = line[x - bpp] if x >= bpp else 0
            line[x] = (line[x] + ((left + prev[x]) >> 1)) & 255
    elif ftype == 4:
        for x in range(n):
            a = line[x - bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            p = a + b - c
            pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
            line[x] = (line[x] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
    else:
        raise ValueError("bad PNG filter %d" % ftype)


def to_rgb(data, channels):
    if channels == 3:
        return data
    if channels == 4:
        out = bytearray(len(data) // 4 * 3)
        out[0::3], out[1::3], out[2::3] = data[0::4], data[1::4], data[2::4]
        return bytes(out)
    grey = data[0::channels]
    out = bytearray(len(grey) * 3)
    out[0::3] = out[1::3] = out[2::3] = grey
    return bytes(out)


def changed_fraction(a, b, tol=None):
    """Share of pixels whose largest colour channel delta exceeds tol (0..1)."""
    if a is None or b is None:
        return 0.0
    if (a.width, a.height) != (b.width, b.height):
        return 1.0
    tol = THRESHOLDS["pixel_tolerance"] if tol is None else tol
    da, db, n = a.data, b.data, a.channels
    changed = 0
    for i in range(0, len(da), n):
        if (abs(da[i] - db[i]) > tol or abs(da[i + 1] - db[i + 1]) > tol
                or abs(da[i + 2] - db[i + 2]) > tol):
            changed += 1
    return changed / float(max(1, a.width * a.height))


def grid_signature(img, cols=None, rows=None):
    """Average colour of each cell of a cols x rows grid: the coarse look of a frame."""
    cols, rows = cols or THRESHOLDS["state_grid"][0], rows or THRESHOLDS["state_grid"][1]
    sig = []
    for gy in range(rows):
        y0, y1 = gy * img.height // rows, (gy + 1) * img.height // rows
        for gx in range(cols):
            x0, x1 = gx * img.width // cols, (gx + 1) * img.width // cols
            acc, n = [0, 0, 0], 0
            for y in range(y0, y1):
                row = img.data[(y * img.width + x0) * 3:(y * img.width + x1) * 3]
                acc[0] += sum(row[0::3])
                acc[1] += sum(row[1::3])
                acc[2] += sum(row[2::3])
                n += x1 - x0
            sig.append(tuple(v / max(n, 1) for v in acc))
    return sig


def signature_distance(s1, s2):
    return sum(abs(a - b) for p, q in zip(s1, s2) for a, b in zip(p, q)) / (3.0 * len(s1))


def count_states(signatures, distance=None):
    """Greedy clustering: a frame is a new state when it is far from every earlier state."""
    distance = THRESHOLDS["state_distance"] if distance is None else distance
    states = []
    labels = []
    for sig in signatures:
        for i, s in enumerate(states):
            if signature_distance(sig, s) < distance:
                labels.append(i)
                break
        else:
            states.append(sig)
            labels.append(len(states) - 1)
    return len(states), labels


def diff_levels(a, b):
    """Per pixel, the largest channel difference (0-255). Same size and channels required."""
    n, da, db = a.channels, a.data, b.data
    out = []
    for i in range(0, len(da), n):
        out.append(max(abs(da[i + k] - db[i + k]) for k in range(n)))
    return out


def region_means(levels, width, height, centres, radius):
    """Mean level near any of centres (within radius), far from all of them, and overall."""
    near = far = 0.0
    n_near = n_far = 0
    r2 = radius * radius
    for y in range(height):
        row = y * width
        for x in range(width):
            v = levels[row + x]
            if any((x - cx) ** 2 + (y - cy) ** 2 <= r2 for cx, cy in centres):
                near += v
                n_near += 1
            else:
                far += v
                n_far += 1
    total = (near + far) / float(max(1, n_near + n_far))
    return near / max(1, n_near), far / max(1, n_far), total


def pointer_response(idle_pairs, pointer_pair, centres, radius):
    """Does the canvas answer the pointer? The pointer changes WHERE things are, not only how
    many pixels move: a school that gathers at the pointer changes as many pixels as one that
    swims alone. So compare the change near the two pointer spots with the change far from
    them (local), and the overall change (global), each against the same measures for idle
    pairs taken over the same time. Pairs are (Image, Image)."""
    def measures(pair):
        a, b = pair
        near, far, total = region_means(diff_levels(a, b), a.width, a.height, centres, radius)
        return {"near": near, "far": far, "local": near - far, "global": total}
    idle = [measures(p) for p in idle_pairs]
    ptr = measures(pointer_pair)
    floor, ratio = THRESHOLDS["pointer_min_level"], THRESHOLDS["pointer_vs_idle_ratio"]
    idle_local = max([m["local"] for m in idle] or [0.0])
    idle_near = max([m["near"] for m in idle] or [0.0])
    idle_global = max([m["global"] for m in idle] or [0.0])
    local_ok = ptr["local"] >= max(floor, ratio * max(0.0, idle_local)) and ptr["near"] >= ratio * idle_near
    # "the whole canvas changes" only counts for a canvas that is still by itself: one that moves
    # alone changes more over some intervals than others (the light field's slow sway gave twice
    # the idle change in one interval with no pointer code at all), and the spatial measures cover it
    global_ok = ptr["global"] >= max(floor, ratio * idle_global) and idle_global < floor
    r = lambda v: round(v, 2)
    return {"ok": local_ok or global_ok, "local_ok": local_ok, "global_ok": global_ok,
            "pointer": {k: r(v) for k, v in ptr.items()},
            "idle": {"local": r(idle_local), "near": r(idle_near), "global": r(idle_global)}}


def ink_levels(img):
    """How much each pixel is a mark: alpha on a transparent canvas, otherwise the distance from
    the canvas' dominant colour (its background)."""
    n, d = img.channels, img.data
    if n == 4 and sum(d[3::4]) < 0.5 * 255 * img.width * img.height:
        return list(d[3::4])
    counts = {}
    for i in range(0, len(d), n * 7):  # a sample is enough to find the background
        key = (d[i] >> 3, d[i + 1] >> 3, d[i + 2] >> 3)
        counts[key] = counts.get(key, 0) + 1
    bg = [v * 8 + 4 for v in max(counts, key=counts.get)]
    return [max(abs(d[i] - bg[0]), abs(d[i + 1] - bg[1]), abs(d[i + 2] - bg[2])) for i in range(0, len(d), n)]


def ink_share(ink, width, centre, radius):
    """Share of all the ink that lies within radius of centre."""
    total = float(sum(ink)) or 1.0
    cx, cy, r2 = centre[0], centre[1], radius * radius
    near = 0
    for i, v in enumerate(ink):
        if v and (i % width - cx) ** 2 + (i // width - cy) ** 2 <= r2:
            near += v
    return near / total


def pointer_gather(at_a, at_b, spots, radius):
    """Does the canvas' ink go where the pointer goes (a school that follows, threads that
    gather)? Leg A: share of ink near A with the pointer at A minus with it at B; leg B the
    reverse. Both legs must be positive and their mean large: a school that cruises past one
    spot by chance moves ink toward one spot and away from the other.
    Measured on the engine's flock: legs 0.10 to 0.98 when it follows, -0.31 to 0.16 when it
    ignores the pointer (data-el-mode="none"), at 60 % of its ink in one school."""
    a, b = spots
    w = at_a.width
    ia, ib = ink_levels(at_a), ink_levels(at_b)
    legs = [ink_share(ia, w, a, radius) - ink_share(ib, w, a, radius),
            ink_share(ib, w, b, radius) - ink_share(ia, w, b, radius)]
    mean = sum(legs) / 2.0
    ok = min(legs) > THRESHOLDS["pointer_min_leg"] and mean >= THRESHOLDS["pointer_min_gather"]
    return {"ok": ok, "gather": round(mean, 3), "legs": [round(v, 3) for v in legs]}


def band_shift(before, after, y_frac, direction):
    """How far the ink in a horizontal band (centred on y_frac of the height) moved sideways,
    as a share of the width, counted positive in the given direction (+1 right, -1 left)."""
    w, h = before.width, before.height
    lo, hi = (y_frac - THRESHOLDS["pointer_sweep_band"]) * h, (y_frac + THRESHOLDS["pointer_sweep_band"]) * h

    def centre(img):
        ink, s, sx = ink_levels(img), 0.0, 0.0
        for y in range(max(0, int(lo)), min(h, int(hi) + 1)):
            row = ink[y * w:(y + 1) * w]
            s += sum(row)
            sx += sum(x * v for x, v in enumerate(row) if v)
        return sx / s if s else None
    a, b = centre(before), centre(after)
    if a is None or b is None:
        return 0.0
    return (b - a) / float(w) * direction


def dilate(values, width, height, r):
    """Largest value within r pixels (a square), separable."""
    rows = []
    for y in range(height):
        row = values[y * width:(y + 1) * width]
        rows.append([max(row[max(0, x - r):x + r + 1]) for x in range(width)])
    out = [0] * (width * height)
    for x in range(width):
        col = [rows[y][x] for y in range(height)]
        for y in range(height):
            out[y * width + x] = max(col[max(0, y - r):y + r + 1])
    return out


def band_disruption(before, after, y_frac):
    """How much more of the ink near a horizontal sweep line went somewhere else than the ink far
    from it: ink that still has ink within a few pixels afterwards persisted (slow drifting stays
    within that), ink that a wind, a wake or a gathering moved away did not. Far persistence minus
    near persistence; near is within half the band of the line, far beyond the whole band."""
    w, h = before.width, before.height
    a, b = ink_levels(before), dilate(ink_levels(after), w, h, THRESHOLDS["pointer_persist_px"])
    near_h, far_h = THRESHOLDS["pointer_sweep_band"] / 2.0 * h, THRESHOLDS["pointer_sweep_band"] * h
    acc = {"near": [0.0, 0.0], "far": [0.0, 0.0]}
    for y in range(h):
        dy = abs(y - y_frac * h)
        key = "near" if dy <= near_h else ("far" if dy > far_h else None)
        if not key:
            continue
        for x in range(int(0.15 * w), int(0.85 * w) + 1) if key == "near" else range(w):
            v = a[y * w + x]
            if v:
                acc[key][0] += v
                acc[key][1] += min(v, b[y * w + x])
    persist = {k: (s1 / s0 if s0 else 1.0) for k, (s0, s1) in acc.items()}
    return persist["far"] - persist["near"]


def pointer_sweep(idle_legs, sweep_legs):
    """Does the canvas' ink answer a sweeping pointer (a wind, a wake, a pull)? Each leg is
    (before, after, y_frac, direction); the idle legs are the same bands over the same page time
    with no pointer. Two measures, each judged on every sweep against the canvas alone:
    - shift: the band's ink moves the sweep's way (mean >= the floor and twice the idle noise,
      each sweep >= the noise);
    - disruption: the ink near the line went elsewhere while the ink far from it stayed (every
      sweep >= the floor and twice the largest idle value).
    A school that cruises by chance does not answer four sweeps in alternating directions.
    Measured with the engine stepped at 60 Hz: drift shifts 0.03 to 0.08 (idle noise up to 0.06)
    and disruption 0.74 to 0.83 (idle up to 0.13); the flock that ignores the pointer, disruption
    -0.88 to 0.22 (idle up to 0.40); light, nebula and stream 0.00 to 0.03."""
    t = THRESHOLDS
    idle = [band_shift(*leg) for leg in idle_legs]
    legs = [band_shift(*leg) for leg in sweep_legs]
    noise = max([abs(v) for v in idle] or [0.0])
    mean = sum(legs) / len(legs) if legs else 0.0
    need = max(t["pointer_min_shift"], t["pointer_shift_vs_idle"] * noise)
    floor = max(t["pointer_min_shift"] / 2.0, noise)
    shift_ok = bool(legs) and mean >= need and min(legs) >= floor
    d_idle = [band_disruption(a, z, y) for a, z, y, _ in idle_legs]
    d_legs = [band_disruption(a, z, y) for a, z, y, _ in sweep_legs]
    d_need = max(t["pointer_min_disrupt"], t["pointer_shift_vs_idle"] * max([abs(v) for v in d_idle] or [0.0]))
    disrupt_ok = bool(d_legs) and min(d_legs) >= d_need
    # every sweep answered, but the canvas alone moves about as much: a signal lost in noise
    consistent = bool(legs) and ((min(legs) > 0 and mean >= t["pointer_min_shift"])
                                 or min(d_legs) >= t["pointer_min_disrupt"])
    r = lambda vs: [round(v, 3) for v in vs]
    return {"ok": shift_ok or disrupt_ok, "consistent": consistent, "shift_ok": shift_ok, "disrupt_ok": disrupt_ok,
            "shifts": r(legs), "idle": r(idle), "need_mean": round(need, 3), "need_each": round(floor, 3),
            "mean": round(mean, 3), "disrupt": r(d_legs), "disrupt_idle": r(d_idle), "disrupt_need": round(d_need, 3)}


def scroll_explained_change(prev, cur, dy):
    """Share of the overlapping rows that differ once prev is moved up by dy pixels (the scroll).
    Plain scrolling gives about 0; a pinned stage, a theme morph or a flood do not. None when
    the frames do not overlap."""
    if prev is None or cur is None or dy < 0 or dy >= cur.height or (prev.width, prev.height) != (cur.width, cur.height):
        return None
    w, n = cur.width, cur.channels
    a = Image(w, cur.height - dy, prev.data[dy * w * n:], n)
    b = Image(w, cur.height - dy, cur.data[:(cur.height - dy) * w * n], n)
    return changed_fraction(a, b)


def count_transforms(frames, ys, scale):
    """Number of stops where the page changed in place, not by plain scrolling."""
    out = []
    for k in range(1, len(frames)):
        dy = int(round((ys[k] - ys[k - 1]) * scale))
        out.append(scroll_explained_change(frames[k - 1], frames[k], dy))
    hits = sum(1 for v in out if v is not None and v >= THRESHOLDS["unexplained_change"])
    return hits, [None if v is None else round(v, 3) for v in out]


# ---------------------------------------------------------------------------
# Minimal RFC 6455 WebSocket client


WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


def ws_mask(payload, key):
    n = len(payload)
    if not n:
        return b""
    k = (key * (n // 4 + 1))[:n]
    return (int.from_bytes(payload, "big") ^ int.from_bytes(k, "big")).to_bytes(n, "big")


def ws_encode(opcode, payload, mask_key=None):
    """One final frame. Clients must mask (RFC 6455 5.3)."""
    mask_key = os.urandom(4) if mask_key is None else mask_key
    head = bytearray([0x80 | opcode])
    n = len(payload)
    if n < 126:
        head.append(0x80 | n)
    elif n < 65536:
        head.append(0x80 | 126)
        head += struct.pack(">H", n)
    else:
        head.append(0x80 | 127)
        head += struct.pack(">Q", n)
    return bytes(head) + mask_key + ws_mask(payload, mask_key)


def ws_decode_header(two):
    """(fin, opcode, masked, length-or-126/127) from the first two bytes."""
    return bool(two[0] & 0x80), two[0] & 0x0F, bool(two[1] & 0x80), two[1] & 0x7F


class WebSocket:
    def __init__(self, url, timeout=30.0):
        u = urllib.parse.urlsplit(url)
        self.sock = socket.create_connection((u.hostname, u.port or 80), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        path = u.path + ("?" + u.query if u.query else "")
        req = ("GET %s HTTP/1.1\r\nHost: %s:%d\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
               "Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n") % (path, u.hostname, u.port or 80, key)
        self.sock.sendall(req.encode())
        self.buf = bytearray()
        while b"\r\n\r\n" not in self.buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise BrowserError("WebSocket handshake closed")
            self.buf += chunk
        head, _, rest = bytes(self.buf).partition(b"\r\n\r\n")
        self.buf, self.parts = bytearray(rest), []
        lines = head.decode("latin-1").split("\r\n")
        if " 101 " not in lines[0] + " ":
            raise BrowserError("WebSocket handshake refused: %s" % lines[0])
        want = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
        headers = {l.split(":", 1)[0].strip().lower(): l.split(":", 1)[1].strip() for l in lines[1:] if ":" in l}
        if headers.get("sec-websocket-accept") != want:
            raise BrowserError("WebSocket handshake: bad accept key")

    def settimeout(self, t):
        self.sock.settimeout(t)

    @classmethod
    def over(cls, sock):
        """A client on an already connected socket (used by the tests)."""
        ws = cls.__new__(cls)
        ws.sock, ws.buf, ws.parts = sock, bytearray(), []
        return ws

    def send_text(self, text):
        self.sock.sendall(ws_encode(0x1, text.encode("utf-8")))

    def _take_frame(self):
        """(fin, opcode, payload) of the first whole frame in the buffer, or None.
        Nothing is consumed until the whole frame is there, so a read timeout in the
        middle of a frame loses nothing: the next call continues where this one stopped."""
        buf = self.buf
        if len(buf) < 2:
            return None
        fin, opcode, masked, n = ws_decode_header(buf[:2])
        pos = 2
        if n == 126:
            if len(buf) < 4:
                return None
            n, pos = struct.unpack(">H", bytes(buf[2:4]))[0], 4
        elif n == 127:
            if len(buf) < 10:
                return None
            n, pos = struct.unpack(">Q", bytes(buf[2:10]))[0], 10
        key = None
        if masked:
            if len(buf) < pos + 4:
                return None
            key, pos = bytes(buf[pos:pos + 4]), pos + 4
        if len(buf) < pos + n:
            return None
        payload = bytes(buf[pos:pos + n])
        del buf[:pos + n]
        return fin, opcode, ws_mask(payload, key) if key else payload

    def recv_text(self):
        """The next text message. May raise socket.timeout; the partial state survives it."""
        while True:
            frame = self._take_frame()
            if frame is None:
                chunk = self.sock.recv(1 << 20)
                if not chunk:
                    raise BrowserError("browser closed the connection")
                self.buf += chunk
                continue
            fin, opcode, payload = frame
            if opcode == 0x9:
                self.sock.sendall(ws_encode(0xA, payload))
                continue
            if opcode == 0xA:
                continue
            if opcode == 0x8:
                raise BrowserError("browser closed the DevTools connection")
            self.parts.append(payload)  # fragments are kept on the object across timeouts
            if fin:
                text, self.parts = b"".join(self.parts), []
                return text.decode("utf-8", "replace")

    def close(self):
        try:
            self.sock.sendall(ws_encode(0x8, b"\x03\xe8"))
        except OSError:
            pass
        self.sock.close()


# ---------------------------------------------------------------------------
# Chrome


def find_chrome(explicit=None):
    if explicit:
        if os.path.isfile(explicit) or shutil.which(explicit):
            return shutil.which(explicit) or explicit
        raise BrowserError("--chrome %s: no such executable" % explicit)
    env = os.environ.get("CHROME_PATH")
    if env:
        found = env if os.path.isfile(env) else shutil.which(env)
        if not found:
            raise BrowserError("CHROME_PATH=%s: no such executable; fix it or unset it" % env)
        return found
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome",
                 "microsoft-edge", "microsoft-edge-stable", "msedge"):
        found = shutil.which(name)
        if found:
            return found
    candidates = []
    for apps in ("/Applications", os.path.expanduser("~/Applications")):
        candidates += [os.path.join(apps, "Google Chrome.app/Contents/MacOS/Google Chrome"),
                       os.path.join(apps, "Chromium.app/Contents/MacOS/Chromium"),
                       os.path.join(apps, "Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary"),
                       os.path.join(apps, "Microsoft Edge.app/Contents/MacOS/Microsoft Edge")]
    for var in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
        base = os.environ.get(var)
        if base:
            candidates += [os.path.join(base, "Google", "Chrome", "Application", "chrome.exe"),
                           os.path.join(base, "Google", "Chrome SxS", "Application", "chrome.exe"),
                           os.path.join(base, "Chromium", "Application", "chrome.exe"),
                           # Edge ships with every Windows 10/11 and speaks the same protocol
                           os.path.join(base, "Microsoft", "Edge", "Application", "msedge.exe")]
    for c in candidates:
        if os.path.isfile(c):
            return c
    raise BrowserError("Chrome, Chromium or Edge not found. Install Google Chrome, or pass --chrome /path/to/chrome "
                       "(or set CHROME_PATH).")


def profile_base(chrome):
    """Where the throwaway profile goes. A snap browser has a private /tmp, so its profile
    must live where the snap can see it (not verified on a snap install)."""
    real = os.path.realpath(shutil.which(chrome) or chrome)
    if real.startswith("/snap/") or "/snap/" in chrome:
        for d in (os.path.expanduser("~/snap/chromium/common"), os.path.expanduser("~")):
            if os.path.isdir(d):
                return d
    return None


LIVE_BROWSERS = set()  # killed at interpreter exit, whatever path the exit took


def _kill_all_browsers():
    for b in list(LIVE_BROWSERS):
        b._kill()
        b._cleanup()


atexit.register(_kill_all_browsers)


def install_signal_handlers():
    """SIGTERM and SIGHUP (a CI cancel, a closed terminal) unwind like Ctrl-C, so every
    context manager closes the browser and removes its profile."""
    def handler(signum, frame):
        raise SystemExit(128 + signum)
    for name in ("SIGTERM", "SIGHUP"):
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), handler)


class Browser:
    """One headless Chrome with one page, driven over CDP. Always use as a context manager."""

    def __init__(self, chrome, timeout=600):
        self.chrome, self.timeout = chrome, timeout
        self.proc = self.ws = None
        self.timed_out = False
        self.profile = tempfile.mkdtemp(prefix="elevate-check-", dir=profile_base(chrome))
        self.next_id = 0
        self.pending = []
        self.listeners = []

    def __enter__(self):
        args = [self.chrome, "--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + self.profile,
                "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio",
                "--disable-extensions", "--disable-background-networking", "--disable-component-update",
                "--disable-sync", "--metrics-recording-only", "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader", "--window-size=1440,900", "about:blank"]
        if hasattr(os, "geteuid") and os.geteuid() == 0:
            args.insert(1, "--no-sandbox")
        # Its own process group, so the browser and every helper it spawned go down together.
        group = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == "nt" else {"start_new_session": True}
        try:
            self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **group)
        except OSError as e:
            self._cleanup()
            raise BrowserError("cannot start %s: %s" % (self.chrome, e))
        LIVE_BROWSERS.add(self)
        self.watchdog = threading.Timer(self.timeout, self._expire)
        self.watchdog.daemon = True
        self.watchdog.start()
        try:
            self._connect()
        except BaseException:
            self.__exit__(*sys.exc_info())
            raise
        return self

    def _connect(self):
        port_file = os.path.join(self.profile, "DevToolsActivePort")
        deadline = time.time() + 30
        port = None
        while time.time() < deadline:
            if self.proc.poll() is not None:
                raise BrowserError("Chrome exited at start (code %s)" % self.proc.returncode)
            try:
                with open(port_file) as fh:
                    port = int(fh.readline().strip())
                break
            except (OSError, ValueError):
                time.sleep(0.1)
        if not port:
            raise BrowserError("Chrome did not open its DevTools port within 30 s")
        targets = []
        for _ in range(50):
            try:
                with urllib.request.urlopen("http://127.0.0.1:%d/json/list" % port, timeout=5) as r:
                    targets = [t for t in json.load(r) if t.get("type") == "page"]
                if targets:
                    break
            except OSError:
                pass
            time.sleep(0.1)
        if not targets:
            raise BrowserError("Chrome has no page target")
        self.ws = WebSocket(targets[0]["webSocketDebuggerUrl"])

    def _expire(self):
        self.timed_out = True
        self._kill()

    def _kill(self):
        """Kill the whole process tree (the browser leaves renderers and a GPU process behind otherwise)."""
        if not self.proc:
            return
        if os.name == "nt":
            subprocess.call(["taskkill", "/T", "/F", "/PID", str(self.proc.pid)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            try:
                os.killpg(self.proc.pid, signal.SIGKILL)
            except OSError:
                pass  # already gone

    def _cleanup(self):
        shutil.rmtree(self.profile, ignore_errors=True)

    def __exit__(self, *exc):
        try:
            if self.ws:
                try:
                    self.ws.settimeout(3)
                    self.call("Browser.close", timeout=3)
                except Exception:
                    pass
                self.ws.close()
        finally:
            if self.proc:
                try:
                    self.proc.wait(5)
                except subprocess.TimeoutExpired:
                    pass
                self._kill()  # stragglers of the group, and the browser if Browser.close did not work
                try:
                    self.proc.wait(5)
                except subprocess.TimeoutExpired:
                    pass
            if getattr(self, "watchdog", None):
                self.watchdog.cancel()
            self._cleanup()
            LIVE_BROWSERS.discard(self)
        if self.timed_out and exc[0] is not None and not issubclass(exc[0], (KeyboardInterrupt, SystemExit)):
            raise BrowserError("browser stopped after %d s (--timeout); the page or the machine is too slow, "
                               "raise --timeout" % self.timeout)
        return False

    # CDP plumbing

    def _read(self, timeout):
        self.ws.settimeout(max(0.05, timeout))
        try:
            msg = json.loads(self.ws.recv_text())
        except socket.timeout:
            return None
        if "method" in msg:
            for fn in self.listeners:
                fn(msg)
            self.pending.append(msg)
            del self.pending[:-500]
        return msg

    def call(self, method, timeout=30, **params):
        self.next_id += 1
        my_id = self.next_id
        self.ws.send_text(json.dumps({"id": my_id, "method": method, "params": params}))
        deadline = time.time() + timeout
        while time.time() < deadline:
            msg = self._read(deadline - time.time())
            if msg and msg.get("id") == my_id:
                if "error" in msg:
                    raise BrowserError("%s: %s" % (method, msg["error"].get("message")))
                return msg.get("result", {})
        raise BrowserError("%s timed out after %d s" % (method, timeout))

    def wait_event(self, method, timeout=30):
        deadline = time.time() + timeout
        while True:
            for i, m in enumerate(self.pending):
                if m["method"] == method:
                    del self.pending[:i + 1]
                    return m.get("params", {})
            del self.pending[:]
            if time.time() >= deadline:
                return None
            self._read(deadline - time.time())

    def pump(self, seconds):
        """Wait while still receiving events (network, console)."""
        deadline = time.time() + seconds
        while time.time() < deadline:
            self._read(deadline - time.time())

    # Page helpers

    def eval(self, expression, await_promise=False, timeout=30):
        r = self.call("Runtime.evaluate", timeout=timeout, expression=expression, returnByValue=True,
                      awaitPromise=await_promise)
        if "exceptionDetails" in r:
            d = r["exceptionDetails"]
            raise BrowserError("page evaluation failed: %s" % (d.get("exception", {}).get("description") or d.get("text")))
        return r.get("result", {}).get("value")

    def navigate(self, url, timeout=45):
        del self.pending[:]
        r = self.call("Page.navigate", url=url)
        if r.get("errorText"):
            raise UsageError("cannot load %s: %s" % (url, r["errorText"]))
        if self.wait_event("Page.domContentEventFired", timeout) is None:
            raise BrowserError("DOMContentLoaded did not fire within %d s" % timeout)
        return time.time()

    def wait_load(self, timeout=30):
        return self.wait_event("Page.loadEventFired", timeout)

    def device(self, dev, touch=None):
        self.call("Emulation.setDeviceMetricsOverride", width=dev["width"], height=dev["height"],
                  deviceScaleFactor=dev["scale"], mobile=dev["mobile"])
        touch = dev["mobile"] if touch is None else touch
        self.call("Emulation.setTouchEmulationEnabled", enabled=touch, maxTouchPoints=5 if touch else 1)
        ua = PHONE_UA if dev["mobile"] else ""
        if ua:
            self.call("Emulation.setUserAgentOverride", userAgent=ua, platform="Android")
        else:
            self.call("Emulation.setUserAgentOverride", userAgent=self.eval("navigator.userAgent").replace("HeadlessChrome", "Chrome"))

    def scroll_to(self, y):
        return self.eval("scrollTo({top:%d,left:0,behavior:'instant'}); scrollY" % int(y))

    def settle(self, ms, frames=True):
        """Wait ms, and for at least half the frames a 60 Hz display draws in that time, so a
        loaded machine gives the page as many frames of life as a fast one."""
        if not frames:
            self.pump(ms / 1000.0)
            return  # with scripts disabled, requestAnimationFrame callbacks never run
        return self.wait_frames(max(2, int(ms * 0.03)), ms)

    def tiny(self, dev):
        # clip is in document coordinates (measured on Chrome 157), so offset it by the scroll position
        x, y = self.eval("[scrollX, scrollY]")
        # whole output pixels only: a half row at the edge samples outside the viewport and flickers
        k = THRESHOLDS["tiny_scale"]
        r = self.call("Page.captureScreenshot", format="png", captureBeyondViewport=False,
                      clip={"x": x, "y": y, "width": int(dev["width"] * k) / k,
                            "height": int(dev["height"] * k) / k, "scale": k})
        return decode_png(base64.b64decode(r["data"]))

    def jpeg(self, path, quality, timeout=30):
        r = self.call("Page.captureScreenshot", timeout=timeout, format="jpeg", quality=quality, captureBeyondViewport=False)
        with open(path, "wb") as fh:
            fh.write(base64.b64decode(r["data"]))

    def wait_frames(self, frames, ms=0, cap_s=None):
        """At least `frames` rendered frames and `ms` milliseconds. Returns (frames, ms, slow):
        slow is True when the wall-clock cap came before the frames."""
        cap_s = THRESHOLDS["settle_max_s"] if cap_s is None else cap_s
        n, took, slow = self.eval(JS_WAIT_FRAMES % (frames, ms, int(cap_s * 1000)), await_promise=True,
                                  timeout=cap_s + 30)
        return n, took, bool(slow)

    def sim_clock(self):
        self.eval(JS_SIM_CLOCK % THRESHOLDS["sim_step_cap_s"])

    def sim_now(self):
        t, f = self.eval(JS_SIM_NOW)
        return float(t), int(f)

    def sim_path(self, seconds, spec=None, cap_s=None):
        """Let `seconds` of page time pass (sim_clock first) while the pointer follows spec (see
        path_at; None leaves it where it is). The path is a function of page time, so the page sees
        the same pointer speed on a fast and on a loaded machine.
        Returns {"frames", "real_s", "events", "slow"}: slow when the wall-clock cap came first."""
        cap_s = max(20.0, 12.0 * seconds) if cap_s is None else cap_s
        t0, f0 = self.sim_now()
        start, events, f = time.time(), 0, f0
        while True:
            t, f = self.sim_now()
            slow = time.time() - start > cap_s
            if t - t0 >= seconds or slow:
                break
            if spec:
                x, y = path_at(spec, t - t0, seconds)
                self.call("Input.dispatchMouseEvent", type="mouseMoved", x=x, y=y)
                events += 1
            self.pump(0.01 if spec else 0.05)
        return {"frames": f - f0, "real_s": round(time.time() - start, 2), "events": events, "slow": slow}

    def pointer_leave(self):
        """The pointer leaves the window (the page gets a mouseout with no related target)."""
        self.call("Input.dispatchMouseEvent", type="mouseMoved", x=-50, y=-50)


def path_at(spec, s, seconds):
    """Where a pointer path is after s seconds of page time out of `seconds`. Specs:
    ("at", x, y); ("circle", cx, cy, r): small circles, about 1.8 turns per second, the way a hand
    rests on a mouse (fast sweeps make a school mill instead of following); ("line", x0, y0, x1, y1)."""
    kind = spec[0]
    if kind == "at":
        return spec[1], spec[2]
    if kind == "circle":
        return spec[1] + spec[3] * math.cos(11.6 * s), spec[2] + spec[3] * math.sin(11.6 * s)
    k = min(1.0, s / seconds) if seconds > 0 else 1.0
    return spec[1] + (spec[3] - spec[1]) * k, spec[2] + (spec[4] - spec[2]) * k


class RealDriver:
    """Pointer paths in real time: CDP mouse events timed by the page's simulated clock."""
    deterministic = False

    def __init__(self, b):
        self.b = b

    def path(self, seconds, spec=None):
        return self.b.sim_path(seconds, spec)

    def leave(self):
        self.b.pointer_leave()

    def end(self):
        pass


# The engine's fields can be stepped by hand (API.md: pause(), then set Elevate.pointer, then
# step(dt)): exactly 60 steps per second of page time at full quality, so a field is judged the
# same on a loaded machine as on a fast one, and as it runs on a machine that keeps up.
JS_FIELD_DRIVE = r"""(canvasIndex => {
  const E = window.Elevate, all = document.querySelectorAll('canvas');
  if (!E || !E.fields || !E.fields.list || !E.pointer) return 0;
  const list = E.fields.list();
  if (!list.some(f => f.canvas === all[canvasIndex]) || list.some(f => typeof f.step !== 'function')) return 0;
  const at = (spec, s, sec) => {
    if (spec[0] === 'at') return [spec[1], spec[2]];
    if (spec[0] === 'circle') return [spec[1] + spec[3] * Math.cos(11.6 * s), spec[2] + spec[3] * Math.sin(11.6 * s)];
    const k = sec > 0 ? Math.min(1, s / sec) : 1;
    return [spec[1] + (spec[3] - spec[1]) * k, spec[2] + (spec[4] - spec[2]) * k];
  };
  window.__elevateDrive = {
    run(n, spec, s0, sec) {
      const P = E.pointer;
      for (let i = 1; i <= n; i++) {
        if (spec) { const xy = at(spec, s0 + i / 60, sec); P.x = xy[0]; P.y = xy[1]; P.active = true; P.type = 'mouse'; }
        else P.active = false;
        list.forEach(f => f.step(1 / 60));
      }
      return n;
    },
    end() { E.pointer.active = false; list.forEach(f => { try { f.resume(); } catch (e) {} }); return 1; }
  };
  list.forEach(f => { f.pause(); try { if (f.setQuality) f.setQuality(1); } catch (e) {} });
  return list.length;
})(%d)"""


class FieldDriver:
    """Pointer paths in page time by stepping the engine's fields by hand at 60 Hz."""
    deterministic = True

    def __init__(self, b):
        self.b = b

    def path(self, seconds, spec=None):
        n, done, start = int(round(seconds * 60)), 0, time.time()
        while done < n:
            k = min(60, n - done)
            self.b.eval("window.__elevateDrive.run(%d, %s, %r, %r)" % (k, json.dumps(spec), done / 60.0, float(seconds)),
                        timeout=120)
            done += k
        return {"frames": n, "real_s": round(time.time() - start, 2), "events": n if spec else 0, "slow": False}

    def leave(self):
        pass  # the next path without a spec marks the pointer inactive

    def end(self):
        self.b.eval("window.__elevateDrive && window.__elevateDrive.end()")


# ---------------------------------------------------------------------------
# Serving a directory


class QuietCSPHandler(http.server.SimpleHTTPRequestHandler):
    """Static files with the strict CSP the live site sends, and no log noise."""

    def end_headers(self):
        self.send_header("Content-Security-Policy", STRICT_CSP)
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def page_refs(page):
    """Local files a page loads: from its HTML, and from its stylesheets (url(), @import), recursively."""
    parser = PageParser()
    parser.feed(read_text(page))
    found, css_queue = [], []
    for tag, a, _ in parser.tags:
        if tag in ("a", "area"):
            continue
        if tag == "link" and not set(a.get("rel", "").lower().split()) & FETCHING_RELS:
            continue
        for attr, val in a.items():
            if attr not in FETCHING_ATTRS or not val:
                continue
            refs = [x.strip().split()[0] for x in val.split(",") if x.strip()] if "srcset" in attr else [val]
            for ref in refs:
                path = local_path(page, ref) if is_local_ref(ref) and not ref.startswith("data:") else None
                if path:
                    found.append(path)
                    if tag == "link" and path.lower().endswith(".css") and os.path.isfile(path):
                        css_queue.append(path)
    seen = set()
    while css_queue:
        css_path = css_queue.pop()
        if css_path in seen:
            continue
        seen.add(css_path)
        css = strip_css_comments(read_text(css_path))
        for ref in [m.group(1) for m in IMPORT_IN_CSS.finditer(css)] + [m.group(2) for m in URL_IN_CSS.finditer(css)]:
            path = local_path(css_path, ref.strip()) if is_local_ref(ref) and not ref.strip().startswith("data:") else None
            if path:
                found.append(path)
                if path.lower().endswith(".css") and os.path.isfile(path):
                    css_queue.append(path)
    return found


def serve_root(page):
    """The folder to serve for a page: the nearest common ancestor of the page and every local
    file it loads, so ../elevate.js resolves exactly as lint (and file://) resolve it."""
    dirs = [os.path.dirname(page)] + [os.path.dirname(p) for p in page_refs(page)]
    return os.path.commonpath([os.path.abspath(d) for d in dirs])


class Target:
    """What a subcommand works on: a URL, plus the local directory when there is one."""

    def __init__(self, spec, port=0, root=None):
        self.spec, self.port, self.server, self.dir, self.url, self.served = spec, port, None, None, None, False
        self.root, self.page = None, ""
        if re.match(r"^https?://", spec):
            self.url = spec
        elif spec.startswith("file://"):
            self.url = spec
            path = urllib.parse.unquote(urllib.parse.urlsplit(spec).path)
            self.dir = path if os.path.isdir(path) else os.path.dirname(path)
        elif os.path.exists(spec):
            self.dir = os.path.abspath(spec if os.path.isdir(spec) else os.path.dirname(spec))
            self.page = "" if os.path.isdir(spec) else os.path.basename(spec)
            entry = os.path.join(self.dir, self.page or "index.html")
            if root:
                self.root = os.path.abspath(root)
                if not os.path.isdir(self.root):
                    raise UsageError("--root %s is not a directory" % root)
                if os.path.commonpath([self.root, self.dir]) != self.root:
                    raise UsageError("--root %s does not contain %s" % (root, self.dir))
            else:
                self.root = serve_root(entry) if os.path.isfile(entry) else self.dir
        else:
            raise UsageError("target %r is neither a URL nor an existing path" % spec)

    def __enter__(self):
        if self.url is None:
            if not os.path.isdir(self.dir):
                raise UsageError("%s is not a directory" % self.dir)
            if not self.page and not os.path.exists(os.path.join(self.dir, "index.html")):
                raise UsageError("%s has no index.html; pass the page file instead" % self.dir)
            directory = self.root

            class Handler(QuietCSPHandler):
                def __init__(self, *a, **kw):
                    super().__init__(*a, directory=directory, **kw)

            try:
                self.server = http.server.ThreadingHTTPServer(("127.0.0.1", self.port), Handler)
            except OSError as e:
                raise UsageError("cannot serve on port %s: %s" % (self.port, e))
            self.server.daemon_threads = True
            threading.Thread(target=self.server.serve_forever, daemon=True).start()
            rel = os.path.relpath(os.path.join(self.dir, self.page), self.root).replace(os.sep, "/")
            rel = "" if rel == "." else rel + ("/" if not self.page else "")
            self.url = "http://127.0.0.1:%d/%s" % (self.server.server_address[1], urllib.parse.quote(rel))
            self.served = True
        return self

    def __exit__(self, *exc):
        if self.server:
            self.server.shutdown()
            self.server.server_close()
        return False

    def local_hosts(self):
        u = urllib.parse.urlsplit(self.url)
        hosts = {"127.0.0.1", "localhost", "[::1]", "::1"}
        if u.scheme in ("http", "https") and u.hostname:
            hosts.add(u.hostname)
        return hosts


# ---------------------------------------------------------------------------
# Watching the network and the console


class Watcher:
    """Collects console errors, failed requests and external requests from CDP events."""

    def __init__(self, local_hosts):
        self.local_hosts = local_hosts
        self.console, self.failed, self.external = [], [], []
        self.urls = {}

    def __call__(self, msg):
        m, p = msg["method"], msg.get("params", {})
        if m == "Network.requestWillBeSent":
            url = p.get("request", {}).get("url", "")
            self.urls[p.get("requestId")] = url
            u = urllib.parse.urlsplit(url)
            if u.scheme in ("http", "https", "ws", "wss") and u.hostname not in self.local_hosts:
                self._add(self.external, url)
        elif m == "Network.loadingFailed" and not p.get("canceled"):
            url = self.urls.get(p.get("requestId"), "?")
            if not p.get("blockedReason") == "inspector":
                self._add(self.failed, "%s (%s)" % (url, p.get("errorText", "failed")))
        elif m == "Network.responseReceived":
            status = p.get("response", {}).get("status", 0)
            # the browser asks for /favicon.ico on its own; the page did not request it
            if status >= 400 and not p["response"].get("url", "").endswith("/favicon.ico"):
                self._add(self.failed, "%s (HTTP %d)" % (p["response"].get("url"), status))
        elif m == "Runtime.exceptionThrown":
            d = p.get("exceptionDetails", {})
            text = d.get("exception", {}).get("description") or d.get("text", "exception")
            self._add(self.console, "uncaught: " + text.splitlines()[0][:200])
        elif m == "Runtime.consoleAPICalled" and p.get("type") in ("error", "assert"):
            args = " ".join(str(a.get("value", a.get("description", ""))) for a in p.get("args", []))
            self._add(self.console, "console.error: " + args[:200])
        elif m == "Log.entryAdded":
            e = p.get("entry", {})
            if e.get("level") == "error" and e.get("source") != "network":
                self._add(self.console, "%s: %s" % (e.get("source", "log"), e.get("text", "")[:200]))

    @staticmethod
    def _add(bucket, item):
        if item not in bucket:
            bucket.append(item)


def open_page(b, target, dev, reduced=False, scripts=True, film=None, dark=False):
    """Configure the emulation and load the target; returns the DOMContentLoaded time.
    With film (a Screencast), frames are recorded from the very first paint."""
    b.device(dev)
    b.call("Emulation.setEmulatedMedia", features=[
        {"name": "prefers-reduced-motion", "value": "reduce" if reduced else "no-preference"},
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"}])
    b.call("Emulation.setScriptExecutionDisabled", value=not scripts)
    b.navigate("about:blank")
    if film:
        film.start(dev)
    return b.navigate(target.url)


# Injected by DevTools (not subject to the page CSP): when did web fonts become ready?
JS_FONT_MARK = """(() => { try { document.fonts.ready.then(() => {
  window.__elevateFontsN = document.fonts.size;
  window.__elevateFontsAt = performance.timeOrigin + performance.now(); }); } catch (e) {} })();"""


def enable_domains(b):
    for d in ("Page.enable", "Runtime.enable", "Network.enable", "Log.enable"):
        b.call(d)
    b.call("Network.setCacheDisabled", cacheDisabled=True)
    b.call("Page.addScriptToEvaluateOnNewDocument", source=JS_FONT_MARK)


class Screencast:
    """Frames pushed by the compositor as they are drawn. Unlike captureScreenshot (about
    1 s for the first one under software rendering) it sees an opening sequence from its start."""

    def __init__(self, b):
        self.b, self.frames, self.on = b, [], False
        b.listeners.append(self)

    def __call__(self, msg):
        if msg["method"] != "Page.screencastFrame" or not self.on:
            return
        p = msg["params"]
        self.frames.append((p["metadata"].get("timestamp", time.time()), p["data"]))
        # ack without waiting for the reply: we are inside the reader
        self.b.next_id += 1
        self.b.ws.send_text(json.dumps({"id": self.b.next_id, "method": "Page.screencastFrameAck",
                                        "params": {"sessionId": p["sessionId"]}}))

    def start(self, dev):
        self.frames, self.on = [], True
        w = int(dev["width"] * THRESHOLDS["tiny_scale"])
        h = int(dev["height"] * THRESHOLDS["tiny_scale"])
        self.b.call("Page.startScreencast", format="png", maxWidth=w, maxHeight=h, everyNthFrame=1)

    def stop(self):
        self.on = False
        self.b.call("Page.stopScreencast")
        return self.frames


def fonts_ready(b):
    try:
        b.eval("document.fonts ? document.fonts.ready.then(() => 1) : 1", await_promise=True, timeout=10)
    except BrowserError:
        pass


def scroll_stops(height, viewport, step_viewports, max_frames):
    max_y = max(0, height - viewport)
    step = max(1, int(viewport * step_viewports))
    if max_y // step + 1 > max_frames:
        step = int(max_y / (max_frames - 1)) + 1
    stops = list(range(0, max_y + 1, step))
    if stops[-1] != max_y:
        stops.append(max_y)
    return stops


def page_height(b):
    return int(b.eval("Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)"))


# ---------------------------------------------------------------------------
# Film


def frame_ink(img):
    """Share of a frame (below the navigation band) that differs from the frame's own dominant
    colour: about 0 for an empty screen, a flat flood or a blank handover."""
    t = THRESHOLDS
    y0 = int(img.height * t["film_nav_band"])
    body = img.crop(0, y0, img.width, img.height)
    if body is None:
        return 0.0
    d, tol = body.data, t["film_ink_tolerance"]
    counts = {}
    for i in range(0, len(d), 3 * 3):
        key = (d[i] >> 3, d[i + 1] >> 3, d[i + 2] >> 3)
        counts[key] = counts.get(key, 0) + 1
    bg = [v * 8 + 4 for v in max(counts, key=counts.get)]
    ink = 0
    for i in range(0, len(d), 3):
        if abs(d[i] - bg[0]) > tol or abs(d[i + 1] - bg[1]) > tol or abs(d[i + 2] - bg[2]) > tol:
            ink += 1
    return ink / float(max(1, body.width * body.height))


def analyse_film(shots, viewport_h, device):
    """shots: [(name, y, tiny Image)] in scroll order for one device. Returns two results:
    film.empty (frames with almost no ink) and film.still (the same picture for too long)."""
    t = THRESHOLDS
    empty = []
    for name, y, img in shots:
        share = frame_ink(img)
        if share < t["film_empty_ink"]:
            empty.append("%s (y %d, %.1f %% ink)" % (name, y, share * 100))
    runs, start = [], 0
    for k in range(1, len(shots) + 1):
        same = k < len(shots) and changed_fraction(shots[k - 1][2], shots[k][2]) < t["film_still_change"]
        if not same:
            span = (shots[k - 1][1] - shots[start][1]) / float(viewport_h)
            if span >= t["film_still_viewports"] - 1e-9:
                runs.append("y %d to %d (%.1f viewports, %d frames)" % (shots[start][1], shots[k - 1][1], span, k - start))
            start = k
    out = [
        result("film.empty", "fail" if empty else "pass",
               ("%d %s frame(s) with almost nothing on screen; first: %s" % (len(empty), device, empty[0])) if empty
               else "%d %s frames, every one shows content" % (len(shots), device),
               measured=len(empty), threshold=">= %.1f %% of each frame (below the navigation) differs from its background"
               % (t["film_empty_ink"] * 100),
               fix="an empty screen at a handover: overlap the next scene so its content is on screen as the last one "
                   "leaves (playbook/03-scenes.md rule 2); a flood must reveal content as it fills (rule 4); a "
                   "horizontal scene's lead holds the heading, not an empty spacer",
               details=empty[:20]),
        result("film.still", "fail" if runs else "pass",
               ("%s: the same picture for %s" % (device, runs[0])) if runs
               else "%s: no stretch of %.1f viewports or more without a visible change" % (device, t["film_still_viewports"]),
               measured=len(runs), threshold="< %.1f viewports of scroll with under %.0f %% of the pixels changing"
               % (t["film_still_viewports"], t["film_still_change"] * 100),
               fix="every viewport of pin carries one visible event (playbook/03-scenes.md rule 1): shorten the scene "
                   "or give each step a change of the scene itself, not only of a line of text",
               details=runs[:20]),
    ]
    return out


FRAME_GLOBS = ("desktop-", "phone-", "dark-desktop-", "dark-phone-", "opening-desktop-", "opening-phone-")


def clear_frames(out_dir):
    """Frames of an earlier run in the same folder would sit beside the new ones under the same name pattern."""
    for name in os.listdir(out_dir):
        if name.endswith(".jpg") and name.startswith(FRAME_GLOBS):
            try:
                os.remove(os.path.join(out_dir, name))
            except OSError:
                pass


def film_opening(b, target, dev, out_dir, prefix, dark=False):
    """The first seconds of the page in virtual time: the page clock only moves by the budget
    granted, so every frame is 250 ms of page time apart however slow the machine is."""
    t = THRESHOLDS
    b.device(dev)
    b.call("Emulation.setEmulatedMedia", features=[
        {"name": "prefers-reduced-motion", "value": "no-preference"},
        {"name": "prefers-color-scheme", "value": "dark" if dark else "light"}])
    b.navigate("about:blank")
    b.call("Emulation.setVirtualTimePolicy", policy="pause")
    del b.pending[:]
    # ?el-intro replays the opening, which plays once per browser session (the second device would miss it)
    b.call("Page.navigate", url=target.url + ("&" if "?" in target.url else "?") + "el-intro")
    items = []
    try:
        for k in range(int(t["opening_ms"] / t["opening_step_ms"]) + 1):
            b.call("Emulation.setVirtualTimePolicy", policy="pauseIfNetworkFetchesPending",
                   budget=t["opening_step_ms"] if k else 50)
            b.wait_event("Emulation.virtualTimeBudgetExpired", timeout=60)
            ms = k * t["opening_step_ms"]
            name = "%s-%02d-t%04d.jpg" % (prefix, k, ms)
            path = os.path.join(out_dir, name)
            try:
                # under paused virtual time and software rendering one capture can take tens of seconds
                b.jpeg(path, THRESHOLDS["jpeg_quality"], timeout=25)
            except BrowserError:
                # a page that stopped asking for frames (its opening is over) never paints while time is
                # paused: let time run for this one capture; the opening has settled by then
                b.call("Emulation.setVirtualTimePolicy", policy="advance")
                b.jpeg(path, THRESHOLDS["jpeg_quality"], timeout=90)
                b.call("Emulation.setVirtualTimePolicy", policy="pause")
            items.append((name, ms))
    finally:
        b.call("Emulation.setVirtualTimePolicy", policy="advance")
    return items


def film(target, out_dir, chrome, timeout=600, quiet=False, dark=False, opening=False, devices=None):
    os.makedirs(out_dir, exist_ok=True)
    clear_frames(out_dir)
    devs = [d for d in (DESKTOP, PHONE) if not devices or d["name"] in devices]
    pre = "dark-" if dark else ""
    strips, checks = [], []
    with Browser(chrome, timeout) as b:
        enable_domains(b)
        if opening:
            for dev in devs:
                prefix = "%sopening-%s" % (pre, dev["name"])
                items = film_opening(b, target, dev, out_dir, prefix, dark)
                strips.append(("Opening, %s%s, every %d ms of page time" % (dev["name"], " dark" if dark else "",
                                                                           THRESHOLDS["opening_step_ms"]), dev, items, "t=%d ms"))
                if not quiet:
                    sys.stderr.write("  film opening %s %d frames\n" % (dev["name"], len(items)))
        for dev in devs:
            open_page(b, target, dev, dark=dark)
            b.wait_load()
            fonts_ready(b)
            b.settle(1500)
            stops = scroll_stops(page_height(b), dev["height"], THRESHOLDS["film_step_viewports"],
                                 THRESHOLDS["film_max_frames"])
            items, shots = [], []
            for i, y in enumerate(stops):
                real = b.scroll_to(y)
                b.settle(THRESHOLDS["film_settle_ms"])
                name = "%s%s-%03d-y%d.jpg" % (pre, dev["name"], i, real)
                b.jpeg(os.path.join(out_dir, name), THRESHOLDS["jpeg_quality"])
                shots.append((name, int(real), b.tiny(dev)))
                items.append((name, int(real)))
                if not quiet:
                    sys.stderr.write("\r  film %s %d/%d" % (dev["name"], i + 1, len(stops)))
            if not quiet:
                sys.stderr.write("\n")
            strips.append(("%s%s %dx%d, %d frames" % (dev["name"].capitalize(), " dark" if dark else "",
                                                     dev["width"], dev["height"], len(items)), dev, items, "y=%d"))
            for r in analyse_film(shots, dev["height"], dev["name"] + (" dark" if dark else "")):
                r["id"] = "%s.%s" % (r["id"], dev["name"])
                checks.append(r)
    write_contact_sheet(out_dir, target.url, strips)
    n = sum(len(st[2]) for st in strips)
    return [result("film.frames", "pass" if n else "fail",
                   "%d frames in %d strip(s), contact sheet %s" % (n, len(strips), os.path.join(out_dir, "film.html")),
                   measured=n, threshold="> 0 frames",
                   fix="the page did not render; open it in a browser and fix the first console error")] + checks


FILM_CSS = """:root { color-scheme: light dark; --bg: #f4f1ea; --ink: #1d1c1a; --muted: #6f6a60; }
@media (prefers-color-scheme: dark) { :root { --bg: #151412; --ink: #ece7dc; --muted: #9b958a; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 32px; background: var(--bg); color: var(--ink);
  font: 15px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
h1 { font-size: 22px; font-weight: 600; margin: 0 0 4px; }
h2 { font-size: 15px; font-weight: 600; margin: 32px 0 12px; }
p { margin: 0; color: var(--muted); word-break: break-all; }
.strip { display: grid; gap: 12px; }
.desktop { grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); }
.phone { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
figure { margin: 0; }
img { display: block; width: 100%; height: auto; border-radius: 6px; background: #0002; }
figcaption { font-size: 12px; color: var(--muted); padding-top: 4px; font-variant-numeric: tabular-nums; }
"""


def write_contact_sheet(out_dir, url, strips):
    """film.html: static, CSP-clean (external stylesheet, no script, no style attribute).
    strips: [(title, device, [(file name, y or ms)], caption format)]."""
    with open(os.path.join(out_dir, "film.css"), "w") as fh:
        fh.write(FILM_CSS)
    parts = ['<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
             '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
             '<title>Film of %s</title>\n<link rel="stylesheet" href="film.css">\n</head>\n<body>\n'
             '<h1>Film</h1>\n<p>%s</p>\n' % (html.escape(url), html.escape(url))]
    for title, dev, items, caption in strips:
        w, h = dev["width"] * dev["scale"], dev["height"] * dev["scale"]
        parts.append('<h2>%s</h2>\n<div class="strip %s">\n' % (html.escape(title), dev["name"]))
        for name, v in items:
            cap = caption % v
            parts.append('<figure><img src="%s" width="%d" height="%d" loading="lazy" alt="%s at %s">'
                         '<figcaption>%s</figcaption></figure>\n' % (html.escape(name), w, h, dev["name"], cap, cap))
        parts.append("</div>\n")
    parts.append("</body>\n</html>\n")
    with open(os.path.join(out_dir, "film.html"), "w") as fh:
        fh.write("".join(parts))


# ---------------------------------------------------------------------------
# Live: in-page measurement scripts

JS_CANDIDATES = r"""(() => {
  const vw = innerWidth, vh = innerHeight, fixed = new Map();
  const underFixed = el => {
    if (!el || el === document.documentElement) return false;
    if (fixed.has(el)) return fixed.get(el);
    const r = getComputedStyle(el).position === 'fixed' || underFixed(el.parentElement);
    fixed.set(el, r); return r;
  };
  const describe = el => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean) : [];
    if (cls.length) s += '.' + cls.slice(0, 2).join('.');
    for (const a of el.getAttributeNames()) if (a.startsWith('data-el-')) { s += '[' + a + ']'; break; }
    return s;
  };
  const out = [];
  for (const el of document.body.querySelectorAll('*')) {
    if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') continue;
    if (/^(SCRIPT|STYLE|CANVAS|BR|LINK|META|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < vw * 0.25 || r.height < 40 || underFixed(el)) continue;
    out.push([el, r.width * Math.min(r.height, vh)]);
  }
  out.sort((a, b) => b[1] - a[1]);
  const cands = out.slice(0, 400).map(x => x[0]);

  // The look of every element at a scroll stop: what the stage itself shows, so a pinned
  // scene is judged on its own content and not on the page showing through it.
  // Numbers are rounded so sub-pixel settling is not a change.
  const q = v => String(v).replace(/-?\d*\.\d+(e-?\d+)?/g, m => {
    const n = +m; return String(Math.abs(n) >= 2 ? Math.round(n) : Math.round(n * 100) / 100); });
  let probe = null;
  const canvasSig = c => {
    try {
      probe = probe || document.createElement('canvas'); probe.width = probe.height = 8;
      const x = probe.getContext('2d'); x.clearRect(0, 0, 8, 8); x.drawImage(c, 0, 0, 8, 8);
      const d = x.getImageData(0, 0, 8, 8).data; let h = 0;
      for (let i = 0; i < d.length; i++) h = (h * 31 + (d[i] >> 4)) | 0;
      return h;
    } catch (e) { return 0; }
  };
  const look = el => {
    const cs = getComputedStyle(el);
    let s = [cs.display, cs.visibility, q(cs.opacity), q(cs.transform), q(cs.clipPath), q(cs.filter),
      cs.backgroundColor, cs.color, q(cs.strokeDashoffset), q(el.getAttribute('style') || '')].join('|');
    if (el.tagName === 'CANVAS') s += '|' + canvasSig(el);
    else if (el.tagName === 'IMG') s += '|' + el.currentSrc;
    else if (el.tagName === 'VIDEO') s += '|' + Math.round(el.currentTime * 10);
    else if (el instanceof SVGElement)
      s += '|' + q((el.getAttribute('d') || '') + (el.getAttribute('points') || '') + (el.getAttribute('transform') || '')).slice(0, 300);
    for (const n of el.childNodes) if (n.nodeType === 3) s += '|' + n.textContent.trim().slice(0, 40);
    return s;
  };
  const snapshot = () => {
    const m = new Map(); let n = 0;
    for (const el of document.body.getElementsByTagName('*')) {
      if (++n > 4000) break;
      if (/^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|BR)$/.test(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      m.set(el, { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), s: look(el) });
    }
    return m;
  };
  window.__elevateCheck = { cands, describe, snapshot, states: [], restless: new Set(), held: null };
  return cands.map(describe);
})()"""

# At scroll stop i: candidate rects, and the look of every element kept in the page for later.
JS_SAMPLE = r"""(i => {
  const C = window.__elevateCheck;
  C.states[i] = C.snapshot();
  return [Math.round(scrollY), C.cands.map(el => {
    const r = el.getBoundingClientRect();
    return [Math.round(r.top), Math.round(r.left), Math.round(r.bottom), Math.round(r.right)];
  })];
})(%d)"""

# Revisit (after a long settle): phase 0 keeps a snapshot, phase 1 (after a hold with the scroll
# still) marks every element whose look changed as restless: time-driven, not scroll-driven.
JS_REVISIT = r"""(phase => {
  const C = window.__elevateCheck, now = C.snapshot();
  if (phase === 0) C.held = now;
  else now.forEach((v, el) => {
    const w = C.held.get(el);
    if (w && (w.l !== v.l || w.t !== v.t || w.w !== v.w || w.h !== v.h || w.s !== v.s)) C.restless.add(el);
  });
  return C.cands.map(el => {
    const r = el.getBoundingClientRect();
    return [Math.round(r.top), Math.round(r.left), Math.round(r.bottom), Math.round(r.right)];
  });
})(%d)"""

# Distinct looks of candidate c's own content (itself and its descendants, positions relative to
# it, restless elements left out) over the given stops.
JS_INNER = r"""((c, idxs) => {
  const C = window.__elevateCheck, host = C.cands[c];
  const els = [host].concat(Array.from(host.querySelectorAll('*')).slice(0, 1500))
    .filter(el => !C.restless.has(el));
  const key = i => {
    const st = C.states[i], h = st && st.get(host);
    if (!h) return 'missing' + i;
    let k = '';
    for (const el of els) {
      const v = st.get(el);
      if (v) k += (v.l - h.l) + ',' + (v.t - h.t) + ',' + v.w + ',' + v.h + ',' + v.s + ';';
    }
    return k;
  };
  const keys = idxs.map(key);
  const changed = [], a = C.states[idxs[0]], b = C.states[idxs[idxs.length - 1]];
  for (const el of els) {
    const x = a && a.get(el), y = b && b.get(el);
    if (x && y && x.s !== y.s && changed.length < 3) changed.push(C.describe(el));
  }
  return [new Set(keys).size, changed];
})(%d, %s)"""

JS_VISIBLE_TEXT = r"""(() => {
  const memo = new Map();
  const shown = el => {
    if (!el || el.nodeType !== 1) return true;
    if (memo.has(el)) return memo.get(el);
    const cs = getComputedStyle(el);
    let ok = cs.display !== 'none' && cs.visibility !== 'hidden' && cs.visibility !== 'collapse'
      && parseFloat(cs.opacity) >= 0.05 && !/inset\(\s*(100%|50%)/.test(cs.clipPath || '');
    if (ok) ok = shown(el.parentElement);
    memo.set(el, ok); return ok;
  };
  let total = 0, visible = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(p.tagName)) continue;
    // inert copies (a marquee's clones) repeat content the page already has: counted once
    if (p.closest('[inert]')) continue;
    const len = n.textContent.replace(/\s+/g, ' ').trim().length;
    if (!len) continue;
    total += len;
    const r = p.getBoundingClientRect();
    if (r.width > 1 && r.height > 1 && shown(p)) visible += len;
  }
  return [visible, total];
})()"""

JS_CANVAS = r"""(() => {
  const vw = innerWidth, vh = innerHeight;
  let best = null;
  document.querySelectorAll('canvas').forEach((c, i) => {
    const r = c.getBoundingClientRect();
    const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
    const h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const docTop = r.top + scrollY;
    if (r.width * r.height > 0 && (!best || w * h > best.area))
      best = { index: i, area: w * h, docTop, x0: Math.max(r.left, 0), y0: Math.max(r.top, 0),
               x1: Math.min(r.right, vw), y1: Math.min(r.bottom, vh), height: r.height,
               id: (c.id ? '#' + c.id : '') + (c.dataset.elField ? '[data-el-field=' + c.dataset.elField + ']' : '') };
  });
  return [document.querySelectorAll('canvas').length, best];
})()"""

# Visible canvases, largest first (up to four): any of them may be the one that answers.
JS_CANVAS_LIST = r"""(() => {
  const vw = innerWidth, vh = innerHeight, all = document.querySelectorAll('canvas'), out = [];
  const shown = el => {
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
    }
    return true;
  };
  all.forEach((c, i) => {
    const r = c.getBoundingClientRect();
    const x0 = Math.max(r.left, 0), y0 = Math.max(r.top, 0), x1 = Math.min(r.right, vw), y1 = Math.min(r.bottom, vh);
    if (x1 - x0 < 40 || y1 - y0 < 40 || c.width < 2 || c.height < 2 || !shown(c)) return;
    out.push({ index: i, area: (x1 - x0) * (y1 - y0), x0, y0, x1, y1,
               id: (c.id ? '#' + c.id : '') + (c.className && typeof c.className === 'string' ? '.' + c.className.trim().split(/\s+/)[0] : '')
                 + (c.dataset.elField ? '[data-el-field=' + c.dataset.elField + ']' : '')
                 + (c.parentElement && c.parentElement.dataset.elField ? ' in [data-el-field=' + c.parentElement.dataset.elField + ']' : '') });
  });
  out.sort((a, b) => b.area - a.area);
  return out.slice(0, 4);
})()"""

# The canvases' own pixels (visible part, scaled to width W, area averaged): what the page drew,
# not a DOM element that happens to lie on top of it.
JS_CANVAS_READ = r"""((idx, W) => {
  const all = document.querySelectorAll('canvas');
  const o = window.__elevateProbe || (window.__elevateProbe = document.createElement('canvas'));
  return idx.map(i => {
    const c = all[i];
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const vx0 = Math.max(0, -r.left), vy0 = Math.max(0, -r.top);
    const vx1 = Math.min(r.width, innerWidth - r.left), vy1 = Math.min(r.height, innerHeight - r.top);
    if (vx1 - vx0 < 2 || vy1 - vy0 < 2) return null;
    const sx = c.width / r.width, sy = c.height / r.height;
    const w = W, h = Math.max(2, Math.round(W * (vy1 - vy0) / (vx1 - vx0)));
    o.width = w; o.height = h;
    const x = o.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.clearRect(0, 0, w, h);
    try {
      x.drawImage(c, vx0 * sx, vy0 * sy, (vx1 - vx0) * sx, (vy1 - vy0) * sy, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data;
      let s = '';
      for (let k = 0; k < d.length; k += 8192) s += String.fromCharCode.apply(null, d.subarray(k, k + 8192));
      return [w, h, btoa(s)];
    } catch (e) { return [0, 0, String(e && e.name)]; }
  });
})(%s, %d)"""

JS_FPS = """new Promise(r => { let n = 0; const t0 = performance.now();
  const f = () => { n++; const dt = performance.now() - t0; if (dt < 500) requestAnimationFrame(f); else r(n * 1000 / dt); };
  requestAnimationFrame(f); })"""

JS_INTRO_STATE = "[window.__elevateFontsAt || 0, document.documentElement.className || '', window.__elevateFontsN]"

JS_PACING = r"""new Promise(done => {
  const y0 = scrollY, dist = Math.min(document.documentElement.scrollHeight - innerHeight - y0, innerHeight * 4);
  const T = %d, times = [];
  let t0 = null;
  const step = t => {
    if (t0 === null) t0 = t;
    times.push(t);
    const k = Math.min(1, (t - t0) / T);
    scrollTo({ top: y0 + dist * k, left: 0, behavior: 'instant' });
    if (k < 1) requestAnimationFrame(step); else done([times, dist]);
  };
  requestAnimationFrame(step);
})"""

# The page's own clock: frames rendered, and simulated time (each frame step capped like the
# engine's), so waits mean the same amount of page life on a fast and on a loaded machine.
JS_SIM_CLOCK = r"""(cap => {
  if (window.__elevateSim) return 1;
  const s = window.__elevateSim = { t: 0, f: 0 };
  let last = 0;
  const tick = now => { if (last) s.t += Math.min(cap, Math.max(0, now - last) / 1000); last = now; s.f++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return 1;
})(%s)"""
# Did the page lower its own quality because the frames were slow? The engine says so with
# html.el-slow and with each field's quality factor q (1 = full).
JS_DEGRADED = r"""(() => {
  let fields = [];
  try { fields = window.Elevate && Elevate.fields && Elevate.fields.list ? Elevate.fields.list().map(f => f.q) : []; } catch (e) {}
  return document.documentElement.classList.contains('el-slow') || fields.some(q => typeof q === 'number' && q < 0.99);
})()"""
JS_SIM_NOW = "window.__elevateSim ? [window.__elevateSim.t, window.__elevateSim.f] : [0, 0]"

# Resolve after at least `frames` rendered frames and `ms` milliseconds, or at `capMs`:
# [frames seen, ms elapsed, true when the cap came first].
JS_WAIT_FRAMES = r"""new Promise(done => {
  const frames = %d, ms = %d, capMs = %d, t0 = performance.now(); let n = 0;
  const f = () => { n++; const dt = performance.now() - t0;
    if ((n >= frames && dt >= ms) || dt >= capMs) done([n, Math.round(dt), dt >= capMs && n < frames]);
    else requestAnimationFrame(f); };
  requestAnimationFrame(f);
})"""

# Settle one candidate: its rect read every `every` frames until two reads in a row equal the one
# before (identical over 2 x every frames), or the frame cap (still moving: time-driven), or the
# wall-clock cap (too slow to tell). [rect, settled, frames, ms, slow]
JS_SETTLE = r"""new Promise(done => {
  const el = window.__elevateCheck.cands[%d], every = %d, minF = %d, maxF = %d, capMs = %d, t0 = performance.now();
  const rect = () => { const r = el.getBoundingClientRect();
    return [Math.round(r.top), Math.round(r.left), Math.round(r.bottom), Math.round(r.right)]; };
  let n = 0, prev = null, same = 0;
  const f = () => {
    n++;
    const dt = performance.now() - t0;
    if (n %% every === 0) {
      const r = rect(), k = r.join(',');
      same = k === prev ? same + 1 : 0; prev = k;
      if (same >= 2 && n >= minF) return done([r, true, n, Math.round(dt), false]);
      if (n >= maxF) return done([r, false, n, Math.round(dt), false]);
    }
    if (dt >= capMs) return done([rect(), false, n, Math.round(dt), true]);
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
})"""

JS_PHONE = r"""(() => {
  const vw = document.documentElement.clientWidth, tol = %d, minTap = %d;
  const describe = el => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean) : [];
    if (cls.length) s += '.' + cls.slice(0, 2).join('.');
    return s;
  };
  const scroller = el => {
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll') return true;
    }
    return false;
  };
  const shown = el => {
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
    }
    return true;
  };
  const before = scrollX;
  scrollTo({ left: 400, top: scrollY, behavior: 'instant' });
  const sideways = scrollX;
  scrollTo({ left: before, top: scrollY, behavior: 'instant' });
  const overflowPx = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw;
  const wide = [], clipped = [], small = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    if (r.right > vw + tol && r.left < vw && !scroller(el) && shown(el)) wide.push([describe(el), Math.round(r.right - vw)]);
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    // A marquee runs off the edge on purpose (its mask is overflow: hidden), and aria-hidden
    // copies are decoration. A plain nowrap headline in an overflow: hidden section is still caught.
    if (own && el.closest('[data-el-marquee], .el-marquee, [aria-hidden="true"]')) continue;
    if (own && shown(el)) {
      const cs = getComputedStyle(el);
      const cutX = /hidden|clip/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + tol;
      const cutY = /hidden|clip/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + tol
        && (cs.webkitLineClamp === 'none' || !cs.webkitLineClamp);
      // the text's own extent: a nowrap line overflows its block box, whose rect stays on screen
      const rg = document.createRange(); rg.selectNodeContents(el);
      const tr = rg.getBoundingClientRect();
      const offEdge = ((tr.left < -tol && tr.right > 0) || (tr.left < vw && tr.right > vw + tol)) && !scroller(el);
      if (cutX || cutY || offEdge) clipped.push([describe(el), el.textContent.trim().slice(0, 40),
        cutX ? 'cut horizontally' : cutY ? 'cut vertically' : 'runs off the screen edge']);
    }
  }
  const taps = document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [data-el-mode-toggle]');
  for (const el of taps) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || !shown(el)) continue;
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline'
      && el.parentElement && el.parentElement.textContent.trim().length > el.textContent.trim().length + 20;
    if (!inline && (r.width < minTap || r.height < minTap))
      small.push([describe(el), Math.round(r.width), Math.round(r.height), (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)]);
  }
  wide.sort((a, b) => b[1] - a[1]);
  return { vw, overflowPx, sideways, wide: wide.slice(0, 8), clipped: clipped.slice(0, 8), clippedCount: clipped.length,
           small: small.slice(0, 8), smallCount: small.length, taps: taps.length };
})()"""


# Text as the visitor sees it at one scroll position: size, contrast (opacity included) against
# what it sits on, overprints between two text boxes, and text cut by the screen edge.
JS_TEXT_AUDIT = r"""((stop, opaque, minShare) => {
  const vw = innerWidth, vh = innerHeight;
  window.__elTextIds = window.__elTextIds || new WeakMap();
  window.__elTextN = window.__elTextN || 0;
  const idOf = el => { let v = window.__elTextIds.get(el); if (v == null) { v = ++window.__elTextN; window.__elTextIds.set(el, v); } return v; };
  const describe = el => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean) : [];
    if (cls.length) s += '.' + cls.slice(0, 2).join('.');
    return s;
  };
  // any computed colour (rgb, color(srgb ...), oklab from color-mix) through a 1 px canvas
  const cv = (window.__elTextCanvas = window.__elTextCanvas || document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
  const memo = (window.__elColourMemo = window.__elColourMemo || new Map());
  const parse = c => {
    c = (c || '').trim();
    if (!c || c === 'transparent' || c === 'none') return null;
    if (memo.has(c)) return memo.get(c);
    cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1);
    const d = cv.getImageData(0, 0, 1, 1).data;
    const v = d[3] === 0 ? null : [d[0], d[1], d[2], d[3] / 255];
    memo.set(c, v); return v;
  };
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (a, b) => { const x = lum(a) + 0.05, y = lum(b) + 0.05; return x > y ? x / y : y / x; };
  const mix = (top, bot, a) => [0, 1, 2].map(i => top[i] * a + bot[i] * (1 - a));
  const rootBg = () => {
    for (const el of [document.body, document.documentElement]) { const c = parse(getComputedStyle(el).backgroundColor); if (c && c[3] > 0.5) return c; }
    const t = parse(getComputedStyle(document.documentElement).getPropertyValue('--el-bg'));
    return t || [255, 255, 255, 1];
  };
  const pageBg = rootBg();
  const masked = cs => (cs.clipPath && cs.clipPath !== 'none') || (cs.maskImage && cs.maskImage !== 'none') || (cs.webkitMaskImage && cs.webkitMaskImage !== 'none');
  const out = { items: [], hits: [], edge: [] };
  const boxes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  let n;
  while ((n = walker.nextNode())) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.textContent.trim()) continue;
    seen.add(el);
    if (el.closest('script,style,noscript,template,[aria-hidden="true"],[inert],.el-sr,.sr-only,.visually-hidden,[data-el-marquee],.el-marquee')) continue;
    const own = [...el.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join('').replace(/\s+/g, ' ').trim();
    if (!own) continue;
    const rg = document.createRange(); rg.selectNodeContents(el);
    const r0 = rg.getBoundingClientRect();
    // what is visible of it: clipped by every ancestor that hides its overflow (an odometer strip)
    const eb = el.getBoundingClientRect();
    let L = r0.left, T = r0.top, R = r0.right, B = r0.bottom;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const c = getComputedStyle(p);
      if (c.overflowX !== 'visible' || c.overflowY !== 'visible') {
        const q = p.getBoundingClientRect();
        if (c.overflowY !== 'visible') { T = Math.max(T, q.top); B = Math.min(B, q.bottom); }
        if (c.overflowX !== 'visible' && c.overflowX !== 'auto' && c.overflowX !== 'scroll') { L = Math.max(L, q.left); R = Math.min(R, q.right); }
      }
    }
    const r = { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T };
    // for overprints, never beyond its own box: an odometer's absolute digit strips are not where the
    // text is (the screen-edge test keeps the overflowing line: a nowrap line past the edge is cut)
    if (eb.width > 0 && eb.height > 0) { L = Math.max(L, eb.left); T = Math.max(T, eb.top); R = Math.min(R, eb.right); B = Math.min(B, eb.bottom); }
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
    let op = 1, hidden = false, clipped = false, bg = null;
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden') { hidden = true; break; }
      op *= parseFloat(cs.opacity);
      if (masked(cs)) clipped = true;
      if (!bg) { const c = parse(cs.backgroundColor); if (c && c[3] > 0.5) bg = c; }
    }
    if (hidden || op < 0.05) continue;
    const cs = getComputedStyle(el);
    const col = parse(cs.color) || [0, 0, 0, 1];
    // what is really under the text: the first opaque colour in the paint stack at its centre, or
    // art (an image, svg, canvas, background image), where a colour pair cannot be judged
    let overArt = false, stackBg = null, bgEl = null;
    // the centre of the part on screen (a chip half off the edge is sampled inside the chip)
    // sampled on the element's own words (a range over all its contents includes an odometer's strips)
    let sr = r;
    const tn = [...el.childNodes].find(c => c.nodeType === 3 && c.textContent.trim());
    if (tn) { const tr = document.createRange(); tr.selectNodeContents(tn); const q = tr.getBoundingClientRect(); if (q.width > 1 && q.height > 1) sr = q; }
    const cx = (Math.max(1, sr.left) + Math.min(vw - 1, sr.right)) / 2, cy = (Math.max(1, sr.top) + Math.min(vh - 1, sr.bottom)) / 2;
    const stack = document.elementsFromPoint(cx, cy);
    const at = stack.indexOf(el);
    for (const u of stack.slice(at < 0 ? 0 : at)) {
      if (u === document.documentElement || u === document.body) break;
      if (u.contains(el)) { const c = parse(getComputedStyle(u).backgroundColor); if (c && c[3] > 0.5) { stackBg = c; bgEl = u; break; } continue; }
      const uc = getComputedStyle(u);
      if (parseFloat(uc.opacity) < 0.05 || uc.visibility === 'hidden') continue;
      if (/^(IMG|CANVAS|VIDEO|PICTURE)$/.test(u.tagName) || u.closest('svg') || (uc.backgroundImage && uc.backgroundImage !== 'none')) { overArt = true; break; }
      const c = parse(uc.backgroundColor); if (c && c[3] > 0.5) { stackBg = c; break; }
    }
    const under = stackBg || bg || pageBg;
    // a fading parent that also carries the background fades both: only the opacity between the text
    // and its own background thins the text against it
    let opRel = op;
    if (bgEl) { opRel = 1; for (let p = el; p && p !== bgEl; p = p.parentElement) opRel *= parseFloat(getComputedStyle(p).opacity); }
    const shown = mix(col, under, Math.max(0, Math.min(1, col[3] * opRel)));
    const size = parseFloat(cs.fontSize) || 16;
    const bold = parseInt(cs.fontWeight, 10) >= 700;
    out.items.push([idOf(el), describe(el), own.slice(0, 40), own.length, Math.round(size * 10) / 10, bold ? 1 : 0,
                    overArt ? -1 : Math.round(ratio(shown, under) * 100) / 100]);
    // fixed chrome (the navigation) passes over the content by design: it is not an overprint
    let fixed = false;
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') { fixed = true; break; }
    // a ghost layer (a huge faint number) is decoration, not text that can be overprinted
    const ghost = !overArt && ratio(shown, under) < 1.5;
    // line by line: a link that wraps has a bounding box over the whole paragraph
    // the band where the letters are: a line's box is taller than its ink (display type at line-height .8)
    const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
    const frags = [...rg.getClientRects()].map(q => { const base = q.top + 0.8 * (q.bottom - q.top);
        return { left: Math.max(q.left, L), right: Math.min(q.right, R), top: Math.max(base - 0.72 * fs, q.top, T), bottom: Math.min(base, B) }; })
      .filter(q => q.right - q.left > 1 && q.bottom - q.top > 1);
    if (op >= opaque && !clipped && !fixed && !ghost && frags.length) boxes.push([el, frags]);
    const tol = 2;
    // across, the unclipped line: a line cut by an overflow-hidden section at the screen edge is still cut
    const offEdge = (r0.left < -tol && r0.right > 0) || (r0.left < vw && r0.right > vw + tol);
    let inScroller = false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') { inScroller = true; break; } }
    const whole = r0.left >= -tol && r0.right <= vw + tol;
    if ((offEdge || whole) && !inScroller && op >= opaque && !clipped && r.top >= 0 && r.bottom <= vh)
      out.edge.push([idOf(el), describe(el), own.slice(0, 40), whole ? 1 : 0]);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, fa] = boxes[i], [b, fb] = boxes[j];
    if (a.contains(b) || b.contains(a)) continue;
    let hit = false;
    for (const ra of fa) { for (const rb of fb) {
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w <= 0 || h <= 0) continue;
      const small = Math.min((ra.right - ra.left) * (ra.bottom - ra.top), (rb.right - rb.left) * (rb.bottom - rb.top));
      if (w * h >= minShare * small) { hit = true; break; }
    } if (hit) break; }
    if (hit) out.hits.push([describe(a), a.textContent.trim().slice(0, 30), describe(b), b.textContent.trim().slice(0, 30)]);
  }
  out.y = Math.round(scrollY);
  return out;
})(%d, %s, %s)"""


# The horizontal scene's panels: a row of equal widths and one anatomy is the rejected card row.
JS_STRIP = r"""(() => {
  const out = [];
  for (const track of document.querySelectorAll('.el-track')) {
    const panels = [...track.children].filter(p => p.getAttribute('aria-hidden') !== 'true' && p.textContent.trim().length > 0
      && !/\bspacer\b/.test(p.className));
    const sig = el => {
      const walk = (n, d) => d > 3 ? '' : n.tagName.toLowerCase() + '(' + [...n.children].map(c => walk(c, d + 1)).join(',') + ')';
      return walk(el, 0);
    };
    let big = 0;
    for (const p of panels) for (const x of p.querySelectorAll('img,svg,canvas,picture,video,[data-el-art]')) {
      const r = x.getBoundingClientRect(); big = Math.max(big, r.width * r.height / (innerWidth * innerHeight));
    }
    out.push({ panels: panels.length, widths: panels.map(p => Math.round(p.getBoundingClientRect().width)),
               sigs: panels.map(sig), bigArt: Math.round(big * 100) / 100 });
  }
  return out;
})()"""


# ---------------------------------------------------------------------------
# Live: analysis (pure functions, unit tested)


def held_spans(stops, samples, viewport_h):
    """[(candidate, first stop index, last stop index)]: a tall element that keeps its viewport
    position (sticky) for at least one viewport of scroll."""
    tol = THRESHOLDS["pin_position_tolerance_px"]
    min_h = THRESHOLDS["pin_min_height_viewports"] * viewport_h
    need = THRESHOLDS["pin_min_viewports"] * viewport_h
    tall = lambda r: r[2] - r[0] >= min_h and r[0] < viewport_h and r[2] > 0
    spans = []
    n_c = len(samples[0]) if samples else 0
    for c in range(n_c):
        start = 0
        for i in range(1, len(stops) + 1):
            if i < len(stops):
                r0, r = samples[start][c], samples[i][c]
                if abs(r[0] - r0[0]) <= tol and abs(r[1] - r0[1]) <= tol and tall(r):
                    continue
            if stops[i - 1] - stops[start] >= need and tall(samples[start][c]):
                spans.append((c, start, i - 1))
            start = i
    spans.sort(key=lambda s: -(stops[s[2]] - stops[s[1]]))
    return spans


def find_pinned(stops, spans, viewport_h, names, inner):
    """The longest held span whose own content changes with the scroll. inner(c, indices)
    returns (distinct states of the element's own content, examples of what changed); the
    screen pixels behind a transparent stage do not count."""
    best = {"span_px": 0}
    for c, i0, i1 in spans:
        distinct, changed = inner(c, list(range(i0, i1 + 1)))
        span = stops[i1] - stops[i0]
        need = min(THRESHOLDS["pin_inner_states"], i1 - i0 + 1)
        cand = {"element": names[c], "span_px": span, "span_viewports": round(span / float(viewport_h), 2),
                "from_y": stops[i0], "to_y": stops[i1], "inner_states": distinct, "changed": changed,
                "ok": distinct >= need}
        if cand["ok"] and (not best.get("ok") or span > best["span_px"]):
            best = cand
        elif not best.get("ok") and span > best["span_px"]:
            best = cand
    return best


def axis_candidates(stops, samples, viewport_w, viewport_h, names, limit=4):
    """Elements whose left edge moved far while the page scrolled vertically, largest first.
    Each keeps the stop indices where it moved, for the repeat test."""
    drift = THRESHOLDS["time_drift_px"]
    out = []
    for c in range(len(names)):
        moved, dy, moving = 0, 0, []
        for i in range(1, len(stops)):
            a, b = samples[i - 1][c], samples[i][c]
            if not (a[0] < viewport_h and a[2] > 0 and b[0] < viewport_h and b[2] > 0):
                continue
            dx = b[1] - a[1]
            if abs(dx) > drift:
                moved += abs(dx)
                dy += stops[i] - stops[i - 1]
                moving.append(i)
        if moved:
            out.append({"c": c, "element": names[c], "shift_px": moved,
                        "shift_viewports": round(moved / float(viewport_w), 2),
                        "ratio": round(moved / float(dy), 2) if dy else 0, "moving": moving})
    out.sort(key=lambda x: -x["shift_px"])
    return out[:limit]


def revisit_indices(cand):
    """Two stops inside the candidate's movement (a third and two thirds of the way)."""
    m = cand["moving"]
    return sorted({m[len(m) // 3], m[(2 * len(m)) // 3]})


def judge_axis(cands, stops, measures, viewport_w):
    """A change of axis is driven by the scroll: once the page has settled at a stop, the element
    stays put while the scroll is still (a marquee does not), and after a trip to the previous
    stop and back it settles where it was (a timer carousel does not). Every position is read
    after settling, so the verdict does not depend on how fast the machine is.
    measures: {candidate: [{"i", "a", "b", "c", "settled", "slow"}]}: a is the settled left edge,
    b the same after a hold, c after the return trip; settled is False when the element was still
    moving at the frame cap, slow when the wall-clock cap came first (undecided).
    The result's "inconclusive" is True when the best candidate could not be decided."""
    need = THRESHOLDS["axis_min_shift_viewports"] * viewport_w
    drift = THRESHOLDS["time_drift_px"]
    tol = THRESHOLDS["axis_repeat_tolerance"] * viewport_w
    best = {"shift_px": 0, "ok": False, "inconclusive": False}
    for cand in cands:
        tests, undecided = [], False
        for m in measures.get(cand["c"], []):
            if m.get("slow"):
                undecided = True
                tests.append({"y": stops[m["i"]], "ok": False, "undecided": True})
                continue
            t = {"y": stops[m["i"]], "settled": bool(m["settled"]),
                 "repeat_px": abs(m["c"] - m["a"]), "still_px": abs(m["b"] - m["a"])}
            t["ok"] = t["settled"] and t["repeat_px"] <= tol and t["still_px"] <= drift
            tests.append(t)
        decided = [t for t in tests if not t.get("undecided")]
        failed = any(not t["ok"] for t in decided)
        ok = cand["shift_px"] >= need and bool(tests) and not undecided and not failed
        res = dict((k, v) for k, v in cand.items() if k not in ("c", "moving"))
        res.update(ok=ok, revisits=tests,
                   inconclusive=cand["shift_px"] >= need and undecided and not failed)
        if ok and (not best["ok"] or cand["shift_px"] > best["shift_px"]):
            best = res
        elif not best["ok"] and (res["inconclusive"] and not best.get("inconclusive")
                                 or cand["shift_px"] > best["shift_px"] and res["inconclusive"] == best.get("inconclusive")):
            best = res
    return best


def pacing_stats(times):
    dts = [b - a for a, b in zip(times, times[1:])]
    if not dts:
        return {"frames": 0, "median_fps": 0, "p95_ms": 0, "long_share": 1.0}
    s = sorted(dts)
    median = s[len(s) // 2]
    p95 = s[min(len(s) - 1, int(len(s) * 0.95))]
    long_share = sum(1 for d in dts if d > THRESHOLDS["long_frame_ms"]) / float(len(dts))
    return {"frames": len(dts), "median_fps": round(1000.0 / median, 1) if median else 0,
            "p95_ms": round(p95, 1), "long_share": round(long_share, 3)}


# ---------------------------------------------------------------------------
# Live: phases

LIVE_GROUPS = ("intro", "pointer", "scroll", "pacing", "gpu", "reduced", "phone", "nojs", "craft", "hit")

# The page walked a tenth of a screen at a time; on each step every visible element is asked three
# questions a software renderer never answers with a symptom, and a real GPU answers with flicker:
# 1. does it carry a mask, a mix-blend-mode or a backdrop-filter while it is moved by the engine
#    (data-el-anim, data-el-depth, will-change), holds such an element, or is over 1.5 screens?
#    (from an eighth of the screen up: a text wipe on a moving kicker is cheap to redraw)
# 2. is it moved by the engine with a box (children included) over 2.5 screens, a texture larger
#    than graphics cards hold comfortably at high density? (a warning)
# 3. does its filter or mask value change on consecutive steps (re-rasterised on every frame)?
JS_GPU = r"""(async (stepFrac, maxSteps, bigK, layerK, maskK) => {
  const vw = innerWidth, vh = innerHeight;
  const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') +
    (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
  const engine = (e) => e.hasAttribute('data-el-anim') || e.hasAttribute('data-el-depth');
  const moving = (e, cs) => engine(e) || /transform|opacity/.test(cs.willChange || '');
  const fx = (cs) => {
    const out = [], m = cs.maskImage || cs.webkitMaskImage, bf = cs.backdropFilter || cs.webkitBackdropFilter;
    if (m && m !== 'none') out.push('mask');
    if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') out.push('mix-blend-mode: ' + cs.mixBlendMode);
    if (bf && bf !== 'none') out.push('backdrop-filter');
    return out;
  };
  const effects = {}, big = {}, churn = new Map();
  let cands = [];
  const collect = () => {
    cands = [];
    for (const e of document.body.querySelectorAll('*')) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none') continue;
      if (fx(cs).length || cs.filter !== 'none' || moving(e, cs)) cands.push(e);
    }
  };
  const H = document.documentElement.scrollHeight, step = Math.max(40, vh * stepFrac);
  const n = Math.min(maxSteps, Math.ceil(Math.max(0, H - vh) / step) + 1);
  for (let i = 0; i < n; i++) {
    if (i %% 10 === 0) collect();
    scrollTo(0, Math.min(H - vh, i * step));
    await raf(); await raf();
    for (const e of cands) {
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const f = fx(cs);
      // from an eighth of the screen up: a wipe on a moving kicker is small and cheap to redraw
      if (f.length && r.width * r.height >= vw * vh * maskK) {
        const why = (r.width > vw * bigK || r.height > vh * bigK) ? 'over ' + bigK + ' screens' :
          moving(e, cs) ? 'moved by the engine or will-change' :
          e.querySelector('[data-el-anim], [data-el-depth]') ? 'holds an element the engine moves' : '';
        if (why) effects[name(e) + ' ' + f.join(' + ') + ' (' + why + ')'] = 1;
      }
      if (engine(e)) {
        let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom, k = 0;
        for (const d of e.querySelectorAll('*')) {
          if (++k > 300) break;
          // a child the engine moves is a layer of its own, measured on its own
          const owner = d.parentElement && d.parentElement.closest('[data-el-anim], [data-el-depth]');
          if (engine(d) || owner !== e) continue;
          // a canvas is one texture of its own pixel size whatever its box (live.gpu-memory counts it)
          if (d.tagName === 'CANVAS' || d.closest('canvas')) continue;
          const q = d.getBoundingClientRect();
          if (q.width < 1 || q.height < 1) continue;
          x0 = Math.min(x0, q.left); y0 = Math.min(y0, q.top); x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom);
        }
        // the texture is drawn at layout size: a window scaled 7 times to fly through is not 7 screens
        const sc = e.offsetWidth ? Math.max(1, r.width / e.offsetWidth) : 1;
        const span = Math.max((x1 - x0) / vw, (y1 - y0) / vh) / sc;
        if (span > layerK) big[name(e)] = Math.max(big[name(e)] || 0, Math.round(span * 10) / 10);
      }
      // a changing filter counts at any size; a changing mask from an eighth of the screen up (the
      // engine's text wipe is a mask on a headline: small, and cheap to redraw)
      const mk = r.width * r.height >= vw * vh * maskK ? (cs.maskImage || cs.webkitMaskImage || '') + ' ' + (cs.maskPosition || cs.webkitMaskPosition || '') : '';
      const v = cs.filter + ' | ' + mk;
      const c = churn.get(e);
      if (!c) churn.set(e, {v: v, run: 0, best: 0, last: i, ex: ''});
      else {
        if (c.v !== v && c.last === i - 1) { c.run++; if (c.run > c.best) { c.best = c.run; c.ex = v.slice(0, 90); } }
        else if (c.v === v) c.run = 0;
        c.v = v; c.last = i;
      }
    }
  }
  const ch = [];
  churn.forEach((c, e) => { if (c.best > 0) ch.push([name(e), c.best, c.ex]); });
  ch.sort((a, b) => b[1] - a[1]);
  return {steps: n, effects: Object.keys(effects), big: Object.entries(big), churn: ch.slice(0, 30)};
})(%s, %d, %s, %s, %s)"""

# Every visible link and button in the viewport must be the top element at its own centre, or a
# mouse click lands on whatever lies over it (an invisible layer at opacity 0 still takes clicks).
# A small fixed or sticky bar (the navigation) passing over content is exempt: scrolling frees it.
JS_HITS = r"""(() => {
  const vw = innerWidth, vh = innerHeight, out = [];
  const sel = 'a[href], button, [role=button], input[type=submit], input[type=button], summary, select, textarea, input:not([type=hidden])';
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') +
    (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const seen = (e) => {
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || parseFloat(cs.opacity) < 0.05 || n.inert || n.getAttribute('aria-hidden') === 'true') return false;
      if (n === e && (cs.visibility !== 'visible' || cs.pointerEvents === 'none')) return false;
    }
    return true;
  };
  const bar = (hit) => {
    for (let n = hit; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
      const p = getComputedStyle(n).position;
      if (p === 'fixed' || p === 'sticky') return n.getBoundingClientRect().height <= vh * 0.25;
    }
    return false;
  };
  let n = 0;
  for (const e of document.querySelectorAll(sel)) {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 1 || y < 1 || x > vw - 1 || y > vh - 1 || !seen(e)) continue;
    n++;
    const hit = document.elementFromPoint(x, y);
    if (!hit || hit === e || e.contains(hit) || (hit.closest && hit.closest(sel) === e)) continue;
    if (hit.tagName === 'LABEL' && hit.control === e) continue;
    if (bar(hit)) continue;
    out.push([name(e), (e.innerText || e.getAttribute('aria-label') || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40), name(hit)]);
  }
  return {targets: n, covered: out};
})()"""


def _layer_box(L):
    """A layer's on-screen bounding box and its area scale, from LayerTree's offset and 4x4
    (column-major) transform, which Chrome reports in screen space (CSS px, scroll included)."""
    m = L.get("transform") or [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    x0, y0 = L.get("offsetX", 0), L.get("offsetY", 0)
    xs, ys = [], []
    for x, y in ((x0, y0), (x0 + L["width"], y0), (x0, y0 + L["height"]), (x0 + L["width"], y0 + L["height"])):
        w = m[3] * x + m[7] * y + m[15] or 1.0
        xs.append((m[0] * x + m[4] * y + m[12]) / w)
        ys.append((m[1] * x + m[5] * y + m[13]) / w)
    return min(xs), min(ys), max(xs), max(ys), abs(m[0] * m[5] - m[1] * m[4])


def layer_texture(L, vw, vh, scale, intrinsic=None):
    """Estimated texture bytes Chrome needs to draw one layer at this scroll position.
    A layer that paints content is tiled: the part on screen is rastered at the screen scale
    (its own transform scale times the device scale), 4 bytes a pixel. A canvas (or a directly
    composited raster image) is one texture of its own pixel size, whatever its on-screen size."""
    if not L.get("drawsContent") or L.get("invisible") or L["width"] < 1 or L["height"] < 1:
        return 0
    x0, y0, x1, y1, det = _layer_box(L)
    bw, bh = x1 - x0, y1 - y0
    if bw <= 0 or bh <= 0:
        return 0
    iw = max(0, min(x1, vw) - max(x0, 0))
    ih = max(0, min(y1, vh) - max(y0, 0))
    if iw * ih <= 0:
        return 0
    if intrinsic:
        return intrinsic[0] * intrinsic[1] * 4
    frac = iw * ih / (bw * bh)
    return int(frac * L["width"] * L["height"] * max(det, 1e-6) * scale * scale * 4)


# Called on a layer's node once: registers it for the per-step opacity read and returns
# [width, height] of the texture a canvas or a raster image is composited from, or "solid" for a
# box that paints one plain colour and nothing else (Chrome draws solid tiles with no texture):
# an empty element, or the document when the page background is a plain colour.
JS_NODE_PIXELS = r"""function (i) {
  (window.__elevateGpuNodes = window.__elevateGpuNodes || [])[i] = this;
  const plain = (s) => s.backgroundImage === 'none' && s.boxShadow === 'none' &&
    s.borderRadius === '0px' && s.borderStyle === 'none' && s.outlineStyle === 'none';
  if (this.nodeType === 9) return plain(getComputedStyle(this.documentElement)) && plain(getComputedStyle(this.body)) ? 'solid' : null;
  if (this.tagName === 'CANVAS') return [this.width, this.height];
  if (this.tagName === 'IMG' && !/\.svg(\?|#|$)/i.test(this.currentSrc || this.src)) return [this.naturalWidth, this.naturalHeight];
  const pseudo = (p) => { const s = getComputedStyle(this, p); return s.content === 'none' || s.content === 'normal'; };
  if (!this.children.length && !this.textContent.trim() && !/^(IMG|SVG|VIDEO|CANVAS|IFRAME|svg)$/.test(this.tagName) &&
      plain(getComputedStyle(this)) && pseudo('::before') && pseudo('::after')) return 'solid';
  return null;
}"""

# Per step: which registered nodes are drawn at all (Chrome skips a layer at opacity 0, its own
# or an ancestor's, and one that is visibility: hidden).
JS_NODES_DRAWN = r"""(window.__elevateGpuNodes || []).map((e) => {
  if (!e || e.nodeType !== 1) return 1;
  if (!e.isConnected || getComputedStyle(e).visibility === 'hidden') return 0;
  for (let n = e; n && n.nodeType === 1; n = n.parentElement) if (parseFloat(getComputedStyle(n).opacity) < 0.004) return 0;
  return 1;
})"""


def gpu_memory_walk(b, dev, step_viewports, max_steps, settle_frames=3, top_n=5, span=None, log=None):
    """Scroll the page loaded in b (already at dev) in steps; at each one read Chrome's layer tree
    and sum layer_texture over every layer drawn. Returns the peak, where it is and its largest
    layers by selector. An estimate, high rather than low: a transparent stretch inside a painted
    layer is counted as if it held content."""
    vw, vh, scale = dev["width"], dev["height"], dev["scale"]
    b.call("DOM.enable")
    b.call("DOM.getDocument", depth=0)
    nodes = {}  # backendNodeId -> [name, pixels, index]

    def describe(nid):
        if nid not in nodes:
            name, px, idx = "", None, len(nodes)
            try:
                d = b.call("DOM.describeNode", backendNodeId=nid)["node"]
                a = d.get("attributes", [])
                at = dict(zip(a[0::2], a[1::2]))
                name = d.get("localName") or d.get("nodeName", "").lower()
                if at.get("id"):
                    name += "#" + at["id"]
                if at.get("class", "").strip():
                    name += "." + ".".join(at["class"].split()[:3])
                if d.get("nodeType") in (1, 9):
                    obj = b.call("DOM.resolveNode", backendNodeId=nid)["object"]["objectId"]
                    r = b.call("Runtime.callFunctionOn", objectId=obj, functionDeclaration=JS_NODE_PIXELS,
                               arguments=[{"value": idx}], returnByValue=True)
                    v = r.get("result", {}).get("value")
                    px = v if v == "solid" else tuple(v) if v and v[0] and v[1] else None
                    b.call("Runtime.releaseObject", objectId=obj)
            except BrowserError:
                pass
            nodes[nid] = [name or "(node %d)" % nid, px, idx]
        return nodes[nid]

    H = b.eval("document.documentElement.scrollHeight")
    step = max(40, int(vh * step_viewports))
    n = min(max_steps, int(math.ceil(max(0, H - vh) / float(step))) + 1)
    b.call("LayerTree.enable")
    layers, peak, series = [], {"bytes": -1}, []
    try:
        for i in range(n):
            y = min(H - vh, i * step)
            if span and not span[0] <= y <= span[1]:
                continue
            del b.pending[:]
            b.scroll_to(y)
            b.wait_frames(settle_frames, 0)
            b.pump(0.1)
            evs = [m for m in b.pending if m["method"] == "LayerTree.layerTreeDidChange" and m.get("params", {}).get("layers")]
            if evs:
                layers = evs[-1]["params"]["layers"]
            info = [describe(L["backendNodeId"]) if L.get("backendNodeId") else None for L in layers]
            drawn = b.eval(JS_NODES_DRAWN) or []
            total, parts = 0, {}
            for L, nd in zip(layers, info):
                if nd:
                    name, px, idx = nd
                    if idx < len(drawn) and not drawn[idx]:
                        continue
                else:
                    name, px = "(pseudo-element or anonymous) %dx%d" % (L["width"], L["height"]), None
                t = 0 if px == "solid" else layer_texture(L, vw, vh, scale, px)
                if t:
                    total += t
                    parts[name] = parts.get(name, 0) + t
                    if log is not None:
                        log.append((y, name, L["width"], L["height"], [round(v) for v in _layer_box(L)[:4]], round(t / 1048576.0, 1)))
            series.append((y, total))
            if total > peak["bytes"]:
                top = sorted(parts.items(), key=lambda kv: -kv[1])[:top_n]
                peak = {"bytes": total, "y": y, "top": top}
    finally:
        try:
            b.call("LayerTree.disable")
        except BrowserError:
            pass
    mb = 1024.0 * 1024.0
    return {"steps": n, "peak_mb": round(max(0, peak["bytes"]) / mb, 1), "peak_y": peak.get("y", 0),
            "peak_viewports": round(peak.get("y", 0) / float(vh), 2),
            "top": [(k, round(v / mb, 1)) for k, v in peak.get("top", [])],
            "series_mb": [(y, round(v / mb, 1)) for y, v in series]}


class Live:
    def __init__(self, b, target, only, strict_fps, log):
        self.b, self.target, self.only, self.strict_fps, self.log = b, target, only, strict_fps, log
        self.results = []
        self.text_js = None

    def want(self, group):
        return group in self.only

    def add(self, *args, **kw):
        self.results.append(result(*args, **kw))

    def run(self):
        b = self.b
        enable_domains(b)
        self.watch = Watcher(self.target.local_hosts())
        b.listeners.append(self.watch)
        self.desktop()
        if self.want("hit"):
            self.check_hits()
        if self.want("reduced"):
            self.reduced()
        if self.want("phone"):
            self.phone()
        if self.want("nojs"):
            self.nojs()
        if self.want("craft"):
            self.craft()
        self.errors()
        return self.results

    # desktop with motion ----------------------------------------------------

    def desktop(self):
        b, dev = self.b, DESKTOP
        self.log("desktop: loading")
        cast = Screencast(b) if self.want("intro") else None
        dcl = open_page(b, self.target, dev, film=cast)
        if cast:
            intro, info = self.watch_intro(cast, dcl)
        b.wait_load(10)
        fonts_ready(b)
        b.sim_clock()
        if self.want("intro"):
            self.check_intro(intro, self.idle_change(cast, info), info)
        else:
            b.settle(1000)
        if self.want("pointer"):
            self.check_pointer()
        if self.want("scroll"):
            self.scroll_story()
        elif any(self.want(g) for g in ("reduced", "nojs")):
            self.quick_pass(dev)
        if any(self.want(g) for g in ("reduced", "nojs")):
            b.scroll_to(0)
            b.settle(500)
            self.text_js = b.eval(JS_VISIBLE_TEXT)
        if self.want("pacing"):
            self.check_pacing()
        if self.want("gpu"):
            self.check_gpu()

    # opening ----------------------------------------------------------------

    def watch_intro(self, cast, dcl):
        """Film from the first paint until the opening is over. The window is anchored on page
        events, not on wall clock: it starts when web fonts are ready and, when the engine plays
        an intro, ends after its introend (el-intro-done), up to intro_cap_s on a slow machine."""
        b, t = self.b, THRESHOLDS
        fonts_at, engine, done_at, n_fonts = 0.0, False, None, None
        while True:
            b.pump(0.25)
            fonts_ms, cls, n_fonts = b.eval(JS_INTRO_STATE)
            now = time.time()
            fonts_at = fonts_ms / 1000.0 if fonts_ms else fonts_at
            classes = cls.split()
            engine = engine or "el-intro-playing" in classes or "el-intro-pending" in classes
            if "el-intro-done" in classes and done_at is None:
                done_at = now
            end = (fonts_at or dcl) + t["intro_window_s"]
            if engine:
                end = max(end, done_at + t["intro_quiet_s"]) if done_at else dcl + t["intro_cap_s"]
            if now >= min(end, dcl + t["intro_cap_s"]):
                break
        raw = cast.stop()
        start = fonts_at or dcl
        painted = [f[0] for f in raw if f[0] >= dcl]
        if n_fonts == 0 and painted:
            # no web font, so no font swap to leave out: the baseline is the first frame painted
            # after DOMContentLoaded (on a loaded machine fonts.ready can resolve after a short
            # CSS opening has ended; the frames before are about:blank and the unstyled page)
            start = min(start, painted[0])
        before = [f for f in raw if f[0] <= start]
        after = [f for f in raw if f[0] > start]
        # the baseline is what was on screen when fonts became ready
        frames = self.decode_cast(before[-1:], after)
        span = (after[-1][0] - start) if after else 0.0
        info = {"engine_intro": engine, "frames_total": len(raw), "window_s": round(time.time() - start, 1),
                "span_s": round(span, 2), "frames_after": len(after), "introend_seen": done_at is not None}
        return frames, info

    @staticmethod
    def decode_cast(baseline, after):
        """Decode a baseline frame and the frames after it, evenly subsampled to intro_max_frames
        (pure Python PNG decoding is slow)."""
        cap = THRESHOLDS["intro_max_frames"]
        if len(after) > cap:
            step = len(after) / float(cap)
            after = [after[int(k * step)] for k in range(cap)]
        return [decode_png(base64.b64decode(data)) for _, data in list(baseline) + list(after)]

    def idle_change(self, cast, info):
        """The idle page filmed exactly like the opening: by the same screencast, for as long as
        the opening window lasted (up to intro_idle_max_s), with as many frames decoded, and the
        same measure (largest change from the first frame). A loop then shows the same swing in
        both films and cannot pass for an opening; five screenshots over 1.5 s under-sampled it."""
        b, t = self.b, THRESHOLDS
        b.wait_frames(t["settle_min_frames"], 500)
        span = min(t["intro_idle_max_s"], max(info.get("span_s") or 0.0, t["intro_window_s"]))
        cast.start(DESKTOP)
        b.pump(span)  # the same wall-clock length as the opening's film: a loop swings as far in both
        raw = cast.stop()
        info["idle_span_s"] = round(raw[-1][0] - raw[0][0], 2) if len(raw) > 1 else 0.0
        info["idle_frames"] = len(raw)
        if len(raw) < 2:
            return 0.0
        frames = self.decode_cast(raw[:1], raw[1:])
        return max(changed_fraction(frames[0], f) for f in frames[1:])

    def check_intro(self, frames, idle_change, info):
        t = THRESHOLDS
        change = max([changed_fraction(frames[0], f) for f in frames[1:]] or [0.0])
        need = max(t["intro_min_change"], idle_change * t["intro_vs_idle_ratio"])
        measured = dict(info, max_change=round(change, 4), idle_change=round(idle_change, 4), frames=len(frames))
        threshold = (">= %.1f %% and >= %.1fx the largest change of the idle page filmed the same way for as long"
                     % (t["intro_min_change"] * 100, t["intro_vs_idle_ratio"]))
        summary = ("%.1f %% of the viewport changed in the opening (%d frames over %.1f s after fonts were ready), "
                   "idle page later: up to %.1f %%" % (change * 100, len(frames), info["window_s"], idle_change * 100))
        if len(frames) > 1 and change >= need:
            status = "pass"
        elif len(frames) < t["intro_min_frames"] and (info["engine_intro"] or info.get("idle_frames", 0) >= t["intro_min_frames"]):
            # the page animates (the engine played an intro, or the idle film has frames) but the
            # opening's film got almost none: the machine was too slow while the page loaded
            status = INCONCLUSIVE
            summary = ("inconclusive, re-run: only %d frames arrived during the opening (%d later, idle): the machine "
                       "is too slow to judge the opening (%s)" % (len(frames), info.get("idle_frames", 0), summary))
        else:
            status = "fail"
        if change >= t["intro_min_change"] and change < need:
            fix = ("the page moves as much later as in its opening (a loop is not an opening): make the intro a "
                   "burst that settles, then a calm idle")
        else:
            fix = ('add an opening sequence: data-el-intro="gather" (or curtain, draw, assemble) on the hero, '
                   "burst then settle in under 2.5 s")
        self.add("live.intro", status, summary, measured=measured, threshold=threshold, fix=fix)

    # pointer ----------------------------------------------------------------

    def read_canvases(self, cvs, dev):
        """The canvases' own pixels; for an unreadable (tainted) canvas, a screenshot crop."""
        b, k = self.b, THRESHOLDS["tiny_scale"]
        got = b.eval(JS_CANVAS_READ % (json.dumps([c["index"] for c in cvs]), THRESHOLDS["canvas_sample_width"]))
        shot, out = None, []
        for cv, g in zip(cvs, got):
            if g and g[0]:
                out.append(Image(g[0], g[1], base64.b64decode(g[2]), 4))
                continue
            shot = shot or b.tiny(dev)
            cv["source"] = "screenshot (canvas unreadable)"
            out.append(shot.crop(cv["x0"] * k, cv["y0"] * k, cv["x1"] * k, cv["y1"] * k))
        return out

    def check_pointer(self):
        """Each visible canvas: idle reads, then the pointer circling one spot and another, then
        (when that did not answer) sweeps across it in alternating directions with idle controls.
        Every wait and every path is in page time, so a loaded machine sees the same pointer as a
        fast one; a slow page gets one retry with longer holds, and stays inconclusive when it is
        still too slow to tell."""
        b, dev, t = self.b, DESKTOP, THRESHOLDS
        count, cv = b.eval(JS_CANVAS)
        if cv and cv["area"] < 0.1 * dev["width"] * dev["height"]:
            b.scroll_to(max(0, cv["docTop"] - 100))
            b.wait_frames(t["settle_min_frames"], 600)
        cvs = b.eval(JS_CANVAS_LIST)
        fix = ('add a pointer-reactive background: <canvas data-el-field="flock"> (or glyphs, threads, drift) '
               'behind the hero; the engine listens to pointer moves on window')
        threshold = ("on some canvas: the change near the pointer (or overall) >= %.1f levels and >= %.1fx what the "
                     "canvas does alone in the same page time, or its ink goes where the pointer goes (both legs > "
                     "%.2f, mean >= %.2f), or the ink near each of four alternating sweeps moves their way (mean >= "
                     "%.0f %% of the width and >= %.0fx the idle shift) or goes elsewhere while the ink far from them "
                     "stays (>= %.2f and >= %.0fx idle, every sweep)" % (
                         t["pointer_min_level"], t["pointer_vs_idle_ratio"], t["pointer_min_leg"],
                         t["pointer_min_gather"], t["pointer_min_shift"] * 100, t["pointer_shift_vs_idle"],
                         t["pointer_min_disrupt"], t["pointer_shift_vs_idle"]))
        if not cvs:
            self.add("live.pointer", "fail", "no visible canvas (%d on the page): nothing to answer the pointer" % count,
                     measured={"canvases": count}, threshold=threshold, fix=fix)
            return
        attempts = [self.pointer_attempt(cvs, 1.0)]
        if not attempts[-1]["ok"] and not attempts[-1]["stepped"] and (
                attempts[-1]["fps"] < t["pointer_retry_below_fps"] or attempts[-1]["degraded"]):
            self.log("desktop: pointer again, longer holds (%.0f fps)" % attempts[-1]["fps"])
            attempts.append(self.pointer_attempt(cvs, 1.5))
        att = max(attempts, key=lambda a: (a["ok"], len(a["results"])))
        results, fps = att["results"], min(a["fps"] for a in attempts)
        if not results:
            self.add("live.pointer", "fail", "the visible canvases could not be read", measured={"canvases": count},
                     threshold=threshold, fix=fix)
            return
        score = lambda r: max(r["pointer"]["local"], r["pointer"]["global"], r["gather"]["gather"] * 10,
                              (r["sweep"] or {}).get("mean", 0) * 50, min((r["sweep"] or {}).get("disrupt") or [0]) * 10)
        best = max(results, key=lambda r: (r["ok"], score(r)))
        p, i, g, s = best["pointer"], best["idle"], best["gather"], best["sweep"]
        how = [w for w, ok in (("its marks change near the pointer", best["local_ok"]),
                               ("the whole canvas changes", best["global_ok"]),
                               ("its marks go where the pointer goes", g["ok"]),
                               ("its marks move with a sweeping pointer", bool(s and s["ok"]))) if ok]
        mode = ("the engine's fields stepped at 60 Hz, " if att["stepped"] else "real mouse events, ")
        summary = ("%s (%s): with the pointer, %.1f levels more change near it than far (alone: %.1f), %.1f overall "
                   "(alone: %.1f), share of ink that went where the pointer went %.2f (legs %s)%s%s" % (
                       best["canvas"], mode.rstrip(", "), p["local"], i["local"], p["global"], i["global"], g["gather"],
                       " and ".join("%.2f" % v for v in g["legs"]),
                       ", sweeps moved the ink near their line by %s of the width (alone: up to %.3f) and moved it "
                       "away by %s more than far from it (alone: up to %.2f)" % (
                           " ".join("%.3f" % v for v in s["shifts"]), max([abs(v) for v in s["idle"]] or [0]),
                           " ".join("%.2f" % v for v in s["disrupt"]), max([abs(v) for v in s["disrupt_idle"]] or [0]))
                       if s else "",
                       "; answers: " + ", ".join(how) if how else ""))
        if best["ok"]:
            status = "pass"
        else:
            dead = p["global"] < 0.3 and i["global"] < 0.3 and abs(g["gather"]) < 0.02 and (
                not s or max([abs(v) for v in s["shifts"] + s["disrupt"]] or [0]) < 0.005)
            # the machine was too slow to tell: very few frames, a path that hit its wall-clock cap,
            # or a page that lowered its own quality because of the slow frames (the engine's fields
            # drop to a third of their marks), with only a faint or noisy answer left to measure
            degraded = any(a["degraded"] for a in attempts)
            too_slow = not att["stepped"] and (
                fps < t["pointer_judge_min_fps"] or any(a["slow"] for a in attempts)
                or degraded and (bool(s and s["consistent"]) or i["global"] >= t["pointer_min_level"]))
            status = INCONCLUSIVE if too_slow and not dead else "fail"
            if i["global"] >= t["pointer_min_level"]:
                fix = ("the canvas moves by itself but the pointer does not change where things go: make the marks "
                       "gather at, flee from, follow or light up near the pointer (flock follow, glyphs lane, threads "
                       "pull, drift wind)")
            else:
                fix = ("the canvas barely answers the pointer: use a pointer-reactive field (flock, glyphs, threads, "
                       "drift); stream, nebula and light are ambient layers and do not answer the pointer")
            if status == INCONCLUSIVE:
                summary = ("inconclusive, re-run: the page ran at %.0f fps%s, too slow to tell whether the canvas "
                           "answers the pointer (%s)" % (fps, ", and lowered its own quality" if degraded else "", summary))
                fix = "re-run the check on a less loaded machine; if it fails there: " + fix
        self.add("live.pointer", status, summary,
                 measured={"best": best, "canvases": len(results), "all": results if len(results) > 1 else None,
                           "page_fps": round(fps, 1), "attempts": [dict((k, v) for k, v in a.items() if k != "results")
                                                                   for a in attempts]},
                 threshold=threshold, fix=fix)

    def pointer_attempt(self, cvs, scale):
        """One measurement of every canvas in cvs, with holds of pointer_hold_s x scale page seconds.
        When the largest canvas is one of the engine's fields, every field is stepped by hand at
        60 Hz (deterministic); otherwise real mouse events follow the page's own clock."""
        b, dev, t = self.b, DESKTOP, THRESHOLDS
        hold = t["pointer_hold_s"] * scale
        read = lambda: self.read_canvases(cvs, dev)
        b.pointer_leave()
        t0, f0 = time.time(), b.sim_now()[1]
        drv = FieldDriver(b) if b.eval(JS_FIELD_DRIVE % cvs[0]["index"]) else RealDriver(b)
        try:
            paths = [drv.path(0.5)]
            idle = [read()]
            for _ in range(2):
                paths.append(drv.path(hold))
                idle.append(read())
            cv = cvs[0]
            w, h = cv["x1"] - cv["x0"], cv["y1"] - cv["y0"]
            spots = [(cv["x0"] + 0.3 * w, cv["y0"] + 0.5 * h), (cv["x0"] + 0.7 * w, cv["y0"] + 0.5 * h)]
            paths.append(drv.path(hold, ("circle", spots[0][0], spots[0][1], 30)))
            at_a = read()
            paths.append(drv.path(hold, ("circle", spots[1][0], spots[1][1], 30)))
            at_b = read()
            drv.leave()
            results = []
            for j, c in enumerate(cvs):
                if at_a[j] is None or at_b[j] is None or any(f[j] is None for f in idle):
                    continue
                sx = at_a[j].width / float(c["x1"] - c["x0"])
                centres = [((x - c["x0"]) * sx, (y - c["y0"]) * sx) for x, y in spots]
                radius = max(120.0, t["pointer_near_radius"] * min(c["x1"] - c["x0"], c["y1"] - c["y0"])) * sx
                r = pointer_response([(idle[0][j], idle[1][j]), (idle[1][j], idle[2][j])], (at_a[j], at_b[j]),
                                     centres, radius)
                r["gather"] = pointer_gather(at_a[j], at_b[j], centres, radius)
                r["ok"] = r["ok"] or r["gather"]["ok"]
                r["sweep"] = None
                r["canvas"] = "canvas%s (%dx%d px visible)%s" % (c["id"], c["x1"] - c["x0"], c["y1"] - c["y0"],
                                                                 ", " + c["source"] if c.get("source") else "")
                results.append((j, r))
            if results and not any(r["ok"] for _, r in results):
                self.pointer_sweeps(cvs, results, paths, read, drv)
        finally:
            drv.end()
        f1 = b.sim_now()[1]
        real = max(0.001, time.time() - t0)
        return {"ok": any(r["ok"] for _, r in results), "results": [r for _, r in results],
                "fps": (f1 - f0) / real, "hold_s": round(hold, 2), "scale": scale,
                "stepped": drv.deterministic, "slow": any(p["slow"] for p in paths), "real_s": round(real, 1),
                "degraded": False if drv.deterministic else bool(b.eval(JS_DEGRADED))}

    def pointer_sweeps(self, cvs, results, paths, read, drv):
        """Four sweeps across the largest canvas (right, left, right, left, on three rows), each
        after an idle control over the same page time and band, the pointer out of the window."""
        t = THRESHOLDS
        cv = cvs[0]
        w, h = cv["x1"] - cv["x0"], cv["y1"] - cv["y0"]
        legs = ((0.5, 1), (0.5, -1), (0.3, 1), (0.7, -1))
        span = t["pointer_sweep_s"] + t["pointer_sweep_rest_s"]
        idle_frames = [read()]
        for _ in legs:
            paths.append(drv.path(span))
            idle_frames.append(read())
        sweep_frames = []
        for y_frac, d in legs:
            xa, xb, y = cv["x0"] + (0.5 - 0.35 * d) * w, cv["x0"] + (0.5 + 0.35 * d) * w, cv["y0"] + y_frac * h
            paths.append(drv.path(0.3, ("at", xa, y)))  # enter at the start and rest
            before = read()
            paths.append(drv.path(t["pointer_sweep_s"], ("line", xa, y, xb, y)))
            paths.append(drv.path(t["pointer_sweep_rest_s"], ("at", xb, y)))
            sweep_frames.append((before, read()))
            drv.leave()
            paths.append(drv.path(t["pointer_sweep_calm_s"]))  # what one sweep set moving calms down before the next
        for j, r in results:
            if any(f[j] is None for f in idle_frames) or any(a[j] is None or z[j] is None for a, z in sweep_frames):
                continue
            idle_legs = [(idle_frames[k][j], idle_frames[k + 1][j], y, d) for k, (y, d) in enumerate(legs)]
            sweep_legs = [(a[j], z[j], y, d) for (a, z), (y, d) in zip(sweep_frames, legs)]
            r["sweep"] = pointer_sweep(idle_legs, sweep_legs)
            r["ok"] = r["ok"] or r["sweep"]["ok"]

    # scroll story -----------------------------------------------------------

    def scroll_story(self):
        b, dev, t = self.b, DESKTOP, THRESHOLDS
        b.scroll_to(0)
        b.wait_frames(t["settle_min_frames"], 500)
        names = b.eval(JS_CANDIDATES)
        height = page_height(b)
        # stops on whole tiny pixels, so plain scrolling lines up exactly in the in-place test
        unit = int(round(1 / t["tiny_scale"]))
        step_vp = (int(dev["height"] * t["film_step_viewports"]) // unit * unit) / float(dev["height"])
        stops = scroll_stops(height, dev["height"], step_vp, t["film_max_frames"])
        ys, samples, frames, slow_stops = [], [], [], 0
        for i, y in enumerate(stops):
            b.scroll_to(y)
            # as much page life after each scroll on a loaded machine as on a fast one
            slow_stops += b.wait_frames(t["settle_min_frames"], t["film_settle_ms"])[2]
            real, rects = b.eval(JS_SAMPLE % i)
            frames.append(b.tiny(dev))
            ys.append(real)
            samples.append(rects)
            self.log("desktop: scroll %d/%d" % (i + 1, len(stops)))
        self.check_states(frames, ys, height, slow_stops)
        spans = held_spans(ys, samples, dev["height"])[:3] if names else []
        axes = axis_candidates(ys, samples, dev["width"], dev["height"], names) if names else []
        self.revisit(ys, spans)
        inner = lambda c, idxs: b.eval(JS_INNER % (c, json.dumps(idxs)))
        pin = find_pinned(ys, spans, dev["height"], names, inner) if spans else {"span_px": 0}
        self.report_pinned(pin, slow_stops)
        need = t["axis_min_shift_viewports"] * dev["width"]
        measures = {}
        for cand in axes:
            if cand["shift_px"] < need:
                continue
            measures[cand["c"]] = self.axis_measures(ys, cand)
            if judge_axis([cand], ys, measures, dev["width"])["ok"]:
                break  # the largest scroll-driven strip is found; smaller ones cannot change the verdict
        axis = judge_axis(axes, ys, measures, dev["width"])
        self.report_axis(axis)

    def settle_on(self, c):
        """Wait until candidate c stops moving (identical over consecutive frames)."""
        t = THRESHOLDS
        rect, settled, frames, ms, slow = self.b.eval(
            JS_SETTLE % (c, t["settle_every_frames"], t["settle_min_frames"], t["settle_max_frames"],
                         int(t["settle_max_s"] * 1000)), await_promise=True, timeout=t["settle_max_s"] + 30)
        return rect, settled, slow

    def axis_measures(self, ys, cand):
        """For two stops inside the candidate's movement: its settled left edge, the same after a
        hold with the scroll still, and after a trip to the previous stop and back."""
        b, t, c = self.b, THRESHOLDS, cand["c"]
        out = []
        for i in sorted(revisit_indices(cand), reverse=True):
            b.scroll_to(ys[i])
            ra, settled_a, slow_a = self.settle_on(c)
            b.wait_frames(t["axis_hold_frames"], int(t["axis_hold_s"] * 1000))
            rb = b.eval("(() => { const r = window.__elevateCheck.cands[%d].getBoundingClientRect(); "
                        "return [Math.round(r.top), Math.round(r.left)]; })()" % c)
            b.scroll_to(ys[max(0, i - 1)])
            self.settle_on(c)
            b.scroll_to(ys[i])
            rc, settled_c, slow_c = self.settle_on(c)
            out.append({"i": i, "a": ra[1], "b": rb[1], "c": rc[1], "settled": settled_a and settled_c,
                        "slow": (slow_a and not settled_a) or (slow_c and not settled_c)})
            self.log("desktop: axis y=%d" % ys[i])
        return out

    def revisit(self, ys, spans):
        """Back to the middle of each held span (upwards), settled and then held: elements whose
        look changes while the scroll is still are restless (time-driven) and are left out of the
        pinned test."""
        b, t = self.b, THRESHOLDS
        want = sorted({(i0 + i1) // 2 for _, i0, i1 in spans}, reverse=True)[:6]
        for i in want:
            b.scroll_to(ys[i])
            b.wait_frames(t["settle_min_frames"] * 2, 1500)
            b.eval(JS_REVISIT % 0)
            b.wait_frames(t["axis_hold_frames"], int(t["axis_hold_s"] * 1000))
            b.eval(JS_REVISIT % 1)
            self.log("desktop: revisit y=%d" % ys[i])

    def check_states(self, frames, ys, height, slow_stops=0):
        t = THRESHOLDS
        n_states, labels = count_states([grid_signature(f) for f in frames])
        moves, per_stop = count_transforms(frames, ys, t["tiny_scale"])
        ok = n_states >= t["min_states"] and moves >= t["min_transforms"]
        status = "pass" if ok else (INCONCLUSIVE if slow_stops else "fail")
        self.add("live.states", status,
                 "%s%d distinct visual states over %d scroll stops (page %d px tall); the page changed in place "
                 "(not by plain scrolling) at %d stops" % (
                     "inconclusive, re-run (%d stops got fewer than %d frames in %.0f s): " % (
                         slow_stops, t["settle_min_frames"], t["settle_max_s"]) if status == INCONCLUSIVE else "",
                     n_states, len(ys), height, moves),
                 measured={"states": n_states, "stops": len(ys), "labels": labels, "in_place_changes": moves,
                           "unexplained_by_scroll": per_stop, "slow_stops": slow_stops},
                 threshold=">= %d states (coarse colour layout distance >= %.0f) and >= %d stops changed in place "
                           "(>= %.0f %% of the overlap differs from the scrolled previous frame)" % (
                     t["min_states"], t["state_distance"], t["min_transforms"], t["unexplained_change"] * 100),
                 fix="make the page transform along the scroll: theme morphs (data-el-theme), a flood, pinned "
                     "scenes with different worlds; differently coloured static sections are only scrolling")

    def report_pinned(self, pin, slow_stops=0):
        t = THRESHOLDS
        if pin.get("ok"):
            summary = "%s held its position for %.1f viewports (y %d to %d) through %d states of its own content" % (
                pin["element"], pin["span_viewports"], pin["from_y"], pin["to_y"], pin["inner_states"])
        elif pin.get("element"):
            summary = ("longest hold: %s for %.1f viewports, but its own content has %d state(s) (what shows "
                       "through a transparent stage does not count)" % (pin["element"], pin["span_viewports"], pin["inner_states"]))
        else:
            summary = "no large element held its viewport position while the page scrolled"
        status = "pass" if pin.get("ok") else (INCONCLUSIVE if slow_stops else "fail")
        if status == INCONCLUSIVE:
            summary = "inconclusive, re-run (%d scroll stops were too slow to settle): %s" % (slow_stops, summary)
        self.add("live.pinned", status, summary, measured=pin,
                 threshold=">= %.1f viewport held, >= %d distinct states of the stage's own content "
                           "(time-driven elements excluded)" % (t["pin_min_viewports"], t["pin_inner_states"]),
                 fix='add a pinned scene: <section data-el-scene data-el-length="3"> whose sticky stage changes '
                     'with --p (data-el-anim or data-el-steps)')

    def report_axis(self, axis):
        t = THRESHOLDS
        if axis.get("element"):
            summary = "%s moved %d px sideways (%.1f viewports) while the page scrolled, %.2f px per scrolled px" % (
                axis["element"], axis["shift_px"], axis["shift_viewports"], axis["ratio"])
            bad = [r for r in axis.get("revisits", []) if not r["ok"] and not r.get("undecided")]
            if not axis["ok"] and bad:
                r = bad[0]
                if not r["settled"]:
                    summary += "; but not driven by the scroll: at y=%d it never came to rest with the scroll still" % r["y"]
                else:
                    summary += ("; but not driven by the scroll: at y=%d it moved %d px while the scroll was still, and "
                                "after a trip up and back it came to rest %d px away" % (r["y"], r["still_px"], r["repeat_px"]))
        else:
            summary = "no element moved sideways while the page scrolled"
        status = "pass" if axis["ok"] else (INCONCLUSIVE if axis.get("inconclusive") else "fail")
        if status == INCONCLUSIVE:
            summary = ("inconclusive, re-run: the machine was too slow for the strip to settle within %.0f s (%s)"
                       % (t["settle_max_s"], summary))
        self.add("live.axis", status, summary, measured=axis,
                 threshold=">= %.1f viewport width of horizontal movement that, once settled, stays put while the "
                           "scroll is still and comes back to the same place at the same scroll position"
                           % t["axis_min_shift_viewports"],
                 fix='add an axis change: <section data-el-scene="horizontal"> with a .el-track of .el-panel elements '
                     '(a timer carousel or a marquee is not one)')

    def quick_pass(self, dev):
        b = self.b
        for y in scroll_stops(page_height(b), dev["height"], 1.0, 40):
            b.scroll_to(y)
            b.settle(150)

    def hit_walk(self, dev, covered):
        b, n = self.b, 0
        for y in scroll_stops(page_height(b), dev["height"], 0.75, 14):
            got = b.scroll_to(y)
            b.settle(250)
            m = b.eval(JS_HITS)
            n += m["targets"]
            for tag, text, over in m["covered"]:
                covered.setdefault((dev["name"], tag, text, over), int(got or y))
        return n

    def check_hits(self):
        """Links and buttons a mouse can reach: the first screen and samples along the scroll, on
        desktop (the page desktop() left open) and on a phone."""
        b, covered = self.b, {}
        b.scroll_to(0)
        b.settle(400)
        n = self.hit_walk(DESKTOP, covered)
        self.log("hit: phone")
        open_page(b, self.target, PHONE)
        b.wait_load(10)
        fonts_ready(b)
        b.settle(1000)
        n += self.hit_walk(PHONE, covered)
        details = ["%s at scroll %d: %s %r lies under %s" % (d, y, tag, text, over)
                   for (d, tag, text, over), y in sorted(covered.items(), key=lambda kv: (kv[0][0], kv[1]))]
        self.add("live.hit", "fail" if details else "pass",
                 ("%d link(s) or button(s) covered by another element; first: %s" % (len(details), details[0]))
                 if details else "%d visible links and buttons sampled along the scroll, each on top at its centre" % n,
                 measured={"targets": n, "covered": len(details)},
                 threshold="every visible link and button is the top element at its own centre "
                           "(a fixed or sticky bar under 25 %% of the screen height is exempt)",
                 fix="give the covering element pointer-events: none (decorative or display-only layers), or "
                     "visibility: hidden while it is at opacity 0, or lower its z-index under the control",
                 details=details)

    def check_pacing(self):
        b = self.b
        b.scroll_to(0)
        b.settle(400)
        times, dist = b.eval(JS_PACING % THRESHOLDS["scripted_scroll_ms"], await_promise=True, timeout=60)
        st = pacing_stats(times)
        st["scrolled_px"] = int(dist)
        ok = st["median_fps"] >= THRESHOLDS["fps_min_median"] and st["long_share"] <= THRESHOLDS["long_frame_max_share"]
        status = "pass" if ok else ("fail" if self.strict_fps else "warn")
        self.add("live.pacing", status,
                 "scripted scroll of %d px: median %.0f fps, p95 frame %.0f ms, %.0f %% frames over %d ms" % (
                     dist, st["median_fps"], st["p95_ms"], st["long_share"] * 100, THRESHOLDS["long_frame_ms"]),
                 measured=st, threshold="median >= %d fps and <= %.0f %% long frames (warning only, --strict-fps fails)" % (
                     THRESHOLDS["fps_min_median"], THRESHOLDS["long_frame_max_share"] * 100),
                 fix="per frame write only transform/opacity/custom properties, read rects once per frame, "
                     "lower field counts, cap the canvas DPR at 2 (headless software rendering is slow: confirm on a real machine)")

    def check_gpu(self):
        b, t = self.b, THRESHOLDS
        self.log("desktop: gpu layer walk")
        b.scroll_to(0)
        b.settle(300)
        m = b.eval(JS_GPU % (t["gpu_step_viewports"], t["gpu_max_steps"], t["gpu_effect_viewports"],
                             t["gpu_layer_viewports"], t["gpu_churn_mask_share"]), await_promise=True, timeout=300)
        eff, big = m["effects"], ["%s spans %.1f screens" % (n, v) for n, v in m["big"]]
        churn = ["%s changed on %d consecutive steps (%s)" % (n, k, ex) for n, k, ex in m["churn"]
                 if k >= t["gpu_churn_steps"]]
        why = "flicker on real graphics cards that software rendering (and so every other check) never shows"
        self.add("live.gpu-effects", "fail" if eff else "pass",
                 ("%d element(s) with a mask, blend or backdrop filter that moves or is huge; first: %s" % (len(eff), eff[0]))
                 if eff else "no mask, mix-blend-mode or backdrop-filter on a moving or oversized element (%d steps)" % m["steps"],
                 measured=len(eff), threshold="0 on an element of %.1f %% of the screen or more that is moved by the engine or will-change, "
                 "holds one, or is over %g screens" % (t["gpu_churn_mask_share"] * 100, t["gpu_effect_viewports"]),
                 fix="bake the mask into a pre-coloured picture (one per theme), drop the blend or use a plain "
                     "semi-transparent layer; " + why + " (playbook/05-craft.md rule C5)", details=eff[:20])
        # a warning: a large plain layer is tiled and mostly holds; with a mask or filter on it, it fails above
        self.add("live.gpu-layer-size", "warn" if big else "pass",
                 ("%d engine-moved element(s) span over %g screens; first: %s" % (len(big), t["gpu_layer_viewports"], big[0]))
                 if big else "every engine-moved element, children included, spans at most %g screens" % t["gpu_layer_viewports"],
                 measured=len(big), threshold="<= %g screens wide and tall" % t["gpu_layer_viewports"],
                 fix="split the layer into pieces that move together (each its own data-el-anim), or shorten it to what "
                     "the motion shows; " + why + " (playbook/05-craft.md rule C5)", details=big[:20])
        self.add("live.filter-churn", "fail" if churn else "pass",
                 ("%d element(s) change filter or mask while scrolling; first: %s" % (len(churn), churn[0]))
                 if churn else "no filter or mask value changes on %d consecutive scroll steps" % t["gpu_churn_steps"],
                 measured=len(churn), threshold="< %d consecutive steps of a tenth of a screen (a filter at any size, a mask on %.1f %% of the screen or more)"
                 % (t["gpu_churn_steps"], t["gpu_churn_mask_share"] * 100),
                 fix="animate opacity instead: a fixed-filter copy under the plain one, crossfaded (data-el-anim blur, "
                     "brightness and saturate change the filter on every frame); " + why + " (playbook/05-craft.md rule C5)",
                 details=churn[:20])
        self.check_gpu_memory(why)

    def check_gpu_memory(self, why):
        """Chrome's own layer tree on a 2x screen of 1920 by 1080, walked a quarter screen at a time:
        the texture memory one scroll position needs (live.gpu-memory)."""
        b, t, dev = self.b, THRESHOLDS, RETINA
        self.log("gpu: texture memory at 2x")
        open_page(b, self.target, dev)
        b.wait_load(15)
        fonts_ready(b)
        b.settle(1500)
        m = gpu_memory_walk(b, dev, t["gpu_mem_step_viewports"], t["gpu_mem_max_steps"])
        mb = m["peak_mb"]
        status = "fail" if mb > t["gpu_mem_fail_mb"] else "warn" if mb > t["gpu_mem_warn_mb"] else "pass"
        top = ", ".join("%s %.0f MB" % kv for kv in m["top"])
        self.add("live.gpu-memory", status,
                 "about %.0f MB of GPU texture at scroll %d px (%.2f screens) on a %dx%d window at %gx; largest: %s"
                 % (mb, m["peak_y"], m["peak_viewports"], dev["width"], dev["height"], dev["scale"], top),
                 measured={"peak_mb": mb, "scroll_y": m["peak_y"], "largest": m["top"], "steps": m["steps"]},
                 threshold="<= %d MB (over %d MB warns): the layers drawn at one scroll position, each tiled at its "
                           "on-screen size at 2x, a canvas or raster image at its own pixel size"
                           % (t["gpu_mem_fail_mb"], t["gpu_mem_warn_mb"]),
                 fix="draw big moving art into a canvas of small fixed pixel size (the GPU only scales it), keep "
                     "layers no larger than the motion shows, never animate scale on content Chrome must "
                     "re-raster; over budget Chrome evicts tiles and whole layers vanish for a few frames, "
                     + why + " (playbook/05-craft.md rule C5)",
                 details=m["top"])
        if any(self.want(g) for g in ("hit",)):
            open_page(b, self.target, DESKTOP)
            b.wait_load(10)
            fonts_ready(b)
            b.sim_clock()
            b.settle(1000)

    # reduced motion ---------------------------------------------------------

    def reduced(self):
        b, dev = self.b, DESKTOP
        self.log("reduced motion: loading")
        open_page(b, self.target, dev, reduced=True)
        b.wait_load(10)
        fonts_ready(b)
        b.settle(1500)
        self.quick_pass(dev)
        b.scroll_to(0)
        b.settle(500)
        vis, total = b.eval(JS_VISIBLE_TEXT)
        moves = []
        for where in (0, 0.5):
            y = int(max(0, page_height(b) - dev["height"]) * where)
            b.scroll_to(y)
            b.settle(500)
            count, cv = b.eval(JS_CANVAS)
            f0 = b.tiny(dev)
            b.wait_frames(THRESHOLDS["settle_min_frames"], 1000)  # a second, and enough frames for anything to move
            f1 = b.tiny(dev)
            canvas_change = None
            if cv and cv["area"] > 0:
                box = [v * THRESHOLDS["tiny_scale"] for v in (cv["x0"], cv["y0"], cv["x1"], cv["y1"])]
                canvas_change = round(changed_fraction(f0.crop(*box), f1.crop(*box)), 4)
            moves.append({"y": y, "change": round(changed_fraction(f0, f1), 4), "canvas_change": canvas_change})
        worst = max(m["change"] for m in moves)
        ok_still = worst <= THRESHOLDS["reduced_max_change"]
        self.add("live.reduced-still", "pass" if ok_still else "fail",
                 "with prefers-reduced-motion: reduce, %.2f %% of the viewport changed between two frames 1 s apart "
                 "(worst of top and middle; canvas: %s)" % (
                     worst * 100, ", ".join("%s" % m["canvas_change"] for m in moves)),
                 measured=moves, threshold="<= %.1f %% changed, canvas static" % (THRESHOLDS["reduced_max_change"] * 100),
                 fix="under prefers-reduced-motion stop every loop: CSS animations to 'none', canvas drawn once, "
                     "no scrub (Elevate.env.reduced in JS, @media (prefers-reduced-motion: reduce) in CSS)")
        base = self.text_js[0] if self.text_js else total
        ratio = vis / float(base) if base else 1.0
        self.add("live.reduced-content", "pass" if ratio >= THRESHOLDS["reduced_text_ratio"] else "fail",
                 "%d of %d visible text characters (with motion, after scrolling: %d), ratio %.2f" % (vis, total, base, ratio),
                 measured={"visible": vis, "total": total, "with_motion": base, "ratio": round(ratio, 3)},
                 threshold=">= %.0f %% of the text visible with motion" % (THRESHOLDS["reduced_text_ratio"] * 100),
                 fix="under reduced motion show final states at once: reveals visible (opacity 1, no transform), "
                     "never content waiting for an animation")

    # phone ------------------------------------------------------------------

    def phone(self):
        b, dev = self.b, PHONE
        self.log("phone: loading")
        open_page(b, self.target, dev)
        b.wait_load(10)
        fonts_ready(b)
        b.settle(1500)
        self.quick_pass(dev)
        b.scroll_to(0)
        b.settle(500)
        m = b.eval(JS_PHONE % (THRESHOLDS["overflow_tolerance_px"], THRESHOLDS["tap_min_px"]))
        over = m["overflowPx"] > THRESHOLDS["overflow_tolerance_px"] or m["sideways"] > 0
        culprits = ["%s sticks out %d px" % (n, px) for n, px in m["wide"]]
        self.add("live.phone-overflow", "fail" if over else "pass",
                 ("page is %d px wider than the %d px screen%s" % (m["overflowPx"], m["vw"],
                  "; widest: " + culprits[0] if culprits else "")) if over else
                 "no horizontal page overflow at %d px" % m["vw"],
                 measured={"overflow_px": m["overflowPx"], "scroll_x_possible": m["sideways"], "elements": culprits},
                 threshold="page width <= screen width + %d px" % THRESHOLDS["overflow_tolerance_px"],
                 fix="constrain the culprit: max-width: 100%, fluid widths (clamp, %, vw), "
                     "and put wide strips in an overflow-x: auto container",
                 details=culprits)
        smalls = ["%s %dx%d %r" % tuple(s) for s in m["small"]]
        self.add("live.phone-taps", "fail" if m["smallCount"] else "pass",
                 ("%d of %d tap targets smaller than %d px; first: %s" % (m["smallCount"], m["taps"], THRESHOLDS["tap_min_px"], smalls[0]))
                 if m["smallCount"] else "%d tap targets, all at least %d px" % (m["taps"], THRESHOLDS["tap_min_px"]),
                 measured={"small": m["smallCount"], "targets": m["taps"]},
                 threshold=">= %dx%d px (inline text links exempt)" % (THRESHOLDS["tap_min_px"], THRESHOLDS["tap_min_px"]),
                 fix="give buttons and links a min-height and min-width of at least %dpx (padding, not font size)"
                     % THRESHOLDS["tap_min_px"],
                 details=smalls)
        clips = ["%s %r %s" % tuple(c) for c in m["clipped"]]
        self.add("live.phone-text", "fail" if m["clippedCount"] else "pass",
                 ("%d text elements clipped; first: %s" % (m["clippedCount"], clips[0])) if m["clippedCount"]
                 else "no clipped text at %d px" % m["vw"],
                 measured={"clipped": m["clippedCount"]}, threshold="0 clipped text elements",
                 fix="let text wrap: remove white-space: nowrap and fixed widths, size headlines with clamp() "
                     "and overflow-wrap: anywhere for long words",
                 details=clips)

    # craft: text and the horizontal strip, read along the whole scroll ---------

    def text_walk(self, dev):
        """Every half viewport, inside pins too: what text is on screen and how it reads."""
        b, t = self.b, THRESHOLDS
        open_page(b, self.target, dev)
        b.wait_load(10)
        fonts_ready(b)
        b.settle(1500)
        stops = scroll_stops(page_height(b), dev["height"], t["craft_step_viewports"], t["film_max_frames"])
        best, hits, edge = {}, [], {}
        for i, y in enumerate(stops):
            b.scroll_to(y)
            b.wait_frames(20, 400)
            m = b.eval(JS_TEXT_AUDIT % (i, t["text_opaque"], t["text_collision_share"]))
            for item in m["items"]:
                key = item[0]
                if key not in best or item[6] > best[key][6]:
                    best[key] = item
            for h in m["hits"]:
                hits.append("y %d: %s %r over %s %r" % (m["y"], h[0], h[1], h[2], h[3]))
            for key, name, text, whole in m["edge"]:
                was = edge.get(key)
                if was is None:
                    edge[key] = [whole, "y %d: %s %r" % (m["y"], name, text)]
                elif whole:
                    was[0] = 1

            self.log("%s: text %d/%d" % (dev["name"], i + 1, len(stops)))
        # A panel sliding in is cut by the edge for a moment; text that is never seen whole is cut for good.
        return best, hits, [v[1] + " is cut by the screen edge at every scroll position" for v in edge.values() if not v[0]]

    def craft(self):
        t = THRESHOLDS
        small_fail, small_warn, faint = [], [], []
        collide, cut = {}, {}
        for dev in (DESKTOP, PHONE):
            best, hits, edge = self.text_walk(dev)
            if dev is DESKTOP:
                strips = self.b.eval(JS_STRIP)
            for _, name, text, n, size, bold, contrast in best.values():
                where = "%s %s %r" % (dev["name"], name, text)
                if n >= t["body_text_chars"]:
                    if size < t["body_text_fail_px"]:
                        small_fail.append("%s at %g px" % (where, size))
                    elif size < t["body_text_min_px"]:
                        small_warn.append("%s at %g px" % (where, size))
                large = size >= t["large_text_px"] or (bold and size >= 18.66)
                need = t["text_contrast_large"] if large else t["text_contrast_body"]
                # -1: only ever seen over art (an image, svg, canvas), where no colour pair can be judged
                if 0 <= contrast < need - 0.05:  # whole rgb channels round a 4.5:1 pair to 4.47 to 4.53
                    faint.append("%s %.2f:1 at best (needs %.1f:1)" % (where, contrast, need))
            collide[dev["name"]] = hits
            cut[dev["name"]] = edge
        if small_fail or small_warn:
            st = "fail" if small_fail else "warn"
            first = (small_fail or small_warn)[0]
            self.add("live.text-size", st, "%d body text element(s) under %d px; first: %s" % (
                len(small_fail) + len(small_warn), t["body_text_min_px"], first),
                measured=len(small_fail) + len(small_warn),
                threshold="body copy (%d characters or more) >= %d px; under %d px fails" % (
                    t["body_text_chars"], t["body_text_min_px"], t["body_text_fail_px"]),
                fix="body at 1.0625rem (17 px), never under 1rem (playbook/05-craft.md rule C1); cut copy before "
                    "shrinking type", details=(small_fail + small_warn)[:20])
        else:
            self.add("live.text-size", "pass", "all body copy at %d px or more, desktop and phone" % t["body_text_min_px"],
                     measured=0, threshold=">= %d px" % t["body_text_min_px"])
        self.add("live.text-contrast", "fail" if faint else "pass",
                 ("%d text element(s) never reach their contrast; first: %s" % (len(faint), faint[0])) if faint
                 else "every text element reaches %.1f:1 (large text %.1f:1) at some scroll position, opacity included"
                 % (t["text_contrast_body"], t["text_contrast_large"]),
                 measured=len(faint), threshold=">= %.1f:1 body, >= %.1f:1 at %d px and more, with opacity, at its best moment"
                 % (t["text_contrast_body"], t["text_contrast_large"], t["large_text_px"]),
                 fix="secondary text uses --el-muted at full opacity, never opacity on text; text over a field or "
                     "art gets a ground (playbook/05-craft.md rule C2)", details=faint[:20])
        allhits = ["%s %s" % (d, h) for d in collide for h in collide[d]]
        self.add("live.text-collision", "fail" if allhits else "pass",
                 ("%d overprint(s) of two visible text boxes; first: %s" % (len(allhits), allhits[0])) if allhits
                 else "no two visible text boxes overprint, desktop and phone, inside pins and overlaps",
                 measured=len(allhits), threshold="0 pairs of text boxes at %.0f %% opacity overlapping on %.0f %% of the smaller"
                 % (t["text_opaque"] * 100, t["text_collision_share"] * 100),
                 fix="the outgoing text wipes out (data-el-wipe) before the incoming text arrives, or the two sit "
                     "in different parts of the stage (playbook/03-scenes.md rule 2)", details=allhits[:20])
        alledge = ["%s %s" % (d, e) for d in cut for e in cut[d]]
        self.add("live.text-edge", "fail" if alledge else "pass",
                 ("%d text element(s) never seen whole; first: %s" % (len(alledge), alledge[0]))
                 if alledge else "every text element is seen whole at some scroll position",
                 measured=len(alledge), threshold="0 (text inside a native swipe strip is exempt)",
                 fix="a panel's text fits inside the screen at the moment it is read: narrower panels on the phone "
                     "(--el-panel-w), or let the text wrap", details=alledge[:20])
        self.report_strip(strips)

    def report_strip(self, strips):
        t = THRESHOLDS
        if not strips:
            self.add("live.strip-cards", "pass", "no horizontal track (.el-track) on the page", measured=0,
                     threshold="n/a")
            return
        notes, status = [], "pass"
        for k, st in enumerate(strips):
            if st["panels"] < t["strip_min_panels"]:
                notes.append("track %d: %d content panel(s)" % (k + 1, st["panels"]))
                continue
            ws = [w for w in st["widths"] if w > 0] or [1]
            equal = max(ws) / float(min(ws)) <= t["strip_equal_width"]
            same = len(set(st["sigs"])) == 1
            if equal and same:
                status = "fail"
                notes.append("track %d: %d panels of one width (%d px) and one anatomy: a card row moving sideways"
                             % (k + 1, st["panels"], ws[0]))
            elif equal or same:
                status = "warn" if status == "pass" else status
                notes.append("track %d: %d panels with %s" % (k + 1, st["panels"],
                                                              "equal widths" if equal else "one anatomy (same markup in every panel)"))
            else:
                notes.append("track %d: %d panels, widths %d to %d px, %d anatomies" % (
                    k + 1, st["panels"], min(ws), max(ws), len(set(st["sigs"]))))
        self.add("live.strip-cards", status, "; ".join(notes),
                 measured=strips, threshold="panels of different widths and different anatomy (equal widths and one "
                 "anatomy fails, one of the two warns)",
                 fix="the horizontal scene is a place travelled through: one continuous ground, panels of 24vw to "
                     "120vw, art at scene scale, a change along the strip (playbook/03-scenes.md rule 3)",
                 details=notes)

    # no JavaScript ----------------------------------------------------------

    def nojs(self):
        b, dev = self.b, DESKTOP
        self.log("no JavaScript: loading")
        open_page(b, self.target, dev, scripts=False)
        b.wait_load(10)
        b.settle(800, frames=False)
        vis, total = b.eval(JS_VISIBLE_TEXT)
        base = self.text_js[0] if self.text_js else total
        ratio = vis / float(base) if base else 1.0
        self.add("live.nojs-content", "pass" if ratio >= THRESHOLDS["nojs_text_ratio"] else "fail",
                 "without JavaScript %d visible text characters, with JavaScript %d, ratio %.2f" % (vis, base, ratio),
                 measured={"visible": vis, "with_js": base, "ratio": round(ratio, 3)},
                 threshold=">= %.0f %% of the JavaScript run" % (THRESHOLDS["nojs_text_ratio"] * 100),
                 fix="hide reveal states only under a class the script adds (html.el-js .x { opacity: 0 }), "
                     "never in plain CSS")
        b.call("Emulation.setScriptExecutionDisabled", value=False)

    # errors -----------------------------------------------------------------

    def errors(self):
        self.b.pump(0.3)
        w = self.watch
        note = " (served with %s)" % STRICT_CSP if self.target.served else ""
        self.add("live.console", "pass" if len(w.console) <= THRESHOLDS["max_console_errors"] else "fail",
                 ("%d console error(s)%s; first: %s" % (len(w.console), note, w.console[0])) if w.console
                 else "no console errors%s" % note,
                 measured=len(w.console), threshold="<= %d" % THRESHOLDS["max_console_errors"],
                 fix="fix the first error; 'Refused to apply inline style' or 'Refused to execute inline script' "
                     "means a CSP violation: move it to an external file or set it through el.style.setProperty",
                 details=w.console[:20])
        self.add("live.failed-requests", "pass" if len(w.failed) <= THRESHOLDS["max_failed_requests"] else "fail",
                 ("%d failed request(s); first: %s" % (len(w.failed), w.failed[0])) if w.failed else "no failed requests",
                 measured=len(w.failed), threshold="<= %d" % THRESHOLDS["max_failed_requests"],
                 fix="fix the path or add the missing file (paths are case sensitive on servers)%s" % (
                     "; the server's root is %s, so a path above it cannot load: pass --root" % self.target.root
                     if self.target.served else ""),
                 details=w.failed[:20])
        self.add("live.external-requests", "pass" if len(w.external) <= THRESHOLDS["max_external_requests"] else "fail",
                 ("%d request(s) to other hosts; first: %s" % (len(w.external), w.external[0])) if w.external
                 else "no external requests",
                 measured=len(w.external), threshold="%d" % THRESHOLDS["max_external_requests"],
                 fix="download the resource into the site folder and load it relatively",
                 details=w.external[:20])


def live(target, chrome, only=LIVE_GROUPS, strict_fps=False, timeout=600, quiet=False):
    def log(msg):
        if not quiet:
            sys.stderr.write("\r  %-60s" % msg[:60])
            sys.stderr.flush()
    with Browser(chrome, timeout) as b:
        out = Live(b, target, only, strict_fps, log).run()
    if not quiet:
        sys.stderr.write("\r%s\r" % (" " * 64))
    return out


# ---------------------------------------------------------------------------
# Output and command line


def print_human(report):
    w = sys.stdout.write
    w("elevate check %s  %s\n" % (report["command"], report["target"]))
    if report.get("served_from"):
        w("  served from %s with Content-Security-Policy: %s\n" % (report["served_from"], STRICT_CSP))
    for c in report["checks"]:
        w("  %-4s  %-24s %s\n" % (c["status"].upper(), c["id"], c["summary"]))
        if c["status"] in ("fail", "warn", INCONCLUSIVE):
            if "threshold" in c:
                w("        threshold: %s\n" % c["threshold"])
            if c.get("fix"):
                w("        fix: %s\n" % c["fix"])
            for d in (c.get("details") or [])[1:6]:
                w("        - %s\n" % d)
    s = report["summary"]
    verdict = {EXIT_OK: "PASS", EXIT_INCONCLUSIVE: "INCONCLUSIVE (the machine was too slow to decide: re-run)"}
    w("Result: %s (%d failed, %d inconclusive, %d warnings, %d passed). Exit %d.\n" % (
        verdict.get(report["exit"], "FAIL"), s["fail"], s[INCONCLUSIVE], s["warn"], s["pass"], report["exit"]))
    if report.get("film"):
        w("Film: %s\n" % report["film"])


def make_report(command, target_label, checks, served_from=None, film_path=None):
    counts = {k: sum(1 for c in checks if c["status"] == k) for k in ("pass", "fail", "warn", "skip", INCONCLUSIVE)}
    ok = overall_ok(checks)
    rep = {"tool": "elevate-check", "version": VERSION, "command": command, "target": target_label,
           "ok": ok, "exit": exit_code(checks), "summary": counts, "checks": checks}
    if served_from:
        rep["served_from"] = served_from
    if film_path:
        rep["film"] = film_path
    return rep


# The kit this tool belongs to (tools/check.py -> its parent's parent). Film output never goes in it:
# a stray film once made up 94 % of the published zip.
KIT_TREE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def film_out(out, cwd=None):
    """Folder for the film. Default ./.elevate-film; a folder inside the kit tree is refused, and the
    default falls back to the system temp folder when the current folder is inside the kit."""
    kit = os.path.realpath(KIT_TREE)
    inside = lambda p: p == kit or p.startswith(kit + os.sep)
    if out is None:
        path = os.path.realpath(os.path.join(cwd or os.getcwd(), ".elevate-film"))
        if inside(path):
            path = os.path.join(tempfile.gettempdir(), "elevate-film")
        return path
    path = os.path.realpath(os.path.join(cwd or os.getcwd(), out))
    if inside(path):
        raise UsageError("--out %s is inside the kit (%s): film output must not ship with the kit; "
                         "choose a folder outside it" % (out, kit))
    return path


def parse_args(argv):
    p = argparse.ArgumentParser(prog="check.py", description=__doc__.split("\n\n")[0],
                                formatter_class=argparse.RawDescriptionHelpFormatter,
                                epilog="Exit codes: 0 pass, 1 a check failed, 2 bad usage or target, 3 no browser "
                                       "or browser failure, 4 inconclusive (too slow to decide: re-run). Thresholds: THRESHOLDS at the top of this file.")
    sub = p.add_subparsers(dest="command")
    sub.required = True
    for name, helptext in (("lint", "static rules, no browser"), ("film", "screenshots along the scroll"),
                           ("live", "measured liveness in headless Chrome"), ("all", "lint + film + live")):
        s = sub.add_parser(name, help=helptext)
        s.add_argument("target", help="a directory or HTML file (served locally), or a URL")
        s.add_argument("--json", action="store_true", help="print one JSON report on stdout")
        if name != "lint":
            s.add_argument("--chrome", help="path to Chrome or Chromium (default: search, or CHROME_PATH)")
            s.add_argument("--port", type=int, default=0, help="port for serving a directory (default: a free one)")
            s.add_argument("--timeout", type=int, default=600, help="hard limit in seconds for the browser")
            s.add_argument("--root", help="folder to serve when the target is a local page (default: the nearest "
                                          "folder that holds the page and every local file it loads)")
        if name in ("film", "all"):
            s.add_argument("--out", default=None, help="folder for the film frames and film.html (default: "
                                                          "./.elevate-film; never inside the kit itself)")
            s.add_argument("--dark", action="store_true", help="film with prefers-color-scheme: dark")
            s.add_argument("--opening", action="store_true", help="also film the first 3 s in virtual time, "
                                                                  "one frame per 250 ms of page time")
            s.add_argument("--device", choices=("desktop", "phone"), help="film one device only (faster iterations)")
        if name in ("live", "all"):
            s.add_argument("--strict-fps", action="store_true", help="fail (not warn) on slow frame pacing")
            s.add_argument("--only", help="comma list of live groups: " + ",".join(LIVE_GROUPS))
    return p.parse_args(argv)


def main(argv=None):
    args = parse_args(sys.argv[1:] if argv is None else argv)
    quiet = args.json
    try:
        checks, served_from, film_path = [], None, None
        if args.command == "lint":
            checks = lint(args.target)
            label = os.path.abspath(args.target)
        else:
            only = LIVE_GROUPS
            if getattr(args, "only", None):
                only = tuple(g.strip() for g in args.only.split(",") if g.strip())
                bad = [g for g in only if g not in LIVE_GROUPS]
                if bad:
                    raise UsageError("unknown --only group(s): %s (choose from %s)" % (", ".join(bad), ", ".join(LIVE_GROUPS)))
            target = Target(args.target, args.port, args.root)
            if args.command == "all":
                if target.dir:
                    checks += lint(target.dir if not target.page else os.path.join(target.dir, target.page))
                else:
                    # SPEC: all exits 0 only when everything passes, and lint did not run
                    checks.append(result("lint", "fail", "lint did not run: it needs local files, not a URL",
                                         threshold="lint run on the site folder",
                                         fix="run check.py all on the folder that holds the site (it is served "
                                             "locally with the strict CSP), or check.py lint <folder> separately"))
            chrome = find_chrome(args.chrome)
            with target:
                label = target.url
                served_from = target.root if target.served else None
                if args.command in ("film", "all"):
                    args.out = film_out(args.out)
                    checks += film(target, args.out, chrome, args.timeout, quiet, dark=args.dark,
                                   opening=args.opening, devices=[args.device] if args.device else None)
                    film_path = os.path.abspath(os.path.join(args.out, "film.html"))
                if args.command in ("live", "all"):
                    checks += live(target, chrome, only, args.strict_fps, args.timeout, quiet)
        report = make_report(args.command, label, checks, served_from, film_path)
        code = report["exit"]
    except UsageError as e:
        report, code = {"tool": "elevate-check", "ok": False, "exit": EXIT_USAGE, "error": str(e)}, EXIT_USAGE
    except BrowserError as e:
        report, code = {"tool": "elevate-check", "ok": False, "exit": EXIT_BROWSER, "error": str(e)}, EXIT_BROWSER
    except OSError as e:
        # a reset DevTools socket, a browser that died: a browser failure, not a failed check
        report = {"tool": "elevate-check", "ok": False, "exit": EXIT_BROWSER,
                  "error": "browser connection failed: %s: %s" % (type(e).__name__, e)}
        code = EXIT_BROWSER
    except Exception as e:  # a bug in this tool must not look like a failed check (exit 1)
        import traceback
        report = {"tool": "elevate-check", "ok": False, "exit": EXIT_BROWSER,
                  "error": "internal error in check.py: %s: %s (please report it with the traceback)" % (type(e).__name__, e),
                  "traceback": traceback.format_exc().splitlines()[-12:]}
        code = EXIT_BROWSER
    if args.json:
        sys.stdout.write(json.dumps(report, indent=1) + "\n")
    elif "error" in report:
        sys.stderr.write("check.py %s: %s\n" % (args.command, report["error"]))
    else:
        print_human(report)
    return code


if __name__ == "__main__":
    install_signal_handlers()
    sys.exit(main())
