(function () {
  'use strict';
  var c = document.querySelector('.bg'), ctx = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  function frame(t) {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#2f6b4f';
    for (var i = 0; i < 12; i++) {
      var a = t / 900 + i * 0.52;
      ctx.beginPath();
      ctx.arc(c.width / 2 + Math.cos(a) * 300, c.height / 2 + Math.sin(a) * 200, 24, 0, 6.2832);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
