/* Starter site: placeholder art for the horizontal walk. Each [data-art] holder gets a small
   procedural tree that grows as its panel crosses the screen (the panel's --pp, 0..1).
   Replace the trees with the subject's own art or a photo, or delete this file and its <script>. */
document.addEventListener('DOMContentLoaded', () => {
  const E = window.Elevate;
  if (!E || !E.art) return;
  const art = E.art;
  const walk = document.getElementById('walk');

  const items = Array.from(document.querySelectorAll('[data-art]')).map((host) => ({
    panel: host.closest('.el-panel'),
    svg: art.svg(art.tree({ x: 200, y: 396, length: 96, seed: +host.getAttribute('data-art'), color: 'ink', leafColor: 'accent' }),
      { width: 400, height: 400, into: host, grow: 0 }),
    g: -1
  }));

  // Fully grown when nothing moves sideways: reduced motion, the phone swipe strip, the stack.
  function isStill() {
    const scene = walk && E.scenes.get(walk);
    return E.env.reduced || !scene || scene.mode !== 'hpin';
  }

  function grow() {
    const still = isStill();
    items.forEach((it) => {
      const pp = parseFloat(it.panel.style.getPropertyValue('--pp')) || 0;
      const g = still ? 1 : Math.min(1, Math.max(0, (pp - 0.08) * 1.9));
      if (Math.abs(g - it.g) > 0.002) { it.g = g; art.grow(it.svg, g); }
    });
  }

  if (walk) E.scenes.onProgress(walk, grow);
  E.on('resize', grow);
  E.on('reduced', grow);
  grow();
});
