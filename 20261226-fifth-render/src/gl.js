// WebGL2 only. All render targets are core RGBA8 or DEPTH_COMPONENT24.
function compileProgram(gl,vert,frag,label) {
  const shaders=[];
  const program=gl.createProgram();
  try {
    for (const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
      const shader=gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
        const message=gl.getShaderInfoLog(shader);
        const line=Number(message.match(/ERROR:\s+\d+:(\d+)/)?.[1] ?? 0);
        const excerpt=source.split('\n').slice(Math.max(0,line-4),line+3).join('\n');
        throw new Error('FP.renderer '+label+' shader\n'+message+'\n'+excerpt);
      }
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(label+' link\n'+gl.getProgramInfoLog(program));
    const loc=Object.create(null);
    const count=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
    for (let i=0;i<count;i++) {
      const {name}=gl.getActiveUniform(program,i);
      loc[name.replace(/\[0\]$/,'')]=gl.getUniformLocation(program,name);
    }
    return {program,loc};
  } catch (err) {
    gl.deleteProgram(program); throw err;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}
function createNoisePixels() {
  let x=0x1dc2a487;
  const pixels=new Uint8Array(256*256*4);
  for (let i=0;i<pixels.length;i++) {
    x^=x<<13; x^=x>>>17; x^=x<<5; pixels[i]=x>>>24;
  }
  return pixels;
}
// Gauss-Legendre nodes on [0,1]. Compute once in binary64. The second pair
// in each texel represents the same ordered node in a two-panel rule.
const airRules=new Map();
function airNodes(n) {
  if (airRules.has(n)) return airRules.get(n);
  function rule(count) {
    const nodes=Array(count);
    for (let j=0;j<Math.ceil(count/2);j++) {
      let t=Math.cos(Math.PI*(j+.75)/(count+.5)),slope=1;
      for (let k=0;k<14;k++) {
        let before=0,poly=1;
        for (let m=1;m<=count;m++) {
          const v=((2*m-1)*t*poly-(m-1)*before)/m;
          before=poly;poly=v;
        }
        slope=count*(before-t*poly)/(1-t*t);
        const step=poly/slope;t-=step;
        if (Math.abs(step)<2e-16) break;
      }
      const w=1/((1-t*t)*slope*slope);
      nodes[j]=[(1-t)*.5,w];nodes[count-1-j]=[(1+t)*.5,w];
    }
    return nodes;
  }
  const whole=rule(n),m=n>>1;
  const pairs=[...rule(m).map(([x,w])=>[x-1,w]),...rule(n-m)];
  const array=new Float32Array(n*4);
  for (let i=0;i<n;i++) array.set([...whole[i],...pairs[i]],4*i);
  airRules.set(n,array);
  return array;
}
function newCanvas(width,height) {
  if (typeof document!=='undefined') {
    const c=document.createElement('canvas'); c.width=width; c.height=height; return c;
  }
  return new OffscreenCanvas(width,height);
}
class GLBackend {
  constructor(canvas,options) {
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,
      powerPreference:'high-performance',preserveDrawingBuffer:!!options.preserveDrawingBuffer});
    if (!gl) throw new Error('FP.renderer requires WebGL 2. Check hardware acceleration and browser support.');
    this.gl=gl;
    this.textureLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.programs={}; this.textures={}; this.buffers={}; this.queries=[];
    this.vao=gl.createVertexArray();
    this.timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.gpuMs=null;
    this.liveTimer=false;
    this.shadowBatch=new Batch(); this.mirrorBatch=new Batch();
    try { this.init(); } catch(err) { this.dispose(); throw err; }
  }
  init() {
    const g=this.gl;
    for (const [name,vs,fs] of [
      ['visibility',GLSL.rect,GLSL.visibility],['shade',GLSL.screen,GLSL.shade],
      ['lattice',GLSL.screen,GLSL.lattice],
      ['present',GLSL.screen,GLSL.present],['read',GLSL.screen,GLSL.read],
      ['copy',GLSL.screen,GLSL.copy]
    ]) this.programs[name]=compileProgram(g,vs,fs,name);
    g.bindVertexArray(this.vao);
    g.disable(g.BLEND); g.disable(g.CULL_FACE); g.disable(g.DITHER);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);
    this.texture('faces'); this.texture('casters'); this.texture('materials');this.texture('proxies');
    this.texture('tags'); this.texture('depth');
    this.texture('mirrorFaces'); this.texture('mirrorTags'); this.texture('mirrorDepth');
    this.texture('mirrorScene',g.LINEAR_MIPMAP_LINEAR);
    this.texture('scene',g.LINEAR);
    this.texture('shadow'); this.texture('shadowIds'); this.texture('packedDepth');
    this.texture('map',g.LINEAR);
    this.texture('noise',g.LINEAR_MIPMAP_LINEAR,g.REPEAT);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,256,256,0,g.RGBA,g.UNSIGNED_BYTE,createNoisePixels());
    g.generateMipmap(g.TEXTURE_2D);
    this.texture('plates',g.LINEAR_MIPMAP_LINEAR);
    const plates=makePlateAtlas();
    g.texImage2D(g.TEXTURE_2D,0,g.SRGB8_ALPHA8,g.RGBA,g.UNSIGNED_BYTE,plates);
    g.generateMipmap(g.TEXTURE_2D);
    this.atlasSize=[plates.width,plates.height];
    for (const name of ['geometry','scene','shadow','read','mirrorGeo','mirrorScene']) this.buffers[name]=g.createFramebuffer();
    g.bindTexture(g.TEXTURE_2D,null);
  }
  texture(name,filter=this.gl.NEAREST,wrap=this.gl.CLAMP_TO_EDGE) {
    const g=this.gl,t=g.createTexture(); this.textures[name]={t,w:0,h:0};
    g.bindTexture(g.TEXTURE_2D,t);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,wrap);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,filter);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,filter===g.NEAREST?g.NEAREST:g.LINEAR);
  }
  storage(name,w,h,depth=false) {
    const g=this.gl,o=this.textures[name];
    if (w===o.w && h===o.h) return false;
    if (Math.max(w,h)>this.textureLimit || Math.min(w,h)<1) throw new RangeError('Unsupported '+name+' size '+w+'×'+h);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D,o.t);
    g.texImage2D(g.TEXTURE_2D,0,depth?g.DEPTH_COMPONENT24:g.RGBA8,w,h,0,
      depth?g.DEPTH_COMPONENT:g.RGBA,depth?g.UNSIGNED_INT:g.UNSIGNED_BYTE,null);
    o.w=w;o.h=h;
    return true;
  }
  target(fb,color,depth=null) {
    const g=this.gl;
    g.bindFramebuffer(g.FRAMEBUFFER,this.buffers[fb]);
    if (color) g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.textures[color].t,0);
    else { g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); }
    if (depth) g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.textures[depth].t,0);
    const code=g.checkFramebufferStatus(g.FRAMEBUFFER);
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    if (code!==g.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete '+fb+' framebuffer 0x'+code.toString(16));
  }
  upload(name,w,h,data) {
    const g=this.gl,o=this.textures[name];
    if (h>this.textureLimit) throw new RangeError('Too many '+name+' rows');
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D,o.t);
    if (o.w!==w || o.h<h) {
      o.w=w; o.h=Math.min(this.textureLimit,2**Math.ceil(Math.log2(h)));
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,o.w,o.h,0,g.RGBA,g.FLOAT,null);
    }
    g.texSubImage2D(g.TEXTURE_2D,0,0,0,w,h,g.RGBA,g.FLOAT,data);
  }
  resize(width,height) {
    if (width===this.w && height===this.h) return false;
    this.storage('tags',width,height);
    this.storage('depth',width,height,true);
    this.storage('scene',width,height);
    this.target('geometry','tags','depth');
    this.target('scene','scene');
    this.w=width;this.h=height;
    return true;
  }
  use(name,target,width,height,y=0) {
    const g=this.gl,p=this.programs[name];
    g.bindVertexArray(this.vao);
    g.bindFramebuffer(g.FRAMEBUFFER,target?this.buffers[target]:null);
    g.viewport(0,y,width,height);
    g.useProgram(p.program);
    return p.loc;
  }
  bind(location,name,index) {
    const g=this.gl;
    g.activeTexture(g.TEXTURE0+index);
    g.bindTexture(g.TEXTURE_2D,this.textures[name].t);
    g.uniform1i(location,index);
  }
  cameraUniforms(u,camera,frame,k,near,far,y=0,sampleHeight=frame.height) {
    const g=this.gl;
    if (u.uForward) {
      g.uniform3fv(u.uForward,frame.F);g.uniform3fv(u.uRight,frame.R);g.uniform3fv(u.uUp,frame.U);
      if (u.uRowResidual) g.uniform2f(u.uRowResidual,
        rowRemainder(frame.F[2],frame.U[2]*frame.ty,sampleHeight),
        rowRemainder(frame.U[2],-frame.F[2]*frame.ty,sampleHeight));
    }
    if (u.uLens) g.uniform4f(u.uLens,frame.tx,frame.ty,near,far);
    if (u.uViewport) g.uniform4f(u.uViewport,0,y,frame.width,frame.height);
    if (u.uKappa) g.uniform1f(u.uKappa,k);
  }
  raster(batch,camera,frame,k,near,far,shadowSlot=-1,reflectZ=null) {
    const mirror=reflectZ!=null;
    const shadow=shadowSlot>=0,texture=shadow?'casters':mirror?'mirrorFaces':'faces';
    if (!mirror && !shadow) this.primaryCellId=batch.cellId;
    const g=this.gl,y=shadow?shadowSlot*frame.height:0;
    this.upload(texture,TEX_WIDTH,batch.rows,batch.data);
    this.upload('proxies',ROW_RECORDS*3,batch.rows,batch.proxies);
    const u=this.use('visibility',shadow?'shadow':mirror?'mirrorGeo':'geometry',frame.width,frame.height,y);
    this.cameraUniforms(u,camera,frame,k,near,far,y);
    this.bind(u.uFaces,texture,0);
    this.bind(u.uProxies,'proxies',1);
    g.uniform1i(u.uPolar,shadow?1:0);
    g.uniform1f(u.uAzimuth,shadow?camera.yaw:0);
    g.uniform1f(u.uClipLow,mirror?reflectZ-camera.eyeHeight+.0001:-1e20);
    g.enable(g.DEPTH_TEST); g.depthMask(true);g.depthFunc(g.LESS);
    g.clearDepth(1);
    const damage=batch.damage;
    if (shadow || damage) {
      g.enable(g.SCISSOR_TEST);
      if (damage) g.scissor(damage[0],y+damage[1],damage[2],damage[3]);
      else g.scissor(0,y,frame.width,frame.height);
    } else g.disable(g.SCISSOR_TEST);
    g.clearColor(0,0,0,0);g.clear(g.DEPTH_BUFFER_BIT|g.COLOR_BUFFER_BIT);
    if (batch.count) g.drawArraysInstanced(g.TRIANGLE_FAN,0,6,batch.count);
    if (batch.cell) {
      const cell=batch.cell,folded=batch.folded;
      const v=this.use('lattice',shadow?'shadow':mirror?'mirrorGeo':'geometry',frame.width,frame.height,y);
      // Form the complete perspective basis in the reference polygon before
      // rounding to highp. A post-normalization float rotation can send a
      // ray grazing a distant door to a different cell after chart changes.
      const foldedFrame=shadow?frame:makeFrame({...camera,yaw:wrapAngle(camera.yaw+folded.rotation)},frame.width,frame.height);
      foldedFrame.tx=frame.tx;
      this.cameraUniforms(v,camera,foldedFrame,k,near,far,y);
      g.uniform1i(v.uPolar,shadow?1:0);g.uniform1i(v.uP,cell.p);
      g.uniform1f(v.uClipLow,mirror?reflectZ-camera.eyeHeight+.0001:-1e20);
      g.uniform2fv(v.uSide,cell.normals.flat());
      g.uniform4f(v.uCell,cell.sh,cell.ch,cell.a,cell.doorHeight);
      const angle=shadow?folded.rotation+camera.yaw:0;
      g.uniform4f(v.uFolded,...folded.position,Math.cos(angle),Math.sin(angle));
      g.uniform4f(v.uCellZ,cell.bottom-camera.eyeHeight,cell.top-camera.eyeHeight,cell.side*k,far*k);
      g.drawArrays(g.TRIANGLES,0,3);
    }
    if (shadow || damage) g.disable(g.SCISSOR_TEST);
    g.disable(g.DEPTH_TEST);
  }
  updateShadows(scene,chosen,options,revision) {
    const limit=options.shadows?options.shadowLights:0;
    const lights=chosen.filter(l=>l.source.shadow).slice(0,limit);
    const n=Math.max(1,limit);
    const w=limit?Math.min(options.shadowSize,Math.floor(this.textureLimit*2/n)):2;
    const h=Math.max(1,Math.floor(w/2));
    if (this.storage('shadow',w,h*n,true)) {
      this.storage('shadowIds',w,h*n);
      this.target('shadow','shadowIds','shadow'); this.slots=[];
    }
    this.shadowGrid=[w,h,n,options.pcf?4:1];
    let updates=0;
    this.shadowCoverage=0;this.shadowRebuilds=0;
    // The extra cache is CPU-side only, bounded by the total count of packed
    // records. No second depth atlas or partially stale overlay is needed.
    const cache=options.cacheDoors && scene.doors.length>0 && n*scene.faces.length<=48000;
    if (!cache) for (const slot of this.slots) if (slot) slot.batch=null;
    const used=new Set();
    // Preserve slot assignments across changes in the selected light subset.
    for (const item of lights) {
      const slot=this.slots.findIndex((v,i)=>i<limit && v?.light===item.source);
      if (slot>=0) { item.slot=slot;used.add(slot); }
    }
    for (const item of lights) {
      const light=item.source;
      let slot=item.slot;
      if (slot<0) {
        slot=0;while (used.has(slot)) slot++;
        item.slot=slot;used.add(slot);
      }
      const old=this.slots[slot];
      if (old && old.light===light && old.revision===revision) continue;
      const cam=cameraOf({position:light.position,eyeHeight:light.z,yaw:light.shadowYaw});
      const frame=makeFrame(cam,w,h);
      // Replacing a scene or restoring the context clears slots. A change of
      // shadow pose/range replaces the lamp object. Only doors remain here.
      const partial=!!(cache && old?.light===light && old.batch);
      const batch=partial?old.batch:cache?new Batch():this.shadowBatch;
      const view=viewData(scene,cam,partial);
      const near=Math.min(.004,light.range*.001);
      batch.build(scene,view,frame,near,light.range,true,false,partial);
      if (!partial) this.shadowRebuilds++;
      if (batch.coverage>0) {
        this.raster(batch,cam,frame,scene.k,near,light.range,slot);
        this.shadowCoverage+=batch.coverage;updates++;
      }
      this.slots[slot]={light,revision,batch:cache?batch:null};
    }
    this.shadowCacheBytes=this.slots.reduce((sum,s)=>sum+(s?.batch?
      s.batch.data.byteLength+s.batch.proxies.byteLength:0),0);
    return updates;
  }
  // Field 6 holds shader-only attributes. Neither primary visibility nor
  // shadow depth depends on a needle angle or interaction highlight.
  updateAppearance(name,batch,scene,focus=null) {
    const changed=[];
    for (let i=1;i<=batch.count;i++) {
      const face=batch.indices[i],base=i*STRIDE+24;
      const value=Math.fround(wrapAngle(scene.values.get(face.id) ?? face.value));
      const highlight=Number(focus!=null && focus===face.id);
      if (batch.data[base]===value && batch.data[base+3]===highlight) continue;
      batch.data[base]=value;batch.data[base+3]=highlight;
      changed.push(i);
    }
    if (changed.length>8) this.upload(name,TEX_WIDTH,batch.rows,batch.data);
    else if (changed.length) {
      const g=this.gl;
      g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.textures[name].t);
      for (const i of changed) {
        g.texSubImage2D(g.TEXTURE_2D,0,(i%ROW_RECORDS)*8+6,Math.floor(i/ROW_RECORDS),1,1,
          g.RGBA,g.FLOAT,batch.data,i*STRIDE+24);
      }
    }
    return changed.length;
  }
  mirror(scene,view,frame,options,time,lights,key,appearance) {
    const level=options.reflectionZ ?? scene.floorZ;
    const eye=view.camera.eyeHeight;
    const cam={...view.camera,pitch:-view.camera.pitch,eyeHeight:2*level-eye};
    const w=Math.max(1,Math.round(frame.width*options.reflectionScale));
    const h=Math.max(1,Math.round(frame.height*options.reflectionScale));
    const other=makeFrame(cam,w,h);other.tx=frame.tx;
    if (this.storage('mirrorTags',w,h)) {
      this.storage('mirrorDepth',w,h,true); this.storage('mirrorScene',w,h);
      this.target('mirrorGeo','mirrorTags','mirrorDepth');
      this.target('mirrorScene','mirrorScene');
      this.mirrorKey=null;
    }
    const targetKey=key+'|'+level;
    this.mirrorCoverage=0;
    if (targetKey!==this.mirrorKey || this.mirrorBatch.doorRevision!==scene.doorRevision) {
      const partial=options.cacheDoors && targetKey===this.mirrorKey && this.mirrorAppearance===appearance;
      const dz=eye-cam.eyeHeight;
      const items=[];
      for (let i=partial?view.staticItems:0;i<view.items.length;i++) {
        const item=view.items[i];
        if (item.face.top>level+.0001)
          items.push({...item,lo:item.lo+dz,hi:item.hi+dz});
      }
      this.mirrorBatch.build(scene,{...view,camera:cam,items},other,options.near,options.far,false,options.unbounded,partial);
      this.raster(this.mirrorBatch,cam,other,scene.k,options.near,options.far,-1,level);
      this.mirrorCoverage=this.mirrorBatch.coverage;
      this.mirrorKey=targetKey;
    } else if (this.mirrorAppearance!==appearance) {
      this.updateAppearance('mirrorFaces',this.mirrorBatch,scene);
    }
    this.mirrorAppearance=appearance;
    // The reflected camera has the same horizontal chart. Re-use the light atlas.
    const reflected=lights.map(light=>{
      const x=light.dir[0]*light.dist,y=light.dir[1]*light.dist,z=light.source.z-cam.eyeHeight;
      const d=Math.max(1e-8,Math.hypot(x,y,z));
      return {...light,dist:d,dir:[x/d,y/d,z/d]};
    });
    this.shade(cam,other,scene,options,0,time,reflected,true);
    return this.mirrorBatch.count;
  }
  shade(camera,frame,scene,options,mode,time,lights,mirror=false) {
    const g=this.gl;
    const u=this.use('shade',mirror?'mirrorScene':'scene',frame.width,frame.height);
    this.cameraUniforms(u,camera,frame,scene.k,options.near,options.far);
    this.bind(u.uFaces,mirror?'mirrorFaces':'faces',0);
    this.bind(u.uTags,mirror?'mirrorTags':'tags',1);
    this.bind(u.uDepth,mirror?'mirrorDepth':'depth',2);
    this.bind(u.uMaterials,'materials',3);
    this.bind(u.uNoise,'noise',4);
    this.bind(u.uPlates,'plates',5);
    this.bind(u.uShadow,'shadow',6);
    this.bind(u.uShadowIds,'shadowIds',7);
    g.uniform1i(u.uCellId,scene.lattice?(mirror?this.mirrorBatch.cellId:this.primaryCellId):0);
    const cell=scene.lattice;
    g.uniform1i(u.uTileCount,cell?.cellUV?cell.p:0);
    if (cell?.cellUV) {
      const pos=foldIntoCell(cell,camera.position);
      g.uniform4f(u.uTileEye,...pos.position,Math.cos(pos.rotation),Math.sin(pos.rotation));
      g.uniform2fv(u.uTileSide,cell.normals.flat());
      g.uniform1f(u.uTileRadius,cell.sh/cell.ch);
    }
    const level=options.reflectionZ ?? scene.floorZ;
    const useMirror=!mirror && mode===0 && options.reflection>0 && camera.eyeHeight>level+.001;
    this.bind(u.uReflection,useMirror?'mirrorScene':'noise',8);
    g.uniform2f(u.uReflect,useMirror?options.reflection:0,level-camera.eyeHeight);
    g.uniform1f(u.uContact,mirror?0:options.contact);
    g.uniform1i(u.uLightCount,lights.length);
    const air=[];
    const integrate=(mode===0 || mode===9) && !mirror && options.volumeSamples>0 && options.fogDensity>0;
    if (lights.length) {
      const p=[],power=[],info=[],glow=[],cone=[],aux=[];
      for (const item of lights) {
        const {source:l,center:a,phase,slot,dir,dist}=item;
        const t=time+l.phase;
        const flicker=l.flicker*(.23+.07*Math.sin(t*7.9)+.1*Math.cos(t*12.7)+.6*Math.pow(Math.max(0,Math.sin(3.3*t)*Math.cos(11.4*t)),8));
        const intensity=l.intensity*(1.-flicker);
        const norm=Math.hypot(...a.p);
        p.push(norm?a.p[0]/norm:1,norm?a.p[1]/norm:0,l.z-camera.eyeHeight,phase);
        power.push(l.color[0]*intensity,l.color[1]*intensity,l.color[2]*intensity,l.radius);
        info.push(l.range,slot,a.r,l.haze);
        glow.push(...dir,dist);
        if (l.spot) {
          const angle=phase-l.shadowYaw+l.spot.yaw,scale=Math.cos(l.spot.pitch);
          cone.push(scale*Math.cos(angle),scale*Math.sin(angle),Math.sin(l.spot.pitch),Math.cos(l.spot.angle));
        } else cone.push(0,0,0,-2);
        // Use the finite analytic attenuation for direct light. Only lights
        // explicitly requesting scattering enter the volume integral.
        if (integrate && air.length<4 && l.scatter>0 && (!l.shadow || slot>=0) && a.r<24)
          air.push(aux.length/4);
        const r=Math.min(56,a.r);
        aux.push(l.spot?Math.cos(l.spot.inner):1,l.scatter,Math.sinh(r),Math.cosh(r));
      }
      g.uniform4fv(u.uLightPos,p); g.uniform4fv(u.uPower,power);
      g.uniform4fv(u.uLightInfo,info); g.uniform4fv(u.uGlow,glow);
      g.uniform4fv(u.uCone,cone);g.uniform4fv(u.uEmitter,aux);
    }
    g.uniform3f(u.uAir,air.length,options.volumeSamples,options.anisotropy);
    if (air.length) {
      g.uniform4iv(u.uAirIds,[...air,0,0,0,0].slice(0,4));
      g.uniform4fv(u.uAirRule,airNodes(options.volumeSamples));
    }
    if (!mirror) this.volumeLights=air.length;
    g.uniform4fv(u.uShadowGrid,this.shadowGrid);
    g.uniform4f(u.uTorch,options.flashlight && !mirror?options.torchPower:0,
      Math.cos(options.torchAngle),Math.cos(options.torchAngle*.52),.18);
    g.uniform3fv(u.uTorchColor,linearRGB(options.torchColor));
    g.uniform3fv(u.uFogColor,linearRGB(options.fogColor));
    g.uniform1f(u.uDensity,options.fogDensity); g.uniform1f(u.uAmbient,options.ambient);
    g.uniform1f(u.uOcclusion,options.occlusion); g.uniform1i(u.uHaze,options.haze?1:0);
    g.uniform2f(u.uLevels,scene.floorZ-camera.eyeHeight,scene.topZ-camera.eyeHeight);
    g.uniform1i(u.uMode,mode); g.uniform1i(u.uDetail,options.detail);
    g.uniform1f(u.uTime,time);
    g.drawArrays(g.TRIANGLES,0,3);
    if (mirror) {
      g.bindFramebuffer(g.FRAMEBUFFER,null);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D,this.textures.mirrorScene.t);
      g.generateMipmap(g.TEXTURE_2D);
      return;
    }
    const p=this.use('present',null,g.drawingBufferWidth,g.drawingBufferHeight);
    this.cameraUniforms(p,camera,frame,scene.k,options.near,options.far,0,g.drawingBufferHeight);
    this.bind(p.uSource,'scene',0);
    const mip=mode===0 && options.bloom>0;
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
    if (mip) g.generateMipmap(g.TEXTURE_2D);
    this.bind(p.uDepth,'depth',1);
    this.bind(p.uNoise,'noise',2);
    g.uniform4f(p.uPost,options.exposure,options.vignette,options.bloom,options.grain);
    g.uniform4f(p.uFocus,options.focus,options.aperture,options.blurLimit,options.aa);
    g.uniform2f(p.uOutputSize,g.drawingBufferWidth,g.drawingBufferHeight);
    g.uniform1i(p.uMode,mode);
    g.drawArrays(g.TRIANGLES,0,3);
  }
  drawMap(draw) {
    const g=this.gl,w=g.drawingBufferWidth,h=g.drawingBufferHeight;
    if (!this.mapCanvas) this.mapCanvas=newCanvas(w,h);
    const c=this.mapCanvas;
    if (c.width!==w || c.height!==h) { c.width=w; c.height=h; }
    draw(c.getContext('2d'),w,h);
    const u=this.use('copy',null,w,h);
    this.bind(u.uSource,'map',0);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c);
    g.drawArrays(g.TRIANGLES,0,3);
  }
  read(batch,far,reflection=false) {
    const g=this.gl,w=reflection?this.textures.mirrorTags.w:this.w,h=reflection?this.textures.mirrorTags.h:this.h;
    const colors=new Uint8Array(w*h*4),dist=new Uint8Array(w*h*4);
    g.bindFramebuffer(g.FRAMEBUFFER,reflection?this.buffers.mirrorGeo:this.buffers.geometry);
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,colors);
    if (this.storage('packedDepth',w,h)) this.target('read','packedDepth');
    const u=this.use('read','read',w,h);
    this.bind(u.uDepth,reflection?'mirrorDepth':'depth',0);
    g.drawArrays(g.TRIANGLES,0,3);
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,dist);
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    const ids=new Uint16Array(w*h),depth=new Float32Array(w*h),along=new Float32Array(w*h);
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const i=y*w+x,j=((h-y-1)*w+x)*4;
      const lattice=batch.cellId && colors[j+1]===255;
      ids[i]=lattice?batch.cellId:colors[j]+colors[j+1]*256;
      depth[i]=(dist[j]+256*dist[j+1]+65536*dist[j+2])*far/16777215;
      const f=batch.indices[ids[i]];
      along[i]=lattice?f.side*(colors[j]+256*(colors[j+2]&15))/4095:
          f?.kind===0?f.u0+f.len*(colors[j+2]+256*colors[j+3])/65535:
          f?.kind===5?batch.data[ids[i]*STRIDE+20]+far*(2*(colors[j+2]+256*colors[j+3])/65535-1):NaN;
    }
    return {width:w,height:h,ids,depth,along,keys:batch.indices.map(f=>f?.id ?? null)};
  }
  startTiming() {
    if (!this.timer || this.liveTimer) return;
    const g=this.gl,q=this.queries;
    const disjoint=g.getParameter(this.timer.GPU_DISJOINT_EXT);
    while (q.length && (disjoint||g.getQueryParameter(q[0],g.QUERY_RESULT_AVAILABLE))) {
      const query=q.shift();
      if (!disjoint) this.gpuMs=g.getQueryParameter(query,g.QUERY_RESULT)/1e6;
      g.deleteQuery(query);
    }
    if (disjoint) this.gpuMs=null;
    if (q.length>5) return;
    const t=g.createQuery();
    g.beginQuery(this.timer.TIME_ELAPSED_EXT,t);q.push(t);
    this.liveTimer=true;
  }
  stopTiming() {
    if (!this.liveTimer) return;
    this.gl.endQuery(this.timer.TIME_ELAPSED_EXT);
    this.liveTimer=false;
  }
  dispose() {
    const g=this.gl;
    this.stopTiming();
    for (const q of this.queries) g.deleteQuery(q);
    for (const {program} of Object.values(this.programs)) g.deleteProgram(program);
    for (const {t} of Object.values(this.textures)) g.deleteTexture(t);
    for (const b of Object.values(this.buffers)) g.deleteFramebuffer(b);
    g.deleteVertexArray(this.vao);
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.useProgram(null);
  }
}
