// The browser and Node consume the same deterministic, dependency-free file.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname, '..');
const sources = [
  ['core', 'createCore'], ['isometries', 'createIsometries'],
  ['trigonometry', 'createTrigonometry'], ['shapes', 'createShapes'],
  ['product', 'createProduct'], ['view', 'createViewPacking'],
  ['collision', 'createCollision'], ['interval', null], ['tiling', 'createTiling'],
  ['walk', 'createWalk'], ['curvature', 'createCurvature'], ['proof', null],
  ['deformation', 'createDeformation'], ['tilted','createTilted'],
  ['budgets','createBudgets']
];
const parts = [], factories = [];
for (const [name, factory] of sources) {
  const file = path.join(base, 'src', name + '.js');
  const code = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  parts.push('// ---- src/' + name + '.js ----\n' + code.trimEnd() + '\n');
  if (factory) factories.push(factory);
}
const bundle = `/* THE FIFTH POSTULATE | FP.geometry | 20261226-fifth-math
 * Generated from src/ by node tools/build.cjs. No runtime dependencies. */
(function installGeometry(root) {
'use strict';

${parts.join('\n')}
function create(options = {}) {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('create expects {curvature: negativeNumber}');
  }
  const {curvature = -1} = options;
  if (!Number.isFinite(curvature) || curvature >= 0) {
    throw new RangeError('curvature must be finite and strictly negative');
  }
  const g = {version: '1.0.0', create, curvature, k: Math.sqrt(-curvature)};
  const internals = {};
  for (const factory of [${factories.join(', ')}]) {
    const methods = factory(g, internals);
    for (const key of Object.keys(methods)) {
      if (Object.prototype.hasOwnProperty.call(g, key)) {
        throw new Error('FP.geometry duplicate member ' + key);
      }
      g[key] = methods[key];
    }
  }
  return Object.freeze(g);
}

const namespace = root.FP ?? (root.FP = {});
if (typeof namespace !== 'object' && typeof namespace !== 'function') {
  throw new TypeError('globalThis.FP must be a namespace object');
}
const geometry = create();
namespace.geometry = geometry;
if (typeof module !== 'undefined' && module.exports) module.exports = geometry;
})(globalThis);
`;
const target = path.join(base, 'geometry.js');
if (process.argv.includes('--check')) {
  const actual = fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n');
  if (actual !== bundle) throw new Error('geometry.js is stale. Run node tools/build.cjs');
} else {
  fs.writeFileSync(target, bundle);
}
console.log('geometry.js | ' + parts.length + ' sources | ' + Buffer.byteLength(bundle) + ' bytes');
