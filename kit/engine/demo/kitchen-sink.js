/* Orchard: draws every tree with Elevate.art and grows it with the story.
   The hero tree grows once at load; strip trees grow as their panel crosses the screen (--pp);
   the tree before the sun grows one stage per season. */
Elevate.on('ready', () => {
  const E = window.Elevate, art = E.art;
  if (!art) return;

  // A full tree: a heavy trunk, a canopy of soft blobs behind a dense crown of leaves.
  function fullTree(seed, big) {
    const r = art.rng(seed * 13 + 1);
    const crown = [];
    for (let i = 0; i < 6; i++) {
      crown.push({
        d: art.blob({ x: 200 + r.range(-70, 70), y: 136 + r.range(-36, 36), r: r.range(64, 96), seed: seed * 7 + i, wobble: 0.22 }),
        fill: 'accent', alpha: 0.16 + i * 0.025, t0: 0.42 + i * 0.05, t1: 0.82 + i * 0.03, ox: 200, oy: 190
      });
    }
    return crown.concat(art.tree({
      x: 200, y: 398, length: big ? 104 : 98, depth: 8, spread: 0.52, shrink: 0.79,
      thickness: big ? 24 : 20, leafSize: big ? 24 : 21, seed, color: 'ink', leafColor: 'accent'
    }));
  }
  const draw = (host, g) => art.svg(fullTree(+host.getAttribute('data-tree'), host.getAttribute('data-tree-kind') === 'hero'),
    { width: 400, height: 400, into: host, grow: g, preserveAspectRatio: 'xMidYMax meet' });

  // Hero: grows once over 2.6 s with the opening.
  const heroHost = document.querySelector('[data-tree-kind="hero"]');
  if (heroHost) {
    const svg = draw(heroHost, E.env.reduced ? 1 : 0);
    if (!E.env.reduced) {
      let g = 0;
      const off = E.onFrame((t, dt) => { g = Math.min(1, g + dt / 2.6); art.grow(svg, E.util.ease.out3(g)); if (g >= 1) off(); });
    }
  }

  // Strip: each tree follows its own panel.
  const walk = E.scenes.get('#walk');
  const trees = Array.from(document.querySelectorAll('.ks-art[data-tree]')).map((host) => ({ panel: host.closest('.el-panel'), svg: draw(host, 0), g: -1 }));
  function growWalk() {
    const still = E.env.reduced || !walk || walk.mode !== 'hpin';
    trees.forEach((t) => {
      const pp = parseFloat(t.panel.style.getPropertyValue('--pp')) || 0;
      const g = still ? 1 : Math.min(1, Math.max(0, (pp - 0.06) * 2.1));
      if (Math.abs(g - t.g) > 0.002) { t.g = g; art.grow(t.svg, g); }
    });
  }
  E.scenes.onProgress('#walk', growWalk);

  // Seasons: seed, sapling, tree, one stage per step, before the sun floods.
  const sunHost = document.querySelector('[data-tree-kind="sun"]');
  const seasons = E.scenes.get('#seasons');
  let sunSvg = null, sunG = -1;
  function growSun(p) {
    const pinned = seasons && (seasons.mode === 'pin' || seasons.mode === 'hpin');
    const g = E.env.reduced || !pinned ? 1 : Math.min(1, 0.12 + (p / 0.62) * 0.88);
    if (Math.abs(g - sunG) > 0.002) { sunG = g; art.grow(sunSvg, g); }
  }
  if (sunHost) {
    sunSvg = draw(sunHost, 0.12);
    E.scenes.onProgress('#seasons', growSun);
  }

  E.on('resize', () => { growWalk(); if (sunSvg && seasons) growSun(seasons.p); });
  growWalk();
});
