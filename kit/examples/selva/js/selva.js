/* Selva page script. Loaded last with defer.
   0. Before the engine boots: the phone walk gets a slower ratio (about one screen per room).
   1. The "sunfleck" field type (registered at the top level, so the first frame already uses it):
      a patch of sunlight with crisp leaf shadows in it, drawn under the type, that follows the
      hand with a slow lag, keeps swaying at rest and, when the hand rests, parks behind the
      drawing of the moment. On a phone it drifts on its own and the scroll pushes it.
   2. The descent: the share of the sun counts down continuously; the hand moves the forest's own
      fleck, and the floor plants show where it falls.
   3. The canopy of the opening answers the light: each cut leaf brightens near it and throws its
      shadow away from it.
   4. In the flat the hand is the sun outside: every window's patch, the wall light and the plant
      shadows swing with it, and the plants lean 11 degrees toward it with a lag.
   5. The window picker of the order section (progressive: without JS all four answers show). */
(function () {
  'use strict';
  var E = window.Elevate;
  if (!E) return;

  // 0. The engine reads data-el-ratio when it boots (DOMContentLoaded, after this deferred file).
  var rooms0 = document.getElementById('rooms');
  if (rooms0 && window.matchMedia && window.matchMedia('(max-width: 767px)').matches) rooms0.setAttribute('data-el-ratio', '0.42');

  // The opening clock: --t on :root, in seconds from the first frame after the fonts load, for 2.8 s (css/selva.css
  // turns it into every piece's eased progress). Skipped when motion is reduced, when the page
  // loads scrolled down or at an anchor, and cut short by any input.
  var root = document.documentElement;
  var h1 = document.querySelector('.hero h1');
  if (h1 && E.reveal && E.reveal.split) E.reveal.split(h1, 'chars');
  (function opening() {
    var still = root.classList.contains('el-reduced') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      window.scrollY > 10 || (location.hash && location.hash !== '#top');
    function end() { root.style.setProperty('--t', '9'); root.classList.add('op-done'); done = true; }
    var done = false, t0 = -1;
    if (still) { end(); return; }
    ['wheel', 'keydown', 'touchstart', 'pointerdown'].forEach(function (ev) {
      window.addEventListener(ev, function () { if (!done) end(); }, { once: true, passive: true });
    });
    function tick() {
      if (done) return;
      // performance.now, not the frame's timestamp: a slow first paint must not eat the opening
      var now = performance.now();
      if (t0 < 0) t0 = now;
      var t = (now - t0) / 1000;
      if (t > 2.8) { end(); return; }
      root.style.setProperty('--t', t.toFixed(3));
      requestAnimationFrame(tick);
    }
    // the canopy stays closed until the type is ready, so the letters never swap fonts while
    // they fall; a cap keeps a stalled font load from holding the page shut
    var started = false;
    function go() { if (started) return; started = true; requestAnimationFrame(function () { requestAnimationFrame(tick); }); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go);
    setTimeout(go, 2500);
    if (!document.fonts) go();
  })();

  // Where the light is now, in viewport px; read by the plants, the canopy and the descent.
  var SUN = { x: -1, y: -1, on: false, gain: 1, hand: false, park: null, alpha: 1 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------------------------------------------------------------- 1. sunfleck
  if (E.fields && E.fields.registerType) {
    E.fields.registerType('sunfleck', function (host) {
      var o = host.opt({ radius: 0.165, lag: 2.6, gain: 1 }, { radius: 0.3 });
      var x = 0, y = 0, tx = 0, ty = 0, g = 0, W = 0, H = 0, phone = false, vy = 0, al = 1;
      var leaves = [];
      function build() {
        var rnd = E.util && E.util.rng ? E.util.rng(23) : Math.random;
        leaves = [];
        for (var i = 0; i < 13; i++) {
          var a = rnd() * Math.PI * 2, r = Math.sqrt(0.05 + rnd() * 0.8);
          leaves.push({ ox: Math.cos(a) * r, oy: Math.sin(a) * r * 0.8, s: 0.2 + rnd() * 0.26, ang: rnd() * Math.PI,
                        ph: rnd() * 6.28, sp: 0.35 + rnd() * 0.4 });
        }
      }
      function leafShape(ctx, cx, cy, len, ang) {
        var w = len * 0.26;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-len / 2, 0);
        ctx.quadraticCurveTo(0, -w * 2, len / 2, 0);
        ctx.quadraticCurveTo(0, w * 2, -len / 2, 0);
        ctx.fill();
        ctx.restore();
      }
      return {
        // a soft patch of light over the whole screen: drawn at 1.5 device pixels per CSS pixel on
        // a 2x screen, not 2 (about 18 MB of texture instead of 32; check.py live.gpu-memory)
        res: Math.min(1, 1.5 / Math.min(2, window.devicePixelRatio || 1)),
        resize: function (w, h, first) {
          W = w; H = h;
          phone = !!(E.env && E.env.phone);
          if (first) { x = tx = w * 0.64; y = ty = h * 0.4; build(); }
        },
        settle: function () { x = W * 0.66; y = H * 0.38; g = 1; },
        step: function (dt) {
          var p = host.ptr, t = host.time;
          var R = o.radius * W;
          var idle = !p.present || phone || p.idle > 1.4;
          if (SUN.park && idle) {
            // the hand rests: the light goes and stands behind the drawing of the moment
            tx = SUN.park.x + Math.sin(t * 0.5) * R * 0.05;
            ty = SUN.park.y + Math.cos(t * 0.37) * R * 0.04;
          } else if (p.present && !phone) {
            tx = p.x + Math.sin(t * 0.5) * R * 0.06 * (1 - p.act);
            ty = p.y + Math.cos(t * 0.37) * R * 0.05 * (1 - p.act);
          } else {
            // drift on its own; the scroll pushes it, as a gust would move the canopy
            vy += (clamp(host.scrollV / 1600, -1, 1) * H * 0.18 - vy) * (1 - Math.exp(-dt * 2));
            tx = W * (0.5 + 0.26 * Math.sin(t * 0.13));
            ty = H * (0.4 + 0.14 * Math.sin(t * 0.19 + 1)) + vy;
          }
          var k = 1 - Math.exp(-dt * o.lag);
          x += (tx - x) * k; y += (ty - y) * k;
          g += ((o.gain || 0) - g) * (1 - Math.exp(-dt * 3));
          al += ((SUN.alpha || 1) - al) * (1 - Math.exp(-dt * 2));
          SUN.x = x; SUN.y = y; SUN.on = g > 0.05; SUN.gain = g; SUN.hand = p.present && !phone;
        },
        draw: function () {
          var ctx = host.begin();
          ctx.setTransform(host.dpr, 0, 0, host.dpr, 0, 0);
          if (g < 0.01) return;
          var R = o.radius * W, t = host.time, dark = host.dark;
          var a = (dark ? 0.42 : 0.92) * g * al;
          var c = dark ? '255, 236, 186' : '255, 251, 232';
          var grd = ctx.createRadialGradient(x, y, R * 0.05, x, y, R);
          grd.addColorStop(0, 'rgba(' + c + ',' + a + ')');
          grd.addColorStop(0.5, 'rgba(' + c + ',' + (a * 0.8) + ')');
          grd.addColorStop(0.78, 'rgba(' + c + ',' + (a * 0.35) + ')');
          grd.addColorStop(1, 'rgba(' + c + ',0)');
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.86, -0.3, 0, Math.PI * 2); ctx.fill();
          // crisp leaf shadows, only where the light falls (source-atop), swaying all the time
          ctx.globalCompositeOperation = 'source-atop';
          ctx.fillStyle = dark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(24, 58, 32, 0.5)';
          for (var i = 0; i < leaves.length; i++) {
            var L = leaves[i];
            var sw = Math.sin(t * L.sp + L.ph);
            leafShape(ctx, x + (L.ox + sw * 0.05) * R, y + (L.oy + Math.cos(t * L.sp * 0.8 + L.ph) * 0.04) * R,
                      L.s * R, L.ang + sw * 0.25);
          }
          ctx.globalCompositeOperation = 'source-over';
        },
        stats: function () { return { x: Math.round(x), y: Math.round(y), gain: +g.toFixed(2) }; }
      };
    });
  }

  E.on('ready', function () {
    var reduced = !!(E.env && E.env.reduced);
    var sunEl = document.querySelector('.sun');
    var sun = sunEl && E.instance(sunEl, 'field');

    // ---------------------------------------------------------------- 2. the descent
    var descent = document.getElementById('descent');
    var win = document.getElementById('window');
    var rooms = document.getElementById('rooms');
    var leaf = document.getElementById('leaf');
    var promise = document.getElementById('promise');
    var order = document.getElementById('order');
    var gauge = document.querySelector('[data-gauge]');
    var stage = descent && descent.querySelector('.el-stage');
    var fleck = descent && descent.querySelector('.fleck');
    var lit = descent && descent.querySelector('.ground.lit');
    var spot = descent && descent.querySelector('.ground.lit-spot');
    // The lit floor under the fleck, painted into a canvas: the same picture as .ground.lit, cut
    // to a soft circle. It used to be a CSS mask whose centre and radius changed every frame,
    // which the GPU re-rasterises each time (part of the blinking seen on real graphics cards).
    var spotCtx = spot && spot.getContext ? spot.getContext('2d') : null, spotKey = '';
    function paintSpot(mx, my, mr) {
      if (!spotCtx || !lit || !lit.complete || !lit.naturalWidth) return;
      var w = spot.clientWidth, h = spot.clientHeight;
      if (!w || !h) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var key = [w, h, dpr, Math.round(mx), Math.round(my), Math.round(mr)].join(',');
      if (key === spotKey) return;
      spotKey = key;
      var cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (spot.width !== cw || spot.height !== ch) { spot.width = cw; spot.height = ch; }
      var c = spotCtx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, w, h);
      if (mr < 1) return;
      // object-fit: cover, object-position: 50% 100%, as the img it stands for
      var iw = lit.naturalWidth, ih = lit.naturalHeight, k = Math.max(w / iw, h / ih);
      var dw = iw * k, dh = ih * k;
      c.drawImage(lit, (w - dw) / 2, h - dh, dw, dh);
      c.globalCompositeOperation = 'destination-in';
      var g = c.createRadialGradient(mx, my, 0, mx, my, mr);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.35, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
    }
    // The fall's big moving pictures, each in a canvas of small fixed pixel size that the GPU only
    // scales. As CSS backgrounds every strip was a layer of about 4150 by 3240 device pixels on a
    // 2x screen, the veil leaves and the scaled sun as large again: about 320 MB for one scene
    // (check.py live.gpu-memory), more than Chrome keeps, so tiles were evicted and every leaf layer vanished for a few
    // frames at a time (14 Dec 2026). A canvas is one texture of its own size whatever its
    // transform or scale. The CSS backgrounds stay for no script and reduced motion, and are
    // switched off (.has-flats) only once every canvas is drawn. Now about 120 MB.
    if (descent && document.createElement('canvas').getContext) (function flats() {
      var forest = descent.querySelectorAll('.layer:not(.lo)'), veil = descent.querySelectorAll('.veil span');
      var pics = {}, items = [], drawnMode = '';
      function mode() { return root.getAttribute('data-el-mode') === 'dark' ? 'dark' : 'light'; }
      function pic(src) {
        if (!pics[src]) {
          var im = new Image();
          pics[src] = new Promise(function (ok, no) { im.onload = function () { ok(im); }; im.onerror = no; });
          im.src = src;
        }
        return pics[src];
      }
      function canvas(host, cls) {
        var c = document.createElement('canvas');
        c.className = 'flat' + (cls ? ' ' + cls : '');
        c.setAttribute('aria-hidden', 'true');
        host.appendChild(c);
        return c;
      }
      // a forest strip: the picture repeated down 300vh, as the old pair of pieces showed it (the
      // lower piece, .lo, moved exactly as the upper one: one canvas in the upper does both)
      Array.prototype.forEach.call(forest, function (el) {
        var kind = /\bfar\b/.test(el.className) ? 'far' : /\bmid\b/.test(el.className) ? 'mid' : 'near';
        items.push({ c: canvas(el, 'strip'), src: function (m) { return 'assets/layer-' + kind + '-' + m + '.webp'; },
          draw: function (c, im) {
            var w = el.clientWidth, h = el.clientHeight * 2;
            if (!w || !h) return;
            var pw = im.naturalWidth, ph = im.naturalHeight;
            var H = Math.min(4096, Math.round(h * pw / w));
            c.width = pw; c.height = H;
            var k = H / (h * pw / w), x = c.getContext('2d');
            for (var y = 0; y < H; y += ph * k) x.drawImage(im, 0, y, pw, ph * k);
          } });
      });
      function square(el, max) {
        var d = Math.min(2, window.devicePixelRatio || 1);
        return Math.max(64, Math.min(max, Math.ceil(el.clientWidth * d)));
      }
      Array.prototype.forEach.call(veil, function (el) {
        var n = { v1: 1, v2: 8, v3: 4 }[el.className.split(' ')[0]];
        items.push({ c: canvas(el), src: function (m) { return 'assets/veil-' + n + '-' + m + '.svg'; },
          draw: function (c, im) {
            var s = square(el, 1024);
            c.width = c.height = s;
            c.getContext('2d').drawImage(im, 0, 0, s, s);
          } });
      });
      // the sun: its glow and its picture with leaf holes, which turns as you fall; the engine scales
      // .fleck from 3.1 down to .3, and a canvas is never re-rastered for that
      if (fleck) {
        items.push({ c: canvas(fleck, 'glow'), src: null, draw: function (c) {
          var s = 512, rgb = getComputedStyle(fleck).getPropertyValue('--c-sun').trim() || '255, 240, 186';
          c.width = c.height = s;
          var x = c.getContext('2d'), g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
          g.addColorStop(0, 'rgba(' + rgb + ', .55)');
          g.addColorStop(0.55, 'rgba(' + rgb + ', .18)');
          g.addColorStop(1, 'rgba(' + rgb + ', 0)');
          x.fillStyle = g;
          x.fillRect(0, 0, s, s);
        } });
        items.push({ c: canvas(fleck, 'dap'), src: function (m) { return 'assets/dapple-' + m + '.svg'; },
          draw: function (c, im) {
            var s = 1024;
            c.width = c.height = s;
            c.getContext('2d').drawImage(im, 0, 0, s, s);
          } });
      }
      function drawAll() {
        var m = mode();
        return Promise.all(items.map(function (it) { return it.src ? pic(it.src(m)) : Promise.resolve(null); }))
          .then(function (ims) {
            if (m !== mode()) return;
            items.forEach(function (it, i) { it.draw(it.c, ims[i]); });
            drawnMode = m;
            descent.classList.add('has-flats');
          }, function () { /* a picture failed: the CSS version stays */ });
      }
      drawAll();
      new MutationObserver(function () { if (mode() !== drawnMode) drawAll(); })
        .observe(root, { attributes: true, attributeFilter: ['data-el-mode'] });
      var rz = 0;
      E.on('resize', function () {
        clearTimeout(rz);
        rz = setTimeout(function () { if (drawnMode) drawAll(); }, 150);
      });
    })();
    var seed = descent && descent.querySelector('.seedling');
    var dP = 0, wP = 0, rP = 0, lP = 0, pP = 0, shown = '';
    function lightAt(p) {
      // 100 % in the canopy, 5 % in the understory, 2 % on the floor, falling continuously
      if (p < 0.1) return 100;
      if (p < 0.44) return 100 * Math.pow(0.05, (p - 0.1) / 0.34);
      if (p < 0.62) return 5;
      if (p < 0.8) return 5 - 3 * (p - 0.62) / 0.18;
      return 2;
    }
    if (descent && gauge) {
      E.scenes.onProgress(descent, function (p) {
        dP = p;
        var v = String(Math.round(lightAt(p)));
        if (v !== shown) { shown = v; gauge.textContent = v; }
      });
    }
    if (win) E.scenes.onProgress(win, function (p) { wP = p; });
    if (rooms) E.scenes.onProgress(rooms, function (p) { rP = p; });
    if (leaf) E.scenes.onProgress(leaf, function (p) { lP = p; });
    if (promise) E.scenes.onProgress(promise, function (p) { pP = p; });

    // One light: the sun patch shines over the canopy and again from the flooded leaf onward;
    // in between the forest's own fleck, the windows and the balcony sun carry it.
    function sunGain() {
      if (!sun) return;
      // ...and rests over the order and the footer, which carry their own light
      var ot = order ? order.getBoundingClientRect().top : 1e9;
      var g = (dP <= 0 || (lP >= 0.4 && ot > window.innerHeight * 0.35)) ? 1 : 0;
      if (g !== sun.o.gain) sun.set({ gain: g });
    }

    // the drawing the light parks behind while the hand rests in the promise
    var pw = promise && promise.querySelector('.pw-win');
    var pk = promise && promise.querySelector('.pk');
    var bike = promise && promise.querySelector('.bike');
    function park() {
      if (!promise || !promise.classList.contains('is-active')) { SUN.park = null; SUN.alpha = 1; return; }
      var el = pP < 0.33 ? pw : pP < 0.7 ? pk : bike;
      if (!el) { SUN.park = null; return; }
      var r = el.getBoundingClientRect();
      SUN.park = { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
      SUN.alpha = 0.55;
    }

    // ---------------------------------------------------------------- 3. the canopy answers the light
    var hero = document.querySelector('.hero');
    var cuts = Array.prototype.slice.call(document.querySelectorAll('.hero .canopy:not(.back) .cut'));
    // The shadow and brightness are filters, and a filter that changes is re-rasterised: so they
    // never change while the page scrolls (a scroll moves the sun patch too), and only after the
    // light has moved a good step, never on every frame of its sway.
    var lastLx = -1e4, lastLy = -1e4, lastSY = -1, scrollT = 0;
    function canopyLight(vw, vh) {
      if (!hero || reduced || window.scrollY > vh) return;
      var now = performance.now();
      if (window.scrollY !== lastSY) { lastSY = window.scrollY; scrollT = now; return; }
      if (now - scrollT < 400) return;
      if (Math.abs(SUN.x - lastLx) < 24 && Math.abs(SUN.y - lastLy) < 24) return;
      lastLx = SUN.x; lastLy = SUN.y;
      var boxes = cuts.map(function (c) { return c.getBoundingClientRect(); });
      for (var i = 0; i < cuts.length; i++) {
        var b = boxes[i], cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        var dx = cx - SUN.x, dy = cy - SUN.y, d = Math.max(1, Math.hypot(dx, dy));
        var near = clamp(1 - d / (vw * 0.55), 0, 1) * SUN.gain;
        var len = 10 + 34 * near;
        cuts[i].style.setProperty('--lx', Math.round(dx / d * len) + 'px');
        cuts[i].style.setProperty('--ly', Math.round(dy / d * len + 6) + 'px');
        cuts[i].style.setProperty('--lb', (0.9 + 0.32 * near).toFixed(2));
      }
    }

    // ---------------------------------------------------------------- 4. the sun outside the flat
    var flatEls = [rooms, leaf].filter(Boolean);
    var sunX = 0, sunW = 1e3;
    function flatSun(vw) {
      var inFlat = (rP > 0 && rP < 1) || (lP > 0 && lP < 0.4);
      if (!inFlat || reduced) return;
      var P = E.pointer || {};
      var target = P.active ? clamp((P.x / vw - 0.5) * 2, -1, 1) : 0;
      sunX += (target - sunX) * 0.06;
      if (Math.abs(sunX - sunW) > 0.004) {
        sunW = sunX;
        for (var i = 0; i < flatEls.length; i++) {
          flatEls[i].style.setProperty('--sun', sunX.toFixed(3));
          flatEls[i].style.setProperty('--sun-abs', Math.abs(sunX).toFixed(3));
        }
      }
    }

    var plants = Array.prototype.slice.call(document.querySelectorAll('.plant'));
    var leans = plants.map(function () { return 0; });
    var inRoom = plants.map(function (p) { return !!p.closest('.rooms, .balset'); });

    var fdx = 0, fdy = 0;
    E.onFrame(function () {
      sunGain();
      park();
      var vw = window.innerWidth, vh = window.innerHeight;
      // descent: the hand moves the fleck (with lag, inside a radius), the lit floor follows it
      if (stage && dP > 0 && dP < 1 && !reduced) {
        var P = E.pointer || {};
        var px = P.active ? P.x : vw / 2, py = P.active ? P.y : vh / 2;
        fdx += ((px - vw / 2) * 0.55 - fdx) * 0.06;
        fdy += ((py - vh / 2) * 0.4 - fdy) * 0.06;
        stage.style.setProperty('--fdx', fdx.toFixed(1) + 'px');
        stage.style.setProperty('--fdy', fdy.toFixed(1) + 'px');
        if (fleck && lit) {
          var fr = fleck.getBoundingClientRect(), lr = lit.getBoundingClientRect();
          var cx = fr.left + fr.width / 2, cy = fr.top + fr.height / 2;
          // the band moves by transform: its box in viewport px over its layout size gives the scale
          var sx = lr.width / (spot && spot.clientWidth || lr.width || 1);
          paintSpot((cx - lr.left) / sx, (cy - lr.top) / sx, (fr.width * 0.9 + 60) / sx);
          if (seed) {
            var sr = seed.getBoundingClientRect();
            var d = Math.hypot(cx - (sr.left + sr.width / 2), cy - (sr.top + sr.height * 0.4));
            seed.style.setProperty('--lit', clamp(1 - d / (fr.width * 0.8 + 80), 0, 1).toFixed(2));
          }
        }
      }
      if (reduced) return;
      canopyLight(vw, vh);
      flatSun(vw);
      // plants lean toward a real hand only (a light drifting on its own would keep the walk
      // moving at rest): 11 degrees in the flat, 5 elsewhere; read every box first, then write
      var P2 = E.pointer || {};
      var hand = P2.active && !(E.env && E.env.touch), boxes = [];
      for (var i = 0; i < plants.length; i++) boxes.push(plants[i].getBoundingClientRect());
      for (var j = 0; j < plants.length; j++) {
        var b = boxes[j], target = 0;
        if (hand && b.right > 0 && b.left < vw && b.bottom > 0 && b.top < vh && b.width > 0) {
          var dx = (P2.x - (b.left + b.width / 2)) / Math.max(220, b.width);
          target = clamp(dx, -1, 1) * (inRoom[j] ? 11 : 5);
        }
        if (Math.abs(target - leans[j]) > 0.25) {
          leans[j] = target;
          plants[j].style.setProperty('--lean', target.toFixed(1) + 'deg');
        }
      }
    });

    // ---------------------------------------------------------------- 5. window picker
    var buttons = Array.prototype.slice.call(document.querySelectorAll('.dir'));
    var answers = Array.prototype.slice.call(document.querySelectorAll('.answer'));
    var onSill = Array.prototype.slice.call(document.querySelectorAll('.sill-plant'));
    function pick(dir) {
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-dir') === dir)); });
      answers.forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('data-for') === dir); });
      onSill.forEach(function (s) { s.classList.toggle('on', s.getAttribute('data-for') === dir); });
      if (order) order.setAttribute('data-dir', dir);
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { pick(b.getAttribute('data-dir')); });
    });
    // Start with the darkest window chosen: the answer most visitors in flats need.
    if (buttons.length) pick('n');
  });
})();
