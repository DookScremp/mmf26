/* Easter egg: double-tap the Vanessa Worm card and a sandworm eats the screen.
   To remove it: delete this file, its <script> line in index.html and the SUP_FILES line in sw.js. */
(function () {
  'use strict';
  var CARD = 'article[data-item-id="vanessaworm"]';
  var DOUBLE_TAP_MS = 300;
  var RISE = 1, // seconds: the worm is up
    SWALLOWED = 2.5, // the screen is all red and black, and the words land
    BUTTON = 3.5; // the way out appears
  var MOUTH = { x: 500, y: 890, rx: 335, ry: 285 }; // in the 1000 x 1900 worm drawing
  var running = false,
    lastTap = 0;

  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest(CARD);
    if (!card || e.target.closest('button, a')) {
      lastTap = 0;
      return;
    }
    var isDouble = e.timeStamp - lastTap < DOUBLE_TAP_MS;
    lastTap = isDouble ? 0 : e.timeStamp;
    if (isDouble && !running) devour();
  });

  /* ---------- helpers ---------- */
  // the same "random" worm every time
  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  }
  function clamp(v) {
    return Math.max(0, Math.min(1, v));
  }
  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function stops(gradient, list) {
    list.forEach(function (s) {
      gradient.addColorStop(s[0], s[1]);
    });
    return gradient;
  }

  /* ---------- the worm, drawn once ---------- */
  function drawWorm() {
    var c = canvas(1000, 1900),
      g = c.getContext('2d'),
      rnd = seeded(77),
      i,
      a,
      x,
      y;
    function between(lo, hi) {
      return lo + rnd() * (hi - lo);
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // hair behind the head, blown to the left
    function hair(count, back) {
      for (i = 0; i < count; i++) {
        a = between(-Math.PI * 1.02, -Math.PI * 0.02);
        x = 500 + Math.cos(a) * between(230, 320);
        y = 400 + Math.sin(a) * between(270, 335);
        var len = between(120, back ? 330 : 230);
        g.strokeStyle = ['#1c0b06', '#34170c', '#4d2412', '#6e351a', '#b5602a'][Math.floor(rnd() * (back ? 5 : 4))];
        g.globalAlpha = between(0.55, 1);
        g.lineWidth = between(1.5, back ? 7 : 5);
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(
          x + Math.cos(a) * 70 - 20,
          y - between(10, 70),
          x + Math.cos(a) * 90 - len * 0.5,
          y + between(-40, 60),
          x + Math.cos(a) * 60 - len,
          y + between(20, 230)
        );
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    hair(1100, true);

    // body
    function body() {
      g.beginPath();
      g.moveTo(190, 1900);
      g.bezierCurveTo(80, 1500, 80, 1100, 140, 820);
      g.bezierCurveTo(150, 480, 200, 80, 500, 70);
      g.bezierCurveTo(800, 80, 850, 480, 860, 820);
      g.bezierCurveTo(920, 1100, 920, 1500, 810, 1900);
      g.closePath();
    }
    body();
    g.fillStyle = stops(g.createLinearGradient(90, 0, 910, 0), [
      [0, '#e08a45'],
      [0.1, '#a65a2c'],
      [0.45, '#7a3f22'],
      [0.8, '#3a1a10'],
      [1, '#160806']
    ]);
    g.fill();
    g.save();
    g.clip();
    // rings of flesh
    for (y = 930; y < 1960; y += 78) {
      g.strokeStyle = 'rgba(20,6,3,.85)';
      g.lineWidth = 17;
      g.beginPath();
      g.ellipse(500, y, 470, 175, 0, 0, Math.PI);
      g.stroke();
      g.strokeStyle = 'rgba(240,150,80,.32)';
      g.lineWidth = 7;
      g.beginPath();
      g.ellipse(500, y + 16, 470, 175, 0, Math.PI * 0.35, Math.PI);
      g.stroke();
    }
    // rough, rocky skin
    for (i = 0; i < 5200; i++) {
      x = between(80, 920);
      y = between(70, 1900);
      g.strokeStyle = rnd() < 0.55 ? 'rgba(15,5,2,.32)' : 'rgba(236,150,84,.2)';
      g.lineWidth = between(1, 3.4);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + between(-13, 13), y + between(-4, 13));
      g.stroke();
    }
    g.restore();

    drawFace(g, rnd);
    // a heavy, matted fringe falling over the brow
    for (i = 0; i < 520; i++) {
      var p = rnd();
      x = 215 + p * 570;
      y = 235 - Math.sin(p * Math.PI) * 150 + between(-25, 30);
      var fall = between(70, 175) + Math.pow(Math.abs(p - 0.5) * 2, 2) * between(60, 330);
      g.strokeStyle = ['#120604', '#241009', '#3a1a0d', '#582a14', '#8a4620'][Math.floor(Math.pow(rnd(), 1.5) * 5)];
      g.globalAlpha = between(0.6, 1);
      g.lineWidth = between(2, 7);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (p - 0.5) * 130, y + fall * 0.4, x + (p - 0.5) * 120 - between(0, 70), y + fall);
      g.stroke();
    }
    g.globalAlpha = 1;
    hair(260, false);

    // mouth: the lip
    var m = MOUTH;
    g.save();
    g.translate(m.x, m.y);
    g.fillStyle = stops(g.createLinearGradient(-370, -300, 370, 300), [
      [0, '#d98546'],
      [0.4, '#8a4826'],
      [1, '#2b110a']
    ]);
    g.beginPath();
    g.ellipse(0, 0, m.rx + 48, m.ry + 44, 0, 0, 7);
    g.fill();
    for (i = 0; i < 1500; i++) {
      a = rnd() * Math.PI * 2;
      var r0 = between(0.98, 1.13),
        r1 = r0 + between(0.02, 0.07);
      g.strokeStyle = rnd() < 0.5 ? 'rgba(22,7,3,.6)' : 'rgba(246,164,96,.35)';
      g.lineWidth = between(1.5, 5);
      g.beginPath();
      g.moveTo(Math.cos(a) * m.rx * r0, Math.sin(a) * m.ry * r0);
      g.lineTo(Math.cos(a + 0.02) * m.rx * r1, Math.sin(a + 0.02) * m.ry * r1);
      g.stroke();
    }
    // throat
    g.save();
    g.scale(1, m.ry / m.rx);
    g.fillStyle = stops(g.createRadialGradient(0, 0, 30, 0, 0, m.rx), [
      [0, '#000'],
      [0.45, '#0a0201'],
      [0.8, '#3a0d06'],
      [1, '#6b2411']
    ]);
    g.beginPath();
    g.arc(0, 0, m.rx, 0, 7);
    g.fill();
    // rings of teeth, darker the deeper they are
    for (var ring = 0; ring < 8; ring++) {
      var R = m.rx * (1.01 - ring * 0.098),
        n = 96 - ring * 7,
        long = 104 - ring * 9,
        light = 0.9 - ring * 0.115;
      for (i = 0; i < n; i++) {
        a = ((i + (ring % 2) / 2) / n) * Math.PI * 2 + between(-0.025, 0.025);
        var half = (Math.PI / n) * between(0.3, 0.6),
          tip = R - long * between(0.55, 1.2);
        g.beginPath();
        g.moveTo(Math.cos(a - half) * R, Math.sin(a - half) * R);
        g.quadraticCurveTo(Math.cos(a - half * 0.3) * (R - long * 0.4), Math.sin(a - half * 0.3) * (R - long * 0.4), Math.cos(a) * tip, Math.sin(a) * tip);
        g.quadraticCurveTo(Math.cos(a + half * 0.6) * (R - long * 0.4), Math.sin(a + half * 0.6) * (R - long * 0.4), Math.cos(a + half) * R, Math.sin(a + half) * R);
        g.fillStyle =
          'rgb(' + Math.round(228 * light) + ',' + Math.round(158 * light) + ',' + Math.round(96 * light) + ')';
        g.fill();
        g.strokeStyle = 'rgba(30,6,2,.8)';
        g.lineWidth = 2;
        g.stroke();
      }
    }
    g.restore();
    g.restore();
    // low sun from the left, deep shadow everywhere else
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = stops(g.createLinearGradient(60, 300, 940, 760), [
      [0, 'rgba(255,140,50,.28)'],
      [0.18, 'rgba(60,14,4,.08)'],
      [0.6, 'rgba(18,4,2,.38)'],
      [1, 'rgba(6,1,0,.78)']
    ]);
    g.fillRect(0, 0, 1000, 1900);
    g.fillStyle = stops(g.createLinearGradient(0, 1150, 0, 1900), [
      [0, 'rgba(8,2,0,0)'],
      [1, 'rgba(8,2,0,.85)']
    ]);
    g.fillRect(0, 0, 1000, 1900);
    g.globalCompositeOperation = 'source-over';
    drawEyes(g, rnd);
    return c;
  }

  // An invented face, grown into the worm's brow. The worm's mouth is her mouth.
  function drawFace(g, rnd) {
    g.save();
    g.translate(500, 372);
    g.scale(1.3, 1.3);
    // skin, fading into the worm
    g.save();
    g.scale(1, 0.92);
    g.fillStyle = stops(g.createRadialGradient(-50, -20, 20, 0, 10, 235), [
      [0, 'rgba(232,160,108,1)'],
      [0.5, 'rgba(196,116,70,.97)'],
      [0.8, 'rgba(140,72,40,.75)'],
      [1, 'rgba(110,54,30,0)']
    ]);
    g.beginPath();
    g.arc(0, 10, 235, 0, 7);
    g.fill();
    g.restore();
    function soft(x, y, rx, ry, color) {
      g.save();
      g.translate(x, y);
      g.scale(1, ry / rx);
      g.fillStyle = stops(g.createRadialGradient(0, 0, 0, 0, 0, rx), [
        [0, color],
        [1, 'rgba(0,0,0,0)']
      ]);
      g.beginPath();
      g.arc(0, 0, rx, 0, 7);
      g.fill();
      g.restore();
    }
    // sockets, cheeks and the shadowed side
    soft(-88, 0, 100, 72, 'rgba(36,9,6,.95)');
    soft(88, 0, 100, 72, 'rgba(28,7,5,1)');
    soft(150, 80, 110, 120, 'rgba(40,12,6,.6)');
    soft(-112, 88, 70, 46, 'rgba(255,190,130,.35)');
    // furrows
    function line(points, width, color) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(points[0], points[1]);
      g.quadraticCurveTo(points[2], points[3], points[4], points[5]);
      g.stroke();
    }
    [-142, -118, -94].forEach(function (y, i) {
      line([-110 + i * 12, y + 8, 0, y - 16, 112 - i * 12, y + 10], 5, 'rgba(60,20,10,.55)');
      line([-108 + i * 12, y + 14, 0, y - 10, 110 - i * 12, y + 16], 3, 'rgba(255,190,130,.28)');
    });
    line([-13, -66, -18, -46, -12, -28], 5, 'rgba(50,14,8,.5)');
    line([13, -66, 19, -46, 12, -28], 5, 'rgba(50,14,8,.5)');
    soft(-70, 118, 40, 46, 'rgba(56,18,9,.5)');
    soft(74, 118, 46, 50, 'rgba(40,12,6,.6)');
    [-1, 1].forEach(function (s) {
      line([s * 150, -6, s * 176, -10, s * 196, -28], 4, 'rgba(50,16,8,.6)');
      line([s * 150, 8, s * 178, 14, s * 200, 12], 4, 'rgba(50,16,8,.6)');
      line([s * 48, 44, s * 88, 62, s * 134, 38], 5, 'rgba(56,18,9,.6)');
    });
    // nose
    soft(-27, 34, 16, 62, 'rgba(60,20,10,.45)');
    soft(30, 34, 22, 66, 'rgba(40,12,6,.65)');
    soft(-3, 22, 13, 62, 'rgba(255,205,150,.5)');
    soft(0, 84, 46, 24, 'rgba(255,176,118,.4)');
    [-1, 1].forEach(function (s) {
      g.fillStyle = '#1d0704';
      g.beginPath();
      g.ellipse(s * 18, 98, 11, 6, s * -0.4, 0, 7);
      g.fill();
      line([s * 34, 76, s * 47, 92, s * 32, 104], 4, 'rgba(50,16,8,.55)');
    });
    [-1, 1].forEach(function (s) {
      // brows: hundreds of angry little hairs
      for (var i = 0; i < 95; i++) {
        var p = i / 95,
          x = 30 + p * 125,
          y = -36 - Math.sin(p * 2.5) * 27 + rnd() * 13;
        line([s * x, y, s * (x + 9), y - 9, s * (x + 21), y - 8 + p * 9], 4, i % 4 ? '#260e07' : '#5a2a14');
      }
    });
    g.restore();
  }

  // Drawn last, so they burn through the shadow: black eyeballs, slit pupils, bleeding at the corners
  function drawEyes(g, rnd) {
    [-1, 1].forEach(function (s) {
      var i, a;
      g.save();
      g.translate(500 + s * 116, 378);
      g.scale(s * 1.42, 1.42);
      g.lineCap = 'round';
      function lids() {
        g.beginPath();
        g.moveTo(-52, 20); // inner corner, dragged down into a glare
        g.bezierCurveTo(-30, -14, 14, -40, 62, -26);
        g.bezierCurveTo(44, 16, -8, 40, -52, 20);
        g.closePath();
      }
      // black rot around the socket
      g.save();
      g.scale(1, 0.72);
      g.fillStyle = stops(g.createRadialGradient(4, 0, 18, 4, 0, 88), [
        [0, 'rgba(6,0,0,1)'],
        [0.6, 'rgba(14,2,1,.85)'],
        [1, 'rgba(20,4,2,0)']
      ]);
      g.beginPath();
      g.arc(4, 0, 88, 0, 7);
      g.fill();
      g.restore();
      // black tears
      for (i = 0; i < 7; i++) {
        var x = -46 + i * 14 + rnd() * 8,
          y = 22 + rnd() * 6;
        g.strokeStyle = i % 3 ? 'rgba(10,1,1,.9)' : 'rgba(120,8,4,.9)';
        g.lineWidth = 2 + rnd() * 3.5;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + rnd() * 10 - 5, y + 20, x + rnd() * 8 - 4, y + 26 + rnd() * 52);
        g.stroke();
      }
      g.save();
      lids();
      g.clip();
      g.fillStyle = '#080001';
      g.fillRect(-70, -50, 150, 100);
      // veins
      for (i = 0; i < 46; i++) {
        a = rnd() * Math.PI * 2;
        g.strokeStyle = 'rgba(' + Math.round(150 + rnd() * 90) + ',16,8,.85)';
        g.lineWidth = 0.6 + rnd() * 1.6;
        g.beginPath();
        g.moveTo(Math.cos(a) * 70, Math.sin(a) * 46);
        g.quadraticCurveTo(Math.cos(a + 0.35) * 46, Math.sin(a + 0.35) * 34, Math.cos(a + 0.1) * 26, Math.sin(a + 0.1) * 26);
        g.stroke();
      }
      // burning iris
      g.fillStyle = stops(g.createRadialGradient(2, -2, 2, 2, -2, 29), [
        [0, '#fffbd0'],
        [0.3, '#ffd21f'],
        [0.65, '#ff5a00'],
        [0.9, '#a80800'],
        [1, '#200000']
      ]);
      g.beginPath();
      g.arc(2, -2, 29, 0, 7);
      g.fill();
      for (i = 0; i < 44; i++) {
        a = (i / 44) * Math.PI * 2;
        g.strokeStyle = i % 2 ? 'rgba(90,6,0,.6)' : 'rgba(255,240,130,.55)';
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(2 + Math.cos(a) * 9, -2 + Math.sin(a) * 9);
        g.lineTo(2 + Math.cos(a) * 26, -2 + Math.sin(a) * 26);
        g.stroke();
      }
      // slit pupil
      g.fillStyle = '#000';
      g.beginPath();
      g.moveTo(2, -31);
      g.quadraticCurveTo(10, -2, 2, 28);
      g.quadraticCurveTo(-6, -2, 2, -31);
      g.fill();
      g.restore();
      // raw red rim under a heavy black lid
      lids();
      g.strokeStyle = '#8f0f06';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = '#050000';
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(-58, 23);
      g.bezierCurveTo(-32, -18, 14, -45, 72, -32);
      g.stroke();
      // glow
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = stops(g.createRadialGradient(2, -2, 0, 2, -2, 78), [
        [0, 'rgba(255,120,20,.55)'],
        [0.4, 'rgba(255,50,5,.22)'],
        [1, 'rgba(255,20,0,0)']
      ]);
      g.beginPath();
      g.arc(2, -2, 78, 0, 7);
      g.fill();
      g.restore();
    });
  }

  /* ---------- the red and black rifts ---------- */
  function makeRifts() {
    var rnd = seeded(4242),
      cracks = [],
      shards = [],
      i,
      j;
    for (i = 0; i < 26; i++) {
      var a = (i / 26) * Math.PI * 2 + rnd() * 0.2,
        r = 0.03,
        points = [];
      for (j = 0; j < 13; j++) {
        points.push([Math.cos(a) * r, Math.sin(a) * r]);
        a += (rnd() - 0.5) * 0.42;
        r += 0.035 + rnd() * 0.085;
      }
      cracks.push({ points: points, width: 2 + rnd() * 9, phase: rnd() * 6 });
    }
    for (i = 0; i < 120; i++) {
      var at = rnd() * Math.PI * 2,
        far = Math.sqrt(rnd()) * 0.8,
        shard = [];
      for (j = 0; j < 4; j++) {
        var t = at + j * 1.57 + rnd();
        shard.push([Math.cos(at) * far + Math.cos(t) * (0.02 + rnd() * 0.13), Math.sin(at) * far + Math.sin(t) * (0.01 + rnd() * 0.06)]);
      }
      shards.push({ points: shard, dark: rnd() < 0.55, phase: rnd() * 6 });
    }
    return { cracks: cracks, shards: shards };
  }

  // Everything here drifts or swells slowly, with no strobing: fast red flashing can cause seizures.
  function drawRifts(g, W, H, t, rifts) {
    var D = Math.sqrt(W * W + H * H),
      i;
    g.fillStyle = stops(g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, D * 0.62), [
      [0, '#7d0505'],
      [0.45, '#4a0203'],
      [1, '#120001']
    ]);
    g.fillRect(0, 0, W, H);
    // distorted stripes
    for (i = -2; i < 26; i++) {
      var y = (i / 24) * H + Math.sin(t * 0.8 + i) * 9;
      g.fillStyle = i % 2 ? 'rgba(0,0,0,.62)' : 'rgba(190,10,8,.3)';
      g.beginPath();
      g.moveTo(-10, y);
      for (var s = 0; s <= 10; s++) g.lineTo((s / 10) * (W + 20) - 10, y + Math.sin(s * 1.9 + i * 0.7 + t * 1.1) * 17 + (s % 2 ? 11 : -11));
      for (s = 10; s >= 0; s--) g.lineTo((s / 10) * (W + 20) - 10, y + H / 46 + Math.sin(s * 2.3 + i + t * 0.9) * 13);
      g.fill();
    }
    g.save();
    g.translate(W / 2, H / 2);
    function trace(points, wobble) {
      g.beginPath();
      points.forEach(function (p, n) {
        g.lineTo(p[0] * D + Math.sin(t * 1.4 + n * 2 + wobble) * 6, p[1] * D + Math.cos(t * 1.2 + n + wobble) * 6);
      });
    }
    rifts.shards.forEach(function (shard) {
      trace(shard.points, shard.phase);
      g.closePath();
      g.fillStyle = shard.dark ? 'rgba(6,0,0,.8)' : 'rgba(205,14,8,.38)';
      g.fill();
    });
    rifts.cracks.forEach(function (crack) {
      var swell = 1 + Math.sin(t * 1.8 + crack.phase) * 0.35;
      trace(crack.points, crack.phase);
      g.strokeStyle = 'rgba(255,40,10,.2)';
      g.lineWidth = crack.width * 4 * swell;
      g.stroke();
      g.strokeStyle = '#e3200c';
      g.lineWidth = crack.width * swell;
      g.stroke();
      g.strokeStyle = 'rgba(255,170,80,.85)';
      g.lineWidth = Math.max(1, crack.width * 0.25);
      g.stroke();
    });
    g.restore();
  }

  // GO TO BED: molten letters with chunks missing
  function drawTitle(W, H) {
    var scale = Math.min(W * 0.92, H * 0.62, 760) / 1000,
      c = canvas(1000, 830),
      g = c.getContext('2d'),
      rnd = seeded(9),
      i;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    var lines = [
      ['GO TO', 350, 960],
      ['BED', 760, 960]
    ];
    function words(paint) {
      lines.forEach(function (l) {
        g.font = '900 400px Inter, system-ui, sans-serif';
        var w = g.measureText(l[0]).width;
        g.save();
        g.translate(500, l[1]);
        g.scale(l[2] / w, 1.12);
        paint(l[0]);
        g.restore();
      });
    }
    words(function (text) {
      g.fillStyle = stops(g.createLinearGradient(0, -290, 0, 0), [
        [0, '#fff0b0'],
        [0.35, '#ffae35'],
        [0.7, '#ff4d12'],
        [1, '#b80c08']
      ]);
      g.fillText(text, 0, 0);
    });
    // scratches and chips
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    for (i = 0; i < 230; i++) {
      var x = rnd() * 1000,
        y = rnd() * 830;
      g.lineWidth = 1 + rnd() * 4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 80, y + (rnd() - 0.5) * 22);
      g.stroke();
      g.beginPath();
      g.arc(rnd() * 1000, rnd() * 830, rnd() * 6, 0, 7);
      g.fill();
    }
    c.style.width = Math.round(1000 * scale) + 'px';
    return c;
  }

  /* ---------- the show ---------- */
  function devour() {
    running = true;
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (navigator.vibrate) navigator.vibrate([200, 50, 200, 50, 200, 50, 200, 50, 400, 50, 400, 50, 500, 50, 500]);
    var selection = window.getSelection && window.getSelection();
    if (selection) selection.removeAllRanges(); // a double-click selects a word

    var style = document.createElement('style');
    style.textContent =
      '@keyframes wormShake{0%,100%{transform:none}10%{transform:translate(-11px,7px) rotate(-1deg)}25%{transform:translate(12px,-9px) rotate(1.1deg)}' +
      '40%{transform:translate(-13px,-6px) rotate(-.9deg)}55%{transform:translate(10px,11px) rotate(1deg)}70%{transform:translate(-9px,9px) rotate(.8deg)}85%{transform:translate(11px,-7px) rotate(-1.1deg)}}' +
      '.worm-shake #appHeader,.worm-shake main,.worm-shake .bottom-nav{animation:wormShake .42s linear infinite}' +
      '#wormShow{position:fixed;inset:0;z-index:99999;overflow:hidden;touch-action:none;transition:opacity .5s;color:#ffd9a0;text-align:center;user-select:none;-webkit-user-select:none}' +
      '#wormShow>canvas{position:absolute;inset:0;width:100%;height:100%}' +
      '#wormWords{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:min(2.2vh,18px);' +
      'padding:calc(env(safe-area-inset-top) + 12px) 16px calc(env(safe-area-inset-bottom) + 20px);background:radial-gradient(circle,rgba(0,0,0,.5),rgba(0,0,0,.12) 75%)}' +
      '#wormWords canvas{max-width:100%;filter:drop-shadow(0 0 10px #ff4a10) drop-shadow(0 0 30px #c60a06)}' +
      '#wormWords p{margin:0;text-shadow:0 0 12px #000,0 2px 3px #000}' +
      '#wormSpoken{font:800 clamp(17px,5vw,28px)/1.2 ui-monospace,Menlo,"Courier New",monospace}' +
      '#wormQuote{max-width:34em;font:600 clamp(12px,3.3vw,17px)/1.55 Inter,system-ui,sans-serif;letter-spacing:.12em}' +
      '#wormSorry{visibility:hidden;min-height:52px;margin-top:4px;padding:0 28px;border:3px solid #ff6a1f;border-radius:5px 9px 4px 11px;background:#160202;color:#ffc27a;' +
      'font:800 18px ui-monospace,Menlo,"Courier New",monospace;box-shadow:0 0 22px rgba(255,60,10,.55),inset 0 0 16px rgba(255,60,10,.3);cursor:pointer}' +
      '@keyframes wormSlam{0%{transform:scale(3.4);opacity:0}65%{transform:scale(.94);opacity:1}82%{transform:scale(1.04)}100%{transform:none}}' +
      '@keyframes wormIn{from{opacity:0}}' +
      '#wormWords canvas{animation:wormSlam .42s cubic-bezier(.5,0,.9,.6)}#wormWords p{animation:wormIn .4s .4s backwards}' +
      '#wormShow.calm *{animation:wormIn .6s}';
    document.head.appendChild(style);

    var box = document.createElement('div');
    box.id = 'wormShow';
    if (calm) box.className = 'calm';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Go to bed. Vanessa Worm has spoken.');
    box.innerHTML =
      '<canvas aria-hidden="true"></canvas><div id="wormWords"><p id="wormSpoken">Vanessa Worm has spoken.</p>' +
      '<p id="wormQuote">“I DIDN’T RISE OUT OF DOGROCK JUST TO WATCH YOU NEGOTIATE FOR ONE MORE ENCORE.”</p>' +
      '<button type="button" id="wormSorry">Okay, sorry</button></div>';
    document.body.appendChild(box);
    var oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!calm) document.documentElement.classList.add('worm-shake');

    var cv = box.firstChild,
      g = cv.getContext('2d'),
      words = box.querySelector('#wormWords'),
      sorry = box.querySelector('#wormSorry'),
      worm = drawWorm(),
      rifts = makeRifts(),
      rnd = seeded(5),
      dust = [],
      W,
      H,
      frame,
      start = 0,
      titleShown = false,
      puff = canvas(64, 64),
      pg = puff.getContext('2d');
    pg.fillStyle = stops(pg.createRadialGradient(32, 32, 0, 32, 32, 32), [
      [0, 'rgba(226,142,74,.5)'],
      [1, 'rgba(226,142,74,0)']
    ]);
    pg.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 90; i++) dust.push([rnd(), rnd(), 0.3 + rnd(), rnd() * 6]);

    function showTitle() {
      var old = words.querySelector('canvas');
      if (old) old.remove();
      words.insertBefore(drawTitle(W, H), words.firstChild);
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = box.clientWidth;
      H = box.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (titleShown) showTitle();
    }
    size();
    window.addEventListener('resize', size);

    function drawScene(t) {
      var up = clamp(t / RISE),
        lunge = clamp((t - RISE) / 0.95);
      g.clearRect(0, 0, W, H);
      // desert dusk closes in behind the worm
      g.globalAlpha = Math.min(0.97, up * 1.4);
      g.fillStyle = stops(g.createLinearGradient(0, 0, 0, H), [
        [0, '#22140e'],
        [0.4, '#7a4a2c'],
        [0.75, '#cf9150'],
        [1, '#4a2c1c']
      ]);
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
      // up out of the ground with a slight overshoot, then straight at you
      var fit = Math.min((W * 1.12) / 1000, (H * 0.86) / 1200),
        rise = 1 - Math.pow(1 - up, 3) + Math.sin(up * Math.PI) * 0.06,
        grow = 1 + Math.pow(lunge, 3) * ((Math.sqrt(W * W + H * H) * 1.25) / (MOUTH.ry * fit * 0.55) - 1),
        scale = fit * grow,
        shake = calm ? 0 : 11 * (1 - lunge * 0.4),
        cx = W / 2 + Math.sin(t * 37) * shake,
        cy = H * 0.6 + (1 - rise) * H * 1.25 + Math.cos(t * 31) * shake;
      g.save();
      g.translate(cx, cy);
      g.rotate(calm ? 0 : Math.sin(t * 7) * 0.045 * (1 - lunge));
      g.scale(scale, scale);
      g.drawImage(worm, -MOUTH.x, -MOUTH.y);
      g.restore();
      // sand
      dust.forEach(function (d) {
        var y = H * (1.05 - ((d[1] + t * 0.5 * d[2]) % 1.1)),
          r = 50 + d[2] * 70;
        g.globalAlpha = 0.1 * up * Math.pow(1 - lunge, 3);
        g.drawImage(puff, d[0] * W + Math.sin(t * 2 + d[3]) * 30 - r, y - r, r * 2, r * 2);
      });
      g.globalAlpha = 1;
    }

    function tick(now) {
      if (!start) start = now;
      var t = (now - start) / 1000;
      if (t < SWALLOWED) {
        // calm version: the worm rises, then fades into the red
        drawScene(calm ? Math.min(t, RISE) : t);
        var spread = clamp((t - 1.6) / (SWALLOWED - 1.6));
        if (spread > 0) {
          g.save();
          if (calm) g.globalAlpha = spread;
          else {
            // tears open from the throat with a jagged edge
            var D = Math.sqrt(W * W + H * H);
            g.beginPath();
            for (var i = 0; i < 44; i++) {
              var a = (i / 44) * Math.PI * 2,
                r = Math.pow(spread, 1.4) * D * (i % 2 ? 0.98 : 0.6) * (1 + Math.sin(i * 5.3) * 0.12);
              g.lineTo(W / 2 + Math.cos(a) * r, H * 0.6 + Math.sin(a) * r);
            }
            g.closePath();
            g.clip();
          }
          if (calm) {
            var layer = canvas(W, H);
            drawRifts(layer.getContext('2d'), W, H, t, rifts);
            g.drawImage(layer, 0, 0, W, H);
          } else drawRifts(g, W, H, t, rifts);
          g.restore();
        }
      } else {
        if (!titleShown) {
          titleShown = true;
          document.documentElement.classList.remove('worm-shake');
          showTitle();
          words.style.display = 'flex';
        }
        if (t >= BUTTON && !sorry.style.visibility) {
          sorry.style.visibility = 'visible';
          sorry.focus({ preventScroll: true });
        }
        drawRifts(g, W, H, calm ? SWALLOWED : t, rifts);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);

    sorry.addEventListener('click', function () {
      if (navigator.vibrate) navigator.vibrate(0);
      box.style.pointerEvents = 'none';
      box.style.opacity = '0';
      setTimeout(function () {
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', size);
        document.documentElement.classList.remove('worm-shake');
        document.body.style.overflow = oldOverflow;
        box.remove();
        style.remove();
        running = false;
      }, 500);
    });
  }
})();
