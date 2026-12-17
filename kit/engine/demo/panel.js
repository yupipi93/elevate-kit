// Demo: panel primitives with seeded fake data. A fake source "answers" every 2 s; the page writes
// plain text and attributes, as any tool would, and the engine layers motion and state on top.
(function () {
  'use strict';
  let seed = 20261216;
  const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const zones = ['eu-west', 'eu-north', 'us-east', 'ap-south'];
  const machines = Array.from({ length: 24 }, (_, i) => ({
    name: 'runner-' + String(i + 1).padStart(2, '0'),
    zone: zones[Math.floor(rand() * zones.length)],
    cost: 2 + rand() * 18,
    hist: Array.from({ length: 12 }, () => Math.round(20 + rand() * 60))
  }));
  const money = (v) => v.toFixed(2);
  const $ = (s) => document.querySelector(s);
  let paused = false, stateIx = 0, rpmHist = [], errHist = [];
  const STATES = [['calm', 'All sources answer.'], ['watch', 'Warning: costs in us-east are above the usual band.'], ['failing', 'Failing: the billing export has not answered twice.']];

  function rowHtml(m, total, top) {
    return '<td>' + m.name + '</td><td class="zone">' + m.zone + '</td>' +
      '<td data-el-num><span data-el-count="live" data-el-flash>' + money(m.cost) + '</span></td>' +
      '<td data-el-num data-el-bar="' + (m.cost / top).toFixed(3) + '">' + Math.round((m.cost / total) * 100) + '%</td>' +
      '<td><span data-el-spark="' + m.hist.join(',') + '" data-el-label="' + m.name + '"></span></td>';
  }
  function render() {
    const total = machines.reduce((a, m) => a + m.cost, 0), top = Math.max.apply(null, machines.map((m) => m.cost));
    const tb = $('#rows');
    tb.textContent = '';
    machines.forEach((m) => { const tr = document.createElement('tr'); tr.id = 'r-' + m.name; tr.setAttribute('data-el-reveal', ''); tr.innerHTML = rowHtml(m, total, top); tb.appendChild(tr); });
    $('#tbl').setAttribute('aria-busy', 'false');
    filter();
  }
  function update() {
    if (paused) return;
    machines.forEach((m) => {
      if (rand() < 0.35) { m.cost += rand() * 0.8; m.hist = m.hist.slice(1).concat(Math.round(20 + rand() * 60)); }
    });
    const total = machines.reduce((a, m) => a + m.cost, 0), top = Math.max.apply(null, machines.map((m) => m.cost));
    machines.forEach((m) => {
      const tr = document.getElementById('r-' + m.name);
      if (!tr) return;
      const c = tr.querySelector('[data-el-count]');
      if (c.getAttribute('data-el-value') !== money(m.cost)) c.textContent = money(m.cost);
      const bar = tr.querySelector('[data-el-bar]');
      bar.setAttribute('data-el-bar', (m.cost / top).toFixed(3));
      bar.lastChild.textContent = Math.round((m.cost / total) * 100) + '%';
      tr.querySelector('[data-el-spark]').setAttribute('data-el-spark', m.hist.join(','));
    });
    $('#total').textContent = money(total);
    const rpm = Math.round(900 + rand() * 300), err = Math.round(rand() * (stateIx === 2 ? 40 : 6));
    $('#k-rpm').textContent = String(rpm);
    $('#k-err').textContent = String(err);
    rpmHist = rpmHist.concat(rpm).slice(-16); errHist = errHist.concat(err).slice(-16);
    Elevate.panel.spark('#s-rpm', rpmHist);
    Elevate.panel.spark('#s-err', errHist);
    const used = total / 400;
    $('#k-bud').textContent = Math.round(used * 100) + '%';
    $('#b-bud').setAttribute('data-el-bar', used.toFixed(3));
    Elevate.panel.touch('#src');
  }
  function filter() {
    const q = $('#q').value.trim().toLowerCase();
    document.querySelectorAll('#rows tr').forEach((tr) => { tr.hidden = !!q && tr.textContent.toLowerCase().indexOf(q) < 0; });
  }
  function setState(i) {
    stateIx = i;
    Elevate.theme.hold(STATES[i][0]);
    $('#state-line').textContent = STATES[i][1];
  }

  Elevate.on('ready', () => {
    setState(0);
    $('#q').addEventListener('input', filter);
    $('#b-pause').addEventListener('click', (e) => { paused = !paused; e.currentTarget.setAttribute('aria-pressed', String(paused)); e.currentTarget.textContent = paused ? 'Start the source (p)' : 'Stop the source (p)'; });
    $('#b-state').addEventListener('click', () => setState((stateIx + 1) % STATES.length));
    $('#b-load').addEventListener('click', () => {
      const tb = $('#rows');
      $('#tbl').setAttribute('aria-busy', 'true');
      tb.innerHTML = '<tr class="el-skeleton"><td></td><td></td><td></td><td></td><td></td></tr>'.repeat(4);
      setTimeout(render, 900);
    });
    // The first answer lands after a short wait, as a fetch would.
    setTimeout(() => { render(); update(); setInterval(update, 2000); }, 700);
  });
})();
