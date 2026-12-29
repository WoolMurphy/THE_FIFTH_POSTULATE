// Independent artist tools for the sample, not a dependency on FP.geometry.
function regularCell({p=5,q=4,curvature=-1,center=[0,0],yaw=HALF_PI}={}) {
  if (!Number.isInteger(p) || !Number.isInteger(q) || Math.min(p,q)<3 || 1/p+1/q>=.5)
    throw new RangeError('Use integers p,q ≥ 3 with 1/p + 1/q < 1/2');
  if (p>256 || q>256) throw new RangeError('Use at most 256 sides/cells per vertex');
  const c=point(center), k=getKappa(curvature),A=Math.PI/p,B=Math.PI/q;
  const R=Math.acosh(1/(Math.tan(A)*Math.tan(B)));
  const r=Math.acosh(Math.cos(B)/Math.sin(A));
  const side=2*Math.acosh(Math.cos(A)/Math.sin(B))/k;
  const vertices=Array.from({length:p},(_,i)=>unitAlong(c,finite(yaw)+(2*i-1)*A,R));
  return {center:c,vertices,inradius:r/k,circumradius:R/k,side,angle:2*B};
}
function reflection(a,b) {
  const m=unitLerp(a,b,.5),v=local(m,b);
  const angle=2*Math.atan2(v[1],v[0]),x=Math.cos(angle),y=Math.sin(angle);
  return p=>{
    const w=local(m,p);
    return world(m,[x*w[0]+y*w[1],y*w[0]-x*w[1]]);
  };
}
function tessellate({p=5,q=4,center=[0,0],yaw=HALF_PI,curvature=-1,
    layers=3,maxCells=1024,radius=Infinity}={}) {
  if (!Number.isInteger(layers) || layers<0 || layers>10) throw new RangeError('layers must be 0…10');
  if (!Number.isInteger(maxCells) || maxCells<1 || maxCells>20000) throw new RangeError('maxCells must be 1…20000');
  if (!(radius>0)) throw new RangeError('radius must be positive');
  const k=getKappa(curvature), c=point(center),template=regularCell({p,q,yaw,curvature});
  const cells=[],edges=[],seen=new Map(),sides=new Map(),corners=new Map();
  let truncated=false;
  // Work around (0,0), then apply the requested isometry. Hash keys are for
  // deduplication within this bounded preview, not for the infinite tiling graph.
  const key=p=>Math.round(p[0]*1e8)+'/'+Math.round(p[1]*1e8);
  function offer(origin,V,layer) {
    const label=key(origin);
    if (seen.has(label)) return seen.get(label);
    const r=unitDistance([0,0],origin);
    if (r>radius*k+1e-9 || layer>layers) return null;
    if (r>10 || cells.length>=maxCells) { truncated=true; return null; }
    const id=cells.length;
    const cell={id,layer,center:origin,vertices:V,neighbors:Array(p).fill(null),edgeIds:[]};
    seen.set(label,id);cells.push(cell);
    return id;
  }
  offer(template.center,template.vertices,0);
  for (let i=0;i<cells.length;i++) {
    const cell=cells[i],V=cell.vertices;
    for (let j=0;j<p;j++) {
      const a=V[j],b=V[(j+1)%p],ka=key(a),kb=key(b),label=ka<kb?ka+'~'+kb:kb+'~'+ka;
      let edge=sides.get(label);
      if (!edge) {
        edge={id:edges.length,a,b,cells:[i]};
        edges.push(edge);sides.set(label,edge);
      } else if (edge.cells[0]!==i) edge.cells.push(i);
      cell.edgeIds.push(edge.id);
      if (cell.layer<layers && edge.cells.length===1) {
        const reflect=reflection(a,b);
        offer(reflect(cell.center),V.map(reflect).reverse(),cell.layer+1);
      }
    }
  }
  function canonical(p) {
    const id=key(p);
    if (!corners.has(id)) corners.set(id,world(c,p));
    return corners.get(id);
  }
  for (const cell of cells) {
    cell.center=world(c,cell.center);
    cell.vertices=cell.vertices.map(canonical);
    cell.neighbors=cell.edgeIds.map(e=>edges[e].cells.find(i=>i!==cell.id) ?? null);
  }
  for (const e of edges) { e.a=canonical(e.a); e.b=canonical(e.b); }
  return {cells,edges,truncated,side:template.side,inradius:template.inradius,
    circumradius:template.circumradius};
}
function opening({a,b,bottom=0,top=3.3,width,height=2.24,material='concrete',id='gate',
    curvature=-1,offset=.5}={}) {
  const length=math.distance(a,b,curvature);
  const w=positive(width ?? .75*length,'opening.width')/length;
  finite(top);finite(bottom);finite(offset);positive(height,'opening.height');
  if (offset-w/2 < -EPS || offset+w/2>1+EPS || height>top-bottom+EPS)
    throw new RangeError('Opening must fit inside the wall');
  const left=math.lerp(a,b,clamp(offset-w/2,0,1));
  const right=math.lerp(a,b,clamp(offset+w/2,0,1));
  const walls=[
    {id:id+'/A',a,b:left,bottom,top,material},
    {id:id+'/B',a:right,b,bottom,top,material}
  ];
  if (bottom+height<top) walls.push({id:id+'/lintel',a:left,b:right,bottom:bottom+height,top,material});
  return {walls,door:{id,a:left,b:right,bottom,top:bottom+height,material:'door'}};
}
function createTestScene({curvature=-1}={}) {
  const polygon=regularCell({curvature});
  const V=polygon.vertices,ceil=3;
  const gate=opening({a:V[0],b:V[1],width:.74*polygon.side,height:2.24,top:ceil,curvature});
  const room={id:'pentagon',vertices:V,edges:[false,'concrete','tiles','concrete','ash'],floor:0,ceiling:ceil};
  const camera={position:unitAlong([0,0],-HALF_PI,.26),yaw:HALF_PI,pitch:-.125,eyeHeight:1.42,fov:1.26};
  return {curvature,camera,rooms:[room],walls:gate.walls,
    doors:[{...gate.door,mode:'split',open:0}],
    lights:[{id:'bench',position:[0,0],z:2.22,color:'#ffd096',intensity:1.2,shadow:true}],
    metadata:{name:'正交五边形 · {5,4}',...polygon}};
}
const builders=Object.freeze({regularCell,tessellate,opening,cellSpecification,foldCamera,archiveChart,
  reflect:(a,b,p)=>reflection(point(a),point(b))(point(p)),
  footprint:(obj,K=-1)=>boxFootprint(obj,getKappa(K))});
