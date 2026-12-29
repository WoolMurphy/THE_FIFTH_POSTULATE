import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import {files} from '../tools/files.mjs';
import {renderManual} from '../tools/manual.mjs';
import w from '../index.mjs';
const src=async file=>(await readFile(new URL('../'+file,import.meta.url),'utf8')).replace(/\r\n?/g,'\n');
const html=await src('ATLAS.html');
const db=JSON.parse(html.match(/id="archive-data">([\s\S]*?)<\/script>/)[1]);
const art=new Script(await src('atlas/map.js')+'\n;atlasMap').runInNewContext();
const count=(p,re)=>[...p.matchAll(re)].length;
const same=(a,b,eps=7e-10)=>assert.ok(Math.abs(a-b)<eps,a+' / '+b);
const anchor=(name,section)=>assert.ok(html.includes('id="'+name+'-'+section+'"'),name+'/'+section);
const {abs,hypot,acosh,asinh,sqrt,cosh,sinh,PI}=Math;
// 独立从洛伦兹坐标复算画在每一页上的实际线段。
function lift(p) {
  const t=p.x*p.x+p.y*p.y,k=2/(1-t);
  return [k-1,k*p.x,k*p.y];
}
function gap(a,b) {
  const u=lift(a),v=lift(b);
  return 2*asinh(.5*sqrt(Math.max(0,(u[1]-v[1])**2+(u[2]-v[2])**2-(u[0]-v[0])**2)));
}
function imageGap(a,b,shift) {
  const [t,x,y]=lift(a),[q,h,z]=lift(b),c=cosh(shift),s=sinh(shift);
  return acosh(Math.max(1,t*(q*c+h*s)-x*(h*c+q*s)-y*z));
}
test('离线本无外来脚本，全部内嵌原稿和数学标记可定位',async()=>{
  assert.doesNotMatch(html,/<script\s+src=|<iframe|<img |<link rel="stylesheet"|@import\s|fetch\s*\(|\uE000/i);
  for(const [,js] of html.matchAll(/<script>([\s\S]+?)<\/script>/g)) new Script(js);
  assert.equal(db.books.length,24);
  const names=new Set(db.books.map(b=>b.key));
  let total=0;
  for(const b of db.books) {
    assert.ok(files.includes(b.file),b.file);
    const doc=renderManual(b.file,await src(b.file));
    assert.ok(html.includes('<template id="page-'+b.key+'">'+doc.content+'</template>'),b.file);
    assert.equal(count(doc.content,/<math xmlns=/g),b.count);
    assert.equal(count(doc.content,/<annotation encoding="application\/x-tex">/g),b.count);
    total+=b.count;
    assert.equal(new Set(b.index.map(h=>h.id)).size,b.index.length);
    for(const s of b.index) anchor(b.key,s.id);
    for(const url of doc.links) {
      if(url.startsWith('#book/')) assert.ok(names.has(url.split('/')[1]),url);
      else if(!/^https?:\/\//.test(url))assert.ok(url==='#plan/r4'||url==='examples/checkpoints/'||files.includes(url),url);
    }
  }
  assert.ok(total>=830);assert.equal(count(html,/<math xmlns=/g),total);
  assert.equal(count(html,/<script\b/g),2);
});
test('原件夹 · 16 张的标题、正文、来源与落闸前实际背包逐一对应',async()=>{
  const g=w.load(await src('examples/checkpoints/decision.json'));
  const bag=g.view().inventory;
  assert.equal(bag.length,16);assert.equal(db.papers.length,bag.length);
  for(const [i,{object,room,...paper}] of db.papers.entries()){
    assert.deepEqual(paper,bag[i]);
    const scene=w.rooms[room],device=scene.objects.find(o=>o.id===object);
    assert.equal(scene.ch,paper.ch);assert.equal(device.kind,paper.kind);
    assert.equal(room,paper.kind==='secret'?'a'+paper.ch:'r'+paper.ch);
    assert.equal(db.papers[i^1].ch,paper.ch);
  }
});
test('按章、题号、数学主题、支线和操作页检索均能抵达',()=>{
  assert.equal(db.puzzles.length,34);assert.equal(new Set(db.puzzles.map(q=>q.id)).size,34);
  assert.equal(db.puzzles.filter(q=>q.kind!=='候选').length,26);
  assert.equal(db.themes.length,12);
  db.themes.forEach((name,i)=>assert.ok(db.puzzles.some(q=>q.tags.includes(i+1)),name));
  for(const q of db.puzzles) {
    anchor(q.doc,q.id);
    if(q.kind==='样片')anchor(q.manual,q.id);
    if(q.station)assert.ok(db.plans.some(r=>r.id===q.station));
  }
  assert.equal(db.plans.length,18);
  for(const c of db.levels) {
    anchor('CHAPTERS','ch'+c.id);
    for(const id of c.rooms)assert.equal(db.plans.find(r=>r.id===id).ch,c.id);
  }
});
test('所有起止对的测线与引路，按折线逐段积分，环口独立取覆盖像最小值',()=>{
  let n=0,split=0,cuts=0;
  for(const r of db.plans) {
    const {routes,...plan}=r;
    assert.deepEqual(plan,JSON.parse(JSON.stringify(w.rooms[r.id])));
    for(const [start,row] of routes.entries())for(const [end,l] of row.entries()){
      const {a,b,leg,road,segments}=art.measure(r,start,end);
      const walk=road.slice(1).reduce((s,p,i)=>s+gap(road[i],p),0);
      const sum=segments.reduce((s,[p,q])=>s+gap(p,q),0);
      same(walk,leg.walk);same(sum,leg.d);assert.ok(sum<=walk+1e-9);
      if(r.quotient&&leg.d>1e-8){
        const options=[-3,-2,-1,0,1,2,3].map(k=>imageGap(a.p,b.p,2*k));
        same(leg.d,Math.min(...options));same(leg.d,options[l.k+3]);
      }else same(gap(a.p,b.p),leg.d);
      if(start) same(leg.d,routes[end+1][start-1].d);
      if(leg.k){assert.equal(segments.length,2);split++;}
      if(leg.cut){assert.ok(leg.walk>leg.d);cuts++;}
      n++;
    }
  }
  assert.equal(n,1142);assert.ok(split>0&&cuts>0);
  const cyl=db.plans.find(r=>r.id==='r7');
  const pair=cyl.routes[cyl.objects.findIndex(o=>o.id==='plus')+1][cyl.objects.findIndex(o=>o.id==='minus')];
  same(pair.d,.30);same(pair.walk,1.70);
});
test('两种底图、两种缩放下标号不碰撞，避让标号与实际位置分开',()=>{
  for(const r of db.plans)for(const model of ['k','p'])for(const fit of [false,true]) {
    const opt={model,fit,start:0,end:0,route:true,names:true};
    const svg=art.draw(r,opt);
    assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
    const pins=[...svg.matchAll(/class="pin [^"]+" transform="translate\(([^ ]+) ([^)]+)\)"/g)].map(([,x,y])=>[+x,+y]);
    assert.equal(pins.length,r.objects.length);
    for(const [i,[x,y]] of pins.entries()){
      assert.ok(x>22&&x<678&&y>22&&y<580);
      for(const [u,v] of pins.slice(i+1))assert.ok(hypot(u-x,v-y)>40,r.id+' '+model+' '+fit+' '+i);
    }
    assert.equal(count(svg,/class="concrete"/g),r.walls.length);
    assert.equal(count(svg,/class="threshold /g),r.portals.length);
    const plain=art.draw(r,{...opt,names:false,route:false});
    assert.doesNotMatch(plain,/class="lead"|class="thread|class="walk"/);
    assert.equal(count(plain,/data-point=/g),pins.length);
    if(model==='k')assert.doesNotMatch(svg,/\dA[0-9]/);
  }
});
test('全部墙、门、圆规线及角样的投影与正交圆条件一致',()=>{
  let arcs=0,circles=0;
  for(const r of db.plans)for(const e of [...r.walls,...r.portals,...r.marks]) {
    if(e.type==='circle') {
      for(let i=0;i<128;i++)same(gap(e.center,art.circlePoint(e.center,e.radius,i*PI/64)),e.radius);
      circles++;continue;
    }
    const {a,b}=e,c=art.curve(a,b);
    for(const p of [a,b]) {
      const [t,x,y]=lift(p),k=art.kle(p);
      same(k.x,x/t);same(k.y,y/t);
    }
    if(c===null){assert.ok(abs(a.x*b.y-a.y*b.x)<1e-11);continue;}
    same(hypot(a.x-c.x,a.y-c.y),c.r);
    same(hypot(b.x-c.x,b.y-c.y),c.r);
    same(hypot(c.x,c.y),hypot(c.r,1));
    const aa=Math.atan2(c.y-a.y,a.x-c.x),ab=Math.atan2(c.y-b.y,b.x-c.x);
    assert.equal(c.sweep,Number(Math.sin(ab-aa)>0));arcs++;
  }
  assert.ok(arcs>200&&circles>=3);
});
test('所有跨缝和穿墙路径两图均可绘，接缝两侧不直接连线',()=>{
  for(const r of db.plans)for(const [start,row] of r.routes.entries())for(const [end,l] of row.entries()){
    if(!l.cut&&!l.k)continue;
    for(const model of ['p','k']) {
      const svg=art.draw(r,{start,end,route:true,fit:true,model,names:false});
      assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
      assert.equal(count(svg,/class="thread/g),l.k?2:1);
      assert.equal(count(svg,/class="walk"/g),1);
      assert.equal(svg.includes('thread through'),l.cut);
    }
  }
});
