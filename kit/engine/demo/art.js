/* The JS forms of Elevate.art: one drawing painted on a canvas, one inline SVG grown by hand. */
Elevate.on('ready', () => {
  const art = Elevate.art;
  const cv = document.getElementById('canvas-tree');
  art.draw(cv.getContext('2d'), art.tree({ x: 300, y: 580, length: 130, seed: 11, color: 'ink', leafColor: 'accent' }), { grow: 1 });

  const host = document.getElementById('js-tree');
  const svg = art.svg(art.tree({ x: 200, y: 392, length: 92, seed: 21, color: 'ink', leafColor: 'accent' }), { width: 400, height: 400, into: host, grow: 0 });
  // Grow it once, over 2.5 s, when it first comes into view (at once with reduced motion).
  const stop = Elevate.media.watch(host, (visible) => {
    if (!visible) return;
    stop();
    if (Elevate.env.reduced) { art.grow(svg, 1); return; }
    let g = 0;
    const off = Elevate.onFrame((t, dt) => { g = Math.min(1, g + dt / 2.5); art.grow(svg, g); if (g >= 1) off(); });
  });
});
