// Moves every layer with the scroll: transforms only, and the sun's scale goes from 3 to .3.
(function () {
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
