(function () {
  var $ = function (id) { return document.getElementById(id); };
  var rows = $('rows');
  function order(by) {
    var trs = [].slice.call(rows.children);
    trs.sort(function (a, b) {
      if (by === 'dry') return parseInt(a.cells[1].textContent, 10) - parseInt(b.cells[1].textContent, 10);
      return a.cells[0].textContent.localeCompare(b.cells[0].textContent);
    });
    trs.forEach(function (tr) { rows.appendChild(tr); });
    $('sortlabel').textContent = by === 'dry' ? 'Sorted driest first' : 'Sorted by name';
  }
  $('sort').addEventListener('change', function () { order(this.value); });
  $('q').addEventListener('input', function () {
    var q = this.value.toLowerCase();
    [].forEach.call(rows.children, function (tr) { tr.hidden = q !== '' && tr.cells[0].textContent.toLowerCase().indexOf(q) < 0; });
    $('sortlabel').textContent = q ? 'Filtered: ' + q : 'All benches shown, no filter';
  });
  [].forEach.call(document.querySelectorAll('.chip'), function (chip) {
    chip.addEventListener('click', function () {
      [].forEach.call(document.querySelectorAll('.chip'), function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
    });
  });
  // the answer to pointing at a row is drawn in the chart, not on the row
  [].forEach.call(rows.children, function (tr) {
    tr.addEventListener('mouseenter', function () {
      var bar = document.querySelector('#chart .bar[data-bar="' + tr.getAttribute('data-i') + '"]');
      if (bar) bar.classList.add('lit');
    });
    tr.addEventListener('mouseleave', function () {
      [].forEach.call(document.querySelectorAll('#chart .bar'), function (b) { b.classList.remove('lit'); });
    });
  });
  $('go-stale').addEventListener('click', function () {
    $('stale-banner').hidden = false;
    document.body.classList.add('stale');
  });
  // ?fixture=empty|loading|error: the states a --state URL declares; stale is reached by a click
  var fx = new URLSearchParams(location.search).get('fixture');
  if (fx === 'empty') { rows.innerHTML = ''; $('sortlabel').textContent = 'No benches are set up yet. Add one from the bench list.'; }
  if (fx === 'loading') { document.querySelector('table').hidden = true; $('chart').classList.add('wait'); $('sortlabel').textContent = 'Reading the benches'; }
  if (fx === 'error') { $('stale-banner').textContent = 'The benches could not be read. Retry in a minute.'; $('stale-banner').hidden = false; $('stale-banner').classList.add('error'); rows.innerHTML = ''; }
  window.__loaded = (window.__loaded || 0) + 1;
  window.addEventListener('hashchange', function () { $('hashout').textContent = 'Account ' + location.hash.slice(1); });
  var ready = document.createElement('span');
  ready.id = 'ready';
  document.body.appendChild(ready);
})();
