// 关卡 4–7。可恢复的机械操作与物证核验。空间移动由 runtime.js 处理。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, c=w.config, measure=w.instruments;
  const rules=w.puzzles;
  const {yes,no,award,side,buttons,pair,sign,decimal,seq}=w.ruleTools;
  const {PI,abs,round}=Math;
  const label=i=>c.names[i];
  const tileName=id=>id==='hub'?'总台':id[0]==='n'?label(+id[1]):'七';
  const doorName=(r,i)=>r.neighbors[i].map(label).sort().join('与');

  // 每次实际越过一条共用边，才会触发一次 onTile。领纸后可以原路倒回。
  rules[4]={
    init:()=>({levers:[false,false,false,false,false],trip:[],spoiled:false}),
    onTile(p,from,to,ctx) {
      if(!ctx.done||ctx.opened||!p.trip.length||p.spoiled) return;
      if(p.trip.at(-1)!==from) {p.spoiled=true;return;}
      if(p.trip.at(-2)===to) p.trip.pop();
      else if(p.trip.length<5) p.trip.push(to);
      else p.spoiled=true;
    },
    menu(p,id,ctx) {
      if(!ctx.done&&/^n[0-4]$/.test(id)) return buttons(['flip','翻两张骑缝纸']);
      if(!ctx.done&&/^b[0-4]$/.test(id)) return buttons(['bind','在本架装订']);
      if(id==='hub') {
        const acts=buttons(['map','看五道压痕']);
        if(ctx.done&&!ctx.opened) {
          if(p.trip.length) acts.push(['rub','核对角拓']);
          acts.push(['paper',p.trip.length?'换一张拓纸':'领角拓纸']);
        }
        return acts;
      }
      return [];
    },
    read(p,ctx) {
      const r=measure.stains(p);
      const lines=['压痕 · '+r.count+' / 5',
        r.flags.map((b,i)=>doorName(r,i)+(b?' 有':' 空')).join('　')];
      if(ctx.done) lines.push(p.spoiled?'拓纸叠印 · 回总台换纸':p.trip.length?'踏迹 · '+p.trip.map(tileName).join(' → '):'总台可领拓纸');
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      if(cmd==='flip') {
        const i=+id[1];p.levers[i]=!p.levers[i];
        const r=measure.stains(p);
        const info=r.neighbors.map((pair,j)=>pair.includes(i)?doorName(r,j)+(r.flags[j]?'有印':'空白'):null).filter(Boolean);
        return yes('翻过两张。'+info.join('，')+'。');
      }
      const r=measure.stains(p);
      if(cmd==='map') return yes(r.flags.map((b,i)=>doorName(r,i)+(b?'有印':'空白')).join('，'),'observation');
      if(cmd==='bind') {
        if(r.count!==4) return no('目前有 '+r.count+' 张带印。要留一张空白。');
        if(!r.ok) return no('空白纸不在渠、闸共同通往的库格。门上的划痕还能核对。');
        if(+id[1]!==r.shared) return no('这座背架有印。请到留白的那座装订。');
        return award('手压下去，干净的一页上透出了下一页的字。');
      }
      if(cmd==='paper') {
        p.trip=['hub']; p.spoiled=false;
        return yes('踩过共用门槛，纸上便留一道印。沿来路退一步能揭掉末印。');
      }
      const [a,b,d,e,f]=p.trip, around=r.neighbors[r.shared].map(x=>'n'+x);
      if(!p.spoiled&&a==='hub'&&d==='b'+r.shared&&f==='hub'&&b!==e&&around.includes(b)&&around.includes(e))
        return side('四块地砖压成了一只完整的角。底联柜的扣子松了。');
      return no('拓纸没拼成留白架所对的墙角。可从总台重新领纸。');
    }
  };

  const spool=i=>c.spoolNames[i]+' · '+round(c.chainLengths[i]/c.link)+' 孔';
  const ringNames=['内','中','外'];
  function gap(r) {
    return r.ok?'严合':(r.slack>0?'缺 ':'多 ')+round(abs(r.slack)/c.link)+' 孔';
  }
  rules[5]={
    init:()=>({loc:Array(8).fill(-1),measured:[false,false,false],beacon:4,stage:0}),
    menu(p,id,ctx) {
      if(ctx.done) return id==='beacon'&&!ctx.opened?[...pair('向内移','向外移'),['lock','试放一杆']]:[];
      const r=measure.chains(p);
      if(id==='rack') {
        const acts=r.held>=0?buttons(['put','放回'+spool(r.held)]):
          p.loc.flatMap((value,i)=>value===-1?[['take'+i,'抱'+spool(i)]]:[]);
        acts.push(['test','三环封口']);
        return acts;
      }
      if(/^ring[0-2]$/.test(id)) {
        const i=+id[4],acts=buttons(['measure','放尺量周']);
        if(r.held>=0) acts.push(['hang','挂上'+spool(r.held)]);
        for(const j of r.rings[i].ids) acts.push(['remove'+j,'拆回架 · '+spool(j)]);
        return acts;
      }
      return [];
    },
    read(p,ctx) {
      const r=measure.chains(p);
      const lines=[r.held<0?'两手空着':'抱着 · '+spool(r.held)];
      for(const [i,t] of r.rings.entries()) {
        const tags=t.ids.map(n=>c.spoolNames[n]).join('、');
        lines.push(ringNames[i]+'环 · '+(p.measured[i]?gap(t)+' / 全长 '+round(c.rings[i].length/c.link)+' 孔':'未放尺')+(tags?' · '+tags:''));
      }
      if(p.measured.every(Boolean)) {
        const [a,b,d]=c.rings.map(r=>round(r.length/c.link));
        lines.push('同样向外一杆，头一次多 '+(b-a)+' 孔，再一次多 '+(d-b)+' 孔。');
      }
      if(ctx.done) lines.push(ctx.opened?'两道杆影全部落销':'预置第'+(p.stage?'五':'四')+'杆 · 从内第'+seq[p.beacon]+'档，试放后读差');
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      const r=measure.chains(p);
      if(cmd==='lock') {
        if(!r.extended) return no(r.extension<c.chainR?'还差一截，灯比杆头靠里。':'走过了，灯比杆头靠外。');
        if(p.stage===0) {
          p.stage=1;p.beacon=0;
          return yes('第四杆落销。齿条翻到背面，五个档位都换了。再接一杆。');
        }
        return side('第五道杆影更短了。杆身却一根也没换，远处的边还在那里。');
      }
      if(id==='beacon') {
        if(p.beacon+sign(cmd)<0||p.beacon+sign(cmd)>4) return no('灯已到止挡。','stop');
        p.beacon+=sign(cmd);
        return yes('灯影预置到从内第'+seq[p.beacon]+'档。试放后看杆头。');
      }
      if(cmd==='test') {
        if(r.held>=0||p.loc.includes(-1)) return no('手里或架上还留着链。整卷挂完再试。');
        if(!r.ok) return no('有的合口搭住了，有的留缝。去量轮看差多少孔，挂错能整卷退回。');
        return award('三只合口一同扣住。三趟一样远的径向步子，换来了越来越长的链。');
      }
      if(cmd==='put') {p.loc[r.held]=-1; return yes('已放回架上。');}
      if(cmd.startsWith('take')) {
        const j=+cmd.at(-1); p.loc[j]=3;
        return yes('抱起'+spool(j)+'。去任一量轮挂链。');
      }
      const i=+id[4];
      p.measured[i]=true;
      if(cmd==='hang') p.loc[r.held]=i;
      if(cmd.startsWith('remove')) p.loc[+cmd.at(-1)]=-1;
      return yes(ringNames[i]+'环 · '+gap(measure.chains(p).rings[i])+'。');
    }
  };

  function jointFeedback(r) {
    const angle=abs(r.corner)<.012?'梳齿重合':(r.corner>0?'比拐尺张得大':'比拐尺收得窄');
    const bend=r.bend<.012?'支钉处无折痕':'支钉处有折痕';
    return [angle,bend];
  }
  function sample(p,mode) {
    p.view=mode;
    const r=measure.print(p);
    const answer=jointFeedback(r)[mode==='line'?1:0];
    p.probes[mode][p.hinge*5+p.stud]=answer;
    return answer;
  }
  rules[6]={
    init:()=>({hinge:1,stud:0,view:'line',probes:{line:{},angle:{}},quarter:0,flip:false}),
    menu(p,id,ctx) {
      if(ctx.done) return id==='film'&&!ctx.opened?buttons(['flip','翻面'],['cw','顺转一角'],['ccw','逆转一角'],['lift','揭片']):[];
      if(id==='ruler') return [...pair('左移铰座','右移铰座'),['read','看直线图']];
      if(id==='comb') return [...pair('左移支钉','右移支钉'),['read','看角尺图']];
      if(id==='joint') return buttons(['test','压合管线']);
      return [];
    },
    read(p,ctx) {
      const r=measure.print(p), key=p.hinge*5+p.stud;
      const lines=['铰座 · 左起第'+seq[p.hinge]+'　支钉 · '+c.pegNames[p.stud],
        '直线图 · '+(p.probes.line[key]??'未取样'),'角尺图 · '+(p.probes.angle[key]??'未取样')];
      if(ctx.done) lines.push('覆片 · '+(r.aligned?'三孔重合':r.mirrored?'孔序反向':'孔序一致，位置还错开'));
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      if(id==='film') {
        if(cmd==='lift') return measure.print(p).aligned?side('装订线松开了。小字的边界留在覆片上。'):no('三种钉眼各有各的位置。还有孔没压实。');
        // 翻面是对当前片施加水平轴反射。F R(θ) = R(-θ) F。
        if(cmd==='flip') {p.flip=!p.flip;p.quarter=m.mod(-p.quarter,4);}
        else p.quarter=m.mod(p.quarter+(cmd==='ccw'?1:-1),4);
        const r=measure.print(p);
        return yes(r.aligned?'三种孔都透光了。':r.mirrored?'底图与覆片的孔序相反。':'孔序相同了，转一转。');
      }
      if(cmd==='test') {
        const r=measure.print(p);
        if(r.ok) return award('一条管，没有弯头。图上钉眼的位置变了，每个孔都能找到它在另一张图上的记号。');
        return no((r.bend>=.012?'支钉处压出了折痕。去直线图台检查。':'铰座没有贴住拐尺。去角尺图台检查。'));
      }
      const line=id==='ruler', index=line?'hinge':'stud';
      if(cmd!=='read') p[index]=m.mod(p[index]+sign(cmd),5);
      return yes((line?'直线图 · ':'角尺图 · ')+sample(p,line?'line':'angle'));
    }
  };

  const stampHeads=prefix=>c.seals.map((seal,i)=>['ink'+i,prefix+seal+'印']);
  const stampName=i=>i===null?'空':c.seals[i];
  const direction=k=>k>0?'前口':k<0?'后口':'未绕回';
  rules[7]={
    init:()=>({stamp:null,foil:null,base:0,copy:null,checked:false,single:0,reverseBase:null}),
    menu(p,id,ctx) {
      if(ctx.done) {
        if(id==='counter'&&!ctx.opened) return p.reverseBase===null?buttons(['paper','领返程纸']):buttons(['check','验返程纸'],['paper','换返程纸']);
        return [];
      }
      if(id==='stamp') return [...(p.stamp!==null?buttons(['copy','取复印']):[]),...stampHeads(p.stamp===null?'初印 · ':'重打初印 · ')];
      if(id==='foil') return [...(p.foil!==null?buttons(['verify','核实廊七独立印']):[]),...stampHeads('廊七 · ')];
      if(id==='desk') return [...pair('单夹左移','单夹右移'),['file','并联归档']];
      return [];
    },
    read(p,ctx) {
      const r=measure.slips(p), turns=ctx.wind-p.base;
      const lines=['环七 · '+stampName(p.stamp)+'　复印 · '+(p.copy?stampName(p.copy.mark):'未取'),
        '廊七 · '+stampName(p.foil)+(p.checked?' 已核':' 待核')];
      if(!ctx.done&&p.stamp!==null) lines.push('初印后净过缝 · '+turns+'　'+direction(turns));
      if(r.ready) lines.push('夹板 · '+r.marks.map((v,i)=>(i===p.single?'〔'+stampName(v)+'〕':stampName(v))).join('　')+'　〔 〕单列');
      if(ctx.done) {
        lines.push('复印所经 · '+direction(p.copy.wind-p.base));
        if(p.reverseBase!==null) lines.push('返程纸净过缝 · '+(ctx.wind-p.reverseBase));
      }
      return {lines,readings:r};
    },
    act(p,id,cmd,ctx) {
      if(id==='counter') {
        if(cmd==='paper') {p.reverseBase=ctx.wind;return yes('返程纸夹好了。朝复印的反方向绕回这只座。');}
        if((ctx.wind-p.reverseBase)*Math.sign(p.copy.wind-p.base)<0) return side('返程纸压出反向的一道印。计座底下露出一张旧表。');
        return no('这张底纸还没有反向绕回的印。原路退回会抵消。');
      }
      if(cmd.startsWith('ink')) {
        const index=+cmd.at(-1);
        p.checked=false;
        if(id==='stamp') {
          p.stamp=index; p.base=ctx.wind; p.copy=null;
          return yes('环七初印 · '+stampName(index)+'。旧复印作废，绕回后取复印。');
        }
        p.foil=index;
        return yes('廊七 · '+stampName(index)+'。环七留纸没有动。');
      }
      if(cmd==='copy') {
        if(ctx.wind===p.base) return no('净过缝为零。沿环道穿过一个口子，继续走回这张台。');
        p.copy={wind:ctx.wind,mark:p.stamp};p.checked=false;
        return yes('旧印仍在。复印取下了，去侧室核实另一张台。');
      }
      if(cmd==='verify') {
        if(!p.copy) return no('先去环七取回绕行复印，再回来核实。');
        if(p.stamp===p.foil) return no('印形一样，没法区分。在廊七换一枚，不必重绕。');
        p.checked=true;
        return yes('这张印和环七的不同。回到交接桌，纸夹已转位。');
      }
      if(cmd==='file') {
        const r=measure.slips(p);
        if(!r.ready) return no('初印、过缝复印、廊七核实，三道手续未齐。');
        if(!r.ok) return no('双夹里混了两处工位的纸。把环七初印和绕回的复印夹在一起，廊七单列。');
        return award('两枚同印夹在一处，另一枚独占一行。交接桌的处置把手升起来了。');
      }
      if(!measure.slips(p).ready) return no('纸还没装齐。须先核实廊七。');
      p.single=m.mod(p.single+sign(cmd),3);
      return yes('单夹移到左起第'+seq[p.single]+'格。');
    }
  };
  for(const rule of rules) Object.freeze(rule);
  Object.freeze(rules);
})(globalThis);
