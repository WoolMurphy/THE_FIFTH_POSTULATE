// Independent construction in the upper half-plane. The test line is x=0.
// Its intersections with other geodesics are Euclidean circle/axis problems.
// Neither the production Fermi frame nor its Klein half-planes are reused.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import '../renderer.js';
const R=FP.renderer,M=R.math,pi=Math.PI;
const report={cases:0,hits:0,through:0,coincident:0,critical:0,near:0,reverse:0,fieldChecks:0,
  stations:0,maxDistance:0,maxAlong:0,maxFoot:0,maxGap:0,maxAngle:0,maxNear:0};
const div=([x,y],[u,v])=>[(x*u+y*v)/(u*u+v*v),(y*u-x*v)/(u*u+v*v)];
const angle=z=>Math.atan2(z[1],z[0]);
const rotate=([x,y],s)=>[Math.cos(s)*x-Math.sin(s)*y,Math.sin(s)*x+Math.cos(s)*y];
const diff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
function chart([cx,cy,spin,parity]) {
  return (x,y,yaw=0)=>{
    const q=div([x,y-1],[x,y+1]);
    const [u,v]=rotate([q[0],q[1]*parity],spin);
    const den=[1+cx*u+cy*v,cx*v-cy*u];
    const p=div([cx+u,cy+v],den);
    const dir=parity*(yaw+pi/2-2*Math.atan2(y+1,x))+spin-2*angle(den);
    return {p,dir};
  };
}
function check(label,error,tol) {
  report[label]=Math.max(report[label],error);
  assert(error<tol,label+' '+error);
}
for(const C of [[0,0,0,1],[.26,-.48,1.38,1],[-.46,.49,-.89,-1],[.72,.26,.67,1]]) {
  const map=chart(C);
  for(const K of [-.25,-1,-2.25]) for (const directed of [-1,1]) {
    const k=Math.sqrt(-K),h0=1.23;
    const line={a:map(0,h0).p,b:map(0,h0*Math.exp(.74*directed)).p,
      bottom:.13,top:2.76,uOffset:.028,id:'track'};
    const scene=R.prepare({curvature:K,lines:[line],floor:false,ceiling:false});
    for(const y of [.78,1.48]) {
      for (const phi of [pi/2,-pi/2,0,.7]) {
        const c=map(0,y,phi),v=M.lineProbe(c.p,c.dir,line,K);
        if(Math.abs(phi)===pi/2) {
          assert.equal(v.relation,'coincident');assert.equal(v.signedDistance,null);report.coincident++;
        } else {
          assert.equal(v.relation,'through');assert.equal(v.signedDistance,0);report.through++;
        }
      }
      for(const ratio of [-2.3,-.51,.27,1.36]) {
        const x=ratio*y,normal=Math.atan2(x*Math.sign(x),-y*Math.sign(x));
        const P=Math.atan2(y,Math.abs(x)),root=Math.hypot(x,y);
        const near=2**-23;
        for(const delta of [0,.24*P,-.69*P,P,-P,pi+P,pi-P,pi,pi+.41*P,pi/2,-1.3*P,
          P-near,P+near,-P+near,-P-near,pi+P-near,pi+P+near]) {
          const phi=normal+delta,u=Math.cos(phi),v=Math.sin(phi);
          const c=map(x,y,phi),z=M.lineProbe(c.p,c.dir,line,K);
          report.cases++;
          check('maxFoot',Math.abs(z.footU-directed*Math.log(root/h0)/k),1e-11);
          check('maxFoot',Math.abs(z.footDistance-Math.asinh(Math.abs(ratio))/k),1e-11);
          check('maxAngle',Math.abs(z.parallelAngle-P),1e-12);
          check('maxAngle',diff(z.normalYaw,map(x,y,normal).dir),1e-12);
          check('maxAngle',diff(z.angle,C[3]*delta),1e-12);
          const cam={position:c.p,eyeHeight:1.48},dir=[Math.cos(c.dir),Math.sin(c.dir),0];
          const hit=scene.castRay(cam,dir,{near:0,far:60});
          const difficult=Math.abs(Math.abs(Math.cos(delta))-Math.cos(P))<1e-6;
          // Circle centre H=x+y*v/u and radius r=y/|u|. Multiplying
          // |H|/r through avoids dividing by an almost vertical direction.
          const ratioHR=Math.abs(x*u+y*v)/y;
          if (Math.abs(ratioHR-1)<1e-13) {
            assert.equal(z.relation,'limiting');assert.equal(hit,null);
            assert.equal(z.signedDistance,null);report.critical++;continue;
          }
          if(difficult) report.near++;
          if(ratioHR>1) {
            assert.equal(z.relation,'ultraparallel');assert.equal(z.signedDistance,null);
            assert.equal(hit,null);check('maxGap',Math.abs(z.clearance-Math.acosh(ratioHR)/k),1e-10);continue;
          }
          assert.equal(z.relation,'crossing');
          const H=Math.sqrt(y*y-x*x-2*x*y*v/u);
          const distance=2*Math.asinh(Math.hypot(x,H-y)/(2*Math.sqrt(H*y)))/k;
          const signed=x*u<0?distance:-distance;
          const tol=difficult?2e-6:1e-10;
          check(difficult?'maxNear':'maxDistance',Math.abs(z.signedDistance-signed),tol);
          if (signed<0) {report.reverse++;assert.equal(hit,null);continue;}
          assert.equal(hit?.id,'track');assert.equal(hit.kind,'line');report.hits++;
          check(difficult?'maxNear':'maxDistance',Math.abs(hit.distance-distance),tol);
          check(difficult?'maxNear':'maxAlong',Math.abs(hit.u-(directed*Math.log(H/h0)/k+.028)),tol);
          assert(hit.normal.every(Number.isFinite));
          if (!difficult) {
            assert.equal(scene.castRay(cam,dir,{near:0,far:distance*.99}),null);
            assert.equal(scene.castRay(cam,dir,{near:distance*1.01,far:60}),null);
            report.fieldChecks+=2;
          }
        }
      }
    }
  }
}
const get=name=>readFileSync(new URL('../demo/'+name+'.js',import.meta.url),'utf8');
const scenes=runInNewContext(get('laboratory')+'\n'+get('scene')+'\n;FPScenes',{FP});
for (const K of [-.25,-.5,-1,-1.5,-2.25]) {
  const station=scenes.parallel(K),instrument=station.instrument;
  const k=Math.sqrt(-K),P=2*Math.atan(Math.exp(-k*1.05));
  assert(Math.abs(P-instrument.Pi)<1e-12);
  for (const [i,a] of instrument.stops.entries()) {
    const shot=instrument.shot(a);
    assert.equal(shot.state,['命中长墙','命中长墙','交点超量程','极限平行','超平行','超平行','命中长墙'][i]);
    const c=Math.cos(a),s=Math.tanh(1.05*k);
    if(a<P-1e-11) {
      const z=Math.atanh(s/c)/k;
      assert(Math.abs(z-shot.probe.signedDistance)<1e-8);
      assert.equal(!!shot.hit,z<4);
    }
    R.prepare(shot.scene);report.stations++;
  }
}
console.log('Infinite line PASS',JSON.stringify(report));
