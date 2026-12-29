/* 两件收卷样片。复用同一把双曲测量尺，不向战役写入档位或解锁状态。 */
(function(root) {
  'use strict';
  const w=root.FP?.world,m=w?.survey,base=w?.workshop;
  if(!m||!base)throw new Error('请先载入测量尺与样片柜');
  const {PI,abs,min,max,cos,sin,cosh,acosh,acos}=Math;
  const ok=(code,text)=>({ok:true,code,text}),no=(code,text)=>({ok:false,code,text});
  const change=text=>ok('changed',text),stop=text=>no('stop',text);
  const fmt=x=>(abs(x)<.00005?0:x).toFixed(4),angle=x=>(x*180/PI).toFixed(2)+'°';
  const keys=(verb,label,fast)=>[-fast,-1,1,fast].map(n=>[verb+(n>0?'+':'')+n,label+(n>0?' +':' −')+abs(n)]);
  const delta=v=>Number(v.slice(v.search(/[+-]/)));
  const info=m.deepFreeze([
    {id:'L17',title:'两边吊运',goal:'两根索都要绷到铜线刻度。让它们各走一边，合吊同一只篮。',
      observe:'两索拴着同一只钩。穿索把其中一根改绕一周，卷钩沿柱转，推钩远离或靠近中线。过纸缝时两枚幅号一起变，索痕仍连续。换纸缝只挪图纸接头。图上反复画的是同一只钩，长度看表。',
      hints:['先试提一次。两张表一样长的时候，纸上能找出几道不同的索痕？',
        '只改穿一根。再卷钩，看一短一长的两条索能不能同时靠近中间。',
        '从初态按「乙绕左一周」。向正向卷钩，直到两索同长。保持卷筒不动，向外推钩，见两表都贴铜线就试提。']},
    {id:'L18',title:'铆模',goal:'底轨两端的角规已经铆死。让准线在同一侧交到一处，用第三只角模扣住交点。',
      observe:'图纸上的三角架缩印过。两个脚座只能一起翻面。留一道旧影再拉底轨，比较新顶点和旧顶点。「共端挡」使两线通向同一远端，挡位可从两侧退出。',
      hints:['留一道影，拉长底轨。脚下的两个角没动，顶上那只角呢？',
        '试一下共端挡，再往两边各走一齿。没有实际交点的那边装不了角模。',
        '挂上共端挡，向短处退。遇到顶角从偏窄变成偏宽，就逐齿回调到两边贴合。整架翻面也能铆。']}
  ]);
  const duplicates=info.filter(d=>base.list.some(t=>t.id===d.id));
  if(duplicates.length===info.length)return;
  if(duplicates.length)throw new Error('样片编号重复');

  // F(s,t) 为轴向、法向 Fermi 坐标。两索分开记覆盖空间中的端点，
  // 改换基本域只改纸上的层号，不增减绕行，不会使同一路忽然变成两路。
  const pitch=40,far=64,origin=m.fermi(0,-.5);
  const target=m.distance(origin,m.fermi(1,.65)),tolerance=.015;
  const ropeButtons=[...keys('roll','卷钩',5),...keys('push','推钩',5),
    ['left-a','甲绕左一周'],['right-a','甲绕右一周'],['left-b','乙绕左一周'],['right-b','乙绕右一周'],['cut','换纸缝']];
  function ropes(s) {
    const u=s.high/20,tick=s.x.slice(),cut=s.cut;
    const local=m.mod(tick[0]-20*cut,pitch)+20*cut;
    const copies=tick.map(n=>(n-local)/pitch);
    const ends=tick.map(n=>m.fermi(n/20,u));
    const lengths=ends.map(b=>m.distance(origin,b)),different=copies[0]!==copies[1];
    const ready=different&&lengths.every(l=>abs(l-target)<=tolerance);
    return {tick,u,delta:local/20,cut,origin:{...origin},copies,lengths,different,target,tolerance,ready,ends};
  }
  const winding=i=>i===0?'原幅':(i<0?'左':'右')+abs(i)+' 幅';
  const rope={
    init:()=>({x:[7,7],high:5,cut:-1}),buttons:ropeButtons,label:'试提吊篮',
    use(s,v) {
      if(v==='cut') {s.cut=s.cut===0?-1:0;return ok('paper','接头换了一处。两根索都没有动。');}
      if(v.startsWith('push')) {
        const h=min(24,max(0,s.high+delta(v)));
        if(h===s.high)return stop('横轨到头了。可以往回推。');
        const sign=h>s.high;s.high=h;
        return change(sign?'钩往外走，两根索一起变长。':'钩往中线走，两根索一起变短。');
      }
      const roll=v.startsWith('roll');
      const next=roll?s.x.map(x=>x+delta(v)):s.x.map((x,i)=>x+(v.endsWith(i?'b':'a')?(v.startsWith('left')?-pitch:pitch):0));
      if(next.some(x=>abs(x)>far))return stop('有一根索走到了卷筒尽头。先把最外面那根往中间绕回一周，或反向卷钩。');
      s.x=next;
      if(roll)return change('两只导口一起移动。横轨位置不变。');
      return change(next[0]===next[1]?'两根又压在同一道索痕上。':'改穿完毕。钩没动，去看哪只表变了。');
    },
    read(s) {
      const p=ropes(s);
      const paths=p.ends.map(b=>Array.from({length:65},(_,i)=>m.readFermi(m.along(origin,b,i/64))));
      const gauge=l=>abs(l-target)<=tolerance?'贴线':l>target?'够不到':'还松着';
      return {plot:{...p,paths},lines:[
        '纸上钩位 '+fmt(p.delta)+'　离中线 '+fmt(p.u)+'　'+(p.different?'分路 · 相隔 '+abs(p.copies[0]-p.copies[1])+' 幅':'同路'),
        ...p.lengths.map((l,i)=>(i?'乙':'甲')+'索　'+winding(p.copies[i])+'　'+fmt(l)+'　'+gauge(l)),
        '铜线 '+fmt(target)+'　限差 0.0150'
      ]};
    },
    check(s) {
      const p=ropes(s);
      if(!p.different)return no('same','秤梁歪了。两根索穿的是同一道口。抽出其中一根，改走另一边。');
      if(p.ready)return ok('clear','吊篮平平地离开了地面。两边送上来的，是同一只钩。');
      if(abs(s.x[0]-s.x[1])>pitch)return no('turns','中间还空着导口。有一根多绕了，先退掉一周。');
      if(s.x[0]!==-s.x[1])return no('balance','一头先吃力。卷钩往'+(s.x[0]+s.x[1]>0?'负':'正')+'向走，让长的一头短下来。');
      return no('reach',p.lengths[0]<target?'两索一样松。把钩再往外推。':'两根都够不到。把钩往中线退。');
    }
  };

  // c 以 .01 为一齿。极限挡是一个由解析式定义的独立槽位，不把近似值吸到无穷。
  const A=PI/4,B=PI/3,C=PI/6,cosC=cos(C),critical=acosh((1+cos(A)*cos(B))/(sin(A)*sin(B)));
  const slots=Array.from({length:111},(_,i)=>(55+i)/100);
  const slot=slots.findIndex(x=>x>critical);
  slots.splice(slot,0,critical);
  function template(index,sign) {
    const c=slots[index],left=m.fermi(-c/2,0),right=m.fermi(c/2,0);
    const q=index===slot?1:cosh(c)*sin(A)*sin(B)-cos(A)*cos(B);
    const mode=index===slot?'limit':index<slot?'finite':'apart';
    const gamma=mode==='finite'?acos(q):null;
    const bearings=[sign*A,sign*(PI-B)];
    const ideal=[left,right].map((p,i)=>m.place(p,m.polar(bearings[i])));
    let apex=null;
    if(gamma!==null) {
      const b=acosh((cos(B)+cos(A)*q)/(sin(A)*sin(gamma)));
      apex=m.advance(left,bearings[0],b);
    }
    const ready=mode==='finite'&&abs(q-cosC)<=.01;
    return {left,right,apex,ideal,mode,sign,bearings,c,angle:gamma,target:C,cosine:q,critical,ready};
  }
  function drawing(k,sign) {
    const p=template(k,sign);
    // 用局部圆盘半径均分已知射线。最后一个采样是方向标，不作为有限测点。
    const rays=[p.left,p.right].map((a,i)=>Array.from({length:81},(_,j)=>m.place(a,m.polar(p.bearings[i],j/80))));
    return {...p,rays};
  }
  const rivet={
    init:()=>({i:25,sign:1,mark:null}),buttons:[...keys('rail','底轨',10),['limit','共端挡'],['flip','翻转两脚'],['mark','留一道旧影']],label:'扣上角模',
    use(s,v) {
      if(v==='mark') {s.mark=[s.i,s.sign];return ok('paper','旧影已压在背纸上。可以沿原轨重试。');}
      if(v==='flip'){s.sign*=-1;return change('两脚已翻到另一侧。开口不动。');}
      const i=v==='limit'?slot:min(slots.length-1,max(0,s.i+delta(v)));
      if(i===s.i)return stop(v==='limit'?'已经在共端挡。':'底轨到头了。可反向回调。');
      s.i=i;
      return change(i===slot?'两根线通往同一远端。':i>slot?'两束准线分开了。':'脚座已锁，试一试顶角。');
    },
    read(s) {
      const p=drawing(s.i,s.sign),fit=p.ready?'贴合':p.angle>C?'偏宽':'偏窄';
      const mark=s.mark?drawing(...s.mark):null;
      return {plot:{...p,mark},lines:[
        '底轨 '+fmt(p.c)+'　'+(p.sign>0?'正装':'翻装')+'　'+(p.mode==='limit'?'共端挡':'常规挡'),
        '左脚 '+angle(A)+'　右脚 '+angle(B)+'　角模 '+angle(C),
        p.mode==='finite'?'顶角 '+angle(p.angle)+'　'+fit:p.mode==='limit'?'同一远端 · 没有有限交点':'远端各自分开 · 没有交点',
        '角模槽口约 '+angle(acos(cosC+.01))+' 至 '+angle(acos(cosC-.01)),
        mark?'旧影底轨 '+fmt(mark.c)+'　'+(mark.sign>0?'正装':'翻装')+'　'+(mark.angle!==null?angle(mark.angle):mark.mode==='limit'?'共端':'分离'):'可以留一道旧影，对照两次装配。'
      ]};
    },
    check(s) {
      const p=template(s.i,s.sign);
      if(p.mode==='apart')return no('apart','两束准线从两边溜走了。把底轨收短。');
      if(p.mode==='limit')return no('limit','两线共用远端，铆钉却无处可落。从这里收短一齿再看。');
      if(!p.ready)return no('fit',p.angle>C?'顶角撑在模外。把两脚再分开一点。':'顶角在模里打晃。把底轨收短一点。');
      return ok('clear','三只角规一起咬紧。这一副不能照缩印图缩小，翻到背面却还能扣上。');
    }
  };
  function create(id) {
    const row=info.find(item=>item.id===id);
    if(!row)return base.create(id);
    const device=id==='L17'?rope:rivet;
    let state=device.init(),done=false;
    const verbs=[...device.buttons,['check',device.label],['reset','恢复初态']];
    function view() {
      return {...row,hints:[...row.hints],verbs:verbs.map(([verb,label])=>({verb,label})),done,...device.read(state)};
    }
    function use(action) {
      if(action==='reset'){state=device.init();done=false;return ok('reset','装置、纸样和手柄都已复位。');}
      if(action==='check'){const reply=device.check(state);done=reply.ok;return reply;}
      if(!device.buttons.some(([key])=>action===key))return no('invalid','这件装置没有该操作。');
      const r=device.use(state,action);
      if(r.code==='changed')done=false;
      return r;
    }
    return Object.freeze({view,use});
  }
  w.workshop=Object.freeze({...base,list:Object.freeze([...base.list,...info]),create});
})(globalThis);
