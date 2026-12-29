// An infinite periodic architecture in the simply connected cover.
// Each traversed edge is a chart transition by the half-turn about its midpoint.
// There is no global cell graph, simulated teleport delay, ray step or mesh warp.
const MAX_CROSSINGS=64;
function cellSpecification(def={},curvature=-1) {
  const k=getKappa(curvature),p=def.p ?? 6,q=def.q ?? 6;
  if (p>12 || q>12) throw new RangeError('The periodic shader supports p,q ≤ 12');
  const yaw=finite(def.yaw ?? HALF_PI,'lattice.yaw');
  const cell=regularCell({p,q,yaw,curvature});
  const bottom=finite(def.bottom ?? 0),top=finite(def.top ?? 3.4);
  const doorWidth=finite(def.doorWidth ?? cell.side*.5);
  const doorHeight=finite(def.doorHeight ?? Math.min(2.14,top-bottom));
  if (!(top>bottom && doorWidth>=0 && doorWidth<cell.side && doorHeight>=0 && doorHeight<=top-bottom))
    throw new RangeError('One centered door must fit each lattice edge');
  const h=cell.inradius*k,sh=Math.sinh(h),ch=Math.cosh(h),a=.5*k*doorWidth;
  const halfAngle=Math.atan(Math.tanh(a)/sh);
  const minGap=2*Math.asinh(sh*Math.sin(Math.PI/p-halfAngle))/k;
  const normals=Array.from({length:p},(_,i)=>[Math.cos(yaw+i*TAU/p),Math.sin(yaw+i*TAU/p)]);
  return {p,q,yaw,k,h,sh,ch,normals,a,bottom,top,doorWidth,doorHeight,side:cell.side,
    inradius:cell.inradius,minGap,maxCrossings:MAX_CROSSINGS,
    safeHorizontalDistance:(MAX_CROSSINGS-2)*minGap};
}
function compileLattice(def,curvature,materials) {
  const spec=cellSpecification(def,curvature);
  return {...spec,id:def.id ?? 'shelves',kind:4,mat:materials.add(def.material ?? 'stacks'),
    gain:finite(def.gain ?? 1),casts:def.castShadow!==false,solid:def.solid!==false,
    interactive:false,cellUV:def.cellUV===true,payload:def.data};
}
function foldIntoCell(spec,position,itinerary=null) {
  let p=point(position),rotation=0;
  const {normals,sh,ch,h}=spec;
  const radius=Math.tanh(.5*h);
  for (let step=0;step<192;step++) {
    const K=klein(p);
    let violation=sh/ch+4e-14,normal=null;
    for (const n of normals) {
      const d=dot2(n,K);
      if (d>violation) { violation=d;normal=n; }
    }
    if (!normal) return {position:p,rotation:wrapAngle(rotation),steps:step};
    if (itinerary) itinerary.push(normals.indexOf(normal));
    const m=[normal[0]*radius,normal[1]*radius];
    const w=local(m,p);
    // H_m=T_m^{-1} ◦ (−I) ◦ T_m. Track its conformal derivative as well.
    rotation+=Math.PI+2*Math.atan2(det2(m,p),1-dot2(m,p))
      +2*Math.atan2(det2(m,w),1-dot2(m,w));
    p=world(m,[-w[0],-w[1]]);
  }
  throw new RangeError('Cannot reliably recenter this point. Rebase the camera before it reaches the disc rim.');
}
function foldCamera(camera,def={},curvature=-1) {
  const cam=cameraOf(camera),spec=cellSpecification(def,curvature);
  const local=foldIntoCell(spec,cam.position);
  return {...cam,position:local.position,yaw:wrapAngle(cam.yaw+local.rotation),transitions:local.steps};
}
function intersectLattice(spec,cam,dir,near,far) {
  const q=len2(dir);
  if (q<1e-13) return null;
  const az=[dir[0]/q,dir[1]/q];
  const folded=foldIntoCell(spec,cam.position),p=folded.position;
  const angle=Math.atan2(dir[1],dir[0])+folded.rotation;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const {k,normals,sh,ch}=spec;
  const w=2/(1-dot2(p,p));
  let x=p[0]*w,y=p[1]*w,t=w-1;
  const b=p[0]*dx+p[1]*dy;
  let u=dx+x*b,v=dy+y*b,r=x*dx+y*dy;
  let total=0,previous=-1;
  for (let hop=0;hop<MAX_CROSSINGS;hop++) {
    let edge=-1,lambda=1;
    for (let i=0;i<spec.p;i++) {
      if (i===previous) continue;
      const n=normals[i];
      const a=Math.max(0,t*sh-(x*n[0]+y*n[1])*ch);
      const speed=(u*n[0]+v*n[1])*ch-r*sh;
      if (speed>0 && a<lambda*speed) {edge=i;lambda=a/speed;}
    }
    if (edge<0) return null;
    const [nx,ny]=normals[edge];
    total+=Math.atanh(lambda);
    const distance=total/(k*q),z=cam.eyeHeight+dir[2]*distance;
    if (distance>=far || (z>spec.top && dir[2]>=0) || (z<spec.bottom && dir[2]<=0)) return null;
    const g=1/Math.sqrt(1-lambda*lambda);
    const a=((y+lambda*v)*nx-(x+lambda*u)*ny)*g;
    const c=Math.hypot(1,a),ell=Math.asinh(a);
    let S=((v+lambda*y)*nx-(u+lambda*x)*ny)*g/c;
    let C=(((u+lambda*x)*nx+(v+lambda*y)*ny)*ch-(r+lambda*t)*sh)*g;
    const scale=1/Math.hypot(S,C);
    S*=scale;C*=scale;
    if (distance>=near && z>=spec.bottom && z<=spec.top &&
        (Math.abs(ell)>=spec.a || z>=spec.bottom+spec.doorHeight)) {
      return {distance,z,u:ell/k+.5*spec.side,v:z-spec.bottom,transitions:hop,
        normal:[-C*az[0]-S*az[1],-C*az[1]+S*az[0],0]};
    }
    // X'=cosh(ell)M−sinh(ell)T, U'=−C N−S T(−ell). This orthogonal
    // re-expansion prevents a cumulative drift in |X|, |U| and <X,U>.
    const longitudinal=-C*ch+S*a*sh;
    x=nx*sh*c+ny*a; y=ny*sh*c-nx*a; t=ch*c;
    u=nx*longitudinal+ny*S*c;v=ny*longitudinal-nx*S*c;r=-C*sh+S*a*ch;
    previous=edge;
  }
  return null;
}
