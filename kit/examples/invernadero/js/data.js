/* Invernadero: the seeded, invented data of Selva's glasshouse (Arch 14). No back end and no
   request: one generator, one seed, so every load and every film shows the same afternoon.
   Every bench, plant, reading and person here is invented for the example.

   Time is in minutes from Monday 14 December 2026, 00:00, UK time (UTC in December). A reading
   arrives every 10 minutes for each bench; the page keeps the last 48 hours. The demo clock runs
   60 times faster than real time (one reading every 10 real seconds), with a pause.

   Fixtures (?state=): full (default: a busy afternoon, one bench dry), calm, empty, failing
   (the gateway silent), stale (one relay silent), frost (a heater off at night), loading. */
(function (root) {
  'use strict';

  var STEP = 10, WINDOW = 48 * 60, N = WINDOW / STEP;
  var DAY = 1440;
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // ------------------------------------------------------------------ seeded random
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Noise that depends only on (time, bench, channel), so a live step and a rebuilt history agree.
  function hash(a, b, c) {
    var h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // ------------------------------------------------------------------ the twelve benches
  // thr: the "water at" line (soil moisture, %); rate: drying in % an hour in average light;
  // dose: % a watering adds; timers: minutes of the day the timer may water (sensor-gated).
  var FAMILIES = {
    lemon:     { name: 'Meyer lemons',    short: 'Lemons',      thr: 30, rate: 1.25, dose: 30, timers: [420],      kind: 'oval',   n: 9,  len: 0.30, br: 0.42, green: '#3E7A3A', extra: 'fruit' },
    kentia:    { name: 'Kentia palms',    short: 'Kentias',     thr: 35, rate: 0.95, dose: 28, timers: [420],      kind: 'frond',  n: 6,  len: 0.48, br: 0.10, green: '#4E8A47' },
    pothos:    { name: "Pothos 'Marble Queen'", short: 'Pothos', thr: 25, rate: 1.05, dose: 26, timers: [420],    kind: 'heart',  n: 10, len: 0.24, br: 0.56, green: '#5B9650', extra: 'marble' },
    cuttings:  { name: 'Cuttings, propagation tray', short: 'Cuttings', thr: 55, rate: 1.9, dose: 24, timers: [420, 1020], kind: 'sprout', n: 18, len: 0.13, br: 0.5, green: '#77A955' },
    fern:      { name: 'Boston ferns',    short: 'Ferns',       thr: 50, rate: 1.75, dose: 28, timers: [420, 1020], kind: 'frond', n: 9, len: 0.40, br: 0.07, green: '#5A983E' },
    zz:        { name: 'ZZ plants',       short: 'ZZ',   thr: 12, rate: 0.3, dose: 30, timers: [],         kind: 'pinnate', n: 6, len: 0.40, br: 0.36, green: '#2E6838' },
    calathea:  { name: 'Calathea orbifolia', short: 'Calatheas', thr: 45, rate: 1.7, dose: 30, timers: [420, 1020], kind: 'round', n: 7, len: 0.30, br: 0.78, green: '#3D6E4A', extra: 'stripe' },
    anthurium: { name: 'Anthuriums',      short: 'Anthuriums',  thr: 40, rate: 1.25, dose: 26, timers: [420, 1020], kind: 'heart', n: 7, len: 0.30, br: 0.58, green: '#2F5F3B', extra: 'spathe' },
    monstera:  { name: 'Monsteras',       short: 'Monsteras',   thr: 30, rate: 1.0, dose: 30, timers: [420],      kind: 'heart',  n: 5,  len: 0.42, br: 0.80, green: '#2F6A3D' },
    fiddle:    { name: 'Fiddle-leaf figs', short: 'Figs', thr: 30, rate: 0.9, dose: 28, timers: [420],     kind: 'oval',   n: 7,  len: 0.36, br: 0.55, green: '#3B6F37' },
    lily:      { name: 'Peace lilies',    short: 'Lilies', thr: 40, rate: 1.45, dose: 28, timers: [420, 1020], kind: 'oval', n: 8, len: 0.36, br: 0.40, green: '#2E6843', extra: 'lily' },
    snake:     { name: 'Snake plants',    short: 'Snake plant', thr: 10, rate: 0.25, dose: 26, timers: [],         kind: 'strap',  n: 7,  len: 0.30, br: 0.16, green: '#4A7A45', extra: 'edge' }
  };
  // Two rows of six, numbered from the door (column 0) to the back wall (column 5).
  var LAYOUT = [
    ['lemon', 0, 0], ['kentia', 0, 1], ['pothos', 0, 2], ['cuttings', 0, 3], ['fern', 0, 4], ['zz', 0, 5],
    ['calathea', 1, 0], ['anthurium', 1, 1], ['monstera', 1, 2], ['fiddle', 1, 3], ['lily', 1, 4], ['snake', 1, 5]
  ];
  var GATE = 22;                                  // a timer waters only when the soil is under line + 22
  var LAMPS = { 0: true, 3: true, 9: true };       // grow lamps on benches 1, 4 and 10
  var LAMP_ON = 930, LAMP_OFF = 1290;              // 15:30 to 21:30

  // ------------------------------------------------------------------ the weather of the arch
  var SUNRISE = 500, SUNSET = 950;                 // 08:20 to 15:50, mid December in Manchester
  var CLOUD = [0.55, 0.82, 0.46, 0.7];             // Mon, Tue, Wed, Thu: share of the clear-sky light
  function sun(t) {
    var m = ((t % DAY) + DAY) % DAY;
    if (m <= SUNRISE || m >= SUNSET) return 0;
    return Math.sin(Math.PI * (m - SUNRISE) / (SUNSET - SUNRISE));
  }
  function cloud(t) { return CLOUD[clamp(Math.floor(t / DAY), 0, CLOUD.length - 1)]; }
  function isNight(t) { return sun(t) === 0; }

  function lightAt(t, b, noisy) {
    var pos = (1 - 0.115 * b.col) * (b.row === 0 ? 1 : 0.9);
    var v = 7.4 * sun(t) * cloud(t) * pos;
    if (noisy && v > 0) v *= 0.88 + 0.24 * hash(t, b.ix, 1);
    var lamp = LAMPS[b.ix] && ((t % DAY) >= LAMP_ON && (t % DAY) < LAMP_OFF) ? 1.1 : 0;
    return Math.max(v, lamp);
  }
  // Heated to 12.5 degrees at night; the door end loses heat to the street; the sun adds a few
  // degrees in the day. A heater fault (frost fixture) lets the door end fall toward the street.
  var CHILL = [3.0, 1.7, 0.8, 0.3, 0, 0];
  function tempAt(t, b, st, noisy) {
    var night = isNight(t);
    var v = 12.6 - CHILL[b.col] * (night ? 1 : 0.45) + 5.6 * sun(t) * cloud(t) * (1 - 0.06 * b.col);
    if (night) {
      var m = ((t % DAY) + DAY) % DAY, since = m >= SUNSET ? m - SUNSET : m + DAY - SUNSET, len = DAY - (SUNSET - SUNRISE);
      v -= (1.1 + 0.45 * (CHILL[b.col] > 1 ? 1 : 0)) * Math.sin(Math.PI * Math.min(1, since / (len * 1.3)));
    }
    if (st.heaterOff != null && t > st.heaterOff && b.col <= 2) {
      var k = 1 - Math.exp(-(t - st.heaterOff) / 70);
      v -= k * [8.6, 6.3, 3.4][b.col] * (b.row === 1 ? 1.06 : 0.97);
    }
    if (noisy) v += (hash(t, b.ix, 2) - 0.5) * 0.5;
    return v;
  }
  function dryStep(t, b, st, noisy) {
    var L = lightAt(t, b, false), T = tempAt(t, b, st, false);
    var f = 0.42 + 0.55 * Math.min(L, 6) / 4.5 + 0.035 * (T - 12);
    if (noisy) f *= 0.9 + 0.2 * hash(t, b.ix, 3);
    return b.rate * Math.max(0.15, f) * STEP / 60;
  }

  // ------------------------------------------------------------------ build a fixture
  function make(stateName) {
    var state = stateName || 'full';
    var now = 2 * DAY + 14 * 60 + 20;            // Wed 16 Dec, 14:20
    if (state === 'frost') now = 2 * DAY + 3 * 60 + 10;  // Wed 16 Dec, 03:10
    var st = {
      state: state, now: now, step: STEP, window: WINDOW,
      heaterOff: state === 'frost' ? 2 * DAY + 100 : null,     // heater 2, door end, off since 01:40
      valveFault: state === 'full' ? { bench: 6, since: 2 * DAY + 400 } : null,  // bench 7, from 06:40
      gateway: { ok: state !== 'failing', lastSeen: state === 'failing' ? now - 30 : now },
      relay2: { ok: state !== 'stale', lastSeen: state === 'stale' ? now - 40 : now },
      benches: [], waterings: [], skipped: [], acks: {}
    };
    if (state === 'empty') { st.benches = []; return st; }

    var r = rng(20261216);
    var start = now - WINDOW - DAY;              // a day of warm-up before the window
    LAYOUT.forEach(function (row, ix) {
      var fam = FAMILIES[row[0]];
      st.benches.push({
        ix: ix, id: 'B' + String(ix + 1).padStart(2, '0'), no: ix + 1, fam: row[0],
        name: fam.short, long: fam.name, row: row[1], col: row[2],
        thr: fam.thr, rate: fam.rate * (0.92 + 0.16 * r()), dose: fam.dose, timers: fam.timers.slice(),
        relay: ix >= 8 ? 2 : 1, lamps: !!LAMPS[ix],
        m: clamp(fam.thr + 18 + r() * 22, 0, 90),
        t: [], moist: [], temp: [], light: [], lastSeen: now
      });
    });
    // Two waterings by hand on Tuesday, so the log is not all timers.
    var hand = [{ ix: 3, t: DAY + 11 * 60 + 30, who: 'Inés' }, { ix: 9, t: DAY + 15 * 60 + 50, who: 'Tom' }];

    for (var t = start; t <= now; t += STEP) {
      st.benches.forEach(function (b) { advance(st, b, t, hand); });
    }
    st.benches.forEach(function (b) { trim(b, now); });

    // Fixture shaping: the story each one must tell, on top of the simulation.
    if (state === 'full') force(st, 6, 41);      // bench 7 under its 45 % line
    if (state === 'calm' || state === 'frost') st.benches.forEach(function (b) {
      if (last(b).moist < b.thr + 7) force(st, b.ix, b.thr + 9 + (b.ix % 3) * 2);
    });
    if (state === 'full') st.benches.forEach(function (b) {
      if (b.ix !== 6 && last(b).moist < b.thr + 5) force(st, b.ix, b.thr + 7 + (b.ix % 4) * 2);
    });
    if (state === 'stale') st.benches.forEach(function (b) {
      if (last(b).moist < b.thr + 5) force(st, b.ix, b.thr + 8);
      if (b.relay === 2) cut(b, st.relay2.lastSeen);
    });
    if (state === 'failing') st.benches.forEach(function (b) { cut(b, st.gateway.lastSeen); });
    return st;
  }

  function advance(st, b, t, hand) {
    var tod = ((t % DAY) + DAY) % DAY;
    // Timer waterings, gated by the soil sensor: the valve opens only when the soil is drier than
    // GATE points above the line. A valve fault (full fixture) keeps it shut and is logged.
    if (b.timers.indexOf(tod) >= 0 && b.m < b.thr + GATE) {
      if (st.valveFault && st.valveFault.bench === b.ix && t >= st.valveFault.since) {
        st.skipped.push({ t: t, ix: b.ix, why: 'valve did not open' });
      } else water(st, b, t, 'timer', null);
    }
    if (hand) hand.forEach(function (h) { if (h.ix === b.ix && h.t === t) water(st, b, t, 'hand', h.who); });
    b.m = clamp(b.m - dryStep(t, b, st, true), 2, 96);
    b.t.push(t);
    b.moist.push(Math.round(b.m * 10) / 10);
    b.temp.push(Math.round(tempAt(t, b, st, true) * 10) / 10);
    b.light.push(Math.round(lightAt(t, b, true) * 100) / 100);
    b.lastSeen = t;
  }
  function water(st, b, t, by, who) {
    var before = b.m;
    b.m = clamp(b.m + b.dose * (0.9 + 0.2 * hash(t, b.ix, 4)), 0, 88);
    st.waterings.push({ t: t, ix: b.ix, by: by, who: who, litres: Math.round((b.m - before) * 0.045 * 10) / 10 });
  }
  function trim(b, now) {
    var from = now - WINDOW;
    while (b.t.length && b.t[0] < from) { b.t.shift(); b.moist.shift(); b.temp.shift(); b.light.shift(); }
  }
  function cut(b, at) {
    while (b.t.length && b.t[b.t.length - 1] > at) { b.t.pop(); b.moist.pop(); b.temp.pop(); b.light.pop(); }
    b.lastSeen = b.t.length ? b.t[b.t.length - 1] : null;
    b.m = b.moist.length ? b.moist[b.moist.length - 1] : b.m;
  }
  // Shift the readings since the bench's last watering so that its last reading is `target`:
  // the curve keeps its shape, only its level moves.
  function force(st, ix, target) {
    var b = st.benches[ix], w = st.waterings.filter(function (x) { return x.ix === ix; }).pop();
    var from = w ? w.t : b.t[0], d = target - b.moist[b.moist.length - 1];
    for (var i = 0; i < b.t.length; i++) if (b.t[i] >= from) b.moist[i] = Math.round(clamp(b.moist[i] + d, 2, 96) * 10) / 10;
    b.m = b.moist[b.moist.length - 1];
  }
  function last(b) { var i = b.t.length - 1; return { t: b.t[i], moist: b.moist[i], temp: b.temp[i], light: b.light[i] }; }

  // ------------------------------------------------------------------ live: one packet
  // Advance the clock by one reading. Benches behind a silent gateway or relay get nothing.
  function step(st) {
    if (st.state === 'empty' || st.state === 'loading') { st.now += STEP; return []; }
    st.now += STEP;
    var got = [];
    st.benches.forEach(function (b) {
      if (!st.gateway.ok || (b.relay === 2 && !st.relay2.ok)) return;
      advance(st, b, st.now, null);
      trim(b, st.now);
      got.push(b.ix);
    });
    if (st.gateway.ok) st.gateway.lastSeen = st.now;
    if (st.relay2.ok) st.relay2.lastSeen = st.now;
    var from = st.now - WINDOW;
    st.waterings = st.waterings.filter(function (w) { return w.t >= from - DAY; });
    return got;
  }

  // The operator waters a bench by hand: the reading jumps now. Returns the event, for undo.
  function waterNow(st, ix, who) {
    var b = st.benches[ix];
    if (!b || !b.t.length) return null;
    var before = b.m;
    water(st, b, st.now, 'hand', who || 'you');
    var ev = st.waterings[st.waterings.length - 1];
    ev.before = before;
    b.moist[b.moist.length - 1] = Math.round(b.m * 10) / 10;
    return ev;
  }
  function undoWater(st, ev) {
    var b = st.benches[ev.ix], i = st.waterings.indexOf(ev);
    if (i >= 0) st.waterings.splice(i, 1);
    var d = b.m - ev.before;
    for (var k = 0; k < b.t.length; k++) if (b.t[k] >= ev.t) b.moist[k] = Math.round(clamp(b.moist[k] - d, 2, 96) * 10) / 10;
    b.m = b.moist[b.moist.length - 1];
  }

  // ------------------------------------------------------------------ what the page asks
  function at(b, t) {
    // The reading at time t (the last one at or before t), or null when the bench had none.
    if (!b.t.length || t < b.t[0]) return null;
    var i = Math.min(b.t.length - 1, Math.floor((t - b.t[0]) / STEP));
    while (i > 0 && b.t[i] > t) i--;
    return { t: b.t[i], moist: b.moist[i], temp: b.temp[i], light: b.light[i], i: i };
  }
  function silentFor(st, b) { return b.lastSeen == null ? Infinity : st.now - b.lastSeen; }
  function isStale(st, b) { return silentFor(st, b) >= 2 * STEP; }   // two missed packets

  // Minutes until the soil reaches the line if nothing waters it (no timers), from the model's
  // own drying with the coming light and warmth. Negative: minutes since it went under.
  function untilDry(st, b) {
    var cur = at(b, st.now) || at(b, b.lastSeen);
    if (!cur) return null;
    if (cur.moist < b.thr) {
      for (var i = cur.i; i > 0; i--) if (b.moist[i - 1] >= b.thr) return -(st.now - b.t[i]);
      return -(st.now - b.t[0]);
    }
    var m = cur.moist;
    for (var t = cur.t + STEP, k = 0; k < 6 * 24 * 3; t += STEP, k++) {
      m -= dryStep(t, b, st, false);
      if (m < b.thr) return t - st.now;
    }
    return Infinity;
  }
  function nextTimer(st, b) {
    if (!b.timers.length) return null;
    for (var t = st.now + 1; t < st.now + 2 * DAY; t++) if (b.timers.indexOf(((t % DAY) + DAY) % DAY) >= 0) return t;
    return null;
  }
  // The coldest point of the coming night (until 09:00), per bench, from the same model.
  function tonight(st, b) {
    var end = Math.floor((st.now - 9 * 60) / DAY) * DAY + DAY + 9 * 60;
    var best = { temp: Infinity, t: null };
    for (var t = st.now; t <= end; t += STEP) {
      var v = tempAt(t, b, st, false);
      if (v < best.temp) best = { temp: Math.round(v * 10) / 10, t: t };
    }
    return best;
  }
  function slope(b, mins) {
    // Change of air temperature over the last `mins` minutes, in degrees an hour.
    var n = b.temp.length, k = Math.min(n - 1, Math.round(mins / STEP));
    if (k < 1) return 0;
    return (b.temp[n - 1] - b.temp[n - 1 - k]) / (k * STEP / 60);
  }

  // ------------------------------------------------------------------ formatting (one module)
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  function hhmm(t) { var m = ((t % DAY) + DAY) % DAY; return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }
  function dayName(t) { return DAYS[clamp(Math.floor(t / DAY), 0, 6)]; }
  function when(t, now) {
    // "14:20" today, "yesterday 17:00", "Mon 07:00" before that, "tomorrow 05:00".
    var d = Math.floor(t / DAY) - Math.floor(now / DAY);
    if (d === 0) return hhmm(t);
    if (d === -1) return 'yesterday ' + hhmm(t);
    if (d === 1) return 'tomorrow ' + hhmm(t);
    return dayName(t) + ' ' + hhmm(t);
  }
  function stamp(t) { return dayName(t) + ' ' + (14 + Math.floor(t / DAY)) + ' Dec, ' + hhmm(t); }
  function dur(min) {
    min = Math.abs(Math.round(min));
    if (min < 1) return '<1 min';
    if (min < 60) return min + ' min';
    if (min < 48 * 60) { var h = Math.floor(min / 60), m = min % 60; return h + ' h' + (m ? ' ' + m + ' min' : ''); }
    return Math.floor(min / DAY) + ' d ' + Math.floor((min % DAY) / 60) + ' h';
  }
  function pct(v) { return v == null ? 'no data' : Math.round(v) + ' %'; }
  function deg(v) { return v == null ? 'no data' : v.toFixed(1) + ' °C'; }
  function klx(v) { return v == null ? 'no data' : v < 0.05 ? 'dark' : v.toFixed(1) + ' klx'; }

  root.InvData = {
    STEP: STEP, WINDOW: WINDOW, DAY: DAY, GATE: GATE, FAMILIES: FAMILIES, LAMP_ON: LAMP_ON, LAMP_OFF: LAMP_OFF,
    make: make, step: step, at: at, untilDry: untilDry, nextTimer: nextTimer, tonight: tonight,
    waterNow: waterNow, undoWater: undoWater, silentFor: silentFor, isStale: isStale, slope: slope,
    sun: sun, cloud: cloud, isNight: isNight,
    fmt: { hhmm: hhmm, when: when, stamp: stamp, dur: dur, pct: pct, deg: deg, klx: klx, dayName: dayName }
  };
})(window);
