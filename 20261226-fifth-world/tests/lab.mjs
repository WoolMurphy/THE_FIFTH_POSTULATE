/**
 * 数学候补台架 L01–L18 的独立复核。运行 node tests/lab.mjs。
 *
 * 只用 Node 内置库，不载入 FP.world、FP.geometry 或浏览器。
 * 用未来双曲面 (t,x,y) 作验算，不向世界导出这种坐标。
 * 浮点公差只用于检查理论恒等式，不能拿来充当玩家操作容差。
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const {
  PI, abs, max, min, hypot, sqrt, acos, atan2, sin, cos, exp, log,
  asinh, acosh, atanh, sinh, cosh, tanh,
} = Math;
const O = [1, 0, 0], EX = [0, 1, 0], EY = [0, 0, 1];
const EPS = 1e-9;
const close = (a, b, eps = EPS) => assert.ok(
  Number.isFinite(a) && Number.isFinite(b) && abs(a - b) <= eps,
  `expected ${a} ≈ ${b} within ${eps}`
);
function same(a, b, eps) {
  assert.equal(a.length, b.length);
  a.forEach((x, i) => close(x, b[i], eps));
}
function report(t, data) {
  t.diagnostic(JSON.stringify(data, (key, x) => {
    if (typeof x !== 'number') return x;
    assert.ok(Number.isFinite(x));
    return Number(x.toFixed(9));
  }));
}
const dot = (a, b) => -a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (a, p, b, q) => p.map((x, j) => a * x + b * q[j]);
const polar = (r, phi) => [cosh(r), sinh(r) * cos(phi), sinh(r) * sin(phi)];
const fermi = (s, u) => [cosh(u) * cosh(s), cosh(u) * sinh(s), sinh(u)];
const axisX = (s, [t, x, y]) =>
  [t * cosh(s) + x * sinh(s), t * sinh(s) + x * cosh(s), y];
const axisY = (s, [t, x, y]) =>
  [t * cosh(s) + y * sinh(s), x, t * sinh(s) + y * cosh(s)];
const spin = (a, [t, x, y]) => [t, x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];
const clampCos = x => max(-1, min(1, x));
const cone = ([t, x, y]) => [x / t, y / t]; // Beltrami–Klein
const disk = ([t, x, y]) => [x / (t + 1), y / (t + 1)];
function fromDisk([x, y]) {
  const s = x * x + y * y;
  assert.ok(s < 1);
  return [(1 + s) / (1 - s), 2 * x / (1 - s), 2 * y / (1 - s)];
}
function dist(p, q) {
  close(dot(p, p), -1);
  close(dot(q, q), -1);
  const v = lin(1, p, -1, q);
  const d2 = dot(v, v);
  assert.ok(d2 >= -EPS);
  return 2 * asinh(sqrt(max(0, d2)) / 2);
}
function tangent(p, q) {
  const v = lin(1, q, dot(p, q), p);
  const norm = sqrt(dot(v, v));
  assert.ok(norm > EPS);
  return v.map(x => x / norm);
}
function angle(a, b, c) {
  return acos(clampCos(dot(tangent(b, a), tangent(b, c))));
}
function geodesic(p, v, s) {
  close(dot(p, v), 0);
  close(dot(v, v), 1);
  return lin(cosh(s), p, sinh(s), v);
}
// 定向正交基 (p, v, left(p,v))。p=O、v=EX 时 left=EY。
const left = (p, v) => [
  p[2] * v[1] - p[1] * v[2],
  p[2] * v[0] - p[0] * v[2],
  p[0] * v[1] - p[1] * v[0],
];
function transport(p, q, v) {
  close(dot(v, p), 0);
  const w = lin(1, v, dot(v, q) / (1 - dot(p, q)), lin(1, p, 1, q));
  close(dot(w, q), 0);
  close(dot(w, w), dot(v, v));
  return w;
}
function walk(sides, turn) {
  let p = O, v = EX, across = EY;
  const points = [p];
  for (const d of sides) {
    const q = geodesic(p, v, d);
    const w = lin(sinh(d), p, cosh(d), v);
    // 侧向列沿测地段保持不变。平行推进整个标架可避免远处反复做差求叉积。
    v = lin(cos(turn), w, sin(turn), across);
    across = lin(-sin(turn), w, cos(turn), across);
    p = q;
    points.push(p);
  }
  return { points, heading: v };
}
function gyro(loop) {
  const initial = tangent(loop[0], loop[1]);
  let v = initial;
  for (let i = 0; i < loop.length; ++i) {
    v = transport(loop[i], loop[(i + 1) % loop.length], v);
  }
  return atan2(dot(v, left(loop[0], initial)), dot(v, initial));
}
function area(poly) {
  const n = poly.length;
  if (n < 3) return 0;
  return (n - 2) * PI - poly.reduce((a, p, i) =>
    a + angle(poly[(i + n - 1) % n], p, poly[(i + 1) % n]), 0);
}
function bisectIncreasing(f, a, b, target) {
  assert.ok(f(a) <= target && target <= f(b));
  for (let i = 0; i < 54; ++i) {
    const c = (a + b) / 2;
    if (f(c) < target) a = c;
    else b = c;
  }
  return (a + b) / 2;
}

// 粗步进可达性。判定方隐藏连续读数，手轮只收到偏小、到位或偏大。
// 仅验证已知单调操作的可达性，不替代独立盲解。
function needle(residual, band) {
  assert.ok(Number.isFinite(residual) && band >= 0);
  return abs(residual) <= band ? 0 : Math.sign(residual);
}
function seekStop(lo, hi, feedback) {
  assert.ok(Number.isInteger(lo) && Number.isInteger(hi));
  for (let a = lo, b = hi; a <= b;) {
    const stop = Math.floor((a + b) / 2);
    const reading = feedback(stop);
    assert.ok([-1, 0, 1].includes(reading));
    if (reading === 0) return stop;
    if (reading < 0) a = stop + 1;
    else b = stop - 1;
  }
  assert.fail(`no reachable slot between ${lo} and ${hi}`);
}

test('L01 斜撑。乘积空间斜向与两个极限平面的读数', t => {
  const a = 2, b = 1.4;
  const span = beta => hypot(dist(polar(a, 0), polar(b * cos(beta), PI / 2)), b * sin(beta));
  const target = 2.630096037715972;
  close(span(0), acosh(cosh(a) * cosh(b)));
  close(span(PI / 2), hypot(a, b));
  let previous = Infinity;
  for (let i = 0; i <= 90; ++i) {
    const beta = PI * i / 180;
    const measured = span(beta);
    close(measured, hypot(acosh(cosh(a) * cosh(b * cos(beta))), b * sin(beta)));
    assert.ok(measured < previous);
    previous = measured;
  }
  close(bisectIncreasing(x => -span(x), 0, PI / 2, -target), PI / 4);
  assert.ok([40, 50].every(d => abs(span(d * PI / 180) - target) > 0.02));
  const beta = seekStop(0, 90, i => needle(target - span(i * PI / 180), 0.01)) * PI / 180;
  close(span(beta), target, 0.01);
  report(t, { flat: span(PI / 2), tilted: span(PI / 4), horizontal: span(0) });
});

test('L02 刮壁车。等距曲线弧长不能拿起止点的测地距离代替', t => {
  const length = 2.4, u = log(2);
  const wheel = length * cosh(u);
  close(wheel, 3);
  const chord = dist(fermi(0, u), fermi(length, u));
  close(chord, 2 * asinh(cosh(u) * sinh(length / 2)));
  assert.ok(chord < wheel - 0.1);
  const approximateArc = n => n * dist(fermi(0, u), fermi(length / n, u));
  assert.ok(approximateArc(8) > chord);
  assert.ok(approximateArc(64) > approximateArc(8));
  close(approximateArc(512), wheel, 2e-6);
  same([acosh(5 / 4), acosh(5 / 4) * -1], [u, -u]);
  const stop = seekStop(0, 120, i => needle(length * cosh(i / 100) - wheel, 0.015));
  close(length * cosh(stop / 100), wheel, 0.015);
  report(t, { wheel, chord, offset: u });
});

test('L03 分光门。由两道弦长反求开角与起距，第三道排除线性外推', t => {
  const r = 0.9, delta = 0.95, phi = PI / 5;
  const widths = [0, 1, 2].map(i => {
    const rho = r + i * delta;
    const a = dist(polar(rho, -phi / 2), polar(rho, phi / 2));
    close(a, 2 * asinh(sinh(rho) * sin(phi / 2)));
    return a;
  });
  const [u, v] = widths.map(w => sinh(w / 2));
  const rFound = atanh(sinh(delta) / (v / u - cosh(delta)));
  close(rFound, r);
  close(2 * Math.asin(u / sinh(rFound)), phi);
  // 首门联动后，整个滑轨区间都能保持首门合拢，次门误差严格单向。
  let previous = Infinity;
  for (let stop = 55; stop <= 145; ++stop) {
    const start = stop / 100;
    const locked = 2 * Math.asin(u / sinh(start));
    assert.ok(locked > 0.2 && locked < 1.3);
    const reading = 2 * asinh(sinh(start + delta) * sin(locked / 2));
    assert.ok(reading < previous);
    previous = reading;
  }
  const linearMiss = widths[2] - 2 * widths[1] + widths[0];
  assert.ok(linearMiss > 0.5);
  const far = 8;
  const distantChord = 2 * asinh(sinh(far) * sin(phi / 2));
  close(distantChord, 2 * far + 2 * log(sin(phi / 2)), 3e-6);
  assert.ok(phi * sinh(far) > 60 * distantChord && distantChord < 2 * far);
  const lockedWidth = (start, gate) => 2 * asinh(sinh(start + gate * delta) * u / sinh(start));
  const stop = seekStop(55, 145, i => needle(widths[1] - lockedWidth(i / 100, 1), 0.005));
  widths.forEach((target, j) => close(lockedWidth(stop / 100, j), target, 0.02));
  report(t, { widths, linearMiss, distantChord, distantArc: phi * sinh(far) });
});

function crossings(vertices) {
  const xy = vertices.map(cone);
  const sign = (a, b, p) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const n = vertices.length;
  let count = 0;
  for (let i = 0; i < n; ++i) {
    const a = xy[i], b = xy[(i + 1) % n];
    for (let j = i + 1; j < n; ++j) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      const c = xy[j], d = xy[(j + 1) % n];
      if (sign(a, b, c) * sign(a, b, d) < 0 && sign(c, d, a) * sign(c, d, b) < 0) count++;
    }
  }
  return count;
}

test('L04 回齿。相同转角和步数有两个原始闭合步长，交点数区分它们', t => {
  const turn = 2 * PI / 3;
  const results = [];
  for (const k of [1, 2, 3]) {
    const half = cos(k * PI / 7) / cos(turn / 2);
    if (k === 3) {
      assert.ok(half < 1);
      continue;
    }
    const step = 2 * acosh(half);
    for (const sign of [-1, 1]) {
      const { points, heading } = walk(Array(7).fill(step), sign * turn);
      same(points.at(-1), O, 1e-8);
      same(heading, EX, 1e-8);
      const nearest = 2 * asinh(sinh(step / 2) * sin(PI / 7) / sin(k * PI / 7));
      close(min(...points.slice(1, -1).map(p => dist(p, O))), nearest);
      assert.ok(nearest > 0.75);
      const hits = crossings(points.slice(0, -1));
      assert.equal(hits, k === 1 ? 0 : 7);
      if (sign > 0) results.push({ k, step, hits, nearest });
    }
  }
  assert.equal(results.length, 2);
  // 粗差试跑。接近闭合才压下卡舌，最后一个接点吸附回原点。
  const pass = [];
  for (const sign of [-1, 1]) {
    const accepted = [];
    for (let i = 300; i <= 1275; ++i) {
      const step = i / 500;
      const { points, heading } = walk(Array(7).fill(step), turn * sign);
      const end = points.at(-1);
      if (dist(end, O) > 0.025) continue;
      const aim = transport(end, O, heading);
      if (abs(atan2(aim[2], aim[1])) > 0.03) continue;
      if (crossings(points.slice(0, -1)) === 7) accepted.push(step);
    }
    pass.push(accepted);
  }
  assert.deepEqual(pass[0], pass[1]);
  assert.deepEqual(pass[0], [1.372, 1.374, 1.376, 1.378, 1.38, 1.382, 1.384]);
  report(t, { results, acceptedStops: pass[0] });
});

function hexOpposite(x) {
  return x.map((a, i) => {
    const b = x[(i + 1) % 3], c = x[(i + 2) % 3];
    return acosh((cosh(a) + cosh(b) * cosh(c)) / (sinh(b) * sinh(c)));
  });
}
test('L05 三联绞盘。反算、走完六条边并检查全部 9,261 种卡齿', t => {
  const x = [0.8, 1.1, 1.4], y = hexOpposite(x);
  same(hexOpposite(y), x);
  const edges = [x[0], y[2], x[1], y[0], x[2], y[1]];
  const { points, heading } = walk(edges, PI / 2);
  same(points.at(-1), O);
  same(heading, EX);
  close(area(points.slice(0, -1)), PI);
  const stops = Array.from({ length: 21 }, (_, i) => (12 + i) / 20);
  let nearestMiss = Infinity, solutions = 0;
  for (const a of stops) for (const b of stops) for (const c of stops) {
    const reading = hexOpposite([a, b, c]);
    const residual = max(...reading.map((s, i) => abs(s - y[i])));
    if (residual <= 0.01) {
      same([a, b, c], x);
      solutions++;
    } else nearestMiss = min(nearestMiss, residual);
  }
  assert.equal(solutions, 1);
  assert.ok(nearestMiss > 0.02);
  report(t, { y, solutions, nearestMiss });
});

test('L06 走满一圈。面积 2π 也能回针不偏，枚举两端点的 28 种选择', t => {
  const edge = 2 * acosh(cos(PI / 8) / sin(PI / 4));
  const radius = asinh(sinh(edge / 2) / sin(PI / 8));
  const vertices = Array.from({ length: 8 }, (_, i) => polar(radius, i * PI / 4));
  close(area(vertices), 2 * PI);
  close(gyro(vertices), 0);
  const segmentAreas = [];
  let success = 0;
  for (let i = 0; i < 8; ++i) for (let j = i + 1; j < 8; ++j) {
    const a = vertices.slice(i, j + 1), b = vertices.slice(j).concat(vertices.slice(0, i + 1));
    close(area(a) + area(b), 2 * PI);
    for (const poly of [a, b]) {
      close(cos(gyro(poly)), cos(-area(poly)));
      close(sin(gyro(poly)), sin(-area(poly)));
    }
    if (i === 0 && j <= 4) segmentAreas.push(area(a));
    const passed = [a, b].every(poly => abs(PI - abs(gyro(poly))) < 0.03);
    assert.equal(passed, j - i === 4);
    if (passed) success++;
  }
  assert.equal(success, 4);
  report(t, { edge, radius, segmentAreas, success });
});

function mirror(s, tilt) {
  const normal = lin(cos(tilt), axisX(s, EX), sin(tilt), EY);
  close(dot(normal, normal), 1);
  return p => lin(1, p, -2 * dot(p, normal), normal);
}
test('L07 两次反印。镜距固定而位置可变，离轴标记的位移更大', t => {
  const gap = 0.65;
  const marks = [O, fermi(0, acosh(1.5))];
  const targets = marks.map(p => axisX(2 * gap, p));
  for (const a of [-0.45, 0, 0.30]) {
    const first = mirror(a, 0), second = mirror(a + gap, 0);
    for (const [i, p] of marks.entries()) {
      same(first(first(p)), p);
      same(second(first(p)), targets[i]);
    }
  }
  const shifts = marks.map((p, i) => dist(p, targets[i]));
  same(shifts, [2 * gap, 2 * asinh(1.5 * sinh(gap))]);
  // 第一枚标记恰在第一条镜线，绕它偏转不会改变它自己的位置。
  const skew = mirror(0, 0.25), last = mirror(gap, 0);
  same(last(skew(marks[0])), targets[0]);
  const secondMiss = dist(last(skew(marks[1])), targets[1]);
  assert.ok(secondMiss > 0.3);
  const shift = stop => p => mirror(stop / 100, 0)(mirror(0, 0)(p));
  const stop = seekStop(0, 90, i => needle(asinh(shift(i)(O)[1]) - asinh(targets[0][1]), 0.01));
  marks.forEach((p, i) => close(dist(shift(stop)(p), targets[i]), 0, 0.02));
  report(t, { shifts, secondMiss });
});

test('L08 两台牵引机。逆序能重合中心，不能同时重合方向片', t => {
  const a = log(2), b = log(3);
  const goal = p => axisY(b, axisX(a, p));
  const center = goal(O);
  const a1 = asinh(center[1]), b1 = asinh(center[2] / cosh(a1));
  same([a1, b1], [a, b]);
  const b2 = asinh(center[2]), a2 = asinh(center[1] / cosh(b2));
  const reverse = p => axisX(a2, axisY(b2, p));
  same(reverse(O), center);
  const vaneError = acos(clampCos(dot(goal(EY), reverse(EY))));
  const token = polar(0.6, PI / 2);
  const tokenError = dist(goal(token), reverse(token));
  assert.ok(vaneError > 0.4 && tokenError > 0.2);
  same(axisX(-a, axisY(-b, center)), O);
  const testB = seekStop(0, 140, i => needle(-asinh(axisY(-i / 100, center)[2]), 0.006)) / 100;
  const afterY = axisY(-testB, center);
  const testA = seekStop(0, 140, i => needle(-asinh(axisX(-i / 100, afterY)[1]), 0.006)) / 100;
  for (const mark of [O, token]) close(dist(axisY(testB, axisX(testA, mark)), goal(mark)), 0, 0.02);
  report(t, { a, b, center: disk(center), a2, b2, vaneError, tokenError });
});

test('L09 找桥脚。交替放松两端的误差界与测地距离复核', t => {
  const d = log(3);
  const leg = (s, q) => dist(fermi(0, s), fermi(d, q));
  const adjust = v => atanh(tanh(v) / cosh(d));
  let largest = 0;
  for (let i = -12; i <= 12; ++i) for (let j = -12; j <= 12; ++j) {
    let s = i / 10, q = j / 10;
    const value = leg(s, q);
    close(cosh(value), cosh(d) * cosh(s) * cosh(q) - sinh(s) * sinh(q));
    if (i === 0 && j === 0) close(value, d);
    else assert.ok(value > d);
    for (let n = 0; n < 5; ++n) {
      const before = leg(s, q);
      s = adjust(q);
      q = adjust(s);
      assert.ok(leg(s, q) <= before + EPS);
    }
    close(tanh(q), tanh(j / 10) * cosh(d) ** (-10));
    largest = max(largest, abs(s), abs(q));
  }
  assert.ok(largest < 0.01);
  report(t, { shortest: d, pairedHalfShift: leg(0.5, 0.5), largestAfterFive: largest });
});

function upperDisk(x, y) {
  assert.ok(y > 0);
  const den = x * x + (y + 1) ** 2;
  return [(x * x + y * y - 1) / den, -2 * x / den];
}
function upperDistance([x, y], [u, v]) {
  return 2 * asinh(hypot(x - u, y - v) / (2 * sqrt(y * v)));
}
test('L10 无源时标。两个同步点都有效，有限源只是对理论极限的复核', t => {
  const p = -log(2), q = log(25 / 8);
  const y = exp(-p), x = sqrt(y * exp(q) - y * y);
  const hits = [];
  for (const sign of [-1, 1]) {
    const a = sign * x;
    const pos = [a, y];
    const time = 12;
    close(upperDistance(pos, [0, exp(time)]) - time, p);
    close(upperDistance(pos, [0, exp(-time)]) - time, q);
    const point = upperDisk(a, y);
    close(dist(fromDisk(point), O), upperDistance(pos, [0, 1]));
    hits.push(point);
  }
  close(x, 1.5);
  assert.ok(dist(...hits.map(fromDisk)) > 1);
  // 先沿 x=0 测地轨走，再沿锁定的等时线按真实弧长横移。
  const vertical = seekStop(0, 100, i => needle(p + i / 100, 0.005)) / 100;
  const height = exp(vertical);
  const horizontal = seekStop(0, 100,
    i => needle(log(height * (1 + (i / 100) ** 2)) - q, 0.01)) / 100;
  for (const sign of [-1, 1]) {
    const cross = sign * height * horizontal;
    close(-log(height), p, 0.015);
    close(log((cross ** 2 + height ** 2) / height), q, 0.015);
  }
  report(t, { p, q, diskPoints: hits });
});

function integrate(f, a, b, n = 128) {
  assert.equal(n % 2, 0);
  const h = (b - a) / n;
  let sum = f(a) + f(b);
  for (let i = 1; i < n; ++i) sum += (i % 2 === 1 ? 4 : 2) * f(a + i * h);
  return sum * h / 3;
}
test('L11 纸灰井。有限可见截断不会改变尾项的面积', t => {
  const a = log(1.5), b = log(3), cap = log(24);
  const strip = s => 2 * exp(-s);
  const tail = 2 / 24;
  const bins = [integrate(strip, 0, a), integrate(strip, a, b), integrate(strip, b, cap) + tail];
  same(bins, [2 / 3, 2 / 3, 2 / 3]);
  close(upperDistance([0, 1], [0, 3]), b);
  assert.ok(tail > 4 * 0.015);
  const first = seekStop(0, 138, i => needle(2 - strip(i / 100) - 2 / 3, 0.007)) / 100;
  const second = seekStop(Math.ceil(first * 100), 138,
    i => needle(2 / 3 - strip(i / 100), 0.007)) / 100;
  for (const bin of [2 - strip(first), strip(first) - strip(second), strip(second)]) {
    close(bin, 2 / 3, 0.015);
  }
  report(t, { distances: [a, b], bins, omittedIfClipped: tail });
});

test('L12 冷凝泵。平衡不代表足够供水，等倍率永远差一截', t => {
  const circumference = r => 2 * PI * sinh(r);
  const basin = r => 4 * PI * sinh(r / 2) ** 2;
  const minRadius = asinh(20 / (2 * PI));
  const roots = [];
  for (const alpha of [1, 1.25, 5 / 3]) {
    const excess = r => alpha * basin(r) - circumference(r);
    if (alpha === 1) {
      for (const r of [0.3, minRadius, 2.4]) close(excess(r), -2 * PI * (1 - exp(-r)));
      continue;
    }
    const r = bisectIncreasing(excess, atanh(1 / alpha), 2.4, 0);
    close(r, log((alpha + 1) / (alpha - 1)));
    close(integrate(circumference, 0, r), basin(r), 2e-8);
    assert.equal(circumference(r) >= 20, alpha === 1.25);
    if (alpha === 5 / 3) assert.ok(excess(minRadius) > 0.15);
    roots.push({ alpha, r, flow: circumference(r) });
  }
  assert.equal(roots.length, 2);
  const stop = seekStop(Math.ceil(100 * minRadius), 240,
    i => needle(1.25 * basin(i / 100) - circumference(i / 100), 0.15)) / 100;
  assert.ok(circumference(stop) >= 20);
  close(1.25 * basin(stop), circumference(stop), 0.15);
  report(t, { minRadius, roots });
});

test('L13 偏心吊耳。相同物理圆在两张图上的图形中心都不是吊点', t => {
  const c = [0.5, 0.3], r = 2 * atanh(0.45);
  const center = fromDisk(c), scale = hypot(...c);
  const rot = atan2(c[1], c[0]);
  const k = cone(center);
  const offset = tanh(r / 2);
  const euclid = c.map(x => x * (1 - offset ** 2) / (1 - scale ** 2 * offset ** 2));
  const radius = offset * (1 - scale ** 2) / (1 - scale ** 2 * offset ** 2);
  const kk = k[0] ** 2 + k[1] ** 2;
  const conic = k.map(x => x / (kk + (1 - kk) * cosh(r) ** 2));
  const marks = [0, 1, 2].map(i => {
    const m = spin(rot, axisX(2 * atanh(scale), polar(r, i * 2 * PI / 3 - rot)));
    const [x, y] = disk(m);
    close(hypot(x - euclid[0], y - euclid[1]), radius);
    const [a, b] = cone(m);
    close((1 - k[0] * a - k[1] * b) ** 2,
      (1 - kk) * (1 - a * a - b * b) * cosh(r) ** 2);
    close(dist(m, center), r);
    return m;
  });
  const spread = point => {
    const readings = marks.map(m => dist(m, point));
    return max(...readings) - min(...readings);
  };
  const norm = 1 / sqrt(1 - conic[0] ** 2 - conic[1] ** 2);
  const falseReadings = [spread(fromDisk(euclid)), spread([norm, norm * conic[0], norm * conic[1]])];
  assert.ok(falseReadings.every(x => x > 0.2));
  assert.ok(spread(fromDisk(conic)) > 0.2); // 直接把另一图的像素抄回来也不能碰巧合格。
  close(spread(center), 0);
  // 用前两销的垂分线作机械导轨。沿它以 0.01 真距离步进，只观察第三绳的松紧。
  const direction = tangent(center, marks[2]);
  const place = i => geodesic(center, direction, i / 100 - 0.543);
  const stop = seekStop(0, 110, i => needle(dist(place(i), marks[0]) - dist(place(i), marks[2]), 0.01));
  marks.forEach(p => close(dist(place(stop), p), r, 0.02));
  report(t, { diskCenter: c, diskDrawing: euclid, kleinCenter: k, kleinDrawing: conic, falseReadings });
});

test('L14 双夹层。宽度和出口展宽率须同时吻合，次序不能交换', t => {
  const curve = (d, [h, v]) => [h * cosh(d) + v * sinh(d), h * sinh(d) + v * cosh(d)];
  const flat = (d, [h, v]) => [h + d * v, v];
  const total = 1.8, actual = 0.8;
  const forward = d => flat(total - d, curve(d, [1, 0]));
  const backward = d => curve(d, flat(total - d, [1, 0]));
  const target = forward(actual);
  same(target, [exp(0.8), sinh(0.8)]);
  const fake = acosh(target[0]);
  close(backward(fake)[0], target[0]);
  assert.ok(abs(backward(fake)[1] - target[1]) > 1);
  close(backward(actual)[1], target[1]);
  assert.ok(abs(backward(actual)[0] - target[0]) > 0.8);
  close(asinh(target[1]), actual);
  // 对分段度量做直接差分。不在曲率跳变点套用二阶导数。
  const h = u => u <= actual ? cosh(u) : cosh(actual) + (u - actual) * sinh(actual);
  const e = 1e-4;
  const K = u => -(h(u - e) - 2 * h(u) + h(u + e)) / (e * e * h(u));
  close(K(0.3), -1, 1e-6);
  close(K(1.4), 0, 1e-6);
  close((h(total) - h(total - e)) / e, target[1]);
  const w = seekStop(15, 165, i => needle(backward(i / 100)[1] - target[1], 0.008)) / 100;
  assert.ok(abs(backward(w)[0] - target[0]) > 0.02);
  same(forward(w), target, 0.02);
  // 若不限于两种装配，可扰动内层而不改变入口、出口数据。
  const alternate = u => h(u) + (u < actual ? 0.1 * u ** 2 * (actual - u) ** 2 : 0);
  const middle = actual / 2;
  const altK = -(alternate(middle - e) - 2 * alternate(middle) + alternate(middle + e))
    / (e * e * alternate(middle));
  close(alternate(0), 1);
  close(alternate(total), target[0]);
  close((alternate(total) - alternate(total - e)) / e, target[1]);
  assert.ok(abs(altK + 1) > 0.05);
  report(t, { target, reverseSameSlope: backward(actual), fake, reverseSameWidth: backward(fake), altK });
});

function gearGraph() {
  // 用 {4,5} 的对偶 {5,4} 构造实际接触图。0 为中心，1..4 为边桌。
  const pitch = 2 * acosh(cos(PI / 5) / sin(PI / 4));
  const { points } = walk(Array(5).fill(pitch), PI / 2);
  same(points.at(-1), O);
  same(points[4], spin(PI / 2, points[1]));
  const gears = [O], rods = [];
  for (let i = 0; i < 4; ++i) {
    gears.push(spin(i * PI / 2, points[1]));
    rods.push([0, i + 1]);
  }
  for (let i = 0; i < 4; ++i) {
    const a = gears.length;
    gears.push(spin(i * PI / 2, points[2]), spin(i * PI / 2, points[3]));
    rods.push([i + 1, a], [a, a + 1], [a + 1, (i + 1) % 4 + 1]);
  }
  for (let i = 0; i < gears.length; ++i) for (let j = 0; j < i; ++j) {
    const d = dist(gears[i], gears[j]);
    const linked = rods.some(([a, b]) => (a === i && b === j) || (b === i && a === j));
    if (linked) close(d, pitch);
    else assert.ok(d > pitch + 0.1);
  }
  function works(adapters) {
    const signs = Array(gears.length).fill(0);
    signs[0] = 1;
    const queue = [0];
    while (queue.length > 0) {
      const from = queue.pop();
      for (const [id, [a, b]] of rods.entries()) {
        if (a !== from && b !== from) continue;
        const to = a === from ? b : a;
        const sign = signs[from] * (adapters.includes(id) ? 1 : -1);
        if (signs[to] === -sign) return false;
        if (signs[to] === 0) {
          signs[to] = sign;
          queue.push(to);
        }
      }
    }
    return signs.every(x => x !== 0);
  }
  return { pitch, gears, rods, works };
}
test('L15 齿轮网。核验 13 台的真实邻接，枚举双套件全部 120 种装法', t => {
  const { pitch, gears, rods, works } = gearGraph();
  assert.equal(gears.length, 13);
  assert.equal(rods.length, 16);
  assert.ok(!works([]));
  const hits = [];
  for (let i = 0; i < rods.length; ++i) {
    assert.ok(!works([i]));
    for (let j = i + 1; j < rods.length; ++j) if (works([i, j])) hits.push([i, j]);
  }
  assert.deepEqual(hits, [[0, 2], [1, 3]]);
  report(t, { pitch, adapterEdgePairs: hits });
});

const glideLength = (pitch, u, n) =>
  dist(fermi(0, u), fermi(n * pitch, n % 2 === 0 ? u : -u));
test('L16 滑移带。奇、偶首个回声的次序可逆，存在不能同步的螺距', t => {
  const small = log(2), large = log(3);
  const threshold = pitch => (cosh(2 * pitch) - cosh(pitch)) / 2;
  close(threshold(small), 7 / 16);
  close(threshold(large), 13 / 9);
  close(threshold(acosh(1.5)), 1);
  const impossibleGap = (2 * threshold(large) - 2) / sinh(glideLength(large, 1.2, 2));
  assert.ok(impossibleGap > 0.06);
  const limit = atanh(sqrt(threshold(small)));
  for (const pitch of [small, large]) for (const u of [-1.2, -limit, 0, limit, 1.2]) {
    const odd = glideLength(pitch, u, 1), even = glideLength(pitch, u, 2);
    if (pitch === small && abs(u) === limit) close(odd, even);
    else if (pitch === large || abs(u) < limit) assert.ok(odd < even);
    else assert.ok(odd > even);
    for (let n = -6; n <= 6; ++n) if (n !== 0) {
      const d = glideLength(pitch, u, n);
      close(cosh(d), cosh(u) ** 2 * cosh(n * pitch) - (-1) ** n * sinh(u) ** 2, 1e-7);
      if (abs(n) > 2) assert.ok(d > (n % 2 === 0 ? even : odd));
    }
  }
  const synch = u => glideLength(small, u, 1) - glideLength(small, u, 2);
  const stop = seekStop(0, 120, i => needle(synch(i / 100), 0.015)) / 100;
  close(synch(stop), 0, 0.015);
  close(synch(-stop), 0, 0.015);
  report(t, { limit, impossibleGap, sync: glideLength(small, limit, 1),
    outer: [1, 2].map(n => glideLength(small, 1.2, n)) });
});

test('L17 两边吊运。半周有两条最短提升路线，不能把同一条路线计两次', t => {
  const pitch = 2, offset = 0.5, target = 1.559698868499642;
  const cable = (u, delta, n) => dist(fermi(0, -offset), fermi(delta + n * pitch, u));
  const lengths = Array.from({ length: 7 }, (_, i) => cable(0.65, 1, i - 3));
  close(lengths[2], target);
  close(lengths[3], target);
  assert.equal(lengths.filter(x => abs(x - target) < 0.015).length, 2);
  const longBound = acosh(cosh(offset) * cosh(pitch));
  assert.ok(longBound > target + 0.5);
  const delta = bisectIncreasing(d => cable(0.4, d, 0) - cable(0.4, d, -1), 0, pitch, 0);
  const u = bisectIncreasing(r => cable(r, delta, 0), 0, 1.2, target);
  same([delta, u], [1, 0.65]);
  close(cable(u, delta + pitch, -2), target);
  close(cable(u, delta + pitch, -1), target);
  const dStop = seekStop(0, 199,
    i => needle(cable(0.4, i / 100, 0) - cable(0.4, i / 100, -1), 0.008)) / 100;
  const uStop = seekStop(0, 120, i => needle(cable(i / 100, dStop, 0) - target, 0.01)) / 100;
  for (const n of [0, -1]) close(cable(uStop, dStop, n), target, 0.015);
  // 球能嵌入柱面仅需无重叠，所有点对的全空间最短距离不变需要更强的界。
  const radius = 0.5, long = 2.1, short = 1.5;
  assert.ok(long > 4 * radius && short > 2 * radius && short < 4 * radius);
  const samples = [O, ...Array.from({ length: 8 }, (_, i) => polar(radius, PI * i / 4))];
  for (const a of samples) for (const b of samples) for (const n of [-2, -1, 1, 2]) {
    assert.ok(dist(a, axisX(long * n, b)) > dist(a, b));
  }
  const p = axisX(-0.45, O), q = axisX(0.45, O);
  const ordinary = dist(p, q), shortcut = dist(p, axisX(-short, q));
  same([ordinary, shortcut], [0.9, 0.6]);
  report(t, { delta, u, target, longBound, ordinary, shortcut });
});

test('L18 铆模。三角角度锁死尺度，极限平行时已没有有限顶点', t => {
  const A = PI / 4, B = PI / 3, C = PI / 6;
  const opposite = (alpha, beta, gamma) =>
    acosh((cos(gamma) + cos(alpha) * cos(beta)) / (sin(alpha) * sin(beta)));
  const a = opposite(B, C, A), b = opposite(A, C, B), c = opposite(A, B, C);
  const edge = opposite(A, B, 0);
  const other = axisX(c, O);
  for (const sign of [-1, 1]) {
    const p = geodesic(O, [0, cos(A), sign * sin(A)], b);
    const q = geodesic(other, axisX(c, [0, -cos(B), sign * sin(B)]), a);
    same(p, q);
    same([angle(p, O, other), angle(O, other, p), angle(O, p, other)], [A, B, C]);
    close(area([O, other, p]), PI / 4);
  }
  const alignment = s => dot([0, -sin(A), cos(A)], axisX(s, [0, sin(B), cos(B)]));
  close(alignment(c), -cos(C));
  close(alignment(edge), -1);
  assert.ok(alignment(edge + 0.01) < -1);
  const stop = seekStop(55, 165, i => needle(-alignment(i / 100) - cos(C), 0.01)) / 100;
  assert.ok(stop < edge);
  close(-alignment(stop), cos(C), 0.01);
  report(t, { a, b, c, limitingBase: edge });
});
