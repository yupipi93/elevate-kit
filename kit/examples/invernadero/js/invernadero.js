/* Invernadero page script. Loaded last with defer, after js/data.js.

   The one idea: the glasshouse seen from above, where every bench is as green as its soil is wet.
   When a bench dries it pales and droops, and the ground of the page warms from its side.

   1. State and derived facts (what each bench needs, now or at the hour under the hand).
   2. The floor plan: layout of the twelve benches, the house drawn once per change into a
      canvas of fixed size, each bench drawn into its own canvas only when its reading changes.
   3. The three positions of the same marks: plan, drill (the bench opens, the house slides aside)
      and lens (48 hours a bench); the marks travel by transform only.
   4. The time bar: the hand scrubs 48 hours and every bench shows that hour.
   5. Readout, alerts, table, pill, the state flood (Elevate.theme.hold), keys, URL, live tick.

   The engine is an add-on: without elevate.js the page still draws, fills and answers. */
(function () {
  'use strict';
  var D = window.InvData;
  if (!D) return;
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var F = D.fmt, STEP = D.STEP, WINDOW = D.WINDOW;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var E = function () { return window.Elevate || null; };

  // ------------------------------------------------------------------ 1. state
  var params = new URLSearchParams(location.search);
  var STATES = ['full', 'calm', 'empty', 'failing', 'stale', 'frost', 'loading'];
  var STATE = (params.get('state') || 'full').toLowerCase();
  if (STATES.indexOf(STATE) < 0) STATE = 'full';
  var WALL = params.has('wall');
  if (WALL) root.classList.add('is-wall');

  var st = STATE === 'loading' ? null : D.make(STATE);
  var ui = {
    mode: 'plan', open: -1, hover: -1, head: null, paused: false,
    sort: { k: params.get('sort') || 'state', dir: params.get('dir') === 'desc' ? -1 : 1 },
    q: params.get('q') || '', f: (params.get('f') || '').split(',').filter(Boolean),
    acks: {}, undo: null, more: false, retryAt: 0, openedFrom: null, loadStart: Date.now(), dragThr: -1
  };
  var reduced = function () {
    return root.classList.contains('el-reduced') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
  var dark = function () {
    var m = root.getAttribute('data-el-mode');
    if (!m) m = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return m === 'dark';
  };
  var viewT = function () { return ui.head == null ? st.now : ui.head; };

  // Facts for one bench at time t (now unless the hand holds the head in the past).
  function factsAt(b, t) {
    var r = D.at(b, t);
    var silent = t === st.now ? D.silentFor(st, b) : (r ? t - r.t : Infinity);
    var stale = silent >= 2 * STEP;
    var f = { b: b, r: r, stale: stale, silent: silent, due: null, timer: null, cold: null, s: 'ok', rank: 5 };
    if (!r) { f.s = st.gateway.ok ? 'stale' : 'silent'; f.rank = 2; return f; }
    if (t === st.now) {
      f.due = D.untilDry(st, b);
      f.timer = D.nextTimer(st, b);
      f.cold = D.tonight(st, b);
    } else {
      f.due = r.moist < b.thr ? -1 : 1;
    }
    if (stale) { f.s = st.gateway.ok ? 'stale' : 'silent'; f.rank = 2; }
    else if (r.temp < 5) { f.s = 'cold'; f.rank = 0; }
    else if (r.moist < b.thr) { f.s = 'dry'; f.rank = 1; }
    else if (t === st.now && f.due != null && f.due < 180) { f.s = 'soon'; f.rank = 3; }
    return f;
  }
  var facts = [];
  function derive() { facts = st ? st.benches.map(function (b) { return factsAt(b, st.now); }) : []; }

  // ------------------------------------------------------------------ small helpers
  function el(tag, cls, html) { var n = doc.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function setText(n, s) { if (n && n.textContent !== s) n.textContent = s; }
  var ICON = {
    critical: '<svg class="sev" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 1h6l4 4v6l-4 4H5l-4-4V5z"/><path d="M8 4v5M8 11.2v.6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    warning: '<svg class="sev" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1l7.5 13.5H.5z"/><path d="M8 6v4M8 12v.4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
    info: '<svg class="sev" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/><path d="M8 7v5M8 4.2v.6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
    ok: '<svg class="sev" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/><path d="M4.5 8.2l2.3 2.3 4.7-4.8" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var ST_ICON = {
    dry: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .5l5.5 10.5H.5z"/></svg>',
    cold: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 0h4l4 4v4l-4 4H4L0 8V4z"/></svg>',
    stale: '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.2 1.8"/></svg>',
    soon: '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.5"/></svg>',
    ok: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.3l2.4 2.4L10 3.2" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>'
  };
  ST_ICON.silent = ST_ICON.stale;
  function stateWord(f) {
    if (f.s === 'cold') return 'Too cold';
    if (f.s === 'dry') return 'Dry';
    if (f.s === 'stale') return f.r ? 'Silent ' + F.dur(f.silent) : 'No data';
    if (f.s === 'silent') return 'No answer';
    if (f.s === 'soon') return 'Soon';
    return 'Fine';
  }
  function benchName(b) { return 'Bench ' + b.no + ', ' + b.name; }
  function about(t) {
    var w = F.when(t, st.now), sp = w.lastIndexOf(' ');
    return sp < 0 ? 'about ' + w : w.slice(0, sp) + ', about ' + w.slice(sp + 1);
  }

  // ------------------------------------------------------------------ 2. the floor plan
  var plan = $('#plan'), stage = $('#stage'), house = $('#house');
  var benches = [];     // { el, cv, grow, lab..., key (last drawn), k (bitmap scale) }
  var geo = null;

  function layout() {
    var W = plan.clientWidth, H = plan.clientHeight;
    if (!W || !H) return;
    var portrait = W < 560;
    var g = { W: W, H: H, portrait: portrait, tiles: [] };
    if (!portrait) {
      var pad = 18, doorW = 62;
      g.x0 = pad; g.y0 = pad; g.x1 = W - pad; g.y1 = H - pad;
      var ix0 = g.x0 + doorW, ix1 = g.x1 - 16, iy0 = g.y0 + 16, iy1 = g.y1 - 16;
      var aisle = clamp(H * 0.11, 34, 58), gap = clamp(W * 0.012, 8, 16);
      var tw = (ix1 - ix0 - 5 * gap) / 6, th = Math.min((iy1 - iy0 - aisle) / 2, tw * 1.55);
      var spare = (iy1 - iy0 - aisle) - 2 * th;
      iy0 += spare / 2; iy1 -= spare / 2;
      g.tw = tw; g.th = th; g.aisleY = (iy0 + th + iy1 - th) / 2; g.aisle = aisle;
      for (var i = 0; i < 12; i++) {
        var row = i < 6 ? 0 : 1, col = i % 6;
        g.tiles.push({ x: ix0 + col * (tw + gap), y: row === 0 ? iy0 : iy1 - th, w: tw, h: th });
      }
      g.door = { x: g.x0, y: H / 2 };
      g.fix = {
        h2: { x: g.x0 + 30, y: g.y0 + 30, label: 'Heater 2' },
        h1: { x: g.x1 - 52, y: g.aisleY, label: 'Heater 1' },
        gw: { x: (ix0 + ix1) / 2 + tw * 1.1, y: g.aisleY, label: 'Gateway' },
        r2: { x: ix0 + 4 * (tw + gap) - gap / 2, y: g.y1 - 4, label: 'Relay 2' }
      };
      g.doorLabel = { x: g.x0 + 6, y: H / 2 + 34 };
    } else {
      var p2 = 12, doorH = 44;
      g.x0 = p2; g.y0 = p2; g.x1 = W - p2; g.y1 = H - p2;
      var jx0 = g.x0 + 10, jx1 = g.x1 - 10, jy0 = g.y0 + doorH, jy1 = g.y1 - 38;
      var aisle2 = 22, gap2 = 9;
      var tw2 = (jx1 - jx0 - aisle2) / 2, th2 = (jy1 - jy0 - 5 * gap2) / 6;
      g.tw = tw2; g.th = th2; g.aisle = aisle2;
      for (var k = 0; k < 12; k++) {
        var r2 = k < 6 ? 0 : 1, c2 = k % 6;
        g.tiles.push({ x: r2 === 0 ? jx0 : jx1 - tw2, y: jy0 + c2 * (th2 + gap2), w: tw2, h: th2 });
      }
      g.door = { x: W / 2, y: g.y0 };
      g.fix = {
        h2: { x: g.x0 + 52, y: g.y0 + 20, label: 'Heater 2' },
        h1: { x: g.x0 + 50, y: g.y1 - 16, label: 'Heater 1' },
        gw: { x: W / 2, y: g.y1 - 16, label: 'Gateway' },
        r2: { x: g.x1 - 48, y: g.y1 - 16, label: 'Relay 2' }
      };
      g.doorLabel = { x: W / 2 + 22, y: g.y0 + 12 };
    }
    geo = g;
  }

  function buildBenches() {
    stage.querySelectorAll('.bench').forEach(function (n) { n.remove(); });
    benches = [];
    for (var i = 0; i < 12; i++) {
      var b = st && st.benches[i];
      var btn = el('button', 'bench');
      btn.type = 'button';
      btn.id = 'bench-' + (i + 1);
      btn.setAttribute('data-ix', i);
      btn.innerHTML = '<span class="grow"><canvas class="leaves" aria-hidden="true"></canvas>' +
        '<span class="b-flag"></span></span>' +
        '<span class="b-lab"><span class="b-t"><b class="b-no">' + (i + 1) + '</b><span class="b-name">' + (b ? b.name : 'No sensor') + '</span></span>' +
        '<span class="b-row"><span class="b-val"></span><span class="b-bar"><i></i><b></b></span></span></span>' +
        '<span class="mini-no" aria-hidden="true">' + (i + 1) + '</span>';
      stage.appendChild(btn);
      benches.push({ el: btn, cv: $('canvas', btn), grow: $('.grow', btn), val: $('.b-val', btn), bar: $('.b-bar', btn), flag: $('.b-flag', btn), key: '', k: 1 });
    }
  }
  function placeBenches() {
    if (!geo) return;
    benches.forEach(function (o, i) {
      var t = geo.tiles[i];
      o.el.style.left = t.x + 'px'; o.el.style.top = t.y + 'px';
      o.el.style.width = t.w + 'px'; o.el.style.height = t.h + 'px';
      o.key = '';
    });
    var fx = geo.fix;
    [['h2', 'fix-h2'], ['h1', 'fix-h1'], ['gw', 'fix-gw'], ['r2', 'fix-r2']].forEach(function (p) {
      var n = $('#' + p[1]);
      if (!n) { n = el('span', 'fix'); n.id = p[1]; n.innerHTML = '<i></i><span></span>'; stage.appendChild(n); }
      setText($('span', n), fx[p[0]].label);
      n.setAttribute('data-k', p[0]);
      n.style.left = fx[p[0]].x + 'px'; n.style.top = fx[p[0]].y + 'px';
    });
    var dl = $('#door-label');
    if (!dl) { dl = el('span', 'door-label', 'Door'); dl.id = 'door-label'; stage.appendChild(dl); }
    dl.style.left = geo.doorLabel.x + 'px'; dl.style.top = geo.doorLabel.y + 'px';
  }

  // ---- colour helpers for the art
  function hex(c) { c = c.replace('#', ''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function grey(c, t) { var l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return mix(c, [l, l, l], t); }
  function light(c, t) { return t >= 0 ? mix(c, [255, 255, 255], t) : mix(c, [0, 0, 0], -t); }
  function css(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a == null ? 1 : a) + ')'; }
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s + 0x6d2b79f5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function palette() {
    var dk = dark() || root.getAttribute('data-el-theme-hold') === 'frost';
    return {
      dk: dk,
      wood: hex(dk ? '#3B3427' : '#D9C6A0'), slat: hex(dk ? '#2C271D' : '#C5AE84'),
      soilWet: hex(dk ? '#2A1E15' : '#3B2A1D'), soilDry: hex(dk ? '#7E6A4E' : '#B79D74'),
      rim: hex(dk ? '#93573C' : '#C47250'), straw: hex(dk ? '#A8955A' : '#CDB76C'),
      ice: hex('#D4F1FF'), lemon: hex('#EBC845'), pink: hex(dk ? '#F391AB' : '#EE7F9C'), white: hex('#F6F3E8'),
      cream: hex('#EAE3C0'), silver: hex('#C7D6BE'), edge: hex('#D5C766')
    };
  }

  // Leaf outline: the same curve as Elevate.art.leafPath (engine/elevate-fields.js), drawn straight
  // into a 2D context so a bench of a few hundred leaves costs one pass.
  function leafPath(ctx, x, y, a, l, w) {
    var c = Math.cos(a), s = Math.sin(a);
    function P(u, v) { return [x + c * u * l - s * v * l, y + s * u * l + c * v * l]; }
    var p0 = P(0, 0), p1 = P(0.28, -w), p2 = P(0.74, -w * 0.9), p3 = P(1, 0), p4 = P(0.74, w * 0.9), p5 = P(0.28, w);
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    ctx.bezierCurveTo(p4[0], p4[1], p5[0], p5[1], p0[0], p0[1]);
  }
  function leaf(ctx, x, y, a, l, w, fill, rib, ice) {
    ctx.beginPath(); leafPath(ctx, x, y, a, l, w); ctx.fillStyle = fill; ctx.fill();
    if (ice) { ctx.strokeStyle = ice; ctx.lineWidth = Math.max(1, l * 0.05); ctx.stroke(); }
    if (rib && l > 7) {
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * l * 0.08, y + Math.sin(a) * l * 0.08);
      ctx.lineTo(x + Math.cos(a) * l * 0.86, y + Math.sin(a) * l * 0.86);
      ctx.strokeStyle = rib; ctx.lineWidth = Math.max(0.6, l * 0.025); ctx.stroke();
    }
  }

  var POTS = { lemon: [3, 1], kentia: [2, 1], pothos: [3, 2], cuttings: [0, 0], fern: [3, 2], zz: [3, 2], calathea: [3, 2], anthurium: [3, 2], monstera: [2, 1], fiddle: [3, 1], lily: [3, 2], snake: [4, 2] };

  // Draw one bench from above. wet 0..1 (from its soil against its line) sets fullness, green and
  // droop; temp under 5 adds a frost rim; mode 'stale' hatches it, 'silent' greys it, 'none' is
  // an empty bench (no sensor yet).
  function drawBench(o, b, r, mode) {
    var cv = o.cv, cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), k = o.k * dpr;
    var bw = Math.round(cw * k), bh = Math.round(ch * k);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    var ctx = cv.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    var P = palette(), gq = mode === 'silent' ? 0.82 : mode === 'stale' ? 0.45 : 0;
    var C = function (c, a) { return css(gq ? grey(c, gq) : c, a); };

    // the bench top: wooden slats
    var rr = 8;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(1, 1, cw - 2, ch - 2, rr) : ctx.rect(1, 1, cw - 2, ch - 2);
    ctx.fillStyle = C(P.wood, mode === 'none' ? 0.55 : 1); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = C(P.slat, 0.9); ctx.lineWidth = 1;
    for (var y = 7; y < ch; y += 9) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke(); }
    ctx.restore();
    if (mode === 'none' || !b || !r) {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = C(P.slat, 1); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(1.5, 1.5, cw - 3, ch - 3, rr) : ctx.rect(1.5, 1.5, cw - 3, ch - 3); ctx.stroke(); ctx.setLineDash([]);
      return;
    }

    var fam = D.FAMILIES[b.fam], rand = rnd(9001 + b.ix * 131);
    var m = r.moist, wet = clamp((m - (b.thr - 14)) / 40, 0, 1);
    var lf = 0.58 + 0.42 * wet, bf = 0.62 + 0.38 * wet, droop = 1 - wet;
    var green = hex(fam.green);
    if (P.dk) green = light(green, 0.12);
    var leafC = mix(green, P.straw, Math.pow(droop, 1.3) * 0.9);
    var soil = mix(P.soilWet, P.soilDry, clamp(1 - (m - 10) / 60, 0, 1));
    var ice = r.temp < 5 ? css(P.ice, 0.95) : null;
    var lamp = b.lamps && (((r.t % D.DAY) + D.DAY) % D.DAY) >= D.LAMP_ON && (((r.t % D.DAY) + D.DAY) % D.DAY) < D.LAMP_OFF && D.isNight(r.t);

    if (lamp) {
      var gr = ctx.createRadialGradient(cw / 2, ch / 2, 4, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
      gr.addColorStop(0, 'rgba(255,214,150,.75)'); gr.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, cw, ch);
    }

    var pc = POTS[b.fam], pots = [];
    if (b.fam === 'cuttings') {
      // two propagation trays of 3 by 6 cells
      var tx = 6, ty = 6, tW = cw - 12, tH = (ch - 18) / 2;
      for (var tr = 0; tr < 2; tr++) {
        var yy = ty + tr * (tH + 6);
        ctx.fillStyle = C(P.dk ? hex('#1F1B16') : hex('#4A4038'), 0.9);
        ctx.fillRect(tx, yy, tW, tH);
        for (var cy = 0; cy < 3; cy++) for (var cx = 0; cx < 7; cx++) {
          var px = tx + (cx + 0.5) * tW / 7, py = yy + (cy + 0.5) * tH / 3, u = Math.min(tW / 7, tH / 3);
          ctx.fillStyle = C(soil); ctx.fillRect(px - u * 0.4, py - u * 0.4, u * 0.8, u * 0.8);
          pots.push({ x: px, y: py, u: u, sprout: true });
        }
      }
    } else {
      var cols = pc[0], rows = pc[1], cwid = (cw - 10) / cols, chei = (ch - 10) / rows;
      for (var py2 = 0; py2 < rows; py2++) for (var px2 = 0; px2 < cols; px2++) {
        var u2 = Math.min(cwid, chei);
        pots.push({
          x: 5 + (px2 + 0.5) * cwid + (rand() - 0.5) * cwid * 0.12,
          y: 5 + (py2 + 0.5) * chei + (rand() - 0.5) * chei * 0.12, u: u2
        });
      }
      pots.forEach(function (p) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.u * 0.27, 0, Math.PI * 2);
        ctx.fillStyle = C(P.rim); ctx.fill();
        ctx.beginPath(); ctx.arc(p.x, p.y, p.u * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = C(soil); ctx.fill();
      });
    }

    var rib = C(light(leafC, P.dk ? 0.25 : 0.3), 0.45);
    pots.forEach(function (p, pi) {
      var j = function () { return (rand() - 0.5); };
      var a0 = rand() * Math.PI * 2, L, i2, a, sh;
      if (p.sprout) {
        L = p.u * 0.52 * lf;
        var as = rand() * Math.PI;
        leaf(ctx, p.x, p.y, as, L, 0.42 * bf, C(light(leafC, 0.1 + j() * 0.1)), null, ice);
        leaf(ctx, p.x, p.y, as + Math.PI + j() * 0.4, L * 0.9, 0.42 * bf, C(light(leafC, j() * 0.12)), null, ice);
        return;
      }
      var U = p.u, n = fam.n;
      if (fam.kind === 'frond') {
        for (i2 = 0; i2 < n; i2++) {
          a = a0 + i2 * Math.PI * 2 / n + j() * 0.35;
          L = U * fam.len * 2.1 * lf * (0.8 + rand() * 0.3);
          var pairs = b.fam === 'fern' ? 12 : 9;
          var bend = droop * 0.5 * (rand() > 0.5 ? 1 : -1);
          ctx.beginPath(); ctx.moveTo(p.x, p.y);
          var ex = p.x + Math.cos(a + bend) * L, ey = p.y + Math.sin(a + bend) * L;
          ctx.quadraticCurveTo(p.x + Math.cos(a) * L * 0.6, p.y + Math.sin(a) * L * 0.6, ex, ey);
          ctx.strokeStyle = C(light(leafC, -0.15)); ctx.lineWidth = Math.max(0.8, U * 0.02); ctx.stroke();
          for (var q = 1; q <= pairs; q++) {
            var tq = q / (pairs + 1), aa = a + bend * tq;
            var bx = p.x + Math.cos(a) * L * 0.6 * 2 * tq * (1 - tq) + (ex - p.x) * tq * tq, by = p.y + Math.sin(a) * L * 0.6 * 2 * tq * (1 - tq) + (ey - p.y) * tq * tq;
            var ll = L * (b.fam === 'fern' ? 0.2 : 0.32) * (1 - tq * 0.6) * (0.7 + 0.3 * wet);
            var spread = (0.9 + 0.35 * wet) - droop * 0.35;
            var col = C(light(leafC, j() * 0.14 + (q % 2 ? 0.04 : -0.03)));
            leaf(ctx, bx, by, aa + spread, ll, fam.br * 1.9 * bf, col, null, ice);
            leaf(ctx, bx, by, aa - spread, ll, fam.br * 1.9 * bf, col, null, ice);
          }
        }
      } else if (fam.kind === 'pinnate') {
        for (i2 = 0; i2 < n; i2++) {
          a = a0 + i2 * Math.PI * 2 / n + j() * 0.4;
          L = U * fam.len * 1.6 * lf;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * L, p.y + Math.sin(a) * L);
          ctx.strokeStyle = C(light(leafC, -0.2)); ctx.lineWidth = Math.max(1, U * 0.03); ctx.stroke();
          for (var q2 = 1; q2 <= 4; q2++) {
            var t2 = q2 / 4.6, bx2 = p.x + Math.cos(a) * L * t2, by2 = p.y + Math.sin(a) * L * t2;
            var c2 = C(light(leafC, 0.06 + j() * 0.12));
            leaf(ctx, bx2, by2, a + 0.9 - droop * 0.3, U * 0.16 * lf, fam.br * bf, c2, rib, ice);
            leaf(ctx, bx2, by2, a - 0.9 + droop * 0.3, U * 0.16 * lf, fam.br * bf, c2, rib, ice);
          }
        }
      } else if (fam.kind === 'strap') {
        for (i2 = 0; i2 < n; i2++) {
          a = a0 + i2 * Math.PI * 2 / n + j() * 0.3;
          L = U * fam.len * 1.5 * (0.75 + rand() * 0.4) * (0.8 + 0.2 * wet);
          leaf(ctx, p.x, p.y, a, L, fam.br * bf, C(light(leafC, j() * 0.12)), null, ice);
          ctx.beginPath(); leafPath(ctx, p.x, p.y, a, L, fam.br * bf); ctx.strokeStyle = C(P.edge, 0.85); ctx.lineWidth = 1; ctx.stroke();
        }
      } else {
        // oval, heart, round: two rings of leaves around the stem
        for (var ring = 0; ring < 2; ring++) {
          var nn = ring === 0 ? n : Math.max(3, Math.round(n * 0.55));
          for (i2 = 0; i2 < nn; i2++) {
            a = a0 + (i2 + ring * 0.5) * Math.PI * 2 / nn + j() * 0.4;
            L = U * fam.len * (ring === 0 ? 1.55 : 1.05) * lf * (0.85 + rand() * 0.3);
            sh = j() * 0.16 + (ring ? 0.08 : -0.02);
            var off = U * 0.04;
            var fill = light(leafC, sh);
            leaf(ctx, p.x + Math.cos(a) * off, p.y + Math.sin(a) * off, a + droop * 0.25 * (i2 % 2 ? 1 : -1), L, fam.br * 0.5 * bf, C(fill), rib, ice);
            if (fam.extra === 'stripe' && wet > 0.2) {
              ctx.beginPath(); leafPath(ctx, p.x, p.y, a, L * 0.8, fam.br * 0.16 * bf); ctx.fillStyle = C(P.silver, 0.35 * wet); ctx.fill();
            }
            if (fam.extra === 'marble' && rand() > 0.45) {
              ctx.beginPath(); leafPath(ctx, p.x + Math.cos(a) * L * 0.2, p.y + Math.sin(a) * L * 0.2, a + 0.2, L * 0.55, fam.br * 0.22 * bf); ctx.fillStyle = C(P.cream, 0.7); ctx.fill();
            }
          }
        }
        if (fam.extra === 'fruit' && wet > 0.15) {
          for (var fr = 0; fr < 3; fr++) {
            var fa = rand() * Math.PI * 2, fd = U * (0.2 + rand() * 0.25);
            ctx.beginPath(); ctx.ellipse(p.x + Math.cos(fa) * fd, p.y + Math.sin(fa) * fd, U * 0.07, U * 0.055, fa, 0, Math.PI * 2);
            ctx.fillStyle = C(P.lemon); ctx.fill();
          }
        }
        if ((fam.extra === 'spathe' || fam.extra === 'lily') && pi % 2 === 0) {
          var sa = rand() * Math.PI * 2;
          var sc = fam.extra === 'spathe' ? P.pink : P.white;
          leaf(ctx, p.x + Math.cos(sa) * U * 0.12, p.y + Math.sin(sa) * U * 0.12, sa, U * 0.3 * lf, fam.extra === 'spathe' ? 0.55 : 0.32, C(wet > 0.25 ? sc : mix(sc, P.straw, 0.5)), null, null);
        }
      }
    });

    if (mode === 'stale') {
      ctx.save(); ctx.strokeStyle = C(P.dk ? [220, 225, 220] : [40, 50, 45], 0.28); ctx.lineWidth = 1.2;
      for (var h = -ch; h < cw; h += 7) { ctx.beginPath(); ctx.moveTo(h, ch); ctx.lineTo(h + ch, 0); ctx.stroke(); }
      ctx.restore();
    }
  }

  // ---- the house: floor, glazing ribs, walls, the door, the aisle, window light, night
  function drawHouse() {
    if (!geo) return;
    var W = geo.W, H = geo.H, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (house.width !== Math.round(W * dpr) || house.height !== Math.round(H * dpr)) { house.width = Math.round(W * dpr); house.height = Math.round(H * dpr); }
    var ctx = house.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var t = st ? viewT() : 2 * D.DAY + 860;
    var sun = D.sun(t), dk = dark() || root.getAttribute('data-el-theme-hold') === 'frost';
    var silent = st && !st.gateway.ok;
    var dayFloor = hex(dk ? '#1E2A22' : '#E5DCC6'), nightFloor = hex(dk ? '#0B1418' : '#1C2B30');
    var dusk = sun > 0 ? clamp(sun * 4, 0, 1) : 0;
    var floor = mix(nightFloor, dayFloor, dusk);
    if (silent) floor = grey(floor, 0.9);
    plan.setAttribute('data-night', dusk < 0.5 ? '1' : '0');
    var x0 = geo.x0, y0 = geo.y0, x1 = geo.x1, y1 = geo.y1, rr = 16;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, x1 - x0, y1 - y0, rr) : ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = css(floor); ctx.fill();
    ctx.save(); ctx.clip();
    // window light from the glazed front, as strong as the light the door-end sensors read
    if (st && st.benches.length && dusk > 0) {
      var lt = 0;
      [0, 6].forEach(function (i) { var rd = D.at(st.benches[i], t); if (rd) lt += rd.light / 2; });
      var a = clamp(lt / 6, 0, 1) * (dk ? 0.22 : 0.6) * (silent ? 0.3 : 1);
      var gl = geo.portrait ? ctx.createLinearGradient(0, y0, 0, y1) : ctx.createLinearGradient(x0, 0, x1, 0);
      gl.addColorStop(0, 'rgba(255,247,214,' + a + ')'); gl.addColorStop(0.7, 'rgba(255,247,214,0)');
      ctx.fillStyle = gl; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    // the glazing ribs of the arch roof, seen from above
    var line = dusk < 0.5 ? 'rgba(220,235,240,.10)' : dk ? 'rgba(237,232,220,.08)' : 'rgba(19,36,26,.07)';
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    if (!geo.portrait) for (var x = x0 + 22; x < x1; x += 44) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
    else for (var y = y0 + 22; y < y1; y += 44) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    // the aisle: a path of boards
    ctx.strokeStyle = dusk < 0.5 ? 'rgba(220,235,240,.16)' : dk ? 'rgba(237,232,220,.12)' : 'rgba(19,36,26,.10)';
    ctx.setLineDash([10, 8]); ctx.lineWidth = 2;
    ctx.beginPath();
    if (!geo.portrait) { ctx.moveTo(x0 + 8, geo.aisleY); ctx.lineTo(x1 - 70, geo.aisleY); } else { ctx.moveTo(geo.W / 2, y0 + 8); ctx.lineTo(geo.W / 2, y1 - 26); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    // walls and the door
    ctx.lineWidth = 3; ctx.strokeStyle = dusk < 0.5 || dk ? 'rgba(220,232,226,.42)' : 'rgba(19,36,26,.42)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, x1 - x0, y1 - y0, rr) : ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.stroke();
    var dw = 46;
    ctx.strokeStyle = css(floor); ctx.lineWidth = 5;
    ctx.beginPath();
    if (!geo.portrait) { ctx.moveTo(x0, geo.door.y - dw / 2); ctx.lineTo(x0, geo.door.y + dw / 2); } else { ctx.moveTo(geo.door.x - dw / 2, y0); ctx.lineTo(geo.door.x + dw / 2, y0); }
    ctx.stroke();
    ctx.strokeStyle = dusk < 0.5 || dk ? 'rgba(220,232,226,.42)' : 'rgba(19,36,26,.42)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
    ctx.beginPath();
    if (!geo.portrait) ctx.arc(x0, geo.door.y - dw / 2, dw, 0, Math.PI / 2); else ctx.arc(geo.door.x - dw / 2, y0, dw, 0, Math.PI / 2);
    ctx.stroke(); ctx.setLineDash([]);
  }

  function fixtureStates() {
    var on = { h1: 'on', h2: 'on', gw: 'on', r2: 'on' }, txt = { h1: 'Heater 1', h2: 'Heater 2', gw: 'Gateway', r2: 'Relay 2' };
    if (st) {
      if (st.heaterOff != null) { on.h2 = 'off'; txt.h2 = 'Heater 2 off since ' + F.hhmm(st.heaterOff); }
      if (!st.gateway.ok) { on.gw = 'silent'; txt.gw = 'Gateway silent since ' + F.hhmm(st.gateway.lastSeen); on.r2 = on.h1 = on.h2 = 'silent'; }
      else if (!st.relay2.ok) { on.r2 = 'silent'; txt.r2 = 'Relay 2 silent since ' + F.hhmm(st.relay2.lastSeen); }
    } else { on = { h1: 'silent', h2: 'silent', gw: 'silent', r2: 'silent' }; }
    $$('.fix', stage).forEach(function (n) { var k = n.getAttribute('data-k'); n.setAttribute('data-on', on[k]); setText($('span', n), txt[k]); });
  }
  function benchMode(i) {
    if (!st || !st.benches.length) return 'none';
    var f = factsAt(st.benches[i], viewT());
    if (!f.r) return 'none';
    if (f.s === 'silent') return 'silent';
    if (f.s === 'stale') return 'stale';
    return 'live';
  }
  // Draw a bench only when what it shows changed (moisture to the whole percent, temperature
  // band, lamp, mode, colour mode, bitmap scale): an idle page draws nothing.
  function paintBenches(force) {
    var t = st ? viewT() : 0, dk = dark() + ':' + (root.getAttribute('data-el-theme-hold') || '');
    benches.forEach(function (o, i) {
      var b = st && st.benches[i], r = b ? (D.at(b, t) || D.at(b, b.lastSeen || t)) : null, mode = benchMode(i);
      var key = [mode, r ? Math.round(r.moist) : '-', r ? (r.temp < 5 ? 'c' : 'w') : '', r && b.lamps ? Math.floor(((r.t % D.DAY) + D.DAY) % D.DAY / 30) : '', dk, o.k, o.cv.clientWidth, o.cv.clientHeight].join('|');
      if (!force && key === o.key) return;
      o.key = key;
      drawBench(o, b, r, mode);
    });
  }
  function labelBenches() {
    var t = st ? viewT() : 0;
    benches.forEach(function (o, i) {
      var b = st && st.benches[i];
      if (!b) { o.el.setAttribute('data-s', 'none'); setText(o.val, ''); o.el.setAttribute('aria-label', 'Bench ' + (i + 1) + ', no sensor yet'); return; }
      var f = factsAt(b, t), r = f.r || D.at(b, b.lastSeen || t);
      o.el.setAttribute('data-s', f.s);
      o.val.innerHTML = r ? Math.round(r.moist) + '<small> %</small>' : 'no data';
      o.bar.style.setProperty('--m', r ? clamp(r.moist, 0, 100).toFixed(1) : 0);
      o.bar.style.setProperty('--t', b.thr);
      var flag = '';
      if (f.s === 'dry') flag = ST_ICON.dry + 'Dry';
      else if (f.s === 'cold') flag = ST_ICON.cold + r.temp.toFixed(1) + ' °C';
      else if (f.s === 'stale' || f.s === 'silent') flag = ST_ICON.stale + (r ? F.hhmm(r.t) : 'no data');
      if (o.flag.innerHTML !== flag) o.flag.innerHTML = flag;
      var lbl = benchName(b) + '. Soil ' + (r ? Math.round(r.moist) + ' %' : 'no data') + ', water at ' + b.thr + ' %. ' + stateWord(f) + (r && f.s !== 'stale' && f.s !== 'silent' ? '. Air ' + r.temp.toFixed(1) + ' °C' : r ? '. Last reading ' + F.when(r.t, st.now) : '') + '.';
      o.el.setAttribute('aria-label', lbl);
      o.el.classList.toggle('is-dim', !matchesFilter(i));
    });
  }

  // The loading sentence and the empty card sit in the aisle, left of the gateway, on desktop; any
  // bench label still under the card is dimmed, so no word is printed over another.
  function placeNotes() {
    if (!geo) return;
    var n = $('.load-note', plan);
    if (!n) return;
    n.classList.toggle('in-aisle', !geo.portrait);
    if (geo.portrait) { n.style.left = ''; n.style.top = ''; n.style.maxWidth = ''; return; }
    var chip = $('#fix-gw'), half = chip ? chip.offsetWidth / 2 : 45, left = geo.tiles[0].x;
    n.style.left = left + 'px'; n.style.top = geo.aisleY + 'px';
    n.style.maxWidth = Math.max(240, geo.fix.gw.x - half - 14 - left) + 'px';
  }

  // ------------------------------------------------------------------ 3. plan, drill, lens
  var detail = $('#detail'), lens = $('#lens');
  function stageTransform(gx, gy, g) { stage.style.transform = g === 1 && !gx && !gy ? '' : 'translate(' + gx + 'px,' + gy + 'px) scale(' + g + ')'; }
  function tileTransform(i, R, G) {
    // Put tile i on screen rect R, through the stage's transform G = {x, y, g}.
    var t = geo.tiles[i], S = R.w / t.w, s = S / G.g;
    var tx = (R.x - G.x) / G.g - t.x, ty = (R.y - G.y) / G.g - t.y;
    benches[i].el.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
  }
  function applyMode() {
    if (!geo) return;
    var W = geo.W, H = geo.H;
    plan.classList.toggle('is-focus', ui.mode === 'focus');
    plan.classList.toggle('is-lens', ui.mode === 'lens');
    if (ui.mode !== 'lens') benches.forEach(function (o) { o.el.tabIndex = 0; });
    benches.forEach(function (o, i) { o.el.classList.toggle('is-open', ui.mode === 'focus' && i === ui.open); });
    if (ui.mode === 'plan') {
      stageTransform(0, 0, 1);
      benches.forEach(function (o) { o.el.style.transform = ''; });
      detail.hidden = true;
      setBitmapScale(-1, 1);
      return;
    }
    if (ui.mode === 'focus') {
      var pad = geo.portrait ? 10 : 18, t = geo.tiles[ui.open];
      var big, G, det;
      if (!geo.portrait) {
        var bh = H * 0.52, S = Math.min(bh / t.h, (W * 0.36) / t.w);
        big = { x: pad, y: pad, w: t.w * S, h: t.h * S };
        var g = Math.min((W - big.w - 3 * pad) / W, (big.h + 6) / H);
        G = { x: W - pad - g * W, y: pad - geo.y0 * g, g: g };
        det = { x: pad, y: big.y + big.h + 12, w: W - 2 * pad, h: H - big.y - big.h - 12 - pad };
      } else {
        var S2 = (W * 0.56) / t.w;
        big = { x: pad, y: pad, w: t.w * S2, h: t.h * S2 };
        var g2 = Math.min((W - big.w - 3 * pad) / W, (H * 0.36) / H);
        G = { x: W - pad - g2 * W, y: pad, g: g2 };
        var top = Math.max(big.y + big.h, G.y + g2 * H) + 12;
        det = { x: pad, y: top, w: W - 2 * pad, h: H - top - pad };
      }
      stageTransform(G.x, G.y, G.g);
      benches.forEach(function (o, i) { if (i !== ui.open) o.el.style.transform = ''; });
      tileTransform(ui.open, big, G);
      detail.style.left = det.x + 'px'; detail.style.top = det.y + 'px';
      detail.style.width = det.w + 'px'; detail.style.height = det.h + 'px';
      detail.hidden = false;
      setBitmapScale(ui.open, big.w / t.w);
      renderDetail();
      return;
    }
    if (ui.mode === 'lens') {
      stageTransform(0, 0, 1);
      detail.hidden = true;
      var order = tableOrder();
      // on a wide plan a band above the strips is kept for the "Looking back" note
      var lp = geo.portrait ? 8 : 18, tp = geo.portrait ? lp : 50, axis = 22, rowH = (H - tp - lp - axis) / 12;
      var ih = rowH - 4, iw = ih * (geo.tw / geo.th);
      order.forEach(function (i, rowIx) {
        tileTransform(i, { x: lp, y: tp + rowIx * rowH + 2, w: iw, h: ih }, { x: 0, y: 0, g: 1 });
      });
      setBitmapScale(-1, 1);
      renderLens(order, { lp: lp, tp: tp, rowH: rowH, iw: iw, axis: axis });
      benches.forEach(function (o) { o.el.tabIndex = -1; });
    }
  }
  function setBitmapScale(open, S) {
    benches.forEach(function (o, i) {
      var k = i === open ? Math.min(Math.ceil(S * 2) / 2, 4) : 1;
      if (o.k !== k) { o.k = k; o.key = ''; }
    });
    paintBenches(false);
  }

  function openBench(i, from) {
    if (!st || !st.benches[i]) return;
    endArrival();
    if (ui.mode !== 'focus') ui.openedFrom = from || doc.activeElement;
    ui.open = i; ui.mode = 'focus'; ui.hover = -1;
    applyMode(); syncTable(); syncUrl(); renderTimebar();
    if (from === 'key') benches[i].el.focus({ preventScroll: true });
  }
  function closeBench() {
    if (ui.mode !== 'focus') return;
    var i = ui.open;
    ui.mode = lensWanted ? 'lens' : 'plan'; ui.open = -1;
    applyMode(); syncTable(); syncUrl(); renderTimebar();
    var back = ui.openedFrom;
    ui.openedFrom = null;
    if (back && back.isConnected && back !== doc.body && !back.hidden) {
      // back to where the bench was opened from: a table row comes back into view, centred
      if (back.tagName === 'TR') { back.scrollIntoView({ block: 'center', behavior: 'auto' }); back.focus({ preventScroll: true }); }
      else back.focus({ preventScroll: false });
    }
    else if (benches[i]) benches[i].el.focus({ preventScroll: true });
  }
  var lensWanted = params.get('lens') === '48h';
  function toggleLens(on, byKey) {
    if (!st || !st.benches.length) return;
    endArrival();
    var fr = doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('.l-row');
    lensWanted = on == null ? !lensWanted : on;
    if (ui.mode === 'focus') { ui.open = -1; }
    ui.mode = lensWanted ? 'lens' : 'plan';
    $('#b-lens').setAttribute('aria-pressed', String(lensWanted));
    applyMode(); syncTable(); syncUrl(); renderTimebar();
    if (lensWanted && byKey && LP) { var first = $('.l-row', LP.rows); if (first) first.focus({ preventScroll: true }); }
    if (!lensWanted && fr) { var bi = +fr.getAttribute('data-ix'); if (benches[bi]) benches[bi].el.focus({ preventScroll: true }); }
  }

  // ---- the open bench: its 48 hours, its line, its waterings; the line is a handle
  function chartSvg(b, w, h, opts) {
    var t0 = st.now - WINDOW, X = function (t) { return (t - t0) / WINDOW * w; }, Y = function (v) { return h - clamp(v, 0, 100) / 100 * h; };
    var s = '', i, t;
    for (t = t0; t < st.now; t += STEP) {
      if (D.isNight(t)) { var t1 = t; while (t1 < st.now && D.isNight(t1)) t1 += STEP; s += '<rect class="c-night" x="' + X(t).toFixed(1) + '" y="0" width="' + (X(t1) - X(t)).toFixed(1) + '" height="' + h + '"/>'; t = t1; }
    }
    if (opts.grid) [0, 50, 100].forEach(function (v) { s += '<line class="c-grid" x1="0" x2="' + w + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="c-tick" x="-6" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>'; });
    if (!b.t.length) return s;
    var pts = b.t.map(function (tt, k) { return X(tt).toFixed(1) + ',' + Y(b.moist[k]).toFixed(1); });
    s += '<path class="c-area" d="M' + X(b.t[0]).toFixed(1) + ',' + h + 'L' + pts.join('L') + 'L' + X(b.t[b.t.length - 1]).toFixed(1) + ',' + h + 'Z"/>';
    // the part under the line, filled in the warning colour
    var under = '', on = false;
    for (i = 0; i < b.t.length; i++) {
      var below = b.moist[i] < b.thr;
      if (below && !on) { under += 'M' + X(b.t[i]).toFixed(1) + ',' + Y(b.thr).toFixed(1); on = true; }
      if (below) under += 'L' + X(b.t[i]).toFixed(1) + ',' + Y(b.moist[i]).toFixed(1);
      if ((!below || i === b.t.length - 1) && on) { under += 'L' + X(b.t[below ? i : i - 1]).toFixed(1) + ',' + Y(b.thr).toFixed(1) + 'Z'; on = false; }
    }
    if (under) s += '<path class="c-under" d="' + under + '"/>';
    s += '<path class="c-line" d="M' + pts.join('L') + '"/>';
    var last = b.t[b.t.length - 1];
    if (last < st.now - STEP) s += '<rect class="c-gap" x="' + X(last).toFixed(1) + '" y="0" width="' + (X(st.now) - X(last)).toFixed(1) + '" height="' + h + '"/>';
    st.waterings.forEach(function (wv) {
      if (wv.ix !== b.ix || wv.t < t0) return;
      var x = X(wv.t);
      s += '<path class="c-drop' + (wv.by === 'hand' ? ' hand' : '') + '" d="M' + x.toFixed(1) + ',' + (opts.dropY - 7) + 'c2.6,3.6 4,5.4 4,7a4,4 0 0 1 -8,0c0,-1.6 1.4,-3.4 4,-7z"><title>' + F.when(wv.t, st.now) + ': ' + wv.litres + ' l, ' + (wv.by === 'hand' ? 'by hand' + (wv.who ? ' (' + wv.who + ')' : '') : 'timer') + '</title></path>';
    });
    st.skipped.forEach(function (sk) {
      if (sk.ix !== b.ix || sk.t < t0) return;
      var x = X(sk.t);
      s += '<path class="c-skip" d="M' + (x - 4) + ',' + (opts.dropY - 8) + 'l8,8M' + (x + 4) + ',' + (opts.dropY - 8) + 'l-8,8"><title>' + F.when(sk.t, st.now) + ': timer, ' + sk.why + '</title></path>';
    });
    if (opts.thr) {
      var yT = Y(b.thr).toFixed(1);
      s += '<g class="thr-slider" tabindex="0" role="slider" aria-label="Water at line of bench ' + b.no + '" aria-valuemin="5" aria-valuemax="90" aria-valuenow="' + b.thr + '" aria-valuetext="' + b.thr + ' %">' +
        '<line class="c-thr" x1="0" x2="' + w + '" y1="' + yT + '" y2="' + yT + '"/>' +
        '<line class="c-thr-hit" x1="0" x2="' + w + '" y1="' + yT + '" y2="' + yT + '"/>' +
        '<rect class="c-handle" x="' + (w - 54) + '" y="' + (yT - 10) + '" width="54" height="20" rx="5"/>' +
        '<text x="' + (w - 27) + '" y="' + (+yT + 4) + '" text-anchor="middle" font-size="12" font-weight="800" fill="var(--el-bg)">' + b.thr + ' %</text></g>';
    } else {
      s += '<line class="c-thr" x1="0" x2="' + w + '" y1="' + Y(b.thr).toFixed(1) + '" y2="' + Y(b.thr).toFixed(1) + '"/>';
    }
    if (ui.head != null && opts.now !== false) s += '<line class="c-now" x1="' + X(ui.head).toFixed(1) + '" x2="' + X(ui.head).toFixed(1) + '" y1="0" y2="' + h + '" stroke-dasharray="3 3"/>';
    return s;
  }
  var DEFS = '<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="transparent"/><line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" stroke-width="1.4" opacity=".35"/></pattern></defs>';

  function underStats(b) {
    var n = 0, mins = 0, on = false;
    for (var i = 0; i < b.t.length; i++) { var below = b.moist[i] < b.thr; if (below) { mins += STEP; if (!on) n++; } on = below; }
    return { n: n, mins: mins };
  }
  function renderDetail() {
    if (ui.mode !== 'focus' || ui.open < 0 || ui.dragThr >= 0) return;
    var b = st.benches[ui.open], f = facts[ui.open], r = f.r || D.at(b, b.lastSeen);
    var lastW = st.waterings.filter(function (w) { return w.ix === b.ix; }).pop();
    var skipped = st.skipped.filter(function (s) { return s.ix === b.ix; }).pop();
    var u = underStats(b);
    var side = (b.col === 0 ? 'by the door' : b.col === 5 ? 'by the back wall' : 'mid-house') + ', ' + (b.row === 0 ? 'north row' : 'south row');
    var rate = b.t.length > 6 ? (b.moist[b.moist.length - 7] - b.moist[b.moist.length - 1]) : 0;
    var justWatered = lastW && st.now - lastW.t <= 60;
    var due = f.due == null ? 'no data' : f.due < 0 ? 'under the line since ' + F.when(st.now + f.due, st.now) : f.due === Infinity ? 'over 3 d' : 'in ' + F.dur(f.due);
    var canWater = f.s !== 'stale' && f.s !== 'silent';
    var html =
      '<div class="d-head"><h3 class="d-title">Bench ' + b.no + ' <small>' + b.long + ', ' + side + '</small></h3>' +
      '<div class="d-acts">' +
      (canWater ? '<button type="button" class="abtn primary" data-act="water">Log a watering <kbd>W</kbd></button>' : '') +
      '<button type="button" class="abtn" data-act="prev" aria-label="Previous bench">&#8592; <kbd>K</kbd></button>' +
      '<button type="button" class="abtn" data-act="next" aria-label="Next bench">&#8594; <kbd>J</kbd></button>' +
      '<button type="button" class="abtn" data-act="close">Back <kbd>Esc</kbd></button></div></div>' +
      (ui.head != null ? pastFacts(b, r) : '<p class="d-facts">' +
      '<span>Soil <b>' + (r ? Math.round(r.moist) + ' %' : 'no data') + '</b>' + (r ? ' at ' + F.hhmm(r.t) : '') + '</span>' +
      '<span>Water at <b>' + b.thr + ' %</b>, ' + due + '</span>' +
      (justWatered ? '<span>Watered <b>' + F.dur(st.now - lastW.t) + ' ago</b></span>' : '<span>Drying <b>' + Math.max(0, rate).toFixed(1) + ' %</b> in the last hour</span>') +
      '<span>Last watered <b>' + (lastW ? F.when(lastW.t, st.now) : 'over 2 d ago') + '</b>' + (lastW ? ', ' + (lastW.by === 'hand' ? 'by hand' : 'timer') + ', ' + lastW.litres + ' l' : '') + '</span>' +
      (b.timers.length ? '<span>Next timer <b>' + (f.timer ? F.when(f.timer, st.now) : 'none') + '</b>' + (skipped && st.valveFault && st.valveFault.bench === b.ix ? ', <b class="v-cold">valve fault</b>' : '') + '</span>' : '<span>No timer: watered by hand</span>') +
      '<span>Air <b class="' + (r && r.temp < 5 ? 'v-cold' : '') + '">' + (r ? r.temp.toFixed(1) + ' °C' : 'no data') + '</b></span>' +
      '<span>Light <b>' + (r ? F.klx(r.light) : 'no data') + '</b></span></p>') +
      '<div class="d-chart" id="d-chart"></div>' +
      '<p class="d-legend"><span><i class="lg-moist"></i>soil, %</span><span><i class="lg-thr"></i>water at (drag, or arrows)</span><span><i class="lg-under"></i>under the line: <b id="d-under">' + (u.n ? u.n + (u.n === 1 ? ' time, ' : ' times, ') + F.dur(u.mins) : 'never') + '</b> in 48 h</span><span>drops: waterings, pink by hand, cross: timer that did not open</span></p>';
    var ae = doc.activeElement, keep = ae && detail.contains(ae) ? (ae.getAttribute('data-act') || (ae.classList.contains('thr-slider') ? 'thr' : '')) : '';
    detail.innerHTML = html;
    drawDetailChart();
    if (keep) { var n = keep === 'thr' ? $('.thr-slider', detail) : $('[data-act="' + keep + '"]', detail); if (n) n.focus({ preventScroll: true }); }
  }
  // Looking back with a bench open: every fact is the fact at the head's time, said so, and the
  // present is one muted line at the end, so the drawing, its label and the facts tell one time.
  function pastFacts(b, rNow) {
    var t = viewT(), r = D.at(b, t), k = r ? b.t.indexOf(r.t) : -1;
    var rate = k > 5 ? b.moist[k - 6] - b.moist[k] : null;
    var lw = st.waterings.filter(function (w) { return w.ix === b.ix && w.t <= t; }).pop();
    return '<p class="d-facts is-past">' +
      '<span class="d-when">At <b>' + F.when(t, st.now) + '</b></span>' +
      '<span>Soil <b>' + (r ? Math.round(r.moist) + ' %' : 'no reading') + '</b>' + (r ? ', ' + (r.moist < b.thr ? '<b class="v-dry">under</b>' : 'above') + ' its ' + b.thr + ' % line' : '') + '</span>' +
      (rate != null ? '<span>' + (rate >= 0 ? 'Drying <b>' + rate.toFixed(1) + ' %</b>' : 'Rising <b>' + (-rate).toFixed(1) + ' %</b>') + ' in the hour before</span>' : '') +
      '<span>Last watered <b>' + (lw ? F.when(lw.t, st.now) : 'over 2 d before') + '</b>' + (lw ? ', ' + (lw.by === 'hand' ? 'by hand' : 'timer') : '') + '</span>' +
      '<span>Air <b class="' + (r && r.temp < 5 ? 'v-cold' : '') + '">' + (r ? r.temp.toFixed(1) + ' °C' : 'no reading') + '</b></span>' +
      '<span>Light <b>' + (r ? F.klx(r.light) : 'no reading') + '</b></span>' +
      '<span class="d-nowfact">Now: soil ' + (rNow ? Math.round(rNow.moist) + ' % at ' + F.hhmm(rNow.t) : 'no data') + '</span></p>';
  }
  function drawDetailChart() {
    var box = $('#d-chart', detail);
    if (!box || ui.dragThr >= 0) return;
    var b = st.benches[ui.open], w = box.clientWidth - 26, h = box.clientHeight - 20;
    if (w < 40 || h < 30) return;
    box.innerHTML = '<svg viewBox="-26 -6 ' + (w + 26) + ' ' + (h + 22) + '" role="img" aria-label="Soil moisture of bench ' + b.no + ' over the last 48 hours, against its water-at line of ' + b.thr + ' %">' + DEFS +
      chartSvg(b, w, h, { grid: true, thr: true, dropY: 10 }) + ticksSvg(w, h) + '</svg>';
    var u = underStats(b), uel = $('#d-under', detail);
    if (uel) uel.textContent = u.n ? u.n + (u.n === 1 ? ' time, ' : ' times, ') + F.dur(u.mins) : 'never';
    bindThreshold(box, b, h);
  }
  function ticksSvg(w, h) {
    var s = '', t0 = st.now - WINDOW, every = w < 520 ? 720 : 360;
    for (var t = Math.ceil(t0 / every) * every; t <= st.now; t += every) {
      var x = (t - t0) / WINDOW * w, lab = (t % D.DAY === 0) ? F.dayName(t) : F.hhmm(t);
      var an = x < 22 ? 'start' : x > w - 22 ? 'end' : 'middle';   // the edge labels stay inside
      s += '<text class="c-tick" x="' + x.toFixed(1) + '" y="' + (h + 15) + '" text-anchor="' + an + '">' + lab + '</text>';
    }
    return s;
  }
  // The water-at line is a handle. While it is held only the line, its tag and its slider value
  // move; everything else waits for the release (see bindThreshold).
  function bindThreshold(box, b, h) {
    var g = $('.thr-slider', box);
    if (!g) return;
    // While the line is held only the line and its tag move: nothing above, beside or under the
    // chart is redrawn (the packet waits, see the tick), so the chart can not move under the hand.
    // The value is also read from the distance travelled since the press, on a scale taken at the
    // press, so even a page that moves for another reason can not change it. Release commits;
    // Escape, a cancelled touch or a lost capture put the line back where it was.
    var before = null, pid = null, y0 = 0, pxPerPt = 1;
    function place(v) {
      var yT = h - v / 100 * h;
      $$('line', g).forEach(function (l) { l.setAttribute('y1', yT.toFixed(1)); l.setAttribute('y2', yT.toFixed(1)); });
      $('rect', g).setAttribute('y', (yT - 10).toFixed(1));
      var tx = $('text', g); tx.setAttribute('y', (yT + 4).toFixed(1)); tx.textContent = v + ' %';
      g.setAttribute('aria-valuenow', String(v)); g.setAttribute('aria-valuetext', v + ' %');
    }
    function set(v) {
      if (v === b.thr) return;
      b.thr = v; derive(); renderFast();
      drawDetailChart();
      var ng = $('.thr-slider', box);
      if (ng && doc.activeElement !== ng && g === doc.activeElement) ng.focus();
    }
    function end(ev, keep) {
      if (pid == null || (ev && ev.pointerId != null && ev.pointerId !== pid)) return;
      var p = pid;
      pid = null; ui.dragThr = -1;
      try { if (g.hasPointerCapture(p)) g.releasePointerCapture(p); } catch (e) { /* already released */ }
      g.classList.remove('is-held');
      if (!keep) b.thr = before;
      renderAll(true);                           // everything at the chosen (or restored) line, once
      var ng = $('.thr-slider', detail); if (ng && doc.activeElement !== ng) ng.focus({ preventScroll: true });
      if (keep && b.thr !== before) commitThr(b, before);
      else if (!keep && ev && ev.type !== 'lostpointercapture') toast('Bench ' + b.no + ': the line stays at ' + before + ' %.', true);
    }
    g.addEventListener('pointerdown', function (ev) {
      if (ev.button > 0) return;
      ev.preventDefault();
      var svg = g.ownerSVGElement, rc = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      if (!rc.height || !vb.height) return;
      before = b.thr; pid = ev.pointerId; ui.dragThr = b.ix;
      y0 = ev.clientY; pxPerPt = rc.height / vb.height * h / 100;
      try { g.setPointerCapture(pid); } catch (e) { /* old engines: the moves still reach g while over it */ }
      g.classList.add('is-held');
      g.focus({ preventScroll: true });
    });
    g.addEventListener('pointermove', function (ev) {
      if (pid == null || ev.pointerId !== pid) return;
      var v = Math.round(clamp(before - (ev.clientY - y0) / pxPerPt, 5, 90));
      if (v === b.thr) return;
      b.thr = v; place(v);
    });
    g.addEventListener('pointerup', function (ev) { end(ev, true); });
    g.addEventListener('pointercancel', function (ev) { end(ev, false); });
    g.addEventListener('lostpointercapture', function (ev) { end(ev, false); });
    g.addEventListener('keydown', function (ev) {
      if (pid != null) {                         // held: Escape puts it back, no other key acts
        ev.preventDefault(); ev.stopPropagation();
        if (ev.key === 'Escape') end({ type: 'keydown' }, false);
        return;
      }
      if (ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault(); ev.stopPropagation();
        var was0 = b.thr; set(ev.key === 'Home' ? 5 : 90); if (b.thr !== was0) commitThr(b, was0);
        var hg = $('.thr-slider', box); if (hg) hg.focus();
        return;
      }
      var d = ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowDown' ? -1 : ev.key === 'PageUp' ? 5 : ev.key === 'PageDown' ? -5 : 0;
      if (!d) return;
      ev.preventDefault(); ev.stopPropagation();
      var was = ui.undo && ui.undo.kind === 'thr' && ui.undo.ix === b.ix && Date.now() - ui.undo.at < 4000 ? ui.undo.before : b.thr;
      set(clamp(b.thr + d, 5, 90));
      commitThr(b, was);
      var ng = $('.thr-slider', box); if (ng) ng.focus();
    });
  }
  function commitThr(b, before) {
    ui.undo = { kind: 'thr', ix: b.ix, before: before, at: Date.now() };
    toast('Bench ' + b.no + ': water-at line moved from ' + before + '\u00a0% to ' + b.thr + '\u00a0%.');
  }

  // ---- the lens: the same marks, re-projected as 48 hours a bench
  // Each strip is a button: hover reads the bench at the hour under the pointer, a click or Enter
  // opens it, up and down move between strips, left and right move the one time head that runs
  // through all twelve strips (the same head as the time bar). The strips are patched in place, so
  // the focused strip keeps its element across a packet.
  var LP = null, LG = null;
  function lensParts() {
    if (LP) return LP;
    lens.innerHTML = '<div class="l-art"></div>' +
      '<div class="l-rows" role="group" aria-label="48 hours a bench. Up and down: another bench. Left and right: one hour back or on. Enter: open the bench."></div>' +
      '<div class="l-head" aria-hidden="true"></div><div class="l-hover" aria-hidden="true" hidden></div><p class="l-read" aria-hidden="true" hidden></p>';
    LP = { art: $('.l-art', lens), rows: $('.l-rows', lens), head: $('.l-head', lens), hover: $('.l-hover', lens), read: $('.l-read', lens) };
    var hoverIx = -1;
    function rowOf(ev) { var n = ev.target.closest && ev.target.closest('.l-row'); return n ? +n.getAttribute('data-ix') : -1; }
    function timeAt(clientX) {
      var pr = plan.getBoundingClientRect(), x = clientX - pr.left;
      if (!LG || x < LG.sx || x > LG.sx + LG.sw) return null;
      return Math.round((st.now - WINDOW + (x - LG.sx) / LG.sw * WINDOW) / STEP) * STEP;
    }
    LP.rows.addEventListener('pointermove', function (ev) {
      var i = rowOf(ev), t = timeAt(ev.clientX);
      if (i !== hoverIx) { hoverIx = i; ui.hover = i; renderTimebar(); }
      if (i < 0 || t == null) { LP.hover.hidden = true; lensRead(-1); return; }
      LP.hover.hidden = false;
      LP.hover.style.transform = 'translateX(' + lensX(t).toFixed(1) + 'px)';
      lensRead(i, t);
    });
    LP.rows.addEventListener('pointerleave', function () {
      hoverIx = -1; LP.hover.hidden = true; lensRead(-1);
      if (ui.hover >= 0) { ui.hover = -1; renderTimebar(); }
      var f = doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('.l-row');
      if (f) lensRead(+f.getAttribute('data-ix'), viewT());
    });
    LP.rows.addEventListener('click', function (ev) {
      var n = ev.target.closest('.l-row'); if (!n) return;
      LP.hover.hidden = true; lensRead(-1);
      var ix = +n.getAttribute('data-ix');
      openBench(ix, n);
      if (benches[ix]) benches[ix].el.focus({ preventScroll: true });   // the strip leaves with the lens; focus goes to its bench
    });
    LP.rows.addEventListener('keydown', function (ev) {
      var n = ev.target.closest('.l-row'); if (!n) return;
      var rows = $$('.l-row', LP.rows), k = rows.indexOf(n);
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault(); ev.stopPropagation();
        var m = rows[clamp(k + (ev.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1)];
        if (m) m.focus();
        return;
      }
      var d = { ArrowLeft: -60, ArrowRight: 60 }[ev.key];
      if (d && ev.shiftKey) d = d / 6;
      if (ev.key === 'Home') { ev.preventDefault(); setHead(st.now - WINDOW); }
      else if (ev.key === 'End') { ev.preventDefault(); setHead(st.now); }
      else if (d) { ev.preventDefault(); ev.stopPropagation(); setHead(viewT() + d); }
      else return;
      lensRead(+n.getAttribute('data-ix'), viewT());
    });
    LP.rows.addEventListener('focusin', function (ev) {
      var n = ev.target.closest('.l-row'); if (!n) return;
      var i = +n.getAttribute('data-ix');
      lensRead(i, viewT());
      if (ui.hover !== i) { ui.hover = i; renderTimebar(); }
    });
    LP.rows.addEventListener('focusout', function () { lensRead(-1); if (ui.hover >= 0 && hoverIx < 0) { ui.hover = -1; renderTimebar(); } });
    return LP;
  }
  function lensX(t) { return LG.sx + (t - (st.now - WINDOW)) / WINDOW * LG.sw; }
  // The reading of bench i at time t, printed beside the head (or the hover line) on its strip.
  function lensRead(i, t) {
    if (!LP) return;
    if (i < 0 || !LG || ui.mode !== 'lens') { LP.read.hidden = true; return; }
    var b = st.benches[i], r = D.at(b, t), k = LG.order.indexOf(i);
    var when = t >= st.now ? 'now' : F.when(t, st.now);
    LP.read.innerHTML = '<b>Bench ' + b.no + ', ' + when + '</b> ' + (r && t - r.t <= STEP ? 'soil ' + Math.round(r.moist) + ' %' + (r.moist < b.thr ? ', under its ' : ', line ') + b.thr + ' %, air ' + r.temp.toFixed(1) + ' °C' : 'no reading then');
    LP.read.hidden = false;
    var x = lensX(t), rw = LP.read.offsetWidth, y = LG.top0 + k * LG.rowH;
    var left = x + 10 + rw > geo.W - 4 ? x - 10 - rw : x + 10;
    LP.read.style.transform = 'translate(' + Math.max(4, left).toFixed(0) + 'px,' + (y + (k > 9 ? -LG.rowH * 0.2 : LG.rowH * 0.15)).toFixed(0) + 'px)';
  }
  function renderLens(order, L) {
    if (!order) { applyMode(); return; }
    var P = lensParts();
    var W = geo.W, H = geo.H, por = geo.portrait, t = viewT();
    var labX = L.lp + L.iw + (por ? 8 : 10), labW = por ? W - labX - L.lp : 190;
    var sx = por ? labX : labX + labW, sw = W - sx - L.lp, top = por ? 17 : 4, sh = L.rowH - (por ? 20 : 8);
    LG = { order: order, sx: sx, sw: sw, rowH: L.rowH, top0: L.tp, lp: L.lp, axis: L.axis };
    var s = '<svg class="l-clip" width="' + sw + '" height="' + (H - L.tp) + '" viewBox="0 0 ' + sw + ' ' + (H - L.tp) + '">' + DEFS;
    order.forEach(function (i, k) {
      var fo = factsAt(st.benches[i], t), oldRow = fo.s === 'stale' || fo.s === 'silent';
      s += '<g' + (oldRow ? ' class="l-old"' : '') + ' transform="translate(0,' + (k * L.rowH + top) + ')">' + chartSvg(st.benches[i], sw, sh, { grid: false, thr: false, dropY: 8, now: false }) + '</g>';
    });
    s += ticksSvg(sw, H - L.tp - L.lp - L.axis + 4) + '</svg>';
    if (P.art.getAttribute('data-src') !== s) { P.art.innerHTML = s; P.art.setAttribute('data-src', s); }
    var svg = $('svg', P.art);
    svg.style.left = sx + 'px'; svg.style.top = L.tp + 'px';
    var html = order.map(function (i) {
      var b = st.benches[i], f = factsAt(b, t), r = f.r || D.at(b, b.lastSeen);
      var old = f.s === 'stale' || f.s === 'silent';
      var v = r ? (old ? 'last ' + F.hhmm(r.t) + ': ' : '') + Math.round(r.moist) + ' %' : 'no data';
      var lbl = benchName(b) + '. ' + (t >= st.now ? 'Now' : F.when(t, st.now)) + ': soil ' + v + ', water at ' + b.thr + ' %. ' + stateWord(f) + '. Enter opens the bench.';
      return '<button type="button" class="l-row" data-key="lb' + i + '" data-ix="' + i + '" data-s="' + f.s + '" aria-label="' + lbl + '">' +
        '<span class="l-lab"><b>' + b.no + '</b><span>' + b.name + '</span><em>' + v + '</em></span></button>';
    }).join('');
    patchHtml(P.rows, html);
    $$('.l-row', P.rows).forEach(function (n, k) {
      n.style.left = labX + 'px'; n.style.top = (L.tp + k * L.rowH) + 'px';
      n.style.width = (W - labX - L.lp + 4) + 'px'; n.style.height = L.rowH + 'px';
      var lab = n.firstChild;
      lab.style.width = (por ? labW : labW - 8) + 'px'; lab.style.height = (por ? 16 : L.rowH) + 'px';
    });
    P.rows.classList.toggle('is-portrait', por);
    // the one time head through all twelve strips
    P.head.style.transform = 'translateX(' + lensX(t).toFixed(1) + 'px)';
    P.head.style.top = L.tp + 'px'; P.head.style.height = (12 * L.rowH) + 'px';
    P.hover.style.top = L.tp + 'px'; P.hover.style.height = (12 * L.rowH) + 'px';
    P.head.classList.toggle('is-past', ui.head != null);
    var fe = doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('.l-row');
    if (fe && P.hover.hidden) lensRead(+fe.getAttribute('data-ix'), t);
  }
  function lensHead() { applyMode(); }

  // ------------------------------------------------------------------ 4. the time bar (the hand)
  var tbar = $('#timebar'), tsvg = $('#tsvg'), head = $('#head'), headRead = $('#head-read');
  function tX(t) { return (t - (st.now - WINDOW)) / WINDOW * tbar.clientWidth; }
  // The ribbon: 48 hours of the house in 72 px. Daylight as a hill, night as bands, the coldest
  // bench's air on its own 48 h scale with the 5 °C frost line and two labelled ticks, the soil of
  // the bench under the hand (hovered or open) with its line, and a dot for each watering.
  var TB_H = 72;
  function renderTimebar() {
    tbar.classList.toggle('is-empty', !st || !st.benches.length);
    var lg = $('#t-legend-pick');
    if (!st || !st.benches.length) { tsvg.innerHTML = ''; head.hidden = true; headRead.textContent = ''; $('#tticks').innerHTML = '<span class="t-none">No readings to scrub through yet.</span>'; return; }
    head.hidden = false;
    var w = tbar.clientWidth, h = TB_H - 4, t0 = st.now - WINDOW, s = DEFS.replace('hatch', 'thatch');
    tsvg.setAttribute('viewBox', '0 0 ' + w + ' ' + TB_H);
    var sunPts = [];
    for (var t = t0; t <= st.now; t += STEP) sunPts.push(tX(t).toFixed(1) + ',' + (h - D.sun(t) * D.cloud(t) * h * 0.55).toFixed(1));
    for (t = t0; t < st.now; t += STEP) {
      if (D.isNight(t)) { var t1 = t; while (t1 < st.now && D.isNight(t1)) t1 += STEP; s += '<rect class="t-night" x="' + tX(t).toFixed(1) + '" y="0" width="' + (tX(t1) - tX(t)).toFixed(1) + '" height="' + h + '"/>'; t = t1; }
    }
    s += '<path class="t-sun" d="M0,' + h + 'L' + sunPts.join('L') + 'L' + w + ',' + h + 'Z"/>';
    // the coldest bench at each reading, on its own 48 h range (never narrower than 4 to 16 °C)
    var n = Math.max.apply(null, st.benches.map(function (b) { return b.t.length; })), cold = [], vals = [];
    var ref = st.benches.reduce(function (a, b) { return b.t.length > a.t.length ? b : a; });
    for (var k = 0; k < n; k++) {
      var tt = ref.t[k], mn = Infinity;
      if (tt == null || tt < t0) continue;
      st.benches.forEach(function (b) { var r = D.at(b, tt); if (r && r.t === tt && r.temp < mn) mn = r.temp; });
      if (mn < Infinity) { vals.push(mn); cold.push([tt, mn]); }
    }
    var lo = Math.min(4, Math.floor(Math.min.apply(null, vals.concat([99]))) - 1), hi = Math.max(16, Math.ceil(Math.max.apply(null, vals.concat([-99]))) + 1);
    var TY = function (v) { return 4 + (h - 8) * (1 - (clamp(v, lo, hi) - lo) / (hi - lo)); };
    s += '<line class="t-grid" x1="0" x2="' + w + '" y1="' + TY(15).toFixed(1) + '" y2="' + TY(15).toFixed(1) + '"/>';
    s += '<line class="t-frost" x1="0" x2="' + w + '" y1="' + TY(5).toFixed(1) + '" y2="' + TY(5).toFixed(1) + '"/>';
    if (cold.length) s += '<path class="t-temp" d="M' + cold.map(function (c) { return tX(c[0]).toFixed(1) + ',' + TY(c[1]).toFixed(1); }).join('L') + '"/>';
    // the bench under the hand: its soil (0 to 100 %) and its line; no hand, no soil line
    var pick = ui.hover >= 0 ? ui.hover : ui.open >= 0 ? ui.open : -1, soilLab = '';
    if (pick >= 0) {
      var b = st.benches[pick], MY = function (v) { return 2 + (h - 4) * (1 - clamp(v, 0, 100) / 100); };
      s += '<line class="t-thr" x1="0" x2="' + w + '" y1="' + MY(b.thr).toFixed(1) + '" y2="' + MY(b.thr).toFixed(1) + '"/>';
      var pts = [];
      b.t.forEach(function (tt2, k2) { if (tt2 >= t0) pts.push(tX(tt2).toFixed(1) + ',' + MY(b.moist[k2]).toFixed(1)); });
      // the hours under its line, shaded in the warning colour as on the bench's own chart
      var under = '', on = false, yT = MY(b.thr).toFixed(1);
      b.t.forEach(function (tt2, k2) {
        if (tt2 < t0) return;
        var below = b.moist[k2] < b.thr, x2 = tX(tt2).toFixed(1);
        if (below && !on) { under += 'M' + x2 + ',' + yT; on = true; }
        if (below) under += 'L' + x2 + ',' + MY(b.moist[k2]).toFixed(1);
        if (!below && on) { under += 'L' + x2 + ',' + yT + 'Z'; on = false; }
      });
      if (on) under += 'L' + tX(b.t[b.t.length - 1]).toFixed(1) + ',' + yT + 'Z';
      if (under) s += '<path class="t-under" d="' + under + '"/>';
      if (pts.length) s += '<path class="t-moist" d="M' + pts.join('L') + '"/>';
      var last = b.t[b.t.length - 1];
      if (last != null && last < st.now - STEP) s += '<rect class="t-gap" x="' + tX(Math.max(last, t0)).toFixed(1) + '" y="0" width="' + (tX(st.now) - tX(Math.max(last, t0))).toFixed(1) + '" height="' + h + '"/>';
      // the soil scale: its own line, named on the right end (0 % at the base, 100 % at the top)
      var yl = MY(b.thr), ly = yl < 14 ? yl + 11 : yl - 3;
      soilLab = '<text class="t-lab t-lab-soil" x="' + (w - 4) + '" y="' + ly.toFixed(1) + '" text-anchor="end">soil, water at ' + b.thr + ' %</text>';
    }
    s += '<line class="t-base" x1="0" x2="' + w + '" y1="' + h + '" y2="' + h + '"/>';
    st.waterings.forEach(function (wv) { if (wv.t >= t0) s += '<circle class="t-drop' + (wv.by === 'hand' ? ' hand' : '') + '" cx="' + tX(wv.t).toFixed(1) + '" cy="' + (h + 2.5) + '" r="2.2"/>'; });
    // the scale, written on the ribbon itself
    s += '<text class="t-lab" x="4" y="' + (TY(15) - 3).toFixed(1) + '">15 °C</text><text class="t-lab t-lab-frost" x="4" y="' + (TY(5) - 3).toFixed(1) + '">5 °C</text>' + soilLab;
    tsvg.innerHTML = s;
    if (lg) { lg.hidden = pick < 0; if (pick >= 0) setText($('span', lg), 'soil, bench ' + st.benches[pick].no); }
    var ticks = '';
    var every = w < 640 ? 720 : 360;
    for (var tk = Math.ceil(t0 / every) * every; tk <= st.now; tk += every) {
      var x = tX(tk);
      if (x < 24 || x > w - 40) continue;
      ticks += '<span data-x="' + x.toFixed(0) + '">' + (tk % D.DAY === 0 ? F.dayName(tk) + ' 00:00' : F.hhmm(tk)) + '</span>';
    }
    var tt3 = $('#tticks');
    if (tt3.innerHTML !== ticks) tt3.innerHTML = ticks;
    $$('span', tt3).forEach(function (sp) { sp.style.left = sp.getAttribute('data-x') + 'px'; });
    placeHead();
  }
  function firstNeed() {
    var best = -1, bd = Infinity;
    facts.forEach(function (f, i) { if (f.due != null && f.due < bd && f.s !== 'stale' && f.s !== 'silent') { bd = f.due; best = i; } });
    return best;
  }
  function placeHead() {
    if (!st || !st.benches.length) return;
    var t = viewT(), x = tX(t), w = tbar.clientWidth;
    head.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    head.setAttribute('aria-valuenow', String(Math.round((t - (st.now - WINDOW)) / STEP)));
    head.setAttribute('aria-valuetext', ui.head == null ? 'now, ' + F.hhmm(st.now) : F.when(t, st.now));
    // the readout of the hand: the hour under the head, the coldest and the driest bench then
    var coldest = null, driest = null;
    st.benches.forEach(function (b) {
      var r = D.at(b, t);
      if (!r || t - r.t > STEP) return;
      if (!coldest || r.temp < coldest.r.temp) coldest = { b: b, r: r };
      if (!driest || r.moist - b.thr < driest.r.moist - driest.b.thr) driest = { b: b, r: r };
    });
    var txt;
    if (ui.hover >= 0) {
      var hb = st.benches[ui.hover], hr = D.at(hb, t);
      txt = '<b>Bench ' + hb.no + (ui.head == null ? ', now' : ', ' + F.when(t, st.now)) + '</b> <span>' + (hr && t - hr.t <= STEP ? 'soil ' + Math.round(hr.moist) + ' % (line ' + hb.thr + '), air ' + hr.temp.toFixed(1) + ' °C, ' + F.klx(hr.light) : 'no reading at that time') + '</span>';
    } else {
      txt = '<b>' + (ui.head == null ? 'Now, ' + F.hhmm(st.now) : F.when(t, st.now)) + '</b> <span>' +
        (coldest ? 'coldest ' + coldest.r.temp.toFixed(1) + ' °C at bench ' + coldest.b.no + ', bench ' + driest.b.no + ' nearest its line at ' + Math.round(driest.r.moist) + '\u00a0%' : 'no readings at that time') + '</span>';
    }
    headRead.innerHTML = txt;
    var rw = headRead.offsetWidth;
    headRead.style.left = clamp(x - rw / 2, 0, Math.max(0, w - rw)).toFixed(0) + 'px';
  }
  function setHead(t, live) {
    if (!st) return;
    t = Math.round(t / STEP) * STEP;
    var nt = t >= st.now ? null : Math.max(t, st.now - WINDOW);
    if (nt === ui.head) return;
    ui.head = nt;
    endArrival();
    plan.classList.toggle('is-replay', ui.head != null);
    renderPlanNote();
    drawHouse(); labelBenches(); paintBenches(false); placeHead();
    if (ui.mode === 'focus') renderDetail();
    if (ui.mode === 'lens') lensHead();
    if (!live) syncUrl();
  }
  (function bindTimebar() {
    var drag = false;
    function at(ev) { var rc = tbar.getBoundingClientRect(); return st.now - WINDOW + clamp((ev.clientX - rc.left) / rc.width, 0, 1) * WINDOW; }
    tbar.addEventListener('pointerdown', function (ev) {
      if (!st || !st.benches.length || ev.target.closest('.tb-btns')) return;
      drag = true; tbar.setPointerCapture(ev.pointerId); setHead(at(ev), true); head.focus({ preventScroll: true });
    });
    tbar.addEventListener('pointermove', function (ev) { if (drag) setHead(at(ev), true); });
    var end = function () { if (drag) { drag = false; syncUrl(); } };
    tbar.addEventListener('pointerup', end); tbar.addEventListener('pointercancel', end);
    head.addEventListener('keydown', function (ev) {
      var d = { ArrowLeft: -STEP, ArrowRight: STEP, PageDown: -60, PageUp: 60 }[ev.key];
      if (ev.shiftKey && d) d *= 6;
      if (ev.key === 'Home') { ev.preventDefault(); setHead(st.now - WINDOW); return; }
      if (ev.key === 'End') { ev.preventDefault(); setHead(st.now); return; }
      if (!d) return;
      ev.preventDefault(); ev.stopPropagation(); setHead(viewT() + d);
    });
    $('#tb-back').addEventListener('click', function () { setHead(viewT() - 60); });
    $('#tb-fwd').addEventListener('click', function () { setHead(viewT() + 60); });
    $('#tb-now').addEventListener('click', function () { setHead(st.now); });
  })();
  function renderPlanNote() {
    var n = $('#plan-note');
    if (st && ui.head != null) {
      n.innerHTML = 'Looking back: ' + F.stamp(ui.head) + ' <button type="button" id="b-now">Back to now <kbd>N</kbd></button>';
      n.classList.add('on');
      $('#b-now').addEventListener('click', function () { setHead(st.now); });
    } else { n.classList.remove('on'); n.textContent = ''; }
  }

  // ------------------------------------------------------------------ 5. readout, alerts, table
  function heroParts(min) {
    min = Math.max(0, Math.round(min / 10) * 10);
    return { h: Math.floor(min / 60), m: min % 60 };
  }
  var heroBuilt = false;
  function renderHero() {
    var hero = $('#hero'), line = $('#hero-line');
    hero.className = 'hero';
    if (!heroBuilt) {
      hero.innerHTML = '<span id="hero-word" hidden></span><span id="hero-hgrp"><span id="hero-h" data-el-count="live" data-el-duration="0.5">0</span><span class="u">h</span></span><span id="hero-mgrp"><span id="hero-num" data-el-count="live" data-el-duration="0.5">0</span><span class="u">min</span></span>';
      heroBuilt = true;
    }
    var word = $('#hero-word'), hg = $('#hero-hgrp'), mg = $('#hero-mgrp');
    function showWord(w, cls) { word.hidden = false; word.textContent = w; hg.hidden = true; mg.hidden = true; if (cls) hero.classList.add(cls); }
    function showNum(min) {
      var p = heroParts(min); word.hidden = true; hg.hidden = p.h === 0; mg.hidden = p.m === 0 && p.h > 0;
      setNum($('#hero-h'), p.h); setNum($('#hero-num'), p.m);
    }
    if (!st) { showWord('Waiting', 'is-unknown'); line.textContent = 'Waiting for the first readings from the gateway.'; return; }
    if (!st.benches.length) { showWord('No sensors', 'is-unknown'); line.innerHTML = 'No bench has a sensor yet, so nothing can be timed.'; return; }
    if (!st.gateway.ok) {
      showWord('Unknown', 'is-unknown');
      var fo = null;
      facts.forEach(function (x) { if (x.due != null && (!fo || x.due < fo.due)) fo = x; });
      line.innerHTML = '<b>No readings since ' + F.hhmm(st.gateway.lastSeen) + '.</b> At that time bench ' + (fo ? fo.b.no + ' had ' + F.dur(Math.max(0, fo.due + (st.now - st.gateway.lastSeen))) + ' left' : 'no reading') + '.';
      return;
    }
    var dry = facts.filter(function (f) { return f.s === 'dry' || (f.s === 'cold' && f.r && f.r.moist < f.b.thr); });
    if (dry.length) {
      dry.sort(function (a, b) { return a.due - b.due; });
      var d0 = dry[0];
      showWord('Now', 'is-now');
      line.innerHTML = '<b>Bench ' + d0.b.no + ', ' + d0.b.name + ',</b> has been under its ' + d0.b.thr + ' % line for ' + F.dur(-d0.due) + '.' + (dry.length > 1 ? ' And ' + (dry.length - 1) + ' more.' : '');
      return;
    }
    var i = firstNeed(), f = facts[i];
    if (i < 0 || f.due === Infinity) { showWord('3 d+'); line.textContent = 'No bench reaches its line in the next three days.'; return; }
    showNum(f.due);
    var silentN = facts.filter(function (x) { return x.s === 'stale'; }).length;
    if (silentN) hero.classList.add('is-partial');
    var cover = f.timer && f.timer - st.now < f.due ? ' The ' + F.hhmm(f.timer) + ' timer should water it first.' : ' No timer before then.';
    line.innerHTML = '<b>Bench ' + f.b.no + ', ' + f.b.name + ',</b> reaches its ' + f.b.thr + ' % line ' + about(st.now + f.due) + '.' + cover +
      (silentN ? ' <b>Without ' + silentN + ' silent benches.</b>' : '');
  }
  function setNum(n, v) {
    var s = String(v);
    var e = E();
    if (e && e.panel && e.panel.set && !reduced()) e.panel.set(n, s); else setText(n, s);
  }
  function renderTonight() {
    var c = $('#tonight-cold'), tm = $('#tonight-timer');
    if (!st || !st.benches.length) { c.textContent = 'no data'; tm.textContent = 'no data'; return; }
    var best = null;
    facts.forEach(function (f) { if (f.cold && f.s !== 'stale' && f.s !== 'silent' && (!best || f.cold.temp < best.cold.temp)) best = f; });
    var dd = c.parentNode;
    if (!st.gateway.ok || !best) { c.innerHTML = '<span class="nodata">no data: the gateway is silent</span>'; tm.textContent = 'Timers run on their own; their valves report through the gateway.'; return; }
    var night = D.isNight(st.now);
    c.innerHTML = 'coldest <b>' + best.cold.temp.toFixed(1) + ' °C</b>, bench ' + best.b.no + (best.b.col === 0 ? ' by the door' : '') + ', ' + (night && best.cold.t - st.now < 20 ? 'now' : 'about ' + F.hhmm(best.cold.t));
    c.className = best.cold.temp < 5 ? 'is-frost' : best.cold.temp < 8 ? 'is-cold' : '';
    // the next timer run, and which benches it would water (sensor-gated: only those drier than line + 18)
    var next = null;
    st.benches.forEach(function (b) { var t = D.nextTimer(st, b); if (t != null && (next == null || t < next)) next = t; });
    if (next == null) { tm.textContent = 'none planned'; return; }
    var who = st.benches.filter(function (b) {
      if (b.timers.indexOf(((next % D.DAY) + D.DAY) % D.DAY) < 0) return false;
      var r = D.at(b, st.now); return r && r.moist < b.thr + D.GATE;
    }).map(function (b) { return b.no; });
    tm.innerHTML = '<b>' + F.when(next, st.now) + '</b>, ' + (who.length ? (who.length === 1 ? 'bench ' : 'benches ') + who.join(', ') : 'no bench dry enough') + (st.valveFault && who.indexOf(st.valveFault.bench + 1) >= 0 ? ' (bench ' + (st.valveFault.bench + 1) + ' valve fault)' : '');
    void dd;
  }

  // the last 24 hours, for the operator who was away: waterings, sensors, light
  function renderToday() {
    var w = $('#today-water'), sn = $('#today-sensors'), lt = $('#today-light');
    if (!st || !st.benches.length) { w.textContent = 'no data'; sn.textContent = st ? 'none paired' : 'waiting'; lt.textContent = 'no data'; return; }
    // With the gateway silent these are the last known values: say when, in the muted colour.
    var end = st.gateway.ok ? st.now : st.gateway.lastSeen, lastTag = st.gateway.ok ? '' : '<span class="v-last">last, ' + F.hhmm(end) + ':</span> ';
    var from = end - D.DAY, ws = st.waterings.filter(function (x) { return x.t > from && x.t <= end; });
    var litres = ws.reduce(function (a, x) { return a + x.litres; }, 0), hand = ws.filter(function (x) { return x.by === 'hand'; }).length;
    var skipped = st.skipped.filter(function (x) { return x.t > from; }).length;
    w.innerHTML = lastTag + '<b>' + ws.length + '</b> in 24 h, ' + litres.toFixed(1) + ' l' + (hand ? ', ' + hand + ' by hand' : '') + (skipped ? ', <b class="v-dry">' + skipped + ' timer' + (skipped > 1 ? 's' : '') + ' did not open</b>' : '');
    var live = facts.filter(function (f) { return f.s !== 'stale' && f.s !== 'silent'; }).length;
    sn.innerHTML = '<b>' + live + ' of ' + facts.length + '</b> answered' + (st.gateway.ok ? ' at ' + F.hhmm(st.now) : '; last packet ' + F.hhmm(st.gateway.lastSeen));
    var door = D.at(st.benches[0], st.now) || D.at(st.benches[0], st.benches[0].lastSeen);
    var night = D.isNight(st.now);
    lt.innerHTML = door ? lastTag + '<b>' + F.klx(door.light) + '</b> at the door' + (st.gateway.ok ? ', ' + (night ? 'sunrise 08:20' : 'dusk 15:50') : '') : 'no data';
  }

  // alerts: what, where, since when, how bad against normal, and the next action
  function buildAlerts() {
    var out = [];
    if (!st) return [{ id: 'load', sev: 'info', what: 'Connecting to the gateway', meta: 'Waiting for the first readings, ' + Math.round((Date.now() - ui.loadStart) / 1000) + ' s so far.', acts: [] }];
    if (!st.benches.length) return [{ id: 'empty', sev: 'info', what: 'No sensors paired yet', meta: 'Pair the first bench sensor, then readings arrive every 10 minutes.', acts: [{ label: 'Pair a sensor', act: 'pair' }] }];
    if (!st.gateway.ok) {
      var left = Math.max(0, Math.ceil((ui.retryAt - Date.now()) / 1000));
      out.push({ id: 'gw', sev: 'critical', what: 'No answer from the gateway', meta: 'Since ' + F.hhmm(st.gateway.lastSeen) + ' (' + F.dur(st.now - st.gateway.lastSeen) + '), checked twice. Every bench shows its last reading, dashed. <span id="retry-in">Retrying in ' + left + ' s.</span>', acts: [{ label: 'Retry now', act: 'retry', key: 'R' }], since: st.gateway.lastSeen });
    }
    var coldF = facts.filter(function (f) { return f.s === 'cold'; }).sort(function (a, b) { return a.r.temp - b.r.temp; });
    if (coldF.length) {
      var c0 = coldF[0], sl = D.slope(c0.b, 60);
      out.push({ id: 'cold', sev: 'critical', ix: c0.b.ix,
        what: (coldF.length === 1 ? 'Bench ' + c0.b.no + ' is' : coldF.length + ' benches are') + ' under 5 °C: ' + coldF.map(function (f) { return f.b.no + ' (' + f.r.temp.toFixed(1) + ' °C)'; }).join(', '),
        meta: (st.heaterOff != null ? 'Heater 2, door end, off since ' + F.hhmm(st.heaterOff) + '. ' : '') + (sl < -0.1 ? 'Bench ' + c0.b.no + ' falling ' + Math.abs(sl).toFixed(1) + ' °C an hour; ' : '') + 'usual at night 9 to 12 °C.',
        acts: [{ label: 'Open bench ' + c0.b.no, act: 'open', ix: c0.b.ix }], since: st.heaterOff });
    }
    facts.forEach(function (f) {
      var b = f.b, r = f.r;
      if (f.s === 'cold') {
        void r;
      } else if (f.s === 'dry') {
        var sk = st.skipped.filter(function (s) { return s.ix === b.ix; }).pop();
        var esc = escalation(f);
        out.push({ id: 'dry' + b.ix, sev: esc ? 'critical' : 'warning', ix: b.ix, what: 'Bench ' + b.no + ', ' + b.name + ', is dry', meta: Math.round(r.moist) + ' % against its ' + b.thr + ' % line, under it since ' + F.when(st.now + f.due, st.now) + ' (' + F.dur(-f.due) + ').' + (sk ? ' The ' + F.hhmm(sk.t) + ' timer: ' + sk.why + '.' : '') + (esc ? ' <b>Act now: ' + esc + '.</b>' : ' Act now after ' + F.dur(ESCALATE) + ' under the line, or when a timer misses it.'), acts: [{ label: 'Log a watering', act: 'water', ix: b.ix, key: 'W', primary: true }, { label: 'Open', act: 'open', ix: b.ix }], since: st.now + f.due });
      }
    });
    var stale = facts.filter(function (f) { return f.s === 'stale'; });
    if (stale.length && st.gateway.ok) {
      var since = Math.min.apply(null, stale.map(function (f) { return f.b.lastSeen; }));
      out.push({ id: 'stale', sev: 'warning', what: stale.length + ' sensors silent for ' + F.dur(st.now - since), meta: 'Benches ' + stale.map(function (f) { return f.b.no; }).join(', ') + ', on relay 2 at the back. Their last readings show dashed; a second check agreed at ' + F.hhmm(since + 2 * STEP) + '.', acts: [{ label: 'Show them', act: 'filter-sensor' }], since: since });
    }
    if (st.gateway.ok) {
      var cold = facts.filter(function (f) { return f.s !== 'cold' && f.cold && f.cold.temp < 6.5 && f.s !== 'stale'; });
      if (cold.length) {
        cold.sort(function (a, b) { return a.cold.temp - b.cold.temp; });
        out.push({ id: 'fc', sev: 'warning', ix: cold[0].b.ix, what: (cold.length === 1 ? 'Bench ' + cold[0].b.no : 'Benches ' + cold.map(function (f) { return f.b.no; }).join(', ')) + ' may fall to ' + cold[0].cold.temp.toFixed(1) + ' °C tonight',
          meta: 'Coldest around ' + F.hhmm(cold[0].cold.t) + '. Most of these plants are hurt under 5 °C.', acts: [{ label: 'Open bench ' + cold[0].b.no, act: 'open', ix: cold[0].b.ix }], since: st.now });
      }
      facts.forEach(function (f) {
        if (f.s === 'soon') out.push({ id: 'soon' + f.b.ix, sev: 'info', ix: f.b.ix, what: 'Bench ' + f.b.no + ', ' + f.b.name + ', in ' + F.dur(f.due), meta: (f.timer && f.timer - st.now < f.due ? 'The ' + F.hhmm(f.timer) + ' timer should water it first.' : 'No timer before then: water by hand.'), acts: [{ label: 'Open', act: 'open', ix: f.b.ix }], since: st.now });
      });
    }
    var rank = { critical: 0, warning: 1, info: 2, ok: 3 };
    out.sort(function (a, b) { return (rank[a.sev] - rank[b.sev]) || ((a.since || 0) - (b.since || 0)); });
    if (!out.some(function (a) { return a.sev === 'critical' || a.sev === 'warning'; })) {
      var nf = firstNeed();
      out.unshift({ id: 'ok', sev: 'ok', what: 'All ' + facts.length + ' benches above their line', meta: 'Every sensor answered at ' + F.hhmm(st.now) + '.' + (nf >= 0 && facts[nf].due !== Infinity ? ' Next: bench ' + (nf + 1) + ' in ' + F.dur(facts[nf].due) + '.' : ''), acts: [] });
    }
    return out;
  }
  var WORD = { critical: 'Act now', warning: 'Today', info: 'Know', ok: 'All clear' };
  // A dry bench is "Today" at first and "Act now" once it has spent ESCALATE minutes under its line,
  // or once a timer that should have watered it, while it was under the line, did not open. The
  // rule is printed in the alert, so amber never stays amber for good.
  var ESCALATE = 360;
  function escalation(f) {
    if (f.s !== 'dry' || f.due == null || f.due >= 0) return '';
    var since = st.now + f.due;
    var missed = st.skipped.filter(function (s) { return s.ix === f.b.ix && s.t >= since; }).pop();
    if (missed) return 'the ' + F.hhmm(missed.t) + ' timer did not open while it was dry';
    if (-f.due >= ESCALATE) return 'over ' + F.dur(ESCALATE) + ' under its line';
    return '';
  }
  var seenAlerts = null;
  function renderAlerts() {
    var list = buildAlerts(), ol = $('#alerts'), max = WALL ? 3 : 4;
    var shown = ui.more ? list : list.slice(0, max);
    var html = shown.map(function (a) {
      var acked = ui.acks[a.id];
      var isNew = seenAlerts && !seenAlerts[a.id] && a.sev !== 'ok' && a.sev !== 'info';
      return '<li class="alert' + (acked ? ' is-acked' : '') + (isNew && !reduced() ? ' is-new' : '') + '" data-sev="' + a.sev + '" data-id="' + a.id + '">' + ICON[a.sev] +
        '<div class="a-body"><p class="a-word">' + WORD[a.sev] + (acked ? '' : '') + '</p><p class="a-what">' + a.what + '</p><p class="a-meta">' + a.meta + (acked ? ' Acknowledged by you at ' + F.hhmm(acked) + '.' : '') + '</p>' +
        (a.acts.length ? '<p class="a-acts">' + a.acts.map(function (c) {
          return '<button type="button" class="abtn' + (c.primary ? ' primary' : '') + '" data-act="' + c.act + '"' + (c.ix != null ? ' data-ix="' + c.ix + '"' : '') + '>' + c.label + (c.key ? ' <kbd>' + c.key + '</kbd>' : '') + '</button>';
        }).join('') + (a.sev === 'critical' || a.sev === 'warning' ? (acked ? '' : '<button type="button" class="abtn" data-act="ack" data-id="' + a.id + '">Acknowledge' + (a === firstUnacked(list) ? ' <kbd>A</kbd>' : '') + '</button>') : '') + '</p>' : '') +
        '</div></li>';
    }).join('');
    if (list.length > max) html += '<li><button type="button" class="more" data-act="more">' + (ui.more ? 'Show the first ' + max : 'And ' + (list.length - max) + ' more') + '</button></li>';
    patchHtml(ol, html);
    seenAlerts = {}; list.forEach(function (a) { seenAlerts[a.id] = true; });
    var urgent = list.filter(function (a) { return (a.sev === 'critical' || a.sev === 'warning') && !ui.acks[a.id]; }).length;
    doc.title = (urgent ? '(' + urgent + ') ' : '') + 'Invernadero · Selva glasshouse, Arch 14';
    $('.ladder').innerHTML = ['critical', 'warning', 'info', 'ok'].map(function (s) {
      return '<span data-sev="' + s + '">' + ICON[s].replace('class="sev"', 'class="sev" fill="currentColor"') + WORD[s] + '</span>';
    }).join('');
    return list;
  }
  // Patch a live list in place with the engine's Elevate.panel.patch (a kept item keeps its element,
  // so a focused button keeps the keyboard focus across a packet). Without the engine the list is
  // rebuilt and the focus is put back on the same control by its keys.
  function patchHtml(list, html) {
    var e = E();
    if (e && e.panel && e.panel.patch) { e.panel.patch(list, html); return; }
    if (list.innerHTML === html) return;
    var ae = doc.activeElement, item = ae && list.contains(ae) && ae.closest('[data-id],[data-key]');
    var key = item ? (item.getAttribute('data-id') || item.getAttribute('data-key')) : null, act = ae && ae.getAttribute && ae.getAttribute('data-act');
    list.innerHTML = html;
    if (!key) return;
    var back = $$('[data-id],[data-key]', list).filter(function (n) { return (n.getAttribute('data-id') || n.getAttribute('data-key')) === key; })[0];
    var n = back && (act ? $('[data-act="' + act + '"]', back) : back);
    if (n) n.focus({ preventScroll: true });
  }
  function firstUnacked(list) { return list.filter(function (a) { return (a.sev === 'critical' || a.sev === 'warning') && !ui.acks[a.id]; })[0]; }

  function renderPill(list) {
    var p = $('#pill'), sev = 'ok', txt = 'All benches fine', short = 'All fine';
    if (!st) { sev = 'none'; txt = short = 'Connecting'; }
    else if (!st.benches.length) { sev = 'none'; txt = 'No sensors yet'; short = 'No sensors'; }
    else if (!st.gateway.ok) { sev = 'critical'; txt = 'Gateway silent ' + F.dur(st.now - st.gateway.lastSeen); short = 'Gateway ' + F.dur(st.now - st.gateway.lastSeen); }
    else {
      var cold = facts.filter(function (f) { return f.s === 'cold'; }), dry = facts.filter(function (f) { return f.s === 'dry'; }), stl = facts.filter(function (f) { return f.s === 'stale'; });
      if (cold.length) { sev = 'critical'; txt = cold.length === 1 ? 'Bench ' + cold[0].b.no + ' too cold' : cold.length + ' benches too cold'; short = cold.length === 1 ? txt : cold.length + ' too cold'; }
      else if (dry.length) { sev = dry.some(function (f) { return escalation(f); }) ? 'critical' : 'warning'; txt = dry.length === 1 ? 'Bench ' + dry[0].b.no + ' is dry' : dry.length + ' benches dry'; short = dry.length === 1 ? 'Bench ' + dry[0].b.no + ' dry' : txt; if (sev === 'critical') txt += ', act now'; }
      else if (stl.length) { sev = 'stale'; txt = stl.length + ' sensors silent'; short = stl.length + ' silent'; }
    }
    if (ui.paused && st) txt += ', paused';   // the phone's short form leaves it to the pressed Pause button
    var icon = { ok: ICON.ok, warning: ICON.warning, critical: ICON.critical, stale: ST_ICON.stale, none: '' }[sev].replace('class="sev"', 'fill="currentColor"');
    p.setAttribute('data-sev', sev);
    var html = icon + '<span class="p-long">' + txt + '</span><span class="p-short">' + short + '</span>';
    if (p.innerHTML !== html) p.innerHTML = html;
    void list;
  }
  function renderClock() {
    var c = $('#clock');
    if (!st) { c.innerHTML = '<span class="long">Demo clock </span><b>--:--</b>'; return; }
    var pn = $('#paused-note');                  // the phone has no clock in its bar: it says paused here
    pn.hidden = !ui.paused; if (ui.paused) pn.textContent = 'Paused at ' + F.hhmm(st.now) + '. Readings wait until you resume.';
    c.innerHTML = '<span class="long">' + F.dayName(st.now) + ' ' + (14 + Math.floor(st.now / D.DAY)) + ' Dec, </span><b>' + F.hhmm(st.now) + '</b>' + (ui.paused ? ' <span>paused</span>' : '');
    var lastGood = st.gateway.ok ? st.now : st.gateway.lastSeen;
    $('#asof').textContent = 'Data as of ' + F.stamp(lastGood) + (st.gateway.ok ? '' : ' (the gateway is silent)');
  }

  // the state flood: the page's ground is held in the world the data is in
  var worldNow = null;
  function renderWorld() {
    var w = null;
    if (st && st.benches.length) {
      if (facts.some(function (f) { return f.s === 'cold'; })) w = 'frost';
      else if (!st.gateway.ok) w = 'failing';
      else if (facts.some(function (f) { return f.s === 'dry'; })) w = 'watch';
      else if (facts.some(function (f) { return f.s === 'stale'; })) w = 'stale';
    }
    if (w !== worldNow) {
      worldNow = w;
      var e = E();
      if (e && e.theme && e.theme.hold) e.theme.hold(w); else if (w) root.setAttribute('data-el-theme-hold', w); else root.removeAttribute('data-el-theme-hold');
      root.setAttribute('data-gateway', st && !st.gateway.ok ? 'silent' : 'ok');
      var tc = { watch: '#F3E4CC', frost: '#0D2028', failing: '#DCD9D1', stale: '#E4E9E4' }[w] || (dark() ? '#0E1611' : '#F2EDE3');
      $('#theme-color').setAttribute('content', tc);
      paintBenches(false);
      drawHouse();
    }
    placeFlood();
  }
  function placeFlood() {
    var fl = $('#flood'), room = $('.room');
    if (!st || !worldNow || !geo) return;
    var src = [];
    facts.forEach(function (f, i) {
      if ((worldNow === 'watch' && f.s === 'dry') || (worldNow === 'frost' && f.s === 'cold') || (worldNow === 'stale' && f.s === 'stale')) src.push(i);
    });
    if (!src.length) return;
    var rr = room.getBoundingClientRect(), x = 0, y = 0;
    src.forEach(function (i) { var r = benches[i].el.getBoundingClientRect(); x += r.left + r.width / 2; y += r.top + r.height / 2; });
    x = x / src.length - rr.left; y = y / src.length - rr.top;
    fl.style.setProperty('--fx', (x / rr.width * 100).toFixed(1) + '%');
    fl.style.setProperty('--fy', (y / rr.height * 100).toFixed(1) + '%');
  }

  // ---- the table
  var tbody = $('#rows'), rowEls = [];
  var COLS = ['c-bench', 'c-state', 'c-m', 'c-thr', 'c-due', 'c-watered', 'c-air', 'c-cold', 'c-light', 'c-seen', 'c-spark'];
  function buildTable() {
    tbody.innerHTML = '';
    rowEls = [];
    if (!st) {
      for (var s = 0; s < 6; s++) { var tr0 = el('tr', 'el-skeleton'); tr0.innerHTML = '<td></td>'.repeat(11); tbody.appendChild(tr0); }
      return;
    }
    if (!st.benches.length) { tbody.innerHTML = '<tr class="empty-row"><td colspan="11">No bench has a sensor yet. Pair the first one and its row appears here.</td></tr>'; return; }
    st.benches.forEach(function (b, i) {
      var tr = el('tr');
      tr.id = 'row-' + b.no; tr.tabIndex = 0; tr.setAttribute('data-ix', i);
      tr.innerHTML = '<td class="c-bench"></td><td class="c-state"></td><td class="c-m mcell" data-el-num data-label="Soil"><span class="mbar" aria-hidden="true"><i></i><b></b></span><span class="mv"></span></td>' +
        '<td class="c-thr ph-hide" data-el-num></td><td class="c-due" data-el-num data-label="Water in"></td><td class="c-watered ph-hide" data-el-num></td>' +
        '<td class="c-air" data-el-num data-label="Air"></td><td class="c-cold ph-hide" data-el-num></td><td class="c-light ph-hide" data-el-num></td><td class="c-seen ph-hide" data-el-num></td>' +
        '<td class="c-spark ph-hide"><span class="spk" data-el-label="Soil of bench ' + b.no + ', last 12 h"></span></td>';
      tbody.appendChild(tr);
      rowEls.push(tr);
    });
  }
  function fillTable() {
    if (!st || !st.benches.length) return;
    if (rowEls.length !== facts.length) buildTable();
    facts.forEach(function (f, i) {
      var tr = rowEls[i], b = f.b, r = f.r || D.at(b, b.lastSeen), old = f.s === 'stale' || f.s === 'silent';
      tr.setAttribute('data-s', f.s);
      var c = tr.children;
      var bench = '<span class="no">' + b.no + '</span>' + b.name;
      if (c[0].innerHTML !== bench) c[0].innerHTML = bench;
      var stt = '<span class="st" data-s="' + f.s + '">' + (ST_ICON[f.s] || '') + stateWord(f) + '</span>';
      if (c[1].innerHTML !== stt) c[1].innerHTML = stt;
      var mv = $('.mv', c[2]);
      var mtxt = r ? String(Math.round(r.moist)) : 'no data';
      if (mv.textContent !== mtxt) {
        var had = mv.textContent !== '';
        mv.textContent = mtxt;
        if (had && !reduced()) { mv.classList.remove('el-changed'); void mv.offsetWidth; mv.classList.add('el-changed'); setTimeout(function () { mv.classList.remove('el-changed'); }, 1200); }
      }
      mv.className = 'mv' + (f.s === 'dry' ? ' v-dry' : '') + (old ? ' v-old' : '');
      if (old && r) mv.title = 'Last reading ' + F.when(r.t, st.now); else mv.removeAttribute('title');
      var mb = $('.mbar', c[2]); mb.style.setProperty('--m', r ? clamp(r.moist, 0, 100) : 0); mb.style.setProperty('--t', b.thr);
      setText(c[3], String(b.thr));
      var due = f.due == null || old ? '<span class="nodata">no data</span>' : f.due < 0 ? '<span class="v-dry">now, ' + F.dur(-f.due) + ' under</span>' : f.due === Infinity ? 'over 3 d' : F.dur(f.due);
      if (c[4].innerHTML !== due) c[4].innerHTML = due;
      var lw = st.waterings.filter(function (w) { return w.ix === i; }).pop();
      setText(c[5], lw ? F.when(lw.t, st.now) + (lw.by === 'hand' ? ', hand' : ', timer') : 'over 2 d');
      var air = r ? (old ? '<span class="v-old">' + r.temp.toFixed(1) + '</span>' : r.temp < 5 ? '<span class="v-cold">' + r.temp.toFixed(1) + '</span>' : r.temp.toFixed(1)) : '<span class="nodata">no data</span>';
      if (c[6].innerHTML !== air) c[6].innerHTML = air;
      var cold = f.cold && !old ? (f.cold.temp < 5 ? '<span class="v-cold">' + f.cold.temp.toFixed(1) + '</span>' : f.cold.temp.toFixed(1)) + ' <span class="v-dim">at ' + F.hhmm(f.cold.t) + '</span>' : '<span class="nodata">no data</span>';
      if (c[7].innerHTML !== cold) c[7].innerHTML = cold;
      var lt = r ? (old ? '<span class="v-old">' + F.klx(r.light).replace(' klx', '') + '</span>' : F.klx(r.light).replace(' klx', '')) : '<span class="nodata">no data</span>';
      if (c[8].innerHTML !== lt) c[8].innerHTML = lt;
      setText(c[9], r ? (old ? F.hhmm(r.t) + ', ' + F.dur(st.now - r.t) + ' ago' : F.hhmm(r.t)) : 'never');
      var spk = $('.spk', c[10]), pts = [];
      for (var k = Math.max(0, b.moist.length - 72); k < b.moist.length; k += 3) pts.push(Math.round(b.moist[k]));
      var sv = pts.join(',');
      // each row on its own range around its line (at least 30 points), so a trend shows
      if (pts.length) {
        var lo = Math.max(0, Math.min(Math.min.apply(null, pts), b.thr) - 4), hi = Math.min(100, Math.max(Math.max.apply(null, pts) + 4, lo + 30));
        spk.setAttribute('data-el-spark-range', Math.round(lo) + ' ' + Math.round(hi));
      }
      if (spk.getAttribute('data-el-spark') !== sv) {
        spk.setAttribute('data-el-spark', sv);
        if (!(E() && E().panel)) spk.textContent = pts.length ? pts[pts.length - 1] + ' % now' : '';
      }
      tr.setAttribute('aria-label', benchName(b) + ', ' + stateWord(f));
    });
  }
  var SORTERS = {
    no: function (f) { return f.b.no; },
    state: function (f) { return f.rank * 1e6 + (f.due == null ? 9e5 : Math.min(f.due, 9e5)); },
    m: function (f) { var r = f.r || D.at(f.b, f.b.lastSeen); return r ? r.moist : -1; },
    thr: function (f) { return f.b.thr; },
    due: function (f) { return (f.s === 'stale' || f.s === 'silent') ? 1e9 : f.due == null ? 1e9 : f.due === Infinity ? 1e8 : f.due; },
    watered: function (f) { var w = st.waterings.filter(function (x) { return x.ix === f.b.ix; }).pop(); return w ? w.t : 0; },
    air: function (f) { var r = f.r || D.at(f.b, f.b.lastSeen); return r ? r.temp : 99; },
    cold: function (f) { return f.cold ? f.cold.temp : 99; },
    light: function (f) { var r = f.r; return r ? r.light : -1; },
    seen: function (f) { return f.b.lastSeen || 0; }
  };
  function tableOrder() {
    var key = SORTERS[ui.sort.k] || SORTERS.state, dir = ui.sort.dir;
    return facts.map(function (f, i) { return i; }).sort(function (a, b) {
      var d = (key(facts[a]) - key(facts[b])) * dir; return d || (a - b);
    });
  }
  function matchesFilter(i) {
    var f = facts[i];
    if (!f) return true;
    var q = ui.q.trim().toLowerCase();
    if (q) {
      var hay = (f.b.no + ' b' + f.b.no + ' bench ' + f.b.no + ' ' + f.b.name + ' ' + f.b.long + ' ' + stateWord(f)).toLowerCase();
      if (q.split(/\s+/).some(function (w) { return hay.indexOf(w) < 0; })) return false;
    }
    if (ui.f.indexOf('water') >= 0 && !(f.s === 'dry' || f.s === 'soon')) return false;
    if (ui.f.indexOf('cold') >= 0 && !(f.s === 'cold' || (f.cold && f.cold.temp < 8))) return false;
    if (ui.f.indexOf('sensor') >= 0 && !(f.s === 'stale' || f.s === 'silent')) return false;
    return true;
  }
  function syncTable() {
    if (!st || !st.benches.length) { $('#count').textContent = st ? 'No sensors yet' : 'Loading'; return; }
    // move only the rows whose place changed, and give the focus back if its row had to move
    var order = tableOrder(), shown = 0, had = doc.activeElement, ref = tbody.firstElementChild;
    order.forEach(function (i) {
      var tr = rowEls[i], ok = matchesFilter(i);
      tr.hidden = !ok; if (ok) shown++;
      if (tr === ref) ref = ref.nextElementSibling; else tbody.insertBefore(tr, ref);
      tr.setAttribute('aria-selected', String(ui.mode === 'focus' && ui.open === i));
    });
    if (had && had !== doc.activeElement && tbody.contains(had)) had.focus({ preventScroll: true });
    var empty = $('#no-match');
    if (!shown) {
      if (!empty) { empty = el('tr', 'empty-row'); empty.id = 'no-match'; empty.innerHTML = '<td colspan="11">Nothing matches. <button type="button" class="clear" data-act="clear">Clear filters</button></td>'; tbody.appendChild(empty); }
    } else if (empty) empty.remove();
    $$('thead th[data-k]').forEach(function (th) {
      if (th.getAttribute('data-k') === ui.sort.k) th.setAttribute('aria-sort', ui.sort.dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort');
    });
    $('#count').innerHTML = 'Showing <b>' + shown + '</b> of ' + facts.length + ' benches';
    $$('.chip').forEach(function (c) {
      var k = c.getAttribute('data-f');
      c.setAttribute('aria-pressed', String(ui.f.indexOf(k) >= 0));
      var n = facts.filter(function (f) { return k === 'water' ? f.s === 'dry' || f.s === 'soon' : k === 'cold' ? f.s === 'cold' || (f.cold && f.cold.temp < 8) : f.s === 'stale' || f.s === 'silent'; }).length;
      setText($('.n', c), String(n));
    });
    $('#clear').hidden = !ui.q && !ui.f.length;
    labelBenches();
    if (ui.mode === 'lens') applyMode();
  }

  // ------------------------------------------------------------------ toast and undo
  var toastTimer = 0;
  function toast(msg, noUndo) {
    var t = $('#toast');
    $('#toast-text').textContent = msg;
    $('#toast-undo').hidden = !!noUndo || !ui.undo;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 6500);
  }
  function undo() {
    var u = ui.undo;
    if (!u) return;
    ui.undo = null;
    if (u.kind === 'water') { D.undoWater(st, u.ev); toast('Watering on bench ' + (u.ev.ix + 1) + ' removed.', true); }
    if (u.kind === 'thr') { st.benches[u.ix].thr = u.before; toast('Bench ' + (u.ix + 1) + ': water-at line back to ' + u.before + ' %.', true); }
    if (u.kind === 'ack') { delete ui.acks[u.id]; toast('Acknowledgement taken back.', true); }
    renderAll(true);
  }
  function ack(id) {
    if (!st || !id) return;
    ui.acks[id] = st.now;
    ui.undo = { kind: 'ack', id: id };
    renderAll();
    toast('Alert acknowledged. It stays in the list, greyed, until the bench is fine.');
  }
  function waterBench(i) {
    if (!st || i < 0 || !st.benches[i]) return;
    var f = facts[i];
    if (f.s === 'stale' || f.s === 'silent') { toast('Bench ' + (i + 1) + ' sends no readings now, so a watering cannot be checked.', true); return; }
    var before = Math.round(f.r.moist);
    var ev = D.waterNow(st, i, 'you');
    if (!ev) return;
    ui.undo = { kind: 'water', ev: ev };
    renderAll(true);
    var bm = st.benches[i].moist;
    toast('Watering logged on bench ' + (i + 1) + ': soil ' + before + ' % to ' + Math.round(bm[bm.length - 1]) + ' %.');
  }

  // ------------------------------------------------------------------ render everything
  function renderFast() {
    // after a change the operator made: everything that reads the data, at once
    fixtureStates(); labelBenches(); paintBenches(false); renderHero(); renderTonight(); renderToday();
    var list = renderAlerts(); renderPill(list); fillTable(); syncTable(); renderWorld(); renderTimebar();
  }
  function renderAll(withDetail) {
    derive();
    renderFast();
    renderClock();
    if (ui.mode === 'focus' && withDetail !== false) renderDetail();
    if (ui.mode === 'lens') applyMode();
    drawHouse();
  }

  // ------------------------------------------------------------------ URL
  function syncUrl() {
    var p = new URLSearchParams();
    if (STATE !== 'full') p.set('state', STATE);
    if (WALL) p.set('wall', '');
    if (ui.mode === 'focus' && ui.open >= 0) p.set('bench', String(ui.open + 1));
    if (lensWanted) p.set('lens', '48h');
    if (ui.sort.k !== 'state' || ui.sort.dir !== 1) { p.set('sort', ui.sort.k); if (ui.sort.dir < 0) p.set('dir', 'desc'); }
    if (ui.q) p.set('q', ui.q);
    if (ui.f.length) p.set('f', ui.f.join(','));
    var s = p.toString().replace('wall=&', 'wall&').replace(/wall=$/, 'wall');
    try { history.replaceState(null, '', s ? '?' + s : location.pathname); } catch (e) { /* file:// */ }
  }

  // ------------------------------------------------------------------ arrival (once per session)
  var arrivalTimer = 0;
  function startArrival() {
    var seen = false;
    try { seen = sessionStorage.getItem('inv-arrived') === '1'; sessionStorage.setItem('inv-arrived', '1'); } catch (e) { /* private mode */ }
    if (seen || reduced() || !st || !st.benches.length || params.has('bench')) return;
    // from the door to the back; the bench that needs the operator settles last and sways once
    var order = st.benches.map(function (b, i) { return i; }).sort(function (a, b) { return (st.benches[a].col - st.benches[b].col) || (a - b); });
    var need = facts.map(function (f, i) { return i; }).filter(function (i) { return facts[i].s === 'dry' || facts[i].s === 'cold'; });
    var last = need.length ? need[0] : firstNeed();
    if (last >= 0) { order.splice(order.indexOf(last), 1); order.push(last); }
    order.forEach(function (i, k) { benches[i].el.style.setProperty('--i', k); benches[i].el.classList.toggle('is-last', i === last); });
    plan.classList.add('is-arriving');
    arrivalTimer = setTimeout(endArrival, 1500);   // 11 x 45 ms stagger + 550 ms grow + 450 ms sway
  }
  function endArrival() {
    if (!plan.classList.contains('is-arriving')) return;
    clearTimeout(arrivalTimer);
    plan.classList.remove('is-arriving');
  }
  ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (t) { window.addEventListener(t, endArrival, { passive: true, capture: true }); });

  // ------------------------------------------------------------------ events
  stage.addEventListener('click', function (ev) {
    var b = ev.target.closest('.bench');
    if (!b) return;
    var i = +b.getAttribute('data-ix');
    if (ui.mode === 'focus' && ui.open === i) { closeBench(); return; }
    openBench(i, b);
  });
  stage.addEventListener('pointerover', function (ev) {
    var b = ev.target.closest('.bench');
    var i = b ? +b.getAttribute('data-ix') : -1;
    if (i === ui.hover || !st || !st.benches.length) return;
    ui.hover = i;
    rowEls.forEach(function (tr, k) { tr.classList.toggle('is-hot', k === i); });
    renderTimebar();
  });
  plan.addEventListener('pointerleave', function () { if (ui.hover < 0) return; ui.hover = -1; rowEls.forEach(function (tr) { tr.classList.remove('is-hot'); }); renderTimebar(); });
  stage.addEventListener('keydown', function (ev) {
    var b = ev.target.closest('.bench');
    if (!b || ui.mode !== 'plan' || !geo) return;
    var i = +b.getAttribute('data-ix'), row = i < 6 ? 0 : 1, col = i % 6, n = -1;
    var keys = geo.portrait ? { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } : { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    var d = keys[ev.key];
    if (!d) return;
    ev.preventDefault();
    var nr = clamp(row + d[0], 0, 1), nc = clamp(col + d[1], 0, 5);
    n = nr * 6 + nc;
    benches[n].el.focus();
  });
  stage.addEventListener('focusin', function (ev) {
    var b = ev.target.closest('.bench'); if (!b) return;
    var i = +b.getAttribute('data-ix'); if (ui.hover === i) return;
    ui.hover = i; rowEls.forEach(function (tr, k) { tr.classList.toggle('is-hot', k === i); }); renderTimebar();
  });
  stage.addEventListener('focusout', function () { ui.hover = -1; rowEls.forEach(function (tr) { tr.classList.remove('is-hot'); }); renderTimebar(); });

  detail.addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-act]'); if (!a) return;
    var act = a.getAttribute('data-act');
    if (act === 'close') closeBench();
    if (act === 'water') waterBench(ui.open);
    if (act === 'next' || act === 'prev') step(act === 'next' ? 1 : -1);
  });
  function step(d) {
    if (!st || !st.benches.length) return;
    var order = tableOrder().filter(matchesFilter);
    if (!order.length) return;
    var cur = ui.mode === 'focus' ? ui.open : (doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('.bench') ? +doc.activeElement.closest('.bench').getAttribute('data-ix') : -1);
    var k = order.indexOf(cur), n = order[(k + d + order.length) % order.length];
    if (k < 0) n = d > 0 ? order[0] : order[order.length - 1];
    if (ui.mode === 'focus') { ui.open = n; applyMode(); syncTable(); syncUrl(); renderTimebar(); benches[n].el.focus({ preventScroll: true }); }
    else benches[n].el.focus();
  }
  $('#alerts').addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-act]'); if (!a) return;
    var act = a.getAttribute('data-act'), ix = a.hasAttribute('data-ix') ? +a.getAttribute('data-ix') : -1;
    if (act === 'open') { openBench(ix, a); scrollPlanIntoView(); }
    if (act === 'water') waterBench(ix);
    if (act === 'ack') ack(a.getAttribute('data-id'));
    if (act === 'more') { ui.more = !ui.more; renderAll(); }
    if (act === 'retry') retry();
    if (act === 'pair') toast('Pairing a sensor is not part of this example.', true);
    if (act === 'filter-sensor') { ui.f = ['sensor']; syncTable(); syncUrl(); $('#desk').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }); }
  });
  // Opened from far away (a table row, an alert below the fold): the drill comes to the operator,
  // its top under the sticky bar, so the chart is in view and not only its foot.
  function scrollPlanIntoView(fromRow) {
    var r = plan.getBoundingClientRect(), barH = $('.bar').offsetHeight;
    if (fromRow ? (r.top < barH - 1 || r.bottom > innerHeight + 1) : (r.bottom < 80 || r.top > innerHeight - 120)) {
      plan.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    }
  }
  tbody.addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-act="clear"]'); if (a) { clearFilters(); return; }
    var tr = ev.target.closest('tr[data-ix]'); if (!tr) return;
    openBench(+tr.getAttribute('data-ix'), tr); scrollPlanIntoView(true);
    if (benches[ui.open]) benches[ui.open].el.focus({ preventScroll: true });
  });
  tbody.addEventListener('keydown', function (ev) {
    var tr = ev.target.closest('tr[data-ix]'); if (!tr) return;
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openBench(+tr.getAttribute('data-ix'), tr); scrollPlanIntoView(true); if (benches[ui.open]) benches[ui.open].el.focus({ preventScroll: true }); }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      var rows = $$('tr[data-ix]:not([hidden])', tbody), k = rows.indexOf(tr), n = rows[clamp(k + (ev.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1)];
      if (n) n.focus();
    }
  });
  tbody.addEventListener('pointerover', function (ev) {
    var tr = ev.target.closest('tr[data-ix]');
    benches.forEach(function (o, i) { o.el.classList.toggle('is-hot', !!tr && +tr.getAttribute('data-ix') === i); });
  });
  tbody.addEventListener('pointerleave', function () { benches.forEach(function (o) { o.el.classList.remove('is-hot'); }); });
  $$('thead th[data-k] button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var k = btn.parentNode.getAttribute('data-k');
      if (ui.sort.k === k) ui.sort.dir = -ui.sort.dir; else { ui.sort.k = k; ui.sort.dir = 1; }
      syncTable(); syncUrl();
    });
  });
  $('#q').value = ui.q;
  $('#q').addEventListener('input', function (ev) { ui.q = ev.target.value; syncTable(); syncUrl(); });
  $('#q').addEventListener('search', function (ev) { if (ui.q !== ev.target.value) { ui.q = ev.target.value; syncTable(); syncUrl(); } });
  function clearQuery() { $('#q').value = ''; ui.q = ''; syncTable(); syncUrl(); }
  $$('.chip').forEach(function (c) {
    c.addEventListener('click', function () {
      var k = c.getAttribute('data-f'), i = ui.f.indexOf(k);
      if (i >= 0) ui.f.splice(i, 1); else ui.f.push(k);
      syncTable(); syncUrl();
    });
  });
  function clearFilters() { ui.q = ''; ui.f = []; $('#q').value = ''; syncTable(); syncUrl(); }
  $('#clear').addEventListener('click', clearFilters);
  // A click by the pointer keeps the focus on the button; by a key (L through the engine's
  // shortcut, or Enter) it goes to the first strip, so the arrows work at once.
  $('#b-lens').addEventListener('click', function (ev) { toggleLens(null, ev.detail === 0); });
  $('#b-pause').addEventListener('click', togglePause);
  function togglePause() {
    ui.paused = !ui.paused;
    var b = $('#b-pause'); b.setAttribute('aria-pressed', String(ui.paused));
    $('.lbl', b).textContent = ui.paused ? 'Resume' : 'Pause';
    b.title = (ui.paused ? 'Resume' : 'Pause') + ' the live readings (.)';
    renderClock(); renderPill();
  }
  var help = $('#help');
  $('#b-help').addEventListener('click', function () {
    if (help.showModal) help.showModal(); else help.setAttribute('open', '');
    $('#help-close').focus();                    // the way out first, not the first link
  });
  $('#help-close').addEventListener('click', function () { if (help.close) help.close(); else help.removeAttribute('open'); });
  help.addEventListener('close', function () { $('#b-help').focus({ preventScroll: true }); });
  // the page's own key bindings (the engine's data-el-key ones too) stay quiet behind the open sheet
  window.addEventListener('keydown', function (ev) {
    if (help.open && ev.key !== 'Escape' && ev.key !== 'Tab' && !help.contains(ev.target)) ev.stopImmediatePropagation();
    else if (help.open && help.contains(ev.target) && ev.key.length === 1) ev.stopImmediatePropagation();
  }, true);
  $('#toast-undo').addEventListener('click', undo);

  doc.addEventListener('keydown', function (ev) {
    if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var t = ev.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if (help.open && ev.key !== 'Escape') return;
    if (ev.key === 'Escape') {
      if (help.open) return;
      if (typing && t.id === 'q' && t.value) { ev.preventDefault(); clearQuery(); return; }   // first Esc: the filter goes, text and all
      if (typing) { t.blur(); return; }
      if (ui.mode === 'focus') { ev.preventDefault(); closeBench(); return; }
      if (ui.head != null) { ev.preventDefault(); setHead(st.now); return; }
      if (ui.mode === 'lens') { ev.preventDefault(); toggleLens(false); return; }
      return;
    }
    if (typing) return;
    var k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    var act = {
      '?': function () { $('#b-help').click(); },
      j: function () { step(1); }, k: function () { step(-1); },
      w: function () {
        var i = ui.mode === 'focus' ? ui.open : (t.closest && t.closest('.bench') ? +t.closest('.bench').getAttribute('data-ix') : -1);
        if (i < 0) { var d = facts.map(function (f, x) { return x; }).filter(function (x) { return facts[x].s === 'dry'; }); i = d.length ? d[0] : -1; }
        if (i < 0 && st && !st.gateway.ok) { toast('The gateway is silent, so a watering cannot be checked now.', true); return; }
        if (i < 0) { if (st) toast(st.benches.length ? 'No bench is dry. Open a bench first, then press W to log a watering on it.' : 'No bench has a sensor yet.', true); return; }
        waterBench(i);
      },
      u: undo,
      l: function () { toggleLens(null, true); },
      '[': function () { setHead(viewT() - 60); }, ']': function () { setHead(viewT() + 60); },
      n: function () { if (st) setHead(st.now); },
      '.': togglePause,
      a: function () { var f = firstUnacked(buildAlerts()); if (f) ack(f.id); else if (st) toast('Nothing left to acknowledge.', true); },
      r: function () { if (st && !st.gateway.ok) retry(); },
      '/': function () { $('#q').focus(); }
    }[k];
    if (act) { ev.preventDefault(); act(); }
  });

  // ------------------------------------------------------------------ live: a reading every 10 s
  var mark = $('#mark');
  function beat() {
    if (reduced()) return;
    mark.classList.remove('beat'); void mark.getBoundingClientRect(); mark.classList.add('beat');
    setTimeout(function () { mark.classList.remove('beat'); }, 900);
  }
  function retry() {
    ui.retryAt = Date.now() + 15000;
    toast('Asked the gateway again: no answer after 5 s. Next try in 15 s.', true);
    renderAlerts();
  }
  var tickN = 0, booted = false;
  setInterval(function () {
    if (doc.hidden || !booted || ui.dragThr >= 0) return;   // a held line holds every redraw, the packet too
    if (!st) { renderAlerts(); var ln = $('.load-note'); if (ln) ln.textContent = 'Waiting for the gateway: ' + Math.round((Date.now() - ui.loadStart) / 1000) + ' s' + (Date.now() - ui.loadStart > 10000 ? '. It answers on the shop\'s network, through relay 1.' : ''); return; }
    if (!st.gateway.ok) {
      if (Date.now() >= ui.retryAt) ui.retryAt = Date.now() + 15000;
      var ri = $('#retry-in'); if (ri) ri.textContent = 'Retrying in ' + Math.max(0, Math.ceil((ui.retryAt - Date.now()) / 1000)) + ' s.';
    }
    if (ui.paused) return;
    if (++tickN % 10) return;                     // every 10 s: one packet
    var got = D.step(st);
    if (ui.head != null && ui.head < st.now - WINDOW) ui.head = st.now - WINDOW;
    if (got.length) beat();
    renderAll();
  }, 1000);

  // ------------------------------------------------------------------ boot
  function sizeAll() {
    layout();
    if (!geo) return;
    placeBenches(); drawHouse();
    benches.forEach(function (o) { o.key = ''; });
    paintBenches(true);
    if (st) { applyMode(); renderTimebar(); placeFlood(); }
    placeNotes();
  }
  function boot() {
    if (booted) return;
    booted = true;
    buildBenches();
    buildTable();
    if (st) {
      var bp = +params.get('bench');
      derive();
      ui.retryAt = Date.now() + 15000;
      sizeAll();
      renderAll(false);
      if (bp >= 1 && bp <= st.benches.length) { ui.open = bp - 1; ui.mode = 'focus'; }
      else if (lensWanted && st.benches.length) ui.mode = 'lens';
      $('#b-lens').setAttribute('aria-pressed', String(lensWanted));
      applyMode(); syncTable();
      startArrival();
      if (!st.benches.length) {
        // the card takes the time bar's place under the plan (no readings: nothing to scrub), so
        // every bench frame and its number stays in sight
        var pe = el('div', 'plan-empty', '<div><h3>An empty glasshouse</h3><p>No bench has a sensor yet. Each sensor reads soil, air and light every 10 minutes.</p><p>Hold its button 3 seconds until it blinks, then pair it here.</p></div><button type="button" class="abtn primary" id="b-pair">Pair a sensor</button>');
        var tb = $('#timebar'); tb.hidden = true; tb.parentNode.insertBefore(pe, tb.nextSibling);
        $('#b-pair').addEventListener('click', function () { toast('Pairing a sensor is not part of this example.', true); });
      }
    } else {
      sizeAll();
      plan.classList.add('is-loading');
      benches.forEach(function (o) { o.el.classList.add('el-skeleton'); o.el.disabled = true; });
      plan.appendChild(el('p', 'load-note', 'Waiting for the gateway: 0 s'));
      placeNotes();
      root.classList.add('is-loading');
      benches.forEach(function (o) { setText($('.b-name', o.el), ''); });
      fixtureStates(); renderTimebar(); renderToday();
      renderHero(); renderTonight(); renderAlerts(); renderPill(); renderClock(); syncTable();
    }
    $('#main').setAttribute('data-ready', st ? STATE : 'loading');
    if (window.ResizeObserver) {
      var raf = 0;
      new ResizeObserver(function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { sizeAll(); if (ui.mode === 'focus') renderDetail(); }); }).observe(plan);
    }
    var e = E();
    if (e && e.on) {
      e.on('modechange', function () { benches.forEach(function (o) { o.key = ''; }); paintBenches(true); drawHouse(); if (worldNow == null) $('#theme-color').setAttribute('content', dark() ? '#0E1611' : '#F2EDE3'); });
      e.on('statechange', function () { paintBenches(false); drawHouse(); });
    }
  }
  if (window.Elevate && window.Elevate.on) window.Elevate.on('ready', boot); else if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
