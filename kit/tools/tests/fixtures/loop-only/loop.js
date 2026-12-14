/* A loop with no opening: every 3.5 s a wide band flashes across the canvas for 0.35 s, for ever.
   Nothing arrives and nothing settles. Five screenshots over 1.5 s (the old idle reference) catch
   the flash about half the time, a 3 s film of the opening always does: that under-sampled idle
   reference is how a loop used to pass for an opening (audit round 2, R7). */
(function () {
  'use strict';
  var canvas = document.querySelector('.loop');
  var ctx = canvas.getContext('2d');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size() { canvas.width = innerWidth; canvas.height = innerHeight; }
  function draw(t) {
    var phase = (t / 1000) % 3.5;
    ctx.fillStyle = '#10161d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (phase < 0.35) {
      ctx.fillStyle = '#2f6f8f';
      ctx.fillRect(0, canvas.height * 0.25, canvas.width, canvas.height * 0.5);
    }
  }
  function frame(t) { draw(t); requestAnimationFrame(frame); }
  size();
  addEventListener('resize', size);
  if (still) draw(1000); else requestAnimationFrame(frame);
})();
