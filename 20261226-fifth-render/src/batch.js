// Conservative projection of log-space directions. See architecture §4.
// A data record occupies 8 RGBA32F texels, 128 records per texture row.
// Record zero is reserved for the sky. No fixed per-ray or per-tile list limit.
const ROW_RECORDS=128, STRIDE=8*4, TEX_WIDTH=ROW_RECORDS*8;
const FULL=[-1,-1,1,1];

function edgeMetric(a,b,sh) {
  const dx=b.K[0]-a.K[0], dy=b.K[1]-a.K[1];
  const det=det2(a.K,b.K);
  const d=Math.hypot(dx,dy);
  const orientation=det<0?-1:1, scale=orientation/(d||1);
  // sinh(distance to supporting geodesic) from its Lorentz unit normal.
  const h=Math.asinh(Math.abs(det)/(a.sech*b.sech*sh||Number.MIN_VALUE));
  const foot=a.K[0]*dx+a.K[1]*dy<=0 && b.K[0]*dx+b.K[1]*dy>=0;
  const min=Math.min(a.r,b.r,foot?h:Infinity);
  const e=Math.exp(-2*h);
  return {nx:dy*scale,ny:-dx*scale,det,orientation,min,delta:2*e/(1+e),tanh:Math.tanh(h)};
}
function boundaryMetric(a,b) {
  const m=Math.sqrt(a.sech*b.sech);
  const dx=a.K[0]-b.K[0],dy=a.K[1]-b.K[1],dw=a.sech-b.sech;
  // (K,sech) lies on the upper hemisphere. Its squared chordal length gives
  // cosh(L)−1 without cancellation, even for a short, nearly radial segment.
  const cm=(dx*dx+dy*dy+dw*dw)/(2*m*m);
  return edgeMetric(a,b,Math.sqrt(cm*(2+cm)));
}
function viewData(scene,camera,doorsOnly=false,reuse=null) {
  const eye=camera.position;
  // Door points and faces always form a suffix; no static record references
  // them. The retained eye view also supplies CPU pick() between two frames.
  const vertices=reuse?.vertices ?? [],items=reuse?.items ?? [];
  if (reuse) {vertices.length=scene.staticPoints;items.length=reuse.staticItems;}
  for (let i=doorsOnly?scene.staticPoints:0;i<scene.points.length;i++)
    vertices[i]=viewPoint(eye,scene.points[i]);
  let staticItems=doorsOnly?items.length:-1;
  for (let i=doorsOnly?scene.staticFaces:0;i<scene.faces.length;i++) {
    if (i===scene.staticFaces) staticItems=items.length;
    const face=scene.faces[i];
    const lo=face.bottom-camera.eyeHeight, hi=face.top-camera.eyeHeight;
    if (face.kind===5) {
      const L=lineFrame(eye,face.line,scene.k);
      if (L.sh<=32*Number.EPSILON) continue;
      // The ideal endpoints span the *complete* Klein chord. The limits of
      // the height term at both endpoints are zero, hence rmax=Infinity.
      const poly=[-1,1].map(sign=>{
        const e=L.e,K=[L.T*e[0]-sign*L.sech*e[1],L.T*e[1]+sign*L.sech*e[0]];
        return {K,p:K};
      });
      items.push({face,lo,hi,poly,rmin:L.d,rmax:Infinity,support:L});continue;
    }
    if (face.kind===2) {
      items.push({face,lo,hi,poly:null,rmin:0,rmax:Infinity}); continue;
    }
    if (face.kind===3) {
      const c=vertices[face.center];
      const rmin=Math.max(0,c.r-face.R),rmax=c.r+face.R;
      let poly=null;
      if (rmin>1e-10) {
        // Klein tangent cone, then a tight rectangle in (radial,transverse).
        const h=clamp(face.sh/Math.sinh(c.r),0,1);
        const x0=Math.tanh(rmin)*Math.sqrt(1-h*h), x1=Math.tanh(rmax), b=x1*h;
        const ux=c.p[0]/len2(c.p),uy=c.p[1]/len2(c.p);
        poly=[[x0,-b],[x1,-b],[x1,b],[x0,b]].map(([x,y])=>{
          const K=[ux*x-uy*y,uy*x+ux*y];
          return {K,p:K};
        });
      }
      items.push({face,lo,hi,poly,rmin,rmax}); continue;
    }
    const a=vertices[face.ia], b=vertices[face.ib];
    if (!face.kind) {
      const line=edgeMetric(a,b,face.sh);
      if (radialSheet(a.K,b.K,line.det)) continue;
      items.push({face,lo,hi,poly:[a,b],rmin:line.min,rmax:Math.max(a.r,b.r),line});
    } else {
      const c=vertices[face.ic], e0=boundaryMetric(a,b),e1=boundaryMetric(b,c),e2=boundaryMetric(c,a);
      const inside=e0.det>=0 && e1.det>=0 && e2.det>=0;
      items.push({face,lo,hi,poly:[a,b,c],rmin:inside?0:Math.min(e0.min,e1.min,e2.min),
        rmax:Math.max(a.r,b.r,c.r),edges:[e0,e1,e2]});
    }
  }
  return {vertices,items,staticItems:staticItems<0?items.length:staticItems,
    camera:{...camera,position:eye.slice()}};
}
function gFactor(r,k) {
  return r<1e-8?k:k*Math.tanh(r)/r;
}
function projectionBounds(item,frame,k,clipW=1e-10*Math.min(k,1)) {
  const {poly,rmin,rmax,lo,hi}=item;
  if (!poly) return FULL;
  const g0=gFactor(rmax,k),g1=gFactor(rmin,k);
  const low=lo*(lo<0?g1:g0), high=hi*(hi<0?g0:g1);
  const {R,F,U,tx,ty}=frame;
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  const n=poly.length;
  let anyFront=false, anyBehind=false;
  const pts=[];
  function accept(x,y,w) {
    const sx=x/w,sy=y/w;
    x0=Math.min(x0,sx); x1=Math.max(x1,sx);
    y0=Math.min(y0,sy); y1=Math.max(y1,sy);
  }
  for (let j=0;j<2;j++) {
    const h=j?high:low;
    for (let i=0;i<n;i++) {
      const v=poly[i].K;
      const x=dot2(R,v)/tx, y=(dot2(U,v)+h*U[2])/ty, w=dot2(F,v)+h*F[2];
      pts.push([x,y,w]);
      if (w>=clipW) { anyFront=true; accept(x,y,w); }
      else anyBehind=true;
    }
  }
  if (!anyFront) return null;
  if (anyBehind) {
    // Extreme values of the linear-fractional projection occur at clipped vertices.
    function cross(a,b) {
      if ((a[2]>=clipW)===(b[2]>=clipW)) return;
      const t=(clipW-a[2])/(b[2]-a[2]);
      accept(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),clipW);
    }
    for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      cross(pts[i],pts[i+n]);
      if (n>2 || i===0) {
        cross(pts[i],pts[j]); cross(pts[n+i],pts[n+j]);
      }
    }
  }
  return [x0,y0,x1,y1];
}
function angularBounds(item,k,yaw=0) {
  const {poly,rmin,rmax,lo,hi}=item;
  if (!poly) return FULL;
  let x0=-1,x1=1;
  if (rmin>1e-10) {
    const a=poly[0].p, origin=wrapAngle(Math.atan2(a[1],a[0])-yaw);
    let a0=origin,a1=origin;
    for (let i=1;i<poly.length;i++) {
      const p=poly[i].p;
      const angle=origin+Math.atan2(det2(a,p),dot2(a,p));
      a0=Math.min(a0,angle); a1=Math.max(a1,angle);
    }
    // A seam-straddling interval is conservatively expanded. The pixel test
    // remains exact, and there is no duplicate record to invalidate.
    if (a0>-Math.PI && a1<Math.PI && a1-a0<=Math.PI+1e-9) {
      x0=a0/Math.PI; x1=a1/Math.PI;
    }
  }
  const y0=Math.atan2(lo*k,lo<0?rmin:rmax)/HALF_PI;
  const y1=Math.atan2(hi*k,hi<0?rmax:rmin)/HALF_PI;
  return [x0,y0,x1,y1];
}
// A Fermi frame at the eye: grad U in the conformal axes, sinh(k U)
// and k V. It is shared by every triangle of a floor. This is invariant
// under mirror reflection and avoids reconstructing 1-|w|² on the GPU.
function writeFermi(data,offset,anchor,view,scene,yaw,phase) {
  const w=local(scene.points[anchor],view.camera.position);
  const co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(phase),sp=Math.sin(phase);
  const x=co*w[0]+si*w[1], y=co*w[1]-si*w[0];
  const sech=view.vertices[anchor].sech,omega=2*sech/(1+sech);
  const a=omega+2*x*x,b=2*x*y,s=1/Math.hypot(a,b);
  const sh=2*x/omega, v=Math.asinh((2*y/omega)/Math.hypot(1,sh));
  data.set([(cp*a-sp*b)*s,(sp*a+cp*b)*s,sh,v],offset+28);
}
// Each side of a complete chord has a linear half-plane test in NDC. Pack
// the integer part and residual separately to preserve the angle of parallelism
// at arbitrary pixels, not just on the principal ray. Integer dot products
// remain below 2^30 even after multiplying by the signed pixel coordinates.
function writeLine(data,offset,item,frame) {
  const L=item.support,f=item.face,[x,y]=L.e;
  const scale=2**29/(1+Math.abs(frame.tx)+Math.abs(frame.ty));
  for(let j=0;j<2;j++) {
    const sign=j?1:-1;
    const n=[L.sech*x-sign*L.T*y,L.sech*y+sign*L.T*x];
    const v=[dot2(n,frame.R)*frame.tx/frame.width,dot2(n,frame.U)*frame.ty/frame.height,dot2(n,frame.F)];
    for (let i=0;i<3;i++) {
      const value=v[i]*scale,whole=Math.fround(Math.round(value));
      data[offset+8+4*j+i]=whole;
      data[offset+28*j+i]=value-whole;
    }
  }
  data[offset+3]=1/scale;data[offset+11]=L.T;data[offset+15]=L.sech;
  data.set([L.sign,x,y,0,L.foot+f.u0,f.fullW,f.v0,f.fullH],offset+16);
  data[offset+31]=0;
}
function writeGeometry(data,offset,item,view,scene,frame) {
  const {face:f,lo,hi,poly}=item;
  data[offset+4]=lo; data[offset+5]=hi;
  data[offset+6]=f.mat; data[offset+7]=f.kind;
  if (!f.kind) {
    const [a,b]=poly;
    data.set([a.K[0],a.K[1],b.K[0],b.K[1],a.sech,b.sech,f.chm,f.sh,
      item.line.det,item.line.nx,item.line.ny,f.len,f.u0,f.fullW,f.v0,f.fullH],offset+8);
    if (f.annulus) data.set(f.annulus,offset+28);
    else data.fill(0,offset+28,offset+32);
  } else if (f.kind===5) {
    writeLine(data,offset,item,frame);
  } else if (f.kind===3) {
    const p=scene.points[f.center], c=view.camera.position, C=view.vertices[f.center];
    const phase=-2*Math.atan2(-det2(c,p),1-dot2(c,p))+f.yaw;
    data.set([C.K[0]/C.sech,C.K[1]/C.sech,f.sh,f.caps?1:0,
      C.p[0],C.p[1],Math.cos(phase),Math.sin(phase),
      f.r,f.R,C.r,0, f.u0,f.fullW,0,f.fullH],offset+8);
    writeFermi(data,offset,f.center,view,scene,f.yaw,phase);
  } else {
    if (f.kind===1) {
      for (let i=0;i<3;i++) {
        const e=item.edges[i];
        data.set([e.nx,e.ny,e.delta,e.orientation*(f.edges[i]?1:2)],offset+8+4*i);
        data[offset+20+i]=e.tanh;
      }
    }
    // The phase of d(T_eye) at the plane's origin is needed for fixed floor UVs.
    const p=scene.points[f.anchor],c=view.camera.position;
    const phase=-2*Math.atan2(-det2(c,p),1-dot2(c,p))+f.yaw;
    writeFermi(data,offset,f.anchor,view,scene,f.yaw,phase);
  }
  // All current instrument values are angles. Reduce before Float32 storage.
  data[offset+24]=wrapAngle(scene.values.get(f.id) ?? f.value);
  data[offset+25]=f.gain;
  data[offset+26]=f.sheet ?? 0;
  data[offset+27]=0;
}
// Exact horizontal angular culling. After camera pitch a narrow vertical
// cable spans a large diagonal rectangle. Clip against its two azimuth planes
// in NDC. A rectangle intersected by two half-planes has at most six vertices.
function clipAzimuth(poly,v,sign,frame) {
  const nx=-v[1]*sign,ny=v[0]*sign;
  const a=frame.tx*(nx*frame.R[0]+ny*frame.R[1]);
  const b=frame.ty*(nx*frame.U[0]+ny*frame.U[1]);
  const c=nx*frame.F[0]+ny*frame.F[1]
    +.32*(Math.abs(a)/frame.width+Math.abs(b)/frame.height)+2e-6*Math.hypot(nx,ny);
  const out=[];
  let x=poly[poly.length-2],y=poly[poly.length-1],prev=a*x+b*y+c;
  for (let i=0;i<poly.length;i+=2) {
    const X=poly[i],Y=poly[i+1],next=a*X+b*Y+c;
    if ((prev<0)!==(next<0)) {
      const t=prev/(prev-next);
      out.push(x+(X-x)*t,y+(Y-y)*t);
    }
    if (next>=0) out.push(X,Y);
    x=X;y=Y;prev=next;
  }
  return out;
}
function conePolygon(item,frame,coords) {
  const V=item.poly;
  if (!V || item.rmin<1e-9) return coords;
  let a=V[0].K,b=a;
  for (let j=1;j<V.length;j++) {
    if (det2(a,V[j].K)<0) a=V[j].K;
    if (det2(b,V[j].K)>0) b=V[j].K;
  }
  if (det2(a,b)<0) return coords;
  const first=clipAzimuth(coords,a,1,frame);
  return first.length?clipAzimuth(first,b,-1,frame):first;
}
function polygonArea(V) {
  let twice=0,old=V.length-2;
  for (let i=0;i<V.length;i+=2) {
    twice+=V[old]*V[i+1]-V[old+1]*V[i];old=i;
  }
  return Math.abs(twice)*.125;
}
// Every dynamic proxy lies inside its inflated axis-aligned rectangle. The
// union of the old and new rectangles includes both revealed and newly hidden
// pixels. Expand again by one pixel for conversion to the scissor grid.
function dirtyRect(previous,next,w,h) {
  if (!previous && !next) return [0,0,0,0];
  const a=previous ?? next,b=next ?? previous;
  const x0=Math.max(0,Math.floor((1+Math.min(a[0],b[0]))*w*.5)-1);
  const y0=Math.max(0,Math.floor((1+Math.min(a[1],b[1]))*h*.5)-1);
  const x1=Math.min(w,Math.ceil((1+Math.max(a[2],b[2]))*w*.5)+1);
  const y1=Math.min(h,Math.ceil((1+Math.max(a[3],b[3]))*h*.5)+1);
  return [x0,y0,x1-x0,y1-y0];
}
class Batch {
  constructor() {
    this.capacity=0;
    this.indices=[null];
    this.data=null;
  }
  build(scene,view,frame,near,far,shadow=false,unbounded=false,doorsOnly=false) {
    const {width,height}=frame;
    const saved=doorsOnly?this.staticBatch:null;
    const head=saved?.count ?? 0;
    const rows=Math.max(1,Math.ceil((2+head+view.items.length)/ROW_RECORDS));
    if (rows>this.capacity) {
      this.capacity=rows;
      const data=this.data,proxies=this.proxies;
      this.data=new Float32Array(rows*ROW_RECORDS*STRIDE);
      this.proxies=new Float32Array(rows*ROW_RECORDS*12);
      if (saved) {this.data.set(data);this.proxies.set(proxies);}
    }
    this.indices.length=1+head;
    let area=saved?.area ?? 0,rectArea=saved?.rectArea ?? 0;
    let prefix=saved,box=null;
    const dx=2.08/width,dy=2.08/height,k=scene.k;
    // w = s * dot(ray,F) * k*tanh(r)/r where r≤k*s. Keep the
    // clipping plane strictly behind the closest accepted screen ray.
    const clipW=Math.min(1e-10*Math.min(k,1),.5*Math.tanh(k*near)/Math.hypot(1,frame.tx,frame.ty));
    for (const item of view.items) {
      const {face,lo,hi,rmin,rmax}=item;
      if (face.door && !prefix) prefix={count:this.indices.length-1,area,rectArea};
      if ((face.kind===1||face.kind===2) && lo===0) continue;
      if (shadow && !face.casts) continue;
      const dz=lo>0?lo:(hi<0?-hi:0);
      if (Math.hypot(rmin/k,dz)>far+1e-7 || Math.hypot(rmax/k,Math.max(-lo,hi))<near-1e-7) continue;
      const b=unbounded?FULL:shadow?angularBounds(item,k,view.camera.yaw):projectionBounds(item,frame,k,clipW);
      if (!b) continue;
      const x0=Math.max(-1,b[0]-dx),x1=Math.min(1,b[2]+dx);
      let y0=Math.max(-1,b[1]-dy),y1=Math.min(1,b[3]+dy);
      if (y1>y0 && x1>x0) rectArea+=(x1-x0)*(y1-y0)*.25;
      if (!shadow && !unbounded && frame.U[2]>1e-8) {
        // Since |F+xR+yU| >= 1, any hit above/below the eye also lies
        // above/below the corresponding vertical component bound.
        const sy=frame.U[2]*frame.ty;
        if (lo>0) y0=Math.max(y0,(lo/far-frame.F[2])/sy-dy);
        if (hi<0) y1=Math.min(y1,(hi/far-frame.F[2])/sy+dy);
      }
      if (x1<=x0 || y1<=y0) continue;
      const rect=[x0,y0,x1,y0,x1,y1,x0,y1];
      const coords=!shadow && !unbounded && (x1-x0)*(y1-y0)>.00025?
        conePolygon(item,frame,rect):rect;
      if (coords.length<6) continue;
      if (face.door) {
        if (!box) box=[x0,y0,x1,y1];
        else {
          box[0]=Math.min(box[0],x0);box[1]=Math.min(box[1],y0);
          box[2]=Math.max(box[2],x1);box[3]=Math.max(box[3],y1);
        }
      }
      const id=this.indices.length;
      if (id>65535) throw new RangeError('More than 65535 visible surfaces. Reduce the expanded cell radius.');
      const offset=id*STRIDE;
      this.data.set([x0,y0,x1,y1],offset);
      const base=id*12;
      this.proxies.set(coords,base);
      for (let j=coords.length;j<12;j+=2) {
        this.proxies[base+j]=coords[coords.length-2];
        this.proxies[base+j+1]=coords[coords.length-1];
      }
      writeGeometry(this.data,offset,item,view,scene,frame);
      this.indices.push(face);
      area+=polygonArea(coords);
    }
    this.count=this.indices.length-1;
    this.staticBatch=prefix ?? {count:this.count,area,rectArea};
    this.damage=doorsOnly?dirtyRect(this.doorBox,box,width,height):null;
    this.doorBox=box;
    this.doorRevision=scene.doorRevision;
    this.coverage=this.damage?this.damage[2]*this.damage[3]/(width*height):1;
    this.cell=null;this.cellId=0;
    const cell=scene.lattice;
    if (cell && (!shadow || cell.casts)) {
      if (this.count>=65280) throw new RangeError('Periodic lattice reserves 256 high IDs');
      const id=this.indices.length;
      this.cell=cell;this.cellId=id;
      this.folded=foldIntoCell(cell,view.camera.position);
      this.indices.push(cell);
      this.data.fill(0,id*STRIDE,(id+1)*STRIDE);
      this.data.set([cell.bottom-view.camera.eyeHeight,cell.top-view.camera.eyeHeight,cell.mat,4,
        cell.side,cell.doorWidth,cell.doorHeight,cell.k],id*STRIDE+4);
      this.data.set([0,cell.side,0,cell.top-cell.bottom,cell.doorHeight,cell.gain,0,0],id*STRIDE+20);
    }
    this.rows=Math.ceil(this.indices.length/ROW_RECORDS);
    this.overdraw=area;this.rectArea=rectArea;
    return this;
  }
}
