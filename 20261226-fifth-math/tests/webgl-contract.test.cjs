'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const g = require('..'), harness = require('../examples/webgl-check.js');

test('GL contract | the published shader is exactly the one compiled by the browser harness',()=>{
  const md=fs.readFileSync(path.resolve(__dirname,'../docs/integration.md'),'utf8');
  const glsl=md.match(/~~~glsl\r?\n([\s\S]*?)~~~/)[1].replace(/\r\n/g,'\n').trim();
  assert.ok(harness.vertex.replace(/\r\n/g,'\n').includes(glsl));
  assert.match(harness.vertex,/transfer\s*\*\s*hyperboloid/);
});

// Software cross-check *only* of the memory layout and reference oracle.
// The real shader must be compiled and its output read in webgl-check.html.
test('GL contract | both matrix parities, local rays, and guard against row/column confusion',()=>{
  const F=Math.fround;
  let tested=0;
  for(const curvature of [-.0625,-1,-6.25])for(const orientation of [1,-1]){
    const engine=g.create({curvature});
    const b=harness.prepare(engine,orientation);
    const out=new Float32Array(6*b.rays.length);
    function evalBatch(transpose) {
      for(let i=0;i<b.rays.length;i++){
        const j=6*i;
        const [x,y,z,d,...h]=b.data.subarray(7*i,7*i+7);
        const a=F(Math.hypot(x,y)),t=F(.5*d*engine.k*a);
        const factor=a ? F(Math.tanh(t)/a) : F(.5*d*engine.k);
        out[j]=x*factor;out[j+1]=y*factor;out[j+2]=F(harness.eye.z)+F(z*d);
        for(let row=0;row<3;row++){
          let s=0;
          for(let col=0;col<3;col++){
            const idx=transpose?3*row+col:3*col+row;
            s=F(s+F(b.matrix[idx]*h[col]));
          }
          out[j+3+row]=s;
        }
      }
      return harness.compare(engine,b,out);
    }
    const errors=evalBatch(false);
    assert.ok(errors.every((e,i)=>e<=harness.limits[i]));
    assert.ok(evalBatch(true)[3]>.05);
    tested+=b.rays.length;
  }
  assert.equal(tested,432);
  const far=harness.prepare(g,1,true);
  assert.ok(far.rays.every(q=>q.position.x<1));
  assert.ok(far.rays.some(q=>F(q.position.x)===1));
});
