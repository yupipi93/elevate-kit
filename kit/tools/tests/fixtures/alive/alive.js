/* Alive fixture: the smallest page that has every liveness signal the check measures.
   An intro, a pointer-reactive canvas, a pinned scene that changes, a horizontal track. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  var phoneQuery = matchMedia('(max-width: 700px)');

  document.addEventListener('DOMContentLoaded', function () {
    requestAnimationFrame(function () { root.classList.add('is-in'); });
    var toggle = document.querySelector('[data-el-mode-toggle]');
    toggle.addEventListener('click', function () { root.classList.toggle('dark'); });
    field(document.querySelector('.field'));
    scenes();
  });

  function field(canvas) {
    var ctx = canvas.getContext('2d');
    var dots = [], gap = 36, w = 0, h = 0, energy = 0, running = false;
    var pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0 };

    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      w = innerWidth; h = innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      for (var y = gap / 2; y < h; y += gap) {
        for (var x = gap / 2; x < w; x += gap) dots.push({ x: x, y: y, ox: 0, oy: 0, heat: 0 });
      }
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        ctx.fillStyle = d.heat > 0.05 ? 'rgba(47,107,79,' + (0.35 + d.heat * 0.65) + ')' : 'rgba(31,36,31,0.25)';
        ctx.beginPath();
        ctx.arc(d.x + d.ox, d.y + d.oy, 2 + d.heat * 4, 0, 6.2832);
        ctx.fill();
      }
    }

    function step() {
      energy = 0;
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        var dx = d.x - pointer.x, dy = d.y - pointer.y, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 140) {
          var push = (1 - dist / 140) * 18;
          d.ox += (dx / (dist || 1)) * push * 0.2;
          d.oy += (dy / (dist || 1)) * push * 0.2;
          d.heat = Math.min(1, d.heat + 0.2);
        }
        d.ox *= 0.9; d.oy *= 0.9; d.heat *= 0.96;
        energy += Math.abs(d.ox) + Math.abs(d.oy) + d.heat;
      }
      draw();
      pointer.x = -1e4;
      if (energy > 0.5) requestAnimationFrame(step); else running = false;
    }

    window.addEventListener('pointermove', function (e) {
      if (reducedQuery.matches) return;
      pointer.x = e.clientX; pointer.y = e.clientY;
      if (!running) { running = true; requestAnimationFrame(step); }
    });
    window.addEventListener('resize', resize);
    resize();
  }

  function scenes() {
    var pin = document.querySelector('.pin');
    var side = document.querySelector('.sideways');
    var track = side.querySelector('.track');
    var stage = pin.querySelector('.stage');
    var p = 0, x = 0, last = performance.now();

    function frame(now) {
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      var vh = innerHeight, vw = innerWidth;
      var k = reducedQuery.matches ? 1 : 1 - Math.pow(1 - 0.145, dt * 60);
      var span = track.scrollWidth - vw;

      if (phoneQuery.matches) {
        side.style.removeProperty('height');
        track.style.setProperty('--x', '0px');
      } else {
        side.style.setProperty('height', (span / 1.5 + vh) + 'px');
        var rs = side.getBoundingClientRect();
        var targetX = clamp(-rs.top / (rs.height - vh)) * span;
        x += (targetX - x) * k;
        track.style.setProperty('--x', (-x).toFixed(1) + 'px');
      }

      var rp = pin.getBoundingClientRect();
      var target = clamp(-rp.top / (rp.height - vh));
      p += (target - p) * k;
      pin.style.setProperty('--p', p.toFixed(4));
      var n = Math.min(2, Math.floor(p * 3));
      stage.className = 'stage is-step-' + n;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
})();
