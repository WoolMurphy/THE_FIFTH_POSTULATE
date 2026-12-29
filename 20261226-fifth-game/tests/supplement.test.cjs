'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const game=require('../game.cjs'),FP=globalThis.FP;
const before=FP.world.create().save();
require('../vendor/closing.js');
require('../src/supplement.js');
const {create,recipe}=game.Supplement;
const {cosh,sinh,sin,cos,PI,acosh,abs,hypot}=Math;
const near=(a,b,eps=1e-10)=>assert.ok(abs(a-b)<=eps,JSON.stringify({a,b,eps}));
const execute=(d,seq)=>{for(const s of seq)assert.equal(d.use(s).ok,true,s);};
const suspend=['left-b','roll+5','roll+5','roll+1','roll+1','roll+1','push+5','push+1','push+1','push+1','check'];
const stamp=[...Array(5).fill('rail+10'),'rail+1','check'];
test('Signed independent C closing snapshot and single-page script load order',()=>{
  assert.equal(require('../tools/build-supplement.cjs').buildSupplement(true).entry,'supplement.html');
  assert.deepEqual(FP.world.workshop.list.slice(-2).map(q=>q.id),['L17','L18']);
  assert.deepEqual(FP.world.create().save(),before);
});
test('Every admissible lifted tick pair has a bounded exact reconstruction',t=>{
  let cases=0,maxLen=0;
  for(let a=-64;a<=64;a++){
    for(let b=-64;b<=64;b++)if((b-a)%40===0){
      const high=(a+3*b+600)%25,u=high/20,cut=a%2?-1:0;
      const ops=recipe({id:'L17',plot:{tick:[a,b],u,cut}});
      const d=FP.world.workshop.create('L17');
      execute(d,ops);
      const q=d.view().plot;
      assert.deepEqual(q.tick,[a,b]);near(q.u,u);assert.equal(q.cut,cut);
      for(let j=0;j<2;j++){
        const s=q.tick[j]/20;
        const length=acosh(cosh(.5)*cosh(u)*cosh(s)+sinh(.5)*sinh(u));
        near(length,q.lengths[j],2e-12);
        assert.ok(length<4);
        near(q.paths[j].at(-1).s,s);near(q.paths[j].at(-1).t,u);
        near(q.delta+2*q.copies[j],s);
      }
      const flipped=d.use('cut');assert.ok(flipped.ok);
      const moved=d.view().plot;
      assert.deepEqual(moved.paths,q.paths);
      assert.deepEqual(moved.lengths,q.lengths);
      assert.equal(moved.ready,q.ready);
      cases++;maxLen=Math.max(maxLen,ops.length);
    }
  }
  assert.ok(cases>400);assert.ok(maxLen<=32);
  t.diagnostic(JSON.stringify({cases,maxLen}));
});
test('Only two assignments meet the cable tolerance, same-lift pairs are rejected',()=>{
  const pass=[];
  const length=(n,h)=>acosh(cosh(.5)*cosh(h/20)*cosh(n/20)+sinh(.5)*sinh(h/20));
  const target=length(20,13);
  for(let h=0;h<=24;h++)for(let a=-64;a<=64;a++)if(abs(length(a,h)-target)<=.015){
    for(let b=-64;b<=64;b++)if(a!==b&&(b-a)%40===0&&abs(length(b,h)-target)<=.015)
      pass.push([a,b,h]);
  }
  assert.deepEqual(pass,[[-20,20,13],[20,-20,13]]);
  const d=create();assert.equal(d.use('check').code,'same');
  execute(d,suspend);assert.ok(d.read().certified);
});
test('Both mounting faces, all 112 notches, the limiting and separating regimes',t=>{
  const success=new Set(),cases={finite:0,limit:0,apart:0};
  const A=PI/4,B=PI/3,G=PI/6;
  const exact=acosh((cos(G)+cos(A)*cos(B))/(sin(A)*sin(B)));
  for(const flip of [false,true]){
    const s=create();s.select('L18');
    if(flip)execute(s,['flip']);
    for(let k=0;k<3;k++)assert.ok(s.use('rail-10').ok);
    assert.equal(s.use('rail-1').ok,false);
    for(let j=0;j<112;j++){
      const p=s.read().plot;
      const value=cosh(p.c)*sin(A)*sin(B)-cos(A)*cos(B);
      const trial=abs(value-cos(G))<=.01;
      assert.equal(p.ready,trial);
      if(trial)success.add(p.c);
      cases[p.mode]++;
      if(p.mode==='finite'){
        near(cos(p.angle),value);
        const a=p.apex;assert.ok(a&&a.y*p.sign>0);
        // Independent conformal angle at the apex, using the shared A engine.
        const theta=FP.geometry.bearing(a,p.left)-FP.geometry.bearing(a,p.right);
        near(Math.acos(cos(theta)),p.angle,2e-9);
      }else{
        assert.equal(p.apex,null);
        if(p.mode==='limit'){
          near(value,1);near(hypot(p.ideal[0].x-p.ideal[1].x,p.ideal[0].y-p.ideal[1].y),0);
        }else assert.ok(value>1);
      }
      assert.equal(s.use('check').ok,trial);
      if(j%11===4)execute(s,['mark']);
      const file=s.save(),fresh=create();fresh.load(file);
      assert.deepEqual(fresh.read().plot,s.read().plot);
      assert.equal(fresh.save(),file);
      assert.equal(s.use('rail+1').ok,j<111);
    }
  }
  assert.deepEqual([...success],[1.31,1.32]);
  assert.equal(cases.limit,2);
  t.diagnostic(JSON.stringify({exact,cases}));
});
test('Independent certification, undo, sheet cut, invalid import and rolling history',()=>{
  const d=create();execute(d,suspend);
  execute(d,['reset','undo']);assert.equal(d.read().done,true);
  d.select('L18');execute(d,['mark',...stamp]);
  const raw=d.save();assert.deepEqual(d.read().earned,[true,true]);
  for(const change of [a=>a.rows[0].seq.push('missing'),a=>a.rows[1].first=[],
    a=>a.rows[1].hints=5,a=>a.rows[1].id='L17',a=>a.rows[0].seq=Array(67).fill('cut')]){
    const bad=JSON.parse(raw);change(bad);
    assert.throws(()=>d.load(JSON.stringify(bad)));assert.equal(d.save(),raw);
  }
  assert.throws(()=>d.load(raw.slice(1)));assert.equal(d.save(),raw);
  const other=create();other.load(raw);execute(other,['limit','flip','restore']);
  assert.equal(other.read().done,true);
  other.select('L17');execute(other,Array(110).fill('cut'));assert.equal(other.read().undoCount,32);
  assert.ok(other.save().length<1024);assert.deepEqual(FP.world.create().save(),before);
});
