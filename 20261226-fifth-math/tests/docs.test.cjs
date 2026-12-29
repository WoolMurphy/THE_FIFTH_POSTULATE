'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');
const g = require('..');

function examples(file) {
  const md = fs.readFileSync(path.join(__dirname,'..','docs',file+'.md'),'utf8');
  return [...md.matchAll(/~~~js\r?\n([\s\S]*?)~~~/g)].map(x=>x[1]);
}
function run(snippets, checks = '', defaults = {}) {
  const output = [];
  const env = {FP:{geometry:g}, Float32Array, Float64Array, assert, ...defaults,
    console:{log(...args) {output.push(args);}}};
  vm.runInNewContext("'use strict'\n" + snippets.join('\n') + '\n' + checks, env);
  return output;
}
test('examples | API manual executes in order', () => {
  const logs = run(examples('api'),
    'assert.equal(star.period,5);assert.equal(plan.at(.5).curvature,-2.25)',{g});
  assert.equal(logs.at(-1)[0],'clear');
  assert.ok(Math.abs(logs[0][0]-.8) < 1e-14);
});

test('examples | README browser quick start runs using the same exported singleton',()=>{
  const text=fs.readFileSync(path.join(__dirname,'..','README.md'),'utf8');
  const snippets=[...text.matchAll(/~~~js\r?\n([\s\S]*?)~~~/g)].map(x=>x[1]);
  const logs=run(snippets);
  assert.equal(logs.length,4);
  assert.ok(Math.abs(logs[0][0]-Math.tanh(.5))<1e-15);
  assert.ok(Math.abs(logs[1][0]-1)<1e-15);
  assert.equal(logs[2][0],5);
  assert.deepEqual(logs[2][1],g.origin);
  assert.equal(logs[3][0],true);
});
test('examples | world & view conventions, projection and player state', () => {
  const logs = run(examples('integration'), 'assert.equal(gpuMatrix.length,9)');
  assert.ok(Math.abs(logs[0][0] - 3.24)<1e-13);
  assert.ok(Math.abs(logs[0][1]+1)<1e-13);
  assert.ok(Math.abs(logs.at(-1)[0]-.25)<1e-13);
});
test('examples | collision notes include tangent, slide and scale checks', () => {
  const logs = run(examples('collision'));
  assert.equal(logs[0][3],'blocked');
  assert.equal(logs[2][0],'perpendicular');
  assert.ok(logs.some(row=>row[1]==='blocked' && row[2]==='clear'));
});
test('examples | closed quotient geometry changes a local inference', () => {
  const logs=run(examples('quotient'));
  assert.equal(logs.length,4);
  const values=logs.flat();
  const expected=[0,-Math.PI/2,1.5762071533882296,-.59000488852,-.43568003579];
  for(let i=0;i<expected.length;i++)assert.ok(Math.abs(values[i]-expected[i])<1e-10);
});
test('examples | tiling notes, chart transitions and long geodesic replay', () => {
  const blocks = examples('tiling');
  const trace = blocks.findIndex(s=>s.includes('t.traceGeodesic('));
  assert.ok(trace>0);
  const logs = run(blocks.slice(0,trace),
    'assert.ok(localWalls(g,t,t.root,g.origin,1,.4).length>0)');
  assert.equal(logs[0][2],true);
  const replay = run([blocks[trace]]);
  assert.equal(replay[0][0],'complete'); assert.equal(replay[0][1],107);
  assert.equal(replay[1][0],true);
  const chart = blocks.findIndex(s=>s.includes('t.recenter('));
  assert.ok(chart>trace);
  const routes = run(blocks.slice(trace+1,chart));
  assert.deepEqual(routes[0],[1,null]);
  assert.deepEqual(routes[1],[10,2,5]);
  assert.deepEqual(Array.from(routes[3][0]),[0,1,1,0]);
  const placement=run(blocks.slice(chart));
  assert.deepEqual(placement[0],[true,1]);
  assert.equal(placement[2][0],'seam');
  assert.deepEqual(Array.from(placement[2][1]),[0,4]);
});
