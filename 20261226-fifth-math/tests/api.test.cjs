'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {stripTypeScriptTypes} = require('node:module');
const g = require('..');
const source = fs.readFileSync(path.join(__dirname, '..', 'geometry.d.ts'), 'utf8');

function publicKeys(name) {
  const body = source.split('  interface ' + name + ' {')[1].split('\n  }')[0];
  const fields = [...body.matchAll(/\breadonly\s+(\w+):/g)];
  const methods = [...body.matchAll(/^    (\w+)(?:[(<])/gm)];
  return [...new Set([...fields, ...methods].map(m => m[1]))].sort();
}
test('API | declared object surfaces equal public runtime keys', () => {
  const t = g.createTiling();
  const runtime = {
    Geometry:g, Product:g.product, Camera:g.product.camera({position:{x:0,y:0,z:1}}),
    View:g.createView(g.origin), Tiling:t, HolonomyLattice:g.holonomyLattice(5,4),
    PointerRoutes:t.pointerRoutes(t.root,[t.root]), OffsetBoundary:g.offsetBoundary(g.origin,g.origin,.1),
    Plan:g.curvaturePlan({vertices:[g.origin],toCurvature:-2}), ClosedWalk:g.closedWalk(1,1,5)
  };
  for (const [name,value] of Object.entries(runtime)) {
    assert.ok(Object.isFrozen(value), name);
    assert.deepEqual(Object.keys(value).sort(), publicKeys(name), name);
  }
});
test('API | parse declarations with the optional Node TypeScript parser',
  {skip: !stripTypeScriptTypes}, () => {
    const js = stripTypeScriptTypes(source, {mode:'transform'});
    assert.match(js, /module\.exports\s*=\s*geometry/);
  });
