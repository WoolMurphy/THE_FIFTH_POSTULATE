// The play-space implementation applies a complex conformal phase at each leg.
// This reference lifts points and vectors to R^{2,1} and parallel-transports a
// tangent by a Lorentz boost, then checks the signed Gauss–Bonnet excess.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import '../renderer.js';
const R=globalThis.FP.renderer,M=R.math;
const load=name=>readFileSync(new URL('../demo/'+name+'.js',import.meta.url),'utf8');
const scenes=runInNewContext(load('laboratory')+'\n'+load('scene')+'\nFPScenes',{FP:globalThis.FP});
const O=[0,0],pi=Math.PI;
function lift([x,y]) {
  const a=2/(1-x*x-y*y);
  return [x*a,y*a,a-1];
}
function dot(X,Y) { return X[0]*Y[0]+X[1]*Y[1]-X[2]*Y[2]; }
const delta=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
function reference(a,b,t) {
  const X=lift(a),Y=lift(b),u=Math.cos(t),v=Math.sin(t);
  const du=a[0]*u+a[1]*v;
  const V=[u+X[0]*du,v+X[1]*du,(X[2]+1)*du];
  const c=dot(Y,V)/(1-dot(X,Y));
  const out=V.map((z,i)=>z+c*(X[i]+Y[i]));
  return Math.atan2(out[1]-b[1]*out[2],out[0]-b[0]*out[2]);
}
let seed=727031;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const point=()=>M.along(O,2*pi*random(),random()*3.35);
const summary={segments:0,polygons:0,stationSamples:0,pointerRays:0,maxAngleError:0,maxAreaError:0,
  maxCameraTurnError:0,maxStationError:0,nonlinear:0,final:[]};
for (let i=0;i<1500;i++) {
  const a=point(),b=point(),yaw=12*pi*random()-6*pi;
  const carried=M.transportYaw(a,b,yaw);
  summary.maxAngleError=Math.max(summary.maxAngleError,delta(reference(a,b,yaw),carried));
  assert(delta(M.transportYaw(b,a,carried),yaw)<1e-13);
  const d=M.distance(a,b),bearing=M.bearing(a,b)-yaw;
  const walk=M.moveCamera({position:a,yaw},Math.cos(bearing)*d,-Math.sin(bearing)*d);
  summary.maxCameraTurnError=Math.max(summary.maxCameraTurnError,delta(walk.yaw,carried));
  summary.segments++;
}
for (const [p,q] of [[5,4],[6,6],[7,3],[3,8],[8,4],[4,6],[12,5]]) {
  for (let i=0;i<25;i++) {
    const cell=R.builders.regularCell({p,q,center:point(),yaw:pi*random(),curvature:-.5-random()});
    let axis=.17;
    for (let j=0;j<p;j++) axis=M.transportYaw(cell.vertices[j],cell.vertices[(j+1)%p],axis);
    const deficit=(p-2)*pi-2*pi*p/q;
    summary.maxAreaError=Math.max(summary.maxAreaError,delta(axis,.17-deficit));
    for (let j=p;j>0;j--) axis=M.transportYaw(cell.vertices[j%p],cell.vertices[j-1],axis);
    assert(delta(axis,.17)<2e-13);
    summary.polygons++;
  }
}
for (const K of [-.25,-.5,-1,-1.5,-2.25]) {
  const study=scenes.pentagon(K),P=study.scene.rooms[0].vertices,cam=study.camera;
  const world=R.prepare(study.scene),k=Math.sqrt(-K);
  let last=0;
  const referenceAngles=[reference(O,P[0],pi/2)];
  for (let j=0;j<5;j++) referenceAngles.push(reference(P[j],P[(j+1)%5],referenceAngles[j]));
  for (let j=0;j<=200;j++) {
    const state=study.transport.sample(j/40);
    const i=Math.min(4,Math.floor(state.progress));
    const t=reference(P[i],state.point,referenceAngles[i]);
    const result=reference(state.point,O,t);
    summary.maxStationError=Math.max(summary.maxStationError,
      delta(state.turn,result-pi/2),delta(state.direction,t),delta(state.read,result));
    summary.nonlinear=Math.max(summary.nonlinear,Math.abs(state.turn+pi/2*j/200));
    assert(state.turn<=last+1e-12);
    last=state.turn;
    const left=M.distance(P[i],state.point,K),right=M.distance(state.point,P[(i+1)%5],K);
    assert(Math.abs(left+right-study.scene.metadata.side)<1e-12);
    summary.stationSamples++;
    if (j%5===0) for (const a of [state.read,state.read+pi,pi/2]) {
      const p=M.along(O,a,.204/k,K),pixel=M.project(cam,p,.07,960,540,K);
      assert(pixel.inside);
      const ray=M.ray(cam,pixel.x,pixel.y,960,540);
      const hit=world.castRay(cam,ray);
      assert.equal(hit?.id,'compass');
      assert(Math.abs(hit.z-.07)<1e-13);
      summary.pointerRays++;
    }
  }
  assert(Math.abs(last+pi*.5)<1e-12);
  summary.final.push([K,last]);
}
assert(summary.maxAngleError<2e-11 && summary.maxCameraTurnError<2e-11);
assert(summary.maxAreaError<1e-11 && summary.maxStationError<1e-12);
assert(summary.nonlinear>1e-3,'A linear animation would also pass the current check');
assert.throws(()=>M.transportYaw(O,[1,0],0));
console.log('Holonomy PASS '+JSON.stringify(summary));
