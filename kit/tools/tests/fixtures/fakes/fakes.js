/* Four fakes. Each one looks alive to a naive metric and must fail its check. */
(function () {
  'use strict';
  // A canvas drawn once: it never answers anything.
  var canvas = document.querySelector('.field');
  var ctx = canvas.getContext('2d');
  canvas.width = innerWidth; canvas.height = innerHeight;
  ctx.fillStyle = '#16202a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#f2c46d';
  for (var i = 0; i < 40; i++) ctx.fillRect(i * 97 % canvas.width, i * 61 % canvas.height, 30, 30);

  // A DOM circle that follows the pointer, on top of that canvas.
  var follower = document.querySelector('.follower');
  addEventListener('pointermove', function (e) {
    follower.style.setProperty('transform', 'translate(' + e.clientX + 'px,' + e.clientY + 'px)');
  });

  // A carousel on a timer, unrelated to the scroll.
  var track = document.querySelector('.track'), slide = 0;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(function () {
      slide = (slide + 1) % 4;
      track.style.setProperty('transform', 'translateX(' + (-25 * slide) + '%)');
    }, 2000);
  }
})();
