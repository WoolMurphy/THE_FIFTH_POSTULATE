'use strict';
// Optional WebGL checks, deliberately separate from the normal launch path.
// No extensions are required by the renderer for a normal first-person frame.
const nextTask=(ms=1)=>new Promise(resolve=>setTimeout(resolve,ms));

async function validateLifecycle(R,app,g,check,glOk) {
  const lose=g.getExtension('WEBGL_lose_context');
  if (!lose) return {skipped:'WEBGL_lose_context unavailable'};
  const scene=R.createTestScene();
  const once=event=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Timeout waiting for '+event)),9000);
    app.canvas.addEventListener(event,e=>{clearTimeout(timer);resolve(e);},{once:true});
  });
  app.setScene(scene).setOptions({quality:'medium',mode:'lit',timing:true,near:.003,far:10,
    curvature:null,shadows:true,resolutionScale:1,flashlight:false}).resize(161,99);
  app.render(scene.camera,{time:.33});
  const before=app.readVisibility();
  const i=before.ids.length>>1;
  check(before.keys[before.ids[i]]==='gate','Lifecycle initial gate');
  const lost=once('webglcontextlost');
  lose.loseContext();
  const event=await lost;
  check(app.lost && event.defaultPrevented && g.isContextLost(),'Renderer did not prepare to restore');
  const frozen=app.render({time:.34});
  check(frozen.lost,'Lost renderer must not submit a frame');
  let noRead=false;
  try {app.readVisibility();} catch {noRead=true;}
  check(noRead,'readVisibility should fail while lost');
  // Simulate input and an application update while the GPU is unavailable.
  app.setLight('bench',{intensity:.92}).setDoor('gate',1).setValue('gate',.58);
  const peek=app.pick()?.id;
  check(peek!=='gate','CPU gate was stale during context loss');
  // The event dispatch must have completed before restoreContext().
  await nextTask(16);
  const restored=once('webglcontextrestored');
  lose.restoreContext();
  await restored;
  check(!app.lost && !g.isContextLost(),'Context remained lost');
  const s=app.render({time:.36});
  check(s.rasterized && s.shadowUpdates===1,'First frame after restore must rebuild visibility and shadows');
  const after=app.readVisibility();
  check((after.keys[after.ids[i]] ?? undefined)===peek,'Restoration lost door update');
  app.setDoor('gate',0);
  app.render({time:.39});
  const closed=app.readVisibility();
  let idErrors=0,depthError=0;
  for (let j=0;j<closed.ids.length;j++) {
    idErrors+=Number(before.keys[before.ids[j]]!==closed.keys[closed.ids[j]]);
    depthError=Math.max(depthError,Math.abs(before.depth[j]-closed.depth[j]));
  }
  check(idErrors===0 && depthError<2e-5,'Restored geometry differs');
  glOk('Context restoration');
  app.setOptions({timing:false});
  return {contextRestored:true,updatedWhileLost:true,restoredCenter:closed.keys[closed.ids[i]],
    openCenter:peek ?? null,rays:closed.ids.length,idErrors,depthError};
}

// --profile is not a sustained stress test. The default run is 3 small frames.
// A profile uses real GPU queries where supported. Wall times include one
// synchronization read per group and driver back-pressure, never labeled GPU.
async function profileCases(R,app,g,check,glOk,params) {
  const preset=params.get('profile');
  const smoke=preset==='smoke' || preset==='1';
  const integer=(key,fallback,min,max)=>{
    const v=Number(params.get(key) ?? fallback);
    if (!Number.isInteger(v) || v<min || v>max) throw Error('Invalid '+key);
    return v;
  };
  const samples=integer('samples',smoke?3:24,1,80);
  const warm=integer('warm',smoke?2:7,1,16);
  const group=integer('group',smoke?3:4,1,12);
  const w=integer('w',smoke?320:960,48,2560),h=integer('h',smoke?180:540,48,1600);
  const timer=g.getExtension('EXT_disjoint_timer_query_webgl2');
  const timerBits=timer?g.getQuery(timer.TIME_ELAPSED_EXT,timer.QUERY_COUNTER_BITS_EXT):0;
  const ext=timerBits>0?timer:null;
  const syncPixel=new Uint8Array(4);
  const fence=()=>g.readPixels(w>>1,h>>1,1,1,g.RGBA,g.UNSIGNED_BYTE,syncPixel);
  const studies={
    smoke:[['pentagon','medium','walk']],
    matrix:[['atrium','low','walk'],['atrium','medium','walk'],['atrium','high','walk'],
      ['library','medium','walk'],['library','high','walk'],['well','high','walk'],
      ['laboratory','high','walk'],['optics','high','walk'],['pentagon','high','walk'],['parallel','high','walk']],
    cost:[['atrium','high','static'],['atrium','high','turn'],['atrium','high','walk'],
      ['atrium','high','door',{cacheDoors:false}],['atrium','high','door'],
      ['atrium','high','walk',{reflection:0}],
      ['atrium','high','walk',{volumeSamples:0}],['atrium','high','walk',{volumeSamples:0,reflection:0}],
      ['atrium','high','walk',{resolutionScale:2}]],
    budget:[['atrium','medium','walk'],['atrium','high','walk'],['library','high','walk'],
      ['well','medium','walk'],['well','high','walk']]
  };
  const cases=studies[smoke?'smoke':preset];
  if (!cases) throw Error('profile must be smoke, matrix, cost or budget');
  const round=n=>Math.round(n*1e4)/1e4;
  function describe(values) {
    const sorted=values.slice().sort((a,b)=>a-b);
    if (!sorted.length) return null;
    const quantile=p=>sorted[Math.max(0,Math.ceil(p*sorted.length)-1)];
    return {n:sorted.length,median:round(.5*(quantile(.5)+sorted[Math.floor(sorted.length/2)])),
      p95:round(quantile(.95)),mean:round(values.reduce((s,n)=>s+n,0)/values.length)};
  }
  const raw=[],summary=[];
  const meta={userAgent:navigator.userAgent,canvas:[w,h],timerBits,group,samples,warm,
    attributes:g.getContextAttributes(),source:R.version,clock:'performance.now (ms), GPU query (ns to ms)'};
  for (const [scene,quality,motion,patch={}] of cases) {
    const study=FPScenes[scene](-1);
    const low=quality==='low'?{aperture:0,bloom:0}:{};
    app.setScene(study.scene).resize(w,h);
    app.setOptions({mode:'lit',timing:false,curvature:null,near:.003,far:10,resolutionScale:1,
      flashlight:false,shadows:true,unbounded:false,cacheDoors:true,grain:.008,vignette:.26,anisotropy:.24,
      reflectionZ:null,quality,...study.options,...low,...patch});
    const move=i=>{
      const x=(i+1)*2*Math.PI/samples;
      let cam={...study.camera};
      if (motion==='walk') cam=R.math.moveCamera(cam,.036*Math.sin(2*x),.061*Math.cos(x),-1);
      if (motion==='turn' || motion==='walk') cam.yaw+=.118*Math.sin(x+.1);
      if (motion==='door') app.setDoor('gate',.1+.8*((i+samples)%samples)/samples);
      return cam;
    };
    const render=(cam,i)=>app.render(cam,{time:2+i/60});
    for (let i=-warm;i<0;i++) render(move(i),i);
    fence();glOk('Warmup');
    const stat=[],gpuMs=[],cpuMs=[],batchMs=[];
    let disjoint=0;
    for (let start=0;start<samples;start+=group) {
      const queries=[];
      if (ext) g.getParameter(ext.GPU_DISJOINT_EXT);
      const t=performance.now();
      for (let i=start;i<Math.min(samples,start+group);i++) {
        const cam=move(i);
        if (ext) {
          const q=g.createQuery();
          queries.push(q);g.beginQuery(ext.TIME_ELAPSED_EXT,q);
        }
        const frame=render(cam,i);
        if (ext) g.endQuery(ext.TIME_ELAPSED_EXT);
        cpuMs.push(frame.cpuMs);
        stat.push(frame);
      }
      fence();
      batchMs.push((performance.now()-t)/Math.min(group,samples-start));
      glOk('Timed group');
      if (ext) {
        // WebGL never exposes a query result within its submission task.
        const end=performance.now()+5000;
        do {
          await nextTask();
          if (performance.now()>end) throw Error('Timeout waiting for GPU query');
        } while (!g.getQueryParameter(queries.at(-1),g.QUERY_RESULT_AVAILABLE));
        if (g.getParameter(ext.GPU_DISJOINT_EXT)) disjoint+=queries.length;
        else for (const q of queries) gpuMs.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);
        for (const q of queries) g.deleteQuery(q);
      } else await nextTask();
    }
    glOk('Benchmark readback');
    const frame=stat[0];
    check(frame.width>0 && gpuMs.every(n=>Number.isFinite(n) && n>=0),'Invalid sample');
    const id=scene+'-'+quality+'-'+motion+(Object.keys(patch).length?'-'+JSON.stringify(patch):'');
    const mean=k=>round(stat.reduce((s,f)=>s+Number(f[k]),0)/stat.length);
    summary.push({id,pixels:[frame.width,frame.height],faces:frame.faces,candidates:mean('visibleCandidates'),
      proxy:mean('proxyCoverage'),rectangle:mean('rectangleCoverage'),raster:mean('rasterized'),
      updates:mean('shadowUpdates'),mirror:mean('mirrorCandidates'),lights:mean('activeLights'),
      primaryCoverage:mean('primaryCoverage'),mirrorCoverage:mean('mirrorCoverage'),shadowCoverage:mean('shadowCoverage'),
      shadowRebuilds:mean('shadowRebuilds'),shadowCacheBytes:frame.shadowCacheBytes,
      air:mean('volumeLights'),cpuMs:describe(cpuMs),gpuMs:describe(gpuMs),groupMeanMs:describe(batchMs),disjoint});
    raw.push({id,cpuMs:cpuMs.map(round),gpuMs:gpuMs.map(round),groupMeanMs:batchMs.map(round)});
  }
  return {meta,summary,raw};
}
