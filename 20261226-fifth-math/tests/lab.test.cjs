'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const lab = require('../examples/lab.js'), g = require('..');
const near=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<=e,a+' vs '+b);
const init=(mode,name)=>{
  const s={...lab.pages[mode].init}; lab.usePreset(mode,s,name); return s;
};

test('lab | projected SVG arc uses the inner minor arc of the orthogonal circle',()=>{
  for (const [a,b] of [
    [{x:.6,y:0},{x:0,y:.6}],[{x:-.37,y:.5},{x:.61,y:-.25}],
    [{x:.65,y:.41},{x:.75,y:.43}],[{x:.9,y:.2},{x:.8,y:.32}]
  ]) for (const [p,q] of [[a,b],[b,a]]) {
    const path=lab.arc(p,q,'poincare');
    const [rx,ry,axis,large,sweep,x,y]=path.slice(1).split(' ').map(Number);
    assert.equal(path[0],'A');
    assert.equal(rx,ry); assert.equal(large,0); assert.equal(axis,0);
    const X=290+252*p.x, Y=290-252*p.y;
    const h=Math.sqrt((rx/Math.hypot(X-x,Y-y))**2-.25)*(sweep?1:-1);
    const cx=(X+x)/2-h*(y-Y), cy=(Y+y)/2+h*(x-X);
    near(Math.hypot(cx-290,cy-290),Math.hypot(252,rx),.001);
    const m=g.midpoint(p,q);
    near(Math.hypot(290+252*m.x-cx,290-252*m.y-cy),rx,.0001);
    assert.equal(lab.arc(p,q,'klein')[0],'L');
  }
  assert.equal(lab.arc(g.origin,{x:.7,y:0},'poincare')[0],'L');
});

test('lab | proof actions compare stored angles, adaptive probes, envelopes and continuous geometry',()=>{
  for(const [mode,page] of Object.entries(lab.pages))for(const [name] of page.presets){
    const s=init(mode,name);
    if(!lab.caption(mode,s))continue;
    const check=lab.inspect(mode,s);
    assert.ok(check.anchor && check.text.length>=2);
    assert.doesNotMatch(check.text.join(' '),/NaN|undefined/);
    if(mode==='A' && name==='star')assert.match(check.text[1],/e−16/);
    if(mode==='D'){
      assert.equal(check.three.k[1],Infinity);
      assert.ok(check.four.k[0]<=1 && check.four.k[1]>=1 && check.four.k[1]<1.001);
    }
    if(mode==='C'){
      const {bounds,length,observed}=lab.render(mode,s).values;
      assert.ok(length<=s.perimeter+1e-12);
      near(-observed.rotation,bounds.achievable);
      assert.ok(bounds.upper<bounds.diskLimit);
    }
    if(mode==='E')assert.equal(check.proof.status,name==='fan'?'clear':'blocked');
  }
});

test('lab | all presets, both projections and both ends of every active control',()=>{
  for(const [mode,config] of Object.entries(lab.pages)) for(const [preset] of config.presets) {
    const s=init(mode,preset);
    const check=(params,model)=>{
      const f=lab.render(mode,params,model);
      assert.doesNotMatch(f.svg+f.answer+(f.chart||''),/NaN|Infinity|undefined/);
      assert.match(f.svg,/<title/);
      assert.ok(f.rows.length>=3);
      if(mode==='D' && preset==='tilted'){
        assert.ok(f.polar);
        assert.equal(f.values.noisy.length,3);
        assert.ok(f.values.read>=0);
      } else if(mode==='D' && preset!=='cycle') {
        near(f.values.z.curvature,-params.k*params.k,1e-7);
        assert.ok(f.values.bounds);
      }
      if(mode==='C' && params.progress===100) near(f.values.result,f.values.observed.heading);
      if(mode==='E' && f.values.curve && Math.abs(Math.round(100*params.k)-100*params.k)<1e-8) {
        near(f.values.curve[Math.round((params.k-1)*100)],f.values.gap,1e-11);
      }
    };
    check({...s},'poincare'); check({...s},'klein');
    for(const [key,,lo,hi] of lab.activeFields(mode,s)) {
      if(mode==='A' && key==='turn' && preset!=='free') continue;
      for(const n of [lo,hi]) check({...s,[key]:n},'klein');
    }
  }
});
test('lab | symbolic closure, unwrapped pointer rotation and missed-collision witness',()=>{
  const v=lab.render('A',init('A','star')).values;
  near(v.delta,0);
  for(const state of v.states) near(g.distance(g.origin,state.point),g.distance(g.origin,v.states[0].point));
  const p=init('C','hepta'); p.reverse=true; p.target=2.63; p.loops=4;
  const f=lab.render('C',p).values;
  near(f.observed.rotation,4*2.63);
  const e=lab.render('E',init('E','miss')).values;
  assert.equal(e.check.status,'blocked');
  for(const i of [0,50,100]) assert.ok(e.curve[i]>0);
  assert.ok(e.curve[25]<0);
});
test('lab | displayed slider text matches each control value, unit and decimal precision',()=>{
  const cases = {A:['1.00','2.60','2.82672','5'],C:['1.57','1.00','1','100%'],
    D:['1.00','1.00','1.200','0.0010'],E:['1.250','0.030']};
  for(const [mode,expected] of Object.entries(cases)) {
    const state={...lab.pages[mode].init};
    lab.render(mode,state);
    assert.deepEqual(lab.activeFields(mode,state).map(field=>lab.readout(field,state)),expected);
  }
});
