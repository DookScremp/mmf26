/* Sup' Planner: the app.
 *
 * In order:  reading a festival file  ·  extras (ants, lasers, long blink, map card)  ·  the planner
 *            (saved data, install, clock, filters, drawing, sharing, taps)  ·  loading the chosen festival
 *
 * Set times and colours are in the festival's .json file, not here.
 */
(function () {
  'use strict';

  /* Turns a festival file (e.g. mmf26.json) into the lists the app uses. */
  function buildFestival(f) {
    var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function fail(msg) {
      throw new Error(msg);
    }
    if (!f || !f.name || !Array.isArray(f.days) || !f.days.length || !Array.isArray(f.sets))
      fail('needs "name", "days" and "sets"');
    var slug = function (t) {
      return t.toLowerCase().replace(/[^a-z0-9]+/g, '');
    };
    var tba = !f.sets.length && Array.isArray(f.lineup) && f.lineup.length > 0; // times not out yet
    var offset = f.utcOffset || '+11:00';
    var days = f.days.map(function (d) {
      var t = new Date(d.date + 'T12:00:00Z');
      if (!d.id || isNaN(t)) fail('each day needs an "id" and a "date" like 2027-03-06');
      var name = DOW[t.getUTCDay()],
        short = t.getUTCDate() + ' ' + MON[t.getUTCMonth()];
      return {
        id: d.id,
        date: d.date,
        name: name,
        short: short,
        year: t.getUTCFullYear(),
        dom: t.getUTCDate(),
        title: name + ', ' + short + ' ' + t.getUTCFullYear(),
        subtitle: d.subtitle || ''
      };
    });
    function iso(date, plusDays, hhmm) {
      var t = new Date(date + 'T12:00:00Z');
      t.setUTCDate(t.getUTCDate() + plusDays);
      return t.toISOString().slice(0, 10) + 'T' + hhmm + ':00' + offset;
    }
    function clock(hhmm) {
      var p = hhmm.split(':'),
        h = +p[0];
      return { t: (h % 12 || 12) + ':' + p[1], ap: h < 12 ? 'AM' : 'PM' };
    }
    var seen = {},
      prev = {},
      plus = {};
    var sets = f.sets.map(function (s, i) {
      var where = 'set ' + (i + 1) + (s && s.name ? ' (' + s.name + ')' : '');
      var d = days.filter(function (x) {
        return x.id === s.day;
      })[0];
      if (!d) fail(where + ': "day" must match one of the day ids');
      if (!s.name) fail(where + ': missing "name"');
      var ok = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!ok.test(s.start) || !ok.test(s.end)) fail(where + ': "start" and "end" must be 24-hour times like 15:10');
      // Sets are listed in running order: when the clock goes backwards we have passed midnight.
      if (prev[d.id] !== undefined && s.start < prev[d.id]) plus[d.id] = (plus[d.id] || 0) + 1;
      prev[d.id] = s.start;
      var n = plus[d.id] || 0,
        a = clock(s.start),
        b = clock(s.end);
      var id = s.id || slug(s.name); // from the name only, so hearts carry over from the lineup
      if (!s.id) {
        var k = 2;
        while (seen[id]) id = slug(s.name) + k++;
      }
      if (seen[id]) fail(where + ': the id "' + id + '" is used twice, give one a different "id"');
      seen[id] = true;
      var after = '';
      if (n) {
        var next = new Date(d.date + 'T12:00:00Z');
        next.setUTCDate(next.getUTCDate() + n);
        after = ' (' + DOW[next.getUTCDay()].slice(0, 3) + ' morning)';
      }
      var act =
        (f.lineup || []).filter(function (a) {
          return a.name && (a.id || slug(a.name)) === id;
        })[0] || {}; // inherit from the lineup
      return {
        id: id,
        day: d.id,
        name: s.name,
        genre: s.genre || act.genre || '',
        note: s.note || act.note || '',
        effect: s.effect || act.effect || '',
        link: /^https:\/\//.test(s.link || '') ? s.link : '',
        tier: (s.type || act.type) === 'break' ? 'break' : 'neutral',
        startIso: iso(d.date, n, s.start),
        endIso: iso(d.date, n + (s.end <= s.start ? 1 : 0), s.end),
        timeText: s.timeText || a.t + (a.ap === b.ap ? '' : ' ' + a.ap) + ' – ' + b.t + ' ' + b.ap + after
      };
    });
    if (tba)
      sets = f.lineup.map(function (a, i) {
        if (!a.name) fail('lineup line ' + (i + 1) + ': missing "name"');
        var id = a.id || slug(a.name);
        if (seen[id]) fail('lineup: "' + a.name + '" is listed twice');
        seen[id] = true;
        return {
          id: id,
          day: 'tba',
          name: a.name,
          genre: a.genre || '',
          note: a.note || '',
          effect: a.effect || '',
          tier: a.type === 'break' ? 'break' : 'neutral',
          startIso: '',
          endIso: '',
          timeText: 'Set time TBA'
        };
      });
    var first = days[0],
      last = days[days.length - 1];
    var range =
      first === last
        ? first.short + ' ' + first.year
        : first.short.split(' ')[1] === last.short.split(' ')[1]
        ? first.dom + '–' + last.short + ' ' + last.year
        : first.short + ' – ' + last.short + ' ' + last.year;
    return {
      tba: tba,
      musicMs: f.musicStarts ? Date.parse(f.musicStarts + ':00' + offset) : NaN,
      raw: f,
      name: f.name,
      fullName: f.fullName || f.name,
      days: days,
      sets: sets,
      range: range,
      gatesMs: f.gatesOpen ? Date.parse(f.gatesOpen + ':00' + offset) : NaN
    };
  }

  /* ================= extras: these don't depend on the festival ================= */

  /* ANTS: tap the echidna to toggle little ants wandering the screen */
  var ANT_COUNT = 5;
  var ANT_MAX = 25;
  var antHintTimer = 0;
  var ANT_KEY = 'dookscremp_ants_on';
  var antsOn = false,
    antList = [],
    antRaf = 0,
    antLast = 0;

  function antSvg() {
    // Top-down ant facing right (+x). Legs pivot at the body; tripod gait via .a/.b phases.
    var legs = [
      // [x, y, angle(deg), phase]  left side = y<0, right side = y>0
      [3, -1.6, -55, 'a'],
      [0, -1.8, -90, 'b'],
      [-3, -1.6, -125, 'a'],
      [3, 1.6, 55, 'b'],
      [0, 1.8, 90, 'a'],
      [-3, 1.6, 125, 'b']
    ];
    var g = legs
      .map(function (l) {
        return (
          '<g transform="translate(' +
          l[0] +
          ' ' +
          l[1] +
          ') rotate(' +
          l[2] +
          ')">' +
          '<g class="leg ' +
          l[3] +
          '"><path d="M0 0 L5.5 0 L8 2.2" fill="none" stroke="#2A1B14" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></g></g>'
        );
      })
      .join('');
    var feel =
      '<g transform="translate(8.4 -1) rotate(-30)"><g class="feel"><path d="M0 0 L4 0 L5.5 -1.8" fill="none" stroke="#2A1B14" stroke-width=".8" stroke-linecap="round"/></g></g>' +
      '<g transform="translate(8.4 1) rotate(30)"><g class="feel"><path d="M0 0 L4 0 L5.5 1.8" fill="none" stroke="#2A1B14" stroke-width=".8" stroke-linecap="round"/></g></g>';
    return (
      '<svg width="26" height="16" viewBox="-12 -8 26 16" xmlns="http://www.w3.org/2000/svg">' +
      g +
      feel +
      '<ellipse cx="-6.5" cy="0" rx="5.2" ry="3.4" fill="#2A1B14"/>' +
      '<ellipse cx="-0.4" cy="0" rx="2.6" ry="2" fill="#3A281D"/>' +
      '<ellipse cx="5.4" cy="0" rx="2.7" ry="2.3" fill="#2A1B14"/>' +
      '</svg>'
    );
  }

  function antPlace(a, fromEdge) {
    var w = window.innerWidth,
      h = window.innerHeight,
      m = 40;
    var side = Math.floor(Math.random() * 4),
      t = Math.random();
    if (side === 0) {
      a.x = -m;
      a.y = t * h;
      a.dir = 0;
    } else if (side === 1) {
      a.x = w + m;
      a.y = t * h;
      a.dir = Math.PI;
    } else if (side === 2) {
      a.x = t * w;
      a.y = -m;
      a.dir = Math.PI / 2;
    } else {
      a.x = t * w;
      a.y = h + m;
      a.dir = -Math.PI / 2;
    }
    // aim loosely at a random point on screen
    a.tx = Math.random() * w;
    a.ty = Math.random() * h;
    a.dir = Math.atan2(a.ty - a.y, a.x === a.tx ? 1 : a.tx - a.x);
    a.speed = 28 + Math.random() * 22;
    a.scale = 0.8 + Math.random() * 0.4;
    a.wob = Math.random() * 6.28;
    a.pause = 0;
    a.wait = fromEdge ? Math.random() * 6000 : 0;
    a.gone = false;
  }

  function antStep(ts) {
    if (!antsOn) return;
    var dt = Math.min(0.05, (ts - antLast) / 1000 || 0.016);
    antLast = ts;
    var w = window.innerWidth,
      h = window.innerHeight;
    antList.forEach(function (a) {
      if (a.wait > 0) {
        a.wait -= dt * 1000;
        a.el.style.visibility = 'hidden';
        return;
      }
      a.el.style.visibility = 'visible';
      if (a.pause > 0) {
        a.pause -= dt;
        a.el.classList.add('idle');
      } else {
        a.el.classList.remove('idle');
        if (Math.random() < dt * 0.12) a.pause = 0.4 + Math.random() * 1.1; // occasional stop
        a.wob += dt * (1.5 + Math.random());
        // pick a new wander target now and then; ants then drift on past the edge
        if (Math.random() < dt * 0.25) {
          var ang = a.dir + (Math.random() - 0.5) * 1.8;
          a.tx = a.x + Math.cos(ang) * 260;
          a.ty = a.y + Math.sin(ang) * 260;
        }
        var want = Math.atan2(a.ty - a.y, a.tx - a.x) + Math.sin(a.wob) * 0.35;
        var diff = Math.atan2(Math.sin(want - a.dir), Math.cos(want - a.dir));
        a.dir += diff * Math.min(1, dt * 2.2);
        a.x += Math.cos(a.dir) * a.speed * dt;
        a.y += Math.sin(a.dir) * a.speed * dt;
      }
      a.el.style.transform =
        'translate(' +
        a.x.toFixed(1) +
        'px,' +
        a.y.toFixed(1) +
        'px) rotate(' +
        a.dir.toFixed(3) +
        'rad) scale(' +
        a.scale.toFixed(2) +
        ') translate(-13px,-8px)';
      // left the screen for good? send a fresh ant in from an edge after a short delay
      var far = 70;
      if (a.x < -far || a.x > w + far || a.y < -far || a.y > h + far) antPlace(a, true);
    });
    antRaf = requestAnimationFrame(antStep);
  }

  function createAnt(delayMs) {
    var layer = document.getElementById('antLayer');
    if (!layer || antList.length >= ANT_MAX) return;
    var el = document.createElement('div');
    el.className = 'ant';
    el.innerHTML = antSvg();
    layer.appendChild(el);
    var a = { el: el };
    el._ant = a;
    antPlace(a, true);
    a.wait = delayMs;
    antList.push(a);
  }

  function squishAnt(el) {
    var a = el && el._ant;
    if (!a || el.classList.contains('squished')) return;
    var idx = antList.indexOf(a);
    if (idx > -1) antList.splice(idx, 1); // frozen where it was squished
    el.classList.add('squished');
    try {
      if (navigator.vibrate) navigator.vibrate(12);
    } catch (err) {}
    setTimeout(function () {
      el.classList.add('fade');
    }, 900);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1700);
    // two more turn up in its place (never more than ANT_MAX walking)
    for (var k = 0; k < 2; k++) createAnt(500 + k * 700 + Math.random() * 1200);
  }

  function antHint(text) {
    var hint = document.getElementById('antHint');
    if (!hint) {
      hint = document.createElement('div');
      hint.id = 'antHint';
      document.body.appendChild(hint);
    }
    var eb = document.getElementById('echidnaBtn');
    if (eb) {
      var r = eb.getBoundingClientRect();
      hint.style.left = Math.max(6, r.left) + 'px';
      hint.style.top = r.bottom + 6 + 'px';
    }
    hint.textContent = text;
    hint.classList.add('show');
    clearTimeout(antHintTimer);
    antHintTimer = setTimeout(function () {
      hint.classList.remove('show');
    }, 1300);
  }

  (function () {
    var layer = document.getElementById('antLayer');
    if (layer)
      layer.addEventListener('pointerdown', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('.ant') : null;
        if (t) {
          e.preventDefault();
          squishAnt(t);
        }
      });
  })();

  function startAnts() {
    var layer = document.getElementById('antLayer');
    if (!layer || antsOn) return;
    layer.innerHTML = '';
    antList = [];
    for (var i = 0; i < ANT_COUNT; i++) createAnt(i * 900 + Math.random() * 1500); // stagger so they trickle in
    layer.classList.remove('hidden');
    antsOn = true;
    antLast = performance.now();
    antRaf = requestAnimationFrame(antStep);
    var eb = document.getElementById('echidnaBtn');
    if (eb) eb.setAttribute('aria-pressed', 'true');
  }

  function stopAnts() {
    antsOn = false;
    if (antRaf) cancelAnimationFrame(antRaf);
    var layer = document.getElementById('antLayer');
    if (layer) {
      layer.classList.add('hidden');
      layer.innerHTML = '';
    }
    antList = [];
    var eb = document.getElementById('echidnaBtn');
    if (eb) eb.setAttribute('aria-pressed', 'false');
  }

  function toggleAnts() {
    if (antsOn) {
      stopAnts();
      antHint('Ants off');
    } else {
      startAnts();
      antHint('Ants on');
    }
    try {
      localStorage.setItem(ANT_KEY, antsOn ? '1' : '0');
    } catch (err) {}
  }
  function restoreAnts() {
    try {
      if (localStorage.getItem(ANT_KEY) === '1') startAnts();
    } catch (err) {}
  }

  /* LASER SHOW: tap the Meredith Sky Show card for 5 seconds of lasers */
  var LASER_MS = 5000;
  var laserRunning = false;

  function runLaserShow() {
    if (laserRunning) return;
    laserRunning = true;
    var cv = document.createElement('canvas');
    cv.id = 'laserCanvas';
    cv.setAttribute('aria-hidden', 'true');
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = window.innerWidth,
      H = window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    var calm = false;
    try {
      calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (err) {}
    var spd = calm ? 0.35 : 1;
    var palette = ['0,255,120', '255,40,200', '0,210,255', '255,70,60', '170,90,255'];
    var L = Math.sqrt(W * W + H * H) * 1.25;
    var beams = [],
      i;
    for (i = 0; i < 8; i++) {
      // fan from the bottom edge
      beams.push({
        x: (W * (i + 0.5)) / 8,
        y: H + 4,
        base: -Math.PI / 2,
        spread: 0.9 + (i % 3) * 0.15,
        sp: (0.9 + (i % 4) * 0.28) * (i % 2 ? 1 : -1),
        ph: i * 0.8,
        col: palette[i % palette.length]
      });
    }
    for (i = 0; i < 4; i++) {
      // criss-cross from the top corners
      var left = i < 2;
      beams.push({
        x: left ? -4 : W + 4,
        y: -4,
        base: left ? Math.PI / 4 : (3 * Math.PI) / 4,
        spread: 0.7,
        sp: (1.1 + i * 0.3) * (left ? 1 : -1),
        ph: i * 1.7,
        col: palette[(i + 2) % palette.length]
      });
    }
    var t0 = performance.now();

    function frame(now) {
      var el = now - t0;
      if (el >= LASER_MS) {
        if (cv.parentNode) cv.parentNode.removeChild(cv);
        laserRunning = false;
        return;
      }
      var env = Math.min(1, el / 400, (LASER_MS - el) / 800); // soft fade in / out
      var t = el / 1000;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(8,4,20,' + (0.5 * env).toFixed(3) + ')'; // night-sky tint so beams pop
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      beams.forEach(function (b) {
        var a = b.base + Math.sin(t * b.sp * spd + b.ph) * b.spread;
        var x2 = b.x + Math.cos(a) * L,
          y2 = b.y + Math.sin(a) * L;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = 'rgba(' + b.col + ',' + (0.07 * env).toFixed(3) + ')';
        ctx.lineWidth = 18;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(' + b.col + ',' + (0.2 * env).toFixed(3) + ')';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * env).toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // lens flare at the emitter
        var g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 70);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.8 * env).toFixed(3) + ')');
        g.addColorStop(0.25, 'rgba(' + b.col + ',' + (0.4 * env).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + b.col + ',0)');
        ctx.fillStyle = g;
        ctx.fillRect(b.x - 70, b.y - 70, 140, 140);
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  /* LONG BLINK (Easter egg): tap Nolesy's Long Blink. Eyes close, a warm glow and a few words, tap to open. */
  // milliseconds from the first tap; the eyes then stay shut until the next one
  var BLINK_AT = { shut: 1200, lit: 1600, beat2: 5200, beat3: 8400, hint: 12000 };
  var blinkRunning = false;

  function runLongBlink() {
    if (blinkRunning) return;
    blinkRunning = true;
    var box = document.createElement('div');
    box.id = 'longBlink';
    box.setAttribute('role', 'status');
    var lid = function (cls, d) {
      return (
        '<svg class="lid ' +
        cls +
        '" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="' +
        d +
        '"/></svg>'
      );
    };
    var specks = '',
      i;
    for (i = 0; i < 26; i++) {
      var size = (Math.random() * 1.6 + 1).toFixed(1),
        secs = (Math.random() * 5 + 6).toFixed(1);
      specks +=
        '<span class="speck" style="left:' +
        (Math.random() * 100).toFixed(1) +
        '%;top:' +
        (Math.random() * 100).toFixed(1) +
        '%;width:' +
        size +
        'px;height:' +
        size +
        'px;animation-duration:' +
        secs +
        's;animation-delay:-' +
        (Math.random() * secs).toFixed(1) +
        's"></span>';
    }
    box.innerHTML =
      '<div class="veil"></div>' +
      lid('top', 'M0 0H100V100Q50 44 0 100Z') +
      lid('bottom', 'M0 100H100V0Q50 56 0 0Z') +
      '<div class="warmth" aria-hidden="true"><div class="glow"></div>' +
      specks +
      '</div>' +
      '<div class="words"><p class="one">Some things don’t need words. One long blink from Nolesy to welcome us onto the farm.</p>' +
      '<p class="two">And just like that, we’re home.</p>' +
      '<p class="three">Here’s to the family who built this incredible experience, and everyone lucky enough to share it.</p></div><div class="nudge">Tap to open your eyes</div>';
    document.body.appendChild(box);
    void box.offsetWidth; // so the lids start open and animate shut
    box.classList.add('shut');
    var timers = [],
      opening = false;
    function later(ms, fn) {
      timers.push(setTimeout(fn, ms));
    }
    function open() {
      box.classList.add('opening'); // words and glow go first, so the lids never clip them
      box.classList.remove('lit');
      later(380, function () {
        box.classList.remove('shut');
        var sun = document.createElement('div');
        sun.id = 'blinkSunlight';
        sun.setAttribute('aria-hidden', 'true');
        document.body.appendChild(sun);
        setTimeout(function () {
          if (sun.parentNode) sun.parentNode.removeChild(sun);
        }, 2100);
        setTimeout(function () {
          if (box.parentNode) box.parentNode.removeChild(box);
          blinkRunning = false;
        }, 1100);
      });
    }
    function wake() {
      if (opening) return;
      opening = true;
      timers.forEach(clearTimeout);
      open();
    }
    later(BLINK_AT.shut, function () {
      try {
        if (navigator.vibrate) navigator.vibrate(40);
      } catch (err) {}
    });
    later(BLINK_AT.lit, function () {
      box.classList.add('lit', 'beat1');
    });
    later(BLINK_AT.beat2, function () {
      box.classList.add('beat2');
    });
    later(BLINK_AT.beat3, function () {
      box.classList.add('beat3');
    });
    later(BLINK_AT.hint, function () {
      box.classList.add('hint');
    });
    box.addEventListener('click', wake); // the eyes only open on a tap
  }

  document.addEventListener('click', function (e) {
    var card = e.target && e.target.closest ? e.target.closest('article[data-effect]') : null;
    if (!card || e.target.closest('button, a')) return;
    var effect = card.getAttribute('data-effect');
    if (effect === 'lasers') runLaserShow();
    else if (effect === 'blink') runLongBlink();
  });

  /* ---------- 3D map card ---------- */
  function sendMapMode() {
    var box = document.getElementById('map3dBox'),
      frame = document.getElementById('map3dFrame');
    if (box && frame && frame.contentWindow)
      frame.contentWindow.postMessage({ mapMode: box.classList.contains('full') ? 'full' : 'preview' }, '*');
  }
  function setMapFull(on) {
    var box = document.getElementById('map3dBox'),
      frame = document.getElementById('map3dFrame');
    if (!box || !frame || (on && box.classList.contains('loading'))) return; // nothing to explore yet
    box.classList.toggle('full', on);
    document.body.style.overflow = on ? 'hidden' : '';
    sendMapMode();
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMapFull(false);
  });
  // only load the map once its card is actually on screen
  function initMapCard() {
    var frame = document.getElementById('map3dFrame');
    if (!frame) return;
    var hint = document.querySelector('#map3dOpen span');
    frame.addEventListener('load', function () {
      if (frame.getAttribute('src')) {
        // the map itself, or the "hasn't downloaded yet" page from sw.js?
        var ready = !!(frame.contentDocument && frame.contentDocument.getElementById('gl'));
        var box = document.getElementById('map3dBox');
        box.classList.toggle('loading', !ready);
        box.classList.toggle('missing', !ready);
        hint.textContent = ready ? 'Tap to explore' : 'Loading map…';
        document.getElementById('mapStatus').textContent = ready
          ? 'Tap to explore in 2D or 3D.'
          : 'Not downloaded yet.';
      }
      sendMapMode();
    });
    function load() {
      if (!frame.getAttribute('src')) frame.setAttribute('src', frame.getAttribute('data-src'));
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries, obs) {
        if (
          entries.some(function (e) {
            return e.isIntersecting;
          })
        ) {
          load();
          obs.disconnect();
        }
      }).observe(frame);
    } else {
      load();
    }
  }

  /* ================= the planner ================= */
  function startApp(FEST, FESTIVALS, LINKS) {
    try {
      /* ---------- settings for the chosen festival ---------- */
      var STORAGE_KEY = FEST.raw.savedAs || 'dookscremp_' + FEST.raw.id + '_v1';
      var SHARE_APP_ID = FEST.raw.shareCode || FEST.raw.id;
      var DEFAULT_SCHEDULE = FEST.sets;
      var DAY_KEYS = ['all'].concat(
        FEST.days.map(function (d) {
          return d.id;
        })
      );
      var DAY_INFO = {
        all: { title: 'All Days — Full Weekend (' + FEST.range + ')', subtitle: FEST.raw.allSubtitle || '' }
      };
      FEST.days.forEach(function (d) {
        DAY_INFO[d.id] = { title: d.title, subtitle: d.subtitle };
      });
      var ONE_DAY = FEST.days.length === 1; // no day tabs or "weekend" wording needed
      if (ONE_DAY) DAY_INFO.all = DAY_INFO[FEST.days[0].id];

      /* ---------- tier labels and The Boot artwork ---------- */
      var TIER_LABELS = {
        veryhigh: 'The Boot (1 Max)',
        high: 'Front & Centre',
        modhigh: 'Worth a Wander',
        neutral: 'Maybe / Wildcard',
        low: 'Not My Vibe',
        break: 'Festival Traditions'
      };

      function getBootBadgeSvg() {
        return (
          '<svg viewBox="0 0 64 64" class="w-3.5 h-3.5 inline-block shrink-0" aria-hidden="true">' +
          '<line x1="14" y1="10" x2="8" y2="4" stroke="#FDE68A" stroke-width="3" stroke-linecap="round" />' +
          '<line x1="28" y1="8" x2="28" y2="2" stroke="#93C5FD" stroke-width="3" stroke-linecap="round" />' +
          '<line x1="42" y1="12" x2="48" y2="6" stroke="#FCA5A5" stroke-width="3" stroke-linecap="round" />' +
          '<path d="M20,16 L36,16 L36,36 C36,40 42,41 50,43 C54,44 56,47 56,51 L56,55 L18,55 L18,47 L20,44 Z" fill="#FFFDF9" />' +
          '<rect x="25" y="21" width="4" height="12" rx="2" fill="#B45309" />' +
          '</svg>'
        );
      }

      function getBootWatermarkSvg() {
        return (
          '<svg viewBox="0 0 120 120" class="boot-watermark" aria-hidden="true">' +
          '<line x1="28" y1="26" x2="14" y2="12" stroke="#A8382B" stroke-width="5" stroke-linecap="round" />' +
          '<line x1="48" y1="18" x2="44" y2="4" stroke="#F4A623" stroke-width="5" stroke-linecap="round" />' +
          '<line x1="68" y1="20" x2="76" y2="6" stroke="#4D7C4B" stroke-width="5" stroke-linecap="round" />' +
          '<line x1="86" y1="30" x2="102" y2="18" stroke="#2B7A78" stroke-width="5" stroke-linecap="round" />' +
          '<line x1="96" y1="48" x2="112" y2="44" stroke="#3B82A6" stroke-width="5" stroke-linecap="round" />' +
          '<path d="M34,32 L64,32 L64,66 C64,74 74,77 92,80 C100,82 104,88 104,95 L104,102 L30,102 L30,88 L34,82 Z" fill="#6E4226" stroke="#3D2212" stroke-width="3" stroke-linejoin="round" />' +
          '<rect x="44" y="40" width="9" height="24" rx="4" fill="#3D2212" />' +
          '<path d="M36,32 L36,24 L42,24 L42,32" fill="none" stroke="#3D2212" stroke-width="3" />' +
          '<path d="M56,32 L56,24 L62,24 L62,32" fill="none" stroke="#3D2212" stroke-width="3" />' +
          '<rect x="28" y="96" width="78" height="8" rx="3" fill="#231A16" />' +
          '</svg>'
        );
      }

      /* ---------- your hearts, tags and notes (saved on this phone) ---------- */
      var state = {
        tiers: {},
        notes: {},
        ticked: {}
      };

      var activeDay = 'all';
      var activeView = 'schedule';
      var customDayFilter = 'all';
      var activeFilters = new Set(['all']);

      var simActive = false;
      var simDay = (FEST.days[1] || FEST.days[0]).id;
      var simMinutes = 600;
      var deferredInstallPrompt = null;
      var pendingConfirmType = null;
      var toastTimer = null;
      var hasLiveTarget = false;

      function buildDefaultTiers() {
        var map = {};
        DEFAULT_SCHEDULE.forEach(function (item) {
          map[item.id] = item.tier;
        });
        return map;
      }

      function buildDefaultNotes() {
        var map = {};
        DEFAULT_SCHEDULE.forEach(function (item) {
          map[item.id] = item.note;
        });
        return map;
      }

      function enforceSingleBootInState() {
        var bootIds = [];
        DEFAULT_SCHEDULE.forEach(function (item) {
          if (state.tiers[item.id] === 'veryhigh') {
            bootIds.push(item.id);
          }
        });
        if (bootIds.length > 1) {
          var keepId = bootIds[0];
          bootIds.forEach(function (id) {
            if (id !== keepId) {
              state.tiers[id] = 'high';
            }
          });
        }
      }

      // Saved and shared format:
      //   { ticks: [id, ...], custom: { id: { tier?, note? } } }
      // Anything 'custom' leaves out gets the default: Maybe / Wildcard and the festival file's note.
      function sanitizeCustom(src) {
        var clean = {};
        if (!src || typeof src !== 'object') return clean;
        DEFAULT_SCHEDULE.forEach(function (item) {
          var ov = src[item.id];
          if (!ov || typeof ov !== 'object') return;
          var entry = {};
          if (typeof ov.tier === 'string' && Object.prototype.hasOwnProperty.call(TIER_LABELS, ov.tier))
            entry.tier = ov.tier;
          if (typeof ov.note === 'string') entry.note = ov.note;
          if (entry.tier !== undefined || entry.note !== undefined) clean[item.id] = entry;
        });
        return clean;
      }

      function applySharedData(ticks, custom) {
        var validIds = {};
        DEFAULT_SCHEDULE.forEach(function (item) {
          validIds[item.id] = true;
        });

        if (Array.isArray(ticks)) {
          state.ticked = {};
          ticks.forEach(function (id) {
            if (validIds[id]) state.ticked[id] = true;
          });
        }
        if (custom !== undefined) {
          var clean = sanitizeCustom(custom);
          state.tiers = buildDefaultTiers();
          state.notes = buildDefaultNotes();
          Object.keys(clean).forEach(function (id) {
            if (clean[id].tier !== undefined) state.tiers[id] = clean[id].tier;
            if (clean[id].note !== undefined) state.notes[id] = clean[id].note;
          });
        }
        enforceSingleBootInState();
      }

      // Converts older MMF-only formats (tiers/notes/ticked maps, or overrides) into ticks + custom
      function legacyToShared(parsed) {
        var ticks = [];
        var custom = {};
        function touch(id) {
          if (!custom[id]) custom[id] = {};
          return custom[id];
        }
        var ov = parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : null;
        if (ov) {
          Object.keys(ov).forEach(function (id) {
            var e = ov[id];
            if (!e || typeof e !== 'object') return;
            if (typeof e.tier === 'string') touch(id).tier = e.tier;
            if (typeof e.note === 'string') touch(id).note = e.note;
            if (e.checked === true || e.ticked === true) ticks.push(id);
          });
        }
        if (parsed.tiers && typeof parsed.tiers === 'object') {
          Object.keys(parsed.tiers).forEach(function (id) {
            touch(id).tier = parsed.tiers[id];
          });
        }
        if (parsed.notes && typeof parsed.notes === 'object') {
          Object.keys(parsed.notes).forEach(function (id) {
            touch(id).note = parsed.notes[id];
          });
        }
        if (parsed.ticked && typeof parsed.ticked === 'object') {
          Object.keys(parsed.ticked).forEach(function (id) {
            if (parsed.ticked[id] === true) ticks.push(id);
          });
        }
        return { ticks: ticks, custom: custom };
      }

      function buildSharedData() {
        var custom = {};
        DEFAULT_SCHEDULE.forEach(function (item) {
          var tier = state.tiers[item.id] || item.tier;
          var note = Object.prototype.hasOwnProperty.call(state.notes, item.id) ? state.notes[item.id] : item.note;
          // Written in full so a code means the same even if a default changes later
          custom[item.id] = { tier: tier, note: note };
        });
        var ticks = DEFAULT_SCHEDULE.filter(function (item) {
          return !!state.ticked[item.id];
        }).map(function (item) {
          return item.id;
        });
        return { ticks: ticks, custom: custom };
      }

      function loadState() {
        state.tiers = buildDefaultTiers();
        state.notes = buildDefaultNotes();
        state.ticked = {}; // Strictly 0 pre-ticked boxes by default

        try {
          var raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              if (Array.isArray(parsed.ticks) || (parsed.custom && typeof parsed.custom === 'object')) {
                applySharedData(parsed.ticks, parsed.custom || {});
              } else if (parsed.tiers || parsed.notes || parsed.ticked) {
                // Migrate data previously saved by the old MMF-only format
                var migrated = legacyToShared(parsed);
                applySharedData(migrated.ticks, migrated.custom);
              }
            }
          }
        } catch (err) {}

        enforceSingleBootInState();
      }

      function saveState() {
        try {
          var shared = buildSharedData();
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              ticks: shared.ticks,
              custom: shared.custom
            })
          );
        } catch (err) {}
      }

      function showToast(msg) {
        var banner = document.getElementById('toastBanner');
        if (!banner) return;
        banner.textContent = msg;
        banner.classList.remove('hidden');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          banner.classList.add('hidden');
        }, 3000);
      }

      /* ---------- install: service worker, install button and instructions ---------- */
      // Footer version: read from the saved copy's name (CACHE in sw.js), so there is only one number to change.
      function showVersion() {
        if (!window.caches) return;
        var here = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
        navigator.serviceWorker.ready
          .then(function () {
            return caches.keys();
          })
          .then(function (names) {
            var versions = names
              .map(function (name) {
                var m = /^sup-planner-v(\d+):(.*)$/.exec(name);
                return m && m[2] === here ? +m[1] : 0;
              })
              .filter(Boolean);
            // two only while an update is still downloading: the lower one is in use
            if (versions.length) byId('appVersion').textContent = ' • Version ' + Math.min.apply(null, versions);
          })
          .catch(function () {});
      }

      // The thin "Saving for offline" bar above the bottom tabs. sw.js says how far along it is.
      var saveBarHidden = false,
        saveBarTimer = null;
      function showSaveBar(state) {
        clearTimeout(saveBarTimer);
        if (state.ready) saveBarHidden = false; // worth knowing, even if the bar was closed earlier
        var on = !saveBarHidden;
        show('saveBar', on);
        document.body.classList.toggle('has-save-bar', on);
        var percent = state.ready ? 100 : Math.round(state.percent);
        var text = state.ready
          ? 'Ready for offline ✓'
          : state.paused
            ? 'Paused, waiting for signal'
            : state.map
              ? 'Saving the map for offline…'
              : 'Saving for offline…';
        var label = byId('saveBarText');
        if (label.textContent !== text) label.textContent = text; // screen readers hear each change once
        byId('saveBarPercent').textContent = state.ready || state.paused ? '' : percent + '%';
        byId('saveBarFill').style.width = percent + '%';
        byId('saveBarTrack').setAttribute('aria-valuenow', percent);
        if (state.ready) saveBarTimer = setTimeout(hideSaveBar, 5000);
      }
      function hideSaveBar() {
        saveBarHidden = true;
        show('saveBar', false);
        document.body.classList.remove('has-save-bar');
      }

      /* ---------- updates: don't interrupt, and come back to the same place ---------- */
      // Mid-typing, or something is open over the page (a dialog, the big map, an easter egg)
      function isBusy() {
        var focused = document.activeElement;
        return (
          (!!focused && focused.matches('textarea, input:not([type="range"])')) ||
          !!document.querySelector(
            '.modal-backdrop:not(.hidden), #map3dBox.full, #laserCanvas, #longBlink, #wormShow, #smokeShow, #dogPop'
          )
        );
      }

      var PLACE_KEY = 'sup_place_' + FEST.raw.id;
      // The top card on screen, so the place still matches if a new version changes what's above it
      function topCard() {
        var below = byId('appHeader').getBoundingClientRect().bottom;
        return Array.from(document.querySelectorAll('article[data-item-id], [data-note-id]')).filter(function (el) {
          var box = el.getBoundingClientRect();
          return box.height && box.bottom > Math.max(0, below) && box.top < window.innerHeight;
        })[0];
      }
      function cardKey(el) {
        return el.getAttribute('data-item-id') || 'note:' + el.getAttribute('data-note-id');
      }
      function rememberPlace() {
        var card = topCard();
        try {
          sessionStorage.setItem(
            PLACE_KEY,
            JSON.stringify({
              at: Date.now(),
              view: activeView,
              day: activeDay,
              customDay: customDayFilter,
              filters: Array.from(activeFilters),
              filtersOpen: !byId('legendFilterGrid').classList.contains('hidden'),
              search: byId('scheduleSearchInput').value,
              customSearch: byId('customSearchInput').value,
              sim: simActive ? [simDay, simMinutes] : null,
              simOpen: !byId('simDrawer').classList.contains('hidden'),
              info: Array.from(document.querySelectorAll('details.info-card'), function (d) {
                return d.open;
              }),
              scroll: window.scrollY,
              card: card ? cardKey(card) : '',
              cardTop: card ? card.getBoundingClientRect().top : 0
            })
          );
        } catch (err) {}
      }
      // Only after a refresh in the last 10 minutes. Opening the app normally still starts at the top.
      function returnToPlace() {
        var place = null;
        try {
          place = JSON.parse(sessionStorage.getItem(PLACE_KEY));
          sessionStorage.removeItem(PLACE_KEY);
        } catch (err) {}
        var visit = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
        if (!place || !visit || visit.type !== 'reload' || Date.now() - place.at > 600000) return;

        if (DAY_KEYS.indexOf(place.day) !== -1) activeDay = place.day;
        if (DAY_KEYS.indexOf(place.customDay) !== -1) customDayFilter = place.customDay;
        activeFilters = new Set(place.filters);
        byId('scheduleSearchInput').value = place.search;
        byId('customSearchInput').value = place.customSearch;
        show('clearScheduleSearchBtn', !!place.search.trim());
        show('clearCustomSearchBtn', !!place.customSearch.trim());
        if (place.filtersOpen === byId('legendFilterGrid').classList.contains('hidden')) toggleFilterPanel();
        show('simDrawer', place.simOpen);
        if (place.sim) {
          simActive = true;
          simDay = place.sim[0];
          simMinutes = place.sim[1];
          syncSimControlsUI();
        }
        document.querySelectorAll('details.info-card').forEach(function (d, i) {
          if (i < place.info.length) d.open = place.info[i];
        });
        showView(VIEWS[place.view] ? place.view : 'schedule');
        updateHeaderHeightVar();

        // Fonts can arrive a moment later and move things, so line it up again unless they've started scrolling
        var moved = false;
        ['touchstart', 'wheel', 'keydown', 'pointerdown'].forEach(function (type) {
          window.addEventListener(
            type,
            function () {
              moved = true;
            },
            { once: true, passive: true }
          );
        });
        function lineUp() {
          if (moved) return;
          var card = Array.from(document.querySelectorAll('article[data-item-id], [data-note-id]')).filter(function (el) {
            return cardKey(el) === place.card && el.getBoundingClientRect().height;
          })[0];
          var root = document.documentElement;
          root.style.scrollBehavior = 'auto'; // jump there, don't glide
          window.scrollTo(0, card ? window.scrollY + card.getBoundingClientRect().top - place.cardTop : place.scroll);
          root.style.scrollBehavior = '';
        }
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        lineUp();
        requestAnimationFrame(lineUp);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(lineUp);
        window.addEventListener('load', function () {
          lineUp();
          if ('scrollRestoration' in history) history.scrollRestoration = 'auto';
        });
      }
      window.addEventListener('pagehide', rememberPlace);

      function registerServiceWorker() {
        if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
        showVersion();
        // If a new service worker takes over while this page is open, reload once so the new version shows.
        var swHadController = !!navigator.serviceWorker.controller,
          swReloading = false;
        navigator.serviceWorker.addEventListener('controllerchange', function () {
          if (!swHadController || swReloading) {
            swHadController = true;
            return;
          }
          swReloading = true;
          (function whenFree() {
            if (isBusy()) return setTimeout(whenFree, 1000);
            showToast('Updated — reloading…');
            setTimeout(function () {
              if (isBusy()) whenFree();
              else window.location.reload();
            }, 900);
          })();
        });
        navigator.serviceWorker
          .register('sw.js')
          .then(function (reg) {
            // Look for updates on open and whenever the app comes back to the foreground
            function check() {
              try {
                reg.update().catch(function () {});
              } catch (err) {}
            }
            check();
            // A downloaded update can get stuck waiting behind the old version. Reopening the app at that moment could
            // leave a blank page, so keep asking it to take over. (It stops being "waiting" once it has.)
            setInterval(function () {
              if (reg.waiting) reg.waiting.postMessage({ takeOver: true });
            }, 1000);
            // The app is up: now fetch the fonts and map for offline use, picking up anything missed earlier
            function saveExtras() {
              navigator.serviceWorker.ready.then(function (r) {
                if (r.active) r.active.postMessage({ saveExtras: true });
              });
            }
            var retry = null;
            navigator.serviceWorker.addEventListener('message', function (e) {
              if (!e.data || !e.data.offline) return;
              showSaveBar(e.data.offline);
              clearTimeout(retry);
              // weak signal doesn't always fire "online", so try again now and then
              if (e.data.offline.paused)
                retry = setTimeout(function again() {
                  if (navigator.onLine && document.visibilityState === 'visible') saveExtras();
                  else retry = setTimeout(again, 30000);
                }, 30000);
            });
            saveExtras();
            window.addEventListener('online', saveExtras);
            document.addEventListener('visibilitychange', function () {
              if (document.visibilityState !== 'visible') return;
              check();
              saveExtras();
            });
          })
          .catch(function () {});
      }

      /* ---------------- Environment / browser detection ---------------- */
      function detectClient() {
        var ua = navigator.userAgent || '';
        var platform = navigator.platform || '';
        var touch = navigator.maxTouchPoints || 0;
        var uaData = navigator.userAgentData || null;

        var os = 'other';
        if (/iPhone|iPod/i.test(ua) || /iPad/i.test(ua) || (platform === 'MacIntel' && touch > 1)) os = 'ios';
        else if (/Android/i.test(ua)) os = 'android';
        else if (/Windows/i.test(ua) || (uaData && uaData.platform === 'Windows')) os = 'windows';
        else if (/Mac OS X|Macintosh/i.test(ua)) os = 'mac';
        else if (/CrOS/i.test(ua)) os = 'chromeos';
        else if (/Linux|X11/i.test(ua)) os = 'linux';

        var inApp = false;
        var inAppName = '';
        var inAppRules = [
          [/FBAN|FBAV|FB_IAB|FBIOS/i, 'Facebook'],
          [/Messenger|MessengerLite/i, 'Messenger'],
          [/Instagram/i, 'Instagram'],
          [/TikTok|musical_ly|BytedanceWebview/i, 'TikTok'],
          [/Snapchat/i, 'Snapchat'],
          [/LinkedInApp/i, 'LinkedIn'],
          [/Twitter/i, 'X / Twitter'],
          [/Line\//i, 'LINE'],
          [/MicroMessenger/i, 'WeChat'],
          [/\bGSA\//i, 'Google app'],
          [/Pinterest/i, 'Pinterest'],
          [/; wv\)/i, 'an in-app browser']
        ];
        for (var i = 0; i < inAppRules.length; i++) {
          if (inAppRules[i][0].test(ua)) {
            inApp = true;
            inAppName = inAppRules[i][1];
            break;
          }
        }

        var browser = 'Browser';
        var engine = 'other';
        if (/EdgiOS|EdgA|Edg\//i.test(ua)) {
          browser = 'Edge';
          engine = 'chromium';
        } else if (/OPR\/|OPiOS|Opera/i.test(ua)) {
          browser = 'Opera';
          engine = 'chromium';
        } else if (/SamsungBrowser/i.test(ua)) {
          browser = 'Samsung Internet';
          engine = 'chromium';
        } else if (/FxiOS|Firefox/i.test(ua)) {
          browser = 'Firefox';
          engine = 'gecko';
        } else if (/DuckDuckGo/i.test(ua)) {
          browser = 'DuckDuckGo';
          engine = 'other';
        } else if (/CriOS|Chrome|Chromium/i.test(ua)) {
          browser = 'Chrome';
          engine = 'chromium';
        } else if (/Safari/i.test(ua) && /Version\//i.test(ua)) {
          browser = 'Safari';
          engine = 'webkit';
        } else if (/Safari/i.test(ua)) {
          browser = 'Safari';
          engine = 'webkit';
        }
        if (browser === 'Chrome' && navigator.brave && typeof navigator.brave.isBrave === 'function') browser = 'Brave';
        if (os === 'ios' && browser !== 'Safari') engine = 'webkit';

        var osLabels = {
          ios: /iPad/i.test(ua) || (platform === 'MacIntel' && touch > 1) ? 'iPad' : 'iPhone',
          android: 'Android',
          windows: 'Windows',
          mac: 'Mac',
          chromeos: 'ChromeOS',
          linux: 'Linux',
          other: 'your device'
        };

        var key;
        if (inApp) key = 'inapp';
        else if (os === 'ios') key = browser === 'Safari' ? 'ios-safari' : 'ios-other';
        else if (os === 'android')
          key =
            browser === 'Chrome' || browser === 'Edge' || browser === 'Brave' || browser === 'Opera'
              ? 'android-chrome'
              : 'samsung-other';
        else if (engine === 'chromium') key = 'desktop';
        else key = 'desktop-other';

        return {
          os: os,
          browser: browser,
          engine: engine,
          inApp: inApp,
          inAppName: inAppName,
          key: key,
          label: inApp ? 'In-app browser (' + inAppName + ') on ' + osLabels[os] : browser + ' on ' + osLabels[os]
        };
      }

      function isStandaloneMode() {
        try {
          return (
            window.matchMedia('(display-mode: standalone)').matches ||
            window.matchMedia('(display-mode: fullscreen)').matches ||
            window.matchMedia('(display-mode: minimal-ui)').matches ||
            window.navigator.standalone === true
          );
        } catch (err) {
          return window.navigator.standalone === true;
        }
      }

      var INSTALL_DISMISS_KEY = 'dookscremp_mmf26_install_banner';

      function isInstallBannerDismissed() {
        try {
          var ts = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
          return ts && Date.now() - ts < 7 * 24 * 3600 * 1000;
        } catch (err) {
          return false;
        }
      }

      function dismissInstallBanner() {
        try {
          localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
        } catch (err) {}
        updateInstallButtonVisibility();
      }

      function updateInstallButtonVisibility() {
        var btn = document.getElementById('openInstallBtn');
        var label = document.getElementById('installBtnLabel');
        var banner = document.getElementById('installBanner');
        var standalone = isStandaloneMode();
        var client = detectClient();

        if (btn) btn.classList.toggle('hidden', standalone);
        if (label) label.textContent = 'Install';

        if (banner) {
          var show =
            !standalone &&
            !isInstallBannerDismissed() &&
            (deferredInstallPrompt || client.os === 'ios' || client.os === 'android' || client.inApp);
          banner.classList.toggle('hidden', !show);
          document.body.classList.toggle('has-install-banner', !!show);
          var t = document.getElementById('installBannerTitle');
          var s = document.getElementById('installBannerSub');
          if (t && s) {
            if (deferredInstallPrompt) {
              t.textContent = "Install Sup' Planner";
              s.textContent = 'One tap — runs full-screen and works with zero reception.';
            } else if (client.inApp) {
              t.textContent = 'Open in your real browser';
              s.textContent = "In-app browsers can't install apps. Tap Install for the quick fix.";
            } else if (client.os === 'ios') {
              t.textContent = 'Add to your Home Screen';
              s.textContent = 'Tap Install to see the two-tap Share-menu steps.';
            } else {
              t.textContent = "Install for offline Sup' use";
              s.textContent = 'Tap Install for steps for ' + client.browser + '.';
            }
          }
        }
      }

      function promptNativeInstall() {
        if (!deferredInstallPrompt) return false;
        var evt = deferredInstallPrompt;
        deferredInstallPrompt = null; // a prompt event can only be used once
        try {
          evt.prompt();
          if (evt.userChoice && evt.userChoice.then) {
            evt.userChoice
              .then(function (choice) {
                if (choice && choice.outcome === 'accepted') {
                  showToast('Installing app…');
                } else {
                  showToast('Install cancelled — tap Install any time to try again.');
                }
                updateInstallButtonVisibility();
              })
              .catch(function () {
                updateInstallButtonVisibility();
              });
          }
        } catch (err) {
          updateInstallButtonVisibility();
          return false;
        }
        updateInstallButtonVisibility();
        return true;
      }

      function openInChromeIntent() {
        var url = window.location.href;
        var client = detectClient();
        if (client.os === 'android') {
          var noScheme = url.replace(/^https?:\/\//, '');
          var scheme = url.indexOf('https://') === 0 ? 'https' : 'http';
          window.location.href =
            'intent://' + noScheme + '#Intent;scheme=' + scheme + ';package=com.android.chrome;end';
        } else {
          copyAppUrlToClipboard();
        }
      }

      function copyTextFallback(text) {
        var temp = document.createElement('textarea');
        temp.value = text;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.left = '-9999px';
        document.body.appendChild(temp);
        temp.select();
        temp.setSelectionRange(0, text.length);
        var ok = false;
        try {
          ok = document.execCommand('copy');
        } catch (err) {}
        document.body.removeChild(temp);
        return ok;
      }

      // The address this copy is hosted at, so the QR code and share link are right on any site
      var SHARE_APP_URL = /^https?:$/.test(window.location.protocol)
        ? window.location.origin + window.location.pathname.replace(/index\.html$/, '')
        : 'https://dookscremp.github.io/mmf26/';
      function initShareQr() {
        var box = document.getElementById('shareQrBox'),
          label = document.getElementById('shareQrUrl');
        if (label) label.textContent = SHARE_APP_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');
        if (!box || typeof qrcode !== 'function') return;
        var QR_URL = SHARE_APP_URL + '?ref=qr&campaign=qr'; // lets GoatCounter tell scans apart
        var qr = qrcode(0, 'M');
        qr.addData(QR_URL);
        qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
        var svg = box.firstChild;
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'QR code linking to ' + QR_URL);
      }

      function copyText(text) {
        // resolves true once copied
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text).then(
            function () {
              return true;
            },
            function () {
              return copyTextFallback(text);
            }
          );
        }
        return Promise.resolve(copyTextFallback(text));
      }

      function copyShareLink() {
        copyText(SHARE_APP_URL).then(function (copied) {
          var b = document.getElementById('copyShareLinkBtn');
          if (b) {
            b.textContent = copied ? '✓ Link Copied!' : 'Copy Link';
            setTimeout(function () {
              b.textContent = 'Copy Link';
            }, 2200);
          }
          showToast(copied ? 'App link copied!' : 'Could not copy — long-press the link text to copy it.');
        });
      }

      function copyAppUrlToClipboard() {
        copyText(window.location.href).then(function (copied) {
          var copyBtn = document.getElementById('copyAppUrlBtn');
          if (copyBtn)
            copyBtn.textContent = copied
              ? '✓ Link Copied! Paste in Safari / Chrome'
              : 'Link Ready — Copy from Address Bar';
          showToast(
            copied
              ? 'App link copied! Open Chrome or Safari and paste it.'
              : 'Copy the URL from your browser menu to open in Safari/Chrome.'
          );
        });
      }

      function installCard(title, steps, tone) {
        var cls =
          tone === 'warn'
            ? 'bg-[#FDF2F2] border-2 border-[#B91C1C]'
            : 'bg-[var(--bg-sand)] border border-[var(--border-sand)]';
        var tcls = tone === 'warn' ? 'text-[#B91C1C]' : 'text-[var(--ink-espresso)]';
        return (
          '<div class="p-3.5 rounded-2xl ' +
          cls +
          '">' +
          '<p class="font-black ' +
          tcls +
          ' text-xs sm:text-sm">' +
          title +
          '</p>' +
          '<ol class="list-decimal list-inside space-y-1.5 text-xs text-[var(--ink-body)] mt-2">' +
          steps
            .map(function (s) {
              return '<li>' + s + '</li>';
            })
            .join('') +
          '</ol></div>'
        );
      }

      function renderInstallModal(overrideEnv) {
        var bodyEl = document.getElementById('installInstructionsBody');
        var nativeWrap = document.getElementById('nativePromptWrap');
        var detectedEl = document.getElementById('installDetected');
        if (!bodyEl) return;

        var client = detectClient();
        var canNative = !!deferredInstallPrompt && !isStandaloneMode();

        if (nativeWrap) nativeWrap.classList.toggle('hidden', !canNative);

        var selectedEnv = overrideEnv || client.key;

        if (detectedEl) {
          var msg = 'Detected: ' + client.label;
          if (canNative) msg += ' — direct install available';
          else if (client.key === 'ios-safari') msg += ' — use the Share menu';
          else if (client.inApp) msg += ' — open in your browser first';
          detectedEl.textContent = msg;
        }

        var envKeys = [
          'inapp',
          'android-chrome',
          'ios-safari',
          'ios-other',
          'samsung-other',
          'desktop',
          'desktop-other'
        ];
        envKeys.forEach(function (key) {
          var tab = document.getElementById('envTab-' + key);
          if (!tab) return;
          var isSel = key === selectedEnv;
          tab.className = isSel
            ? 'px-2.5 py-2 rounded-xl text-[11px] font-black border border-[var(--ink-espresso)] bg-[var(--ink-espresso)] text-[var(--card-ivory)] shadow-sm'
            : 'px-2.5 py-2 rounded-xl text-[11px] font-extrabold border border-[var(--border-sand)] bg-[var(--bg-sand)] text-[var(--ink-espresso)] hover:bg-[var(--bg-sand-deep)]';
          tab.setAttribute('aria-pressed', isSel ? 'true' : 'false');
        });

        // iPhones keep a Home Screen app's saved plan and offline files apart from the browser's
        var iosSteps = [
          'Open it from your Home Screen <strong>once while you have signal</strong>, so it saves for offline use.',
          'Already hearted acts here? The new app starts empty. Here, go to <strong>Tags &amp; Notes</strong> → <strong>Show Share / Import Code</strong> → <strong>Copy Share Code</strong>. In the new app, open the same box, paste over the code there and tap <strong>Load / Import JSON Code</strong>. Do this for each festival.'
        ];
        var html = '';
        if (selectedEnv === 'inapp') {
          var isAndroid = client.os === 'android';
          html =
            '<div class="p-3.5 rounded-2xl bg-[#FDF2F2] border-2 border-[#B91C1C]">' +
            '<p class="font-black text-[#B91C1C] text-xs sm:text-sm">In-app browser' +
            (client.inApp ? ' (' + escapeHtml(client.inAppName) + ')' : '') +
            " can't install apps</p>" +
            '<p class="text-xs text-[var(--ink-body)] mt-1">These browsers block Home Screen installation and can wipe saved data when closed.</p>' +
            '<ol class="list-decimal list-inside space-y-1.5 text-xs text-[var(--ink-espresso)] mt-2 font-medium">' +
            '<li>Tap the <strong>•••</strong> (or Share) icon in the corner of this screen.</li>' +
            '<li>Choose <strong>Open in Chrome</strong> / <strong>Open in Safari</strong> / <strong>Open in browser</strong>.</li>' +
            '<li>Once it opens in your real browser, tap <strong>Install</strong> again.</li>' +
            '</ol>' +
            (isAndroid
              ? '<button type="button" data-action="open-in-chrome" class="mt-3 w-full py-2.5 px-3 rounded-xl bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-black shadow-sm">Open in Chrome Now</button>'
              : '') +
            '<button type="button" id="copyAppUrlBtn" data-action="copy-app-url" class="mt-2 w-full py-2.5 px-3 rounded-xl bg-[var(--ink-espresso)] hover:bg-[var(--ink-soft)] text-[var(--card-ivory)] text-xs font-black shadow-sm">' +
            'Copy App Link to Paste in Browser' +
            '</button>' +
            '</div>';
        } else if (selectedEnv === 'android-chrome') {
          html = installCard('Android Chrome / Edge / Brave:', [
            'Tap the <strong>⋮</strong> menu (top-right, or bottom-right in Edge).',
            'Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>).',
            "Tap <strong>Install</strong>. Launch Sup' Planner from your Home Screen — it runs full-screen and offline."
          ]);
        } else if (selectedEnv === 'ios-safari') {
          html = installCard('iPhone / iPad — Safari:', [
            'Tap the <strong>Share</strong> button (square with an up arrow) in the toolbar.',
            'Scroll down and tap <strong>Add to Home Screen</strong>. (Keep <strong>Open as Web App</strong> switched on.)',
            'Tap <strong>Add</strong> in the top-right.'
          ].concat(iosSteps));
        } else if (selectedEnv === 'ios-other') {
          html =
            installCard('iPhone / iPad — Chrome, Edge, Firefox:', [
              'iOS 16.4+ : tap <strong>Share</strong> (or the <strong>•••</strong> menu) → <strong>Add to Home Screen</strong> → <strong>Add</strong>.',
              'No <strong>Add to Home Screen</strong> option? Copy the link below and open it in <strong>Safari</strong>, then use Share → Add to Home Screen.'
            ].concat(iosSteps)) +
            '<button type="button" id="copyAppUrlBtn" data-action="copy-app-url" class="w-full py-2.5 px-3 rounded-xl bg-[var(--ink-espresso)] hover:bg-[var(--ink-soft)] text-[var(--card-ivory)] text-xs font-black shadow-sm">Copy App Link for Safari</button>';
        } else if (selectedEnv === 'samsung-other') {
          html = installCard('Samsung Internet / Firefox / other Android browsers:', [
            'Open the browser menu (<strong>≡</strong> at the bottom or <strong>⋮</strong> at the top-right).',
            'Tap <strong>Add page to</strong> → <strong>Home screen</strong> (Firefox: <strong>Install</strong>).',
            'Confirm, then launch it from your Home Screen with no mobile reception needed.'
          ]);
        } else if (selectedEnv === 'desktop') {
          html = installCard('Desktop Chrome / Edge / Brave:', [
            'Click the <strong>Install</strong> icon (monitor with a down arrow) at the right end of the address bar.',
            "Or open the <strong>⋮ / •••</strong> menu → <strong>Install Sup' Planner</strong> (Edge: Apps → Install this site as an app).",
            'It opens in its own window and keeps working offline.'
          ]);
        } else {
          html = installCard('Mac Safari / desktop Firefox:', [
            '<strong>Safari (macOS Sonoma+):</strong> File menu → <strong>Add to Dock…</strong>.',
            "<strong>Firefox desktop</strong> can't install web apps — bookmark this page (<strong>Ctrl/Cmd + D</strong>) and it will still load from cache offline.",
            'For the best experience use Chrome or Edge and tap <strong>Install</strong> again.'
          ]);
        }

        bodyEl.innerHTML = html;
      }

      /* ---------- Melbourne clock and Time Sim ---------- */
      function simSpan(list) {
        if (!list.length || FEST.tba)
          return { startIso: FEST.days[0].date + 'T12:00:00+11:00', spanMins: 60, startLabel: '', endLabel: '' };
        var hour = 3600000;
        var a = Math.floor(Date.parse(list[0].startIso) / hour) * hour;
        var b = Math.max.apply(
          null,
          list.map(function (x) {
            return Date.parse(x.endIso);
          })
        );
        return {
          startIso: new Date(a).toISOString(),
          spanMins: Math.round((b - a) / 60000),
          startLabel: formatMelbourneTime(a),
          endLabel: formatMelbourneTime(b)
        };
      }
      var SIM_CONFIG = {};
      DAY_KEYS.forEach(function (k) {
        SIM_CONFIG[k] = simSpan(
          DEFAULT_SCHEDULE.filter(function (x) {
            return k === 'all' || x.day === k;
          })
        );
      });

      function getEffectiveNowMs() {
        if (simActive) {
          var cfg = SIM_CONFIG[simDay] || SIM_CONFIG.all;
          return Date.parse(cfg.startIso) + simMinutes * 60000;
        }
        return Date.now();
      }

      function formatMelbourneTime(ms) {
        try {
          return new Intl.DateTimeFormat('en-AU', {
            timeZone: 'Australia/Melbourne',
            weekday: 'short',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          }).format(new Date(ms));
        } catch (err) {
          return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        }
      }

      function isLiveMarkerVisible() {
        if (activeView !== 'schedule') return false;
        var marker = document.getElementById('liveNowMarker');
        if (!marker) return false;
        var rect = marker.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return false;
        var dayTabs = document.getElementById('dayTabsBar');
        var headerEl = document.getElementById('appHeader');
        var topBound =
          dayTabs && dayTabs.offsetHeight
            ? dayTabs.getBoundingClientRect().bottom
            : headerEl
              ? headerEl.getBoundingClientRect().bottom
              : 0;
        var bottomNav = document.querySelector('.bottom-nav');
        var bottomBound =
          bottomNav && bottomNav.offsetHeight ? bottomNav.getBoundingClientRect().top : window.innerHeight;
        return rect.bottom > topBound + 20 && rect.top < bottomBound - 20;
      }

      function updateJumpNowVisibility() {
        var jumpBtn = document.getElementById('jumpNowBtn');
        if (!jumpBtn) return;
        jumpBtn.classList.toggle('hidden', !hasLiveTarget || isLiveMarkerVisible());
      }

      function updateClockAndLiveSummary() {
        var nowMs = getEffectiveNowMs();
        var clockEl = document.getElementById('melbourneClockText');
        var summaryEl = document.getElementById('liveStatusSummary');
        var simReadout = document.getElementById('simCurrentReadout');

        var formatted = formatMelbourneTime(nowMs);
        if (clockEl) {
          clockEl.textContent = (simActive ? 'SIM • ' : 'AEDT • ') + formatted;
        }
        if (simReadout) {
          simReadout.textContent = formatted;
        }

        var liveItem = DEFAULT_SCHEDULE.find(function (item) {
          return nowMs >= Date.parse(item.startIso) && nowMs < Date.parse(item.endIso);
        });

        if (!DEFAULT_SCHEDULE.length || FEST.tba) {
          if (summaryEl) summaryEl.textContent = FEST.name + ' lineup is out • set times coming soon';
          hasLiveTarget = false;
          updateJumpNowVisibility();
          return;
        }
        var firstStart = Date.parse(DEFAULT_SCHEDULE[0].startIso);
        var lastEnd = Date.parse(DEFAULT_SCHEDULE[DEFAULT_SCHEDULE.length - 1].endIso);
        var isFestivalWindow = nowMs >= firstStart && nowMs <= lastEnd;

        if (liveItem) {
          if (summaryEl) summaryEl.textContent = 'LIVE NOW: ' + liveItem.name;
          hasLiveTarget = true;
        } else if (nowMs < firstStart) {
          if (summaryEl)
            summaryEl.textContent =
              (isNaN(FEST.gatesMs) ? 'First up ' : 'Gates Open ') +
              FEST.days[0].name.slice(0, 3) +
              ' ' +
              FEST.days[0].short +
              ' • ' +
              DEFAULT_SCHEDULE[0].name +
              ' ' +
              formatMelbourneTime(firstStart).replace(/^\S+ /, '').toUpperCase();
          hasLiveTarget = false;
        } else if (isFestivalWindow) {
          var nextItem = DEFAULT_SCHEDULE.find(function (item) {
            return Date.parse(item.startIso) > nowMs;
          });
          if (summaryEl) {
            summaryEl.textContent = nextItem
              ? 'Up Next: ' + nextItem.name + ' (' + nextItem.timeText.split('–')[0].trim() + ')'
              : "Changeover in the Sup'";
          }
          hasLiveTarget = true;
        } else {
          if (summaryEl) summaryEl.textContent = FEST.name + ' Wrapped • Drive Safely Home';
          hasLiveTarget = false;
        }
        updateJumpNowVisibility();
      }

      function syncSimControlsUI() {
        var activeBtn = document.getElementById('simToggleActiveBtn');
        if (activeBtn) {
          if (simActive) {
            activeBtn.textContent = 'Disable Sim';
            activeBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-black bg-[#C81E1E] text-white';
          } else {
            activeBtn.textContent = 'Enable Sim';
            activeBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-600 text-white';
          }
        }

        DAY_KEYS.forEach(function (d) {
          var btn = document.getElementById('simDay' + d.charAt(0).toUpperCase() + d.slice(1));
          if (!btn) return;
          if (simDay === d) {
            btn.className =
              'py-1.5 px-2 rounded-xl text-xs font-extrabold border border-[var(--accent-ochre)] bg-[var(--accent-ochre)] text-[var(--ink-espresso)]';
          } else {
            btn.className = 'py-1.5 px-2 rounded-xl text-xs font-bold border border-white/20 bg-white/10 text-white';
          }
        });

        var cfg = SIM_CONFIG[simDay] || SIM_CONFIG.all;
        var slider = document.getElementById('simSlider');
        var startLbl = document.getElementById('simRangeStart');
        var endLbl = document.getElementById('simRangeEnd');
        if (slider) {
          slider.max = String(cfg.spanMins);
          if (simMinutes > cfg.spanMins) simMinutes = Math.floor(cfg.spanMins / 2);
          slider.value = String(simMinutes);
        }
        if (startLbl) startLbl.textContent = cfg.startLabel;
        if (endLbl) endLbl.textContent = cfg.endLabel;
      }

      /* ---------- filters and counts ---------- */
      function escapeHtml(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function updateLegendCountsAndChips() {
        var counts = {
          all: DEFAULT_SCHEDULE.length,
          ticked: 0,
          veryhigh: 0,
          high: 0,
          modhigh: 0,
          neutral: 0,
          low: 0,
          break: 0
        };

        DEFAULT_SCHEDULE.forEach(function (item) {
          var t = state.tiers[item.id] || item.tier;
          if (Object.prototype.hasOwnProperty.call(counts, t)) {
            counts[t] += 1;
          }
          if (state.ticked[item.id]) {
            counts.ticked += 1;
          }
        });

        Object.keys(counts).forEach(function (key) {
          var countEl = document.getElementById('count-' + key);
          if (countEl) countEl.textContent = '(' + counts[key] + ')';

          var chipEl = document.getElementById('chip-' + key);
          if (chipEl) {
            chipEl.className = 'filter-chip' + (activeFilters.has(key) ? ' active-' + key : '');
          }
        });

        var planCounter = document.getElementById('myPlanCounter');
        if (planCounter) {
          planCounter.textContent = counts.ticked + ' Hearted';
        }
      }

      function itemMatchesActiveFilters(item) {
        var searchInput = document.getElementById('scheduleSearchInput');
        var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
        if (query) {
          var noteText = (state.notes[item.id] || '').toLowerCase();
          var hay = (item.name + ' ' + item.genre + ' ' + noteText + ' ' + item.timeText).toLowerCase();
          if (hay.indexOf(query) === -1) return false;
        }

        if (activeFilters.has('all')) return true;

        // several chips = OR: show anything that matches at least one of them (the search box still narrows the result)
        if (activeFilters.has('ticked') && state.ticked[item.id]) return true;
        return activeFilters.has(state.tiers[item.id] || item.tier);
      }

      /* ---------- draw the timetable and Tags & Notes screens ---------- */
      function renderSchedule() {
        var container = document.getElementById('scheduleListContainer');
        var titleEl = document.getElementById('dayHeadingTitle');
        var subEl = document.getElementById('dayHeadingSubtitle');
        if (!container) return;

        DAY_KEYS.forEach(function (d) {
          var tab = document.getElementById('dayTab' + d.charAt(0).toUpperCase() + d.slice(1));
          if (!tab) return;
          if (activeDay === d) {
            tab.className =
              'py-2.5 px-1.5 min-h-[3.1rem] rounded-2xl border-2 border-[var(--ink-espresso)] bg-[var(--ink-espresso)] text-[var(--card-ivory)] text-center transition font-extrabold text-xs sm:text-sm shadow-sm';
          } else {
            tab.className =
              'py-2.5 px-1.5 min-h-[3.1rem] rounded-2xl border-2 border-[var(--border-sand)] bg-[var(--card-ivory)] text-[var(--ink-espresso)] hover:bg-[var(--bg-sand-deep)] text-center transition font-extrabold text-xs sm:text-sm';
          }
        });

        var info = FEST.tba
          ? {
              title: 'The Lineup — ' + FEST.range,
              subtitle: 'Tap the heart on the acts you want to see. Set times are not out yet.'
            }
          : DAY_INFO[activeDay] || DAY_INFO.all;
        if (titleEl) titleEl.textContent = info.title;
        if (subEl) subEl.textContent = info.subtitle;

        var nowMs = getEffectiveNowMs();
        var visibleItems = DEFAULT_SCHEDULE.filter(function (item) {
          var dayMatch = activeDay === 'all' || item.day === activeDay;
          return dayMatch && itemMatchesActiveFilters(item);
        });

        if (!DEFAULT_SCHEDULE.length) {
          container.innerHTML =
            '<div class="col-span-full bg-[var(--card-ivory)] rounded-2xl border border-[var(--border-sand)] p-6 text-center">' +
            '<p class="text-sm font-black text-[var(--ink-espresso)]">Set times for ' +
            escapeHtml(FEST.name) +
            ' are not out yet.</p>' +
            '<p class="text-xs text-[var(--ink-muted)] mt-1">They will appear here after an update. Pick another festival at the top of the screen.</p></div>';
          updateJumpNowVisibility();
          return;
        }

        if (visibleItems.length === 0) {
          container.innerHTML =
            '<div class="col-span-full bg-[var(--card-ivory)] rounded-2xl border border-[var(--border-sand)] p-6 text-center">' +
            '<p class="text-sm font-black text-[var(--ink-espresso)]">No sets match your active filters' +
            (activeDay === 'all' ? '.' : ' on this day.') +
            '</p>' +
            '<p class="text-xs text-[var(--ink-muted)] mt-1">Tap <strong>All Sets</strong> in the filter bar above or clear your search box.</p>' +
            '</div>';
          return;
        }

        var htmlParts = [];
        var nowDividerInserted = false;
        var lastRenderedDay = null;
        var rangeFirstStart = Date.parse(visibleItems[0].startIso);
        var rangeLastEnd = Date.parse(visibleItems[visibleItems.length - 1].endIso);

        visibleItems.forEach(function (item) {
          var startMs = Date.parse(item.startIso);
          var endMs = Date.parse(item.endIso);
          var tier = state.tiers[item.id] || item.tier;
          var note = Object.prototype.hasOwnProperty.call(state.notes, item.id) ? state.notes[item.id] : item.note;
          var isTicked = !!state.ticked[item.id];
          var isLive = nowMs >= startMs && nowMs < endMs;
          var isPast = nowMs >= endMs;

          if (activeDay === 'all' && !ONE_DAY && item.day !== lastRenderedDay) {
            lastRenderedDay = item.day;
            var sectionInfo = DAY_INFO[item.day];
            if (sectionInfo) {
              htmlParts.push(
                '<div class="pt-2 pb-0.5 col-span-full">' +
                  '<div class="px-3.5 py-2.5 rounded-2xl bg-[var(--ink-espresso)] text-[var(--card-ivory)] border-l-4 border-[var(--accent-ochre)] shadow-sm">' +
                  '<div class="font-editorial text-sm sm:text-base font-black leading-tight">' +
                  escapeHtml(sectionInfo.title) +
                  '</div>' +
                  '<div class="text-[11px] text-[var(--on-dark)] font-medium mt-0.5">' +
                  escapeHtml(sectionInfo.subtitle) +
                  '</div>' +
                  '</div>' +
                  '</div>'
              );
            }
          }

          if (!nowDividerInserted && !isLive && !isPast && nowMs >= rangeFirstStart && nowMs <= rangeLastEnd) {
            nowDividerInserted = true;
            htmlParts.push(
              '<div id="liveNowMarker" class="flex items-center gap-2 py-1 col-span-full">' +
                '<span class="px-2.5 py-0.5 rounded-full bg-[#C81E1E] text-white text-[11px] font-extrabold flex items-center gap-1.5 shadow-sm">' +
                '<span class="w-2 h-2 rounded-full bg-white live-pulse-dot"></span>' +
                '<span>NOW • ' +
                escapeHtml(formatMelbourneTime(nowMs)) +
                '</span>' +
                '</span>' +
                '<div class="flex-1 h-0.5 bg-[#C81E1E]/50 rounded-full"></div>' +
                '</div>'
            );
          }

          if (isLive) nowDividerInserted = true;

          var cardClasses = 'set-card tier-' + tier + (isLive ? ' is-live' : '') + (isPast ? ' is-past' : '');
          var badgeHtml =
            '<span class="tier-badge badge-' +
            tier +
            '">' +
            (tier === 'veryhigh' ? getBootBadgeSvg() : '') +
            '<span>' +
            escapeHtml(TIER_LABELS[tier] || tier) +
            '</span>' +
            '</span>';

          var liveBadgeHtml = isLive
            ? '<span class="px-2 py-0.5 rounded-full bg-[#C81E1E] text-white text-[10px] font-black uppercase tracking-wider">LIVE</span>'
            : '';

          var progressHtml = '';
          if (isLive) {
            var pct = Math.max(2, Math.min(99, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100)));
            progressHtml =
              '<div class="mt-2.5 pt-2 border-t border-[#C81E1E]/25">' +
              '<div class="flex items-center justify-between text-[11px] font-extrabold text-[#C81E1E] mb-1">' +
              '<span>ON STAGE NOW</span>' +
              '<span>' +
              pct +
              '% elapsed</span>' +
              '</div>' +
              '<div class="w-full h-2 rounded-full bg-[#C81E1E]/15 overflow-hidden">' +
              '<div class="h-full rounded-full bg-[#C81E1E]" style="width:' +
              pct +
              '%"></div>' +
              '</div>' +
              '</div>';
          }

          htmlParts.push(
            '<article data-item-id="' +
              item.id +
              '" ' +
              (item.effect ? 'data-effect="' + escapeHtml(item.effect) + '" ' : '') +
              (isLive ? 'id="liveNowMarker" ' : '') +
              'class="' +
              cardClasses +
              '">' +
              (tier === 'veryhigh' ? getBootWatermarkSvg() : '') +
              '<div class="flex items-start justify-between gap-3 relative z-10">' +
              '<div class="min-w-0 flex-1">' +
              '<div class="flex items-center gap-1.5 flex-wrap mb-1">' +
              '<span class="text-xs sm:text-[13px] font-extrabold text-[var(--ink-espresso)]">' +
              escapeHtml(item.timeText) +
              '</span>' +
              badgeHtml +
              liveBadgeHtml +
              '</div>' +
              '<h3 class="act-title font-editorial text-base sm:text-lg font-black text-[var(--ink-espresso)] leading-snug">' +
              escapeHtml(item.name) +
              '</h3>' +
              '<div class="text-xs font-bold text-[var(--ink-muted)] mt-0.5">' +
              escapeHtml(item.genre) +
              '</div>' +
              (note
                ? '<p class="text-xs text-[var(--ink-body)] mt-1.5 leading-relaxed whitespace-pre-line">' +
                  escapeHtml(note) +
                  '</p>'
                : '') +
              (item.link
                ? '<a class="set-link" href="' +
                  escapeHtml(item.link) +
                  '" target="_blank" rel="noopener noreferrer" aria-label="Listen to ' +
                  escapeHtml(item.name) +
                  '">▶ ' +
                  (/^https:\/\/([\w-]+\.)?soundcloud\.com\//.test(item.link)
                    ? 'Listen on SoundCloud'
                    : /^https:\/\/([\w-]+\.)?(youtube\.com|youtu\.be)\//.test(item.link)
                      ? 'Listen on YouTube'
                      : 'Listen') +
                  '</a>'
                : '') +
              '</div>' +
              '<button type="button" data-action="toggle-tick" data-id="' +
              item.id +
              '" aria-pressed="' +
              (isTicked ? 'true' : 'false') +
              '" aria-label="Heart ' +
              escapeHtml(item.name) +
              '" class="plan-check-btn' +
              (isTicked ? ' checked' : '') +
              '">' +
              '<svg viewBox="0 0 24 24" class="w-6 h-6" fill="' +
              (isTicked ? 'currentColor' : 'none') +
              '" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true">' +
              '<path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2z"></path>' +
              '</svg>' +
              '</button>' +
              '</div>' +
              progressHtml +
              '</article>'
          );
        });

        container.innerHTML = htmlParts.join('');
        updateJumpNowVisibility();
      }

      function renderCustomize() {
        var container = document.getElementById('customizeListContainer');
        if (!container) return;

        DAY_KEYS.forEach(function (d) {
          var btn = document.getElementById('custFilter-' + d);
          if (!btn) return;
          if (customDayFilter === d) {
            btn.className =
              'px-2 py-2.5 rounded-xl text-xs font-extrabold bg-[var(--ink-espresso)] text-white border border-[var(--ink-espresso)]';
          } else {
            btn.className =
              'px-2 py-2.5 rounded-xl text-xs font-bold bg-[var(--bg-sand)] text-[var(--ink-espresso)] border border-[var(--border-sand)]';
          }
        });

        var searchInput = document.getElementById('customSearchInput');
        var query = searchInput ? searchInput.value.trim().toLowerCase() : '';

        var filtered = DEFAULT_SCHEDULE.filter(function (item) {
          if (customDayFilter !== 'all' && item.day !== customDayFilter) return false;
          if (!query) return true;
          var noteText = (state.notes[item.id] || '').toLowerCase();
          return (item.name + ' ' + item.genre + ' ' + noteText).toLowerCase().indexOf(query) !== -1;
        });

        if (filtered.length === 0) {
          container.innerHTML =
            '<div class="col-span-full bg-[var(--card-ivory)] rounded-2xl border border-[var(--border-sand)] p-6 text-center text-xs sm:text-sm font-bold text-[var(--ink-muted)]">' +
            'No matching sets found in this filter.' +
            '</div>';
          return;
        }

        var tagOptions = [
          { key: 'veryhigh', label: 'The Boot' },
          { key: 'high', label: 'Front & Centre' },
          { key: 'modhigh', label: 'Worth a Wander' },
          { key: 'neutral', label: 'Maybe / Wildcard' },
          { key: 'low', label: 'Not My Vibe' },
          { key: 'break', label: 'Festival Traditions' }
        ];

        var dayShort = {};
        FEST.days.forEach(function (d) {
          dayShort[d.id] = d.name.slice(0, 3) + ' ' + d.dom;
        });

        // iPhones and iPads have no corner handle to drag
        var resizeTip =
          detectClient().os === 'ios'
            ? ''
            : '<span class="text-[10px] font-semibold text-[#7A6A5E]">Drag bottom-right corner to resize</span>';

        var htmlParts = filtered.map(function (item) {
          var currentTier = state.tiers[item.id] || item.tier;
          var currentNote = Object.prototype.hasOwnProperty.call(state.notes, item.id)
            ? state.notes[item.id]
            : item.note;

          var pillsHtml = tagOptions
            .map(function (opt) {
              var isSelected = currentTier === opt.key;
              return (
                '<button type="button" data-action="set-tier" data-id="' +
                item.id +
                '" data-tier="' +
                opt.key +
                '" class="cust-tier-btn' +
                (isSelected ? ' selected-' + opt.key : '') +
                '">' +
                escapeHtml(opt.label) +
                '</button>'
              );
            })
            .join('');

          return (
            '<div class="bg-[var(--card-ivory)] rounded-2xl border-2 border-[var(--border-sand)] p-3.5 shadow-sm">' +
            '<div class="flex items-start justify-between gap-2 mb-2">' +
            '<div>' +
            '<span class="text-[11px] font-black uppercase tracking-wider text-[var(--ink-muted)]">' +
            (FEST.tba ? '' : dayShort[item.day] + ' • ') +
            escapeHtml(item.timeText) +
            '</span>' +
            '<h3 class="font-editorial text-base font-black text-[var(--ink-espresso)] leading-snug">' +
            escapeHtml(item.name) +
            '</h3>' +
            '<div class="text-xs font-semibold text-[var(--ink-muted)]">' +
            escapeHtml(item.genre) +
            '</div>' +
            '</div>' +
            '<span class="tier-badge badge-' +
            currentTier +
            '">' +
            escapeHtml(TIER_LABELS[currentTier]) +
            '</span>' +
            '</div>' +
            '<div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 my-2.5">' +
            pillsHtml +
            '</div>' +
            '<div>' +
            '<div class="flex items-center justify-between gap-2 mb-1">' +
            '<label for="note-area-' +
            item.id +
            '" class="block text-[11px] font-extrabold text-[var(--ink-muted)]">Personal Note:</label>' +
            resizeTip +
            '</div>' +
            '<textarea id="note-area-' +
            item.id +
            '" rows="3" data-note-id="' +
            item.id +
            '" placeholder="Add your own note for this set..." class="cust-note-input">' +
            escapeHtml(currentNote) +
            '</textarea>' +
            '</div>' +
            '</div>'
          );
        });

        container.innerHTML = htmlParts.join('');
      }

      function renderAll() {
        updateClockAndLiveSummary();
        updateLegendCountsAndChips();
        if (activeView === 'schedule') {
          renderSchedule();
        } else {
          renderCustomize();
        }
        var sharePanel = document.getElementById('shareJsonPanel');
        if (sharePanel && !sharePanel.classList.contains('hidden')) {
          populateShareJsonTextarea();
        }
      }

      /* ---------- share / backup codes ---------- */
      function buildShareJsonPayload() {
        var shared = buildSharedData();
        return {
          app: SHARE_APP_ID,
          ticks: shared.ticks,
          custom: shared.custom
        };
      }

      function populateShareJsonTextarea() {
        var ta = document.getElementById('shareJsonTextarea');
        if (!ta) return;
        ta.value = JSON.stringify(buildShareJsonPayload());
      }

      function handleCopyShareJson() {
        var ta = document.getElementById('shareJsonTextarea');
        if (!ta) return;
        if (!ta.value.trim()) populateShareJsonTextarea();
        copyText(ta.value).then(function (copied) {
          showToast(copied ? 'Share JSON code copied to clipboard!' : 'Select and copy the JSON text from the box.');
        });
      }

      function handleNativeShareJson() {
        var ta = document.getElementById('shareJsonTextarea');
        if (!ta) return;
        if (!ta.value.trim()) {
          populateShareJsonTextarea();
        }
        var payloadStr = ta.value;
        if (navigator.share) {
          navigator
            .share({
              title: FEST.name + " • My Sup' Planner Picks",
              text: payloadStr
            })
            .catch(function () {});
        }
      }

      function handleImportShareJson() {
        var ta = document.getElementById('shareJsonTextarea');
        if (!ta) return;
        var raw = ta.value.trim();
        if (!raw) {
          showToast('Paste a JSON share code into the box first.');
          return;
        }

        var parsed = null;
        try {
          parsed = JSON.parse(raw);
        } catch (err) {
          showToast('Invalid JSON code — check that the full code was pasted.');
          return;
        }

        if (!parsed || typeof parsed !== 'object') {
          showToast('Invalid share code format.');
          return;
        }

        if (parsed.app && parsed.app !== SHARE_APP_ID) {
          showToast('That code is for a different festival. Switch festival at the top first.');
          return;
        }

        var ticks, custom;
        if (
          parsed.app === SHARE_APP_ID ||
          Array.isArray(parsed.ticks) ||
          (parsed.custom && typeof parsed.custom === 'object')
        ) {
          // Current share code
          ticks = parsed.ticks;
          custom = parsed.custom && typeof parsed.custom === 'object' ? parsed.custom : undefined;
        } else if (parsed.overrides || parsed.tiers || parsed.notes || parsed.ticked) {
          // Older MMF-only codes
          var legacy = legacyToShared(parsed);
          ticks = legacy.ticks;
          custom = legacy.custom;
        } else {
          showToast('Invalid share code.');
          return;
        }

        applySharedData(ticks, custom);
        saveState();
        renderAll();
        showToast('Loaded lineup & picks!');
      }

      /* ---------- confirm dialog ---------- */
      function openConfirmModal(type) {
        pendingConfirmType = type;
        var modal = document.getElementById('confirmActionModal');
        var titleEl = document.getElementById('confirmModalTitle');
        var bodyEl = document.getElementById('confirmModalBody');
        var proceedBtn = document.getElementById('confirmModalProceedBtn');
        if (!modal || !titleEl || !bodyEl || !proceedBtn) return;

        if (type === 'blank') {
          titleEl.textContent = 'Clear All Tags (Blank Slate)?';
          bodyEl.textContent =
            'This will set every non-tradition act to Maybe / Wildcard so you can tag the lineup from scratch. Your personal notes and hearts will stay untouched.';
          proceedBtn.textContent = 'Yes, Clear All Tags';
          proceedBtn.className =
            'px-4 py-2.5 rounded-xl bg-[#B45309] hover:bg-[#92400E] text-xs sm:text-sm font-black text-[var(--card-ivory)] shadow-sm';
        }

        modal.classList.remove('hidden');
      }

      function closeConfirmModal() {
        pendingConfirmType = null;
        var modal = document.getElementById('confirmActionModal');
        if (modal) modal.classList.add('hidden');
      }

      function executeConfirmedAction() {
        var actionType = pendingConfirmType;
        closeConfirmModal();

        if (actionType === 'blank') {
          DEFAULT_SCHEDULE.forEach(function (item) {
            if (item.tier !== 'break') {
              state.tiers[item.id] = 'neutral';
            }
          });
          saveState();
          renderAll();
          showToast('All tags cleared to Maybe / Wildcard (Blank Slate)!');
        }
      }

      /* ---------- taps and typing ---------- */
      var VIEWS = {
        schedule: { view: 'scheduleView', nav: 'navScheduleBtn' },
        customize: { view: 'customizeView', nav: 'navCustomizeBtn' },
        info: { view: 'infoView', nav: 'navInfoBtn' }
      };
      var NAV_ON =
        'py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition bg-[var(--ink-espresso)] text-[var(--card-ivory)] shadow-sm';
      var NAV_OFF =
        'py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition text-[var(--ink-espresso)] hover:bg-white/50';

      function byId(id) {
        return document.getElementById(id);
      }
      function show(id, on) {
        var node = byId(id);
        if (node) node.classList.toggle('hidden', !on);
      }

      function showView(view) {
        activeView = view;
        Object.keys(VIEWS).forEach(function (k) {
          show(VIEWS[k].view, k === view);
          var nav = byId(VIEWS[k].nav);
          if (nav) nav.className = k === view ? NAV_ON : NAV_OFF;
        });
        syncNavUI();
        renderAll();
      }

      // the ✕ inside a search box shows only while there is something to clear
      function clearSearch(inputId, buttonId) {
        var input = byId(inputId);
        if (input) input.value = '';
        show(buttonId, false);
      }

      function toggleFilter(name) {
        if (name === 'all') {
          activeFilters.clear();
        } else {
          activeFilters.delete('all');
          if (activeFilters.has(name)) activeFilters.delete(name);
          else activeFilters.add(name);
        }
        if (!activeFilters.size) activeFilters.add('all');
        updateLegendCountsAndChips();
        renderSchedule();
      }

      function toggleHeart(id) {
        if (state.ticked[id]) delete state.ticked[id];
        else state.ticked[id] = true;
        saveState();
        updateLegendCountsAndChips();
        renderSchedule();
      }

      function setTier(id, tier) {
        if (!id || !tier) return;
        var movedFrom = null;
        if (tier === 'veryhigh') {
          // only one act can hold The Boot
          DEFAULT_SCHEDULE.forEach(function (item) {
            if (item.id !== id && state.tiers[item.id] === 'veryhigh') {
              state.tiers[item.id] = 'high';
              movedFrom = item.name;
            }
          });
        }
        state.tiers[id] = tier;
        saveState();
        renderAll();
        if (tier !== 'veryhigh') return;
        var act = DEFAULT_SCHEDULE.find(function (x) {
          return x.id === id;
        });
        var name = act ? act.name : id;
        showToast(
          movedFrom
            ? 'The Boot moved to ' + name + ' (' + movedFrom + ' → Front & Centre)'
            : 'The Boot awarded to ' + name + '!'
        );
      }

      function jumpToNow() {
        if (activeView !== 'schedule') showView('schedule');
        var nowMs = getEffectiveNowMs();
        var target =
          DEFAULT_SCHEDULE.find(function (item) {
            return nowMs >= Date.parse(item.startIso) && nowMs < Date.parse(item.endIso);
          }) ||
          DEFAULT_SCHEDULE.find(function (item) {
            return Date.parse(item.startIso) > nowMs;
          });
        if (target && activeDay !== 'all' && activeDay !== target.day) {
          activeDay = target.day;
          renderSchedule();
        }
        if (!byId('liveNowMarker')) {
          // hidden by a filter or a search: clear both
          activeFilters.clear();
          activeFilters.add('all');
          clearSearch('scheduleSearchInput', 'clearScheduleSearchBtn');
          updateLegendCountsAndChips();
          renderSchedule();
        }
        var marker = byId('liveNowMarker');
        if (marker) marker.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      function toggleFilterPanel() {
        var grid = byId('legendFilterGrid'),
          button = byId('toggleFiltersBtn');
        if (!grid) return;
        var nowHidden = grid.classList.toggle('hidden');
        if (button) {
          button.textContent = nowHidden ? 'Filters' : 'Hide';
          button.setAttribute('aria-expanded', nowHidden ? 'false' : 'true');
        }
        requestAnimationFrame(updateHeaderHeightVar);
      }

      function toggleSharePanel() {
        var panel = byId('shareJsonPanel'),
          button = byId('toggleSharePanelBtn');
        if (!panel) return;
        var opening = panel.classList.contains('hidden');
        panel.classList.toggle('hidden');
        if (button) button.textContent = opening ? 'Hide Share / Import Code' : 'Show Share / Import Code';
        if (navigator.share) show('nativeShareJsonBtn', true);
        if (opening) populateShareJsonTextarea();
      }

      function setSim(changes) {
        if (changes.day) {
          simDay = changes.day;
          simMinutes = Math.floor((SIM_CONFIG[simDay] || SIM_CONFIG.all).spanMins / 2);
        }
        simActive = changes.active;
        syncSimControlsUI();
        renderAll();
      }

      // Every button with data-action="name" runs ACTIONS.name(button)
      var ACTIONS = {
        'switch-view': function (btn) {
          showView(btn.getAttribute('data-view'));
          window.scrollTo({ top: 0, behavior: 'auto' });
        },
        'scroll-top': function () {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        'select-day': function (btn) {
          activeDay = btn.getAttribute('data-day') || 'all';
          renderSchedule();
        },
        'jump-now': jumpToNow,

        'toggle-filters': toggleFilterPanel,
        'toggle-filter': function (btn) {
          toggleFilter(btn.getAttribute('data-filter'));
        },
        'clear-schedule-search': function () {
          clearSearch('scheduleSearchInput', 'clearScheduleSearchBtn');
          renderSchedule();
        },
        'toggle-tick': function (btn) {
          toggleHeart(btn.getAttribute('data-id'));
        },

        'set-tier': function (btn) {
          setTier(btn.getAttribute('data-id'), btn.getAttribute('data-tier'));
        },
        'custom-day-filter': function (btn) {
          customDayFilter = btn.getAttribute('data-day') || 'all';
          renderCustomize();
        },
        'clear-custom-search': function () {
          clearSearch('customSearchInput', 'clearCustomSearchBtn');
          renderCustomize();
        },
        'prompt-blank-slate': function () {
          openConfirmModal('blank');
        },
        'close-confirm-modal': closeConfirmModal,
        'lock-festival': function () {
          try {
            localStorage.removeItem(UNLOCKED_KEY + FEST.raw.id);
          } catch (err) {}
          window.location.href = '../';
        },
        'close-password': function () {
          show('passwordModal', false);
        },
        'close-save-bar': hideSaveBar,
        'execute-confirmed-action': executeConfirmedAction,

        'toggle-share-panel': toggleSharePanel,
        'refresh-share-json': function () {
          populateShareJsonTextarea();
          showToast('Generated latest JSON share code!');
        },
        'copy-share-json': handleCopyShareJson,
        'native-share-json': handleNativeShareJson,
        'import-share-json': handleImportShareJson,

        'open-share-qr': function () {
          if (navigator.share) show('nativeShareLinkBtn', true);
          show('shareQrModal', true);
        },
        'close-share-qr': function () {
          show('shareQrModal', false);
        },
        'copy-share-link': copyShareLink,
        'native-share-link': function () {
          if (!navigator.share) return;
          navigator
            .share({
              title: "Sup' Planner",
              text: 'Offline pocket timetable for ' + FEST.name + ' (' + FEST.range + ')',
              url: SHARE_APP_URL
            })
            .catch(function () {});
        },

        'open-guide': function () {
          show('guideModal', true);
        },
        'close-guide': function () {
          show('guideModal', false);
        },

        'open-install': function () {
          if (isStandaloneMode()) {
            showToast('Already installed — you are running the app ✓');
            return;
          }
          if (promptNativeInstall()) return; // one tap: the browser's own install prompt, when it has one
          renderInstallModal();
          show('installModal', true);
        },
        'close-install': function () {
          show('installModal', false);
        },
        'switch-install-env': function (btn) {
          renderInstallModal(btn.getAttribute('data-env'));
        },
        'trigger-native-install': function () {
          show('installModal', false);
          promptNativeInstall();
        },
        'dismiss-install-banner': dismissInstallBanner,
        'open-in-chrome': openInChromeIntent,
        'copy-app-url': copyAppUrlToClipboard,

        'toggle-sim-drawer': function () {
          var drawer = byId('simDrawer');
          if (drawer) {
            drawer.classList.toggle('hidden');
            syncSimControlsUI();
          }
        },
        'toggle-sim-active': function () {
          setSim({ active: !simActive });
        },
        'sim-day': function (btn) {
          setSim({ active: true, day: btn.getAttribute('data-day') || 'all' });
        },

        'open-map-fullscreen': function () {
          setMapFull(true);
        },
        'close-map-fullscreen': function () {
          setMapFull(false);
        },
        'toggle-ants': toggleAnts
      };

      document.addEventListener('click', function (e) {
        if (e.target && e.target.classList && e.target.classList.contains('modal-backdrop')) {
          // tap outside a dialog
          e.target.classList.add('hidden');
          pendingConfirmType = null;
          return;
        }
        var btn = e.target.closest('[data-action]');
        var run = btn && ACTIONS[btn.getAttribute('data-action')];
        if (run) run(btn);
      });

      // search boxes, personal notes and the Time Sim slider
      document.addEventListener('input', function (e) {
        var target = e.target;
        if (!target) return;
        if (target.id === 'scheduleSearchInput') {
          show('clearScheduleSearchBtn', !!target.value.trim());
          renderSchedule();
        } else if (target.id === 'customSearchInput') {
          show('clearCustomSearchBtn', !!target.value.trim());
          renderCustomize();
        } else if (target.hasAttribute('data-note-id')) {
          state.notes[target.getAttribute('data-note-id')] = target.value;
          saveState();
        } else if (target.id === 'simSlider') {
          simMinutes = parseInt(target.value, 10) || 0;
          simActive = true;
          syncSimControlsUI();
          updateClockAndLiveSummary();
          if (activeView === 'schedule') renderSchedule();
        }
      });

      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        show('passwordModal', false);
        closeConfirmModal();
        ['guideModal', 'installModal', 'shareQrModal'].forEach(function (id) {
          show(id, false);
        });
      });

      window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferredInstallPrompt = e;
        updateInstallButtonVisibility();
        var imOpen = document.getElementById('installModal');
        if (imOpen && !imOpen.classList.contains('hidden')) renderInstallModal();
      });
      if (earlyInstallEvent) {
        deferredInstallPrompt = earlyInstallEvent;
      }

      window.addEventListener('appinstalled', function () {
        deferredInstallPrompt = null;
        updateInstallButtonVisibility();
        showToast("App installed for offline Sup' use!");
      });

      try {
        var dmq = window.matchMedia('(display-mode: standalone)');
        var onDm = function () {
          updateInstallButtonVisibility();
        };
        if (dmq.addEventListener) dmq.addEventListener('change', onDm);
        else if (dmq.addListener) dmq.addListener(onDm);
      } catch (err) {}

      /* ---------------- Gates Open -> Smoking Ceremony countdown ---------------- */
      var GATES_OPEN_MS = FEST.gatesMs;
      var FIRST_SET = DEFAULT_SCHEDULE[0];

      function pad2(n) {
        return n < 10 ? '0' + n : String(n);
      }

      function updateCountdown() {
        var card = document.getElementById('countdownCard');
        if (!card) return;
        var now = getEffectiveNowMs();
        var smokingMs = FEST.tba ? FEST.musicMs : FIRST_SET ? Date.parse(FIRST_SET.startIso) : NaN;
        var firstName = FEST.tba ? 'Music starts' : FIRST_SET ? FIRST_SET.name : '';
        var target, phase;

        if (!FIRST_SET || isNaN(smokingMs)) {
          card.classList.add('hidden');
          return;
        }
        var when = function (ms) {
          // "Friday, 11 December • 8:00 AM"
          var f = function (o) {
            o.timeZone = 'Australia/Melbourne';
            return new Intl.DateTimeFormat('en-AU', o).format(new Date(ms));
          };
          return (
            f({ weekday: 'long' }) +
            ', ' +
            f({ day: 'numeric', month: 'long' }) +
            ' • ' +
            f({ hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()
          );
        };
        if (now < GATES_OPEN_MS) {
          target = GATES_OPEN_MS;
          phase = 'gates';
        } else if (now < smokingMs) {
          target = smokingMs;
          phase = 'smoking';
        } else {
          card.classList.add('hidden');
          return;
        }
        card.classList.remove('hidden');

        var kicker = document.getElementById('cdKicker');
        var title = document.getElementById('cdTitle');
        var sub = document.getElementById('cdSub');
        var badge = document.getElementById('cdBadge');
        if (phase === 'gates') {
          if (kicker) kicker.textContent = 'Countdown to ' + FEST.name;
          if (title) title.textContent = 'Gates Open';
          if (sub) sub.textContent = when(GATES_OPEN_MS);
          if (badge) badge.textContent = 'Melbourne time (AEDT)';
        } else {
          // with no gates time, this one countdown runs all the way to the first set
          var noGates = isNaN(GATES_OPEN_MS);
          if (kicker) kicker.textContent = noGates ? 'Countdown to ' + FEST.name : 'Gates are open! Next up';
          if (title) title.textContent = firstName;
          if (sub) sub.textContent = when(smokingMs) + (FEST.raw.place ? ' at ' + FEST.raw.place : " in the Sup'");
          if (badge) badge.textContent = noGates ? 'Melbourne time (AEDT)' : 'Opens the music';
        }

        var diff = Math.max(0, Math.floor((target - now) / 1000));
        var d = Math.floor(diff / 86400);
        var h = Math.floor((diff % 86400) / 3600);
        var mi = Math.floor((diff % 3600) / 60);
        var s = diff % 60;
        var set = function (id, v) {
          var el = document.getElementById(id);
          if (el && el.textContent !== v) el.textContent = v;
        };
        set('cdDays', String(d));
        set('cdHours', pad2(h));
        set('cdMins', pad2(mi));
        set('cdSecs', pad2(s));
        card.setAttribute(
          'aria-label',
          (phase === 'gates' ? 'Gates open' : firstName) + ' in ' + d + ' days ' + h + ' hours ' + mi + ' minutes'
        );
      }

      function updateStatusMarquee() {
        var vp = document.getElementById('liveStatusViewport');
        var inner = document.getElementById('liveStatusSummary');
        if (!vp || !inner) return;
        var dist = inner.scrollWidth - vp.clientWidth;
        if (dist > 2) {
          vp.style.setProperty('--scroll-dist', Math.ceil(dist + 6) + 'px');
          vp.style.setProperty('--scroll-dur', Math.max(7, Math.round(dist / 22) + 5) + 's');
          vp.classList.add('is-overflowing');
        } else {
          vp.classList.remove('is-overflowing');
          vp.style.removeProperty('--scroll-dist');
        }
      }

      /* Time Sim is only for pre-festival previews: remove it once real time is inside the festival */
      function updateSimAvailability() {
        var lastEnd = FIRST_SET ? Date.parse(DEFAULT_SCHEDULE[DEFAULT_SCHEDULE.length - 1].endIso) : NaN;
        var realNow = Date.now();
        var from = isNaN(GATES_OPEN_MS) && FIRST_SET ? Date.parse(FIRST_SET.startIso) : GATES_OPEN_MS;
        var inside = realNow >= from && realNow <= lastEnd;
        var btn = document.getElementById('toggleSimDrawerBtn');
        var drawer = document.getElementById('simDrawer');
        if (btn) btn.classList.toggle('hidden', inside || !FIRST_SET || FEST.tba);
        if (inside) {
          if (drawer) drawer.classList.add('hidden');
          if (simActive) {
            simActive = false;
            syncSimControlsUI();
            renderAll();
          }
        }
        updateStatusMarquee();
      }

      function updateHeaderHeightVar() {
        var h = document.getElementById('appHeader');
        if (h) document.documentElement.style.setProperty('--header-h', h.offsetHeight + 'px');
      }

      function syncNavUI() {
        document.querySelectorAll('.bottom-nav-btn').forEach(function (b) {
          b.classList.toggle('nav-active', b.getAttribute('data-view') === activeView);
          b.setAttribute('aria-current', b.getAttribute('data-view') === activeView ? 'page' : 'false');
        });
      }

      window.addEventListener('resize', function () {
        updateHeaderHeightVar();
        updateStatusMarquee();
        updateJumpNowVisibility();
      });
      if (window.MutationObserver) {
        var statusEl = document.getElementById('liveStatusSummary');
        if (statusEl)
          new MutationObserver(updateStatusMarquee).observe(statusEl, {
            childList: true,
            characterData: true,
            subtree: true
          });
      }
      window.addEventListener('orientationchange', function () {
        setTimeout(updateHeaderHeightVar, 250);
      });
      if (window.ResizeObserver) {
        var hdrEl = document.getElementById('appHeader');
        if (hdrEl) new ResizeObserver(updateHeaderHeightVar).observe(hdrEl);
      }

      var scrollTopEl = document.getElementById('scrollTopBtn');
      var scrollTicking = false;
      window.addEventListener(
        'scroll',
        function () {
          if (scrollTicking) return;
          scrollTicking = true;
          requestAnimationFrame(function () {
            if (scrollTopEl) scrollTopEl.classList.toggle('hidden', window.scrollY < 600);
            updateJumpNowVisibility();
            scrollTicking = false;
          });
        },
        { passive: true }
      );

      /* ---------- start up: put the festival on the page ---------- */
      (function () {
        function el(id) {
          return document.getElementById(id);
        }
        var theme = FEST.raw.theme || {};
        var VARS = {
          ink: '--ink-espresso',
          ink2: '--ink-soft',
          header: '--head-a',
          header2: '--head-b',
          bg: '--bg-sand',
          panel: '--bg-sand-deep',
          card: '--card-ivory',
          border: '--border-sand',
          accent: '--accent-ochre',
          muted: '--ink-muted',
          text: '--ink-body',
          onDark: '--on-dark',
          neutral: '--tier-neutral-badge',
          glow: '--glow-a',
          glow2: '--glow-b'
        };
        Object.keys(VARS).forEach(function (k) {
          if (/^#[0-9a-f]{6}$/i.test(theme[k] || '')) document.documentElement.style.setProperty(VARS[k], theme[k]);
          if (k === 'neutral' && /^#/.test(theme[k] || ''))
            document.documentElement.style.setProperty('--tier-neutral-border', theme[k]);
        });
        if (theme.header) document.querySelector('meta[name="theme-color"]').setAttribute('content', theme.header);
        el('festIcon').src = FEST.raw.icon || 'icon.svg';
        var sel = el('festivalSelect');
        sel.innerHTML = FESTIVALS.map(function (x) {
          return (
            '<option value="' +
            escapeHtml(x.id) +
            '"' +
            (x.id === FEST.raw.id ? ' selected' : '') +
            '>' +
            escapeHtml(x.name) +
            '</option>'
          );
        })
          .concat(
            LINKS.map(function (x, i) {
              return '<option value="link:' + i + '">' + escapeHtml(x.name) + '</option>';
            })
          )
          .join('');
        sel.addEventListener('change', function () {
          var link = LINKS[sel.value.replace(/^link:/, '')];
          if (!link || sel.value.indexOf('link:') !== 0) return chooseFestival(sel.value);
          sel.value = FEST.raw.id; // so the menu is right if they come back with the back button
          if (isLocked(link)) return askPassword(link);
          openLink(link);
        });
        // the Lock button, on a password festival's own page, once this phone has been let in
        try {
          show('lockWrap', !!localStorage.getItem(UNLOCKED_KEY + FEST.raw.id));
        } catch (err) {}
        function openLink(link) {
          if (link.choose) remember(CHOICE_KEY, link.choose);
          window.location.href = link.open;
        }
        function askPassword(link) {
          el('passwordTitle').textContent = link.name;
          el('passwordError').textContent = '';
          el('passwordInput').value = '';
          show('passwordModal', true);
          el('passwordInput').focus();
          el('passwordForm').onsubmit = function (e) {
            e.preventDefault();
            sha256(el('passwordInput').value.trim().toLowerCase())
              .then(function (hash) {
                if (hash !== link.password) throw new Error('wrong password');
                remember(UNLOCKED_KEY + link.id, hash);
                show('passwordModal', false);
                openLink(link);
              })
              .catch(function () {
                el('passwordError').textContent = 'That password isn\'t right. Try again.';
                el('passwordInput').select();
              });
          };
        }
        el('festDates').textContent = (ONE_DAY ? FEST.days[0].short : FEST.range) + ' • ' + (FEST.raw.place || "The Sup'");
        // assembled here so the address is not sitting in the page source for spam bots
        el('feedbackLink').href =
          'mailto:' +
          ['dookscremp', 'gmail.com'].join('@') +
          '?subject=' +
          encodeURIComponent("Sup' Planner feedback: " + FEST.name);
        el('festSaveKey').textContent = STORAGE_KEY;
        el('shareJsonTextarea').placeholder = '{"app":"' + SHARE_APP_ID + '","ticks":[...],"custom":{...}}';
        document.title = FEST.name + " • Sup' Planner";
        var tab = function (key, name, small) {
          return (
            '<button type="button" id="dayTab' +
            key.charAt(0).toUpperCase() +
            key.slice(1) +
            '" data-action="select-day" data-day="' +
            key +
            '"><div>' +
            name +
            '</div><div class="text-[10px] sm:text-[11px] font-semibold opacity-85">' +
            small +
            '</div></button>'
          );
        };
        var dayNames = FEST.days.map(function (d) {
          return d.name.slice(0, 3);
        });
        el('dayTabsBar').innerHTML =
          tab(
            'all',
            'All Days',
            dayNames[0] +
              '–' +
              dayNames[dayNames.length - 1] +
              (DEFAULT_SCHEDULE.length ? ' (' + DEFAULT_SCHEDULE.length + ')' : '')
          ) +
          FEST.days
            .map(function (d) {
              return tab(d.id, d.name, d.short);
            })
            .join('');
        el('dayTabsBar').style.gridTemplateColumns = 'repeat(' + DAY_KEYS.length + ', minmax(0, 1fr))';
        var labels = { all: 'All' };
        FEST.days.forEach(function (d) {
          labels[d.id] = d.name.slice(0, 3);
        });
        el('simDayButtons').innerHTML = DAY_KEYS.map(function (k) {
          return (
            '<button type="button" data-action="sim-day" data-day="' +
            k +
            '" id="simDay' +
            k.charAt(0).toUpperCase() +
            k.slice(1) +
            '">' +
            labels[k] +
            '</button>'
          );
        }).join('');
        el('custDayButtons').innerHTML = DAY_KEYS.map(function (k) {
          return (
            '<button type="button" data-action="custom-day-filter" data-day="' +
            k +
            '" id="custFilter-' +
            k +
            '">' +
            labels[k] +
            '</button>'
          );
        }).join('');
        var times = FEST.raw.keyTimes || [];
        el('keyTimesList').innerHTML = times.length
          ? times
              .map(function (t) {
                return '<li><strong>' + escapeHtml(t.label) + ':</strong> ' + escapeHtml(t.text) + '</li>';
              })
              .join('')
          : '<li>Times not released yet.</li>';
        if (ONE_DAY) el('simDayButtons').style.display = 'none';
        if (FEST.tba || ONE_DAY) {
          el('dayTabsBar').style.display = 'none';
          el('custDayButtons').parentNode.style.display = 'none';
        }
      })();
      loadState();
      initShareQr();
      initMapCard();
      restoreAnts();
      registerServiceWorker();
      updateInstallButtonVisibility();
      updateHeaderHeightVar();
      syncNavUI();
      syncSimControlsUI();
      activeDay = 'all';
      renderAll();
      updateCountdown();
      returnToPlace();
      updateSimAvailability();
      setInterval(function () {
        updateCountdown();
        updateSimAvailability();
      }, 1000);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateStatusMarquee);

      // Keep live times fresh. Only the timetable depends on the clock: redrawing the Tags & Notes screen here
      // would close the keyboard mid-note and overwrite a pasted share code.
      setInterval(function () {
        if (simActive) return;
        updateClockAndLiveSummary();
        if (activeView === 'schedule') renderSchedule();
      }, 30000);
    } catch (fatalErr) {
      console.error('App Init Error:', fatalErr);
    }
  }

  /* ---------------- load the chosen festival, then start ---------------- */
  var CHOICE_KEY = 'dookscremp_festival';
  var earlyInstallEvent = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    earlyInstallEvent = e;
  });
  function remember(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (err) {}
  }
  // Festivals that live in another folder ("links" in festivals.json). "until" is when one disappears.
  // "password" is the SHA-256 of a password asked for once per phone. It only guards the menu: the page itself is public.
  var UNLOCKED_KEY = 'dookscremp_unlocked_';
  function isOver(x) {
    return !!x.until && Date.now() >= Date.parse(x.until);
  }
  function linksToShow(index) {
    return (index.links || []).filter(function (x) {
      return !isOver(x);
    });
  }
  function isLocked(link) {
    try {
      return !!link.password && localStorage.getItem(UNLOCKED_KEY + link.id) !== link.password;
    } catch (err) {
      return true;
    }
  }
  function sha256(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (bytes) {
      return Array.from(new Uint8Array(bytes), function (b) {
        return b.toString(16).padStart(2, '0');
      }).join('');
    });
  }
  function showOver(name) {
    document.documentElement.classList.remove('booting');
    document.title = name;
    document.body.innerHTML =
      '<div class="over-page"><h1></h1><p>This page is no longer available.</p><a href="../">Open Sup\' Planner</a></div>';
    document.querySelector('.over-page h1').textContent = name + ' has finished';
  }
  function chooseFestival(id) {
    remember(CHOICE_KEY, id);
    window.location.href = window.location.pathname; // drops any ?f= so the new choice applies
  }
  function getJson(file) {
    return fetch(file).then(function (r) {
      if (!r.ok) throw new Error(file + ' is missing');
      return r.json().catch(function () {
        throw new Error(file + ' has a typo (often a missing or extra comma)');
      });
    });
  }
  function showLoadError(err, list) {
    document.documentElement.classList.remove('booting');
    var box = document.createElement('div');
    box.setAttribute('role', 'alert');
    box.style.cssText =
      'position:fixed;inset:0;z-index:99;background:#F6EFE2;color:#231A16;padding:32px;font:15px system-ui;overflow:auto';
    box.innerHTML =
      '<h2 style="font-weight:900;font-size:20px">Could not load the set times</h2><p id="loadErrText" style="margin:12px 0"></p>';
    box.querySelector('p').textContent = err.message;
    (list || []).concat([{ id: '', name: 'Try again' }]).forEach(function (x) {
      var b = document.createElement('button');
      b.textContent = x.name;
      b.style.cssText =
        'margin:0 8px 8px 0;padding:10px 16px;border-radius:12px;background:#231A16;color:#fff;font-weight:800';
      b.onclick = function () {
        if (x.id) chooseFestival(x.id);
        else window.location.reload();
      };
      box.appendChild(b);
    });
    document.body.appendChild(box);
  }
  var LIST = [];
  getJson('festivals.json')
    .then(function (index) {
      LIST = index.festivals;
      if (isOver(index)) return showOver(LIST[0].name);
      if (index.until) {
        setInterval(function () {
          if (isOver(index)) window.location.reload(); // still open when time runs out
        }, 60000);
      }
      var wanted = new URLSearchParams(window.location.search).get('f');
      if (!wanted) {
        try {
          wanted = localStorage.getItem(CHOICE_KEY);
        } catch (err) {}
      }
      var pick =
        LIST.filter(function (x) {
          return x.id === wanted;
        })[0] ||
        LIST.filter(function (x) {
          return x.id === index.default;
        })[0] ||
        LIST[0];
      return getJson(pick.file).then(function (file) {
        var fest;
        try {
          file.id = pick.id;
          fest = buildFestival(file);
        } catch (err) {
          throw new Error(pick.file + ': ' + err.message);
        }
        startApp(fest, LIST, linksToShow(index));
        document.documentElement.classList.remove('booting');
      });
    })
    .catch(function (err) {
      showLoadError(err, LIST);
    });
})();
