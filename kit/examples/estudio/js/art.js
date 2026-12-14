/* Marea Studio: the studio's work, drawn in code.
   Ten pieces of the five case worlds (a tile, a poster, a ticket, a wine label, a museum sign, a
   menu, a wristband, a train window, a bottle, a signpost). They are the work, so their colours are
   the clients' own and do not follow the page theme on purpose. js/fields.js lays them on the
   wet paper of the hero, on the sand of the beach, and lets them sink through the deep.
   render() rasterises one piece once, with its shadow, so a field only blits it. */
(function () {
  'use strict';

  var CASE = {
    teal: '#0E5552', chalk: '#F3EFE4', mustard: '#FFB547',
    orange: '#FF6A1A', black: '#140C06',
    plum: '#3B1838', cream: '#F6E6D4', brass: '#D9A44A',
    tomato: '#B8291A', paper: '#FFF1DE', bottle: '#1E3B2C', yellow: '#F9D86B',
    sky: '#9BD0F0', navy: '#0E2233', kite: '#FF5B36', sand: '#F2D28B',
    coral: '#FF3D2E'
  };
  var DISPLAY = '"Bricolage Grotesque", "Arial Narrow", sans-serif';
  var SERIF = '"Fraunces", Georgia, serif';

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function font(ctx, weight, px, family, stretch) {
    ctx.font = weight + ' ' + Math.max(1, Math.round(px)) + 'px ' + family;
    if ('fontStretch' in ctx) ctx.fontStretch = stretch || 'normal';
  }

  /* ---- sprites: (ctx, w, h, i, pal), the card is already clipped to a rounded rectangle */
  function tile(ctx, w, h) {
    ctx.fillStyle = CASE.teal; ctx.fillRect(0, 0, w, h);
    var n = 2, t = Math.min(w, h) / n, ox = (w - t * n) / 2, oy = (h - t * n) / 2;
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var x = ox + i * t, y = oy + j * t, q = t * 0.42;
      ctx.fillStyle = '#136A66'; ctx.fillRect(x, y, t, t);
      ctx.fillStyle = CASE.chalk;
      [[x, y, 0], [x + t, y, 0.5], [x + t, y + t, 1], [x, y + t, 1.5]].forEach(function (c) {
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.arc(c[0], c[1], q, c[2] * Math.PI, (c[2] + 0.5) * Math.PI); ctx.closePath(); ctx.fill();
      });
      var cx = x + t / 2, cy = y + t / 2, a = t * 0.3, b = t * 0.08;
      ctx.beginPath(); ctx.moveTo(cx, cy - a); ctx.lineTo(cx + b, cy - b); ctx.lineTo(cx + a, cy); ctx.lineTo(cx + b, cy + b);
      ctx.lineTo(cx, cy + a); ctx.lineTo(cx - b, cy + b); ctx.lineTo(cx - a, cy); ctx.lineTo(cx - b, cy - b); ctx.closePath(); ctx.fill();
    }
  }
  function poster(ctx, w, h) {
    ctx.fillStyle = CASE.black; ctx.fillRect(0, 0, w, h);
    var r = w * 0.36, cx = w / 2, cy = h * 0.38;
    ctx.fillStyle = CASE.orange; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = CASE.black;
    [[0.06, 0.03], [0.14, 0.045], [0.24, 0.065]].forEach(function (b) { ctx.fillRect(0, cy + h * b[0], w, h * b[1]); });
    ctx.fillStyle = CASE.orange; font(ctx, 800, w * 0.27, DISPLAY, 'condensed');
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('HONDO', cx, h * 0.9);
  }
  function ticket(ctx, w, h) {
    ctx.fillStyle = CASE.plum; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = CASE.brass; ctx.beginPath(); ctx.arc(w * 0.74, h * 0.3, Math.min(w, h) * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = CASE.plum; ctx.beginPath(); ctx.arc(w * 0.71, h * 0.27, Math.min(w, h) * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2A1027';
    ctx.beginPath(); ctx.moveTo(0, h * 0.62); ctx.bezierCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 0.7, w, h * 0.56); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    ctx.fillStyle = CASE.cream; font(ctx, 800, h * 0.1, DISPLAY, 'condensed'); ctx.textAlign = 'left';
    ctx.fillText('MADRID 22:40', w * 0.08, h * 0.8); ctx.fillText('LISBOA 07:55', w * 0.08, h * 0.92);
  }
  function label(ctx, w, h) {
    ctx.fillStyle = CASE.paper; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = CASE.tomato; ctx.fillRect(0, 0, w, h * 0.07); ctx.fillRect(0, h * 0.93, w, h * 0.07);
    var cx = w / 2, r = w * 0.17, cy = h * 0.3;
    ctx.strokeStyle = CASE.tomato; ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = CASE.tomato; ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = CASE.paper; ctx.beginPath(); ctx.arc(cx + r * 0.14, cy - r * 0.14, r * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = CASE.tomato; font(ctx, 'italic 400', w * 0.25, SERIF); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('Bruma', cx, h * 0.66);
    ctx.fillStyle = CASE.bottle; font(ctx, 700, w * 0.065, DISPLAY); ctx.fillText('OJO DE PEZ', cx, h * 0.76);
    font(ctx, 400, w * 0.06, SERIF); ctx.fillText('Macabeo, 2025, 11.5 %', cx, h * 0.84);
  }
  function kite(ctx, w, h) {
    ctx.fillStyle = CASE.sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = CASE.navy; font(ctx, 800, w * 0.5, DISPLAY, 'condensed'); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('3', w * 0.08, h * 0.5);
    ctx.fillStyle = CASE.kite;
    ctx.beginPath(); ctx.moveTo(w * 0.7, h * 0.12); ctx.lineTo(w * 0.9, h * 0.3); ctx.lineTo(w * 0.7, h * 0.48); ctx.lineTo(w * 0.5, h * 0.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = CASE.navy; ctx.lineWidth = Math.max(1, w * 0.012);
    ctx.beginPath(); ctx.moveTo(w * 0.7, h * 0.48); ctx.bezierCurveTo(w * 0.62, h * 0.56, w * 0.78, h * 0.6, w * 0.7, h * 0.68); ctx.stroke();
    ctx.fillStyle = CASE.navy; ctx.fillRect(0, h * 0.72, w, h * 0.28);
    ctx.fillStyle = CASE.sky; font(ctx, 700, w * 0.09, DISPLAY); ctx.fillText('THE BEACH', w * 0.08, h * 0.86);
    ctx.fillStyle = CASE.kite; ctx.beginPath(); ctx.moveTo(w * 0.8, h * 0.8); ctx.lineTo(w * 0.92, h * 0.86); ctx.lineTo(w * 0.8, h * 0.92); ctx.fill();
  }
  function menu(ctx, w, h) {
    ctx.fillStyle = CASE.chalk; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = CASE.teal; font(ctx, 800, w * 0.16, DISPLAY, 'condensed'); ctx.textAlign = 'left';
    ctx.fillText('Salitre', w * 0.1, h * 0.2);
    font(ctx, 400, w * 0.075, SERIF);
    ['Ortiguillas', 'Tortillita', 'Atún de almadraba', 'Papas aliñás'].forEach(function (t, i) {
      ctx.fillText(t, w * 0.1, h * (0.36 + i * 0.12));
      ctx.fillRect(w * 0.82, h * (0.36 + i * 0.12) - w * 0.04, w * 0.06, w * 0.04);
    });
    ctx.fillStyle = CASE.mustard; ctx.fillRect(w * 0.1, h * 0.86, w * 0.3, h * 0.03);
  }
  function band(ctx, w, h) {
    ctx.fillStyle = CASE.orange; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = CASE.black; font(ctx, 800, h * 0.42, DISPLAY, 'condensed'); ctx.textAlign = 'left';
    ctx.fillText('DAY 2', w * 0.08, h * 0.5);
    font(ctx, 700, h * 0.1, DISPLAY); ctx.fillText('LA PEDRERA, 21:00', w * 0.08, h * 0.74);
    for (var i = 0; i < 9; i++) ctx.fillRect(w * (0.08 + i * 0.05), h * 0.84, w * 0.02, h * 0.08);
  }
  function windowView(ctx, w, h) {
    ctx.fillStyle = '#5A2A55'; ctx.fillRect(0, 0, w, h);
    var m = Math.min(w, h) * 0.1;
    rr(ctx, m, m, w - 2 * m, h - 2 * m, m); ctx.fillStyle = '#1F0B1D'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#2D122A'; ctx.beginPath(); ctx.moveTo(0, h * 0.6); ctx.bezierCurveTo(w * 0.3, h * 0.46, w * 0.6, h * 0.66, w, h * 0.5); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    ctx.fillStyle = CASE.brass; for (var i = 0; i < 5; i++) ctx.fillRect(w * (0.2 + i * 0.14), h * (0.68 + (i % 2) * 0.05), w * 0.02, w * 0.02);
    ctx.beginPath(); ctx.arc(w * 0.3, h * 0.3, Math.min(w, h) * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function bottle(ctx, w, h) {
    ctx.fillStyle = CASE.yellow; ctx.fillRect(0, 0, w, h);
    var bw = w * 0.34, cx = w / 2, nk = bw * 0.32;
    ctx.fillStyle = CASE.bottle;
    ctx.beginPath(); ctx.moveTo(cx - nk / 2, h * 0.08); ctx.lineTo(cx + nk / 2, h * 0.08); ctx.lineTo(cx + nk / 2, h * 0.3);
    ctx.quadraticCurveTo(cx + bw / 2, h * 0.34, cx + bw / 2, h * 0.44); ctx.lineTo(cx + bw / 2, h * 0.96); ctx.lineTo(cx - bw / 2, h * 0.96);
    ctx.lineTo(cx - bw / 2, h * 0.44); ctx.quadraticCurveTo(cx - bw / 2, h * 0.34, cx - nk / 2, h * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = CASE.tomato; ctx.fillRect(cx - nk / 2, h * 0.08, nk, h * 0.09);
    ctx.fillStyle = CASE.paper; ctx.fillRect(cx - bw * 0.42, h * 0.56, bw * 0.84, h * 0.24);
    ctx.fillStyle = CASE.tomato; ctx.beginPath(); ctx.arc(cx, h * 0.66, bw * 0.13, 0, Math.PI * 2); ctx.fill();
  }
  function sign(ctx, w, h) {
    ctx.fillStyle = CASE.sand; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = CASE.navy; rr(ctx, w * 0.1, h * 0.3, w * 0.8, h * 0.28, h * 0.04); ctx.fill();
    ctx.fillRect(w * 0.46, h * 0.58, w * 0.06, h * 0.42);
    ctx.fillStyle = CASE.sky; font(ctx, 800, h * 0.11, DISPLAY, 'condensed'); ctx.textAlign = 'left';
    ctx.fillText('Room 3', w * 0.17, h * 0.48);
    ctx.fillStyle = CASE.kite; ctx.beginPath(); ctx.moveTo(w * 0.72, h * 0.37); ctx.lineTo(w * 0.82, h * 0.44); ctx.lineTo(w * 0.72, h * 0.51); ctx.fill();
  }

  var SPRITES = [tile, poster, ticket, label, kite, menu, band, windowView, bottle, sign];
  var ASPECT = [1, 0.7, 1.7, 0.72, 0.8, 0.7, 1.8, 1.45, 0.5, 1.1];   // width / height of each piece

  /* One piece as a bitmap at w x h CSS px, rounded and with its shadow, for a field to blit. */
  function render(i, w, h, dpr, tint) {
    var m = Math.round(Math.max(w, h) * 0.12), cw = w + 2 * m, ch = h + 2 * m;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(cw * dpr)); c.height = Math.max(1, Math.round(ch * dpr));
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var r = Math.min(w, h) * 0.035;
    ctx.save();
    ctx.shadowColor = 'rgba(20,18,16,.32)'; ctx.shadowBlur = m * 0.7; ctx.shadowOffsetY = m * 0.35;
    rr(ctx, m, m, w, h, r); ctx.fillStyle = '#000'; ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, m, m, w, h, r); ctx.clip();
    ctx.translate(m, m);
    SPRITES[i % SPRITES.length](ctx, w, h);
    ctx.restore();
    if (tint) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = tint; ctx.fillRect(0, 0, cw, ch);
      ctx.globalCompositeOperation = 'source-over';
    }
    return { canvas: c, m: m, w: w, h: h };
  }

  window.MareaArt = {
    colours: CASE,
    sprites: SPRITES,
    aspect: ASPECT,
    render: render
  };
})();
