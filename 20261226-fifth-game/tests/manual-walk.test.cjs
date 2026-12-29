'use strict';
// Spoilers. Open-loop inputs, including menu digits. The last E column is an
// assertion only. Never supply a target, a position or an absolute angle to play.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game.cjs');
const settings=game.Profile.settings();
const mouseScale=.00224*settings.sensitivity;
const {hypot,sin,cos,atan2,asinh,sqrt,abs,max}=Math;
const dist=(a,b)=>2*asinh(hypot(a.x-b.x,a.y-b.y)/sqrt((1-a.x*a.x-a.y*a.y)*(1-b.x*b.x-b.y*b.y)));
const angle=(a,b)=>abs(atan2(sin(a-b),cos(a-b)));
const scientific=x=>x.toExponential(3);

// Duration in 1/30 s blocks. + = Shift, . = release movement. mouse uses
// relative counts at default sensitivity. E! changes rooms, E? is a failed use.
const approach=[
  ['E?','','far'],['+W',30],['↓',9],['.',27],['E','22','front'],
  ['→',5],['D',27],['.',36],['E','111','rear'],
  ['←',2],['D',32],['.',36],['E','1','target'],
  ['←',15],['+W',40],['→',12],['.',24]
];
const direct=[...approach,['E!','','next']];
const vault=[
  ...approach,
  ['→',56],['W',5],['↓',4],['.',32],['E','223','knot'],
  ['→',10],['+W',45],['→',10],['↑',4],['.',22],['E!','','hatch'],
  ['W',25],['↓',9],['.',27],['E','','record'],
  ['←',56],['W',23],['.',36],['E!','','return'],
  ['←',9],['+W',49],['←',5],['↓',6],['.',25],['E!','','next']
];
const training=[
  ['E','','fuse'],['+W',26],['.',36],['E?','','gate'],
  ['mouse',850,120],['E','1','box'],['mouse',-850,-120],
  ['W',14],['.',36],['E!','','lift'],
  ['W',19],['↓',6],['.',30],['E','','B'],
  ['←',10],['D',20],['.',36],['mouse',260,0],['E','','C'],
  ['mouse',-260,0],['+A',20],['.',36],['→',5],['E','','A'],
  ['AS',6],['←',7],['.',29],['W',14],['.',36],
  ['E','1','dispatch'],['E','2','dispatch']
];
const trips=[
  {route:direct,project:'field',rooms:['r1'],blocks:295},
  {route:vault,project:'field',rooms:['a0','r0','r1'],blocks:753},
  {route:training,project:'calibration',rooms:['rule'],blocks:386}
];

function start(project,builtin=false){
  const geometry=game.Motion.create(builtin?null:FP.geometry);
  assert.equal(geometry.source,builtin?'builtin':'FP.geometry');
  const campaign=project==='field'?game.WorldAdapter.create(geometry,FP.world):game.Calibration.create(geometry);
  const s=game.Session.create({geometry,campaign});
  s.start();
  s.drain();
  return s;
}
function hold(s,keys,blocks,hz,record){
  assert.ok(/^[WASD+←→↑↓.]+$/.test(keys));
  const input={
    forward:+keys.includes('W')-keys.includes('S'),right:+keys.includes('D')-keys.includes('A'),
    yaw:+keys.includes('←')-keys.includes('→'),pitch:+keys.includes('↑')-keys.includes('↓'),
    run:keys.includes('+')
  };
  for(let i=0;i<blocks;i++){
    let physics=0;
    for(let frame=0;frame<hz/30;frame++)physics+=s.advance(1/hz,input);
    assert.equal(physics,3);
    if(record)record(s.player);
  }
}
const visible=s=>game.View.traceVisual({player:s.player,scene:s.scene,settings})?.id;
function replay({project,route,rooms,blocks},{hz=90,builtin=false,bias=[0,0],probe}={}){
  const s=start(project,builtin),frames=[],events=[],stops=[];
  const record=p=>frames.push({p:{...p.p},yaw:p.yaw,pitch:p.pitch});
  const [dx,dy]=bias;
  for(const [cmd,n,data] of route){
    if(cmd==='mouse'){
      s.look(-n*mouseScale,-data*mouseScale);
    }else if(cmd.startsWith('E')){
      // There is no residual movement for the application to cancel on modal entry.
      assert.equal(hypot(s.player.vx,s.player.vy),0);
      const before=s.scene.id;
      if(cmd==='E?'){
        assert.equal(s.target(),null);
        if(data==='far')assert.equal(s.target(8)?.entity.id,'front');
        if(data==='gate'){
          assert.equal(s.target(8),null);
          assert.equal(visible(s),'gate');
        }
      }else{
        if(probe)probe(s,data);
        s.look(dx,dy);
        const hit=s.target();
        assert.equal(hit?.entity.id,data,before+' / '+data+' at '+bias);
        assert.ok(dist(s.player.p,hit.entity.p)<= (hit.entity.reach??s.scene.reach));
        if(!dx&&!dy)assert.equal(visible(s),data,'nominal reticle must cover a visible part');
        stops.push({id:data,d:dist(s.player.p,hit.entity.p),yaw:s.player.yaw,pitch:s.player.pitch});
      }
      // Numeric keys select the visible row, not an internal action ID from a solution.
      s.interact(false);
      for(const digit of n){
        const row=s.pending?.choices[Number(digit)-1];
        assert.ok(row&&!row.disabled,data+' has no usable option '+digit);
        s.choose(row.id);
      }
      s.closePanel();
      const batch=s.drain();
      events.push(...batch);
      assert.equal(s.scene.id!==before,cmd==='E!');
      if(cmd==='E?'){
        assert.ok(!batch.some(e=>e.type==='checkpoint'));
        assert.ok(batch.some(e=>e.type==='message'&&(data==='far'?/走近/:/准星/).test(e.text)));
      }
      // Invert the fixed pointing error at this stop. Travel supplies a new view.
      if(cmd==='E')s.look(-dx,-dy);
    }else hold(s,cmd,n,hz,record);
  }
  assert.equal(frames.length,blocks);
  assert.ok(abs(s.elapsed-blocks/30)<1e-10);
  assert.deepEqual(events.filter(e=>e.type==='travel').map(e=>e.id),rooms);
  for(const id of ['step','run'])assert.ok(events.some(e=>e.type==='sound'&&e.id===id));
  if(project==='field'){
    const {flags}=s.campaign.read(s.world);
    assert.equal(s.chapterId,'r1');
    assert.ok(flags.clear[0]&&flags.visited[1]);
    assert.equal(flags.opened[0],route===vault);
    assert.equal(flags.taken[0],route===vault);
    assert.equal(s.description.inventory.some(e=>e.id==='secret-0'),route===vault);
  }else{
    assert.equal(s.ending?.id,'verified');
    assert.deepEqual(s.world.seen,['B','C','A']);
    assert.deepEqual(s.pins.map(p=>p.label),['A','B','C']);
    assert.ok(events.some(e=>e.type==='message'&&e.text.includes('对不上')));
    assert.equal(events.filter(e=>e.type==='ending').length,1);
  }
  return {frames,stops};
}

test('fixed keyboard and mouse tapes agree at 60 and 90 Hz and with the built-in geometry',t=>{
  const limits=[[0,0,0],[0,0,0]];
  for(const trip of trips){
    const nominal=replay(trip);
    for(const [i,opts] of [{hz:60},{builtin:true}].entries()){
      const other=replay(trip,opts);
      for(const [k,p] of nominal.frames.entries()){
        const q=other.frames[k];
        const errors=[dist(p.p,q.p),angle(p.yaw,q.yaw),abs(p.pitch-q.pitch)];
        for(let j=0;j<errors.length;j++)limits[i][j]=max(limits[i][j],errors[j]);
      }
      assert.deepEqual(other.stops.map(v=>v.id),nominal.stops.map(v=>v.id));
    }
    t.diagnostic(trip.rooms.join(' > ')+' · '+(trip.blocks/30).toFixed(3)+' s · '+
      nominal.stops.map(row=>row.id+' '+row.d.toFixed(4)).join(', '));
  }
  for(const value of limits.flat())assert.ok(value<1e-10);
  for(const [i,comparison] of ['60 vs 90 Hz','built-in vs A'].entries())
    t.diagnostic(comparison+' · max position, yaw, pitch errors '+limits[i].map(scientific).join(', '));
});

test('fixed pointing offsets still operate the device, distinct from the visible first intersection',t=>{
  for(const trip of trips.slice(1)){
    const coverage=[];
    function probe(s,id){
      let aligned=0,inner=0;
      // Three physics steps of arrow turning per division. No result changes the tape.
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        s.look(i*.056,j*.038);
        assert.equal(s.target()?.entity.id,id);
        const matches=visible(s)===id;
        aligned+=+matches;
        if(abs(i)<=1&&abs(j)<=1)inner+=+matches;
        s.look(-i*.056,-j*.038);
      }
      assert.equal(inner,9,id+' does not stay visible across the central 3 by 3');
      coverage.push(id+' '+aligned+'/25');
    }
    replay(trip,{probe});
    for(const x of [-.112,.112])for(const y of [-.076,.076])replay(trip,{bias:[x,y]});
    t.diagnostic('visible at reticle · '+coverage.join(', '));
  }
});

test('one second of running and release follows the integrated speed and transported yaw',t=>{
  const s=start('field');
  const p={...s.player.p},initial=s.player.yaw;
  hold(s,'+W',30,90);
  const speed=.79*(1-Math.exp(-13));
  const expected=.79-speed/13;
  const runError=abs(dist(p,s.player.p)-expected);
  assert.ok(runError<1e-11);
  assert.ok(abs(hypot(s.player.vx,s.player.vy)-speed)<1e-11);
  hold(s,'.',36,90);
  const q=s.player.p;
  const brakingError=abs(dist(p,q)-(expected+speed/19));
  const transported=2*atan2(p.y*q.x-p.x*q.y,1-p.x*q.x-p.y*q.y);
  const headingError=angle(initial+transported,s.player.yaw);
  assert.ok(abs(transported)>.05);
  assert.ok(brakingError<1e-10&&headingError<1e-11);
  assert.equal(hypot(s.player.vx,s.player.vy),0);
  t.diagnostic('run, stop, yaw errors · '+[runError,brakingError,headingError].map(scientific).join(', '));
});

test('a visible front aperture can still be out of reach, one more sprint step reaches it',t=>{
  const distances=[];
  for(const [frames,down] of [[82,9],[83,9],[135,12]]){
    const s=start('field');
    for(let i=0;i<frames;i++)s.advance(1/90,{forward:1,run:true});
    hold(s,'↓',down,90);
    hold(s,'.',36-down,90);
    assert.equal(visible(s),'front');
    const front=s.scene.entities.find(e=>e.id==='front');
    const d=dist(s.player.p,front.p);
    distances.push(d);
    assert.equal(d<=front.reach,frames!==82);
    if(frames===135)assert.ok(abs(d-s.player.radius-front.radius)<1e-6);
    s.interact(false);
    if(frames===82){
      assert.ok(!s.pending);
      assert.ok(s.drain().some(e=>e.type==='message'&&e.text.includes('走近')));
    }else assert.equal(s.pending?.id,'front');
  }
  t.diagnostic('front centre distances after 82, 83, 135 sprint steps · '+distances.map(x=>x.toFixed(7)).join(', '));
});

test('the two horizontal edges of the fuse interaction match the hyperbolic tangent-ray angle',t=>{
  for(const sign of [-1,1]){
    const s=start('calibration');
    const item=s.scene.entities.find(e=>e.id==='fuse');
    const half=Math.asin(Math.sinh(item.radius)/Math.sinh(dist(s.player.p,item.p)));
    assert.ok(77*mouseScale<half&&78*mouseScale>half);
    s.look(-sign*78*mouseScale,0);
    s.interact(false);
    assert.equal(s.world.fuse,'box');
    assert.equal(s.selected,null);
    s.look(sign*mouseScale,0);
    const surface=visible(s);
    s.interact(false);
    assert.equal(s.world.fuse,'held');
    assert.equal(s.selected,'fuse');
    t.diagnostic('edge '+sign+' · half angle '+half.toFixed(7)+' rad · visible at 77 counts '+surface);
  }
});

test('running into a closed gate then walking diagonally slides along it and permits retreat',t=>{
  const s=start('calibration');
  s.interact(false);
  assert.equal(s.world.fuse,'held');
  hold(s,'+W',26,90);
  const startP={...s.player.p};
  const clearance=p=>{
    const r2=p.x*p.x+p.y*p.y;
    return asinh((.26*(1+r2)-2*p.x)/((1-r2)*sqrt(1-.26**2)))-s.player.radius;
  };
  const gaps=[clearance(startP)];
  for(let i=0;i<36;i++){
    s.advance(1/90,{forward:1,right:1});
    const p=s.player.p;
    // Remain within the jambs of the gate segment at Klein x=.26.
    assert.ok(abs(2*p.y/(1+p.x*p.x+p.y*p.y))<.31);
    gaps.push(clearance(p));
  }
  const progress=dist(startP,s.player.p);
  assert.ok(progress>.19);
  assert.ok(Math.min(...gaps)>=-1e-10&&max(...gaps)<1e-5);
  hold(s,'S',10,90);
  hold(s,'.',36,90);
  assert.ok(clearance(s.player.p)>.2);
  assert.ok(!s.scene.walls.find(w=>w.id==='gate').open);
  t.diagnostic('closed-gate slide '+progress.toFixed(6)+' · clearance '+[Math.min(...gaps),max(...gaps)].map(scientific).join(' to '));
});
