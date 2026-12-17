(function () {
  // ?fixture=dead: the knob takes no drag; cut: a readout runs off the right edge (aria-hidden, as a
  // visual copy of a live region); overprint: a chip sits on the waiting sentence
  var fx = new URLSearchParams(location.search).get('fixture') || 'typical';
  var $ = function (id) { return document.getElementById(id); };
  var track = $('track'), knob = $('knob'), fill = $('fill'), val = $('val');
  function set(v) {
    v = Math.max(0, Math.min(100, Math.round(v)));
    knob.style.setProperty('left', v + '%');
    fill.style.setProperty('width', v + '%');
    knob.setAttribute('aria-valuenow', String(v));
    val.textContent = 'Water at ' + v + ' %';
  }
  if (fx !== 'dead') {
    var held = false;
    knob.addEventListener('pointerdown', function (e) { held = true; knob.setPointerCapture(e.pointerId); });
    knob.addEventListener('pointermove', function (e) {
      if (!held) return;
      var r = track.getBoundingClientRect();
      set((e.clientX - r.left) / r.width * 100);
    });
    knob.addEventListener('pointerup', function () { held = false; });
  }
  var hour = 1;
  // at the start of the record the button says so and greys out; a second press has nothing to change
  $('back').addEventListener('click', function () {
    hour = Math.max(0, hour - 1);
    $('hour').textContent = 'Hour ' + hour;
    if (!hour) { $('back').textContent = 'At the start'; $('back').classList.add('at-end'); }
  });
  $('read').textContent = fx === 'cut' ? 'Driest bench 7 at 41 % since 11:30, under its line for 2 h 50 min' : 'Now';
  if (fx === 'cut') $('pill').hidden = false;
  if (fx === 'overprint') { $('wait').textContent = 'Waiting for the first readings'; $('chip').hidden = false; }
  // an idle timer far away: a virtual clock left running jumps to it
  setTimeout(function () { document.title = 'Bench water line (an hour later)'; }, 3600000);
  var ready = document.createElement('span');
  ready.id = 'ready';
  document.body.appendChild(ready);
})();
