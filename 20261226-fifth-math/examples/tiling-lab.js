// Offline geometry diagnostic. No persistent storage, network or changes to FP.
(function () {
  'use strict';
  const SCALE = 296;
  const number = n => String(+n.toFixed(5));
  const xy = v => number(SCALE * v.x) + ' ' + number(-SCALE * v.y);

  // Circle orthogonal to the unit boundary. For endpoints a,b let c=|a-b|,
  // D=det(a,b), H=1-a.b and m=hypot(H,D). Radius=c*m/(2|D|).
  // The minor arc has sagitta c*|D|/(2(m+H)). The SVG y-axis points down.
  function arcTo(a, b) {
    const c = Math.hypot(a.x - b.x, a.y - b.y);
    const D = a.x * b.y - a.y * b.x, H = 1 - a.x * b.x - a.y * b.y;
    const m = Math.hypot(H, D);
    if (SCALE * c * Math.abs(D) < 2e-5 * (m + H)) return 'L' + xy(b);
    const r = number(SCALE * c * m / (2 * Math.abs(D)));
    return 'A' + r + ' ' + r + ' 0 0 ' + (D > 0 ? 1 : 0) + ' ' + xy(b);
  }
  function segment(a, b) { return 'M' + xy(a) + arcTo(a, b); }
  function path(points, closed = false) {
    let d = 'M' + xy(points[0]);
    for (let i = 1; i < points.length; ++i) d += arcTo(points[i - 1], points[i]);
    if (closed) d += arcTo(points[points.length - 1], points[0]) + 'Z';
    return d;
  }

  function createLab(base, cfg = {}, previous = null) {
    const { p = 5, q = 4, curvature = -1, mode = 'all', seed = 17 } = cfg;
    const g = base.create({ curvature });
    const t = g.createTiling({
      p, q, seed, parentMode: mode === 'seeded' ? 'seeded' : 'canonical',
      loopProbability: mode === 'all' ? 1 : mode === 'seeded' ? 0.15 : 0
    });
    const state = {
      current: t.root, target: t.neighbor(t.root, 0).id,
      heading: 0, steps: 0, lastTour: null
    };
    if (previous && t.isRoom(previous.current) && t.isRoom(previous.target)) {
      state.current = previous.current;
      state.target = previous.target;
      state.heading = previous.heading;
      state.steps = previous.steps;
    }
    const history = [];
    function remember() {
      if (history.length >= 100) history.shift();
      history.push({ ...state });
    }
    function undo() {
      if (!history.length) return false;
      Object.assign(state, history.pop());
      return true;
    }
    function mark(id) {
      if (!t.isRoom(id) || id === state.current) return false;
      state.target = id;
      return true;
    }
    function select(side) { mark(t.neighbor(state.current, side).id); }

    function route() {
      const sides = t.shortestPath(state.current, state.target);
      const rooms = [state.current];
      let blocked = -1;
      for (let i = 0; i < sides.length; ++i) {
        const e = t.edge(rooms[i], sides[i]);
        if (!e.open && blocked < 0) blocked = i;
        rooms.push(e.id);
      }
      return { sides, rooms, blocked, first: t.edge(state.current, sides[0]) };
    }

    function ring(first) {
      // Follow the initial vertex of the selected edge clockwise. Compose
      // chart changes separately from the physical pointer experiment.
      let id = state.current, side = first, frame = g.isometry(), blocked = -1;
      const points = [g.origin], sides = [];
      for (let i = 0; i < q; ++i) {
        if (!t.edge(id, side).open && blocked < 0) blocked = i;
        sides.push(side);
        const e = t.transition(id, side);
        frame = g.compose(e.transform, frame);
        points.push(g.apply(g.inverse(frame), g.origin));
        id = e.id;
        side = (e.back + 1) % p;
      }
      const expected = g.wrapAngle(g.k ** 2 * g.tilingMetrics(q, p).area);
      return {
        sides, points, blocked, expected, sameRoom: id === state.current && side === first,
        frameAngle: frame.heading, frameDistance: g.distance(g.origin, frame.point)
      };
    }

    function cross(side) {
      const e = t.transition(state.current, side);
      const endpoint = g.apply(g.inverse(e.transform), g.origin);
      const heading = g.transportAngle(g.origin, endpoint, state.heading);
      const arrival = g.applyPose(e.transform, { point: endpoint, heading });
      // Each recorded step ends exactly at the new chart's origin by construction.
      state.current = e.id;
      state.heading = arrival.heading;
      ++state.steps;
      return e.back;
    }
    function advance() {
      const r = route();
      if (r.blocked === 0) return null;
      remember();
      const back = cross(r.sides[0]);
      const reached = state.current === state.target;
      if (reached) select((back + Math.floor(p / 2)) % p);
      return { back, reached };
    }
    function tour() {
      const trial = ring(route().sides[0]);
      if (trial.blocked >= 0) return null;
      remember();
      const id = state.current, before = state.heading;
      for (const side of trial.sides) cross(side);
      const measured = g.wrapAngle(state.heading - before);
      state.lastTour = {
        sameRoom: trial.sameRoom && state.current === id,
        measured, error: Math.abs(g.wrapAngle(measured - trial.expected)),
        frameAngle: trial.frameAngle, frameDistance: trial.frameDistance
      };
      return state.lastTour;
    }
    return {
      g, t, state, mode, select, mark, route, ring, advance, tour,
      undo, canUndo: () => history.length > 0
    };
  }

  function buildScene(lab) {
    const { g, t, state, mode } = lab;
    const p = t.metrics.p;
    const rooms = t.cover(state.current, g.origin, 3.6 / g.k, { maxRooms: 1600 });
    const centers = new Map(), seen = new Set(), mesh = [], solid = [], cells = [];
    for (const room of rooms) {
      const vertices = t.vertices.map(v => g.apply(room.transform, v));
      centers.set(room.id, room.transform.point);
      cells.push({ id: room.id, depth: room.depth, outline: path(vertices, true) });
      for (let side = 0; side < p; ++side) {
        const edge = t.edge(room.id, side);
        if (seen.has(edge.key)) continue;
        seen.add(edge.key);
        const a = vertices[side], b = vertices[(side + 1) % p];
        mesh.push(segment(a, b));
        if (mode === 'all') continue;
        if (!edge.open) solid.push(segment(a, b));
        else {
          // Open the middle 60 percent measured by hyperbolic arclength.
          solid.push(segment(a, g.interpolate(a, b, 0.2)), segment(g.interpolate(a, b, 0.8), b));
        }
      }
    }
    return { anchor: state.current, centers, cells, mesh: mesh.join(''), solid: solid.join('') };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createLab, buildScene, arcTo, SCALE };
  }
  if (typeof document === 'undefined') return;

  const el = id => document.getElementById(id);
  const text = (id, value) => { el(id).textContent = value; };
  function signed(x, n = 5) {
    // At a half-turn the measured value may approach the branch cut from either side.
    if (Math.abs(Math.abs(x) - Math.PI) < 1e-12) x = -Math.PI;
    if (Math.abs(x) < 0.5 * 10 ** -n) x = 0;
    return (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(n);
  }
  const magnitude = x => x === 0 ? '0' : Math.abs(x).toExponential(1);
  const disk = el('disk');
  const base = globalThis.FP && globalThis.FP.geometry;
  let lab, scene, previousSelection = null;

  function drawScale() {
    const lines = ['<circle class="ring" r="296"/>'];
    for (let i = 0; i < 48; ++i) {
      const a = i * Math.PI / 24, c = Math.cos(a), s = Math.sin(a);
      const r = i % 4 === 0 ? 306 : 302;
      lines.push(`<path class="tick" d="M${298 * c} ${298 * s}L${r * c} ${r * s}"/>`);
    }
    lines.push('<text x="313" y="-9" class="axis">+x</text>',
      '<text x="17" y="-309" class="axis">+y</text>');
    el('ticks').innerHTML = lines.join('');
  }

  function drawScene() {
    scene = buildScene(lab);
    previousSelection = null;
    text('room-count', scene.cells.length + ' 间房 · 局部图');
    el('cells').innerHTML = scene.cells.map((cell, i) => {
      const kind = i === 0 ? 'current' : cell.depth % 2 ? 'alt' : '';
      return `<path class="cell ${kind}" data-room="${i}" d="${cell.outline}"/>`;
    }).join('');
    el('static').innerHTML = `<path class="mesh" d="${scene.mesh}"/>` +
      (scene.solid ? `<path class="solid" d="${scene.solid}"/>` : '');
    el('wall-key').hidden = lab.mode === 'all';
  }

  function drawOverlay(r, ring) {
    const { g, t, state } = lab;
    const side = r.sides[0], p = t.metrics.p;
    const shapes = [];
    if (previousSelection) previousSelection.classList.remove('chosen');
    const index = scene.cells.findIndex(cell => cell.id === state.target);
    previousSelection = index < 0 ? null : el('cells').children[index];
    if (previousSelection) previousSelection.classList.add('chosen');
    const points = [];
    for (const room of r.rooms) {
      const point = scene.centers.get(room);
      if (!point) break;
      points.push(point);
    }
    if (points.length > 1) shapes.push(`<path class="route" d="${path(points)}"/>`);
    shapes.push(`<path class="cycle" d="${path(ring.points)}"/>`);
    const v = t.vertices[side], w = t.vertices[(side + 1) % p];
    const color = r.first.open ? '#006c69' : '#a33e1c';
    const selectedClass = r.first.open ? 'selected-edge' : 'selected-edge blocked';
    if (r.first.open) {
      // Show only a short centered highlight, distinct from the ink wall overlay.
      shapes.push(`<path class="${selectedClass}" d="${segment(g.interpolate(v, w, .3), g.interpolate(v, w, .7))}"/>`);
    } else shapes.push(`<path class="${selectedClass}" d="${segment(v, w)}"/>`);
    shapes.push(`<g transform="translate(${xy(v)}) rotate(45)"><rect x="-5" y="-5" width="10" height="10" fill="#a33e1c" stroke="#fff9ea" stroke-width="1.6"/></g>`);
    if (index >= 0 && r.sides.length > 1) {
      const target = scene.centers.get(state.target);
      shapes.push(`<circle cx="${number(SCALE * target.x)}" cy="${number(-SCALE * target.y)}" r="6.5" fill="#006c69" stroke="#fff" stroke-width="2"/>`);
    }
    for (let i = 0; i < p; ++i) {
      const e = t.edge(state.current, i);
      const center = scene.centers.get(e.id);
      const fill = i === side ? color : '#fffdf5';
      const stroke = e.open ? '#006c69' : '#a33e1c';
      shapes.push(`<g transform="translate(${xy(center)})">
        <circle r="14" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <text y="5.5" class="neighbor-label ${i === side ? 'chosen' : ''}">${i}</text></g>`);
    }
    const tip = SCALE * Math.tanh(g.k * t.metrics.inradius / 2) * .76;
    shapes.push(`<g transform="rotate(${-state.heading * 180 / Math.PI})">
      <path class="point-line" d="M0 0H${tip - 5}"/>
      <path d="M${tip} 0l-14 -6l3 6l-3 6Z" fill="#a33e1c"/>
      <circle r="5.5" fill="#a33e1c" stroke="#fff9ea" stroke-width="1.8"/></g>`);
    el('overlay').innerHTML = shapes.join('');
  }

  function sideControls(selected) {
    const { t, state } = lab;
    const group = el('sides');
    if (group.children.length !== t.metrics.p) {
      group.replaceChildren();
      for (let i = 0; i < t.metrics.p; ++i) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = String(i);
        button.addEventListener('click', () => select(i));
        group.appendChild(button);
      }
    }
    for (let i = 0; i < t.metrics.p; ++i) {
      const open = t.edge(state.current, i).open;
      const b = group.children[i];
      b.classList.toggle('door-closed', !open);
      b.setAttribute('aria-pressed', String(i === selected));
      b.setAttribute('aria-label', '第 ' + i + ' 边，' + (open ? '开' : '关闭'));
    }
  }

  function paint(message = '') {
    const { t, state } = lab;
    const r = lab.route(), i = r.sides[0], e = r.first;
    const ring = lab.ring(i), last = state.lastTour;
    if (!scene || scene.anchor !== state.current) drawScene();
    drawOverlay(r, ring);
    sideControls(i);
    text('step-count', '累计 ' + state.steps + ' 步');
    text('current', state.current);
    text('target', state.target);
    text('root-distance', t.graphDistance(t.root, state.current) + ' 步');
    text('heading', signed(state.heading) + ' rad');
    const shown = r.sides.slice(0, 10).join(' → ') + (r.sides.length > 10 ? ' …' : '');
    text('route-text', r.sides.length + ' 步　' + shown);
    el('route-text').title = r.sides.join(' → ');
    const kind = !e.open ? '实墙' : e.tree ? '树边开放' : lab.mode === 'all' ? '开放' : '补环开放';
    text('edge-text', i + ' 号出　' + e.back + ' 号回　' + kind);
    el('edge-text').className = e.open ? 'teal' : 'rust';
    const f = t.transition(state.current, i).transform;
    text('frame-text', '(' + f.point.x.toFixed(3) + ', ' + f.point.y.toFixed(3) + ')　' +
      signed(f.heading, 3) + ' rad');
    text('step', e.open ? '跨过 ' + i + ' 号边' : i + ' 号边是墙');
    el('step').disabled = !e.open;
    el('undo').disabled = !lab.canUndo();
    el('tour').disabled = ring.blocked >= 0;
    text('tour-path', '从盘心沿虚线绕锈红顶点，边号 ' + ring.sides.join(' → ') +
      (ring.blocked < 0 ? '。' : '。第 ' + (ring.blocked + 1) + ' 步有墙，切换全部开放可验证。'));
    text('expected', signed(ring.expected, 6));
    text('observed', last ? signed(last.measured, 6) : '—');
    text('tour-result', last ?
      (last.sameRoom ? '房号与边号闭合。' : '房号或边号未闭合。') +
      '标架位置残差 ' + magnitude(last.frameDistance) +
      '，朝向残差 ' + magnitude(last.frameAngle) +
      ' rad，指针预测误差 ' + magnitude(last.error) + ' rad。' :
      '理论值为 k² 乘以对偶多边形面积，再按整圈取余。');
    const warning = r.blocked >= 0;
    let feedback = message;
    if (warning) feedback += '全开最短路的第 ' + (r.blocked + 1) + ' 步有墙。可另选边探索。';
    if (!scene.centers.has(state.target)) feedback += '标记室在图外，只绘可见路径。';
    text('feedback', feedback || '青色实线通向标记室。每次跨边都会以新房间为盘心。');
    el('feedback').classList.toggle('warn', warning);
  }

  function configure(reset = false) {
    const [p, q] = el('symbol').value.split(',').map(Number);
    const curvature = Number(el('curvature').value), mode = el('mode').value;
    let seed = Number(el('seed').value);
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 99999) seed = 17;
    el('seed').value = String(seed);
    el('seed-label').hidden = mode !== 'seeded';
    lab = createLab(base, { p, q, curvature, mode, seed }, reset || !lab ? null : lab.state);
    scene = null;
    const { t } = lab;
    const m = t.metrics;
    for (const [field, key] of [
      ['side-length', 'sideLength'], ['inradius', 'inradius'],
      ['circumradius', 'circumradius'], ['center-distance', 'centerDistance'],
      ['area', 'area'], ['clearance', 'connectorClearance']
    ]) text(field, m[key].toFixed(6));
    el('address').value = '';
    el('address').placeholder = t.walk(t.root, [2, 2, 1, 2]);
    text('address-help', '示例房号为 ' + el('address').placeholder + '。输入本镶嵌的另一个规范房号。');
    paint();
  }
  function select(side) {
    lab.select(side);
    paint();
  }
  function advance() {
    const result = lab.advance();
    if (result) paint('已跨边，' + result.back + ' 号边通向上室。' +
      (result.reached ? '已抵达标记室，自动标记对侧邻室。' : ''));
    else paint();
  }
  function orbit() {
    const result = lab.tour();
    if (result) paint('已沿虚线行走一周，测得的角差见下方。');
  }
  function boot() {
    if (!base || typeof base.createTiling !== 'function') {
      throw new Error('请先在数学模块目录执行 node tools/build.cjs，确保可读取上级目录的 geometry.js。');
    }
    drawScale();
    configure(true);
    el('symbol').addEventListener('change', () => configure(true));
    for (const id of ['curvature', 'mode', 'seed']) {
      el(id).addEventListener('change', () => configure());
    }
    el('reset').addEventListener('click', () => configure(true));
    el('step').addEventListener('click', advance);
    el('tour').addEventListener('click', orbit);
    el('undo').addEventListener('click', () => {
      if (lab.undo()) paint('已恢复上次操作前的房号与指针。');
    });
    disk.addEventListener('click', event => {
      const cell = event.target.closest('[data-room]');
      if (cell && lab.mark(scene.cells[Number(cell.dataset.room)].id)) paint();
    });
    disk.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key, p = lab.t.metrics.p;
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const side = lab.route().sides[0];
        select((side + (key === 'ArrowLeft' ? 1 : -1) + p) % p);
      } else if (key === 'Enter') advance();
      else if (/^[0-9]$/.test(key) && Number(key) < p) select(Number(key));
      else return;
      event.preventDefault();
    });
    el('address-form').addEventListener('submit', event => {
      event.preventDefault();
      const id = el('address').value.trim();
      if (!lab.mark(id)) {
        text('address-help', id === lab.state.current ? '已经在该房间，请选择其他房号。' :
          '房号不符合当前镶嵌或不是规范字。示例为 ' + el('address').placeholder);
        return;
      }
      text('address-help', '房号合法，距当前室 ' + lab.t.graphDistance(lab.state.current, id) + ' 步。');
      paint();
      disk.focus();
    });
  }
  try {
    boot();
  } catch (error) {
    el('fatal').hidden = false;
    text('fatal', '无法初始化几何诊断。' + error.message);
  }
})();
