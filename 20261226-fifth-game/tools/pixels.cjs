// node tools/pixels.cjs [--full] [--quality=medium] [--size=193x109] [--no-images] [--http]
// Runs only through tools/browser.cjs's disposable local headless profile.
// The public game session stays at the title. A separate, detached View uses
// an actual chapter-8 checkpoint produced by the acceptance walk.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {withPage}=require('./browser.cjs');

function parseOptions(argv) {
  const full=argv.includes('--full');
  const result={full,images:true,http:false,width:full?481:193,height:full?271:109,
    quality:full?'high':'medium'};
  for (const arg of argv) {
    if (arg==='--full'||arg==='--sample') continue;
    if (arg==='--single') {result.single=true;continue;}
    if (arg==='--http') result.http=true;
    else if (arg==='--no-images') result.images=false;
    else if (/^--quality=(low|medium|high)$/.test(arg)) result.quality=arg.split('=')[1];
    else if (/^--size=\d+x\d+$/.test(arg)) {
      [result.width,result.height]=arg.slice(7).split('x').map(Number);
    } else throw Error('Unknown option '+arg);
  }
  const {width:w,height:h}=result;
  assert.ok(w>=81 && w<=769 && h>=45 && h<=433 && w%2===1 && h%2===1,
    'Choose odd dimensions in 81..769 × 45..433. The middle pixel must lie on the optical axis.');
  return result;
}

// Serialized as a function, invoked in the isolated test document, and
// deleted at the end of this run. Do not reference Node globals here.
function install(config,checkpoint) {
  const {width:W,height:H,quality,full,images}=config;
  const G=globalThis.FP.game, V=G.View, R=globalThis.FP.renderer;
  const geometry=G.Motion.create(globalThis.FP.geometry);
  const campaign=G.WorldAdapter.create(geometry);
  const periodic=campaign.scene(checkpoint);
  if (periodic.id!=='r7' || periodic.quotient.period!==2) throw Error('Expected the r7 cover');
  const host=document.createElement('div');
  let engine,lastFrame;
  const renderer={version:R.version,prepare:R.prepare,create(canvas,options) {
    engine=R.create(canvas,options);
    return engine;
  }};
  const view=V.create(host,{renderer,backend:'webgl',geometry,adaptive:false,preserveDrawingBuffer:true});
  const requireGL=()=>{
    if (view.source!=='FP.renderer') throw Error('WebGL2 failed: '+view.reason);
  };
  requireGL();
  view.resize(W,H,1);
  const canvas=host.firstElementChild, gl=canvas.getContext('webgl2');
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const driver=gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  const common={settings:{quality,fov:74,brightness:1,reducedMotion:true},
    flashlight:true,focusId:null,time:0,dt:0};
  const step=2*Math.tan(37*Math.PI/180)/H;
  const center=(H>>1)*W+(W>>1);
  const id=(vis,j)=>vis.keys[vis.ids[j]]??null;
  const ink=key=>String(key).startsWith('@ground/');
  const distanceError=(a,b)=>a && b ? Math.abs(a.distance-b.distance) :
    a===b?0:Number.MAX_VALUE;
  function inspect(frame) {
    lastFrame=frame;
    view.render(frame);
    requireGL();
    const stats=engine.getStats();
    if (stats.width!==W || stats.height!==H || canvas.width!==W || canvas.height!==H)
      throw Error('The comparison requires a 1:1 drawing buffer');
    const bottomUp=new Uint8Array(4*W*H), pixels=new Uint8ClampedArray(bottomUp.length);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bottomUp);
    for (let y=0;y<H;y++)
      pixels.set(bottomUp.subarray((H-1-y)*4*W,(H-y)*4*W),y*4*W);
    const vis=engine.readVisibility();
    if (vis.width!==W || vis.height!==H) throw Error('Visibility size mismatch');
    if (gl.getError()!==gl.NO_ERROR) throw Error('WebGL2 readback error');
    const sight=view.sight(frame), cpu=V.traceVisual(frame);
    const gpu=id(vis,center);
    const aim={gpu,depth:vis.depth[center],sight:sight?.id??null,range:sight?.distance??null,
      cpu:cpu?.id??null,rangeError:distanceError(sight,cpu),paint:ink(gpu)};
    return {frame,pixels,vis,aim,stats:{faces:stats.faces,candidates:stats.visibleCandidates,
      lamps:stats.activeLights,shadowUpdates:stats.shadowUpdates,mirror:stats.mirrorCandidates||0}};
  }
  function save(pixels) {
    if (!images) return null;
    const c=document.createElement('canvas');c.width=W;c.height=H;
    c.getContext('2d').putImageData(new ImageData(pixels,W,H),0,0);
    return c.toDataURL('image/png');
  }
  function cameraRay(player,x,y) {
    const cp=Math.cos(player.pitch),sp=Math.sin(player.pitch);
    const cy=Math.cos(player.yaw),sy=Math.sin(player.yaw);
    const f=cp-sp*y;
    return [cy*f+sy*x,sy*f-cy*x,sp+cp*y];
  }
  function interior(vis,j) {
    if (j<W || j>=W*(H-1) || j%W===0 || j%W===W-1) return false;
    const face=id(vis,j), z=vis.depth[j];
    for (let k=-1;k<=1;k++) for (let u=-1;u<=1;u++) {
      const q=j+k*W+u;
      if (id(vis,q)!==face || Math.abs(vis.depth[q]-z)>.015+.05*z) return false;
    }
    return true;
  }
  function reference(sample) {
    const {vis,frame}=sample, {scene,player}=frame;
    const camera={position:player.p,eyeHeight:player.eye+scene.floor,yaw:player.yaw,pitch:player.pitch};
    const options={near:.0002,far:scene.far||12};
    const rows=full?11:7,cols=full?25:11;
    let tests=0,inside=0,bad=0,badInside=0,maxDepth=0,paint=0,
      software=0,badSoftware=0,maxSoftware=0;
    const examples=[];
    for (let t=0;t<rows;t++) {
      const y=Math.round((t+.5)*H/rows-.5);
      const scan=V.scan(frame,W,H,y,true);
      for (let s=0;s<cols;s++) {
        const x=Math.round((s+.5)*W/cols-.5), j=y*W+x;
        const direction=cameraRay(player,(x+.5-W*.5)*step,(H*.5-y-.5)*step);
        const b=engine.castRay(camera,direction,options);
        const cpuId=b?.id??null, gpuId=id(vis,j), eps=b?Math.abs(b.distance-vis.depth[j]):0;
        const inner=interior(vis,j);
        tests++; if (inner) inside++;
        if (cpuId===gpuId) maxDepth=Math.max(maxDepth,eps);
        if (cpuId!==gpuId || eps>.0005) {
          bad++;
          if (inner) badInside++;
          if (examples.length<4) examples.push({x,y,cpuId,gpuId,eps,inner});
        }
        // B sees slightly raised paint. Compare to the ground solver only
        // for actual surfaces and report the number of paint samples.
        if (ink(cpuId)) {paint++;continue;}
        const a=scan[x];
        software++;
        const diff=distanceError(a,b);
        if (a && b) maxSoftware=Math.max(maxSoftware,diff);
        if ((a?.id??null)!==cpuId || diff>1e-7) badSoftware++;
      }
    }
    return {tests,inside,bad,badInside,maxDepth,paint,software,badSoftware,maxSoftware,examples};
  }
  function canonical(key,offset) {
    if (key===null || key==='floor' || key==='ceiling') return key;
    if (ink(key)) return '@paint';
    const match=/^@(-?\d+)\/(.+)$/.exec(String(key));
    return ((match?Number(match[1]):0)+offset)+'/'+(match?match[2]:key);
  }
  function delta(a,b,offset) {
    const N=W*H, histogram=new Uint32Array(256);
    const heat=new Uint8ClampedArray(4*N);
    let total=0,max=0,above16=0,tagChanges=0,depthChanges=0,badInside=0,
      interiorCount=0,bright=0,brightSum=0,brightMax=0,maxDepth=0;
    const examples=[];
    const keys=(sample,shift)=>sample.vis.keys.map(key=>canonical(key??null,shift));
    const ak=keys(a,0),bk=keys(b,offset);
    for (let i=0;i<N;i++) {
      const ai=ak[a.vis.ids[i]],bi=bk[b.vis.ids[i]];
      const dz=Math.abs(a.vis.depth[i]-b.vis.depth[i]);
      const inner=interior(a.vis,i) && interior(b.vis,i);
      if (inner) interiorCount++;
      if (ai!==bi) tagChanges++;
      if (dz>.0005) depthChanges++;
      if (inner && (dz>.0005 || ai!==bi)) badInside++;
      if (ai===bi) maxDepth=Math.max(maxDepth,dz);
      let d=0,peak=0;
      for (let j=0;j<3;j++) {
        const u=a.pixels[4*i+j], v=b.pixels[4*i+j], diff=Math.abs(u-v);
        d=Math.max(d,diff);total+=diff;peak=Math.max(peak,u,v);
      }
      if (peak>=205) {bright++;brightSum+=d;brightMax=Math.max(brightMax,d);}
      if (d>16) above16++;
      histogram[d]++;
      max=Math.max(max,d);
      if ((d>40 || ai!==bi || dz>.0005) && examples.length<5)
        examples.push({x:i%W,y:Math.floor(i/W),d,ai,bi,dz,inner});
      heat[i*4]=Math.min(255,d*8);heat[i*4+1]=dz>.0005?255:0;
      heat[i*4+2]=ai!==bi?255:0;heat[i*4+3]=255;
    }
    let p99=0,n=histogram[0];
    while (n<.99*N && p99<255) n+=histogram[++p99];
    return {heat,metrics:{pixels:N,tagChanges,depthChanges,interiorCount,badInside,
      maxDepth,mae:total/(N*3),p99,max,above16,bright,brightMean:bright?brightSum/bright:0,
      brightMax,examples}};
  }
  function witness() {
    const scene={id:'metric-test',revision:1,floor:0,ceiling:1.55,lights:[],entities:[],
      walls:[{id:'sheet',a:{x:15/37,y:-16/37},b:{x:15/37,y:16/37}}]};
    const frame={...common,scene,player:{p:{x:0,y:0},yaw:0,pitch:0,eye:.62}};
    const sample=inspect(frame);
    let checked=0,maxDepth=0,maxArc=0;
    for (let i=0;i<W;i++) {
      const x=(i+.5-W*.5)*step, j=(H>>1)*W+i;
      if (Math.abs(x)>1) continue;
      const h=Math.hypot(1,x);
      // The Klein support is X=3/5. Arc coordinate has origin at the lower
      // endpoint, ln 3 units from the perpendicular foot.
      const truth=Math.atanh(.6*h),u=Math.log(3)-Math.asinh(x/Math.sqrt(25/9-h*h));
      if (id(sample.vis,j)!=='sheet') throw Error('A metric witness ray missed at '+i);
      maxDepth=Math.max(maxDepth,Math.abs(sample.vis.depth[j]-truth));
      maxArc=Math.max(maxArc,Math.abs(sample.vis.along[j]-u));checked++;
    }
    return {aim:sample.aim,checked,maxDepth,maxArc};
  }
  function seam(sign,offset,yaw,pitch) {
    const p=globalThis.FP.world.survey.fermi(sign,offset);
    const player={...campaign.spawn(checkpoint),p,yaw,pitch,heading:0,vx:0,vy:0};
    const before=inspect({...common,scene:periodic,player});
    const cpuBefore=reference(before);
    const moved=G.Charts.shiftPlayer(player,-sign*periodic.quotient.period);
    const after=inspect({...common,scene:periodic,player:moved});
    const cpuAfter=reference(after);
    const {heat,metrics}=delta(before,after,sign);
    return {aim:[before.aim,after.aim],stats:[before.stats,after.stats],
      reference:[cpuBefore,cpuAfter],metrics,images:{
        before:save(before.pixels),after:save(after.pixels),difference:save(heat)}};
  }
  function apparatus() {
    const s=campaign.start(), scene=campaign.scene(s), player=campaign.spawn(s);
    const snap=inspect({...common,scene,player});
    return {aim:snap.aim,body:V.trace(snap.frame)?.id,stats:snap.stats,reference:reference(snap),
      images:{entry:save(snap.pixels)}};
  }
  async function lose() {
    const ext=gl.getExtension('WEBGL_lose_context');
    if (!ext) throw Error('WEBGL_lose_context unavailable. Real loss test did not run.');
    const prior=view.sight(lastFrame);
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('No webglcontextlost event')),3500);
      canvas.addEventListener('webglcontextlost',()=>{clearTimeout(timer);resolve();},{once:true});
      ext.loseContext();
    });
    const lost=gl.isContextLost();
    view.render(lastFrame);
    const next=host.firstElementChild;
    if (next===canvas || host.children.length!==1 || view.source!=='canvas')
      throw Error('Lost context was not replaced on its first subsequent render');
    const after=view.sight(lastFrame);
    const pixels=next.getContext('2d').getImageData(0,0,next.width,next.height).data;
    let lo=255,hi=0,opaque=0;
    for (let i=0;i<pixels.length;i+=4) {
      lo=Math.min(lo,pixels[i+1]);hi=Math.max(hi,pixels[i+1]);
      if (pixels[i+3]===255) opaque++;
    }
    return {lost,reason:view.reason,width:next.width,height:next.height,
      opaque,contrast:hi-lo,oldId:prior?.id??null,newId:after?.id??null,
      distanceError:distanceError(prior,after),
      images:{recovered:images?next.toDataURL('image/png'):null}};
  }
  globalThis.__fpPixelProbe={witness,seam,apparatus,lose,destroy:()=>view.destroy()};
  return {webgl:gl.getParameter(gl.VERSION),driver,renderer:R.version,world:periodic.id};
}

function record(label,result,reports) {
  const {images,...report}=result;
  reports[label||'fallback']=report;
  if (images) for (const [key,png] of Object.entries(images)) {
    if (!png) continue;
    const name='pixels-'+(label?label+'-':'')+key+'.png';
    assert.match(name,/^pixels-[a-z0-9-]+\.png$/);
    assert.match(png,/^data:image\/png;base64,/);
    const target=path.join(__dirname,'..','review');
    fs.mkdirSync(target,{recursive:true});
    fs.writeFileSync(path.join(target,name),Buffer.from(png.split(',')[1],'base64'));
  }
  console.log(label||'fallback',JSON.stringify(report));
}
function checkAim(a) {
  assert.equal(a.sight,a.cpu,'Sight and physical surface disagree');
  assert.ok(Number.isFinite(a.rangeError) && a.rangeError<1e-7,'Invalid sight range');
  if (!a.paint && a.sight!==null) {
    assert.equal(a.gpu,a.sight,'Optical axis does not match the central pixel');
    assert.ok(Math.abs(a.depth-a.range)<.0005,'Centre depth differs by >0.0005');
  }
}
function checkReference(r) {
  assert.ok(r.inside>0 && r.software>0);
  assert.equal(r.badSoftware,0,'CPU surface references disagree');
  assert.equal(r.badInside,0,'GPU mismatch in a continuous interior sample');
  assert.ok(r.bad<=Math.ceil(r.tests*.01),'Too many contour mismatches');
}
async function runPixels(page,options,checkpoint) {
  const {js,log}=page;
  const result=await js('('+install.toString()+')('+JSON.stringify(options)+','+
    JSON.stringify(checkpoint)+')');
  console.log('browser',page.version,JSON.stringify(result),JSON.stringify(options));
  const failures=[],observations={};
  function verify(fn) {
    try {fn();} catch (error) {failures.push(error.message);}
  }
  try {
    const wall=await js('__fpPixelProbe.witness()');
    record('wall',wall,observations);
    verify(()=>{
      checkAim(wall.aim);
      assert.equal(wall.aim.sight,'sheet');
      assert.ok(Math.abs(wall.aim.range-Math.log(2))<1e-10);
      assert.ok(wall.checked>0 && Number.isFinite(wall.maxDepth) && Number.isFinite(wall.maxArc));
      assert.ok(wall.maxDepth<.00003 && wall.maxArc<.00008,'Metric wall inaccurate');
    });
    if (options.full) {
      const apparatus=await js('__fpPixelProbe.apparatus()');
      record('r0',apparatus,observations);
      verify(()=>{checkAim(apparatus.aim);checkReference(apparatus.reference);});
    }
    const pairs=[['r7',1,.21,0,-.075]];
    if (options.full) pairs.push(['reverse',-1,-.32,-3.1,.13],['tape',1,.17,-1.5,-.6]);
    for (const [name,...pose] of pairs) {
      const pair=await js('__fpPixelProbe.seam(...'+JSON.stringify(pose)+')');
      record(name,pair,observations);
      verify(()=>{
        for (const a of pair.aim) checkAim(a);
        for (const r of pair.reference) checkReference(r);
        assert.equal(pair.stats[0].lamps,pair.stats[1].lamps);
        const m=pair.metrics;
        assert.equal(m.badInside,0,'A periodic interior changed depth or object');
        assert.ok(m.tagChanges<=m.pixels*.003 && m.depthChanges<=m.pixels*.003,'Periodic visibility drift');
        assert.ok(m.mae<2 && m.p99<=16 && m.above16<=m.pixels*.01,'Periodic colour discontinuity');
      });
    }
    const recovered=await js('__fpPixelProbe.lose()');
    record('',recovered,observations);
    verify(()=>{
      assert.equal(recovered.lost,true);
      assert.equal(recovered.opaque,recovered.width*recovered.height);
      assert.ok(recovered.contrast>20,'Flat recovered frame');
      assert.equal(recovered.oldId,recovered.newId);
      assert.ok(recovered.distanceError<1e-7);
    });
    if(log.length) failures.push(log.join('\n'));
    const folder=path.join(__dirname,'..','review');
    fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,options.full?'pixels-full.json':'pixels-sample.json'),
      JSON.stringify({browser:page.version,entry:page.entry,sha256:page.sha256,options,hardware:result,observations,failures},null,2)+'\n');
    if(failures.length) throw Error(failures.join('\n'));
    console.log('PASS: WebGL2 visibility, periodic presentation, physical range and Canvas fallback');
  } finally {
    await js('globalThis.__fpPixelProbe?.destroy();delete globalThis.__fpPixelProbe');
  }
}

async function main(options) {
  const {walk}=require('../tests/journey.cjs');
  const checkpoint=walk().saves[7].world;
  await withPage(page=>runPixels(page,options,checkpoint),{width:800,height:500,file:!options.http,entry:options.single?'play.html':'index.html'});
}
module.exports={parseOptions,runPixels,main};
if (require.main===module) main(parseOptions(process.argv.slice(2))).catch(error=>{
  console.error(error);process.exitCode=1;
});
