/* the fix: the blurred copy keeps one filter and only its opacity follows the scroll */
(function () {
  var sun = document.querySelector('.churn');
  if (!sun) return;
  function frame() {
    sun.style.setProperty('--o', Math.min(1, window.scrollY / 2000).toFixed(2));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
