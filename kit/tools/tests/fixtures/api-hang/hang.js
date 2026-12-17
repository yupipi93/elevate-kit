(function () {
  // the data comes from the back end at api/pumps; the test server answers it, or never does
  fetch('api/pumps').then(function (r) { return r.json(); }).then(function (rows) {
    document.getElementById('status').textContent = rows.length + ' pumps running';
    var ul = document.getElementById('pumps');
    rows.forEach(function (name) { var li = document.createElement('li'); li.textContent = name; ul.appendChild(li); });
  }, function () { document.getElementById('status').textContent = 'The pumps could not be read'; });
})();
