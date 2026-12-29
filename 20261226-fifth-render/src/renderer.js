const MODES=Object.freeze({lit:0,wireframe:1,normal:2,depth:3,uv:4,shadow:5,scatter:9,poincare:6,klein:7,model:8});
const isSurveyMode=mode=>mode===6 || mode===7 || mode===8;
const PRESETS=Object.freeze({
  low:Object.freeze({maxPixels:480000,maxLights:6,shadowLights:1,shadowSize:256,pcf:false,volumeSamples:0,
    bloom:0,detail:0,aa:.68,haze:false,aperture:0,contact:0,reflection:0,reflectionScale:.33}),
  medium:Object.freeze({maxPixels:1048576,maxLights:10,shadowLights:3,shadowSize:512,pcf:true,volumeSamples:0,
    bloom:.24,detail:1,aa:.92,haze:true,aperture:.0024,contact:.61,reflection:0,reflectionScale:.4}),
  high:Object.freeze({maxPixels:2488320,maxLights:16,shadowLights:5,shadowSize:768,pcf:true,volumeSamples:8,
    bloom:.28,detail:1,aa:1,haze:true,aperture:.003,contact:.82,reflection:.82,reflectionScale:.5})
});
const DEFAULTS=Object.freeze({
  quality:'medium',mode:'lit',modelMix:0,near:.003,far:10,
  curvature:null,resolutionScale:1,ambient:.47,occlusion:.8,fogColor:'#405252',
  fogDensity:.094,anisotropy:.24,exposure:1.13,vignette:.26,grain:.008,
  flashlight:false,torchColor:'#ffe2b6',torchAngle:.392,torchPower:5.8,
  shadows:true,cacheDoors:true,focus:2.4,blurLimit:5.5,timing:false,unbounded:false
});
function optionsOf(old,next={}) {
  const {scene,camera,canvas,time,...fields}=next;
  const quality=fields.quality ?? old.quality;
  if (!Object.hasOwn(PRESETS,quality)) throw new RangeError('quality must be low, medium or high');
  const preset=fields.quality!=null || old===DEFAULTS?PRESETS[quality]:null;
  const opts={...old,...preset,...fields};
  if (!Object.hasOwn(MODES,opts.mode)) throw new RangeError('Unknown view '+opts.mode);
  if (opts.curvature!=null) getKappa(opts.curvature);
  positive(opts.near,'near');
  if (finite(opts.far,'far')<=opts.near) throw new RangeError('far must be greater than near');
  positive(opts.focus,'focus');
  positive(opts.resolutionScale,'resolutionScale');
  positive(opts.maxPixels,'maxPixels');
  for (const key of ['ambient','fogDensity','exposure','vignette','grain','bloom','aperture',
      'blurLimit','aa','occlusion','torchPower','modelMix']) {
    opts[key]=Math.max(0,finite(opts[key],key));
  }
  if (positive(opts.torchAngle,'torchAngle')>=HALF_PI) throw new RangeError('torchAngle must be below π/2');
  opts.maxLights=clamp(Math.floor(finite(opts.maxLights)),0,16);
  opts.shadowLights=clamp(Math.floor(finite(opts.shadowLights)),0,8);
  opts.shadowSize=clamp(Math.floor(finite(opts.shadowSize)),32,2048);
  opts.volumeSamples=clamp(Math.floor(finite(opts.volumeSamples)),0,16);
  opts.anisotropy=clamp(finite(opts.anisotropy),-.85,.85);
  opts.aa=clamp(opts.aa,0,1);
  opts.vignette=clamp(opts.vignette,0,1);
  opts.occlusion=clamp(opts.occlusion,0,1);
  opts.reflection=clamp(finite(opts.reflection),0,1);
  if (opts.reflectionZ!=null) finite(opts.reflectionZ,'reflectionZ');
  opts.reflectionScale=clamp(finite(opts.reflectionScale),.125,1);
  opts.contact=clamp(finite(opts.contact),0,1);
  srgb(opts.fogColor);srgb(opts.torchColor);
  return opts;
}
function chooseLights(scene,camera,settings) {
  const list=[];
  if (settings.maxLights===0) return list;
  for (const [order,l] of scene.lights.entries()) {
    if (!l.active || l.intensity<=0) continue;
    const c=camera.position,center=viewPoint(c,l.position);
    const h=center.r/scene.k,dz=l.z-camera.eyeHeight,dist=Math.hypot(h,dz);
    if (dist>=settings.far+l.range) continue;
    const phase=wrapAngle(l.shadowYaw+2*Math.atan2(det2(c,l.position),1-dot2(c,l.position)));
    const angle=Math.atan2(center.p[1],center.p[0]);
    const scale=1/Math.max(dist,1e-10);
    const dir=[Math.cos(angle)*h*scale,Math.sin(angle)*h*scale,dz*scale];
    const strength=l.intensity/(.15+dist*dist)*(center.r>1e-5?center.r/Math.sinh(center.r):1);
    list.push({source:l,center,phase,dir,dist,slot:-1,strength,order});
  }
  if (list.length>settings.maxLights) {
    list.sort((a,b)=>b.strength-a.strength);
    list.length=settings.maxLights;
    list.sort((a,b)=>a.order-b.order);
  }
  return list;
}
function nowMs() { return globalThis.performance?.now() ?? Date.now(); }

class Renderer {
  constructor(canvas,options={}) {
    if (!canvas?.getContext) throw new TypeError('Pass a canvas to FP.renderer.create');
    this.canvas=canvas;
    this.options=optionsOf(DEFAULTS,options);
    this.camera=cameraOf(options.camera ?? options.scene?.camera);
    this.stats={frames:0};
    this.revision=0; this.appearance=0; this.batch=new Batch();
    this._disposed=false;this.lost=false;
    // Keep the identity of the caller's scene separate from the edited copy.
    this._submittedScene=options.scene ?? {};
    this._scene=compileScene(this._submittedScene,this.options.curvature ?? options.scene?.curvature ?? -1);
    this._lost=e=>{e.preventDefault();this.lost=true;};
    this._restore=()=>{
      this.gpu=new GLBackend(canvas,this.options);
      this._uploadScene();this.lost=false;
    };
    this.gpu=new GLBackend(canvas,this.options);
    this._uploadScene();
    canvas.addEventListener?.('webglcontextlost',this._lost);
    canvas.addEventListener?.('webglcontextrestored',this._restore);
  }
  _check() { if (this._disposed) throw new Error('Renderer is disposed'); }
  _invalidate() { this.revision++;this._view=null;this._key=null;this._lastNear=null;this._lastFar=null; }
  _uploadScene() {
    const lib=this._scene.materials;
    this.gpu.upload('materials',2,lib.entries.length,lib.pack());
    this.gpu.mirrorKey=null;this.gpu.slots=[];this._invalidate();
  }
  setScene(scene) {
    this._check();
    const next=compileScene(scene,this.options.curvature ?? scene.curvature ?? -1);
    next.materials.pack();
    this._submittedScene=scene;
    this._scene=next;
    this._uploadScene();
    return this;
  }
  _retainDynamicState(next) {
    const current=this._scene;
    for (const d of next.doors) d.open=current.doors.find(x=>x.id===d.id)?.open ?? d.open;
    next.refreshDoors();
    next.lights=current.lights;next.values=current.values;
    next.materials.pack();
    this._scene=next;this._uploadScene();
  }
  setObject(id,patch) {
    this._check();
    // Recompile atomically. Use setValue for an instrument needle, setDoor
    // for a moving gate, and reserve this path for structural changes.
    const current=this._scene,desc={...current.source};
    let changes=0;
    for (const key of ['walls','segments','lines','objects','mechanisms','interactables','cylinders','planes','slabs']) {
      const entries=desc[key];
      if (!entries) continue;
      const i=entries.findIndex(x=>x.id!=null && x.id===id);
      if (i<0) continue;
      if (entries.findIndex((x,j)=>j>i && x.id===id)>=0) throw new RangeError('Ambiguous object id '+id);
      const obj={...entries[i],...patch,id};
      if (patch.pos!=null && patch.position==null) obj.position=patch.pos;
      if (patch.angle!=null && patch.yaw==null) obj.yaw=patch.angle;
      desc[key]=entries.slice();desc[key][i]=obj;changes++;
    }
    if (changes!==1) throw new RangeError('Expected one top-level object with id '+id);
    this._retainDynamicState(compileScene(desc,current.curvature));
    if (patch.value!=null) this._scene.values.delete(id);
    return this;
  }
  setOptions(patch) {
    this._check();
    const next=optionsOf(this.options,patch);
    if (next.curvature!==this.options.curvature) {
      const old=this._scene;
      const scene=compileScene(old.source,next.curvature ?? old.source.curvature ?? -1);
      this._retainDynamicState(scene);
    }
    if (next.near!==this.options.near || next.far!==this.options.far) {
      this._key=null;this._lastNear=null;this._lastFar=null;
    }
    this.options=next;
    return this;
  }
  setDoor(id,open) {
    this._check();
    const d=this._scene.doors.find(x=>x.id===id);
    if (!d) throw new RangeError('Unknown door '+id);
    const value=clamp(finite(open,'door.open'),0,1);
    if (d.open!==value) {
      const previous=d.open;
      d.open=value;
      try { this._scene.refreshDoors(); }
      catch (error) { d.open=previous;this._scene.refreshDoors();throw error; }
      this.revision++;this._scene.doorRevision++;
      if (this._view) this._view=viewData(this._scene,this._view.camera,true,this._view);
    }
    return this;
  }
  setLight(id,patch) {
    this._check();
    const lights=this._scene.lights;
    const i=lights.findIndex(x=>x.id===id);
    if (i<0) throw new RangeError('Unknown light '+id);
    const old=lights[i];
    const desc={...old.source,...patch,id};
    if (patch.pos!=null && patch.position==null) desc.position=patch.pos;
    if (patch.height!=null && patch.z==null) desc.z=patch.height;
    if (patch.castShadow!=null && patch.shadow==null) desc.shadow=patch.castShadow;
    const next=lamp(desc,i);
    if (old.position[0]===next.position[0] && old.position[1]===next.position[1] &&
        old.z===next.z && old.range===next.range && old.shadowYaw===next.shadowYaw) Object.assign(old,next);
    else lights[i]=next;
    return this;
  }
  setValue(id,value) {
    this._check();
    if (this._scene.values.get(id)!==value) {
      this._scene.values.set(id,finite(value,'object.value'));
      this.appearance++;
    }
    return this;
  }
  highlight(id=null) {
    this._check();
    if (id!==this._focusId) { this._focusId=id;this.appearance++; }
    return this;
  }
  resize(width,height,pixelRatio=1) {
    this._check();
    positive(pixelRatio,'pixelRatio');
    const w=Math.max(1,Math.round(positive(width,'width')*pixelRatio));
    const h=Math.max(1,Math.round(positive(height,'height')*pixelRatio));
    const c=this.canvas;
    if (c.width!==w) c.width=w;
    if (c.height!==h) c.height=h;
    return this;
  }
  render(input=this.camera,params={}) {
    this._check();
    if (input.camera || input.scene || input.options || input.time!=null) {
      params=input;
      if (input.scene && input.scene!==this._submittedScene) this.setScene(input.scene);
      const pose=['position','pos','yaw','heading','pitch','eyeHeight','z','fov','fovY'].some(key=>key in params);
      input=params.camera ?? (pose?params:this.camera);
    }
    const opt=params.options?optionsOf(this.options,params.options):this.options;
    if (opt.curvature!==this.options.curvature) throw new Error('Change curvature with setOptions() before rendering');
    const time=finite(typeof params==='number'?params:(params.time ?? nowMs()/1000),'time');
    const cam=this.camera=cameraOf(input);
    if (this.lost) return {...this.stats,lost:true};
    const gpu=this.gpu, g=gpu.gl, scene=this._scene;
    const W=g.drawingBufferWidth,H=g.drawingBufferHeight;
    if (!W || !H) return this.stats;
    const ms=nowMs();
    const mode=MODES[opt.mode];
    if (isSurveyMode(mode)) {
      gpu.drawMap(ctx=>survey(ctx,scene,cam,{mix:mode===6?0:mode===7?1:opt.modelMix}));
      this.stats={frames:this.stats.frames+1,mode:opt.mode,width:W,height:H,cpuMs:nowMs()-ms};
      return this.stats;
    }
    const scale=Math.min(opt.resolutionScale,Math.sqrt(opt.maxPixels/(W*H)),gpu.textureLimit/Math.max(W,H));
    const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
    const frame=makeFrame(cam,w,h);
    frame.tx=frame.ty*W/H;
    const resized=gpu.resize(w,h);
    const lightList=chooseLights(scene,cam,opt);
    if (opt.timing) gpu.startTiming();
    try {
      const updates=gpu.updateShadows(scene,lightList,opt,this.revision);
      const key=[cam.position[0],cam.position[1],cam.eyeHeight,cam.yaw,cam.pitch,cam.fov,
        opt.near,opt.far,W,H,w,h,+opt.unbounded].join('|');
      const newView=resized || key!==this._key;
      const reraster=newView || this.batch.doorRevision!==scene.doorRevision;
      const partial=reraster && !newView && opt.cacheDoors && this.batchAppearance===this.appearance;
      let surfaceUpdates=0;
      if (reraster) {
        const prev=this._view?.camera;
        if (!prev || cam.position[0]!==prev.position[0] || cam.position[1]!==prev.position[1] ||
            cam.eyeHeight!==prev.eyeHeight) this._view=viewData(scene,cam);
        const view=partial?{...this._view,items:this._view.items.slice(this._view.staticItems)}:this._view;
        const batch=this.batch.build(scene,view,frame,opt.near,opt.far,false,opt.unbounded,partial);
        if (this._focusId!=null) for (let i=1;i<=batch.count;i++) {
          if (batch.indices[i].id===this._focusId) batch.data[i*STRIDE+27]=1;
        }
        gpu.raster(batch,cam,frame,scene.k,opt.near,opt.far);
        this._key=key;
      } else if (this.appearance!==this.batchAppearance) {
        surfaceUpdates=gpu.updateAppearance('faces',this.batch,scene,this._focusId);
      }
      this.batchAppearance=this.appearance;
      let mirrorCandidates=0;
      this._lastMirror=mode===0 && opt.reflection>0 && cam.eyeHeight>(opt.reflectionZ ?? scene.floorZ)+.001;
      if (this._lastMirror) {
        mirrorCandidates=gpu.mirror(scene,{...this._view,camera:cam},frame,opt,time,lightList,key,this.appearance);
      }
      gpu.shade(cam,frame,scene,opt,mode,time,lightList);
      this._lastFar=opt.far;this._lastNear=opt.near;
      this.stats={
        frames:this.stats.frames+1,mode:opt.mode,width:w,height:h,faces:scene.faces.length,
        visibleCandidates:this.batch.count,proxyCoverage:this.batch.overdraw,rectangleCoverage:this.batch.rectArea,
        activeLights:lightList.length,volumeLights:gpu.volumeLights,shadowUpdates:updates,surfaceUpdates,rasterized:reraster,mirrorCandidates,
        primaryCoverage:reraster?this.batch.coverage:0,shadowCoverage:gpu.shadowCoverage,
        shadowRebuilds:gpu.shadowRebuilds,shadowCacheBytes:gpu.shadowCacheBytes,
        mirrorCoverage:this._lastMirror?gpu.mirrorCoverage:0,
        cpuMs:nowMs()-ms,gpuMs:opt.timing?gpu.gpuMs:null,
        timerSupported:!!gpu.timer,curvature:scene.curvature
      };
      if (scene.lattice) this.stats.latticeSafeHorizontal=scene.lattice.safeHorizontalDistance;
    } finally {gpu.stopTiming();}
    return this.stats;
  }
  pick(x=(this.canvas.width-1)*.5,y=(this.canvas.height-1)*.5,camera=this.camera) {
    this._check();
    const c=cameraOf(camera);
    const d=frameRay(makeFrame(c,this.canvas.width,this.canvas.height),finite(x),finite(y));
    return trace(this._scene,c,d,this._lastNear ?? this.options.near,this._lastFar ?? this.options.far,null,this._view);
  }
  castRay(camera,direction,opts={}) {
    this._check();
    return trace(this._scene,camera,direction,opts.near ?? this.options.near,opts.far ?? this.options.far,opts.filter,this._view);
  }
  project(p,z,camera=this.camera) {
    this._check();
    return projectPoint(camera,p,z,this.canvas.width,this.canvas.height,this._scene.curvature);
  }
  drawModel(ctx,options={}) {
    this._check();
    survey(ctx,this._scene,cameraOf(options.camera ?? this.camera),options);
  }
  readVisibility({reflection=false}={}) {
    this._check();
    if (this.lost || !this._key || this.batch.doorRevision!==this._scene.doorRevision ||
        isSurveyMode(MODES[this.stats.mode])) throw new Error('Render a first-person frame before readVisibility()');
    if (reflection && !this._lastMirror) throw new Error('No reflection in the last frame');
    return this.gpu.read(reflection?this.gpu.mirrorBatch:this.batch,this._lastFar ?? this.options.far,reflection);
  }
  getStats() { return {...this.stats}; }
  dispose() {
    if (this._disposed) return;
    this.canvas.removeEventListener?.('webglcontextlost',this._lost);
    this.canvas.removeEventListener?.('webglcontextrestored',this._restore);
    if (!this.lost) this.gpu.dispose();
    this._disposed=true;this._scene=null;this._submittedScene=null;this._view=null;this.batch=null;this.gpu=null;
  }
}
function create(canvas,options={}) {
  if (canvas?.canvas && !canvas.getContext) { options=canvas;canvas=options.canvas; }
  return new Renderer(canvas,options);
}
function prepare(scene,curvature=scene.curvature ?? -1) {
  const data=compileScene(scene,curvature);
  let cached=null;
  return Object.freeze({
    curvature,faceCount:data.faces.length,
    castRay(camera,dir,{near=.003,far=10,filter=null}={}) {
      const cam=cameraOf(camera),p=cam.position;
      if (!cached || cached.camera.position[0]!==p[0] || cached.camera.position[1]!==p[1])
        cached={camera:cam,vertices:data.points.map(v=>viewPoint(p,v))};
      return trace(data,cam,dir,near,far,filter,cached);
    },
    drawModel:(ctx,camera,opts)=>survey(ctx,data,cameraOf(camera),opts)
  });
}

const renderer=Object.freeze({
  version:'1.0.0',create,Renderer,math,builders,assets,prepare,createTestScene,
  materials:library,presets:PRESETS,modes:Object.freeze(Object.keys(MODES))
});
if (globalThis.FP==null) globalThis.FP={};
if (globalThis.FP.renderer && globalThis.FP.renderer.version!==renderer.version)
  throw new Error('FP.renderer is already registered. Load one renderer version.');
if (!globalThis.FP.renderer) globalThis.FP.renderer=renderer;
