import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
import {examples} from '../tools/examples.mjs';
import '../renderer.js';

const R=globalThis.FP.renderer, M=R.math;
const summary={heights:0,farHits:0,largestCoordinateError:0,maxNormalError:0,maxUError:0,localLinks:0,scripts:0};
const blank={floor:false,ceiling:false},u=[1,0,0];
const a=[.2,-.15],b=[.2,.15],vertices=[a,b,[.6,.15],[.6,-.15]];
const cam={eyeHeight:1.5};
for (const h of [.5,1,1.5,2,2.5,3,3.5]) {
  const v={a,b,bottom:.1,height:h};
  const expected=h>=1.4;
  const samples=[{doors:[{...v,id:'gate',material:undefined}]},{walls:[v]},{objects:[v]},
    {rooms:[{vertices,...blank,edges:[{height:h,bottom:.1},false,null,false]}]}];
  for (const scene of samples) {
    const hit=R.prepare({...blank,...scene}).castRay(cam,u);
    assert.equal(!!hit,expected);summary.heights++;
  }
  assert.equal(!!M.hitWall(cam,u,v),expected);summary.heights++;
}
assert.equal(M.hitWall({eyeHeight:3.1},u,{a,b}).z,3.1);
assert.equal(R.prepare({...blank,objects:[{vertices,sides:[null,false,false,null],caps:false,
  top:2}]}).castRay(cam,u),null);
assert.throws(()=>R.prepare({doors:[{a,b,open:1,annulus:{inner:1,outer:1}}]}),/inner/);
const inactive=R.prepare({...blank,doors:[{a,b,open:1}]});
assert.equal(inactive.faceCount,0);
// Only one coordinate is non-zero. On that diameter, arclength reduces to
// addition of rapidities, independent of the renderer's complex translation.
for(const sign of [-1,1]) for(const axis of [0,1]) for(const eps of [1e-5,1e-7,1e-9,1e-11,1e-13]) {
  const x=1-eps,t=Math.atanh(x);
  const start=[0,0],goal=[0,0],d=[0,0,0];d[axis]=sign;
  start[axis]=-sign*x;goal[axis]=sign*x;
  const camera={position:start,eyeHeight:1};
  const scene={...blank,curvature:-25,cylinders:[{position:goal,radius:.05,top:2}]};
  const hit=R.prepare(scene).castRay(camera,d,{far:30});
  const s=(4*t-.25)/5;
  const end=sign*Math.tanh(t-.125);
  assert(hit?.positionInDisc && Number.isFinite(hit.u));
  assert(Math.abs(hit.distance-s)<4e-6,'Extreme disc arclength');
  const heading=Math.atan2(-d[1],-d[0]);
  const U=(heading+Math.PI*2)%(2*Math.PI)*Math.sinh(.25)/5;
  const p=M.rayPoint(camera,d,s,-25);
  const step=M.moveCamera({...camera,yaw:0},d[0]*s,-d[1]*s,-25);
  assert(Math.abs(step.position[axis]-end)<7e-15 && Math.abs(step.yaw)<1e-14);
  const error=Math.max(Math.abs(hit.position[axis]-end),Math.abs(p.position[axis]-end));
  summary.largestCoordinateError=Math.max(summary.largestCoordinateError,error);
  summary.maxNormalError=Math.max(summary.maxNormalError,Math.abs(hit.normal[axis]+sign));
  summary.maxUError=Math.max(summary.maxUError,Math.abs(hit.u-U));
  assert(p.positionInDisc && error<7e-15 && Math.abs(hit.normal[axis]+sign)<1e-13 && Math.abs(hit.u-U)<1e-11);
  summary.farHits++;
}
const limiting={position:[.5,0],eyeHeight:1};
const nearIdeal=R.prepare({curvature:-25,floor:0,ceiling:false}).castRay(limiting,[8,0,-1]);
assert.equal(nearIdeal.positionInDisc,false);
assert.equal(M.rayPoint(limiting,[8,0,-1],nearIdeal.distance,-25).positionInDisc,false);
assert(Math.abs(nearIdeal.distance-Math.sqrt(65))<1e-12);
// Confirm all local hand-off links exist and classic scripts can be parsed.
// --examples runs the same source snippets against a real WebGL2 canvas.
const root=fileURLToPath(new URL('../',import.meta.url));
const read=f=>readFileSync(resolve(root,f),'utf8');
for(const f of ['README.md',...readdirSync(resolve(root,'docs')).filter(n=>n.endsWith('.md')).map(n=>'docs/'+n)]) {
  for(const m of read(f).matchAll(/\]\(((?![a-z]+:)[^)\s]+)\)/ig)) {
    const url=m[1].split(/[?#]/)[0];if(!url) continue;
    assert(existsSync(resolve(root,dirname(f),decodeURI(url))),f+' → '+url);
    summary.localLinks++;
  }
}
for(const dir of ['demo','tests','src','.']) for(const name of readdirSync(resolve(root,dir))) {
  const f=dir+'/'+name;
  if (name.endsWith('.js')) {
    new Script(read(f),{filename:f});
    summary.scripts++;
  }
  if (name.endsWith('.html')) {
    for(const m of read(f).matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (m[1].startsWith('data:') || m[1].startsWith('#')) continue;
      const url=m[1].split(/[?#]/)[0];if(!url)continue;
      assert(existsSync(resolve(root,dir,url)),f+' → '+url);summary.localLinks++;
    }
  }
}
assert(examples().js.includes('report.snippets'));
console.log('Contracts PASS',JSON.stringify(summary));
