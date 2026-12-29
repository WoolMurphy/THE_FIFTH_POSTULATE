// Portable integration vectors. Expected values use elementary closed forms
// and rational intercepts, independent of the code under test.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import '../renderer.js';
const R=globalThis.FP.renderer;
const scene={
  curvature:-1, floor:{id:'floor',z:2},ceiling:{id:'ceiling',z:4.5},
  doors:[{id:'gate',a:[15/37,-16/37],b:[15/37,16/37],bottom:2,top:4.5,
    mode:'lift',open:0,interactive:true}],
  mechanisms:[{id:'meter',a:[20/37,-9/37],b:[20/37,9/37],bottom:2,top:4.5,
    interactive:true,material:'brass',data:{channel:5}}],
  lights:[{id:'key',position:[0,.07],z:3.7,color:'#ffcb93',intensity:1.1}]
};
const camera={position:[0,0],eyeHeight:3,yaw:0,pitch:0,fov:Math.PI/2};
const cases=[];
function add(test,expected,{pixel=[4,4],pose={},open=0,curvature=-1}={}) {
  cases.push({test,pixel,camera:{...camera,...pose},open,curvature,expected});
}
const G=Math.LN2,A=Math.log(3),C=[1/3,0],M=[1/2,0];
const panel=(id,position,rise,rho)=>({id,position,z:3+rise,distance:Math.hypot(rise,rho),interactive:true});
const gate=(rho=G,slope=0)=>panel('gate',C,rho*slope,rho);
add('front',gate());
for(const side of [-1,1]) {
  // The entire front wall has Klein x=3/5. A ray from the origin with
  // dy/dx=±2/3 reaches it at y=±2/5. Eye-right is world -y.
  const w=5+Math.sqrt(12);
  const hit=panel('gate',[3/w,side*2/w],0,Math.atanh(Math.sqrt(13)/5));
  add(side>0?'screen-left':'screen-right',hit,{pixel:[4-3*side,4]});
  add(side>0?'positive-yaw':'negative-yaw',hit,{pose:{yaw:side*Math.atan2(2,3)}});
  add(side>0?'screen-up':'screen-down',gate(G,side*2/3),{pixel:[4,4-3*side]});
  add(side>0?'pitch-up':'pitch-down',gate(G,side*2/3),{pose:{pitch:side*Math.atan2(2,3)}});
  add(side>0?'translated-near':'translated-far',gate(G-side*Math.log(1.5)),{pose:{position:[side/5,0]}});
}
add('vertical-up',{id:'ceiling',position:[0,0],z:4.5,distance:1.5,interactive:false},{pose:{pitch:Math.PI/2}});
add('vertical-down',{id:'floor',position:[0,0],z:2,distance:1,interactive:false},{pose:{pitch:-Math.PI/2}});
add('background',null,{pose:{yaw:Math.PI}});
add('lift-half-center',panel('meter',M,0,A),{open:.5});
add('lift-half-upper',gate(G,2/3),{open:.5,pixel:[4,1]});
add('lift-half-lower',panel('meter',M,-2*A/3,A),{open:.5,pixel:[4,7]});
add('lift-open',panel('meter',M,0,A),{open:1});
add('close-again',gate());
add('curvature-weak',gate(2*G),{curvature:-.25});
add('curvature-strong',gate(G/2),{curvature:-4});
const data={scene,viewport:[9,9],options:{quality:'low',near:.003,far:5,resolutionScale:1,mode:'depth'},cases};
const output=new URL('handoff.json',import.meta.url);
if(process.argv.includes('--write')) writeFileSync(output,JSON.stringify(data,null,2)+'\n');
const stored=JSON.parse(readFileSync(output,'utf8'));
// Permit ulp-level libm differences from the computer that wrote the fixture.
function equal(a,b) {
  if(typeof a==='number') return assert(typeof b==='number' && Math.abs(a-b)<1e-14);
  if(a===null || typeof a!=='object') return assert.equal(a,b);
  assert.deepEqual(Object.keys(a),Object.keys(b));
  for (const key in a) equal(a[key],b[key]);
}
equal(data,stored);
let error=0,hits=0;
for (const row of stored.cases) {
  const {camera:c,pixel:[x,y],curvature,open,expected:e,test}=row;
  const s={...scene,curvature,doors:[{...scene.doors[0],open}]};
  const h=R.prepare(s).castRay(c,R.math.ray(c,x,y,9,9),data.options);
  assert.equal(h?.id??null,e?.id??null,test);
  if (!e) continue;
  hits++;
  assert.equal(h.interactive,e.interactive,test);
  if (e.id==='meter') assert.equal(h.data.channel,5,test);
  error=Math.max(error,Math.abs(h.distance-e.distance),Math.abs(h.z-e.z),
    Math.abs(h.position[0]-e.position[0]),Math.abs(h.position[1]-e.position[1]));
}
assert(error<1e-12);
console.log('Handoff PASS',JSON.stringify({vectors:cases.length,hits,error}));
