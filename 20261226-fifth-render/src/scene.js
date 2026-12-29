// A face is an opaque finite vertical sheet, a geodesic triangle or a horizon plane.
// Scene compilation owns its arrays. No mutation of world or geometry module data.
function polygonTriangles(poly) {
  // Projective Klein coordinates preserve simple polygon topology and convexity.
  const n = poly.length;
  if (n<3) throw new RangeError('A horizontal polygon needs at least three vertices');
  const K = poly.map(klein);
  const turn = (a,b,c)=>det2(sub2(b,a),sub2(c,a));
  const scale = Math.max(...K.map(x=>len2(sub2(x,K[0]))));
  const tol = Math.max(1e-29,scale*scale*2e-14);
  let area = 0;
  for (let i=1;i<n-1;i++) area+=turn(K[0],K[i],K[i+1]);
  if (Math.abs(area)<=tol) throw new RangeError('Degenerate horizontal polygon');
  const ids = Array.from({length:n},(_,i)=>area>0?i:n-i-1);
  // Defensive validation matters for rooms authored in another module.
  function on(a,b,c) {
    return Math.abs(turn(a,b,c))<=tol && dot2(sub2(c,a),sub2(c,b))<=tol;
  }
  for (let i=0;i<n;i++) {
    const a=K[i], b=K[(i+1)%n];
    if (len2(sub2(a,b))<1e-15) throw new RangeError('Repeated vertex in horizontal polygon');
    for (let j=i+2;j<n;j++) {
      if (i===0 && j===n-1) continue;
      const c=K[j], d=K[(j+1)%n];
      if ((turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0)
        ||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)) {
        throw new RangeError('Horizontal polygon must be simple');
      }
    }
  }
  const out = [];
  while (ids.length>3) {
    const m=ids.length;
    let removed=false;
    for (let i=0;i<m;i++) {
      const ia=ids[(i+m-1)%m], ib=ids[i], ic=ids[(i+1)%m];
      const a=K[ia],b=K[ib],c=K[ic],g=turn(a,b,c);
      if (g < -tol) continue;
      if (g>tol) {
        if (ids.some(j=>j!==ia && j!==ib && j!==ic && insideTriangle(a,b,c,K[j],tol))) continue;
        out.push([ia,ib,ic]);
      }
      ids.splice(i,1); removed=true; break;
    }
    if (!removed) throw new Error('Could not triangulate horizontal polygon');
  }
  if (Math.abs(turn(...ids.map(i=>K[i])))>tol) out.push(ids);
  return out;
}
function boxFootprint(obj,k) {
  if (obj.vertices) return obj.vertices.map(p=>point(p));
  const center = point(obj.position ?? obj.pos,'object.position');
  const angle = finite(obj.yaw ?? obj.angle ?? 0, 'object.yaw');
  const w = positive(obj.width ?? .3,'object.width')*.5;
  const d = positive(obj.depth ?? .3,'object.depth')*.5;
  return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>
    point(unitAlong(center,angle+Math.atan2(y,x),k*Math.hypot(x,y)),'object corner'));
}
function compileScene(source = {}, curvature = source.curvature ?? -1) {
  const k=getKappa(curvature), materials=palette(source.materials);
  const points=[], faces=[], pointKeys=new Map(), doors=[], values=new Map();
  const lights=(source.lights ?? []).map(lamp);
  if (new Set(lights.map(l=>l.id)).size!==lights.length) throw new RangeError('Duplicate light id');
  const props=[...(source.objects ?? []),...(source.mechanisms ?? []),...(source.interactables ?? []),
    ...(source.cylinders ?? []).map(c=>({...c,type:'cylinder'}))];
  const floorZ=finite(typeof source.floor==='number'?source.floor:source.floor?.z ?? 0,'floor');
  const topZ=finite(typeof source.ceiling==='number'?source.ceiling:source.ceiling?.z ?? 3.4,'ceiling');
  let serial=0,sheet=0;
  function vertex(p,cache=true) {
    const key=cache?p[0]+','+p[1]:null;
    if (cache && pointKeys.has(key)) return pointKeys.get(key);
    const v=points.length;
    points.push(p);
    if (cache) pointKeys.set(key,v);
    return v;
  }
  function flags(s,base,id) {
    return {id:s.id ?? id ?? 'face-'+serial++,mat:materials.add(s.material ?? base),
      casts:s.castShadow!==false, interactive:!!s.interactive,
      solid:s.solid!==false, value:finite(s.value ?? 0,'value'),
      gain:Math.max(0,finite(s.gain ?? 1,'gain')),payload:s.data};
  }
  function addWall(s,id,dynamic=false) {
    if (s.visible===false) return;
    const a=point(s.a ?? s.start,'wall.a'), b=point(s.b ?? s.end,'wall.b');
    const bottom=finite(s.bottom ?? s.z0 ?? floorZ,'wall.bottom');
    const top=finite(s.top ?? s.z1 ?? (s.height==null?topZ:bottom+s.height),'wall.top');
    const length=unitDistance(a,b)/k;
    if (top<bottom) throw new RangeError('wall.top is below wall.bottom');
    if (top===bottom || length<1e-12) return;
    const attr={...flags(s,'concrete',id),sheet:++sheet,door:dynamic};
    // Keep nominally equal 2.2-radius panels from gaining a second face
    // only because libm rounded the endpoint geodesic a few ulps upward.
    const count=Math.max(1,Math.ceil(length*k/2.2-2e-13));
    const fullW=positive(s.uvWidth ?? length,'uvWidth'),fullH=positive(s.uvHeight ?? top-bottom,'uvHeight');
    if (s.annulus) {
      const a=s.annulus;
      const inner=finite(a.inner ?? 0,'annulus.inner'),outer=positive(a.outer,'annulus.outer');
      if (inner<0 || inner>=outer) throw new RangeError('Require 0 ≤ inner < outer');
      attr.annulus=[inner,outer,finite(a.u ?? fullW*.5),finite(a.v ?? fullH*.5)];
    }
    let ia=vertex(a,!dynamic);
    for (let i=0;i<count;i++) {
      const ib=vertex(i+1===count?b:unitLerp(a,b,(i+1)/count),!dynamic);
      const len=length/count, L=k*len;
      faces.push({...attr,kind:0,ia,ib,bottom,top,len,L,
        chm:2*Math.sinh(.5*L)**2,sh:Math.sinh(L),
        u0:finite(s.uOffset ?? 0)+i*len,v0:finite(s.vOffset ?? 0),fullW,fullH});
      ia=ib;
    }
  }
  function addPlane(s,id,base='floor') {
    if (s.visible===false) return;
    const z=finite(s.z,'plane.z'), attr=flags(s,base,id);
    const anchor=vertex(point(s.anchor ?? [0,0],'plane.anchor'));
    const yaw=finite(s.yaw ?? 0,'plane.yaw');
    const common={...attr,sheet:++sheet,anchor,yaw,bottom:z,top:z};
    if (!s.vertices) {
      faces.push({...common,kind:2}); return;
    }
    const V=s.vertices.map(p=>point(p,'plane vertex'));
    const ids=V.map(p=>vertex(p));
    const boundary=(i,j)=>Math.abs(i-j)===1 || Math.abs(i-j)===V.length-1;
    for (const [i,j,h] of polygonTriangles(V)) {
      faces.push({...common,kind:1,ia:ids[i],ib:ids[j],ic:ids[h],
        radius:Math.max(unitDistance(V[i],V[j]),unitDistance(V[i],V[h])),
        edges:[boundary(i,j),boundary(j,h),boundary(h,i)]});
    }
  }
  // Infinite horizontal surfaces are opt-in for rooms and the default for a wall soup.
  const rooms=source.rooms ?? [];
  for (const [key,z] of [['floor',floorZ],['ceiling',topZ]]) {
    const def=source[key];
    if (def===false || def===null || (def===undefined && rooms.length>0)) continue;
    const desc=typeof def==='object'?def:{};
    const mat=typeof def==='string'?def:source[key+'Material'] ?? key;
    addPlane({...desc,z},key,mat);
  }
  for (let n=0;n<rooms.length;n++) {
    const r=rooms[n], id=r.id ?? 'room-'+n;
    const V=r.vertices.map(p=>point(p,'room vertex'));
    const floor=typeof r.floor==='number'?r.floor:r.floorZ ?? floorZ;
    const ceil=typeof r.ceiling==='number'?r.ceiling:r.ceilingZ ?? topZ;
    if (ceil<=floor) throw new RangeError('Room ceiling must be above its floor');
    if (r.floor!==false) addPlane({z:floor,vertices:V,material:r.floorMaterial,anchor:r.anchor},id+'/floor');
    if (r.ceiling!==false) addPlane({z:ceil,vertices:V,material:r.ceilingMaterial,anchor:r.anchor},id+'/ceiling','ceiling');
    if (r.walls!==false) V.forEach((a,i)=>{
      const e=(r.edges ?? r.walls)?.[i];
      if (e===false || e===null) return;
      const opts=typeof e==='string'?{material:e}:e;
      addWall({a,b:V[(i+1)%V.length],...opts,material:opts?.material ?? r.wallMaterial,
        bottom:opts?.bottom ?? opts?.z0 ?? floor,
        top:opts?.top ?? opts?.z1 ?? (opts?.height==null?ceil:undefined)},id+'/wall-'+i);
    });
  }
  for (const s of [...(source.walls ?? []),...(source.segments ?? [])]) addWall(s);
  for (const s of source.lines ?? []) {
    if (s.visible===false) continue;
    if (s.annulus) throw new RangeError('Finite annular cutouts require a wall segment');
    const bottom=finite(s.bottom ?? floorZ,'line.bottom');
    const top=finite(s.top ?? (s.height==null?topZ:bottom+s.height),'line.top');
    if (top<=bottom) throw new RangeError('Empty line height');
    faces.push({...flags(s,'concrete'),kind:5,sheet:++sheet,line:orientedLine(s),bottom,top,
      u0:finite(s.uOffset ?? 0),v0:finite(s.vOffset ?? 0),
      fullW:positive(s.uvWidth ?? 1,'uvWidth'),fullH:positive(s.uvHeight ?? top-bottom,'uvHeight')});
  }
  for (const s of [...(source.planes ?? []),...(source.slabs ?? [])]) addPlane(s);
  for (const obj of props) {
    if (obj.visible===false) continue;
    const id=obj.id ?? 'object-'+serial++;
    if (obj.a || obj.start) { addWall(obj,id); continue; }
    const lo=finite(obj.bottom ?? obj.z ?? floorZ);
    const hi=finite(obj.top ?? lo+positive(obj.height ?? .45,'object.height'));
    if (hi<=lo) throw new RangeError('Object height must be positive');
    const mat=obj.material ?? 'steel';
    if (obj.type==='cylinder') {
      const r=positive(obj.radius,'cylinder.radius');
      const R=k*r;
      if (R>12) throw new RangeError('Cylinder radius exceeds 12 curvature radii');
      const center=vertex(point(obj.position ?? obj.pos,'cylinder.position'));
      faces.push({...flags(obj,mat,id),kind:3,center,bottom:lo,top:hi,r,R,sh:Math.sinh(R),
        yaw:finite(obj.yaw ?? 0),caps:obj.caps!==false,
        fullW:TAU*Math.sinh(R)/k,fullH:hi-lo,u0:finite(obj.uOffset ?? 0),v0:0});
      continue;
    }
    const V=boxFootprint(obj,k);
    if (obj.sides!==false) V.forEach((a,i)=>{
      if (obj.sides?.[i]===false || obj.sides?.[i]===null) return;
      addWall({...obj,material:obj.sides?.[i] ?? mat,a,b:V[(i+1)%V.length],bottom:lo,top:hi},id);
    });
    if (obj.caps!==false) {
      const base={...obj,vertices:V,anchor:obj.anchor ?? obj.position ?? V[0]};
      addPlane({...base,z:hi,material:obj.topMaterial ?? mat},id);
      addPlane({...base,z:lo,material:obj.bottomMaterial ?? mat},id);
    }
  }
  const staticFaces=faces.length, staticPoints=points.length, staticSheets=sheet;
  for (const [i,s] of (source.doors ?? []).entries()) {
    const a=point(s.a,'door.a'),b=point(s.b,'door.b'),id=s.id ?? 'door-'+i;
    if (doors.some(x=>x.id===id)) throw new Error('Duplicate door id '+id);
    const bottom=finite(s.bottom ?? s.z0 ?? floorZ);
    const top=finite(s.top ?? s.z1 ?? bottom+(s.height ?? 2.35));
    if (top<=bottom || unitDistance(a,b)<EPS) throw new RangeError('Empty door '+id);
    const mode=s.mode ?? 'lift';
    if (!['lift','slide','split'].includes(mode)) throw new RangeError('Unknown door mode');
    const def={...s,material:s.material ?? 'door',interactive:s.interactive ?? true,id,a,b,bottom,top,mode,
      open:clamp(finite(s.open ?? 0,'door.open'),0,1)};
    // Validate even a fully retracted leaf now. Otherwise a later edit
    // could discover malformed cutouts halfway through refreshing all doors.
    if (s.annulus) def.annulus={...s.annulus};
    if (def.open===1) addWall({...def,uvWidth:unitDistance(a,b)/k,uvHeight:top-bottom},id,true);
    materials.add(def.material); doors.push(def);
  }
  function refreshDoors() {
    faces.length=staticFaces; points.length=staticPoints;sheet=staticSheets;
    for (const door of doors) {
      const {a,b,bottom,top,open,mode}=door;
      if (open>=1) continue;
      const w=unitDistance(a,b)/k, h=top-bottom;
      const fixed={...door,uvWidth:w,uvHeight:h};
      if (mode==='lift') {
        addWall({...fixed,bottom:bottom+h*open},door.id,true);
      } else if (mode==='slide') {
        addWall({...fixed,a:unitLerp(a,b,open)},door.id,true);
      } else {
        const l=.5*(1-open);
        addWall({...fixed,b:unitLerp(a,b,l),uOffset:.5*w*open},door.id,true);
        addWall({...fixed,a:unitLerp(a,b,1-l),uOffset:.5*w},door.id,true);
      }
    }
  }
  refreshDoors();
  const lattice=source.lattice?compileLattice(source.lattice,curvature,materials):null;
  return {source,k,curvature,materials,points,faces,lights,doors,values,refreshDoors,floorZ,topZ,lattice,
    staticFaces,staticPoints,doorRevision:0};
}
function trace(scene,camera,dir,near=0.002,far=12,filter=null,cached=null) {
  if (finite(near,'near')<0 || typeof far!=='number' || !(far>near)) throw new RangeError('Expected 0 ≤ near < far');
  const cam=cameraOf(camera), d=direction(dir), k=scene.k;
  const V=cached?.camera.position[0]===cam.position[0] && cached.camera.position[1]===cam.position[1]?
    cached.vertices:scene.points.map(p=>viewPoint(cam.position,p));
  let best=null, limit=far;
  if (scene.lattice && (!filter || filter(scene.lattice))) {
    const face=scene.lattice,h=intersectLattice(face,cam,d,near,limit);
    if (h) {
      limit=h.distance;
      best={...h,id:face.id,kind:'lattice',interactive:false,data:face.payload,
        material:scene.materials.entries[face.mat],
          position:rayPosition(cam.position,d,k*limit)};
    }
  }
  for (const face of scene.faces) {
    if (filter && !filter(face)) continue;
    let hit;
    if (!face.kind) {
      const A=V[face.ia], B=V[face.ib];
      hit=intersectVertical(A,B,segmentData(A,B),face.L,k,cam,d,face.bottom,face.top);
      if (hit && face.annulus) {
        const [inner,outer,u,v]=face.annulus;
        const r=Math.hypot(hit.u+face.u0-u,hit.z-face.bottom+face.v0-v);
        if (r<inner-EPS || r>outer+EPS) continue;
      }
    } else if (face.kind===5) {
      hit=intersectLine(face,cam,d,k);
    } else if (face.kind===3) {
      hit=intersectCylinder(V[face.center],face,d,cam,k,near,limit,scene.points[face.center],dir);
    } else {
      if (Math.abs(d[2])<1e-15) continue;
      const t=(face.bottom-cam.eyeHeight)/d[2];
      if (t<near || t>=limit) continue;
      if (face.kind===1) {
        const pos=rayPosition(cam.position,d,k*t);
        if (!(dot2(pos,pos)<1)) continue;
        // Recenter at the target to keep a distant triangle from becoming a sliver.
        // A hyperbolic ball is geodesically convex. Reject remote triangles
        // before their distant, nearly coincident directions lose all area.
        if (unitDistance(pos,scene.points[face.ia])>face.radius+2e-10) continue;
        const a=klein(local(pos,scene.points[face.ia]));
        const b=klein(local(pos,scene.points[face.ib]));
        const c=klein(local(pos,scene.points[face.ic]));
        const maxEdge=Math.max(len2(sub2(b,a)),len2(sub2(c,a)),len2(sub2(b,c)));
        if (!insideTriangle(a,b,c,[0,0],1e-13*maxEdge)) continue;
      }
      hit={distance:t,z:face.bottom,u:null,normal:[0,0,-Math.sign(d[2])]};
    }
    if (!hit || hit.distance<near || hit.distance>=limit) continue;
    limit=hit.distance;
    best={...hit,id:face.id,interactive:face.interactive,data:face.payload,
      material:scene.materials.entries[face.mat],kind:['wall','triangle','plane','cylinder','lattice','line'][face.kind],
      u:hit.u==null?null:hit.u+face.u0,
      v:hit.u==null?null:hit.z-face.bottom+face.v0,
      position:rayPosition(cam.position,d,k*limit)};
  }
  if (best) best.positionInDisc=dot2(best.position,best.position)<1;
  return best;
}

// Rare nearly tangent cylinder intersections lose the sign of the
// discriminant when the horizontal determinant cancels. Evaluate its two
// polynomial factors on a 128-bit binary grid from the original inputs,
// before normalizing the direction. All metric operations stay binary64.
function preciseCrossTrack(eye,center,dir) {
  const max=Math.max(Math.abs(dir[0]),Math.abs(dir[1]));
  const scale=2**-clamp(Math.floor(Math.log2(max)),-1023,1023);
  const fixed=x=>BigInt(Math.round(x*2**128));
  const one=1n<<256n;
  const x=fixed(eye[0]),y=fixed(eye[1]),a=fixed(center[0]),b=fixed(center[1]);
  const u=fixed(dir[0]*scale),v=fixed(dir[1]*scale);
  const dx=a-x,dy=b-y,eyeWeight=one-x*x-y*y,centerWeight=one-a*a-b*b;
  const det=eyeWeight*(u*dy-v*dx)-(dx*dx+dy*dy)*(u*y-v*x);
  return 2*Number(det)/Number(eyeWeight*centerWeight)/Math.hypot(dir[0]*scale,dir[1]*scale);
}
function intersectCylinder(C,face,d,cam,k,near,far,center,dir) {
  const q=len2(d), u=q>1e-15?[d[0]/q,d[1]/q]:[1,0];
  let h=det2(u,C.K)/C.sech;
  if (q>1e-15 && Math.abs(Math.abs(h)-face.sh)<Math.max(1e-8*(1+face.sh),512*Number.EPSILON/C.sech))
    h=preciseCrossTrack(cam.position,center,dir);
  if (Math.abs(h)>face.sh+16*Number.EPSILON*Math.max(1,face.sh)) return null;
  const a=Math.hypot(1,h);
  const foot=Math.asinh(dot2(u,C.K)/(C.sech*a));
  const half=Math.asinh(Math.sqrt(Math.max(0,(face.sh-Math.abs(h))*(face.sh+Math.abs(h))))/a);
  const low=foot-half,high=foot+half;
  let s=far,cap=0,root=1;
  if (q>1e-15) {
    for (const r of [low,high]) {
      const t=r/(q*k);
      if (t>=near && t<s && withinRelativeHeight(d[2]*t,face.bottom-cam.eyeHeight,face.top-cam.eyeHeight)) {
        s=t;root=r===low?1:-1;
      }
    }
  }
  if (face.caps && Math.abs(d[2])>1e-15) {
    for (const z of [face.bottom,face.top]) {
      const t=(z-cam.eyeHeight)/d[2],r=t*k*q;
      const tolerance=EPS*k+32*Number.EPSILON*(Math.abs(foot)+half+Math.abs(r));
      if (t>=near && t<s && r>=low-tolerance && r<=high+tolerance) {
        s=t; cap=-Math.sign(d[2]);
      }
    }
  }
  if (s===far) return null;
  const z=cam.eyeHeight+s*d[2];
  if (cap) return {distance:s,z,u:null,normal:[0,0,cap]};
  // The center's transverse coordinate h in Fermi space is invariant along
  // the ray. Do not compute a direction by subtracting two saturated radii.
  const y=clamp(h/face.sh,-1,1), x=-Math.sqrt(Math.max(0,(1-y)*(1+y)));
  const nx=x*u[0]+root*y*u[1],ny=x*u[1]-root*y*u[0];
  const b=dot2(u,C.K)/C.sech,zc=Math.hypot(a,b),e=Math.exp(-q*s*k);
  const t=(1-e)/(1+e);
  const dr=b>0?1+a*a/(zc+b)+b*2*e/(1+e):1+zc-b*t;
  const ang=2*Math.atan2(det2(cam.position,center),1-dot2(cam.position,center))+face.yaw;
  const theta=Math.atan2(root*ny,root*nx)-2*Math.atan2(h*t,dr)-ang;
  const angle=(wrapAngle(theta)+TAU)%TAU;
  return {distance:s,z,u:angle*face.sh/k,normal:[nx,ny,0]};
}
