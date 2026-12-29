// node tests/proxy-oracle.mjs
// 从真实像素反向构造必交的曲面。仅检查 CPU 打包出的 GPU 代理，
// 不把亚像素舍入模型当作 WebGL 硬件测试，也不调用 trace 或投影逆函数。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = ['space', 'scene', 'batch'].map(name =>
  readFileSync(new URL('../src/' + name + '.js', import.meta.url), 'utf8')).join('\n');
const { compileScene, viewData, makeFrame, Batch } = Function('palette', 'lamp',
  '"use strict";\n' + source + '\nreturn {compileScene,viewData,makeFrame,Batch};')(
    () => ({ entries: [{}], add: () => 0 }), x => x);

const { PI, abs, cos, sin, tan, sinh, cosh, tanh, floor, round, min, max, hypot } = Math;
const seed = 0xc3a7f2b1, batch = new Batch();
const stats = { seed, modes: [0, 0, 0], faces: [0, 0, 0, 0], border: 0,
  cone: 0, polarFull: 0, six: 0, near: 0, far: 0, marginPx: [Infinity, Infinity] };
let state = seed;
function random(a, b) {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return a + (b - a) * (state >>> 0) / 4294967296;
}

// 对象以着点为原点。先沿着点切向量测地移动，再作 Lorentz boost，
// 最后旋转至指定像素的水平朝向，并用共形平移回世界圆盘。
function place({ position: [a, b] }, phi, r, theta, t) {
  const x = cosh(t) * sinh(r) + sinh(t) * cos(theta) * cosh(r);
  const y = sinh(t) * sin(theta);
  const w = 1 + cosh(t) * cosh(r) + sinh(t) * cos(theta) * sinh(r);
  const X = (x * cos(phi) - y * sin(phi)) / w;
  const Y = (x * sin(phi) + y * cos(phi)) / w;
  const u = 1 + a * X + b * Y, v = a * Y - b * X, den = u * u + v * v;
  return [((a + X) * u + (b + Y) * v) / den, ((b + Y) * u - (a + X) * v) / den];
}

// 像素左下原点。独立以方位和仰角建立射线，先在实相机中算镜像的
// 反向行号，再翻转竖直分量。镜面取 z=0，缩放后沿用原始纵横比。
function ray(camera, mode, x, y, aspect) {
  if (mode === 1) return [camera.yaw + x * PI, y * PI / 2];
  const s = mode === 2 ? -1 : 1;
  const a = camera.pitch * s, v = tan(camera.fov / 2);
  const right = x * v * aspect, forward = cos(a) - s * y * v * sin(a);
  return [camera.yaw - Math.atan2(right, forward),
    s * Math.atan2(sin(a) + s * y * v * cos(a), hypot(right, forward))];
}

function build(scene, cam, frame, mode, near, far) {
  const real = mode === 2 ? { ...cam, pitch: -cam.pitch, eyeHeight: -cam.eyeHeight } : cam;
  const view = viewData(scene, real);
  if (mode === 2) {
    const dz = real.eyeHeight - cam.eyeHeight;
    view.camera = cam;
    view.items = view.items.filter(item => item.face.top > .0001)
      .map(item => ({ ...item, lo: item.lo + dz, hi: item.hi + dz }));
  }
  return batch.build(scene, view, frame, near, far, mode === 1);
}

// 仿照 rect.vert 的纹理排布，从 Float32 数组取出每个扇形的六个顶点。
// 用像素中心作原点，分别检查原始投影和以 1/16 像素为步长的舍入模型。
// 内部共边允许落在对角线上，外边界须留有严格正的裕量。
function checkFan({ proxies, rows }, id, i, j, W, H, context, count = true) {
  assert(id > 0 && (id >> 7) < rows, context);
  const points = [];
  for (let n = 0; n < 6; n++) {
    const col = (id & 127) * 3 + (n >> 1);
    const p = ((id >> 7) * 384 + col) * 4 + (n & 1) * 2;
    const x = proxies[p], y = proxies[p + 1];
    assert(abs(x) <= 1 && abs(y) <= 1, context);
    points.push([(x + 1) * .5 * W, (y + 1) * .5 * H]);
  }
  if (count) {
    const [a, b, c, d, e, f] = points;
    if (a[0] !== d[0] || b[0] !== c[0] || a[1] !== b[1] || c[1] !== d[1]) stats.cone++;
    if (e[0] !== f[0] || e[1] !== f[1]) stats.six++;
  }
  const cross = (p, q) => p[0] * q[1] - q[0] * p[1];
  for (let model = 0; model < 2; model++) {
    const snap = value => model ? round(value * 16) / 16 : value;
    const v = points.map(([x, y]) => [snap(x) - i - .5, snap(y) - j - .5]);
    let inside = false, margin = Infinity;
    for (let n = 1; n < 5; n++) {
      const a = cross(v[0], v[n]), b = cross(v[n], v[n + 1]), c = cross(v[n + 1], v[0]);
      if (min(a, b, c) >= 0 && a + b + c > 0) inside = true;
    }
    for (let n = 0; n < 6; n++) {
      const a = v[n], b = v[(n + 1) % 6], length = hypot(b[0] - a[0], b[1] - a[1]);
      if (length > 0) margin = min(margin, cross(a, b) / length);
    }
    assert(inside && margin > 0, context + ' model=' + model + ' margin=' + margin);
    if (count) stats.marginPx[model] = min(stats.marginPx[model], margin);
  }
}

function sample(n, kind, mode) {
  const polar = mode === 1, mirror = mode === 2;
  const wide = n % 5 === 1;
  let W = polar ? [63, 128, 511, 512, 768, 2048][n % 6] :
    [1, 63, 1601, 1024, 1920, 4097, 8192, 8191][n % 8];
  let H = polar ? floor(W / 2) : min(8192, max(1, round(W / random(.52, 2.9))));
  if (wide && !polar) [W, H] = [[4096, 2], [33, 4096], [320, 128], [1, 4096], [4, 3]][n % 7 % 5];
  const aspect = W / H;
  if (mirror) {
    const scale = random(.125, .85);
    W = max(1, round(W * scale));
    H = max(1, round(H * scale));
  }
  const i = n % 4 === 0 ? 0 : n % 4 === 1 ? W - 1 : floor(random(0, W));
  const j = n % 7 === 0 ? 0 : n % 7 === 1 ? H - 1 : floor(random(0, H));
  const yaw = n % 11 === 0 ? PI : random(-PI, PI);
  const pitch = polar ? 0 : mirror ? random(.12, PI / 2) : random(-PI / 2, PI / 2);
  const rho = tanh(random(0, 1.25)), bearing = random(-PI, PI);
  const cam = { position: [cos(bearing) * rho, sin(bearing) * rho], yaw, pitch,
    eyeHeight: mirror ? -random(.004, .6) : random(0, 2),
    fov: wide ? random(.012, PI - .011) : random(.45, 2.3) };
  const [phi, elevation] = ray(cam, mode, (2 * i + 1 - W) / W, (2 * j + 1 - H) / H, aspect);
  const k = [.02, .25, .5, 1, 1.5, 2][n % 6];
  const near = .003, far = min(12, 9 / (k * cos(elevation)));
  const t = n % 13 === 0 ? near + 1e-7 : n % 13 === 1 ? far - 1e-7 : random(.004, far - .01);
  const z = t * sin(elevation) + cam.eyeHeight;
  if (mirror && z <= .0001) return;
  if ((kind === 1 || kind === 3) && abs(z - cam.eyeHeight) < 1e-9) return;
  const r = k * t * cos(elevation);
  const point = (a, d) => place(cam, phi, r, a, d);
  const angle = random(-PI, PI);
  const bottom = z - random(1e-4, 1.3), top = z + random(1e-4, 1.3);
  const spec = { curvature: -k * k, floor: false, ceiling: false };
  if (kind === 0) {
    const a = point(angle, -(n % 17 ? random(.001, 1) : 1e-6));
    const b = point(angle, random(.001, 1));
    spec.walls = [{ a, b, bottom, top }];
  } else if (kind === 1) {
    // 切向标架的三个方向相邻夹角均小于 π，着点在三角形内部。
    const delta = n % 17 ? PI / 3 : 1e-5;
    const vertices = [0, PI - delta, 1.5 * PI].map(a => point(angle + a, random(.01, .8)));
    spec.planes = [{ z, vertices }];
  } else {
    // 侧面时柱心位于着点的前方半平面，给定 t 是进入根。端盖时让
    // 目标盖位于靠近眼睛的一端，并在部分样本中靠近柱周。
    const radius = random(.005, .9);
    const position = kind === 2 ? point(random(-1.56, 1.56), radius) :
      point(angle, radius * (n % 17 ? .6 : .99999));
    const cylinder = { position, bottom, top, radius: radius / k };
    if (kind === 3) cylinder[elevation > 0 ? 'bottom' : 'top'] = z;
    spec.cylinders = [cylinder];
  }
  const frame = makeFrame(cam, W, H);
  if (mirror) frame.tx = frame.ty * aspect;
  const result = build(compileScene(spec), cam, frame, mode, near, far);
  const context = 'n=' + n + ' kind=' + kind + ' mode=' + mode;
  assert.equal(result.count, 1, context);
  checkFan(result, 1, i, j, W, H, context);
  stats.faces[kind]++;
  stats.modes[mode]++;
  if (i === 0 || j === 0 || i === W - 1 || j === H - 1) stats.border++;
  if (n % 13 === 0) stats.near++;
  if (n % 13 === 1) stats.far++;
  if (polar && result.proxies[12] === -1 && result.proxies[14] === 1) stats.polarFull++;
}

for (let n = 0; n < 1000; n++) {
  for (let kind = 0; kind < 4; kind++) {
    for (let mode = 0; mode < 3; mode++) sample(n * 31 + kind, kind, mode);
  }
}

// 极角左右两列的真射线分别从接缝两侧抵达同一面墙。
{
  const cam = { position: [0, 0], eyeHeight: 1, yaw: 0, pitch: 0, fov: 1 };
  const endpoint = t => place(cam, PI, 1.4, PI / 2, t);
  const walls = [{ a: endpoint(-.25), b: endpoint(.25), bottom: 0, top: 2 }];
  const scene = compileScene({ floor: false, ceiling: false, walls });
  const result = build(scene, cam, makeFrame(cam, 514, 257), 1, .003, 12);
  assert.equal(result.count, 1);
  assert.equal(result.proxies[12], -1);
  assert.equal(result.proxies[14], 1);
  for (const i of [0, 513]) checkFan(result, 1, i, 128, 514, 257, 'polar seam', false);
}

// 法向偏移 π/2 产生圆柱切线。俯仰到天顶或天底时，水平朝向退化，
// 眼睛正上、下方的三角板也必须留下代理。
for (const mode of [0, 2]) {
  for (const pitch of mode === 2 ? [.72, PI / 2] : [.25, PI / 2, -PI / 2]) {
    const cam = { position: [.13, -.28], eyeHeight: mode === 2 ? -.4 : 1,
      yaw: .17, pitch, fov: 1.2 };
    const spec = { floor: false, ceiling: false };
    if (abs(pitch) === PI / 2) {
      const vertices = [0, 1, 2].map(i => place(cam, 0, 0, i * 2 * PI / 3, .5));
      spec.planes = [{ z: cam.eyeHeight + sin(pitch), vertices }];
    } else {
      const position = place(cam, cam.yaw, 2 * cos(pitch), PI / 2, .77);
      spec.cylinders = [{ position, radius: .77, bottom: 0, top: 2 }];
    }
    const result = build(compileScene(spec), cam, makeFrame(cam, 641, 361), mode, .003, 12);
    assert.equal(result.count, 1);
    checkFan(result, 1, 320, 180, 641, 361, 'tangent or pole', false);
  }
}

// 令各面中央列相隔五个像素。横跨 127→128、255→256，缩小批次后再扩容。
// 面索引、行数和纹理内容均须保持一致，不能只验证第一个代理。
function rows(count) {
  const W = count * 5, H = 129, cam = { position: [0, 0], eyeHeight: 0, yaw: 0, pitch: 0, fov: 1 };
  const walls = Array.from({ length: count }, (_, i) => {
    const phi = -Math.atan((10 * i + 5 - W) * tan(.5) / H);
    const end = t => place(cam, phi, 2, PI / 2, t);
    return { id: 'w' + i, a: end(-.0001), b: end(.0001), bottom: -.0001 * (i + 1), top: .0001 };
  });
  const scene = compileScene({ floor: false, ceiling: false, walls });
  const result = build(scene, cam, makeFrame(cam, W, H), 0, .003, 12);
  assert.equal(result.count, count);
  assert.equal(result.rows, Math.ceil((count + 1) / 128));
  for (let i = 0; i < count; i++) {
    assert.equal(result.indices[i + 1].id, 'w' + i);
    const texel = ((i + 1) >> 7) * 1024 + ((i + 1) & 127) * 8 + 1;
    assert.equal(result.data[texel * 4], Math.fround(walls[i].bottom));
    checkFan(result, i + 1, 5 * i + 2, 64, W, H, 'row W=' + W + ' i=' + i, false);
  }
}
for (const count of [127, 128, 3, 255, 256, 257]) rows(count);

assert(min(...stats.faces, ...stats.modes) > 1700);
assert(stats.cone > 2500 && stats.six > 5 && stats.border > 4000 && stats.polarFull > 500);
assert(stats.near > 500 && stats.far > 500);
console.log('proxy-oracle', JSON.stringify(stats));
