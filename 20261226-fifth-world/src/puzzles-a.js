// 关卡 0–3。每个机关提供初态、当前动作、状态转移与玩家可读仪表。
// act 仅由 runtime 在核实距离、房间、动作可用性之后调用。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, c=w.config, measure=w.instruments;
  const {PI,abs,round}=Math;
  const yes=(text,code='changed')=>({ok:true,code,text});
  const no=(text,code='retry')=>({ok:false,code,text});
  const award=(text,grant='clear')=>({ok:true,code:grant,text,grant});
  const side=text=>award(text,'secret');
  const buttons=(...pairs)=>pairs;
  const pair=(a,b)=>buttons(['dec',a],['inc',b]);
  const sign=cmd=>cmd==='inc'?1:-1;
  const tick=n=>abs(n)<.005?'归零':(n>0?'逆时针 ':'顺时针 ')+round(abs(n))+' 格';
  const decimal=v=>Math.abs(v)<.0005?'0.000':Number(v).toFixed(3);
  const seq=['一','二','三','四','五','六','七','八'];
  w.ruleTools=Object.freeze({yes,no,award,side,buttons,pair,sign,tick,decimal,seq});
  const rules=w.puzzles=[];

  function lightReadout(p,ctx) {
    const r=measure.bench(p), d=c.bench.aperture;
    const alignment=t=>abs(t)<d?'居中':(t>0?'偏上':'偏下');
    const strings=r.centered?'双绳等长':(r.left>r.right?'灯侧绳长':'靶侧绳长');
    const lines=['靶纸延长线 · '+alignment(r.target),'光相对后孔 · '+alignment(r.rear),
      abs(r.rear)<d?(r.ok?'实光进靶':'实光过孔，偏离靶心'):'后孔遮光，纸上留影'];
    if(ctx.done) lines.push('绳扣 · '+strings);
    return {lines,readings:r};
  }
  rules[0]={
    init:()=>({front:-2,rear:3,knot:-2}),
    menu(p,id,ctx) {
      if(id==='lamp') return buttons(['sight','看延长线']);
      if(!ctx.done) {
        if(id==='front'||id==='rear') return pair('↓ 降一齿','↑ 升一齿');
        if(id==='target') return buttons(['test','按下验光片']);
      } else if(!ctx.opened&&id==='knot') return [...pair('向灯挪','向靶挪'),['lock','扣紧双绳']];
      return [];
    },
    read:lightReadout,
    act(p,id,cmd,ctx) {
      if(cmd==='sight') return yes(lightReadout(p,ctx).lines.slice(0,3).join('。'),'observation');
      if(cmd==='test') {
        const r=measure.bench(p);
        if(r.ok) return award('两道光斑叠成了一道。验光片弹出。');
        return no(abs(r.target)>=c.bench.aperture?'留影偏离靶心。前孔架牵着灯头。':'靶纸已经对中。实光还被后孔挡着。');
      }
      if(cmd==='lock') return measure.bench(p).centered?side('两头绳结同时贴住铜片。夹层的小门开了。'):no('只有一根绳碰到了铜片。');
      if(abs(p[id]+sign(cmd))>4) return no('到止挡了。可以朝另一侧退一齿。','stop');
      p[id]+=sign(cmd);
      const lines=lightReadout(p,ctx).lines;
      return yes(id==='knot'?lines.at(-1):lines.slice(0,2).join('。'));
    }
  };

  const rodNames=['短','中','长'];
  const rulerFeedback=g=>g<1?'杆比一面墙短':g>1?'杆比一面墙长':'杆和一面墙一样长';
  function attach(p,i,star) {
    const path=star?p.diagonal:p.path;
    if(path.at(-1)===i) return no('线头已在这里。去另一角，或撤回上一段。');
    if(path.includes(i)&&path[0]!==i) return no('这个接角已经压过。线没有放出。');
    if(path.length&&path[0]===i&&path.length<5) return no('还有空着的压印。不能提前封环。');
    const trial=[...path,i], r=measure.wire(trial,p.gauge,star);
    if(!r.fits) return no(star?'长绳垂到了地上。这一跨太近。':(r.lengths.at(-1)>r.length?'撑杆够不到这一角。':'撑杆伸过了接角。'));
    if(!r.rightShape||!r.oneSide) return no('拐尺合不上。转角要同向，不能折返。');
    if(!r.simplePins) return no('有角被重复压过。');
    path.push(i);
    if(r.ok) return star?side('绳影在中间交错，五个线扣同时拉紧。'):award('最后一声扣响。这间屋用了五次直转。');
    if(path.length===1) return yes('在'+c.corners[i]+'挂线。回到这里才能接头。');
    if(path.length===5) {
      const first=c.corners[path[0]];
      return yes(star?'旧压印已经全亮。现在接回'+first+'。':
        '第四跨扣上了。起头压的是「'+first+'」，脚下却是「'+c.corners[i]+'」。拐尺还贴得严丝合缝。');
    }
    if(!star&&path.length===2) return yes('第一跨正好抵住两面墙的接角。再铺一跨，看拐尺合不合。');
    return yes((star?'长绳绷紧。':'拐尺贴合。')+'已铺 '+(path.length-1)+' 跨。');
  }
  rules[1]={
    init:()=>({gauge:0,path:[],star:false,diagonal:[]}),
    menu(p,id,ctx) {
      if(ctx.opened) return [];
      const path=ctx.done?p.diagonal:p.path;
      if(id==='gauge') {
        if(ctx.done&&!p.star) return buttons(['star','取备用长绳']);
        const actions=ctx.done?[]:[...pair('缩一档','伸一档'),['compare','到邻墙比长短']];
        if(path.length) actions.push(['unroll','收卷重铺']);
        return actions;
      }
      if(id.startsWith('v')&&(!ctx.done||p.star)) {
        const actions=buttons(['attach',path.length?(path[0]===+id[1]?'接回起角':'在这角压线'):'在这角挂线']);
        if(path.length) actions.push(['undo','撤回上一扣']);
        return actions;
      }
      return [];
    },
    read(p,ctx) {
      const path=p.star?p.diagonal:p.path;
      const lines=[p.star?'备用绳 · 可跨线':('撑杆 · '+rodNames[p.gauge]+'档'),
        path.length?'线迹 · '+path.map(i=>c.corners[i]).join(' → '):'线还在卷上'];
      if(path.length===5) lines.push('已压遍 · 回起角接头');
      return {lines,readings:measure.wire(path,p.gauge,p.star)};
    },
    act(p,id,cmd) {
      if(cmd==='star') {p.star=true;return yes('长绳没有直角卡扣。试着跨过一面墙。');}
      if(cmd==='compare') return yes(rulerFeedback(p.gauge),'observation');
      if(cmd==='attach') return attach(p,+id[1],p.star);
      const path=p.star?p.diagonal:p.path;
      if(cmd==='undo') {path.pop();return yes(path.length?'撤下一扣，余线还挂着。':'起头的线扣也取下来了。');}
      if(cmd==='unroll') {path.length=0;return yes('整条线收回卷上。');}
      if(path.length>1) return no('已经铺好一跨。要换档，先收卷。');
      if(p.gauge+sign(cmd)<0||p.gauge+sign(cmd)>2) return no('已到挡块。','stop');
      p.gauge+=sign(cmd);
      return yes('调到'+rodNames[p.gauge]+'档。可以比尺。');
    }
  };

  const shortNames=['中','东','北','西','南'];
  const pathLabel=path=>path.map(i=>shortNames[i]).join(' → ');
  const imprints=loops=>loops.map(l=>pathLabel(l.ids)+' · '+tick(l.ticks));
  rules[2]={
    init:()=>({leg:[],loops:[],checks:[]}),
    stub(p) {
      const r=measure.gyro(p);
      const retry=p.loops.length===2?'不改终点，能不能把三道印用满？':'只留两道印，能不能停在同一格？';
      return ['站针存根 · '+tick(r.ticks),...imprints(r.loops),...r.checks.length?['复验针',...imprints(r.checks)]:[],retry].join('\n');
    },
    menu(p,id,ctx) {
      if(!id.startsWith('pin')||ctx.opened) return [];
      if(id!=='pin0') return buttons(['seat','把针放入外托']);
      const rolls=ctx.done?p.checks:p.loops;
      const a=[];
      if(p.leg.length) a.push(['dock','回座落印'],['cancel','只撤本圈']);
      else {
        if(rolls.length<(ctx.done?2:3)) a.push(['lift',ctx.done?'提复验针':'从中座提针']);
        if(rolls.length) a.push(['test',ctx.done?'核对双针':'验纸'],['undo','去掉末圈']);
      }
      a.push(['blank','换本轮空纸']);
      return a;
    },
    read(p,ctx) {
      const r=measure.gyro(p), rolls=ctx.done?r.checks:r.loops;
      const net=rolls.reduce((sum,l)=>sum+l.ticks,0);
      const lines=[(ctx.done?'复验针 · ':'站针 · ')+tick(net)+' / '+(ctx.done?'目标归零':'目标逆时针 1 格'),
        ...imprints(rolls)];
      if(!ctx.opened) lines.push(p.leg.length?'在途 · '+pathLabel(p.leg):'可留印 '+((ctx.done?2:3)-rolls.length)+' 圈');
      if(ctx.done) lines.push('站针存根 · '+tick(r.ticks),...imprints(r.loops));
      return {lines,readings:r};
    },
    act(p,id,cmd,ctx) {
      const rolls=ctx.done?p.checks:p.loops;
      if(cmd==='lift') {p.leg=[0];return yes('游针离座。找一只外托，让沿轨的针车滑过去。');}
      if(cmd==='blank') {p.leg=[];rolls.length=0;return yes('换好纸，指针与起线重合。');}
      if(cmd==='undo') {rolls.pop();return yes('去掉末圈，针回到上道印。');}
      if(cmd==='cancel') {p.leg=[];return yes('针车沿来路退回。');}
      if(cmd==='test') {
        const r=measure.gyro(p);
        if(ctx.done) return r.reversed?side('复验针的两道印一正一反。从站针纸上找出同一环、同一方向的针迹，对齐起线，针尖落在同一个窝里。'):no('请在同一块三角地上，留一正一反两道印。');
        if(!r.both) return no('纸上要有大小两种三角印。可撤末圈或换纸。');
        if(r.ok) return award('针尖扣住了起刻旁的验收槽。');
        return no('两种印都有了，针尖还偏。现在是'+tick(r.ticks)+'。可撤末圈。');
      }
      if(cmd==='dock') {
        if(p.leg.length!==3) return no('两只外托都要经过。也可以撤掉本圈。');
        const ids=[...p.leg,0]; rolls.push(ids); p.leg=[];
        return yes(pathLabel(ids)+'。本圈'+tick(measure.loop(ids).ticks)+'。');
      }
      const i=+id.slice(3);
      if(!p.leg.length) return no('针还在中座。先去提针。');
      if(p.leg.length===3) return no('两只外托都已印过。回中座落印。');
      if(p.leg.includes(i)) return no('这里已经过针，去同环另一只托。');
      if(p.leg.length===2&&(p.leg[1]<=2)!==(i<=2)) return no('两条轨只在中座相连。沿同环走，或回中座撤销本圈。');
      p.leg.push(i);
      return yes(p.leg.length===2?'针车到了'+shortNames[i]+'。找同一个环的另一只外托。':'针车到了'+shortNames[i]+'。回中座落印。');
    }
  };

  const armNames=['分流甲','分流乙','护轨'];
  const ends=r=>r.ends.map(x=>c.glyphs[x]).join(' · ');
  function trackLine(a) {
    return a.type==='cross'?'延长后相撞':a.type==='limit'?'只在「'+c.glyphs[a.shared]+'」共端':'延长后仍分开';
  }
  rules[3]={
    init:()=>({hand:[0,2,9],cup:0}),
    menu(p,id,ctx) {
      if(!ctx.done&&id.startsWith('lever')) return pair('顺转一字','逆转一字');
      if(!ctx.done&&id==='brake') return buttons(['test','拉验收闸']);
      if(ctx.done&&!ctx.opened&&id==='cup') return [...pair('顺转小管','逆转小管'),['pour','放水']];
      return [];
    },
    read(p,ctx) {
      const r=measure.tracks(p), h=r.arms[2];
      const lines=['旧轨 · '+c.track.rim.map(x=>c.glyphs[x]).join(' · ')];
      for(const [i,a] of r.arms.entries()) lines.push(armNames[i]+' · '+ends(a)+' / '+trackLine(a));
      lines.push('两脚 · '+decimal(h.d1)+' / '+decimal(h.d2)+' · '+(abs(h.d1-h.d2)<.012?'相等':h.d1<h.d2?'前近':'后近'));
      if(ctx.done) lines.push('小管 · '+ends(r.cup)+' / '+(r.fills?'正对杯心':(r.cup.miss>0?'杯在管左':'杯在管右')));
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      if(cmd==='test') {
        const r=measure.tracks(p);
        if(!r.split) return no('两支分流轨要分别去往两个不同的端印。');
        if(!r.guard) return no('检查护轨。它不能沾着旧轨的端印，两只测脚还要一样远。');
        return award('分流有了两条出路。轨身不碰旧轨，护轨留出了余地。闸边压着第五行的旧拓本。');
      }
      if(cmd==='pour') return measure.tracks(p).fills?side('杯底响了一声。下方的票据匣弹开。'):no('水落在杯外。');
      if(id==='cup') {
        p.cup=m.mod(p.cup+sign(cmd),12);
        return yes('短水管 · '+ends(measure.rail(p.cup)));
      }
      const i=+id.slice(-1);
      p.hand[i]=m.mod(p.hand[i]+sign(cmd),12);
      const r=measure.rail(p.hand[i]);
      return yes(armNames[i]+' · '+ends(r)+'。'+trackLine(r)+'。');
    }
  };
})(globalThis);
