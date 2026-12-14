// The same layers and moves as gpu-memory-bad, each drawn once into a canvas of small fixed pixel
// size: a canvas is composited as one texture of that size, whatever its transform or scale.
(function () {
  function canvas(host, w, h, paint) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    host.appendChild(c);
  }
  var greens = { s1: 'rgba(79, 138, 75, .5)', s2: 'rgba(40, 90, 50, .5)', s3: 'rgba(11, 40, 26, .5)',
                s4: 'rgba(60, 110, 60, .4)', s5: 'rgba(30, 70, 40, .4)', s6: 'rgba(90, 150, 80, .3)',
                s7: 'rgba(20, 60, 30, .35)' };
  Array.prototype.forEach.call(document.querySelectorAll('.strip'), function (el) {
    var tone = greens[el.className.split(' ')[1]];
    canvas(el, 512, 512, function (x, w, h) {
      x.fillStyle = tone;
      for (var y = 0; y < h; y += 48) x.fillRect(0, y, w, 20);
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.leaf'), function (el) {
    canvas(el, 512, 512, function (x, w, h) {
      var g = x.createRadialGradient(w * 0.3, h * 0.3, 0, w * 0.3, h * 0.3, w);
      g.addColorStop(0, '#2E5A34'); g.addColorStop(1, '#0B1A14');
      x.fillStyle = g;
      x.beginPath(); x.ellipse(w / 2, h / 2, w / 2, h / 4, Math.PI / 4, 0, Math.PI * 2); x.fill();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.sun'), function (el) {
    canvas(el, 512, 512, function (x, w, h) {
      var g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255, 240, 186, .9)'); g.addColorStop(0.6, 'rgba(255, 240, 186, .2)');
      g.addColorStop(1, 'rgba(255, 240, 186, 0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  });

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var movers = Array.prototype.slice.call(document.querySelectorAll('[data-speed], [data-scale]'));
  function frame() {
    var p = Math.min(1, window.scrollY / (window.innerHeight * 3));
    movers.forEach(function (el) {
      var k = parseFloat(el.getAttribute('data-speed') || '0');
      el.style.transform = el.hasAttribute('data-scale') ?
        'scale(' + (3 - 2.7 * p).toFixed(3) + ')' : 'translateY(' + (-p * k * 150).toFixed(2) + 'vh)';
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
