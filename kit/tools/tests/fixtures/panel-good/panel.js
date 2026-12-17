(function () {
  var fx = new URLSearchParams(location.search).get('fixture') || 'full';
  var n = fx === 'empty' ? 0 : 60;
  var $ = function (id) { return document.getElementById(id); };
  var status = $('status');
  $('theme').addEventListener('click', function () { document.documentElement.classList.toggle('dark'); });
  if (fx === 'loading') { $('loading').hidden = false; status.hidden = false; status.textContent = 'Reading'; return; }
  if (fx === 'error') { $('error').hidden = false; return; }
  if (fx === 'stale') $('stale').hidden = false;
  if (!n) { $('empty').hidden = false; return; }
  var rows = $('rows');
  for (var i = 0; i < n; i++) {
    var tr = document.createElement('tr');
    var cells = ['machine-' + String(i).padStart(4, '0'), 'europe-west' + (i % 9), (i * 7 % 900) + '.' + String(i % 100).padStart(2, '0'), 'ok'];
    cells.forEach(function (v, k) { var td = document.createElement('td'); td.textContent = v; if (k === 2) td.className = 'num'; tr.appendChild(td); });
    rows.appendChild(tr);
  }
  status.hidden = false;
  status.textContent = fx === 'stale' ? 'Stale' : 'Live';
})();
