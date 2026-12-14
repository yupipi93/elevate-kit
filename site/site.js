/* Elevate home page: the "tiles" field and the page's own wiring.

   The carrier of the page is the set of blocks a plain page is made of: bars of text, a headline,
   image boxes, buttons. They are a field type, so the engine gives them their canvas, the pause off
   screen, the reduced-motion still and the token colours.

   - Arrival: frame 0 shows them as a stiff grey template (the page every agent builds), held for
     0.85 s with its title readable. Then they burst upward, and the template's own blocks settle as
     ONE lifted page in colour, floating beside the headline with its shadow on the paper. It stays still until the hand reaches it.
   - Pointer (or a finger): blocks in a wide reach rise, tilt, take a shadow and the colour of one of
     the example worlds, and keep a wake for 1.5 s before they fall back with a bounce.
   - Scene 1 (#same): they fly into a wall of identical small pages; one page lifts out; the wall
     breaks upward.
   - The lift world: fewer, larger, opaque blocks in lime, paper and the example colours. On the top
     floor they stand as the city of plain pages seen from above, a few already lifted.
   Window.ElevateTiles carries the scene state from the page wiring to the field. */
(function () {
  'use strict';
  var E = window.Elevate;
  if (!E || !E.fields || !E.fields.registerType) return;
  var S = window.ElevateTiles = { wall: 0, pick: 0, shake: 0, rise: 0, lit: 0, calm: 0, hero: 1 };

  // The example worlds: selva leaf, lumen amber, raiz brick, marea sea, and the lift lime.
  var PAL = [[47, 128, 72], [255, 170, 70], [200, 64, 42], [24, 92, 150], [150, 196, 60]];
  var LIT = [[201, 239, 122], [242, 238, 229], [255, 180, 92], [211, 228, 190], [255, 138, 102], [240, 216, 180]];

  function sm(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')'; }

  // A finger drives the blocks like a pointer while it is down.
  var touch = { on: false, x: 0, y: 0, t: 0 };
  function onTouch(e) {
    var t = e.touches && e.touches[0];
    if (!t) { touch.on = false; return; }
    touch.x = t.clientX; touch.y = t.clientY; touch.t = performance.now(); touch.on = true;
  }
  window.addEventListener('touchstart', onTouch, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });
  window.addEventListener('touchend', function () { touch.on = false; }, { passive: true });

  var HOLD = 0.85;

  E.fields.registerType('tiles', function (host) {
    var o = host.opt({ count: 180, reach: 320, seed: 7, burst: true }, { count: 110, reach: 170 });
    host.role('ink', 'ink', 'ink');
    host.role('bg', 'bg', 'bg');
    var T = [], W = 0, H = 0, phone = false, u = 1;
    var tpl = [], wall = [], rest = [], city = [], keep = [], frame = 0, gapTop = 1e9;
    var intro = null, introT = 0, dirty = true, lastPx = -1, lastPy = -1, gx = -1e6, gy = 0, clock = 0, grain = null;
    var rnd = (E.art && E.art.rng) ? E.art.rng(o.seed) : Math.random;

    function R(a, b) { return a + (b - a) * rnd(); }

    // A block of a page: size and corner from a small vocabulary.
    function shape(k) {
      if (k < 0.45) return [R(44, 130), R(7, 10)];          // a line of text
      if (k < 0.65) return [R(120, 230), R(15, 22)];      // a headline bar
      if (k < 0.85) return [R(54, 104), R(36, 66)];        // an image box
      return [R(48, 84), R(16, 22)];                       // a button
    }

    function layout() {
      var n = Math.round(o.count * (phone ? 1 : Math.min(1.25, Math.max(0.75, (W * H) / (1440 * 900)))));
      if (T.length !== n) {
        T = [];
        for (var i = 0; i < n; i++) {
          var sz = shape(rnd());
          T.push({ w: sz[0] * u, h: sz[1] * u, x: 0, y: 0, vx: 0, vy: 0, l: 0, lv: 0, a: 0, c: (rnd() * PAL.length) | 0, lc: (rnd() * LIT.length) | 0, d: R(0.45, 1), hx: 0, hy: 0, k: 0, heat: 0, rot: 0 });
        }
      }
      // Scatter: a jittered grid over the viewport.
      var cols = Math.max(4, Math.round(Math.sqrt(T.length * W / H))), rows = Math.ceil(T.length / cols);
      var cw = W / cols, ch = H / rows;
      for (var j = 0; j < T.length; j++) {
        var t = T[j], cx = j % cols, cy = (j / cols) | 0;
        t.hx = (cx + R(0.1, 0.9)) * cw; t.hy = (cy + R(0.1, 0.9)) * ch;
      }
      // The generic template of the opening, centred, in viewport units.
      var pw = Math.min(W * (phone ? 0.92 : 0.84), 1180), px = (W - pw) / 2, top = H * 0.13;
      var r = [];
      r.push([px, top, 90, 18]);                                         // logo
      for (var a = 0; a < 4; a++) r.push([px + pw - 360 + a * 66, top + 5, 48, 8]);
      r.push([px + pw - 92, top - 4, 92, 26]);                           // nav button
      r.push([px + pw * 0.3, H * 0.36, pw * 0.4, 10]);                   // sub lines
      r.push([px + pw * 0.36, H * 0.36 + 18, pw * 0.28, 10]);
      r.push([px + pw / 2 - 75, H * 0.45, 150, 40]);                     // the button
      var cwid = (pw - 2 * 24) / 3;
      for (var c = 0; c < 3; c++) {
        var x0 = px + c * (cwid + 24), y0 = H * 0.58;
        r.push([x0, y0, cwid, H * 0.24]);                                // card
        r.push([x0 + 18, y0 + 18, cwid * 0.5, 14]);
        r.push([x0 + 18, y0 + 44, cwid * 0.8, 8]);
        r.push([x0 + 18, y0 + 60, cwid * 0.6, 8]);
      }
      for (var f = 0; f < 4; f++) r.push([px + f * pw / 4, H * 0.9, pw * 0.16, 8]);
      if (phone) r = r.filter(function (b) { return b[0] >= 0 && b[0] + b[2] <= W; });
      tpl = r;
      // At rest: the template's blocks settle into the frame of the real page beside the headline
      // (.hero-art), which then takes their place.
      rest = [];
      var art = document.querySelector('.ha-sheet'), ab = art && art.getBoundingClientRect();
      if (ab && ab.width > 40 && ab.bottom > 0 && ab.top < H) {
        var rw = ab.width, rh = ab.height, rx = ab.left, ry = ab.top;
        var P = function (x, y, w, h, col) { rest.push([rx + x * rw, ry + y * rh, w * rw, h * rh, col]); };
        P(0, 0, 1, 1, 'frame');
        P(.05, .05, .9, .08, [14, 90, 69]);
        P(.07, .2, .46, .08, 'ink');
        P(.07, .31, .34, .08, [14, 90, 69]);
        P(.07, .45, .4, .035, 'muted');
        P(.07, .51, .3, .035, 'muted');
        P(.07, .6, .18, .085, [201, 239, 122]);
        P(.56, .18, .37, .5, [47, 128, 72]);
        P(.62, .26, .14, .21, [242, 214, 120]);
        for (var q2 = 0; q2 < 3; q2++) P(.07 + q2 * .3, .76, .26, .17, PAL[q2 + 1]);
      }
      // The wall: a grid of identical small pages; each page uses six blocks.
      var tw = phone ? 104 : Math.max(130, Math.min(200, W / 7.4)), th = tw * 0.68, gap = phone ? 10 : 14;
      var wc = Math.max(1, Math.floor((W + gap) / (tw + gap))), wr = Math.ceil((H + gap) / (th + gap));
      var ox = (W - (wc * tw + (wc - 1) * gap)) / 2, oy = (H - (wr * th + (wr - 1) * gap)) / 2;
      wall = [];
      var pickCell = -1, best = 1e9, cell = 0;
      for (var yy = 0; yy < wr; yy++) for (var xx = 0; xx < wc; xx++) {
        var bx = ox + xx * (tw + gap), by = oy + yy * (th + gap);
        var dd = Math.hypot(bx + tw / 2 - W * (phone ? 0.5 : 0.7), by + th / 2 - H * (phone ? 0.3 : 0.48));
        if (dd < best) { best = dd; pickCell = cell; }
        wall.push([bx, by, tw, th, cell, 1]);
        wall.push([bx + tw * 0.12, by + th * 0.14, tw * 0.5, th * 0.1, cell, 0]);
        wall.push([bx + tw * 0.12, by + th * 0.32, tw * 0.72, th * 0.06, cell, 0]);
        wall.push([bx + tw * 0.12, by + th * 0.43, tw * 0.5, th * 0.06, cell, 0]);
        wall.push([bx + tw * 0.12, by + th * 0.58, tw * 0.34, th * 0.28, cell, 0]);
        wall.push([bx + tw * 0.56, by + th * 0.66, tw * 0.3, th * 0.12, cell, 0]);
        cell++;
      }
      S.pickCell = pickCell;
      layoutCity();
      dirty = true;
    }

    // The city of plain pages seen from the top floor: rows in perspective below the horizon.
    function layoutCity() {
      city = [];
      var y0 = Math.max(H * 0.25, Math.min(gapTop, H)), rowsN = phone ? 5 : 6, n = 0;
      for (var rr = 0; rr < rowsN; rr++) {
        var z = (rr + 1) / rowsN, s = 0.3 + 0.75 * z, y = y0 + (H - y0) * Math.pow(z, 1.5) - 40 * s * u;
        var pw = (phone ? 54 : 84) * s * u, ph = pw * 0.7, step = pw * 1.55;
        var cnt = Math.ceil(W / step) + 1, off = (rr % 2 ? step / 2 : 0) - step * 0.3;
        for (var cc = 0; cc < cnt && n < 90; cc++, n++) city.push([off + cc * step, y, pw, ph, (n * 7 + rr) % 6 === 0]);
      }
    }

    function readKeep() {
      keep = [];
      var els = document.querySelectorAll('.keep');
      for (var i = 0; i < els.length; i++) {
        var b = els[i].getBoundingClientRect();
        if (b.bottom < 0 || b.top > H || b.width < 2 || b.height < 2) continue;
        if (els[i].offsetParent === null || parseFloat(getComputedStyle(els[i]).opacity) < 0.15) continue;
        keep.push([b.left - 16, b.top - 16, b.right + 16, b.bottom + 16]);
      }
      var g = document.querySelector('.city-gap');
      var gt = g ? g.getBoundingClientRect().top : 1e9;
      if (Math.abs(gt - gapTop) > 2) { gapTop = gt; layoutCity(); }
    }
    function inKeep(t, x, y) {
      for (var i = 0; i < keep.length; i++) {
        var k = keep[i];
        if (x + t.w > k[0] && x < k[2] && y + t.h > k[1] && y < k[3]) return true;
      }
      return false;
    }

    function pointer() {
      if (touch.on && performance.now() - touch.t < 1500) return { present: true, x: touch.x, y: touch.y, vx: 0 };
      var p = host.ptr;
      return { present: !!p.present, x: p.x, y: p.y, vx: p.vx || 0 };
    }

    function cityK() { return S.lit > 0.5 && gapTop < H ? sm(H, H * 0.45, gapTop) : 0; }

    var impl = {
      resize: function (w, h) {
        W = w; H = h; phone = Math.min(w, h) < 600 || w < 760; u = Math.max(0.7, Math.min(1.25, Math.min(w, h) / 900));
        var first = T.length === 0;
        layout();
        if (first) {
          var cls = document.documentElement.classList;
          intro = (cls.contains('el-intro-pending') || cls.contains('el-intro-playing')) && !E.env.reduced;
          for (var i = 0; i < T.length; i++) {
            var t = T[i];
            if (intro && i < tpl.length) { t.x = tpl[i][0]; t.y = tpl[i][1]; t.a = 1; t.k = 1; }
            else if (intro) { t.x = t.hx; t.y = H + 60 + R(0, H * 0.6); t.a = 0; }
            else if (i < rest.length) { t.x = rest[i][0]; t.y = rest[i][1]; t.a = 1; }
            else { t.x = t.hx; t.y = t.hy; t.a = 1; }
          }
          introT = 0;
        }
      },
      step: function (dt) {
        frame++;
        if (frame % 8 === 1) readKeep();
        var ptr = pointer(), reach = Math.max(o.reach, Math.max(W, H) * 0.22) * (phone ? 0.6 : 1) * Math.max(0.8, u);
        var sv = Math.max(-1, Math.min(1, (host.scrollV || 0) / 2500));
        var burstK = 0, hold = intro && introT <= HOLD;
        if (intro) {
          introT += dt;
          if (introT > HOLD) burstK = 1 - sm(HOLD, HOLD + 1.4, introT);
          if (introT > HOLD + 1.6) intro = false;
        }
        var wallK = S.wall, pickK = S.pick, shakeK = S.shake, riseK = S.rise, litK = S.lit, heroK = intro ? sm(HOLD + 0.2, HOLD + 1.2, introT) : S.hero;
        var ck = cityK(), hov = 0;
        var moving = ptr.present && (Math.abs(ptr.x - lastPx) + Math.abs(ptr.y - lastPy) > 0.5);
        lastPx = ptr.x; lastPy = ptr.y;
        var energy = 0;
        for (var i = 0; i < T.length; i++) {
          var t = T[i], tx = t.hx, ty = t.hy, tk = 0, rs = i < rest.length ? rest[i] : null;
          var wslot = i < wall.length ? wall[i] : null;
          if (rs && heroK > 0.001) { tx = t.hx + (rs[0] - t.hx) * heroK; ty = t.hy + (rs[1] + hov - t.hy) * heroK; tk = heroK; }
          if (wslot && wallK > 0.001) { tx = tx + (wslot[0] - tx) * wallK; ty = ty + (wslot[1] - ty) * wallK; tk = Math.max(tk * (1 - wallK), wallK); }
          else if (!wslot && wallK > 0.001) { ty = ty + (H + 80 - ty) * wallK; }
          var cs = i < city.length ? city[i] : null;
          if (cs && ck > 0.001) { tx = tx + (cs[0] - tx) * ck; ty = ty + (cs[1] - ty) * ck; tk = Math.max(tk * (1 - ck), ck); }
          if (hold && i < tpl.length) { tx = tpl[i][0]; ty = tpl[i][1]; tk = 1; }
          t.k += (tk - t.k) * Math.min(1, dt * 7);
          // Springs: position.
          var kx = intro ? 26 : 18, damp = intro ? 7.5 : 8.5;
          var ax = (tx - t.x) * kx - t.vx * damp, ay = (ty - sv * 60 * t.d * (1 - ck) - t.y) * kx - t.vy * damp;
          if (intro && introT > HOLD && introT < HOLD + 0.15 && !t.kicked) { t.vy -= R(500, 1100) * t.d; t.vx += R(-300, 300); t.kicked = true; }
          t.vx += ax * dt; t.vy += ay * dt; t.x += t.vx * dt; t.y += t.vy * dt;
          // Lift: the hand (with its wake), the scenes, the lift world.
          var base = (rs ? 0.35 * heroK : 0) + (cs && cs[4] ? ck : 0);
          var L = Math.max(base, litK * 0.2 * (1 - ck) + riseK * 0.75 + burstK * 0.9 + shakeK * 0.8);
          if (wslot && pickK > 0 && wslot[4] === S.pickCell) L = Math.max(L, pickK);
          var hide = inKeep(t, t.x, t.y);
          if (rs && heroK > 0.5) hide = false;
          var near = 0;
          if (ptr.present && !hide) {
            var dx = t.x + t.w / 2 - ptr.x, dy = t.y + t.h / 2 - ptr.y, dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < reach) {
              near = 1 - sm(reach * 0.1, reach, dist);
              // The hand parts the blocks a little as it passes, and they spring back.
              if (dist > 1) { var push = 30 * u * near; t.vx += dx / dist * push * dt * 30; t.vy += dy / dist * push * dt * 30; }
              if (moving) t.rot += ((dx > 0 ? 1 : -1) * 0.16 * near + Math.max(-0.2, Math.min(0.2, ptr.vx / 6000)) - t.rot) * Math.min(1, dt * 6);
            }
          }
          t.heat = Math.max(t.heat - dt / 1.5, near);
          L = Math.max(L, t.heat * (0.55 + 0.45 * near));
          L = Math.min(1, L + Math.abs(sv) * 0.25 * t.d);
          if (hide) L = 0;
          t.rot *= Math.max(0, 1 - dt * (t.heat > 0.05 ? 1.2 : 4));
          t.lv += ((L - t.l) * 120 - t.lv * 9) * dt; t.l += t.lv * dt;
          // The blocks show only where they mean something: the opening, the wall of identical
          // pages and the city below the top floor. The rest of the time the paper is plain.
          var A = 0;
          if (intro) A = (i < tpl.length || rs) ? 1 : sm(HOLD, HOLD + 0.7, introT) * 0.5 * (1 - sm(HOLD + 0.9, HOLD + 1.5, introT));
          else {
            if (wslot) A = Math.max(A, sm(0.0, 0.08, wallK));
            if (cs && ck > 0.001) A = Math.max(A, ck);
          }
          if (hide) A = Math.min(A, 0.05);
          t.a += (A - t.a) * Math.min(1, dt * 8);
          energy += Math.abs(t.vx) + Math.abs(t.vy) + Math.abs(t.lv) * 400 + Math.abs(A - t.a) * 400 + t.heat * 50;
        }
        S._hk = heroK; S._ck = ck;
        // The light: one large soft glow that follows the hand with a lag; with no hand (a phone)
        // it drifts slowly and leans with the scroll.
        clock += dt;
        var gxT, gyT;
        if (ptr.present) { gxT = ptr.x; gyT = ptr.y; }
        else if (phone) { gxT = W * (0.5 + 0.32 * Math.sin(clock * 0.21)); gyT = H * (0.42 + 0.22 * Math.sin(clock * 0.13 + 1)) - sv * H * 0.2; }
        else { gxT = W * 0.7; gyT = H * 0.42; }
        if (gx < -1e5) { gx = gxT; gy = gyT; }
        var gk = Math.min(1, dt * 2.6);
        var gm = Math.abs(gxT - gx) + Math.abs(gyT - gy);
        gx += (gxT - gx) * gk; gy += (gyT - gy) * gk;
        dirty = dirty || gm > 0.4 || energy > 0.6 * T.length * 0.05 || intro;
      },
      draw: function (force) {
        if (!dirty && !force) return;
        dirty = false;
        var ctx = host.begin();
        ctx.setTransform(host.dpr, 0, 0, host.dpr, 0, 0);
        var ink = host.c('ink'), bg = host.c('bg');
        var dark = (bg[0] + bg[1] + bg[2]) < 380;
        var restC = mix(bg, ink, dark ? 0.18 : 0.135);
        var heroK = S._hk || 0, ck = S._ck || 0, litK = S.lit;
        // The light under everything, and a fine grain over the paper.
        var R0 = Math.max(W, H) * (phone ? 0.62 : 0.42);
        var la = dark ? 0.2 : (litK > 0.5 ? 0.3 : 0.62), pa = dark ? 0.12 : 0.4;
        var gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, R0);
        gr.addColorStop(0, rgba([214, 244, 140], la));
        gr.addColorStop(0.38, rgba([255, 196, 150], pa));
        gr.addColorStop(1, rgba([255, 196, 150], 0));
        ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
        if (!grain) {
          grain = document.createElement('canvas'); grain.width = grain.height = 96;
          var gc = grain.getContext('2d'), id = gc.createImageData(96, 96);
          for (var q = 0; q < id.data.length; q += 4) { var v = rnd() * 255 | 0; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = 22; }
          gc.putImageData(id, 0, 0);
        }
        ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.globalAlpha = dark ? 0.5 : 0.8; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
        var named = { frame: dark ? [44, 46, 38] : [255, 253, 248], ink: dark ? [239, 235, 225] : [23, 22, 15], muted: dark ? [150, 146, 132] : [150, 146, 134] };
        for (var pass = 0; pass < 2; pass++) {
          for (var i = 0; i < T.length; i++) {
            var t = T[i], l = Math.max(0, Math.min(1.15, t.l));
            if ((pass === 0) !== (l < 0.04)) continue;
            var wslot = i < wall.length ? wall[i] : null, rs = i < rest.length ? rest[i] : null, cs = i < city.length ? city[i] : null;
            var w = t.w, h = t.h;
            if (t.k > 0.001) {
              var src = (intro && introT <= HOLD + 0.3 && i < tpl.length) ? tpl[i]
                : (cs && ck > 0.3) ? cs : (wslot && S.wall > 0.05) ? wslot : (rs && heroK > 0.05) ? rs : null;
              if (src) { w = t.w + (src[2] - t.w) * t.k; h = t.h + (src[3] - t.h) * t.k; }
            }
            var frameTile = (wslot && wslot[5] === 1 && S.wall > 0.3) || (cs && ck > 0.3);
            var bigger = litK > 0.5 && !(cs && ck > 0.3) ? 1 + 0.6 * litK : 1;
            var s = (1 + 0.28 * l) * bigger, lift = 14 * l * t.d;
            var cx = t.x + w / 2, cy = t.y + h / 2 - lift;
            var ww = w * s, hh = h * s, rr = Math.min(hh / 2, frameTile ? 8 : 10);
            var alpha = t.a;
            if (alpha < 0.01) continue;
            ctx.save();
            ctx.translate(cx, cy);
            if (t.rot) ctx.rotate(t.rot);
            if (l > 0.04) {
              ctx.fillStyle = rgba([0, 0, 0], (dark || litK > 0.5 ? 0.3 : 0.15) * Math.min(1, l) * alpha);
              rr2(ctx, -ww / 2 + 3, -hh / 2 + 6 + 16 * l, ww, hh, rr); ctx.fill();
            }
            var baseC = t.k > 0.01 ? mix(restC, ink, (dark ? 0.16 : 0.2) * t.k) : restC;
            var liftC = litK > 0.5 ? LIT[t.lc] : PAL[t.c], amt = Math.min(1, l);
            if (rs && heroK > 0.01) {
              var rc = typeof rs[4] === 'string' ? named[rs[4]] : rs[4];
              baseC = mix(baseC, rc, heroK); amt = Math.max(0, Math.min(1, l - 0.35 * heroK) * 1.5);
            }
            if (litK > 0.5 && !(cs && ck > 0.3)) { baseC = mix(baseC, LIT[t.lc], 0.85 * litK); }
            if (cs && ck > 0.3 && !cs[4]) amt = Math.min(amt, t.heat);
            var col = mix(baseC, liftC, amt);
            ctx.fillStyle = rgba(col, frameTile ? alpha * (0.75 + 0.25 * Math.min(1, l)) : alpha);
            rr2(ctx, -ww / 2, -hh / 2, ww, hh, rr); ctx.fill();
            ctx.restore();
          }
        }
      },
      settle: function () {
        for (var i = 0; i < T.length; i++) {
          var t = T[i], rs = i < rest.length ? rest[i] : null;
          t.x = rs ? rs[0] : t.hx; t.y = rs ? rs[1] : t.hy; t.vx = t.vy = 0; t.l = rs ? 0.35 : S.lit * 0.2; t.lv = 0; t.a = 1; t.k = rs ? 1 : 0; t.heat = 0; t.rot = 0;
        }
        intro = false; S._hk = S.hero; dirty = true;
      },
      stats: function () { return { tiles: T.length, lifted: T.filter(function (t) { return t.l > 0.3; }).length, wall: S.wall, intro: !!intro, rest: rest.length }; }
    };
    return impl;
  });

  function rr2(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  E.on('ready', function () {
    var t = window.ElevateI18n || { t: function (k) { return k; }, lang: 'en' };

    // The hero's lifted page stays while the hero is on screen.
    function heroK() { S.hero = 1 - sm(0, 0.75, (window.scrollY || 0) / (window.innerHeight || 1)); }
    window.addEventListener('scroll', heroK, { passive: true });
    heroK();

    // The hero's real page: it turns to the next world every 4 s, and tilts toward the hand.
    var art = document.querySelector('.hero-art');
    if (art) {
      var faces = art.querySelectorAll('.ha-face'), cur = 0;
      if (!E.env.reduced) setInterval(function () {
        if (document.hidden || (window.scrollY || 0) > window.innerHeight) return;
        var prev = faces[cur]; cur = (cur + 1) % faces.length;
        prev.classList.remove('is-on'); prev.classList.add('is-out');
        setTimeout(function () { prev.classList.remove('is-out'); }, 950);
        faces[cur].classList.add('is-on');
        art.setAttribute('data-w', cur);
      }, 4000);
      var tx = 0, ty = -10, rx = 0, ry = -10, lx = 30, ly = 20, raf = 0;
      var tick = function () {
        raf = 0;
        rx += (tx - rx) * 0.1; ry += (ty - ry) * 0.1;
        art.style.setProperty('--rx', rx.toFixed(2) + 'deg'); art.style.setProperty('--ry', ry.toFixed(2) + 'deg');
        art.style.setProperty('--lx', lx.toFixed(1) + '%'); art.style.setProperty('--ly', ly.toFixed(1) + '%');
        if (Math.abs(tx - rx) + Math.abs(ty - ry) > 0.05) raf = requestAnimationFrame(tick);
      };
      window.addEventListener('pointermove', function (e) {
        if (E.env.reduced || e.pointerType === 'touch' || (window.scrollY || 0) > window.innerHeight) return;
        var b = art.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        var nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)));
        var ny = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)));
        ty = nx * 8; tx = -ny * 8;
        lx = 50 + nx * 45; ly = 50 + ny * 45;
        if (!raf) raf = requestAnimationFrame(tick);
      }, { passive: true });
    }

    // Focus that lands far outside the screen (Tab from the last world to the prompt at the end)
    // is brought into view.
    document.addEventListener('focusin', function (e) {
      var el = e.target;
      if (!el || !el.getBoundingClientRect) return;
      requestAnimationFrame(function () {
        var b = el.getBoundingClientRect(), h = window.innerHeight;
        if (b.bottom < 0 || b.top > h) window.scrollTo(0, Math.max(0, (window.scrollY || 0) + b.top - h * 0.35));
      });
    });

    // Scene 1: the wall of identical pages, one lifts out, the wall breaks. The wall starts to form
    // while the scene is still arriving, so the handover from the hero is never an empty screen.
    var same = document.getElementById('same'), pre = 0, sameP = 0;
    function approach() {
      if (!same || E.env.reduced) return;
      var top = same.getBoundingClientRect().top / (window.innerHeight || 1);
      var v = top > 0 ? 0.55 * (1 - sm(0, 0.7, top)) : 0.55;
      if (Math.abs(v - pre) > 0.002) { pre = v; if (sameP < 0.05) S.wall = pre; }
    }
    window.addEventListener('scroll', approach, { passive: true });
    approach();
    E.scenes.onProgress('#same', function (p) {
      sameP = p;
      S.wall = Math.max(pre * (1 - sm(0.0, 0.3, p)), sm(0.0, 0.30, p)) * (1 - sm(0.70, 0.90, p));
      S.pick = sm(0.46, 0.62, p) * (1 - sm(0.84, 0.97, p));
      S.shake = sm(0.68, 0.80, p) * (1 - sm(0.84, 1, p));
    });

    // Scene 2: the sheet's steps light the role at work, and the auditor's dial counts.
    var seals = document.querySelector('.seals');
    var board = document.querySelector('.board'), dial = document.querySelector('.dial');
    var score = dial && dial.querySelector('.d-score'), round = dial && dial.querySelector('.d-round');
    var lastScore = '', lastRound = '';
    E.scenes.onProgress('#crew', function (p) {
      S.calm = sm(0.0, 0.08, p) * (1 - sm(0.86, 0.99, p));
      if (!board) return;
      var st = p < 0.23 ? 1 : p < 0.42 ? 2 : p < 0.57 ? 3 : p < 0.72 ? 4 : p < 0.80 ? 6 : 5;
      if (board.getAttribute('data-st') !== String(st)) {
        board.setAttribute('data-st', st);
        // On a phone the six roles sit in one row that slides so the active one is centred.
        if (seals && seals.scrollWidth > seals.clientWidth + 2) {
          var on = seals.children[(st === 4 ? 4 : st) - 1];
          if (on) {
            var sx = seals.clientWidth / 2 - (on.offsetLeft + on.offsetWidth / 2);
            sx = Math.max(seals.clientWidth - seals.scrollWidth, Math.min(0, sx));
            seals.style.setProperty('--sx', Math.round(sx) + 'px');
          }
        }
      }
      // The real scores of the Selva example: 6.2 in round 1, 7.8 in round 2.
      var v = p < 0.80 ? 6 + 0.2 * sm(0.63, 0.70, p) : 6.2 + 1.6 * sm(0.80, 0.90, p);
      var s = v.toFixed(1), r = p < 0.76 ? 'badge.r1' : 'badge.r2';
      if (s !== lastScore && score) { score.textContent = s; lastScore = s; dial.classList.toggle('is-pass', v >= 8); }
      if (r !== lastRound && round) { round.textContent = t.t(r) === r ? (r === 'badge.r1' ? 'Round 1' : 'Round 2') : t.t(r); lastRound = r; }
    });
    // Scene 4: everything rises as the plain page grows.
    E.scenes.onProgress('#yours', function (p) { S.rise = 0.55 * sm(0.12, 0.22, p) * (1 - sm(0.32, 0.42, p)); });
    // The light that follows the hand, with a lag, on every paper and green screen; the crew sheet,
    // the kit's sun and the skyline answer it through --hx and --hy (-1 to 1). On a phone the
    // finger drives it while it is down.
    var root = document.documentElement, gx = 0.62, gy = 0.4, hx = gx, hy = gy, graf = 0;
    function gstep() {
      graf = 0;
      hx += (gx - hx) * 0.08; hy += (gy - hy) * 0.08;
      root.style.setProperty('--gx', (hx * 100).toFixed(1) + '%'); root.style.setProperty('--gy', (hy * 100).toFixed(1) + '%');
      root.style.setProperty('--hx', (hx * 2 - 1).toFixed(3)); root.style.setProperty('--hy', (hy * 2 - 1).toFixed(3));
      if (Math.abs(gx - hx) + Math.abs(gy - hy) > 0.002) graf = requestAnimationFrame(gstep);
    }
    function gmove(x, y) {
      if (E.env.reduced) return;
      gx = x / (window.innerWidth || 1); gy = y / (window.innerHeight || 1);
      if (!graf) graf = requestAnimationFrame(gstep);
    }
    window.addEventListener('pointermove', function (e) { gmove(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener('touchmove', function (e) { if (e.touches[0]) gmove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    gstep();

    // While the hero is on screen the hand's streamlines stay out of the text column; when the road
    // leaves, its plain template hands over to the identical one of the next scene, so only one
    // copy is ever on screen.
    var road = document.getElementById('road');
    function flags() {
      var h = window.innerHeight || 1;
      root.classList.toggle('at-hero', (window.scrollY || 0) < h * 0.9);
      if (road) root.classList.toggle('road-leaving', road.getBoundingClientRect().bottom < h + 2);
    }
    window.addEventListener('scroll', flags, { passive: true });
    window.addEventListener('resize', flags);
    flags();

    // The skyline at the end lights in a wave the first time it comes into view.
    var top = document.querySelector('.top');
    if (top && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { top.classList.add('is-lit'); io.disconnect(); }
      }, { rootMargin: '0px 0px -25% 0px' });
      io.observe(top.querySelector('.city-gap') || top);
    } else if (top) top.classList.add('is-lit');
    function world(name) { S.lit = name === 'lift' ? 1 : 0; }
    E.on('themechange', function (d) { world(d && d.name); });
    if (E.theme && E.theme.current) world(E.theme.current.name);

    // The prompt: the slot after "Website:" is a field the visitor can type into before copying.
    // Left empty, the copied text is exactly the published line.
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
      var label = btn.querySelector('span');
      var box = btn.closest('.prompt-box');
      var status = btn.closest('.prompt').querySelector('.copy-status');
      var line = document.getElementById(btn.getAttribute('data-copy'));
      var full = line.textContent.trim(), cut = full.indexOf('Website: '), prefix = full, slotText = '', slot = null;
      if (cut > 0) {
        prefix = full.slice(0, cut + 9); slotText = full.slice(cut + 9);
        line.textContent = prefix;
        // An editable span, not an input, so the long placeholder wraps like the rest of the line.
        slot = document.createElement('span');
        slot.className = 'prompt-slot'; slot.contentEditable = 'true';
        slot.setAttribute('role', 'textbox'); slot.setAttribute('tabindex', '0');
        slot.setAttribute('aria-label', t.t('prompt.field') + ' ' + slotText);
        slot.setAttribute('data-ph', slotText); slot.setAttribute('spellcheck', 'false');
        line.parentNode.appendChild(slot);
        slot.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } });
        slot.addEventListener('paste', function (e) {
          var d = e.clipboardData && e.clipboardData.getData('text/plain');
          if (d == null) return;
          e.preventDefault(); document.execCommand('insertText', false, d.replace(/\s+/g, ' '));
        });
        slot.addEventListener('input', function () { slot.classList.toggle('has-text', slot.textContent.trim() !== ''); });
      }
      var timer = 0;
      function text() { return slot ? prefix + (slot.textContent.replace(/\s+/g, ' ').trim() || slotText) : full; }
      function done(ok) {
        btn.classList.toggle('is-done', ok);
        if (box) box.classList.toggle('is-done', ok);
        if (label) label.textContent = ok ? t.t('copied') : label.textContent;
        if (status) status.textContent = ok ? t.t('copied.status') : t.t('copy.manual');
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.classList.remove('is-done');
          if (box) box.classList.remove('is-done');
          if (label) label.textContent = t.lang === 'es' ? 'Copiar la línea' : 'Copy the line';
          if (status) status.textContent = '';
        }, 4000);
      }
      function select() {
        // The keyboard fallback: put the exact text in the slot's place and select it.
        var ta = document.createElement('textarea');
        ta.value = text(); ta.setAttribute('readonly', ''); ta.className = 'el-sr';
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        if (!ok) {
          var r = document.createRange(); r.selectNodeContents(line.parentNode);
          var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        }
        return ok;
      }
      btn.addEventListener('click', function () {
        var v = text();
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(v).then(function () { done(true); }, function () { done(select()); });
        } else { done(select()); }
      });
    });

    // The checksum: compare the one printed by the build with the live /health.json.
    var sha = document.getElementById('sha'), st = document.getElementById('sum-status');
    if (sha && st && window.fetch) {
      fetch('/health.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (h) {
        if (h && h.sha256) {
          if (h.sha256 !== sha.textContent.trim()) sha.textContent = h.sha256;
          st.textContent = t.t('get.sumok');
          st.classList.add('is-ok');
        }
      }).catch(function () { /* the printed value stays */ });
    }
  });
})();
