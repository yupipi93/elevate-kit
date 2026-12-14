/* Lumen: the page's own code. Loaded last with defer, after elevate-fields.js.

   The idea it performs: the lamp is the only light of the page. One state, computed every frame
   from the scroll (S below), says where the lamp stands, how bright its glass is, the colour of
   its light, how far it reaches and how much daylight there is. The room canvas (a field type,
   "room") paints that light; the lamp drawing reads it as CSS variables; every text marked data-ink
   takes dark or light ink from the light that falls on it.

   Light is drawn as a ramp of named, saturated colours (core, middle, fringe), never as one colour
   faded over black: a faded amber over black is brown, a sunrise is red, then amber, then white.

   1. Helpers.  2. The room field.  3. Static parts (LED ring, wood, reserve).
   4. On ready: the still page (reduced motion) or the performed one: spots, tracks, intro, the
      night (the sleeper, the window, the moon), clock, readouts, ink, labels, the glass under the
      hand. */
(function () {
  'use strict';
  // When the type is ready, taken as early as possible: the opening belongs right after it.
  var fontsAt = 0, fontsWait = [];
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { fontsAt = performance.now(); fontsWait.forEach(function (f) { f(); }); });
  }
  var E = window.Elevate;
  if (!E) return;

  // ------------------------------------------------------------------ 1. helpers
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  var EASE = {
    linear: function (t) { return t; },
    in2: function (t) { return t * t; },
    out2: function (t) { return 1 - (1 - t) * (1 - t); },
    out3: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut2: function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    inOut3: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  };
  function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgb(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
  function hex(c) { return '#' + c.map(function (v) { var s = Math.round(clamp(v, 0, 255)).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }
  // Colour of a black body at k kelvin (Tanner Helland's fit), 0..255.
  function kelvin(k) {
    var t = k / 100, r, g, b;
    if (t <= 66) {
      r = 255;
      g = 99.4708 * Math.log(t) - 161.1196;
      b = t <= 19 ? 0 : 138.5177 * Math.log(t - 10) - 305.0448;
    } else {
      r = 329.6987 * Math.pow(t - 60, -0.1332);
      g = 288.1222 * Math.pow(t - 60, -0.0755);
      b = 255;
    }
    return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
  }
  function lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function lumOf(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
  function num(n, d) { return n.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  var DARK = [18, 13, 10], WHITE = [255, 252, 245];
  // The morning room: warm on the lamp's side, a cooler cream away from it.
  var DAY_WARM = [247, 222, 182], DAY_COOL = [238, 233, 224], DAY_WARM_N = [214, 186, 150], DAY_COOL_N = [196, 186, 172];
  // The sunrise's named colours: ember, amber, white-gold (stage 1, 2, 3).
  var SUN = [[0, [92, 14, 8]], [1, [194, 48, 26]], [2, [240, 138, 46]], [3, [255, 238, 204]]];
  function sunCol(s) {
    s = clamp(s, 0, 3);
    for (var i = 1; i < SUN.length; i++) if (s <= SUN[i][0]) return mix3(SUN[i - 1][1], SUN[i][1], s - SUN[i - 1][0]);
    return SUN[3][1].slice();
  }
  // Falloff of the pool from the glass (share of radius -> share of the light): a soft lamp, and a
  // pool with a visible edge (the sunrise's growing front). The canvas paints these stops and
  // lightAt() reads them, so the ink decision matches the picture.
  var FALL_S = [1, .96, .8, .52, .22, .06, 0], FALL_E = [1, 1, .98, .94, .8, .3, 0], FALL_T = [0, .12, .3, .52, .74, .9, 1];

  // The state of the room, written by update(), read by the canvas and the ink.
  var S = {
    gx: -999, gy: -999, I: 0, R: 100, day: 0, edge: 0, table: 0, tableY: 9999, tableX: 1e5, radar: 0, rx: 0, ry: 0,
    ramp: [DARK, DARK, DARK], base: DARK.slice(), dirty: true, ptrGlow: 0, px: -999, py: -999, time: 0, W: 1, H: 1, warmX: 0
  };
  // Ramp colour and alpha at share t of the radius.
  function rampAt(i) {
    var c = i < 2 ? S.ramp[0] : i < 4 ? mix3(S.ramp[0], S.ramp[1], (i - 1) / 3) : i < 5 ? S.ramp[1] : mix3(S.ramp[1], S.ramp[2], (i - 4) / 2);
    return [c, lerp(FALL_S[i], FALL_E[i], S.edge)];
  }
  function poolAt(t) {
    if (t >= 1) return null;
    for (var i = 1; i < FALL_T.length; i++) {
      if (t <= FALL_T[i]) {
        var k = (t - FALL_T[i - 1]) / (FALL_T[i] - FALL_T[i - 1]), a = rampAt(i - 1), b = rampAt(i);
        return [mix3(a[0], b[0], k), lerp(a[1], b[1], k)];
      }
    }
    return null;
  }
  function baseAt(x) {
    if (S.day <= 0) return DARK;
    var w = clamp(1 - Math.abs(x - S.warmX) / (S.W * 1.1), 0, 1);
    return mix3(DARK, mix3(S.dayCool || DAY_COOL, S.dayWarm || DAY_WARM, w * w), S.day);
  }
  // What the room looks like at (x, y).
  function lightAt(x, y) {
    var d = Math.sqrt((x - S.gx) * (x - S.gx) + (y - S.gy) * (y - S.gy));
    var c = baseAt(x), p = poolAt(d / Math.max(1, S.R));
    if (p) c = mix3(c, p[0], Math.min(1, S.I) * p[1]);
    if (S.I > 1) { var q = poolAt(d / Math.max(1, S.R * .5)); if (q) c = mix3(c, WHITE, Math.min(1, (S.I - 1) * 1.2) * q[1]); }
    if (S.table > 0 && y > S.tableY && x < S.tableX) c = mix3(c, [0, 0, 0], .28 * S.table * (1 - S.day));
    return c;
  }

  // ------------------------------------------------------------------ 2. the room field
  var room = null;
  if (E.fields && E.fields.registerType) {
    E.fields.registerType('room', function (host) {
      host.opt({ fade: false, burst: false }, {});
      var W = 1, H = 1;
      var impl = {
        resize: function (w, h) { W = w; H = h; S.W = w; S.H = h; S.dirty = true; },
        step: function (dt) { S.time = host.time; if (room && room.update) room.update(dt, host); },
        settle: function () { if (room && room.update) room.update(0, host); },
        // The light is soft: half resolution (a third on a phone) is enough.
        res: E.env && E.env.phone ? 0.34 : 0.5,
        draw: function (force) {
          if (!force && !S.dirty) return;
          S.dirty = false;
          var ctx = host.begin(0);
          ctx.setTransform(host.dpr, 0, 0, host.dpr, 0, 0);
          ctx.fillStyle = rgb(DARK);
          ctx.fillRect(0, 0, W, H);
          // daylight: warm on the lamp's side
          if (S.day > .002) {
            var dg = ctx.createLinearGradient(S.warmX - W * 1.1, 0, S.warmX + W * 1.1, 0);
            dg.addColorStop(0, rgba(S.dayCool, S.day));
            dg.addColorStop(.5, rgba(S.dayWarm, S.day));
            dg.addColorStop(1, rgba(S.dayCool, S.day));
            ctx.fillStyle = dg;
            ctx.fillRect(0, 0, W, H);
          }
          var a = Math.min(1, S.I), cx = S.gx, cy = S.gy, r = Math.max(4, S.R);
          if (a > 0.002) {
            var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
            for (var i = 0; i < FALL_T.length; i++) { var st = rampAt(i); g.addColorStop(FALL_T[i], rgba(st[0], a * st[1])); }
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
          }
          if (S.I > 1) {
            var w2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * .5), o = Math.min(1, (S.I - 1) * 1.2);
            for (var j = 0; j < FALL_T.length; j++) w2.addColorStop(FALL_T[j], rgba(WHITE, o * rampAt(j)[1]));
            ctx.fillStyle = w2;
            ctx.fillRect(0, 0, W, H);
          }
          if (S.table > 0.01 && S.tableY < H) {
            var ty = S.tableY, sh = .28 * S.table * (1 - S.day), tx = Math.min(W, S.tableX);
            ctx.fillStyle = 'rgba(0,0,0,' + sh.toFixed(3) + ')';
            ctx.fillRect(0, ty, tx, H - ty);
            if (a > 0.01) {
              ctx.save();
              ctx.translate(cx, ty);
              ctx.scale(1, .2);
              var tg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * .8);
              tg.addColorStop(0, rgba(S.ramp[0], .6 * a * S.table));
              tg.addColorStop(.5, rgba(S.ramp[1], .3 * a * S.table));
              tg.addColorStop(1, rgba(S.ramp[2], 0));
              ctx.fillStyle = tg;
              ctx.beginPath(); ctx.arc(0, 0, r * .8, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
              var eg = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
              eg.addColorStop(0, rgba(S.ramp[1], 0));
              eg.addColorStop(.5, rgba(S.ramp[0], .6 * a * S.table));
              eg.addColorStop(1, rgba(S.ramp[1], 0));
              ctx.fillStyle = eg;
              ctx.fillRect(0, ty - 1, tx, 2);
            }
            // morning: the lamp's long soft shadow on the table, away from the window
            if (S.day > .05) {
              ctx.save();
              ctx.translate(S.rx - S.lw * .55, ty + S.lh * .012);
              ctx.scale(1, .075);
              var shg = ctx.createRadialGradient(0, 0, 0, 0, 0, S.lw * 1.35);
              shg.addColorStop(0, 'rgba(70,46,24,' + (.3 * S.day * S.table).toFixed(3) + ')');
              shg.addColorStop(1, 'rgba(70,46,24,0)');
              ctx.fillStyle = shg;
              ctx.beginPath(); ctx.arc(0, 0, S.lw * 1.35, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
            }
          }
          // the radar: arcs leave the base, at the pace of the sleeper's breath (11 a minute)
          if (S.radar > 0.01) {
            ctx.lineWidth = 1.5;
            for (var k = 0; k < 4; k++) {
              var ph = ((S.time / 5.45) + k / 4) % 1, rr = 30 + ph * Math.max(W, H) * .62;
              ctx.strokeStyle = 'rgba(240,226,200,' + (S.radar * .2 * (1 - ph)).toFixed(3) + ')';
              ctx.beginPath(); ctx.arc(S.rx, S.ry, rr, -1.45, -0.02); ctx.stroke();
            }
          }
          // the hand in the dark: a round, soft, warm light of its own (only where the room is dark)
          if (S.ptrGlow > 0.01) {
            var pr = 92, hg = ctx.createRadialGradient(S.px, S.py, 0, S.px, S.py, pr);
            hg.addColorStop(0, 'rgba(255,196,128,' + (.34 * S.ptrGlow).toFixed(3) + ')');
            hg.addColorStop(.45, 'rgba(255,170,100,' + (.16 * S.ptrGlow).toFixed(3) + ')');
            hg.addColorStop(1, 'rgba(255,160,90,0)');
            ctx.fillStyle = hg;
            ctx.beginPath(); ctx.arc(S.px, S.py, pr, 0, Math.PI * 2); ctx.fill();
          }
        },
        stats: function () { return { I: S.I, R: S.R, day: S.day }; }
      };
      return impl;
    });
  }

  // ------------------------------------------------------------------ 3. static parts
  // The light ring of the anatomy: 96 LEDs on an ellipse.
  var ringG = document.querySelector('.ring-leds');
  if (ringG) {
    var ns = 'http://www.w3.org/2000/svg';
    for (var i = 0; i < 96; i++) {
      var an = (i / 96) * Math.PI * 2, c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', (200 + Math.cos(an) * 57).toFixed(1));
      c.setAttribute('cy', (322 + Math.sin(an) * 6.6).toFixed(1));
      c.setAttribute('r', Math.sin(an) > 0 ? '1.9' : '1.3');
      ringG.appendChild(c);
    }
  }
  var lampEl = document.querySelector('.lamp');
  var woodTarget = 0, woodNow = 0;
  var cta = document.querySelector('[data-reserve]');
  Array.prototype.forEach.call(document.querySelectorAll('.wood'), function (b) {
    b.addEventListener('click', function () {
      var walnut = b.getAttribute('data-wood') === 'walnut';
      woodTarget = walnut ? 1 : 0;
      Array.prototype.forEach.call(document.querySelectorAll('.wood'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      if (cta) cta.textContent = walnut ? 'Reserve in walnut, £40 deposit' : 'Reserve in ash, £40 deposit';
      document.querySelectorAll('.lamp').forEach(function (l) { if (l !== lampEl || E.env.reduced) l.style.setProperty('--wood', String(woodTarget)); });
      S.dirty = true;
    });
  });
  if (cta) {
    cta.addEventListener('click', function () {
      var msg = document.querySelector('.reserve-msg');
      if (msg) msg.textContent = 'Lamp No. 0413 in ' + (woodTarget ? 'walnut' : 'ash') + ' is yours to claim. (This is a kit example, so no money moves and no lamp ships.)';
    });
  }

  // ------------------------------------------------------------------ 4. on ready
  E.on('ready', function () {
    if (E.env.reduced) { still(); return; }
    performed();
  });

  // The still page: one lamp per still scene, lit as that scene would leave it.
  function still() {
    if (!lampEl) return;
    lampEl.style.setProperty('--glow', '1');
    var src = lampEl.cloneNode(true);
    var defs = src.querySelector('defs'); if (defs) defs.parentNode.removeChild(defs);
    ['.spot-sun', '.spot-anat', '.spot-reserve'].forEach(function (sel) {
      var spot = document.querySelector(sel);
      if (!spot) return;
      var l = src.cloneNode(true);
      l.style.setProperty('--glow', spot.getAttribute('data-glow') || '1');
      l.style.setProperty('--sep', spot.getAttribute('data-sep') || '0');
      spot.appendChild(l);
    });
  }

  function performed() {
    var root = document.documentElement;
    var vw = window.innerWidth, vh = window.innerHeight;
    var btn = document.querySelector('.glass-btn'), hint = document.querySelector('.glass-hint');
    var nav = document.querySelector('.nav');
    // The lamp leaves the hero for the page itself: one fixed lamp, above every scene.
    if (lampEl) document.body.insertBefore(lampEl, btn || document.body.firstChild);

    var el = {
      top: document.querySelector('#top'), night: document.querySelector('#night'),
      sun: document.querySelector('#sunrise'), morning: document.querySelector('#app'),
      anat: document.querySelector('#lamp'), reserve: document.querySelector('#reserve')
    };
    var SPOTS = { hero: '.spot-hero', night: '.spot-night', sun: '.spot-sun', sunend: '.spot-sunend', morning: '.spot-morning', anat: '.spot-anat' };
    var poses = {}, tracks = {}, clockPts = [], reserveSpot = document.querySelector('.spot-reserve');
    var phone = false;

    function sceneOf(e) { return e && E.scenes.get(e); }
    function y(e, p) { var s = sceneOf(e); return s ? s.top + p * s.dist : 0; }
    function docTop(e) { return E.util && E.util.docTop ? E.util.docTop(e) : e.getBoundingClientRect().top + window.scrollY; }

    function measureSpots() {
      Object.keys(SPOTS).forEach(function (k) {
        var s = document.querySelector(SPOTS[k]);
        if (!s) return;
        var st = s.closest('.el-stage') || s.closest('section');
        var r = s.getBoundingClientRect(), sr = st.getBoundingClientRect();
        if (s.closest('.night')) { var sc = sceneOf(el.night); sr = sc && sc.stage ? sc.stage.getBoundingClientRect() : sr; }
        poses[k] = { x: r.left - sr.left, y: r.top - sr.top, h: r.height || vh * .5 };
      });
      if (!poses.sunend) poses.sunend = poses.sun;
    }
    function reservePose() {
      if (!reserveSpot) return poses.anat;
      var r = reserveSpot.getBoundingClientRect();
      return { x: r.left, y: r.top, h: r.height };
    }

    // Keyframes along the document's scroll: [y, value, easing of the segment arriving there].
    function buildTracks() {
      var T = el.top, N = el.night, Su = el.sun, M = el.morning, A = el.anat;
      var R1 = el.reserve ? docTop(el.reserve) - vh * .12 : y(A, 1) + vh;
      tracks = {
        pose: [[y(T, 0), 'hero'], [y(T, .76), 'hero'], [y(T, 1), 'night', 'inOut3'], [y(N, .84), 'night'],
               [y(Su, .04), 'sun', 'inOut3'], [y(Su, .62), 'sun'], [y(Su, .72), 'sunend', 'inOut2'], [y(Su, 1), 'sunend'],
               [y(M, .02), 'morning', 'inOut2'], [y(M, 1), 'morning'], [y(A, .02), 'anat', 'inOut2'], [y(A, 1), 'anat'],
               [R1, 'reserve', 'inOut2']],
        // light: 1 is the full lamp; above 1 the glass over-exposes to white
        I: [[y(T, 0), 1], [y(T, .3), 1], [y(T, .64), .035, 'inOut2'], [y(T, .68), 0], [y(N, .8), 0], [y(N, .96), .3],
            [y(Su, .05), .95], [y(Su, .2), 1], [y(Su, .52), 1], [y(Su, .64), 1.25, 'inOut2'], [y(Su, 1), 1.1],
            [y(M, .1), .9], [y(M, .3), .85], [y(A, .05), .8], [y(A, .3), .62], [y(A, .8), .62], [y(A, 1), .85], [R1, .95, 'inOut2'], [R1 + vh * 1.2, .7]],
        // reach, as a share of the larger side of the screen
        R: [[y(T, 0), 1.5], [y(T, .3), 1.5], [y(T, .64), .1, 'inOut2'], [y(N, .9), .1], [y(N, 1), .1], [y(Su, .05), .15, 'out2'], [y(Su, .2), .22],
            [y(Su, .34), .95, 'inOut2'], [y(Su, .52), 1.08], [y(Su, .64), 2.8, 'in2'], [y(M, .05), 2.8], [y(M, .3), .3, 'inOut2'],
            [y(M, 1), .3], [y(A, .3), .42, 'inOut2'], [y(A, 1), .5], [R1, 1.3, 'inOut2'], [R1 + vh * 1.2, .9]],
        // 0: the lamp's kelvin; 1: the sunrise's named colours, stage by stage
        sunw: [[y(N, .8), 0], [y(N, .96), 1], [y(Su, .62), 1], [y(Su, .74), 0]],
        sun: [[y(N, .8), .5], [y(Su, .05), 1], [y(Su, .2), 1.25], [y(Su, .34), 2, 'inOut2'], [y(Su, .52), 2.1], [y(Su, .64), 3, 'inOut2']],
        T: [[y(T, .3), 2700], [y(T, .64), 1800], [y(Su, .6), 1800], [y(Su, .7), 3600], [y(M, 1), 3200], [y(A, 1), 2700], [R1, 2700]],
        edge: [[y(T, 0), 0], [y(Su, .18), 0], [y(Su, .3), 1], [y(Su, .52), 1], [y(Su, .66), .2]],
        day: [[y(Su, .54), 0], [y(Su, .68), 1, 'inOut2'], [y(M, .04), 1], [y(M, .3), .05, 'inOut2'], [y(A, .1), .02], [y(A, 1), .02], [R1, 0, 'inOut2']],
        glow: [[y(T, .3), 1], [y(T, .66), 0, 'inOut2'], [y(N, .78), 0], [y(N, .96), .1], [y(Su, .06), .16], [y(Su, .2), .2], [y(Su, .34), .8, 'inOut2'],
               [y(Su, .52), .86], [y(Su, .64), 1.12], [y(Su, 1), 1], [y(M, .3), .95], [y(A, .05), .7], [y(A, .3), .42], [y(A, .78), .42], [y(A, 1), .8],
               [R1, .95], [R1 + vh * 1.2, .75]],
        ember: [[y(N, .78), 0], [y(N, .96), 1, 'out2'], [y(Su, .22), 1], [y(Su, .34), 0]],
        ol: [[y(T, .56), 0], [y(T, .68), .55], [y(N, 1), .55], [y(Su, .12), 0]],
        table: [[y(T, 0), 1], [y(M, .1), 1], [y(M, .3), 0], [R1, 0], [R1 + 1, 1]],
        tablex: [[y(T, .76), 1], [y(T, 1), 0, 'inOut2'], [y(N, .84), 0], [y(Su, .06), 1]],
        radar: [[y(N, 0), 0], [y(N, .06), 1], [y(N, .86), 1], [y(N, .95), 0]],
        // the parts come apart one at a time, each with its label, so every stretch of the pin moves
        sep: [[y(A, .04), 0], [y(A, .16), .3, 'inOut2'], [y(A, .24), .32], [y(A, .36), .52, 'inOut2'], [y(A, .44), .54],
              [y(A, .56), .74, 'inOut2'], [y(A, .64), .76], [y(A, .76), 1, 'inOut2'], [y(A, .84), 1], [y(A, .97), 0, 'inOut3']],
        sunlit: [[y(Su, .0), 0], [y(Su, .5), 1]]
      };
      // The bedside clock: the page is one day long, and most of it is one night.
      clockPts = [[y(T, .05), 22 * 60 + 30], [y(T, .68), 23 * 60 + 10]];
      var ns = sceneOf(N);
      if (ns && ns.mode === 'hpin' && ns.travel > 0) {
        Array.prototype.forEach.call(N.querySelectorAll('.el-panel'), function (p) {
          var t = p.querySelector('.cap-time');
          if (!t) return;
          var hm = t.textContent.split(':'), m = (+hm[0]) * 60 + (+hm[1]);
          if (m < 12 * 60) m += 24 * 60;
          var pp = (p.offsetLeft + p.offsetWidth / 2 - vw / 2) / ns.travel;
          clockPts.push([ns.top + clamp(pp, 0, 1) * ns.dist, m]);
        });
      }
      clockPts.push([y(Su, .04), 30 * 60 + 12], [y(Su, .7), 30 * 60 + 42], [y(M, .5), 31 * 60 + 5], [y(A, 1), 37 * 60 + 40], [R1, 46 * 60 + 30]);
      clockPts.sort(function (a, b) { return a[0] - b[0]; });
    }
    function at(track, yy) {
      var t = tracks[track];
      if (!t || !t.length) return 0;
      if (yy <= t[0][0]) return t[0][1];
      for (var i = 1; i < t.length; i++) {
        if (yy <= t[i][0]) {
          var k = (yy - t[i - 1][0]) / Math.max(1, t[i][0] - t[i - 1][0]);
          k = (EASE[t[i][2]] || EASE.linear)(clamp(k, 0, 1));
          return [t[i - 1][1], t[i][1], k];
        }
      }
      return t[t.length - 1][1];
    }
    function val(track, yy) { var v = at(track, yy); return typeof v === 'number' ? v : lerp(v[0], v[1], v[2]); }
    function poseAt(yy) {
      var v = at('pose', yy), a, b;
      if (typeof v === 'string') return v === 'reserve' ? reservePose() : poses[v];
      a = v[0] === 'reserve' ? reservePose() : poses[v[0]];
      b = v[1] === 'reserve' ? reservePose() : poses[v[1]];
      if (!a || !b) return a || b;
      return { x: lerp(a.x, b.x, v[2]), y: lerp(a.y, b.y, v[2]), h: lerp(a.h, b.h, v[2]) };
    }

    // ---- the night: the sleeper, drawn as a body under a duvet, a landscape the walk travels along
    var sleeper = el.night && el.night.querySelector('.sleeper');
    var SVGNS = 'http://www.w3.org/2000/svg';
    function setD(sel, d) { var p = sleeper.querySelector(sel); if (p) p.setAttribute('d', d); }
    function drawSleeper() {
      var sc = sceneOf(el.night);
      if (!sleeper || !sc || !sc.track) return;
      var tw = sc.track.scrollWidth, H = vh, u = vh / 100;
      sleeper.setAttribute('viewBox', '0 0 ' + tw + ' ' + H);
      sleeper.style.width = tw + 'px';
      var cx = {};
      Array.prototype.forEach.call(sc.track.querySelectorAll('.el-panel'), function (p) {
        ['n-lead', 'n-a', 'n-b', 'n-c', 'n-d', 'n-e', 'n-end'].forEach(function (k) { if (p.classList.contains(k)) cx[k] = [p.offsetLeft, p.offsetWidth]; });
      });
      if (!cx['n-a']) return;
      var base = (phone ? .7 : .62) * H;
      var bed0 = cx['n-a'][0] - (phone ? .05 : .1) * vw;           // the head of the bed
      var P = phone ? .62 * vw : .3 * vw;                          // the pillow's length
      var mid = function (k, f) { return cx[k][0] + cx[k][1] * (f == null ? .5 : f); };
      var bend = tw - .12 * vw;  // the foot of the bed: it runs to the end, so the bed is still leaving as the lamp comes to the centre
      // the body under the duvet, as soft hills over a slightly sagging line
      var bumps = [
        [bed0 + P * .98, 17 * u, .11 * vw], [mid('n-b', .35), 9 * u, .3 * vw], [mid('n-b', .75), 6 * u, .16 * vw],
        [mid('n-c', .45), 19 * u, .16 * vw], [mid('n-c', .62), 6 * u, .035 * vw],
        [mid('n-d', .45), 12 * u, .22 * vw], [mid('n-e', .4), 10 * u, .12 * vw], [mid('n-e', .6), 8 * u, .1 * vw]
      ];
      if (phone) bumps.forEach(function (b) { b[2] *= 1.6; b[1] *= .55; });
      function top(x) {
        if (x < bed0 + P * .72) return base + 4 * u;
        var v = base - 3 * u + 1.6 * u * Math.sin(x / 190);
        for (var i = 0; i < bumps.length; i++) { var q = (x - bumps[i][0]) / bumps[i][2]; v -= bumps[i][1] * Math.exp(-q * q); }
        var fall = sstep(bend, bend + .06 * vw, x);
        return lerp(v, base + 16 * u, fall);
      }
      var x0 = bed0 + P * .62, step = 8, pts = [];
      for (var x = x0; x <= tw + step; x += step) pts.push(Math.round(x) + ' ' + top(x).toFixed(1));
      var contour = 'M' + pts.join(' L');
      setD('.duvet', contour + ' L' + Math.round(tw + step) + ' ' + H + ' L' + Math.round(x0) + ' ' + H + ' Z');
      setD('.breath', contour);
      // folds: shorter lines that follow the contour lower down
      var f1 = [], f2 = [];
      for (var fx = x0 + 40; fx <= tw; fx += 14) { f1.push(Math.round(fx) + ' ' + (top(fx) + 8 * u + 2 * u * Math.sin(fx / 120)).toFixed(1)); f2.push(Math.round(fx) + ' ' + (top(fx) + 19 * u + 3 * u * Math.sin(fx / 230 + 1)).toFixed(1)); }
      // the moon catches the crest of each fold: a pale line just under the contour
      var fl = [];
      for (var lx = x0 + 20; lx <= tw; lx += 12) fl.push(Math.round(lx) + ' ' + (top(lx) + 3.2 * u + 1.4 * u * Math.sin(lx / 90)).toFixed(1));
      setD('.fold-lit', 'M' + fl.join(' L'));
      setD('.fold1', 'M' + f1.join(' L'));
      setD('.fold2', 'M' + f2.join(' L'));
      // the bed: a mattress edge under the duvet, from the head to the foot
      setD('.mattress', 'M' + Math.round(bed0) + ' ' + (base + 9 * u).toFixed(1) + ' L' + Math.round(tw + 10) + ' ' + (base + 9 * u).toFixed(1) +
           ' L' + Math.round(tw + 10) + ' ' + H + ' L' + Math.round(bed0) + ' ' + H + ' Z');
      // the pillow and her head, the hair spilling over it
      var px0 = bed0, py = base - 1 * u;
      setD('.pillow', 'M' + px0 + ' ' + (py + 6 * u) + ' C ' + px0 + ' ' + (py - 8 * u) + ' ' + (px0 + P * .2) + ' ' + (py - 10 * u) + ' ' + (px0 + P * .5) + ' ' + (py - 10 * u) +
           ' S ' + (px0 + P) + ' ' + (py - 8 * u) + ' ' + (px0 + P) + ' ' + (py + 6 * u) + ' Z');
      var hx = px0 + P * .66, hy = py - 9 * u, hr = 8.5 * u;
      setD('.head', 'M' + (hx - hr) + ' ' + hy + ' a' + hr + ' ' + (hr * .9) + ' 0 1 1 ' + (2 * hr) + ' 0 a' + hr + ' ' + (hr * .9) + ' 0 1 1 ' + (-2 * hr) + ' 0 Z');
      setD('.hair', 'M' + (hx + hr * .9) + ' ' + (hy - hr * .3) + ' C ' + (hx + hr * .4) + ' ' + (hy - hr * 1.1) + ' ' + (hx - hr * 1.3) + ' ' + (hy - hr * 1.1) + ' ' + (hx - hr * 1.1) + ' ' + (hy + hr * .2) +
           ' C ' + (hx - hr * 1.6) + ' ' + (hy + hr * .5) + ' ' + (hx - hr * 2.6) + ' ' + (hy + hr * .3) + ' ' + (hx - hr * 3.2) + ' ' + (hy + hr * .9) +
           ' C ' + (hx - hr * 2.2) + ' ' + (hy + hr * 1.1) + ' ' + (hx - hr * 1) + ' ' + (hy + hr * 1.3) + ' ' + (hx - hr * .2) + ' ' + (hy + hr * .8) + ' Z');
      setD('.hair-lit', 'M' + (hx - hr * 1.05) + ' ' + (hy - hr * .1) + ' C ' + (hx - hr * .9) + ' ' + (hy - hr * .9) + ' ' + (hx + hr * .2) + ' ' + (hy - hr * 1.05) + ' ' + (hx + hr * .85) + ' ' + (hy - hr * .35));
      // her arm out over the duvet, from the shoulder by the pillow, the hand open on the cover
      var ax0 = hx + hr * 1.3, ax1 = hx + hr * (phone ? 4.2 : 6.5), arm = [];
      for (var qx = ax0; qx <= ax1; qx += 6) arm.push(Math.round(qx) + ' ' + (top(qx) + 1.6 * u).toFixed(1));
      setD('.arm', 'M' + arm.join(' L'));
      var armEl = sleeper.querySelector('.arm'); if (armEl) armEl.setAttribute('stroke-width', (3.4 * u).toFixed(1));
      var hd = sleeper.querySelector('.hand:not(.hand2)');
      if (hd) { hd.setAttribute('cx', (ax1 + 1.6 * u).toFixed(0)); hd.setAttribute('cy', (top(ax1) + 1.8 * u).toFixed(0)); hd.setAttribute('rx', (2.6 * u).toFixed(1)); hd.setAttribute('ry', (1.7 * u).toFixed(1)); }
      // 02:15: her phone, face up on the duvet, and its cold light
      var phx = mid('n-c', .3), phy = top(phx) + 5 * u, g = sleeper.querySelector('.cold');
      if (g) { g.setAttribute('cx', phx.toFixed(0)); g.setAttribute('cy', phy.toFixed(0)); g.setAttribute('rx', (phone ? .55 : .24) * vw); g.setAttribute('ry', 24 * u); }
      var ph = sleeper.querySelector('.handset');
      if (ph) ph.setAttribute('transform', 'translate(' + phx.toFixed(0) + ' ' + phy.toFixed(0) + ') rotate(-8) scale(' + (u / 9).toFixed(3) + ')');
      var h2 = sleeper.querySelector('.hand2');
      if (h2) { h2.setAttribute('cx', (phx + 3.4 * u).toFixed(0)); h2.setAttribute('cy', (phy + .6 * u).toFixed(0)); h2.setAttribute('rx', (2.4 * u).toFixed(1)); h2.setAttribute('ry', (1.6 * u).toFixed(1)); }
    }

    // ---- ink: each marked text reads the light where it stands, with hysteresis
    var inkEls = Array.prototype.slice.call(document.querySelectorAll('[data-ink]'));
    var heroInk = Array.prototype.slice.call(document.querySelectorAll('.hero-copy [data-ink]'));
    var INK_D = [33, 22, 15], INK_L = [246, 238, 226];
    function contrast(l1, l2) { var a = Math.max(l1, l2), b = Math.min(l1, l2); return (a + .05) / (b + .05); }
    var LD = lumOf(INK_D), LL = lumOf(INK_L);
    var lastBg = '', lastNav = '';
    function inkPass(force) {
      var acc = [0, 0, 0], nAcc = 0;
      for (var i = 0; i < inkEls.length; i++) {
        var e = inkEls[i], r = e.getBoundingClientRect();
        if (r.bottom < -40 || r.top > vh + 40 || !r.width) continue;
        if (intro && heroInk.indexOf(e) >= 0) { if (!e.classList.contains('ink-d')) e.classList.add('ink-d'); continue; }
        var cy = clamp(r.top + r.height / 2, 0, vh), worstD = 99, worstL = 99;
        var xs = [r.left + Math.min(20, r.width / 2), r.left + r.width / 2, r.right - Math.min(20, r.width / 2)];
        for (var j = 0; j < 3; j++) {
          var lc = lightAt(xs[j], cy), L = lumOf(lc);
          if (r.top >= 0 && r.bottom <= vh) { acc[0] += lc[0]; acc[1] += lc[1]; acc[2] += lc[2]; nAcc++; }
          worstD = Math.min(worstD, contrast(L, LD));
          worstL = Math.min(worstL, contrast(L, LL));
        }
        // switch only when the other ink is clearly better: no flicker on the boundary
        var isD = e.classList.contains('ink-d');
        var wantD = isD ? !(worstL > worstD * 1.18) : worstD > worstL * 1.18;
        if (force) wantD = worstD > worstL;
        if (wantD !== isD) e.classList.toggle('ink-d', wantD);
      }
      var bg = nAcc ? rgb([acc[0] / nAcc, acc[1] / nAcc, acc[2] / nAcc]) : rgb(S.base);
      if (bg !== lastBg) { root.style.backgroundColor = bg; lastBg = bg; }
      // the navigation's backing takes the room's colour where it stands
      if (nav) {
        var n1 = lightAt(vw * .2, 28), n2 = lightAt(vw * .8, 28), nc = rgb(mix3(n1, n2, .5));
        if (nc !== lastNav) { nav.style.setProperty('--navbg', nc); lastNav = nc; }
      }
    }

    // ---- readouts
    var kel = document.querySelector('.r-kelvin'), luxR = document.querySelector('.r-lux');
    var luxN = document.querySelector('.lux-n'), clockEl = document.querySelector('.clock-time');
    function fmtClock(m) {
      m = Math.round(m) % (24 * 60);
      var h = Math.floor(m / 60), mm = m % 60;
      return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
    }
    function clockAt(yy) {
      if (!clockPts.length) return 22 * 60 + 30;
      if (yy <= clockPts[0][0]) return clockPts[0][1];
      for (var i = 1; i < clockPts.length; i++) {
        if (yy <= clockPts[i][0]) return lerp(clockPts[i - 1][1], clockPts[i][1], (yy - clockPts[i - 1][0]) / Math.max(1, clockPts[i][0] - clockPts[i - 1][0]));
      }
      return clockPts[clockPts.length - 1][1];
    }

    // ---- anatomy labels follow their parts
    var labs = Array.prototype.slice.call(document.querySelectorAll('.lab'));
    var ancs = {};
    if (lampEl) Array.prototype.forEach.call(lampEl.querySelectorAll('.anc'), function (a) { ancs[a.getAttribute('data-anc')] = a; });
    var SHOW = { glass: .22, ring: .44, board: .66, base: .9 };
    function placeLabels(sep, ap) {
      var lastL = -1e9, lastR = -1e9, curIdx = sep >= SHOW.base ? 3 : sep >= SHOW.board ? 2 : sep >= SHOW.ring ? 1 : sep >= SHOW.glass ? 0 : -1;
      labs.forEach(function (lab, idx) {
        var part = lab.getAttribute('data-part');
        var on = sep >= SHOW[part] && ap > .02 && ap < .98;
        if (lab.classList.contains('is-on') !== on) lab.classList.toggle('is-on', on);
        var cur = idx === curIdx && ap > .03 && ap < .96;
        if (lab.classList.contains('is-cur') !== cur) lab.classList.toggle('is-cur', cur);
        if (phone || !ancs[part]) return;
        var r = ancs[part].getBoundingClientRect(), w = lab.offsetWidth, h = lab.offsetHeight;
        var right = lab.classList.contains('lab-r');
        var tx = right ? r.left + 72 : r.left - 72 - w;
        var ty = r.top - 14;
        if (right) { ty = Math.max(ty, lastR); lastR = ty + h + 22; } else { ty = Math.max(ty, lastL); lastL = ty + h + 22; }
        ty = clamp(ty, 96, vh - h - 20);
        lab.style.setProperty('--tx', tx.toFixed(1) + 'px');
        lab.style.setProperty('--ty', ty.toFixed(1) + 'px');
      });
    }

    // ---- the glass under the hand: tap to dim, hold to switch off
    var user = 1, userNow = 1, holdT = 0, held = false, LEVELS = [1, .55, .25];
    var pulse = 0, hintShown = false, hintUntil = 0;
    function dimStep() {
      if (user === 0) { user = 1; return; }
      var i = LEVELS.indexOf(user);
      user = LEVELS[(i + 1) % LEVELS.length];
    }
    if (btn) {
      btn.addEventListener('pointerdown', function (ev) {
        held = false;
        clearTimeout(holdT);
        holdT = setTimeout(function () { held = true; user = 0; }, 550);
        if (ev.pointerType === 'mouse') ev.preventDefault();
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
        btn.addEventListener(t, function () { clearTimeout(holdT); });
      });
      btn.addEventListener('click', function () { if (held) { held = false; return; } dimStep(); });
      btn.addEventListener('keydown', function (ev) {
        if ((ev.key === ' ' || ev.key === 'Enter') && ev.repeat) { user = 0; held = true; }
      });
    }
    // Teach the gesture once, at the object: a pulse of the glass and a small line beside it.
    function teach(now) {
      if (hintShown) return;
      hintShown = true;
      pulse = now;
      hintUntil = now + 3600;
    }

    // ---- the intro: the lamp draws itself in the dark, lights, and its light finds the words
    var intro = null, actions = document.querySelector('.hero-copy .actions');
    var qs = location.search;
    var freeze = /[?&]lu-freeze=(\d+)/.exec(qs);
    freeze = freeze ? +freeze[1] / 1000 : null;
    var seen = false;
    try { seen = sessionStorage.getItem('lu-intro') === '1'; } catch (e) { seen = false; }
    var wantIntro = window.scrollY < 10 && !location.hash && (/[?&]el-intro\b/.test(qs) || freeze !== null || !seen);
    root.classList.add('lu-ready');
    function skipIntro() { if (intro && intro.t0 && freeze === null) intro.t0 = -1e9; }
    var INTRO_END = 2.6;
    if (wantIntro) {
      intro = { t0: 0 };
      root.classList.add('lu-intro');
      try { sessionStorage.setItem('lu-intro', '1'); } catch (e) { /* private mode */ }
      ['wheel', 'keydown', 'touchstart', 'pointerdown'].forEach(function (t) { window.addEventListener(t, skipIntro, { passive: true, once: true }); });
      var go = function () { if (intro && !intro.t0) intro.t0 = performance.now(); };
      if (fontsAt || !(document.fonts && document.fonts.ready)) go(); else fontsWait.push(go);
      setTimeout(go, 4000); // only if the font promise never settles
    }
    function endIntro() {
      intro = null;
      root.classList.remove('lu-intro');
      if (actions) actions.classList.add('is-lit');
      inkPass(true);
      if (phone) teach(performance.now() + 600);
    }
    // 0 to .6 s the outline draws in moonlight; held dark to .75; the glass bursts and settles; the
    // pool's edge then travels out over the words, which are dark ink on a dark room until it arrives.
    function introState(now) {
      if (!intro) return null;
      if (!intro.t0) return { draw: 1, fill: 0, glow: 0, I: 0, R: .04, ol: 0, edge: 1 };
      var t = freeze !== null ? freeze : (now - intro.t0) / 1000;
      if (t >= INTRO_END && freeze === null) { endIntro(); return null; }
      var burst = t < 1.0 ? EASE.out2(sstep(.75, 1.0, t)) * 1.35 : lerp(1.35, 1, EASE.inOut2(sstep(1.0, 1.6, t)));
      return {
        draw: 1 - EASE.out3(clamp(t / .6, 0, 1)),
        fill: sstep(.7, 1.15, t),
        glow: burst,
        I: EASE.out2(sstep(.75, 1.1, t)),
        R: lerp(.04, 1, EASE.inOut2(sstep(.85, 2.2, t))),
        ol: 1 - sstep(1.0, 1.8, t),
        edge: 1 - sstep(1.9, 2.6, t)
      };
    }

    // ---- the night's own layers: window, moon, moonlight, captions that keep clear of the lamp
    var nightSky = el.night && el.night.querySelector('.night-room');
    var caps = el.night ? Array.prototype.slice.call(el.night.querySelectorAll('.cap')) : [];
    var sunLine = el.sun && el.sun.querySelector('.morning-line');

    // ---- per frame
    var last = {}, frame = 0, lastClock = '', lastKel = '', lastLux = '', lastSunLux = '';
    var lastPx = -1, lastPy = -1, lastMove = 0, ptrG = 0;
    function setVar(e, k, v) {
      var key = (e === root ? 'r' : e === lampEl ? 'l' : e === btn ? 'b' : e === hint ? 'h' : e === nightSky ? 'n' : e === sunLine ? 's' : e === el.night ? 'N' : 'x') + k;
      if (last[key] === v) return;
      last[key] = v;
      e.style.setProperty(k, v);
    }
    room = {
      update: function (dt, host) {
        frame++;
        var yy = E.scroll && typeof E.scroll.smoothY === 'number' ? E.scroll.smoothY : window.scrollY;
        var now = performance.now(), it = introState(now);
        var pose = poseAt(yy);
        if (!pose) return;
        var vmax = Math.max(vw, vh);
        var I = val('I', yy), R = val('R', yy) * vmax, T = val('T', yy), day = val('day', yy);
        var glow = val('glow', yy), ol = val('ol', yy), sep = val('sep', yy), edge = val('edge', yy);
        var sunw = val('sunw', yy), sun = val('sun', yy), ember = val('ember', yy);
        var draw = 0, fill = 1;
        // the hand's dimmer: tap and hold change the whole room, eased
        userNow = lerp(userNow, user, 1 - Math.exp(-(dt || .016) * 7));
        if (Math.abs(userNow - user) < .002) userNow = user;
        var lampLit = clamp(glow, 0, 1) > .3;
        I *= lampLit ? userNow : 1; glow *= lampLit ? userNow : 1;
        if (it) { draw = it.draw; fill = it.fill; glow = it.glow; I = it.I; R = it.R * R; ol = it.ol; edge = it.edge; }
        if (root.getAttribute('data-el-mode') === 'dark') { I *= .82; }

        var h = pose.h, w = h * 0.715, sc = h / 1000;
        var lift = sep * 230 * h / 560;
        var gx = pose.x + w * .5, gyGlass = pose.y + h * 198 / 560 - lift;
        var gy = lerp(gyGlass, pose.y + h * (322 - sep * 110) / 560, sep * .6);

        // the pointer: near the glass it brightens it and draws the light towards the hand
        var ptr = host && host.ptr, near = 0;
        if (pulse && now > pulse) { var pt = (now - pulse) / 900; if (pt < 1) glow += .45 * Math.sin(Math.PI * pt) * clamp(glow * 3, 0, 1) + .25 * Math.sin(Math.PI * pt) * (glow < .3 ? 1 : 0); else pulse = 0; }
        if (ptr && ptr.present) {
          var dx = ptr.x - gx, dy = ptr.y - gyGlass, dist = Math.sqrt(dx * dx + dy * dy) || 1;
          var lit = clamp(I * 2, 0, 1);
          var wgt = clamp(1 - dist / (vmax * .9), 0, 1);
          near = clamp(1 - dist / (h * .55), 0, 1);
          I = I + .15 * near * lit;
          glow = glow + .15 * near * clamp(glow * 3, 0, 1);
          var lean = Math.min(dist, vmax * .1) * wgt * lit;
          gx += dx / dist * lean; gy += dy / dist * lean;
          setVar(lampEl, '--hx', (clamp(dx / (w * .6), -1, 1) * 30 * (.35 + .65 * near)).toFixed(2));
          setVar(lampEl, '--hy', (clamp(dy / (h * .5), -1, 1) * 20 * (.35 + .65 * near)).toFixed(2));
          if (ptr.x !== lastPx || ptr.y !== lastPy) { lastPx = ptr.x; lastPy = ptr.y; lastMove = now; }
          S.px = ptr.x; S.py = ptr.y;
          if (dist < h * .3 + 200 && lampLit && !it) teach(now);
        }
        // the hand's own light: only in the dark, and it goes out a second after the hand stops
        var darkHere = ptr && ptr.present ? 1 - clamp(lumOf(lightAt(S.px, S.py)) * 6, 0, 1) : 0;
        var ptrTarget = ptr && ptr.present && now - lastMove < 1000 ? darkHere : 0;
        ptrG = lerp(ptrG, ptrTarget, 1 - Math.exp(-(dt || .016) * (ptrTarget > ptrG ? 8 : 3)));
        if (ptrG < .004) ptrG = 0;

        // the colour of the light: the lamp's kelvin, or the sunrise's named colours
        var dk = root.getAttribute('data-el-mode') === 'dark';
        var kc = kelvin(T), kcore = mix3(kc, WHITE, .6), kmid = mix3(kc, WHITE, .2), kfr = kelvin(Math.max(1000, T * .72));
        var ramp = [kcore, kmid, kfr];
        if (sunw > 0) {
          var sr = [mix3(sunCol(sun + .35), WHITE, sun > 2.4 ? (sun - 2.4) * .5 : 0), sunCol(sun - .2), sunCol(sun - .9)];
          ramp = [mix3(ramp[0], sr[0], sunw), mix3(ramp[1], sr[1], sunw), mix3(ramp[2], sr[2], sunw)];
        }
        var changed = Math.abs(S.I - I) > .0005 || Math.abs(S.R - R) > .5 || Math.abs(S.gx - gx) > .3 || Math.abs(S.gy - gy) > .3 ||
          Math.abs(S.T - T) > 2 || Math.abs(S.day - day) > .001 || Math.abs(S.sun - sun) > .002 || Math.abs(S.edge - edge) > .002 ||
          Math.abs(ptrG - S.ptrGlow) > .002 || (ptrG && (S.px !== S.lpx || S.py !== S.lpy));
        S.I = I; S.R = R; S.T = T; S.day = day; S.gx = gx; S.gy = gy; S.sun = sun; S.edge = edge; S.ramp = ramp;
        S.dayWarm = dk ? DAY_WARM_N : DAY_WARM; S.dayCool = dk ? DAY_COOL_N : DAY_COOL; S.warmX = gx;
        S.base = baseAt(gx);
        S.table = val('table', yy); S.tableY = pose.y + h * 492 / 560;
        S.tableX = lerp(pose.x + w * 1.3, 1e5, val('tablex', yy));
        S.lw = w; S.lh = h;
        S.radar = val('radar', yy); S.rx = pose.x + w * .5; S.ry = pose.y + h * 476 / 560;
        S.ptrGlow = ptrG; S.lpx = S.px; S.lpy = S.py;
        if (changed || S.radar > .01) S.dirty = true;

        // the lamp drawing
        if (lampEl) {
          setVar(lampEl, '--lx', pose.x.toFixed(1) + 'px');
          setVar(lampEl, '--ly', pose.y.toFixed(1) + 'px');
          setVar(lampEl, '--ls', sc.toFixed(4));
          setVar(lampEl, '--glow', clamp(glow, 0, 1.4).toFixed(2));
          setVar(lampEl, '--mat', clamp(day + Math.min(1, I) * .85 * (1 - ember * .8) * clamp(R / vmax * 4, 0, 1), 0, 1).toFixed(2));
          setVar(lampEl, '--day', day.toFixed(2));
          setVar(lampEl, '--ol', clamp(ol, 0, 1).toFixed(2));
          setVar(lampEl, '--sep', sep.toFixed(3));
          setVar(lampEl, '--draw', draw.toFixed(2));
          setVar(lampEl, '--fill', fill.toFixed(2));
          setVar(lampEl, '--ember', clamp(ember * (it ? 0 : 1), 0, 1).toFixed(2));
          setVar(lampEl, '--rim', clamp(Math.max(ember * .9, glow * .7), 0, 1).toFixed(2));
          woodNow = lerp(woodNow, woodTarget, 1 - Math.exp(-(dt || .016) * 5));
          if (Math.abs(woodNow - woodTarget) < .002) woodNow = woodTarget;
          setVar(lampEl, '--wood', woodNow.toFixed(3));
          // the glass keeps a warm core in daylight, so the lamp never looks weakest at its best
          var gk = kelvin(Math.max(1300, Math.min(T, 3000) - 300));
          var l1 = mix3(gk, WHITE, .8 - .38 * day), l2 = mix3(gk, WHITE, .55 - .4 * day), l3 = mix3(mix3(gk, kelvin(1500), day), WHITE, .2 - .2 * day);
          if (sunw > 0) { l1 = mix3(l1, mix3(sunCol(sun + .6), WHITE, .25), sunw); l2 = mix3(l2, sunCol(sun + .2), sunw); l3 = mix3(l3, sunCol(sun - .3), sunw); }
          setVar(lampEl, '--lit1', hex(l1));
          setVar(lampEl, '--lit2', hex(l2));
          setVar(lampEl, '--lit3', hex(l3));
        }
        if (btn) {
          var gw = w * 308 / 400, gh = h * 270 / 560, bx = pose.x + w * 46 / 400, by = pose.y + h * 48 / 560 - lift;
          setVar(btn, '--gx', bx.toFixed(1) + 'px');
          setVar(btn, '--gy', by.toFixed(1) + 'px');
          setVar(btn, '--gw', gw.toFixed(1) + 'px');
          setVar(btn, '--gh', gh.toFixed(1) + 'px');
          var off = val('glow', yy) < .3 || !!it;
          if (btn.classList.contains('is-off') !== off) btn.classList.toggle('is-off', off);
          if (hint) {
            var showH = now < hintUntil && now > pulse - 1 && !off;
            if (hint.classList.contains('is-on') !== showH) hint.classList.toggle('is-on', showH);
            var hw = hint.offsetWidth || 200;
            var hxp = phone || bx + gw + 24 + hw > vw - 16 ? clamp(bx + gw / 2 - hw / 2, 12, vw - hw - 12) : bx + gw + 24;
            var hyp = phone || bx + gw + 24 + hw > vw - 16 ? by + gh * .86 : by + gh * .45;
            setVar(hint, '--hx', hxp.toFixed(0) + 'px');
            setVar(hint, '--hy', hyp.toFixed(0) + 'px');
          }
        }

        // the night's room: window, moon and moonlight follow the night's progress
        var ns = sceneOf(el.night);
        if (nightSky && ns) {
          var np = clamp(ns.p || 0, 0, 1);
          // the room's layers stay put while the section slides in and out: they fade instead
          var sy = window.scrollY, off = Math.max(0, ns.top - sy) + Math.min(0, ns.top + ns.dist - sy);
          var vis = sstep(ns.top - vh, ns.top - vh * .35, yy) * (1 - sstep(ns.top + ns.dist - vh * .1, ns.top + ns.dist + vh * .35, yy));
          setVar(el.night, '--noff', (-off).toFixed(1) + 'px');
          setVar(nightSky, '--np', np.toFixed(4));
          setVar(nightSky, '--nv', vis.toFixed(3));
          setVar(nightSky, '--mx', (Math.sin(np * Math.PI) * -1).toFixed(4));
          setVar(nightSky, '--dawn', sstep(.72, 1, np).toFixed(3));
          setVar(el.night, '--nv', vis.toFixed(3));
          if (!phone && vis > 0) fadeCaps();
        }

        var su = sceneOf(el.sun);
        if (su && sunLine) {
          var sy2 = window.scrollY, off2 = Math.max(0, su.top - sy2);
          setVar(sunLine, '--soff', (-off2).toFixed(1) + 'px');
          setVar(sunLine, '--sv', sstep(su.top - vh * .4, su.top, yy).toFixed(3));
        }
        // the sunrise line takes the light
        var sl = val('sunlit', yy), lc = sunw > .01 ? sunCol(Math.max(1, sun)) : [241, 228, 202];
        setVar(root, '--day', day.toFixed(3));
        setVar(root, '--sunlit', rgb(mix3(mix3([214, 222, 240], lc, sl), [150, 100, 50], day)));

        // readouts and the clock
        var cs = fmtClock(clockAt(yy));
        if (cs !== lastClock && clockEl) { lastClock = cs; clockEl.textContent = cs; }
        if (kel) {
          var ks = num(Math.round(T / 10) * 10, 0);
          if (ks !== lastKel) { lastKel = ks; kel.textContent = ks; }
          var lux = I < .004 ? -1 : .3 * Math.pow(400, clamp(I, 0, 1));
          var ls = lux < 0 ? 'Off' : num(lux, lux < 10 ? 1 : 0);
          if (ls !== lastLux) { lastLux = ls; luxR.textContent = ls; luxR.classList.toggle('is-off', lux < 0); }
        }
        if (luxN) {
          var sv = .3 * Math.pow(1067, Math.pow(clamp((sun - .8) / 2.2, 0, 1), .7) * clamp(glow / 1.05, 0, 1));
          var ss = num(sv, sv < 10 ? 1 : 0);
          if (ss !== lastSunLux) { lastSunLux = ss; luxN.textContent = ss; }
        }
        // anatomy labels
        var as = sceneOf(el.anat);
        if (as && (as.active || (as.p > 0 && as.p < 1))) placeLabels(sep, as.p);
        else if (frame % 20 === 0) placeLabels(sep, as ? as.p : 0);
        if ((changed && frame % 2 === 0) || frame % 30 === 0) inkPass();
        if (it && actions && !actions.classList.contains('is-lit')) {
          var ar = actions.getBoundingClientRect();
          if (lumOf(lightAt(ar.left + 40, ar.top + ar.height / 2)) > .1) actions.classList.add('is-lit');
        }
        holdCaps();
      }
    };

    // Desktop: a caption fades as it nears the lamp's side of the room, so nothing crosses the lamp.
    function fadeCaps() {
      for (var i = 0; i < caps.length; i++) {
        var r = caps[i].getBoundingClientRect();
        var o = clamp((r.left - vw * .26) / (vw * .07), 0, 1).toFixed(3);
        if (caps[i].luCv !== o) { caps[i].luCv = o; caps[i].style.setProperty('--cv', o); }
      }
    }
    // Phone: a panel is wider than the screen, so its caption parks at the left margin while the
    // panel passes under it and leaves with the panel's right edge.
    var capRows = [], capTrack = null;
    function measureCaps() {
      capRows = [];
      capTrack = el.night ? el.night.querySelector('.el-track') : null;
      if (!capTrack) return;
      Array.prototype.forEach.call(capTrack.querySelectorAll('.el-panel'), function (p) {
        var c = p.querySelector('.cap');
        if (!c) return;
        c.style.transform = '';
        c.style.setProperty('--cv', '1');
        c.luCv = '1';
        capRows.push({ c: c, pl: p.offsetLeft, pw: p.offsetWidth, cl: c.offsetLeft, cw: c.offsetWidth, last: '' });
      });
    }
    function holdCaps() {
      if (!phone || !capTrack || !capRows.length) return;
      var ns = sceneOf(el.night);
      if (!ns || !(ns.p > 0 && ns.p < 1)) return;
      var tl = capTrack.getBoundingClientRect().left, edge = vw * .06;
      for (var i = 0; i < capRows.length; i++) {
        var r = capRows[i], pl = tl + r.pl, nat = pl + r.cl;
        var x = Math.min(Math.max(nat, edge), pl + r.pw - r.cw - edge);
        var tx = Math.max(0, x - nat).toFixed(1);
        if (tx !== r.last) { r.c.style.transform = 'translate3d(' + tx + 'px,0,0)'; r.last = tx; }
      }
    }
    // The bedside table in the night stands where the lamp's base stands.
    function placeBedside() {
      var p = poses.night;
      if (!p || !el.night) return;
      var w = p.h * .715;
      el.night.style.setProperty('--bt', (p.y + p.h * 492 / 560).toFixed(1) + 'px');
      el.night.style.setProperty('--bw', (p.x + w * 1.3).toFixed(1) + 'px');
    }

    function measureAll() {
      vw = window.innerWidth; vh = window.innerHeight;
      phone = !!E.env.phone || vw < 768;
      // the morning bed keeps its proportions on a narrow screen: show the pillow and her side of it
      var ml = el.sun && el.sun.querySelector('.morning-line');
      if (ml) ml.setAttribute('viewBox', phone ? '160 0 640 300' : '0 0 1440 300');
      measureSpots();
      measureCaps();
      drawSleeper();
      buildTracks();
      placeBedside();
      S.dirty = true;
      last = {};
    }
    measureAll();
    E.on('resize', measureAll);
    // No field engine (an old browser): keep the lamp and the ink alive on the shared loop.
    if (!E.fields || !E.fields.registerType) E.onFrame(function (t, dt) { room.update(dt, null); });
  }
})();
