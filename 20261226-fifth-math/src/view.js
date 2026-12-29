// A gather step before uploading a wall/mesh buffer. Keep the observer and
// the source points in binary64, rotate only once per point, and avoid an
// intermediate *rounded* local disk point on the way to the other models.
function createViewPacking(g) {
  const {unit, pointGap, gap, finite} = diskMath;
  function createView(origin, heading = 0) {
    const ma = pointGap(origin);
    const a = Object.freeze({x: origin.x, y: origin.y});
    const h = g.wrapAngle(heading), {x: c, y: s} = unit(h);
    function toLocal(p) { return g.toLocal(a, p, h); }
    function fromLocal(q) { return g.fromLocal(a, q, h); }
    function localHeading(p, angle) { return g.wrapAngle(g.transportAngle(p, a, angle) - h); }
    function worldHeading(q, angle) { return g.transportAngle(a, fromLocal(q), h + g.wrapAngle(angle)); }
    function pack(points, options = {}) {
      if (!Array.isArray(points)) throw new TypeError('pack expects an array of disk points');
      const {format = 'poincare', offset = 0} = options;
      const mode = ['poincare', 'klein', 'hyperboloid', 'log', 'logSplit'].indexOf(format);
      if (mode < 0) throw new RangeError('unknown view format');
      const width = mode === 4 ? 4 : mode === 2 ? 3 : 2;
      const {stride = width} = options;
      if (!Number.isSafeInteger(stride) || stride < width || !Number.isSafeInteger(offset) || offset < 0) {
        throw new RangeError('offset and stride refer to elements, not bytes');
      }
      const size = offset + (points.length === 0 ? 0 : (points.length - 1) * stride + width);
      const {output = new Float64Array(size)} = options;
      if (!(output instanceof Float32Array || output instanceof Float64Array)) {
        throw new TypeError('pack output must be a Float32Array or Float64Array');
      }
      if (output.length < size) throw new RangeError('pack output is too small');
      const minGap = 8 * (output instanceof Float32Array ? 2 ** -23 : Number.EPSILON);
      for (let i = 0, j = offset; i < points.length; i++, j += stride) {
        const b = points[i], mb = pointGap(b);
        const x = b.x - a.x, y = b.y - a.y, d2 = x * x + y * y, m = ma * mb;
        const re = 0.5 * (ma + mb + d2);
        const cross = Math.abs(x) + Math.abs(y) < 0.5
          ? a.x * y - a.y * x : a.x * b.y - a.y * b.x;
        const nx = x * re - y * cross, ny = y * re + x * cross;
        const u = c * nx + s * ny, v = c * ny - s * nx;
        let f;
        if (mode >= 3) {
          const chord = Math.hypot(x, y);
          const distance = (2 / g.k) * Math.asinh(chord / Math.sqrt(m));
          const mag = Math.hypot(u, v);
          const vx = mag === 0 ? 0 : (u / mag) * distance;
          const vy = mag === 0 ? 0 : (v / mag) * distance;
          if (mode === 4) {
            // Two binary32 pairs only help consumers retaining the low part
            // through subtraction. A binary32 sum alone discards it again.
            const hx = Math.fround(vx), hy = Math.fround(vy);
            output[j] = hx; output[j + 1] = hy;
            output[j + 2] = vx - hx; output[j + 3] = vy - hy;
          } else {
            output[j] = vx; output[j + 1] = vy;
          }
        } else {
          const slack = mode === 0 ? m / (m + d2) : (m / (m + 2 * d2)) ** 2;
          if (slack < minGap) {
            throw new RangeError('view point ' + i + ' loses radius in ' + format + '. Recenter or use log');
          }
          if (mode === 0) f = 1 / (m + d2);
          else if (mode === 1) f = 2 / (m + 2 * d2);
          else {
            f = 2 / m;
            output[j + 2] = 1 + 2 * d2 / m;
          }
          output[j] = u * f;
          output[j + 1] = v * f;
          if (mode !== 2 && !(gap(output[j], output[j + 1]) > 0)) {
            throw new RangeError('view point rounded outside unit disk at index ' + i);
          }
        }
        finite(output[j], 'view x'); finite(output[j + 1], 'view y');
        if ((x !== 0 || y !== 0) && output[j] === 0 && output[j + 1] === 0) {
          throw new RangeError('view point ' + i + ' underflowed. Use log or a wider output');
        }
      }
      return output;
    }
    return Object.freeze({origin: a, heading: h, toLocal, fromLocal, localHeading, worldHeading, pack});
  }
  return {createView};
}
