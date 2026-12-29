// 小型关卡步行替身。真实测地步进、沿程运输镜头、连续扫掠检查和双曲柱面折返。
// 这里的动作只是 FP.world 的关卡输入。集成宿主可把自己的输入换算成弧长和转角。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, c=w.config;
  const {distance,bearing,advance,transport,wrap,along,shift,shiftPose,contains,readFermi}=m;
  const {abs,min,max,atan2,hypot,ceil,PI}=Math;
  const getCell=(r,id)=>r.cells.find(cell=>cell.id===id);
  const getObject=(r,id)=>r.objects.find(o=>o.id===id);
  const adj=(r,id,next)=>!!getCell(r,id)?.neighbors.includes(next);
  const boundaryCache=new WeakMap();
  function sections(r) {
    if(!boundaryCache.has(r)) {
      const images=r.quotient?[-1,0,1]:[0];
      const list=images.flatMap(i=>r.walls.map(wall=>{
        const a=i?shift(wall.a,i*c.period):wall.a,b=i?shift(wall.b,i*c.period):wall.b;
        return {a,b,length:distance(a,b),v:m.polar(bearing(a,b))};
      }));
      boundaryCache.set(r,list);
    }
    return boundaryCache.get(r);
  }
  function clearance(r,p) {
    let best=Infinity;
    for(const {a,b,length,v} of sections(r)) {
      const q=m.local(a,p), den=m.norm2(q), u=m.dot(v,q);
      const d=u<=0?distance(a,p):2*u>=(1+den)*Math.tanh(length)?distance(b,p):
        abs(Math.asinh(2*m.cross(v,q)/(1-den)));
      best=min(best,d);
    }
    return best;
  }
  const bodyMin=c.bodyRadius-2e-12;
  // d(·,墙) 为 1-Lipschitz。能用两端下界放行时无需逐墙求极值。
  // 否则有限两段的最短线只可能在端点、交点或公垂线上。
  function safe(r,a,b,len,da,db) {
    if(min(da,db)<bodyMin) return false;
    if((da+db-len)*.5>=bodyMin) return true;
    const heading=bearing(a,b);
    for(const wall of sections(r)) {
      if(m.segmentDistance(a,b,wall.a)<bodyMin||m.segmentDistance(a,b,wall.b)<bodyMin) return false;
      const q=m.local(wall.a,a);
      const v=m.polar(heading-transport(wall.a,a));
      // 沿步长 t，墙的有向距离 δ 满足 sinh δ=A cosh t+B sinh t。
      // 求零点及驻点，两端已查。用初速度求 B，避免小步差商的消减。
      const A=2*m.cross(wall.v,q)/(1-m.norm2(q));
      const B=m.cross(wall.v,v)+A*m.dot(q,v);
      for(const tanhT of [-A/B,-B/A]) {
        if(!(tanhT>0&&tanhT<Math.tanh(len))) continue;
        const mid=advance(a,heading,Math.atanh(tanhT));
        if(m.segmentDistance(wall.a,wall.b,mid)<bodyMin) return false;
      }
    }
    return true;
  }
  function locate(r,p,previous) {
    if(previous&&contains(getCell(r,previous).outline,p)) return previous;
    return r.cells.find(t=>contains(t.outline,p))?.id;
  }
  function legalPose(r,p,cell) {
    const roomCell=getCell(r,cell);
    return !!roomCell&&m.inDisk(p)&&contains(roomCell.outline,p)&&clearance(r,p)>=bodyMin;
  }
  function fold(r,p,yaw) {
    if(!r.quotient) return {p,yaw,wind:0};
    const {s,t}=readFermi(p);
    // 切向沿缝走时留在原图一侧。只在明确越过后才移动图及计圈。
    if(abs(abs(s)-c.halfPeriod)<=2e-13) {
      return {p:m.fermi(Math.sign(s)*c.halfPeriod,t),yaw,wind:0};
    }
    if(abs(s)>c.halfPeriod) {
      const k=s>0?1:-1;
      return {...shiftPose(p,yaw,-c.period*k),wind:k};
    }
    return {p,yaw,wind:0};
  }
  // 长度上限确保共边事件逐一登记。扫掠判在未折回的覆盖空间中做。
  function walk(s,forward,right,notify) {
    const r=w.rooms[s.room],total=hypot(forward,right);
    if(total===0) return {moved:0,blocked:false};
    const steps=ceil(total/.04),len=total/steps,offset=atan2(-right,forward);
    let d=clearance(r,s.p),moved=0;
    for(let i=0;i<steps;i++) {
      const target=advance(s.p,s.yaw+offset,len), de=clearance(r,target);
      if(!safe(r,s.p,target,len,d,de)) return {moved,blocked:true};
      const yaw=wrap(s.yaw+transport(s.p,target));
      const next=fold(r,target,yaw),cell=locate(r,next.p,s.cell);
      if(!cell||(cell!==s.cell&&!adj(r,s.cell,cell))) return {moved,blocked:true};
      s.p=next.p; s.yaw=next.yaw; moved+=len;
      if(next.wind) notify('w',next.wind);
      if(cell!==s.cell) notify('t',cell);
      d=next.wind?clearance(r,s.p):de;
    }
    return {moved,blocked:false};
  }
  function corridor(r,from,to) {
    const seen=new Set([from]), q=[[from]];
    for(let i=0;i<q.length;i++) {
      const path=q[i],last=path.at(-1);
      if(last===to) return path;
      for(const n of getCell(r,last).neighbors) if(!seen.has(n)) {
        q.push([...path,n]); seen.add(n);
      }
    }
    return null;
  }
  function route(s,id) {
    const r=w.rooms[s.room], obj=getObject(r,id);
    if(!obj) return null;
    const tiles=corridor(r,s.cell,obj.cell);
    if(!tiles) return null;
    const pts=tiles.length>1?tiles.map(t=>getCell(r,t).center):[];
    pts.push(obj.p);
    return {tiles,pts};
  }
  function toPoint(s,p,notify) {
    const d=distance(s.p,p);
    if(d<1e-9) return {moved:0,blocked:false};
    s.yaw=bearing(s.p,p);
    return walk(s,d,0,notify);
  }
  function guide(s,id,notify) {
    const r=w.rooms[s.room],dest=route(s,id);
    if(!dest) return {blocked:true,moved:0};
    let moved=0;
    for(const point of dest.pts) {
      let result=toPoint(s,point,notify);
      moved+=result.moved;
      if(result.blocked) {
        // 狭门边缘的直接连线或会擦到门柱。先退回本格中心。
        const escape=toPoint(s,getCell(r,s.cell).center,notify);
        moved+=escape.moved;
        if(escape.blocked) return {blocked:true,moved};
        result=toPoint(s,point,notify);
        moved+=result.moved;
        if(result.blocked) return {blocked:true,moved};
      }
    }
    const obj=getObject(r,id);
    // 站到标记上后面朝相关墙面或工作场地。任何谜题动作仍需另按。
    const door=r.portals.find(e=>e.id===id);
    if(door) s.yaw=bearing(s.p,door.foot);
    else if(distance(s.p,getCell(r,obj.cell).center)>.06) s.yaw=bearing(s.p,getCell(r,obj.cell).center);
    return {moved,blocked:false};
  }
  function crossSeam(s,sign,notify) {
    return toPoint(s,m.fermi(sign*(c.halfPeriod+.17),0),notify);
  }
  function enter(s,roomId,returnId) {
    const r=w.rooms[roomId],anchor=returnId&&getObject(r,returnId);
    s.room=roomId;
    if(anchor) {
      s.p={...anchor.p}; s.cell=anchor.cell;
      s.yaw=bearing(anchor.p,getCell(r,s.cell).center);
    } else {
      s.p={...r.spawn.p}; s.yaw=r.spawn.yaw;
      s.cell=locate(r,s.p);
    }
  }
  function near(s,o) {
    return s.cell===o.cell&&distance(s.p,o.p)<=o.reach+1e-10;
  }
  w.navigation=Object.freeze({getCell,getObject,adj,sections:r=>structuredClone(sections(r)),
    clearance,legalPose,walk,corridor,route,guide,crossSeam,enter,near});
})(globalThis);
