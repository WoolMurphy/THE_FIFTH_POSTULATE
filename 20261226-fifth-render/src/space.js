// Coordinates on the public disc are conformal. All lengths below are physical.
const TAU = 2 * Math.PI;
const HALF_PI = Math.PI / 2;
const EPS = 1e-12;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const det2 = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot3 = (a, b) => dot2(a, b) + a[2] * b[2];
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len2 = v => Math.hypot(v[0], v[1]);
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const finite = (x, where) => {
  if (!Number.isFinite(x)) throw new TypeError((where || 'Value') + ' must be finite');
  return x;
};
function positive(x, where) {
  finite(x, where);
  if (x <= 0) throw new RangeError((where || 'Length') + ' must be positive');
  return x;
}
function getKappa(curvature = -1) {
  finite(curvature, 'curvature');
  if (curvature >= 0) throw new RangeError('H² × R requires curvature < 0');
  return Math.sqrt(-curvature);
}
function point(p, where = 'point') {
  const x = finite(p?.[0] ?? p?.x, where + '.x');
  const y = finite(p?.[1] ?? p?.y, where + '.y');
  if (x*x+y*y >= 1) throw new RangeError(where + ' must lie inside the open Poincaré disc');
  return [x,y];
}
function local(c, p) {
  // (p-c)/(1-conj(c)*p) ; the differential at c has zero phase.
  const dx = p[0]-c[0], dy = p[1]-c[1];
  const r = 1-dot2(c,p), i = -det2(c,p), q = 1/(r*r+i*i);
  return [(dx*r+dy*i)*q, (dy*r-dx*i)*q];
}
function world(c, v) {
  const x = v[0]+c[0], y = v[1]+c[1];
  const r = 1+dot2(c,v), i = det2(c,v), q = 1/(r*r+i*i);
  return [(x*r+y*i)*q, (y*r-x*i)*q];
}
function klein(p) {
  const a = 2/(1+dot2(p,p));
  return [p[0]*a,p[1]*a];
}
function unitDistance(a,b) {
  const w = (1-dot2(a,a))*(1-dot2(b,b));
  return 2*Math.asinh(Math.hypot(a[0]-b[0],a[1]-b[1])/Math.sqrt(w));
}
function directedAlong(c,ux,uy,r) {
  if (Math.abs(r)<12) {
    const t=Math.tanh(.5*r);
    return world(c,[ux*t,uy*t]);
  }
  // Preserve the tail when tanh(r/2) rounds to 1, even if travelling
  // from one near-ideal endpoint back through the origin to the other.
  // Rotate to the heading frame and clear (1+e^-r) in the disk translation.
  if (r<0) { r=-r;ux=-ux;uy=-uy; }
  const a=ux*c[0]+uy*c[1],b=ux*c[1]-uy*c[0],e=Math.exp(-r);
  const m=1+a,n=(1-a)*e;
  const x=m-n,y=b*(1+e),s=m+n,t=b*(1-e);
  const scale=1/(s*s+t*t),X=(x*s-y*t)*scale,Y=(x*t+y*s)*scale;
  return [ux*X-uy*Y,uy*X+ux*Y];
}
function rayPosition(c,d,s) {
  const q=len2(d);
  return q?directedAlong(c,d[0]/q,d[1]/q,s*q):c.slice();
}
function unitAlong(origin, angle, r) {
  if (Math.abs(angle)===Math.PI) return directedAlong(origin,-1,0,r);
  if (Math.abs(angle)===HALF_PI) return directedAlong(origin,0,Math.sign(angle),r);
  return directedAlong(origin,Math.cos(angle),Math.sin(angle),r);
}
function unitLerp(a,b,t) {
  if (t === 0) return a.slice();
  if (t === 1) return b.slice();
  // Hyperboloid geodesic interpolation with positive weights. This avoids
  // moving nearly 1 in the chart of a distant endpoint and losing the midpoint.
  if (t>0 && t<1) {
    const L=unitDistance(a,b);
    if (!L) return a.slice();
    const ca=1-dot2(a,a),cb=1-dot2(b,b);
    const x=Math.sinh((1-t)*L)/ca,y=Math.sinh(t*L)/cb;
    const w=.5*(x*(2-ca)+y*(2-cb)+Math.sinh(L));
    return [(x*a[0]+y*b[0])/w,(x*a[1]+y*b[1])/w];
  }
  const w = local(a,b);
  return unitAlong(a,Math.atan2(w[1],w[0]),t*unitDistance(a,b));
}
function cameraOf(input = {}) {
  const cam = {
    position: point(input.position ?? input.pos ?? [0,0], 'camera.position'),
    yaw: wrapAngle(finite(input.yaw ?? input.heading ?? Math.PI/2,'camera.yaw')),
    pitch: finite(input.pitch ?? 0,'camera.pitch'),
    eyeHeight: finite(input.eyeHeight ?? input.z ?? 1.5, 'camera.eyeHeight'),
    fov: finite(input.fov ?? input.fovY ?? 1.12, 'camera.fov')
  };
  if (Math.abs(cam.pitch)>HALF_PI) throw new RangeError('pitch must be in [-π/2, π/2]');
  if (!(cam.fov>0.01 && cam.fov<Math.PI-0.01)) throw new RangeError('fov must be a vertical angle in radians in (0.01, π−0.01)');
  return cam;
}
function makeFrame(camera,width,height) {
  positive(width,'width'); positive(height,'height');
  const {yaw,pitch,fov} = camera;
  const x = Math.cos(yaw), y = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch);
  const ty = Math.tan(0.5*fov);
  return {F:[x*a,y*a,b], R:[y,-x,0], U:[-x*b,-y*b,a],
    tx:ty*width/height,ty,width,height};
}
function cancelSum(a,b) {
  const sum=a+b;
  return Math.abs(sum)<=16*Number.EPSILON*Math.abs(a)?0:sum;
}
function rowRemainder(a,b,height) {
  if (b===0) return a;
  const row=clamp(Math.round(.5*(height-1+height*a/b)),0,height-1);
  return cancelSum(a,b*((height-2*row-1)/height));
}
function frameRay(frame,x,y) {
  const {F,R,U,width,height,tx,ty} = frame;
  const u = ((2*x+1-width)/width)*tx, v = ((height-2*y-1)/height)*ty;
  const d = 1/Math.sqrt(1+u*u+v*v);
  const forward=cancelSum(U[2],-F[2]*v);
  return [(-R[1]*forward+u*R[0])*d,(R[0]*forward+u*R[1])*d,cancelSum(F[2],v*U[2])*d];
}
function projectPoint(camera,p,z,width,height,curvature=-1) {
  const cam = cameraOf(camera), k = getKappa(curvature);
  const {F,R,U,tx,ty} = makeFrame(cam,width,height);
  const b = point(p), a = local(cam.position,b), l = len2(a);
  const rho = unitDistance(cam.position,b)/k, scale = l>0 ? rho/l : 0;
  const V = [a[0]*scale,a[1]*scale,finite(z,'z')-cam.eyeHeight];
  const depth = dot3(V,F);
  if (depth<=EPS) return null;
  const x = dot3(V,R)/(tx*depth), y = dot3(V,U)/(ty*depth);
  return {x:(x+1)*0.5*width-0.5,y:(1-y)*0.5*height-0.5,
    distance:Math.hypot(rho,V[2]),inside:Math.max(Math.abs(x),Math.abs(y))<=1};
}
function moveCamera(camera, forward, right, curvature=-1) {
  const cam = cameraOf(camera);
  const k = getKappa(curvature);
  const d = Math.hypot(finite(forward,'forward'),finite(right,'right'));
  if (!d) return cam;
  if (k*d>=12) {
    const co=Math.abs(cam.yaw)===HALF_PI?0:Math.cos(cam.yaw);
    const si=Math.abs(cam.yaw)===Math.PI?0:Math.sin(cam.yaw);
    const ux=(forward*co+right*si)/d,uy=(forward*si-right*co)/d;
    const c=cam.position,e=Math.exp(-k*d),a=c[0]*ux+c[1]*uy;
    const yaw=wrapAngle(cam.yaw-2*Math.atan2((1-e)*(c[0]*uy-c[1]*ux),1+a+(1-a)*e));
    return {...cam,position:point(directedAlong(c,ux,uy,k*d),'moved camera'),yaw};
  }
  const bearing = cam.yaw + Math.atan2(-right,forward);
  const t = Math.tanh(0.5*k*d), u = [Math.cos(bearing)*t,Math.sin(bearing)*t];
  const c = cam.position;
  const yaw = wrapAngle(cam.yaw-2*Math.atan2(det2(c,u),1+dot2(c,u)));
  return {...cam,position:point(world(c,u),'moved camera'),yaw};
}
function rayPoint(camera,dir,s,curvature=-1) {
  const cam = cameraOf(camera);
  const d = direction(dir);
  finite(s,'distance');
  const position=rayPosition(cam.position,d,s*getKappa(curvature));
  return {position,positionInDisc:dot2(position,position)<1,z:cam.eyeHeight+s*d[2]};
}
function direction(d) {
  const x = finite(d?.[0],'direction.x'), y = finite(d?.[1],'direction.y'), z = finite(d?.[2],'direction.z');
  const m = positive(Math.hypot(x,y,z),'direction length');
  return [x/m,y/m,z/m];
}

// Recenter in double precision. Compute the conformal weight without 1−|local|².
function viewPoint(c,p) {
  const v = local(c,p);
  const b = 1-dot2(c,p), a = det2(c,p);
  const conformal = (1-dot2(c,c))*(1-dot2(p,p))/(b*b+a*a);
  const q = 1+dot2(v,v);
  return {p:v, K:[2*v[0]/q,2*v[1]/q],sech:conformal/q,r:unitDistance(c,p)};
}
function radialSheet(a,b,det) {
  return Math.abs(det)<=32*Number.EPSILON*len2(a)*len2(b);
}
function segmentData(A,B) {
  const a=A.K,b=B.K;
  const det = det2(a,b), dx = b[0]-a[0], dy = b[1]-a[1];
  const scale = Math.sign(det)/(Math.hypot(dx,dy)||1);
  return {det, nx:dy*scale, ny:-dx*scale};
}
function closestKlein(a,b) {
  const v = sub2(b,a);
  const t = clamp(-dot2(a,v)/(dot2(v,v)||1),0,1);
  return Math.hypot(a[0]+v[0]*t,a[1]+v[1]*t);
}
function radialNormal(nx,ny,ux,uy,sech) {
  const r = -(nx*ux+ny*uy)*sech;
  const t = nx*uy-ny*ux;
  const f = 1/(Math.hypot(r,t)||1);
  return [(r*ux-t*uy)*f,(r*uy+t*ux)*f,0];
}
function withinRelativeHeight(dz,lo,hi) {
  return dz>=lo-EPS*Math.min(1,Math.abs(lo)) && dz<=hi+EPS*Math.min(1,Math.abs(hi));
}
function intersectVertical(A,B,segment,L,k,camera,d,lo,hi) {
  const q = len2(d);
  if (q<1e-15 || radialSheet(A.K,B.K,segment.det)) return null;
  const u = [d[0]/q,d[1]/q], sign = Math.sign(segment.det);
  let a = sign*det2(u,B.K), b = sign*det2(A.K,u);
  // The finite segment subtends the minor angle at the eye. No back extension.
  const tol=Math.min(3e-15,.002*Math.abs(segment.det)/(len2(A.K)*len2(B.K)));
  if (a < -tol*len2(B.K) || b < -tol*len2(A.K)) return null;
  a=Math.max(0,a);b=Math.max(0,b);
  const numerator=dot2(A.K,B.K)>0 ? a*dot2(u,A.K)+b*dot2(u,B.K) : Math.abs(segment.det);
  if (numerator<=0) return null;
  a*=A.sech;b*=B.sech;
  const M = Math.hypot(a+b,2*Math.sqrt(a*b)*Math.sinh(L*0.5));
  if (!M) return null;
  const sh = numerator/M;
  const distance = Math.asinh(sh)/(k*q);
  const vertical=d[2]*distance;
  if (!withinRelativeHeight(vertical,lo-camera.eyeHeight,hi-camera.eyeHeight)) return null;
  const z = camera.eyeHeight+vertical;
  const U = Math.asinh(b*Math.sinh(L)/M)/k;
  return {distance,u:U,z,normal:radialNormal(segment.nx,segment.ny,u[0],u[1],1/Math.hypot(1,sh))};
}
function hitWall(camera,dir,wall,curvature=-1) {
  const cam = cameraOf(camera), d = direction(dir), k = getKappa(curvature);
  const a = point(wall.a), b = point(wall.b);
  const A = viewPoint(cam.position,a), B = viewPoint(cam.position,b);
  const lo = finite(wall.bottom ?? wall.z0 ?? 0);
  const hi = finite(wall.top ?? wall.z1 ?? (wall.height==null?3.4:lo+wall.height));
  if (lo>hi) throw new RangeError('wall.top must be >= wall.bottom');
  if (hi===lo) return null;
  return intersectVertical(A,B,segmentData(A,B),unitDistance(a,b),k,cam,d,lo,hi);
}
// A complete geodesic defined by its origin a and positive direction a -> b.
// Its Fermi chart supplies the closest foot, BOTH ideal endpoints and the
// orientation of the developed wall, without manufacturing distant endpoints.
function orientedLine(line) {
  const a=point(line.a,'line.a'),b=point(line.b,'line.b'),t=local(a,b),len=len2(t);
  if (!(len>1e-14)) throw new RangeError('A line requires distinct a and b');
  return {a,axis:[t[0]/len,t[1]/len]};
}
function lineFrame(P,line,k) {
  const {a,axis:t}=line;
  const v=viewPoint(a,P),p=v.p;
  const h=det2(t,v.K)/v.sech;
  const ch=Math.hypot(1,h),sign=h>=-32*Number.EPSILON?1:-1;
  const foot=Math.asinh(dot2(t,v.K)/(v.sech*ch))/k;
  // Unit normal pointing from the observer to the perpendicular foot.
  // In T_a coordinates the left gradient is (Jt + h p) / cosh(distance).
  const x=-t[1]+h*p[0],y=t[0]+h*p[1],l=-sign/Math.hypot(x,y);
  const phase=-2*Math.atan2(det2(a,P),1-dot2(a,P));
  const c=Math.cos(phase)*l,s=Math.sin(phase)*l;
  const e=[c*x-s*y,s*x+c*y],sh=Math.abs(h);
  return {e,sign,foot,d:Math.asinh(sh),sh,ch,T:sh/ch,sech:1/ch};
}
function lineProbe(observer,yaw,line,curvature=-1) {
  const k=getKappa(curvature),F=lineFrame(point(observer),orientedLine(line),k);
  const u=[Math.cos(finite(yaw,'yaw')),Math.sin(yaw)];
  const cosine=dot2(F.e,u),sine=det2(F.e,u),a=Math.abs(cosine),b=Math.abs(sine);
  const angle=Math.atan2(sine,cosine),parallelAngle=Math.atan2(1,F.sh);
  // Use whichever angular component changes faster at the limit.
  const gap=F.T<.70710678?a-F.T:F.sech-b;
  const eps=32*Number.EPSILON;
  let relation,signedDistance=null,clearance=0;
  if (F.sh<=eps) {
    relation=a<=eps?'coincident':'through';
    if (relation==='through') signedDistance=0;
  } else if (Math.abs(gap)<=eps) relation='limiting';
  else if (gap>0) {
    relation='crossing';
    const delta=gap*(F.T<.70710678?a+F.T:F.sech+b);
    signedDistance=Math.sign(cosine)*Math.asinh(F.T/Math.sqrt(delta))/k;
  } else {
    relation='ultraparallel';
    const delta=-gap*(F.T<.70710678?a+F.T:F.sech+b);
    clearance=Math.asinh(F.ch*Math.sqrt(delta))/k;
  }
  return {relation,signedDistance,clearance,footDistance:F.d/k,footU:F.foot,
    normalYaw:Math.atan2(F.e[1],F.e[0]),angle,parallelAngle};
}
function intersectLine(f,cam,d,k) {
  const q=len2(d);
  if (q<1e-15) return null;
  const F=lineFrame(cam.position,f.line,k);
  if (F.sh<=32*Number.EPSILON) return null;
  const u=[d[0]/q,d[1]/q],c=dot2(F.e,u),b=det2(F.e,u);
  if (!(c>0)) return null;
  const gap=F.T<.70710678?c-F.T:F.sech-Math.abs(b);
  if (!(gap>32*Number.EPSILON)) return null;
  const delta=gap*(F.T<.70710678?c+F.T:F.sech+Math.abs(b));
  const sr=F.T/Math.sqrt(delta),s=Math.asinh(sr)/(k*q);
  const dz=s*d[2];
  if (!withinRelativeHeight(dz,f.bottom-cam.eyeHeight,f.top-cam.eyeHeight)) return null;
  return {distance:s,z:cam.eyeHeight+dz,u:F.foot+F.sign*Math.asinh(sr*b)/k,
    normal:radialNormal(F.e[0],F.e[1],u[0],u[1],1/Math.hypot(1,sr))};
}
function insideTriangle(a,b,c,p,eps=1e-13) {
  const A = det2(sub2(b,a),sub2(p,a));
  const B = det2(sub2(c,b),sub2(p,b));
  const C = det2(sub2(a,c),sub2(p,c));
  return (A>=-eps && B>=-eps && C>=-eps)||(A<=eps && B<=eps && C<=eps);
}
function lightFalloff(horizontal,dz,curvature=-1,radius=0) {
  const r = getKappa(curvature)*finite(horizontal);
  const s2 = horizontal*horizontal+finite(dz)**2+finite(radius)**2;
  return (r===0 ? 1 : r/Math.sinh(r))/s2;
}
// Parallel transport along the geodesic a -> b in the conformal chart.
// The differential of w -> (a+w)/(1+conj(a) w) gives this angle.
function transportYaw(a,b,yaw) {
  const start=point(a),end=point(b);
  return wrapAngle(finite(yaw,'yaw')-2*Math.atan2(det2(start,end),1-dot2(start,end)));
}

const math = Object.freeze({
  distance:(a,b,K=-1)=>unitDistance(point(a),point(b))/getKappa(K),
  relative:(c,p)=>local(point(c),point(p)),
  fromLocal:(c,p)=>point(world(point(c),point(p))),
  klein:p=>klein(point(p)),
  along:(p,yaw,s,K=-1)=>point(unitAlong(point(p),finite(yaw),finite(s)*getKappa(K))),
  lerp:(a,b,t)=>point(unitLerp(point(a),point(b),finite(t))),
  bearing:(a,b)=>{const w=local(point(a),point(b)); return Math.atan2(w[1],w[0]);},
  ray:(cam,x,y,width,height)=>frameRay(makeFrame(cameraOf(cam),width,height),finite(x),finite(y)),
  rayPoint, moveCamera, transportYaw, project:projectPoint, hitWall, lineProbe, lightFalloff
});
