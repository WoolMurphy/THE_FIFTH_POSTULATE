import assert from 'node:assert/strict';
import '../renderer.js';
const R=globalThis.FP.renderer,M=R.math,A=R.assets;
const pi=Math.PI;
const stats={fragments:0,rays:0,posts:0,maxMetricError:0};
function close(x,y) {
  const d=Math.abs(x-y);stats.maxMetricError=Math.max(stats.maxMetricError,d);assert(d<2e-10);
}
for (const K of [-.25,-.5,-1,-1.5,-2.25]) for (let j=0;j<11;j++) {
  const k=Math.sqrt(-K);
  const position=M.along([0,0],j*.257,1.88*Math.sin(j+.25)/k,K);
  const yaw=.9*j-.217;
  const base={position,curvature:K,yaw};
  const pedestal=M.along(position,yaw,1.4,K);
  const forward=M.bearing(pedestal,position);
  const ray=[Math.cos(forward),Math.sin(forward),0];
  const view={position:pedestal,eyeHeight:1.4};
  const bare={floor:false,ceiling:false};
  const panel=A.panel({...base,id:'meter',z:1.4,width:.86,height:.66,interactive:true,value:.175});
  const annulus=A.azimuthRing({...base,id:'limb',z:1.4,radius:.585,width:.08,ceiling:3.2});
  const compass=A.compass({...base,id:'axis',bottom:.61,height:.08,radius:.244});
  const pendant=A.pendant({...base,id:0,material:'opal',radius:.105,z:2.36,light:{intensity:.94,scatter:.24}});
  const railing=A.railing({id:'fence',a:M.along(position,yaw+pi/2,-1,K),b:M.along(position,yaw+pi/2,1,K),
    curvature:K,height:1.05,spacing:.325});
  const all=A.combine(panel,annulus,compass,pendant,railing);
  const clone=JSON.stringify(all);
  R.prepare(all);
  assert.equal(JSON.stringify(all),clone);
  stats.fragments+=5;
  const front=panel.walls[0];
  close(M.distance(front.a,front.b,K),.86);
  close(M.distance(M.lerp(front.a,front.b,.5),position,K),0);
  const frame=R.prepare({...bare,...panel});
  const h=frame.castRay(view,ray);
  assert.equal(h.id,'meter');assert(h.interactive);
  close(h.u,.43);close(h.v,.33);close(h.distance,1.4);
  close(h.normal[0]*ray[0]+h.normal[1]*ray[1],-1);
  const loop=R.prepare({...bare,...annulus});
  assert.equal(loop.castRay(view,ray),null);
  const off=loop.castRay(view,[ray[0]*1.4,ray[1]*1.4,.545]);
  assert.equal(off.id,'limb');close(off.distance,Math.hypot(1.4,.545));
  const needle=R.prepare({...bare,...compass}).castRay({position,eyeHeight:2},[0,0,-1]);
  assert.equal(needle.id,'axis');close(needle.distance,1.31);
  const bulb=R.prepare({...bare,...pendant}).castRay({...view,eyeHeight:2.36},ray);
  assert.equal(bulb.id,0);close(bulb.distance,1.295);
  assert.equal(pendant.lights[0].id,'0/light');
  assert.equal(pendant.lights[0].scatter,.24);
  assert.equal(pendant.cylinders.some(c=>c.castShadow!==false),false);
  const bridge=R.prepare({...bare,...railing}).castRay({...view,eyeHeight:1.036},ray);
  assert.equal(bridge.id,'fence');
  stats.rays+=6;
  const posts=railing.cylinders;
  for (let m=1;m<posts.length;m++)
    close(M.distance(posts[m-1].position,posts[m].position,K),2/(posts.length-1));
  stats.posts+=posts.length;
  assert.throws(()=>A.combine(railing,railing));
}
const base={id:'A',position:[0,0]};
const noLight=A.pendant({...base,light:false});
assert.equal(noLight.lights.length,0);
assert.throws(()=>A.combine(noLight,A.compass({...base,id:'B',curvature:-2})));
assert.throws(()=>A.compass({position:[0,0]}));
assert.throws(()=>A.pendant({...base,ceiling:2,z:2}));
assert.throws(()=>A.panel({...base,width:0}));
assert.throws(()=>A.azimuthRing({...base,radius:.05,width:.05}));
assert.throws(()=>A.railing({id:'C',a:[0,0],b:[.3,.2],spacing:.001}));
console.log('Assets PASS '+JSON.stringify(stats));
