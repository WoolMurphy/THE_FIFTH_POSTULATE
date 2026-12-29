// 收编设计、理论、证据和审查文件。图集取自实际房间，路径由同一导航器测得。
// 这是离线制作资料。浏览图册不会载入、改动玩家存档。
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {renderManual,escapeHTML as esc} from './manual.mjs';
import world from '../index.mjs';

const root=new URL('../',import.meta.url);
const text=async file=>(await readFile(new URL(file,root),'utf8')).replace(/\r\n?/g,'\n');
export const books=[
  ['README','交付与开场',0],['GDD','设计总纲',0],['CHAPTERS','八章工单',0],['STORY','设定与事故卷',0],
  ['SPACES','建筑与节奏',0],['RESEARCH','几何札记',1],['SOLUTIONS','十六题解法',1],
  ['LAB','十八套候选',1],['RELAY','传印间',1],['WORKSHOP','样片柜 · 上',1],['ADDITIONS','样片柜 · 中',1],['RIGS','样片柜 · 下',1],
  ['API','宿主接入',2],['QA','验收总表',2],['PLAYTEST','真人试走',2],
  ['BLIND','八章盲解',3],['PLAYER','早期试题板',3],['DRAWERS','首批样片盲解',3],
  ['ANNEX','增补盲解',3],['CLOSING','收卷样片盲解',3],['GEOMETRY','独立几何复算',3],['RECOVERY','异常与恢复',3],
  ['EDITOR','叙事审读',3],['CONTRACT','接入复核',3]
];
const themes=['正多边形','定步闭合','回针与角亏','平行线','测线发散','周长与面积','镶嵌','几何模型','等距变换','曲率','空间识别','局部与全局'];
const indexRows=[
  ['M0',[8],'移动两道孔架，区分光的实际落点和被挡住后的延长线。'],
  ['S0',[8],'移动绳扣，让两侧同时绷紧。'],
  ['M1',[1,2],'同一把拐尺、同一档撑杆，沿墙把线头接回起点。'],
  ['S1',[1,2],'放下长绳，避开所有贴墙线路再次闭合。'],
  ['M2',[3,10],'把游针借给两条回路，保留偏向刚好互补的印。'],
  ['S2',[3],'换一支针，倒着送一次，核对两张针纸。'],
  ['M3',[4,5,8],'让两条分流各领一个远端，再替护轨找等距的两只脚。'],
  ['S3',[4,8],'在不相撞的轨道之间，另接一根确实能交到杯心的管。'],
  ['M4',[1,7],'隔门扳纸，找出五个同号背架中唯一应留空的那一格。'],
  ['S4',[7],'拿一张拓纸，从四间房的四个方向把同一角拓全。'],
  ['M5',[5,6],'三次相等的半径增量。把八卷链分挂，严丝合缝。'],
  ['S5',[8,10],'先猜一杆在纸上会占多少地方，再把它放出去。'],
  ['M6',[8],'一张图负责看直，另一张图负责看角。只装一根管。'],
  ['S6',[8,9],'翻面、转动覆片，让三种不同的孔同时透光。'],
  ['M7',[9,11,12],'穿过环口，回到同一张台。用另一张台检验名字能否代表地点。'],
  ['S7',[11,12],'拿回程纸，沿着与归档复印相反的方向绕回。'],
  ['L01',[10],'抬升一只与长臂始终垂直的短臂，重新套入定长斜撑。'],
  ['L02',[5],'两只轮同走一段墙，调横臂，让刮头不再撕纸。'],
  ['L03',[5],'调出发夹角和第一道门的位置，让三道分光门一起闭锁。'],
  ['L04',[1,2],'描图车每步转同一角度，七步后同时对准交叉印与车头槽。'],
  ['L05',[1,4],'操纵隔边的三座绞盘，使量规另三边接住独立硬尺。'],
  ['L06',[1,3],'一整圈走完，针纹丝未动。把轨道分成两路，要两针同时掉头。'],
  ['L07',[9],'两次镜印之后，两枚戳离旧位置的距离并不相同。'],
  ['L08',[9],'拉动两台固定轴牵引机。圆孔回去之后，还要核对箭头。'],
  ['L09',[4],'一手握紧，一手松开。把桥两端的滑脚一起送进锁槽。'],
  ['L10',[4,8],'探头沿一卷纸的等时线行走，寻找另一卷纸也吻合的地方。'],
  ['L11',[6,8],'用两片滤纸平分无尽的灰带。窗外的灰也要压在秤盘上。'],
  ['L12',[6],'一只盘按面积进水，沿圆周排水。改盘径和进水齿套稳住流量。'],
  ['L13',[6,8],'滑动吊耳，直到三枚边销同时绷紧。两张底图都留下了错误的冲眼。'],
  ['L14',[5,10],'交换平段和展开段，凭末端两枚针迹重建破损的量带。'],
  ['L15',[1,7,12],'走进四边形机房，装两只铜套，让四道角样都压得下来。'],
  ['L16',[9,11,12],'翻面接带时，一绕与二绕的信号谁先回来？把两道印压成一个叉。'],
  ['L17',[11,12],'让两根吊索绕柱的不同侧面，在最短路的分岔上接平吊篮。'],
  ['L18',[1,4,10],'移动两只角规，寻找能装下第三角模的唯一底轨长度。']
];
const chapters=[
  '区分投影留影和确实到达靶心的光。身边的尺可以信任，远处的结果仍要亲手验。',
  '角是直的，尺是同一把。走完第四跨时，先对一对脚下的字。',
  '一根没有寻北能力的针，走不同路线回来会指向不同方向。',
  '两条轨道能不能共用远端，和在房间里能不能相交，是不同的问题。',
  '五架全写着七。认一架纸，需要记住走来时穿过哪两道门。',
  '从井心等距离向外放杆。画在纸上的间距越来越窄，水沿却越来越长。',
  '同一截支管画在两张图上，一张看角，另一张看线。',
  '绕回来以后，看见相同的名字。纸上的那些印，究竟属于几张桌？'
];
const number=x=>Number(x.toFixed(9));
function itinerary(r,from,to) {
  const nav=world.navigation,src=from?r.objects[from-1]:null;
  const o=r.objects[to],p=src?.p??r.spawn.p;
  const s={room:r.id,p,cell:src?.cell??r.cells[0].id,yaw:r.spawn.yaw,wind:0};
  const road=nav.route(s,o.id);
  const leg=world.field.leg(r,p,o.p);
  const way=nav.guide(s,o.id,(k,v)=>{if(k==='t')s.cell=v;else s.wind+=v;});
  assert.ok(!way.blocked&&nav.near(s,o),r.id+' 路线 '+to);
  const steps=road.tiles.length>1?road.tiles.map(id=>r.cells.findIndex(c=>c.id===id)):[];
  return {d:number(leg.length),walk:number(way.moved),cut:leg.cut,tie:leg.tie,k:leg.k,steps,
    split:leg.k?leg.segments:null};
}
export function atlasPlans() {
  return Object.values(world.rooms).map(r=>({
    ...r, routes:Array.from({length:r.objects.length+1},(_,i)=>r.objects.map((o,j)=>itinerary(r,i,j)))
  }));
}
export function catalog(pages) {
  return indexRows.map(([id,tags,line])=>{
    const extra=id.startsWith('L'),doc=extra?'LAB':'SOLUTIONS';
    const heading=pages.find(b=>b.key===doc).index.find(h=>h.id===id);
    assert.ok(heading,'题目必须有解法入口 '+id);
    const name=heading.name.replace(id,'').trim();
    const kind=id==='L15'?'支线':world.workshop.list.some(t=>t.id===id)?'样片':extra?'候选':id[0]==='M'?'主线':'夹层';
    const station=kind==='支线'?'relay':extra?null:'r'+id[1];
    const manual=kind==='样片'?pages.find(b=>['WORKSHOP','ADDITIONS','RIGS'].includes(b.key)&&b.index.some(h=>h.id===id))?.key:null;
    if(kind==='样片')assert.ok(manual,'样片必须有实装说明 '+id);
    return {id,name,kind,tags,line,doc,station,manual};
  });
}
export async function buildAtlas() {
  const pages=await Promise.all(books.map(async ([key,short,group])=>{
    const file=(key==='README'?'':group===3?'review/':'docs/')+key+'.md';
    const entry=renderManual(file,await text(file));
    return {...entry,short,group};
  }));
  const topics=['设计与故事','数学与关卡','开发与验收','审查原卷'];
  const papers=world.story.chapters.flatMap((c,ch)=>['artifact','secret'].map((kind,i)=>({
    ...c[kind],kind,ch,room:(i?'a':'r')+ch,object:i?'record':'note'
  })));
  const data={version:world.version,topics,themes,chapters,papers,
    books:pages.map(({key,short,group,title,file,index,count})=>({key,short,group,title,file,index,count})),
    puzzles:catalog(pages),plans:atlasPlans(),levels:world.levels,jobs:world.jobs,relayJob:world.relay.job};
  const html=await text('atlas/shell.html');
  const blocks={
    STYLE:await text('atlas/book.css'),
    TEMPLATES:pages.map(p=>'<template id="page-'+esc(p.key)+'">'+p.content+'</template>').join('\n'),
    DATA:JSON.stringify(data).replaceAll('<','\\u003c'),
    SCRIPT:await text('atlas/map.js')+'\n'+await text('atlas/app.js')
  };
  assert.doesNotMatch(blocks.SCRIPT,/<\/script/i);
  const result=html.replace(/<!--(STYLE|TEMPLATES|DATA|SCRIPT)-->/g,(_,key)=>blocks[key]);
  assert.doesNotMatch(result,/<!--(?:STYLE|TEMPLATES|DATA|SCRIPT)-->/);
  return result.trimEnd()+'\n';
}
