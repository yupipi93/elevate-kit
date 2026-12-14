#!/usr/bin/env python3
"""Core engine tests for elevate.js / elevate.css, driven in headless Chrome over CDP.

Usage:  python3 run_core_tests.py [--only NAME] [--shots DIR] [--port 8211]

Serves kit/engine/ on 127.0.0.1 with a strict CSP header (script-src 'self'; style-src 'self'),
so any inline script or style, or a blocked CSSOM pattern, shows up as a console error.
Starts ONE Chrome, always under a timeout, and kills it at the end. Exit code 0 only when all pass.
Needs: google-chrome (or chromium) and the websocket-client package.
"""
import argparse, base64, functools, http.server, json, os, shutil, socket, subprocess, sys, tempfile, threading, time, traceback, urllib.request

try:
    import websocket
except ImportError:
    print('websocket-client is required: pip install websocket-client'); sys.exit(2)

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.abspath(os.path.join(HERE, '..', '..'))
CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'"


class CSPHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Content-Security-Policy', CSP)
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass


def find_chrome():
    for name in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'):
        p = shutil.which(name)
        if p:
            return p
    return None


class Browser:
    def __init__(self):
        s = socket.socket(); s.bind(('127.0.0.1', 0)); self.port = s.getsockname()[1]; s.close()
        self.prof = tempfile.mkdtemp(prefix='el-core-')
        chrome = find_chrome()
        if not chrome:
            print('Chrome not found'); sys.exit(2)
        self.proc = subprocess.Popen([chrome, '--headless=new', '--remote-debugging-port=%d' % self.port, '--remote-allow-origins=*',
                                      '--user-data-dir=' + self.prof, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
                                      '--mute-audio', '--disable-extensions', '--disable-background-networking', '--use-angle=swiftshader',
                                      '--enable-unsafe-swiftshader', '--allow-file-access-from-files', '--window-size=1440,900', 'about:blank'],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        tabs = None
        for _ in range(100):
            try:
                tabs = json.load(urllib.request.urlopen('http://127.0.0.1:%d/json' % self.port, timeout=2)); break
            except Exception:
                time.sleep(0.2)
        page = [t for t in tabs if t['type'] == 'page'][0]
        self.ws = websocket.create_connection(page['webSocketDebuggerUrl'], timeout=90)
        self.n = 0
        self.events = []
        for m in ('Page.enable', 'Runtime.enable', 'Log.enable'):
            self.cmd(m)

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
            if 'method' in r:
                self.events.append(r)

    def js(self, expr, await_promise=False):
        r = self.cmd('Runtime.evaluate', expression=expr, returnByValue=True, awaitPromise=await_promise)
        if 'exceptionDetails' in r:
            raise RuntimeError('JS error in %r: %s' % (expr[:80], r['exceptionDetails'].get('exception', {}).get('description', r['exceptionDetails'])))
        return r.get('result', {}).get('value')

    def pump(self, seconds):
        """Wait while still collecting console events."""
        end = time.time() + seconds
        self.ws.settimeout(0.1)
        try:
            while time.time() < end:
                try:
                    r = json.loads(self.ws.recv())
                    if 'method' in r:
                        self.events.append(r)
                except websocket.WebSocketTimeoutException:
                    pass
        finally:
            self.ws.settimeout(90)

    def wait_for(self, expr, timeout=20, step=0.15):
        end = time.time() + timeout
        while time.time() < end:
            try:
                if self.js(expr):
                    return True
            except RuntimeError:
                pass
            self.pump(step)
        return False

    def viewport(self, w, h, mobile=False):
        self.cmd('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=mobile)
        self.cmd('Emulation.setTouchEmulationEnabled', enabled=mobile, maxTouchPoints=5 if mobile else 1)

    def media(self, reduced=False):
        self.cmd('Emulation.setEmulatedMedia', media='', features=[{'name': 'prefers-reduced-motion', 'value': 'reduce' if reduced else 'no-preference'}])

    def goto(self, url, ready=True):
        self.events = []
        self.cmd('Page.navigate', url=url)
        if ready:
            if not self.wait_for("document.readyState === 'complete' && document.documentElement.classList.contains('el-ready')", 30):
                raise RuntimeError('page never reached el-ready: ' + url)
        else:
            self.wait_for("document.readyState === 'complete'", 30)

    def settle(self, timeout=12):
        """Wait until the engine's frame loop has gone idle (nothing moving)."""
        self.pump(0.25)
        return self.wait_for('!Elevate.stats.running', timeout, 0.2)

    def scroll_to(self, y, settle=True):
        self.js('window.scrollTo(0, %d)' % y)
        if settle:
            self.settle()

    def shot(self, path):
        data = self.cmd('Page.captureScreenshot', format='png')['data']
        with open(path, 'wb') as f:
            f.write(base64.b64decode(data))

    def console(self, levels=('error',)):
        out = []
        for e in self.events:
            m = e['method']
            if m == 'Runtime.consoleAPICalled' and e['params']['type'] in levels:
                out.append(' '.join(str(a.get('value', a.get('description', ''))) for a in e['params']['args']))
            elif m == 'Runtime.exceptionThrown' and 'error' in levels:
                out.append('exception: ' + e['params']['exceptionDetails'].get('exception', {}).get('description', e['params']['exceptionDetails'].get('text', '')))
            elif m == 'Log.entryAdded' and e['params']['entry']['level'] in levels and not e['params']['entry'].get('url', '').endswith('favicon.ico'):
                out.append('log: ' + e['params']['entry'].get('text', ''))
        return out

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


RESULTS = []


def check(name, cond, detail=''):
    RESULTS.append((name, bool(cond), detail))
    print(('  PASS ' if cond else '  FAIL ') + name + ('  [' + str(detail) + ']' if detail != '' else ''))
    return cond


def approx(a, b, tol):
    return a is not None and b is not None and abs(a - b) <= tol


# --------------------------------------------------------------------------- tests
SCENE_INFO = """(() => { const top = el => { let y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; };
  const s = document.querySelector(%r); return { top: top(s), h: s.offsetHeight, vh: innerHeight, vw: innerWidth }; })()"""
TX = """(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector(%r)).transform); return m.m41; })()"""
PVAR = "parseFloat(getComputedStyle(document.querySelector(%r)).getPropertyValue('--p'))"


def test_scenes(b, base, shots):
    print('scenes (desktop 1440x900)')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'scenes.html?nointro')
    b.settle()
    b.shot(os.path.join(shots, 'scenes-00-top.png'))
    check('scenes: html has el-js and el-ready', b.js("['el-js','el-ready'].every(c => document.documentElement.classList.contains(c))"))
    check('scenes: pinned scene is on', b.js("document.querySelector('#pin').classList.contains('el-scene-on')"))
    pin = b.js(SCENE_INFO % '#pin')
    check('scenes: pin height = length 3 x viewport', approx(pin['h'], 3 * pin['vh'], 2), pin)
    dist = pin['h'] - pin['vh']
    b.scroll_to(pin['top'] - 300)
    check('scenes: --p is 0 before the scene', approx(b.js(PVAR % '#pin'), 0, 0.001), b.js(PVAR % '#pin'))
    b.scroll_to(pin['top'] + dist * 0.5)
    p_mid = b.js(PVAR % '#pin')
    check('scenes: --p is 0.5 in the middle', approx(p_mid, 0.5, 0.01), p_mid)
    box_tx = b.js(TX % '#box')
    check('scenes: keyframe x is 200px at p 0.5 (linear 0 to 400)', approx(box_tx, 200, 4), box_tx)
    op = b.js("parseFloat(getComputedStyle(document.querySelector('#box')).opacity)")
    check('scenes: keyframe opacity is 0.6 at p 0.5', approx(op, 0.6, 0.02), op)
    check('scenes: step 2 of 3 at p 0.5', b.js("document.querySelector('#pin').classList.contains('is-step-2') && document.querySelector('[data-el-step=\"2\"]').classList.contains('is-active')"))
    check('scenes: waypoint at 0.5 put nav-dark on html', b.js("document.documentElement.classList.contains('nav-dark')"))
    q_last = b.js("parseFloat(getComputedStyle(document.querySelector('#scrubtext .el-c:last-of-type')).opacity)")
    check('scenes: scrubbed chars fully in after their range (0.1 to 0.4)', approx(q_last, 1, 0.01), q_last)
    b.shot(os.path.join(shots, 'scenes-01-pin-mid.png'))
    b.scroll_to(pin['top'] + dist * 0.2)
    check('scenes: step 1 at p 0.2', b.js("document.querySelector('#pin').classList.contains('is-step-1')"))
    check('scenes: waypoint off again below 0.5', not b.js("document.documentElement.classList.contains('nav-dark')"))
    b.scroll_to(pin['top'] + dist * 0.9)
    check('scenes: step 3 at p 0.9', b.js("document.querySelector('#pin').classList.contains('is-step-3')"))
    wipe = b.js("parseFloat(document.querySelector('.wipe').style.getPropertyValue('--wipe'))")
    check('scenes: wipe out: --wipe 1 to 0 over .8-.98, so ~0.44 at p 0.9', approx(wipe, 1 - (0.9 - 0.8) / 0.18, 0.03), wipe)
    b.shot(os.path.join(shots, 'scenes-02-pin-wipe.png'))
    b.scroll_to(pin['top'] + dist + 200)
    check('scenes: --p is 1 after the scene', approx(b.js(PVAR % '#pin'), 1, 0.001))

    # horizontal
    hz = b.js(SCENE_INFO % '#hz')
    tr = b.js("(() => { const t = document.querySelector('#hz .el-track'); return { left: t.offsetLeft, w: t.offsetWidth }; })()")
    travel = tr['left'] + tr['w'] - hz['vw']
    check('horizontal: pin length = travel / 1.5 + viewport', approx(hz['h'], travel / 1.5 + hz['vh'], 2), {'h': hz['h'], 'travel': travel})
    ov = b.js("parseFloat(getComputedStyle(document.querySelector('#hz')).marginTop)")
    check('horizontal: overlap 0.5 pulls the scene up half a viewport', approx(ov, -0.5 * hz['vh'], 1), ov)
    for k, frac in enumerate((0.2, 0.5, 0.8)):
        y = hz['top'] + (hz['h'] - hz['vh']) * frac
        b.scroll_to(int(y))
        tx = b.js(TX % '#hz .el-track')
        expected = -min(travel, max(0, (int(y) - hz['top']) * 1.5))
        check('horizontal: translateX at %d%% = -1.5 x scrolled px (%.0f)' % (frac * 100, expected), approx(tx, expected, 3), tx)
        if k == 1:
            b.shot(os.path.join(shots, 'scenes-03-horizontal.png'))
            pps = b.js("[...document.querySelectorAll('#hz .el-panel')].map(p => parseFloat(p.style.getPropertyValue('--pp')))")
            check('horizontal: every panel has its own --pp in 0..1', all(v is not None and 0 <= v <= 1 for v in pps) and len(set(pps)) > 2, pps)
    check('theme: page is night inside the night/strip area', b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()") in ('rgb(24 25 15 / 1)',), b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg')"))
    check('theme: data-el-theme-now names the world', b.js("document.documentElement.getAttribute('data-el-theme-now')") == 'night')

    # flood
    fl = b.js(SCENE_INFO % '#fl')
    fdist = fl['h'] - fl['vh']
    b.scroll_to(int(fl['top'] + fdist * 0.45))
    sc = b.js("new DOMMatrix(getComputedStyle(document.querySelector('#flood')).transform).a")
    check('flood: element is growing in mid range', sc is not None and 1.5 < sc, sc)
    b.shot(os.path.join(shots, 'scenes-04-flood-mid.png'))
    b.scroll_to(int(fl['top'] + fdist * 0.75))
    cover = b.js("(() => { const r = document.querySelector('#flood').getBoundingClientRect(); return r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight; })()")
    check('flood: element covers the viewport at the end of its range', cover)
    bg = b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()")
    check('flood: page theme became amber when covered', bg == 'rgb(255 157 0 / 1)', bg)
    fbg = b.js("getComputedStyle(document.querySelector('#flood')).backgroundColor")
    check('flood: element colour became the amber world', fbg in ('rgb(255, 157, 0)',), fbg)
    b.shot(os.path.join(shots, 'scenes-05-flood-covered.png'))
    # R9: the page changes world on the frame the flood covers the screen, not later at the range end,
    # so text over a finished flood never waits in the old ink.
    first = None
    for k in range(40, 71, 2):
        b.scroll_to(int(fl['top'] + fdist * k / 100.0))
        if b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()") == 'rgb(255 157 0 / 1)':
            first = k / 100.0
            break
    corners = b.js("[[1,1],[innerWidth-2,1],[1,innerHeight-2],[innerWidth-2,innerHeight-2]].map(([x, y]) => (document.elementFromPoint(x, y) || {}).id)") if first else None
    check('flood: the theme switches when the flood first covers every corner, before the range end',
          first is not None and first < 0.7 and corners and all(c == 'flood' for c in corners), (first, corners))
    if first:
        b.scroll_to(int(fl['top'] + fdist * (first - 0.03)))
        back = b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()")
        check('flood: just before it covers, the page is still in the old world', back == 'rgb(24 25 15 / 1)', back)
    b.scroll_to(int(fl['top'] + fdist * 0.1))
    bg_back = b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()")
    check('flood: scrolling back returns to night', bg_back == 'rgb(24 25 15 / 1)', bg_back)
    b.scroll_to(b.js('document.documentElement.scrollHeight') - 900)
    b.pump(1.5)
    check('reveal: words at the end revealed', b.js("document.querySelector('#after h2').classList.contains('is-in')"))
    b.shot(os.path.join(shots, 'scenes-06-end.png'))

    # idle
    b.settle()
    f0 = b.js('Elevate.stats.frames'); b.pump(1.2); f1 = b.js('Elevate.stats.frames')
    check('performance: no frames run while idle', f0 == f1 and not b.js('Elevate.stats.running'), (f0, f1))
    errs = b.console(('error',)); warns = b.console(('warning',))
    check('scenes: no console errors (CSP strict)', not errs, errs[:3])
    check('scenes: no engine warnings on a correct page', not [w for w in warns if 'Elevate' in w], warns[:3])


def test_debug(b, base, shots):
    print('debug overlay')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'scenes.html?el-debug')
    pin = b.js(SCENE_INFO % '#pin')
    b.scroll_to(pin['top'] + (pin['h'] - pin['vh']) * 0.4, settle=False)
    b.pump(2.5)
    txt = b.js("(document.querySelector('.el-debug-panel') || {}).textContent || ''")
    check('debug: panel lists the scenes with live progress', '#1' in txt and 'pin' in txt and 'step' in txt, txt[:160])
    check('debug: scene boundaries drawn', b.js("document.querySelectorAll('.el-debug-scene').length") == 3)
    b.shot(os.path.join(shots, 'debug-01.png'))
    b.js('Elevate.debug(false)')
    check('debug: Elevate.debug(false) removes it', b.js("!document.querySelector('.el-debug-panel')"))


def test_reduced(b, base, shots):
    print('reduced motion (emulated)')
    b.viewport(1440, 900); b.media(True)
    b.goto(base + 'scenes.html')
    b.settle()
    check('reduced: html.el-reduced', b.js("document.documentElement.classList.contains('el-reduced')"))
    check('reduced: no scene is pinned', b.js("document.querySelectorAll('.el-scene-on').length") == 0)
    spacers = b.js("[...document.querySelectorAll('[data-el-scene]')].map(s => [s.style.getPropertyValue('--el-h'), getComputedStyle(s.querySelector('.el-stage')).position, getComputedStyle(s).marginTop])")
    check('reduced: scenes are normal blocks (no pin spacer, no sticky stage, no overlap)', all(x[0] == '' and x[1] != 'sticky' and x[2] == '0px' for x in spacers), spacers)
    total = b.js('document.documentElement.scrollHeight')
    for y in range(0, total, 700):
        b.js('window.scrollTo(0,%d)' % y); b.pump(0.15)
    b.settle()
    hidden = b.js("[...document.querySelectorAll('[data-el-reveal], [data-el-reveal] .el-c, [data-el-reveal] .el-wi')].filter(e => parseFloat(getComputedStyle(e).opacity) < 0.99).length")
    check('reduced: every revealed element and piece fully visible', hidden == 0, hidden)
    moved = b.js("[...document.querySelectorAll('[data-el-anim], .el-track, [data-el-flood], [data-el-reveal], [data-el-reveal] .el-c')].filter(e => getComputedStyle(e).transform !== 'none').length")
    check('reduced: nothing transformed (anims, track, flood, reveals)', moved == 0, moved)
    check('reduced: no intro class', not b.js("document.documentElement.className.includes('el-intro-p')"))
    b.scroll_to(b.js("document.querySelector('#hz').offsetTop"))
    b.shot(os.path.join(shots, 'reduced-01-strip-stacked.png'))
    check('reduced: horizontal strip stacks vertically', b.js("document.querySelector('#hz').classList.contains('el-stack')"))
    f0 = b.js('Elevate.stats.frames'); b.pump(1.0); f1 = b.js('Elevate.stats.frames')
    check('reduced: idle, nothing running', f0 == f1, (f0, f1))
    # The reveal page too: marquee and curve must stay still.
    b.goto(base + 'reveal.html')
    b.js("document.querySelector('#mq').scrollIntoView()"); b.pump(1.0)
    a = b.js("getComputedStyle(document.querySelector('#mq .el-marquee-track')).transform"); b.pump(1.0)
    c = b.js("getComputedStyle(document.querySelector('#mq .el-marquee-track')).transform")
    check('reduced: marquee does not move', a == c, (a, c))
    odo = b.js("document.querySelector('#odo .el-sr').getAttribute('data-el-text')")
    check('reduced: odometer shows its final number at once', odo == '12,480', odo)
    b.media(False)


def test_nojs(b, base, shots):
    print('JavaScript disabled')
    b.viewport(1440, 900); b.media(False)
    b.cmd('Emulation.setScriptExecutionDisabled', value=True)
    try:
        b.goto(base + 'scenes.html', ready=False)
        b.pump(0.8)
        # Runtime.evaluate still runs with page scripts disabled.
        cls = b.js('document.documentElement.className')
        check('no-js: html has no el-js class', 'el-js' not in (cls or ''), cls)
        hidden = b.js("[...document.querySelectorAll('[data-el-reveal], [data-el-anim], [data-el-intro]')].filter(e => parseFloat(getComputedStyle(e).opacity) < 0.99 || getComputedStyle(e).visibility === 'hidden').length")
        check('no-js: every element visible', hidden == 0, hidden)
        text_ok = b.js("document.body.innerText.includes('Letters arrive with the scroll') && document.body.innerText.includes('Five, the last')")
        check('no-js: all text present in a vertical layout', text_ok)
        b.shot(os.path.join(shots, 'nojs-01-top.png'))
        b.js("window.scrollTo(0, document.querySelector('#night').offsetTop)"); b.pump(0.5)
        b.shot(os.path.join(shots, 'nojs-02-night.png'))
        b.goto(base + 'intro.html', ready=False); b.pump(0.6)
        op = b.js("getComputedStyle(document.querySelector('#hero')).opacity")
        check('no-js: intro hero visible at once', op == '1', op)
    finally:
        b.cmd('Emulation.setScriptExecutionDisabled', value=False)


def test_phone(b, base, shots):
    print('phone 390x844')
    b.viewport(390, 844, mobile=True); b.media(False)
    b.goto(base + 'scenes.html')
    b.settle()
    check('phone: html.el-phone', b.js("document.documentElement.classList.contains('el-phone')"))
    check('phone: horizontal scene becomes a swipe strip', b.js("document.querySelector('#hz').classList.contains('el-swipe') && !document.querySelector('#hz').classList.contains('el-scene-on')"))
    check('phone: vertical pin still pinned', b.js("document.querySelector('#pin').classList.contains('el-scene-on')"))
    over = b.js('document.documentElement.scrollWidth - innerWidth')
    check('phone: no horizontal page overflow', over <= 0, over)
    b.scroll_to(b.js("document.querySelector('#hz').offsetTop") - 100)
    b.js("document.querySelector('#hz .el-track').scrollLeft = 600"); b.pump(0.6); b.settle()
    pp = b.js("[...document.querySelectorAll('#hz .el-panel')].map(p => p.style.getPropertyValue('--pp'))")
    check('phone: swipe strip still feeds --pp to panels', any(v not in ('', None) for v in pp), pp)
    b.shot(os.path.join(shots, 'phone-01-strip.png'))
    errs = b.console(('error',))
    check('phone: no console errors', not errs, errs[:3])
    b.viewport(1440, 900, mobile=False)


def test_reveal_page(b, base, shots):
    print('reveal, text, micro, media')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'reveal.html')
    b.pump(1.5)
    b.shot(os.path.join(shots, 'reveal-01-top.png'))
    check('split: h1 words have aria-label on the heading', b.js("document.querySelector('#h1words').getAttribute('aria-label')") == 'Type that arrives one word at a time')
    check('split: pieces are aria-hidden', b.js("[...document.querySelectorAll('#h1words .el-w')].every(w => w.getAttribute('aria-hidden') === 'true')"))
    check('split: paragraph gets a screen-reader copy', b.js("(document.querySelector('#lines .el-sr') || {getAttribute: () => ''}).getAttribute('data-el-text') || ''").startswith('Lines rise'))
    # E12: the copy is generated content, so innerText, copy and find in page see the sentence once.
    dup = b.js("""(() => { const p = document.querySelector('#lines'), sr = p.querySelector('.el-sr');
      return { inner: (p.innerText.match(/Lines rise/g) || []).length, text: (p.textContent.match(/Lines rise/g) || []).length,
        srText: sr.textContent, generated: getComputedStyle(sr, '::before').content.slice(0, 12),
        find: window.find ? (getSelection().removeAllRanges(), window.find('Lines rise from behind', false, false, false)) : null }; })()""")
    check('split: the sentence is in innerText and textContent once, the copy is generated content only',
          dup['inner'] == 1 and dup['text'] == 1 and dup['srText'] == '' and dup['generated'].startswith('"Lines rise'), dup)
    doc = b.cmd('DOM.getDocument')['root']['nodeId']
    nid = b.cmd('DOM.querySelector', nodeId=doc, selector='#lines .el-sr')['nodeId']
    ax = [(n.get('name') or {}).get('value', '') for n in b.cmd('Accessibility.queryAXTree', nodeId=nid, role='StaticText')['nodes']]
    check('split: the accessibility tree still reads the whole sentence from the copy', any(t.startswith('Lines rise') and t.endswith('selectable.') for t in ax), ax[:2])
    check('split: link inside stays a link with a name', b.js("document.querySelector('#lines a').getAttribute('aria-label')") == 'link stays a link')
    nlines = b.js("Math.max(...[...document.querySelectorAll('#lines .el-w')].map(w => +w.style.getPropertyValue('--i'))) + 1")
    check('split: lines indexed (more than one line)', nlines and nlines >= 2, nlines)
    b.viewport(420, 900); b.pump(1.0); b.settle()
    nlines2 = b.js("Math.max(...[...document.querySelectorAll('#lines .el-w')].map(w => +w.style.getPropertyValue('--i'))) + 1")
    check('split: lines re-indexed after a narrower resize', nlines2 > nlines, (nlines, nlines2))
    b.viewport(1440, 900); b.pump(0.8)
    # Magnetic: move the mouse near the button.
    r = b.js("(() => { const r = document.querySelector('#magnet').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    for i in range(12):
        b.cmd('Input.dispatchMouseEvent', type='mouseMoved', x=r[0] + 30 - i, y=r[1] + 10)
        b.pump(0.05)
    b.pump(0.4)
    mt = b.js("getComputedStyle(document.querySelector('#magnet')).transform")
    check('micro: magnetic button follows the pointer', mt not in ('none', None), mt)
    cur = b.js("document.querySelector('[data-el-cursor]').classList.contains('is-active') && document.querySelector('[data-el-cursor]').classList.contains('is-hover')")
    check('micro: cursor follower active and in hover state over the link', cur)
    b.shot(os.path.join(shots, 'reveal-02-magnet.png'))
    b.cmd('Input.dispatchMouseEvent', type='mouseMoved', x=1300, y=800); b.pump(0.6)
    # Scroll the whole page.
    total = b.js('document.documentElement.scrollHeight')
    for y in range(0, total, 450):
        b.js('window.scrollTo(0,%d)' % y); b.pump(0.25)
    b.pump(2.5)
    notin = b.js("[...document.querySelectorAll('[data-el-reveal]')].filter(e => !e.classList.contains('is-in') && !e.classList.contains('el-scrub')).map(e => e.id || e.textContent.slice(0, 20))")
    check('reveal: every element revealed once scrolled past', not notin, notin)
    odo = b.js("[...document.querySelectorAll('#odo .el-odo-col')].map(c => Math.round(-new DOMMatrix(getComputedStyle(c.firstChild).transform).m42 / c.offsetHeight) % 10).join('')")
    check('odometer: digit columns rest on 12480', odo == '12480', odo)
    check('odometer: accessible text is the final number', b.js("document.querySelector('#odo .el-sr').getAttribute('data-el-text')") == '12,480')
    b.js("Elevate.text.odometer('#odo', 13021)"); b.pump(3.0)
    odo2 = b.js("[...document.querySelectorAll('#odo .el-odo-col')].map(c => Math.round(-new DOMMatrix(getComputedStyle(c.firstChild).transform).m42 / c.offsetHeight) % 10).join('')")
    check('odometer: API rolls to a new value in the same format', odo2 == '13021' and b.js("document.querySelector('#odo .el-sr').getAttribute('data-el-text')") == '13,021', odo2)
    # Marquee and curve move over time while visible.
    b.js("document.querySelector('#mq').scrollIntoView({block: 'center'})"); b.pump(0.8)
    a = b.js("new DOMMatrix(getComputedStyle(document.querySelector('#mq .el-marquee-track')).transform).m41"); b.pump(1.0)
    c = b.js("new DOMMatrix(getComputedStyle(document.querySelector('#mq .el-marquee-track')).transform).m41")
    check('marquee: moves while visible', a != c, (a, c))
    b.js("document.querySelector('#curve').scrollIntoView({block: 'center'})"); b.pump(0.8)
    x0 = b.js("document.querySelector('#curve text').getAttribute('x')"); b.pump(1.0)
    x1 = b.js("document.querySelector('#curve text').getAttribute('x')")
    check('curve: text travels along the path', x0 != x1, (x0, x1))
    check('curve: svg is aria-hidden, sentence kept for screen readers', b.js("document.querySelector('#curve svg').getAttribute('aria-hidden') === 'true' && document.querySelector('#curve .el-sr').getAttribute('data-el-text').startsWith('Spoken words')"))
    b.shot(os.path.join(shots, 'reveal-03-curve.png'))
    b.js("window.scrollTo(0, document.querySelector('#corners').offsetTop - 300)"); b.pump(1.2)
    rt = b.js("parseFloat(document.querySelector('#corners').style.getPropertyValue('--el-rt'))")
    check('corners: top radius near the max while the panel top is low on screen', rt is not None and rt > 60, rt)
    b.js("window.scrollTo(0, document.querySelector('#corners').offsetTop + 40)"); b.pump(1.5)
    rt2 = b.js("parseFloat(document.querySelector('#corners').style.getPropertyValue('--el-rt'))")
    check('corners: top radius flattens at the top edge', rt2 is not None and rt2 < 5, rt2)
    b.shot(os.path.join(shots, 'reveal-04-corners.png'))
    seq_top = b.js(SCENE_INFO % '#seq')
    b.scroll_to(int(seq_top['top'] + (seq_top['h'] - seq_top['vh']) * 0.99), settle=False)
    ok = b.wait_for("document.querySelector('.el-seq-canvas.is-ready') !== null", 10)
    b.pump(1.5)
    check('sequence: canvas drew frames', ok)
    b.shot(os.path.join(shots, 'reveal-05-sequence-end.png'))
    px = b.js("(() => { const c = document.querySelector('.el-seq-canvas'); const d = c.getContext('2d').getImageData(Math.round(c.width * 0.85), Math.round(c.height / 2), 1, 1).data; return [d[0], d[1], d[2]]; })()")
    check('sequence: at the end the disc (orange) is on the right', px and px[0] > 200 and 120 < px[1] < 190, px)
    b.shot(os.path.join(shots, 'reveal-05b-sequence-after-check.png'))
    vis = b.js("(() => { const c = document.querySelector('.el-seq-canvas'), r = c.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width * 0.85, r.top + r.height / 2); return top === c && getComputedStyle(document.querySelector('[data-el-sequence]')).display === 'none'; })()")
    check('sequence: the canvas, not the poster, is what is on screen', vis)
    # Theme toggle.
    b.js("window.scrollTo(0,0)"); b.pump(0.5)
    before = b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()")
    mode0 = b.js("document.documentElement.getAttribute('data-el-mode')")
    b.js("document.querySelector('#toggle').click()"); b.pump(1.5); b.settle()
    mode1 = b.js("document.documentElement.getAttribute('data-el-mode')")
    after = b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()")
    check('mode: toggle flips the mode', mode0 != mode1, (mode0, mode1))
    check('mode: tokens morph to the other mode', before != after, (before, after))
    check('mode: choice persisted in localStorage', b.js("localStorage.getItem('el-mode')") == mode1)
    check('mode: aria-pressed reflects dark', b.js("document.querySelector('#toggle').getAttribute('aria-pressed')") == ('true' if mode1 == 'dark' else 'false'))
    b.shot(os.path.join(shots, 'reveal-06-mode-%s.png' % mode1))
    b.goto(base + 'reveal.html')
    check('mode: persists after reload', b.js("document.documentElement.getAttribute('data-el-mode')") == mode1)
    b.js("localStorage.removeItem('el-mode')")
    errs = b.console(('error',)); warns = [w for w in b.console(('warning',)) if 'Elevate' in w]
    check('reveal page: no console errors (CSP strict)', not errs, errs[:3])
    check('reveal page: no engine warnings', not warns, warns[:3])


def test_intro(b, base, shots):
    print('intro')
    b.viewport(1440, 900); b.media(False)
    for kind in ('assemble', 'gather', 'curtain', 'draw'):
        b.goto(base + 'scenes.html', ready=False)
        b.js('sessionStorage.clear()')
        b.goto(base + 'intro.html?kind=' + kind, ready=False)
        b.js("window.__ev = []; Elevate.on('introstart', d => __ev.push(['start', d.kind, d.duration, performance.now()])); Elevate.on('introend', d => __ev.push(['end', d.played, d.skipped, performance.now()]))")
        b.pump(0.4)
        b.shot(os.path.join(shots, 'intro-%s-1-early.png' % kind))
        done = b.wait_for("window.__ev.some(e => e[0] === 'end')", 25)
        ev = b.js('window.__ev')
        start = [e for e in ev if e[0] == 'start']
        end = [e for e in ev if e[0] == 'end']
        playing_seen = bool(start) or (end and end[0][1])
        dur = b.js("Elevate.intro.kind") == kind
        check('intro %s: played and ended' % kind, done and end and end[0][1] is True, ev)
        check('intro %s: kind honoured' % kind, dur)
        b.pump(0.3)
        b.shot(os.path.join(shots, 'intro-%s-2-settled.png' % kind))
        leftovers = b.js("[...document.querySelectorAll('#hero *')].filter(e => e.style.transform || e.style.opacity).length")
        check('intro %s: cleans its inline styles after settling' % kind, leftovers == 0, leftovers)
        vis = b.js("parseFloat(getComputedStyle(document.querySelector('#hero h1')).opacity)")
        check('intro %s: headline visible after' % kind, vis == 1, vis)
    # Engine-time duration under 2.5 s, reported by introstart.
    b.goto(base + 'scenes.html', ready=False); b.js('sessionStorage.clear()')
    b.goto(base + 'intro.html?kind=assemble', ready=False)
    b.js("window.__d = null; Elevate.on('introstart', d => window.__d = d.duration)")
    b.wait_for("document.documentElement.classList.contains('el-intro-done')", 25)
    d = b.js("window.__d") or b.js("1")
    check('intro: duration under 2.5 s (engine time)', d is not None and d <= 2.5, d)
    # Second visit in the same session: no intro, introend still fires (sticky) with played false.
    b.goto(base + 'intro.html', ready=True)
    res = b.js("new Promise(r => Elevate.on('introend', d => r(d)))", await_promise=True)
    check('intro: once per session (second load does not play)', res and res.get('played') is False, res)
    check('intro: introend reaches late listeners (sticky)', res is not None)
    # Skip on input.
    b.js('sessionStorage.clear()')
    b.goto(base + 'intro.html?kind=assemble', ready=False)
    b.wait_for("document.documentElement.classList.contains('el-intro-playing')", 10)
    b.js("window.__t0 = performance.now(); window.__skip = null; Elevate.on('introend', d => window.__skip = [d.skipped, performance.now() - window.__t0])")
    b.cmd('Input.dispatchKeyEvent', type='keyDown', key='ArrowDown', code='ArrowDown')
    b.wait_for('window.__skip !== null', 10)
    sk = b.js('window.__skip')
    check('intro: any input skips it (ends as skipped)', sk and sk[0] is True, sk)
    errs = b.console(('error',))
    check('intro: no console errors', not errs, errs[:3])


def test_mistakes(b, base, shots):
    print('authoring mistakes (negative control: warnings must appear)')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'mistakes.html')
    b.pump(1.0)
    warns = [w for w in b.console(('warning',)) if '[Elevate]' in w]
    expect = {
        'unknown property': 'unknown property "wobble"',
        'unknown reveal': 'unknown reveal "slide"',
        'unknown easing': 'unknown easing "bouncy"',
        'stop above 1': 'stop position 50 is above 1',
        'overflow ancestor': 'overflow hidden',
        'unknown scene type': 'unknown scene type "diagonal"',
        'undefined theme': 'theme "ghost" has no definition',
        'horizontal without track': 'horizontal scene has no .el-track',
        'length on horizontal': 'data-el-length is ignored on a horizontal scene',
        'length with a unit': 'data-el-length="300vh" has a unit',
        'nested scene': 'a scene inside another scene',
        'steps not a number': 'data-el-steps="three" is not a number',
        'step without a number': 'data-el-step="one" has no step number',
        'ratio not a number': 'data-el-ratio="fast" is not a number',
    }
    for label, needle in expect.items():
        hit = [w for w in warns if needle in w]
        check('warning: %s is named' % label, hit and 'Fix:' in hit[0], hit[:1] or warns[:2])
    check('warning: names the element', any('section#m-overflow' in w for w in warns))
    ln = b.js("(() => { const s = Elevate.scenes.get('#m-len'); return [s.height, innerHeight]; })()")
    check('mistakes: data-el-length="300vh" is read as 3 viewport heights', approx(ln[0], 3 * ln[1], 2), ln)
    rg = b.js("Elevate.scenes.get('#m-len').anims[0].range")
    check('mistakes: data-el-range="0.2-0.6" is read as 0.2 to 0.6', rg == [0.2, 0.6], rg)
    check('mistakes: a nested scene is not pinned', not b.js("document.querySelector('#m-nested').classList.contains('el-scene-on')"))
    errs = b.console(('error',))
    check('mistakes page: warnings only, no errors', not errs, errs[:3])


def test_file_url(b, base, shots):
    print('file:// load')
    b.viewport(1440, 900); b.media(False)
    url = 'file://' + os.path.join(HERE, 'scenes.html')
    b.goto(url)
    pin = b.js(SCENE_INFO % '#pin')
    b.scroll_to(pin['top'] + (pin['h'] - pin['vh']) * 0.5)
    p = b.js(PVAR % '#pin')
    check('file://: engine runs and scenes scrub', approx(p, 0.5, 0.02), p)
    errs = b.console(('error',))
    check('file://: no console errors', not errs, errs[:3])


CONTRAST_JS = """(() => { const cs = getComputedStyle(document.documentElement);
  const rgb = v => v.match(/[\\d.]+/g).slice(0, 3).map(Number);
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const a = L(rgb(cs.getPropertyValue('--el-bg'))) + 0.05, b = L(rgb(cs.getPropertyValue('--el-ink'))) + 0.05;
  return Math.round((a > b ? a / b : b / a) * 100) / 100; })()"""
PAIRS_JS = """(() => { const cs = getComputedStyle(document.documentElement);
  const rgb = v => v.match(/[\\d.]+/g).slice(0, 3).map(Number);
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = v => { const c = rgb(cs.getPropertyValue(v)); return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]) + 0.05; };
  const C = (t, bg) => { const a = L(t), b = L(bg); return Math.round((a > b ? a / b : b / a) * 100) / 100; };
  return { 'ink/bg': C('--el-ink', '--el-bg'), 'muted/bg': C('--el-muted', '--el-bg'), 'accent-ink/accent': C('--el-accent-ink', '--el-accent') }; })()"""
PANEL_ON_SCREEN = """(() => { const r = document.querySelector(%r).getBoundingClientRect();
  return { left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth,
    stage: document.querySelector('#strip .el-stage').scrollLeft, y: Math.round(scrollY) }; })()"""


def tab(b):
    b.cmd('Input.dispatchKeyEvent', type='keyDown', key='Tab', code='Tab', windowsVirtualKeyCode=9)
    b.cmd('Input.dispatchKeyEvent', type='keyUp', key='Tab', code='Tab', windowsVirtualKeyCode=9)


def test_theme_contrast(b, base, shots):
    print('theme morph keeps text readable')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'scenes.html?nointro')
    y0 = b.js("(() => { let y = 0, el = document.querySelector('#night'); while (el) { y += el.offsetTop; el = el.offsetParent; } return y; })()") - 450
    worst = (99, None)
    for dy in range(-260, 261, 20):
        b.scroll_to(y0 + dy)
        c = b.js(CONTRAST_JS)
        if c < worst[0]:
            worst = (c, dy)
    check('theme: ink/bg contrast stays at 3:1 or more across a light-to-night blend', worst[0] >= 3, worst)
    # R5: every text token stays readable against its own background through the whole blend,
    # in both directions (muted on bg, accent-ink on accent; not only ink on bg).
    worst = {}
    for dy in list(range(-260, 261, 20)) + list(range(260, -261, -20)):
        b.scroll_to(y0 + dy)
        for pair, c in b.js(PAIRS_JS).items():
            if c < worst.get(pair, (99,))[0]:
                worst[pair] = (c, dy)
    check('theme: muted/bg, accent-ink/accent and ink/bg keep 4.5:1 (less 0.1 for rounding) across the blend',
          worst and all(v[0] >= 4.4 for v in worst.values()), worst)
    b.media(True)
    b.goto(base + 'scenes.html')
    y0 = b.js("(() => { let y = 0, el = document.querySelector('#night'); while (el) { y += el.offsetTop; el = el.offsetParent; } return y; })()") - 450
    mids = set()
    for dy in range(-150, 151, 25):
        b.scroll_to(y0 + dy)
        mids.add(b.js("getComputedStyle(document.documentElement).getPropertyValue('--el-bg').trim()"))
    check('theme: reduced motion switches in one step (only the two end colours, never a blend)', mids == {'rgb(246 243 238 / 1)', 'rgb(24 25 15 / 1)'}, sorted(mids))
    b.media(False)


def test_navigation(b, base, shots):
    print('keyboard focus, anchors, resize, early API, destroy')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'nav.html')
    b.settle()
    b.js("document.querySelector('#start').focus()")
    tab(b); b.pump(0.3); b.settle()
    check('focus: Tab reaches the link of the active step', b.js('document.activeElement.id') == 's1', b.js('document.activeElement.id'))
    # R3: every step is reachable; focus in a hidden step makes that step the active, visible one.
    seen_steps = []
    for sid, n in (('s2', 2), ('s3', 3)):
        tab(b); b.pump(0.15)
        now = b.js("""(() => { const a = document.activeElement, st = a.closest('[data-el-step]');
          return { id: a.id, active: !!st && st.classList.contains('is-active'), step: document.querySelector('#steps').classList.contains('is-step-%d'),
            vis: getComputedStyle(st || a).visibility }; })()""" % n)
        b.settle()
        now['op'] = b.js("parseFloat(getComputedStyle(document.activeElement.closest('[data-el-step]')).opacity)")
        seen_steps.append(now)
    check('focus: Tab reaches the link of every step, and focus in a hidden step activates it at once',
          [x['id'] for x in seen_steps] == ['s2', 's3'] and all(x['active'] and x['step'] and x['vis'] == 'visible' and x['op'] > 0.99 for x in seen_steps), seen_steps)
    tab(b); b.pump(0.3); b.settle()
    act = b.js("document.activeElement.closest('.el-panel') ? document.activeElement.closest('.el-panel').id : document.activeElement.id")
    check('focus: after the last step Tab moves on to the strip', act == 'p1', act)
    ok = True; seen = []
    for i in range(1, 6):
        if i > 1:
            tab(b); b.pump(0.3); b.settle()
        info = b.js(PANEL_ON_SCREEN % ('#p%d' % i))
        seen.append(info)
        if not (info['stage'] == 0 and info['left'] >= -2 and info['right'] <= info['vw'] + 2):
            ok = False
    check('focus: Tab through the strip brings each panel on screen, the stage never scrolls', ok, seen)
    b.shot(os.path.join(shots, 'nav-01-focus-p5.png'))
    b.js("document.querySelector('#p3 a').scrollIntoView()"); b.pump(0.4)
    check('focus: scrollIntoView cannot scroll the clipped stage', b.js("document.querySelector('#strip .el-stage').scrollLeft") == 0)
    # Deep link into a panel.
    b.goto(base + 'nav.html#p4')
    b.pump(1.5); b.settle()
    info = b.js(PANEL_ON_SCREEN % '#p4')
    check('anchor: #p4 lands with panel 4 on screen', info['stage'] == 0 and info['left'] >= -2 and info['right'] <= info['vw'] + 2, info)
    b.shot(os.path.join(shots, 'nav-02-deeplink-p4.png'))
    b.goto(base + 'nav.html#strip')
    b.pump(1.5); b.settle()
    land = b.js("(() => { const s = Elevate.scenes.get('#strip'); return [Math.round(scrollY), Math.round(s.top + 0.6 * innerHeight)]; })()")
    check('anchor: link to an overlapped scene lands after the previous scene has gone', abs(land[0] - land[1]) <= 3, land)
    # Early API from a deferred page script.
    b.goto(base + 'nav.html')
    b.js("(() => { const s = Elevate.scenes.get('#strip'); scrollTo(0, s.top + s.dist * 0.7); })()"); b.pump(0.5); b.settle()
    ea = b.js('window.__early')
    check('api: scenes.onProgress / scenes.at called before boot still work', ea['calls'] > 0 and ea['at'] >= 1, ea)
    # Resize keeps the reader in place.
    b.js("(() => { const s = Elevate.scenes.get('#strip'); scrollTo(0, Math.round(s.top + s.dist * 0.5)); })()"); b.settle()
    b.viewport(1000, 900); b.pump(0.8); b.settle()
    p = b.js("Elevate.scenes.get('#strip').p")
    check('resize: a narrower window keeps the strip at the same progress', approx(p, 0.5, 0.03), p)
    # R4: a rotation changes the height (1000x900 to 1000x1400), or width and height together
    # (to 1440x900); the vh-tall sections above the strip reflow before the engine hears of it.
    for (w, h) in ((1000, 1400), (1440, 900)):
        b.js("(() => { const s = Elevate.scenes.get('#strip'); scrollTo(0, Math.round(s.top + s.dist * 0.5)); })()"); b.settle()
        b.viewport(w, h); b.pump(0.8); b.settle()
        p = b.js("Elevate.scenes.get('#strip').p")
        check('resize: changing the viewport to %dx%d (height, or height and width) keeps the strip at the same progress' % (w, h), approx(p, 0.5, 0.03), p)
    b.js("(() => { const s = Elevate.scenes.get('#strip'); scrollTo(0, Math.round(s.top + s.dist * 0.5)); })()"); b.settle()
    b.viewport(390, 844, mobile=True); b.pump(0.8); b.settle()
    inside = b.js("(() => { const s = Elevate.scenes.get('#strip'); return [s.mode, Math.round(scrollY), Math.round(s.top), Math.round(s.top + s.height)]; })()")
    check('resize: switching to a phone keeps the reader in the strip', inside[0] == 'swipe' and inside[2] - 2 <= inside[1] <= inside[3], inside)
    b.viewport(1440, 900); b.pump(0.8); b.settle()
    # Graphemes stay whole.
    pieces = b.js("[...document.querySelectorAll('#graph .el-c')].map(c => c.textContent)")
    check('split: a joined emoji and accented letters stay one piece each', pieces and len(pieces) == 10 and '\U0001F468‍\U0001F469‍\U0001F467' in pieces, pieces)
    # Destroy.
    n0 = b.js('Elevate.scenes.list.length')
    b.js("document.querySelector('#gone').remove(); Elevate.destroy()"); b.pump(0.5)
    n1 = b.js('Elevate.scenes.list.length')
    check('destroy: a removed scene is dropped', n1 == n0 - 1, (n0, n1))
    # E14: effects on elements that stay in the page can be removed, and set up again.
    b.js("Elevate.destroy('#graph'); Elevate.init(document.querySelector('#graph'))"); b.pump(0.3)
    again = b.js("[document.querySelectorAll('#graph .el-c').length, document.querySelectorAll('#graph .el-sr').length, document.querySelector('#graph').textContent]")
    check('destroy: destroy then init splits the text once again (no doubled pieces)', again[0] == 10 and again[2] == 'Café \U0001F468‍\U0001F469‍\U0001F467 naïve', again)
    b.js("document.querySelector('#graph').removeAttribute('data-el-reveal'); Elevate.destroy('#graph')"); b.pump(0.3)
    plain = b.js("""(() => { const g = document.querySelector('#graph');
      return { pieces: g.querySelectorAll('.el-w, .el-c').length, text: g.textContent, label: g.getAttribute('aria-label'), split: g.classList.contains('el-split'),
        op: getComputedStyle(g).opacity }; })()""")
    check('destroy: split text that stays in the page gets its plain text back', plain['pieces'] == 0 and plain['text'] == 'Café \U0001F468‍\U0001F469‍\U0001F467 naïve' and plain['label'] is None and not plain['split'] and plain['op'] == '1', plain)
    n2 = b.js("document.querySelector('#steps').removeAttribute('data-el-scene'); Elevate.destroy('#steps'); Elevate.refresh(); Elevate.scenes.list.length")
    b.pump(0.5); b.settle()
    st = b.js("""(() => { const s = document.querySelector('#steps');
      return { cls: s.className, h: s.offsetHeight, vh: innerHeight, eh: s.style.getPropertyValue('--el-h'), p: s.style.getPropertyValue('--p'),
        hidden: [...s.querySelectorAll('[data-el-step]')].filter(x => getComputedStyle(x).opacity !== '1').length }; })()""")
    check('destroy: a scene that stays in the page becomes a plain section again (no pin, every step shown)',
          n2 == n1 - 1 and st['cls'].strip() == '' and st['h'] < st['vh'] and st['eh'] == '' and st['p'] == '' and st['hidden'] == 0, (n2, st))
    errs = b.console(('error',)); warns = [w for w in b.console(('warning',)) if 'Elevate' in w]
    check('navigation page: no console errors', not errs, errs[:3])
    check('navigation page: no engine warnings', not warns, warns[:3])
    b.viewport(1440, 900)


def test_deeplink_intro(b, base, shots):
    print('deep link and the intro')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'scenes.html', ready=False); b.js('sessionStorage.clear()')
    b.goto(base + 'intro.html#more')
    res = b.js("new Promise(r => Elevate.on('introend', d => r(d)))", await_promise=True)
    check('intro: a deep link below the hero does not play the intro', res and res.get('played') is False, res)
    check('intro: the once-per-session flag is not spent', b.js("sessionStorage.getItem('el-intro-seen')") is None)


def test_failsafe(b, base, shots):
    print('engine dies after el-js: CSS failsafe')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'failsafe.html', ready=False)
    b.pump(3.6)
    st = b.js("[...document.querySelectorAll('[data-el-reveal]')].map(e => [e.id, getComputedStyle(e).opacity, getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage])")
    check('failsafe: every reveal, mask included, is visible after 3 s', all(x[1] == '1' and x[2] in ('none', None, '') for x in st), st)


SCENE_GEO = """(sel => { const s = Elevate.scenes.get(sel); return { top: s.top, dist: s.dist, travel: s.travel, trackLeft: s.trackLeft, mode: s.mode,
  vw: innerWidth, panels: s.panels.map(p => [p.el.id, p.left, p.w]) }; })(%r)"""
THEME_NOW = "document.documentElement.getAttribute('data-el-theme-now')"


def test_round2(b, base, shots):
    print('field-tested features: themes inside pins, page carrier, onProgress order, phone wipe, odometer, boxless flood')
    b.viewport(1440, 900); b.media(False)
    b.goto(base + 'round2.html?nointro')
    b.settle()
    # data-el-theme-at inside a pinned scene switches at that progress, not where the marker sits
    g = b.js(SCENE_GEO % '#at')
    b.scroll_to(g['top'] + 0.4 * g['dist'])
    t40 = b.js(THEME_NOW)
    b.scroll_to(g['top'] + 0.8 * g['dist'])
    t80 = b.js(THEME_NOW)
    check('theme-at: base before .6 of the pin, night after', (t40, t80) == ('base', 'night'), (t40, t80))
    # data-el-theme on a horizontal panel switches when the panel's centre crosses the screen's centre
    g = b.js(SCENE_GEO % '#hz2')
    pc = {pid: (g['trackLeft'] + left + w / 2 - g['vw'] / 2) / g['travel'] for pid, left, w in g['panels']}
    seen = []
    for pid, off in (('q2', -0.1), ('q2', 0.1), ('q4', 0.1)):
        b.scroll_to(g['top'] + (pc[pid] + off) * g['dist'])
        seen.append(b.js(THEME_NOW))
    check('panel themes: base before panel two, night on it, base again from panel four', seen == ['base', 'night', 'base'], (seen, g['mode']))
    # onProgress callbacks run after the frame's writes: they read the --p of the same frame, also after a jump
    g = b.js(SCENE_GEO % '#fl')
    b.js('window.__lag = 0')
    b.scroll_to(g['top'] + 0.5 * g['dist'])
    b.scroll_to(g['top'] + 0.55 * g['dist'])
    lag = b.js('[window.__lag, window.__calls]')
    check('onProgress: the callback sees this frame\'s --p (lag under 0.001)', lag[0] < 0.001 and lag[1] > 0, lag)
    # --el-page-p and data-el-by="page": a carrier across the whole page
    b.scroll_to(int(b.js('(document.documentElement.scrollHeight - innerHeight) * 0.5')))
    pp = b.js("[parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--el-page-p')), scrollY / (document.documentElement.scrollHeight - innerHeight), new DOMMatrix(getComputedStyle(document.querySelector('#car')).transform).m41]")
    check('page progress: --el-page-p on :root follows the scroll', approx(pp[0], pp[1], 0.01), pp)
    check('page progress: data-el-by="page" drives a fixed carrier (x 0 to 100 over the page)', approx(pp[2], 100 * pp[1], 2), pp)
    # odometer columns take the width of their settled digit (proportional figures leave no gap)
    b.wait_for('document.fonts.status === "loaded"', 10)
    b.scroll_to(int(b.js("(() => { let y = 0, el = document.querySelector('#odo'); while (el) { y += el.offsetTop; el = el.offsetParent; } return y; })()")) - 300)
    b.pump(2.5); b.settle()
    odo = b.js("""(() => { const cols = [...document.querySelectorAll('#odo .el-odo-col')];
      const digits = '1,211'.replace(/\D/g, '').split('');
      return cols.map((c, i) => { const d = digits[i], probe = document.createElement('span');
        probe.textContent = d; probe.style.setProperty('font', 'inherit'); document.querySelector('#odo').appendChild(probe);
        const w = probe.getBoundingClientRect().width; probe.remove(); return [d, Math.round(c.getBoundingClientRect().width * 10) / 10, Math.round(w * 10) / 10]; }); })()""")
    check('odometer: every column is as wide as its own digit (within 1 px)', odo and all(abs(c[1] - c[2]) <= 1 for c in odo), odo)
    widths = sorted(set(c[2] for c in odo))
    check('odometer: the test font has proportional figures (else the check above proves nothing)', len(widths) > 1, odo)
    # data-el-wipe-phone="none": on a phone that exit does not wipe; the other one still does
    b.viewport(390, 844, mobile=True)
    b.goto(base + 'round2.html?nointro')
    b.settle()
    g = b.js(SCENE_GEO % '#at')
    b.scroll_to(g['top'] + 0.99 * g['dist'])
    w = b.js("[document.querySelector('#w1').style.getPropertyValue('--wipe'), document.querySelector('#w2').style.getPropertyValue('--wipe')]")
    check('phone: a horizontal scene whose panels carry themes walks pinned by default', b.js("Elevate.scenes.get('#hz2').mode") == 'hpin', b.js("Elevate.scenes.get('#hz2').mode"))
    check('wipe-phone none: no wipe on the phone, the plain wipe still runs', w[0] == '' and w[1] not in ('', None) and float(w[1]) < 0.05, w)
    # a flood hidden with display: none under reduced motion does not turn the whole page into its world
    b.viewport(1440, 900); b.media(True)
    b.goto(base + 'round2-boxless.html')
    b.scroll_to(0)
    top = b.js(THEME_NOW)
    b.scroll_to(int(b.js("document.documentElement.scrollHeight - innerHeight * 1.6")))
    later = b.js(THEME_NOW)
    check('boxless flood: the page starts in base and reaches night at its themed section', (top, later) == ('base', 'night'), (top, later))
    b.media(False)
    errs = b.console()
    check('round2: no console errors', not errs, errs[:3])


TESTS = [('scenes', test_scenes), ('debug', test_debug), ('reduced', test_reduced), ('nojs', test_nojs), ('phone', test_phone),
         ('reveal', test_reveal_page), ('intro', test_intro), ('mistakes', test_mistakes), ('file', test_file_url),
         ('contrast', test_theme_contrast), ('nav', test_navigation), ('deeplink', test_deeplink_intro), ('failsafe', test_failsafe), ('round2', test_round2)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--port', type=int, default=8211)
    ap.add_argument('--shots', default=os.path.join(HERE, 'shots'))
    a = ap.parse_args()
    os.makedirs(a.shots, exist_ok=True)
    handler = functools.partial(CSPHandler, directory=ENGINE)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', a.port), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = 'http://127.0.0.1:%d/tests/core/' % a.port
    b = Browser()
    try:
        for name, fn in TESTS:
            if a.only and name not in a.only.split(','):
                continue
            try:
                fn(b, base, a.shots)
            except Exception as e:
                traceback.print_exc()
                check('%s: ran without crashing' % name, False, str(e)[:200])
    finally:
        b.close()
        srv.shutdown()
    failed = [r for r in RESULTS if not r[1]]
    print('\n%d checks, %d passed, %d failed' % (len(RESULTS), len(RESULTS) - len(failed), len(failed)))
    for r in failed:
        print('  FAILED: ' + r[0] + ('  [' + str(r[2])[:200] + ']' if r[2] != '' else ''))
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
