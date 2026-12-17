"""Tests for kit/tools/check.py.

Fast unit tests run everywhere. Browser tests need Chrome or Chromium and take a few
minutes; set ELEVATE_SKIP_BROWSER=1 to skip them. Every positive result has a negative
control that must fail: a check that cannot fail is not a check.
"""

import contextlib
import io
import json
import os
import re
import shutil
import signal
import socket
import struct
import subprocess
import time
import sys
import tempfile
import threading
import unittest
import unittest.mock
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import check  # noqa: E402

FIX = os.path.join(HERE, "fixtures")
KIT = os.path.dirname(os.path.dirname(HERE))
DEMO = os.path.join(KIT, "engine", "demo")


def run_main(*argv):
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
        code = check.main(list(argv))
    return code, out.getvalue()


def by_id(report):
    return {c["id"]: c for c in report["checks"]}


def failed_ids(checks):
    return {c["id"] for c in checks if c["status"] == "fail"}


def browser_available():
    if os.environ.get("ELEVATE_SKIP_BROWSER"):
        return False
    try:
        check.find_chrome()
        return True
    except check.BrowserError:
        return False


# ---------------------------------------------------------------------------
# PNG decoding and pixel comparison


def encode_png(width, height, pixels, channels, filters):
    """Tiny PNG encoder for the tests: pixels is bytes, one filter type per row."""
    color = {3: 2, 4: 6, 1: 0}[channels]
    stride = width * channels
    raw = bytearray()
    prev = bytearray(stride)
    for y in range(height):
        line = bytearray(pixels[y * stride:(y + 1) * stride])
        f = filters[y % len(filters)]
        out = bytearray(stride)
        for x in range(stride):
            a = line[x - channels] if x >= channels else 0
            b = prev[x]
            c = prev[x - channels] if x >= channels else 0
            if f == 0:
                pred = 0
            elif f == 1:
                pred = a
            elif f == 2:
                pred = b
            elif f == 3:
                pred = (a + b) >> 1
            else:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pred = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
            out[x] = (line[x] - pred) & 255
        raw.append(f)
        raw += out
        prev = line

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, color, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw))) + chunk(b"IEND", b"")


def gradient(width, height, channels):
    return bytes(((x * 37 + y * 11 + c * 90) * (c + 1)) & 255
                 for y in range(height) for x in range(width) for c in range(channels))


class PngTest(unittest.TestCase):
    def test_every_filter_rgb_and_rgba_round_trip(self):
        for channels in (3, 4, 1):
            pixels = gradient(13, 9, channels)
            img = check.decode_png(encode_png(13, 9, pixels, channels, [0, 1, 2, 3, 4]))
            self.assertEqual((img.width, img.height), (13, 9))
            expect = check.to_rgb(pixels, channels)
            self.assertEqual(img.data, expect, "channels %d" % channels)

    def test_rejects_non_png(self):
        with self.assertRaises(ValueError):
            check.decode_png(b"GIF89a")

    def test_changed_fraction_tolerance(self):
        a = check.Image(10, 10, bytes([100]) * 300)
        noisy = check.Image(10, 10, bytes([100 + check.THRESHOLDS["pixel_tolerance"]]) * 300)
        moved = bytearray(a.data)
        moved[0:30] = bytes([200]) * 30  # 10 pixels change for real
        self.assertEqual(check.changed_fraction(a, a), 0.0)
        self.assertEqual(check.changed_fraction(a, noisy), 0.0, "noise at the tolerance is not a change")
        self.assertAlmostEqual(check.changed_fraction(a, check.Image(10, 10, bytes(moved))), 0.10)

    def test_crop(self):
        img = check.Image(4, 2, bytes(range(24)))
        c = img.crop(1, 1, 3, 2)
        self.assertEqual((c.width, c.height), (2, 1))
        self.assertEqual(c.data, bytes(range(15, 21)))
        self.assertIsNone(img.crop(5, 5, 9, 9))

    def test_states_cluster_coarse_looks(self):
        white = check.Image(32, 20, bytes([250]) * (32 * 20 * 3))
        dark = check.Image(32, 20, bytes([20]) * (32 * 20 * 3))
        text = bytearray(white.data)
        for i in range(0, len(text), 37 * 3):
            text[i:i + 3] = b"\x10\x10\x10"  # sparse dark pixels: scrolled text on the same page
        sigs = [check.grid_signature(x) for x in (white, check.Image(32, 20, bytes(text)), dark, white)]
        n, labels = check.count_states(sigs)
        self.assertEqual(n, 2)
        self.assertEqual(labels, [0, 0, 1, 0])


# ---------------------------------------------------------------------------
# WebSocket framing


class WebSocketTest(unittest.TestCase):
    def test_encode_lengths_and_mask(self):
        key = b"\x01\x02\x03\x04"
        for n, head_len in ((5, 2), (200, 4), (70000, 10)):
            payload = os.urandom(n)
            frame = check.ws_encode(0x1, payload, key)
            fin, op, masked, short = check.ws_decode_header(frame[:2])
            self.assertTrue(fin and masked)
            self.assertEqual(op, 1)
            self.assertEqual(frame[head_len:head_len + 4], key)
            self.assertEqual(check.ws_mask(frame[head_len + 4:], key), payload)

    def test_reader_handles_fragments_ping_and_large_frames(self):
        a, b = socket.socketpair()
        try:
            ws = check.WebSocket.over(a)
            big = ("x" * 70000).encode()
            b.sendall(server_frame(False, 0x1, b"hel") + server_frame(True, 0x9, b"p")
                      + server_frame(True, 0x0, b"lo"))
            self.assertEqual(ws.recv_text(), "hello")
            pong = b.recv(16)
            self.assertEqual(pong[0], 0x8A, "a ping is answered with a pong")
            sender = threading.Thread(target=b.sendall, args=(server_frame(True, 0x1, big),))
            sender.start()
            self.assertEqual(len(ws.recv_text()), 70000)
            sender.join()
        finally:
            a.close()
            b.close()

    def test_timeout_in_the_middle_of_a_frame_loses_nothing(self):
        """Audit F7: pump() reads with short timeouts; a large frame often arrives in pieces."""
        a, b = socket.socketpair()
        try:
            ws = check.WebSocket.over(a)
            a.settimeout(0.2)
            payload = os.urandom(100000).hex().encode()  # 200 KB of text
            frame = server_frame(True, 0x1, payload)
            b.sendall(frame[:5000])
            with self.assertRaises(socket.timeout):
                ws.recv_text()
            sender = threading.Thread(target=b.sendall, args=(frame[5000:] + server_frame(True, 0x1, b"next"),))
            sender.start()
            self.assertEqual(ws.recv_text().encode(), payload)
            self.assertEqual(ws.recv_text(), "next")
            sender.join()
            # a timeout between two fragments keeps the first one
            b.sendall(server_frame(False, 0x1, b"first "))
            with self.assertRaises(socket.timeout):
                ws.recv_text()
            b.sendall(server_frame(True, 0x0, b"second"))
            self.assertEqual(ws.recv_text(), "first second")
        finally:
            a.close()
            b.close()


def server_frame(fin, op, payload):
    head = bytearray([(0x80 if fin else 0) | op])
    n = len(payload)
    if n < 126:
        head.append(n)
    elif n < 65536:
        head += bytes([126]) + struct.pack(">H", n)
    else:
        head += bytes([127]) + struct.pack(">Q", n)
    return bytes(head) + payload


# ---------------------------------------------------------------------------
# Pure analysis


class AnalysisTest(unittest.TestCase):
    def test_scroll_stops(self):
        self.assertEqual(check.scroll_stops(900, 900, 0.5, 120), [0])
        self.assertEqual(check.scroll_stops(2000, 900, 0.5, 120), [0, 450, 900, 1100])
        self.assertLessEqual(len(check.scroll_stops(10 ** 6, 900, 0.5, 120)), 121)

    def test_pinned_judges_the_stage_content_not_the_pixels_behind(self):
        stops = [0, 448, 896, 1344, 1792]
        held = [[[0, 0, 900, 1440]] for _ in stops]
        spans = check.held_spans(stops, held, 900)
        self.assertEqual(spans, [(0, 0, 4)])
        changing = lambda c, idxs: (len(idxs), ["div.bar"])
        ok = check.find_pinned(stops, spans, 900, ["div.stage"], changing)
        self.assertTrue(ok["ok"])
        self.assertEqual(ok["span_px"], 1792)
        # audit F5: a transparent stage over a scrolling gradient has one state of its own
        still = check.find_pinned(stops, spans, 900, ["div.stage"], lambda c, idxs: (1, []))
        self.assertFalse(still["ok"], "held but its own content never changed")
        scrolling = [[[-y, 0, 900 - y, 1440]] for y in stops]
        self.assertEqual(check.held_spans(stops, scrolling, 900), [])
        short = [[[0, 0, 900, 1440]], [[0, 0, 900, 1440]], [[-900, 0, 0, 1440]]]
        self.assertEqual(check.held_spans([0, 448, 896], short, 900), [], "under one viewport is not a scene")

    def test_axis_must_repeat_and_stop_with_the_scroll(self):
        stops = [0, 448, 896, 1344, 1792]
        lefts = (0, -600, -1200, -1800, -2400)
        track = [[[0, x, 900, 3000 + x]] for x in lefts]
        cands = check.axis_candidates(stops, track, 1440, 900, ["div.track"])
        self.assertEqual(cands[0]["shift_px"], 2400)
        self.assertAlmostEqual(cands[0]["ratio"], 1.34, places=2)
        idx = check.revisit_indices(cands[0])

        def m(a=None, b=None, c=None, settled=True, slow=False):
            return {0: [{"i": i, "a": lefts[i] if a is None else a(i), "b": lefts[i] if b is None else b(i),
                         "c": lefts[i] if c is None else c(i), "settled": settled, "slow": slow} for i in idx]}
        self.assertTrue(check.judge_axis(cands, stops, m(), 1440)["ok"])
        # audit F5: a timer carousel is somewhere else after the trip up and back
        res = check.judge_axis(cands, stops, m(c=lambda i: lefts[i] - 1440), 1440)
        self.assertFalse(res["ok"])
        self.assertFalse(res["inconclusive"])
        self.assertGreater(res["revisits"][0]["repeat_px"], 1000)
        # a marquee keeps moving while the scroll is still, or never comes to rest at all
        self.assertFalse(check.judge_axis(cands, stops, m(b=lambda i: lefts[i] - 40), 1440)["ok"])
        never = check.judge_axis(cands, stops, m(settled=False), 1440)
        self.assertFalse(never["ok"])
        self.assertFalse(never["inconclusive"], "still moving after the frame cap is a verdict, not a slow machine")
        # R2: a machine too slow to let it settle is undecided, neither a pass nor a fail
        slow = check.judge_axis(cands, stops, m(settled=False, slow=True), 1440)
        self.assertFalse(slow["ok"])
        self.assertTrue(slow["inconclusive"])
        # ...but a definite failure at the other stop still fails
        mixed = m(c=lambda i: lefts[i] - 1440)
        mixed[0][0].update(settled=False, slow=True)
        self.assertFalse(check.judge_axis(cands, stops, mixed, 1440)["inconclusive"])
        self.assertFalse(check.judge_axis(cands, stops, {}, 1440)["ok"], "never verified, never passes")
        self.assertFalse(check.judge_axis(cands, stops, {}, 1440)["inconclusive"])

    def test_plain_scrolling_is_not_a_transformation(self):
        w, h = 20, 30
        page = bytes((y * 7 + x * 3) % 256 for y in range(200) for x in range(w) for _ in range(3))
        view = lambda top: check.Image(w, h, page[top * w * 3:(top + h) * w * 3])
        frames = [view(0), view(10), view(20), view(30)]
        hits, per = check.count_transforms(frames, [0, 80, 160, 240], 0.125)
        self.assertEqual(hits, 0)
        self.assertEqual(per, [0.0, 0.0, 0.0])
        # the same scroll, but the page changed colour in place
        morphed = check.Image(w, h, bytes(255 - v for v in view(30).data))
        hits, _ = check.count_transforms([view(0), view(10), view(20), morphed], [0, 80, 160, 240], 0.125)
        self.assertEqual(hits, 1)
        self.assertIsNone(check.scroll_explained_change(view(0), view(10), h), "no overlap: cannot judge")

    def test_pointer_metrics(self):
        def canvas(blobs, w=40, h=25):
            data = bytearray(w * h * 4)
            for bx, by in blobs:
                for y in range(max(0, by - 2), min(h, by + 3)):
                    for x in range(max(0, bx - 2), min(w, bx + 3)):
                        data[(y * w + x) * 4:(y * w + x) * 4 + 4] = b"\x20\x20\x20\xff"
            return check.Image(w, h, bytes(data), 4)
        spots, radius = [(12, 12), (28, 12)], 7
        # a school that goes where the pointer goes
        g = check.pointer_gather(canvas([(12, 12)]), canvas([(28, 12)]), spots, radius)
        self.assertTrue(g["ok"], g)
        self.assertEqual(g["legs"], [1.0, 1.0])
        # a school that stays put, or cruises the other way, does not
        self.assertFalse(check.pointer_gather(canvas([(12, 12)]), canvas([(12, 12)]), spots, radius)["ok"])
        self.assertFalse(check.pointer_gather(canvas([(28, 12)]), canvas([(12, 12)]), spots, radius)["ok"])
        # a school that passes one spot by chance moves ink toward A only: one leg is not enough
        self.assertFalse(check.pointer_gather(canvas([(12, 12)]), canvas([(2, 22)]), spots, radius)["ok"])
        # local change: marks that light up near the pointer; a dead canvas does nothing
        still = canvas([(2, 2), (38, 22)])
        lit_a, lit_b = canvas([(2, 2), (38, 22), (12, 12)]), canvas([(2, 2), (38, 22), (28, 12)])
        r = check.pointer_response([(still, still), (still, still)], (lit_a, lit_b), spots, radius)
        self.assertTrue(r["local_ok"], r)
        dead = check.pointer_response([(still, still)], (still, still), spots, radius)
        self.assertFalse(dead["ok"])
        # a canvas that changes everywhere by itself as much as with the pointer
        a, b = canvas([(5, 5), (20, 20)]), canvas([(30, 6), (8, 18)])
        self.assertFalse(check.pointer_response([(a, b), (b, a)], (b, a), spots, radius)["ok"])
        # a canvas that sways by itself, more in one interval than another (the light field): a
        # bigger change everywhere while the pointer happened to be there is not an answer
        flat = lambda v: check.Image(40, 25, bytes([v, v, v, 255] * 1000), 4)
        sway = check.pointer_response([(flat(100), flat(105)), (flat(105), flat(110))], (flat(110), flat(122)),
                                      spots, radius)
        self.assertFalse(sway["ok"], sway)
        # the same jump on a canvas that is still by itself is an answer (the whole canvas reacts)
        woke = check.pointer_response([(flat(100), flat(100)), (flat(100), flat(100))], (flat(100), flat(112)),
                                      spots, radius)
        self.assertTrue(woke["global_ok"], woke)

    def test_sweep_answers_are_told_from_a_canvas_that_moves_alone(self):
        """R6: a wind (drift) pushes the marks near a sweeping pointer away; nothing near the line
        moves in the idle control. A canvas that changes the same with and without the pointer,
        or a school that wanders, does not pass."""
        w, h = 80, 50

        def canvas(dots):
            data = bytearray(w * h * 4)
            for x, y in dots:
                for yy in range(max(0, y - 1), min(h, y + 2)):
                    for xx in range(max(0, x - 1), min(w, x + 2)):
                        data[(yy * w + xx) * 4 + 3] = 255
            return check.Image(w, h, bytes(data), 4)
        grid = [(x, y) for x in range(6, 76, 10) for y in range(4, 48, 8)]
        drifted = [(x, y - 1) for x, y in grid]
        # the pointer swept along y = 25 (y_frac 0.5): dots within 5 px of it were blown 15 px away
        blown = [(x, y - 1) if abs(y - 25) > 5 else (min(w - 1, x + 15), y + (12 if y > 25 else -12)) for x, y in grid]
        legs = [(0.5, 1), (0.5, -1), (0.5, 1), (0.5, -1)]
        idle = [(canvas(grid), canvas(drifted), y, d) for y, d in legs]
        swept = [(canvas(grid), canvas(blown), y, d) for y, d in legs]
        r = check.pointer_sweep(idle, swept)
        self.assertTrue(r["disrupt_ok"], r)
        self.assertTrue(r["ok"])
        self.assertLess(max(abs(v) for v in r["disrupt_idle"]), 0.05)
        # the same change with and without the pointer: no answer
        self.assertFalse(check.pointer_sweep(swept, swept)["ok"])
        # nothing changes at all
        still = [(canvas(grid), canvas(grid), y, d) for y, d in legs]
        self.assertFalse(check.pointer_sweep(still, still)["ok"])
        # ink that moves the sweep's way, every sweep, passes on the shift alone
        right = lambda dx: canvas([(min(w - 1, x + dx), y) if abs(y - 25) <= 10 else (x, y) for x, y in grid])
        moved = [(canvas(grid), right(6 * d), y, d) for y, d in legs]
        r = check.pointer_sweep(still, moved)
        self.assertTrue(r["shift_ok"], r)
        # ...but not when one sweep went the other way
        moved[2] = (canvas(grid), right(-6), 0.5, 1)
        self.assertFalse(check.pointer_sweep(still, moved)["shift_ok"])

    def test_exit_codes_put_a_failure_before_an_undecided_check(self):
        ok, bad, und, warn = ({"status": s} for s in ("pass", "fail", check.INCONCLUSIVE, "warn"))
        self.assertEqual(check.exit_code([ok, warn]), 0)
        self.assertEqual(check.exit_code([ok, und, warn]), check.EXIT_INCONCLUSIVE)
        self.assertEqual(check.exit_code([und, bad]), 1)
        rep = check.make_report("live", "x", [ok, und])
        self.assertFalse(rep["ok"], "inconclusive is not a pass")
        self.assertEqual(rep["exit"], 4)
        self.assertEqual(rep["summary"][check.INCONCLUSIVE], 1)

    def test_pointer_paths_are_functions_of_page_time(self):
        self.assertEqual(check.path_at(("at", 3, 4), 0.7, 1.0), (3, 4))
        self.assertEqual(check.path_at(("line", 0, 10, 100, 10), 0.5, 1.0), (50.0, 10.0))
        self.assertEqual(check.path_at(("line", 0, 10, 100, 10), 3.0, 1.0), (100.0, 10.0))
        x, y = check.path_at(("circle", 100, 100, 30), 0.0, 4.5)
        self.assertAlmostEqual(x, 130)

    def test_intro_without_frames_is_a_result_not_a_crash(self):
        """Audit F4: no screencast frame arrived (slow machine)."""
        live = check.Live(None, None, ("intro",), False, lambda m: None)
        live.check_intro([], 0.0, {"engine_intro": False, "frames_total": 0, "window_s": 3.0, "introend_seen": False})
        live.check_intro([], 0.0, {"engine_intro": True, "frames_total": 0, "window_s": 12.0, "introend_seen": True})
        self.assertEqual([r["status"] for r in live.results], ["fail", check.INCONCLUSIVE])
        self.assertIn("too slow", live.results[1]["summary"])

    def test_pacing_stats(self):
        st = check.pacing_stats([i * 16.7 for i in range(61)])
        self.assertGreater(st["median_fps"], 59)
        self.assertEqual(st["long_share"], 0)
        slow = check.pacing_stats([i * 100.0 for i in range(10)])
        self.assertEqual(slow["long_share"], 1.0)


# ---------------------------------------------------------------------------
# Lint


class FilmAnalysisTest(unittest.TestCase):
    """film.empty and film.still on synthetic frames: the negative controls are built in."""

    @staticmethod
    def frame(w, h, ink_rows=0, colour=(240, 236, 228), ink=(30, 30, 30), shift=0):
        px = bytearray()
        for y in range(h):
            for x in range(w):
                on = h // 2 <= y < h // 2 + ink_rows and (x + shift) % 3 == 0
                px.extend(ink if on else colour)
        return check.Image(w, h, bytes(px), 3)

    def test_blank_frame_is_empty_and_a_line_of_text_is_not(self):
        blank = self.frame(180, 112)
        line = self.frame(180, 112, ink_rows=4)
        self.assertEqual(check.frame_ink(blank), 0.0)
        self.assertGreater(check.frame_ink(line), check.THRESHOLDS["film_empty_ink"])
        shots = [("a", 0, line), ("b", 450, blank), ("c", 900, line)]
        res = {r["id"]: r for r in check.analyse_film(shots, 900, "desktop")}
        self.assertEqual(res["film.empty"]["status"], "fail")
        self.assertEqual(res["film.empty"]["measured"], 1)
        ok = {r["id"]: r for r in check.analyse_film([("a", 0, line), ("c", 450, line.crop(0, 0, 180, 112))], 900, "desktop")}
        self.assertEqual(ok["film.empty"]["status"], "pass")

    def test_a_frame_of_bare_ground_warns(self):
        """Bakery field test note 7: a thin strip of content on a frame of bare ground."""
        strip = self.frame(180, 112, ink_rows=6)
        full = check.Image(180, 112, b"".join(self.frame(180, 112, ink_rows=60).data for _ in range(1)), 3)
        res = {r["id"]: r for r in check.analyse_film([("a", 0, strip)], 900, "desktop")}
        self.assertEqual(res["film.bare"]["status"], "warn")
        self.assertEqual(res["film.empty"]["status"], "pass", "bare is a warning, not an empty screen")
        # negative control: content over most of the rows
        res = {r["id"]: r for r in check.analyse_film([("a", 0, full)], 900, "desktop")}
        self.assertEqual(res["film.bare"]["status"], "pass")

    def test_the_same_picture_for_too_long_is_a_dead_stretch(self):
        same = self.frame(180, 112, ink_rows=6)
        shots = [("f%d" % k, k * 450, same) for k in range(4)]  # 1.5 viewports of 900 px
        res = {r["id"]: r for r in check.analyse_film(shots, 900, "desktop")}
        self.assertEqual(res["film.still"]["status"], "fail")
        moving = [("f%d" % k, k * 450, self.frame(180, 112, ink_rows=6, shift=k)) for k in range(4)]
        res = {r["id"]: r for r in check.analyse_film(moving, 900, "desktop")}
        self.assertEqual(res["film.still"]["status"], "pass")
        short = shots[:3]  # 1 viewport of the same picture is a hold, not a dead stretch
        res = {r["id"]: r for r in check.analyse_film(short, 900, "desktop")}
        self.assertEqual(res["film.still"]["status"], "pass")


class LintTest(unittest.TestCase):
    def test_story_rules_short_climax_and_long_steps(self):
        tmp = tempfile.mkdtemp()
        try:
            shutil.copytree(os.path.join(FIX, "static"), os.path.join(tmp, "s"))
            page = os.path.join(tmp, "s", "index.html")
            with open(page, encoding="utf-8") as fh:
                body = fh.read()
            story = ('<section data-el-scene data-el-length="5" data-el-steps="3"><div data-el-stack>'
                     '<p data-el-step="1">One</p><p data-el-step="2">Two</p></div></section>'
                     '<section data-el-scene data-el-length="%s"><div data-el-flood="night"></div></section>')
            with open(page, "w", encoding="utf-8") as fh:
                fh.write(body.replace("</main>", story % "3" + "</main>"))
            res = {c["id"]: c for c in check.lint(os.path.join(tmp, "s"))}
            self.assertEqual(res["lint.climax-length"]["status"], "fail")
            self.assertEqual(res["lint.steps-length"]["status"], "warn")
            with open(page, "w", encoding="utf-8") as fh:
                fh.write(body.replace("</main>", (story % "4.5").replace('data-el-length="5"', 'data-el-length="2.5"') + "</main>"))
            res = {c["id"]: c for c in check.lint(os.path.join(tmp, "s"))}
            self.assertEqual(res["lint.climax-length"]["status"], "pass")
            self.assertEqual(res["lint.steps-length"]["status"], "pass")
        finally:
            shutil.rmtree(tmp)

    def test_alive_and_controls_pass_lint(self):
        for name in ("alive", "static", "reduced-fail", "overflow", "loop-only", "craft-good", "craft-bad", "dead-screens", "gpu-good", "gpu-bad",
                     "gpu-memory-good", "gpu-memory-bad"):
            checks = check.lint(os.path.join(FIX, name))
            self.assertEqual(failed_ids(checks), set(), name)

    def test_external_font_fails(self):
        checks = check.lint(os.path.join(FIX, "external-font"))
        self.assertEqual(failed_ids(checks), {"lint.external-host"})
        ext = [c for c in checks if c["id"] == "lint.external-host"][0]
        self.assertTrue(any("fonts.googleapis.com" in d for d in ext["details"]))
        self.assertIn("fix", ext)
        self.assertIn("threshold", ext)

    def test_every_rule_fires_on_bad_page(self):
        tmp = tempfile.mkdtemp()
        try:
            dst = os.path.join(tmp, "bad")
            shutil.copytree(os.path.join(FIX, "bad-lint"), dst)
            with open(os.path.join(dst, "index.html"), "a", encoding="utf-8") as fh:
                fh.write("<p>a long dash " + chr(0x2014) + " here</p>\n")
            got = failed_ids(check.lint(dst))
            want = {"lint." + r for r in (
                "csp-inline-script", "csp-style-attribute", "csp-style-element", "external-host", "missing-asset",
                "fonts-exist", "meta-viewport", "lang", "one-h1", "img-alt", "img-dimensions", "theme-toggle",
                "reduced-motion", "keyframes-layout", "no-lorem", "long-dash")}
            self.assertEqual(got, want)
        finally:
            shutil.rmtree(tmp)

    def test_weight_budgets(self):
        tmp = tempfile.mkdtemp()
        try:
            dst = os.path.join(tmp, "heavy")
            shutil.copytree(os.path.join(FIX, "static"), dst)
            with open(os.path.join(dst, "photo.jpg"), "wb") as fh:
                fh.write(b"\xff" * (check.THRESHOLDS["page_weight_bytes"] + 1))
            with open(os.path.join(dst, "index.html"), "a") as fh:
                fh.write('<img src="photo.jpg" alt="a photo" width="10" height="10">\n')
            got = failed_ids(check.lint(dst))
            self.assertEqual(got, {"lint.page-weight", "lint.asset-size"})
        finally:
            shutil.rmtree(tmp)

    def write_page(self, body, head="", extra=None):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        with open(os.path.join(tmp, "index.html"), "w", encoding="utf-8") as fh:
            fh.write('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
                     '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>t</title>\n'
                     '<link rel="stylesheet" href="s.css">\n%s</head>\n<body>\n'
                     '<button type="button" data-el-mode-toggle>Theme</button>\n<h1>Title</h1>\n%s\n</body>\n</html>\n'
                     % (head, body))
        with open(os.path.join(tmp, "s.css"), "w") as fh:
            fh.write("@media (prefers-reduced-motion: reduce) { * { animation: none; } }\n")
        for name, text in (extra or {}).items():
            with open(os.path.join(tmp, name), "w", encoding="utf-8") as fh:
                fh.write(text)
        return tmp

    @unittest.skipUnless(os.path.isdir(DEMO), "kit/engine/demo not present")
    def test_engine_demos_pass_lint(self):
        """Audit F2: the tool and the engine must agree on the toggle (data-el-mode-toggle)."""
        checks = {c["id"]: c for c in check.lint(DEMO)}
        self.assertEqual(checks["lint.theme-toggle"]["status"], "pass")
        self.assertEqual(failed_ids(checks.values()), set())
        with open(os.path.join(KIT, "engine", "elevate.js"), encoding="utf-8") as fh:
            self.assertIn("[" + check.THEME_TOGGLE + "]", fh.read(), "the engine wires the attribute lint asks for")

    def test_link_metadata_is_not_a_request(self):
        """Audit F11: canonical and alternate links fetch nothing; a preconnect does reach the host."""
        page = self.write_page("<p>Bread</p>", head='<link rel="canonical" href="https://example.com/">\n'
                                                    '<link rel="alternate" hreflang="es" href="https://example.com/es/">\n')
        self.assertEqual(failed_ids(check.lint(page)), set())
        page = self.write_page("<p>Bread</p>", head='<link rel="preconnect" href="https://fonts.gstatic.com">\n')
        self.assertEqual(failed_ids(check.lint(page)), {"lint.external-host"})

    def test_long_dash_in_any_spelling(self):
        """Audit F11: the entity and the escapes are the same character on screen."""
        for text, where in (("<p>Bread &mdash; and more</p>", None), ("<p>Bread &#8212; more</p>", None),
                            ("<p>Bread &#x2014; more</p>", None), ("<p>ok</p>", ("x.js", "var s = 'a \\u2014 b';")),
                            ("<p>ok</p>", ("x.css", ".a::after { content: '\\2014 '; }"))):
            page = self.write_page(text, extra=dict([where]) if where else None)
            self.assertIn("lint.long-dash", failed_ids(check.lint(page)), text if not where else where[1])
        self.assertEqual(failed_ids(check.lint(self.write_page("<p>Bread &ndash; a short dash is fine</p>"))), set())

    def test_lorem_with_nbsp_and_reduced_motion_in_a_comment(self):
        page = self.write_page("<p>Lorem&nbsp;ipsum bread</p>")
        self.assertEqual(failed_ids(check.lint(page)), {"lint.no-lorem"})
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        with open(os.path.join(tmp, "index.html"), "w") as fh:
            fh.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" '
                     'content="width=device-width"><title>t</title><script src="a.js"></script></head><body>'
                     '<button type="button" data-el-mode-toggle>T</button><h1>T</h1></body></html>')
        with open(os.path.join(tmp, "a.js"), "w") as fh:
            fh.write("// TODO: prefers-reduced-motion\nvar a = 1;\n")
        self.assertEqual(failed_ids(check.lint(tmp)), {"lint.reduced-motion"}, "a comment is not handling")
        with open(os.path.join(tmp, "a.js"), "w") as fh:
            fh.write("var calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // http://x\n")
        self.assertEqual(failed_ids(check.lint(tmp)), set())

    def test_csp_is_the_deployed_one(self):
        """Audit F9: the tool serves exactly the header the site sends."""
        conf = os.path.join(os.path.dirname(KIT), "deploy", "headers.conf")
        if not os.path.isfile(conf):
            self.skipTest("deploy/headers.conf not present (the kit is shipped alone)")
        with open(conf) as fh:
            sent = [l for l in fh if "Content-Security-Policy" in l][0]
        self.assertIn('"%s"' % check.STRICT_CSP, sent)

    def test_serve_root_covers_parent_references(self):
        """Audit F8: a page that loads ../elevate.js is served from the folder that holds both."""
        self.assertEqual(check.serve_root(os.path.join(FIX, "flock-follows", "index.html")), KIT)
        self.assertEqual(check.serve_root(os.path.join(FIX, "alive", "index.html")), os.path.join(FIX, "alive"))
        t = check.Target(os.path.join(FIX, "flock-follows", "index.html"))
        self.assertEqual(t.root, KIT)
        with t:
            self.assertTrue(t.url.endswith("/tools/tests/fixtures/flock-follows/index.html"), t.url)
        with self.assertRaises(check.UsageError):
            check.Target(os.path.join(FIX, "alive"), root=os.path.join(FIX, "static"))

    def test_chrome_path_that_does_not_exist_is_an_error(self):
        with unittest.mock.patch.dict(os.environ, {"CHROME_PATH": "/nonexistent/chrome"}):
            with self.assertRaises(check.BrowserError) as ctx:
                check.find_chrome()
        self.assertIn("CHROME_PATH", str(ctx.exception))

    def test_crashes_are_reported_as_json_exit_3(self):
        """Audit F4: a reset socket or a bug must not look like a failed check (exit 1, no JSON)."""
        for exc in (ConnectionResetError(104, "Connection reset by peer"), IndexError("list index out of range")):
            with unittest.mock.patch.object(check, "find_chrome", return_value="chrome"), \
                    unittest.mock.patch.object(check, "live", side_effect=exc):
                code, out = run_main("live", os.path.join(FIX, "alive"), "--json")
            rep = json.loads(out)
            self.assertEqual(code, 3)
            self.assertEqual(rep["exit"], 3)
            self.assertIn(type(exc).__name__, rep["error"])

    def test_all_on_a_url_does_not_pass_without_lint(self):
        """Audit F12: exit 0 only when everything passed, and lint never ran."""
        with unittest.mock.patch.object(check, "find_chrome", return_value="chrome"), \
                unittest.mock.patch.object(check, "film", return_value=[]), \
                unittest.mock.patch.object(check, "live", return_value=[]):
            code, out = run_main("all", "http://127.0.0.1:9/", "--json")
        rep = json.loads(out)
        self.assertEqual(code, 1)
        self.assertEqual(by_id(rep)["lint"]["status"], "fail")

    def test_cli_exit_codes(self):
        code, out = run_main("lint", os.path.join(FIX, "alive"), "--json")
        self.assertEqual(code, 0)
        self.assertTrue(json.loads(out)["ok"])
        code, out = run_main("lint", os.path.join(FIX, "external-font"))
        self.assertEqual(code, 1)
        self.assertIn("FAIL  lint.external-host", out)
        self.assertIn("fix:", out)
        code, _ = run_main("lint", os.path.join(FIX, "does-not-exist"))
        self.assertEqual(code, 2)
        code, out = run_main("live", os.path.join(FIX, "alive"), "--chrome", "/nonexistent/chrome", "--json")
        self.assertEqual(code, 3)
        self.assertIn("error", json.loads(out))


# ---------------------------------------------------------------------------
# Panels: tools served by their own back end (profile, sources, flags)


PANEL = os.path.join(FIX, "panel-good")
PANEL_STATES = ["--state", "full=?fixture=full", "--state", "empty=?fixture=empty", "--state", "loading=?fixture=loading",
                "--state", "error=?fixture=error", "--state", "stale=?fixture=stale"]


def serve(handler_cls):
    """A tiny back end on a free port, in a thread: (server, base URL)."""
    srv = check.http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler_cls)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, "http://127.0.0.1:%d/" % srv.server_address[1]


def backend(files, routes=()):
    """Handler that serves files {url path: (content type, bytes)} and answers routes with 200."""
    class H(check.http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            path = check.urllib.parse.urlsplit(self.path).path
            if path in files:
                ctype, body = files[path]
                code = 200
            elif path in routes:
                ctype, body, code = "application/octet-stream", b"\x00", 200
            else:
                ctype, body, code = "text/plain", b"not found", 404
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
    return H


PREFIXED_HTML = ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" '
                 'content="width=device-width"><title>t</title><link rel="icon" href="/favicon.ico">'
                 '<link rel="stylesheet" href="/assets/x.css"></head><body><button type="button" data-el-mode-toggle>T'
                 '</button><h1>Tool</h1></body></html>')
PREFIXED_CSS = ("@keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }\n"
                "@media (prefers-reduced-motion: reduce) { * { animation: none; } }\n")


class PanelLintTest(unittest.TestCase):
    def prefixed_site(self):
        """HTML at the root, its stylesheet in static/ but linked as /assets/x.css (served under a prefix)."""
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        os.makedirs(os.path.join(tmp, "static"))
        with open(os.path.join(tmp, "index.html"), "w") as fh:
            fh.write(PREFIXED_HTML)
        with open(os.path.join(tmp, "static", "x.css"), "w") as fh:
            fh.write(PREFIXED_CSS + "." + "w" * 4000 + " { color: red; }\n")
        return tmp

    def test_lint_maps_url_prefixes_and_routes(self):
        site = self.prefixed_site()
        res = by_id({"checks": check.lint(site, maps=[("/assets", os.path.join(site, "static"))], routes=["/favicon.ico"])})
        self.assertEqual(failed_ids(res.values()), set())
        self.assertEqual(res["lint.keyframes-layout"]["status"], "pass")
        self.assertGreater(res["lint.page-weight"]["measured"], 4000, "the mapped stylesheet is weighed")
        self.assertIn("lint.routes", res)
        # negative controls: without the flags the files are missing and the CSS rules say skip, not pass
        res = by_id({"checks": check.lint(site)})
        self.assertEqual(res["lint.missing-asset"]["status"], "fail")
        for rule in ("lint.keyframes-layout", "lint.fonts-exist", "lint.reduced-motion", "lint.page-weight"):
            self.assertEqual(res[rule]["status"], "skip", rule)
        # a map to a folder that lacks the file still fails
        empty = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, empty)
        res = by_id({"checks": check.lint(site, maps=[("/assets", empty)], routes=["/favicon.ico"])})
        self.assertEqual(res["lint.missing-asset"]["status"], "fail")
        # the same through the command line, with --root
        code, out = run_main("lint", site, "--root", site, "--map", "/assets=" + os.path.join(site, "static"),
                             "--route", "/favicon.ico", "--json")
        self.assertEqual(code, 0, out[:2000])
        code, _ = run_main("lint", site, "--map", "assets=static")
        self.assertEqual(code, 2, "a map without a leading slash is a usage error")

    def test_lint_reads_a_url_like_the_browser(self):
        files = {"/": ("text/html", PREFIXED_HTML.encode()), "/assets/x.css": ("text/css", PREFIXED_CSS.encode())}
        srv, url = serve(backend(files, routes=("/favicon.ico",)))
        try:
            res = by_id({"checks": check.lint(url)})
            self.assertEqual(failed_ids(res.values()), set(), json.dumps(res, indent=1)[:2000])
            self.assertEqual(res["lint.keyframes-layout"]["status"], "pass")
            code, out = run_main("lint", url, "--json")
            self.assertEqual(code, 0)
        finally:
            srv.shutdown()
            srv.server_close()
        # negative control: the stylesheet answers 404
        srv, url = serve(backend({"/": files["/"]}, routes=("/favicon.ico",)))
        try:
            res = by_id({"checks": check.lint(url)})
            self.assertEqual(res["lint.missing-asset"]["status"], "fail")
            self.assertIn("HTTP 404", res["lint.missing-asset"]["summary"])
            self.assertEqual(res["lint.keyframes-layout"]["status"], "skip")
        finally:
            srv.shutdown()
            srv.server_close()

    def test_all_on_a_url_lints_what_the_browser_gets(self):
        files = {"/": ("text/html", PREFIXED_HTML.encode()), "/assets/x.css": ("text/css", PREFIXED_CSS.encode())}
        srv, url = serve(backend(files, routes=("/favicon.ico",)))
        try:
            with unittest.mock.patch.object(check, "find_chrome", return_value="chrome"), \
                    unittest.mock.patch.object(check, "film", return_value=[]), \
                    unittest.mock.patch.object(check, "live", return_value=[]):
                code, out = run_main("all", url, "--json")
            rep = json.loads(out)
            self.assertEqual(code, 0, out[:2000])
            self.assertNotIn("lint", by_id(rep))
            self.assertEqual(by_id(rep)["lint.missing-asset"]["status"], "pass")
        finally:
            srv.shutdown()
            srv.server_close()

    def test_panel_profile_in_lint(self):
        page = os.path.join(PANEL, "index.html")
        res = by_id({"checks": check.lint(page)})
        self.assertEqual(failed_ids(res.values()), set())
        for rule in ("lint.climax-length", "lint.steps-length"):
            self.assertEqual(res[rule]["status"], "skip", rule)
            self.assertIn("not applicable to a panel", res[rule]["summary"])
        self.assertEqual(res["lint.theme-toggle"]["status"], "pass", "data-el-theme-toggle answers the rule in a panel")
        # negative controls: the same page as a story fails the toggle rule; a panel without any toggle warns
        res = by_id({"checks": check.lint(page, profile="story")})
        self.assertEqual(res["lint.theme-toggle"]["status"], "fail")
        self.assertEqual(res["lint.climax-length"]["status"], "pass")
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        shutil.copytree(PANEL, os.path.join(tmp, "p"))
        p = os.path.join(tmp, "p", "index.html")
        with open(p) as fh:
            body = fh.read()
        with open(p, "w") as fh:
            fh.write(body.replace(" data-el-theme-toggle", ""))
        res = by_id({"checks": check.lint(p)})
        self.assertEqual(res["lint.theme-toggle"]["status"], "warn")
        code, out = run_main("lint", p, "--json")
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out)["profile"], "panel")
        self.assertIn("skipped", run_main("lint", p)[1], "the human summary counts skips")

    def test_apply_profile_keeps_every_id(self):
        checks = [check.result("live.intro", "fail", "x"), check.result("film.still.desktop", "pass", "x"),
                  check.result("lint.theme-toggle", "fail", "x"), check.result("live.hit", "fail", "x")]
        got = {c["id"]: c["status"] for c in check.apply_profile([dict(c) for c in checks], "panel")}
        self.assertEqual(got, {"live.intro": "skip", "film.still.desktop": "skip", "lint.theme-toggle": "warn",
                               "live.hit": "fail"})
        got = {c["id"]: c["status"] for c in check.apply_profile([dict(c) for c in checks], "story")}
        self.assertEqual(got["live.intro"], "fail")
        self.assertEqual(check.resolve_profile("auto", {"data-el-profile": "panel"}), "panel")
        self.assertEqual(check.resolve_profile("story", {"data-el-profile": "panel"}), "story", "the flag wins")
        self.assertEqual(check.resolve_profile("auto", {}), "story")

    def test_opening_url_keeps_the_fragment(self):
        self.assertEqual(check.opening_url("http://h/#a=1"), "http://h/?el-intro#a=1")
        self.assertEqual(check.opening_url("http://h/p?x=1#a"), "http://h/p?x=1&el-intro#a")
        self.assertEqual(check.opening_url("http://h/"), "http://h/?el-intro")
        # negative control: the expression this replaced put the parameter inside the fragment
        url = "http://h/#a=1"
        self.assertNotEqual(url + ("&" if "?" in url else "?") + "el-intro", check.opening_url(url))

    def test_states_and_steps_are_validated(self):
        self.assertEqual(check.parse_states(["empty=?fixture=empty|#empty", "full=/"]),
                         [("empty", "?fixture=empty", "#empty"), ("full", "/", None)])
        for bad in (["empty"], ["=x"], ["a=x", "a=y"], ["bad name=x"]):
            with self.assertRaises(check.UsageError):
                check.parse_states(bad)
        scripts = check.load_steps(os.path.join(PANEL, "steps-good.json"))
        self.assertEqual(scripts[0]["name"], "filter")
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        for body in ('{"steps": [{"jump": "#x"}]}', '{"name": "x"}', '{"steps": [], "devices": ["tv"]}', "not json"):
            path = os.path.join(tmp, "s.json")
            with open(path, "w") as fh:
                fh.write(body)
            with self.assertRaises(check.UsageError, msg=body):
                check.load_steps(path)

    def test_source_parses_as_python_38(self):
        import ast
        for path in (check.__file__, __file__):
            with open(path, encoding="utf-8") as fh:
                src = fh.read()
            ast.parse(src, feature_version=(3, 8))
            for later in ("removeprefix(", "removesuffix(", "BooleanOptionalAction", "functools.cache(", "strict=True"):
                self.assertNotIn(later, src.replace('"%s"' % later, "").replace("(\"%s\"" % later, ""), (path, later))
        # negative control: a 3.10 construct is refused by the same parse
        with self.assertRaises(SyntaxError):
            ast.parse("match x:\n    case 1:\n        pass\n", feature_version=(3, 8))


# ---------------------------------------------------------------------------
# The kit's advice to the agents that use this tool agrees with it (engine/API.md 15.1)


def el_js_hiding_advice(text):
    """Lines (joined per paragraph) that tell an agent to hide something under html.el-js or
    html:not(.el-js) without forbidding it."""
    out = []
    for para in re.split(r"\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)", text):
        flat = " ".join(para.split())
        if re.search(r"html(?:\.el-js|:not\(\.el-js\))", flat) and re.search(r"\b(hide|hides|hidden|display: none|opacity: 0)\b", flat, re.I) \
                and not re.search(r"\b(never|not)\b[^.]*html(?:\.el-js|:not\(\.el-js\))", flat, re.I):
            out.append(flat[:160])
    return out


class KitAdviceTest(unittest.TestCase):
    def docs(self):
        for sub in ("playbook", "crew"):
            for name in sorted(os.listdir(os.path.join(KIT, sub))):
                if name.endswith(".md"):
                    with open(os.path.join(KIT, sub, name), encoding="utf-8") as fh:
                        yield sub + "/" + name, fh.read()

    def test_no_rule_hides_a_tool_part_under_the_engine_class(self):
        for name, text in self.docs():
            self.assertEqual(el_js_hiding_advice(text), [], name)
        with open(os.path.join(KIT, "playbook", "07-panels.md"), encoding="utf-8") as fh:
            panels = fh.read()
        self.assertTrue(re.search(r"never key a\s+hidden tool part on\s+`html\.el-js` or `html:not\(\.el-js\)`", panels))
        budget = panels.split("## Motion budget", 1)[1].split("\n## ", 1)[0]
        self.assertRegex(" ".join(budget.split()), r"held theme .* blurs small and big surfaces on plain tokens")
        # negative controls: advice that hides a tool part under either form is caught
        self.assertTrue(el_js_hiding_advice("- Hide the filter bar under `html:not(.el-js)` until the data loads."))
        self.assertTrue(el_js_hiding_advice("1. Keep rows hidden with `html.el-js tbody { opacity: 0 }`."))
        self.assertFalse(el_js_hiding_advice("- Never hide a part under `html.el-js`."))


# ---------------------------------------------------------------------------
# Browser: the measured checks, each with its negative control


@unittest.skipUnless(browser_available(), "Chrome or Chromium not available (or ELEVATE_SKIP_BROWSER set)")
class BrowserTest(unittest.TestCase):
    # panels ------------------------------------------------------------------

    def bad_panel(self):
        """panel-good with one fault per panel check: no hover state, no focus ring, a control out of
        the Tab order, proportional digits, no noscript message and a loading pill, a toggle that does
        nothing, a stale state that looks like full, a fixed-width table outside its scroller, and a
        see-through sticky header."""
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        dst = os.path.join(tmp, "p")
        shutil.copytree(PANEL, dst)
        edit = lambda name, pairs: self._edit(os.path.join(dst, name), pairs)
        # a face whose default digits are proportional, served beside the page
        shutil.copy(os.path.join(KIT, "fonts", "files", "fraunces-latin-normal.woff2"), os.path.join(dst, "prop.woff2"))
        edit("index.html", [('id="dead"', 'id="dead" tabindex="-1"'),
                            ('<noscript><p>This panel needs JavaScript to read the fleet data.</p></noscript>', ''),
                            ('<span id="status" role="status" hidden></span>', '<span id="status" role="status">Loading</span>'),
                            ('<div class="scroller">', '<div>')])
        edit("panel.css", [("tbody tr:hover td { background: #ffe58a; color: #000; }", ""),
                           ("button:hover { background: #2a2a2a; color: #fff; }", ""),
                           (":focus-visible { outline: 3px solid #b3261e; outline-offset: 2px; }", "*:focus { outline: none; }"),
                           ("th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; }",
                            "@font-face { font-family: Prop; src: url(prop.woff2) format('woff2'); }\n"
                            "td.num { font-family: Prop, serif; font-variant-numeric: proportional-nums oldstyle-nums; }"),
                           ("table { border-collapse: collapse; width: 100%; }", "table { border-collapse: collapse; width: 1500px; }"),
                           ("  background: #fbfaf7; border-bottom", "  background: transparent; border-bottom")])
        edit("panel.js", [("document.documentElement.classList.toggle('dark');", ""),
                          ("if (fx === 'stale') $('stale').hidden = false;", "")])
        return dst

    def _edit(self, path, pairs):
        with open(path, encoding="utf-8") as fh:
            body = fh.read()
        for old, new in pairs:
            self.assertIn(old, body, (path, old))
            body = body.replace(old, new)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(body)

    def test_panel_profile_passes_and_skips_story_checks(self):
        """F1, F5, F6, F7, F8 to F12: a good panel passes every panel check and its story checks are
        a visible skip with a reason; the same page judged as a story fails them."""
        code, out = run_main("live", PANEL, "--json", "--only",
                             "intro,pointer,scroll,hover,keys,dense,theme,widths,list,states,nojs,craft", *PANEL_STATES)
        rep = json.loads(out)
        checks = by_id(rep)
        self.assertEqual(rep["profile"], "panel", "chosen by <html data-el-profile>")
        self.assertEqual(failed_ids(rep["checks"]), set(), json.dumps(rep, indent=1)[:4000])
        self.assertEqual(code, 0)
        for cid in ("live.intro", "live.pointer", "live.states", "live.pinned", "live.axis", "live.nojs-content",
                    "live.strip-cards"):
            self.assertEqual(checks[cid]["status"], "skip", cid)
            self.assertIn("not applicable to a panel", checks[cid]["summary"])
        for cid in ("live.ready", "live.hover-answer", "live.keyboard-reach", "live.focus-visible", "live.focus-in-view",
                    "live.data-text-size", "live.table-numerals", "live.theme", "live.overflow.laptop",
                    "live.overflow.wide", "live.long-list", "live.state-coverage", "live.nojs-shell",
                    "live.text-collision"):
            self.assertEqual(checks[cid]["status"], "pass", (cid, checks[cid]["summary"]))
        # negative control: the same page as a story fails the scroll story
        code, out = run_main("live", PANEL, "--json", "--profile", "story", "--only", "scroll")
        self.assertEqual(code, 1)
        self.assertIn("live.states", failed_ids(json.loads(out)["checks"]))

    def test_panel_checks_fail_on_a_bad_panel(self):
        bad = self.bad_panel()
        code, out = run_main("live", bad, "--json", "--only", "hover,keys,dense,theme,widths,states,nojs,craft",
                             *PANEL_STATES)
        rep = json.loads(out)
        checks = by_id(rep)
        self.assertEqual(code, 1)
        for cid in ("live.hover-answer", "live.keyboard-reach", "live.focus-visible", "live.table-numerals",
                    "live.theme", "live.overflow.laptop", "live.state-coverage", "live.nojs-shell",
                    "live.text-collision"):
            self.assertEqual(checks[cid]["status"], "fail", (cid, checks[cid]["summary"]))
        self.assertEqual(checks["live.overflow.wide"]["status"], "pass", "a 1500 px table fits a 2560 px window")
        self.assertIn("stale", checks["live.state-coverage"]["summary"] + " ".join(checks["live.state-coverage"].get("details", [])))
        self.assertIn("button#dead", checks["live.keyboard-reach"]["summary"])
        self.assertIn("still claims to be loading", checks["live.nojs-shell"]["summary"])

    def test_wait_for_a_selector_that_never_appears_fails(self):
        with unittest.mock.patch.dict(check.THRESHOLDS, {"ready_cap_s": 4}):
            code, out = run_main("live", PANEL, "--json", "--only", "list", "--wait-for", "#never-there")
        rep = json.loads(out)
        self.assertEqual(code, 1)
        self.assertEqual(by_id(rep)["live.ready"]["status"], "fail")
        self.assertIn("never appeared", by_id(rep)["live.ready"]["summary"])

    def test_film_steps_and_states(self):
        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        code, out = run_main("film", PANEL, "--json", "--out", out_dir, "--device", "desktop",
                             "--steps", os.path.join(PANEL, "steps-good.json"), "--state", "empty=?fixture=empty")
        rep = json.loads(out)
        checks = by_id(rep)
        self.assertEqual(code, 0, json.dumps(rep, indent=1)[:3000])
        self.assertEqual(checks["film.steps"]["status"], "pass")
        self.assertEqual(checks["film.still.desktop"]["status"], "skip", "panel profile")
        self.assertEqual(checks["film.ready.desktop"]["status"], "pass")
        names = os.listdir(out_dir)
        self.assertEqual(len([n for n in names if n.startswith("steps-filter-desktop-")]), 4, names)
        self.assertIn("state-empty-desktop.jpg", names)
        # negative controls: a click with no visible answer, and a selector that does not exist
        code, out = run_main("film", PANEL, "--json", "--out", out_dir, "--device", "desktop",
                             "--steps", os.path.join(PANEL, "steps-bad.json"))
        st = by_id(json.loads(out))["film.steps"]
        self.assertEqual(code, 1)
        self.assertEqual(st["status"], "fail")
        text = " ".join(st["details"])
        self.assertIn("no visible answer", text)
        self.assertIn("#no-such-thing", text)

    def test_film_dark_carries_the_scheme_into_state_and_step_loads(self):
        """Kit feedback 1 (Invernadero): with --dark every load of the run, the states and the steps
        included, emulates prefers-color-scheme: dark; the state and step frames say so in their names."""
        seen = []
        real = check.load_ready

        def spy(b, target, dev, wait_for=None, url=None, dark=False, settle_ms=1500):
            got = real(b, target, dev, wait_for, url=url, dark=dark, settle_ms=settle_ms)
            seen.append((url or "main", b.eval("matchMedia('(prefers-color-scheme: dark)').matches")))
            return got

        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        args = ("film", PANEL, "--json", "--out", out_dir, "--device", "desktop",
                "--steps", os.path.join(PANEL, "steps-good.json"), "--state", "empty=?fixture=empty")
        with unittest.mock.patch.object(check, "load_ready", spy):
            code, out = run_main(*(args + ("--dark",)))
        self.assertEqual(code, 0, out[:2000])
        self.assertGreaterEqual(len(seen), 3, seen)
        self.assertTrue(any("fixture=empty" in u for u, _ in seen), seen)
        self.assertTrue(all(dark for _, dark in seen), seen)
        names = os.listdir(out_dir)
        self.assertIn("dark-state-empty-desktop.jpg", names)
        self.assertTrue(any(n.startswith("dark-steps-filter-desktop-") for n in names), names)
        # negative control: the same run without --dark loads every page light
        seen[:] = []
        with unittest.mock.patch.object(check, "load_ready", spy):
            code, out = run_main(*args)
        self.assertEqual(code, 0, out[:2000])
        self.assertTrue(seen and not any(dark for _, dark in seen), seen)
        self.assertIn("state-empty-desktop.jpg", os.listdir(out_dir))
        self.assertNotIn("dark-state-empty-desktop.jpg", os.listdir(out_dir), "frames of the earlier run are cleared")

    def card_table(self, cards):
        """A panel with one table of three numbers aligned to the start: laid out as cards (header
        hidden, rows as flex boxes, the phone layout) or as a plain table with its header."""
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        css = ("body { font: 16px/1.4 sans-serif; margin: 24px; } td { text-align: left; font-variant-numeric: tabular-nums; }\n"
               + ("thead { display: none; } tbody tr { display: flex; gap: 16px; padding: 8px 0; }\n" if cards else ""))
        rows = "".join("<tr><td>Bench %d</td><td>%d.5</td><td>%d</td></tr>" % (i, 10 + i, 40 + i) for i in range(1, 5))
        with open(os.path.join(tmp, "p.css"), "w") as fh:
            fh.write(css)
        with open(os.path.join(tmp, "index.html"), "w") as fh:
            fh.write('<!doctype html><html lang="en" data-el-profile="panel"><head><meta charset="utf-8"><meta name="viewport" '
                     'content="width=device-width"><title>t</title><link rel="stylesheet" href="p.css"></head><body><h1>Benches</h1>'
                     '<table><thead><tr><th>Bench</th><th>Temp</th><th>Moisture</th></tr></thead><tbody>%s</tbody></table>'
                     '</body></html>' % rows)
        return tmp

    def test_table_numerals_skips_a_table_laid_out_as_cards(self):
        """Kit feedback 5: a table with no visible header whose rows are cards has no column to align."""
        code, out = run_main("live", self.card_table(True), "--json", "--only", "dense")
        c = by_id(json.loads(out))["live.table-numerals"]
        self.assertEqual(c["status"], "pass", c)
        self.assertEqual(c["measured"]["card_tables_skipped"], 1, c)
        # negative control: the same numbers in a table with its header shown warn (aligned to the start)
        code, out = run_main("live", self.card_table(False), "--json", "--only", "dense")
        c = by_id(json.loads(out))["live.table-numerals"]
        self.assertEqual(c["status"], "warn", c)
        self.assertEqual(c["measured"]["card_tables_skipped"], 0, c)

    def test_opening_films_a_css_animation_in_page_time(self):
        """F3 sketch C: a bar that grows linearly over 2 s is 25 % grown at 500 ms of page time and
        half grown at 1000 ms, however slow the machine."""
        probe = "document.getElementById('bar').getBoundingClientRect().width / 800"
        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        t = check.Target(os.path.join(FIX, "opening-bar"))
        with t, check.Browser(check.find_chrome(), 300) as b:
            check.enable_domains(b)
            items, values = check.film_opening(b, t, check.DESKTOP, out_dir, "opening-desktop", probe=probe)
            at = dict(zip([ms for _, ms in items], values))
            self.assertLess(at[0], 0.05, at)
            self.assertTrue(0.2 <= at[500] <= 0.3, at)
            self.assertTrue(0.45 <= at[1000] <= 0.55, at)
            # negative control: without the hold the compositor clock runs ahead of the frames' page time
            items, values = check.film_opening(b, t, check.DESKTOP, out_dir, "opening-desktop", freeze=False, probe=probe)
            at = dict(zip([ms for _, ms in items], values))
            self.assertFalse(at[0] < 0.05 and 0.2 <= at[500] <= 0.3 and 0.45 <= at[1000] <= 0.55, at)

    def test_alive_page_passes_all(self):
        out_dir = tempfile.mkdtemp()
        try:
            code, out = run_main("all", os.path.join(FIX, "alive"), "--out", out_dir, "--json")
            rep = json.loads(out)
            checks = by_id(rep)
            self.assertEqual(failed_ids(rep["checks"]), set(), json.dumps(rep, indent=1)[:3000])
            self.assertEqual(code, 0)
            for cid in ("live.intro", "live.pointer", "live.states", "live.pinned", "live.axis",
                        "live.reduced-still", "live.reduced-content", "live.phone-overflow",
                        "live.nojs-content", "live.console", "live.external-requests"):
                self.assertEqual(checks[cid]["status"], "pass", cid)
            self.assertIn(checks["live.pacing"]["status"], ("pass", "warn"))
            for cid in ("film.empty.desktop", "film.empty.phone", "film.still.desktop", "film.still.phone",
                        "live.text-size", "live.text-contrast", "live.text-collision", "live.text-edge"):
                self.assertEqual(checks[cid]["status"], "pass", (cid, checks[cid]["summary"]))
            # the film: frames on both devices and a contact sheet that is itself CSP-clean
            names = os.listdir(out_dir)
            self.assertTrue(any(n.startswith("desktop-") and n.endswith(".jpg") for n in names))
            self.assertTrue(any(n.startswith("phone-") and n.endswith(".jpg") for n in names))
            with open(os.path.join(out_dir, "desktop-000-y0.jpg"), "rb") as fh:
                self.assertEqual(fh.read(2), b"\xff\xd8")
            sheet = {c["id"]: c["status"] for c in check.lint(os.path.join(out_dir, "film.html"))}
            for rule in ("csp-inline-script", "csp-style-attribute", "csp-style-element", "external-host",
                         "missing-asset", "img-alt", "img-dimensions", "meta-viewport", "lang", "one-h1"):
                self.assertEqual(sheet["lint." + rule], "pass", rule)
        finally:
            shutil.rmtree(out_dir)

    def test_static_page_fails_live_with_reasons(self):
        code, out = run_main("live", os.path.join(FIX, "static"), "--json",
                             "--only", "intro,pointer,scroll,nojs")
        rep = json.loads(out)
        self.assertEqual(code, 1)
        self.assertEqual(failed_ids(rep["checks"]),
                         {"live.intro", "live.pointer", "live.states", "live.pinned", "live.axis"})
        for c in rep["checks"]:
            if c["status"] == "fail":
                self.assertTrue(c.get("fix") and c.get("threshold") and c.get("measured") is not None, c["id"])
        self.assertEqual(by_id(rep)["live.nojs-content"]["status"], "pass", "a static page reads without JS")

    def test_reduced_motion_ignored_fails(self):
        code, out = run_main("live", os.path.join(FIX, "reduced-fail"), "--json", "--only", "reduced")
        rep = json.loads(out)
        self.assertEqual(code, 1)
        self.assertEqual(failed_ids(rep["checks"]), {"live.reduced-still"})
        moves = by_id(rep)["live.reduced-still"]["measured"]
        self.assertTrue(any(m["canvas_change"] for m in moves), "the canvas motion is measured")

    def test_phone_overflow_fails(self):
        code, out = run_main("live", os.path.join(FIX, "overflow"), "--json", "--only", "phone")
        rep = json.loads(out)
        self.assertEqual(code, 1)
        self.assertEqual(failed_ids(rep["checks"]),
                         {"live.phone-overflow", "live.phone-taps", "live.phone-text"})
        self.assertIn("div.wide", by_id(rep)["live.phone-overflow"]["summary"])

    def test_fakes_fail_their_checks(self):
        """Audit F5: a loop is not an opening, a DOM follower over a dead canvas is not a field,
        a transparent sticky stage that never changes is not a scene, a timer carousel is not a
        change of axis."""
        code, out = run_main("live", os.path.join(FIX, "fakes"), "--json", "--only", "intro,pointer,scroll")
        rep = json.loads(out)
        self.assertEqual(code, 1)
        failed = failed_ids(rep["checks"])
        self.assertTrue({"live.intro", "live.pointer", "live.pinned", "live.axis"} <= failed, failed)
        checks = by_id(rep)
        self.assertEqual(checks["live.pinned"]["measured"]["inner_states"], 1)
        # the carousel moved while the scroll was still, or came to rest elsewhere after a trip
        self.assertGreater(max(max(r.get("repeat_px", 0), r.get("still_px", 0))
                               for r in checks["live.axis"]["measured"]["revisits"]), 100)
        self.assertEqual(checks["live.console"]["status"], "pass")

    def test_coloured_static_sections_are_not_a_story(self):
        code, out = run_main("live", os.path.join(FIX, "colour-sections"), "--json", "--only", "scroll")
        states = by_id(json.loads(out))["live.states"]
        self.assertEqual(states["status"], "fail")
        self.assertGreaterEqual(states["measured"]["states"], 4, "plenty of colour variety")
        self.assertEqual(states["measured"]["in_place_changes"], 0, "but only plain scrolling")

    def test_flock_that_follows_passes_and_one_that_ignores_does_not(self):
        """Audit F1, with the engine itself loaded from ../../../../engine (audit F8)."""
        code, out = run_main("live", os.path.join(FIX, "flock-follows"), "--json", "--only", "pointer")
        rep = json.loads(out)
        checks = by_id(rep)
        # the engine's fields are stepped at 60 Hz by hand: the same verdict on a loaded machine
        self.assertEqual(checks["live.pointer"]["status"], "pass", checks["live.pointer"]["summary"])
        self.assertTrue(checks["live.pointer"]["measured"]["attempts"][0]["stepped"])
        self.assertEqual(checks["live.failed-requests"]["status"], "pass", "the engine above the page was served")
        self.assertEqual(checks["live.console"]["status"], "pass", "the engine runs under the deployed CSP")
        code, out = run_main("live", os.path.join(FIX, "flock-ignores"), "--json", "--only", "pointer")
        pointer = by_id(json.loads(out))["live.pointer"]
        self.assertNotEqual(pointer["status"], "pass", pointer["summary"])

    @unittest.skipUnless(os.path.isdir(DEMO), "kit/engine/demo not present")
    def test_engine_fields_that_ignore_the_pointer_fail(self):
        """Disagreement with audit F1: the light field never reads the pointer (elevate-fields.js,
        TYPES.light step() uses only scroll and time), so failing it is right."""
        code, out = run_main("live", os.path.join(DEMO, "field-light.html"), "--json", "--only", "pointer")
        pointer = by_id(json.loads(out))["live.pointer"]
        self.assertNotEqual(pointer["status"], "pass", pointer["summary"])

    @unittest.skipUnless(os.path.isdir(DEMO), "kit/engine/demo not present")
    def test_glyph_field_passes_pointer(self):
        code, out = run_main("live", os.path.join(DEMO, "field-glyphs.html"), "--json", "--only", "pointer")
        pointer = by_id(json.loads(out))["live.pointer"]
        self.assertEqual(pointer["status"], "pass", pointer["summary"])

    @unittest.skipUnless(os.path.isfile(os.path.join(DEMO, "field-drift.html")), "kit/engine/demo not present")
    def test_drift_answers_a_sweeping_pointer(self):
        """R6: drift's wind pushes the particles near a moving pointer away (a resting or circling
        pointer barely moves them), so the sweeps must find it."""
        code, out = run_main("live", os.path.join(DEMO, "field-drift.html"), "--json", "--only", "pointer")
        pointer = by_id(json.loads(out))["live.pointer"]
        self.assertEqual(pointer["status"], "pass", pointer["summary"])
        self.assertTrue(pointer["measured"]["best"]["sweep"]["ok"], pointer["summary"])

    def test_a_loop_is_not_an_opening(self):
        """R7: a canvas that flashes for ever, with no opening. The idle page is filmed like the
        opening, for as long, so the loop shows up in both and cannot pass for an opening."""
        code, out = run_main("live", os.path.join(FIX, "loop-only"), "--json", "--only", "intro")
        intro = by_id(json.loads(out))["live.intro"]
        self.assertEqual(intro["status"], "fail", intro["summary"])
        self.assertGreater(intro["measured"]["idle_frames"], intro["measured"]["frames"] // 2,
                           "the idle film is sampled as densely as the opening")

    def test_phone_text_marquee_is_fine_and_a_masked_headline_is_not(self):
        """Audit F10, and why the mask exemption is narrow: overflow: hidden on a section hides
        the end of a nowrap headline just as surely as the screen edge does."""
        code, out = run_main("live", os.path.join(FIX, "masked-headline"), "--json", "--only", "phone")
        text = by_id(json.loads(out))["live.phone-text"]
        self.assertEqual(text["status"], "fail")
        self.assertIn("runs off the screen edge", text["summary"])
        if os.path.isfile(os.path.join(DEMO, "reveal.html")):
            code, out = run_main("live", os.path.join(DEMO, "reveal.html"), "--json", "--only", "phone")
            self.assertEqual(by_id(json.loads(out))["live.phone-text"]["status"], "pass", "the engine marquee")

    def test_craft_checks_catch_the_audited_text_and_strip_faults(self):
        """Small and faint body copy, two overprinted headlines, text cut by the edge for good, and a
        row of equal cards; the control page has none of them."""
        code, out = run_main("live", os.path.join(FIX, "craft-bad"), "--json", "--only", "craft")
        bad = by_id(json.loads(out))
        self.assertEqual(code, 1)
        for cid in ("live.text-size", "live.text-contrast", "live.text-collision", "live.text-edge", "live.strip-cards"):
            self.assertEqual(bad[cid]["status"], "fail", (cid, bad[cid]["summary"]))
        code, out = run_main("live", os.path.join(FIX, "craft-good"), "--json", "--only", "craft")
        good = by_id(json.loads(out))
        for cid in ("live.text-size", "live.text-contrast", "live.text-collision", "live.text-edge", "live.strip-cards"):
            self.assertEqual(good[cid]["status"], "pass", (cid, good[cid]["summary"]))
        self.assertEqual(code, 0)

    def test_gpu_checks_catch_what_only_a_real_graphics_card_shows(self):
        """Selva's descent blinked on a real GPU (14 Dec 2026) and on no headless capture: a mask on a
        moving strip, a moving strip four screens tall and a filter written every scroll frame all
        fail; the control, with the mask baked, the strip in two pieces and an opacity crossfade, passes."""
        ids = ("live.gpu-effects", "live.gpu-layer-size", "live.filter-churn")
        code, out = run_main("live", os.path.join(FIX, "gpu-bad"), "--json", "--only", "gpu")
        bad = by_id(json.loads(out))
        self.assertEqual(code, 1)
        for cid in ids:
            self.assertEqual(bad[cid]["status"], "warn" if cid == "live.gpu-layer-size" else "fail",
                             (cid, bad[cid]["summary"]))
        self.assertIn("strip.masked", bad["live.gpu-effects"]["summary"])
        self.assertIn("strip.tall", bad["live.gpu-layer-size"]["summary"])
        self.assertIn("sun.churn", bad["live.filter-churn"]["summary"])
        code, out = run_main("live", os.path.join(FIX, "gpu-good"), "--json", "--only", "gpu")
        good = by_id(json.loads(out))
        for cid in ids:
            self.assertEqual(good[cid]["status"], "pass", (cid, good[cid]["summary"]))
        self.assertEqual(code, 0)

    def test_gpu_memory_counts_tiles_and_canvas_textures(self):
        """Selva's descent kept blinking on an Apple Silicon Mac after every mask was gone: about
        320 MB of tiles at one scroll position on a 2x screen. Seven moving strips, three turned
        leaves a screen wide and a sun scaled from 3, all painted, fail and are named; the control,
        the same layers and moves with the art in canvases of 512 pixels, passes."""
        code, out = run_main("live", os.path.join(FIX, "gpu-memory-bad"), "--json", "--only", "gpu")
        bad = by_id(json.loads(out))["live.gpu-memory"]
        self.assertEqual((code, bad["status"]), (1, "fail"), bad["summary"])
        self.assertGreater(bad["measured"]["peak_mb"], check.THRESHOLDS["gpu_mem_fail_mb"])
        self.assertIn("div.strip", bad["summary"])
        self.assertEqual(len(bad["measured"]["largest"]), 5)
        code, out = run_main("live", os.path.join(FIX, "gpu-memory-good"), "--json", "--only", "gpu")
        good = by_id(json.loads(out))
        self.assertEqual(good["live.gpu-memory"]["status"], "pass", good["live.gpu-memory"]["summary"])
        self.assertLess(good["live.gpu-memory"]["measured"]["peak_mb"], check.THRESHOLDS["gpu_mem_warn_mb"])
        self.assertEqual(code, 0, [c["summary"] for c in good.values() if c["status"] == "fail"])

    def test_hit_check_finds_controls_under_invisible_layers(self):
        """An opacity-0 layer over the hero buttons and a transparent sheet over a later link fail;
        the control page, with the same layers at pointer-events: none, passes."""
        code, out = run_main("live", os.path.join(FIX, "hit-bad"), "--json", "--only", "hit")
        bad = by_id(json.loads(out))["live.hit"]
        self.assertEqual((code, bad["status"]), (1, "fail"), bad["summary"])
        text = " ".join(bad["details"])
        for need in ("'Reserve one'", "'Watch'", "'Back to the top'", "under dd", "under div.sheet", "desktop", "phone"):
            self.assertIn(need, text)
        code, out = run_main("live", os.path.join(FIX, "hit-good"), "--json", "--only", "hit")
        good = by_id(json.loads(out))["live.hit"]
        self.assertEqual((code, good["status"]), (0, "pass"), good["summary"])
        self.assertGreater(good["measured"]["targets"], 4)

    def test_film_out_never_writes_inside_the_kit(self):
        kit = os.path.dirname(os.path.dirname(HERE))
        self.assertEqual(check.film_out(None, cwd=self.tmpdir()), os.path.join(os.path.realpath(self.tmpdir()), ".elevate-film"))
        inside = check.film_out(None, cwd=kit)
        self.assertFalse(os.path.realpath(inside).startswith(os.path.realpath(kit) + os.sep), inside)
        with self.assertRaises(check.UsageError):
            check.film_out("elevate-film", cwd=kit)
        with self.assertRaises(check.UsageError):
            check.film_out(os.path.join(kit, "examples", "x", "film"))

    def tmpdir(self):
        if not hasattr(self, "_tmp"):
            self._tmp = tempfile.mkdtemp()
            self.addCleanup(shutil.rmtree, self._tmp, True)
        return self._tmp

    def test_film_flags_empty_screens_and_dead_stretches(self):
        out_dir = tempfile.mkdtemp()
        try:
            code, out = run_main("film", os.path.join(FIX, "dead-screens"), "--out", out_dir, "--json", "--device", "desktop")
            res = by_id(json.loads(out))
            self.assertEqual(res["film.empty.desktop"]["status"], "fail")
            self.assertEqual(res["film.still.desktop"]["status"], "fail")
            self.assertNotIn("film.empty.phone", res, "--device desktop films one device")
        finally:
            shutil.rmtree(out_dir)

    def test_timeout_is_reported_as_such(self):
        """Audit F4: the watchdog's kill says so, in JSON, with exit 3."""
        code, out = run_main("live", os.path.join(FIX, "alive"), "--json", "--timeout", "6")
        rep = json.loads(out)
        self.assertEqual(code, 3)
        self.assertIn("--timeout", rep["error"])

    @unittest.skipUnless(os.path.isdir("/proc"), "needs /proc to find the browser processes")
    def test_sigterm_leaves_no_browser_behind(self):
        """Audit F6: a CI cancel or a closed terminal must not leave Chrome and its profile."""
        script = os.path.join(KIT, "tools", "check.py")
        proc = subprocess.Popen([sys.executable, script, "live", os.path.join(FIX, "alive"), "--json", "--only", "pointer"],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        profile = None
        deadline = time.time() + 40
        while time.time() < deadline and not profile:
            time.sleep(0.5)
            for pid, args in processes():
                if parent_of(pid) == proc.pid and "--user-data-dir=" in args:
                    profile = args.split("--user-data-dir=")[1].split("\0")[0]
        self.assertTrue(profile, "the browser did not start")
        time.sleep(2)
        proc.send_signal(signal.SIGTERM)
        proc.wait(30)
        time.sleep(1)
        left = [pid for pid, args in processes() if profile in args]
        self.assertEqual(left, [], "browser processes left behind")
        self.assertFalse(os.path.exists(profile), "profile left behind")


# ---------------------------------------------------------------------------
# The kit gaps of the first panel audit (Invernadero, round 1)

GAPS = os.path.join(FIX, "panel-gaps")


class KitGapsTest(unittest.TestCase):
    """No browser: the step fields, the state names and the help text."""

    def write(self, body):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        path = os.path.join(tmp, "s.json")
        with open(path, "w") as fh:
            fh.write(json.dumps(body))
        return path

    def test_drag_tap_swipe_steps_are_validated(self):
        good = {"steps": [{"drag": "#k", "by": [200, 0], "moves": 8, "shot_held": "held"},
                          {"drag": [10, 20], "to": "#v"}, {"tap": "#b", "expect": "none"},
                          {"swipe": "#k", "by": [-50, 0], "at": [0.1, 0.5]}]}
        self.assertEqual(len(check.load_steps(self.write(good))[0]["steps"]), 4)
        self.assertEqual(len(check.load_steps(os.path.join(GAPS, "steps-hand.json"))[0]["steps"]), 9)
        # negative controls: each malformed field is refused before a browser starts
        for bad in ({"drag": "#k"}, {"drag": "#k", "by": [1, 2], "to": "#v"}, {"drag": "#k", "by": "right"},
                    {"drag": 5, "by": [1, 0]}, {"swipe": "#k", "by": [1, 0], "moves": 0},
                    {"tap": "#b", "at": [2, 0]}, {"click": "#b", "expect": "change"}):
            with self.assertRaises(check.UsageError, msg=bad):
                check.load_steps(self.write({"steps": [bad]}))

    def test_failing_counts_as_error(self):
        self.assertEqual(check.states_not_declared(["empty", "loading", "failing", "stale"]), ([], []))
        self.assertEqual(check.states_not_declared(["empty", "loading", "error"]), ([], ["stale"]))
        # negative controls: a name outside the list is not counted, and both names of one state are refused
        self.assertEqual(check.states_not_declared(["empty", "loading", "broken"]), (["error"], ["stale"]))
        for pair in (["failing=?a", "error=?b"], ["error=?b", "failing=?a"]):
            with self.assertRaises(check.UsageError):
                check.parse_states(pair)

    def test_help_names_the_new_steps_states_and_selectors(self):
        for cmd, words in (("film", ("drag", "tap", "swipe", "expect", "--device wins", "selectors")),
                           ("live", ("failing is the same state", "phone-text", "text-collision")),
                           ("selectors", ("--device",))):
            out = io.StringIO()
            with contextlib.redirect_stdout(out), self.assertRaises(SystemExit):
                check.parse_args([cmd, "--help"])
            text = " ".join(out.getvalue().split())
            for w in words:
                self.assertIn(w, text, (cmd, w))
        # the crew says the same: one list of state names, and where selectors come from
        with open(os.path.join(KIT, "crew", "tool.md"), encoding="utf-8") as fh:
            tool = fh.read()
        self.assertIn("`failing` is the same state", tool)
        for name in ("tool.md", "creativity-auditor.md", "reviewer.md"):
            with open(os.path.join(KIT, "crew", name), encoding="utf-8") as fh:
                self.assertIn("check.py selectors", " ".join(fh.read().split()), name)


def chrome_busy():
    """Another check.py Chrome on this machine (pids of its main process): wait, one at a time."""
    return [pid for pid, args in processes() if "--user-data-dir=" in args and "elevate-check-" in args
            and "--type=" not in args]


@unittest.skipUnless(browser_available(), "Chrome or Chromium not available (or ELEVATE_SKIP_BROWSER set)")
class KitGapsBrowserTest(unittest.TestCase):
    def setUp(self):
        deadline = time.time() + 120  # other agents' runs may hold it for long: wait a little, then share
        while chrome_busy() and time.time() < deadline:
            time.sleep(5)

    def test_film_steps_drag_tap_swipe_and_repeat(self):
        """Gap 1: a drag (pointer, with a shot while held), a swipe and a tap by touch, judged like a
        click; a repeated click at an end stop warns; a tint under the pixel tolerance answers;
        --device wins over the script's devices."""
        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        code, out = run_main("film", GAPS, "--json", "--out", out_dir, "--device", "desktop",
                             "--steps", os.path.join(GAPS, "steps-hand.json"))
        rep = json.loads(out)
        st = by_id(rep)["film.steps"]
        self.assertEqual(st["status"], "warn", json.dumps(st, indent=1))
        self.assertEqual(code, 0)
        self.assertEqual(st["measured"]["problems"], 0, st)
        self.assertEqual(st["measured"]["runs"], 1, "the phone run of the script is left out by --device")
        text = " ".join(st["details"])
        self.assertIn("answered earlier", text)
        self.assertIn("skipped, not in --device", text)
        names = os.listdir(out_dir)
        self.assertTrue(any(n.endswith("-held.jpg") for n in names), names)
        # negative controls: a knob that takes no drag, a row with no hover state, a swipe on the dead knob
        code, out = run_main("film", GAPS, "--json", "--out", out_dir, "--device", "desktop",
                             "--steps", os.path.join(GAPS, "steps-dead.json"))
        st = by_id(json.loads(out))["film.steps"]
        self.assertEqual(code, 1)
        self.assertEqual(st["status"], "fail")
        self.assertEqual(st["measured"]["problems"], 3, st)
        self.assertIn("no visible answer", " ".join(st["details"]))

    def test_opening_virtual_time_does_not_leak(self):
        """Gap 2: after film --opening, a later load runs on a real clock; an idle timer an hour away
        is not jumped to. Negative control: the same page without a fresh page jumps."""
        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        t = check.Target(GAPS)

        def clock(b):
            b.pump(1.5)  # wall time with the page idle: a virtual clock jumps to its next timer meanwhile
            return b.eval("performance.now()")
        with t, check.Browser(check.find_chrome(), 300) as b:
            check.enable_domains(b)
            check.film_opening(b, t, check.DESKTOP, out_dir, "opening-desktop")
            check.load_ready(b, t, check.DESKTOP, "#ready", settle_ms=200)
            leaked = clock(b)
            b.fresh_page()
            b.listeners.remove(b.inflight)
            check.enable_domains(b)
            check.load_ready(b, t, check.DESKTOP, "#ready", settle_ms=200)
            real = clock(b)
        self.assertGreater(leaked, 3600000, "the control: the virtual clock jumps to the idle timer")
        self.assertLess(real, 120000, "a fresh page counts real time")
        # and the film run does it on its own: the ready wait after --opening is in real milliseconds
        code, out = run_main("film", GAPS, "--json", "--out", out_dir, "--device", "desktop", "--opening")
        ready = by_id(json.loads(out))["film.ready.desktop"]
        ms = int(re.search(r"after (\d+) ms", ready["summary"]).group(1))
        self.assertLess(ms, 120000, ready)

    def test_text_checks_run_on_every_state(self):
        """Gap 3: an overprint in one state and an aria-hidden readout cut by the phone's edge in
        another fail text-collision and phone-text; the default state alone passes both."""
        code, out = run_main("live", GAPS, "--json", "--only", "phone,craft")
        checks = by_id(json.loads(out))
        for cid in ("live.phone-text", "live.text-collision"):
            self.assertEqual(checks[cid]["status"], "pass", (cid, checks[cid]["summary"]))
        code, out = run_main("live", GAPS, "--json", "--only", "phone,craft",
                             "--state", "cut=?fixture=cut", "--state", "overprint=?fixture=overprint")
        checks = by_id(json.loads(out))
        self.assertEqual(code, 1)
        self.assertEqual(checks["live.phone-text"]["status"], "fail", checks["live.phone-text"])
        self.assertIn("state cut", checks["live.phone-text"]["summary"])
        clipped = " ".join(checks["live.phone-text"]["details"])
        self.assertIn("runs off the screen edge", clipped, "the aria-hidden readout")
        self.assertIn("its ground runs off the screen edge", clipped, "a pill whose words fit, its ground cut")
        self.assertEqual(checks["live.text-collision"]["status"], "fail", checks["live.text-collision"])
        self.assertIn("state overprint", checks["live.text-collision"]["summary"])
        self.assertEqual(checks["live.text-edge"]["status"], "fail", checks["live.text-edge"])
        # note 18: the count of each state, so a baseline with fewer states can be compared
        self.assertEqual(checks["live.phone-text"]["measured"]["per_state"]["default"], 0)
        self.assertGreaterEqual(checks["live.phone-text"]["measured"]["per_state"]["cut"], 1)
        self.assertIn("(by state: default 0, cut ", checks["live.phone-text"]["summary"])
        self.assertEqual(checks["live.text-collision"]["per_state"]["default"], 0)
        self.assertGreaterEqual(checks["live.text-collision"]["per_state"]["overprint"], 1)
        self.assertIn("by state: default 0", checks["live.text-collision"]["summary"])

    def test_selectors_lists_the_controls(self):
        """Gap 5: every visible control with a selector that matches it alone, its role and what the
        hand can do; a hidden control is counted, not listed."""
        code, out = run_main("selectors", GAPS, "--json")
        self.assertEqual(code, 0, out[:2000])
        rep = json.loads(out)
        rows = {c["selector"]: c for c in rep["controls"]}
        self.assertIn("drag", rows["#knob"]["hand"])
        self.assertEqual(rows["#knob"]["role"], "slider")
        self.assertEqual(rows["#knob"]["name"], "Water-at line")
        self.assertIn("click", rows["#back"]["hand"])
        self.assertGreaterEqual(rep["hidden"], 1)
        self.assertNotIn("Never shown", [c["name"] for c in rep["controls"]])
        log = [c for c in rep["controls"] if c["name"] == "Log"]
        self.assertEqual(len(log), 1, rep["controls"])
        # each selector, even a path for a control with no id, matches exactly one element
        t = check.Target(GAPS)
        with t, check.Browser(check.find_chrome(), 300) as b:
            check.enable_domains(b)
            check.load_ready(b, t, check.DESKTOP, "#ready", settle_ms=200)
            for sel in rows:
                self.assertEqual(b.eval("document.querySelectorAll(%s).length" % json.dumps(sel)), 1, sel)
            # negative control: a selector that is not unique is caught by the same count
            self.assertGreater(b.eval("document.querySelectorAll('td').length"), 1)


# ---------------------------------------------------------------------------
# The second tool field test (2.1.1): film steps, states by steps, text counts, the lock, jscheck

FIELD = os.path.join(FIX, "field-steps")
HANG = os.path.join(FIX, "api-hang")


class FieldTest2Test(unittest.TestCase):
    """No browser: step fields, keys, states by steps, help texts, the lint hint, the lock, output."""

    def tmp(self):
        d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, d)
        return d

    def write(self, body, name="s.json"):
        path = os.path.join(self.tmp(), name)
        with open(path, "w") as fh:
            fh.write(body if isinstance(body, str) else json.dumps(body))
        return path

    def test_keys_with_modifiers(self):
        self.assertEqual(check.parse_key("Shift+Tab"), (["shift"], "Tab"))
        self.assertEqual(check.parse_key("Ctrl+Alt+a"), (["ctrl", "alt"], "a"))
        self.assertEqual(check.parse_key("+"), ([], "+"))
        self.assertEqual(check.parse_key("Ctrl++"), (["ctrl"], "+"))
        self.assertEqual(check.parse_key("Enter"), ([], "Enter"))
        # negative controls: an unknown modifier, an unknown key, a modifier with no key
        for bad in ("Hyper+Tab", "Shift+Tabb", "Shift+"):
            with self.assertRaises(check.UsageError, msg=bad):
                check.parse_key(bad)

    def test_new_step_fields_are_validated(self):
        good = {"wait_ready": False, "steps": [
            {"select": "#s", "value": "a"}, {"select": "#s", "label": "A"}, {"focus": "#f"}, {"clear": "#q"},
            {"move": [10, 20]}, {"move": "away"}, {"move": "#row"}, {"key": "Shift+Tab"}, {"navigate": "#acct=2"},
            {"hover": "#row", "region": "#chart"}, {"click": "#chip", "region": [0, 0, 100, 40]},
            {"shot": "first", "blur": 8}]}
        self.assertEqual(len(check.load_steps(self.write(good))[0]["steps"]), 12)
        self.assertEqual(len(check.load_steps(os.path.join(FIELD, "steps-new.json"))[0]["steps"]), 12)
        # negative controls: each malformed new field is refused before a browser starts
        for bad in ({"select": "#s"}, {"select": "#s", "value": "a", "label": "A"}, {"select": "#s", "value": 3},
                    {"focus": ""}, {"clear": [1, 2]}, {"move": "nowhere at all["[:0]}, {"move": [1]},
                    {"key": "Super+Tab"}, {"navigate": ""}, {"hover": "#r", "region": [0, 0, 0, 10]},
                    {"hover": "#r", "region": 5}, {"shot": "x", "blur": 0}, {"click": "#c", "blur": 4}):
            with self.assertRaises(check.UsageError, msg=bad):
                check.load_steps(self.write({"steps": [bad]}))
        with self.assertRaises(check.UsageError):
            check.load_steps(self.write({"wait_ready": "no", "steps": [{"wait": 1}]}))

    def test_a_state_reached_by_steps(self):
        states = check.parse_states(["stale=@" + os.path.join(FIELD, "stale-steps.json") + "|#stale-banner",
                                     "empty=?fixture=empty"])
        self.assertEqual(states[0][0], "stale")
        self.assertEqual(states[0][2], "#stale-banner")
        self.assertEqual(states[0].script["steps"][0], {"click": "#go-stale"})
        self.assertIsNone(states[1].script)
        self.assertEqual(states[1], ("empty", "?fixture=empty", None), "the URL form is unchanged")
        # negative controls: a missing file, a file with two scripts, a file with a bad step
        two = self.write([{"steps": [{"wait": 1}]}, {"steps": [{"wait": 1}]}])
        bad = self.write({"steps": [{"jump": "#x"}]})
        for spec in ("stale=@/no/such/steps.json", "stale=@" + two, "stale=@" + bad, "stale=@"):
            with self.assertRaises(check.UsageError, msg=spec):
                check.parse_states([spec])

    def test_per_state_counts(self):
        self.assertEqual(check.per_state_text({"default": 3, "stale": 2}), " (by state: default 3, stale 2)")
        self.assertEqual(check.per_state_text({"default": 3}), "", "no state declared: nothing to compare")

    def test_help_names_the_new_flags_steps_and_devices(self):
        for cmd, words in (("film", ("select", "\"value\"", "\"label\"", "focus", "clear", "move", "Shift+Tab", "region",
                                     "already pressed", "navigate", "blur", "wait_ready", "dark-<device>-NNN-y<scroll>.jpg",
                                     "state-<name>-<device>.jpg", "tablet 820x1180", "small 1024x768", "zoom200", "NAME=@FILE",
                                     "--no-browser-lock", "waited N s for the browser")),
                           ("live", ("NAME=@FILE", "by state", "per_state")),
                           ("selectors", ("--all", "--match", "tablet")),
                           ("jscheck", ("SyntaxError", "--module", "never run"))):
            out = io.StringIO()
            with contextlib.redirect_stdout(out), self.assertRaises(SystemExit):
                check.parse_args([cmd, "--help"])
            text = " ".join(out.getvalue().split())
            for w in words:
                self.assertIn(w, text, (cmd, w))
        for name in ("tablet", "small", "zoom200"):
            self.assertIn(name, check.DEVICES)
        self.assertEqual(check.base_id("film.still.zoom200"), "film.still")

    def test_lint_hint_when_every_asset_is_missing(self):
        app = self.tmp()
        os.makedirs(os.path.join(app, "templates"))
        os.makedirs(os.path.join(app, "static"))
        with open(os.path.join(app, "templates", "index.html"), "w") as fh:
            fh.write('<!doctype html><html lang="en" data-el-profile="panel"><head><meta charset="utf-8">'
                     '<meta name="viewport" content="width=device-width, initial-scale=1"><title>T</title>'
                     '<link rel="stylesheet" href="/static/app.css"><script src="/static/app.js" defer></script>'
                     '</head><body><h1>T</h1><button type="button" data-el-mode-toggle>Theme</button></body></html>')
        for name, body in (("app.css", "@media (prefers-reduced-motion: reduce) { * { animation: none; } }"),
                           ("app.js", "1;")):
            with open(os.path.join(app, "static", name), "w") as fh:
                fh.write(body)
        code, out = run_main("lint", os.path.join(app, "templates"), "--json")
        miss = by_id(json.loads(out))["lint.missing-asset"]
        self.assertEqual(miss["status"], "fail")
        self.assertIn("--root", miss["hint"])
        self.assertIn("--map /static=", miss["hint"])
        code, human = run_main("lint", os.path.join(app, "templates"))
        self.assertEqual(" ".join(human.split()).count("Pass --root"), 1, "one hint, not one per asset")
        # negative control: with the folders the URLs come from, nothing is missing and there is no hint
        code, out = run_main("lint", os.path.join(app, "templates"), "--json", "--root", app,
                             "--map", "/static=" + os.path.join(app, "static"))
        miss = by_id(json.loads(out))["lint.missing-asset"]
        self.assertEqual(miss["status"], "pass", miss)
        self.assertNotIn("hint", miss)
        # and one missing file among several found is a broken path, not a template: no hint
        with open(os.path.join(app, "static", "page.html"), "w") as fh:
            fh.write('<!doctype html><html lang="en"><head><link rel="stylesheet" href="app.css">'
                     '<script src="gone.js"></script></head><body><h1>x</h1></body></html>')
        code, out = run_main("lint", os.path.join(app, "static", "page.html"), "--json")
        self.assertNotIn("hint", by_id(json.loads(out))["lint.missing-asset"])

    def test_browser_lock_waits_and_says_so(self):
        path = os.path.join(self.tmp(), "browser.lock")
        holder = subprocess.Popen(
            [sys.executable, "-c", "import sys, time; sys.path.insert(0, %r); import check; "
             "check.browser_lock_acquire(%r); print('held', flush=True); time.sleep(2.5)" % (os.path.dirname(HERE), path)],
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        self.addCleanup(holder.stdout.close)
        self.addCleanup(holder.wait)
        self.assertEqual(holder.stdout.readline().strip(), b"held")
        said = []
        saved = dict(check.BROWSER_LOCK)
        self.addCleanup(check.BROWSER_LOCK.update, saved)
        # negative control first: turned off, it does not wait for the holder
        check.BROWSER_LOCK.update(enabled=False, depth=0, fh=None)
        t0 = time.time()
        self.assertEqual(check.browser_lock_acquire(path, say=said.append), 0.0)
        self.assertLess(time.time() - t0, 0.5)
        check.BROWSER_LOCK.update(enabled=True)
        with unittest.mock.patch.dict(os.environ, {"ELEVATE_NO_BROWSER_LOCK": ""}):
            waited = check.browser_lock_acquire(path, poll=0.1, say=said.append)
            try:
                self.assertGreaterEqual(waited, 1.0)
                self.assertTrue(any("another check.py run holds the browser" in m for m in said), said)
                self.assertTrue(any(re.match(r"check\.py: waited \d+ s for the browser", m) for m in said), said)
                self.assertEqual(check.browser_lock_acquire(path, say=said.append), 0.0, "re-entrant in one process")
                check.browser_lock_release()
            finally:
                check.browser_lock_release()
        self.assertEqual(check.BROWSER_LOCK["depth"], 0)

    def test_output_is_line_flushed(self):
        code = ("import sys; sys.path.insert(0, %r); import check; %s"
                "print(sys.stdout.line_buffering, sys.stderr.line_buffering)" % (os.path.dirname(HERE), "%s"))
        on = subprocess.run([sys.executable, "-c", code % "check.line_flush(); "], stdout=subprocess.PIPE).stdout
        off = subprocess.run([sys.executable, "-c", code % ""], stdout=subprocess.PIPE).stdout
        self.assertEqual(on.split(), [b"True", b"True"])
        self.assertEqual(off.split(), [b"False", b"False"], "the control: a pipe is block buffered by default")
        # in a log file, progress is one line per message with the time; on a terminal it overwrites
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            check.progress("film desktop 1/9", same_line=True)
            check.progress("film desktop 2/9", same_line=True)
            check.progress_end()
        lines = err.getvalue().splitlines()
        self.assertEqual(len(lines), 2, lines)
        self.assertNotIn("\r", err.getvalue())

        class Tty(io.StringIO):
            def isatty(self):
                return True
        tty = Tty()
        with contextlib.redirect_stderr(tty):
            check.progress("film desktop 1/9", same_line=True)
            check.progress_end()
        self.assertIn("\r", tty.getvalue())

    def test_selectors_match_and_truncation(self):
        rows = [{"selector": "#c%d" % i, "tag": "button", "role": "button", "name": "Chip %d" % i, "box": [0, i, 10, 10],
                 "first_screen": True, "hand": "click", "aria_hidden": False, "why": "control"} for i in range(130)]
        rows.append({"selector": "#chart rect.hit[data-i=\"3\"]", "tag": "rect", "role": "", "name": "", "box": [0, 0, 5, 5],
                     "first_screen": True, "hand": "hover click", "aria_hidden": False, "why": "svg hit target"})
        self.assertEqual(len(check.match_controls(rows, ".HIT")), 1)
        self.assertEqual(len(check.match_controls(rows, "chip 12")), 11, "Chip 12 and Chip 120 to 129")
        self.assertEqual(check.match_controls(rows, "#c129")[0]["name"], "Chip 129")
        rep = {"url": "u", "device": "desktop", "viewport": [1440, 900], "controls": rows, "hidden": 4}
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            check.print_controls(rep)
        text = out.getvalue()
        self.assertIn("11 more not printed: --all", text)
        self.assertIn("--match TEXT", text)
        self.assertIn("4 hidden (--all lists them, with why)", text)
        # negative control: with --all every row is printed and nothing is said to be left out
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            check.print_controls(dict(rep, all=True))
        self.assertNotIn("more not printed", out.getvalue())
        self.assertIn("#c129", out.getvalue())

    def test_module_detection(self):
        self.assertTrue(check.is_module_source("a.mjs", "1;"))
        self.assertTrue(check.is_module_source("a.js", "// x\nimport { a } from './b.js';\n"))
        self.assertTrue(check.is_module_source("a.js", "export const a = 1;\n"))
        # negative controls: a dynamic import and the word in a comment are a classic script
        self.assertFalse(check.is_module_source("a.js", "import('./b.js').then(f);\n"))
        self.assertFalse(check.is_module_source("a.js", "/* import { a } from 'b' */\nvar x = 1;\n"))


@unittest.skipUnless(browser_available(), "Chrome or Chromium not available (or ELEVATE_SKIP_BROWSER set)")
class FieldTest2BrowserTest(unittest.TestCase):
    """Few runs on purpose: headless Chrome here is software-rendered, slow and shared."""

    def test_new_steps_and_a_state_reached_by_steps(self):
        """Notes 11-14, 4b: select by label and by value, clear, focus, Shift+Tab, a neutral move, a hash
        navigation, a blurred shot, an answer drawn in the chart judged with "region", a click on a
        pressed chip and the option already chosen as notes; a state reached by a click is filmed."""
        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        t0 = time.time()
        code, out = run_main("film", FIELD, "--json", "--out", out_dir, "--device", "desktop",
                             "--steps", os.path.join(FIELD, "steps-new.json"),
                             "--state", "stale=@" + os.path.join(FIELD, "stale-steps.json"))
        rep = json.loads(out)
        st = by_id(rep)["film.steps"]
        self.assertEqual(st["status"], "pass", json.dumps(st, indent=1))
        self.assertLess(time.time() - t0, 300, "a hash navigation must not wait 45 s for a load")
        text = " ".join(st["details"])
        self.assertIn('aria-pressed="true" before the step (a note, not a problem)', text)
        self.assertIn("the option was already chosen", text)
        self.assertRegex(text, r'"region": "#chart"}: [\d.]+ % changed, [\d.]+ levels near the target, region')
        names = os.listdir(out_dir)
        for n in ("steps-new-desktop-01-sorted.jpg", "steps-new-desktop-02-blurred.jpg", "state-stale-desktop.jpg"):
            self.assertIn(n, names)
        # negative controls: the same row hover without its region, a missing option, a focus on a <p>
        code, out = run_main("film", FIELD, "--json", "--out", out_dir, "--device", "desktop",
                             "--steps", os.path.join(FIELD, "steps-new-bad.json"))
        st = by_id(json.loads(out))["film.steps"]
        self.assertEqual(code, 1)
        self.assertEqual(st["measured"]["problems"], 3, st)
        text = " ".join(st["details"])
        self.assertIn("no visible answer", text)
        self.assertIn('"region": "<selector>"', text)
        self.assertIn('has no option with value "no-such-option"', text)
        self.assertIn("does not take focus", text)

    def test_page_level_behaviours_in_one_browser(self):
        """Notes 12, 15, 17, 18, 19 against one page: Shift+Tab goes back, a hash-only navigation keeps the
        document and returns at once, closed details and visually hidden text are not visible text, an
        aria-busy table in static HTML is not loading, and SVG hit shapes are listed."""
        t = check.Target(FIELD)
        with t, check.Browser(check.find_chrome(), 300) as b:
            check.enable_domains(b)
            check.load_ready(b, t, check.DESKTOP, "#ready", settle_ms=200)
            b.eval("document.getElementById('b2').focus()")
            b.key("Shift+Tab")
            self.assertEqual(b.eval("document.activeElement.id"), "b1")
            b.eval("document.getElementById('b2').focus()")
            b.key("Tab")
            self.assertEqual(b.eval("document.activeElement.id"), "b3", "the control: Tab alone goes forward")
            # a hash-only change: the same document (the marker survives), back at once
            b.eval("window.__marker = 7")
            t0 = time.time()
            b.navigate(t.url + "#acct=7")
            self.assertLess(time.time() - t0, 10)
            self.assertEqual(b.eval("[window.__marker, document.getElementById('hashout').textContent]"),
                             [7, "Account acct=7"])
            # the control: another query is a new document, waited for (the marker is gone)
            b.navigate(t.url + "?r=1")
            self.assertIsNone(b.eval("window.__marker === undefined ? null : window.__marker"))
            check.load_ready(b, t, check.DESKTOP, "#ready", settle_ms=200)

            def texts():
                m = b.eval(check.JS_TEXT_AUDIT % (0, check.THRESHOLDS["text_opaque"],
                                                  check.THRESHOLDS["text_collision_share"], 1))
                return " | ".join(i[2] for i in m["items"])
            seen = texts()
            self.assertNotIn("The long story", seen)
            self.assertNotIn("Screen reader note", seen)
            self.assertIn("More about the benches", seen, "a closed details still shows its summary")
            phone = b.eval(check.JS_PHONE % (2, 40, 1))
            self.assertNotIn("Screen reader", json.dumps(phone["clipped"]))
            # negative control: opened, and unclipped, the same texts count
            b.eval("document.getElementById('more').open = true; "
                   "document.querySelector('.sr').style.setProperty('clip-path', 'none')")
            seen = texts()
            self.assertIn("The long story", seen)
            self.assertIn("Screen reader note", seen)
            rows = b.eval(check.JS_CONTROLS % "false")
            hits = [r for r in rows["controls"] if r["why"] == "svg hit target"]
            self.assertEqual(len(hits), 3, rows["controls"])
            for r in hits:
                self.assertEqual(b.eval("document.querySelectorAll(%s).length" % json.dumps(r["selector"])), 1, r)
            self.assertEqual([r for r in rows["controls"] if r["tag"] == "rect" and "bar" in r["selector"]], [],
                             "the painted bars are not hit shapes")
            # no JavaScript: aria-busy alone is listed, not loading; loading words are
            check.open_page(b, t, check.DESKTOP, scripts=False)
            b.wait_load(10)
            b.settle(300, frames=False)
            m = b.eval(check.JS_NOJS_SHELL)
            self.assertEqual(m["busy"], [])
            self.assertEqual(m["ariaBusy"], ["div#tbl"])
            b.eval("document.getElementById('tbl').textContent = 'Loading the benches'")
            m = b.eval(check.JS_NOJS_SHELL)
            self.assertEqual(len(m["busy"]), 1, "the control: a visible loading word still fails")
            b.call("Emulation.setScriptExecutionDisabled", value=False)

    def test_state_coverage_with_a_state_reached_by_steps(self):
        """Note 4b: stale reached by a click differs from the full state; a script that does nothing
        leaves stale looking like full, and the coverage says so."""
        base = ["--json", "--only", "states", "--state", "empty=?fixture=empty", "--state", "loading=?fixture=loading",
                "--state", "error=?fixture=error", "--state", "full=?"]
        code, out = run_main("live", FIELD, *(base + ["--state", "stale=@" + os.path.join(FIELD, "stale-steps.json")]))
        cov = by_id(json.loads(out))["live.state-coverage"]
        self.assertEqual(cov["status"], "pass", cov)
        self.assertIn("stale", cov["measured"]["states"])
        code, out = run_main("live", FIELD, *(base + ["--state", "stale=@" + os.path.join(FIELD, "still-steps.json")]))
        cov = by_id(json.loads(out))["live.state-coverage"]
        self.assertEqual(cov["status"], "fail")
        self.assertIn("full and stale look the same", cov["summary"])

    def test_opening_on_an_api_that_never_answers(self):
        """Note 16: the opening fails its own check within seconds, names the request, and the film
        goes on (frames, contact sheet). The control: the same page with the API answering passes."""
        stop = threading.Event()
        state = {"hang": True}

        class Handler(check.QuietCSPHandler):
            def __init__(self, *a, **kw):
                super().__init__(*a, directory=HANG, **kw)

            def do_GET(self):
                if self.path.startswith("/api/"):
                    if state["hang"]:
                        stop.wait(120)
                        return
                    body = b'["North", "South"]'
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
                super().do_GET()
        import http.server
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        srv.daemon_threads = True
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        self.addCleanup(stop.set)
        url = "http://127.0.0.1:%d/" % srv.server_address[1]
        out_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, out_dir)
        with unittest.mock.patch.dict(check.THRESHOLDS, {"opening_net_wait_s": 4}):
            t0 = time.time()
            code, out = run_main("film", url, "--json", "--out", out_dir, "--device", "desktop", "--opening")
            took = time.time() - t0
            rep = json.loads(out)
            self.assertNotIn("error", rep, rep.get("error"))
            op = by_id(rep)["film.opening.desktop"]
            self.assertEqual(op["status"], "fail", op)
            self.assertIn("never answered", op["summary"])
            self.assertIn("/api/pumps", op["summary"])
            self.assertEqual(code, 1)
            self.assertLess(took, 120, "fails within seconds, not after minutes")
            names = os.listdir(out_dir)
            self.assertIn("film.html", names)
            self.assertGreater(len([n for n in names if n.startswith("opening-desktop-")]), 5, (names, op))
            state["hang"] = False
            code, out = run_main("film", url, "--json", "--out", out_dir, "--device", "desktop", "--opening")
            op = by_id(json.loads(out))["film.opening.desktop"]
            self.assertEqual(op["status"], "pass", op)

    def test_jscheck(self):
        """Note 22: a SyntaxError in a classic script and in a module, each with its line; good files pass,
        and a module whose imports can not be resolved is still only parsed."""
        d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, d)
        files = {"bad.js": "const a = 1;\nfunction f() {\n  return a +;\n}\n",
                 "good.js": "var a = 1;\nfunction f() { return a + 1; }\n",
                 "bad.mjs": "import { x } from './other.js';\nexport const y = x +;\n",
                 "good.mjs": "import { x } from './other.js';\nexport const y = x + 1;\ndocument.title = 'ran';\n"}
        for name, body in files.items():
            with open(os.path.join(d, name), "w") as fh:
                fh.write(body)
        paths = [os.path.join(d, n) for n in sorted(files)]
        code, out = run_main("jscheck", *(paths + ["--json"]))
        rep = json.loads(out)
        self.assertEqual(code, 1, out)
        st = {os.path.basename(c["id"]): c for c in rep["checks"]}
        self.assertEqual(st["bad.js"]["status"], "fail")
        self.assertEqual(st["bad.js"]["measured"]["line"], 3)
        self.assertIn("SyntaxError", st["bad.js"]["summary"])
        self.assertEqual(st["bad.mjs"]["status"], "fail")
        self.assertEqual(st["bad.mjs"]["measured"]["line"], 2)
        self.assertIn("module", st["bad.mjs"]["summary"])
        self.assertEqual(st["good.js"]["status"], "pass")
        self.assertEqual(st["good.mjs"]["status"], "pass")
        # the control: the good files alone exit 0
        code, out = run_main("jscheck", os.path.join(d, "good.js"), os.path.join(d, "good.mjs"))
        self.assertEqual(code, 0, out)


def processes():
    for pid in os.listdir("/proc"):
        if pid.isdigit():
            try:
                with open("/proc/%s/cmdline" % pid, "rb") as fh:
                    yield int(pid), fh.read().decode("utf-8", "replace")
            except OSError:
                pass


def parent_of(pid):
    try:
        with open("/proc/%d/stat" % pid) as fh:
            return int(fh.read().rsplit(")", 1)[1].split()[1])
    except (OSError, ValueError, IndexError):
        return None


if __name__ == "__main__":
    unittest.main()
