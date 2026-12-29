'use strict';
// Numerical reference uses public distances and bearings at the actual sample.
// Neither the Fermi foot nor the angular sample change is used in the reference.
function validateAir(R,app,g,check,glOk) {
  const M=R.math,PI=Math.PI;
  const options={mode:'scatter',near:.002,far:5.1,volumeSamples:16,anisotropy:.24,fogDensity:.157,
    quality:'medium',reflection:0,shadows:true,shadowSize:512,shadowLights:1,maxLights:6,bloom:0,grain:0,contact:0};
  const empty={floor:false,ceiling:false};
  const eye={position:[.08,-.121],yaw:.381,pitch:-.124,eyeHeight:1.42,fov:1.1};
  const samples=[],kinds=['horizontal','skew','overhead','near-axis','vertical'];
  app.setOptions(options).resize(27,21);
  const channel=()=>{
    const b=new Uint8Array(4);
    g.readPixels(13,10,1,1,g.RGBA,g.UNSIGNED_BYTE,b);
    return b[0];
  };
  function integral(c,l,K,n) {
    const q=Math.cos(c.pitch),w=Math.sin(c.pitch);
    let sum=0;
    for (let i=0;i<n;i++) {
      const t=(i+.5)*options.far/n;
      const p=M.along(c.position,c.yaw,t*q,K);
      const r=M.distance(p,l.position,K),dz=l.z-c.eyeHeight-w*t;
      const d=Math.hypot(r,dz);
      if (d>=l.range) continue;
      const angle=M.bearing(p,c.position)-M.bearing(p,l.position);
      const mu=(-q*r*Math.cos(angle)+w*dz)/d,asym=options.anisotropy;
      const phase=(1-asym**2)/(4*PI*(1+asym**2-2*asym*mu)**1.5);
      sum+=phase*M.lightFalloff(r,dz,K,l.radius)*Math.exp(-options.fogDensity*(d+t))*(1-(d/l.range)**4)**2;
    }
    return sum*l.intensity*l.scatter*options.fogDensity*options.far/n;
  }
  for (const [i,[K,offset,angle,range,height,pitch]] of [
    [-1,1.37,.34,4.4,.11,0],[-.25,1.204,.65,3.8,-.4,-.29],
    [-2.25,.56,-1.08,3.06,1.35,.92],[-1,1.78,.022,4.8,.04,.02],
    [-1,.202,1.04,3.07,1.44,PI/2]
  ].entries()) {
    const c={...eye,pitch};
    const light={position:M.along(c.position,c.yaw+angle,offset,K),z:c.eyeHeight+height,range,
      radius:.178,color:'#ffffff',intensity:3.4,scatter:.91,haze:0};
    app.setScene({...empty,curvature:K,lights:[light]}).render(c,{time:0});
    const expected=integral(c,light,K,2048),reference=integral(c,light,K,1024);
    const value=channel(),energy=(value/255)**2;
    samples.push([kinds[i],expected,energy,value]);
    check(Math.abs(expected-reference)<2.e-6,'Scattering reference unresolved');
    check(value>8 && value<249 && Math.abs(value-255*Math.sqrt(expected))<3.5,
      'Scattering discrepancy '+JSON.stringify(samples));
  }
  const c={...eye,position:[0,0],yaw:0,pitch:0};
  const lamp={id:'air',position:M.along(c.position,0,1.38),z:c.eyeHeight,range:4.1,
    radius:.23,color:'#ffffff',intensity:2.7,scatter:1,haze:0,shadow:true};
  const wall={a:[15/37,-16/37],b:[15/37,16/37],bottom:0,top:3.4};
  app.setScene({...empty,lights:[lamp],walls:[wall]}).render(c,{time:0});
  const dark=channel();
  app.setLight('air',{shadow:false}).render(c,{time:0});
  const open=channel();
  app.setLight('air',{spot:{yaw:0,angle:.23}}).render(c,{time:0});
  const away=channel();
  app.setLight('air',{spot:{yaw:PI,angle:.23}}).render(c,{time:0});
  const inward=channel();
  app.render(c,{options:{volumeSamples:0},time:0});
  const off=channel();
  const comparisons={dark,open,away,inward,off};
  check(dark<=2 && open>12 && away===0 && Math.abs(inward-open)<=1 && off===0,
    'Shadow or source direction failure '+JSON.stringify(comparisons));
  app.setScene({...empty,lights:[{...lamp,position:[0,0],scatter:0,spot:{yaw:0,angle:.3}}],walls:[wall]});
  const direct={options:{mode:'lit',ambient:0,fogDensity:0},time:0};
  app.render(c,direct);const bright=channel();
  app.setLight('air',{spot:{yaw:PI,angle:.3}}).render(c,direct);const darkSurface=channel();
  check(bright>50 && darkSurface<=1,'Spotlight orientation was ignored on the receiving sheet');
  glOk('Scattering and spotlight');
  return {samples,comparisons,spot:[bright,darkSurface]};
}
