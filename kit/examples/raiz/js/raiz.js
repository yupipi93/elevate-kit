/* Raíz: page wiring. Draws every picture (js/street.js) at the size of its box, moves the lot's
   rubble and beds, runs the two camera moves of the street scene (into number 14, out of the local's
   front door), tells the bunting where the light is, and runs the sign-up card.

   The camera moves. A held panel (.c-catorce, .c-salida) is followed in the track by a "gate" panel
   whose width is the length of the move. While the track runs over the gate, the panel's .cam is
   translated by exactly the distance the track moved, so the screen holds still; its progress q
   (0..1) drives the zoom. The gate carries data-el-theme, so the page changes world when the gate's
   centre crosses the screen's centre, at q = 0.5 + vw / (2 * gate width): the zoom is timed to cover
   the screen before that point. After the move the inside (back wall) travels on with the track, and
   the next panels continue it. */
Elevate.on('ready', function () {
  'use strict';
  var E = window.Elevate, A = window.RaizArt;
  if (!A) return;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var phone = function () { return !!E.env.phone; };
  var bunting = window.RaizBunting = window.RaizBunting || { lights: [], sparks: null };

  /* ---------------------------------------------------------------- pictures sized to their box */
  function sized(el) {
    var w = el.clientWidth, h = el.clientHeight, key = w + 'x' + h + (phone() ? 'p' : 'd');
    if (w < 2 || h < 2 || el.__key === key) return null;
    el.__key = key;
    return { w: w, h: h };
  }
  function doorOf(el) { return { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; }
  function salidaDoor(w, h) { return phone() ? { x: w * 0.3, y: h * 0.44, w: w * 0.4, h: h * 0.42 } : { x: w * 0.56, y: h * 0.3, w: w * 0.22, h: h * 0.56 }; }
  var fireBox = null;
  function drawAll() {
    $$('.fachada[data-casa]').forEach(function (el, i) {
      var z = sized(el);
      if (z) A.mount(el, z.w, z.h, A.facade(el.getAttribute('data-casa'), z.w, z.h, 21 + i * 4, phone()));
    });
    $$('.row-art').forEach(function (el) {
      var z = sized(el);
      if (z) A.mount(el, z.w, z.h, A.row(z.w, z.h, +el.getAttribute('data-row') || 7), 'xMidYMax slice');
    });
    var f = $('.f14'), fa = $('.f14-art');
    if (f && fa) { var z1 = sized(fa); if (z1) A.mount(fa, z1.w, z1.h, A.f14(z1.w, z1.h, doorOf($('.puerta')), phone())); }
    var ia = $('.interior-art');
    if (ia) { var z2 = sized(ia); if (z2) A.mount(ia, z2.w, z2.h, A.interior(z2.w, z2.h, phone())); }
    $$('.pared[data-art]').forEach(function (el) {
      var z = sized(el);
      if (!z) return;
      var k = el.getAttribute('data-art'), out = A[k](z.w, z.h, phone());
      A.mount(el, z.w, z.h, typeof out === 'string' ? out : out.svg);
      if (k === 'cards' && out.slot) {
        var s = el.firstChild, t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', out.slot.x); t.setAttribute('y', out.slot.y - z.h * 0.04); t.setAttribute('class', 'svg-hand'); t.setAttribute('font-size', Math.max(18, z.h * 0.03));
        t.textContent = 'el 641, libre';
        s.appendChild(t);
      }
    });
    var sa = $('.salida-art');
    if (sa) { var z3 = sized(sa); if (z3) A.mount(sa, z3.w, z3.h, A.salidaFront(z3.w, z3.h, salidaDoor(z3.w, z3.h))); }
    var fu = $('.fuera-art');
    if (fu) { var z4 = sized(fu); if (z4) A.mount(fu, z4.w, z4.h, A.salidaBack(z4.w, z4.h)); }
    var vc = $('.v-cielo');
    if (vc) {
      var z5 = sized(vc);
      if (z5) {
        var F = A.fiesta(z5.w, z5.h, phone());
        A.mount(vc, z5.w, z5.h, F.sky);
        A.mount($('.v-tierra'), z5.w, z5.h, F.land);
        A.mount($('.v-bombillas'), z5.w, z5.h, F.bulbs);
        A.mount($('.v-fondo'), z5.w, z5.h, F.back);
        A.mount($('.v-hoguera'), z5.w, z5.h, F.fire);
        A.mount($('.v-charanga'), z5.w, z5.h, F.charanga);
        A.mount($('.v-frente'), z5.w, z5.h, F.front);
        fireBox = F.fireBox;
        $('.v-hoguera').style.transformOrigin = (F.fireBox.x / z5.w * 100).toFixed(1) + '% ' + (F.fireBox.y / z5.h * 100).toFixed(1) + '%';
      }
    }
    var pm = $('.pared-mini');
    if (pm) {
      var z6 = sized(pm);
      if (z6) {
        var cols = 22, rows = 3, cw = z6.w / cols, ch = z6.h / rows, s = '';
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
          var x = c * cw + cw * 0.14, y = r * ch + ch * 0.16, slot = r === 1 && c === 11;
          s += slot ? '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (cw * 0.72).toFixed(1) + '" height="' + (ch * 0.68).toFixed(1) + '" rx="2" class="s-hueco" stroke-width="2"/>'
            : '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (cw * 0.72).toFixed(1) + '" height="' + (ch * 0.68).toFixed(1) + '" rx="2" class="m-luna"/>';
        }
        A.mount(pm, z6.w, z6.h, s, 'xMidYMid meet');
      }
    }
  }
  drawAll();
  E.on('resize', function () { drawAll(); });
  E.on('reduced', function () { setTimeout(drawAll, 60); });
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { drawAll(); });
    $$('.fachada, .row-art, .f14-art, .interior-art, .pared, .salida-art, .fuera-art, .v-cielo, .pared-mini').forEach(function (el) { ro.observe(el); });
  }

  /* ---------------------------------------------------------------- the lot: rubble out, beds in */
  var planHost = $('.plan-art');
  if (planHost) {
    var P = A.plan(600);
    A.mount(planHost, 600, 600, P.svg, 'xMidYMid meet');
    var rubble = $$('.rubble', planHost), beds = $$('.bed', planHost);
    rubble.forEach(function (el, i) {
      var pc = P.pieces[i];
      el.style.setProperty('--dx', pc.dx.toFixed(1) + 'px');
      el.style.setProperty('--dy', pc.dy.toFixed(1) + 'px');
      el.style.setProperty('--rot', pc.rot.toFixed(0) + 'deg');
    });
    var last = -1;
    var paint = function (p) {
      if (Math.abs(p - last) < 0.002) return;
      last = p;
      rubble.forEach(function (el, i) { var a = 0.05 + (i / rubble.length) * 0.22, t = clamp((p - a) / 0.1, 0, 1); el.style.setProperty('--t', (t * t).toFixed(3)); });
      beds.forEach(function (el, i) { var a = 0.3 + (i / beds.length) * 0.26, t = clamp((p - a) / 0.08, 0, 1); el.style.setProperty('--t', (1 - Math.pow(1 - t, 3)).toFixed(3)); });
    };
    var solar = $('#solar');
    var still = function () { return E.env.reduced || !E.scenes.get(solar); };
    paint(still() ? 1 : 0);
    E.scenes.onProgress(solar, function (p) { paint(still() ? 1 : p); });
    E.on('reduced', function () { last = -1; paint(still() ? 1 : E.scenes.progress(solar)); });
  }

  /* ---------------------------------------------------------------- the street's two camera moves */
  var calle = $('#calle'), sun = $('.sol');
  var holds = [
    { kind: 'in', panel: $('.c-catorce'), gate: $('.gate-luz') },
    { kind: 'out', panel: $('.c-salida'), gate: $('.gate-noche') }
  ];
  holds.forEach(function (h) {
    h.cam = $('.cam', h.panel);
    h.hueco = $('.hueco', h.panel);
    h.back = $('.interior, .fuera', h.panel);
    h.front = h.kind === 'in' ? $('.f14', h.panel) : $('.salida-art', h.panel);
    h.copy = h.kind === 'in' ? $('.f14-copy', h.panel) : $('.salida-copy', h.panel);
    h.tiza = $('.tiza', h.panel);
    h.nums = $$('.tiza .num', h.panel);
    h.counted = false;
  });
  function clear(h) {
    [h.cam, h.back, h.front].forEach(function (el) { if (el) { el.style.removeProperty('transform'); el.style.removeProperty('visibility'); } });
    if (h.hueco) h.hueco.style.removeProperty('clip-path');
    ['--roll', '--light'].forEach(function (k) { if (h.front) h.front.style.removeProperty(k); });
    if (h.copy) { h.copy.style.removeProperty('--hq'); h.copy.style.removeProperty('--hx'); }
    if (h.tiza) h.tiza.style.removeProperty('--tz');
    $$('.tally', h.panel).forEach(function (el) { el.style.removeProperty('opacity'); });
    h.nt = -1;
  }
  function zoom(h, q, W, H, door, cA, s1, aPush, bStart, bEnd) {
    // Returns where the doorway is on screen, and writes the façade and the inside.
    var Dc = { x: door.x + door.w / 2, y: door.y + door.h / 2 }, sEnd = Math.max(1.3 * W / door.w, 1.3 * H / door.h);
    var s = 1, c = { x: Dc.x, y: Dc.y };
    var e1 = ease(clamp(q / aPush, 0, 1));
    s = 1 + (s1 - 1) * e1;
    c = { x: lerp(Dc.x, cA.x, e1), y: lerp(Dc.y, cA.y, e1) };
    var e2 = ease(clamp((q - bStart) / Math.max(0.01, bEnd - bStart), 0, 1));
    if (e2 > 0) { s = s1 * Math.pow(sEnd / s1, e2); c = { x: lerp(cA.x, W / 2, e2), y: lerp(cA.y, H / 2, e2) }; }
    var through = q > bEnd + 0.005;
    h.front.style.transform = 'translate3d(' + (c.x - s * Dc.x).toFixed(2) + 'px,' + (c.y - s * Dc.y).toFixed(2) + 'px,0) scale(' + s.toFixed(4) + ')';
    h.front.style.visibility = through ? 'hidden' : 'visible';
    var k0 = 0.42, k = k0 + (1 - k0) * clamp((s - 1) / (sEnd - 1), 0, 1);
    h.back.style.transform = 'translate3d(' + (c.x - W / 2).toFixed(2) + 'px,' + (c.y - H / 2).toFixed(2) + 'px,0) scale(' + k.toFixed(4) + ')';
    var L = c.x - s * door.w / 2, T = c.y - s * door.h / 2, R = c.x + s * door.w / 2, B = c.y + s * door.h / 2;
    h.hueco.style.clipPath = through ? 'none' : 'inset(' + Math.max(0, T).toFixed(1) + 'px ' + Math.max(0, W - R).toFixed(1) + 'px ' + Math.max(0, H - B).toFixed(1) + 'px ' + Math.max(0, L).toFixed(1) + 'px)';
    return { x: c.x, y: c.y, w: s * door.w, h: s * door.h };
  }
  var sunP = -1, notes = null;
  // On a phone each façade's note (and each figure on the back wall) waits for the reader: it is held in place for about a third of a
  // screen of travel either side of its mark, then fades as the next one arrives.
  function holdNotes(x, s, W) {
    if (!notes) notes = $$('.casa .nota, .d-panel .dato, .d-botes .botes-in', calle).map(function (el) {
      var o = 0, n = el, panel = el.closest('.el-panel');
      while (n && n !== panel) { o += n.offsetLeft; n = n.offsetParent; }
      return { el: el, panel: panel, nat: o, late: el.classList.contains('botes-in') };
    });
    var on = phone();
    notes.forEach(function (nt) {
      var pp = s && s.panels.filter(function (o) { return o.el === nt.panel; })[0];
      if (!on || !pp) { nt.el.style.removeProperty('transform'); nt.el.style.removeProperty('opacity'); nt.el.style.removeProperty('visibility'); return; }
      var home = nt.late ? 0 : W * 0.07, A = Math.max(W * 0.1, nt.late ? pp.w - W * 1.1 : pp.w / 2 - W * 0.12), gap = home - (s.trackLeft + pp.left - x + nt.nat), sh = clamp(gap, nt.late ? 0 : -A, A);
      // The budget wall is a full screen: it only stays on when its panel leaves, never arrives early.
      var op = nt.late && gap < 0 ? 1 : 1 - clamp((Math.abs(gap) - A) / (W * 0.1), 0, 1);
      nt.el.style.transform = 'translate3d(' + sh.toFixed(1) + 'px,0,0)';
      nt.el.style.opacity = op.toFixed(3);
      nt.el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
    });
  }
  E.on('resize', function () { notes = null; });
  function street(p, s) {
    if (!s || s.mode !== 'hpin') {
      holdNotes(0, null, 0);
      holds.forEach(clear);
      if (sun) sun.style.removeProperty('transform');
      bunting.lights = [];
      return;
    }
    var x = p * s.travel, W = s.stage.clientWidth, H = s.stage.clientHeight, lights = [];
    holdNotes(x, s, W);
    holds.forEach(function (h) {
      var pp = s.panels.filter(function (o) { return o.el === h.panel; })[0], gp = s.panels.filter(function (o) { return o.el === h.gate; })[0];
      if (!pp || !gp) return;
      var x0 = s.trackLeft + pp.left, G = gp.w, d = x - x0, q = clamp(d / G, 0, 1);
      h.q = q;
      h.cam.style.transform = 'translate3d(' + clamp(d, 0, G).toFixed(2) + 'px,0,0)';
      var flip = 0.5 + W / (2 * G), bEnd = Math.max(0.3, flip - 0.08);
      if (h.kind === 'in') {
        // Push in, roll the shutter up slat by slat, light spills, the headline is painted; then
        // through the door, and the numbers on the back wall roll.
        var bStart = bEnd - 0.16, aEnd = Math.min(0.34, bStart - 0.06);
        var door = doorOf($('.puerta', h.panel));
        var cA = phone() ? { x: W * 0.5, y: H * 0.64 } : { x: W * 0.64, y: H * 0.56 };
        var on = zoom(h, q, W, H, door, cA, phone() ? 2.4 : 2.6, aEnd * 0.6, bStart, bEnd);
        // After the doorway: the camera keeps drifting into the room while the tally is chalked.
        var cq = clamp((q - bEnd) / (1 - bEnd), 0, 1);
        if (cq > 0) h.back.style.transform = 'scale(' + (1 + 0.05 * cq).toFixed(4) + ')';
        if (!h.tally || !h.tally.length || !h.tally[0].isConnected) { h.tally = $$('.tally', h.panel); h.nt = -1; }
        var nt = Math.round(clamp((cq - 0.05) / 0.7, 0, 1) * h.tally.length);
        if (nt !== h.nt) { h.nt = nt; h.tally.forEach(function (el, i) { el.style.opacity = i < nt ? '1' : '0'; }); }
        var r = clamp((q - aEnd * 0.3) / (aEnd * 0.65), 0, 1), n = 14, fr = r * n - Math.floor(r * n);
        var roll = r >= 1 ? 1 : (Math.floor(r * n) + Math.min(1, fr * 2.5)) / n;
        var light = clamp((q - aEnd * 0.45) / (aEnd * 0.5), 0, 1);
        h.front.style.setProperty('--roll', roll.toFixed(4));
        h.front.style.setProperty('--light', light.toFixed(3));
        h.copy.style.setProperty('--hq', clamp((q - aEnd * 0.6) / (aEnd * 0.4), 0, 1).toFixed(3));
        h.copy.style.setProperty('--hx', clamp((q - bStart) / 0.08, 0, 1).toFixed(3));
        var tz = clamp((q - bEnd + 0.03) / 0.07, 0, 1);
        h.tiza.style.setProperty('--tz', tz.toFixed(3));
        if (tz >= 1 && !h.counted) { h.counted = true; h.nums.forEach(function (el) { if (E.text && E.text.odometer) E.text.odometer(el); }); }
        if (q <= 0) h.counted = false;
        var lk = light * (1 - clamp((q - bEnd) / 0.1, 0, 1));
        if (lk > 0.01 && d > -W) lights.push({ x: on.x, y: on.y - on.h * 0.1, r: Math.max(on.w * 1.3, W * 0.25), k: lk, col: [255, 205, 90] });
      } else {
        // Out of the front door into the night.
        var a0 = 0.12;
        var door2 = salidaDoor(W, H);
        zoom(h, q, W, H, door2, { x: door2.x + door2.w / 2, y: door2.y + door2.h / 2 }, 1, 0.0001, a0, bEnd);
        h.copy.style.setProperty('--hx', clamp((q - a0) / 0.1, 0, 1).toFixed(3));
      }
    });
    if (sun) {
      var c0 = holds[0].panel && s.panels.filter(function (o) { return o.el === holds[0].panel; })[0];
      var sp = c0 ? clamp(x / (s.trackLeft + c0.left + 1), 0, 1.4) : 0;
      if (Math.abs(sp - sunP) > 0.0005) {
        sunP = sp;
        var sx = lerp(-0.06, 0.92, Math.min(sp, 1)) * W, sy = (0.36 - Math.sin(Math.min(sp, 1) * Math.PI) * 0.3 + Math.max(0, sp - 1) * 0.6) * H;
        sun.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)';
      }
    }
    bunting.lights = lights;
  }
  if (calle) {
    E.scenes.onProgress(calle, street);
    E.on('reduced', function () { street(1, E.scenes.get(calle)); });
  }

  /* ---------------------------------------------------------------- San Juan: the fire lights the flags */
  var verbena = $('#verbena'), lanterns = $$('.farolillos li');
  if (verbena) {
    var fire = $('.v-hoguera');
    E.scenes.onProgress(verbena, function (p, s) {
      var lit = lanterns.filter(function (li) { return li.classList.contains('is-lit'); });
      lanterns.forEach(function (li) { li.classList.toggle('is-last', li === lit[lit.length - 1]); });
      if (!fireBox || !s) return;
      var rect = verbena.getBoundingClientRect(), stageTop = s.mode === 'pin' && p > 0 && p < 1 ? 0 : rect.top;
      if (s.mode === 'pin' && p >= 1) stageTop = rect.bottom - innerHeight;
      var onScreen = stageTop < innerHeight && stageTop > -innerHeight;
      var grow = s.mode === 'pin' ? clamp(p / 0.3, 0.08, 1) : 1;
      if (!onScreen || E.env.reduced) { bunting.sparks = null; return; }
      var top = stageTop + fireBox.y - fireBox.h * 0.8 * grow;
      bunting.sparks = { x: fireBox.x, y: top, w: fireBox.w * 0.35, rate: 26 * grow, light: { x: fireBox.x, y: stageTop + fireBox.y - fireBox.h * 0.5 * grow, r: Math.max(innerWidth, innerHeight) * 0.55, k: 0.85 * grow, col: [255, 150, 60], far: [110, 140, 230] } };
    });
  }

  /* ---------------------------------------------------------------- the sign-up card */
  var form = $('#alta');
  if (form) {
    var name = $('#f-nombre'), contact = $('#f-contacto'), state = $('#alta-estado');
    var initial = state.textContent;
    var say = function (text, kind) {
      state.textContent = text;
      state.classList.toggle('is-error', kind === 'error');
      state.classList.toggle('is-ok', kind === 'ok');
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var n = name.value.trim(), c = contact.value.trim();
      name.setAttribute('aria-invalid', String(!n));
      var okContact = /@.+\./.test(c) || c.replace(/\D/g, '').length >= 9;
      contact.setAttribute('aria-invalid', String(!okContact));
      if (!n) { say('Falta tu nombre: con el de pila basta.', 'error'); name.focus(); return; }
      if (!okContact) { say('Ese teléfono o correo no parece completo. Un móvil tiene nueve cifras.', 'error'); contact.focus(); return; }
      var first = n.split(/\s+/)[0];
      say('Hecho, ' + first + '. Eres el socio 641. El martes de 18:00 a 20:00, en el 14, Lola te da el carnet.', 'ok');
      form.querySelector('button[type="submit"]').disabled = true;
    });
    form.addEventListener('input', function () { if (state.classList.contains('is-error')) say(initial, null); });
  }
});
