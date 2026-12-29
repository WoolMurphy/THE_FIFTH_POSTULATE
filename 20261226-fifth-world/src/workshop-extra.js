// 桌上工间扩展。复用 survey.js 的圆盘测量和 workshop.js 的会话协议。
// 原有三个装置连同在运行的旧会话都保留，后续工间也可用同一方式扩展。
(function (root) {
  'use strict';
  const world = root.FP?.world, m = world?.survey, base = world?.workshop;
  if (!m || !base) throw new Error('请先载入 survey.js 与 workshop.js');
  const {abs, min, max, PI, cos, sin, tanh, atanh, cosh, exp, log, hypot} = Math;
  const yes = (code,text) => ({ok:true,code,text});
  const no = (code,text) => ({ok:false,code,text});
  const changed = text => yes('changed',text);
  const stop = text => no('stop',text);
  const fmt = value => (abs(value) < 0.00005 ? 0 : value).toFixed(4);
  const clamp = (x,lo,hi) => max(lo,min(hi,x));
  const sample = (n,fn) => Array.from({length:n+1},(_,i)=>fn(i/n));
  const steps = (key,label,fast=true) => (fast ? [-10,-1,1,10] : [-1,1]).map(n=>[
    key+(n>0?'+':'')+n, label+(n>0?' +':' −')+abs(n)
  ]);
  // 只对当前菜单已经核准的步进动词调用。
  const delta = verb => Number(verb.slice(verb.search(/[+-]/)));

  const info = m.deepFreeze([
    {
      id:'L01', title:'斜撑',
      goal:'把短臂从地面抬起，让两端的套筒恰好夹住这根定长斜撑。',
      observe:'两臂各自的长度不变，铰链始终成直角。短臂能越过头顶落到另一侧。可留一道旧影比较跨度。',
      hints:[
        '记下一次跨度，再分别把短臂放平和立起。',
        '从放平到立起，留意是哪一头绷紧了，哪一头有余量。',
        '从任一侧往竖直处抬。看到“够不到”变为“有余量”后逐齿退回，让两环落在限差内。'
      ]
    },
    {
      id:'L06', title:'走满一圈',
      goal:'指定两个角安装直导轨。转弯只转车头，不拨针。两路各试跑一遍，让两枚单头针回来时都与起针相反。',
      observe:'八角从上方起逆时针编号 1 至 8。正向时，甲路沿逆时针外缘从甲到乙，乙路从乙到甲，各沿直轨返回。换向后从原起点反走原路，直至再次换向。旧针迹保留，移扣后两路须重跑。',
      hints:[
        '完整外圈跑完了，单看针的首尾朝向，能分清没动和转满一圈吗？',
        '先切出较小的一块，再挪一格。看哪些首尾差越来越接近半转。',
        '让两扣落在正对面的角上。各发一车，比较两针的起点与终点。'
      ]
    },
    {
      id:'L09', title:'找桥脚',
      goal:'让临时测绳收至桥梁可落锁的最短跨度。两只脚座都要进入各自的锁槽。',
      observe:'同推可让两脚走相同的距离。松一脚时，另一端不动，自由脚会被绳子拉到最近的位置。可以逐步撤销。',
      hints:[
        '先同推一格，比较前后的桥长。再松一脚，看看哪只角规立正了。',
        '一端已经立正，试试保持它不动，放开另一端。',
        '轮流松左脚、松右脚，直到两边都在锁槽范围内，再放下桥梁。'
      ]
    },
    {
      id:'L11', title:'纸灰井',
      goal:'沿井壁移动两道滤片，使三只秤盘接到一样多的纸灰。尾部也由末盘承接。',
      observe:'每一段按真实面积记重。检修窗能向远处展开，窗外的纸灰另有尾量针。前片只分一、二盘，后片只分二、三盘。',
      hints:[
        '展开检修窗，看看多出来的灰原先记在哪一盘。',
        '先将前片调到第一盘压住均分刻痕。后片再动也不会碰到第一盘。',
        '第一盘对好后只动后片。末盘较重就向远处推，反过来就往近处退。'
      ]
    }
  ]);
  const duplicate = info.filter(row=>base.list.some(item=>item.id===row.id));
  if (duplicate.length === info.length) return;
  if (duplicate.length) throw new Error('备用工间编号重复，未改动原有装置');

  // L01  两条初始切向量始终垂直。横向投影在 H² 上走，竖直量线性推进。
  const longArm = 2, shortArm = 1.4, barTolerance = 0.01;
  const barOrigin = () => ({x:0,y:0,z:0});
  const fixedArm = t => ({x:tanh(t*longArm/2),y:0,z:0});
  function bar(tick) {
    const beta = tick*PI/180;
    const horizontal = tick===90 ? 0 : shortArm*cos(beta);
    const height = tick===0 || tick===180 ? 0 : shortArm*sin(beta);
    const moving = t => ({x:0,y:tanh(t*horizontal/2),z:t*height});
    const start = fixedArm(1), end = moving(1);
    return {beta, horizontal, height, moving, start, end, span:hypot(m.distance(start,end),height)};
  }
  const barTarget = bar(45).span;
  function barPlot(r) {
    return {
      beta:r.beta, span:r.span, armB:sample(32,r.moving),
      brace:sample(32,t=>({...m.along(r.start,r.end,t),z:t*r.height}))
    };
  }
  const barDevice = {
    init:()=>({tick:0,mark:null}),
    buttons:()=>[...steps('lift','短臂'),['flat','放平'],['upright','立起'],['mark','留一道旧影']],
    use(s,verb) {
      if (verb==='mark') {
        s.mark=s.tick;
        return yes('marked','已留下端环和测绳的位置。再次留影可替换它。');
      }
      const next = verb==='flat' ? (s.tick>90?180:0) : verb==='upright' ? 90
        : clamp(s.tick+delta(verb),0,180);
      if (next===s.tick) return stop(s.tick===90?'短臂已经竖直。':'已落到地面，换一侧抬起。');
      s.tick=next;
      return changed('短臂移到第 '+next+' 齿。两环相距 '+fmt(bar(next).span)+'。');
    },
    read(s) {
      const r=bar(s.tick), gap=r.span-barTarget, inTolerance=abs(gap)<=barTolerance;
      const mark=s.mark===null?null:barPlot(bar(s.mark));
      return {
        lines:[
          '铰臂 '+s.tick+' 齿 · '+fmt(r.beta)+' 弧度　端环高度 '+fmt(r.height),
          '跨度 '+fmt(r.span)+'　斜撑 '+fmt(barTarget)+'　限差 0.0100',
          inTolerance?'两只套筒已在容差内':(gap>0?'斜撑够不到，差 ':'斜撑有余量，多出 ')+fmt(abs(gap)),
          mark?'旧影 '+fmt(mark.span)+'　两次跨度差 '+fmt(abs(r.span-mark.span)):'旧影槽未用'
        ],
        plot:{
          ...barPlot(r), origin:barOrigin(), armA:sample(32,fixedArm), tick:s.tick, a:longArm,
          b:shortArm, target:barTarget, gap, height:r.height, horizontal:r.horizontal,
          tolerance:barTolerance, inTolerance, mark
        }
      };
    },
    check(s) {
      const gap=bar(s.tick).span-barTarget;
      if (abs(gap)<=barTolerance) return yes('clear','两只端环同时扣紧。可以留影，再从另一侧试挂。');
      return no(gap>0?'short':'slack',gap>0?'还够不到。让短臂再向竖直靠一些。':'斜撑还有余量。让短臂往地面放一点。');
    }
  };

  // L06  使用真实八边形测地轨道逐段搬运针。切轨的两条回路各保留一份跑向。
  const octagon = m.regular(8,m.regularTiling(8,4).radius,PI/2);
  const needleTolerance=0.03;
  const runName = key=>key==='rim'?'外圈':key==='a'?'甲路':'乙路';
  const runDir = dir=>dir>0?'逆时针':'顺时针';
  const halfError = angle=>abs(abs(angle)-PI);
  function loopPoints(s,key,dir) {
    const start=key==='rim'?0:s[key];
    const count=key==='rim'?8:m.mod((key==='a'?s.b:s.a)-start,8);
    const points=Array.from({length:count+1},(_,i)=>octagon[(start+i)%8]);
    if (key!=='rim') points.push(points[0]);
    return dir>0?points:points.reverse();
  }
  function needleAngle(s,key) {
    if (!s.runs[key]) return null;
    const rot=m.trace(loopPoints(s,key,s.runs[key])).rotation;
    const v=m.wrap(rot);
    // 只规范显示分支。半转与负半转代表同一个方向。
    if (abs(v)<1e-12) return 0;
    return halfError(v)<1e-12 ? Math.sign(rot)*PI : v;
  }
  function loopView(s,key) {
    const dir=s.runs[key]||s.dir, tested=!!s.runs[key], points=loopPoints(s,key,dir);
    const angle=needleAngle(s,key), path=[{...points[0]}], needles=[];
    let yaw=m.bearing(points[0],m.zero);
    if (tested) needles.push({...points[0],yaw});
    for (let i=1;i<points.length;i++) {
      const p=points[i-1], q=points[i];
      for (let j=1;j<=12;j++) {
        const pt={...m.along(p,q,j/12)};
        path.push(pt);
        if (tested) needles.push({...pt,yaw:m.wrap(yaw+m.transport(p,pt))});
      }
      if (tested) yaw+=m.transport(p,q);
    }
    return {
      path, needles, tested, dir, angle,
      ok:tested && (key==='rim'?abs(angle):halfError(angle))<=needleTolerance
    };
  }
  function needleLine(s,key) {
    const v=needleAngle(s,key);
    if (v===null) return runName(key)+' · 未试跑';
    const turn=abs(v)<1e-9?'首尾同向':halfError(v)<=needleTolerance?'针尖倒扣'
      :(v>0?'逆偏 ':'顺偏 ')+fmt(abs(v))+' 弧度';
    return runName(key)+' · '+runDir(s.runs[key])+'跑 · '+turn;
  }
  const needleDevice = {
    init:()=>({a:0,b:2,dir:1,runs:{a:0,b:0,rim:0},last:null}),
    buttons:()=>[
      ...steps('a','甲扣',false),...steps('b','乙扣',false),['reverse','切换跑向'],
      ['run-a','跑甲路'],['run-b','跑乙路'],['run-rim','跑外圈']
    ],
    use(s,verb) {
      if (verb==='reverse') {
        s.dir*=-1;
        return yes('direction','下一趟'+runDir(s.dir)+'。已跑过的针迹保留。');
      }
      if (verb.startsWith('run-')) {
        const key=verb.slice(4);
        s.runs[key]=s.dir;
        s.last=key;
        return yes('tested',needleLine(s,key)+'。');
      }
      const key=verb[0], other=key==='a'?'b':'a', step=delta(verb);
      const next=m.mod(s[key]+step,8), occupied=next===s[other];
      s[key]=occupied?m.mod(next+step,8):next;
      s.runs.a=s.runs.b=0;
      if (s.last!=='rim') s.last=null;
      return changed((occupied?'让过另一只扣，':'')+runName(key)+'起点移到 '+(s[key]+1)+' 角。两路要分别重跑。');
    },
    read(s) {
      const tracks=[loopView(s,'a'),loopView(s,'b')], outer=loopView(s,'rim');
      return {
        lines:[
          '甲扣 '+(s.a+1)+'　乙扣 '+(s.b+1)+'　下趟'+runDir(s.dir),
          needleLine(s,'a'),needleLine(s,'b'),needleLine(s,'rim')
        ],
        plot:{
          a:s.a,b:s.b,dir:s.dir,vertices:octagon.map(p=>({...p})),rim:outer.path.map(p=>({...p})),
          chord:sample(32,t=>({...m.along(octagon[s.a],octagon[s.b],t)})),
          tracks,outer,last:s.last,tolerance:needleTolerance
        }
      };
    },
    check(s) {
      if (!s.runs.a || !s.runs.b) {
        const missing=['a','b'].filter(k=>!s.runs[k]).map(runName).join('、');
        return no('unrun',missing+'还没有本次切轨的针迹。');
      }
      const angles=['a','b'].map(k=>needleAngle(s,k));
      if (angles.every(v=>halfError(v)<=needleTolerance)) {
        return yes('clear','两支单头针都倒过来了。两张片可以各自扣入背面的槽。');
      }
      if (angles.every(v=>abs(v)<needleTolerance)) {
        return no('returned','两针都指回原方向。一边只是在原轨上折返，试着把两扣拉开。');
      }
      return no('partial','两针都偏了，却还没有倒扣。挪一只扣，试试两块更接近时的针迹。');
    }
  };

  // L09  Fermi 坐标中 s 固定的两条测地轨。整片移位，锁槽不必在画面中心。
  const gap=log(3), footTolerance=0.015, pitch=1/8;
  const limits=[[-1.375,1],[-0.875,1.5]];
  const railPoint=(side,u)=>m.place({x:0.08,y:-0.09},m.fermi((side-0.5)*gap,u));
  const freeFoot=other=>atanh(tanh(other)/cosh(gap));
  const feetAt=values=>values.map((u,i)=>railPoint(i,u));
  const lengthAt=values=>m.distance(...feetAt(values));
  const lastFeet=s=>s.history[s.history.length-1];
  function recordFeet(s,feet) {
    s.history.push(feet);
    if (s.history.length>33) s.history.shift();
  }
  const bridgeReady=feet=>feet.every(v=>abs(v)<=footTolerance);
  const legName=i=>i===0?'左脚':'右脚';
  const bridgeDevice = {
    init:()=>({history:[[0.875,-0.625]]}),
    buttons:()=>[
      ...steps('a','左脚',false),...steps('b','右脚',false),...steps('sync','同推',false),
      ['free-a','松左脚'],['free-b','松右脚'],['undo','退回上一步']
    ],
    use(s,verb) {
      if (verb==='undo') {
        if (s.history.length<=1) return stop('没有更早保留的脚位。仍可恢复初态。');
        s.history.pop();
        return changed('已回到上一步。桥长 '+fmt(lengthAt(lastFeet(s)))+'。');
      }
      const previous=lastFeet(s), next=previous.slice();
      if (verb.startsWith('free-')) {
        const i=verb==='free-a'?0:1;
        next[i]=freeFoot(previous[1-i]);
        if (abs(previous[i]-next[i])<1e-13) {
          return yes('held',bridgeReady(previous)?'两只脚都能入槽了。':legName(i)+'已立正，试松'+legName(1-i)+'。');
        }
      } else if (verb.startsWith('sync')) {
        // 同推总是同位移，不能把两只脚分别截到各自端点。
        const lower=max(limits[0][0]-previous[0],limits[1][0]-previous[1]);
        const upper=min(limits[0][1]-previous[0],limits[1][1]-previous[1]);
        const shift=clamp(pitch*delta(verb),lower,upper);
        if (abs(shift)<1e-13) return stop('一侧已经到头，改用单脚移动或往回推。');
        for (let i=0;i<2;i++) next[i]=clamp(previous[i]+shift,...limits[i]);
      } else {
        const i=verb[0]==='a'?0:1;
        next[i]=clamp(previous[i]+pitch*delta(verb),...limits[i]);
        if (abs(previous[i]-next[i])<1e-13) return stop(legName(i)+'抵到了轨端，换个方向。');
      }
      recordFeet(s,next);
      const diff=lengthAt(next)-lengthAt(previous);
      if (bridgeReady(next)) return changed('两只脚都进了锁槽范围。可以试放桥梁。');
      return changed(abs(diff)<0.00005?'桥长变化小于仪表末位。':(diff<0?'桥缩短了 ':'桥伸长了 ')+fmt(abs(diff))+'。');
    },
    read(s) {
      const offsets=lastFeet(s).slice(), feet=feetAt(offsets), length=m.distance(...feet);
      const angles=feet.map((p,i)=>abs(m.turn(railPoint(i,offsets[i]+0.1),p,feet[1-i])));
      const ready=offsets.map(v=>abs(v)<=footTolerance), inTolerance=bridgeReady(offsets);
      const history=s.history.slice(-12).map(lengthAt);
      const status=offsets.map((v,i)=>{
        const pull=freeFoot(offsets[1-i])-v;
        const arrow=abs(pull)<1e-10?'已立正':pull>0?'松开向上':'松开向下';
        return legName(i)+'夹角 '+fmt(angles[i])+' · '+arrow+(ready[i]?' · 可入槽':'');
      });
      return {
        lines:[
          '桥长 '+fmt(length)+'　锁桥跨度 '+fmt(gap)+'　角规直角 '+fmt(PI/2),
          ...status,
          inTolerance?'两脚均在锁槽范围内':'同推量相等 · 单松只动一脚 · 可撤销 '+(s.history.length-1)+' 步'
        ],
        plot:{
          rails:limits.map(([lo,hi],i)=>sample(32,t=>railPoint(i,lo+(hi-lo)*t))),
          feet,bridge:sample(32,t=>({...m.along(feet[0],feet[1],t)})),length,target:gap,
          angles,history,offsets,ready,tolerance:footTolerance,inTolerance
        }
      };
    },
    check(s) {
      const p=lastFeet(s);
      if (bridgeReady(p)) {
        // 只有主动落锁才吸附。每只脚的剩余位移均不超过机械余量。
        if (p[0]!==0 || p[1]!==0) recordFeet(s,[0,0]);
        return yes('clear','两只脚同时落进槽底。桥与两条轨各成直角。');
      }
      const pull=p.map((v,i)=>abs(v-freeFoot(p[1-i])));
      const i=pull[0]>=pull[1]?0:1;
      if (min(...pull)<1e-10) return no('one-level',legName(1-i)+'已立正，先别动它。试松'+legName(i)+'。');
      return no('miss','还不能落锁。看看哪一头的角规更歪，先松那一头。');
    }
  };

  // L11  上半平面 0≤x≤2、y≥1。墙上行程 s=log y，剩余面积 2e^(-s)。
  const windows=[6,12,24], filterLimit=128, ashTarget=2/3, ashTolerance=0.015;
  const filterPosition=i=>log(4)*i/filterLimit;
  const tailAt=s=>2*exp(-s);
  function weighing(s) {
    const filters=[s.a,s.b].map(filterPosition), levels=filters.map(exp);
    const cap=windows[s.window], tail=2/cap, [a,b]=filters.map(tailAt);
    const bins=[2-a,a-b,b], visible=[2-a,a-b,b-tail];
    const errors=bins.map(n=>n-ashTarget);
    return {filters,levels,cap,tail,bins,visible,errors,inTolerance:errors.every(v=>abs(v)<=ashTolerance)};
  }
  function separate(s) {
    return weighing(s).errors[0]>ashTolerance
      ? '两片相抵，中盘空了。前片往近处退，给中盘留出位置。'
      : '两片相抵，中盘空了。后片向远处推，给中盘留出位置。';
  }
  const ashDevice = {
    init:()=>({a:24,b:72,window:0}),
    buttons:()=>[...steps('a','前片'),...steps('b','后片'),['zoom','换检修窗']],
    use(s,verb) {
      if (verb==='zoom') {
        s.window=(s.window+1)%windows.length;
        return yes('window','检修窗换到 '+windows[s.window]+'。窗外还有 '+fmt(2/windows[s.window])+'，已计入末盘。');
      }
      const key=verb[0], from=s[key];
      const next=key==='a'?clamp(from+delta(verb),0,s.b):clamp(from+delta(verb),s.a,filterLimit);
      if (next===from) {
        return stop(s.a===s.b?separate(s):'已到滤片行程末端，可以向回移动。');
      }
      s[key]=next;
      if (s.a===s.b) return changed(separate(s));
      return changed(key==='a'?'前片已移动，末盘重量保持不变。':'后片已移动，第一盘重量保持不变。');
    },
    read(s) {
      const r=weighing(s);
      const abscissas=sample(96,t=>t*log(r.cap)).concat(r.filters).sort((a,b)=>a-b);
      const profile=abscissas.filter((x,i)=>i===0 || x-abscissas[i-1]>1e-13).map(x=>({x,y:tailAt(x)}));
      const weights=r.bins.map((v,i)=>fmt(v)+(abs(r.errors[i])<=ashTolerance?' 合':r.errors[i]>0?' 重':' 轻'));
      return {
        lines:[
          '前片 '+s.a+' 齿 · '+fmt(r.filters[0])+'　后片 '+s.b+' 齿 · '+fmt(r.filters[1]),
          '一盘 '+weights[0]+'　中盘 '+weights[1]+'　末盘 '+weights[2],
          '末盘可见 '+fmt(r.visible[2])+'　另含尾量 '+fmt(r.tail),
          '均分线 '+fmt(ashTarget)+'　限差 0.0150'+(r.inTolerance?'　均在容差内':'')
        ],
        plot:{
          ...r,filterTicks:[s.a,s.b],tickLimit:filterLimit,profile,target:ashTarget,tolerance:ashTolerance
        }
      };
    },
    check(s) {
      const r=weighing(s);
      if (r.inTolerance) return yes('clear','三盘的秤梁对齐了。换检修窗也可复核同一份灰。');
      if (s.a===s.b) return no('touching',separate(s));
      if (abs(r.errors[0])>ashTolerance) {
        return no('front',r.errors[0]<0?'第一盘偏轻，前片可以向远处推。':'第一盘偏重，把前片往近处退。');
      }
      return no('rear','第一盘已在刻槽内。'+(r.bins[2]>r.bins[1]?'末盘较重，向远处推后片。':'中盘较重，把后片往近处退。'));
    }
  };

  const devices={L01:barDevice,L06:needleDevice,L09:bridgeDevice,L11:ashDevice};
  function create(id) {
    const row=info.find(item=>item.id===id);
    if (!row) {
      if (base.list.some(item=>item.id===id)) return base.create(id);
      throw new RangeError('没有这张试片，请使用工间清单中的编号');
    }
    const d=devices[id];
    let s=d.init(), done=false;
    function view() {
      const verbs=d.buttons().concat([['check',id==='L09'?'落桥验收':'压片验收'],['reset','恢复初态']])
        .map(([verb,label])=>({verb,label}));
      return {...row,hints:row.hints.slice(),verbs,...d.read(s),done};
    }
    function use(verb) {
      if (verb==='reset') {
        s=d.init(); done=false;
        return yes('reset','已恢复初态。');
      }
      if (verb==='check') {
        const result=d.check(s);
        done=result.ok;
        return result;
      }
      if (!d.buttons().some(([key])=>key===verb)) return no('invalid','这台装置没有该动作。');
      const result=d.use(s,verb);
      if (result.ok && result.code==='changed') done=false;
      return result;
    }
    return Object.freeze({view,use});
  }
  world.workshop=Object.freeze({...base,list:Object.freeze([...base.list,...info]),create});
})(globalThis);
