'use strict';
function validateLines(R,app,g,check,glOk) {
  const M=R.math,pi=Math.PI,w=97,h=61;
  const report={rays:0,hits:0,missClass:0,proxyMismatch:0,maxDepth:0,maxU:0,critical:0,
    maxCriticalError:0,criticalWrong:0,criticalRows:[],examples:[]};
  const opts={quality:'low',mode:'depth',resolutionScale:1,shadows:false,curvature:null,unbounded:false,near:.002,far:9};
  app.setOptions(opts).resize(w,h);
  const scenes=[
    {curvature:-1,a:[.21,.04],b:[.36,-.42],cam:[-.25,.2],yaw:-.45,pitch:.17},
    {curvature:-.25,a:[-.32,.31],b:[.39,.52],cam:[.35,-.26],yaw:2.08,pitch:.31},
    {curvature:-2.25,a:[.52,.2],b:[-.5,.28],cam:[.37,.59],yaw:-1.21,pitch:-.76},
    {curvature:-.7,a:[-.03,-.1],b:[-.05,.08],cam:[-.12,.52],yaw:.28,pitch:.03},
    {curvature:-1,a:[.31,.42],b:[.54,.38],cam:[.03,.42],yaw:.7,pitch:1.49},
    {curvature:-1,a:[.13,.28],b:[.14,.38],cam:[.36,.48],yaw:2.68,pitch:-1.31},
    {curvature:-1,a:[.23,-.2],b:[.23,.2],cam:[0,0],yaw:pi,pitch:0},
    {curvature:-4,a:[.86,.12],b:[.78,.47],cam:[.28,-.4],yaw:1.16,pitch:0}
  ];
  for (const [index,f] of scenes.entries()) {
    const {curvature,a,b,cam:position,yaw,pitch}=f;
    const line={id:'infinite',a,b,bottom:-1.4,top:3.39,uOffset:-.27,material:'gauge'};
    const s={curvature,floor:false,ceiling:false,lines:[line]};
    const camera={position,yaw,pitch,eyeHeight:1.15,fov:1.49};
    app.setScene(s).render(camera,{time:0});
    const v=app.readVisibility();
    app.render(camera,{time:0,options:{unbounded:true}});
    const ref=app.readVisibility(),oracle=R.prepare(s);
    for (let i=0;i<w*h;i++) {
      const dir=M.ray(camera,i%w,Math.floor(i/w),w,h);
      const p=oracle.castRay(camera,dir,{near:opts.near,far:opts.far});
      const key=v.keys[v.ids[i]],other=ref.keys[ref.ids[i]];
      report.rays++;
      if (key!==other || v.depth[i]!==ref.depth[i]) report.proxyMismatch++;
      if (!!p!==!!key) {
        report.missClass++;
        if (report.examples.length<4) report.examples.push([index,i,p?.id,key,p?.distance,v.depth[i]]);
      } else if (p) {
        report.hits++;
        report.maxDepth=Math.max(report.maxDepth,Math.abs(p.distance-v.depth[i]));
        report.maxU=Math.max(report.maxU,Math.abs(p.u-v.along[i]));
      }
    }
  }
  check(report.hits>3500 && !report.missClass && !report.proxyMismatch && report.maxDepth<.00013 &&
    report.maxU<.00019,'Line image differs '+JSON.stringify(report));
  // Arrange a limiting parallel on each pixel. The row need not be horizontal
  // in NDC. Pitch is chosen so the targeted pixel ray has zero vertical speed.
  const a=[0,Math.tanh(.525)],b=M.along(a,0,.33),Pi=2*Math.atan(Math.exp(-1.05));
  const fov=1.47;
  app.setScene({floor:false,ceiling:false,lines:[{id:'limit',a,b,top:2.5}]}).setOptions({far:19});
  for (const [x,y] of [[48,30],[0,0],[96,60],[73,7],[16,50]]) {
    const pitch=-Math.atan((h-2*y-1)/h*Math.tan(fov/2));
    const ray=M.ray({yaw:0,pitch,fov},x,y,w,h);
    const offset=Math.atan2(ray[1],ray[0]);
    for(const sign of [-1,1]) {
      const row=[];
      for (const margin of [-1e-8,-1e-10,0,1e-10,1e-8,.0002]) {
        const yaw=pi/2+sign*(Pi-margin)-offset;
        const camera={position:[0,0],yaw,pitch,fov,eyeHeight:1.15};
        const expected=margin>0?Math.atanh(Math.tanh(1.05)/Math.cos(Pi-margin)):null;
        app.render(camera,{time:0});
        const v=app.readVisibility(),i=y*w+x;
        report.critical++;
        if (!!v.ids[i]!==!!expected) report.criticalWrong++;
        if (expected && v.ids[i]) report.maxCriticalError=Math.max(report.maxCriticalError,Math.abs(v.depth[i]-expected));
        row.push(v.ids[i]?+v.depth[i].toFixed(6):null);
      }
      report.criticalRows.push([x,y,sign,row]);
    }
  }
  check(!report.criticalWrong && report.maxCriticalError<.006,'Line critical rays '+JSON.stringify(report));
  // Crossing a sheet in front of a ground point must shadow that point even
  // when the hit lies outside the defining segment [a,b].
  const downward={position:[.42,-.24],yaw:0,pitch:-pi/2,eyeHeight:1.33};
  const sheet={id:'barrier',a:[0,.22],b:[0,.31],top:2.45};
  const light={position:[-.46,-.26],z:1.72,range:6,shadow:true,shadowYaw:-pi};
  app.setOptions({mode:'shadow',shadows:true,shadowLights:1,shadowSize:256,far:9});
  report.shadow=[];
  for(const use of [false,true]) {
    app.setScene({floor:0,ceiling:false,lights:[light],lines:use?[sheet]:[]}).render(downward);
    const px=new Uint8Array(4);
    g.readPixels(w>>1,h>>1,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
    report.shadow.push(px[0]);
  }
  check(report.shadow.join()==='255,0','Infinite shadow '+report.shadow);
  glOk('Complete geodesic sheets');
  return report;
}
