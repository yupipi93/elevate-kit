/*!
 * Elevate 2 panel primitives, elevate-panel.js (optional)
 * For data-heavy tools: live counts, value flash, stale marker, in-cell bars, sparklines, shortcuts,
 * and a list patch that keeps the keyboard focus.
 * Load it after the core, with defer, plus its stylesheet:
 *   <link rel="stylesheet" href="engine/elevate-panel.css">
 *   <script src="engine/elevate-panel.js" defer></script>
 * Attribute driven (data-el-*), zero dependencies, CSSOM only (strict CSP), still under reduced
 * motion, idle when nothing changes. Nothing here hides content: without this file the tool's own
 * text, numbers and controls show as they are. See API.md, section "Panels".
 */
(function (window, document) {
  'use strict';
  function start() {
    const E = window.Elevate;
    if (!E || !E.register) { if (window.console) console.warn('[Elevate] elevate-panel.js needs elevate.js loaded first.'); return; }
    if (E.panel) return;
    const html = document.documentElement;
    const attr = (el, n) => { const v = el.getAttribute(n); return v == null ? null : v.trim(); };
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const reduced = () => !!E.env.reduced;
    const sec = (v, d) => { const n = parseFloat(v); return isNaN(n) ? d : /ms\s*$/.test(v) ? n / 1000 : /m(in)?\s*$/.test(v) ? n * 60 : /h\s*$/.test(v) ? n * 3600 : n; };
    // Orders two numbers written in the same format: sign, then digits only (thousands marks and
    // decimal commas of any locale compare correctly as long as the format stays the same).
    const numKey = (s) => { const d = String(s).replace(/\D/g, '').replace(/^0+(?=\d)/, ''); const v = d.length * 1e15 + parseFloat('0.' + (d || '0')) * 1e14; return /-\s*\d/.test(s) ? -v : v; };
    const isNum = (s) => /^[^\d-]{0,4}-?\s*[\d.,\s]*\d[^\d]{0,6}$/.test(s);
    // The plain number for data-el-value: thousands marks dropped, the decimal mark written as a point
    // (a last group of exactly three digits is read as thousands, as the odometer's format does).
    const plain = (s) => {
      const m = String(s).replace(/\s/g, '').match(/-?[\d.,]*\d/);
      if (!m) return '';
      const t = m[0], dec = /[.,]\d{3}$/.test(t) ? -1 : Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
      return dec < 0 ? t.replace(/[.,]/g, '') : t.slice(0, dec).replace(/[.,]/g, '') + '.' + t.slice(dec + 1);
    };

    // ------------------------------------------------------------- text watch (live count, flash)
    const hosts = new WeakMap();
    const textMO = new MutationObserver((recs) => {
      const seen = new Set();
      recs.forEach((r) => { for (let x = r.target; x; x = x.parentNode) { if (hosts.has(x)) { seen.add(x); break; } } });
      seen.forEach(changed);
    });
    function valueText(el) {
      const h = hosts.get(el);
      if (h && h.odo && el.querySelector(':scope > .el-odo')) return h.text; // the engine's own rebuild
      return (el.textContent || '').trim();
    }
    function host(el, kind) {
      let h = hosts.get(el);
      if (!h) {
        h = { text: (el.textContent || '').trim(), count: false, flash: false, odo: false, timer: 0 };
        hosts.set(el, h);
        textMO.observe(el, { childList: true, characterData: true, subtree: true });
      }
      h[kind] = true;
      if (h.count) el.setAttribute('data-el-value', plain(h.text));
      return h;
    }
    function changed(el) {
      const h = hosts.get(el), text = valueText(el);
      if (!h || text === h.text) return;
      const old = h.text;
      h.text = text;
      if (h.count) {
        el.setAttribute('data-el-value', plain(text));
        const dur = sec(attr(el, 'data-el-duration'), 0.6);
        if (!h.odo) { E.text.odometer(el, old, { duration: dur, instant: true }); h.odo = true; }
        E.text.odometer(el, text, { duration: dur });
      }
      if (h.flash) flash(el, isNum(old) && isNum(text) ? (numKey(text) > numKey(old) ? 'el-up' : numKey(text) < numKey(old) ? 'el-down' : '') : 'el-changed');
    }
    // A change tint, at most flashLimit per second across the page: a storm of updates is not rung row by row.
    let flashes = [];
    function flash(el, cls) {
      if (!cls || !el.isConnected) return;
      const t = Date.now();
      flashes = flashes.filter((x) => t - x < 1000);
      if (flashes.length >= api.flashLimit) return;
      flashes.push(t);
      const h = hosts.get(el), d = sec(attr(el, 'data-el-flash') || '', 1.2);
      el.classList.remove('el-up', 'el-down', 'el-changed');
      if (d !== 1.2) el.style.setProperty('--el-flash-dur', d + 's');
      requestAnimationFrame(() => el.classList.add(cls));
      clearTimeout(h.timer);
      h.timer = setTimeout(() => el.classList.remove(cls), d * 1000 + 20);
    }
    function set(el, value) {
      el = typeof el === 'string' ? document.querySelector(el) : el;
      if (!el) return;
      const text = String(value);
      if (hosts.has(el) && hosts.get(el).count) { if (text !== hosts.get(el).text) { el.textContent = text; } return; }
      el.textContent = text;
    }
    E.register('panel-count', (el) => host(el, 'count'), { selector: '[data-el-count="live"]' });
    E.register('panel-flash', (el) => host(el, 'flash'), { selector: '[data-el-flash]' });

    // ------------------------------------------------------------- stale marker
    const ages = [];
    let ageTimer = 0;
    const fmt = {
      ago(ms) {
        const s = Math.max(0, ms / 1000);
        if (s < 10) return 'just now';
        if (s < 60) return Math.floor(s / 5) * 5 + ' s ago';
        if (s < 3600) return Math.floor(s / 60) + ' min ago';
        if (s < 172800) return Math.floor(s / 3600) + ' h ago';
        return Math.floor(s / 86400) + ' d ago';
      },
      at(d) {
        const same = d.toDateString() === new Date().toDateString();
        const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return same ? time : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + time;
      }
    };
    function readTime(v) {
      if (!v) return null;
      const n = /^\d+$/.test(v) ? new Date(+v) : new Date(v);
      return isNaN(n.getTime()) ? null : n;
    }
    function ageOne(a, t) {
      const el = a.el, when = readTime(attr(el, 'data-el-updated'));
      const limit = sec(attr(el, 'data-el-stale-after') || '', 120) * 1000;
      let state = 'unknown', k = 1, next = Infinity;
      if (when) {
        const age = t - when.getTime();
        k = clamp(age / limit, 0, 1);
        state = age >= limit ? 'stale' : age >= limit / 2 ? 'aging' : 'fresh';
        next = age < limit / 2 ? limit / 2 - age : age < limit ? limit - age : Infinity;
        el.querySelectorAll('[data-el-ago]').forEach((n) => {
          const s = api.format.ago(age);
          if (n.textContent !== s) n.textContent = s;
          n.setAttribute('title', when.toLocaleString());
          if (n.tagName === 'TIME') n.setAttribute('datetime', when.toISOString());
        });
        el.querySelectorAll('[data-el-at]').forEach((n) => { const s = api.format.at(when); if (n.textContent !== s) n.textContent = s; });
      }
      if (attr(el, 'data-el-age') !== state) el.setAttribute('data-el-age', state);
      el.style.setProperty('--el-age', String(Math.round(k * 1000) / 1000));
      el.querySelectorAll('[data-el-stale-chip]').forEach((n) => { n.hidden = state !== 'stale'; });
      return next;
    }
    function tick() {
      clearTimeout(ageTimer);
      for (let i = ages.length - 1; i >= 0; i--) if (!ages[i].el.isConnected) ages.splice(i, 1);
      if (!ages.length || document.hidden) return;
      const t = Date.now();
      let next = 5000;
      ages.forEach((a) => { next = Math.min(next, ageOne(a, t)); });
      ageTimer = setTimeout(tick, clamp(next + 30, 250, 5000));
    }
    document.addEventListener('visibilitychange', tick);
    E.register('panel-age', (el) => { const a = { el }; ages.push(a); tick(); return a; }, { selector: '[data-el-updated]' });
    function touch(el, when) {
      el = typeof el === 'string' ? document.querySelector(el) : el;
      if (el) el.setAttribute('data-el-updated', (when ? new Date(when) : new Date()).toISOString());
    }

    // ------------------------------------------------------------- in-cell bar
    function bar(el) {
      const v = attr(el, 'data-el-bar') || '';
      const p = v.split('/');
      let k = p.length === 2 ? parseFloat(p[0]) / parseFloat(p[1]) : /%\s*$/.test(v) ? parseFloat(v) / 100 : parseFloat(v);
      if (!isFinite(k)) { E.util.warn(el, 'data-el-bar="' + v + '" is not a share.', 'write 0.62, 62% or 31/50.'); k = 0; }
      el.style.setProperty('--el-v', String(Math.round(clamp(k, 0, 1) * 10000) / 10000));
    }
    E.register('panel-bar', bar, { selector: '[data-el-bar]' });

    // ------------------------------------------------------------- sparkline
    const NS = 'http://www.w3.org/2000/svg', H = 24, W = 100, PAD = 2.5;
    const sparks = new WeakMap();
    function values(el) {
      return (attr(el, 'data-el-spark') || '').split(/[\s,;]+/).filter((x) => x !== '').map(Number).filter((x) => isFinite(x));
    }
    function drawSpark(s, vals) {
      const r = (attr(s.el, 'data-el-spark-range') || '').split(/[\s,]+/).map(Number);
      const lo = isFinite(r[0]) && r.length > 1 ? r[0] : Math.min.apply(null, vals);
      const hi = isFinite(r[1]) ? r[1] : Math.max.apply(null, vals);
      const n = vals.length, y = (v) => Math.round((H - PAD - (hi === lo ? 0.5 : clamp((v - lo) / (hi - lo), 0, 1)) * (H - 2 * PAD)) * 100) / 100;
      const x = (i) => Math.round((n > 1 ? (i / (n - 1)) * W : W) * 100) / 100;
      let d = '';
      vals.forEach((v, i) => { d += (i ? 'L' : 'M') + x(i) + ' ' + y(v); });
      s.line.setAttribute('d', d);
      s.area.setAttribute('d', n > 1 ? d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z' : '');
      s.dot.setAttribute('d', n ? 'M' + x(n - 1) + ' ' + y(vals[n - 1]) + 'l0 0' : '');
    }
    function spark(el, vals) {
      el = typeof el === 'string' ? document.querySelector(el) : el;
      if (!el) return null;
      let s = sparks.get(el);
      if (!s) {
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('class', 'el-spark'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
        const mk = (c) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); svg.appendChild(p); return p; };
        s = { el, svg, area: mk('el-spark-area'), line: mk('el-spark-line'), dot: mk('el-spark-dot'), cur: [], stop: null };
        if (!el.hasAttribute('data-el-spark-fill')) s.area.setAttribute('display', 'none');
        el.insertBefore(svg, el.firstChild);
        if (!el.hasAttribute('role')) el.setAttribute('role', 'img');
        sparks.set(el, s);
      }
      vals = vals || values(el);
      if (!vals.length) { E.util.warn(el, 'data-el-spark has no numbers.', 'write data-el-spark="3,5,4,9,12".'); return s; }
      if (attr(el, 'data-el-spark') !== vals.join(',')) { s.own = vals.join(','); el.setAttribute('data-el-spark', s.own); }
      const own = el.getAttribute('data-el-label') || 'Trend';
      el.setAttribute('aria-label', own + ': ' + vals.length + ' points, from ' + vals[0] + ' to ' + vals[vals.length - 1] + ', low ' + Math.min.apply(null, vals) + ', high ' + Math.max.apply(null, vals));
      const from = s.cur.length === vals.length ? s.cur.slice() : null;
      if (s.stop) { s.stop(); s.stop = null; }
      if (!from || reduced()) { s.cur = vals.slice(); drawSpark(s, s.cur); return s; }
      // Same number of points: each point slides to its new value in 0.3 s.
      let t = 0;
      s.stop = E.onFrame((ms, dt) => {
        t = Math.min(1, t + dt / 0.3);
        const q = 1 - Math.pow(1 - t, 3);
        s.cur = vals.map((v, i) => from[i] + (v - from[i]) * q);
        drawSpark(s, s.cur);
        if (t >= 1) { s.stop(); s.stop = null; s.cur = vals.slice(); }
      });
      return s;
    }
    E.register('panel-spark', (el) => spark(el), { selector: '[data-el-spark]' });

    // ------------------------------------------------------------- attribute changes on set-up elements
    new MutationObserver((recs) => recs.forEach((r) => {
      const el = r.target, n = r.attributeName;
      if (n === 'data-el-bar' && el.hasAttribute(n)) bar(el);
      else if (n === 'data-el-spark' && sparks.has(el) && el.hasAttribute(n) && attr(el, n) !== sparks.get(el).own) spark(el);
      else if ((n === 'data-el-updated' || n === 'data-el-stale-after') && ages.some((a) => a.el === el)) tick();
    })).observe(html, { attributes: true, subtree: true, attributeFilter: ['data-el-bar', 'data-el-spark', 'data-el-updated', 'data-el-stale-after'] });

    // ------------------------------------------------------------- keyboard shortcuts
    const keyMap = {}, keyEls = [];
    const typing = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (e.key !== 'Escape' && typing(e.target)) return;
      const fn = keyMap[e.key];
      if (fn) { if (fn.run(e) !== false) e.preventDefault(); return; }
      const el = keyEls.filter((x) => x.key === e.key && x.el.isConnected && !x.el.disabled && x.el.getClientRects().length).pop();
      if (!el) return;
      e.preventDefault();
      if (typing(el.el) || el.el.tagName === 'A' && !el.el.href) el.el.focus(); else el.el.click();
    });
    function keys(map) {
      const added = Object.keys(map || {});
      added.forEach((k) => { const v = map[k]; keyMap[k] = typeof v === 'function' ? { run: v, label: '' } : { run: v.run, label: v.label || '' }; });
      return () => added.forEach((k) => { delete keyMap[k]; });
    }
    keys.list = () => Object.keys(keyMap).map((k) => ({ key: k, label: keyMap[k].label }))
      .concat(keyEls.filter((x) => x.el.isConnected).map((x) => ({ key: x.key, label: x.el.getAttribute('aria-label') || x.el.getAttribute('title') || (x.el.textContent || '').trim() || x.el.getAttribute('placeholder') || '' })));
    E.register('panel-key', (el) => {
      const k = attr(el, 'data-el-key');
      if (!k) return undefined;
      if (!el.hasAttribute('aria-keyshortcuts')) el.setAttribute('aria-keyshortcuts', k === ' ' ? 'Space' : k);
      const x = { el, key: k };
      keyEls.push(x);
      return x;
    }, { selector: '[data-el-key]' });

    // ------------------------------------------------------------- patch a live list in place
    // A list rebuilt with innerHTML on every packet loses the keyboard focus. patch() keeps each child
    // whose key (data-key, data-id or id) is still there, and changes only what the new HTML changed:
    // a focused button inside a kept item keeps its element. The engine's own classes (el-*),
    // data-el-* attributes and inline style on a kept element stay. Children without a key match by
    // tag and order among the unkeyed ones.
    const srcs = new WeakMap();
    const keyList = (els) => { let n = 0; return els.map((el) => el.getAttribute('data-key') || el.getAttribute('data-id') || el.id || '#' + el.tagName + n++); };
    function morph(el, nx) {
      if (el.tagName !== nx.tagName) return false;
      const want = new Set();
      for (const a of nx.attributes) {
        want.add(a.name);
        if (a.name === 'class') {
          const own = [...el.classList].filter((c) => /^el-/.test(c) && !nx.classList.contains(c));
          const v = (a.value + ' ' + own.join(' ')).trim();
          if (el.getAttribute('class') !== v) el.setAttribute('class', v);
        } else if (el.getAttribute(a.name) !== a.value) el.setAttribute(a.name, a.value);
      }
      [...el.attributes].forEach((a) => { if (!want.has(a.name) && !/^(data-el-|style$|class$)/.test(a.name)) el.removeAttribute(a.name); });
      const oc = el.childNodes, nc = nx.childNodes;
      let same = oc.length === nc.length;
      for (let i = 0; same && i < nc.length; i++) same = oc[i].nodeType === nc[i].nodeType && (oc[i].nodeType !== 1 || oc[i].tagName === nc[i].tagName);
      if (!same) { el.innerHTML = nx.innerHTML; return true; }
      for (let i = 0; i < nc.length; i++) {
        if (nc[i].nodeType === 1) morph(oc[i], nc[i]);
        else if (oc[i].nodeValue !== nc[i].nodeValue) oc[i].nodeValue = nc[i].nodeValue;
      }
      return true;
    }
    function patch(list, markup) {
      list = typeof list === 'string' ? document.querySelector(list) : list;
      if (!list) return null;
      const tmp = document.createElement('template');
      tmp.innerHTML = String(markup);
      const olds = new Map(), was = [...list.children], fresh = [...tmp.content.children], nk = keyList(fresh);
      keyList(was).forEach((k, i) => { if (!olds.has(k)) olds.set(k, was[i]); });
      const next = fresh.map((nx, i) => {
        const k = nk[i], old = olds.get(k), src = nx.outerHTML;
        let el = nx;
        if (old) {
          olds.delete(k);
          if (srcs.get(old) === src || morph(old, nx)) el = old;
        }
        srcs.set(el, src);
        return el;
      });
      next.forEach((el, i) => { if (list.children[i] !== el) list.insertBefore(el, list.children[i] || null); });
      while (list.children.length > next.length) list.removeChild(list.lastElementChild);
      return list;
    }

    const api = { set, touch, spark, keys, patch, flashLimit: 8, format: fmt, tick };
    E.panel = api;
  }
  if (window.Elevate) start(); else document.addEventListener('DOMContentLoaded', start);
})(window, document);
