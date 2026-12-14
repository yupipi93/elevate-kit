/* Test harness: scripted pointer paths stepped deterministically (FT.run) and page extras. */
(function (window, document) {
  'use strict';
  var E = window.Elevate;

  function W() { return window.innerWidth; }
  function H() { return window.innerHeight; }

  var PATHS = {
    // 150 px/s line through the middle.
    slow: function (t) { return [W() * 0.3 + 150 * t, H() * 0.55]; },
    // about 2000 px/s diagonal.
    fast: function (t) { var u = Math.min(1, t / 0.55); return [W() * (0.1 + 0.8 * u), H() * (0.25 + 0.5 * u)]; },
    // r = 180, 1.5 turns in 2.4 s.
    circle: function (t) { var a = t / 2.4 * Math.PI * 3; return [W() * 0.5 + 180 * Math.cos(a), H() * 0.5 + 180 * Math.sin(a)]; },
    still: function () { return [W() * 0.68, H() * 0.38]; },
    // A wandering lure: the visitor reading and drifting the mouse to the right.
    lure: function (t) { return [W() * (0.62 + 0.12 * Math.sin(t * 0.9)), H() * (0.4 + 0.1 * Math.sin(t * 1.3))]; }
  };

  function fields() { return E.fields.list(); }

  var FT = {
    paths: PATHS,
    pauseAll: function () { fields().forEach(function (f) { f.pause(); }); return fields().length; },
    pointer: function (x, y, active) {
      var P = E.pointer;
      P.x = x; P.y = y; P.active = active !== false; P.lastMove = performance.now();
    },
    // Steps every field through a pointer path; returns the stats of field 0.
    run: function (kind, seconds, dt) {
      dt = dt || 1 / 60;
      var fn = PATHS[kind], steps = Math.round(seconds / dt);
      for (var i = 0; i < steps; i++) {
        if (fn) { var p = fn(i * dt); FT.pointer(p[0], p[1], true); }
        fields().forEach(function (f) { f.step(dt); });
      }
      return fields()[0].stats();
    },
    idle: function (seconds, dt) {
      dt = dt || 1 / 60;
      E.pointer.active = false;
      var steps = Math.round(seconds / dt);
      for (var i = 0; i < steps; i++) fields().forEach(function (f) { f.step(dt); });
      return fields()[0].stats();
    },
    scroll: function (v, seconds, dt) {
      dt = dt || 1 / 60;
      var steps = Math.round(seconds / dt);
      for (var i = 0; i < steps; i++) { E.scroll.v = v; fields().forEach(function (f) { f.step(dt); }); }
      E.scroll.v = 0;
      return fields()[0].stats();
    },
    // Counts opaque and accent-like pixels of a field canvas.
    pixels: function (index) {
      var f = fields()[index || 0], c = f.canvas, x = c.getContext('2d');
      var d = x.getImageData(0, 0, c.width, c.height).data, ink = 0, accent = 0;
      var ac = E.fields.util.parseColor(window.getComputedStyle(f.el).getPropertyValue('--el-accent'));
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 24) {
          ink++;
          if (Math.abs(d[i] - ac[0]) + Math.abs(d[i + 1] - ac[1]) + Math.abs(d[i + 2] - ac[2]) < 90 && d[i + 3] > 90) accent++;
        }
      }
      return { ink: ink, accent: accent, w: c.width, h: c.height };
    },
    hash: function (index) {
      var c = fields()[index || 0].canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = 2166136261;
      for (var i = 0; i < d.length; i += 97) { h ^= d[i]; h = Math.imul(h, 16777619); }
      return h >>> 0;
    },
    time: function (fn, n) {
      var t0 = performance.now();
      for (var i = 0; i < n; i++) fn(i);
      return (performance.now() - t0) / n;
    }
  };
  window.FT = FT;

  // Page extras, chosen by data-test on <body>; kept here because pages carry no inline script.
  document.addEventListener('DOMContentLoaded', function () {
    var kind = document.body.getAttribute('data-test');
    if (kind === 'api') {
      var f = E.field('#api-field', { type: 'flock', skin: 'leaf', count: 50, color: 'muted', leaderColor: 'accent' });
      window.apiField = f;
    }
    if (kind === 'art') {
      var tiles = document.querySelectorAll('[data-js-art]');
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i], name = t.getAttribute('data-js-art');
        E.art.render(t, name, { width: 400, height: 400, seed: i + 1, grow: parseFloat(t.getAttribute('data-js-grow') || '1') });
      }
      var cv = document.getElementById('art-canvas');
      if (cv) {
        cv.width = 800; cv.height = 400;
        var ctx = cv.getContext('2d');
        E.art.draw(ctx, E.art.tree({ x: 200, y: 390, length: 90, seed: 3 }), { grow: 0.45 });
        E.art.draw(ctx, E.art.tree({ x: 600, y: 390, length: 90, seed: 3 }), { grow: 1 });
      }
    }
  });
})(window, document);
