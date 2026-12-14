/* the fault: a filter value written on every scroll frame */
(function () {
  var sun = document.querySelector('.churn');
  if (!sun) return;
  function frame() {
    sun.style.setProperty('--b', (window.scrollY / 40).toFixed(1) + 'px');
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
