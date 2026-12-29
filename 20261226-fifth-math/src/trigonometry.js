// Stable even when a triangle is much smaller than one curvature radius.
// Lower-case side a is opposite upper-case angle A throughout.
const triangleMath = (() => {
  const {PI, positive, compensated} = diskMath;
  function angle(a, name) {
    positive(a, name);
    if (a >= PI) throw new RangeError(name + ' must be below pi');
  }
  function validate(a, b, C) {
    positive(a, 'a'); positive(b, 'b'); angle(C, 'C');
  }
  function logSinh(x) {
    return x > 20 ? x - Math.LN2 + Math.log1p(-Math.exp(-2 * x)) : Math.log(Math.sinh(x));
  }
  function logCosh(x) { return x - Math.LN2 + Math.log1p(Math.exp(-2 * x)); }
  function logAdd(a, b) {
    return a === -Infinity ? b : b === -Infinity ? a :
      Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)));
  }
  function logSinHalf(x) { return x < 1e-8 ? Math.log(x) - Math.LN2 : Math.log(Math.sin(x / 2)); }
  function asinhExp(t) { return t > 20 ? t + Math.LN2 : Math.asinh(Math.exp(t)); }
  function twiceAtanExp(t) {
    if (t < -350) return Math.exp(t + Math.LN2);
    return t > 350 ? PI - 2 * Math.atan(Math.exp(-t)) : 2 * Math.atan(Math.exp(t));
  }
  function logSinOfTwiceAtanExp(t) {
    return Math.LN2 - Math.abs(t) - Math.log1p(Math.exp(-2 * Math.abs(t)));
  }
  function flatChord(a, b, C) {
    return Math.hypot(a - b, (Math.sqrt(a) * Math.sqrt(b)) * (2 * Math.sin(0.5 * C)));
  }
  function side(k, a, b, C) {
    if (k === 0) return flatChord(a, b, C);
    const x = k * a, y = k * b, h = Math.sin(C / 2);
    if (Math.max(x, y) < 1e-8) return flatChord(a, b, C);
    if (Math.max(x, y) < 350 && h >= 1e-300) {
      const u = Math.sinh(k * Math.abs(a - b) / 2);
      const v = Math.sqrt(Math.sinh(x)) * Math.sqrt(Math.sinh(y)) * h;
      return (2 / k) * Math.asinh(Math.hypot(u, v));
    }
    const u = logSinh(k * Math.abs(a - b) / 2);
    const v = 0.5 * logSinh(x) + 0.5 * logSinh(y) + logSinHalf(C);
    const m = Math.max(u, v);
    const l = m + 0.5 * Math.log1p(Math.exp(-2 * Math.abs(u - v)));
    const c = (2 / k) * asinhExp(l);
    return positive(c, 'side outside binary64 range');
  }
  function defect(x, y, C, sinC = Math.sin(C)) {
    const a = Math.tanh(x / 2), b = Math.tanh(y / 2), u = a * b;
    if (Math.max(x, y) > 350 || C < 1e-145 || u < 1e-145) {
      const la = x < 1e-8 ? Math.log(x) - Math.LN2 : Math.log(a);
      const lu = la + (y < 1e-8 ? Math.log(y) - Math.LN2 : Math.log(b));
      const logGap = z => Math.LN2 - z - Math.log1p(Math.exp(-z));
      const l1 = logAdd(logGap(x), la + logGap(y));
      return twiceAtanExp(lu + Math.log(sinC) - logAdd(l1, Math.LN2 + lu + 2 * logSinHalf(C)));
    }
    // 1-tanh(x/2)tanh(y/2), even if a and b round to one.
    const oneMinus = u < 0.875 ? 1 - u : 2 / (Math.exp(x) + 1) + 2 * a / (Math.exp(y) + 1);
    return 2 * Math.atan2(u * sinC, oneMinus + 2 * u * Math.sin(C / 2) ** 2);
  }
  function delta(A, B, C = 0) { return compensated([PI, -A, -B, -C]); }
  return {angle, validate, logSinh, flatChord, side, defect, delta, logCosh, logAdd, logSinHalf,
    asinhExp, twiceAtanExp, logSinOfTwiceAtanExp};
})();

function createTrigonometry(g) {
  const {k} = g;
  const {PI, positive, compensated} = diskMath;
  const {validate, angle, delta, logSinh, side, defect, logCosh, logAdd, logSinHalf,
    asinhExp, twiceAtanExp, logSinOfTwiceAtanExp} = triangleMath;
  function triangle(a, b, c, A, B, C, D) {
    positive(a, 'a'); positive(b, 'b'); positive(c, 'c');
    angle(A, 'A'); angle(B, 'B'); angle(C, 'C');
    let area = (D / k) / k;
    if (D < 1e-280 && k * Math.max(a, b, c) < 1e-8) {
      // A finite Euclidean-limit area may have an unrepresentably small
      // angular defect. Use the best resolved included angle for its area.
      const u = Math.sin(A), v = Math.sin(B), w = Math.sin(C);
      area = 0.5 * (u >= v && u >= w ? u * b * c : v >= w ? v * a * c : w * a * b);
      D = (area * k) * k;
    } else {
      positive(D, 'angular defect');
    }
    return {a, b, c, A, B, C, defect: D, area: positive(area, 'area')};
  }
  function sideSAS(a, b, C) {
    validate(a, b, C);
    return side(k, a, b, C);
  }
  function triangleSSS(a, b, c) {
    positive(a, 'a'); positive(b, 'b'); positive(c, 'c');
    // Compensate the three triangle inequalities before multiplying by k.
    const m = (x, y, z) => k * (0.5 * compensated([x, y, z]));
    const s = m(a, b, c), u = m(-a, b, c), v = m(a, -b, c), w = m(a, b, -c);
    if (!(u > 0 && v > 0 && w > 0 && Number.isFinite(s))) {
      throw new RangeError('SSS requires strict triangle inequalities and finite scaled perimeter');
    }
    const [ls, lu, lv, lw] = [s, u, v, w].map(logSinh);
    function half(x, y, z) {
      return twiceAtanExp(0.5 * ((y - ls) + (z - x)));
    }
    const A = half(lu, lv, lw), B = half(lv, lw, lu), C = half(lw, lu, lv);
    const r = x => Math.sqrt(Math.tanh(x / 2));
    const D = 4 * Math.atan(r(s) * r(u) * r(v) * r(w));
    return triangle(a, b, c, A, B, C, D);
  }
  function triangleSAS(a, b, C) {
    const c = sideSAS(a, b, C), x = k * a, y = k * b;
    const h = 2 * Math.sin(C / 2) ** 2, s = Math.sin(C);
    // Recover angles directly, without subtracting nearly equal side lengths.
    function opposite(u, v, diff) {
      if (Math.max(u, v) < 700 && h > 1e-300) {
        return Math.atan2(s, Math.sinh(diff) / Math.sinh(u) + h * Math.cosh(v));
      }
      const f = logSinh(Math.abs(diff)) - logSinh(u);
      const j = 2 * logSinHalf(C) + v + Math.log1p(Math.exp(-2 * v));
      const l = Math.log(s), m = Math.max(l, f, j);
      return Math.atan2(Math.exp(l - m), Math.sign(diff) * Math.exp(f - m) + Math.exp(j - m));
    }
    return triangle(a, b, c, opposite(x, y, k * (b - a)), opposite(y, x, k * (a - b)),
                    C, defect(x, y, C));
  }
  function triangleAAA(A, B, C) {
    angle(A, 'A'); angle(B, 'B'); angle(C, 'C');
    const D = positive(delta(A, B, C), 'angular defect');
    function length(a, b, c) {
      const sb = Math.sin(b > PI / 2 ? a + c + D : b);
      const sc = Math.sin(c > PI / 2 ? a + b + D : c);
      const sa = Math.sin((a > PI / 2 ? b + c : a) + D / 2);
      const root = (Math.sqrt(Math.sin(D / 2)) / Math.sqrt(sb)) * (Math.sqrt(sa) / Math.sqrt(sc));
      if (!Number.isFinite(root)) {
        return (2 / k) * asinhExp(0.5 * (logSinHalf(D) + Math.log(sa) - Math.log(sb) - Math.log(sc)));
      }
      return (2 / k) * Math.asinh(root);
    }
    return triangle(length(A, B, C), length(B, C, A), length(C, A, B), A, B, C, D);
  }
  function triangleASA(A, c, B) {
    angle(A, 'A'); angle(B, 'B'); positive(c, 'c');
    const gap = positive(delta(A, B), 'pi - A - B') / 2;
    const sm = Math.sin((A + B) / 2), cm = Math.sin(gap);
    const sinA = Math.sin(A > PI / 2 ? PI - A : A);
    const sinB = Math.sin(B > PI / 2 ? PI - B : B);
    const x = k * c;
    const f = x > 700 ? Math.exp(0.5 * (Math.log(sinA) + Math.log(sinB)) + logSinh(x / 2))
      : Math.sqrt(sinA) * Math.sqrt(sinB) * Math.sinh(x / 2);
    if (!(f < cm)) throw new RangeError('ASA rays do not meet at a finite vertex');
    const sn = Math.hypot(sm, f), cn = Math.sqrt((cm - f) * (cm + f));
    const C = 2 * Math.atan2(cn, sn);
    const D = 2 * Math.atan2(f * (f / (sn * cm + cn * sm)), cn * cm + sn * sm);
    function length(sine) {
      const l = Math.sinh(x) * sine / (2 * sn * cn);
      return (Number.isFinite(l) && l > 1e-300 ? Math.asinh(l) :
        asinhExp(logSinh(x) + Math.log(sine) - Math.LN2 - Math.log(sn) - Math.log(cn))) / k;
    }
    return triangle(length(sinA), length(sinB), c, A, B, C, D);
  }
  function triangleAAS(A, B, a) {
    angle(A, 'A'); angle(B, 'B'); positive(a, 'a');
    const gap = positive(delta(A, B), 'pi - A - B');
    const sinA = Math.sin(A > PI / 2 ? PI - A : A);
    const sinB = Math.sin(B > PI / 2 ? PI - B : B), x = k * a, sh = Math.sinh(x);
    if (x > 350 || Math.min(sinA, sinB) < 1e-145) {
      const ls = logSinh(x), sa = Math.log(sinA), sb = Math.log(sinB);
      const num = Math.LN2 + logSinHalf(gap) + Math.log(Math.sin(gap / 2 + Math.min(A, B)));
      const den = logAdd(sb + logCosh(x), 0.5 * logAdd(2 * sa, 2 * (ls + sb)));
      const t = num - den, C = twiceAtanExp(t);
      const sc = logSinOfTwiceAtanExp(t);
      const y = asinhExp(ls + sb - sa), z = asinhExp(ls + sc - sa);
      return triangle(a, y / k, z / k, A, B, C, defect(x, y, C, Math.exp(sc)));
    }
    // Rationalized smaller root in t=tan(C/2). The other root is inadmissible.
    const numerator = 2 * Math.sin(gap / 2) * Math.sin(gap / 2 + Math.min(A, B));
    const denominator = sinB * Math.cosh(x) + Math.hypot(sinA, sh * sinB);
    const C = 2 * Math.atan2(numerator, denominator);
    // C may be within a few ulps of pi. Keep sin(C) before rounding C.
    const t = Math.min(numerator, denominator) / Math.max(numerator, denominator);
    const sinC = 2 * t / (1 + t * t);
    const y = Math.asinh((sh * sinB) / sinA), z = Math.asinh((sh * sinC) / sinA);
    return triangle(a, y / k, z / k, A, B, C, defect(x, y, C, sinC));
  }
  function triangleSSA(a, b, A) {
    validate(a, b, A);
    if (A >= PI / 2 && b >= a) return [];
    if (a === b) return [triangleAAS(A, A, a)];
    const x = k * a, y = k * b;
    const sinA = Math.sin(A > PI / 2 ? PI - A : A), cosA = Math.sin(PI / 2 - A);
    function sinhRatio(u, v) {
      return Math.max(u, v) < 700 ? Math.sinh(u) / Math.sinh(v) : Math.exp(logSinh(u) - logSinh(v));
    }
    const ratio = sinhRatio(y, x);
    const s = Number.isFinite(ratio) ? ratio * sinA
      : Math.exp(logSinh(y) - logSinh(x) + Math.log(sinA));
    if (!(s > 0)) throw new RangeError('SSA outside binary64 range');
    if (s > 1.001) return [];
    let cb;
    if (s < 0.95) {
      cb = Math.sqrt((1 - s) * (1 + s));
    } else {
      // Near a right angle sin(B) can round to 1 on either side of
      // feasibility. Use sinh^2(y)-sinh^2(x) factored at the known b-a.
      const z = k * Math.abs(a - b), c = Math.abs(cosA);
      const w = x + y < 700 ?
        sinA * Math.sqrt(sinhRatio(x + y, x)) * Math.sqrt(sinhRatio(z, x)) :
        Math.exp(Math.log(sinA) + 0.5 * ((logSinh(x + y) - logSinh(x)) + (logSinh(z) - logSinh(x))));
      if (b < a) cb = Math.hypot(c, w);
      else {
        const tol = 16 * Number.EPSILON * Math.max(c, w) * Math.max(1, x + y);
        if (w - c > tol) return [];
        cb = c - w <= tol ? 0 : Math.sqrt((c - w) * (c + w));
      }
    }
    const B = Math.atan2(s, cb);
    function branch(angleB, cosB) {
      // tan(C/2) has a sum and a difference form. The latter retains the
      // short solution even when the rounded angles add up to exactly pi.
      if (Math.max(x, y) > 350 || sinA < 1e-145) {
        const lt = cosA * cosB < 0
          ? Math.log(sinA) + logSinh(k * Math.abs(b - a)) - logSinh(x) - Math.log(Math.abs(cosA - cosB))
          : Math.log(cosA + cosB) + logSinh(x) - logSinh(x + y) - Math.log(sinA);
        const C = twiceAtanExp(lt);
        const sc = logSinOfTwiceAtanExp(lt);
        const z = asinhExp(sc + logSinh(x) - Math.log(sinA));
        return triangle(a, b, z / k, A, angleB, C, defect(x, y, C, Math.exp(sc)));
      }
      const t = cosA * cosB < 0
        ? sinA * sinhRatio(k * Math.abs(b - a), x) / Math.abs(cosA - cosB)
        : (cosA + cosB) * sinhRatio(x, x + y) / sinA;
      const C = 2 * Math.atan(t);
      const sinC = 2 * t / (1 + t * t);
      const shC = sinC * (Math.sinh(x) / sinA);
      return triangle(a, b, Math.asinh(shC) / k, A, angleB, C, defect(x, y, C, sinC));
    }
    const answers = [branch(B, cb)];
    if (b > a && B < PI / 2) answers.push(branch(PI - B, -cb));
    return answers;
  }
  function angleOfParallelism(distance) {
    positive(distance, 'distance', true);
    return 2 * Math.atan(Math.exp(-k * distance));
  }
  return {sideSAS, triangleSSS, triangleSAS, triangleAAA, triangleASA, triangleAAS,
          triangleSSA, angleOfParallelism};
}
