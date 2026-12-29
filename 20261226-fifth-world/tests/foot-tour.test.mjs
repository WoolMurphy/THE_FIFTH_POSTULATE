// 全线徒步。只复用“想去哪里、按哪个键”的验收剧本。
// 用两个点独立求圆盘内的步幅和切向，图搜索只读实体门洞的两端。
// 不调用世界的求路、引路、跨缝、几何工具或可写内部状态。
import test from 'node:test';
import assert from 'node:assert/strict';
import w from '../index.mjs';
import {complete,operate,ending} from './routes.mjs';

function tangent(z,u) {
  const dx=u.x-z.x,dy=u.y-z.y,c=1-z.x*u.x-z.y*u.y,h=z.y*u.x-z.x*u.y;
  const scale=Math.sqrt((1-z.x*z.x-z.y*z.y)*(1-u.x*u.x-u.y*u.y));
  return {distance:2*Math.asinh(Math.hypot(dx,dy)/scale),angle:Math.atan2(dy*c-dx*h,dx*c+dy*h)};
}
function way(r,start,end) {
  const visited=new Set([start]), queue=[[start,[]]];
  for(const [cell,path] of queue) {
    if(cell===end) return path;
    for(const gate of r.portals) {
      if(gate.kind!=='aisle') continue;
      const far=gate.cell===cell?gate.other:gate.other===cell?gate.cell:null;
      if(far&&!visited.has(far)) {
        visited.add(far);
        queue.push([far,[...path,{cell:far,foot:gate.foot}]]);
      }
    }
  }
  throw new Error('物件与当前格隔绝 '+start+' -> '+end);
}
function trek(original=w.create()) {
  let game=original;
  const visited=new Set([game.scene().id]),touched=new Set(),openings=new Set(),winds=[];
  let strides=0,restored=0;
  function resume() {
    const before=game.view();
    game=w.load(game.serialize());
    const after=game.view();
    delete before.last;delete after.last;
    assert.deepEqual(after,before);
    restored++;
  }
  function pace(amount) {
    // 多帧直行。不重置自平行移动的朝向。
    const n=Math.ceil(amount/.053);
    for(let i=0;i<n;i++) {
      const old=game.pose();
      const event=game.move(amount/n);
      assert.ok(event.ok&&!event.blocked,JSON.stringify({old,amount,i,event}));
      assert.ok(Math.abs(event.moved-amount/n)<1e-10);
      strides++;
      for(const ev of event.events) {
        if(ev.type==='cell') openings.add(old.cell+'>'+ev.cell);
        if(ev.type==='seam') winds.push(ev.direction);
      }
    }
  }
  function go(p) {
    const {p:z,yaw}=game.pose();
    const {angle,distance}=tangent(z,p);
    if(distance<1e-10) return;
    assert.ok(game.turn(angle-yaw).ok);
    pace(distance);
    assert.ok(tangent(game.pose().p,p).distance<5e-10);
  }
  function walkTo(id) {
    const r=game.scene(),spot=r.objects.find(o=>o.id===id);
    assert.ok(spot,r.id+'/'+id);
    const start=game.pose().cell;
    const center=k=>r.cells.find(c=>c.id===k).center;
    const path=way(r,start,spot.cell);
    if(path.length) go(center(start));
    for(const leg of path) {
      go(leg.foot);
      go(center(leg.cell));
      assert.equal(game.pose().cell,leg.cell);
    }
    go(spot.p);
    assert.ok(game.view().objects.find(o=>o.id===id).near);
    touched.add(r.id+'/'+id);
    return {ok:true};
  }
  function touch(id,verb) {
    if(verb==='cross') {
      assert.equal(game.scene().id,'r7');
      const sign=id==='plus'?1:-1;
      const old=game.pose();
      game.turn((sign>0?0:Math.PI)-old.yaw);
      pace(.32);
      assert.equal(game.pose().wind,old.wind+sign);
      resume();
      return {ok:true};
    }
    const result=game.use(id,verb);
    assert.ok(result.ok,result.text);
    visited.add(game.scene().id);
    resume();
    return result;
  }
  return {guide:walkTo,use:touch,scene:()=>game.scene(),view:()=>game.view(),current:()=>game,
    trace:()=>({visited,touched,openings,winds,strides,restored})};
}
test('全线徒步 · 分帧转身与步行，踏过两向接缝，逐动作读档，经历全部场景与三份结案',t=>{
  const p=trek();
  for(let ch=0;ch<8;ch++) {
    if(ch===0) operate(p,'slab','read');
    complete(p,ch);
    if(ch===3) operate(p,'brake','fold');
    if(ch===4) {
      operate(p,'hatch','enter');operate(p,'drive','enter');
      operate(p,'S1','belt-C');operate(p,'S3','belt-C');
      for(const id of ['A0','B1','B2','A3']) operate(p,id,'press');
      operate(p,'C','print');
      assert.ok(p.view().annex.complete);
      operate(p,'return','enter');operate(p,'return','enter');
    }
    if(ch<7) operate(p,'next','enter');
  }
  operate(p,'desk','attach');
  const end=p.view();
  assert.ok(end.addendum&&end.anglePaper&&end.printSlip);
  assert.ok(end.flags.clear.every(Boolean)&&end.flags.taken.every(Boolean));
  assert.equal(end.inventory.length,16);
  const {visited,winds,strides,restored}=p.trace();
  assert.deepEqual([...visited].sort(),Object.keys(w.rooms).sort());
  assert.deepEqual(winds,[1,-1]);
  assert.equal(end.pose.wind,0);
  for(const option of w.story.endings) {
    const q=trek(w.load(p.current().serialize()));
    ending(q,option.id);
    assert.equal(q.current().beforeEnding().view().ending,null);
  }
  t.diagnostic(strides+' 次独立移动，'+restored+' 次操作后读回，'+visited.size+' 张现场图。');
});
test('徒步返回 · 双向通过档案馆每一扇门及所有回程渡门，纸样与工单持久',()=>{
  const p=trek();
  for(let ch=0;ch<8;ch++) {
    complete(p,ch);
    if(ch<7) operate(p,'next','enter');
  }
  for(let ch=7;ch>0;ch--) {
    if(ch===4) {
      const doors=p.scene().portals.filter(e=>e.kind==='aisle');
      for(const link of doors) {
        p.guide(link.cell);p.guide(link.other);p.guide(link.cell);
      }
      const {openings}=p.trace();
      assert.equal(doors.length,15);
      assert.equal(openings.size,30);
      for(const e of doors) for(const [a,b] of [[e.cell,e.other],[e.other,e.cell]]) assert.ok(openings.has(a+'>'+b));
    }
    operate(p,'back','enter');
    assert.equal(p.view().chapter,ch-1);
  }
  operate(p,'slab','fold');
  assert.equal(p.scene().id,'r0');
  assert.ok(p.view().anglePaper);
  assert.equal(p.view().inventory.length,16);
});
