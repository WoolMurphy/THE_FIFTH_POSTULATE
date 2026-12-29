'use strict';
// Translate a lamp + test card along the principal geodesic. In a parallel
// frame the incident ray, BRDF and distance are identical at all stations.
// Deliberately use one centred pixel, a homogeneous material, clamped texture
// footprint, zero fog and no post blur. This isolates radial cancellation.
function validateLight(R,app,g,check,glOk) {
  const M=R.math,O=[0,0],eye={position:O,yaw:0,pitch:0,eyeHeight:1.5,fov:1.24};
  const opts={quality:'low',mode:'lit',near:.002,far:32,fogDensity:0,exposure:1,ambient:0,
    aa:0,aperture:0,bloom:0,vignette:0,grain:0,contact:0,occlusion:0,reflection:0,haze:false,
    maxLights:2,flashlight:false,volumeSamples:0,shadows:false,resolutionScale:1};
  app.setOptions(opts).resize(9,9);
  const report={radii:[5,8,10,11,12,13,14,15,16,17,18],rows:[],maxPathError:0,maxDrift:0};
  for (const angle of [0,.59]) {
    const row=[];
    for (const r of report.radii) {
      const center=M.along(O,0,r);
      const card={id:'card',a:M.along(center,-Math.PI/2,.45),b:M.along(center,Math.PI/2,.45),
        top:3,material:{base:'matte',color:'#dddddd',roughness:1,metalness:0}};
      const position=M.along(center,Math.PI+angle,.42);
      const lamp={position,z:1.5,haze:0,radius:.13,range:2.0,intensity:.117,color:'#ffffff'};
      // An off-axis narrow cone also tests the reverse logarithm at the lamp.
      if (angle) lamp.spot={yaw:M.bearing(position,center),angle:.33,inner:.27};
      app.setScene({floor:false,ceiling:false,walls:[card],lights:[lamp]});
      app.render(eye,{time:.25});
      const c=new Uint8Array(4);
      g.readPixels(4,4,1,1,g.RGBA,g.UNSIGNED_BYTE,c);
      const v=app.readVisibility();
      check(v.keys[v.ids[40]]==='card','Light target missed at '+r);
      report.maxPathError=Math.max(report.maxPathError,Math.abs(v.depth[40]-r));
      row.push(c[0]);
      report.maxDrift=Math.max(report.maxDrift,Math.abs(c[0]-row[0]));
    }
    report.rows.push(row);
    check(row[0]>24 && row[0]<230,'Light test outside dynamic range');
  }
  check(report.maxDrift<=3 && report.maxPathError<.0001,
    'Lamp and test card drifted '+JSON.stringify(report));
  // F(p)=(c+exp(i alpha)*p)/(1+conj(c)*exp(i alpha)*p),
  // c=.61-.42i, alpha=.45. Directions move by arg(F') at each
  // individual base point. The wall deliberately crosses the shadow seam.
  const shifted=(m,z,blocked,incorrect=false)=>{
    const c=m?[.61,-.42]:O,yaw=m ? .45 : 0;
    const ground={z,anchor:c,yaw,material:'floor'};
    const screen={a:m?[.8185852052762344,-.3832817709221665]:[.5927531043179496,.022198835917311355],
      b:m?[.8473051125502278,-.35682481045787706]:[.6666178722429666,.13741194148702465],
      bottom:z+.55,top:z+1.25};
    const phase=m?-.29249530958858466:0;
    const lamp={position:m?[.7821872721794474,-.2798858080386494]:[.42,.29],z:z+1.8,
      shadow:true,shadowYaw:2.1447356607760226+phase,range:6,radius:.14,intensity:18,
      color:'#ffffff',scatter:4,haze:0,spot:{yaw:-.9818569928137703+(incorrect?yaw:phase),
        pitch:-.8118797391361036,angle:.32,inner:.18}};
    const camera={position:c,yaw,pitch:-.5404195002705842,eyeHeight:z+1.35,fov:1.12};
    app.setScene({floor:ground,ceiling:false,lights:[lamp],walls:blocked?[screen]:[]});
    const value=(mode,volumeSamples=8)=>{
      app.render(camera,{time:.25,options:{mode,volumeSamples}});
      const px=new Uint8Array(4);
      g.readPixels(128,80,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
      return px[0];
    };
    const values=[value('shadow'),value('scatter'),value('scatter',16),value('lit')];
    const v=app.readVisibility();
    check(Math.abs(v.depth[128+80*257]-2.6239283526803856)<.00001,'Lifted plane depth');
    if (!incorrect) {
      const expected=blocked?[0,42,40]:[255,64,61];
      check(expected.every((v,i)=>Math.abs(v-values[i])<=1),'Seam/spot mismatch '+JSON.stringify({m,z,blocked,values}));
    }
    return values;
  };
  app.resize(257,161).setOptions({...opts,far:8,shadows:true,shadowSize:512,shadowLights:1,
    fogDensity:.19,anisotropy:.3,pcf:true,ambient:.12});
  const sets=report.lampFrames=[];
  for (const blocked of [false,true]) {
    const base=shifted(false,0,blocked),step=shifted(true,0,blocked);
    const up=shifted(true,1e8,blocked),down=shifted(true,-1e8,blocked);
    for (const v of [step,up,down]) {
      check(v.every((x,i)=>Math.abs(x-base[i])<=1),'Moved lamp not invariant '+[v,base]);
    }
    sets.push({blocked,base,step,up,down});
  }
  report.wrongPhase=shifted(true,0,false,true);
  check(report.wrongPhase[1]===0 && report.wrongPhase[2]===0,'Wrong local phase was not detected');
  // The surface differential is capped at 26 curvature radii, but the light
  // direction must still be vertical above a more distant target.
  app.setOptions(opts).resize(9,9);
  report.longLight=[];
  for (const K of [-1,-4]) {
    const camera={...eye,eyeHeight:1,pitch:-Math.atan2(1,14)};
    const position=[Math.tanh(Math.sqrt(-K)*7),0];
    const lamp={position,z:1,range:4,radius:.1,haze:0,color:'#ffffff',intensity:7,
      spot:{yaw:0,pitch:-Math.PI/2,angle:.32,inner:.2}};
    app.setScene({curvature:K,floor:{z:0,material:'matte'},ceiling:false,lights:[lamp]});
    app.render(camera,{time:0});
    const px=new Uint8Array(4);
    g.readPixels(4,4,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
    report.longLight.push(px[0]);
  }
  check(report.longLight[0]>20 && Math.abs(report.longLight[0]-report.longLight[1])<=1,
    'Lighting distance was clipped to the material range '+report.longLight);
  glOk('Lighting invariance');
  return report;
}

function polarProbe(R,app,g) {
  const out=[];
  const eye={position:[0,0],yaw:0,pitch:-Math.PI/2,fov:1.14,eyeHeight:1};
  const wall={a:[15/37,-16/37],b:[15/37,16/37],bottom:1.45,top:1.55};
  const lamp={position:[.6,0],z:3,range:5,shadow:true};
  const o={quality:'low',mode:'shadow',near:.002,far:13,shadows:true,shadowSize:512,shadowLights:1,pcf:true};
  app.setOptions(o).resize(63,39);
  for (const yaw of [0,Math.PI/2,Math.PI,.2]) {
    app.setScene({walls:[wall],ceiling:false,lights:[{...lamp,shadowYaw:yaw}]});
    const stats=app.render(eye,{time:0});
    const sample=(mode,patch={})=>{
      app.render({...eye,...patch},{time:0,options:{mode}});
      const p=new Uint8Array(4);g.readPixels(31,19,1,1,g.RGBA,g.UNSIGNED_BYTE,p);return Array.from(p).slice(0,3);
    };
    const center=sample('shadow')[0],off=sample('shadow',{yaw:.7,pitch:-1.5707})[0];
    const visual=sample('lit'),normal=sample('normal');
    const glb=app.gpu;
    const layers=[];
    for(const depth of [false,true]) {
      const w=512,h=256;
      if(!depth) g.bindFramebuffer(g.FRAMEBUFFER,glb.buffers.shadow);
      else {
        if(glb.storage('packedDepth',w,h))glb.target('read','packedDepth');
        const u=glb.use('read','read',w,h);glb.bind(u.uDepth,'shadow',0);g.drawArrays(g.TRIANGLES,0,3);
      }
      const p=new Uint8Array(4*w*h);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,p);
      const row=Math.floor((.5+Math.atan2(-3,Math.log(4))/Math.PI)*h);
      const col=Math.floor((1-yaw/(2*Math.PI))*w)%w;
      layers.push(Array.from({length:7},(_,i)=>{
        const j=4*(w*(row+i-3)+col),code=p[j]+256*p[j+1]+65536*p[j+2];
        return depth?+(5*code/16777215).toFixed(3):code;
      }));
    }
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    out.push({yaw,center,off,visual,normal,layers,shadowLights:stats.shadowUpdates});
  }
  return out;
}
