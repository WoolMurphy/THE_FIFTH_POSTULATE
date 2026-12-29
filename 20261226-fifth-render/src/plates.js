// Internal renderer source. The bundler places this function inside the renderer closure.
function makePlateAtlas() {
  'use strict';
  const S = 512, PI = Math.PI, TAU = 2 * PI;
  const { cos, sin, tanh, sqrt, hypot, atan2 } = Math;
  const surface = (w, h) => {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const el = document.createElement('canvas');
      el.width = w;
      el.height = h;
      return el;
    }
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    throw new Error('FP.renderer needs a Canvas2D surface for instrument plates');
  };
  const atlas = surface(4 * S, 2 * S);
  const g = atlas.getContext('2d', { alpha: false });
  if (!g) throw new Error('FP.renderer could not create its plate atlas');
  // A small scratch surface serves as both a glyph probe and a layer of enamel grain.
  const patch = surface(128, 128);
  const pg = patch.getContext('2d');
  if (!pg) throw new Error('FP.renderer could not prepare its grain pattern');

  const sans = 'Arial, Helvetica, sans-serif';
  const heavy = '"Arial Black", Impact, "Arial Narrow", Arial, sans-serif';
  const type = '"Courier New", Consolas, monospace';
  const serif = 'Georgia, "Times New Roman", serif';
  const han = '"Microsoft YaHei", "DengXian", "PingFang SC", "Noto Sans CJK SC", "SimHei", "WenQuanYi Zen Hei", sans-serif';
  const ivory = '#e7dfbe', ink = '#182221', brass = '#bc9a61';
  let seed = 0x56b33a71;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const between = (a, b) => a + random() * (b - a);
  const choose = options => options[Math.floor(random() * options.length)];

  // Unknown font family names can pass FontFaceSet.check. Look for actual distinct
  // Han glyphs instead. A privacy-restricted canvas can always use the English copy.
  const hasHan = (() => {
    try {
      pg.font = 'bold 42px ' + han;
      pg.fillStyle = '#fff';
      pg.fillText('测', 4, 46);
      pg.fillText('量', 68, 46);
      const p = pg.getImageData(0, 0, 128, 52).data;
      let diff = 0;
      for (let row = 0; row < 52; ++row) {
        for (let col = 0; col < 64; ++col) {
          const i = (128 * row + col) * 4 + 3;
          if (Math.abs(p[i] - p[i + 256]) > 64) ++diff;
        }
      }
      return diff > 75;
    } catch (_) {
      return false;
    }
  })();

  function stops(gradient, colors) {
    colors.forEach((value, i) => {
      if (Array.isArray(value)) gradient.addColorStop(value[0], value[1]);
      else gradient.addColorStop(i / (colors.length - 1), value);
    });
    return gradient;
  }
  const ramp = (x0, y0, x1, y1, ...colors) =>
    stops(g.createLinearGradient(x0, y0, x1, y1), colors);
  const glow = (x, y, r, ...colors) =>
    stops(g.createRadialGradient(x, y, 0, x, y, r), colors);
  function rounded(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function box(x, y, w, h, color, r = 0) {
    g.fillStyle = color;
    if (r > 0) {
      rounded(x, y, w, h, r);
      g.fill();
    } else g.fillRect(x, y, w, h);
  }
  function rim(x, y, w, h, r, color, width) {
    rounded(x, y, w, h, r);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function line(points, color, width, fill = false) {
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
    if (fill) {
      g.closePath();
      g.fillStyle = color;
      g.fill();
    } else {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    }
  }
  const bar = (ax, ay, bx, by, color, width) => line([[ax, ay], [bx, by]], color, width);
  function arc(x, y, r, start, end, color, width, reverse = false) {
    g.beginPath();
    g.arc(x, y, r, start, end, reverse);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  const ring = (x, y, r, color, width) => arc(x, y, r, 0, TAU, color, width);
  function disk(x, y, r, color) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = color;
    g.fill();
  }
  function label(text, x, y, size, color, max, face = sans, weight = '700', align = 'center', angle = 0) {
    g.save();
    g.translate(x, y);
    if (angle) g.rotate(angle);
    g.font = weight + ' ' + size + 'px ' + face;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(text, 0, 0, max);
    g.restore();
  }
  function screw(x, y, r) {
    disk(x + 1, y + 2, r * 1.22, '#090d0da0');
    disk(x, y, r, ramp(x - r, y - r, x + r, y + r, '#494940', '#c5b897', '#605d51', '#39362d'));
    ring(x, y, r * 0.86, '#322f26ad', 1);
    const a = between(0, PI), dx = r * 0.72 * cos(a), dy = r * 0.72 * sin(a);
    bar(x - dx, y - dy, x + dx, y + dy, '#181916', Math.max(1.5, r * 0.28));
  }
  function fasten(w, inset, size) {
    for (const x of [inset, w - inset]) for (const y of [inset, S - inset]) screw(x, y, size);
  }
  // Five punch marks, the last re-scored. Geometric rather than a font glyph.
  function mark(x, y, step, color) {
    for (let i = 0; i < 5; i++) disk(x + i * step, y, step * 0.29, color);
    line([[x + 3.35 * step, y + 0.78 * step], [x + 4 * step, y + 0.78 * step],
      [x + 4 * step, y + 0.46 * step]], color, Math.max(1.5, step * 0.15));
  }
  function arrow(x, y, width, sign, color) {
    const q = [[-0.50,-0.10],[0.095,-0.10],[-0.10,-0.31],[0.05,-0.46],
      [0.5,0],[0.05,0.46],[-0.10,0.31],[0.095,0.10],[-0.5,0.10]];
    line(q.map(([u,v]) => [x + sign * width * u, y + width * v]), color, 1, true);
  }
  function wear(w, count, colors, gap = 11) {
    for (let n = 0; n < count; n++) {
      const edge = n & 3;
      const t = random() ** 3 * gap;
      let x = random() * w, y = random() * S;
      if (edge < 2) x = edge ? t : w - t;
      else y = edge === 2 ? t : S - t;
      const a = 1.3 + random() ** 2 * 9, b = between(0.5, 3.4);
      box(x, y, edge < 2 ? b : a, edge < 2 ? a : b, choose(colors));
    }
  }
  function scratches(w, count, color) {
    for (let i = 0; i < count; i++) {
      const x = between(10, w - 10), y = between(10, S - 10), l = 2 + random() ** 3 * 30;
      bar(x, y, x + l, y - l * between(-0.12, 0.43), color, between(0.35, 1.1));
    }
  }

  // Equation |p-c|^2=|c|^2-1 gives a line in c for each end point p.
  // Inversion in the resulting circle is a reflection in a disc geodesic.
  function circleThrough(a, b) {
    const da = 1 + a[0] * a[0] + a[1] * a[1], db = 1 + b[0] * b[0] + b[1] * b[1];
    const det = 2 * (a[0] * b[1] - a[1] * b[0]);
    if (Math.abs(det) < 1e-10) return null;
    const x = (da * b[1] - db * a[1]) / det;
    const y = (db * a[0] - da * b[0]) / det;
    return [x, y, sqrt(Math.max(0, x * x + y * y - 1))];
  }
  function chalkboard(w) {
    box(0, 0, w, S, ramp(0, 0, 0, S, '#7d5734', '#432d20', '#5d422d', '#211712'));
    box(9, 10, w - 18, S - 28, '#151c17', 3);
    box(16, 17, w - 32, 451, glow(358, 222, 493, '#215044', '#173d35', '#102820', '#0d1d1d'));
    rim(12, 13, w - 24, 459, 3, '#b18f5d99', 1.6);
    // Ghosts of an old calculation under the current one.
    g.save();
    g.beginPath();
    g.rect(17, 18, w - 34, 447);
    g.clip();
    g.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      const x = between(34, w - 60), y = between(33, 450);
      bar(x, y, x + between(48, 264), y + between(-24, 24),
        i % 3 ? '#eee9be06' : '#071b190c', between(4, 34));
    }
    for (let i = 0; i < 270; i++) {
      const x = between(16, w - 16), y = between(17, 465);
      bar(x, y, x + between(10, 155), y + between(-4, 4), '#e6ebcd0b', between(0.4, 1.5));
    }
    const ox = 229, oy = 240, r = 185;
    const screen = p => [ox + r * p[0], oy - r * p[1]];
    const edge = (a, b, color, width) => {
      const circle = circleThrough(a, b), A = screen(a), B = screen(b);
      if (!circle) { line([A, B], color, width); return; }
      const [x, y] = screen(circle);
      const start = atan2(A[1] - y, A[0] - x), end = atan2(B[1] - y, B[0] - x);
      const sweep = atan2(sin(end - start), cos(end - start));
      arc(x, y, circle[2] * r, start, start + sweep, color, width, sweep < 0);
    };
    const rho = tanh(0.5 * Math.acosh(1 / Math.tan(PI / 5)));
    const P = Array.from({ length: 5 }, (_, i) => {
      const a = PI / 2 + TAU * i / 5;
      return [rho * cos(a), rho * sin(a)];
    });
    ring(ox, oy, r, '#dddcbba0', 2.6);
    arc(ox + 1, oy - 1, r + 1.5, 0.26, 4.79, '#e6e1cf61', 1.6);
    for (let i = 0; i < 5; ++i) {
      const [cx, cy, radius] = circleThrough(P[i], P[(i + 1) % 5]);
      const reflected = P.map(p => {
        const dx = p[0] - cx, dy = p[1] - cy, s = radius ** 2 / (dx * dx + dy * dy);
        return [cx + s * dx, cy + s * dy];
      });
      for (let j = 0; j < 5; j++) {
        if (j !== i) edge(reflected[j], reflected[(j + 1) % 5], '#c1d5bf89', 1.9);
      }
    }
    const chalk = '#ece6cf', yellow = '#e3bb6d';
    for (let i = 0; i < 5; i++) {
      const p = P[i], next = P[(i + 1) % 5], prev = P[(i + 4) % 5];
      const [x, y] = screen(p);
      const tangent = q => {
        const [cx, cy, radius] = circleThrough(p, q);
        const dx = (cy - p[1]) / radius, dy = (p[0] - cx) / radius;
        const sign = dx * (q[0] - p[0]) + dy * (q[1] - p[1]) > 0 ? 1 : -1;
        return [dx * sign * 10, -dy * sign * 10];
      };
      const a = tangent(next), b = tangent(prev);
      edge(p, next, i === 4 ? yellow : chalk, 4);
      line([[x + a[0], y + a[1]], [x + a[0] + b[0], y + a[1] + b[1]],
        [x + b[0], y + b[1]]], yellow, 1.9);
      disk(x, y, 3.1, ivory);
      label('ABCDE'[i], x + p[0] * 57, y - p[1] * 57, 21, ivory, 24, serif, 'italic');
    }
    disk(ox, oy, 3.5, '#ede0af');
    label('O', ox + 13, oy + 8, 19, ivory, 22, serif, 'italic');
    label(hasHan ? '测 线 复 核' : 'TRAVERSE', 612, 78, 39, chalk, 287, hasHan ? han : type, '600', 'center', -0.027);
    bar(449, 111, w - 62, 103, '#d5d4bca6', 2.5);
    bar(451, 114, w - 86, 108, '#d5d4bc55', 1.1);
    label('V', w - 67, 72, 41, yellow, 51, serif, 'italic', 'center', 0.09);
    const formula = (s, x, y, size, color, theta) => {
      label(s, x + 1.6, y + 1.5, size, '#ede8c632', w - x - 37, serif, 'italic', 'left', theta);
      label(s, x, y, size, color, w - x - 37, serif, 'italic', 'left', theta);
    };
    formula('K = −1     {5, 4}', 464, 162, 38, chalk, 0.014);
    formula('α = π / 2', 483, 231, 48, yellow, -0.043);
    formula('A = 3π − 5α', 463, 303, 45, chalk, -0.026);
    formula('=  π / 2', 527, 376, 54, chalk, -0.038);
    bar(525, 411, 714, 402, '#e5c06baa', 3);
    bar(533, 416, 701, 410, '#e8c06261', 2);
    for (let i = 0; i < 580; ++i) {
      box(between(20, w - 20), 456 - 418 * random() ** 3, between(0.45, 2.8), 1.1,
        i % 4 ? '#111f1c62' : '#efeac458');
    }
    g.restore();
    box(4, 468, w - 8, 29, ramp(0, 468, 0, 497, '#181713', '#9c7547', '#422f20', '#211913'));
    box(75, 464, 132, 16, '#27261b', 3);
    box(76, 459, 129, 11, '#8f7450', 2);
    box(w - 205, 469, 63, 9, ivory, 3);
    box(w - 132, 469, 30, 9, '#dbaf5e', 3);
    fasten(w, 8, 4);
  }

  function azimuth() {
    // The animated pointer belongs to the shader. A positive physical angle turns
    // from the right-hand zero towards the top, including on a top-left canvas.
    box(0, 0, S, S, ramp(0, 0, S, S, '#55584b', '#2c3631', '#0e1413'));
    rim(7, 7, 498, 498, 18, '#181e1b', 5);
    rim(12, 12, 488, 488, 16, '#afac872e', 2);
    fasten(S, 35, 12);
    const x = 256, y = 256;
    disk(x, y + 5, 242, '#090d0c');
    disk(x, y, 239, ramp(65, 38, 447, 456, '#a98847', '#e4c883', '#866036', '#413018', '#bc9956', '#563e1e'));
    ring(x, y, 235, '#fff1bb5e', 2);
    ring(x, y, 222, '#4b321d', 5);
    ring(x, y, 218, '#101714', 5);
    disk(x, y, 216, glow(214, 210, 268, '#f0e6bc', '#dbcca4', [0.79, '#c4ad7b'], '#806b42'));
    ring(x, y, 211, '#8d703f', 2);
    ring(x, y, 168, '#362c1f', 2.2);
    ring(x, y, 166, '#6a5836', 1);
    const at = (a, r) => [x + r * cos(a), y - r * sin(a)];
    for (let i = 0; i < 96; i++) {
      const a = TAU * i / 96, major = i % 12 === 0, mid = i % 4 === 0;
      const color = i === 0 ? '#922b1f' : '#30271c';
      line([at(a, major ? 173 : mid ? 184 : 194), at(a, 208)], color, major ? 5 : mid ? 3 : 1.8);
    }
    const legends = ['0','π/4','π/2','3π/4','π','5π/4','3π/2','7π/4'];
    for (let i = 0; i < legends.length; ++i) {
      const [px,py] = at(TAU * i / 8, 137);
      label(legends[i], px, py, i & 1 ? 22 : 26, i ? '#2c271c' : '#84281a', 61, serif);
    }
    ring(x, y, 93, '#705c38ac', 1);
    for (let i = 0; i < 32; i++) {
      const a = TAU * i / 32;
      line([at(a, i % 4 ? 91 : 86), at(a, 96)], '#685633', i % 4 ? 1 : 1.8);
    }
    mark(x - 25, y - 63, 12.5, '#675737');
    label(hasHan ? '方位角' : 'AZIMUTH', x, y - 33, 18, ink, 109, hasHan ? han : sans);
    label('RAD', x, y + 37, 21, '#3f3522', 62, type);
    label('M  05', x, y + 61, 14, '#635237', 70, type);
    disk(x, y, 15, '#655132');
    disk(x, y, 11, ramp(x, 244, x, 267, '#d6b769', '#5c4628'));
    ring(x, y, 4, '#322820', 3);
    for (let i = 0; i < 4; i++) {
      const [bx, by] = at(PI / 4 + i * PI / 2, 229);
      screw(bx, by, 6);
    }
    arc(x, y, 213, 3.55, 5.35, '#fff5c65e', 4);
    scratches(S, 115, '#fff7d02a');
  }

  function gallery() {
    box(0, 0, S, S, '#352f23');
    box(4, 4, 504, 504, ramp(0, 0, 490, 512, '#345f50', '#18463d', '#143e34', '#0e2e27'), 14);
    rim(18, 18, 476, 476, 8, '#ded6ae', 4);
    rim(24, 24, 464, 464, 5, '#dcd5b953', 1.5);
    mark(57, 66, 14, ivory);
    label(hasHan ? '几 何 研 究 所' : 'GEOMETRY INSTITUTE', 283, 68, 26, ivory, 285, hasHan ? han : sans);
    bar(48, 103, 464, 103, ivory, 3);
    label('05', 177, 226, 233, '#ebe1bc', 249, heavy, '900');
    arrow(387, 217, 153, 1, '#eae1bd');
    bar(48, 344, 465, 344, ivory, 3);
    label(hasHan ? '测 量 廊' : 'SURVEY', 256, 390, 57, '#e7dfbe', 341, hasHan ? han : heavy, '800');
    label(hasHan ? 'SURVEY  GALLERY' : 'G A L L E R Y', 256, 450, 24, '#cfccab', 338, sans);
    scratches(S, 90, '#82a08126');
    wear(S, 480, ['#7b512ee3','#383425dc','#aea27298','#9f774881'], 37);
    for (const x of [36, 476]) {
      for (const y of [36, 476]) {
        for (let i = 0; i < 8; i++) {
          const dx = between(-9, 9);
          bar(x + dx, y, x + dx - 1, y + between(9, 34), '#6c462972', between(1, 3));
        }
      }
    }
    fasten(S, 36, 8.5);
  }

  function warning() {
    const red = '#8e2d25', cream = '#e7dcb6';
    box(0, 0, S, S, '#32201a');
    box(5, 5, 502, 502, ramp(30, 0, 385, S, '#ad4232', red, '#601911'), 10);
    rim(19, 19, 474, 474, 7, cream, 5);
    box(36, 36, 440, 252, ramp(0, 35, 450, 276, '#d1c29f', '#eee2bf', '#d4c299'), 3);
    // Cast warning symbol, high-contrast even with the red channel suppressed.
    g.save();
    g.lineJoin = 'round';
    line([[256,65],[370,258],[142,258],[256,65]], '#81271e', 22);
    line([[239,116],[273,116],[265,194],[247,194]], red, 1, true);
    disk(256, 222, 14, red);
    g.restore();
    label(hasHan ? '当 心 机 械' : 'CAUTION', 256, 345, 68, cream, 391, hasHan ? han : heavy, '900');
    label('MOVING PARTS', 256, 408, 31, '#f0e4c0', 378, sans, '800');
    g.save();
    g.beginPath();
    g.rect(40, 440, 432, 28);
    g.clip();
    for (let i = 0; i < 10; i++) bar(14 + i * 52, 474, 51 + i * 52, 435, cream, 17);
    g.restore();
    scratches(S, 170, '#251c1636');
    wear(S, 430, ['#40231c','#ad865d','#7c704e','#e6dbb9b0'], 40);
    fasten(S, 34, 8);
  }

  function relay() {
    box(0, 0, S, S, '#141d1b');
    box(7, 7, 498, 498, ramp(0, 4, 320, S, '#707569', '#495648', '#3f4e48', '#253532'), 7);
    rim(11, 11, 490, 490, 7, '#9ca78b68', 2);
    box(52, 28, 408, 43, '#202822', 3);
    box(56, 30, 400, 37, ramp(56, 23, 380, 73, '#846537', '#c7a46b', '#977748'), 2);
    label(hasHan ? '继 电 器' : 'RELAY', 147, 50, 22, '#251d12', 145, hasHan ? han : sans);
    bar(245, 35, 245, 63, '#453619', 1.7);
    label('R - 024  /  V', 348, 50, 21, '#211e16', 164, type);
    screw(69, 48, 4);
    screw(443, 48, 4);
    box(39, 92, 434, 232, '#85907b', 7);
    box(38, 88, 434, 232, '#111b18', 7);
    box(44, 94, 422, 220, ramp(40, 95, 40, 316, '#080e0c', '#302e23', '#0a100f'), 3);
    for (let row = 0; row < 12; row++) {
      box(52, 105 + 16 * row, 406, 7, '#070b0b', 3);
      bar(57, 113 + 16 * row, 451, 113 + 16 * row, '#63624e55', 1.5);
    }
    for (const [i, x] of [124, 256, 388].entries()) {
      const warm = i !== 1;
      // A glass envelope, dark plate, support rods and a double filament.
      box(x - 45, 113, 90, 172, '#060e0ca8', 35);
      box(x - 42, 109, 84, 174, ramp(x - 43, 100, x + 43, 100,
        '#767c68', '#504e3dcf', '#30291c9c', '#2f2b2066', '#b8afa170'), 33);
      rim(x - 42, 109, 84, 174, 33, '#c4bda170', 2);
      box(x - 26, 140, 52, 100, '#191c17', 7);
      if (warm) disk(x, 208, 72, glow(x, 208, 72, '#f69b4390', '#a9652a39', '#cb762600'));
      for (const s of [-1, 1]) {
        bar(x + s * 20, 140, x + s * 20, 270, '#b18f5c', 3);
        bar(x + s * 9, 158, x + s * 9, 255, warm ? '#efae56' : '#7e7050', 3.3);
      }
      for (let j = 0; j < 7; j++) {
        bar(x - 21, 163 + 12 * j, x + 21, 162 + 12 * j, '#181911c9', 4.5);
        bar(x - 18, 165 + 12 * j, x + 18, 164 + 12 * j, '#b4905b9e', 1.3);
      }
      bar(x - 31, 136, x - 31, 240, '#f8f0d553', 5);
      arc(x, 144, 29, 3.67, 4.71, '#fff4d780', 3.5);
      box(x - 49, 263, 98, 34, ramp(x - 49, 263, x + 49, 263,
        '#1a1914', '#524333', '#181916', '#100f0d', '#4d4837'), 6);
      bar(x - 45, 268, x + 45, 268, '#bd9866', 4);
      label('V' + (i + 1), x, 285, 15, '#c1b099', 44, type);
    }
    for (const [i, x] of [86, 171, 256, 341, 426].entries()) {
      const up = i === 0 || i === 3;
      disk(x, 360, 16, '#131913');
      disk(x, 360, 11, glow(x-3, 357, 16, ...(up ? ['#f9d58f','#c39845','#714322'] : ['#5d6752','#323a2b','#121811'])));
      disk(x, 414, 30, '#1c2321');
      disk(x, 414, 27, ramp(x - 20, 392, x + 22, 440, '#c2b18c', '#5e5949', '#1e201e'));
      disk(x, 414, 18, '#131511');
      const offset = up ? -16 : 16;
      box(x - 8, 414 + Math.min(offset, 0) - 3, 16, 22, ramp(x - 8, 414, x + 8, 414,
        '#736f60', '#e0d1a8', '#6c705f'), 4);
      disk(x, 414 + offset, 9, '#c4bb9f');
      label(String(i + 1).padStart(2, '0'), x, 466, 19, '#cfceb4', 54, type);
    }
    scratches(S, 115, '#c6c9961b');
    wear(S, 240, ['#5f472e','#a68761','#1c261f'], 15);
    fasten(S, 27, 10.5);
  }

  function lightbox(w) {
    box(0, 0, w, S, '#171913');
    box(9, 10, w-18, S-20, ramp(0, 0, w, 0, '#5a5741', '#282e26', '#494432', '#2b2b1f'), 8);
    box(24, 26, w-48, S-52, '#100e09', 11);
    box(32, 34, w-64, S-68, ramp(0, 34, 0, 478, '#895524', '#dda143', '#ffd67a',
      '#f6c560', '#e2a344', '#935623'), 6);
    box(32, 34, w-64, S-68, ramp(32, 34, w - 32, 34, '#4f2b11aa', [0.11,'#74421100'],
      [0.69,'#fff0b335'], [0.89,'#aa731600'], '#623710ac'), 6);
    const dark = '#2c2415';
    for (let i = 0; i < 73; i++) bar(40, 42 + i * 6, w - 40, 42 + i * 6, '#fff2ca14', 1.8);
    arrow(212, 256, 264, -1, dark);
    bar(399, 95, 399, 417, '#382a16cd', 6);
    label(hasHan ? '实验区' : 'LAB', 688, 209, 169, dark, 500, hasHan ? han : heavy, '900');
    label(hasHan ? 'LABORATORY' : 'EXPERIMENTAL WING', 688, 358, hasHan ? 63 : 49, dark, 492, sans, '800');
    scratches(w, 95, '#77400c25');
    wear(w, 210, ['#695738', '#23180b', '#a67c48'], 14);
    fasten(w, 18, 7.5);
  }

  function drawing() {
    box(0, 0, S, S, ramp(0, 0, S, S, '#8c704b', '#ccb88b', '#a18961'));
    box(7, 4, 498, 502, glow(201, 196, 381, '#e3d4b2', '#d9c8a0', '#c2ae89', '#ad9064'));
    const blue = '#304951', red = '#8e3b2e';
    for (let i = 0; i <= 29; i++) {
      const k = 24 + 16 * i, color = i % 5 ? '#465c6120' : '#40575f36';
      bar(k, 24, k, 488, color, 1);
      bar(24, k, 488, k, color, 1);
    }
    rim(24, 24, 464, 464, 0, blue, 2.2);
    label(hasHan ? '平 行 角 复 测' : 'LIMITING PARALLELS', 45, 56, 25, blue, 297, hasHan ? han : type, '700', 'left');
    label('H / 05', 412, 56, 26, blue, 130, type);
    bar(24, 85, 488, 85, blue, 2);
    const x = 195, y = 245, r = 137;
    // d=1, curvature -1. Geodesic normal to the x-axis through tanh(d/2).
    // Its ideal endpoints make angles +/-acos(tanh(d)) at the observer.
    const d = 1, c = 1 / tanh(d), radius = sqrt(c*c - 1), a = Math.acos(tanh(d));
    const bx = x + r * cos(a), by = r * sin(a), foot = x + r * tanh(d / 2);
    ring(x, y, r, blue, 2.6);
    bar(x - r - 12, y, x + r + 12, y, '#38505c90', 1.2);
    bar(x, y - r - 10, x, y + r + 10, '#38505c90', 1.2);
    arc(x + c*r, y, r*radius, PI / 2 + a, 3 * PI / 2 - a, blue, 3);
    for (const s of [-1, 1]) {
      bar(x, y, bx, y + by * s, red, 2.7);
      disk(bx, y + by * s, 4.3, red);
    }
    bar(x, y, foot, y, blue, 2.5);
    line([[foot - 10, y], [foot - 10, y + 10], [foot, y + 10]], blue, 1.8);
    arc(x, y, 35, -a, 0, red, 2.1);
    disk(x, y, 4, blue);
    label('O', x - 14, y + 15, 20, blue, 23, serif, 'italic');
    label('d', x + 29, y + 13, 19, blue, 20, serif, 'italic');
    label('Π', x + 44, y - 15, 16, red, 21, serif, 'italic');
    label('K = −1', 409, 135, 24, blue, 112, serif, 'italic');
    label('d = 1', 409, 171, 25, blue, 112, serif, 'italic');
    bar(357, 199, 465, 199, blue, 1.3);
    label('Π(d)', 410, 230, 25, blue, 99, serif, 'italic');
    label('0.705', 412, 271, 28, red, 109, type);
    label('RAD', 413, 304, 17, blue, 109, type);
    bar(24, 402, 488, 402, blue, 2);
    label('Π = 2 atan(e⁻ᵈ)', 46, 448, 28, blue, 258, serif, 'italic', 'left');
    // Rubber stamp, fold lines and two rusted binding holes.
    g.save();
    g.translate(396, 417);
    g.rotate(-0.17);
    rim(-68, -31, 136, 62, 3, '#90382bd9', 3);
    rim(-63, -26, 126, 52, 2, '#90382bab', 1);
    label(hasHan ? '复  核' : 'CHECK', 0, 2, 30, '#89392bd6', 107, hasHan ? han : type);
    g.restore();
    for (const yy of [152, 361]) {
      disk(30, yy, 8, '#83613da8');
      disk(31, yy, 5, '#423b2a');
    }
    box(221, 4, 28, 501, ramp(221, 0, 249, 0, '#5d452500', '#50391e29', '#fff3cb3e', '#a4782e00'));
    box(8, 307, 496, 20, ramp(0, 307, 0, 327, '#79553200', '#fff7da38', '#4933162a', '#84572200'));
    ring(42, 416, 76, '#77481c24', 3.6);
    arc(43, 418, 74, -1.18, 1.78, '#8e60212a', 2);
    scratches(S, 93, '#ebe3ca65');
    wear(S, 415, ['#776043a6','#806b4a9c','#dfcca5a3'], 19);
  }

  function archive() {
    box(0, 0, S, S, ramp(0, 0, 0, S, '#0d100f', '#251f16', '#0e0f0e'));
    // Stagger the bands and top edges. The fourth jacket lost its paper label.
    const books = [
      [8, 91, 41, '#554833', '#856e4a', 'I'],
      [101, 101, 22, '#283b31', '#4d6450', 'II'],
      [204, 89, 31, '#592c21', '#834939', 'III'],
      [295, 98, 70, '#2d312e', '#57564b', 'IV'],
      [395, 108, 36, '#37332a', '#635945', 'V']
    ];
    for (const [i, [x, width, top, base, light, code]] of books.entries()) {
      const mid = x + width / 2, band = top + (i === 2 ? 72 : 50);
      box(x, top, width, 474 - top, ramp(x, 0, x + width, 0, '#161813', base, light, base, '#121510'), 6);
      box(x+5, top+4, width-10, 12, ramp(0, top, 0, top+16, '#261e15', light, base), 3);
      for (let j = 1; j < width - 1; j += 3) {
        bar(x + j, top + 14, x + j, 463, j % 2 ? '#f8eace0b' : '#090b0b1d', 1);
      }
      for (const h of [band - 14, band - 9, 370 + i * 6, 377 + i * 6]) {
        bar(x + 8, h, x + width - 8, h, '#c1a677bd', 2.5);
      }
      if (i === 3) {
        box(x + 12, band, width - 24, 115, '#29281cad', 1);
        line([[x+13,band+1],[x+width-12,band+1],[x+width-12,band+28],
          [x+47,band+16],[x+35,band+29],[x+13,band+35]], '#b8a77e', 1, true);
        label(code, mid, 321, 33, '#b19d6e', width - 20, serif);
      } else {
        box(x + 12, band + 2, width - 24, 114, '#111710b8', 3);
        box(x + 11, band, width - 24, 111, i % 2 ? '#d0be8d' : '#c5b589', 3);
        rim(x + 15, band + 4, width - 32, 103, 2, '#6a6249', 1.3);
        label('H', mid, band + 21, 15, '#3f4332', width - 38, type);
        bar(x + 23, band + 35, x + width - 23, band + 35, '#594d37', 1.5);
        label(code, mid, band + 73, 32, '#242820', width - 37, serif);
        mark(mid - 16, 309 + 7 * i, 8, '#c7ad77bc');
      }
      const by = 424 + (i % 2) * 7;
      disk(mid, by + 3, 19, '#111712bd');
      disk(mid, by, 18, ramp(mid - 15, by - 16, mid + 15, by + 15, '#58472a', '#b89a5f', '#46331a'));
      disk(mid, by, 11, '#100f0c');
      ring(mid, by, 12, '#413921', 1.5);
      for (let k = 0; k < 64; ++k) {
        const xx = x + between(5, width - 5), yy = top + between(6, 456 - top);
        bar(xx, yy, xx + 1, yy + between(1.2, 6.4), choose(['#241c145c','#c6ae732c']), 1.3);
      }
    }
    box(0, 459, S, 18, ramp(0, 459, 0, 477, '#080b0b00', '#0a0d0cb8'));
    box(0, 475, S, 37, ramp(0, 475, 0, 512, '#b19a70', '#5c4a31', '#302b21', '#453a2a'));
    box(176, 481, 160, 25, brass, 2);
    label('S – 05', 256, 495, 19, ink, 110, type);
    screw(186, 494, 4);
    screw(326, 494, 4);
  }

  // Draw in final display proportions and compress horizontally into a square cell.
  const plates = [[1.65, chalkboard], [1, azimuth], [1, gallery], [1, warning],
    [1, relay], [2, lightbox], [1, drawing], [1, archive]];
  plates.forEach(([aspect, draw], id) => {
    seed = (0x6ac90a5b ^ Math.imul(id + 1, 0x9e3779b1)) >>> 0;
    g.save();
    g.translate((id % 4) * S, Math.floor(id / 4) * S);
    g.beginPath();
    g.rect(0, 0, S, S);
    g.clip();
    g.scale(1 / aspect, 1);
    draw(S * aspect);
    g.restore();
  });

  // No whole-atlas GPU readback. One repeatable 64 KiB grain stamp.
  const grain = pg.createImageData(128, 128), data = grain.data;
  for (let i = 0; i < data.length; i += 4) {
    const shade = random() > 0.58 ? 255 : 0;
    data[i] = data[i + 1] = data[i + 2] = shade;
    data[i + 3] = Math.floor(random() * 12);
  }
  pg.putImageData(grain, 0, 0);
  const pattern = g.createPattern(patch, 'repeat');
  if (pattern) box(0, 0, atlas.width, atlas.height, pattern);
  return atlas;
}
