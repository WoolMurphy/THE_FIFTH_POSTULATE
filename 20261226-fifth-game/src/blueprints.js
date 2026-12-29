/* THE FIFTH POSTULATE · D / FP.game.Blueprints
 * Static, state-driven instrument plates. No puzzle actions or model writes.
 * Drawing conventions and the distinction between charts and schematics
 * are documented in docs/blueprints.md.
 */
(function installBlueprints(root) {
  'use strict';
  const game = (root.FP ??= {}).game ??= {};
  const {PI, abs, atan2, cos, sin, tanh, hypot, round} = Math;
  const TAU = 2 * PI, W = 780, H = 210, Z = 2;
  const descriptions = new WeakMap();
  const point = (x, y) => ({x, y});
  const polar = (o, r, a) => point(o.x + r * cos(a), o.y - r * sin(a));
  const project = (o, r, p) => point(o.x + r * p.x, o.y - r * p.y);
  const signed = x => (x > 0 ? '+' : x < 0 ? '−' : '') + abs(round(x));
  const system = '"Microsoft YaHei UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const mono = 'Consolas,"Courier New",monospace';

  function pen(ctx, contrast) {
    const bg = '#0a1816', face = '#132a25';
    const ink = contrast ? '#ffffff' : '#eee8d5';
    const brass = contrast ? '#ffe3a3' : '#dab77e';
    const light = contrast ? '#b2ffe5' : '#a5e0c9';
    const dim = contrast ? '#d0dfd4' : '#a6b9ac';
    const edge = contrast ? '#97b6a5' : '#5a7e70';
    const faint = contrast ? '#526e62' : '#314f45';
    const rust = contrast ? '#ffbc92' : '#e6a379';
    function finish(color, width, fill, dash) {
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (color && width > 0) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        if (dash) ctx.setLineDash(dash);
        ctx.stroke();
        if (dash) ctx.setLineDash([]);
      }
    }
    function line(x, y, u, v, color = edge, width = 1, dash) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u, v);
      finish(color, width, null, dash);
    }
    function connect(a, b, color, width, dash) {
      line(a.x, a.y, b.x, b.y, color, width, dash);
    }
    function path(coords, color = edge, width = 1, fill, close = false, dash) {
      ctx.beginPath(); ctx.moveTo(coords[0], coords[1]);
      for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
      if (close) ctx.closePath();
      finish(color, width, fill, dash);
    }
    function rect(x, y, w, h, color = edge, width = 1, fill, dash) {
      path([x, y, x + w, y, x + w, y + h, x, y + h], color, width, fill, true, dash);
    }
    function circle(x, y, r, color = edge, width = 1, fill, dash) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      finish(color, width, fill, dash);
    }
    function dot(x, y, r, color = light) { circle(x, y, r, null, 0, color); }
    function arc(o, r, from, to, color, width = 1, dash) {
      ctx.beginPath(); ctx.arc(o.x, o.y, r, -from, -to, to > from);
      finish(color, width, null, dash);
    }
    function text(x, y, value, size = 16, color = ink, align = 'center', maxWidth, number = false) {
      ctx.font = (size >= 18 ? '600 ' : '500 ') + size + 'px ' + (number ? mono : system);
      ctx.fillStyle = color; ctx.textAlign = align;
      if (maxWidth) ctx.fillText(String(value), x, y, maxWidth);
      else ctx.fillText(String(value), x, y);
    }
    function shape(type, x, y, r, color, width = 1.5, fill) {
      if (type === 0) circle(x, y, r, color, width, fill);
      else if (type === 1) rect(x - r, y - r, 2 * r, 2 * r, color, width, fill);
      else if (type === 2) path([x, y - 1.18 * r, x + 1.04 * r, y + 0.71 * r,
        x - 1.04 * r, y + 0.71 * r], color, width, fill, true);
      else path([x, y - r, x + r, y, x, y + r, x - r, y], color, width, fill, true);
    }
    function screw(x, y) {
      circle(x, y, 3.4, edge, 1, bg);
      line(x - 1.6, y + 1.4, x + 1.6, y - 1.4, dim, 0.8);
    }
    function divider(x) {
      line(x, 26, x, H - 26, faint);
      for (const y of [21, H - 21]) circle(x, y, 1.8, edge, 1);
    }
    function ticks(o, r, n, major = 3, color = edge) {
      for (let i = 0; i < n; i++) {
        const t = TAU * i / n, large = i % major === 0;
        connect(polar(o, r, t), polar(o, r - (large ? 8 : 4), t), color, large ? 1.5 : 0.8);
      }
    }
    function arrow(at, a, color, size = 5) {
      const b = polar(at, size * 1.5, a + 2.62), c = polar(at, size * 1.5, a - 2.62);
      path([b.x, b.y, at.x, at.y, c.x, c.y], color, 1.6);
    }
    function plate() {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (let x = 10; x < W; x += 20) line(x, 5, x, H - 5, '#517f6a22', 0.7);
      for (let y = 5; y < H; y += 20) line(5, y, W - 5, y, '#517f6a22', 0.7);
      rect(2.5, 2.5, W - 5, H - 5, faint, 1.2);
      for (const x of [12, W - 12]) for (const y of [12, H - 12]) screw(x, y);
      for (const x of [W / 2 - 3, W / 2, W / 2 + 3]) {
        line(x, 3, x, 8, edge, 0.8); line(x, H - 8, x, H - 3, edge, 0.8);
      }
    }
    // Exact geodesic of a Poincaré chart, up to the circular rasterization.
    // The centre is found by imposing 2 c·p = 1 + |p|² at both endpoints.
    function geo(o, r, a, b, color = light, width = 1.8, dash) {
      const det = 2 * (a.x * b.y - a.y * b.x);
      const pa = project(o, r, a), pb = project(o, r, b);
      if (abs(det) < 1e-11) { connect(pa, pb, color, width, dash); return; }
      const A = 1 + a.x * a.x + a.y * a.y, B = 1 + b.x * b.x + b.y * b.y;
      const center = project(o, r, point((A * b.y - B * a.y) / det, (B * a.x - A * b.x) / det));
      const from = atan2(pa.y - center.y, pa.x - center.x);
      const to = atan2(pb.y - center.y, pb.x - center.x);
      ctx.beginPath();
      ctx.arc(center.x, center.y, hypot(pa.x - center.x, pa.y - center.y), from, to, sin(to - from) < 0);
      finish(color, width, null, dash);
    }
    return {ctx, ink, light, brass, bg, face, dim, edge, faint, rust, line, connect,
      path, rect, circle, dot, arc, text, shape, screw, divider, ticks, arrow, plate, geo};
  }

  function lamp(d, x, y) {
    d.path([x - 25, y - 13, x - 9, y - 13, x + 2, y - 19,
      x + 2, y + 19, x - 9, y + 13, x - 25, y + 13], d.brass, 1.5, d.face, true);
    for (let j = -21; j <= -10; j += 4) d.line(x + j, y - 9, x + j, y + 9, d.edge);
    d.line(x + 2, y - 10, x + 2, y + 10, d.light, 3);
    d.dot(x + 2, y, 4, d.ink);
  }

  function bench(d, {view, m, c, r}) {
    if (view.done) {
      const x0 = 66, x1 = 527, y = 105, t = r.left / (r.left + r.right);
      const x = x0 + t * (x1 - x0);
      d.text(292, 25, '双绳扣　·　等距标尺', 16, d.brass);
      for (let i = 0; i <= 36; i++) {
        const xi = x0 + (x1 - x0) * i / 36;
        d.line(xi, 60, xi, 60 + (i % 6 ? 5 : 11), i % 6 ? d.faint : d.dim);
      }
      d.line(x0, 60, x1, 60, d.edge);
      for (const delta of [-3, 3]) {
        d.line(x0, y + delta, x, y + delta, d.brass, 1.6);
        d.line(x, y + delta, x1, y + delta, d.light, 1.6);
      }
      lamp(d, x0, y);
      d.circle(x1, y, 13, d.light, 1.5, d.face);
      d.circle(x1, y, 5, d.light, 1.5);
      d.path([x - 13, 137, x - 13, 87, x, 73, x + 13, 87, x + 13, 137], d.ink, 1.7, d.face, true);
      d.circle(x, y, 8, d.brass, 2, d.bg); d.screw(x, y);
      d.text(x0, 163, '灯座', 16, d.brass); d.text(x, 163, '绳扣'); d.text(x1, 163, '靶心', 16, d.light);
      d.divider(566);
      for (const [name, len, yy, color] of [['灯侧', r.left, 67, d.brass], ['靶侧', r.right, 132, d.light]]) {
        d.text(593, yy - 18, name, 16, color, 'left');
        d.line(593, yy, 747, yy, d.faint, 1, [3, 4]);
        d.line(593, yy, 593 + len * 140, yy, color, 3.2);
        d.line(593 + len * 140, yy - 6, 593 + len * 140, yy + 6, color, 2);
      }
      d.text(670, 174, view.instrument.lines.at(-1).split(' · ').at(-1), 17);
      return;
    }
    // Remove the bench isometry before projecting. An affine horizontal
    // stretch of the Klein image preserves incidence, not lengths or angles.
    const local = p => m.klein(m.local(c.bench.shift, p));
    const base = r.pins.map(local);
    const toPaper = k => point(61 + 490 * (k.x - base[0].x) / (base[3].x - base[0].x), 103 - 190 * k.y);
    const [a, b, e, f] = base.map(toPaper), hit = toPaper(local(r.hit));
    const end = r.rearHit ? toPaper(local(r.rearHit))
      : point(e.x, a.y + (hit.y - a.y) * (e.x - a.x) / (hit.x - a.x));
    const open = typeof r.blocked === 'boolean' ? !r.blocked : abs(r.rear) < c.bench.aperture;
    d.text(34, 22, '光路延长镜', 16, d.brass, 'left');
    d.line(211, 22, 249, 22, open ? d.light : d.dim, open ? 2 : 1.5, open ? null : [5, 5]);
    d.text(260, 22, open ? '出孔实光' : '延长线 · 留影', 15, open ? d.light : d.dim, 'left');
    d.text(562, 22, '横向展宽', 14, d.dim, 'right');
    d.line(41, a.y, 563, a.y, d.edge, 0.9, [10, 5, 2, 5]);
    d.line(41, 167, 562, 167, d.edge, 1.3);
    d.line(41, 171, 562, 171, d.faint);
    d.connect(a, end, d.light, 2.6);
    d.connect(end, hit, open ? d.light : d.dim, open ? 2.6 : 1.6, open ? null : [5, 5]);
    lamp(d, a.x, a.y);
    for (const [i, q] of [[1, b], [2, e]]) {
      const s = c.bench.s[i];
      for (let j = -4; j <= 4; j++) {
        const y = toPaper(m.klein(m.fermi(s, j * c.bench.pitch))).y;
        d.line(q.x - (j ? 19 : 25), y, q.x - 12, y, j ? d.edge : d.dim, 1);
      }
      const half = c.bench.aperture, t = m.readFermi(m.local(c.bench.shift, r.pins[i])).t;
      const y0 = toPaper(m.klein(m.fermi(s, t + half))).y;
      const y1 = toPaper(m.klein(m.fermi(s, t - half))).y;
      d.rect(q.x - 6, 48, 12, y0 - 48, d.brass, 1.2, d.face);
      d.rect(q.x - 6, y1, 12, 163 - y1, d.brass, 1.2, d.face);
      d.rect(q.x - 10, 43, 20, 5, d.brass, 1.2, d.bg);
      d.rect(q.x - 12, 161, 24, 6, d.brass, 1.2, d.bg);
      d.path([q.x - 9, q.y, q.x - 17, q.y - 4, q.x - 17, q.y + 4], d.ink, 1, d.ink, true);
      d.screw(q.x, 57);
    }
    if (!open) d.shape(3, end.x, end.y, 5, d.rust, 1.6, d.bg);
    d.line(f.x, 34, f.x, 167, d.brass, 2);
    d.line(f.x - 8, f.y, f.x + 8, f.y, d.brass, 2);
    d.dot(hit.x, hit.y, 4, open ? d.light : d.ink);
    for (const [j, x] of [a.x, b.x, e.x, f.x].entries()) {
      d.text(x, 188, ['灯座', '前孔', '后孔', '接收靶'][j]);
    }
    d.divider(599);
    const o = point(687, 104);
    d.text(o.x, 22, '靶心纸', 16, d.brass);
    for (const radius of [14, 31, 48, 57]) d.circle(o.x, o.y, radius, radius === 57 ? d.brass : d.edge);
    d.ticks(o, 56, 36);
    d.line(o.x - 62, o.y, o.x + 62, o.y, d.edge);
    d.line(o.x, o.y - 62, o.x, o.y + 62, d.edge);
    const y = o.y - r.target * 103;
    d.circle(o.x, y, 6, open ? d.light : d.ink, 1.6, d.bg);
    d.dot(o.x, y, 2.5, open ? d.light : d.ink);
    d.text(o.x, 187, open ? '实光' : '留影', 17, open ? d.light : d.ink);
  }

  function wire(d, {c, m, p, r}) {
    const o = point(144, 105), zoom = 175;
    const chain = p.star ? p.diagonal : p.path, vertices = c.vertices;
    for (let j = 0; j < vertices.length; j++) {
      d.geo(o, zoom, vertices[j], vertices[(j + 1) % vertices.length], d.edge, 1.8);
    }
    for (let i = 1; i < chain.length; i++) {
      const a = vertices[chain[i - 1]], b = vertices[chain[i]];
      d.geo(o, zoom, a, b, d.light, 3.2);
      const q = m.along(a, b, 0.5);
      d.arrow(project(o, zoom, q), m.bearing(q, b), d.light);
    }
    vertices.forEach((v, i) => {
      const q = project(o, zoom, v), label = project(o, zoom + 45, v);
      const used = chain.includes(i);
      if (i === chain[0]) d.circle(q.x, q.y, 9, d.brass, 1.3);
      d.circle(q.x, q.y, 5, used ? d.light : d.brass, 1.8, used ? d.light : d.bg);
      d.text(label.x, label.y, c.corners[i], 16, used ? d.light : d.ink);
    });
    d.divider(271);
    d.text(309, 27, p.star ? '备用长绳' : '撑杆　·　' + ['短', '中', '长'][p.gauge] + '档', 17, d.brass, 'left');
    const x0 = 324, x1 = x0 + 222 * r.length, y = 70;
    d.line(309, y, 745, y, d.faint, 1, [6, 4]);
    if (p.star) {
      d.line(x0, y - 2, x1, y - 2, d.brass, 1.5);
      d.line(x0, y + 2, x1, y + 2, d.brass, 1.5);
      for (let j = x0 + 12; j < x1 - 7; j += 9) d.line(j - 2, y - 2, j + 2, y + 2, d.edge);
    } else {
      d.rect(x0, y - 8, 159, 16, d.brass, 1.5, d.face);
      d.rect(x0 + 153, y - 5, x1 - x0 - 153, 10, d.light, 1.4, d.face);
      d.rect(x0 + 148, y - 12, 12, 24, d.brass, 1.2, d.bg);
      d.screw(x0 + 154, y);
      for (let j = 1; j <= 13; j++) d.line(x0 + 10 * j, y - 7, x0 + 10 * j, y + (j % 5 ? -3 : 1), d.edge);
    }
    for (const x of [x0, x1]) {
      d.circle(x, y, 11, d.brass, 1.8, d.bg); d.circle(x, y, 4, d.dim);
    }
    d.text(309, 117, '压线记录', 16, d.dim, 'left');
    d.text(739, 117, Math.max(0, chain.length - 1) + ' 跨', 17, d.ink, 'right');
    for (let j = 0; j < 6; j++) {
      const x = 326 + j * 79.5, set = j < chain.length;
      if (j) d.line(x - 64, 161, x - 15, 161, set ? d.light : d.faint, set ? 2 : 1, set ? null : [3, 4]);
      d.circle(x, 161, 15, set ? d.light : d.edge, set ? 1.8 : 1, d.bg);
      if (set) d.text(x, 161, c.corners[chain[j]], 16, d.light);
      else d.dot(x, 161, 2, d.faint);
    }
  }

  function gyro(d, {view, c, m, p, r}) {
    const o = point(135, 101), zoom = 135;
    const names = ['中', '东', '北', '西', '南'];
    const loops = view.done ? r.checks : r.loops;
    function trace(ids, color, width, arrows) {
      for (let j = 1; j < ids.length; j++) {
        const a = c.pins[ids[j - 1]], b = c.pins[ids[j]];
        d.geo(o, zoom, a, b, color, width);
        if (arrows) {
          const q = m.along(a, b, 0.5);
          d.arrow(project(o, zoom, q), m.bearing(q, b), color, 4.5);
        }
      }
    }
    for (const ids of [[0, 1, 2, 0], [0, 3, 4, 0]]) trace(ids, d.edge, 1.5, false);
    if (loops.length && !p.leg.length) trace(loops.at(-1).ids, d.brass, 2.2, true);
    trace(p.leg, d.light, 2.8, true);
    c.pins.forEach((v, i) => {
      const q = project(o, zoom, v), label = i ? polar(q, 17, PI * (i - 1) / 2) : point(o.x - 15, o.y - 14);
      d.circle(q.x, q.y, i ? 4.5 : 7, d.brass, 1.5, d.bg);
      if (p.leg.includes(i)) d.dot(q.x, q.y, 3, d.light);
      d.text(label.x, label.y, names[i], 16);
    });
    d.divider(251);
    d.text(278, 29, view.done ? '复验联' : '验收联', 17, d.brass, 'left');
    d.text(502, 29, p.leg.length ? '在途' : '回座', 15, d.dim, 'right');
    let net = 0;
    for (let i = 0; i < (view.done ? 2 : 3); i++) {
      const y = 67 + i * 47, row = loops[i];
      d.line(278, y + 19, 502, y + 19, d.faint, 1, [3, 4]);
      d.text(279, y, '0' + (i + 1), 15, d.dim, 'left', null, true);
      const leg = row?.ids ?? (i === loops.length ? p.leg : []);
      if (leg.length) {
        d.text(315, y, leg.map(j => names[j]).join('→'), 16, row ? d.ink : d.light, 'left', 114);
      }
      if (row) net += row.rotation;
      d.text(502, y, row ? signed(row.ticks) + ' 格' : '—', 16, row ? d.light : d.edge, 'right');
    }
    d.divider(531);
    const a = point(649, 98), heading = PI / 2 + net;
    d.circle(a.x, a.y, 70, d.brass, 1.4, d.face);
    d.circle(a.x, a.y, 66, d.edge, 1.1, d.bg); d.ticks(a, 65, 24, 3, d.dim);
    d.connect(a, polar(a, 69, PI / 2), d.edge, 1, [3, 3]);
    const notch = polar(a, 72, PI / 2 + (view.done ? 0 : PI / 12));
    d.shape(3, notch.x, notch.y, 4.7, d.brass, 1.5, d.brass);
    const tip = polar(a, 58, heading);
    d.connect(polar(a, -17, heading), tip, d.light, 2.6); d.arrow(tip, heading, d.light, 6);
    d.circle(a.x, a.y, 6, d.brass, 2, d.bg); d.dot(a.x, a.y, 2.1, d.brass);
    const count = round(net / (PI / 12));
    d.text(a.x, 187, count ? (count > 0 ? '逆时针 ' : '顺时针 ') + abs(count) + ' 格' : '归零', 17);
  }

  function rails(d, {view, c, m, r}) {
    const old = c.track.rim;
    function dial(o, radius, arm, probes) {
      const at = (index, delta = 0) => polar(o, radius + delta, TAU * index / c.glyphs.length);
      d.circle(o.x, o.y, radius, d.edge, 1.5, d.bg);
      d.ticks(o, radius, c.glyphs.length, 6);
      d.line(o.x - radius, o.y, o.x + radius, o.y, d.faint, 1, [3, 3]);
      d.line(o.x, o.y - radius, o.x, o.y + radius, d.faint, 1, [3, 3]);
      d.connect(at(old[0]), at(old[1]), d.brass, 2.4);
      d.connect(at(arm.ends[0]), at(arm.ends[1]), d.light, 2.4);
      if (probes) {
        // Perpendiculars are computed in H². A square on the Klein paper
        // would generally misrepresent this right angle.
        for (const index of arm.ends) {
          const sample = m.radial(TAU * index / c.glyphs.length, c.track.probe);
          const {a, b} = c.track;
          const along = m.projectOnLine(a, b, sample).s;
          const foot = m.advance(a, m.bearing(a, b), along);
          const sampleOnPaper = project(o, radius, m.klein(sample));
          const footOnPaper = project(o, radius, m.klein(foot));
          d.connect(sampleOnPaper, footOnPaper, d.dim, 1.25, [3, 3]);
          d.shape(3, sampleOnPaper.x, sampleOnPaper.y, 3.8, d.ink, 1.4, d.bg);
          d.dot(footOnPaper.x, footOnPaper.y, 2, d.ink);
        }
      }
      if (view.done) {
        const cup = project(o, radius, m.klein(c.track.cup));
        d.circle(cup.x, cup.y, 5, d.ink, 1.6, d.bg); d.dot(cup.x, cup.y, 1.5, d.ink);
      }
      d.circle(o.x, o.y, 3.5, d.light, 1.5, d.bg);
      c.glyphs.forEach((name, i) => {
        const label = at(i, 17), tick = at(i), base = old.includes(i), live = arm.ends.includes(i);
        if (base) d.circle(tick.x, tick.y, live ? 6.1 : 4.2, d.brass, 1.8, d.bg);
        if (live) d.shape(1, tick.x, tick.y, 3.2, d.light, 1.2, d.light);
        d.text(label.x, label.y, name, live || base ? 16 : 14, live ? d.light : base ? d.brass : d.dim);
      });
    }
    if (!view.done) {
      d.divider(260); d.divider(520);
      for (const [i, arm] of r.arms.entries()) {
        const x = 130 + i * 260;
        dial(point(x, 92), 59, arm, i === 2);
        const word = arm.type === 'cross' ? '相撞' : arm.type === 'limit' ? '共端' : '分开';
        d.text(x, 191, ['分流甲', '分流乙', '护轨'][i] + '　·　' + word, 16);
      }
      d.circle(26, 35, 4.3, d.brass, 1.7, d.bg); d.text(26, 53, '旧', 14, d.brass);
      d.shape(1, 754, 35, 3.3, d.light, 1, d.light); d.text(754, 53, '新', 14, d.light);
    } else {
      dial(point(146, 105), 68, r.cup, false);
      d.divider(287);
      d.text(320, 25, '短水管　·　' + r.cup.ends.map(k => c.glyphs[k]).join(' · '), 17, d.light, 'left');
      d.text(742, 25, '横断示意　杯口放大', 14, d.dim, 'right');
      const y = 102, x = 640, cy = y - r.cup.miss * 78;
      d.rect(332, y - 12, 124, 24, d.brass, 1.6, d.face);
      for (const t of [339, 430, 451]) d.rect(t, y - 17, 8, 34, d.brass, 1.4, d.bg);
      d.line(459, y, 736, y, d.light, 2, [14, 4]);
      d.arrow(point(584, y), 0, d.light, 6);
      d.line(x, y, x, cy, d.dim, 1.4, [3, 3]);
      d.circle(x, cy, 18, d.ink, 1.8);
      d.circle(x, cy, 14, d.edge);
      d.dot(x, cy, 2.8, d.ink);
      d.text(530, 185, view.instrument.lines.at(-1).split(' / ').at(-1), 17);
    }
  }

  function archive(d, {view, world, c, p, r}) {
    const o = point(130, 106), zoom = 105;
    const room = world.rooms.r4;
    const centers = new Map(room.cells.map(cell => [cell.id, cell.center]));
    const name = id => id === 'hub' ? '总' : id[0] === 'n' ? c.names[Number(id.slice(1))] : '七';
    for (const w of room.walls) d.geo(o, zoom, w.a, w.b, d.edge, 1.35);
    for (let j = 1; j < p.trip.length; j++) {
      d.geo(o, zoom, centers.get(p.trip[j - 1]), centers.get(p.trip[j]), p.spoiled ? d.rust : d.light, 2.8);
    }
    for (const {id, center} of room.cells) {
      const q = project(o, zoom, center), index = Number(id.slice(1));
      const stamped = id[0] === 'b' && r.flags[index];
      const pressed = id[0] === 'n' && p.levers[index];
      if (p.trip.includes(id)) d.dot(q.x, q.y, 10, d.bg);
      if (view.pose.cell === id) d.circle(q.x, q.y, 13.5, d.brass, 1.7);
      if (stamped) d.circle(q.x, q.y, 10.7, d.light, 1.3, d.light);
      else if (pressed) d.shape(1, q.x, q.y, 9.5, d.light, 1.4, d.face);
      d.text(q.x, q.y, name(id), id[0] === 'b' ? 14 : 16,
        stamped ? d.bg : pressed ? d.light : id === 'hub' ? d.brass : d.ink);
    }
    d.divider(253);
    d.text(279, 26, '背架骑缝纸', 17, d.brass, 'left');
    d.text(742, 26, '压痕　' + r.count + ' / 5', 17, d.ink, 'right');
    for (const [j, pair] of r.neighbors.entries()) {
      const x = 304 + j * 103, active = r.flags[j];
      d.path([x - 38, 49, x + 28, 49, x + 38, 59, x + 38, 158, x - 38, 158],
        active ? d.light : d.edge, 1.15, active ? d.face : d.bg, true);
      d.line(x - 38, 83, x + 38, 83, d.edge, 1, [3, 4]);
      d.text(x, 67, pair.map(i => c.names[i]).sort().join(' · '), 15);
      d.circle(x, 111, 19, active ? d.light : d.edge, 1.3, null, active ? null : [4, 4]);
      if (active) {
        d.circle(x, 111, 16, d.light, 0.9); d.text(x, 111, '七', 19, d.light);
      }
      d.text(x, 145, active ? '有印' : '空白', 14, active ? d.light : d.dim);
    }
    const trail = p.trip.length ? '拓迹　' + p.trip.map(name).join(' → ') : '总台留纸';
    const turned = p.levers.flatMap((on, j) => on ? [c.names[j]] : []);
    const status = view.done ? (p.spoiled ? '拓纸叠印' : trail) : '已翻扳手　' + (turned.join(' · ') || '无');
    d.text(507, 184, status, 16, p.spoiled ? d.rust : d.dim);
  }

  // L15 shares a chapter with the archive, but has its own room, axle
  // directions and paper. All directions below come from the live gauge.
  function checkedSign(sign) {
    if (sign !== 1 && sign !== -1) throw new Error('传印间缺少轮向');
    return sign;
  }
  const rotation = sign => checkedSign(sign) > 0 ? '顺' : '逆';
  function transmission({room, p, r, view}) {
    const {labels, links} = room.annex, here = view.pose.cell;
    const incident = [];
    if (!Object.hasOwn(labels, here) || r.ratio.length !== links.length ||
        r.clash.length !== links.length || p.samples.length !== 4 || r.corners.length !== 4 ||
        (p.complete && !p.samples.every(Boolean)) || !Array.isArray(p.sleeves) || p.sleeves.length > 2 ||
        p.sleeves.length !== r.ratio.filter(sign => sign === 1).length)
      throw new Error('传印图与轮组不符');
    for (const [j, pair] of links.entries()) {
      const sleeve = checkedSign(r.ratio[j]) === 1;
      if (sleeve !== p.sleeves.includes(j)) throw new Error('传带状态无效');
      if (pair.includes(here)) {
        const other = pair.find(id => id !== here);
        incident.push({peer: labels[other], sleeve, mode: sleeve ? '同向' : '反向'});
      }
    }
    const pair = (direct, around) => ({near: rotation(direct), via: rotation(around)});
    const corners = r.corners.map(({name, a, b, intoA, intoB, clash, link}, i) => {
      const pressed = p.samples[i];
      if (typeof pressed !== 'boolean' || typeof clash !== 'boolean' || (clash && pressed) ||
          typeof name !== 'string' || (link != null && r.clash[link] !== clash))
        throw new Error('角样状态无效');
      return {name, clash, pressed, a: pair(a, intoA), b: pair(b, intoB)};
    });
    return {here, label: labels[here], turn: rotation(r.drive[here]) + '转', incident, corners};
  }
  function relayDescription(tr, view) {
    const neighbours = tr.incident.map(edge => edge.peer + edge.mode).join('、');
    const explain = pair => '近路' + pair.near + '转，绕行' + pair.via + '转';
    const comparisons = tr.corners.map(c => c.name + '甲轮' + explain(c.a) + '，乙轮' +
      explain(c.b) + '，' + (c.clash ? '顶住' : c.pressed ? '已压' : '待压'));
    const stock = view.mechanism.complete ? '空表已印' : '油盘余套 ' + (2 - view.mechanism.sleeves.length);
    return [view.job || '传印间', '当前' + tr.label + '，' + tr.turn, '邻带通往' + neighbours, stock,
      ...comparisons].join('。');
  }
  function clashMark(d, x, y, radius, ink, width) {
    for (const s of [-1, 1]) d.line(x - radius, y + s * radius, x + radius, y - s * radius, ink, width);
  }
  function relay(d, {view, world, p, r, m}) {
    const room = world.rooms.relay, {links, labels, loops} = room.annex;
    const tr = transmission({room, p, r, view});
    const origin = point(146, 105), zoom = 142;
    const centers = new Map(room.cells.map(cell => [cell.id, cell.center]));
    // The centre-to-centre geodesic passes through the actual shared gate.
    // Match endpoints rather than assuming a portal's position in an array.
    for (const [j, [a, b]] of links.entries()) {
      const u = centers.get(a), v = centers.get(b);
      const near = a === tr.here || b === tr.here;
      const sleeve = r.ratio[j] === 1, clash = r.clash[j];
      const color = clash ? d.rust : sleeve ? d.brass : near ? d.light : d.edge;
      d.geo(origin, zoom, u, v, color, near ? 3 : 2.3);
      if (!sleeve && !clash) continue;
      const gate = room.portals.find(e => e.kind === 'aisle' &&
        ((e.cell === a && e.other === b) || (e.cell === b && e.other === a)));
      const foot = project(origin, zoom, gate.foot);
      // The short outer belt can carry a collar and still be jammed. Mark
      // the cross on the collar itself so both states remain visible.
      if (!sleeve) {
        d.circle(foot.x, foot.y, 4.9, d.bg, .6, d.bg);
        clashMark(d, foot.x, foot.y, 2.6, d.rust, 1.8);
        continue;
      }
      const tangent = m.bearing(gate.foot, v);
      const normal = tangent + PI / 2;
      const collar = [[-2.5, -5], [2.5, -5], [2.5, 5], [-2.5, 5]].flatMap(([x, y]) => {
        const q = polar(polar(foot, x, tangent), y, normal);
        return [q.x, q.y];
      });
      d.path(collar, color, 1.2, color, true);
      if (clash) clashMark(d, foot.x, foot.y, 1.55, d.bg, 1.1);
      else d.connect(polar(foot, -3, normal), polar(foot, 3, normal), d.bg, 1.1);
    }
    for (const [id, center] of centers) {
      const q = project(origin, zoom, center), here = id === tr.here;
      const name = labels[id], sign = checkedSign(r.drive[id]);
      const ink = here ? d.brass : d.light;
      d.circle(q.x, q.y, 14.5, d.faint, 1, here ? d.face : d.bg);
      if (here) d.circle(q.x, q.y, 16.7, d.brass, 1.8);
      // Positive drive means clockwise. At the top the arrow points right.
      const y = q.y - 12;
      d.arc(q, 12, PI / 2 + sign * 1.6 * PI, PI / 2, ink, 1.7);
      d.path([q.x + sign * 4, y, q.x - sign * 2, y - 2.8,
        q.x - sign * 2, y + 2.8], ink, .8, ink, true);
      const glyph = id === 'C' ? '心' : id[0] === 'S' ? name[0] : name.at(-1);
      d.text(q.x, q.y + .7, glyph, 14.5, here ? d.brass : d.ink);
    }
    for (const [i, c] of tr.corners.entries()) {
      const [, ,a,b] = loops[i], u = centers.get(a), v = centers.get(b);
      const x = origin.x + Math.sign(u.x + v.x) * 111, y = origin.y - Math.sign(u.y + v.y) * 76;
      d.text(x, y, c.name, 16, d.dim);
    }
    d.divider(292);
    d.text(309, 25, '当前 · ' + tr.label, 17, d.brass, 'left');
    d.text(489, 25, tr.turn, 16, d.light, 'right');
    d.line(309, 41, 489, 41, d.faint);
    for (const [i, belt] of tr.incident.entries()) {
      const y = 106 + (i - (tr.incident.length - 1) / 2) * 33;
      const x = 381, end = 420, radius = 7;
      const ink = belt.sleeve ? d.brass : d.dim;
      d.text(309, y, belt.peer, 16, d.ink, 'left');
      // Equal pulleys. Their common internal tangent has horizontal unit
      // normal component 2R/D. The sleeve selects the external tangents.
      const dx = belt.sleeve ? 0 : 2 * radius * radius / (end - x);
      const dy = Math.sqrt(radius * radius - dx * dx);
      for (const s of [-1, 1]) {
        d.line(x + dx, y + s * dy, end - dx, y + (belt.sleeve ? s : -s) * dy, ink, 1.65);
      }
      for (const axle of [x, end]) {
        d.circle(axle, y, radius, ink, 1.6, d.bg); d.dot(axle, y, 2, ink);
      }
      if (belt.sleeve) {
        d.rect(396.5, y - 9, 8, 18, d.brass, 1.3, d.brass);
        d.line(400.5, y - 6, 400.5, y + 6, d.bg, 1.2);
      }
      d.text(489, y, belt.mode, 16, ink, 'right');
    }
    d.line(309, 171, 489, 171, d.faint);
    d.text(309, 187, p.complete ? '空表已印' : '油盘余套', 16, p.complete ? d.light : d.dim, 'left');
    for (let j = 0; j < 2; j++) {
      const x = 413 + j * 45, full = j + p.sleeves.length < 2;
      d.rect(x, 181, 28, 12, full ? d.brass : d.edge, 1.3, full ? d.face : d.bg, full ? null : [3, 3]);
      if (full) for (const dx of [4, 24]) d.line(x + dx, 181, x + dx, 193, d.brass, 2.4);
    }
    d.divider(506);
    for (const [x, text] of [[542, '角位'], [608, '甲轮'], [672, '乙轮'], [737, '角样']]) {
      d.text(x, 25, text, 16, d.brass);
    }
    d.line(522, 41, 756, 41, d.faint);
    for (const [i, c] of tr.corners.entries()) {
      const y = 56.5 + i * 33, x = 737;
      const selected = tr.here === loops[i][2] || tr.here === loops[i][3];
      if (selected) d.rect(518, y - 14, 241, 28, d.edge, .9, d.face);
      const ink = c.clash ? d.rust : d.light;
      d.text(542, y, c.name, 16, selected ? d.brass : d.ink);
      d.text(608, y, c.a.near + '/' + c.a.via, 16, ink);
      d.text(672, y, c.b.near + '/' + c.b.via, 16, ink);
      if (c.clash) clashMark(d, x, y, 7, ink, 2.3);
      else if (!c.pressed) d.circle(x, y, 9.5, ink, 1.8);
      else {
        d.circle(x, y, 11, ink, 1.2, ink);
        d.text(x, y, '印', 15, d.bg);
      }
    }
    d.line(522, 171, 756, 171, d.faint);
    d.text(639, 187, '近路 / 绕行　× 顶住　○ 待压', 15, d.dim, 'center', 235);
    return tr;
  }

  function chains(d, {view, c, p, r}) {
    const o = point(124, 105), scale = 89;
    d.circle(o.x, o.y, scale, d.edge, 1, null, [2, 4]);
    d.line(o.x - scale, o.y, o.x + scale, o.y, d.faint);
    d.line(o.x, o.y - scale, o.x, o.y + scale, d.faint);
    d.circle(o.x, o.y, 6, d.brass, 1.5, d.bg); d.screw(o.x, o.y);
    for (const [j, ring] of c.rings.entries()) {
      const radius = scale * tanh(ring.radius / 2);
      d.circle(o.x, o.y, radius, d.edge, 1.5);
      if (!p.measured[j]) continue;
      const total = round(ring.length / c.link), used = round(r.rings[j].total / c.link);
      if (used >= total) d.circle(o.x, o.y, radius, d.light, 3);
      else if (used) d.arc(o, radius, PI / 2, PI / 2 - TAU * used / total, d.light, 3);
      for (let k = 0; k < total; k++) {
        const a = PI / 2 - TAU * k / total;
        d.connect(polar(o, radius - 3, a), polar(o, radius + 3, a), d.brass, 1.25);
      }
    }
    d.divider(236);
    if (view.done) {
      const lamp = polar(o, scale * tanh(r.radius / 2), 0.22 * PI);
      d.connect(o, lamp, d.brass, 1.8);
      d.shape(3, lamp.x, lamp.y, 5.8, d.brass, 1.3, d.ink);
      const stops = c.beaconStops?.[p.stage];
      if (stops) {
        // The two-stage instrument reveals the true extension only on a trial.
        // Draw observed shadows and the five detents, with no predicted notch.
        const x = rho => 283 + 450 * rho / stops.at(-1);
        const count = 3 + p.stage;
        d.text(273, 27, '延尺窥镜　·　纸上杆影', 17, d.brass, 'left');
        d.text(742, 27, '径向放大', 14, d.dim, 'right');
        d.line(272, 72, 744, 72, d.faint, 1, [4, 4]);
        for (let j = 0; j <= count; j++) {
          const a = x(tanh(j * c.chainR / 2));
          d.line(a, 59, a, 85, d.brass, 1.5);
          if (j) {
            const b = x(tanh((j - 1) * c.chainR / 2));
            d.line(b, 72, a, 72, d.brass, 3);
            d.text((a + b) / 2, 56, j, 15, d.ink, 'center', null, true);
          }
        }
        const current = x(stops[p.beacon]);
        d.line(x(tanh(count * c.chainR / 2)), 72, current, 72, d.light, 2, [4, 3]);
        d.shape(3, current, 72, 6.4, d.light, 1.3, d.bg);
        d.text(273, 128, '齿条', 16, d.brass, 'left');
        d.line(350, 128, 743, 128, d.edge);
        for (const [j, rho] of stops.entries()) {
          const pos = 362 + 371 * (rho - stops[0]) / (stops.at(-1) - stops[0]);
          const live = j === p.beacon;
          d.line(pos, 118, pos, 138, live ? d.light : d.edge, 1.6);
          if (live) d.shape(3, pos, 128, 6.4, d.light, 1.3, d.light);
          d.text(pos, 152, j + 1, 16, live ? d.light : d.dim, 'center', null, true);
        }
        d.text(508, 183, view.instrument.lines.at(-1), 16, d.ink, 'center', 457);
        return;
      }
      d.text(273, 27, '延尺窥镜　·　实长比对', 17, d.brass, 'left');
      for (const [name, value, y, color] of [['一杆', c.chainR, 74, d.brass], ['探灯', r.extension, 124, d.light]]) {
        const start = 347, end = start + value * 233;
        d.text(273, y, name, 16, color, 'left');
        d.line(start, y, 738, y, d.faint, 1, [4, 4]);
        d.rect(start, y - 4, end - start, 8, color, 1.4, d.face);
        for (const x of [start, end]) d.line(x, y - 11, x, y + 11, color, 2);
      }
      d.text(508, 173, view.instrument.lines.at(-1), 17);
      return;
    }
    for (const [i, roll] of r.rings.entries()) {
      const y = 42 + 46 * i, x = 306;
      d.text(261, y, ['内', '中', '外'][i], 17, d.brass, 'left');
      d.line(x, y, 646, y, d.faint, 1, [3, 5]);
      if (!p.measured[i]) {
        d.text(745, y, '未放尺', 16, d.dim, 'right');
        continue;
      }
      const total = round(c.rings[i].length / c.link), used = round(roll.total / c.link);
      const unit = 16;
      d.rect(x - 5, y - 9, (total - 1) * unit + 10, 18, d.edge, 1, d.face);
      for (let k = 0; k < total; k++) {
        d.circle(x + k * unit, y, 4.2, k < used ? d.light : d.edge, 1.3, k < used ? d.light : d.bg);
      }
      let pos = 0;
      for (const index of roll.ids) {
        pos += round(c.chainLengths[index] / c.link);
        if (pos >= total) break;
        const seam = x + (pos - 0.5) * unit;
        d.line(seam, y - 12, seam, y + 12, d.brass, 1.7);
      }
      d.text(745, y, used + ' / ' + total + ' 孔', 16, used > total ? d.rust : d.ink, 'right');
    }
    d.line(260, 157, 745, 157, d.faint);
    const held = r.held;
    d.text(261, 181, held < 0 ? '两手空着' :
      '抱链　' + c.spoolNames[held] + ' · ' + round(c.chainLengths[held] / c.link) + ' 孔', 16, d.ink, 'left');
    for (const [i, location] of p.loc.entries()) {
      const x = 469 + i * 37, color = location === 3 ? d.light : location === -1 ? d.brass : d.faint;
      d.circle(x, 181, 12.4, color, 1.2, d.bg);
      if (location < 0 || location === 3) d.text(x, 181, c.spoolNames[i], 14, color);
      else d.dot(x, 181, 2.5, color);
    }
  }

  function stencil(d, c, r, view) {
    for (let i = 0; i < 3; i++) {
      const o = point(130 + i * 260, 94);
      d.circle(o.x, o.y, 73, d.edge, 1.5, d.bg);
      d.ticks(o, 71, 24, 6);
      d.line(o.x - 63, o.y, o.x + 63, o.y, d.faint);
      d.line(o.x, o.y - 63, o.x, o.y + 63, d.faint);
      d.screw(o.x, o.y);
      for (const [source, color, radius] of [[c.collar, d.brass, 8], [r.overlay, d.light, 5]]) {
        if ((i === 0 && source !== c.collar) || (i === 1 && source !== r.overlay)) continue;
        const holes = source.map(q => project(o, 106, q));
        for (let j = 0; j < holes.length; j++) {
          const a = holes[j], b = holes[(j + 1) % holes.length];
          d.connect(a, b, color, 1, source === c.collar ? [3, 4] : null);
        }
        holes.forEach((q, j) => d.shape(j, q.x, q.y, radius, color, 1.7, d.bg));
      }
      d.text(o.x, 188, ['底图', '覆片', view.instrument.lines.at(-1).replace(/^覆片\s*·\s*/, '')][i],
        16, [d.brass, d.light, d.ink][i], 'center', 224);
    }
    d.divider(260); d.divider(520);
  }

  function drafting(d, {view, p, r, c, m}) {
    if (view.done) { stencil(d, c, r, view); return; }
    const key = p.hinge * 5 + p.stud, {a, b, q, hinges, studs} = c.drawing;
    for (const angle of [false, true]) {
      const o = angle ? point(622, 105) : point(149, 103);
      const zoom = angle ? 183 : 130;
      const mark = v => project(o, zoom, angle ? v : m.klein(v));
      const line = (a, b, color, width) => angle
        ? d.geo(o, zoom, a, b, color, width) : d.connect(mark(a), mark(b), color, width);
      const seen = (angle ? p.probes.angle : p.probes.line)[key];
      line(a, b, d.brass, 2.1);
      if (seen) {
        line(r.h, r.s, d.light, 2.6); line(r.s, q, d.light, 2.6);
        if (angle) {
          // The reference square follows the tangent to the physical
          // geodesic at h. It is a local angle indicator, not a room.
          const h = mark(r.h), base = m.bearing(r.h, a), pipe = m.bearing(r.h, r.s);
          const right = base + (sin(pipe - base) >= 0 ? PI / 2 : -PI / 2);
          const u = polar(h, 14, base), v = polar(h, 14, right), w = polar(u, 14, right);
          d.path([u.x, u.y, w.x, w.y, v.x, v.y], d.dim, 1.3);
          d.arc(h, 20, base, base + m.wrap(pipe - base), d.brass, 1);
        }
      }
      for (const [i, v] of hinges.entries()) {
        const pt = mark(v), active = i === p.hinge;
        d.shape(0, pt.x, pt.y, active ? 5.4 : 3.2, d.brass, 1.6, active ? d.brass : d.bg);
      }
      for (const [i, v] of studs.entries()) {
        const pt = mark(v), active = i === p.stud;
        d.shape(3, pt.x, pt.y, active ? 5.3 : 3.5, active ? d.light : d.edge, 1.5, active ? d.light : d.bg);
      }
      const drain = mark(q);
      d.circle(drain.x, drain.y, 6, d.ink, 1.6, d.bg); d.dot(drain.x, drain.y, 2, d.ink);
      const title = angle ? '角尺图' : '直线图';
      d.text(o.x, 188, title + ' · ' + (seen ?? '未取样'), 16, seen ? d.ink : d.dim, 'center', 254);
    }
    d.divider(286); d.divider(494);
    d.text(390, 29, '同一管线', 17, d.brass);
    for (const [y, type, text, color] of [
      [72, 0, '铰座　左起 ' + (p.hinge + 1), d.brass],
      [111, 3, '支钉　' + c.pegNames[p.stud], d.light],
      [150, 0, '排水口', d.ink]
    ]) {
      d.shape(type, 324, y, 5.5, color, 1.6, y === 150 ? d.bg : color);
      if (y === 150) d.dot(324, y, 2, d.ink);
      d.text(344, y, text, 16, color, 'left');
    }
  }

  function slips(d, {view, p, r}) {
    // The shuffled tray is observable only once C has exposed it.
    const marks = r.ready ? r.marks : [p.stamp, p.copy?.mark ?? null, p.foil];
    const positions = [116, 277, 438];
    d.path([35, 31, 500, 31, 521, 52, 521, 181, 35, 181], d.brass, 1.4, d.face, true);
    for (const x of [196.5, 357.5]) d.line(x, 43, x, 175, d.edge, 1.2, [3, 5]);
    for (let i = 0; i < 3; i++) {
      const x = positions[i], y = 100, mark = marks[i];
      for (let j = -3; j <= 3; j++) d.circle(x + j * 16, 47, 2.2, d.edge, 0.9, d.bg);
      d.circle(x, y, 36, mark === null ? d.edge : d.light, 1.6, d.bg, mark === null ? [4, 5] : null);
      if (mark !== null) {
        d.circle(x, y, 31.5, d.light, 0.9);
        d.shape(mark, x, y, mark === 0 ? 19 : 17, d.light, 2.5);
        d.shape(mark, x, y, mark === 0 ? 15 : 13.5, d.light, 0.9);
      } else d.line(x - 9, y, x + 9, y, d.dim, 1.6);
      if (r.ready) {
        const single = p.single === i;
        if (single) d.path([x - 43, 59, x - 43, 18, x + 43, 18, x + 43, 59], d.brass, 2.8);
        d.text(x, 157, single ? '单夹' : '双夹', 17, single ? d.brass : d.ink);
      } else {
        d.text(x, 157, ['环七 · 初印', '环七 · 复印', p.checked ? '廊七 · 已核' : '廊七 · 待核'][i], 16);
      }
    }
    if (r.ready) {
      const pair = positions.filter((_, i) => i !== p.single);
      d.path([pair[0], 59, pair[0], 24, pair[1], 24, pair[1], 59], d.light, 2.1);
      for (const x of pair) d.screw(x, 24);
    }
    d.divider(555);
    const reverse = view.done && p.reverseBase !== null;
    const count = p.stamp === null ? null : reverse ? view.pose.wind - p.reverseBase :
      (view.done ? p.copy.wind : view.pose.wind) - p.base;
    d.text(664, 35, reverse ? '返程纸' : view.done ? '复印所经' : '初印后净过缝', 16, d.brass);
    d.rect(590, 64, 148, 70, d.edge, 1.3, d.face);
    d.rect(596, 70, 136, 58, d.faint, 1.2, d.bg);
    d.line(599, 99, 729, 99, d.faint);
    d.text(664, 101, count === null ? '—' : signed(count), 35, d.light, 'center', 122, true);
    const direction = count === null ? '待初印' : count > 0 ? '前口' : count < 0 ? '后口' : '未绕回';
    d.text(664, 166, direction, 17);
  }

  function render(canvas, paint, label) {
    if (typeof canvas?.getContext !== 'function') return false;
    let ctx;
    try {
      ctx = canvas.getContext('2d');
      if (!ctx) return false;
      canvas.width = W * Z; canvas.height = H * Z;
      ctx.save();
      ctx.setTransform(Z, 0, 0, Z, 0, 0);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textBaseline = 'middle';
      const high = canvas.ownerDocument?.getElementById?.('game')?.classList?.contains('high');
      const d = pen(ctx, high);
      d.plate();
      const report = paint(d);
      canvas.setAttribute?.('role', 'img');
      const description = canvas.getAttribute?.('aria-label');
      if (!description || description === descriptions.get(canvas)) {
        const alt = label(report);
        canvas.setAttribute?.('aria-label', alt);
        descriptions.set(canvas, alt);
      }
      return true;
    } catch (_) {
      // The modal retains the text readings if a chart cannot be drawn.
      return false;
    } finally {
      ctx?.restore?.();
    }
  }
  const drawings = [bench, wire, gyro, rails, archive, chains, drafting, slips];
  function draw(canvas, view, world = root.FP.world) {
    const index = view?.chapter;
    if (!Number.isInteger(index) || !drawings[index] || !view?.mechanism || !view?.instrument?.readings ||
        !world?.survey) return false;
    const data = {view, world, p: view.mechanism, r: view.instrument.readings, c: world.config, m: world.survey};
    if (view.room === 'relay' || (!view.room && view.annex?.id === 'L15')) {
      return index === 4 && render(canvas, d => relay(d, data), report => relayDescription(report, view));
    }
    if (!world.config) return false;
    return render(canvas, d => drawings[index](d, data),
      () => (view.job || '工单') + ' · ' + (view.instrument.lines ?? []).join('。'));
  }

  // The optional folded sheet is gated by C's public anglePaper, independently
  // of the active chapter. Never query crosscut or infer its values here.
  function paper(canvas, view, world = root.FP.world) {
    const sheet = view?.anglePaper, c = world?.config;
    if (!Array.isArray(sheet?.angles) || sheet.angles.length !== 2 || !c?.track) return false;
    return render(canvas, d => {
      const rim = c.track.rim.map(i => polar(point(0, 0), 1, -TAU * i / c.glyphs.length));
      d.divider(225); d.divider(448);
      for (const [i, {foot, end, glyph, alpha, beta}] of sheet.angles.entries()) {
        const o = point(113 + 223 * i, 94), scale = 74;
        const a = atan2(end.y, end.x), sign = Math.sign(a), f = project(o, scale, foot);
        const ideal = polar(o, scale, a);
        d.circle(o.x, o.y, scale, d.edge, 1.4, d.bg);
        d.geo(o, scale, rim[0], rim[1], d.brass, 2.4);
        d.connect(polar(o, -scale, a), ideal, d.light, 2.2);
        d.line(o.x - 58, o.y, o.x + 60, o.y, d.dim, 1.2, [4, 4]);
        d.connect(o, f, d.ink, 2.1);
        d.arc(o, 11, 0, sign * alpha, d.light, 2);
        d.arc(f, 7, PI, PI - sign * beta, d.brass, 2);
        d.dot(o.x, o.y, 2.7, d.ink); d.dot(f.x, f.y, 2.7, d.ink);
        d.circle(ideal.x, ideal.y, 6.2, d.brass, 1.8, d.bg);
        d.shape(1, ideal.x, ideal.y, 3.3, d.light, 1.2, d.light);
        d.text(ideal.x + 19, ideal.y, glyph, 16, d.ink);
        d.text(o.x, 187, '分流' + (i ? '乙' : '甲') + '　·　' + glyph, 16, d.ink);
      }
      const {alpha, beta, gap} = sheet.angles[0];
      const o = point(614, 145), degrees = a => round(180 * a / PI) + '°';
      d.text(o.x, 24, '同侧两角　·　拼平角', 17, d.brass);
      d.line(o.x - 128, o.y, o.x + 128, o.y, d.ink, 1.7);
      for (let j = 0; j <= 36; j++) {
        const a = j * PI / 36;
        d.connect(polar(o, 112, a), polar(o, j % 3 ? 108 : 104, a), d.edge, 1.1);
      }
      const sectors = [[0, alpha, d.light], [alpha, alpha + beta, d.brass], [alpha + beta, PI, d.rust]];
      for (const [a, b, color] of sectors) {
        d.arc(o, 96, a, b, color, color === d.rust ? 2.4 : 4, color === d.rust ? [4, 4] : null);
        if (a > 0) d.connect(o, polar(o, 101, a), color, 1.6);
        const t = polar(o, 67, (a + b) / 2);
        d.text(t.x, t.y, degrees(b - a), 18, color);
      }
      d.screw(o.x, o.y);
      d.text(523, 177, '总站', 16, d.light);
      d.text(609, 177, '旧轨', 16, d.brass);
      d.text(698, 177, '还差 ' + degrees(gap), 16, d.rust);
    }, () => sheet.text || '同侧两角拼角纸');
  }
  game.Blueprints = Object.freeze({version: '1.0.0', draw, paper});
})(globalThis);
