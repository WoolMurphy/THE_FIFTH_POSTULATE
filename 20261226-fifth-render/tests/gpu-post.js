'use strict';
function validatePost(R,app,g,check,glOk) {
  const M=R.math,O=[0,0],w=97,h=55;
  const eye={position:O,yaw:0,pitch:0,eyeHeight:1.2,fov:1.24};
  const foot=M.along(O,0,.8);
  // A subpixel golden lamp ending exactly halfway across the centre column.
  const card={id:'lamp',a:foot,b:M.along(foot,Math.PI/2,.7),bottom:.74,top:1.66,material:'tungsten'};
  const options={mode:'lit',quality:'medium',near:.002,far:6,fogDensity:0,exposure:1,
    fogColor:'#000000',ambient:0,aa:1,grain:0,bloom:0,vignette:0,contact:0,
    reflection:0,occlusion:0,aperture:0,flashlight:false,shadows:false,resolutionScale:2};
  app.setScene({floor:false,ceiling:false,walls:[card]}).setOptions(options).resize(w,h);
  const draw=extra=>{
    const stats=app.render(eye,{time:0,options:extra});
    const rgba=new Uint8Array(w*h*4);
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,rgba);
    return {stats,rgba};
  };
  const {stats,rgba}=draw({});
  check(stats.width===w*2 && stats.height===h*2,'2x internal size');
  const raw=new Uint8Array(w*h*16);
  // Inspect the bounded HDR storage itself (no API reliance by production users).
  g.bindFramebuffer(g.FRAMEBUFFER,app.gpu.buffers.scene);
  g.readPixels(0,0,2*w,2*h,g.RGBA,g.UNSIGNED_BYTE,raw);
  g.bindFramebuffer(g.FRAMEBUFFER,null);
  const tone=(x,c)=>{
    const v=x*(x+.171)/(x*(x+.635)+.115);
    const blend=Math.max(0,Math.min(1,(c-.035)/.745));
    return v*blend*blend*(3-2*blend);
  };
  let maxError=0,hardEdges=0,samples=0,maxWrongError=0;
  function display(linear) {
    const v=linear.map(x=>x*(x+.171)/(x*(x+.635)+.115));
    const l=.22*v[0]+.68*v[1]+.1*v[2],cold=[.89,.975,1.03],warm=[1.04,1.015,.975];
    return v.map((a,i)=>{
      const t=a*cold[i]+(warm[i]-cold[i])*tone(linear[i],l);
      return 255*Math.max(0,Math.min(1,t<.0031308?12.92*t:1.055*t**(1/2.4)-.055));
    });
  }
  for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
    const p=[0,1,2,3].map(n=>4*((2*j+(n>>1))*w*2+2*i+(n&1)));
    const range=p.map(o=>raw[o]);
    if (Math.max(...range)-Math.min(...range)>40) hardEdges++;
    const average=[0,1,2].map(c=>p.reduce((v,o)=>v+3*(raw[o+c]/255)**2,0));
    const wrong=[0,1,2].map(c=>12*(p.reduce((v,o)=>v+raw[o+c],0)/1020)**2);
    const expected=display(average),bad=display(wrong);
    for (let c=0;c<3;c++) {
      const code=rgba[(j*w+i)*4+c];
      maxError=Math.max(maxError,Math.abs(code-expected[c]));
      maxWrongError=Math.max(maxWrongError,Math.abs(code-bad[c]));
      samples++;
    }
  }
  check(hardEdges>10 && maxError<2 && maxWrongError>12,'Incorrect linear-light resolve '+JSON.stringify({hardEdges,maxError,maxWrongError}));
  const noBlur=draw({resolutionScale:1,aa:0});
  const focused=draw({resolutionScale:1,aa:0,focus:.8,aperture:.12,blurLimit:5});
  const unfocused=draw({resolutionScale:1,aa:0,focus:4,aperture:.12,blurLimit:5});
  const stopped=draw({resolutionScale:1,aa:0,focus:4,aperture:.12,blurLimit:0});
  const mid=4*((w*h)>>1);
  check(noBlur.rgba[mid]===focused.rgba[mid],'Focus did not preserve the central sample');
  check(noBlur.rgba.every((v,i)=>v===stopped.rgba[i]),'Zero blur limit did not suppress aperture');
  const drift=unfocused.rgba.reduce((n,v,i)=>n+(Math.abs(v-noBlur.rgba[i])>4),0);
  check(drift>5 && !focused.stats.rasterized,'Defocus filter or camera cache not exercised');
  const limited=draw({resolutionScale:2,maxPixels:2.25*w*h});
  check(limited.stats.width===Math.round(1.5*w),'Fractional pixel cap');
  glOk('2x linear resolve / focal plane');
  return {samples,hardEdges,maxError,maxWrongError,drift,focusCode:focused.rgba[mid],defocusCode:unfocused.rgba[mid],
    limited:[limited.stats.width,limited.stats.height]};
}
