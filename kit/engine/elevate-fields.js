/*! Elevate fields: living backgrounds on canvas and procedural art. Requires elevate.js. */
(function (window, document) {
  'use strict';

  var E = window.Elevate;
  if (!E) {
    if (window.console) console.error('elevate-fields.js: load elevate.js first');
    return;
  }

  var PI = Math.PI, TAU = PI * 2;
  var TYPES = {}, SKINS = {}, INSTANCES = [];
  var skinSeq = 0, introEnded = false;

  /* ------------------------------------------------------------------ */
  /* Small maths                                                         */
  /* ------------------------------------------------------------------ */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth01(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function smoothstep(a, b, x) { return smooth01((x - a) / (b - a)); }
  // 1 at x <= 0, 0 at x >= 1, smooth in between.
  function falloff(x) { return x <= 0 ? 1 : x >= 1 ? 0 : 1 - x * x * (3 - 2 * x); }
  // Wraps an angle into (-m/2, m/2]; m is PI for symmetric marks, TAU otherwise.
  function wrapAngle(a, m) {
    a %= m;
    if (a > m / 2) a -= m; else if (a <= -m / 2) a += m;
    return a;
  }
  function num(v, d) {
    if (typeof v === 'string') v = parseFloat(v);
    return typeof v === 'number' && isFinite(v) ? v : d;
  }
  function envOf() { return E.env || {}; }
  // Authoring warnings go through the core, one [Elevate] line naming the element and the fix.
  function warn(el, problem, fix) {
    if (E.util && E.util.warn) E.util.warn(el || null, problem, fix);
    else if (window.console) console.warn('[Elevate] ' + problem + ' Fix: ' + fix);
  }
  function assign(t) {
    for (var i = 1; i < arguments.length; i++) {
      var s = arguments[i];
      if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k];
    }
    return t;
  }
  function easeOut2(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function easeOut3(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }

  /* ------------------------------------------------------------------ */
  /* Seeded random and value noise                                       */
  /* ------------------------------------------------------------------ */

  function hashSeed(seed) {
    var s = String(seed == null ? 1 : seed), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // mulberry32: tiny, fast, good enough for art.
  function rng(seed) {
    var a = hashSeed(seed) || 0x9e3779b9;
    var f = function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = function (lo, hi) { return lo + (hi - lo) * f(); };
    f.int = function (lo, hi) { return Math.floor(lo + (hi - lo + 1) * f()); };
    f.pick = function (arr) { return arr[Math.floor(f() * arr.length)]; };
    f.sign = function () { return f() < 0.5 ? -1 : 1; };
    return f;
  }

  // 1D smooth value noise in [-1, 1].
  function noise1(seed) {
    var r = rng(seed), tab = new Float32Array(256);
    for (var i = 0; i < 256; i++) tab[i] = r() * 2 - 1;
    return function (x) {
      var i0 = Math.floor(x), f = x - i0, u = f * f * (3 - 2 * f);
      return lerp(tab[i0 & 255], tab[(i0 + 1) & 255], u);
    };
  }

  /* ------------------------------------------------------------------ */
  /* Colour                                                              */
  /* ------------------------------------------------------------------ */

  var colorCtx = null, colorCache = {}, colorCacheN = 0;

  // Any CSS colour (hex, rgb, hsl, oklch, color-mix...) to [r, g, b, a] via a 1x1 canvas.
  function parseColor(str) {
    if (Array.isArray(str)) return str;
    if (str == null) return null;
    str = String(str).trim();
    if (!str) return null;
    var hit = colorCache[str];
    if (hit) return hit;
    if (!colorCtx) {
      var c = document.createElement('canvas');
      c.width = c.height = 1;
      colorCtx = c.getContext('2d', { willReadFrequently: true });
    }
    colorCtx.fillStyle = '#010203';
    colorCtx.fillStyle = str;
    if (colorCtx.fillStyle === '#010203' && str.toLowerCase() !== '#010203') return null;
    colorCtx.clearRect(0, 0, 1, 1);
    colorCtx.fillRect(0, 0, 1, 1);
    var d = colorCtx.getImageData(0, 0, 1, 1).data;
    var out = [d[0], d[1], d[2], d[3] / 255];
    if (++colorCacheN > 400) { colorCache = {}; colorCacheN = 0; }
    colorCache[str] = out;
    return out;
  }

  function css(c, alphaMul) {
    var a = c[3] * (alphaMul == null ? 1 : alphaMul);
    return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + Math.round(clamp(a, 0, 1) * 1000) / 1000 + ')';
  }
  function mixColor(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
  }
  function withAlpha(c, a) { return [c[0], c[1], c[2], a]; }
  function luminance(c) {
    function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
  }
  function hueShift(c, deg) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    h = ((h + deg / 360) % 1 + 1) % 1;
    function f(p, q, t) {
      t = (t + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) return [l * 255, l * 255, l * 255, c[3]];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255, c[3]];
  }
  function colorKey(c) {
    return Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + Math.round(c[3] * 100);
  }

  var TOKEN_VARS = {
    bg: '--el-bg', ink: '--el-ink', muted: '--el-muted', accent: '--el-accent',
    accentInk: '--el-accent-ink', surface: '--el-surface', line: '--el-line'
  };
  var TOKEN_FALLBACK = {
    bg: '#f6f3ee', ink: '#1d1c1a', muted: '#8b867d', accent: '#c8553d',
    accentInk: '#ffffff', surface: '#ffffff', line: 'rgba(29,28,26,0.18)'
  };
  // Accept the kebab spelling too (data-el-color="accent-ink").
  function tokenName(spec) {
    if (typeof spec !== 'string') return null;
    var s = spec.trim();
    if (s === 'accent-ink') s = 'accentInk';
    return TOKEN_VARS[s] ? s : null;
  }
  function readTokens(el) {
    var cs = window.getComputedStyle(el), out = {};
    for (var k in TOKEN_VARS) {
      var v = cs.getPropertyValue(TOKEN_VARS[k]);
      out[k] = parseColor(v) || parseColor(TOKEN_FALLBACK[k]);
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Options from data-el-* attributes                                   */
  /* ------------------------------------------------------------------ */

  function parseValue(v) {
    if (v === '' || v === 'true') return true;
    if (v === 'false') return false;
    if (/^\s*-?(\d+\.?\d*|\.\d+)(e-?\d+)?\s*$/i.test(v)) return parseFloat(v);
    return v;
  }
  function readData(el) {
    var o = {}, ds = el.dataset;
    for (var k in ds) {
      if (k.length > 2 && k.indexOf('el') === 0 && k !== 'elField' && k !== 'elArt') {
        o[k.charAt(2).toLowerCase() + k.slice(3)] = parseValue(ds[k]);
      }
    }
    return o;
  }
  function toList(v) {
    if (v == null || v === false) return [];
    if (Array.isArray(v)) return v;
    return String(v).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /* ------------------------------------------------------------------ */
  /* Skins: small draw functions, origin at the centre, pointing to +x    */
  /* draw(ctx, size, variant, colour). ctx has fill and stroke set.       */
  /* ------------------------------------------------------------------ */

  function registerSkin(name, draw, meta) {
    meta = meta || {};
    SKINS[name] = assign({ id: 's' + (++skinSeq), name: name, draw: draw, variants: 1, fps: 0, box: 1.3 }, meta);
    return SKINS[name];
  }

  function cut(ctx, fn) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    fn();
    ctx.restore();
  }

  registerSkin('fish', function (ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0.5 * s, 0);
    ctx.bezierCurveTo(0.42 * s, -0.17 * s, 0.08 * s, -0.25 * s, -0.2 * s, -0.07 * s);
    ctx.lineTo(-0.5 * s, -0.22 * s);
    ctx.quadraticCurveTo(-0.4 * s, 0, -0.5 * s, 0.22 * s);
    ctx.lineTo(-0.2 * s, 0.07 * s);
    ctx.bezierCurveTo(0.08 * s, 0.25 * s, 0.42 * s, 0.17 * s, 0.5 * s, 0);
    ctx.fill();
    // Gill line and eye cut out: reads as line-drawn at small sizes.
    cut(ctx, function () {
      ctx.lineWidth = Math.max(0.7, s * 0.05);
      ctx.beginPath();
      ctx.arc(0.5 * s, 0, 0.3 * s, PI * 0.78, PI * 1.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.33 * s, -0.04 * s, Math.max(0.6, s * 0.04), 0, TAU);
      ctx.fill();
    });
  }, { directional: true });

  registerSkin('bird', function (ctx, s, v) {
    // Side view of a gliding gull, the shape everyone reads as a bird; variant 1 has the wings down.
    var tip = v ? 0.12 : -0.24, mid = v ? -0.1 : -0.3, under = v ? 0.0 : -0.17;
    ctx.beginPath();
    ctx.moveTo(-0.5 * s, tip * s);
    ctx.quadraticCurveTo(-0.24 * s, mid * s, 0, 0.04 * s);
    ctx.quadraticCurveTo(0.24 * s, mid * s, 0.5 * s, tip * s);
    ctx.quadraticCurveTo(0.24 * s, under * s, 0.02 * s, 0.14 * s);
    ctx.quadraticCurveTo(-0.24 * s, under * s, -0.5 * s, tip * s);
    ctx.fill();
  }, { variants: 2, fps: 4, upright: true });

  function leafShape(ctx, s, wd) {
    ctx.beginPath();
    ctx.moveTo(-0.5 * s, 0);
    ctx.bezierCurveTo(-0.22 * s, -wd * s, 0.24 * s, -wd * s, 0.5 * s, 0);
    ctx.bezierCurveTo(0.24 * s, wd * s, -0.22 * s, wd * s, -0.5 * s, 0);
    ctx.fill();
  }
  registerSkin('leaf', function (ctx, s, v) {
    leafShape(ctx, s, [0.3, 0.38, 0.24][v]);
    cut(ctx, function () {
      ctx.lineWidth = Math.max(0.6, s * 0.04);
      ctx.beginPath();
      ctx.moveTo(-0.44 * s, 0);
      ctx.quadraticCurveTo(0, -0.03 * s, 0.4 * s, 0);
      ctx.stroke();
    });
  }, { directional: true, variants: 3, spin: true });

  registerSkin('seed', function (ctx, s) {
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0.32 * s, 0, 0.13 * s, 0.08 * s, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = Math.max(0.6, s * 0.035);
    ctx.beginPath();
    ctx.moveTo(0.2 * s, 0);
    ctx.lineTo(-0.3 * s, 0);
    for (var i = -2; i <= 2; i++) {
      ctx.moveTo(-0.3 * s, 0);
      ctx.lineTo(-0.48 * s, i * 0.09 * s);
    }
    ctx.stroke();
  }, { directional: true });

  registerSkin('petal', function (ctx, s, v) {
    var w = v ? 0.3 : 0.36;
    ctx.beginPath();
    ctx.moveTo(-0.5 * s, 0);
    ctx.bezierCurveTo(-0.2 * s, -w * s, 0.42 * s, -w * s, 0.5 * s, -0.06 * s);
    ctx.lineTo(0.42 * s, 0);
    ctx.lineTo(0.5 * s, 0.06 * s);
    ctx.bezierCurveTo(0.42 * s, w * s, -0.2 * s, w * s, -0.5 * s, 0);
    ctx.fill();
  }, { directional: true, variants: 2, spin: true });

  registerSkin('note', function (ctx, s) {
    var w = 0.9 * s, h = 0.66 * s;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 0.07 * s);
    ctx.fill();
    cut(ctx, function () {
      ctx.lineWidth = Math.max(0.6, s * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (var i = 0; i < 3; i++) {
        var y = (-0.15 + i * 0.15) * s;
        ctx.moveTo(-0.3 * s, y);
        ctx.lineTo((i === 2 ? 0.05 : 0.3) * s, y);
      }
      ctx.stroke();
    });
  }, { spin: true });

  registerSkin('spark', function (ctx, s, v, col) {
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.5 * s);
    g.addColorStop(0, css(col));
    g.addColorStop(0.18, css(col, 0.75));
    g.addColorStop(0.45, css(col, 0.18));
    g.addColorStop(1, css(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-0.5 * s, -0.5 * s, s, s);
  }, { box: 1.05, blend: 'lighter', round: true });

  registerSkin('glow', function (ctx, s, v, col) {
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.5 * s);
    g.addColorStop(0, css(col));
    g.addColorStop(0.45, css(col, 0.55));
    g.addColorStop(1, css(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-0.5 * s, -0.5 * s, s, s);
  }, { box: 1.05, round: true });

  registerSkin('dot', function (ctx, s) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.5 * s, 0, TAU);
    ctx.fill();
  }, { box: 1.15, round: true });

  registerSkin('ring', function (ctx, s) {
    ctx.lineWidth = Math.max(0.8, s * 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, 0.42 * s, 0, TAU);
    ctx.stroke();
  }, { box: 1.15, round: true });

  registerSkin('line', function (ctx, s) {
    var w = Math.max(1, s * 0.12);
    ctx.fillRect(-0.5 * s, -w / 2, s, w);
  });

  registerSkin('arrow', function (ctx, s) {
    var w = Math.max(1, s * 0.1);
    ctx.fillRect(-0.5 * s, -w / 2, 0.75 * s, w);
    ctx.beginPath();
    ctx.moveTo(0.5 * s, 0);
    ctx.lineTo(0.18 * s, -0.2 * s);
    ctx.lineTo(0.18 * s, 0.2 * s);
    ctx.closePath();
    ctx.fill();
  }, { directional: true });

  function charSkin(chars, font, weight) {
    chars = chars || '+';
    return {
      id: 'c' + (++skinSeq), name: 'char', variants: chars.length, fps: 0, box: 1.4, directional: true,
      draw: function (ctx, s, v) {
        ctx.font = (weight || 500) + ' ' + Math.max(4, s) + 'px ' + (font || 'sans-serif');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(chars.charAt(v), 0, s * 0.04);
      }
    };
  }

  // Bounding box of an SVG path string, measured once in a hidden SVG.
  function measurePath(d) {
    var box = { x: 0, y: 0, width: 24, height: 24 };
    try {
      var ns = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
      svg.style.setProperty('position', 'absolute');
      svg.style.setProperty('width', '0');
      svg.style.setProperty('height', '0');
      svg.style.setProperty('visibility', 'hidden');
      p.setAttribute('d', d);
      svg.appendChild(p);
      (document.body || document.documentElement).appendChild(svg);
      var b = p.getBBox();
      svg.parentNode.removeChild(svg);
      if (b.width > 0 || b.height > 0) box = { x: b.x, y: b.y, width: b.width, height: b.height };
    } catch (e) { /* keep the 24 unit icon box */ }
    return box;
  }

  function pathSkin(d, angleDeg, stroke) {
    var p2 = new Path2D(d), bb = measurePath(d), rot = num(angleDeg, 0) * PI / 180;
    var span = Math.max(bb.width, bb.height) || 24;
    return {
      id: 'p' + (++skinSeq), name: 'path', variants: 1, fps: 0, box: 1.45, directional: true,
      draw: function (ctx, s) {
        var k = s / span;
        ctx.rotate(rot);
        ctx.scale(k, k);
        ctx.translate(-(bb.x + bb.width / 2), -(bb.y + bb.height / 2));
        if (stroke) { ctx.lineWidth = num(stroke, 1.5) / k; ctx.stroke(p2); } else ctx.fill(p2);
      }
    };
  }

  function looksLikePath(s) { return typeof s === 'string' && /^\s*[Mm]\s*-?[\d.]/.test(s); }

  // Turns a skin option into a skin object: a name, a path string, or a draw function.
  function resolveSkin(spec, o, host) {
    if (spec && typeof spec === 'object' && spec.draw) return spec;
    if (typeof spec === 'function') {
      return { id: 'f' + (++skinSeq), name: 'custom', draw: spec, variants: spec.variants || 1, fps: spec.fps || 0, box: spec.box || 1.4, directional: true };
    }
    if (looksLikePath(spec)) return pathSkin(spec, o && o.pathAngle, o && o.pathStroke);
    if (spec === 'char') {
      var font = o && o.font;
      if (!font && host) font = window.getComputedStyle(host.el).fontFamily;
      return charSkin(o && o.chars ? String(o.chars) : '+', font, o && o.fontWeight);
    }
    if (spec && typeof spec === 'string' && !SKINS[spec]) warn(host && host.el, 'unknown skin "' + spec + '".', 'use one of ' + Object.keys(SKINS).join(', ') + ', or an SVG path string; drawing dots.');
    return SKINS[spec] || SKINS.dot;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------ */
  /* The field host: one canvas, sizing, loop, guards, colours, sprites  */
  /* ------------------------------------------------------------------ */

  function Field(el, options) {
    var data = readData(el), o = assign({}, data, options || {});
    var type = String(o.type || el.getAttribute('data-el-field') || 'flock').toLowerCase();
    if (!TYPES[type]) {
      warn(el, 'unknown field type "' + type + '".', 'use one of ' + Object.keys(TYPES).join(', ') + '; using flock.');
      type = 'flock';
    }
    this.el = el;
    this.type = type;
    this.user = o;
    this.time = 0;
    this.frameNo = 0;
    this.q = 1;
    this.resScale = 1;
    this.ema = 1 / 60;
    this.slowFrames = 0;
    this.fastFrames = 0;
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.visible = true;
    this.paused = false;
    this.running = false;
    this.sub = null;
    this.destroyed = false;
    this.staticDone = false;
    this.shown = false;
    this.memory = 1.2;
    this.arrived = false;
    this.ptr = { x: -1e5, y: -1e5, vx: 0, vy: 0, speed: 0, present: false, act: 0, down: false, idle: 1e9, lx: NaN, ly: NaN };
    this.scrollV = 0;
    this.scrollY = 0;
    this.colorStamp = 0;
    this.roles = {};
    this.tokens = null;
    this.tokensDirty = true;
    this.sprites = {};
    this.spriteN = 0;
    this.skinA = null;
    this.skinB = null;
    this.skinMix = 1;
    this._gco = 'source-over';
    this._tick = this._tick.bind(this);
    this.rng = rng(o.seed == null ? 1 : o.seed);

    this._setupCanvas(o);
    this.impl = TYPES[type](this, o) || {};
    if (!this.o) this.opt({}, {}); // a custom type that never called host.opt still gets its options
    this._readTokens(true);
    this.measure();
    this._observe();
    INSTANCES.push(this);
    el.__elField = this;
    el.classList.add('el-field');
    this.update();
  }

  function stageOf(el) {
    for (var i = 0; i < el.children.length; i++) if (el.children[i].classList.contains('el-stage')) return el.children[i];
    return el;
  }

  var FP = Field.prototype;

  // Merges defaults, phone overrides, a preset, then the user's options; coerces types.
  FP.opt = function (defaults, phone, preset) {
    var o = assign({}, defaults, envOf().phone ? phone : null, preset, this.user);
    for (var k in defaults) {
      if (typeof defaults[k] === 'number') o[k] = num(o[k], defaults[k]);
      else if (typeof defaults[k] === 'boolean' && typeof o[k] === 'string') o[k] = o[k] !== 'false';
    }
    this.o = o;
    return o;
  };

  FP._setupCanvas = function (o) {
    var el = this.el, fixed = o.fixed === true || o.position === 'fixed';
    var canvas, z = o.z != null ? String(o.z) : '-1';
    this.fixed = fixed;
    if (el.tagName === 'CANVAS') {
      canvas = el;
      this.ownCanvas = false;
    } else {
      canvas = document.createElement('canvas');
      canvas.className = 'el-field-canvas';
      // On a pinned scene the canvas belongs in the sticky stage, not in the tall section.
      var parent = el.hasAttribute('data-el-scene') ? stageOf(el) : el;
      parent.insertBefore(canvas, parent.firstChild);
      this.ownCanvas = true;
    }
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.setAttribute('aria-hidden', 'true');
    var st = canvas.style;
    st.setProperty('pointer-events', 'none');
    st.setProperty('display', 'block');
    st.setProperty('opacity', '0');
    if (fixed) {
      st.setProperty('position', 'fixed');
      st.setProperty('left', '0');
      st.setProperty('top', '0');
      st.setProperty('width', '100%');
      st.setProperty('height', '100%');
      st.setProperty('z-index', z);
      warnCoveredFixed(el, z);
      return;
    }
    var container = this.ownCanvas ? canvas.parentElement : (el.parentElement || document.body);
    this.container = container;
    if (this.ownCanvas || window.getComputedStyle(canvas).position === 'static') {
      st.setProperty('position', 'absolute');
      st.setProperty('left', '0');
      st.setProperty('top', '0');
      st.setProperty('width', '100%');
      st.setProperty('height', '100%');
      st.setProperty('z-index', z);
      // Keeps the negative z-index inside the container, above its own background.
      // A scene stage is positioned by elevate.css (sticky when pinned); an inline value would break the pin.
      if (!container.classList.contains('el-stage') && window.getComputedStyle(container).position === 'static') container.style.setProperty('position', 'relative');
      container.style.setProperty('isolation', 'isolate');
    }
  };

  // A fixed canvas at z-index -1 sits under the body's own background: a painted body hides it.
  function warnCoveredFixed(el, z) {
    if (!(parseFloat(z) < 0) || !document.body) return;
    var bg = window.getComputedStyle(document.body).backgroundColor, c = parseColor(bg);
    var img = window.getComputedStyle(document.body).backgroundImage;
    if ((c && c[3] > 0.01) || (img && img !== 'none')) warn(el, 'this fixed field is hidden behind the background of <body> (' + bg + ').', 'remove the background from body (elevate.css already paints html with var(--el-bg)).');
  }

  FP._observe = function () {
    var self = this;
    if (!this.fixed && window.ResizeObserver) {
      this.ro = new ResizeObserver(function () { self.measure(); });
      this.ro.observe(this.canvas);
    } else {
      this._onResize = function () { self.measure(); };
      window.addEventListener('resize', this._onResize);
    }
    if (!this.fixed && window.IntersectionObserver) {
      this.io = new IntersectionObserver(function (entries) {
        self.visible = entries[entries.length - 1].isIntersecting;
        self.update();
      }, { rootMargin: '120px' });
      this.io.observe(this.canvas);
    }
  };

  FP.measure = function () {
    if (this.destroyed) return;
    var w, h;
    if (this.fixed) {
      w = document.documentElement.clientWidth || window.innerWidth;
      h = window.innerHeight;
    } else {
      var r = this.canvas.getBoundingClientRect();
      w = r.width; h = r.height;
    }
    if (!(w > 0 && h > 0)) return;
    var d = Math.min(2, envOf().dpr || window.devicePixelRatio || 1) * this.resScale * (this.impl.res || 1);
    if (Math.max(w, h) * d > 4096) d = 4096 / Math.max(w, h);
    var bw = Math.max(1, Math.round(w * d)), bh = Math.max(1, Math.round(h * d));
    var changed = bw !== this.canvas.width || bh !== this.canvas.height || w !== this.w || h !== this.h;
    if (!changed) return;
    this.canvas.width = bw;
    this.canvas.height = bh;
    this.dpr = bw / w;
    this.sprites = {};
    this.spriteN = 0;
    var first = !this.w;
    this.w = w;
    this.h = h;
    if (this.impl.resize) this.impl.resize(w, h, first);
    this.staticDone = false;
    this.redraw();
  };

  // Decides between the live loop, a static frame (reduced motion) and sleep.
  FP.update = function () {
    if (this.destroyed) return;
    var reduced = !!envOf().reduced;
    var want = !this.paused && this.visible && !reduced && !document.hidden && this.w > 0;
    if (want && !this.sub) {
      this.sub = E.onFrame(this._tick);
      this.ema = 1 / 60;
      this.slowFrames = this.fastFrames = 0;
      this.running = true;
      if (!this.arrived) this._arrive();
    } else if (!want && this.sub) {
      this.sub();
      this.sub = null;
      this.running = false;
    }
    if (reduced && !this.staticDone && this.w > 0) this.renderStatic();
  };

  FP._arrive = function () {
    var self = this;
    this.arrived = true;
    if (!this.impl.arrive || this.o.burst === false) return;
    var pending = !introEnded && document.querySelector('[data-el-intro]') && !envOf().reduced;
    if (!pending) { this.impl.arrive(); return; }
    this._waitIntro = true;
    setTimeout(function () {
      if (self._waitIntro) { self._waitIntro = false; self.impl.arrive(); }
    }, 2800);
  };

  FP._tick = function (t, dt) {
    if (!(dt > 0)) dt = 1 / 60;
    this._watchQuality(dt);
    this._advance(dt);
  };

  // Automatic degrade: sustained slow frames lower the resolution and counts.
  FP._watchQuality = function (dt) {
    if (this.o.degrade === false) return;
    this.ema += (dt - this.ema) * 0.08;
    if (this.ema > 0.024) {
      this.fastFrames = 0;
      if (++this.slowFrames > 50 && this.q > 0.4) { this.slowFrames = 0; this.setQuality(this.q * 0.75); }
    } else if (this.ema < 0.0135) {
      this.slowFrames = 0;
      if (++this.fastFrames > 360 && this.q < 1) { this.fastFrames = 0; this.setQuality(Math.min(1, this.q / 0.75)); }
    } else {
      this.slowFrames = this.fastFrames = 0;
    }
  };

  FP.setQuality = function (q) {
    q = clamp(q, 0.3, 1);
    if (Math.abs(q - this.q) < 0.01) return;
    this.q = q;
    var rs = q < 0.7 ? 0.75 : 1;
    if (rs !== this.resScale) { this.resScale = rs; this.w = 0; this.measure(); }
    if (this.impl.quality) this.impl.quality(q);
  };

  FP._advance = function (dt) {
    this.time += dt;
    this.frameNo++;
    this._sense(dt);
    this._colors(dt);
    if (this.skinMix < 1) this.skinMix = Math.min(1, this.skinMix + dt / 0.85);
    this.impl.step(dt);
    this.impl.draw();
    this._show();
  };

  FP._show = function () {
    if (this.shown) return;
    this.shown = true;
    var st = this.canvas.style;
    if (!envOf().reduced && this.o.fade !== false) st.setProperty('transition', 'opacity 0.9s ease-out');
    st.setProperty('opacity', '1');
  };

  // Pointer in canvas space, with velocity smoothed over about 0.08 s and an activity memory.
  FP._sense = function (dt) {
    var P = E.pointer || {}, p = this.ptr, left = 0, top = 0;
    if (!this.fixed) {
      var r = this.canvas.getBoundingClientRect();
      left = r.left; top = r.top;
    }
    var x = num(P.x, -1e5) - left, y = num(P.y, -1e5) - top, m = 40;
    var present = !!P.active && x > -m && y > -m && x < this.w + m && y < this.h + m;
    var a = 1 - Math.exp(-dt / 0.08);
    if (present) {
      if (!p.present || p.lx !== p.lx) { p.lx = x; p.ly = y; }
      var moved = x !== p.lx || y !== p.ly;
      p.vx += ((x - p.lx) / dt - p.vx) * a;
      p.vy += ((y - p.ly) / dt - p.vy) * a;
      p.idle = moved ? 0 : p.idle + dt;
      p.lx = x; p.ly = y;
    } else {
      p.vx *= 1 - a;
      p.vy *= 1 - a;
      p.idle += dt;
      p.lx = NaN;
    }
    p.x = x; p.y = y;
    p.present = present;
    p.down = present && !!P.down;
    p.speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    var target = present && p.idle < this.memory ? 1 : 0;
    p.act += (target - p.act) * (1 - Math.exp(-dt * (target > p.act ? 3 : 0.9)));
    var S = E.scroll || {};
    this.scrollV = num(S.v, 0);
    this.scrollY = num(S.y, window.pageYOffset || 0);
  };

  /* Colour roles: a role maps to a token name or a CSS colour and eases on change. */
  FP.role = function (name, spec, fallback) {
    var r = this.roles[name] || (this.roles[name] = { cur: null, target: null });
    r.spec = spec == null || spec === '' ? fallback : spec;
    r.fallback = fallback;
    if (this.tokens) this._resolveRole(r, !r.cur);
  };
  FP._resolveRole = function (r, snap) {
    var t = tokenName(r.spec), c = t ? this.tokens[t] : parseColor(r.spec);
    if (!c) { var f = tokenName(r.fallback); c = f ? this.tokens[f] : parseColor(r.fallback) || [128, 128, 128, 1]; }
    r.target = c;
    if (snap || !r.cur) r.cur = c.slice();
  };
  FP.c = function (name) {
    var r = this.roles[name];
    return r && r.cur ? r.cur : [128, 128, 128, 1];
  };
  FP._readTokens = function (snap) {
    this.tokens = readTokens(this.el);
    this.tokensDirty = false;
    for (var k in this.roles) this._resolveRole(this.roles[k], snap);
    this.dark = luminance(this.tokens.bg) < 0.3;
  };
  FP._colors = function (dt) {
    if (this.tokensDirty) this._readTokens(false);
    var k = 1 - Math.exp(-dt * 7), moving = false;
    for (var n in this.roles) {
      var r = this.roles[n], c = r.cur, t = r.target;
      if (!t) continue;
      for (var i = 0; i < 4; i++) {
        var lim = i === 3 ? 0.004 : 0.6;
        if (Math.abs(t[i] - c[i]) > lim) { c[i] += (t[i] - c[i]) * k; moving = true; } else c[i] = t[i];
      }
    }
    this.colorMoving = moving;
    if (moving) this.colorStamp = (this.colorStamp || 0) + 1;
  };
  FP._snapColors = function () {
    for (var n in this.roles) { var r = this.roles[n]; if (r.target) r.cur = r.target.slice(); }
    this.colorStamp = (this.colorStamp || 0) + 1;
  };

  /* Skins and sprites */
  FP.useSkin = function (spec, o) {
    this.skinB = resolveSkin(spec, o || this.o, this);
    this.skinA = null;
    this.skinMix = 1;
    return this.skinB;
  };
  FP.reskin = function (spec) {
    var next = resolveSkin(spec, this.o, this);
    this.skinA = this.skinB;
    this.skinB = next;
    this.skinMix = this.running || this.paused ? 0 : 1;
    if (this.impl.reskin) this.impl.reskin(next);
    this.staticDone = false;
    if (!this.running) this.redraw();
    return this;
  };

  // A sprite cached per skin, variant, size step (8 %) and colour.
  FP.sprite = function (skin, v, size, col) {
    var d = this.dpr, step = Math.round(Math.log(Math.max(0.5, size * d)) / 0.077);
    var key = skin.id + '|' + v + '|' + step + '|' + colorKey(col);
    var s = this.sprites[key];
    if (s) return s;
    var px = Math.exp(step * 0.077), box = Math.ceil(px * (skin.box || 1.3)) + 2;
    s = document.createElement('canvas');
    s.width = s.height = box;
    var c = s.getContext('2d');
    c.translate(box / 2, box / 2);
    c.fillStyle = c.strokeStyle = css(col);
    c.lineWidth = Math.max(1, px * 0.1);
    skin.draw(c, px, v, col);
    s.unit = px / d;
    if (++this.spriteN > 220) { this.sprites = {}; this.spriteN = 0; }
    this.sprites[key] = s;
    return s;
  };

  FP._blit = function (skin, x, y, angle, size, col, alpha, i) {
    if (alpha <= 0.004) return;
    var n = skin.variants || 1, v = 0;
    if (n > 1) v = (skin.fps ? Math.floor(this.time * skin.fps + i * 0.37) : i) % n;
    var spr = this.sprite(skin, v, size, col), ctx = this.ctx, d = this.dpr;
    var k = size / spr.unit, c, s;
    if (skin.upright) {
      // Upright skins keep their feet down: mirror by direction, tilt a little with the climb.
      var ca = Math.cos(angle), fl = ca < 0 ? -1 : 1, tl = Math.atan2(Math.sin(angle), Math.abs(ca)) * 0.35;
      c = Math.cos(tl) * k; s = Math.sin(tl) * k;
      ctx.setTransform(c * fl, s * fl, -s, c, x * d, y * d);
    } else {
      c = Math.cos(angle) * k; s = Math.sin(angle) * k;
      ctx.setTransform(c, s, -s, c, x * d, y * d);
    }
    var g = skin.blend || 'source-over';
    if (g !== this._gco) { ctx.globalCompositeOperation = g; this._gco = g; }
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
  };

  // Draws one agent with the current skin, crossfading from the previous one after a reskin.
  FP.paint = function (x, y, angle, size, col, alpha, i) {
    var m = this.skinMix;
    if (m < 1 && this.skinA) {
      var e = smooth01(m);
      this._blit(this.skinA, x, y, angle, size, col, alpha * (1 - e), i);
      this._blit(this.skinB, x, y, angle, size, col, alpha * e, i);
    } else {
      this._blit(this.skinB, x, y, angle, size, col, alpha, i);
    }
  };

  FP.begin = function (trail) {
    var ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (trail > 0) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,' + (1 - clamp(trail, 0, 0.98)) + ')';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    } else {
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    ctx.globalCompositeOperation = 'source-over';
    this._gco = 'source-over';
    return ctx;
  };
  FP.end = function () {
    var ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this._gco = 'source-over';
  };

  /* Public instance API */
  FP.renderStatic = function () {
    if (!this.w) return;
    this._readTokens(true);
    this.skinMix = 1;
    this.rng = rng(this.o.seed == null ? 1 : this.o.seed);
    if (this.impl.settle) this.impl.settle();
    this.impl.draw(true);
    this.end();
    this.staticDone = true;
    this._show();
  };
  FP.redraw = function () {
    if (!this.w) return this;
    if (envOf().reduced) { this.renderStatic(); return this; }
    if (!this.running) { this.impl.draw(true); this.end(); }
    return this;
  };
  FP.pause = function () { this.paused = true; this.update(); return this; };
  FP.resume = function () { this.paused = false; this.update(); return this; };
  // Deterministic stepping for tests and tools: call pause() first, then step(dt) as often as needed.
  FP.step = function (dt) {
    if (!this.w) this.measure();
    this._advance(clamp(dt == null ? 1 / 60 : dt, 0.001, 0.1));
    return this;
  };
  FP.burst = function () { if (this.impl.burst && !envOf().reduced) this.impl.burst(); return this; };
  FP.stats = function () { return this.impl.stats ? this.impl.stats() : {}; };
  FP.set = function (opts) {
    opts = opts || {};
    var o = this.o, skinKey = this.type === 'glyphs' ? 'glyph' : 'skin';
    for (var k in opts) {
      if (k === 'skin' || k === 'glyph') continue;
      o[k] = opts[k];
      this.user[k] = opts[k];
    }
    if (this.impl.configure) this.impl.configure(opts);
    var colorKeys = this.impl.colorKeys || {};
    for (var ck in colorKeys) if (ck in opts) this.role(colorKeys[ck], opts[ck], this.roles[colorKeys[ck]].fallback);
    var sk = opts.skin != null ? opts.skin : opts.glyph;
    if (sk != null && sk !== o[skinKey]) { o[skinKey] = sk; this.reskin(sk); }
    this.staticDone = false;
    if (envOf().reduced) this.renderStatic(); else if (!this.running) this.redraw();
    return this;
  };
  FP.destroy = function () {
    if (this.destroyed) return;
    if (this.sub) this.sub();
    this.sub = null;
    this.destroyed = true;
    this.running = false;
    if (this.ro) this.ro.disconnect();
    if (this.io) this.io.disconnect();
    if (this._onResize) window.removeEventListener('resize', this._onResize);
    if (this.impl.destroy) this.impl.destroy();
    if (this.ownCanvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    var i = INSTANCES.indexOf(this);
    if (i >= 0) INSTANCES.splice(i, 1);
    this.el.classList.remove('el-field');
    delete this.el.__elField;
  };

  /* ------------------------------------------------------------------ */
  /* flock: boids that school; the pointer really pulls (SPEC 8.7)        */
  /* ------------------------------------------------------------------ */

  TYPES.flock = function (host) {
    var o = host.opt({
      count: 70, maxCount: 250, skin: 'fish', size: 18, color: 'muted', alpha: 0.85,
      leader: true, leaderColor: 'accent', leaderScale: 1.2,
      maxSpeed: 3, calm: 0.55, maxForce: 0.05, sepR: 20, aliR: 40, cohR: 50, sepW: 1.5, aliW: 1, cohW: 1,
      wander: 1, mode: 'follow', pointerRadius: 560, pointerStrength: 1, pointerMemory: 1400,
      innerRadius: 85, orbitRadius: 170, avoidRadius: 170, start: 'center', scroll: 0.5,
      edge: 'wrap', trail: 0, spawn: true, burst: 'intro', seed: 1
    }, { count: 40, size: 16, spawn: false });
    if (o.pointer && !host.user.mode) o.mode = o.pointer;
    var MAX = Math.max(o.maxCount | 0, o.count | 0, 2);
    var px = new Float32Array(MAX), py = new Float32Array(MAX), vx = new Float32Array(MAX), vy = new Float32Array(MAX);
    var ax = new Float32Array(MAX), ay = new Float32Array(MAX), ang = new Float32Array(MAX);
    var cellOf = new Int32Array(MAX), order = new Int32Array(MAX), cStart = null, cCount = null;
    var cols = 1, rows = 1, cell = 50, n = 0, L = -1, W = 0, H = 0, u = 1, spawnClock = 0, ring = 0, frames = 1;
    var R = function () { return host.rng(); }, wander = noise1(o.seed + ':leader');

    host.role('main', o.color, 'muted');
    host.role('leader', o.leaderColor, 'accent');
    host.useSkin(o.skin, o);

    function memory() { host.memory = o.mode === 'avoid' ? 1e9 : o.pointerMemory / 1000; }
    memory();

    function seed(i, cluster) {
      if (cluster) {
        px[i] = W / 2 + (R() - 0.5) * 30 * u;
        py[i] = H / 2 + (R() - 0.5) * 30 * u;
      } else {
        px[i] = R() * W;
        py[i] = R() * H;
      }
      var a = R() * TAU, s = (0.3 + R() * 0.7) * u;
      vx[i] = Math.cos(a) * s;
      vy[i] = Math.sin(a) * s;
      ang[i] = a;
    }
    function target() { return clamp(Math.round(o.count * host.q), Math.min(20, o.count), MAX); }
    function populate(cluster) {
      n = target();
      for (var i = 0; i < n; i++) seed(i, cluster && i % 2 === 0);
      L = o.leader && n > 1 ? n - 1 : -1;
    }
    function grid() {
      cell = Math.max(8, o.cohR * u);
      cols = Math.max(1, Math.ceil(W / cell));
      rows = Math.max(1, Math.ceil(H / cell));
      cStart = new Int32Array(cols * rows);
      cCount = new Int32Array(cols * rows);
    }
    function buildGrid() {
      cCount.fill(0);
      for (var i = 0; i < n; i++) {
        var gx = clamp((px[i] / cell) | 0, 0, cols - 1), gy = clamp((py[i] / cell) | 0, 0, rows - 1), k = gy * cols + gx;
        cellOf[i] = k;
        cCount[k]++;
      }
      var acc = 0;
      for (var c = 0; c < cStart.length; c++) { cStart[c] = acc; acc += cCount[c]; cCount[c] = 0; }
      for (var j = 0; j < n; j++) { var kk = cellOf[j]; order[cStart[kk] + cCount[kk]++] = j; }
    }
    // Reynolds steering: desired direction at max speed minus velocity, limited to max force.
    function steer(i, dx, dy, w, ms, mf) {
      var m = Math.sqrt(dx * dx + dy * dy);
      if (m < 1e-6 || w === 0) return;
      var sx = dx / m * ms - vx[i], sy = dy / m * ms - vy[i], s = Math.sqrt(sx * sx + sy * sy);
      if (s > mf) { sx *= mf / s; sy *= mf / s; }
      ax[i] += sx * w;
      ay[i] += sy * w;
    }

    function rules(ms, mf) {
      var sepR = o.sepR * u, aliR = o.aliR * u, cohR = o.cohR * u;
      var sep2 = sepR * sepR, ali2 = aliR * aliR, coh2 = cohR * cohR;
      for (var i = 0; i < n; i++) {
        ax[i] = ay[i] = 0;
        if (i === L) continue;
        var x = px[i], y = py[i], sx = 0, sy = 0, sc = 0, lx = 0, ly = 0, lc = 0, cx = 0, cy = 0, cc = 0;
        var gx = clamp((x / cell) | 0, 0, cols - 1), gy = clamp((y / cell) | 0, 0, rows - 1);
        for (var yy = Math.max(0, gy - 1); yy <= Math.min(rows - 1, gy + 1); yy++) {
          for (var xx = Math.max(0, gx - 1); xx <= Math.min(cols - 1, gx + 1); xx++) {
            var c = yy * cols + xx, st = cStart[c], en = st + cCount[c];
            for (var k = st; k < en; k++) {
              var j = order[k];
              if (j === i) continue;
              var dx = x - px[j], dy = y - py[j], d2 = dx * dx + dy * dy;
              if (d2 > coh2 || d2 === 0) continue;
              if (d2 < sep2) { sx += dx / d2; sy += dy / d2; sc++; }
              if (d2 < ali2) { lx += vx[j]; ly += vy[j]; lc++; }
              cx += px[j]; cy += py[j]; cc++;
            }
          }
        }
        if (sc) steer(i, sx, sy, o.sepW, ms, mf);
        if (lc) steer(i, lx, ly, o.aliW, ms, mf);
        if (cc) steer(i, cx / cc - x, cy / cc - y, o.cohW, ms, mf);
      }
    }

    function pointerForces(ms, mf) {
      var p = host.ptr, act = p.act;
      if (o.mode === 'none' || act < 0.002) return;
      var Rr = o.pointerRadius * u, inner = o.innerRadius * u, str = o.pointerStrength * act;
      for (var i = 0; i < n; i++) {
        var dx = p.x - px[i], dy = p.y - py[i], d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (o.mode === 'avoid') {
          var ar = o.avoidRadius * u;
          if (d < ar) steer(i, -dx, -dy, 3 * str * (1 - d / ar), ms, mf);
        } else if (o.mode === 'orbit') {
          if (d < Rr * 1.3) {
            var ro = o.orbitRadius * u, cr = clamp((d - ro) / ro, -1, 1) * 0.9;
            steer(i, -dy / d + dx / d * cr, dx / d + dy / d * cr, 2 * str * (i === L ? 1.3 : 1), ms, mf);
          }
        } else {
          // Follow: each fish aims at its own slowly turning spot around the pointer, so the
          // school gathers as a loose cloud that mills there instead of a column into one point.
          if (i === L) { steer(i, dx, dy, 1.7 * str * smooth01((d - inner * 0.3) / inner), ms, mf); continue; }
          var ph = i * 2.39996 + host.time * 0.25 * (i % 2 ? 1 : -1), rr = inner * (0.7 + 2.3 * ((i * 0.618034) % 1));
          var tx = dx + Math.cos(ph) * rr, ty = dy + Math.sin(ph) * rr, td = Math.sqrt(tx * tx + ty * ty);
          var w = str * (0.55 + 0.45 * falloff(d / Rr)) * (0.35 + 0.65 * smooth01(td / inner));
          steer(i, tx, ty, w * 1.25, ms, mf);
        }
      }
    }

    function spawn(dt) {
      var p = host.ptr;
      if (!o.spawn || !p.down || !p.present || envOf().touch || p.speed < 30) return;
      spawnClock += dt;
      if (spawnClock < 0.05) return;
      spawnClock = 0;
      var i;
      if (n < MAX) i = n++;
      else { i = ring; ring = (ring + 1) % MAX; }
      px[i] = p.x; py[i] = p.y;
      vx[i] = p.vx / 60 * 0.3; vy[i] = p.vy / 60 * 0.3;
      ang[i] = Math.atan2(vy[i], vx[i]);
      if (o.leader) L = i;
    }

    function integrate(f, ms) {
      var m = o.size * u, turn = 1 - Math.pow(0.72, f);
      for (var i = 0; i < n; i++) {
        var lim = i === L ? ms * 1.08 : ms * (0.86 + 0.14 * ((i * 0.381966) % 1));
        vx[i] += ax[i] * f;
        vy[i] += ay[i] * f;
        var s = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
        if (s > lim) { vx[i] *= lim / s; vy[i] *= lim / s; }
        px[i] += vx[i] * f;
        py[i] += vy[i] * f;
        if (o.edge === 'bounce') {
          if (px[i] < m) vx[i] += 0.12 * u * f; else if (px[i] > W - m) vx[i] -= 0.12 * u * f;
          if (py[i] < m) vy[i] += 0.12 * u * f; else if (py[i] > H - m) vy[i] -= 0.12 * u * f;
        } else {
          if (px[i] < -m) px[i] += W + 2 * m; else if (px[i] > W + m) px[i] -= W + 2 * m;
          if (py[i] < -m) py[i] += H + 2 * m; else if (py[i] > H + m) py[i] -= H + 2 * m;
        }
        if (s > 0.02) ang[i] += wrapAngle(Math.atan2(vy[i], vx[i]) - ang[i], TAU) * turn;
      }
    }

    function stepFrames(dt, withPointer) {
      // Calm cruise while nobody points; the school quickens to full speed when the pointer engages.
      var act = withPointer ? host.ptr.act : 0, pace = o.calm + (1 - o.calm) * act;
      var f = Math.min(dt, 0.05) * 60, ms = o.maxSpeed * u * pace, mf = o.maxForce * u;
      frames = f;
      if (withPointer) spawn(dt);
      buildGrid();
      rules(ms, mf);
      if (L >= 0) {
        var t = host.time * 0.35;
        var h = wander(t) * PI * 1.6 + wander(t * 0.37 + 40) * PI;
        steer(L, Math.cos(h), Math.sin(h), o.wander, ms, mf * 1.6);
      }
      if (withPointer) pointerForces(ms, mf);
      if (o.scroll && withPointer) {
        var push = clamp(host.scrollV / 2000, -1, 1) * mf * 2 * o.scroll;
        for (var i = 0; i < n; i++) ay[i] -= push;
      }
      integrate(f, ms);
    }

    return {
      colorKeys: { color: 'main', leaderColor: 'leader' },
      resize: function (w, h, first) {
        if (W > 0) {
          for (var i = 0; i < n; i++) { px[i] *= w / W; py[i] *= h / H; }
        }
        var was = W;
        W = w; H = h;
        u = clamp(Math.min(w, h) / 900, 0.6, 1.4);
        grid();
        if (!was) populate(o.start === 'center');
      },
      quality: function () {
        var t = target();
        if (t < n) { n = t; if (L >= n) L = o.leader ? n - 1 : -1; }
        else if (t > n) { for (var i = n; i < t; i++) seed(i, false); n = t; }
      },
      configure: function (opts) {
        memory();
        if ('count' in opts) { this.quality(); }
        if ('cohR' in opts) grid();
      },
      step: function (dt) { stepFrames(dt, true); },
      settle: function () {
        for (var i = 0; i < n; i++) seed(i, false);
        for (var k = 0; k < 600; k++) stepFrames(1 / 60, false);
      },
      draw: function () {
        host.begin(o.trail);
        var sz = o.size * clamp(u, 0.85, 1.25), col = host.c('main'), spin = host.skinB.spin;
        for (var i = 0; i < n; i++) {
          if (i === L) continue;
          var a = ang[i];
          if (spin) a += Math.sin(host.time * 1.3 + i * 1.7) * 0.6;
          host.paint(px[i], py[i], a, sz * (0.85 + 0.3 * ((i * 0.618) % 1)), col, o.alpha, i);
        }
        if (L >= 0) host.paint(px[L], py[L], ang[L], sz * o.leaderScale, host.c('leader'), 1, L);
        host.end();
      },
      burst: function () {
        for (var i = 0; i < n; i++) {
          if (i % 2) continue;
          px[i] = W / 2 + (R() - 0.5) * 30 * u;
          py[i] = H / 2 + (R() - 0.5) * 30 * u;
        }
      },
      stats: function () {
        var p = host.ptr, sd = 0, sn = 0;
        for (var i = 0; i < n; i++) {
          var dx = px[i] - p.x, dy = py[i] - p.y;
          sd += Math.sqrt(dx * dx + dy * dy);
          var best = 1e9;
          for (var j = 0; j < n; j++) {
            if (j === i) continue;
            var ex = px[i] - px[j], ey = py[i] - py[j], d2 = ex * ex + ey * ey;
            if (d2 < best) best = d2;
          }
          sn += Math.sqrt(best);
        }
        return { n: n, meanDist: n ? sd / n : 0, meanNearest: n ? sn / n : 0, leader: L >= 0 ? [px[L], py[L]] : null, act: p.act, frames: frames };
      }
    };
  };

  /* ------------------------------------------------------------------ */
  /* glyphs: iron filings combed by the pointer (SPEC 8.8)                */
  /* Canvas 2D: a cached rest layer plus only the awake marks per frame.  */
  /* ------------------------------------------------------------------ */

  TYPES.glyphs = function (host) {
    var o = host.opt({
      glyph: 'line', pitchX: 10, pitchY: 14, len: 8, width: 1, restAngle: 90, color: 'line', hitColor: 'accent',
      radius: 60, laneWidth: 56, laneMax: 3, turnAhead: 0.75, staggerSpeed: 100, followHold: 0.5, trail: 1,
      hitRelease: 1, hitAmount: 0.5, k: 40, zeta: 1.1, speedScale: 0.55, minSpeed: 20, alignOffset: 0,
      maxMarks: 25000, chars: '', swoosh: true, burst: 'intro', size: 0
    }, { laneMax: 1.5, pitchX: 11, pitchY: 15 });
    var B = 12, SEG = 16;
    var W = 0, H = 0, cols = 0, rows = 0, N = 0, pX = 10, pY = 14, len = 8, ox = 0, oy = 0, M = PI, rest = PI / 2, line = true;
    var gx, gy, theta, omega, mem, ang, held, hit, prevA, aCur, stamp, awake, list, bucket, fid = 0, awakeN = 0, drawnAwake = 0;
    var restMask = null, restTint = null, restOld = null, tintStamp = -1, dirty = true;
    var hasHeading = false, heading = 0, turn = 0, front = 0, wasActive = false, laneLen = 0;
    var PX = new Float32Array(SEG + 1), PYs = new Float32Array(SEG + 1), PH = new Float32Array(SEG + 1);
    var auto = null;

    host.role('base', o.color, 'line');
    host.role('hit', o.hitColor, 'accent');
    host.memory = 0.3;

    function setGlyph(spec) {
      line = spec === 'line' || !spec;
      var skin = host.useSkin(line ? 'line' : spec, o);
      M = skin.directional ? TAU : PI;
    }
    setGlyph(o.glyph);

    function build() {
      var s = clamp(H / 900, 0.75, 1.25);
      pX = o.pitchX * s; pY = o.pitchY * s;
      cols = Math.ceil(W / pX) + 1; rows = Math.ceil(H / pY) + 1;
      while (cols * rows > o.maxMarks) { pX *= 1.1; pY *= 1.1; cols = Math.ceil(W / pX) + 1; rows = Math.ceil(H / pY) + 1; }
      len = (o.size || o.len) * s;
      ox = (W - (cols - 1) * pX) / 2; oy = (H - (rows - 1) * pY) / 2;
      N = cols * rows;
      gx = new Float32Array(N); gy = new Float32Array(N);
      theta = new Float32Array(N); omega = new Float32Array(N); mem = new Float32Array(N); ang = new Float32Array(N);
      held = new Float32Array(N); hit = new Float32Array(N); prevA = new Float32Array(N); aCur = new Float32Array(N);
      stamp = new Uint32Array(N); awake = new Uint8Array(N); list = new Int32Array(N); bucket = new Uint8Array(N);
      rest = o.restAngle * PI / 180;
      for (var i = 0; i < N; i++) {
        gx[i] = ox + (i % cols) * pX;
        gy[i] = oy + Math.floor(i / cols) * pY;
        theta[i] = rest;
      }
      awakeN = 0;
      buildRest();
    }

    function variantOf(i) { return ((i * 2654435761) >>> 0) % 9973; }

    // Rest layer: drawn once as an alpha mask, tinted with one composite op when colours change.
    function buildRest() {
      if (restTint && host.skinMix < 1) {
        restOld = restOld || document.createElement('canvas');
        restOld.width = restTint.width; restOld.height = restTint.height;
        restOld.getContext('2d').drawImage(restTint, 0, 0);
      }
      var cw = host.canvas.width, ch = host.canvas.height, d = host.dpr;
      restMask = restMask || document.createElement('canvas');
      restMask.width = cw; restMask.height = ch;
      var c = restMask.getContext('2d');
      c.clearRect(0, 0, cw, ch);
      c.fillStyle = '#000';
      if (line) {
        var hl = len / 2 * d, hw = Math.max(0.5, o.width / 2) * d, cs = Math.cos(rest), sn = Math.sin(rest);
        c.beginPath();
        for (var i = 0; i < N; i++) quad(c, gx[i] * d, gy[i] * d, cs, sn, hl, hw);
        c.fill();
      } else {
        var skin = host.skinB, black = [0, 0, 0, 1];
        for (var j = 0; j < N; j++) {
          var spr = host.sprite(skin, variantOf(j) % (skin.variants || 1), len, black), k = len / spr.unit;
          var a = skin.round ? 0 : rest, cc = Math.cos(a) * k, ss = Math.sin(a) * k;
          c.setTransform(cc, ss, -ss, cc, gx[j] * d, gy[j] * d);
          c.drawImage(spr, -spr.width / 2, -spr.height / 2);
        }
        c.setTransform(1, 0, 0, 1, 0, 0);
      }
      tintStamp = -1;
      dirty = true;
    }
    function tint() {
      if (tintStamp === host.colorStamp && restTint) return;
      tintStamp = host.colorStamp;
      restTint = restTint || document.createElement('canvas');
      restTint.width = restMask.width; restTint.height = restMask.height;
      var c = restTint.getContext('2d');
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, restTint.width, restTint.height);
      c.drawImage(restMask, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = css(host.c('base'));
      c.fillRect(0, 0, restTint.width, restTint.height);
      dirty = true;
    }
    function quad(c, x, y, cs, sn, hl, hw) {
      c.moveTo(x + cs * hl - sn * hw, y + sn * hl + cs * hw);
      c.lineTo(x + cs * hl + sn * hw, y + sn * hl - cs * hw);
      c.lineTo(x - cs * hl + sn * hw, y - sn * hl - cs * hw);
      c.lineTo(x - cs * hl - sn * hw, y - sn * hl + cs * hw);
      c.closePath();
    }

    // Pointer heading, turn rate, lane polyline and the stagger front.
    function track(P, dt) {
      var a = 1 - Math.exp(-dt / 0.08), active = P.present && P.speed > o.minSpeed;
      if (active) {
        var h = Math.atan2(P.vy, P.vx);
        if (hasHeading && wasActive) {
          var dh = wrapAngle(h - heading, TAU);
          turn += (clamp(dh / dt, -TAU, TAU) - turn) * a;
          front *= Math.exp(-Math.abs(dh) / 1.05);
        } else {
          front = o.radius;
          turn = 0;
        }
        heading = h;
        hasHeading = true;
        var ease = easeOut2(P.speed / 400), maxSide = Math.max(W, H);
        laneLen = o.radius + Math.max(0, o.laneMax * maxSide - o.radius) * ease;
        front = Math.max(o.radius, Math.min(laneLen, front + o.staggerSpeed * pX * dt));
        var X = P.x, Y = P.y, seg = laneLen / SEG;
        PX[0] = X; PYs[0] = Y; PH[0] = heading;
        for (var k = 1; k <= SEG; k++) {
          var hh = heading + clamp(turn * o.turnAhead * k / SEG, -2.6, 2.6);
          X += Math.cos(hh) * seg; Y += Math.sin(hh) * seg;
          PX[k] = X; PYs[k] = Y; PH[k] = hh;
        }
      } else {
        turn *= 1 - a;
      }
      wasActive = active;
      return active;
    }

    function influence(P) {
      fid = (fid + 1) >>> 0 || 1;
      var segLen = laneLen / SEG, segs = Math.min(SEG, Math.ceil(front / segLen));
      var lw = o.laneWidth, r = o.radius;
      var x0 = P.x - r, x1 = P.x + r, y0 = P.y - r, y1 = P.y + r;
      for (var k = 0; k <= segs; k++) {
        if (PX[k] - lw < x0) x0 = PX[k] - lw; if (PX[k] + lw > x1) x1 = PX[k] + lw;
        if (PYs[k] - lw < y0) y0 = PYs[k] - lw; if (PYs[k] + lw > y1) y1 = PYs[k] + lw;
      }
      var c0 = Math.max(0, Math.floor((x0 - ox) / pX)), c1 = Math.min(cols - 1, Math.ceil((x1 - ox) / pX));
      var r0 = Math.max(0, Math.floor((y0 - oy) / pY)), r1 = Math.min(rows - 1, Math.ceil((y1 - oy) / pY));
      var off = o.alignOffset * PI / 180;
      for (var row = r0; row <= r1; row++) {
        for (var col = c0; col <= c1; col++) {
          var i = row * cols + col, x = gx[i], y = gy[i];
          var dx = x - P.x, dy = y - P.y, d2 = dx * dx + dy * dy, a = 0, tg = heading;
          if (d2 < r * r) a = falloff(Math.sqrt(d2) / r);
          var best = 1e18, bh = heading, along = 0;
          for (var s = 0; s < segs; s++) {
            var sx = PX[s + 1] - PX[s], sy = PYs[s + 1] - PYs[s], l2 = sx * sx + sy * sy || 1;
            var t = clamp(((x - PX[s]) * sx + (y - PYs[s]) * sy) / l2, 0, 1);
            var ex = PX[s] + sx * t - x, ey = PYs[s] + sy * t - y, e2 = ex * ex + ey * ey;
            if (e2 < best) { best = e2; bh = PH[s + 1]; along = (s + t) * segLen; }
          }
          if (best < lw * lw && along <= front) {
            var b = falloff(Math.sqrt(best) / lw);
            if (b > a) { a = b; tg = bh; }
          }
          if (a <= 0.001) continue;
          aCur[i] = a;
          stamp[i] = fid;
          ang[i] = theta[i] + wrapAngle(tg + off - theta[i], M);
          if (!awake[i]) { awake[i] = 1; list[awakeN++] = i; }
        }
      }
    }

    // Damped springs, sub-stepped at 1/120 s; marks at rest leave the awake list.
    function springs(dt) {
      var kk = o.k, z = o.zeta, pd = dt * o.speedScale, ns = Math.max(1, Math.ceil(pd * 120)), h = pd / ns;
      var hd = dt / o.hitRelease, td = dt / o.trail, w = 0;
      for (var j = 0; j < awakeN; j++) {
        var i = list[j], a = stamp[i] === fid ? aCur[i] : 0, rise = a - prevA[i];
        prevA[i] = a;
        var hv = hit[i] + (rise > 0 ? rise : 0) - hd;
        hit[i] = hv < 0 ? 0 : hv > 1 ? 1 : hv;
        if (a >= mem[i]) { mem[i] = a; held[i] = 0; }
        else { held[i] += dt; if (held[i] > o.followHold) mem[i] = Math.max(a, mem[i] - td); }
        var th = theta[i], om = omega[i];
        var rn = th + wrapAngle(rest - th, M), g = rn + wrapAngle(ang[i] - rn, M) * mem[i];
        for (var s = 0; s < ns; s++) { om += (kk * kk * (g - th) - 2 * z * kk * om) * h; th += om * h; }
        if (mem[i] <= 0 && hit[i] <= 0 && Math.abs(om) < 1e-3 && Math.abs(wrapAngle(th - rest, M)) < 2e-3) {
          theta[i] = rest; omega[i] = 0; mem[i] = 0; prevA[i] = 0; awake[i] = 0;
        } else {
          theta[i] = th; omega[i] = om; list[w++] = i;
        }
      }
      awakeN = w;
    }

    function core(P, dt) {
      if (track(P, dt)) influence(P); else fid = (fid + 1) >>> 0 || 1;
      springs(dt);
    }

    // Autopilot: a virtual pointer sweeping an S curve (static fallback and intro burst).
    function autoPointer(t) {
      var u = clamp(t / 1.1, 0, 1), x = W * (0.12 + 0.76 * u), y = H * (0.62 + 0.13 * Math.sin(u * PI * 1.3));
      var u2 = clamp((t + 0.01) / 1.1, 0, 1);
      var x2 = W * (0.12 + 0.76 * u2), y2 = H * (0.62 + 0.13 * Math.sin(u2 * PI * 1.3));
      return { x: x, y: y, vx: (x2 - x) / 0.01, vy: (y2 - y) / 0.01, speed: Math.hypot(x2 - x, y2 - y) / 0.01, present: u < 1 };
    }

    function drawMarks(ctx, d) {
      var base = host.c('base'), hc = host.c('hit'), i, j;
      for (j = 0; j < awakeN; j++) { i = list[j]; bucket[j] = Math.round(Math.min(1, hit[i] / 0.5) * (B - 1)); }
      if (line) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        var hl = len / 2 * d;
        for (var b = 0; b < B; b++) {
          var any = false;
          ctx.beginPath();
          for (j = 0; j < awakeN; j++) {
            if (bucket[j] !== b) continue;
            i = list[j];
            var hw = Math.max(0.5, o.width / 2) * (1 + o.hitAmount * hit[i]) * d;
            quad(ctx, gx[i] * d, gy[i] * d, Math.cos(theta[i]), Math.sin(theta[i]), hl, hw);
            any = true;
          }
          if (any) { ctx.fillStyle = css(mixColor(base, hc, b / (B - 1))); ctx.fill(); }
        }
      } else {
        var skin = host.skinB, round = skin.round;
        for (j = 0; j < awakeN; j++) {
          i = list[j];
          var col = mixColor(base, hc, bucket[j] / (B - 1));
          var sc = 1 + o.hitAmount * hit[i] + (round ? 0.8 * mem[i] : 0);
          host._blit(skin, gx[i], gy[i], round ? 0 : theta[i], len * sc, col, 1, variantOf(i));
        }
      }
    }

    return {
      colorKeys: { color: 'base', hitColor: 'hit' },
      resize: function (w, h) { W = w; H = h; build(); },
      configure: function (opts) {
        for (var k in opts) if (/^(pitchX|pitchY|len|size|width|restAngle|maxMarks|chars)$/.test(k)) { if (k === 'chars') setGlyph(o.glyph); build(); return; }
      },
      reskin: function (skin) {
        line = skin.name === 'line';
        M = skin.directional ? TAU : PI;
        o.glyph = skin.name;
        buildRest();
      },
      step: function (dt) {
        if (auto) {
          auto.t += dt;
          var P = autoPointer(auto.t);
          if (!P.present) auto = null;
          core(P, dt);
        } else {
          core(host.ptr, dt);
        }
      },
      settle: function () {
        for (var i = 0; i < N; i++) { theta[i] = rest; omega[i] = mem[i] = hit[i] = prevA[i] = 0; awake[i] = 0; }
        awakeN = 0;
        wasActive = hasHeading = false;
        if (!o.swoosh) return;
        for (var t = 0; t < 1.1; t += 1 / 60) core(autoPointer(t), 1 / 60);
      },
      draw: function (force) {
        if (host.colorMoving || tintStamp !== host.colorStamp) tint();
        var mixing = host.skinMix < 1 && restOld;
        if (!force && !dirty && !mixing && awakeN === 0 && drawnAwake === 0) return;
        var ctx = host.begin(0), d = host.dpr;
        if (mixing) {
          var e = smooth01(host.skinMix);
          ctx.globalAlpha = 1 - e; ctx.drawImage(restOld, 0, 0);
          ctx.globalAlpha = e; ctx.drawImage(restTint, 0, 0);
          ctx.globalAlpha = 1;
        } else {
          ctx.drawImage(restTint, 0, 0);
          restOld = null;
        }
        if (awakeN) {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.beginPath();
          for (var j = 0; j < awakeN; j++) { var i = list[j]; ctx.rect((gx[i] - pX / 2) * d, (gy[i] - pY / 2) * d, pX * d, pY * d); }
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
          drawMarks(ctx, d);
        }
        host.end();
        drawnAwake = awakeN;
        dirty = false;
      },
      burst: function () { auto = { t: 0 }; },
      stats: function () {
        var maxHit = 0, off = 0;
        for (var j = 0; j < awakeN; j++) {
          var i = list[j];
          if (hit[i] > maxHit) maxHit = hit[i];
          if (Math.abs(wrapAngle(theta[i] - rest, M)) > 0.2) off++;
        }
        return { marks: N, awake: awakeN, turned: off, maxHit: maxHit, front: front, laneLen: laneLen, cols: cols, rows: rows };
      }
    };
  };

  /* ------------------------------------------------------------------ */
  /* drift: slow particles with depth, pointer wind and scroll push       */
  /* ------------------------------------------------------------------ */

  var DRIFT_PRESETS = {
    pollen: { skin: 'glow', angle: -80, speed: 12, size: 11, color: 'accent', alpha: 0.75, wobble: 1, accentColor: 'muted', accentShare: 0.3 },
    snow: { skin: 'dot', angle: 95, speed: 26, size: 3.4, color: 'muted', alpha: 0.75, wobble: 0.8 },
    dust: { skin: 'glow', angle: 12, speed: 6, size: 6, color: 'muted', alpha: 0.6, wobble: 1.4, count: 130 },
    embers: { skin: 'spark', angle: -90, speed: 30, size: 7, color: 'accent', alpha: 0.9, wobble: 1.2 },
    bubbles: { skin: 'ring', angle: -90, speed: 22, size: 9, color: 'muted', alpha: 0.45, wobble: 1.1, count: 50 },
    leaves: { skin: 'leaf', angle: 100, speed: 28, size: 24, color: 'muted', alpha: 0.8, wobble: 1.4, count: 26, accentShare: 0.2 },
    petals: { skin: 'petal', angle: 70, speed: 24, size: 16, color: 'accent', alpha: 0.7, wobble: 1.4, count: 34 },
    seeds: { skin: 'seed', angle: -15, speed: 18, size: 18, color: 'muted', alpha: 0.75, wobble: 1, count: 40 }
  };

  TYPES.drift = function (host) {
    var preset = DRIFT_PRESETS[host.user.preset] || DRIFT_PRESETS.pollen;
    var DEF = {
      preset: 'pollen', count: 90, skin: 'glow', size: 11, sizeVar: 0.6, layers: 3, speed: 12, angle: -80, wobble: 1,
      color: 'accent', accentColor: 'accent', accentShare: 0.08, alpha: 0.5, wind: 1, windRadius: 220, drag: 1.4,
      scroll: 1, burst: 'intro', seed: 3
    };
    var o = host.opt(DEF, null, preset);
    if (envOf().phone && !('count' in host.user)) o.count = Math.round(o.count * 0.55);
    var MAX = 600, n = 0, W = 0, H = 0, u = 1, R = function () { return host.rng(); };
    var x = new Float32Array(MAX), y = new Float32Array(MAX), z = new Float32Array(MAX), ex = new Float32Array(MAX), ey = new Float32Array(MAX);
    var ph = new Float32Array(MAX), sz = new Float32Array(MAX), rot = new Float32Array(MAX), spin = new Float32Array(MAX), acc = new Uint8Array(MAX);

    host.role('main', o.color, 'muted');
    host.role('accent', o.accentColor, 'accent');
    host.useSkin(o.skin, o);

    function count() { return Math.min(MAX, Math.max(8, Math.round(o.count * host.q))); }
    function seed(i, layer) {
      x[i] = R() * W; y[i] = R() * H;
      z[i] = (layer + 1) / o.layers * (0.85 + R() * 0.15);
      ex[i] = ey[i] = 0;
      ph[i] = R() * TAU;
      sz[i] = 1 - o.sizeVar / 2 + R() * o.sizeVar;
      rot[i] = R() * TAU;
      spin[i] = (R() - 0.5) * 1.6;
      acc[i] = R() < o.accentShare ? 1 : 0;
    }
    // Particles are stored far layer first so they draw back to front.
    function populate() {
      n = count();
      var per = Math.ceil(n / o.layers);
      for (var i = 0; i < n; i++) seed(i, Math.min(o.layers - 1, Math.floor(i / per)));
    }
    function move(dt, live) {
      var p = host.ptr, a = o.angle * PI / 180, ca = Math.cos(a), sa = Math.sin(a), sp = o.speed * u;
      var wr = o.windRadius * u, wind = live && p.present ? o.wind : 0, decay = Math.exp(-o.drag * dt);
      var push = live ? host.scrollV * 0.22 * o.scroll : 0, m = 30 * u, t = host.time;
      for (var i = 0; i < n; i++) {
        var zi = z[i], wob = Math.sin(t * (0.5 + zi * 0.3) + ph[i]) * o.wobble * sp * 0.6;
        if (wind) {
          var dx = x[i] - p.x, dy = y[i] - p.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < wr) {
            var f = (1 - d / wr) * wind * zi * 2.2 * dt;
            ex[i] += p.vx * f; ey[i] += p.vy * f;
            ex[i] += dx / (d || 1) * 30 * f; ey[i] += dy / (d || 1) * 30 * f;
          }
        }
        ex[i] *= decay; ey[i] *= decay;
        x[i] += (ca * sp * zi - sa * wob + ex[i]) * dt;
        y[i] += (sa * sp * zi + ca * wob + ey[i] - push * zi) * dt;
        rot[i] += spin[i] * dt * (1 + Math.abs(ex[i]) * 0.02);
        if (x[i] < -m) x[i] += W + 2 * m; else if (x[i] > W + m) x[i] -= W + 2 * m;
        if (y[i] < -m) y[i] += H + 2 * m; else if (y[i] > H + m) y[i] -= H + 2 * m;
      }
    }
    return {
      colorKeys: { color: 'main', accentColor: 'accent' },
      resize: function (w, h) {
        if (W > 0) for (var i = 0; i < n; i++) { x[i] *= w / W; y[i] *= h / H; }
        var was = W;
        W = w; H = h; u = clamp(Math.min(w, h) / 900, 0.6, 1.4);
        if (!was) populate();
      },
      quality: function () { var t = count(); if (t !== n) { var old = n; n = t; for (var i = old; i < n; i++) seed(i, o.layers - 1); } },
      configure: function (opts) {
        var p = opts.preset && DRIFT_PRESETS[opts.preset];
        if (p) {
          // A new preset replaces the look; options passed in the same call still win.
          var fresh = assign({}, DEF, p);
          for (var k in fresh) if (!(k in opts)) { o[k] = fresh[k]; host.user[k] = fresh[k]; }
          if (envOf().phone && !('count' in opts)) o.count = Math.round(o.count * 0.55);
          host.role('main', o.color, 'muted');
          host.role('accent', o.accentColor, 'accent');
          if (!('skin' in opts)) host.reskin(o.skin);
          populate();
          return;
        }
        if ('count' in opts || 'layers' in opts) populate();
      },
      step: function (dt) { move(dt, true); },
      settle: function () { for (var k = 0; k < 30; k++) move(1 / 30, false); },
      draw: function () {
        host.begin(0);
        var main = host.c('main'), ac = host.c('accent'), spinning = host.skinB.spin || !host.skinB.directional;
        var ang = o.angle * PI / 180, base = o.size * clamp(u, 0.85, 1.25);
        for (var i = 0; i < n; i++) {
          var zi = z[i], a = spinning ? rot[i] : ang + Math.atan2(ey[i], 40 + Math.abs(ex[i])) * 0.5;
          host.paint(x[i], y[i], a, base * sz[i] * (0.45 + 0.55 * zi), acc[i] ? ac : main, o.alpha * (0.3 + 0.7 * zi), i);
        }
        host.end();
      },
      burst: function () {
        for (var i = 0; i < n; i++) {
          var dx = x[i] - W / 2, dy = y[i] - H / 2, d = Math.sqrt(dx * dx + dy * dy) || 1;
          ex[i] += dx / d * 260 * z[i]; ey[i] += dy / d * 260 * z[i];
        }
      },
      stats: function () {
        var e = 0;
        for (var i = 0; i < n; i++) e += Math.sqrt(ex[i] * ex[i] + ey[i] * ey[i]);
        return { n: n, meanExtra: n ? e / n : 0, first: [x[0], y[0]] };
      }
    };
  };

  /* ------------------------------------------------------------------ */
  /* threads: points joined by lines when near; the pointer gathers them  */
  /* ------------------------------------------------------------------ */

  TYPES.threads = function (host) {
    var o = host.opt({
      count: 80, linkDist: 160, speed: 9, nodeSize: 3, hubShare: 0.1, color: 'muted', lineColor: 'muted',
      pointerColor: 'accent', lineAlpha: 0.55, lineWidth: 1, pointerRadius: 230, pull: 0.28, scroll: 0.5,
      burst: 'intro', seed: 5
    }, { count: 36, linkDist: 120 });
    var MAX = 400, n = 0, W = 0, H = 0, u = 1, R = function () { return host.rng(); };
    var hx = new Float32Array(MAX), hy = new Float32Array(MAX), dir = new Float32Array(MAX), sp = new Float32Array(MAX);
    var fx = new Float32Array(MAX), fy = new Float32Array(MAX), qx = new Float32Array(MAX), qy = new Float32Array(MAX), hub = new Uint8Array(MAX);
    var LB = 6, segs = [], pseg = [];
    for (var b = 0; b < LB; b++) { segs.push(new Float32Array(MAX * 24)); pseg.push(new Float32Array(MAX * 4)); }
    var segN = new Int32Array(LB), psegN = new Int32Array(LB);
    var noise = noise1(o.seed + ':threads');

    host.role('node', o.color, 'muted');
    host.role('link', o.lineColor, 'muted');
    host.role('ptr', o.pointerColor, 'accent');
    host.memory = 2.5;

    function count() { return Math.min(MAX, Math.max(12, Math.round(o.count * host.q))); }
    function populate() {
      n = count();
      for (var i = 0; i < n; i++) {
        hx[i] = R() * W; hy[i] = R() * H; dir[i] = R() * TAU; sp[i] = 0.5 + R();
        fx[i] = fy[i] = 0; hub[i] = R() < o.hubShare ? 1 : 0;
      }
    }
    function move(dt, live) {
      var p = host.ptr, pr = o.pointerRadius * u, act = live ? p.act : 0, k = 1 - Math.exp(-dt * 3), m = 40 * u;
      var push = live ? host.scrollV * 0.06 * o.scroll : 0;
      for (var i = 0; i < n; i++) {
        dir[i] += noise(host.time * 0.15 + i * 7.3) * dt * 0.8;
        hx[i] += Math.cos(dir[i]) * o.speed * u * sp[i] * dt;
        hy[i] += (Math.sin(dir[i]) * o.speed * u * sp[i] - push) * dt;
        if (hx[i] < -m) hx[i] += W + 2 * m; else if (hx[i] > W + m) hx[i] -= W + 2 * m;
        if (hy[i] < -m) hy[i] += H + 2 * m; else if (hy[i] > H + m) hy[i] -= H + 2 * m;
        var tx = 0, ty = 0;
        if (act > 0.01) {
          var dx = p.x - hx[i], dy = p.y - hy[i], d = Math.sqrt(dx * dx + dy * dy);
          if (d < pr * 1.6) { var w = o.pull * act * falloff(d / (pr * 1.6)); tx = dx * w; ty = dy * w; }
        }
        fx[i] += (tx - fx[i]) * k; fy[i] += (ty - fy[i]) * k;
        qx[i] = hx[i] + fx[i]; qy[i] = hy[i] + fy[i];
      }
    }
    function links() {
      var L = o.linkDist * u, L2 = L * L, i, j;
      for (var b = 0; b < LB; b++) segN[b] = psegN[b] = 0;
      for (i = 0; i < n; i++) {
        for (j = i + 1; j < n; j++) {
          var dx = qx[i] - qx[j], dy = qy[i] - qy[j], d2 = dx * dx + dy * dy;
          if (d2 >= L2) continue;
          var a = 1 - Math.sqrt(d2) / L, bk = Math.min(LB - 1, Math.floor(a * a * LB));
          var arr = segs[bk], c = segN[bk];
          if (c + 4 > arr.length) continue;
          arr[c] = qx[i]; arr[c + 1] = qy[i]; arr[c + 2] = qx[j]; arr[c + 3] = qy[j];
          segN[bk] = c + 4;
        }
      }
      var p = host.ptr, pr = o.pointerRadius * u;
      if (p.present && p.act > 0.01) {
        for (i = 0; i < n; i++) {
          var ex = qx[i] - p.x, ey = qy[i] - p.y, e = Math.sqrt(ex * ex + ey * ey);
          if (e >= pr) continue;
          var pa = (1 - e / pr) * p.act, pb = Math.min(LB - 1, Math.floor(pa * LB)), parr = pseg[pb], pc = psegN[pb];
          parr[pc] = qx[i]; parr[pc + 1] = qy[i]; parr[pc + 2] = p.x; parr[pc + 3] = p.y;
          psegN[pb] = pc + 4;
        }
      }
    }
    function strokeBuckets(ctx, arrs, counts, col, alphaMax, d) {
      for (var b = 0; b < LB; b++) {
        var c = counts[b];
        if (!c) continue;
        var arr = arrs[b];
        ctx.beginPath();
        for (var k = 0; k < c; k += 4) { ctx.moveTo(arr[k] * d, arr[k + 1] * d); ctx.lineTo(arr[k + 2] * d, arr[k + 3] * d); }
        ctx.strokeStyle = css(col, alphaMax * (b + 1) / LB);
        ctx.stroke();
      }
    }
    return {
      colorKeys: { color: 'node', lineColor: 'link', pointerColor: 'ptr' },
      resize: function (w, h) {
        if (W > 0) for (var i = 0; i < n; i++) { hx[i] *= w / W; hy[i] *= h / H; }
        var was = W;
        W = w; H = h; u = clamp(Math.min(w, h) / 900, 0.6, 1.4);
        if (!was) populate();
      },
      quality: function () { var t = count(); if (t < n) n = t; },
      configure: function (opts) { if ('count' in opts) populate(); },
      step: function (dt) { move(dt, true); },
      settle: function () { move(0, false); },
      draw: function () {
        links();
        var ctx = host.begin(0), d = host.dpr;
        ctx.lineWidth = o.lineWidth * d;
        strokeBuckets(ctx, segs, segN, host.c('link'), o.lineAlpha, d);
        strokeBuckets(ctx, pseg, psegN, host.c('ptr'), 0.85, d);
        var nc = host.c('node');
        for (var pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          for (var i = 0; i < n; i++) {
            if (hub[i] !== pass) continue;
            var r = o.nodeSize * u * (pass ? 1.9 : 1) / 2 * d;
            ctx.moveTo(qx[i] * d + r, qy[i] * d);
            ctx.arc(qx[i] * d, qy[i] * d, r, 0, TAU);
          }
          ctx.fillStyle = css(pass ? host.c('node') : nc, pass ? 1 : 0.85);
          ctx.fill();
        }
        host.end();
      },
      burst: function () {
        for (var i = 0; i < n; i++) { fx[i] = (W / 2 - hx[i]) * 0.85; fy[i] = (H / 2 - hy[i]) * 0.85; }
      },
      stats: function () {
        var c = 0, pc = 0;
        for (var b = 0; b < LB; b++) { c += segN[b] / 4; pc += psegN[b] / 4; }
        return { n: n, links: c, pointerLinks: pc };
      }
    };
  };

  /* ------------------------------------------------------------------ */
  /* stream: sprites along a path, burst on arrival (SPEC 8.9, Cosmos)    */
  /* ------------------------------------------------------------------ */

  var PATHS = {
    spiral: function (u, o) { var a = u * o.turns * TAU, r = 1 - u; return [r * Math.cos(a), -r * Math.sin(a)]; },
    ring: function (u) { var a = u * TAU; return [0.62 * Math.cos(a), 0.62 * Math.sin(a)]; },
    wave: function (u, o) { return [-1.15 + 2.3 * u, 0.26 * Math.sin(u * o.turns * TAU)]; },
    arc: function (u) { var a = PI * (1.08 - 1.16 * u); return [0.95 * Math.cos(a), 0.62 - 0.95 * Math.sin(a)]; }
  };
  var CLOSED = { ring: true };
  var CARD_SIZES = [[72, 96], [80, 120], [56, 72]];
  var TABLE = 4096;

  // Default card art: a quiet procedural composition from the tokens.
  function defaultCard(ctx, w, h, k, pal) {
    var r = rng('card' + k), kind = k % 5, m = Math.min(w, h);
    ctx.fillStyle = css(pal.surface);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css(pal.accent, 0.1 + r() * 0.16);
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    if (kind === 0 || kind === 3) {
      ctx.translate(w * r.range(0.35, 0.65), h * r.range(0.3, 0.55));
      ctx.fillStyle = css(pal.accent, kind ? 0.55 : 0.9);
      ctx.fill(new Path2D(blobPath({ r: m * r.range(0.26, 0.36), points: 6, wobble: 0.28, seed: 'c' + k })));
      if (kind === 3) {
        ctx.fillStyle = css(pal.ink, 0.85);
        ctx.beginPath(); ctx.arc(m * 0.18, -m * 0.12, m * 0.06, 0, TAU); ctx.fill();
      }
    } else if (kind === 1) {
      ctx.strokeStyle = css(pal.accent, 0.8);
      ctx.lineWidth = Math.max(1, m * 0.025);
      for (var i = 0; i < 4; i++) {
        ctx.beginPath();
        for (var x = 0; x <= w; x += w / 24) {
          var y = h * (0.25 + i * 0.12) + Math.sin(x / w * TAU * 1.2 + i * 0.7 + k) * h * 0.04;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (kind === 2) {
      ctx.fillStyle = css(pal.accent, 0.75);
      ctx.beginPath(); ctx.arc(w * 0.42, h * 0.4, m * 0.26, 0, TAU); ctx.fill();
      ctx.fillStyle = css(pal.muted, 0.45);
      ctx.beginPath(); ctx.arc(w * 0.6, h * 0.5, m * 0.22, 0, TAU); ctx.fill();
    } else {
      ctx.translate(w * 0.5, h * 0.44);
      ctx.rotate(-0.7 + r() * 0.4);
      ctx.fillStyle = css(pal.accent, 0.85);
      ctx.fill(new Path2D(leafPath(-m * 0.36, 0, 0, m * 0.72, 0.34)));
    }
    ctx.restore();
    ctx.fillStyle = css(pal.ink, 0.28);
    roundRectPath(ctx, w * 0.12, h * 0.8, w * 0.46, Math.max(1.5, h * 0.035), h * 0.02);
    ctx.fill();
    ctx.fillStyle = css(pal.ink, 0.14);
    roundRectPath(ctx, w * 0.12, h * 0.87, w * 0.3, Math.max(1.5, h * 0.03), h * 0.02);
    ctx.fill();
  }

  TYPES.stream = function (host) {
    var o = host.opt({
      count: 60, path: 'spiral', turns: 8, spacing: 1, spread: 0.95, attenuation: 0.35, speed: 0.32,
      burst: 24, burstMs: 3200, rampMs: 700, scrollBoost: 8, cameraSize: 2500, stageMin: 2000, fadeIn: 8, fadeOut: 8,
      hollow: true, hollowSize: 0.45, hollowInner: 0.505, hollowOuter: 0.9, radius: 20, stroke: 'line', size: 1, reach: 1.12, shadow: 0.14,
      rotate: 'tangent', skin: '', color: 'muted', accentShare: 0.2, crossfade: 850, arrival: 1250, seed: 7, phoneScale: 0.62
    }, { count: 40 });
    if (o.turns === 8 && o.path !== 'spiral' && !('turns' in host.user)) o.turns = o.path === 'wave' ? 1.5 : 1;
    var W = 0, H = 0, N = 0, offset = 0, rate = 0, burstT = -1, arriveT = -1, setMix = 1, lastSig = '';
    var TX = new Float32Array(TABLE), TY = new Float32Array(TABLE), TDX = new Float32Array(TABLE), TDY = new Float32Array(TABLE);
    var sprites = [], oldSprites = null, images = [], drawFns = null;

    host.role('surface', 'surface', 'surface');
    host.role('accent', 'accent', 'accent');
    host.role('muted', 'muted', 'muted');
    host.role('ink', 'ink', 'ink');
    host.role('stroke', o.stroke, 'line');
    host.role('main', o.color, 'muted');
    if (o.skin) host.useSkin(String(o.skin).split(',')[0].trim(), o);

    function pathFn() {
      if (typeof o.path === 'function') return function (u) { var p = o.path(u); return Array.isArray(p) ? p : [p.x, p.y]; };
      return function (u) { return (PATHS[o.path] || PATHS.spiral)(u, o); };
    }
    // Arc-length table: equal spacing in space, not in parameter.
    function buildTable() {
      var f = pathFn(), S = 16384, acc = new Float32Array(S + 1), xs = new Float32Array(S + 1), ys = new Float32Array(S + 1);
      for (var i = 0; i <= S; i++) {
        var p = f(i / S);
        xs[i] = p[0]; ys[i] = p[1];
        if (i) acc[i] = acc[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
      }
      var total = acc[S] || 1, j = 0;
      for (var k = 0; k < TABLE; k++) {
        var target = k / (TABLE - 1) * total;
        while (j < S - 1 && acc[j + 1] < target) j++;
        var seg = acc[j + 1] - acc[j] || 1, t = (target - acc[j]) / seg;
        TX[k] = lerp(xs[j], xs[j + 1], t);
        TY[k] = lerp(ys[j], ys[j + 1], t);
        var dx = xs[j + 1] - xs[j], dy = ys[j + 1] - ys[j], m = Math.hypot(dx, dy) || 1;
        TDX[k] = dx / m; TDY[k] = dy / m;
      }
    }
    function scalePx() {
      // The spiral starts just beyond the corners, so every card is on screen for most of its trip.
      return o.path === 'spiral' ? o.reach * Math.hypot(W, H) / 2 : 0.5 * Math.max(W, H);
    }
    function camera() { return Math.max(o.stageMin, W) / o.cameraSize * (W < 700 ? o.phoneScale : 1); }
    function cardSize(i) {
      var img = images[i % (images.length || 1)], c = CARD_SIZES[i % 3], area = c[0] * c[1];
      var aspect = img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : c[0] / c[1];
      var h = Math.sqrt(area / aspect);
      return [h * aspect * o.size, h * o.size];
    }

    function collectImages() {
      var list = [];
      toList(o.images).forEach(function (s) {
        if (typeof s === 'string') { var im = new Image(); im.decoding = 'async'; im.src = s; list.push(im); }
        else if (s && s.tagName === 'IMG') list.push(s);
      });
      if (!list.length && host.ownCanvas) {
        var kids = host.el.querySelectorAll('img');
        for (var i = 0; i < kids.length; i++) {
          list.push(kids[i]);
          kids[i].style.setProperty('display', 'none');
        }
      }
      list.forEach(function (im) {
        if (!im.complete) im.addEventListener('load', function () { lastSig = ''; host.redraw(); });
      });
      return list;
    }

    function palette() {
      return { surface: host.c('surface'), accent: host.c('accent'), muted: host.c('muted'), ink: host.c('ink'), stroke: host.c('stroke') };
    }
    // Renders every card once at device resolution (cover crop, rounded clip, hairline).
    function renderCards() {
      var pal = palette(), P = camera() * host.dpr, out = [];
      var skins = o.skin ? toList(o.skin).map(function (s) { return resolveSkin(s, o, host); }) : null;
      var distinct = images.length || (drawFns && drawFns.length) || (skins ? skins.length * 3 : 15);
      for (var i = 0; i < Math.min(N, distinct * 3); i++) {
        var sz = cardSize(i), w = Math.max(2, Math.round(sz[0] * P)), h = Math.max(2, Math.round(sz[1] * P));
        var c = document.createElement('canvas'), x;
        if (skins) {
          var sk = skins[i % skins.length], s = Math.max(w, h) * 0.6, col = i % Math.round(1 / Math.max(0.01, o.accentShare)) === 0 ? pal.accent : host.c('main');
          c.width = c.height = Math.ceil(s * (sk.box || 1.3)) + 2;
          x = c.getContext('2d');
          x.translate(c.width / 2, c.height / 2);
          x.rotate(-PI / 2);
          x.fillStyle = x.strokeStyle = css(col);
          x.lineWidth = Math.max(1, s * 0.1);
          sk.draw(x, s, i % (sk.variants || 1), col);
          c.unit = s / P; c.bare = true;
          out.push(c);
          continue;
        }
        var pad = o.shadow > 0 ? Math.round(Math.min(w, h) * 0.16) : 0;
        c.width = w + 2 * pad; c.height = h + 2 * pad;
        x = c.getContext('2d');
        x.translate(pad, pad);
        var rr = o.radius * P * (w / (sz[0] * P));
        roundRectPath(x, 0, 0, w, h, rr);
        if (pad) {
          // A soft contact shadow, baked once into the sprite.
          x.save();
          x.shadowColor = css(pal.ink, o.shadow);
          x.shadowBlur = pad * 0.7;
          x.shadowOffsetY = pad * 0.25;
          x.fillStyle = css(pal.surface);
          x.fill();
          x.restore();
        }
        x.save();
        x.clip();
        var img = images.length ? images[i % images.length] : null;
        if (img && img.complete && img.naturalWidth) {
          var ia = img.naturalWidth / img.naturalHeight, ca = w / h, sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
          if (ia > ca) { sw = sh * ca; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / ca; sy = (img.naturalHeight - sh) / 2; }
          x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        } else if (drawFns && drawFns.length) {
          drawFns[i % drawFns.length](x, w, h, i, pal);
        } else {
          defaultCard(x, w, h, img ? i + 1 : i, pal);
        }
        x.restore();
        roundRectPath(x, 0.5, 0.5, w - 1, h - 1, rr);
        x.lineWidth = Math.max(1, 2 * host.dpr * camera());
        x.strokeStyle = css(pal.stroke);
        x.stroke();
        c.unit = sz[0];
        out.push(c);
      }
      return out;
    }
    function signature() {
      return [W, H, host.dpr, N, images.map(function (im) { return im.complete && im.naturalWidth ? 1 : 0; }).join(''),
        colorKey(host.c('surface')), colorKey(host.c('accent')), colorKey(host.c('ink')), colorKey(host.c('main'))].join('|');
    }
    function ensureCards() {
      if (host.colorMoving && sprites.length && host.frameNo % 15) return;
      var sig = signature();
      if (sig === lastSig) return;
      lastSig = sig;
      sprites = renderCards();
    }

    function burstFactor() {
      if (burstT < 0) return 1;
      var t = burstT * 1000, f = Math.min(t / o.burstMs, 1), ramp = Math.pow(Math.min(t / o.rampMs, 1), 2);
      if (f >= 1) { burstT = -1; return 1; }
      return (1 - ramp) + (1 + (o.burst - 1) * (1 - f) * (1 - f)) * ramp;
    }

    function setup() {
      N = Math.max(4, o.count | 0);
      images = collectImages();
      drawFns = typeof o.sprites === 'function' ? [o.sprites] : Array.isArray(o.sprites) ? o.sprites : null;
      buildTable();
      lastSig = '';
    }
    setup();

    return {
      colorKeys: { stroke: 'stroke', color: 'main' },
      resize: function (w, h) { W = w; H = h; lastSig = ''; },
      configure: function (opts) {
        if ('images' in opts || 'sprites' in opts) {
          oldSprites = sprites.slice();
          setMix = host.running || host.paused ? 0 : 1;
        }
        if ('path' in opts || 'turns' in opts || 'count' in opts || 'images' in opts || 'sprites' in opts) setup();
      },
      step: function (dt) {
        if (burstT >= 0) burstT += dt;
        if (arriveT >= 0) arriveT += dt;
        if (setMix < 1) setMix = Math.min(1, setMix + dt * 1000 / o.crossfade);
        var boost = 1 + Math.min(Math.abs(host.scrollV), 4000) / 1000 * o.scrollBoost;
        rate = o.speed * boost * burstFactor();
        offset = ((offset + rate * Math.min(dt, 0.15)) % 100 + 100) % 100;
      },
      settle: function () { burstT = -1; arriveT = -1; },
      reskin: function () { oldSprites = sprites.slice(); setMix = host.running || host.paused ? 0 : 1; lastSig = ''; },
      arrive: function () { burstT = 0; arriveT = 0; },
      burst: function () { burstT = 0; },
      draw: function () {
        ensureCards();
        var ctx = host.begin(0), d = host.dpr, cx = W / 2, cy = H / 2, S = scalePx(), P = camera();
        var closed = CLOSED[o.path], arrive = arriveT < 0 ? 1 : easeOut3(arriveT * 1000 / o.arrival);
        var hs = o.hollowSize, mix = smooth01(setMix);
        for (var i = 0; i < N; i++) {
          var nn = ((offset + (i / N - 0.5) * 100 * o.spacing) % 100 + 100) % 100;
          var k = Math.min(TABLE - 1, Math.round(nn / 100 * (TABLE - 1)));
          var x = TX[k] * S, y = TY[k] * S, r = Math.sqrt(x * x + y * y);
          if (o.spread !== 1 && r > 0) { var f = Math.pow(r / S, 1 / o.spread) * S / r; x *= f; y *= f; r *= f; }
          var alpha = arrive;
          if (!closed) {
            if (nn < o.fadeIn) alpha *= nn / o.fadeIn; else if (nn > 100 - o.fadeOut) alpha *= (100 - nn) / o.fadeOut;
          }
          if (o.hollow) alpha *= smoothstep(o.hollowInner, o.hollowOuter, Math.hypot(x / (hs * W), y / (hs * H)));
          if (alpha <= 0.01) continue;
          var sc = o.path === 'spiral' ? Math.pow(Math.min(r / S, 1), o.attenuation) : 1;
          var spr = sprites[i % sprites.length];
          if (!spr) continue;
          var size = spr.unit * P * sc, ext = Math.max(spr.width, spr.height) / d * (size / (spr.unit * P)) * 0.75;
          var X = cx + x, Y = cy + y;
          if (X < -ext || Y < -ext || X > W + ext || Y > H + ext) continue;
          var a = o.rotate === 'tangent' ? Math.atan2(TDY[k], TDX[k]) : 0, kk = sc;
          var c = Math.cos(a) * kk, s = Math.sin(a) * kk;
          ctx.setTransform(c, s, -s, c, X * d, Y * d);
          if (mix < 1 && oldSprites && oldSprites.length) {
            var os = oldSprites[i % oldSprites.length];
            ctx.globalAlpha = alpha * (1 - mix);
            ctx.drawImage(os, -os.width / 2, -os.height / 2);
          }
          ctx.globalAlpha = alpha * mix;
          ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
        }
        if (mix >= 1) oldSprites = null;
        host.end();
      },
      setImages: function (list) { host.set({ images: list }); },
      stats: function () { return { offset: offset, rate: rate, burst: burstT >= 0, cards: N, sprites: sprites.length }; }
    };
  };

  /* ------------------------------------------------------------------ */
  /* nebula: three soft gradients drifting very slowly, low frame rate    */
  /* ------------------------------------------------------------------ */

  TYPES.nebula = function (host) {
    var o = host.opt({ colors: '', alpha: 0, fps: 4, period: 48, size: 0.6, blobs: 3, follow: 0.04, scroll: 0.5, seed: 11 }, {});
    var W = 0, H = 0, acc = 1, R = rng(o.seed), ph = [], dirty = true, specs = toList(o.colors);
    for (var i = 0; i < 6; i++) ph.push([R() * TAU, R() * TAU, 0.7 + R() * 0.6, 0.2 + R() * 0.6, 0.2 + R() * 0.6]);
    for (var j = 0; j < 6; j++) host.role('c' + j, specs[j] || ['accent', 'accent', 'muted'][j % 3], 'accent');
    var lean = { x: 0, y: 0 };
    function colorAt(j) {
      var c = host.c('c' + j);
      if (!specs[j] && j % 3 === 1) c = hueShift(c, 48);
      return c;
    }
    return {
      res: 0.25,
      resize: function (w, h) { W = w; H = h; dirty = true; },
      step: function (dt) {
        acc += dt * (1 + Math.min(Math.abs(host.scrollV), 3000) / 3000 * o.scroll);
        var p = host.ptr, k = 1 - Math.exp(-dt * 0.6);
        lean.x += ((p.present ? p.x - W / 2 : 0) * o.follow - lean.x) * k;
        lean.y += ((p.present ? p.y - H / 2 : 0) * o.follow - lean.y) * k;
      },
      draw: function (force) {
        if (!force && !dirty && acc < 1 / o.fps && !host.colorMoving) return;
        acc = 0; dirty = false;
        var ctx = host.begin(0), d = host.dpr, t = host.time * TAU / o.period, big = Math.max(W, H);
        var alpha = o.alpha || (host.dark ? 0.22 : 0.14);
        ctx.globalCompositeOperation = host.dark ? 'lighter' : 'source-over';
        for (var i = 0; i < o.blobs; i++) {
          var q = ph[i], c = colorAt(i);
          var x = W * q[3] + Math.sin(t * q[2] + q[0]) * W * 0.18 + lean.x + W * 0.3 * (i === 1 ? 1 : 0);
          var y = H * q[4] + Math.cos(t * q[2] * 0.8 + q[1]) * H * 0.16 + lean.y;
          var r = big * o.size * (0.8 + 0.12 * Math.sin(t * 0.7 + q[0]));
          var g = ctx.createRadialGradient(x * d, y * d, 0, x * d, y * d, r * d);
          g.addColorStop(0, css(c, alpha));
          g.addColorStop(0.55, css(c, alpha * 0.45));
          g.addColorStop(1, css(c, 0));
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, host.canvas.width, host.canvas.height);
        }
        host.end();
      },
      stats: function () { return { lean: [lean.x, lean.y] }; }
    };
  };

  /* ------------------------------------------------------------------ */
  /* light: soft window-blind shadow bands that sway (SPEC 8.12)          */
  /* ------------------------------------------------------------------ */

  TYPES.light = function (host) {
    var o = host.opt({ bands: 9, angle: -32, width: 0.055, gap: 0.075, softness: 0.55, color: 'ink', alpha: 0, fps: 8, sway: 0.05, period: 26, tilt: 0.06, glow: true, scroll: 1 }, {});
    var W = 0, H = 0, acc = 1, dirty = true, tilt = 0;
    host.role('shade', o.color, 'ink');
    host.role('glow', 'surface', 'surface');
    return {
      res: 0.35,
      resize: function (w, h) { W = w; H = h; dirty = true; },
      step: function (dt) {
        acc += dt;
        var target = clamp(host.scrollY / Math.max(1, H), 0, 4) * o.tilt * o.scroll;
        tilt += (target - tilt) * (1 - Math.exp(-dt * 2));
      },
      draw: function (force) {
        if (!force && !dirty && acc < 1 / o.fps && !host.colorMoving) return;
        acc = 0; dirty = false;
        var ctx = host.begin(0), d = host.dpr, t = host.time * TAU / o.period, diag = Math.hypot(W, H);
        var dark = host.dark, col = dark ? host.c('glow') : host.c('shade'), alpha = o.alpha || (dark ? 0.05 : 0.075);
        var ang = o.angle * PI / 180 + Math.sin(t) * o.sway + tilt;
        var pitch = (o.width + o.gap) * diag, bw = o.width * diag * (1 + 0.12 * Math.sin(t * 0.8)), drift = Math.sin(t * 0.5) * pitch * 0.3;
        ctx.setTransform(d, 0, 0, d, 0, 0);
        ctx.translate(W * 0.62, H * 0.4);
        ctx.rotate(ang);
        var soft = bw * o.softness;
        for (var i = 0; i < o.bands; i++) {
          var x = (i - (o.bands - 1) / 2) * pitch + drift;
          var g = ctx.createLinearGradient(x - bw / 2 - soft, 0, x + bw / 2 + soft, 0);
          g.addColorStop(0, css(col, 0));
          g.addColorStop(soft / (bw + 2 * soft), css(col, alpha));
          g.addColorStop(1 - soft / (bw + 2 * soft), css(col, alpha));
          g.addColorStop(1, css(col, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x - bw / 2 - soft, -diag, bw + 2 * soft, diag * 2);
        }
        // The window: bands fade toward the edges of a large soft patch.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-in';
        var cx = W * 0.62 * d, cy = H * 0.4 * d, r = diag * 0.62 * d;
        var m = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
        m.addColorStop(0, 'rgba(0,0,0,1)');
        m.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = m;
        ctx.fillRect(0, 0, host.canvas.width, host.canvas.height);
        if (o.glow && !dark) {
          ctx.globalCompositeOperation = 'destination-over';
          var gw = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.8);
          gw.addColorStop(0, css(host.c('glow'), 0.35));
          gw.addColorStop(1, css(host.c('glow'), 0));
          ctx.fillStyle = gw;
          ctx.fillRect(0, 0, host.canvas.width, host.canvas.height);
        }
        host.end();
      },
      stats: function () { return { tilt: tilt }; }
    };
  };

  /* ------------------------------------------------------------------ */
  /* Elevate.art: seeded generators, drawings, inline SVG, grain          */
  /* A drawing is an array of { d, fill, stroke, width, alpha, t0, t1 }.  */
  /* Colours may be token names (accent, ink...) or any CSS colour.       */
  /* ------------------------------------------------------------------ */

  function f2(v) { return Math.round(v * 100) / 100; }

  // Closed organic shape through n noisy points, smoothed with Catmull-Rom.
  function blobPath(opts) {
    opts = opts || {};
    var r = rng(opts.seed == null ? 1 : opts.seed), n = Math.max(3, opts.points || 7), rad = num(opts.r, 50);
    var wob = num(opts.wobble, 0.25), cx = num(opts.x, 0), cy = num(opts.y, 0), pts = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU + (r() - 0.5) * 0.4, rr = rad * (1 - wob / 2 + r() * wob);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return closedCurve(pts);
  }
  function closedCurve(pts) {
    var n = pts.length, d = 'M' + f2(pts[0][0]) + ' ' + f2(pts[0][1]);
    for (var i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += 'C' + f2(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + f2(p1[1] + (p2[1] - p0[1]) / 6) + ' ' +
        f2(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + f2(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f2(p2[0]) + ' ' + f2(p2[1]);
    }
    return d + 'Z';
  }

  // Leaf outline from (x, y) along angle a (radians), length l, width ratio w.
  function leafPath(x, y, a, l, w) {
    w = w == null ? 0.32 : w;
    var c = Math.cos(a), s = Math.sin(a);
    function P(u, v) { return f2(x + c * u * l - s * v * l) + ' ' + f2(y + s * u * l + c * v * l); }
    return 'M' + P(0, 0) + 'C' + P(0.28, -w) + ' ' + P(0.74, -w * 0.9) + ' ' + P(1, 0) +
      'C' + P(0.74, w * 0.9) + ' ' + P(0.28, w) + ' ' + P(0, 0) + 'Z';
  }

  function leaf(opts) {
    opts = opts || {};
    var x = num(opts.x, 0), y = num(opts.y, 0), l = num(opts.length, 100), a = num(opts.angle, -90) * PI / 180, w = num(opts.breadth, 0.32);
    var c = Math.cos(a), s = Math.sin(a), veins = '', r = rng(opts.seed == null ? 2 : opts.seed);
    function P(u, v) { return f2(x + c * u * l - s * v * l) + ' ' + f2(y + s * u * l + c * v * l); }
    for (var i = 1; i <= 5; i++) {
      var u = i / 6.4, side = i % 2 ? 1 : -1, vw = w * 0.5 * Math.sin((u + 0.16) * PI) * (0.8 + r() * 0.25);
      veins += 'M' + P(u, 0) + 'Q' + P(u + 0.08, side * vw * 0.5) + ' ' + P(u + 0.16, side * vw);
      veins += 'M' + P(u + 0.04, 0) + 'Q' + P(u + 0.12, -side * vw * 0.5) + ' ' + P(u + 0.2, -side * vw);
    }
    return [
      { d: leafPath(x, y, a, l, w), fill: opts.color || 'accent' },
      { d: 'M' + P(0.04, 0) + 'L' + P(0.9, 0) + veins, stroke: opts.veinColor || 'bg', width: num(opts.veinWidth, Math.max(0.8, l * 0.012)), alpha: 0.7, cap: 'round' }
    ];
  }

  // A sprig: one curved stem with alternating leaves, growable via t0/t1.
  function branch(opts) {
    opts = opts || {};
    var r = rng(opts.seed == null ? 3 : opts.seed), x = num(opts.x, 0), y = num(opts.y, 0), l = num(opts.length, 240);
    var a = num(opts.angle, -60) * PI / 180, bend = num(opts.bend, 0.25) * r.sign(), leaves = num(opts.leaves, 7), out = [];
    var mx = x + Math.cos(a) * l * 0.5 - Math.sin(a) * l * bend * 0.4, my = y + Math.sin(a) * l * 0.5 + Math.cos(a) * l * bend * 0.4;
    var ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    out.push({ d: 'M' + f2(x) + ' ' + f2(y) + 'Q' + f2(mx) + ' ' + f2(my) + ' ' + f2(ex) + ' ' + f2(ey), stroke: opts.color || 'ink', width: num(opts.thickness, 2), cap: 'round', t0: 0, t1: 0.6, len: l * 1.05 });
    for (var i = 0; i < leaves; i++) {
      var u = (i + 1) / (leaves + 1), q = 1 - u;
      var px = q * q * x + 2 * q * u * mx + u * u * ex, py = q * q * y + 2 * q * u * my + u * u * ey;
      var tx = 2 * q * (mx - x) + 2 * u * (ex - mx), ty = 2 * q * (my - y) + 2 * u * (ey - my), ta = Math.atan2(ty, tx);
      // leafSize up to 1 is a share of the branch length; above 1 it is px, as for tree().
      var ls = num(opts.leafSize, 0.2), side = i % 2 ? 1 : -1, ll = (ls > 1 ? ls : l * ls) * (1 - u * 0.45) * (0.85 + r() * 0.3);
      out.push({ d: leafPath(px, py, ta + side * (0.7 + r() * 0.3), ll, 0.3), fill: opts.leafColor || 'accent', t0: 0.15 + u * 0.55, t1: 0.35 + u * 0.6, ox: px, oy: py });
    }
    return out;
  }

  // A recursive tree that grows with g in 0..1: draw(ctx, tree, { grow }) or svg + art.grow(svg, g).
  function tree(opts) {
    opts = opts || {};
    var r = rng(opts.seed == null ? 4 : opts.seed), depth = clamp(num(opts.depth, 7), 1, 10);
    var x = num(opts.x, 200), y = num(opts.y, 400), len = num(opts.length, 110), thick = num(opts.thickness, len * 0.11);
    var spread = num(opts.spread, 0.46), shrink = num(opts.shrink, 0.76), out = [], leaves = [], slot = 1 / (depth + 1.2);
    function grow(px, py, a, l, w, level, t0) {
      var bend = (r() - 0.5) * 0.35, qx = px + Math.cos(a + bend) * l * 0.55, qy = py + Math.sin(a + bend) * l * 0.55;
      var ex = px + Math.cos(a) * l, ey = py + Math.sin(a) * l, t1 = Math.min(1, t0 + slot);
      out.push({ d: 'M' + f2(px) + ' ' + f2(py) + 'Q' + f2(qx) + ' ' + f2(qy) + ' ' + f2(ex) + ' ' + f2(ey), stroke: opts.color || 'ink', width: f2(Math.max(0.6, w)), cap: 'round', t0: t0, t1: t1, len: l * 1.02 });
      if (level >= depth) {
        if (opts.leaves !== false) {
          for (var k = 0; k < 2; k++) {
            var la = a + (r() - 0.5) * 1.6, ll = num(opts.leafSize, 14) * (0.7 + r() * 0.6);
            leaves.push({ d: leafPath(ex, ey, la, ll, 0.36), fill: opts.leafColor || 'accent', alpha: 0.75 + r() * 0.25, t0: Math.min(0.97, t1 - slot * 0.3), t1: Math.min(1, t1 + slot * 0.8), ox: ex, oy: ey });
          }
        }
        return;
      }
      var kids = r() < 0.22 && level > 1 ? 3 : 2;
      for (var c = 0; c < kids; c++) {
        var off = kids === 2 ? (c ? 1 : -1) * spread * (0.6 + r() * 0.6) : (c - 1) * spread * (0.8 + r() * 0.4);
        grow(ex, ey, a + off + (r() - 0.5) * 0.2, l * shrink * (0.82 + r() * 0.3), w * 0.68, level + 1, t1);
      }
    }
    grow(x, y, num(opts.angle, -90) * PI / 180, len, thick, 1, 0);
    return out.concat(leaves);
  }

  // Parallel wave lines, for calm backgrounds and section dividers.
  function waves(opts) {
    opts = opts || {};
    var r = rng(opts.seed == null ? 5 : opts.seed), w = num(opts.width, 800), h = num(opts.height, 300), n = num(opts.count, 6);
    var amp = num(opts.amp, 18), fr = num(opts.freq, 1.5), ph = num(opts.phase, 0), out = [];
    for (var i = 0; i < n; i++) {
      var y0 = h * (i + 0.5) / n, p = r() * TAU, d = '';
      for (var k = 0; k <= 64; k++) {
        var x = k / 64 * w, y = y0 + Math.sin(k / 64 * TAU * fr + p + ph) * amp * (0.6 + 0.4 * Math.sin(i + k / 20));
        d += (k ? 'L' : 'M') + f2(x) + ' ' + f2(y);
      }
      out.push({ d: d, stroke: opts.color || 'accent', width: num(opts.strokeWidth, 1.5), alpha: num(opts.alpha, 0.35 + 0.65 * (i % 3) / 2), cap: 'round', t0: i / n * 0.5, t1: 0.5 + i / n * 0.5, len: w * 1.2 });
    }
    return out;
  }

  function paintValue(c) {
    var t = tokenName(c);
    return t ? 'var(' + TOKEN_VARS[t] + ')' : c;
  }

  // Inline SVG from a drawing; colours are CSS properties so theme changes recolour it.
  function toSVG(drawing, opts) {
    opts = opts || {};
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', opts.viewBox || '0 0 ' + num(opts.width, 400) + ' ' + num(opts.height, 400));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'el-art' + (opts.className ? ' ' + opts.className : ''));
    if (opts.preserveAspectRatio) svg.setAttribute('preserveAspectRatio', opts.preserveAspectRatio);
    drawing.forEach(function (it) {
      var p = document.createElementNS(ns, 'path'), st = p.style;
      p.setAttribute('d', it.d);
      st.setProperty('fill', it.fill ? paintValue(it.fill) : 'none');
      if (it.stroke) {
        st.setProperty('stroke', paintValue(it.stroke));
        st.setProperty('stroke-width', String(it.width || 1));
        st.setProperty('stroke-linecap', it.cap || 'round');
        st.setProperty('stroke-linejoin', 'round');
      }
      if (it.alpha != null) st.setProperty('opacity', String(it.alpha));
      if (it.t0 != null) {
        p.setAttribute('data-el-t0', it.t0);
        p.setAttribute('data-el-t1', it.t1 == null ? 1 : it.t1);
        if (it.stroke && !it.fill) { p.setAttribute('pathLength', '1'); st.setProperty('stroke-dasharray', '1 2'); }
        if (it.ox != null) st.setProperty('transform-origin', f2(it.ox) + 'px ' + f2(it.oy) + 'px');
      }
      svg.appendChild(p);
    });
    if (opts.grow != null) growSVG(svg, opts.grow);
    if (opts.into) opts.into.appendChild(svg);
    return svg;
  }

  // Sets growth 0..1 on an SVG made by art.svg: strokes draw on, leaves scale in.
  // Parsed once per svg; each frame writes only the pieces whose value changed (most sit at 0 or 1).
  function growSVG(svg, g) {
    var list = svg.__elGrow;
    if (!list) {
      list = svg.__elGrow = [];
      var ps = svg.querySelectorAll('[data-el-t0]');
      for (var i = 0; i < ps.length; i++) {
        var q = ps[i];
        list.push({ p: q, t0: parseFloat(q.getAttribute('data-el-t0')), t1: parseFloat(q.getAttribute('data-el-t1')), stroke: !!q.getAttribute('pathLength'), v: null });
      }
    }
    for (var k = 0; k < list.length; k++) {
      var it = list[k], v = f2(smooth01((g - it.t0) / Math.max(0.001, it.t1 - it.t0)));
      if (v === it.v) continue;
      it.v = v;
      var st = it.p.style;
      if (it.stroke) st.setProperty('stroke-dashoffset', String(f2(1 - v) || 0));
      else { st.setProperty('transform', 'scale(' + v + ')'); st.setProperty('visibility', v > 0.001 ? 'visible' : 'hidden'); }
    }
  }

  // Renders a drawing into a 2D context, with optional growth and a token palette.
  function drawArt(ctx, drawing, opts) {
    opts = opts || {};
    var g = opts.grow == null ? 1 : opts.grow, tokens = opts.tokens || readTokens(opts.el || document.documentElement);
    function col(c) { var t = tokenName(c); return t ? css(tokens[t]) : c; }
    drawing.forEach(function (it) {
      var f = it.t0 == null ? 1 : smooth01((g - it.t0) / Math.max(0.001, it.t1 - it.t0));
      if (f <= 0) return;
      var p = new Path2D(it.d);
      ctx.save();
      ctx.globalAlpha *= it.alpha == null ? 1 : it.alpha;
      if (it.fill) {
        if (f < 1 && it.ox != null) { ctx.translate(it.ox, it.oy); ctx.scale(f, f); ctx.translate(-it.ox, -it.oy); }
        ctx.fillStyle = col(it.fill);
        ctx.fill(p);
      }
      if (it.stroke) {
        ctx.strokeStyle = col(it.stroke);
        ctx.lineWidth = it.width || 1;
        ctx.lineCap = it.cap || 'round';
        if (f < 1 && it.len) ctx.setLineDash([it.len * f, it.len * 2]);
        ctx.stroke(p);
      }
      ctx.restore();
    });
  }

  /* Grain: a tile of light and dark specks with low alpha, works on any colour. */
  var grainCache = {};
  function grain(opts) {
    opts = opts || {};
    var size = Math.round(num(opts.size, 160)), amount = num(opts.alpha, num(opts.amount, 0.07)), r = rng(opts.seed == null ? 9 : opts.seed);
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var x = c.getContext('2d'), img = x.createImageData(size, size), d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = r() < 0.5 ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = Math.round(r() * amount * 2 * 255);
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  // A data: URL of the tile for CSS backgrounds. Never a blob: URL: the strict CSP the kit
  // ships with (img-src 'self' data:) blocks blob: images, and the CSSOM write is CSP safe.
  // Returns the URL and also calls back with it (the callback form is kept for old callers).
  grain.url = function (opts, cb) {
    var key = JSON.stringify(opts || {});
    if (!grainCache[key]) grainCache[key] = grain(opts).toDataURL('image/png');
    if (cb) cb(grainCache[key]);
    return grainCache[key];
  };
  // Sets --el-grain on the element (and the background image when asked).
  grain.apply = function (el, opts) {
    el = el || document.documentElement;
    opts = opts || {};
    grain.url(opts, function (u) {
      el.style.setProperty('--el-grain', 'url("' + u + '")');
      if (opts.background) el.style.setProperty('background-image', 'url("' + u + '")');
      el.classList.add('el-grain');
    });
  };
  // A drawn overlay layer: absolute in the element, or fixed over the viewport.
  grain.layer = function (el, opts) {
    opts = opts || {};
    var fixed = !el || el === document.body || opts.fixed, tile = grain(opts), c = document.createElement('canvas');
    var host = fixed ? document.body : el, st = c.style;
    c.className = 'el-grain-layer';
    c.setAttribute('aria-hidden', 'true');
    st.setProperty('position', fixed ? 'fixed' : 'absolute');
    st.setProperty('left', '0'); st.setProperty('top', '0');
    st.setProperty('width', '100%'); st.setProperty('height', '100%');
    st.setProperty('pointer-events', 'none');
    st.setProperty('z-index', String(opts.z == null ? 50 : opts.z));
    st.setProperty('mix-blend-mode', opts.blend || 'normal');
    if (!fixed && window.getComputedStyle(host).position === 'static') host.style.setProperty('position', 'relative');
    host.appendChild(c);
    function paint() {
      var w = fixed ? window.innerWidth : host.clientWidth, h = fixed ? window.innerHeight : host.clientHeight;
      c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
      var x = c.getContext('2d');
      x.fillStyle = x.createPattern(tile, 'repeat');
      x.fillRect(0, 0, c.width, c.height);
    }
    paint();
    window.addEventListener('resize', paint);
    return { canvas: c, destroy: function () { window.removeEventListener('resize', paint); if (c.parentNode) c.parentNode.removeChild(c); } };
  };

  var GENERATORS = { blob: function (o) { return [{ d: blobPath(o), fill: o.color || 'accent' }]; }, leaf: leaf, branch: branch, tree: tree, waves: waves };

  var art = {
    rng: rng,
    noise: noise1,
    grain: grain,
    blob: blobPath,
    leafPath: leafPath,
    leaf: leaf,
    branch: branch,
    tree: tree,
    waves: waves,
    svg: toSVG,
    grow: growSVG,
    draw: drawArt,
    generators: GENERATORS,
    // Renders any generator straight into an element as inline SVG.
    render: function (el, name, opts) {
      opts = assign({}, opts);
      var gen = GENERATORS[name] || GENERATORS.blob, w = num(opts.width, 400), h = num(opts.height, 400);
      if (name === 'tree') { if (opts.x == null) opts.x = w / 2; if (opts.y == null) opts.y = h * 0.97; if (opts.length == null) opts.length = h * 0.24; }
      if (name === 'branch') { if (opts.x == null) opts.x = w * 0.15; if (opts.y == null) opts.y = h * 0.85; if (opts.length == null) opts.length = Math.min(w, h) * 0.85; }
      if (name === 'leaf') { if (opts.x == null) opts.x = w * 0.1; if (opts.y == null) opts.y = h * 0.5; if (opts.angle == null) opts.angle = 0; if (opts.length == null) opts.length = w * 0.8; }
      if (name === 'blob') { if (opts.x == null) opts.x = w / 2; if (opts.y == null) opts.y = h / 2; if (opts.r == null) opts.r = Math.min(w, h) * 0.38; }
      if (name === 'waves') { opts.width = w; opts.height = h; }
      return toSVG(gen(opts), { width: w, height: h, into: el, grow: opts.grow, className: 'el-art-' + name, preserveAspectRatio: opts.fit });
    }
  };

  /* data-el-art="tree" data-el-grow="view|scene|0.6" renders and optionally scrubs growth.
     The growth loop runs only while the tree is still catching up; scroll, resize and scene
     progress wake it again, so a grown tree at rest costs no frames. */
  function initArt(el) {
    if (el.__elArt) return;
    var o = readData(el), name = el.getAttribute('data-el-art') || 'blob', mode = o.grow;
    if (!GENERATORS[name]) warn(el, 'unknown art "' + name + '".', 'use one of ' + Object.keys(GENERATORS).join(', ') + '; drawing a blob.');
    var growable = name === 'tree' || name === 'branch' || name === 'waves';
    if (mode != null && typeof mode !== 'number' && mode !== 'view' && mode !== 'scene') {
      warn(el, 'data-el-grow="' + mode + '" is unknown.', 'use view, scene or a number from 0 to 1; using view.');
      mode = 'view';
    }
    var startG = typeof mode === 'number' ? mode : growable && mode ? 0 : 1;
    if (envOf().reduced) startG = typeof mode === 'number' ? mode : 1;
    var svg = art.render(el, name, assign({}, o, { grow: startG }));
    el.__elArt = svg;
    if (!growable || typeof mode === 'number' || !mode) return;
    var sceneEl = mode === 'scene' ? el.closest('[data-el-scene]') : null, g = startG, sub = null, visible = false;
    if (mode === 'scene' && !sceneEl) warn(el, 'data-el-grow="scene" is outside a scene.', 'put the element inside a [data-el-scene], or use data-el-grow="view".');
    function target() {
      if (envOf().reduced) return 1;
      if (sceneEl) { var s = E.scenes && E.scenes.get(sceneEl); return s ? clamp(s.p, 0, 1) : g; }
      var r = el.getBoundingClientRect(), vh = window.innerHeight;
      return clamp((vh - r.top) / (vh * 0.55 + r.height * 0.6), 0, 1);
    }
    function sleep() { if (sub) { sub(); sub = null; } }
    function frame(t, dt) {
      var tg = target();
      if (Math.abs(tg - g) < 0.0005) { if (g !== tg) { g = tg; growSVG(svg, g); } sleep(); return; }
      g += (tg - g) * (1 - Math.exp(-(dt || 0.016) * 6));
      growSVG(svg, g);
    }
    function wake() { if (visible && !envOf().reduced && !sub) sub = E.onFrame(frame); }
    function sync() {
      if (!visible || envOf().reduced) sleep(); else wake();
      if (envOf().reduced) growSVG(svg, 1);
    }
    if (sceneEl && E.scenes) E.scenes.onProgress(sceneEl, wake);
    else window.addEventListener('scroll', wake, { passive: true });
    if (E.on) { E.on('resize', wake); E.on('reduced', sync); }
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; sync(); }, { rootMargin: '80px' }).observe(el);
    } else { visible = true; sync(); }
  }

  function initGrain(el) {
    if (el.__elGrain) return;
    el.__elGrain = true;
    var v = el.getAttribute('data-el-grain'), o = readData(el);
    if (v === 'layer') grain.layer(el === document.body || el === document.documentElement ? null : el, o);
    else grain.apply(el, assign({ alpha: num(v, 0.07) }, o, { background: v === 'background' }));
  }

  /* ------------------------------------------------------------------ */
  /* Registration with the core                                           */
  /* ------------------------------------------------------------------ */

  // A custom type or skin named in HTML is registered by the page's own script, which can run
  // after the engine first scans (deferred scripts, a slow file). Such a field waits for
  // DOMContentLoaded (every deferred script has run by then) before it falls back with a warning.
  var domDone = document.readyState === 'complete';
  document.addEventListener('DOMContentLoaded', function () { domDone = true; });
  function whenScriptsRan(fn) {
    var ran = false, go = function () { if (!ran) { ran = true; fn(); } };
    if (domDone || document.readyState === 'complete') { setTimeout(go, 0); return; }
    document.addEventListener('DOMContentLoaded', function () { setTimeout(go, 0); });
    window.addEventListener('load', go);
  }
  function namedLater(el) {
    var o = readData(el);
    var type = String(o.type || el.getAttribute('data-el-field') || 'flock').toLowerCase();
    var skin = el.getAttribute('data-el-skin');
    return !TYPES[type] || (skin && /^[a-z][\w-]*$/i.test(skin) && !SKINS[skin]);
  }
  function makeField(el) {
    if (el.__elField) return el.__elField;
    if (el.__elWaited) return undefined; // its waiter builds it, and registers it as an instance
    if (namedLater(el)) {
      el.__elWaited = true;
      whenScriptsRan(function () {
        if (el.__elField || !el.isConnected) return;
        var f = new Field(el);
        if (E._own) E._own(el, 'field', f);
      });
      return undefined;
    }
    return new Field(el);
  }
  function initFields(root) { return scan(root, '[data-el-field]', makeField); }
  function initArts(root) { scan(root, '[data-el-art]', initArt); }
  function initGrains(root) { scan(root, '[data-el-grain]', initGrain); }
  // The core passes one matching element (and keeps what we return for Elevate.instance); a root also works.
  function scan(root, sel, fn) {
    root = root || document;
    if (root.nodeType === 1 && root.matches(sel)) return fn(root);
    var list = root.querySelectorAll ? root.querySelectorAll(sel) : [];
    for (var i = 0; i < list.length; i++) fn(list[i]);
  }

  function field(target, options) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) { warn(null, 'Elevate.field: no element for "' + target + '".', 'pass an element or a selector that exists; call it inside Elevate.on(\'ready\', ...).'); return null; }
    if (el.__elField) {
      if (options && options.type && String(options.type).toLowerCase() !== el.__elField.type) warn(el, 'this element already has a "' + el.__elField.type + '" field; the type cannot change.', 'call .destroy() on it first, or put the new field on another element.');
      if (options) el.__elField.set(options);
      return el.__elField;
    }
    var f = new Field(el, options);
    // Elevate.instance(el, 'field') finds a field made here too, not only one named in HTML.
    if (E._own) E._own(el, 'field', f);
    return f;
  }

  E.field = field;
  E.fields = {
    registerType: function (name, factory) { TYPES[name] = factory; },
    registerSkin: function (name, draw, meta) { return registerSkin(name, draw, meta); },
    list: function () { return INSTANCES.slice(); },
    types: function () { return Object.keys(TYPES); },
    skins: function () { return Object.keys(SKINS); },
    presets: DRIFT_PRESETS,
    paths: PATHS,
    util: { parseColor: parseColor, css: css, mix: mixColor, hueShift: hueShift, withAlpha: withAlpha, readTokens: readTokens, resolveSkin: resolveSkin }
  };
  E.art = assign(E.art || {}, art);

  function each(fn) { INSTANCES.slice().forEach(fn); }
  if (E.on) {
    E.on('themechange', function () {
      each(function (f) {
        f.tokensDirty = true;
        if (!f.running) { f._readTokens(true); f._snapColors(); f.staticDone = false; f.redraw(); }
      });
    });
    E.on('reduced', function () { each(function (f) { f.staticDone = false; f.update(); if (!envOf().reduced) f.redraw(); }); });
    E.on('resize', function () { each(function (f) { f.measure(); }); });
    E.on('introstart', function () { introEnded = false; });
    // Elevate.destroy(root) also removes the fields inside root.
    E.on('destroy', function (d) {
      each(function (f) {
        var el = f.el, gone = !el.isConnected || (d && d.root && d.root !== document && d.root.contains(el));
        if (gone) f.destroy();
      });
    });
    E.on('introend', function (d) {
      introEnded = true;
      // The core sends introend on every load; only an intro that played (or was skipped) gets a burst.
      var played = !d || d.played !== false;
      each(function (f) {
        if (f._waitIntro) { f._waitIntro = false; f.impl.arrive(); return; }
        if (!played) return;
        var b = f.o.burst;
        if (b !== false && b !== 'none' && f.running) f.burst();
      });
    });
  }
  document.addEventListener('visibilitychange', function () { each(function (f) { f.update(); }); });

  if (typeof E.register === 'function') {
    E.register('field', initFields, { selector: '[data-el-field]' });
    E.register('art', initArts, { selector: '[data-el-art]' });
    E.register('grain', initGrains, { selector: '[data-el-grain]' });
  }
  // Covers a core that already ran its init, or one without register().
  function late() { initGrains(document); initArts(document); initFields(document); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(late, 0); });
  else setTimeout(late, 0);
})(window, document);
