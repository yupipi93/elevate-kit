/* Marea Studio: three field types, registered at the top level so the first frame uses them.

   shore  The pieces of work left on the wet paper when the tide goes out (the hero), and again on
          the sand of the beach at the end. During the opening it reads the ebb's waterline from the
          ebb clock in js/marea.js (MareaState.ebb): a piece arrives the moment the water uncovers it,
          slides back with the backwash and settles with a small overshoot, still dark with water.
          It keeps a hollow round the copy (pieces are pushed out of the copy's box), leans away
          from the hand, lifts the piece under it, and bobs the pieces the tide reaches.

   school The colour chips: the tide's own creatures. On paper they mill in the band of water at the
          foot of the screen; inside a case world or under the sea the whole screen is water and
          they school through it in that world's palette. A moving hand calls them: they come out
          and circle it at a distance (never closer than about 120 px), as a loose cloud of 40vw.
          Every few frames they read the boxes of the visible words and keep out of them. On a
          phone the scroll throws them up and a finger calls them like a hand.

   deep   The world after the flood: light from a surface above, caustic bands that drift and lean
          towards the hand, the surface itself seen from below for the first screen, and the
          studio's work sinking past, large and soft. js/marea.js gives it its anchors. */
(function () {
  'use strict';
  var E = window.Elevate;
  if (!E || !E.fields || !E.fields.registerType) return;
  var A = window.MareaArt;
  var S = window.MareaState = window.MareaState || {
    level: 0.05, world: 'base', bandTop: -1, bandBot: -1, deepStart: 0, deepEnd: 1
  };
  var html = document.documentElement;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function outBack(t) { var c1 = 1.25, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
  function isPhone() { return !!(E.env && E.env.phone); }

  // A finger drives the school like a pointer while it is down.
  var touch = { on: false, x: 0, y: 0 };
  function onTouch(e) {
    var t = e.touches && e.touches[0];
    if (!t) { touch.on = false; return; }
    touch.x = t.clientX; touch.y = t.clientY; touch.on = true;
  }
  window.addEventListener('touchstart', onTouch, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });
  window.addEventListener('touchend', function () { touch.on = false; }, { passive: true });
  window.addEventListener('touchcancel', function () { touch.on = false; }, { passive: true });

  /* ================================================================ shore */
  // [piece, x, y, width (share of the host width), rotation, depth]
  var LAYOUT = {
    hero: {
      desk: [
        [1, 0.075, 0.36, 0.19, -8, 1.3], [0, 0.915, 0.24, 0.17, 7, 1.25], [7, 0.86, 0.83, 0.23, -5, 1.4],
        [3, 0.12, 0.86, 0.14, 6, 1.2], [5, 0.24, 0.16, 0.1, -5, 0.9], [4, 0.74, 0.13, 0.095, 9, 0.9],
        [6, 0.36, 0.93, 0.13, -11, 1.0], [9, 0.64, 0.94, 0.11, 6, 1.0], [2, 0.975, 0.55, 0.12, -14, 1.1],
        [8, 0.02, 0.62, 0.075, 9, 1.1], [0, 0.41, 0.1, 0.05, 12, 0.7], [3, 0.585, 0.08, 0.045, -8, 0.7],
        [1, 0.2, 0.6, 0.055, 10, 0.75], [4, 0.8, 0.56, 0.06, -9, 0.75]
      ],
      phone: [
        [1, 0.16, 0.14, 0.34, -8, 1.3], [0, 0.66, 0.1, 0.3, 6, 1.2], [4, 0.96, 0.24, 0.2, 12, 1.0],
        [5, 0.43, 0.22, 0.17, -4, 0.9], [3, 0.88, 0.035, 0.14, -9, 0.8],
        [7, 0.76, 0.88, 0.48, -5, 1.4], [8, 0.08, 0.9, 0.2, 7, 1.1], [6, 0.38, 0.84, 0.3, -10, 1.0],
        [2, 0.5, 0.99, 0.3, 5, 1.1], [9, 0.99, 0.76, 0.16, 8, 0.9]
      ],
      keep: '.hero-copy', pad: [0.035, 0.05]
    },
    foot: {
      desk: [
        [7, 0.86, 0.2, 0.2, -6, 1.2], [1, 0.62, 0.14, 0.11, 8, 1.0], [3, 0.1, 0.16, 0.1, -9, 1.0],
        [6, 0.3, 0.1, 0.12, 5, 0.9], [9, 0.97, 0.45, 0.09, 12, 0.9], [0, 0.46, 0.25, 0.06, -12, 0.8]
      ],
      phone: [
        [7, 0.7, 0.14, 0.44, -6, 1.2], [3, 0.14, 0.12, 0.22, -9, 1.0], [6, 0.42, 0.26, 0.26, 6, 0.9]
      ],
      keep: '.beach .wordmark, .beach .small', pad: [0.02, 0.03]
    }
  };

  E.fields.registerType('shore', function (host) {
    var o = host.opt({ layout: 'hero' }, {});
    var L = LAYOUT[o.layout] || LAYOUT.hero;
    var pieces = [], W = 0, H = 0, t = 0, imgDpr = 0, fontsIn = false;

    function keepRects(top, left) {
      var out = [];
      document.querySelectorAll(L.keep).forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.width && r.height) out.push({ l: r.left - left - W * L.pad[0], r: r.right - left + W * L.pad[0], t: r.top - top - H * L.pad[1], b: r.bottom - top + H * L.pad[1] });
      });
      return out;
    }
    function hits(p, rects) {
      for (var i = 0; i < rects.length; i++) {
        var q = rects[i];
        if (p.x + p.w * 0.46 > q.l && p.x - p.w * 0.46 < q.r && p.y + p.h * 0.46 > q.t && p.y - p.h * 0.46 < q.b) return q;
      }
      return null;
    }
    function ebbing() { return html.classList.contains('el-intro-pending') || html.classList.contains('el-intro-curtain'); }

    function build() {
      var list = isPhone() ? L.phone : L.desk;
      var cr = host.canvas.getBoundingClientRect();
      var rects = keepRects(cr.top, cr.left);
      var hidden = ebbing();
      pieces = list.map(function (e, i) {
        var w = e[3] * W, asp = A.aspect[e[0]];
        var p = { k: e[0], x: e[1] * W, y: e[2] * H, w: w, h: w / asp, rot: e[4], depth: e[5], ph: i * 1.7, t0: -10, rev: !hidden, hov: 0, img: null };
        // the hollow: walk the piece out of the copy's box, away from the box's centre
        for (var n = 0; n < 80; n++) {
          var q = hits(p, rects);
          if (!q) break;
          var cx = (q.l + q.r) / 2, cy = (q.t + q.b) / 2, dx = p.x - cx, dy = (p.y - cy) * 1.4, d = Math.sqrt(dx * dx + dy * dy) || 1;
          p.x += (dx / d) * W * 0.012; p.y += (dy / d) * H * 0.012;
        }
        return p;
      });
      pieces.sort(function (a, b) { return a.depth - b.depth; });
      imgDpr = 0;
    }
    function images() {
      if (imgDpr === host.dpr) return;
      imgDpr = host.dpr;
      pieces.forEach(function (p) { p.img = A.render(p.k, p.w, p.h, imgDpr); });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontsIn = true; imgDpr = 0; host.redraw && host.redraw(); });

    function step(dt) {
      t += dt;
      var on = ebbing();
      var line = -1;
      if (on && html.classList.contains('el-intro-curtain')) {
        line = (S.ebb || 0) * 0.95 * window.innerHeight - host.canvas.getBoundingClientRect().top;
      }
      pieces.forEach(function (p) {
        if (p.rev) return;
        if (!on || (line >= 0 && line > p.y - p.h * 0.1)) { p.rev = true; p.t0 = t; }
      });
      var ptr = host.ptr;
      pieces.forEach(function (p) {
        var inside = ptr.present && Math.abs(ptr.x - p.x) < p.w * 0.5 && Math.abs(ptr.y - p.y) < p.h * 0.5;
        p.hov += ((inside ? 1 : 0) - p.hov) * (1 - Math.exp(-dt * 8));
      });
    }

    function draw() {
      if (!pieces.length) return;
      images();
      var ctx = host.begin(0), d = host.dpr;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      var ptr = host.ptr, act = ptr.act || 0;
      var cr = host.canvas.getBoundingClientRect();
      var wl = (1 - (S.level || 0.05)) * window.innerHeight - cr.top;
      var sy = host.scrollY || 0;
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (!p.rev || !p.img) continue;
        var k = clamp((t - p.t0) / 0.95, 0, 1), e = outBack(k);
        var x = p.x, y = p.y;
        y += (1 - e) * -0.06 * H;                                   // the backwash pulls it, it settles
        var rot = p.rot + (1 - e) * 9;
        if (act > 0.01 && ptr.present) { x -= (ptr.x - W / 2) * 0.018 * p.depth * act; y -= (ptr.y - H / 2) * 0.018 * p.depth * act; }
        if (o.layout === 'hero') y -= sy * (p.depth - 1) * 0.45;      // depth as the hero leaves
        if (y + p.h * 0.25 > wl) {                                    // the tide reaches it: it floats
          y += Math.sin(t * 1.5 + p.ph) * 5; rot += Math.sin(t * 1.1 + p.ph) * 1.8;
        }
        var s = 1 + 0.05 * p.hov;
        rot *= 1 - 0.4 * p.hov;
        ctx.save();
        ctx.globalAlpha = clamp(k * 3, 0, 1);
        ctx.translate(x, y);
        ctx.rotate(rot * Math.PI / 180);
        ctx.scale(s, s);
        var im = p.img;
        ctx.drawImage(im.canvas, -p.w / 2 - im.m, -p.h / 2 - im.m, p.w + 2 * im.m, p.h + 2 * im.m);
        var wet = 1 - clamp((t - p.t0) / 1.7, 0, 1);                 // still dark with water, then dry
        if (wet > 0.01) { ctx.fillStyle = 'rgba(11,51,85,' + (wet * 0.42).toFixed(3) + ')'; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        ctx.restore();
      }
      host.end();
    }

    return {
      resize: function (w, h) { W = w; H = h; build(); },
      step: step,
      draw: draw,
      settle: function () { pieces.forEach(function (p) { p.rev = true; p.t0 = -10; }); t = 0; },
      stats: function () { return { pieces: pieces.length, shown: pieces.filter(function (p) { return p.rev; }).length, fonts: fontsIn }; }
    };
  });

  /* ================================================================ school */
  var PAL = {
    base: ['#0E5552', '#FF6A1A', '#3B1838', '#B8291A', '#9BD0F0', '#FF3D2E', '#D9A44A'],
    salitre: ['#F3EFE4', '#FFB547', '#1C8A84', '#BFDAD4', '#F3EFE4'],
    hondo: ['#140C06', '#FFE1B8', '#140C06', '#7A2E05', '#FFB547'],
    tren: ['#D9A44A', '#F6E6D4', '#8A4A82', '#D9A44A', '#C9A9BE'],
    ojo: ['#F9D86B', '#FFF1DE', '#1E3B2C', '#F9D86B', '#FF9C86'],
    viento: ['#FF5B36', '#F2D28B', '#0E2233', '#FFFFFF', '#FF5B36'],
    sea: ['#F1F5EE', '#FF6A55', '#7FD1D9', '#FFB547', '#BFE6EE']
  };
  var PAL_RGB = {};
  Object.keys(PAL).forEach(function (k) { PAL_RGB[k] = PAL[k].map(hex); });
  var TEXT = 'h1, h2, h3, .lede, .kicker, .body, .note p, .num, .num-cap, .price, .when, .btn, .facts, .hire-note, .names, .wordmark, .small, .obj, .ticket, .fish-tile, .bottles, .signpost, .four-people, .offer-num';

  E.fields.registerType('school', function (host) {
    var o = host.opt({ count: 30, size: 30, minR: 125 }, { count: 16, size: 24 });
    var chips = [], W = 0, H = 0, t = 0, frame = 0, rects = [], nodes = null, world = 'base', worldT = 0;

    function readRects() {
      if (!nodes || frame % 240 === 0) nodes = document.querySelectorAll(TEXT);
      rects = [];
      for (var i = 0; i < nodes.length; i++) {
        var r = nodes[i].getBoundingClientRect();
        if (r.width < 2 || r.bottom < -20 || r.top > H + 20 || r.right < 0 || r.left > W) continue;
        var m = 26;
        rects.push({ l: r.left - m, r: r.right + m, t: r.top - m, b: r.bottom + m });
      }
    }
    function band() {
      if (world !== 'base') return [0, H];
      if (S.bandTop >= 0) return [S.bandTop, S.bandBot];
      return [H * (1 - (S.level || 0.05)), H];
    }
    function build() {
      var n = Math.round(o.count * (host.q || 1)), rnd = E.util && E.util.rng ? E.util.rng(7) : Math.random;
      var b = band();
      chips = [];
      for (var i = 0; i < n; i++) {
        var c = {
          k: i, x: rnd() * W, y: b[0] + rnd() * Math.max(10, b[1] - b[0]), vx: 0, vy: 0, a: rnd() * 6.28,
          s: o.size * (0.65 + rnd() * 0.6), hx: rnd() * W, hv: (rnd() < 0.5 ? -1 : 1) * (14 + rnd() * 26), by: rnd(),
          ph: rnd() * 6.28, om: (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.5), orb: o.minR + 20 + Math.pow(rnd(), 0.8) * Math.min(W, 1600) * 0.17,
          ox: (rnd() + rnd() - 1) * 1.2, oy: (rnd() + rnd() - 1) * 1.2, spray: 0.3 + rnd() * 0.7, sp: 120 + rnd() * 90, fade: 1, col: null, tgt: null, delay: 0
        };
        c.col = PAL_RGB.base[i % PAL_RGB.base.length].slice();
        c.tgt = c.col;
        chips.push(c);
      }
      repaint(true);
    }
    function repaint(snap) {
      var pal = PAL_RGB[world] || PAL_RGB.base;
      chips.forEach(function (c) {
        c.tgt = pal[c.k % pal.length];
        c.delay = snap ? 0 : (c.k % 24) * 0.025;
        if (snap) c.col = c.tgt.slice();
      });
    }
    function outOfText(x, y) {
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i];
        if (x > r.l && x < r.r && y > r.t && y < r.b) {
          var dl = x - r.l, dr = r.r - x, dt = y - r.t, db = r.b - y, m = Math.min(dl, dr, dt, db);
          if (m === dl) x = r.l - 2; else if (m === dr) x = r.r + 2; else if (m === dt) y = r.t - 2; else y = r.b + 2;
        }
      }
      return [x, y];
    }

    function step(dt) {
      t += dt; frame++;
      if (S.world !== world) { world = S.world; worldT = t; repaint(false); }
      if (frame % 2 === 1) readRects();
      var p = host.ptr, px = p.x, py = p.y;
      var engaged = p.present && p.act > 0.2;
      if (touch.on) { engaged = true; px = touch.x; py = touch.y; }
      var phone = isPhone(), sv = host.scrollV || 0;
      var b = band(), bh = b[1] - b[0];
      var swimAll = world !== 'base';
      var cx = W * (0.5 + 0.34 * Math.sin(t * 0.085)), cy = H * (0.48 + 0.2 * Math.sin(t * 0.13 + 1));
      var hdx = 0.34 * W * 0.085 * Math.cos(t * 0.085), hdy = 0.2 * H * 0.13 * Math.cos(t * 0.13 + 1), hl = Math.sqrt(hdx * hdx + hdy * hdy) || 1;
      var hc = hdx / hl, hs = hdy / hl, mn = Math.min(W, H), rx = mn * 0.46, ry = mn * 0.17;
      var spray = phone && !touch.on ? clamp(Math.abs(sv) / 2200, 0, 1) : 0;
      var minR = o.minR, sep = o.size * 1.15;
      for (var i = 0; i < chips.length; i++) {
        var c = chips[i], tx, ty, speed = c.sp;
        if (engaged) {
          var ang = c.ph + t * c.om;
          tx = px + Math.cos(ang) * c.orb; ty = py + Math.sin(ang) * c.orb * 0.78; speed *= 1.7;
        } else if (swimAll) {
          // one school: an ellipse stretched along its own heading, drifting through the world
          var lx = c.ox * rx + Math.sin(t * 0.6 + c.ph) * 18, ly = c.oy * ry + Math.cos(t * 0.5 + c.ph) * 12;
          tx = cx + lx * hc - ly * hs; ty = cy + lx * hs + ly * hc;
        } else {
          c.hx += c.hv * dt;
          if (c.hx < -60) c.hx = W + 60; else if (c.hx > W + 60) c.hx = -60;
          tx = c.hx;
          if (bh < 4) ty = b[0] - 80;                                   // no water on screen: they go
          else if (c.k % (phone ? 6 : 4)) ty = H + 50 + c.by * 60;                    // most wait under the edge
          else ty = b[0] + Math.max(8, bh * 0.3) + (c.by - 0.35) * Math.max(60, bh * 1.2) + Math.sin(t * 1.3 + c.ph) * Math.min(14, bh * 0.15);
        }
        if (spray > 0) { ty -= spray * H * 0.5 * c.spray; tx += c.ox * spray * 60; }
        var q = outOfText(tx, ty); tx = q[0]; ty = q[1];
        var dx = tx - c.x, dy = ty - c.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var want = Math.min(speed, d * 2.4);
        var ax = (dx / d * want - c.vx) * 2.8, ay = (dy / d * want - c.vy) * 2.8;
        if (engaged) {
          var qx = c.x - px, qy = c.y - py, qd = Math.sqrt(qx * qx + qy * qy) || 1;
          if (qd < minR) { var f = (minR - qd) / minR * 2200; ax += qx / qd * f; ay += qy / qd * f; }
        }
        for (var j = i + 1; j < chips.length; j++) {
          var e = chips[j], sx = c.x - e.x, sy2 = c.y - e.y;
          if (sx > sep || sx < -sep || sy2 > sep || sy2 < -sep) continue;
          var sd = Math.sqrt(sx * sx + sy2 * sy2) || 1;
          if (sd < sep) { var g = (sep - sd) / sep * 260; ax += sx / sd * g; ay += sy2 / sd * g; e.vx -= sx / sd * g * dt; e.vy -= sy2 / sd * g * dt; }
        }
        var inside = false;
        for (var r = 0; r < rects.length; r++) {
          var R = rects[r];
          if (c.x > R.l && c.x < R.r && c.y > R.t && c.y < R.b) {
            inside = true;
            var dl = c.x - R.l, dr = R.r - c.x, dtp = c.y - R.t, db = R.b - c.y, m = Math.min(dl, dr, dtp, db);
            if (m === dl) ax -= 2600; else if (m === dr) ax += 2600; else if (m === dtp) ay -= 2600; else ay += 2600;
          }
        }
        c.fade = inside ? 0 : c.fade + (1 - c.fade) * (1 - Math.exp(-dt * 4));
        c.vx += ax * dt; c.vy += ay * dt;
        var v = Math.sqrt(c.vx * c.vx + c.vy * c.vy), vmax = speed * 1.35;
        if (v > vmax) { c.vx *= vmax / v; c.vy *= vmax / v; }
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (v > 8) {
          var ta = Math.atan2(c.vy, c.vx), da = ta - c.a;
          while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
          c.a += da * (1 - Math.exp(-dt * 6));
        }
        if (t - worldT > c.delay) c.col = mix(c.col, c.tgt, 1 - Math.exp(-dt * 5));
      }
    }

    function draw() {
      var ctx = host.begin(0), d = host.dpr;
      for (var i = 0; i < chips.length; i++) {
        var c = chips[i];
        if (c.fade < 0.03 || c.y < -60 || c.y > H + 60) continue;
        var hit = false;
        for (var r = 0; r < rects.length && !hit; r++) { var R = rects[r]; hit = c.x > R.l && c.x < R.r && c.y > R.t && c.y < R.b; }
        if (hit) continue;
        var w = c.s, h = c.s * 0.62, ca = Math.cos(c.a), sa = Math.sin(c.a);
        ctx.setTransform(ca * d, sa * d, -sa * d, ca * d, c.x * d, c.y * d);
        ctx.globalAlpha = c.fade;
        ctx.fillStyle = 'rgba(0,0,0,.16)';
        ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
        ctx.fillStyle = css(c.col);
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = 'rgba(255,255,255,.82)';
        ctx.fillRect(-w / 2, -h / 2, w * 0.26, h);
        ctx.fillStyle = 'rgba(20,18,16,.38)';
        ctx.fillRect(-w / 2 + w * 0.06, -h * 0.12, w * 0.13, h * 0.09);
      }
      host.end();
    }

    return {
      resize: function (w, h, first) { W = w; H = h; if (first || !chips.length) build(); },
      step: step,
      draw: draw,
      settle: function () {
        world = S.world || 'base'; repaint(true);
        var b = band();
        chips.forEach(function (c) { c.x = c.hx; c.y = world !== 'base' ? H * (0.5 + 0.4 * c.oy) : b[0] + Math.max(6, (b[1] - b[0]) * (0.2 + 0.6 * c.by)); c.fade = 1; });
      },
      quality: function () { },
      stats: function () {
        var on = 0; chips.forEach(function (c) { if (c.fade > 0.5) on++; });
        return { chips: chips.length, visible: on, world: world, rects: rects.length };
      }
    };
  });

  /* ================================================================ deep */
  var DEEP = [
    [1, 0.14, 0.2, 0.2, -10], [7, 0.8, 0.55, 0.28, 6], [3, 0.36, 1.1, 0.16, 12], [0, 0.66, 1.5, 0.22, -7],
    [5, 0.1, 1.85, 0.18, 9], [4, 0.9, 2.15, 0.17, -12], [8, 0.5, 2.5, 0.12, 4]
  ];
  E.fields.registerType('deep', function (host) {
    host.opt({}, {});
    var W = 0, H = 0, t = 0, pieces = [], dpr0 = 0;
    var TOP0 = hex('#1B6A8E'), TOP1 = hex('#0B3355'), BOT0 = hex('#0B3355'), BOT1 = hex('#030F1A');
    function build() {
      var ph = isPhone();
      pieces = DEEP.map(function (e) {
        var w = e[3] * W * (ph ? 2.4 : 1);
        return { k: e[0], x: e[1] * W, y0: e[2] * H, w: w, h: w / A.aspect[e[0]], rot: e[4], img: null };
      });
      dpr0 = 0;
    }
    function images() {
      if (dpr0 === host.dpr) return;
      dpr0 = host.dpr;
      pieces.forEach(function (p) { p.img = A.render(p.k, p.w, p.h, dpr0, 'rgba(11,51,85,.5)'); });
    }
    function draw() {
      if (!W) return;
      images();
      var ctx = host.begin(0), d = host.dpr;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      var sy = host.scrollY || window.pageYOffset || 0;
      var span = Math.max(1, S.deepEnd - S.deepStart), dep = clamp((sy - S.deepStart) / span, 0, 1);
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, css(mix(TOP0, TOP1, dep)));
      g.addColorStop(0.55, css(mix(TOP1, BOT0, 0.5 + dep * 0.5)));
      g.addColorStop(1, css(mix(BOT0, BOT1, 0.35 + dep * 0.65)));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var ptr = host.ptr, act = ptr.present ? (ptr.act || 0) : 0;
      // the studio's work sinking past, large and soft
      var loop = H * 2.8, below = (sy - S.deepStart) * 0.42;
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (!p.img) continue;
        var y = ((p.y0 - below + t * 9) % loop + loop) % loop - H * 0.45;
        if (y < -p.h || y > H + p.h) continue;
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.translate(p.x + Math.sin(t * 0.21 + i) * 18, y);
        ctx.rotate((p.rot + Math.sin(t * 0.17 + i * 2) * 7) * Math.PI / 180);
        ctx.drawImage(p.img.canvas, -p.w / 2 - p.img.m, -p.h / 2 - p.img.m, p.w + 2 * p.img.m, p.h + 2 * p.img.m);
        ctx.restore();
      }
      // caustic light: bands that drift and lean towards the hand
      ctx.globalCompositeOperation = 'lighter';
      var n = 6, la = 0.11 * (1 - dep * 0.55);
      for (var b = 0; b < n; b++) {
        var x0 = W * (b + 0.5) / n + Math.sin(t * 0.12 + b * 1.7) * W * 0.05;
        if (act > 0.01) x0 += (ptr.x - x0) * 0.16 * act;
        var bw = W * (0.035 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.3 + b))), skew = Math.sin(t * 0.08 + b) * W * 0.12;
        var lg = ctx.createLinearGradient(0, 0, 0, H * 0.95);
        lg.addColorStop(0, 'rgba(150,232,240,' + la.toFixed(3) + ')');
        lg.addColorStop(1, 'rgba(150,232,240,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(x0 - bw, 0);
        ctx.quadraticCurveTo(x0 - bw * 0.4 + skew * 0.5, H * 0.5, x0 + skew - bw * 0.2, H * 0.95);
        ctx.lineTo(x0 + skew + bw * 0.2, H * 0.95);
        ctx.quadraticCurveTo(x0 + bw * 0.4 + skew * 0.5, H * 0.5, x0 + bw, 0);
        ctx.closePath();
        ctx.fill();
      }
      if (act > 0.01) {
        var rg = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, Math.min(W, H) * 0.32);
        rg.addColorStop(0, 'rgba(160,236,244,' + (0.16 * act).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(160,236,244,0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      }
      ctx.globalCompositeOperation = 'source-over';
      // the surface, seen from below, for the first screen after the flood
      var ys = H * 0.06 - Math.max(0, sy - S.deepStart - H * 0.7) * 0.7;
      if (ys > -60) {
        ctx.fillStyle = 'rgba(126,206,224,.34)';
        ctx.beginPath(); ctx.moveTo(0, -2);
        for (var x = 0; x <= W + 40; x += 40) ctx.lineTo(x, ys + Math.sin(x * 0.012 + t * 1.6) * 7 + Math.sin(x * 0.031 - t * 2.3) * 3);
        ctx.lineTo(W, -2); ctx.closePath(); ctx.fill();
        var gl = ctx.createLinearGradient(0, ys, 0, ys + 120);
        gl.addColorStop(0, 'rgba(190,240,246,.28)'); gl.addColorStop(1, 'rgba(190,240,246,0)');
        ctx.fillStyle = gl; ctx.fillRect(0, ys, W, 120);
        ctx.strokeStyle = 'rgba(241,245,238,.85)'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (var x2 = 0; x2 <= W + 40; x2 += 40) {
          var yy = ys + Math.sin(x2 * 0.012 + t * 1.6) * 7 + Math.sin(x2 * 0.031 - t * 2.3) * 3;
          if (x2 === 0) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy);
        }
        ctx.stroke();
      }
      host.end();
    }
    return {
      res: 0.6,
      resize: function (w, h) { W = w; H = h; build(); },
      step: function (dt) { t += dt; },
      draw: draw,
      settle: function () { t = 0; },
      stats: function () { return { pieces: pieces.length }; }
    };
  });
})();
