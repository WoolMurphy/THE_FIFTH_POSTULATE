'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const { createLab, buildScene, arcTo, SCALE } = require('../examples/tiling-lab.js');

const symbols = [[5, 4], [7, 3], [3, 7], [4, 5], [5, 5], [8, 3]];

test('tiling lab | SVG circular arcs lie on the true orthogonal circle with the correct sweep', () => {
  const radial = arcTo({ x: 0.2, y: 0 }, { x: -0.4, y: 0 });
  assert.ok(radial.startsWith('L'));
  for (const [p, q] of symbols) {
    const t = g.createTiling({ p, q });
    for (const { transform } of t.patch(t.root, 2)) {
      for (let i = 0; i < p; ++i) {
        const a = g.apply(transform, t.vertices[i]);
        const b = g.apply(transform, t.vertices[(i + 1) % p]);
        const mid = g.midpoint(a, b);
        const command = arcTo(a, b);
        const dx = (b.x - a.x) * SCALE, dy = (a.y - b.y) * SCALE;
        const chord = Math.hypot(dx, dy);
        if (command.startsWith('L')) {
          const e = Math.abs(dx * (a.y - mid.y) - dy * (mid.x - a.x)) * SCALE / chord;
          assert.ok(e <= 1.01e-5);
          continue;
        }
        const [r, ry, rot, large, sweep, x, y] = command.slice(1).split(' ').map(Number);
        assert.equal(r, ry);
        assert.equal(rot, 0);
        assert.equal(large, 0);
        assert.ok(Math.abs(x - SCALE * b.x) < 1e-5);
        assert.ok(Math.abs(y + SCALE * b.y) < 1e-5);
        // Reconstruct the center from the SVG small-arc sweep and compare
        // with the independent hyperbolic midpoint, not a Euclidean midpoint.
        const factor = Math.sqrt(r * r - chord ** 2 / 4) * (sweep ? 1 : -1) / chord;
        const cx = (a.x + b.x) * SCALE / 2 - dy * factor;
        const cy = -(a.y + b.y) * SCALE / 2 + dx * factor;
        assert.ok(Math.abs(Math.hypot(cx, cy) - Math.hypot(r, SCALE)) < 1e-5);
        assert.ok(Math.abs(Math.hypot(mid.x * SCALE - cx, -mid.y * SCALE - cy) - r) < 1e-5);
      }
    }
  }
});

test('tiling lab | route markings, actual pointer, blocked circuits, curvature switch and undo', () => {
  for (const [p, q] of symbols) {
    const lab = createLab(g, { p, q }), t = lab.t;
    const scene = buildScene(lab);
    assert.equal(scene.solid, '');
    assert.equal(scene.cells.length, scene.centers.size);
    assert.ok(!/NaN|Infinity|undefined/.test(scene.mesh));
    for (let i = 0; i < p; ++i) {
      lab.select(i);
      const snapshot = { ...lab.state };
      const result = lab.tour();
      assert.ok(result.sameRoom);
      assert.ok(result.error < 1e-11);
      assert.ok(result.frameDistance < 1e-11);
      assert.ok(Math.abs(result.frameAngle) < 1e-11);
      assert.equal(lab.state.steps, q);
      assert.ok(lab.undo());
      assert.deepEqual(lab.state, snapshot);
    }
    assert.equal(lab.mark(lab.state.current), false);
    assert.equal(lab.mark('not a room'), false);
    const target = scene.cells.at(-1).id;
    assert.ok(lab.mark(target));
    const count = lab.route().sides.length;
    for (let i = 0; i < count; ++i) assert.ok(lab.advance());
    assert.equal(lab.state.current, target);
    const tree = createLab(g, { p, q, mode: 'tree', curvature: -4 }, lab.state);
    assert.equal(tree.state.current, lab.state.current);
    assert.equal(tree.state.heading, lab.state.heading);
    assert.equal(tree.t.metrics.sideLength, t.metrics.sideLength / 2);
    const before = { ...tree.state };
    assert.equal(tree.tour(), null);
    assert.deepEqual(tree.state, before);
    assert.ok(buildScene(tree).solid.length > 0);
  }
});
