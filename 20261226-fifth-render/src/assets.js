// Metric construction library. Every result is ordinary Scene data. No GL state,
// object registry, FP.world dependency or assignment to a host scene.
const assetLists=Object.freeze(['walls','cylinders','objects','slabs','lights','doors']);
function fragment(curvature=-1) {
  getKappa(curvature);
  return {curvature,...Object.fromEntries(assetLists.map(k=>[k,[]]))};
}
function assetBase(input) {
  const {id,curvature=-1,yaw=0}=input;
  if (!(typeof id==='string' && id.length || Number.isFinite(id))) throw new TypeError('Supply a unique asset id');
  const k=getKappa(curvature),pos=point(input.position,'asset.position');
  finite(yaw,'asset.yaw');
  const data=fragment(curvature);
  // Each face at depth d is fully geodesic. The right axis is transported
  // along its common perpendicular. Equal depths share the same support.
  function onFace(distance,d=0) {
    const c=d===0?pos:unitAlong(pos,yaw,k*d);
    return point(unitAlong(c,transportYaw(pos,c,yaw+HALF_PI),k*distance),'asset corner');
  }
  const attr={solid:input.solid ?? false,castShadow:input.castShadow ?? true};
  const main={...attr,id,interactive:input.interactive ?? false,data:input.data,value:finite(input.value ?? 0)};
  return {data,curvature,k,pos,onFace,attr,main,yaw,id};
}
function makePanel(input={}) {
  const {data,onFace,attr,main,id}=assetBase(input);
  const {z=1.43,width=.76,height=.76,depth=.054,rim=.032,material='gauge',
    housing='steel',trim='brass',screws=true}=input;
  finite(z);positive(width,'panel.width');positive(height,'panel.height');
  positive(depth,'panel.depth');positive(rim,'panel.rim');
  const x=.5*width,y=.5*height,U=x+rim,V=y+rim;
  const corners=[onFace(-U),onFace(U),onFace(U,-depth),onFace(-U,-depth)];
  data.objects.push({...attr,id:id+'/box',vertices:corners,bottom:z-V,top:z+V,
    material:housing,sides:[false,housing,housing,housing]});
  const strip=(left,right,lo,hi,mat,flags)=>data.walls.push({...flags,
    a:onFace(left),b:onFace(right),bottom:z+lo,top:z+hi,material:mat});
  strip(-x,x,-y,y,material,main);
  strip(-U,U,y,V,trim,{...attr,id:id+'/cap'});
  strip(-U,U,-V,-y,trim,{...attr,id:id+'/sill'});
  strip(-U,-x,-y,y,trim,{...attr,id:id+'/left'});
  strip(x,U,-y,y,trim,{...attr,id:id+'/right'});
  if (screws) for (const i of [-1,1]) for (const j of [-1,1]) {
    const u=i*(x+.5*rim),v=j*(y+.5*rim),r=.239*rim,d=.083*rim;
    data.walls.push({...attr,id:id+'/rivet'+i+','+j,castShadow:false,material:'black',
      a:onFace(u-r,d),b:onFace(u+r,d),bottom:z+v-r,top:z+v+r,annulus:{outer:r}});
  }
  return data;
}
function makeAzimuthRing(input={}) {
  const {data,onFace,main,attr,id,k}=assetBase(input);
  const {z=1.46,radius=.56,width=.067,material='azimuth',edge='tungsten',
    ceiling=null}=input;
  finite(z,'ring.z');positive(radius,'ring.radius');positive(width,'ring.width');
  if (width>=radius) throw new RangeError('Ring needs 0 < width < radius');
  const face={a:onFace(-radius),b:onFace(radius),bottom:z-radius,top:z+radius};
  const bore=radius-width,border=edge===false?bore:bore+.145*width;
  data.walls.push({...main,...face,material,annulus:{inner:border,outer:radius}});
  if (edge!==false) data.walls.push({...attr,...face,id:id+'/inner',material:edge,
    annulus:{inner:bore,outer:border},castShadow:false});
  if (ceiling!=null) {
    if (finite(ceiling,'ring.ceiling')<=z+radius) throw new RangeError('Ceiling must clear ring');
    const u=.51*radius,bottom=z+Math.sqrt(radius*radius-u*u);
    const r=Math.min(.1*width,.009/k);
    for (const side of [-1,1]) data.cylinders.push({...attr,id:id+'/wire'+side,material:'steel',
      position:onFace(u*side),radius:r,bottom,top:ceiling,castShadow:false});
  }
  return data;
}
function makeCompass(input={}) {
  const {data,pos,yaw,id,main,attr,k}=assetBase(input);
  const {bottom=.001,height=.069,radius=.262}=input;
  finite(bottom,'compass.bottom');positive(height,'compass.height');positive(radius,'compass.radius');
  if (k*radius*1.145>12) throw new RangeError('Compass is too large');
  const piece=(suffix,mat,r,lo,hi)=>data.cylinders.push({...attr,position:pos,yaw,
    radius:r*radius,bottom:bottom+lo*height,top:bottom+hi*height,material:mat,
    ...(suffix?{id:id+suffix}:main)});
  piece('/foot','black',1.145,0,.4);
  piece('/collar','brass',1.076,.4,.81);
  piece('','compass',1,.81,1);
  return data;
}
function makePendant(input={}) {
  const {data,pos,id,k,main,attr}=assetBase(input);
  const {z=2.37,ceiling=3.4,radius=.102,material='tungsten',light={}}=input;
  finite(z,'pendant.z');positive(radius,'pendant.radius');finite(ceiling,'pendant.ceiling');
  if (z+1.6*radius>=ceiling || k*radius*1.41>12) throw new RangeError('Pendant does not fit');
  function piece(suffix,mat,r,lo,hi) {
    data.cylinders.push({...attr,position:pos,material:mat,radius:radius*r,
      bottom:z+radius*lo,top:hi==null?ceiling:z+radius*hi,
      ...(suffix?{id:id+suffix}:main),castShadow:false});
  }
  piece('/flex','black',.092,1.56,null);
  piece('/cap','brass',.47,.89,1.56);
  piece('/hood','steel',1.41,.45,.89);
  piece('',material,1,-.45,.45);
  piece('/lip','brass',1.08,-.6,-.45);
  if (light!==false) {
    const colors={tungsten:'#ffbc79',opal:'#afd9e2',signal:'#ff4525',ready:'#8cffbd'};
    const source={color:colors[material] ?? '#ffcb8d',intensity:1.4,radius:1.17*radius,shadow:true,
      ...light,id:id+'/light',position:pos.slice(),z};
    lamp(source,0);data.lights.push(source);
  }
  return data;
}
function makeRailing(input={}) {
  const {a,b,id,curvature=-1,bottom=0,height=.94,spacing=.44,
    radius=.024,material='steel',rail='brass',solid=true,castShadow=true}=input;
  const {data,attr}=assetBase({...input,position:a,solid,castShadow});
  const length=math.distance(a,b,curvature);
  finite(bottom,'railing.bottom');positive(height,'railing.height');positive(spacing,'railing.spacing');
  positive(radius,'railing.radius');
  const n=Math.ceil(length/spacing);
  if (!n || n>512 || length/n<=radius*2 || height<=radius*5 || getKappa(curvature)*radius>12)
    throw new RangeError('Railing needs 1..512 nonoverlapping spans and sufficient height');
  for (let j=0;j<=n;j++) {
    data.cylinders.push({...attr,id:id+'/post'+j,position:math.lerp(a,b,j/n),radius,
      bottom,top:bottom+height-1.8*radius,material});
  }
  data.walls.push({...attr,id,a:point(a),b:point(b),bottom:bottom+height-1.8*radius,
    top:bottom+height,material:rail,interactive:!!input.interactive,data:input.data});
  data.walls.push({...attr,id:id+'/tie',a:point(a),b:point(b),bottom:bottom+.5*height-radius,
    top:bottom+.5*height,material});
  return data;
}
function combineAssets(...parts) {
  const data=fragment(parts[0]?.curvature),ids=new Set();
  for (const part of parts) {
    if (part.curvature!==data.curvature) throw new RangeError('Cannot combine assets at different curvatures');
    for (const list of assetLists) for (const entity of part[list] ?? []) {
      if (ids.has(entity.id)) throw new RangeError('Duplicate asset component '+entity.id);
      ids.add(entity.id);data[list].push(entity);
    }
  }
  return data;
}
const assets=Object.freeze({panel:makePanel,azimuthRing:makeAzimuthRing,compass:makeCompass,
  pendant:makePendant,railing:makeRailing,combine:combineAssets});
