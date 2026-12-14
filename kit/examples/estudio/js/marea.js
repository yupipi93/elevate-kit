/* Marea Studio: page wiring.
   - the fields: the shore pieces (hero, beach), the school of chips, the deep (js/fields.js)
   - the tide: the fixed waterline, 5 % of the screen at the top of the page, 7 % in the counter;
     it drains as the reel comes in (each world fills the whole screen), then the high water scene's own water takes over and floods the page
   - the band of water the chips live in, and the anchors of the deep
   - the crest that rides on the flooding water, and the words that turn to foam under it */
(function () {
  'use strict';
  var E = window.Elevate;
  if (!E) return;
  var S = window.MareaState = window.MareaState || { level: 0.05, world: 'base', bandTop: -1, bandBot: -1, deepStart: 0, deepEnd: 1 };
  var root = document.documentElement;

  /* ---- 0. the ebb: its own clock inside the engine's curtain window (1.7 s), so the word
     "Marea" holds on the sea for 0.7 s before the tide goes out. CSS reads --ebb and --ebb2. */
  /* Page time is summed per frame and capped like the engine's own clock (0.1 s a frame), so a
     slow first frame or a virtual-time capture never skips the hold: the full sea and the word
     are always seen for 0.7 s, then the water draws back over 1.1 s. */
  var ebbT = 0, ebbLast = -1;
  function io3(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function ebbTick(now) {
    if (root.classList.contains('el-intro-curtain')) {
      ebbT += ebbLast < 0 ? 1 / 60 : Math.max(0, Math.min(0.1, (now - ebbLast) / 1000));
      ebbLast = now;
      var t = ebbT, a = io3((t - 0.7) / 1.1), b = io3((t - 0.83) / 1.1);
      root.style.setProperty('--ebb', a.toFixed(4));
      root.style.setProperty('--ebb2', b.toFixed(4));
      S.ebb = a;
      requestAnimationFrame(ebbTick);
    } else if (root.classList.contains('el-intro-pending')) {
      S.ebb = 0; ebbT = 0; ebbLast = -1;
      requestAnimationFrame(ebbTick);
    } else {
      root.style.removeProperty('--ebb'); root.style.removeProperty('--ebb2');
      S.ebb = 1;
    }
  }
  requestAnimationFrame(ebbTick);

  E.on('ready', function () {
    var html = document.documentElement;
    var hero = document.querySelector('.hero');
    var counter = document.querySelector('.counter');
    var reel = document.getElementById('work');
    var high = document.querySelector('.high');
    var beach = document.querySelector('.beach');
    var tide = document.querySelector('.tide');
    var deepField = null;

    /* ---- 1. fields */
    if (E.fields && window.MareaArt) {
      if (hero) E.field(hero, { type: 'shore', layout: 'hero', fade: false, burst: false });
      if (beach) E.field(beach, { type: 'shore', layout: 'foot', fade: false, burst: false });
      E.field('.chips', { type: 'school', burst: false });
      deepField = E.field('.deep', { type: 'deep', burst: false, fade: false });
    }

    /* ---- 2. the tide and the band of water */
    var A = { counter: [0, 1], reel: [0, 1], high: 0, beach: 0 };
    function docTop(el) { return el ? el.getBoundingClientRect().top + window.scrollY : 0; }
    function scene(el) { return el ? E.scenes.get(el) : null; }
    function measure() {
      var vh = window.innerHeight;
      var c = scene(counter), r = scene(reel), h = scene(high);
      A.counter = c ? [c.top, c.top + c.dist] : [vh * 0.5, vh * 2];
      A.reel = r ? [r.top, r.top + r.dist] : [A.counter[1], A.counter[1] + vh * 5];
      A.high = h ? h.top : docTop(high);
      S.deepStart = h ? h.top + h.dist * 0.72 : A.high + vh * 2;
      A.beach = docTop(beach);
      S.deepEnd = Math.max(S.deepStart + vh, A.beach - vh * 0.5);
    }
    // page position -> share of the screen under water
    var STOPS = function () {
      return [[0, 0.05], [A.counter[0], 0.07], [A.counter[1] - window.innerHeight, 0.07], [A.counter[1], -0.06], [A.reel[1], -0.06]];
    };
    function levelAt(y) {
      var s = STOPS();
      if (y <= s[0][0]) return s[0][1];
      for (var i = 1; i < s.length; i++) {
        if (y <= s[i][0]) { var a = s[i - 1], b = s[i], k = (y - a[0]) / Math.max(1, b[0] - a[0]); return a[1] + (b[1] - a[1]) * k; }
      }
      return s[s.length - 1][1];
    }
    var lastLv = -1;
    function write() {
      var y = window.scrollY, vh = window.innerHeight;
      var lv = E.env.reduced ? 0.05 : levelAt(y);
      if (tide && Math.abs(lv - lastLv) > 0.0015) { tide.style.setProperty('--tide', lv.toFixed(4)); lastLv = lv; }
      S.level = lv;
      S.world = html.getAttribute('data-el-theme-now') || 'base';
      html.classList.toggle('tide-gone', y > A.high + vh);
      if (S.world === 'base' && y > A.high + vh) {
        // back at the beach: the water is what is above the sand
        var top = A.beach - y;
        S.bandTop = 0; S.bandBot = Math.max(0, Math.min(vh, top));
      } else {
        S.bandTop = -1; S.bandBot = -1;
      }
    }
    window.addEventListener('scroll', write, { passive: true });
    E.on('themechange', function (d) {
      S.world = d && d.name ? d.name : S.world;
      if (deepField) { if (S.world === 'sea') deepField.resume(); else deepField.pause(); }
    });

    /* ---- 3. the crest rides on the top edge of the flooding water; the words under it turn to foam */
    var water = document.querySelector('.water');
    var crest = document.querySelector('.crest');
    var drowned = document.querySelector('.drowned');
    var waterH = 0, crestW = 0, crestH = 0, stageH = 0, drownedTop = 0, range = [0.22, 0.62];
    if (water) {
      var rr = (water.getAttribute('data-el-range') || '').split(/\s+/).map(parseFloat);
      if (rr.length === 2 && !isNaN(rr[0]) && !isNaN(rr[1])) range = rr;
    }
    function inOut2(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function writeCrest(p) {
      if (!water || !crest || !waterH) return;
      var t = Math.min(1, Math.max(0, ((p || 0) - range[0]) / (range[1] - range[0])));
      var cy = stageH - waterH / 2;
      var Sc = Math.max(1, (2 * Math.max(cy, stageH - cy)) / waterH) * 1.02;
      var dy = -(waterH / 2) * (Sc - 1) * inOut2(t);
      var dx = -((p || 0) * 0.25 * crestW);
      crest.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
      if (drowned) {
        var line = stageH - waterH + dy + crestH * 0.45 - drownedTop;
        drowned.style.setProperty('clip-path', 'inset(' + Math.max(0, line).toFixed(1) + 'px 0 0 0)');
      }
    }
    if (high) E.scenes.onProgress(high, writeCrest);

    /* ---- 4. the counter is washed away by Salitre's wave; on a phone each world's words are held
       still while its art runs past (text whole for a long stretch of the walk) */
    var counterCopy = document.querySelector('.counter-copy');
    var salitre = document.querySelector('.case-salitre');
    var HOLD = '.world-copy, .num, .num-cap, .tren-num';
    var held = [];
    if (reel) {
      reel.querySelectorAll('.world').forEach(function (panel) {
        var items = [];
        Array.prototype.forEach.call(panel.children, function (c) { if (c.matches(HOLD)) items.push(c); });
        held.push({ panel: panel, items: items, tx: -1 });
      });
    }
    function reelFrame() {
      var sc = scene(reel), W = window.innerWidth;
      var pin = sc && sc.mode === 'hpin' && !E.env.reduced;
      if (counterCopy && salitre) {
        var op = 1;
        if (pin) { var l = salitre.getBoundingClientRect().left; op = Math.max(0, Math.min(1, (l - W * 0.5) / (W * 0.4))); }
        counterCopy.style.opacity = op < 1 ? op.toFixed(3) : '';
      }
      var hold = pin && E.env.phone;
      held.forEach(function (h) {
        var tx = 0;
        if (hold) { var r = h.panel.getBoundingClientRect(); tx = Math.max(0, Math.min(r.width - W, -r.left)); }
        if (Math.abs(tx - h.tx) < 0.5) return;
        h.tx = tx;
        h.items.forEach(function (el) { el.style.transform = tx ? 'translate3d(' + tx.toFixed(1) + 'px,0,0)' : ''; });
      });
    }
    if (reel) E.scenes.onProgress(reel, reelFrame);
    if (counter) E.scenes.onProgress(counter, reelFrame);

    function layout() {
      measure();
      waterH = water ? water.offsetHeight : 0;
      crestW = crest ? crest.getBoundingClientRect().width : 0;
      crestH = crest ? crest.getBoundingClientRect().height : 0;
      stageH = water && water.parentNode ? water.parentNode.getBoundingClientRect().height : window.innerHeight;
      drownedTop = drowned && drowned.parentNode ? drowned.offsetTop : 0;
      if (high) writeCrest(E.scenes.progress(high));
      lastLv = -1;
      write();
      reelFrame();
    }
    E.on('resize', layout);
    E.on('reduced', layout);
    layout();
    if (deepField && S.world !== 'sea') deepField.pause();
    html.classList.add('marea-ready');
  });
})();
