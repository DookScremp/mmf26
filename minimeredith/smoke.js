/* Easter egg: tap the Smoking Ceremony card and a small fire of gum leaves smoulders at the bottom of the screen, until
   the smoke covers everything and drifts away. Tap the smoke to clear it sooner.
   To remove it: delete this file, its <script> line in index.html and its name in SUP_FILES in sw.js. */
(function () {
  'use strict';
  var CARD = 'article[data-item-id="smokingceremony-2"]';
  var COVERED = 4.4, // seconds: nothing but smoke
    CLEARING = 6, // it starts to drift off
    END = 8.6;
  var FIRE_W = 260, // the fire picture, in screen pixels
    FIRE_H = 210;
  var N = 256; // size of the noise tile
  var noise = null;
  var running = false;

  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest(CARD);
    if (card && !running && !e.target.closest('button, a')) light();
  });

  /* ---------- helpers ---------- */
  // the same "random" fire every time
  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  }
  function ramp(t, a, b) {
    var v = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return v * v * (3 - 2 * v);
  }
  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Cloudy noise from 0 to 1 that repeats without a seam
  function makeNoise() {
    var out = new Float32Array(N * N),
      rnd = seeded(41),
      size = 1,
      low = 9,
      high = -9;
    for (var cells = 4; cells <= 32; cells *= 2, size *= 0.52) {
      var grid = [];
      for (var i = 0; i < cells * cells; i++) grid.push(rnd());
      for (var y = 0; y < N; y++)
        for (var x = 0; x < N; x++) {
          var gx = (x / N) * cells,
            gy = (y / N) * cells,
            x0 = Math.floor(gx),
            y0 = Math.floor(gy),
            fx = ramp(gx - x0, 0, 1),
            fy = ramp(gy - y0, 0, 1),
            x1 = (x0 + 1) % cells,
            y1 = (y0 + 1) % cells;
          var top = grid[y0 * cells + x0] * (1 - fx) + grid[y0 * cells + x1] * fx,
            bottom = grid[y1 * cells + x0] * (1 - fx) + grid[y1 * cells + x1] * fx;
          out[y * N + x] += (top * (1 - fy) + bottom * fy) * size;
        }
    }
    for (var k = 0; k < out.length; k++) {
      low = Math.min(low, out[k]);
      high = Math.max(high, out[k]);
    }
    for (k = 0; k < out.length; k++) out[k] = (out[k] - low) / (high - low);
    return out;
  }
  // Noise at any point, blended between neighbours so slow movement is smooth
  function at(x, y) {
    var x0 = Math.floor(x),
      y0 = Math.floor(y),
      fx = x - x0,
      fy = y - y0,
      a = (y0 & 255) * N,
      b = ((y0 + 1) & 255) * N,
      l = x0 & 255,
      r = (x0 + 1) & 255;
    return (noise[a + l] * (1 - fx) + noise[a + r] * fx) * (1 - fy) + (noise[b + l] * (1 - fx) + noise[b + r] * fx) * fy;
  }

  /* ---------- the leaves, drawn once ---------- */
  // A pile of gum leaves and twigs. The back half goes behind the flames and the front half goes over them.
  function drawPile(front, sharp) {
    var c = makeCanvas(FIRE_W * sharp, FIRE_H * sharp),
      g = c.getContext('2d'),
      rnd = seeded(front ? 90 : 23),
      cx = FIRE_W / 2,
      i;
    function between(lo, hi) {
      return lo + rnd() * (hi - lo);
    }
    g.scale(sharp, sharp);
    g.lineCap = 'round';

    // twigs
    for (i = 0; i < (front ? 5 : 7); i++) {
      var side = i % 2 ? 1 : -1,
        reach = between(45, 88) * side,
        y = FIRE_H - between(3, front ? 16 : 26);
      g.lineWidth = between(3, 6.5);
      g.strokeStyle = '#1d120b';
      g.beginPath();
      g.moveTo(cx - reach * 0.5, y - between(front ? 8 : 24, front ? 22 : 44));
      g.quadraticCurveTo(cx + reach * 0.3, y - 10, cx + reach, y);
      g.stroke();
      g.lineWidth *= 0.45;
      g.strokeStyle = '#6b4a30';
      g.stroke();
    }

    // sickle-shaped leaves, lowest last so they overlap like a real pile
    var greens = ['#4f6b3a', '#62804a', '#7a9460', '#8aa678', '#3f5a33', '#9bb08a', '#6d7f4b'];
    var leaves = [];
    for (i = 0; i < (front ? 46 : 40); i++) {
      var out = between(-1, 1);
      var height = (front ? 34 : 62) * Math.sqrt(1 - out * out);
      leaves.push({ x: cx + out * (front ? 84 : 72), y: FIRE_H - 4 - between(0, 1) * height, out: out });
    }
    leaves.sort(function (a, b) {
      return a.y - b.y;
    });
    leaves.forEach(function (leaf) {
      var long = between(30, 46),
        wide = between(6, 10),
        bend = between(-15, 15);
      g.save();
      g.translate(leaf.x, leaf.y);
      g.rotate(-Math.PI / 2 + leaf.out * 1.3 + between(-1.5, 1.5));
      var green = greens[Math.floor(rnd() * greens.length)];
      var burnt = rnd() < 0.4;
      var fill = g.createLinearGradient(-long / 2, 0, long / 2, 0);
      fill.addColorStop(0, green);
      fill.addColorStop(burnt ? 0.5 : 0.85, green);
      fill.addColorStop(burnt ? 0.85 : 1, burnt ? '#2b1a10' : '#4a5a32');
      g.beginPath();
      g.moveTo(-long / 2, 0);
      g.quadraticCurveTo(0, bend - wide, long / 2, bend * 0.3);
      g.quadraticCurveTo(0, bend + wide, -long / 2, 0);
      g.fillStyle = fill;
      g.shadowColor = 'rgba(0,0,0,.55)';
      g.shadowBlur = 3 * sharp;
      g.shadowOffsetY = 1.5 * sharp;
      g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(20,28,14,.55)';
      g.lineWidth = 0.7;
      g.stroke();
      g.strokeStyle = 'rgba(226,235,200,.55)'; // the vein
      g.beginPath();
      g.moveTo(-long / 2, 0);
      g.quadraticCurveTo(0, bend, long / 2 - 3, bend * 0.3);
      g.stroke();
      if (burnt) {
        g.fillStyle = 'rgba(255,120,30,.9)'; // a glowing tip
        g.beginPath();
        g.arc(long / 2 - 1.5, bend * 0.3, 1.5, 0, 7);
        g.fill();
      }
      g.restore();
    });
    return c;
  }

  /* ---------- the show ---------- */
  function light() {
    running = true;
    noise = noise || makeNoise();
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sharp = Math.min(3, window.devicePixelRatio || 1);
    var box = document.createElement('div');
    box.id = 'smokeShow';
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:99998;overflow:hidden;touch-action:none';
    // Smoke is soft, so it's worked out small and stretched. The leaves are drawn sharp.
    var smoke = document.createElement('canvas');
    smoke.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;max-width:none';
    var fire = makeCanvas(FIRE_W * sharp, FIRE_H * sharp);
    fire.style.cssText =
      'position:absolute;left:50%;bottom:0;max-width:none;width:' + FIRE_W + 'px;height:' + FIRE_H + 'px;margin-left:' + -FIRE_W / 2 + 'px';
    box.appendChild(smoke);
    box.appendChild(fire);
    document.body.appendChild(box);

    var sg = smoke.getContext('2d'),
      fg = fire.getContext('2d'),
      back = drawPile(false, sharp),
      front = drawPile(true, sharp),
      flame = makeCanvas(72, 88),
      flameG = flame.getContext('2d'),
      flameData = flameG.createImageData(72, 88),
      smokeData,
      W,
      H;

    function size() {
      var w = box.clientWidth || 1,
        h = box.clientHeight || 1,
        shrink = Math.sqrt(26000 / (w * h)); // about 26,000 dots, whatever the screen
      W = smoke.width = Math.max(1, Math.round(w * shrink));
      H = smoke.height = Math.max(1, Math.round(h * shrink));
      smokeData = sg.createImageData(W, H);
      smoke.ratio = w / h;
      smoke.start = 46 / h; // smoke leaves the top of the pile
    }
    size();
    window.addEventListener('resize', size);

    function drawSmoke(t) {
      var d = smokeData.data,
        drift = calm ? 0 : t,
        rise = calm ? 9 : 0.1 + 1.6 * ramp(t, 0.2, 3.2), // how high the smoke has got
        spread = calm ? 9 : Math.pow(ramp(t, 1.6, COVERED + 0.2), 2) * 2.8,
        thick = calm ? 3 : 2.3 + 1.2 * ramp(t, 2.8, COVERED),
        gone = calm ? 0 : Math.max(0, (t - CLEARING + 0.3) / (END - CLEARING + 0.3)) * 1.36,
        fade = calm ? ramp(t, 0.6, 2) * (1 - ramp(t, CLEARING, END - 1)) : ramp(t, 0.35, 0.9),
        patchy = calm ? 0.3 : 0.1 + 0.25 * ramp(t, 2.6, COVERED), // wispy at first, then solid
        glow = 1 - ramp(t, 5, 6.5);
      for (var y = 0, i = 0; y < H; y++) {
        var up = 1 - (y + 0.5) / H - smoke.start; // 0 at the fire, 1 at the top
        for (var x = 0; x < W; x++, i += 4) {
          var across = ((x + 0.5) / W - 0.5) * smoke.ratio;
          // two layers of cloud, the first pushing the second around so it curls
          var curl = at(across * 110 + 40, up * 110 - drift * 26);
          var cloud = at(across * 170 + curl * 46 + drift * 3, up * 150 + curl * 34 - drift * 46);
          var sway = across + (curl - 0.5) * 0.3 * Math.min(1, Math.max(0, up) * 3);
          var width = 0.05 + 0.13 * Math.max(0, up) + spread;
          var body = Math.exp(-(sway * sway) / (width * width));
          var top = 1 - ramp(up + (cloud - 0.5) * 0.35, rise - 0.3, rise);
          var low = up < 0 ? ramp(up, -0.05 - spread, 0) : 1;
          var a = body * top * low * (patchy + cloud * 1.1) * thick;
          a = a > 1 ? 1 : a < 0 ? 0 : a;
          if (gone) a *= ramp(cloud * 0.75 + up * 0.35 + 0.42 - gone, 0, 0.42);
          var light = 128 + cloud * 112 - curl * 14 - (1 - a) * 26;
          var warm = glow * Math.exp(-(across * across + up * up) * 22) * 40;
          d[i] = light + warm;
          d[i + 1] = light + warm * 0.35;
          d[i + 2] = light + 3 - warm * 0.5;
          d[i + 3] = 253 * a * fade;
        }
      }
      sg.putImageData(smokeData, 0, 0);
    }

    function drawFire(t) {
      var arrive = calm ? ramp(t, 0, 0.8) : ramp(t, 0, 0.45);
      var leave = ramp(t, CLEARING - 0.6, CLEARING + 0.6);
      var heat = calm ? 0.8 : ramp(t, 0.25, 1.3) * (1 - 0.35 * ramp(t, 2.5, 4.5)) * (1 - ramp(t, 4.8, 6));
      var d = flameData.data,
        time = calm ? 1 : t;
      for (var y = 0, i = 0; y < 88; y++)
        for (var x = 0; x < 72; x++, i += 4) {
          var up = 1 - y / 87,
            across = (x - 35.5) / 35.5;
          var lick = at(x * 1.5 + 9, y * 0.95 + time * 118) * 0.65 + at(x * 2.9 + 80, y * 1.7 + time * 190) * 0.35;
          var hot = heat * 1.05 - up * 1.35 - across * across * (0.8 + up * 2.4) + (lick - 0.5) * 1.3 * (0.35 + up);
          hot = Math.max(0, Math.min(1, hot * 1.5));
          d[i] = 255;
          d[i + 1] = 70 + 175 * Math.min(1, hot * 1.15);
          d[i + 2] = 10 + 150 * Math.pow(hot, 4);
          d[i + 3] = 255 * Math.min(1, hot * 2.6);
        }
      flameG.putImageData(flameData, 0, 0);

      fg.setTransform(1, 0, 0, 1, 0, 0);
      fg.clearRect(0, 0, fire.width, fire.height);
      fg.setTransform(sharp, 0, 0, sharp, 0, 0);
      fg.globalAlpha = calm ? arrive * (1 - leave) : 1 - leave;
      var down = calm ? 0 : (1 - arrive) * 90; // the pile slides up into view
      fg.drawImage(back, 0, down, FIRE_W, FIRE_H);
      fg.drawImage(flame, FIRE_W / 2 - 54, FIRE_H - 128 + down, 108, 116);
      fg.drawImage(front, 0, down, FIRE_W, FIRE_H);

      // light from the coals, and a few sparks
      var flicker = 0.75 + 0.25 * at(time * 90, 12);
      var coals = fg.createRadialGradient(FIRE_W / 2, FIRE_H - 22, 2, FIRE_W / 2, FIRE_H - 22, 74);
      coals.addColorStop(0, 'rgba(255,140,40,' + 0.5 * heat * flicker + ')');
      coals.addColorStop(1, 'rgba(255,90,20,0)');
      fg.globalCompositeOperation = 'source-atop';
      fg.fillStyle = coals;
      fg.fillRect(0, 0, FIRE_W, FIRE_H);
      fg.globalCompositeOperation = 'source-over';
      if (!calm)
        for (var s = 0; s < 12; s++) {
          var life = (t * (0.55 + (s % 4) * 0.12) + s * 0.37) % 1;
          fg.globalAlpha = heat * (1 - life) * (1 - leave);
          fg.fillStyle = s % 3 ? '#ffb347' : '#ff7a2a';
          fg.beginPath();
          fg.arc(FIRE_W / 2 + (((s * 29) % 70) - 35) * (0.6 + life) + Math.sin(life * 7 + s) * 7, FIRE_H - 44 - life * 150, 1.7 - life, 0, 7);
          fg.fill();
        }
      fg.globalAlpha = 1;
    }

    var started = null,
      skipped = 0,
      now = 0;
    box.addEventListener('click', function (e) {
      e.stopPropagation();
      if (now < CLEARING && now > 1) skipped += CLEARING - now;
    });

    requestAnimationFrame(function frame(clock) {
      if (started === null) started = clock;
      now = (clock - started) / 1000 + skipped;
      if (now >= END) {
        window.removeEventListener('resize', size);
        box.remove();
        running = false;
        return;
      }
      if (now > CLEARING + 0.8) box.style.pointerEvents = 'none'; // the app can be used again as it thins out
      drawSmoke(now);
      drawFire(now);
      requestAnimationFrame(frame);
    });
  }
})();
