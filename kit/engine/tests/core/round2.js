// Records what an onProgress callback sees: the scene's --p written for the same frame, or a stale one.
window.__lag = 0;
Elevate.scenes.onProgress('#fl', function (p, s) {
  var v = parseFloat(s.el.style.getPropertyValue('--p'));
  if (s.mode === 'pin') window.__lag = Math.max(window.__lag, Math.abs(v - Math.round(p * 1e4) / 1e4));
  window.__calls = (window.__calls || 0) + 1;
});
