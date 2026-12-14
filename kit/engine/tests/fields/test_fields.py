#!/usr/bin/env python3
"""Headless Chrome tests for elevate-fields.js.

Run:  python3 kit/engine/tests/fields/test_fields.py            (all tests)
      FIELDS_SHOTS=/some/dir python3 ... test_fields.py -v       (keep the screenshots there)

Needs google-chrome (or chromium) and the websocket-client package. One Chrome for the whole
run, killed at the end. Pages are served on 127.0.0.1:8212 with a strict CSP header
(script-src 'self'; style-src 'self') and also loaded once from file://.
Motion is judged with deterministic stepping: every field is paused and FT.run() moves a
scripted pointer while calling instance.step(1/60).
"""
import base64
import http.server
import json
import os
import shutil
import socket
import socketserver
import subprocess
import tempfile
import threading
import time
import unittest
import urllib.request

import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.dirname(os.path.dirname(HERE))
PORT = int(os.environ.get('FIELDS_PORT', '8212'))
BASE = 'http://127.0.0.1:%d/tests/fields/' % PORT
SHOTS = os.environ.get('FIELDS_SHOTS') or tempfile.mkdtemp(prefix='fields-shots-')
# Exactly the CSP the site ships (deploy/headers.conf): default-src 'none' and img-src without blob:,
# so a feature that needs blob:, a worker or media fails here before it fails in production (R1).
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; "
       "manifest-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ENGINE, **k)

    def end_headers(self):
        self.send_header('Content-Security-Policy', CSP)
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def find_chrome():
    for name in ('google-chrome', 'chromium', 'chromium-browser', 'google-chrome-stable'):
        p = shutil.which(name)
        if p:
            return p
    return None


class Chrome:
    ERR_TYPES = ('error', 'assert')

    def __init__(self, width=1440, height=900):
        s = socket.socket()
        s.bind(('127.0.0.1', 0))
        self.port = s.getsockname()[1]
        s.close()
        self.prof = tempfile.mkdtemp(prefix='fields-chrome-')
        self.proc = subprocess.Popen([
            find_chrome(), '--headless=new', '--remote-debugging-port=%d' % self.port,
            '--remote-allow-origins=*', '--user-data-dir=' + self.prof, '--window-size=%d,%d' % (width, height),
            '--no-first-run', '--hide-scrollbars', '--allow-file-access-from-files', '--mute-audio',
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        tabs = None
        for _ in range(100):
            try:
                tabs = json.load(urllib.request.urlopen('http://127.0.0.1:%d/json' % self.port, timeout=2))
                break
            except Exception:
                time.sleep(0.2)
        page = [t for t in tabs if t['type'] == 'page'][0]
        self.ws = websocket.create_connection(page['webSocketDebuggerUrl'], timeout=180)
        self.n = 0
        self.errors = []
        for m in ('Page.enable', 'Runtime.enable', 'Log.enable'):
            self.cmd(m)
        self.cmd('Page.addScriptToEvaluateOnNewDocument', source=(
            "window.__csp=[];document.addEventListener('securitypolicyviolation',"
            "function(e){window.__csp.push(e.violatedDirective+' '+e.blockedURI)});"))
        self.size(width, height)

    def _event(self, r):
        m, p = r.get('method'), r.get('params', {})
        if m == 'Runtime.exceptionThrown':
            d = p.get('exceptionDetails', {})
            self.errors.append('exception: ' + str(d.get('exception', {}).get('description') or d.get('text'))[:300])
        elif m == 'Runtime.consoleAPICalled' and p.get('type') in self.ERR_TYPES:
            self.errors.append('console: ' + ' '.join(str(a.get('value', a.get('description', ''))) for a in p.get('args', []))[:300])
        elif m == 'Log.entryAdded' and p.get('entry', {}).get('level') == 'error':
            e = p['entry']
            if 'favicon' not in e.get('url', ''):
                self.errors.append('log: ' + e.get('text', '')[:300])

    def cmd(self, method, **params):
        self.n += 1
        my = self.n
        self.ws.send(json.dumps({'id': my, 'method': method, 'params': params}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == my:
                if 'error' in r:
                    raise RuntimeError('%s: %s' % (method, r['error']))
                return r.get('result', {})
            self._event(r)

    def ev(self, js):
        r = self.cmd('Runtime.evaluate', expression=js, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in r:
            raise RuntimeError('JS error: %s' % r['exceptionDetails'].get('exception', {}).get('description', r['exceptionDetails'].get('text')))
        return r.get('result', {}).get('value')

    def wait(self, seconds):
        end = time.time() + seconds
        self.ws.settimeout(0.2)
        try:
            while time.time() < end:
                try:
                    self._event(json.loads(self.ws.recv()))
                except websocket.WebSocketTimeoutException:
                    pass
        finally:
            self.ws.settimeout(180)

    def size(self, w, h, scale=1, mobile=False):
        self.cmd('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=scale, mobile=mobile)
        self.cmd('Emulation.setTouchEmulationEnabled', enabled=mobile)

    def reduced(self, on):
        self.cmd('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce' if on else ''}])

    def nav(self, url, settle=1.0):
        self.cmd('Page.navigate', url=url)
        for _ in range(150):
            try:
                if self.ev("document.readyState==='complete' && !!window.Elevate && !!Elevate.fields && !!window.FT"):
                    break
            except RuntimeError:
                pass
            self.wait(0.1)
        self.wait(settle)
        for v in self.ev('window.__csp || []') or []:
            self.errors.append('csp: ' + v)

    def shot(self, name):
        path = os.path.join(SHOTS, name + '.png')
        with open(path, 'wb') as f:
            f.write(base64.b64decode(self.cmd('Page.captureScreenshot', format='png')['data']))
        return path

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass
        self.proc.terminate()
        try:
            self.proc.wait(5)
        except Exception:
            self.proc.kill()
        shutil.rmtree(self.prof, ignore_errors=True)


@unittest.skipIf(find_chrome() is None, 'no Chrome or Chromium found')
class FieldsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = Server(('127.0.0.1', PORT), Handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.c = Chrome()
        cls.log = []

    @classmethod
    def tearDownClass(cls):
        cls.c.close()
        cls.server.shutdown()
        print('\nscreenshots in', SHOTS)
        for line in cls.log:
            print('  ' + line)

    def open(self, page, settle=1.0):
        self.c.nav(BASE + page, settle)
        n = self.c.ev('FT.pauseAll()')
        self.assertGreaterEqual(n, 1, page + ': no field instance')

    def note(self, msg):
        self.log.append(msg)

    # ---------------------------------------------------------------- flock
    def test_01_flock_follows_pointer(self):
        c = self.c
        self.open('flock.html')
        c.ev("FT.idle(3)")
        c.shot('flock-0-idle')
        lure = c.ev("FT.paths.lure(0)")
        before = c.ev("FT.run('lure', 1/60)")
        c.ev("FT.run('lure', 2.5)")
        c.shot('flock-1a-lure')
        after = c.ev("FT.run('lure', 4.5)")
        c.shot('flock-1b-lure')
        self.note('flock lure: mean distance %.0f -> %.0f px, nearest %.1f px' % (before['meanDist'], after['meanDist'], after['meanNearest']))
        self.assertLess(after['meanDist'], before['meanDist'] * 0.7, 'the school should drift toward the pointer')
        self.assertGreater(after['meanNearest'], 6, 'fish must not pile up under the pointer')
        c.ev("FT.run('slow', 2)")
        c.shot('flock-2-slow')
        c.ev("FT.run('fast', 0.6)")
        c.shot('flock-3-fast')
        c.ev("FT.run('circle', 2.4)")
        c.shot('flock-4-circle')
        still = c.ev("FT.run('still', 5)")
        c.shot('flock-5-still')
        self.assertLess(still['act'], 0.2, 'a still pointer lets the school go calm')
        self.assertTrue(lure and still['leader'])

    def test_02_flock_skins_and_modes(self):
        c = self.c
        for page in ('flock-leaves.html', 'flock-birds.html'):
            self.open(page)
            c.ev("FT.idle(2)")
            st = c.ev("FT.run('circle', 2.4)")
            name = page.replace('.html', '')
            c.shot(name)
            px = c.ev('FT.pixels()')
            self.assertGreater(px['ink'], 500, name + ' draws nothing')
            self.note('%s: n=%d ink=%d' % (name, st['n'], px['ink']))

    # ---------------------------------------------------------------- glyphs
    def test_03_glyphs_combed(self):
        c = self.c
        self.open('glyphs.html')
        st = c.ev("FT.run('still', 1)")
        self.assertEqual(st['awake'], 0, 'a still pointer does nothing')
        self.note('glyphs: %d marks (%dx%d)' % (st['marks'], st['cols'], st['rows']))
        c.shot('glyphs-0-rest')
        st = c.ev("FT.run('slow', 1.2)")
        px = c.ev('FT.pixels()')
        c.shot('glyphs-1-slow')
        self.assertGreater(st['turned'], 40)
        self.assertGreater(px['accent'], 30, 'accent flashes on the rising edge')
        st = c.ev("FT.run('fast', 0.55)")
        c.shot('glyphs-2-fast')
        self.note('glyphs fast: awake %d turned %d lane %.0f' % (st['awake'], st['turned'], st['laneLen']))
        c.ev("FT.idle(0.8)")
        st = c.ev("FT.run('circle', 2.4)")
        c.shot('glyphs-3-circle')
        c.ev("FT.idle(0.4)")
        c.shot('glyphs-4-after')
        st = c.ev("FT.idle(3.5)")
        self.assertEqual(st['awake'], 0, 'marks return to rest and sleep')
        ms = c.ev("FT.time(function(i){FT.pointer(innerWidth*(0.1+0.8*i/40), innerHeight*(0.3+0.4*i/40)); Elevate.fields.list()[0].step(1/60);}, 40)")
        self.note('glyphs: %.1f ms per step+draw during a fast stroke (software rendering)' % ms)
        self.assertLess(ms, 80)

    def test_04_glyph_char_skin(self):
        self.open('glyphs-char.html')
        self.c.ev("FT.run('circle', 1.6)")
        self.c.shot('glyphs-char')
        self.assertGreater(self.c.ev('FT.pixels()')['ink'], 1000)

    # ---------------------------------------------------------------- stream
    def test_05_stream_bursts_then_settles(self):
        c = self.c
        self.open('stream.html')
        c.ev("Elevate.fields.list()[0].burst(); 0")
        early = c.ev("FT.idle(0.7)")
        c.shot('stream-0-burst')
        c.ev("FT.idle(0.9)")
        c.shot('stream-1-braking')
        late = c.ev("FT.idle(4)")
        c.shot('stream-2-settled')
        self.note('stream rate: %.2f during burst, %.2f settled (percent of path per s)' % (early['rate'], late['rate']))
        self.assertGreater(early['rate'], late['rate'] * 6)
        self.assertAlmostEqual(late['rate'], 0.32, places=2)
        boosted = c.ev("FT.scroll(2000, 0.4)")
        self.assertGreater(boosted['rate'], 3, 'scroll velocity boosts the stream')
        self.open('stream-ring.html')
        c.ev("FT.idle(1)")
        c.shot('stream-ring')
        self.assertGreater(c.ev('FT.pixels()')['ink'], 1000)

    # ---------------------------------------------------------------- the rest
    def test_06_drift_threads_nebula_light(self):
        c = self.c
        for page in ('drift.html', 'drift-leaves.html', 'threads.html', 'nebula.html', 'light.html'):
            self.open(page)
            name = page.replace('.html', '')
            before = c.ev("FT.idle(1)")
            st = c.ev("FT.run('circle', 1.2)")
            c.shot(name)
            px = c.ev('FT.pixels()')
            self.assertGreater(px['ink'], 200, name + ' draws nothing')
            if name.startswith('drift'):
                self.assertGreater(st['meanExtra'], before['meanExtra'] + 0.5, 'pointer wind moves particles')
            if name == 'threads':
                self.assertGreater(st['pointerLinks'], 0)
                self.assertGreater(st['links'], 10)
            self.note('%s: ink %d' % (name, px['ink']))

    def test_07_art_helpers(self):
        c = self.c
        c.nav(BASE + 'art.html', 2.5)
        info = c.ev("""(function(){
          var svgs = document.querySelectorAll('svg.el-art');
          var tree = document.querySelector('[data-el-art=tree] svg');
          return {svgs: svgs.length, treePaths: tree ? tree.querySelectorAll('path').length : 0,
            grain: getComputedStyle(document.querySelector('.grain-box')).getPropertyValue('--el-grain'),
            painted: (function () { var b = document.querySelector('.grain-box'), im = getComputedStyle(b).backgroundImage;
              return im.indexOf('url(') === 0; })(),
            csp: window.__csp.slice(),
            r1: Elevate.art.rng(7)(), r2: Elevate.art.rng(7)(), blob: Elevate.art.blob({seed: 1}).slice(0, 12)};
        })()""")
        c.shot('art')
        self.note('art: %s' % json.dumps({k: info[k] for k in ('svgs', 'treePaths', 'blob')}))
        self.assertEqual(info['svgs'], 6)
        self.assertGreater(info['treePaths'], 60)
        # R1: a data: URL, which img-src 'self' data: allows; a blob: URL is blocked by the deployed CSP.
        self.assertIn('data:image/png', info['grain'])
        self.assertNotIn('blob:', info['grain'])
        self.assertTrue(info['painted'], 'the grain tile is not painted as a background')
        self.assertEqual(info['csp'], [], 'CSP violations on the art page: %s' % info['csp'])
        # The grain really loads under the CSP: decode it as an image, as the browser does for the background.
        loaded = c.ev("""new Promise(function (r) { var i = new Image(); i.onload = function () { r([i.naturalWidth, window.__csp.length]); };
          i.onerror = function () { r(['error', window.__csp.slice()]); }; i.src = Elevate.art.grain.url({ alpha: 0.09 }); })""")
        self.assertEqual(loaded, [160, 0], 'grain tile did not load under the CSP: %s' % (loaded,))
        self.assertEqual(info['r1'], info['r2'], 'seeded rng is deterministic')
        # A grown tree at rest costs no frames: the growth loop sleeps once it has caught up.
        c.wait(3.0)
        f0 = c.ev('Elevate.stats.frames'); c.wait(1.5); f1 = c.ev('Elevate.stats.frames')
        self.note('art idle frames over 1.5 s: %d' % (f1 - f0))
        self.assertEqual(f1 - f0, 0, 'art growth loop keeps running at rest')

    # ---------------------------------------------------------------- guards
    def test_08_reduced_motion_static(self):
        c = self.c
        c.reduced(True)
        try:
            for page in ('flock.html', 'glyphs.html', 'stream.html', 'drift.html'):
                c.nav(BASE + page, 1.2)
                name = page.replace('.html', '')
                c.ev('FT.hash()')  # the first readback moves the canvas to software raster
                c.wait(0.3)
                h1 = c.ev('FT.hash()')
                c.wait(1.0)
                h2 = c.ev('FT.hash()')
                info = c.ev("(function(){var f=Elevate.fields.list()[0];return {running:f.running, frames:f.frameNo, reduced:Elevate.env.reduced}})()")
                self.assertEqual(info['frames'], 0, name + ' stepped under reduced motion')
                px = c.ev('FT.pixels()')
                c.shot('reduced-' + name)
                self.assertTrue(info['reduced'])
                self.assertFalse(info['running'], name + ' must not run a loop under reduced motion')
                self.assertEqual(h1, h2, name + ' must not move under reduced motion')
                self.assertGreater(px['ink'], 200, name + ' static frame is empty')
                if name == 'glyphs':
                    self.assertGreater(px['accent'], 20, 'static glyph frame carries the frozen swoosh')
        finally:
            c.reduced(False)

    def test_09_offscreen_pause_and_degrade(self):
        c = self.c
        c.nav(BASE + 'flock.html', 1.0)
        self.assertTrue(c.ev('Elevate.fields.list()[0].running'))
        c.ev('window.scrollTo(0, 2200)')
        c.wait(0.8)
        self.assertFalse(c.ev('Elevate.fields.list()[0].running'), 'off-screen field must pause')
        c.ev('window.scrollTo(0, 0)')
        c.wait(0.8)
        self.assertTrue(c.ev('Elevate.fields.list()[0].running'))
        q = c.ev("(function(){var f=Elevate.fields.list()[0];f.pause();var w0=f.canvas.width;f.o.degrade=true;"
                 "for(var i=0;i<130;i++)f._watchQuality(0.05);return {q:f.q,w0:w0,w1:f.canvas.width,n:f.stats().n}})()")
        self.note('degrade: q=%.2f canvas %d -> %d, fish %d' % (q['q'], q['w0'], q['w1'], q['n']))
        self.assertLess(q['q'], 0.8)
        self.assertLess(q['w1'], q['w0'])

    def test_10_phone_counts(self):
        c = self.c
        c.size(390, 844, 2, True)
        try:
            self.open('flock.html')
            st = c.ev("FT.idle(2)")
            c.shot('phone-flock')
            self.assertEqual(st['n'], 40)
            self.open('glyphs.html')
            c.ev("FT.run('circle', 1.2)")
            c.shot('phone-glyphs')
            self.open('stream.html')
            c.ev("FT.idle(1)")
            c.shot('phone-stream')
            self.assertEqual(c.ev("Elevate.fields.list()[0].stats().cards"), 40)
        finally:
            c.size(1440, 900)

    def test_11_reskin_crossfade_and_theme(self):
        c = self.c
        self.open('api.html')
        c.ev("FT.run('lure', 2)")
        c.ev("apiField.set({skin: 'petal'}); 0")
        mix = c.ev("FT.run('lure', 0.4); apiField.skinMix")
        c.shot('api-crossfade')
        self.assertTrue(0 < mix < 1, 'reskin crossfades (mix %.2f)' % mix)
        c.ev("FT.run('lure', 1)")
        self.assertEqual(c.ev('apiField.skinMix'), 1)
        before = c.ev('apiField.c("main").slice()')
        # The real theme module: the mode flips, the core fades the tokens on :root and emits themechange.
        c.ev("Elevate.theme.setMode('dark'); 0")
        c.wait(0.9)
        c.ev("FT.run('lure', 1.5)")
        after = c.ev('apiField.c("main").slice()')
        c.shot('api-dark')
        c.ev("Elevate.theme.setMode('system'); 0")
        self.assertGreater(abs(after[0] - before[0]) + abs(after[1] - before[1]), 10, 'colours follow the tokens')
        same = c.ev("Elevate.field('#api-field') === apiField")
        self.assertTrue(same)

    def test_12_file_protocol(self):
        c = self.c
        url = 'file://' + os.path.join(HERE, 'stream.html')
        c.nav(url, 1.5)
        self.assertEqual(c.ev('Elevate.fields.list().length'), 1)
        c.ev('FT.pauseAll(); FT.idle(0.5)')
        self.assertGreater(c.ev('FT.pixels()')['ink'], 500)

    def test_13_custom_path_and_registered_skin(self):
        c = self.c
        self.open('api.html')
        r = c.ev("""(function(){
          Elevate.fields.registerSkin('kite', function (ctx, s) { ctx.beginPath(); ctx.moveTo(s/2,0); ctx.lineTo(0,-s/4); ctx.lineTo(-s/2,0); ctx.lineTo(0,s/4); ctx.fill(); }, {directional: true});
          var a = document.createElement('section'); a.className = 'hero'; document.body.appendChild(a);
          var b = document.createElement('section'); b.className = 'hero'; document.body.appendChild(b);
          var fa = Elevate.field(a, {type: 'flock', skin: 'M2 12 L22 2 L16 12 L22 22 Z', pathAngle: 180, size: 26});
          var fb = Elevate.field(b, {type: 'drift', skin: 'kite', size: 20, count: 40, color: 'ink'});
          fa.pause(); fb.pause();
          for (var i = 0; i < 30; i++) { fa.step(1/60); fb.step(1/60); }
          return [FT.pixels(1).ink, FT.pixels(2).ink, Elevate.fields.skins().indexOf('kite') >= 0];
        })()""")
        self.assertGreater(r[0], 800, 'path skin draws')
        self.assertGreater(r[1], 800, 'registered skin draws')
        self.assertTrue(r[2])
        c.ev("window.scrollTo(0, innerHeight * 2.4 + document.querySelector('.next').offsetHeight - innerHeight * 1.2)")
        c.wait(0.4)
        c.shot('custom-skins')

    def test_14_live_pointer_and_intro_arrival(self):
        c = self.c
        c.nav(BASE + 'glyphs.html', 1.0)
        for i in range(24):
            c.cmd('Input.dispatchMouseEvent', type='mouseMoved', x=300 + i * 35, y=420 + i * 6)
            c.wait(0.03)
        st = c.ev('Elevate.fields.list()[0].stats()')
        c.shot('live-glyphs')
        self.note('live glyphs (real loop, real mouse events): awake %d turned %d' % (st['awake'], st['turned']))
        self.assertGreater(st['awake'], 20, 'real pointer events reach the field')
        # A real intro: the stream waits while it plays, arrives on introend, and the canvas is no intro piece.
        c.nav(BASE + 'stream-intro.html?el-intro', 0.2)
        r = c.ev("(function(){var f=Elevate.fields.list()[0];return [Elevate.intro.playing, !!f._waitIntro, f.stats().burst]})()")
        self.assertEqual(r, [True, True, False], 'stream waits while the intro plays')
        for _ in range(60):
            if c.ev('Elevate.intro.done'):
                break
            c.wait(0.1)
        r = c.ev("(function(){var f=Elevate.fields.list()[0];return [!!f._waitIntro, f.stats().burst, f.canvas.style.transform || '', f.canvas.parentNode === f.el, Elevate.instance(f.el, 'field') === f]})()")
        self.assertEqual(r, [False, True, '', True, True], 'stream arrives on introend; the intro leaves the canvas alone')
        self.assertEqual(c.ev("document.querySelector('.hero').classList.contains('el-odometer')"), False, 'data-el-count on a field is a field option')
        # Skipping the intro (a key press) ends it within 0.3 s and the stream arrives at once.
        c.nav(BASE + 'stream-intro.html?el-intro', 0.1)
        self.assertTrue(c.ev('Elevate.intro.playing'), 'the intro plays before the key press')
        t0 = c.ev('performance.now()')
        c.cmd('Input.dispatchKeyEvent', type='keyDown', key='Escape')
        for _ in range(30):
            if c.ev('Elevate.intro.done'):
                break
            c.wait(0.05)
        took = c.ev('performance.now()') - t0
        self.note('intro skip: done %.0f ms after the key press' % took)
        r = c.ev("(function(){var f=Elevate.fields.list()[0];return [Elevate.intro.done, !!f._waitIntro, f.stats().burst]})()")
        self.assertEqual(r, [True, False, True], 'a skipped intro still releases the stream')

    def test_15_field_on_a_scene_host(self):
        c = self.c
        c.nav(BASE + 'scene-host.html', 0.8)
        r = c.ev("""(function(){var f=Elevate.fields.list()[0], st=f.canvas.parentNode;
          return [st.classList.contains('el-stage'), getComputedStyle(st).position, st.style.position || '']})()""")
        self.assertEqual(r, [True, 'sticky', ''], 'the canvas sits in the stage and leaves the pin alone')
        c.ev("window.scrollTo(0, document.getElementById('pinned').offsetTop + innerHeight)")
        c.wait(0.6)
        top = c.ev("Math.round(Elevate.fields.list()[0].canvas.getBoundingClientRect().top)")
        self.assertEqual(top, 0, 'mid-scene the stage (and the canvas) is pinned at the top')

    def test_16_authoring_warnings(self):
        c = self.c
        c.nav(BASE + 'drift.html', 1.0)
        out = c.ev("""(function(){
          var w = [], o = console.warn;
          console.warn = function (m) { w.push(String(m)); };
          var a = document.createElement('div'); document.body.appendChild(a);
          Elevate.field(a, { type: 'drift', fixed: true });
          document.body.style.setProperty('background-color', 'rgb(200, 0, 0)');
          var b = document.createElement('div'); document.body.appendChild(b);
          Elevate.field(b, { type: 'drift', fixed: true });
          var d = document.createElement('div'); document.body.appendChild(d);
          Elevate.field(d, { type: 'unicorn' });
          var e = document.createElement('div'); e.setAttribute('data-el-art', 'cactus'); document.body.appendChild(e);
          Elevate.init(e);
          Elevate.field(d, { type: 'glyphs' });
          console.warn = o;
          document.body.style.removeProperty('background-color');
          return w;
        })()""")
        self.note('warnings: %s' % out)
        self.assertEqual(sum('hidden behind the background of <body>' in w for w in out), 1, 'fixed field warns only when body is painted: %s' % out)
        self.assertTrue(any('unknown field type "unicorn"' in w for w in out), out)
        self.assertTrue(any('unknown art "cactus"' in w for w in out), out)
        self.assertTrue(any('the type cannot change' in w for w in out), out)
        self.assertTrue(all(w.startswith('[Elevate]') for w in out), out)

    def test_17_video_under_the_deployed_csp(self):
        # default-src 'none' with no media-src blocks every video: the engine must say so once,
        # with the fix, instead of failing silently (R1). The page has no field, so no FT harness.
        c = self.c
        before = len(c.errors)
        c.cmd('Page.navigate', url=BASE + 'video-csp.html')
        c.wait(2.5)
        r = c.ev("({ warns: window.__warns.filter(function (w) { return w.indexOf('blocks video') >= 0; }), csp: window.__csp.slice() })")
        del c.errors[before:]  # the blocked request is expected here, not a fault of the suite
        self.assertTrue(any(v.startswith('media-src') for v in r['csp']), 'the CSP did not block the video: %s' % r)
        self.assertEqual(len(r['warns']), 1, r)
        self.assertIn("media-src 'self'", r['warns'][0])
        self.assertIn('data-el-sequence', r['warns'][0])

    def test_18_custom_type_registered_late_and_js_fields_are_instances(self):
        # raiz 1.1: a type named in HTML but registered by a page script that runs after the engine
        # boots used to become a flock; raiz 1.6: a field made with Elevate.field was not an instance.
        c = self.c
        c.nav(BASE + 'late-type.html', 1.5)
        r = c.ev("""(function () {
          var late = document.getElementById('late'), js = document.getElementById('jsmade');
          var f = Elevate.instance(late, 'field');
          return { type: f ? f.type : null, drew: window.__buntingDrew || 0,
                   jsInstance: Elevate.instance(js, 'field') === window.__jsField && !!window.__jsField,
                   flockWarn: (window.__warns || []).filter(function (w) { return w.indexOf('unknown field type') >= 0; }) };
        })()""")
        self.assertEqual(r['type'], 'bunting', (r, c.errors[-3:]))
        self.assertFalse([e for e in c.errors if 'late-type' in e or 'elevate-fields' in e], c.errors[-3:])
        self.assertGreater(r['drew'], 0, r)
        self.assertTrue(r['jsInstance'], r)
        self.assertEqual(r['flockWarn'], [], r)

    def test_99_no_errors_no_csp_violations(self):
        c = self.c
        c.nav(BASE + 'light.html', 0.5)
        csp = c.ev('window.__csp')
        self.assertEqual(csp, [], 'CSP violations: %s' % csp)
        self.assertEqual(self.c.errors, [], 'console errors: %s' % self.c.errors)


if __name__ == '__main__':
    unittest.main(verbosity=2)
