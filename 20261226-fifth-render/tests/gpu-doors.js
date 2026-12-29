'use strict';
// Differential test of dirty-region rendering. Compare raw G-buffer codes,
// DEPTH_COMPONENT24 (via the pack shader), both shadow slots and final color.
// Both paths drive the same user API. All private access below is readback.
function validateDoorCache(R,app,g,check,glOk) {
  const report={pairs:0,pixels:0,bytes:0,unequalBytes:0,partialPrimary:0,partialMirror:0,partialShadow:0,
    minCandidates:1e9,maxCandidates:0,examples:[]};
  const opt={quality:'high',mode:'lit',curvature:null,resolutionScale:1,shadows:true,shadowSize:96,
    near:.002,far:7,reflection:.8,reflectionScale:.72,reflectionZ:0,shadowLights:2,maxLights:4,
    contact:.3,volumeSamples:4,fogDensity:.1,flashlight:false,unbounded:false,grain:0};
  const camera={position:[0,0],yaw:0,pitch:-.16,fov:1.1,eyeHeight:1.22};
  const backend=app.gpu;
  const capture=()=>{
    const images={};
    const rgba=(key,w,h)=>{
      const pixels=new Uint8Array(4*w*h);
      g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,pixels);
      images[key]=pixels;
    };
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    rgba('color',g.drawingBufferWidth,g.drawingBufferHeight);
    for (const [fb,depth] of [['geometry','depth'],['mirrorGeo','mirrorDepth'],['shadow','shadow']]) {
      const {w,h}=backend.textures[depth];
      g.bindFramebuffer(g.FRAMEBUFFER,backend.buffers[fb]);
      rgba(fb+'-tags',w,h);
      if (backend.storage('packedDepth',w,h)) backend.target('read','packedDepth');
      const u=backend.use('read','read',w,h);
      backend.bind(u.uDepth,depth,0);
      g.drawArrays(g.TRIANGLES,0,3);
      rgba(fb+'-depth',w,h);
    }
    g.bindFramebuffer(g.FRAMEBUFFER,null);glOk('Door readback');
    return images;
  };
  function compare(a,b,tag) {
    report.pairs++;
    for (const [name,buffer] of Object.entries(a)) {
      const other=b[name];
      check(buffer.length===other.length,'Door readback dimensions '+tag);
      report.pixels+=buffer.length/4;
      report.bytes+=buffer.length;
      for (let i=0;i<buffer.length;i++) if (buffer[i]!==other[i]) {
        if (report.examples.length<4) report.examples.push([tag,name,i,buffer[i],other[i]]);
        report.unequalBytes++;
      }
    }
  }
  const gate={id:'gate',a:[.29,-.178],b:[.29,.178],top:2.31,open:1};
  const off={id:'off',a:[.16,.24],b:[.38,.26],top:2.22,open:1,mode:'slide'};
  const lamps=[{id:'key',position:[.05,0],z:2.18,shadow:true,shadowYaw:Math.PI,scatter:.28},
    {id:'rim',position:[.53,.15],z:1.7,shadow:true,shadowYaw:1.49}];
  const panels=Array.from({length:124},(_,i)=>{
    const y=-.23+.46*i/124;
    return {id:'back.'+i,a:[.56,y],b:[.56,y+.0037],top:2.7,material:i%2?'steel':'green'};
  });
  const scenes=[
    {walls:panels,doors:[{...gate,mode:'split'},off],lights:lamps},
    {doors:[{...gate,mode:'lift'},off],lights:lamps,
      lattice:{p:6,q:6,bottom:0,top:3.4,doorWidth:.88,doorHeight:2.35,cellUV:true}},
    {walls:[{a:[.6,-.28],b:[.6,.28],id:'panel',top:3.1,material:'gauge'}],
      doors:[{...gate,mode:'slide',annulus:{outer:.56,inner:.16}},off],lights:lamps},
    FPScenes.atrium(-1).scene
  ];
  const series=[0,.002,.19,.53,.96,1,.47,.97,0,1];
  for (const [j,scene] of scenes.entries()) {
    const data=[];
    for (const cacheDoors of [false,true]) {
      const base=scene.camera ?? camera;
      app.setScene(scene).setOptions({...opt,cacheDoors,reflectionZ:0}).resize(103,61);
      app.highlight(null).render(base,{time:.125});
      for (const [i,state] of series.entries()) {
        app.setDoor('gate',state);
        if (j<3) app.setDoor('off',i<2?1:series[(3*i+2)%series.length]);
        if (j===2 && i===2) app.setValue('panel',1.7).highlight('panel');
        if (j===2 && i===4) app.highlight(null);
        if (j===2 && i===6) app.setLight('rim',{z:1.93});
        if (j===2 && i===8) app.setOptions({shadowSize:128});
        const eye=i===7?{...base,yaw:base.yaw-.14}:base;
        const before=app.pick(undefined,undefined,eye);
        let staleRejected=false;
        try {app.readVisibility();} catch {staleRejected=true;}
        check(staleRejected,'Stale gate accepted');
        const stats=app.render({scene,camera:eye,time:.125});
        check(before?.id===app.pick()?.id,'Picking before render used stale door points');
        report.minCandidates=Math.min(report.minCandidates,stats.visibleCandidates);
        report.maxCandidates=Math.max(report.maxCandidates,stats.visibleCandidates);
        const image=capture();
        if (cacheDoors) {
          compare(data[i],image,j+'/'+i);
          report.partialPrimary+=Number(stats.primaryCoverage<1);
          report.partialMirror+=Number(stats.mirrorCoverage<1);
          report.partialShadow+=Number(stats.shadowRebuilds<2 && stats.shadowCoverage<2);
        } else data.push(image);
      }
    }
  }
  check(report.unequalBytes===0,'Dirty gate mismatch '+JSON.stringify(report));
  check(report.partialPrimary>10 && report.partialMirror>10 && report.partialShadow>20,
    'Door cache was not exercised '+JSON.stringify(report));
  app.highlight(null).setOptions({cacheDoors:true});
  return report;
}
