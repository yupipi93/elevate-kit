/* Raíz: the "bunting" field. Strings of paper flags hung across the viewport, as over a Spanish
   street on a feast day. Registered as a field type, so the engine gives it its canvas, the pause
   off screen, the reduced-motion still frame, the token colours.

   Each flag is two damped springs: a swing in the plane of the screen (phi) and a flutter around its
   string (theta, drawn as foreshortening and shade). The pointer (or a finger on a phone) is wind:
   its travel pushes the flags around it and the ones it touches flash the accent; the string just
   above it dips towards it. Scroll speed is a gust.

   It performs the page's arrival: two strings are thrown from the left edge, pulled taut with an
   overshoot, and the flags unroll along them in a wave at full colour; then it adds `raiz-go` to
   <html>, which hangs the headline word by word under it (css/raiz.css).

   It keeps off the words: every few frames it reads the top of the highest visible heading or note,
   and the whole garland is lifted (its depth scaled) so no flag reaches it, and the dip never goes
   below it. It catches light: js/raiz.js writes window.RaizBunting.lights (the doorway of number
   14) and .sparks (the San Juan bonfire); flags near a light take its colour, the far ones go blue,
   and the fire sends sparks up into the garland.

   Options (Elevate.field options): seed, alpha (0.94), reach (230 px at 900 px height), gain (1),
   tug (1, 0 turns the dip off). */
(function () {
  'use strict';
  var E = window.Elevate;
  if (!E || !E.fields || !E.fields.registerType) return;
  var shared = window.RaizBunting = window.RaizBunting || { lights: [], sparks: null };

  var FESTIVE = ['#D9452B', '#E9A92F', '#2D5596', '#3D7A55', '#E27A8E', '#F4EEE3', '#E9A92F', '#D9452B'];
  // Strings in unit space of the viewport: x0, y0, x1, y1, sag. All anchored below the navigation.
  var DESK = [
    [-0.04, 0.09, 1.04, 0.115, 0.05],
    [-0.04, 0.165, 0.56, 0.085, 0.035],
    [0.44, 0.085, 1.04, 0.165, 0.035]
  ];
  var PHONE = [
    [-0.08, 0.1, 1.08, 0.115, 0.06],
    [-0.08, 0.155, 1.08, 0.1, 0.04]
  ];
  var KEEP = '.hero h1, .hero .kicker, .pintada, .nota, .f14-copy, .tiza, .dato, .botes-in h2, .botes-in .kicker, .salida-copy, .v-copy, .farolillos, .socio-in > .kicker, .socio-in > h2, .carnet, .pie-in';

  function parse(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  var FEST_RGB = FESTIVE.map(parse);
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, k) { k = k == null ? 1 : k; return 'rgb(' + Math.round(Math.min(255, c[0] * k)) + ',' + Math.round(Math.min(255, c[1] * k)) + ',' + Math.round(Math.min(255, c[2] * k)) + ')'; }
  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  // A finger on a phone drives the garland like a pointer while it is down.
  var touch = { on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0 };
  function onTouch(e) {
    var t = e.touches && e.touches[0];
    if (!t) { touch.on = false; return; }
    var now = performance.now(), dt = Math.max(8, now - touch.t) / 1000;
    if (touch.on) { touch.vx = (t.clientX - touch.x) / dt; touch.vy = (t.clientY - touch.y) / dt; }
    touch.x = t.clientX; touch.y = t.clientY; touch.t = now; touch.on = true;
  }
  window.addEventListener('touchstart', onTouch, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });
  window.addEventListener('touchend', function () { touch.on = false; }, { passive: true });
  window.addEventListener('touchcancel', function () { touch.on = false; }, { passive: true });

  E.fields.registerType('bunting', function (host) {
    var o = host.opt({ seed: 14, alpha: 0.94, reach: 230, gain: 1, burst: true, tug: 1 }, {});
    var BLOCK = 'a, button, input, select, textarea, label, form, .nota';
    host.role('ink', 'ink', 'ink');
    host.role('bg', 'bg', 'bg');
    host.role('accent', 'accent', 'accent');

    var flags = [], strings = [], W = 0, H = 0, u = 1, phone = false, natBottom = 1, flagH = 40;
    var arrived = false, arrT = 0, settled = false, share = 0.7, lastP = -1, blockN = 0, blocked = false;
    var lift = 1, liftT = 1, ceil = 1e9, fade = 1, frameN = 0, sparks = [], sparkAcc = 0;

    function point(s, t) {
      var m = 1 - t;
      return [m * m * s.x0 + 2 * m * t * s.cx + t * t * s.x1, m * m * s.y0 + 2 * m * t * s.cy + t * t * s.y1];
    }

    function build() {
      var rnd = E.util && E.util.rng ? E.util.rng(o.seed) : Math.random;
      phone = !!(E.env && E.env.phone);
      u = Math.max(phone ? 0.72 : 0.6, Math.min(1.25, Math.min(W, H) / 900));
      var set = phone ? PHONE : DESK, fw = 34 * u, gap = 8 * u;
      flags = [];
      natBottom = 1;
      strings = set.map(function (d, si) {
        var x0 = d[0] * W, y0 = d[1] * H, x1 = d[2] * W, y1 = d[3] * H;
        var len = Math.hypot(x1 - x0, y1 - y0);
        var s = { x0: x0, y0: y0, x1: x1, y1: y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 + d[4] * len * 2, delay: si * 0.14, bx: W / 2, by: 0, bv: 0 };
        s.sagPx = s.cy - (y0 + y1) / 2;
        var acc = 0, prev = point(s, 0), table = [[0, 0]];
        for (var i = 1; i <= 96; i++) { var p = point(s, i / 96); acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); table.push([i / 96, acc]); prev = p; }
        var count = Math.floor(acc / (fw + gap)), j = 0;
        for (var k = 0; k < count; k++) {
          var target = (k + 0.5) * (fw + gap);
          while (j < table.length - 2 && table[j + 1][1] < target) j++;
          var a = table[j], b = table[j + 1], t = a[0] + (b[0] - a[0]) * ((target - a[1]) / Math.max(1e-6, b[1] - a[1]));
          var pa = point(s, Math.max(0, t - 0.004)), pb = point(s, Math.min(1, t + 0.004)), pc = point(s, t);
          var fh = fw * (1.18 + rnd() * 0.12);
          flags.push({
            x: pc[0], y: pc[1], t: t, ang: Math.atan2(pb[1] - pa[1], pb[0] - pa[0]), dx: 0, dy: 0, tilt: 0,
            phi: 0, vphi: 0, th: 0, vth: 0, hit: 0, sat: 1,
            col: Math.floor(rnd() * FEST_RGB.length), rank: rnd(), sgn: rnd() < 0.5 ? -1 : 1,
            phase: rnd() * 6.28, w: fw * (0.92 + rnd() * 0.16), h: fh,
            appear: s.delay + 0.16 + t * 0.55 + rnd() * 0.04, str: si
          });
          natBottom = Math.max(natBottom, pc[1] + fh);
        }
        return s;
      });
      flagH = fw * 1.24;
    }

    function progress() {
      var S = E.scroll || {}, p = S.progress;
      if (typeof p !== 'number') { var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); p = (window.pageYOffset || 0) / max; }
      return p;
    }
    // The hero is already a street on a feast day (70 % of the flags in full colour); all of them by
    // the time the shutter of number 14 opens.
    function targetShare() { return 0.7 + 0.3 * smooth(0.05, 0.45, progress()); }

    // The garland's ceiling: the top of the highest heading or note on screen. The garland's depth is
    // scaled so its lowest flag stays above it; text that crosses the band (a scrolling section) fades it.
    function readCeiling() {
      var els = document.querySelectorAll(KEEP), top = 1e9;
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= H * 0.5 || r.width < 2 || r.right < 0 || r.left > W) continue;
        var cs = getComputedStyle(els[i]);
        if (cs.visibility === 'hidden' || +cs.opacity < 0.05) continue;
        top = Math.min(top, r.top);
      }
      ceil = top;
      var room = top - 10 * u - flagH, natural = natBottom - flagH;
      liftT = top > 1e8 ? 1 : Math.max(0.3, Math.min(1, room / Math.max(1, natural)));
      fade = top > 1e8 || room > natural * 0.3 ? 1 : 0.4 + 0.6 * Math.max(0, room / (natural * 0.3));
    }

    function bump(s, x) {
      if (Math.abs(s.by) < 0.05) return [0, 0];
      var sg = Math.max(140, W * 0.15), z = (x - s.bx) / sg, g = Math.exp(-z * z);
      return [s.by * g, s.by * g * (-2 * z / sg)];
    }
    function yAt(s, x) { var t = Math.max(0, Math.min(1, (x - s.x0) / Math.max(1, s.x1 - s.x0))); return point(s, t)[1]; }
    function pointer() {
      var P = host.ptr;
      if (touch.on) return { present: true, act: 1, x: touch.x, y: touch.y, vx: touch.vx, vy: touch.vy, speed: Math.hypot(touch.vx, touch.vy) };
      return P;
    }
    function tug(dt, P) {
      var live = P.present && P.act > 0.01 && o.tug > 0;
      if (live && (blockN++ % 6 === 0)) { var el = document.elementFromPoint(P.x, P.y); blocked = !!(el && el.closest && el.closest(BLOCK)); }
      var pick = -1, best = -1e9;
      if (live && !blocked) {
        for (var i = 0; i < strings.length; i++) {
          var s = strings[i];
          if (P.x < Math.min(s.x0, s.x1) || P.x > Math.max(s.x0, s.x1)) continue;
          var y = yAt(s, P.x) * lift;
          if (y < P.y && y > best) { best = y; pick = i; }
        }
      }
      for (var j = 0; j < strings.length; j++) {
        var st = strings[j], want = 0;
        if (pick >= 0) {
          var base = yAt(st, P.x) * lift, gap = P.y - base - 34 * u;
          // Never below the words: the flag hanging from the dipped string stops above the ceiling.
          var room = Math.max(0, Math.min(ceil, H) - 12 * u - flagH - base);
          if (gap > 0 && gap < H * 0.55) want = Math.min(gap, H * 0.3, room) * (j === pick ? 0.92 : 0.5) * P.act * o.tug;
          st.bx += (P.x - st.bx) * (1 - Math.exp(-dt * 7));
        }
        st.bv += (16 * (want - st.by) - 6.5 * st.bv) * dt;
        st.by += st.bv * dt;
      }
      for (var k = 0; k < flags.length; k++) {
        var f = flags[k], sf = strings[f.str], pull = Math.max(0, Math.min(1, sf.by / (H * 0.25)));
        var z2 = (f.x - sf.bx) / (Math.max(140, W * 0.15) * 2.2);
        f.dx = (sf.bx - f.x) * 0.38 * pull * Math.exp(-z2 * z2);
        var b = bump(sf, f.x + f.dx);
        f.dy = b[0] + (f.dx ? (yAt(sf, f.x + f.dx) - yAt(sf, f.x)) * lift : 0);
        f.tilt = Math.atan(b[1]);
      }
    }
    // Arrival: while a string is thrown its free end flies, then it is pulled taut and overshoots.
    function throwSag(s) {
      if (settled) return 0;
      var a = arrT - s.delay - 0.45;
      if (a < -0.45) return 0;
      if (a < 0) return 1.8 * (-a / 0.45);
      return 1.4 * Math.exp(-a * 5) * Math.cos(a * 13) - 0.0;
    }
    function lightAt(x, y) {
      var L = shared.lights || [], out = null, best = 0;
      var all = shared.sparks && shared.sparks.light ? L.concat([shared.sparks.light]) : L;
      for (var i = 0; i < all.length; i++) {
        var l = all[i], dx = x - l.x, dy = (y - l.y) * 0.8, w = l.k * Math.exp(-(dx * dx + dy * dy) / (l.r * l.r));
        if (w > best) { best = w; out = l; }
        if (l.far) out = out || l;
      }
      return { l: out, w: best };
    }

    var impl = {
      resize: function (w, h) { W = w; H = h; build(); frameN = 0; },
      arrive: function () {
        if (arrived) return;
        arrived = true;
        arrT = 0;
        flags.forEach(function (f) { f.vphi = f.sgn * (4 + f.rank * 4); f.vth = -f.sgn * 6; f.sat = 1; });
        // The strings are thrown at once; the headline is hung when its type is ready, so the words
        // drop in their own face instead of swapping mid-air.
        var html = document.documentElement, scrolled = (window.pageYOffset || 0) > window.innerHeight * 0.4 || (location.hash && location.hash.length > 1);
        var hang = function () { html.classList.add(scrolled ? 'raiz-skip' : 'raiz-go'); };
        if (document.fonts && document.fonts.ready && !scrolled) document.fonts.ready.then(function () { setTimeout(hang, 60); }); else hang();
      },
      burst: function () { flags.forEach(function (f) { f.vth += f.sgn * 6; f.vphi += f.sgn * 2; }); },
      settle: function () {
        settled = true;
        arrived = true;
        arrT = 99;
        share = targetShare();
        lift = liftT = 1;
        flags.forEach(function (f) { f.phi = f.vphi = f.th = f.vth = f.hit = f.dx = f.dy = f.tilt = 0; f.sat = f.rank < share ? 1 : 0; });
        strings.forEach(function (s) { s.by = s.bv = 0; });
        document.documentElement.classList.add('raiz-skip');
      },
      step: function (dt) {
        if (!arrived) { arrT -= dt; if (arrT < -3) impl.arrive(); } else arrT += dt;
        if (frameN++ % 6 === 0) readCeiling();
        lift += (liftT - lift) * (1 - Math.exp(-dt * 6));
        var P = pointer();
        tug(dt, P);
        var R = o.reach * u, R2 = R * R, wind = Math.max(-2500, Math.min(2500, host.scrollV || 0)), t = host.time;
        var p = progress();
        if (Math.abs(p - lastP) > 0.0005) { share = targetShare(); lastP = p; }
        var kphi = 26, cphi = 1.7, kth = 34, cth = 2.4, inArrival = arrT < 1.6;
        for (var i = 0; i < flags.length; i++) {
          var f = flags[i], fx = f.x + f.dx, fy = f.y * lift + f.dy + f.h * 0.45, fphi = 0, fth = 0;
          if (P.present && P.act > 0.01) {
            var dx = P.x - fx, dy = (P.y - fy) * 0.55, d2 = dx * dx + dy * dy;
            if (d2 < R2 * 4) {
              var wgt = Math.exp(-d2 / R2) * P.act * o.gain;
              var along = P.vx * Math.cos(f.ang) + P.vy * Math.sin(f.ang);
              fphi += along * wgt * 0.03;
              fth += (P.vy * 0.03 + P.speed * 0.012 * f.sgn) * wgt;
              if (P.speed * wgt > 180) f.hit = Math.min(1, f.hit + dt * 9);
            }
          }
          fth += wind * 0.006 * Math.sin(f.phase + t * 3);
          fphi += wind * 0.0012 * f.sgn + Math.sin(t * 0.8 + f.phase) * 0.2;
          f.vphi += (-kphi * f.phi - cphi * f.vphi + fphi) * dt;
          f.phi += f.vphi * dt;
          f.vth += (-kth * f.th - cth * f.vth + fth) * dt;
          f.th += f.vth * dt;
          if (f.phi > 0.75) { f.phi = 0.75; f.vphi *= -0.3; } else if (f.phi < -0.75) { f.phi = -0.75; f.vphi *= -0.3; }
          if (f.th > 1.35) { f.th = 1.35; f.vth *= -0.3; } else if (f.th < -1.35) { f.th = -1.35; f.vth *= -0.3; }
          f.hit *= Math.exp(-dt / 0.45);
          var want = inArrival ? 1 : (f.rank < share ? 1 : 0);
          f.sat += (want - f.sat) * (1 - Math.exp(-dt * 1.6));
        }
        // Sparks from the bonfire rise into the garland.
        var S = shared.sparks;
        if (S && S.rate > 0) {
          sparkAcc += dt * S.rate;
          while (sparkAcc > 1 && sparks.length < 90) {
            sparkAcc -= 1;
            sparks.push({ x: S.x + (Math.random() - 0.5) * S.w, y: S.y, vx: (Math.random() - 0.5) * 30, vy: -(90 + Math.random() * 120) * u, life: 0, max: 1.6 + Math.random() * 1.6, r: (1.2 + Math.random() * 1.8) * u, ph: Math.random() * 6 });
          }
        } else sparkAcc = 0;
        for (var q = sparks.length - 1; q >= 0; q--) {
          var sp = sparks[q];
          sp.life += dt;
          if (sp.life > sp.max || sp.y < -20) { sparks.splice(q, 1); continue; }
          sp.vx += Math.sin(t * 2 + sp.ph) * 20 * dt + (P.present ? (P.vx || 0) * 0.002 : 0);
          sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        }
      },
      draw: function () {
        var ctx = host.begin(0), d = host.dpr;
        if (!W || !arrived) { host.end(); return; }
        ctx.setTransform(d, 0, 0, d, 0, 0);
        var ink = host.c('ink'), bg = host.c('bg'), acc = host.c('accent');
        var dark = (bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11) < 110;
        var A = o.alpha * fade;
        ctx.globalAlpha = A;
        ctx.lineWidth = Math.max(1, 1.2 * u);
        ctx.strokeStyle = 'rgba(' + Math.round(ink[0]) + ',' + Math.round(ink[1]) + ',' + Math.round(ink[2]) + ',' + (dark ? 0.45 : 0.42) + ')';
        for (var si = 0; si < strings.length; si++) {
          var s = strings[si], k = settled ? 1 : smooth(0, 0.45, arrT - s.delay), extra = throwSag(s) * s.sagPx;
          s.extra = extra;
          if (k <= 0) continue;
          ctx.beginPath();
          for (var q = 0; q <= 48; q++) {
            var tt = (q / 48) * k, pt = point(s, tt), x = pt[0], y = pt[1] * lift + extra * 2 * tt * (1 - tt) + bump(s, x)[0];
            // The free end of a string in flight hangs from where it has got to.
            if (k < 1) y += (1 - k) * H * 0.04 * (tt / k);
            if (q === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        for (var i = 0; i < flags.length; i++) {
          var f = flags[i], age = settled ? 9 : arrT - f.appear;
          if (age <= 0) continue;
          var unroll = settled ? 1 : smooth(0, 0.32, age);
          var full = f.col === 0 ? [acc[0], acc[1], acc[2]] : FEST_RGB[f.col];
          var c = mix(bg, full, 0.42 + 0.58 * f.sat);
          var fxp = f.x + f.dx, fyp = f.y * lift + f.dy + strings[f.str].extra * 2 * f.t * (1 - f.t);
          var L = lightAt(fxp, fyp);
          if (L.l) {
            if (L.l.far) c = mix(c, L.l.far, 0.28 * (1 - L.w) * L.l.k);
            c = mix(c, L.l.col, Math.min(0.75, L.w * 0.85));
          }
          if (f.hit > 0.01) c = mix(c, [acc[0], acc[1], acc[2]], f.hit);
          var shade = 1 - 0.28 * Math.abs(Math.sin(f.th)) + (f.th > 0 ? 0.06 : 0) + (L.w > 0.05 ? L.w * 0.18 : 0);
          var hh = f.h * Math.max(0.12, Math.cos(f.th)) * unroll, skew = Math.sin(f.th) * f.h * 0.32, hw = f.w / 2;
          ctx.save();
          ctx.translate(fxp, fyp);
          ctx.rotate(f.ang + f.tilt + f.phi);
          ctx.globalAlpha = A * Math.min(1, age * 6);
          ctx.fillStyle = rgb(c, shade);
          ctx.beginPath();
          ctx.moveTo(-hw, 0);
          ctx.lineTo(hw, 0);
          ctx.quadraticCurveTo(hw * 0.35 + skew * 0.5, hh * 0.55, skew, hh);
          ctx.quadraticCurveTo(-hw * 0.35 + skew * 0.5, hh * 0.55, -hw, 0);
          ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,' + (dark ? 0.22 : 0.12) + ')';
          ctx.fillRect(-hw, 0, f.w, Math.max(1.5, 3.2 * u));
          ctx.restore();
        }
        if (sparks.length) {
          ctx.globalAlpha = 1;
          for (var n = 0; n < sparks.length; n++) {
            var sp = sparks[n], a = Math.max(0, 1 - sp.life / sp.max);
            ctx.fillStyle = 'rgba(255,' + Math.round(170 + 60 * a) + ',' + Math.round(80 * a) + ',' + (0.9 * a).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r * (0.6 + a * 0.6), 0, 6.283); ctx.fill();
          }
        }
        host.end();
      },
      stats: function () {
        var m = 0;
        for (var i = 0; i < flags.length; i++) m = Math.max(m, Math.abs(flags[i].phi + flags[i].th));
        var dip = 0;
        strings.forEach(function (s) { dip = Math.max(dip, s.by); });
        return { flags: flags.length, strings: strings.length, motion: Math.round(m * 1000) / 1000, share: Math.round(share * 100) / 100, dip: Math.round(dip), lift: Math.round(lift * 100) / 100, ceil: Math.round(ceil), sparks: sparks.length };
      }
    };
    return impl;
  });

  E.on('ready', function () {
    var host = document.querySelector('.banderitas');
    if (host) E.field(host, { type: 'bunting', fixed: true, seed: 14 });
    // Reduced motion: the field never arrives, so the hero is shown at once.
    if (E.env && E.env.reduced) document.documentElement.classList.add('raiz-skip');
  });
})();
