'use strict';
// Exercise the actual programs, bindings and depth buffer at small resolution.
function validateGPU(R,app,g,check,glOk) {
  const M=R.math;
  const low={quality:'low',shadows:false,mode:'depth',near:.002,far:13,maxPixels:1000000};
  const camera={position:[0,0],yaw:0,pitch:0,fov:1.14,eyeHeight:1.34};
  const O=[0,0], exact={id:'rational',a:[15/37,-16/37],b:[15/37,16/37],top:2.5};
  const blank={floor:false,ceiling:false};
  const caps=[[-.32,.02],[.0,-.33],[.37,-.22],[.55,.09],[.34,.2],[.11,.018],[.08,.32],[-.24,.23]];
  const scenes=[
    ['analytical',{walls:[exact]},camera],
    ['pentagon',R.createTestScene(),{...camera,yaw:1.43,pitch:.343,position:[.038,-.086]}],
    ['pitched',{curvature:-2.25,rooms:[{vertices:Bcell(),floor:0,ceiling:3.4}],walls:[
      {id:'middle',a:[-.25,-.11],b:[.31,-.055],bottom:.86,top:1.03},
      {id:'tall',a:[-.26,.21],b:[.33,.11],bottom:.3,top:1.78}]},
      {...camera,position:[-.13,-.19],yaw:1.05,pitch:-.91,eyeHeight:1.11,fov:1.46}],
    ['concave',{curvature:-.36,slabs:[{id:'L',vertices:caps,z:.79}],objects:[
      {id:'box',position:[.35,-.03],height:1.17,width:.44,depth:.54,yaw:.26},
      {id:'prism',position:[.15,.25],height:1.6,width:.31,depth:.26,yaw:-.2}]},
      {...camera,position:[-.21,-.2],yaw:.41,pitch:-.63,eyeHeight:1.96,fov:1.37}],
    ['cylinders',{cylinders:[
      {id:'C1',position:[.4,.2],radius:.251,top:1.02},
      {id:'C2',position:[.54,-.11],radius:.23,bottom:.55,top:2.7},
      {id:'C3',position:[.31,-.49],radius:.12,top:1.38}]},
      {...camera,position:[-.13,-.052],pitch:-.26,fov:1.34}],
    ['vertical',{cylinders:[{position:[.032,-.006],radius:.255,top:.6}]},
      {...camera,pitch:-Math.PI*.5}],
    ['flat-limit',{...blank,curvature:-1e-14,planes:[{id:'flat-test',z:0,
      vertices:[[-5e-8,-5e-8],[5e-8,-5e-8],[0,5e-8]]}]},
      {...camera,pitch:-Math.PI/2,eyeHeight:1,fov:Math.PI/2}],
    ['flat-cap',{...blank,curvature:-1e-10,cylinders:[{position:[1e-5,0],radius:.5,bottom:-.01,top:0}]},
      {...camera,eyeHeight:1,yaw:.23783592745745,pitch:-.53229204834889}],
    ['annulus',{walls:[{...exact,annulus:{inner:.376,outer:.56}}]},
      {...camera,fov:1.5,pitch:-.064}],
    ['long',{curvature:-.72,walls:[{...exact,a:[.075,-.945],b:[.203,.962]}]},
      {...camera,position:[-.082,.21],pitch:.173,fov:1.84}],
    ['polar-clip',{walls:[{...exact,a:[-.19,-.04],b:[.42,.02]}]},
      {...camera,pitch:1.195,fov:1.752}],
    ['eye-inside',{...blank,cylinders:[{position:[0,0],radius:.6,top:1.77}]},
      {...camera,yaw:2.15,pitch:.395,fov:1.26}]
  ];
  function Bcell() { return R.builders.regularCell().vertices; }
  const summary={views:0,rays:0,missClass:0,proxyMismatch:0,keyMismatch:0,maxDepth:0,maxU:0,maxFarDepth:0,notes:[]};
  function note(kind,view,x,y,info) { if (summary.notes.length<5) summary.notes.push({kind,view,x,y,info}); }
  app.setOptions(low);
  for (const [name,s,c] of scenes) {
    app.setScene(s).resize(63,39);
    app.render(c,{time:0});
    const v=app.readVisibility();
    app.render(c,{options:{unbounded:true},time:0});
    const ref=app.readVisibility();
    glOk(name);
    const cpu=R.prepare(s);
    summary.views++;
    for (let y=0;y<v.height;y++) for (let x=0;x<v.width;x++) {
      const i=y*v.width+x;
      summary.rays++;
      const f=cpu.castRay(c,M.ray(c,x,y,v.width,v.height),low);
      const key=v.keys[v.ids[i]];
      if (key!==ref.keys[ref.ids[i]] || Math.abs(v.depth[i]-ref.depth[i])>2e-6) {
        summary.proxyMismatch++;note('proxy',name,x,y,[key,ref.keys[ref.ids[i]]]);
      }
      if (!!f !== !!v.ids[i]) {
        summary.missClass++;note('hit',name,x,y,[f?.id,key]); continue;
      }
      if (!f) continue;
      if (key!==f.id) {
        summary.keyMismatch++;note('id',name,x,y,[f.id,key]);continue;
      }
      const e=Math.abs(v.depth[i]-f.distance);
      summary.maxDepth=Math.max(summary.maxDepth,e);
      if (e>5e-4) note('depth',name,x,y,[v.depth[i],f.distance]);
      if (f.kind==='wall') summary.maxU=Math.max(summary.maxU,Math.abs(v.along[i]-f.u));
    }
  }
  function center() {
    const data=app.readVisibility(),i=Math.floor(data.width*data.height/2);
    return {s:data.depth[i],key:data.keys[data.ids[i]],u:data.along[i]};
  }
  const farTests=[];
  for (const r of [.05,.25,1.74,4,6,8,9.5,11]) {
    const foot=M.along(O,0,r);
    const wall={...exact,a:M.along(foot,Math.PI/2,-.5),b:M.along(foot,Math.PI/2,.5)};
    app.setScene({...blank,walls:[wall]}).render(camera);
    const got=center();
    check(got.key==='rational','Lost far wall '+r);
    summary.maxFarDepth=Math.max(summary.maxFarDepth,Math.abs(got.s-r));
    farTests.push([r,got.s,got.u]);
  }
  summary.far=farTests;
  // A shallow curvature can put a perfectly ordinary floor edge in the
  // cancellation interval of 1 - 2 exp(-2r)/(1 + exp(-2r)).
  const flatBoundary={tested:0,insideErrors:0,outsideErrors:0,notes:[]};
  const view45={...camera,pitch:-Math.PI/4,eyeHeight:.75};
  for (const k of [.001,.012,.019,.02,.025,.03,.038,.05,.08,.125,.2,.36,.48,.61]) {
    for (const delta of [2.5e-7,-9e-7]) {
      const K=-k*k;
      const a=M.along(O,0,.75+delta,K);
      const vertices=[M.along(a,-Math.PI/2,.25,K),M.along(a,Math.PI/2,.25,K),M.along(O,0,.45,K)];
      const s={...blank,curvature:K,planes:[{id:'edge',z:0,vertices}]};
      app.setScene(s).render(view45);
      const key=center().key;
      const expected=delta>0;
      check(!!app.pick()===expected,'Flat edge CPU classification');
      flatBoundary.tested++;
      if ((key==='edge')!==expected) {
        flatBoundary[expected?'insideErrors':'outsideErrors']++;
        flatBoundary.notes.push({k,delta,key});
      }
    }
  }
  summary.flatBoundary=flatBoundary;
  check(flatBoundary.insideErrors===0 && flatBoundary.outsideErrors===0,
    'Flat-limit floor boundary error '+JSON.stringify(flatBoundary));
  // A one-micrometre expansion of a wall can move the hit by a metre along a
  // grazing ray. Compare both sides of the cylinder and both wall endpoints.
  const grazing={samples:0,falseHits:0,missing:0,wrongDepth:0,maxValidError:0};
  app.resize(257,145);
  for (const flat of [false,true]) {
    const slice=flat?{walls:[{...exact,top:1.5}]}:
      {cylinders:[{id:'rim',position:[.8177540779702877,0],radius:1.25,bottom:0,top:1.5}]};
    app.setScene({...blank,...slice});
    for (const side of [-1,1]) for (const [height,pitch] of [
      [5e-7,0],[1.6e-6,8e-7],[1.6e-5,8e-6],[1.6e-4,8e-5],[1.6e-3,8e-4]]) {
      const pose={...camera,eyeHeight:(side>0?1.5:0)+side*height,pitch:-side*pitch,fov:1.2};
      app.render(pose);
      const vis=app.readVisibility(),y=vis.height>>1;
      for (let x=0;x<vis.width;x++) {
        const f=app.pick(x,y),i=y*vis.width+x;
        grazing.samples++;
        if (!!vis.ids[i]!==!!f) {grazing[f?'missing':'falseHits']++;continue;}
        if (!f) continue;
        const delta=Math.abs(vis.depth[i]-f.distance);
        if (delta>.00015) grazing.wrongDepth++;
        else grazing.maxValidError=Math.max(grazing.maxValidError,delta);
      }
    }
  }
  summary.grazing=grazing;
  check(!grazing.wrongDepth && !grazing.falseHits && !grazing.missing,
    'Nearly horizontal height clipping '+JSON.stringify(grazing));
  const horizon={tested:0,errors:0,byTilt:[]};
  const W=641,H=361,row=287,fov=1.2,ty=Math.tan(fov*.5);
  const yawPlate={id:'horizon',a:[.5363436039908245,-.3475797647185443],
    b:[.5363436039908245,.3475797647185443],bottom:0,top:1.5};
  app.setScene({...blank,walls:[yawPlate]}).resize(W,H);
  const nominal=Math.atan(((2*row+1-H)/H)*ty);
  for (const tilt of [-1e-8,0,1e-8]) {
    const cam={...camera,fov,pitch:nominal+tilt,eyeHeight:1.5};
    app.render(cam);
    const v=app.readVisibility();
    let good=0,wrong=0;
    for (let x=0;x<W;x++) {
      const should=!!app.pick(x,row);
      good+=Number(should);
      wrong+=Number(should!==!!v.ids[row*W+x]);
    }
    horizon.tested+=W;horizon.errors+=wrong;horizon.byTilt.push([tilt,good,wrong]);
  }
  summary.horizon=horizon;
  check(!horizon.errors && horizon.byTilt[0][1]===369 && horizon.byTilt[1][1]===369 && !horizon.byTilt[2][1],
    'Exact horizon residual error '+JSON.stringify(horizon));
  app.resize(63,39);
  const lattice={rays:0,hitDiff:0,continued:0,maxDistanceError:0,maxUError:0,variants:[],notes:[]};
  for (const [p,q,curvature,offset] of [[6,6,-1,0],[5,4,-2.25,1.78],[7,3,-.25,1.294],[8,4,-1,2.61]]) {
    const k=Math.sqrt(-curvature);
    const spec={p,q,doorWidth:R.builders.regularCell({p,q,curvature}).side*.512,
      bottom:0,top:3.4/k,doorHeight:2.21/k,id:'stacks'};
    const s={...blank,curvature,lattice:spec};
    const c={position:M.along(O,1.35,offset),yaw:1.6521,pitch:.083,eyeHeight:1.35/k,fov:1.327};
    const opts={near:.003,far:6.35/k};
    app.setScene(s).render(c,{options:opts});
    const v=app.readVisibility(),cpu=R.prepare(s);
    const start=lattice.hitDiff;
    for (let y=0;y<v.height;y++) for (let x=0;x<v.width;x++) {
      const i=y*v.width+x;
      const f=cpu.castRay(c,M.ray(c,x,y,v.width,v.height),opts);
      lattice.rays++;
      if (!!f!==!!v.ids[i]) {
        lattice.hitDiff++;
        if (lattice.notes.length<4) lattice.notes.push({p,q,x,y,expected:f?.distance,actual:v.depth[i]});
        continue;
      }
      if (!f) continue;
      if (f.transitions>0) lattice.continued++;
      lattice.maxDistanceError=Math.max(lattice.maxDistanceError,Math.abs(v.depth[i]-f.distance));
      lattice.maxUError=Math.max(lattice.maxUError,Math.abs(v.along[i]-f.u));
    }
    lattice.variants.push([p,q,curvature,lattice.hitDiff-start]);
  }
  // A centred, normally incident hit must oppose the ray on all four axes.
  // Check the twelve-bit chart incidence even if the depth did not change.
  lattice.cardinalNormals=[];
  app.setScene({...blank,lattice:{p:8,q:4,yaw:0,doorWidth:0}});
  for (const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    app.render({...camera,yaw},{options:{mode:'normal'},time:0});
    const rgb=sample().slice(0,3),expected=[-Math.cos(yaw),-Math.sin(yaw),0];
    check(rgb.every((v,i)=>Math.abs(v/127.5-1-expected[i])<.005),
      'Lattice normal at cardinal yaw '+yaw+' was '+rgb);
    lattice.cardinalNormals.push(rgb);
  }
  summary.lattice=lattice;
  // Horizontal mirror is an exact height isometry. The eye at z=1 is
  // reflected to z=−1. A wall at rho=2,z=1 appears at the reflected center.
  const footMirror=M.along([0,0],0,2);
  const reflectedWall={id:'mirror-wall',a:M.along(footMirror,Math.PI/2,-.53),
    b:M.along(footMirror,Math.PI/2,.53),bottom:.86,top:1.14,material:'tungsten'};
  app.setScene({walls:[reflectedWall],ceiling:false});
  app.render({...camera,eyeHeight:1,pitch:-Math.PI/4},{options:{mode:'lit',reflection:1,reflectionScale:1}});
  const mirrored=app.readVisibility({reflection:true}),mi=(mirrored.width*mirrored.height-1)/2;
  const primary=center();
  summary.reflection={main:primary.key,reflected:mirrored.keys[mirrored.ids[mi]],distance:mirrored.depth[mi]};
  check(primary.key==='floor' && summary.reflection.reflected==='mirror-wall' &&
    Math.abs(mirrored.depth[mi]-Math.sqrt(8))<1e-5,'Mirror geometry '+JSON.stringify(summary.reflection));
  app.setScene({ceiling:false,planes:[{id:'shelf',z:1}]}).render({...camera,eyeHeight:1,pitch:-Math.PI/4},
    {options:{mode:'lit',reflection:1,reflectionScale:1}});
  const shelf=app.readVisibility({reflection:true});
  summary.reflection.shelf=shelf.keys[shelf.ids[mi]];
  check(summary.reflection.shelf==='shelf' && Math.abs(shelf.depth[mi]-Math.sqrt(8))<1e-5,
    'Eye-height shelf disappeared from reflected camera');
  glOk('Mirror and primary readbacks');
  check(lattice.hitDiff===0 && lattice.maxDistanceError<.005 && lattice.maxUError<.007,
    'Lattice discrepancy '+JSON.stringify(lattice));
  const towardOrigin={...camera,eyeHeight:1,yaw:0};
  app.setOptions({mode:'shadow',shadows:true,shadowSize:512,shadowLights:1,pcf:true});
  function sample() {
    const pix=new Uint8Array(4);
    g.readPixels(Math.floor(g.drawingBufferWidth/2),Math.floor(g.drawingBufferHeight/2),1,1,g.RGBA,g.UNSIGNED_BYTE,pix);
    return Array.from(pix);
  }
  // Test the coordinates consumers see. These modes have no color tonemapping.
  // Compare modulo 1 since a quantized fraction can sit just across a UV seam.
  const deltaUV=(a,b)=>{const t=a-b;return Math.abs(t-Math.round(t));};
  const attributes={uv:0,normal:0,sidePixels:0,planePixels:0,remote:[]};
  for (const [name,s,c] of scenes) {
    if (!['cylinders','eye-inside','long','pitched','vertical'].includes(name)) continue;
    const cpu=R.prepare(s);
    app.setScene(s);
    function image(mode) {
      app.render(c,{options:{mode,shadows:false},time:0});
      const bytes=new Uint8Array(63*39*4);
      g.readPixels(0,0,63,39,g.RGBA,g.UNSIGNED_BYTE,bytes);
      return bytes;
    }
    const n=image('normal'),tex=image('uv');
    for (let y=0;y<39;y++) for (let x=0;x<63;x++) {
      const hit=cpu.castRay(c,M.ray(c,x,y,63,39),low);
      if (!hit) continue;
      const i=((38-y)*63+x)*4;
      for (let j=0;j<3;j++) attributes.normal=Math.max(attributes.normal,Math.abs(n[i+j]/127.5-1-hit.normal[j]));
      if (hit.kind==='cylinder' && hit.u!==null) {
        attributes.sidePixels++;
        attributes.uv=Math.max(attributes.uv,deltaUV(tex[i]/255,hit.u),deltaUV(tex[i+1]/255,hit.v));
      }
    }
    glOk('normal and UV '+name);
  }
  // Reference computation directly at the anchor, independent of re-basing.
  for (const [curvature,anchor,angle,eye] of [
    [-.25,[.22,-.19],.384,{...camera,position:[.1,.01],pitch:-1.08}],
    [-1,[-.45,.23],1.43,{...camera,position:[.41,.33],pitch:-.92}],
    [-2.25,[-.13,-.28],-2.7,{...camera,position:[.33,.34],pitch:-1.38}]
  ]) {
    const k=Math.sqrt(-curvature);
    app.setScene({curvature,ceiling:false,floor:{z:0,anchor,yaw:angle}}).render(eye,{options:{mode:'uv',shadows:false}});
    const bytes=new Uint8Array(63*39*4);
    g.readPixels(0,0,63,39,g.RGBA,g.UNSIGNED_BYTE,bytes);
    for (let y=0;y<39;y+=2) for (let x=0;x<63;x+=2) {
      const d=M.ray(eye,x,y,63,39),s=-eye.eyeHeight/d[2];
      if (s<0 || s>6.5) continue;
      const p=M.rayPoint(eye,d,s,curvature).position;
      const a=M.bearing(anchor,p)-angle;
      const sh=Math.sinh(k*M.distance(anchor,p,curvature)),X=sh*Math.cos(a);
      const U=Math.asinh(X)/k,V=Math.asinh(sh*Math.sin(a)/Math.hypot(1,X))/k;
      const i=((38-y)*63+x)*4;
      attributes.planePixels++;
      attributes.uv=Math.max(attributes.uv,deltaUV(bytes[i]/255,U),deltaUV(bytes[i+1]/255,V));
    }
  }
  for (const [U,r] of [[16.318,0],[16.318,9],[-16.713,9],[-16.713,0]]) {
    const eye={...camera,position:[Math.tanh(U*.5),0],yaw:U<0?0:Math.PI,eyeHeight:1,pitch:-Math.atan2(1,r)};
    app.setScene({ceiling:false}).render(eye,{options:{mode:'uv',shadows:false}});
    const u=sample()[0]/255,expected=U-Math.sign(U)*r;
    attributes.remote.push([U,r,u]);
    attributes.uv=Math.max(attributes.uv,deltaUV(u,expected));
  }
  check(attributes.uv<.003 && attributes.normal<.005,'Attribute discrepancy '+JSON.stringify(attributes));
  summary.attributes=attributes;
  // Same physical pose, first in the entrance chart and then in a
  // neighbouring chart. Include the nonperiodic lamp, floor and bookcases.
  const transfer={pixels:0,wrongId:0,maxDepth:0,maxUV:0,colorChanged:0,maxColor:0,meanColor:0,shadowMean:0,shadowMax:0,notes:[]};
  function transferImage(scene,eye) {
    const opts={quality:'medium',mode:'uv',shadows:false,maxPixels:1e6,far:8.2,
      reflection:0,aperture:0,bloom:0,grain:0,contact:0};
    app.resize(83,47).setScene(scene).render(eye,{options:opts,time:.125});
    const data=app.readVisibility();
    const read=()=>{
      const bytes=new Uint8Array(83*47*4);
      g.readPixels(0,0,83,47,g.RGBA,g.UNSIGNED_BYTE,bytes);return bytes;
    };
    const uv=read();
    app.render(eye,{options:{...opts,mode:'lit'},time:.125});
    const rgb=read();
    app.render(eye,{options:{...opts,mode:'lit',shadows:true,shadowSize:256},time:.125});
    const shadow=read();
    return {data,uv,rgb,shadow};
  }
  for (const [az,walk,view] of [[Math.PI/2,1.32,-1.54],[Math.PI/2+.073,1.44,1.76],
    [Math.PI/2-.018,3.51,-1.448],[Math.PI/6+.041,1.571,1.039]]) {
    const study=FPScenes.library(-1);
    const c={...study.camera,position:M.along(O,az,walk),yaw:view,pitch:-.415};
    const alternate=study.chart.rebase(c);
    check(alternate.transitions>=1,'Missing archive transition');
    const a=transferImage(study.scene,c),b=transferImage(study.chartScene(),alternate);
    for (let i=0;i<a.data.ids.length;i++) {
      transfer.pixels++;
      if (transfer.notes.length<8 && (a.data.keys[a.data.ids[i]]!==b.data.keys[b.data.ids[i]] ||
          Math.abs(a.data.depth[i]-b.data.depth[i])>.0005)) {
        transfer.notes.push([walk,i%83,Math.floor(i/83),a.data.keys[a.data.ids[i]],b.data.keys[b.data.ids[i]],
          a.data.depth[i],b.data.depth[i],a.data.along[i],b.data.along[i]]);
      }
      if (a.data.keys[a.data.ids[i]]!==b.data.keys[b.data.ids[i]]) {transfer.wrongId++;continue;}
      transfer.maxDepth=Math.max(transfer.maxDepth,Math.abs(a.data.depth[i]-b.data.depth[i]));
      for (let j=0;j<3;j++) {
        const t=4*i+j;
        if (j<2) transfer.maxUV=Math.max(transfer.maxUV,deltaUV(a.uv[t]/255,b.uv[t]/255));
        const diff=Math.abs(a.rgb[t]-b.rgb[t]);
        if (diff>1) transfer.colorChanged++;
        transfer.maxColor=Math.max(transfer.maxColor,diff);
        transfer.meanColor+=diff;
        const sh=Math.abs(a.shadow[t]-b.shadow[t]);
        transfer.shadowMax=Math.max(transfer.shadowMax,sh);
        transfer.shadowMean+=sh;
      }
    }
  }
  transfer.meanColor/=transfer.pixels*3;
  transfer.shadowMean/=transfer.pixels*3;
  check(transfer.wrongId===0 && transfer.maxDepth<.0005 && transfer.meanColor<.8 &&
    transfer.maxUV<.012 && transfer.shadowMean<.8,
    'Rebase disagreement '+JSON.stringify(transfer));
  summary.transfer=transfer;
  glOk('Archive chart transition');
  app.resize(63,39);
  const tilted={a:[.9491791801682888,-.030805805861905098],b:[.9814675868531383,.011488805882777429],bottom:0,top:2};
  app.setScene({...blank,walls:[tilted],lights:[{id:'lamp',position:O,z:1,range:6,shadow:true}]});
  app.render(towardOrigin);
  summary.selfShadow=sample()[0];
  check(summary.selfShadow===255,'Oblique self-shadow regression, got '+summary.selfShadow);
  const shadow=[];
  for (const [bottom,top] of [[1.45,1.55],[2,2.1]]) {
    const s={walls:[{...exact,bottom,top}],ceiling:false,
      lights:[{id:'lamp',position:[.6,0],z:3,range:5,shadow:true}]};
    app.setScene(s).render({...towardOrigin,pitch:-Math.PI/2});
    shadow.push(sample()[0]);
    const cached=app.render({...towardOrigin,pitch:-Math.PI/2});
    check(!cached.rasterized && cached.shadowUpdates===0,'Camera cache miss');
    app.setLight('lamp',{intensity:2});
    check(app.render({...towardOrigin,pitch:-Math.PI/2}).shadowUpdates===0,'Energy update invalidated shadow');
    app.setLight('lamp',{height:2.74});
    check(app.render({...towardOrigin,pitch:-Math.PI/2}).shadowUpdates===1,'Height update did not invalidate shadow');
    app.setLight('lamp',{shadowYaw:1.022});
    check(app.render({...towardOrigin,pitch:-Math.PI/2}).shadowUpdates===1,'Shadow frame change ignored');
  }
  summary.wallShadow=shadow;
  check(shadow[0]===0 && shadow[1]===255,'Incorrect height test '+shadow);
  const coord=M.along(O,0,Math.log(2)+.01);
  app.setScene({...blank,walls:[exact],lights:[{position:coord,z:1,range:6,haze:1,color:'#ffffff'}]});
  app.render(towardOrigin,{options:{mode:'lit',haze:true}});
  const lampOn=sample();
  app.render(towardOrigin,{options:{mode:'lit',haze:false}});
  const lampOff=sample();
  check(lampOn.join()===lampOff.join(),'Halo leaks through opaque wall');
  app.render(towardOrigin,{options:{far:.5}});
  check(app.pick()===null,'Pick far mismatch');
  function fails(fn,label) {
    let thrown=false;
    try { fn(); } catch { thrown=true; }
    check(thrown,'Expected error for '+label);
  }
  app.setOptions({far:8});
  fails(()=>app.readVisibility(),'stale visibility after far change');
  check(app.pick()?.id==='rational','Stale projection interval in pick');

  // Changing an unrelated, hidden object must retain runtime values, the
  // actual door opening and the disabled lamp. Compare the entire lit image.
  const gatePoint=M.along(O,0,.31);
  const shutter={id:'shutter',a:M.along(gatePoint,Math.PI/2,-.45),b:M.along(gatePoint,Math.PI/2,.45)};
  const editable={...blank,doors:[shutter],walls:[{...exact,id:'dial',material:'gauge',interactive:true}],
    objects:[{id:'slider',position:[-.3,-.012],height:2,width:.19,depth:.2,material:'steel'}],
    lights:[{id:'lamp',position:O,z:1,shadow:true,color:'#60acfa',intensity:.32}]};
  app.setScene(editable).setOptions({mode:'lit',grain:0,contact:0,far:7,exposure:1.4}).resize(101,73);
  const sceneString=JSON.stringify(editable);
  const eye={...towardOrigin,eyeHeight:1.34};
  const pixels=()=>{
    const a=new Uint8Array(g.drawingBufferWidth*g.drawingBufferHeight*4);
    g.readPixels(0,0,g.drawingBufferWidth,g.drawingBufferHeight,g.RGBA,g.UNSIGNED_BYTE,a);
    return a;
  };
  app.render(eye,{time:0});check(center().key==='shutter','State test missing closed door');
  app.setDoor('shutter',1).setLight('lamp',{enabled:false}).render(eye,{time:0});
  const before=pixels();
  const valueUpdate=app.setValue('dial',1.74).render(eye,{time:0});
  check(!valueUpdate.rasterized && valueUpdate.surfaceUpdates>0 && !valueUpdate.shadowUpdates,
    'A needle should only change surface attributes');
  const reference=pixels();
  const needlePixels=reference.reduce((v,t,i)=>v+(t!==before[i]),0);
  check(needlePixels>0,'Instrument value had no visual effect');
  app.setValue('dial',1.74+2*Math.PI*1e7).render(eye,{time:0});
  check(pixels().every((v,i)=>v===reference[i]),'Long-running instrument lost its phase');
  app.setValue('dial',1.74);
  const retained=app.setObject('slider',{pos:[-.25,.05]}).render(eye,{time:0});
  check(retained.activeLights===0 && center().key==='dial' && app.pick().id==='dial','Door or lamp reset during edit');
  check(pixels().every((v,i)=>v===reference[i]),'Object update reset instrument or changed visible geometry');
  const submitted=app.render({scene:editable,camera:eye,time:0});
  check(!submitted.rasterized && !submitted.activeLights && app.pick().id==='dial' &&
    pixels().every((v,i)=>v===reference[i]),'Submitting the same external scene erased runtime state');
  app.setObject('slider',{position:[.153,0]}).render(eye,{time:0});
  check(center().key==='slider' && app.pick().id==='slider','Structural edit missing');
  const stable=app.getStats().frames;
  fails(()=>app.setObject('slider',{position:[1.1,0]}),'outside disk');
  fails(()=>app.setObject('slider',{material:'absent'}),'unknown material');
  fails(()=>app.setLight('lamp',{color:'nope'}),'malformed color');
  fails(()=>app.setObject('unknown',{}),'missing id');
  fails(()=>app.setOptions({curvature:0}),'flat curvature');
  fails(()=>app.setScene({walls:[{a:O,b:[2,2]}]}),'bad scene');
  fails(()=>app.setScene({doors:[{...editable.doors[0],open:1,annulus:{inner:1,outer:1}}]}),'invalid retracted door');
  check(center().key==='slider' && app.pick().id==='slider' && stable===app.getStats().frames,'Invalid edit damaged last frame');
  const resumed=app.render(eye,{time:0});
  check(!resumed.rasterized && resumed.activeLights===0,'Invalid edit polluted caches');
  check(JSON.stringify(editable)===sceneString,'Input data mutated');
  app.setObject('slider',{visible:false}).setOptions({curvature:-.25}).render(eye,{time:0});
  check(center().key==='dial' && Math.abs(center().s-2*Math.log(2))<1e-5 && app.getStats().activeLights===0,
    'Curvature change lost dynamic state');
  app.setOptions({curvature:null});
  const lamps=[0,1,2].map(i=>({id:i,position:M.along(O,0,(i-1)*.65),z:1.1,shadow:true,intensity:1}));
  app.setScene({lights:lamps}).setOptions({mode:'shadow',shadowSize:128,shadowLights:2,maxLights:2});
  const at=x=>({...eye,position:M.along(O,0,x)});
  const swaps=[-.31,.31,.4,-.23].map(x=>app.render(at(x),{time:0}).shadowUpdates);
  check(swaps.join()==='2,1,0,1','Shadow slot churn '+swaps);
  summary.transactions={needleChannels:needlePixels,shadowUpdates:swaps,rollback:true,preservedSceneIdentity:true};
  app.setOptions(low).resize(63,39);
  glOk('Dynamic update and rollback');
  app.setScene({...blank,walls:[{a:M.along(O,1e-7,.8),b:M.along(O,1.05e-7,1.8),top:3}]});
  app.render(towardOrigin);
  check(!center().key,'Near-radial wall extension created ghost geometry');
  app.setScene(R.createTestScene());
  for (const mode of R.modes) {
    app.render(camera,{options:{mode}});
    glOk('view '+mode);
  }
  check(summary.proxyMismatch===0,'Proxy failure '+JSON.stringify(summary));
  check(summary.missClass===0 && summary.keyMismatch===0,'Hit mismatch '+JSON.stringify(summary));
  check(summary.maxDepth<.0005 && summary.maxU<.0005 && summary.maxFarDepth<.00008,'Geometry error '+JSON.stringify(summary));
  return summary;
}
