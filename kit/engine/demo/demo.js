/* Small page helpers shared by the demos (pages carry no inline script under the strict CSP).
   - <button data-demo-replay> replays the intro; <button data-demo-burst> runs a field's burst.
   - <button data-demo-set="skin: bird" data-demo-target="#hero"> calls field.set({ skin: 'bird' }).
     Several pairs: data-demo-set="path: ring; skin: leaf". Buttons in one .row act as a radio group. */
(function () {
  'use strict';
  function parseSet(str) {
    const out = {};
    str.split(';').forEach((pair) => {
      const i = pair.indexOf(':');
      if (i < 0) return;
      const k = pair.slice(0, i).trim(), v = pair.slice(i + 1).trim();
      out[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) || v === '' ? v : +v;
    });
    return out;
  }
  document.addEventListener('click', (e) => {
    const replay = e.target.closest('[data-demo-replay]');
    if (replay) { window.scrollTo(0, 0); Elevate.intro.replay(); return; }
    const burst = e.target.closest('[data-demo-burst]');
    if (burst && Elevate.field) { const f = Elevate.field(burst.getAttribute('data-demo-target') || '[data-el-field]'); if (f) f.burst(); return; }
    const btn = e.target.closest('[data-demo-set]');
    if (!btn || !Elevate.field) return;
    const host = document.querySelector(btn.getAttribute('data-demo-target') || '[data-el-field]');
    const f = host && Elevate.field(host);
    if (!f) return;
    f.set(parseSet(btn.getAttribute('data-demo-set')));
    const group = btn.closest('.row');
    if (group) group.querySelectorAll('[data-demo-set]').forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
  });
})();
