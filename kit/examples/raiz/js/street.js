/* Raíz: the drawings. One small generator for calle Moradas: Spanish façades (whitewash, ochre,
   almagra, tiled roofs, iron balconies, geraniums, green shutters), the neighbours who live in them
   (faceless cut-paper figures with one gesture each), the lot seen from above, number 14 with a real
   doorway, the inside of the local, and the San Juan night on the lot.
   Everything is drawn with material classes (css/raiz.css), so dark mode turns the street to night and
   the night scenes keep their own palette. Decorative only: every drawing is aria-hidden and the content
   lives in the HTML. Gestures are CSS transforms on classed groups, driven by the panel's --pp or by
   --q, the camera's progress (js/raiz.js). */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  // Seeded random, the same street on every visit.
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function rect(x, y, w, h, cls, rx) { return '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(Math.max(0, w)) + '" height="' + f(Math.max(0, h)) + '"' + (rx ? ' rx="' + f(rx) + '"' : '') + ' class="' + cls + '"/>'; }
  function circ(x, y, r, cls) { return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(Math.max(0, r)) + '" class="' + cls + '"/>'; }
  function ell(x, y, rx, ry, cls) { return '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(rx) + '" ry="' + f(ry) + '" class="' + cls + '"/>'; }
  function line(x1, y1, x2, y2, cls, w) { return '<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" class="' + cls + '" stroke-width="' + f(w || 2) + '"/>'; }
  function path(d, cls, w) { return '<path d="' + d + '" class="' + cls + '"' + (w ? ' stroke-width="' + f(w) + '"' : '') + '/>'; }
  function text(x, y, size, cls, str, rot) {
    return '<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + f(size) + '" class="' + cls + '"' + (rot ? ' transform="rotate(' + rot + ' ' + f(x) + ' ' + f(y) + ')"' : '') + '>' + str + '</text>';
  }
  function g(cls, inner, tr) { return '<g' + (cls ? ' class="' + cls + '"' : '') + (tr ? ' transform="' + tr + '"' : '') + '>' + inner + '</g>'; }
  function blob(x, y, r, seed, wob) {
    var A = window.Elevate && window.Elevate.art;
    if (A && A.blob) return A.blob({ x: x, y: y, r: r, points: 7, wobble: wob == null ? 0.22 : wob, seed: seed });
    return 'M' + f(x - r) + ' ' + f(y) + 'a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(2 * r) + ' 0a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(-2 * r) + ' 0';
  }
  function mount(host, w, h, inner, fit) {
    host.innerHTML = '<svg xmlns="' + NS + '" viewBox="0 0 ' + f(w) + ' ' + f(h) + '" width="' + f(w) + '" height="' + f(h) + '" preserveAspectRatio="' + (fit || 'xMidYMax meet') + '" aria-hidden="true" focusable="false">' + inner + '</svg>';
    return host.firstChild;
  }
  function capsule(x, y, w, h, cls) { return rect(x, y, w, h, cls, w / 2); }

  /* -------------------------------------------------------------- people */
  // A faceless cut-paper neighbour standing on y = ground, centred on x, H tall. Arms hang from the
  // shoulders inside two groups: the outer one holds the pose (an SVG transform attribute), the inner
  // one (class arm + o.armL/o.armR) is free for a CSS gesture with transform-origin at its top.
  function person(x, ground, H, o) {
    o = o || {};
    var kid = !!o.kid, r = H * (kid ? 0.105 : 0.085), top = ground - H;
    var hy = top + r, sh = top + r * 2.25, hip = ground - H * (kid ? 0.42 : 0.47);
    var sw = H * (kid ? 0.12 : 0.125), hw = o.dress ? H * 0.18 : H * 0.112;
    var skin = o.skin || 'm-piel1', cloth = o.top || 'm-azul', legs = o.legs || 'm-hierro';
    var s = ell(x, ground, H * 0.2, H * 0.025, 'm-sombra');
    var lw = H * 0.066, lg = H * 0.036, stride = o.walk ? H * 0.05 : 0;
    // Legs, then shoes.
    s += path('M' + f(x - lg - lw / 2) + ' ' + f(hip) + 'L' + f(x - lg - lw / 2 - stride) + ' ' + f(ground - lw * 0.4) + 'h' + f(lw) + 'L' + f(x - lg + lw / 2) + ' ' + f(hip) + 'Z', legs);
    s += path('M' + f(x + lg - lw / 2) + ' ' + f(hip) + 'L' + f(x + lg - lw / 2 + stride) + ' ' + f(ground - lw * 0.4) + 'h' + f(lw) + 'L' + f(x + lg + lw / 2) + ' ' + f(hip) + 'Z', legs);
    s += rect(x - lg - lw * 0.7 - stride, ground - lw * 0.55, lw * 1.35, lw * 0.6, 'm-hierro', lw * 0.25);
    s += rect(x + lg - lw * 0.62 + stride, ground - lw * 0.55, lw * 1.35, lw * 0.6, 'm-hierro', lw * 0.25);
    if (o.hairBack) s += rect(x - r * 1.05, hy - r * 0.2, r * 2.1, r * 2.3, o.hair || 'm-pelo', r * 0.6);
    // Body: a torso, or a dress to the knee.
    var bottom = o.dress ? ground - H * 0.2 : hip + H * 0.05;
    s += path('M' + f(x - sw) + ' ' + f(sh + H * 0.035) + 'Q' + f(x) + ' ' + f(sh - H * 0.04) + ' ' + f(x + sw) + ' ' + f(sh + H * 0.035) +
      'L' + f(x + hw) + ' ' + f(bottom) + 'Q' + f(x) + ' ' + f(bottom + H * 0.03) + ' ' + f(x - hw) + ' ' + f(bottom) + 'Z', cloth);
    if (o.apron) s += path('M' + f(x - sw * 0.6) + ' ' + f(sh + H * 0.08) + 'H' + f(x + sw * 0.6) + 'L' + f(x + hw * 0.8) + ' ' + f(bottom - H * 0.01) + 'H' + f(x - hw * 0.8) + 'Z', o.apron);
    if (o.bag) s += rect(x - sw * 1.15, sh + H * 0.06, sw * 0.9, H * 0.2, o.bag, H * 0.03);
    // Neck, head, hair.
    s += rect(x - r * 0.38, hy + r * 0.6, r * 0.76, r * 0.9, skin);
    s += circ(x, hy, r, skin);
    var hair = o.hair || 'm-pelo';
    if (o.cap) s += path('M' + f(x - r * 1.02) + ' ' + f(hy - r * 0.05) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(x + r * 1.02) + ' ' + f(hy - r * 0.05) + 'h' + f(r * 0.6 * (o.flip ? -1 : 1) + (o.flip ? -r * 2.04 : 0)) + 'Z', o.cap);
    else if (o.hair !== 'none') s += path('M' + f(x - r * 1.04) + ' ' + f(hy + r * 0.15) + 'A' + f(r * 1.04) + ' ' + f(r * 1.04) + ' 0 0 1 ' + f(x + r * 1.04) + ' ' + f(hy + r * 0.15) + 'Q' + f(x + r * 0.3) + ' ' + f(hy - r * 0.35) + ' ' + f(x - r * 1.04) + ' ' + f(hy + r * 0.15) + 'Z', hair);
    if (o.bun) s += circ(x + r * 0.55 * (o.flip ? -1 : 1), hy - r * 0.95, r * 0.42, hair);
    // Arms.
    var arm = function (side, out, cls, prop) {
      var sx = x + side * (sw - H * 0.025), sy = sh + H * 0.035, L = H * (kid ? 0.3 : 0.34), w = H * 0.06;
      var inner = capsule(sx - w / 2, sy - w / 2, w, L, cloth) + circ(sx, sy + L - w * 0.25, w * 0.6, skin) + (prop ? prop(sx, sy + L - w * 0.25, w) : '');
      return g('', g('arm ' + (cls || ''), inner), 'rotate(' + f(-side * out) + ' ' + f(sx) + ' ' + f(sy) + ')');
    };
    s += arm(-1, o.armL == null ? 8 : o.armL, o.clsL, o.propL);
    s += arm(1, o.armR == null ? 8 : o.armR, o.clsR, o.propR);
    return g('fig ' + (o.cls || ''), s);
  }
  // A name written by hand next to a figure.
  function label(x, y, size, str, rot) { return text(x, y, size, 'svg-hand', str, rot == null ? -4 : rot); }

  /* -------------------------------------------------------------- pieces of a façade */
  function tiles(x, y, w, u) {
    var s = '', r = 9 * u, n = Math.ceil(w / (2 * r));
    s += rect(x - 6 * u, y - 16 * u, w + 12 * u, 16 * u, 'm-teja');
    var d = 'M' + f(x - 6 * u) + ' ' + f(y);
    for (var i = 0; i < n; i++) d += 'a' + f(r) + ' ' + f(r * 0.8) + ' 0 0 0 ' + f(2 * r) + ' 0';
    d += 'V' + f(y - 2) + 'H' + f(x - 6 * u) + 'Z';
    s += path(d, 'm-teja');
    for (var j = 0; j < n; j++) s += line(x - 6 * u + j * 2 * r + r, y - 15 * u, x - 6 * u + j * 2 * r + r, y - 2 * u, 'm-sombra s-ink', 1);
    return s;
  }
  function geraniums(x, y, w, u, R) {
    var s = '', n = Math.max(2, Math.round(w / (26 * u)));
    for (var i = 0; i < n; i++) {
      var px = x + (i + 0.5) * (w / n);
      s += rect(px - 8 * u, y - 12 * u, 16 * u, 12 * u, 'm-almagra', 2 * u);
      s += path(blob(px, y - 20 * u, 11 * u, 3 + i + Math.floor(R() * 9), 0.3), 'm-hoja');
      for (var k = 0; k < 3; k++) s += circ(px - 7 * u + R() * 14 * u, y - 26 * u + R() * 10 * u, 3.4 * u, 'm-geranio');
    }
    return s;
  }
  function railing(x, y, w, h, u) {
    var s = rect(x - 6 * u, y + h, w + 12 * u, 5 * u, 'm-piedra') + line(x - 4 * u, y, x + w + 4 * u, y, 's-hierro', 3 * u);
    for (var bx = x; bx <= x + w + 0.1; bx += 9 * u) s += line(bx, y, bx, y + h, 's-hierro', 1.6 * u);
    return s;
  }
  function window1(x, y, w, h, u, R, kind) {
    var s = '';
    s += rect(x - 5 * u, y - 5 * u, w + 10 * u, h + 10 * u, 'm-cal2');
    s += rect(x, y, w, h, 'm-vidrio');
    s += line(x + w / 2, y, x + w / 2, y + h, 's-cal', 2.4 * u);
    if (R() < 0.7) {
      var bh = h * (0.18 + R() * 0.4);
      s += rect(x - 2 * u, y, w + 4 * u, bh, 'm-madera');
      for (var ly = y + 5 * u; ly < y + bh; ly += 5 * u) s += line(x, ly, x + w, ly, 'm-sombra s-ink', 0.8);
      s += rect(x - 3 * u, y + bh - 4 * u, w + 6 * u, 6 * u, 'm-madera', 3 * u);
    }
    if (kind === 'balcon') {
      s += railing(x - 10 * u, y + h * 0.58, w + 20 * u, h * 0.42, u);
      if (R() < 0.75) s += geraniums(x - 6 * u, y + h * 0.58, w + 12 * u, u, R);
    } else if (kind === 'reja') {
      for (var gx = x + 7 * u; gx < x + w; gx += 10 * u) s += line(gx, y - 3 * u, gx, y + h + 3 * u, 's-hierro', 2 * u);
      s += rect(x - 6 * u, y + h + 4 * u, w + 12 * u, 6 * u, 'm-piedra');
      if (R() < 0.5) s += geraniums(x, y + h + 4 * u, w, u, R);
    } else {
      s += rect(x - 6 * u, y + h + 4 * u, w + 12 * u, 6 * u, 'm-piedra');
    }
    if (kind !== 'reja' && R() < 0.55) {
      s += rect(x - 5 * u - w * 0.36, y - 3 * u, w * 0.34, h + 6 * u, 'm-verde');
      s += rect(x + w + 5 * u + w * 0.02, y - 3 * u, w * 0.34, h + 6 * u, 'm-verde');
    }
    return s;
  }
  function door(x, y, w, h, u) {
    var s = rect(x - 7 * u, y - 7 * u, w + 14 * u, h + 7 * u, 'm-piedra');
    s += path('M' + f(x) + ' ' + f(y + h) + 'V' + f(y + w / 2) + 'a' + f(w / 2) + ' ' + f(w / 2) + ' 0 0 1 ' + f(w) + ' 0V' + f(y + h) + 'Z', 'm-madera');
    s += line(x + w / 2, y + w * 0.3, x + w / 2, y + h, 'm-sombra s-ink', 1.4);
    s += circ(x + w * 0.42, y + h * 0.55, 2.6 * u, 'm-sol');
    return s;
  }
  function tree(x, ground, hgt, u, seed, cls) {
    var s = path('M' + f(x - 7 * u) + ' ' + f(ground) + 'C' + f(x - 4 * u) + ' ' + f(ground - hgt * 0.4) + ' ' + f(x - 9 * u) + ' ' + f(ground - hgt * 0.6) + ' ' + f(x - 2 * u) + ' ' + f(ground - hgt * 0.7) + 'L' + f(x + 4 * u) + ' ' + f(ground - hgt * 0.68) + 'C' + f(x + 6 * u) + ' ' + f(ground - hgt * 0.5) + ' ' + f(x + 5 * u) + ' ' + f(ground - hgt * 0.3) + ' ' + f(x + 8 * u) + ' ' + f(ground) + 'Z', cls ? cls : 'm-madera');
    var R = rng(seed), cy = ground - hgt * 0.78, r = hgt * 0.3;
    s += path(blob(x, cy, r * 1.05, seed, 0.18), cls || 'm-hoja');
    for (var i = 0; i < 4; i++) s += path(blob(x + (R() - 0.5) * r * 1.3, cy + (R() - 0.6) * r * 0.9, r * (0.38 + R() * 0.2), seed + i + 1, 0.25), cls || 'm-hoja2');
    return s;
  }
  function sidewalk(w, h, gnd, u) {
    var s = rect(0, h - gnd, w, gnd, 'm-acera') + rect(0, h - gnd, w, 4 * u, 'm-sombra');
    for (var x = 30 * u; x < w; x += 90 * u) s += line(x, h - gnd + 6 * u, x - 14 * u, h, 'm-sombra s-ink', 1);
    return s;
  }
  function building(x, top, w, base, u, R, o) {
    var s = '', bh = base - top;
    s += rect(x, top, w, bh, o.wall);
    if (o.roof !== 'flat') s += tiles(x, top, w, u); else s += rect(x - 4 * u, top - 8 * u, w + 8 * u, 8 * u, 'm-cal2');
    if (o.chimney) { s += rect(x + w * o.chimney, top - 44 * u, 20 * u, 30 * u, o.wall); s += rect(x + w * o.chimney - 3 * u, top - 48 * u, 26 * u, 6 * u, 'm-teja'); }
    var zh = Math.min(bh * 0.1, 54 * u);
    s += rect(x, base - zh, w, zh, o.zocalo || 'm-cal2');
    if (o.zocalo === 'm-azul') for (var tx = x + 6 * u; tx < x + w - 10 * u; tx += 22 * u) s += rect(tx, base - zh + 6 * u, 14 * u, zh - 12 * u, 'm-cal', 2 * u);
    var floors = o.floors || 2, gh = bh * (o.groundShare || 0.36), fh = (bh - gh - 16 * u) / floors;
    var cols = Math.max(1, Math.round(w / (o.colW || 190) / u)), cw = w / cols;
    for (var fl = 0; fl < floors; fl++) {
      var wy = top + 22 * u + fl * fh + fh * 0.14, wh = fh * 0.62;
      for (var c = 0; c < cols; c++) {
        var ww = Math.min(cw * 0.44, 92 * u), wx = x + c * cw + (cw - ww) / 2;
        s += window1(wx, wy, ww, wh, u, R, fl === floors - 1 && R() < 0.35 ? 'reja' : (R() < 0.7 ? 'balcon' : 'plain'));
      }
    }
    return { svg: s, groundTop: base - gh, cols: cols, cw: cw };
  }

  /* -------------------------------------------------------------- props held by the neighbours */
  function wateringCan(hx, hy, w) {
    var k = w / 6;
    // Body below the hand, spout to the right; the drops fall from the spout when it tilts.
    var s = rect(hx - 9 * k, hy + 2 * k, 20 * k, 15 * k, 'm-verde', 3 * k) + path('M' + f(hx + 10 * k) + ' ' + f(hy + 8 * k) + 'L' + f(hx + 26 * k) + ' ' + f(hy - 2 * k) + 'l' + f(2 * k) + ' ' + f(3 * k) + 'L' + f(hx + 11 * k) + ' ' + f(hy + 13 * k) + 'Z', 'm-verde');
    s += path('M' + f(hx - 6 * k) + ' ' + f(hy + 2 * k) + 'Q' + f(hx + 1 * k) + ' ' + f(hy - 7 * k) + ' ' + f(hx + 8 * k) + ' ' + f(hy + 2 * k), 's-hierro', 1.6 * k);
    var drops = '';
    for (var i = 0; i < 5; i++) drops += ell(hx + 28 * k + i * 1.5 * k, hy + 6 * k + i * 7 * k, 1.3 * k, 2.4 * k, 'm-agua');
    return g('can', s + g('drops', drops));
  }
  function lamp(hx, hy, w) {
    var k = w / 6;
    return g('lampara', path('M' + f(hx - 10 * k) + ' ' + f(hy - 18 * k) + 'L' + f(hx + 10 * k) + ' ' + f(hy - 18 * k) + 'L' + f(hx + 14 * k) + ' ' + f(hy - 4 * k) + 'L' + f(hx - 14 * k) + ' ' + f(hy - 4 * k) + 'Z', 'm-ocre') + rect(hx - 1.5 * k, hy - 4 * k, 3 * k, 12 * k, 'm-hierro') + rect(hx - 7 * k, hy + 7 * k, 14 * k, 3 * k, 'm-hierro', 1.5 * k));
  }
  function pot(hx, hy, w) {
    var k = w / 6;
    return g('maceta', path('M' + f(hx - 9 * k) + ' ' + f(hy - 4 * k) + 'H' + f(hx + 9 * k) + 'L' + f(hx + 6 * k) + ' ' + f(hy + 10 * k) + 'H' + f(hx - 6 * k) + 'Z', 'm-almagra') + path(blob(hx, hy - 10 * k, 9 * k, 77, 0.35), 'm-hoja') + circ(hx - 3 * k, hy - 14 * k, 2.4 * k, 'm-geranio') + circ(hx + 4 * k, hy - 10 * k, 2.4 * k, 'm-geranio'));
  }
  function ladderH(x, y, len, u, cls) {
    // A ladder carried flat: two rails and rungs.
    var s = rect(x, y, len, 5 * u, 'm-madera', 2 * u) + rect(x, y + 26 * u, len, 5 * u, 'm-madera', 2 * u);
    for (var rx = x + 10 * u; rx < x + len; rx += 26 * u) s += rect(rx, y, 4 * u, 30 * u, 'm-madera');
    return g(cls || '', s);
  }

  /* -------------------------------------------------------------- the street, panel by panel */
  // kind: huerto, herramientas, club, plaza. phone draws the same street for a 390 px screen.
  function facade(kind, w, h, seed, phone) {
    var u = Math.max(0.5, Math.min(1.25, h / 760)), R = rng(seed), gnd = Math.min(h * 0.09, 64 * u), base = h - gnd, s = '';
    var fig = Math.min(h * 0.27, 220 * u);
    if (kind === 'huerto') {
      // A whitewashed party wall where the association painted the street's name, then the garden
      // behind a low wall with its gate thrown open: beds, canes, sunflowers, the fig tree, Carmen.
      var mw = w * (phone ? 0.5 : 0.4), top = h * 0.02;
      s += rect(0, top, mw, base - top, 'm-cal') + rect(0, top - 12 * u, mw + 6 * u, 14 * u, 'm-teja');
      for (var b = 0; b < 7; b++) s += rect(mw * 0.36 + R() * (mw * 0.5), base - h * (0.12 + R() * 0.2), (24 + R() * 40) * u, (10 + R() * 12) * u, 'm-ladrillo', 2 * u);
      s += line(mw - 22 * u, top, mw - 22 * u, base, 's-hierro', 4 * u);
      s += rect(0, base - 40 * u, mw, 40 * u, 'm-almagra');
      // The azulejo street sign at the corner.
      var sx = mw - 150 * u, sy = h * 0.66;
      s += rect(sx, sy, 118 * u, 42 * u, 'm-cal2', 4 * u) + '<rect x="' + f(sx + 4 * u) + '" y="' + f(sy + 4 * u) + '" width="' + f(110 * u) + '" height="' + f(34 * u) + '" rx="3" class="s-ink" stroke-width="' + f(2 * u) + '"/>';
      s += text(sx + 59 * u, sy + 28 * u, 15 * u, 'svg-sign', 'C/ Moradas');
      // A bench against the wall, and an old man reading on it.
      var bx = mw * 0.18;
      s += rect(bx, base - 46 * u, 150 * u, 9 * u, 'm-madera', 3 * u) + rect(bx + 8 * u, base - 37 * u, 8 * u, 37 * u, 'm-hierro') + rect(bx + 134 * u, base - 37 * u, 8 * u, 37 * u, 'm-hierro');
      // The garden.
      var gx = mw, gw = w - mw, wallH = h * 0.1, wallTop = base - wallH;
      s += rect(gx, h * 0.62, gw, base - h * 0.62, 'm-tierra');
      s += tree(gx + gw * 0.84, base - h * 0.04, h * 0.78, u, seed + 7);
      s += label(gx + gw * 0.76, base - h * 0.74, 22 * u, 'la higuera');
      // Raised beds behind the wall, in two rows, with lettuces, tomato canes and beans.
      for (var row = 0; row < 2; row++) {
        var by = base - h * (0.14 + row * 0.07), bh = h * 0.05, n = phone ? 4 : 5;
        for (var i = 0; i < n; i++) {
          var bw = gw * 0.13, bxx = gx + gw * (0.05 + i * 0.16) + row * gw * 0.06;
          if (bxx + bw > gx + gw * 0.92) continue;
          s += rect(bxx, by, bw, bh, 'm-madera', 2 * u) + rect(bxx + 4 * u, by + 3 * u, bw - 8 * u, 6 * u, 'm-tierra');
          var crop = (i + row) % 3;
          if (crop === 0) for (var l = 0; l < 4; l++) s += path(blob(bxx + bw * (0.15 + l * 0.23), by - 6 * u, 11 * u, i * 5 + l + row, 0.3), l % 2 ? 'm-hoja' : 'm-hoja2');
          else if (crop === 1) for (var c = 0; c < 3; c++) {
            var cx = bxx + bw * (0.2 + c * 0.3);
            s += line(cx, by - h * 0.17, cx, by, 's-madera', 2.4 * u) + path(blob(cx, by - h * 0.1, 15 * u, i + c + row * 7, 0.4), 'm-hoja');
            s += circ(cx + 6 * u, by - h * 0.08, 5 * u, 'm-geranio') + circ(cx - 5 * u, by - h * 0.13, 4.5 * u, 'm-geranio');
          } else {
            s += line(bxx + bw * 0.2, by, bxx + bw * 0.5, by - h * 0.2, 's-madera', 2.4 * u) + line(bxx + bw * 0.8, by, bxx + bw * 0.5, by - h * 0.2, 's-madera', 2.4 * u);
            for (var bn = 0; bn < 5; bn++) s += path(blob(bxx + bw * (0.28 + (bn % 2) * 0.44), by - h * (0.03 + bn * 0.034), 7 * u, bn + i, 0.4), 'm-hoja2');
          }
        }
      }
      // A vine pergola over the middle of the garden, and the water tank.
      var pgx0 = gx + gw * 0.08, pgx1 = gx + gw * (phone ? 0.62 : 0.6), pgy = base - h * 0.44;
      for (var pp = 0; pp < 4; pp++) { var ppx = pgx0 + (pgx1 - pgx0) * pp / 3; s += rect(ppx - 5 * u, pgy, 10 * u, base - h * 0.1 - pgy, 'm-madera'); }
      s += rect(pgx0 - 20 * u, pgy - 8 * u, pgx1 - pgx0 + 40 * u, 12 * u, 'm-madera', 3 * u);
      for (var vl = 0; vl < 16; vl++) {
        var vx = pgx0 + (pgx1 - pgx0) * (vl / 15);
        s += path(blob(vx, pgy - 6 * u + (vl % 3) * 6 * u, (18 + (vl % 4) * 5) * u, 90 + vl, 0.32), vl % 2 ? 'm-hoja' : 'm-hoja2');
        if (vl % 3 === 1) for (var gr = 0; gr < 5; gr++) s += circ(vx - 6 * u + (gr % 2) * 8 * u, pgy + 14 * u + gr * 6 * u, 4.2 * u, 'm-berenjena');
      }
      var tkx = gx + gw * (phone ? 0.7 : 0.66);
      s += rect(tkx, base - h * 0.36, 70 * u, 64 * u, 'm-azul', 6 * u) + rect(tkx + 6 * u, base - h * 0.36 + 64 * u, 6 * u, h * 0.36 - 64 * u - h * 0.1, 'm-hierro') + rect(tkx + 58 * u, base - h * 0.36 + 64 * u, 6 * u, h * 0.36 - 64 * u - h * 0.1, 'm-hierro');
      s += line(tkx + 35 * u, base - h * 0.36 + 64 * u, tkx + 35 * u, base - h * 0.16, 's-hierro', 2.5 * u);
      // Sunflowers along the wall.
      for (var sf = 0; sf < 4; sf++) {
        var sfx = gx + gw * (0.03 + sf * 0.045), sfy = wallTop - h * (0.2 + (sf % 2) * 0.05);
        s += line(sfx, sfy, sfx, wallTop, 's-madera', 2.4 * u) + circ(sfx, sfy, 15 * u, 'm-sol') + circ(sfx, sfy, 6 * u, 'm-madera');
      }
      // The low front wall, cut by a wide open gate.
      var gtx = gx + gw * (phone ? 0.42 : 0.4), gtw = Math.min(gw * 0.26, 300 * u);
      s += rect(gx, wallTop, gtx - gx, wallH, 'm-cal') + rect(gtx + gtw, wallTop, gx + gw - gtx - gtw, wallH, 'm-cal');
      s += rect(gx, wallTop - 7 * u, gtx - gx, 9 * u, 'm-piedra') + rect(gtx + gtw, wallTop - 7 * u, gx + gw - gtx - gtw, 9 * u, 'm-piedra');
      s += rect(gtx - 14 * u, wallTop - 40 * u, 14 * u, wallH + 40 * u, 'm-piedra') + rect(gtx + gtw, wallTop - 40 * u, 14 * u, wallH + 40 * u, 'm-piedra');
      // Gate leaves thrown open against the wall (foreshortened).
      var leaf = function (x0, dir) {
        var d = 'M' + f(x0) + ' ' + f(wallTop - 30 * u) + 'L' + f(x0 + dir * 34 * u) + ' ' + f(wallTop - 18 * u) + 'L' + f(x0 + dir * 34 * u) + ' ' + f(base + 6 * u) + 'L' + f(x0) + ' ' + f(base) + 'Z';
        var bars = '';
        for (var k = 1; k < 5; k++) bars += line(x0 + dir * k * 7 * u, wallTop - 28 * u + k * 2.4 * u, x0 + dir * k * 7 * u, base + k * 1.2 * u, 's-hierro', 2 * u);
        return path(d, 'm-sombra') + bars + path(d, 's-hierro', 2.4 * u);
      };
      s += leaf(gtx, 1) + leaf(gtx + gtw, -1);
      s += rect(gtx, base - 4 * u, gtw, 4 * u, 'm-piedra');
      // Neighbours: Carmen at the gate with the can (it tilts as you walk past), a man hoeing, a child.
      var cy = base + 2 * u, cxm = gtx + gtw * 0.5;
      s += person(cxm, cy, fig, { top: 'm-hoja2', legs: 'm-ocre', skin: 'm-piel3', hair: 'm-canas', bun: true, dress: true, apron: 'm-cal2', armL: 14, armR: 26, clsR: 'g-can', propR: wateringCan, cls: 'fig-carmen' });
      s += label(cxm - fig * 0.42, cy - fig * 1.06, 24 * u, 'Carmen, 71');
      s += person(gx + gw * 0.69, base - h * 0.14, fig * 0.82, { top: 'm-azul', legs: 'm-hierro', skin: 'm-piel2', cap: 'm-geranio', armL: 40, armR: -20, clsL: 'g-hoe', propL: function (hx, hy, ww) { return line(hx, hy, hx + 70 * u, hy + 66 * u, 's-madera', 4 * u) + rect(hx + 62 * u, hy + 60 * u, 22 * u, 8 * u, 'm-hierro'); } });
      if (!phone || gw > 300) s += person(gx + gw * 0.2, cy, fig * 0.55, { kid: true, top: 'm-geranio', legs: 'm-azul', skin: 'm-piel2', armR: 50, clsR: 'g-wave' });
      // The old reader on the bench by the wall.
      s += person(bx + 70 * u, base - 4 * u, fig * 0.92, { top: 'm-ocre', legs: 'm-madera', skin: 'm-piel1', hair: 'm-canas', armL: -30, armR: -30 });
    } else if (kind === 'herramientas') {
      var bh2 = building(0, h * 0.08, w, base, u, R, { wall: 'm-almagra', floors: 3, colW: 170, chimney: 0.2, zocalo: 'm-hierro', groundShare: 0.3 });
      s += bh2.svg;
      var dx = w * 0.1, dw = 130 * u, dy = bh2.groundTop + 30 * u;
      s += rect(dx - 8 * u, dy - 8 * u, dw + 16 * u, base - dy + 8 * u, 'm-piedra') + rect(dx, dy, dw, base - dy, 'm-luz');
      // The pegboard inside the open door, then the sign.
      s += line(dx + 26 * u, dy + 26 * u, dx + 26 * u, dy + 100 * u, 's-madera', 4 * u) + rect(dx + 16 * u, dy + 18 * u, 20 * u, 12 * u, 'm-hierro');
      s += line(dx + 60 * u, dy + 22 * u, dx + 60 * u, dy + 112 * u, 's-madera', 4 * u) + path('M' + f(dx + 50 * u) + ' ' + f(dy + 112 * u) + 'h' + f(20 * u) + 'l-' + f(10 * u) + ' ' + f(22 * u) + 'z', 'm-hierro');
      s += path('M' + f(dx + 84 * u) + ' ' + f(dy + 30 * u) + 'h' + f(26 * u) + 'v' + f(58 * u) + 'h-' + f(26 * u) + 'z', 'm-hierro');
      s += rect(dx - 10 * u, dy - 62 * u, dw + 20 * u, 40 * u, 'm-cal', 3 * u) + text(dx + dw / 2, dy - 36 * u, 16 * u, 'svg-sign', 'Herramientas');
      // Lola walks out with the four metre ladder on her shoulder; it passes as you walk.
      var lx = dx + dw * 0.5 + w * 0.22, ly = base + 2 * u;
      s += g('g-ladder', ladderH(lx - fig * 1.5, ly - fig * 0.83, fig * 2.4, u) + person(lx, ly, fig, { top: 'm-verde', legs: 'm-hierro', skin: 'm-piel1', hair: 'm-canas', walk: true, armL: 160, armR: 150, apron: 'm-ocre' }) + label(lx + fig * 0.3, ly - fig * 1.08, 24 * u, 'Lola'));
      // A neighbour comes back with the drill.
      s += person(w * 0.82, ly, fig * 0.95, { top: 'm-ocre', legs: 'm-azul', skin: 'm-piel2', hair: 'm-pelo', walk: true, armR: 18, propR: function (hx, hy, ww) { return rect(hx - 16 * u, hy - 2 * u, 34 * u, 22 * u, 'm-geranio', 3 * u); } });
    } else if (kind === 'club') {
      var b3 = building(0, h * 0.2, w, base, u, R, { wall: 'm-cal', floors: 2, chimney: 0.82, zocalo: 'm-azul', groundShare: 0.44 });
      s += b3.svg;
      var ex = w * (phone ? 0.08 : 0.1), ew = w * (phone ? 0.56 : 0.44), ey = b3.groundTop + 24 * u, eh = (base - ey) * 0.6;
      s += rect(ex - 8 * u, ey - 8 * u, ew + 16 * u, eh + 16 * u, 'm-piedra') + rect(ex, ey, ew, eh, 'm-luz');
      // Inside the lit window: a table edge, six children's heads bent over homework, a volunteer.
      var kids = 6;
      for (var kd = 0; kd < kids; kd++) {
        var kx = ex + ew * (0.1 + kd * 0.13), kh = eh * (0.5 + (kd % 3) * 0.06), col = ['m-geranio', 'm-azul', 'm-hoja2', 'm-ocre', 'm-almagra', 'm-verde'][kd];
        s += path('M' + f(kx - eh * 0.13) + ' ' + f(ey + eh) + 'Q' + f(kx) + ' ' + f(ey + eh - kh * 0.72) + ' ' + f(kx + eh * 0.13) + ' ' + f(ey + eh) + 'Z', col);
        s += circ(kx, ey + eh - kh * 0.78, eh * 0.085, ['m-piel1', 'm-piel2', 'm-piel3'][kd % 3]);
        s += path('M' + f(kx - eh * 0.088) + ' ' + f(ey + eh - kh * 0.78) + 'A' + f(eh * 0.088) + ' ' + f(eh * 0.088) + ' 0 0 1 ' + f(kx + eh * 0.088) + ' ' + f(ey + eh - kh * 0.78) + 'Z', 'm-pelo');
      }
      // One child raises a hand as you pass.
      var rk = ex + ew * 0.49, rky = ey + eh - eh * 0.52 * 0.78 + eh * 0.04;
      s += g('g-hand', capsule(rk + eh * 0.05, rky - eh * 0.32, eh * 0.05, eh * 0.34, 'm-ocre') + circ(rk + eh * 0.075, rky - eh * 0.32, eh * 0.04, 'm-piel2'));
      s += person(ex + ew * 0.88, ey + eh + eh * 0.02, eh * 0.95, { top: 'm-azul', legs: 'm-hierro', skin: 'm-piel2', hair: 'm-pelo', armL: 30, armR: 8, propL: function (hx, hy) { return rect(hx - 10 * u, hy - 14 * u, 22 * u, 28 * u, 'm-cal', 2 * u); } });
      s += rect(ex, ey + eh - 10 * u, ew, 10 * u, 'm-madera');
      // Drawings taped to the top of the glass.
      for (var dr = 0; dr < 4; dr++) {
        var px = ex + 14 * u + dr * (ew / 4), pw = ew / 4 - 26 * u, ph = eh * 0.2;
        s += rect(px, ey + 10 * u, pw, ph, 'm-surface', 2) + circ(px + pw * 0.5, ey + 10 * u + ph * 0.5, ph * 0.26, ['m-sol', 'm-geranio', 'm-hoja2', 'm-azul'][dr]);
      }
      s += label(ex + ew * 0.7, ey - 18 * u, 24 * u, 'Youssef, 23');
      s += door(ex + ew + 44 * u, ey - 10 * u, 74 * u, base - ey + 10 * u, u);
      // A bicycle with a school bag on the handlebar.
      var bkx = w * (phone ? 0.68 : 0.7), bky = base - 26 * u, br = 24 * u;
      s += '<circle cx="' + f(bkx) + '" cy="' + f(bky) + '" r="' + f(br) + '" class="s-hierro" stroke-width="' + f(3 * u) + '"/><circle cx="' + f(bkx + 84 * u) + '" cy="' + f(bky) + '" r="' + f(br) + '" class="s-hierro" stroke-width="' + f(3 * u) + '"/>';
      s += path('M' + f(bkx) + ' ' + f(bky) + 'L' + f(bkx + 32 * u) + ' ' + f(bky - 40 * u) + 'L' + f(bkx + 70 * u) + ' ' + f(bky - 40 * u) + 'L' + f(bkx + 84 * u) + ' ' + f(bky) + 'M' + f(bkx + 32 * u) + ' ' + f(bky - 40 * u) + 'L' + f(bkx + 42 * u) + ' ' + f(bky) + 'L' + f(bkx + 70 * u) + ' ' + f(bky - 40 * u) + 'L' + f(bkx + 66 * u) + ' ' + f(bky - 58 * u), 's-hierro', 3 * u);
      s += rect(bkx + 54 * u, bky - 56 * u, 28 * u, 34 * u, 'm-geranio', 6 * u) + rect(bkx + 58 * u, bky - 46 * u, 20 * u, 4 * u, 'm-almagra');
    } else if (kind === 'plaza') {
      s += rect(0, base - 18 * u, w, 18 * u, 'm-piedra');
      s += tree(w * 0.22, base - 18 * u, h * 0.84, u, seed + 11);
      var lpx = w * 0.9;
      s += line(lpx, base - 18 * u, lpx, h * 0.3, 's-hierro', 5 * u) + rect(lpx - 14 * u, h * 0.3 - 34 * u, 28 * u, 34 * u, 'm-hierro', 4 * u) + rect(lpx - 9 * u, h * 0.3 - 28 * u, 18 * u, 22 * u, 'm-sol', 3 * u);
      var tb = base - 18 * u;
      for (var tt = 0; tt < 2; tt++) {
        var tx2 = w * (0.04 + tt * 0.62), tw = w * 0.24;
        s += rect(tx2, tb - 64 * u, tw, 8 * u, 'm-madera') + line(tx2 + 8 * u, tb - 56 * u, tx2 + 4 * u, tb, 's-madera', 4 * u) + line(tx2 + tw - 8 * u, tb - 56 * u, tx2 + tw - 4 * u, tb, 's-madera', 4 * u);
        s += rect(tx2 + 8 * u, tb - 90 * u, 22 * u, 26 * u, 'm-azul') + rect(tx2 + 32 * u, tb - 80 * u, 30 * u, 16 * u, 'm-geranio') + rect(tx2 + 66 * u, tb - 96 * u, 14 * u, 32 * u, 'm-ocre');
        s += path(blob(tx2 + tw - 22 * u, tb - 82 * u, 14 * u, tt + 4, 0.3), 'm-hoja') + rect(tx2 + tw - 30 * u, tb - 74 * u, 16 * u, 10 * u, 'm-almagra', 2);
      }
      // The swap: a lamp for a pot. Both hands reach out as you walk past (the two arms are classed).
      var ax = w * (phone ? 0.36 : 0.4), bxp = w * (phone ? 0.64 : 0.6);
      s += person(ax, tb, fig, { top: 'm-geranio', legs: 'm-azul', skin: 'm-piel2', hair: 'm-pelo', hairBack: true, dress: true, armR: 62, clsR: 'g-give', propR: lamp, cls: 'fig-a' });
      s += person(bxp, tb, fig * 1.04, { top: 'm-ocre', legs: 'm-hierro', skin: 'm-piel1', hair: 'm-canas', armL: 62, clsL: 'g-take', propL: pot, cls: 'fig-b' });
      s += label((ax + bxp) / 2, tb - fig * 1.12, 22 * u, 'una lámpara por una maceta', -2);
      s += person(w * 0.78, tb, fig * 0.56, { kid: true, top: 'm-hoja2', legs: 'm-azul', skin: 'm-piel3', armR: 24 });
    }
    s += sidewalk(w, h, gnd, u);
    return s;
  }

  /* -------------------------------------------------------------- the street at the foot of the hero, and the footer */
  function row(w, h, seed) {
    var u = Math.max(0.38, Math.min(0.9, h / 520)), R = rng(seed), s = '', x = -30 * u, gnd = Math.max(10, 22 * u), base = h - gnd;
    var walls = ['m-ocre', 'm-cal', 'm-almagra', 'm-rosa', 'm-cal', 'm-ocre'];
    var i = 0;
    while (x < w + 30 * u) {
      var bw = (220 + R() * 200) * u, top = h * (0.06 + R() * 0.26), wall = walls[i % walls.length];
      var b = building(x, top, bw, base, u, R, { wall: wall, floors: R() < 0.5 ? 2 : 3, colW: 150, chimney: R() < 0.5 ? 0.3 + R() * 0.4 : 0, zocalo: R() < 0.4 ? 'm-azul' : 'm-almagra', groundShare: 0.38 });
      s += b.svg;
      s += door(x + bw * (0.2 + R() * 0.5), b.groundTop + 18 * u, 46 * u, base - b.groundTop - 18 * u, u);
      x += bw;
      i++;
    }
    s += sidewalk(w, h, gnd, u);
    return s;
  }

  /* -------------------------------------------------------------- the lot, from above */
  function plan(size) {
    var S = size, R = rng(2009), s = '', m = S * 0.04, inner = S - 2 * m, pieces = [];
    s += rect(0, 0, S, S, 'm-cal2', S * 0.04);
    s += rect(m, m, inner, inner, 'm-tierra', S * 0.02);
    s += rect(S / 2 - S * 0.03, m, S * 0.06, inner, 'm-piedra') + rect(m, S * 0.56, inner, S * 0.05, 'm-piedra');
    s += rect(S / 2 - S * 0.07, S - m - 2, S * 0.14, m + 4, 'm-piedra');
    var cols = 6, rows = 7, gw = inner / cols, gh = inner / rows, n = 0, beds = '';
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      if ((r < 2 && c > 3) || (r === 6 && c === 0)) continue;
      if (n >= 38) continue;
      var x = m + c * gw + gw * 0.12 + (c >= 3 ? S * 0.02 : -S * 0.005), y = m + r * gh + gh * 0.14 + (r >= 4 ? S * 0.02 : 0);
      var bw = gw * 0.74, bh = gh * 0.62, gg = '';
      gg += rect(x, y, bw, bh, 'm-madera', 3) + rect(x + 3, y + 3, bw - 6, bh - 6, 'm-tierra', 2);
      var k = 2 + Math.floor(R() * 3);
      for (var p = 0; p < k; p++) gg += path(blob(x + bw * (0.2 + 0.6 * (p / Math.max(1, k - 1))), y + bh / 2, Math.min(bw, bh) * (0.2 + R() * 0.1), n * 7 + p, 0.3), R() < 0.5 ? 'm-hoja' : 'm-hoja2');
      if (R() < 0.4) gg += circ(x + bw * 0.6, y + bh * 0.4, S * 0.006, 'm-geranio') + circ(x + bw * 0.35, y + bh * 0.62, S * 0.006, 'm-geranio');
      beds += '<g class="bed" data-i="' + n + '">' + gg + '</g>';
      n++;
    }
    beds += '<g class="bed" data-i="38">' + path(blob(m + inner * 0.84, m + inner * 0.15, inner * 0.15, 41, 0.2), 'm-hoja') + path(blob(m + inner * 0.8, m + inner * 0.12, inner * 0.08, 42, 0.3), 'm-hoja2') + '</g>';
    beds += '<g class="bed" data-i="39">' + rect(m + gw * 0.15, m + 6 * gh + gh * 0.2, gw * 0.7, gh * 0.55, 'm-madera', 2) + line(m + gw * 0.38, m + 6 * gh + gh * 0.2, m + gw * 0.38, m + 6 * gh + gh * 0.75, 'm-sombra s-ink', 2) + '</g>';
    s += beds;
    var rub = '';
    for (var i = 0; i < 46; i++) {
      var rx = m + R() * inner, ry = m + R() * inner, rr = S * (0.012 + R() * 0.04);
      var ang = Math.atan2(ry - S / 2, rx - S / 2) + (R() - 0.5) * 0.6, dist = S * (0.7 + R() * 0.5);
      pieces.push({ dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist, rot: (R() - 0.5) * 300 });
      rub += '<path d="' + blob(rx, ry, rr, 300 + i, 0.45) + '" class="rubble ' + (R() < 0.5 ? 'm-escombro' : 'm-escombro2') + '" data-i="' + i + '"/>';
    }
    s += rub;
    return { svg: s, pieces: pieces };
  }

  /* -------------------------------------------------------------- number 14, the screen the camera pushes into */
  // d: the doorway in px {x, y, w, h}. The wall is one path with the doorway cut out, so what is drawn
  // behind it (the local) shows through once the shutter rolls up.
  function f14(w, h, d, phone) {
    var u = Math.max(0.55, Math.min(1.3, h / 760)), R = rng(1414), s = '';
    var gnd = h * 0.07, base = h - gnd, top = h * (phone ? 0.24 : 0.2);
    var X0 = 0, X1 = w;
    s += path('M' + f(X0) + ' ' + f(top) + 'H' + f(X1) + 'V' + f(base) + 'H' + f(X0) + 'Z' + 'M' + f(d.x) + ' ' + f(d.y) + 'V' + f(d.y + d.h) + 'H' + f(d.x + d.w) + 'V' + f(d.y) + 'Z', 'm-rosa', 0) .replace('/>', ' fill-rule="evenodd"/>');
    s += tiles(X0, top, X1 - X0, u * 1.4);
    s += rect(X0, top + 2 * u, X1 - X0, 10 * u, 'm-cal2');
    // Upper floor: windows with balconies.
    var wy = top + (d.y - top) * 0.12, wh = (d.y - top) * 0.5, ww = Math.min(110 * u, w * 0.09);
    var xs = phone ? [w * 0.12, w * 0.74] : [w * 0.08, w * 0.3, d.x + d.w * 0.5 - ww / 2, w * 0.88];
    xs.forEach(function (x, i) { s += window1(x, wy, ww, wh, u, R, i % 2 ? 'balcon' : 'reja'); });
    // Zócalo of azulejo, cut by the doorway.
    var zt = base - h * 0.08, tiles2 = '';
    s += rect(X0, zt, d.x - X0, base - zt, 'm-azul') + rect(d.x + d.w, zt, X1 - d.x - d.w, base - zt, 'm-azul');
    for (var tx = X0 + 8 * u; tx < X1; tx += 30 * u) { if (tx + 22 * u > d.x - 16 * u && tx < d.x + d.w + 16 * u) continue; tiles2 += rect(tx, zt + 8 * u, 22 * u, base - zt - 16 * u, 'm-cal', 3 * u) + circ(tx + 11 * u, (zt + base) / 2, 5 * u, 'm-azul'); }
    s += tiles2;
    // The stone frame and the shutter's box above the doorway.
    s += path('M' + f(d.x - 20 * u) + ' ' + f(d.y - 54 * u) + 'H' + f(d.x + d.w + 20 * u) + 'V' + f(base) + 'H' + f(d.x + d.w) + 'V' + f(d.y) + 'H' + f(d.x) + 'V' + f(base) + 'H' + f(d.x - 20 * u) + 'Z', 'm-piedra');
    s += rect(d.x - 4 * u, d.y - 44 * u, d.w + 8 * u, 40 * u, 'm-verde');
    for (var sl = d.y - 38 * u; sl < d.y - 8 * u; sl += 8 * u) s += line(d.x, sl, d.x + d.w, sl, 'm-sombra s-ink', 1.2);
    // Light from the doorway: a trapezoid on the pavement and a glow on the wall (shown by --light).
    s += g('luz-suelo', path('M' + f(d.x) + ' ' + f(base) + 'H' + f(d.x + d.w) + 'L' + f(d.x + d.w * 1.5) + ' ' + f(h) + 'H' + f(d.x - d.w * 0.5) + 'Z', 'm-luzsuelo'));
    // The number tile above the doorway's right corner.
    var nx = d.x + d.w + 26 * u, ny = d.y - 120 * u;
    s += rect(nx, ny, 56 * u, 56 * u, 'm-surface', 4 * u) + '<rect x="' + f(nx + 4 * u) + '" y="' + f(ny + 4 * u) + '" width="' + f(48 * u) + '" height="' + f(48 * u) + '" rx="3" class="s-ink" stroke-width="' + f(2 * u) + '"/>';
    s += text(nx + 28 * u, ny + 38 * u, 26 * u, 'svg-sign', '14');
    s += geraniums(d.x - 150 * u, base, 100 * u, u * 1.3, R) + geraniums(d.x + d.w + 160 * u, base, 70 * u, u * 1.3, R);
    s += rect(X0, base, X1 - X0, gnd, 'm-acera') + rect(X0, base, X1 - X0, 4 * u, 'm-sombra');
    // A bench on the left, low enough to stay under the headline once the camera is in.
    var bx = d.x - w * 0.3;
    if (!phone) s += rect(bx, base - 34 * u, 150 * u, 8 * u, 'm-madera', 3 * u) + rect(bx + 8 * u, base - 26 * u, 8 * u, 26 * u, 'm-hierro') + rect(bx + 134 * u, base - 26 * u, 8 * u, 26 * u, 'm-hierro');
    // Lola at the chain, on the right of the doorway: her arm pulls as the shutter rises.
    var fig = d.h * 0.86, chx = d.x + d.w - 10 * u;
    s += line(chx, d.y - 4 * u, chx, d.y + d.h * 0.62, 's-hierro', 2.2 * u);
    // Neighbours waiting at six: one brings the ladder back, a child with a school bag.
    s += person(d.x + d.w + fig * 1.15, base + 2 * u, fig * 0.98, { top: 'm-ocre', legs: 'm-azul', skin: 'm-piel2', hair: 'm-pelo', armL: 12, armR: 170, propR: function (hx, hy) { return line(hx, hy, hx - 6 * u, hy + fig * 1.1, 's-madera', 5 * u) + line(hx + 22 * u, hy, hx + 16 * u, hy + fig * 1.1, 's-madera', 5 * u); } });
    s += person(d.x + d.w + fig * 0.72, base + 2 * u, fig * 0.6, { kid: true, top: 'm-hoja2', legs: 'm-azul', skin: 'm-piel3', bag: 'm-geranio', armL: 10, armR: 40, clsR: 'g-wave' });
    s += person(d.x + d.w + fig * 0.2, base + 2 * u, fig, { top: 'm-verde', legs: 'm-hierro', skin: 'm-piel1', hair: 'm-canas', apron: 'm-ocre', armL: 150, clsL: 'g-chain' });
    s += label(d.x + d.w + fig * 0.42, base - fig * 1.08, 26 * u, 'Lola');
    return s;
  }
  // The local seen from inside, its back wall: bulbs, the pegboard with the 212 tools, the long table
  // with notebooks, tomatoes and the members' ledger. Drawn for a full screen; the camera reaches it.
  function interior(w, h, phone) {
    var u = Math.max(0.55, Math.min(1.3, h / 760)), s = '', fl = h * 0.86;
    s += rect(0, 0, w, h, 'm-luzpared');
    s += rect(0, fl, w, h - fl, 'm-suelo') + rect(0, fl, w, 6 * u, 'm-sombra');
    // A string of bulbs.
    var bulbs = '';
    for (var i = 0; i <= 12; i++) {
      var t = i / 12, bx = w * (0.02 + t * 0.96), by = h * 0.17 + Math.sin(t * Math.PI) * h * 0.05;
      bulbs += line(bx, by - 10 * u, bx, by, 's-hierro', 1.5 * u) + circ(bx, by + 6 * u, 8 * u, 'm-bombilla');
    }
    s += path('M0 ' + f(h * 0.16) + 'Q' + f(w / 2) + ' ' + f(h * 0.27) + ' ' + f(w) + ' ' + f(h * 0.16), 's-hierro', 1.5 * u) + bulbs;
    // The pegboard with the tools, at full contrast.
    var px = phone ? w * 0.06 : w * 0.05, pw = phone ? w * 0.88 : w * 0.42, py = h * (phone ? 0.3 : 0.3), ph = h * (phone ? 0.3 : 0.42);
    s += rect(px, py, pw, ph, 'm-tablero', 6 * u);
    for (var yy = py + 18 * u; yy < py + ph; yy += 26 * u) for (var xx = px + 18 * u; xx < px + pw; xx += 26 * u) s += circ(xx, yy, 2.2 * u, 'm-peg');
    var T = 'm-tool', k = Math.min(pw / 560, ph / 420);
    var tool = function (d) { return '<path d="' + d + '" class="' + T + '" transform="translate(' + f(px + 20 * k) + ' ' + f(py + 20 * k) + ') scale(' + f(k) + ')"/>'; };
    s += tool('M40 20h14v150h-14z M14 10h66v26h-66z');
    s += tool('M120 20h22v40h120l-20 30h-102z M120 12h30v56h-30z');
    s += tool('M300 10h12v170h-12z M286 180h40l-4 70c-6 18 -26 18 -32 0z');
    s += tool('M380 20c-30 10 -30 60 0 70l40 90 12 -6 -36 -88c24 -10 24 -60 -16 -66z M440 20c30 10 30 60 0 70l-40 90 -12 -6 36 -88c-24 -10 -24 -60 16 -66z');
    s += tool('M40 230h110c20 0 30 30 30 60v40c0 20 -10 30 -30 30h-110c-20 0 -30 -10 -30 -30v-40c0 -30 10 -60 30 -60z M180 260l90 -50 8 14 -84 58z');
    s += tool('M200 300h100l20 30h-30v20h-50v-20h-40z M260 350h26v40h-26z');
    s += tool('M470 120h12v270h-12z M440 110h70v14h-70z');
    // The empty hook where the ladder hangs: it is out, 61 times this year.
    s += text(px + pw * 0.5, phone ? py - 12 * u : py + ph + 34 * u, 20 * u, 'svg-hand', 'la escalera, fuera (61 veces)', -2);
    // The loans of the year, chalked as tally marks under the board (js/raiz.js draws them in).
    var tx = px + 6 * u, tyy = py + ph + 52 * u, gwid = 30 * u, rowsT = phone ? 0 : 2, perRow = Math.floor((pw - 12 * u) / gwid);
    for (var rT = 0; rT < rowsT; rT++) for (var gT = 0; gT < perRow; gT++) {
      var gx0 = tx + gT * gwid, gy0 = tyy + rT * 30 * u, marks = '';
      for (var m = 0; m < 4; m++) marks += line(gx0 + m * 5 * u, gy0, gx0 + m * 5 * u + 1.5 * u, gy0 + 20 * u, 's-tiza', 2 * u);
      marks += line(gx0 - 3 * u, gy0 + 14 * u, gx0 + 20 * u, gy0 + 5 * u, 's-tiza', 2 * u);
      s += '<g class="tally">' + marks + '</g>';
    }
    // The long table, and the people at it.
    var ty = fl - h * 0.12, tx0 = phone ? w * 0.04 : w * 0.5, tx1 = w * 0.96;
    s += person(tx0 + (tx1 - tx0) * 0.3, ty + h * 0.06, h * 0.3, { top: 'm-azul', legs: 'm-hierro', skin: 'm-piel2', hair: 'm-pelo', armL: 40, armR: 40 });
    s += person(tx0 + (tx1 - tx0) * 0.62, ty + h * 0.06, h * 0.22, { kid: true, top: 'm-geranio', legs: 'm-azul', skin: 'm-piel3', armL: 30, armR: 60 });
    s += person(tx0 + (tx1 - tx0) * 0.84, ty + h * 0.06, h * 0.21, { kid: true, top: 'm-hoja2', legs: 'm-azul', skin: 'm-piel1', armL: 40, armR: 30 });
    s += rect(tx0, ty, tx1 - tx0, 12 * u, 'm-madera', 3 * u) + rect(tx0 + 14 * u, ty + 12 * u, 10 * u, fl - ty - 12 * u, 'm-madera') + rect(tx1 - 24 * u, ty + 12 * u, 10 * u, fl - ty - 12 * u, 'm-madera');
    // Notebooks, a tray of tomatoes, the ledger.
    for (var nb = 0; nb < 4; nb++) s += rect(tx0 + (tx1 - tx0) * (0.08 + nb * 0.12), ty - 8 * u, 40 * u, 8 * u, ['m-azul', 'm-geranio', 'm-hoja2', 'm-ocre'][nb], 1.5 * u);
    var trx = tx0 + (tx1 - tx0) * 0.62;
    s += rect(trx, ty - 10 * u, 90 * u, 10 * u, 'm-madera', 2 * u);
    for (var tm = 0; tm < 6; tm++) s += circ(trx + 12 * u + tm * 13 * u, ty - 16 * u - (tm % 2) * 6 * u, 8 * u, 'm-geranio');
    var lgx = tx0 + (tx1 - tx0) * 0.82;
    s += path('M' + f(lgx) + ' ' + f(ty) + 'L' + f(lgx + 50 * u) + ' ' + f(ty - 6 * u) + 'L' + f(lgx + 100 * u) + ' ' + f(ty) + 'L' + f(lgx + 100 * u) + ' ' + f(ty - 4 * u) + 'L' + f(lgx + 50 * u) + ' ' + f(ty - 10 * u) + 'L' + f(lgx) + ' ' + f(ty - 4 * u) + 'Z', 'm-cal');
    return s;
  }

  /* -------------------------------------------------------------- inside: the back wall, piece by piece */
  function coats(w, h, phone) {
    // 46 small coats on a rail of hooks, school bags below on a bench.
    var u = Math.max(0.55, Math.min(1.3, h / 760)), s = '', fl = h * 0.86, R = rng(46);
    var y0 = h * (phone ? 0.22 : 0.3), rows = phone ? 4 : 2, perRow = Math.ceil(46 / rows), cw = w * 0.92 / perRow, x0 = w * 0.04;
    var cols = ['m-geranio', 'm-azul', 'm-hoja2', 'm-ocre', 'm-almagra', 'm-verde', 'm-rosa', 'm-sol'];
    for (var r = 0; r < rows; r++) {
      var ry = y0 + r * h * (phone ? 0.13 : 0.2);
      s += rect(x0, ry - 6 * u, w * 0.92, 7 * u, 'm-madera', 3 * u);
      for (var i = 0; i < perRow && r * perRow + i < 46; i++) {
        var cx = x0 + (i + 0.5) * cw, cwid = cw * 0.8, chh = h * (phone ? 0.1 : 0.15) * (0.85 + R() * 0.2), col = cols[Math.floor(R() * cols.length)];
        s += circ(cx, ry, 2.6 * u, 'm-hierro');
        s += path('M' + f(cx - cwid * 0.28) + ' ' + f(ry + 6 * u) + 'L' + f(cx + cwid * 0.28) + ' ' + f(ry + 6 * u) + 'L' + f(cx + cwid * 0.5) + ' ' + f(ry + chh) + 'L' + f(cx - cwid * 0.5) + ' ' + f(ry + chh) + 'Z', col);
        s += rect(cx - 0.8 * u, ry + 10 * u, 1.6 * u, chh - 14 * u, 'm-sombra');
      }
    }
    // Bench and bags.
    var by = fl - h * 0.09;
    s += rect(w * 0.04, by, w * 0.92, 10 * u, 'm-madera', 3 * u) + rect(w * 0.06, by + 10 * u, 10 * u, fl - by - 10 * u, 'm-madera') + rect(w * 0.92, by + 10 * u, 10 * u, fl - by - 10 * u, 'm-madera');
    for (var b = 0; b < (phone ? 5 : 9); b++) { var bx = w * (0.08 + b * (phone ? 0.17 : 0.1)); s += rect(bx, by - 40 * u, 34 * u, 40 * u, cols[(b * 3) % cols.length], 8 * u) + rect(bx + 6 * u, by - 28 * u, 22 * u, 5 * u, 'm-sombra'); }
    s += rect(0, fl, w, h - fl, 'm-suelo') + rect(0, fl, w, 6 * u, 'm-sombra');
    return s;
  }
  function crates(w, h, phone) {
    var u = Math.max(0.55, Math.min(1.3, h / 760)), s = '', fl = h * 0.86, R = rng(21);
    var cw = Math.min(w * (phone ? 0.27 : 0.15), 170 * u), ch = cw * 0.55, x0 = w * (phone ? 0.06 : 0.08), stacks = phone ? 3 : 4;
    var prod = [['m-geranio', 1], ['m-hoja', 1.3], ['m-berenjena', 1.1], ['m-sol', 0.9], ['m-hoja2', 1.2]];
    for (var st = 0; st < stacks; st++) {
      var n = [5, 6, 4, 3][st];
      for (var k = 0; k < n; k++) {
        var x = x0 + st * cw * 1.06, y = fl - (k + 1) * ch;
        if (y < h * 0.3) break;
        s += rect(x, y, cw, ch, 'm-caja', 3 * u) + rect(x, y + ch * 0.45, cw, 4 * u, 'm-sombra') + rect(x + cw * 0.08, y + ch * 0.6, cw * 0.84, ch * 0.18, 'm-sombra');
        var pr = prod[(st + k) % prod.length], rr = cw * 0.07 * pr[1];
        for (var q = 0; q < 6; q++) s += circ(x + cw * (0.12 + q * 0.15), y + rr * 0.6 - (q % 2) * rr * 0.5, rr, pr[0]);
      }
    }
    // The hanging scale: a dial whose needle reaches 2,1 t (the needle turns with --pp).
    var sx = x0 + stacks * cw * 1.06 + w * (phone ? 0.02 : 0.08), sy = h * 0.36, r = Math.min(w * 0.11, 80 * u);
    if (phone) { sx = w * 0.82; sy = h * 0.26; r = w * 0.12; }
    s += line(sx, 0, sx, sy - r, 's-hierro', 3 * u) + circ(sx, sy, r, 'm-cal') + '<circle cx="' + f(sx) + '" cy="' + f(sy) + '" r="' + f(r) + '" class="s-ink" stroke-width="' + f(3 * u) + '"/>';
    for (var t = 0; t <= 10; t++) { var a = -Math.PI * 0.75 + t * Math.PI * 0.15; s += line(sx + Math.cos(a) * r * 0.78, sy + Math.sin(a) * r * 0.78, sx + Math.cos(a) * r * 0.92, sy + Math.sin(a) * r * 0.92, 's-ink', 2 * u); }
    s += g('g-needle', rect(sx - 2 * u, sy - r * 0.8, 4 * u, r * 0.8, 'm-accent', 2 * u)) + circ(sx, sy, 6 * u, 'm-hierro');
    s += line(sx, sy + r, sx, sy + r + 30 * u, 's-hierro', 3 * u) + path('M' + f(sx - 40 * u) + ' ' + f(sy + r + 30 * u) + 'H' + f(sx + 40 * u) + 'L' + f(sx + 30 * u) + ' ' + f(sy + r + 70 * u) + 'H' + f(sx - 30 * u) + 'Z', 'm-caja');
    for (var v = 0; v < 4; v++) s += circ(sx - 24 * u + v * 16 * u, sy + r + 34 * u, 8 * u, 'm-geranio');
    s += rect(0, fl, w, h - fl, 'm-suelo') + rect(0, fl, w, 6 * u, 'm-sombra');
    return s;
  }
  function cards(w, h, phone) {
    // The wall of 640 member cards, and one empty slot: number 641.
    var u = Math.max(0.55, Math.min(1.3, h / 760)), s = '', fl = h * 0.86;
    var cols = phone ? 20 : 40, rows = Math.ceil(641 / cols), gx = w * 0.04, gw = w * 0.92, gy = h * (phone ? 0.2 : 0.26), gh = h * (phone ? 0.36 : 0.44);
    var cw = gw / cols, ch = gh / rows, R = rng(640);
    s += rect(gx - 10 * u, gy - 10 * u, gw + 20 * u, gh + 20 * u, 'm-madera', 6 * u);
    var tones = ['m-cal', 'm-cal2', 'm-surface', 'm-cal'];
    for (var i = 0; i < 641; i++) {
      var c = i % cols, r = Math.floor(i / cols), x = gx + c * cw + cw * 0.12, y = gy + r * ch + ch * 0.14;
      if (i === 640) { s += '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(cw * 0.76) + '" height="' + f(ch * 0.72) + '" rx="1.5" class="s-hueco" stroke-width="' + f(Math.max(1.2, 1.6 * u)) + '"/>'; continue; }
      s += rect(x, y, cw * 0.76, ch * 0.72, tones[Math.floor(R() * tones.length)], 1.5) + rect(x + cw * 0.1, y + ch * 0.2, cw * 0.4, Math.max(1, ch * 0.08), 'm-sombra');
    }
    s += rect(0, fl, w, h - fl, 'm-suelo') + rect(0, fl, w, 6 * u, 'm-sombra');
    var last = 640, lc = last % cols, lr = Math.floor(last / cols);
    return { svg: s, slot: { x: gx + lc * cw + cw * 0.5, y: gy + lr * ch + ch * 0.5 } };
  }
  function jars(w, h, phone) {
    // Four tins on a shelf, each filled to its share of 25.350 euros, and the accounts ledger.
    var u = Math.max(0.55, Math.min(1.3, h / 760)), s = '', fl = h * 0.86;
    var share = [7900, 7450, 6200, 3800], max = 7900, cols = ['m-hoja', 'm-geranio', 'm-azul', 'm-ocre'];
    var shelfY = h * (phone ? 0.5 : 0.62), jw = Math.min(w * (phone ? 0.19 : 0.11), 130 * u), jh = jw * 1.5, gap = jw * (phone ? 0.24 : 0.45), x0 = w * (phone ? 0.06 : 0.06);
    s += rect(x0 - 20 * u, shelfY, (jw + gap) * 4 + 20 * u, 14 * u, 'm-madera', 3 * u);
    var boxes = [];
    for (var i = 0; i < 4; i++) {
      var x = x0 + i * (jw + gap), y = shelfY - jh, fillH = (jh - 16 * u) * share[i] / max;
      s += rect(x, y, jw, jh, 'm-vidriojar', 10 * u);
      s += g('fill fill-' + i, rect(x + 6 * u, shelfY - 6 * u - fillH, jw - 12 * u, fillH, cols[i], 6 * u));
      s += rect(x - 3 * u, y - 10 * u, jw + 6 * u, 14 * u, 'm-hierro', 4 * u);
      s += '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(jw) + '" height="' + f(jh) + '" rx="' + f(10 * u) + '" class="s-ink" stroke-width="' + f(2 * u) + '"/>';
      boxes.push({ x: x, y: y, w: jw, h: jh });
    }
    s += rect(0, fl, w, h - fl, 'm-suelo') + rect(0, fl, w, 6 * u, 'm-sombra');
    return { svg: s, jars: boxes, shelfY: shelfY };
  }
  // The local's front door seen from inside, open onto the night: the camera walks out through it.
  function salidaFront(w, h, d) {
    var u = Math.max(0.55, Math.min(1.3, h / 760)), s = '', fl = h * 0.86;
    var X0 = 0, X1 = w;
    s += path('M' + f(X0) + ' ' + f(0) + 'H' + f(X1) + 'V' + f(fl) + 'H' + f(X0) + 'Z' + 'M' + f(d.x) + ' ' + f(d.y) + 'V' + f(d.y + d.h) + 'H' + f(d.x + d.w) + 'V' + f(d.y) + 'Z', 'm-luzpared').replace('/>', ' fill-rule="evenodd"/>');
    s += rect(X0, fl, X1 - X0, h - fl, 'm-suelo') + rect(X0, fl, X1 - X0, 6 * u, 'm-sombra');
    s += path('M' + f(d.x - 18 * u) + ' ' + f(d.y - 18 * u) + 'H' + f(d.x + d.w + 18 * u) + 'V' + f(d.y + d.h) + 'H' + f(d.x + d.w) + 'V' + f(d.y) + 'H' + f(d.x) + 'V' + f(d.y + d.h) + 'H' + f(d.x - 18 * u) + 'Z', 'm-madera');
    // The shutter rolled up in its box; a coat rack; the light switch.
    s += rect(d.x - 4 * u, d.y - 60 * u, d.w + 8 * u, 40 * u, 'm-verde');
    var nbx = w * 0.05, nby = h * 0.56, nbw = Math.min(w * 0.36, d.x - w * 0.1), nbh = h * 0.2;
    s += rect(nbx, nby, nbw, nbh, 'm-caja', 4 * u) + rect(nbx + 6 * u, nby + 6 * u, nbw - 12 * u, nbh - 12 * u, 'm-tablero', 2 * u);
    var posters = ['m-geranio', 'm-azul', 'm-cal', 'm-hoja2', 'm-ocre', 'm-cal2'];
    for (var pi = 0; pi < 6; pi++) { var pw = (nbw - 40 * u) / 6; s += rect(nbx + 12 * u + pi * (pw + 3 * u), nby + 14 * u + (pi % 2) * 10 * u, pw - 4 * u, nbh - 40 * u, posters[pi], 2 * u) + circ(nbx + 12 * u + pi * (pw + 3 * u) + pw / 2 - 2 * u, nby + 16 * u + (pi % 2) * 10 * u, 3 * u, 'm-geranio'); }
    var cr = d.x + d.w + w * 0.1;
    s += line(cr, fl, cr, d.y + 20 * u, 's-madera', 6 * u) + line(cr - 30 * u, d.y + 34 * u, cr + 30 * u, d.y + 34 * u, 's-madera', 5 * u);
    s += path('M' + f(cr - 26 * u) + ' ' + f(d.y + 38 * u) + 'l-14 70h34z', 'm-geranio') + path('M' + f(cr + 22 * u) + ' ' + f(d.y + 38 * u) + 'l-10 90h34z', 'm-azul');
    s += rect(d.x + d.w + 40 * u, d.y + d.h * 0.45, 26 * u, 38 * u, 'm-cal', 4 * u) + rect(d.x + d.w + 49 * u, d.y + d.h * 0.45 + 10 * u, 8 * u, 16 * u, 'm-sombra');
    // Lola at the door, her back to us, looking out at the night.
    s += person(d.x - d.w * 0.55, d.y + d.h + 2 * u, d.h * 0.62, { top: 'm-verde', legs: 'm-hierro', skin: 'm-piel1', hair: 'm-canas', apron: 'm-ocre', armL: 10, armR: 10 });
    return s;
  }
  function salidaBack(w, h) {
    // What the open door shows: the street at night, its roofs, lanterns and the glow of a fire.
    var u = Math.max(0.55, Math.min(1.3, h / 760)), s = '', R = rng(2306);
    s += rect(0, 0, w, h, 'm-nochecielo');
    for (var i = 0; i < 70; i++) s += circ(R() * w, R() * h * 0.55, (0.8 + R() * 1.6) * u, 'm-estrella');
    s += ell(w * 0.5, h * 0.92, w * 0.5, h * 0.3, 'm-resplandor');
    // The moon, the bell tower of the parish behind the roofs, and the smoke of the fire rising.
    s += circ(w * 0.78, h * 0.17, 26 * u, 'm-luna');
    var tw = Math.max(46 * u, w * 0.06), tx = w * 0.18, ty = h * 0.2;
    s += '<g class="noche">' + rect(tx, ty, tw, h * 0.4, 'm-silueta') + path('M' + f(tx - 6 * u) + ' ' + f(ty) + 'L' + f(tx + tw / 2) + ' ' + f(ty - tw * 0.9) + 'L' + f(tx + tw + 6 * u) + ' ' + f(ty) + 'Z', 'm-silueta') + rect(tx + tw * 0.3, ty + 16 * u, tw * 0.4, tw * 0.6, 'm-luna', tw * 0.2) + '</g>';
    for (var sm = 0; sm < 7; sm++) s += path(blob(w * (0.56 + sm * 0.015), h * (0.42 - sm * 0.05), (22 + sm * 8) * u, 400 + sm, 0.35), 'm-humo');
    // A festoon of bulbs crossing the street, roof to roof.
    var fy0 = h * 0.4, fy1 = h * 0.37;
    s += path('M0 ' + f(fy0) + 'Q' + f(w / 2) + ' ' + f(fy0 + h * 0.08) + ' ' + f(w) + ' ' + f(fy1), 's-hilo', 1.4 * u);
    for (var k = 1; k < 14; k++) { var t = k / 14, mt = 1 - t; s += circ(t * w, mt * mt * fy0 + 2 * mt * t * (fy0 + h * 0.08) + t * t * fy1 + 6 * u, 5 * u, 'm-bombilla'); }
    var nr = row(w, h * 0.55, 31);
    s += '<g transform="translate(0 ' + f(h * 0.45) + ')" class="noche">' + nr + '</g>';
    return s;
  }

  /* -------------------------------------------------------------- San Juan on the lot */
  function fiesta(w, h, phone) {
    var u = Math.max(0.5, Math.min(1.3, h / 760)), R = rng(23), gnd = h * 0.86, o = {};
    var sky = '';
    for (var i = 0; i < 110; i++) sky += circ(R() * w, R() * h * 0.6, (0.7 + R() * 1.7) * u, 'm-estrella');
    sky += circ(w * (phone ? 0.84 : 0.88), h * 0.12, 26 * u, 'm-luna');
    o.sky = sky;
    var land = '';
    // The fig tree nobody planted, a lamp post, the beds in silhouette.
    land += tree(w * (phone ? 0.06 : 0.07), gnd, h * (phone ? 0.5 : 0.62), u, 77, 'm-silueta');
    land += line(w * 0.95, gnd, w * 0.95, h * 0.36, 's-silueta', 6 * u) + rect(w * 0.95 - 14 * u, h * 0.36 - 30 * u, 28 * u, 30 * u, 'm-silueta', 4 * u) + rect(w * 0.95 - 9 * u, h * 0.36 - 24 * u, 18 * u, 18 * u, 'm-bombilla', 3 * u);
    land += rect(0, gnd, w, h - gnd, 'm-sueloNoche');
    for (var b = 0; b < (phone ? 4 : 9); b++) land += rect(w * (0.02 + b * (phone ? 0.25 : 0.11)), gnd - h * 0.035, w * (phone ? 0.16 : 0.07), h * 0.035, 'm-silueta', 2 * u);
    o.land = land;
    // Strings of bulbs from the fig tree to the lamp post.
    var bl = '';
    for (var sI = 0; sI < 2; sI++) {
      var bx0 = w * (phone ? 0.04 : 0.46), bx1 = w * 0.95, bxm = (bx0 + bx1) / 2;
      var y0 = h * ((phone ? 0.7 : 0.5) + sI * 0.05), y1 = h * ((phone ? 0.68 : 0.46) + sI * 0.05), sag = h * (0.05 + sI * 0.015);
      bl += path('M' + f(bx0) + ' ' + f(y0) + 'Q' + f(bxm) + ' ' + f(y0 + sag * 2) + ' ' + f(bx1) + ' ' + f(y1), 's-hilo', 1.4 * u);
      for (var k = 1; k < (phone ? 10 : 16); k++) {
        var t = k / (phone ? 10 : 16), mt = 1 - t, bx = mt * mt * bx0 + 2 * mt * t * bxm + t * t * bx1, by = mt * mt * y0 + 2 * mt * t * (y0 + sag * 2) + t * t * y1;
        bl += circ(bx, by + 5 * u, 5 * u, 'm-bombilla') + circ(bx, by + 5 * u, 13 * u, 'm-halo');
      }
    }
    o.bulbs = bl;
    // The bonfire: a wide heap of logs and three layers of flame (each flickers, see css).
    var fw = w * (phone ? 0.44 : 0.24), fx = w * (phone ? 0.5 : 0.66), fh = h * (phone ? 0.22 : 0.5), fb = gnd - h * 0.02;
    var flame = function (cx, base, ww, hh, cls) {
      return path('M' + f(cx - ww / 2) + ' ' + f(base) + 'C' + f(cx - ww * 0.62) + ' ' + f(base - hh * 0.45) + ' ' + f(cx - ww * 0.05) + ' ' + f(base - hh * 0.55) + ' ' + f(cx + ww * 0.02) + ' ' + f(base - hh) +
        'C' + f(cx + ww * 0.3) + ' ' + f(base - hh * 0.62) + ' ' + f(cx + ww * 0.62) + ' ' + f(base - hh * 0.4) + ' ' + f(cx + ww / 2) + ' ' + f(base) + 'Z', cls);
    };
    var fire = ell(fx, fb, fw * 1.6, h * 0.05, 'm-resplandor');
    var l1 = '', l2 = '', l3 = '';
    for (var a = 0; a < 9; a++) l1 += flame(fx + (R() - 0.5) * fw * 0.6, fb, fw * (0.3 + R() * 0.2), fh * (0.55 + R() * 0.45), 'm-llama1');
    for (var c = 0; c < 7; c++) l2 += flame(fx + (R() - 0.5) * fw * 0.44, fb, fw * (0.22 + R() * 0.14), fh * (0.4 + R() * 0.35), 'm-llama2');
    for (var e = 0; e < 5; e++) l3 += flame(fx + (R() - 0.5) * fw * 0.3, fb, fw * (0.12 + R() * 0.1), fh * (0.22 + R() * 0.2), 'm-llama3');
    fire += g('ll ll1', l1) + g('ll ll2', l2) + g('ll ll3', l3);
    fire += line(fx - fw * 0.5, fb + 6 * u, fx + fw * 0.4, fb - 18 * u, 's-tronco', 16 * u) + line(fx - fw * 0.4, fb - 16 * u, fx + fw * 0.52, fb + 6 * u, 's-tronco', 16 * u);
    o.fire = fire;
    o.fireBox = { x: fx, y: fb, w: fw, h: fh };
    // The ring of neighbours round the fire: a back row, smaller and lit, and a front row in silhouette
    // with a warm rim on the side that faces the fire.
    var back = '', front = '';
    var nb = phone ? 9 : 18, nf = phone ? 8 : 16, H1 = h * (phone ? 0.13 : 0.16), H2 = h * (phone ? 0.2 : 0.26);
    for (var p = 0; p < nb; p++) {
      var t1 = (p + 0.5) / nb, x1 = w * (0.06 + t1 * 0.88);
      if (Math.abs(x1 - fx) < fw * 0.55) continue;
      var kid = R() < 0.25;
      back += person(x1, gnd - h * 0.04, H1 * (kid ? 0.6 : 0.9 + R() * 0.2), { kid: kid, top: 'm-siluetaLit', legs: 'm-silueta', skin: 'm-siluetaLit', hair: 'm-silueta', armL: R() < 0.3 ? 150 : 10, armR: R() < 0.3 ? 140 : 12, dress: R() < 0.3 });
    }
    for (var q2 = 0; q2 < nf; q2++) {
      var t2 = (q2 + 0.5) / nf, x2 = w * (0.02 + t2 * 0.96);
      if (Math.abs(x2 - fx) < fw * 0.75) continue;
      var kid2 = R() < 0.2, hh2 = H2 * (kid2 ? 0.6 : 0.9 + R() * 0.2), dir = x2 < fx ? 1 : -1;
      front += g('', person(x2, h * 1.02, hh2, { kid: kid2, top: 'm-silueta', legs: 'm-silueta', skin: 'm-silueta', hair: 'm-silueta', armL: R() < 0.25 ? 150 : 8, armR: R() < 0.25 ? 150 : 8, dress: R() < 0.3 }) +
        path('M' + f(x2 + dir * hh2 * 0.09) + ' ' + f(h * 1.02 - hh2 * 0.95) + 'q' + f(dir * hh2 * 0.06) + ' ' + f(hh2 * 0.15) + ' 0 ' + f(hh2 * 0.5), 's-rim', 3 * u));
    }
    o.back = back;
    o.front = front;
    // Benito's charanga: tuba, trumpet and drum, on the right.
    var ch = '', cx0 = w * (phone ? 0.8 : 0.8), hc = H1 * 1.15;
    ch += person(cx0, gnd - h * 0.03, hc, { top: 'm-siluetaLit', legs: 'm-silueta', skin: 'm-siluetaLit', hair: 'm-silueta', armL: 40, armR: 30 });
    ch += '<circle cx="' + f(cx0 + hc * 0.05) + '" cy="' + f(gnd - h * 0.03 - hc * 0.5) + '" r="' + f(hc * 0.22) + '" class="s-metal" stroke-width="' + f(hc * 0.07) + '"/>' + ell(cx0 + hc * 0.05, gnd - h * 0.03 - hc * 0.9, hc * 0.22, hc * 0.08, 'm-metal');
    ch += person(cx0 + hc * 0.55, gnd - h * 0.03, hc * 0.95, { top: 'm-siluetaLit', legs: 'm-silueta', skin: 'm-siluetaLit', hair: 'm-silueta', armL: 70, armR: 80, propR: function (hx, hy) { return rect(hx - 4 * u, hy - 4 * u, hc * 0.35, 6 * u, 'm-metal') + path('M' + f(hx + hc * 0.33) + ' ' + f(hy - 10 * u) + 'l' + f(hc * 0.1) + ' -8v28z', 'm-metal'); } });
    if (!phone) ch += person(cx0 - hc * 0.55, gnd - h * 0.03, hc * 0.9, { top: 'm-siluetaLit', legs: 'm-silueta', skin: 'm-siluetaLit', hair: 'm-silueta', armL: 50, armR: 50 }) + rect(cx0 - hc * 0.72, gnd - h * 0.03 - hc * 0.5, hc * 0.34, hc * 0.26, 'm-tambor', 4 * u);
    o.charanga = ch;
    return o;
  }

  window.RaizArt = {
    facade: facade, row: row, plan: plan, f14: f14, interior: interior, coats: coats, crates: crates, cards: cards, jars: jars,
    salidaFront: salidaFront, salidaBack: salidaBack, fiesta: fiesta, person: person, mount: mount
  };
})();
