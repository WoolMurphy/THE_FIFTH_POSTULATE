// Postgame workshop. Only user-facing C verbs are replayed. The lab has no
// Session, archive, chapter, ending or camera write access.
(function installBench(global){
  'use strict';
  const game=(global.FP??={}).game??={};
  const ids=['L01','L06','L08','L09','L11','L14','L16'];
  const notes={
    L01:'地面两直角边 a 与 b cos β 决定水平跨度 d，满足 cosh d = cosh a cosh(b cos β)。竖直位移另计 b sin β。两项平方相加才是斜撑长度的平方。臂长与夹角相同，抬起短臂仍会改变跨度。',
    L06:'八边形内角都是直角。外圈的角亏为 2π，针转过一整周，回看首尾像是没动。以相对的两顶点切开，两个等面积半片各缺 π，回针都恰好倒扣。',
    L09:'两轨之间有一条公垂线。固定一脚，另一脚最靠近它时，桥在松动的一侧垂直于轨道。两端同时垂直才到达真正的最短桥位。落锁允许每脚在 0.015 内吸附。',
    L11:'沿井壁走 s，截高为 exp(s)，窗外仍有 2 exp(−s) 的面积。总量是 2。均分时两道滤片之外应分别留下 4/3 和 2/3。换窗只改变可见的部分。',
    L08:'圆孔只给出一个位置，箭羽又给出一个方向。两次沿不同固定轴的平移通常不能换序。即便重新调长短使孔位重合，箭尖仍可能偏离。倒车时要先撤去最后那一次平移。',
    L14:'试片中两条邻近测线的间距记为 h。弯段满足 h″ = h，平段满足 h″ = 0。以单位宽、零展宽率起步，弯段长度 w 决定出口展宽率 sinh w。把平段接在弯段后面，它会延续这个斜率，出口更宽。现场地面仍为恒曲率 −1。',
    L16:'这张试片过缝会翻面。打孔头离中线 u，卷筒轴距 L。绕 k 圈的最短印距 d 满足 cosh d = cosh²u cosh(kL) − (−1)ᵏ sinh²u。反面多付一次横向距离，可能和正面两圈同时回来。现场交接环过缝保向。'
  };
  // Axes commute as *knob settings*, not as hyperbolic isometries.
  // Store a canonical tens-then-ones recipe for this pose instead of
  // an unbounded log of repeated back-and-forth clicks.
  function tickSteps(out,axis,n){
      if(!Number.isSafeInteger(n)||Math.abs(n)>200)throw Error('试片齿号无效');
      const sign=n<0?'-':'+';
      n=Math.abs(n);
      for(;n>=10;n-=10)out.push(axis+sign+'10');
      for(;n>0;n--)out.push(axis+sign+'1');
  }
  // A complete tree of distinct ordered octagon clip positions (8*7).
  // The occupied vertex is skipped, exactly as on C's physical dial.
  function clipPath(start,p) {
    const queue=[[start.a,start.b,[]]],seen=new Set([8*start.a+start.b]);
    for(const [a,b,ops] of queue) {
      if(a===p.a&&b===p.b)return ops;
      for(const [from,other,axis] of [[a,b,'a'],[b,a,'b']])for(const step of [1,-1]){
        let t=(from+step+8)%8;
        if(t===other)t=(t+step+8)%8;
        const u=axis==='a'?t:a,v=axis==='b'?t:b;
        if(seen.has(8*u+v))continue;
        seen.add(8*u+v);
        queue.push([u,v,[...ops,axis+(step>0?'+1':'-1')]]);
      }
    }
    throw Error('无效八角轨');
  }
  function recipe(initial,v) {
    const out=[],p=v.plot,start=initial.plot;
    if(v.id==='L01') {
      const mark=p.mark?Math.round(p.mark.beta*180/Math.PI):0;
      if(p.mark){tickSteps(out,'lift',mark);out.push('mark');}
      tickSteps(out,'lift',p.tick-mark);
    }else if(v.id==='L06'){
      out.push(...clipPath(start,p));
      let dir=start.dir;
      function aim(d){if(dir!==d){out.push('reverse');dir=d;}}
      const tracks={a:p.tracks[0],b:p.tracks[1],rim:p.outer};
      for(const key of ['a','b','rim'].filter(t=>t!==p.last).concat(p.last||[])) {
        if(!tracks[key].tested)continue;
        aim(tracks[key].dir);out.push('run-'+key);
      }
      // Moving a clip after a half-loop clears the last-run flag even
      // when a record of the independent rim run has survived.
      if(p.last===null&&p.outer.tested)out.push('run-a','a+1','a-1');
      aim(p.dir);
    }else if(v.id==='L11'){
      const [a,b]=p.filterTicks,[x,y]=start.filterTicks;
      if(a>y){tickSteps(out,'b',b-y);tickSteps(out,'a',a-x);}
      else {tickSteps(out,'a',a-x);tickSteps(out,'b',b-y);}
      for(let k=0;k<Math.round(Math.log2(p.cap/start.cap));k++)out.push('zoom');
    }else for(const axis of ['x','y','w','u']) {
      const tick=axis+'Tick';
      if(Object.hasOwn(start,tick))tickSteps(out,axis,p[tick]-start[tick]);
    }
    if(['order','curvedFirst','short'].some(key=>p[key]!==start[key]))out.push('swap');
    if(p.mode!==start.mode)out.push('reverse');
    if(v.done)out.push('check');
    return out;
  }
  function create(workshop,vault) {
    if(!workshop?.create||!Array.isArray(workshop.list))return null;
    const specs=new Map();
    for(const id of ids) {
      const spec=workshop.list.find(row=>row.id===id);
      if(!spec)continue;
      const initial=workshop.create(id).view();
      const verbs=new Set(initial.verbs.map(v=>v.verb));
      // Sliding a bridge foot can place it at a non-integral tick. Do not
      // quantize these projections or erase C's native foot history.
      const bridge=id==='L09';
      function replay(seq,sealed=false) {
        const limit=bridge?(seq?.[2048]==='check'?2049:2048):64;
        if(!Array.isArray(seq)||seq.length>limit||seq.some(key=>!verbs.has(key)))throw Error('无效的试片操作');
        const device=workshop.create(id);
        for(const op of seq)if(!device.use(op).ok)throw Error('试片复核失败');
        const v=device.view();
        if((sealed&&!v.done)||(!bridge&&JSON.stringify(recipe(initial,v))!==JSON.stringify(seq)))throw Error('试片位置不一致');
        return device;
      }
      const valid=file=>{
        try {
          if(file?.id!==id||file.schema!==1||!Number.isInteger(file.hints)||file.hints<0||file.hints>spec.hints.length)return false;
          if(file.seal!==null)replay(file.seal,true);
          return !replay(file.state).view().done||!!file.seal;
        } catch {return false;}
      };
      const slot='lab.'+id;
      const read=()=>vault.read(slot,valid);
      function compact(seq) {
        if(!bridge||!seq.includes('undo'))return seq;
        const out=[];
        for(const op of seq) {
          if(op==='undo'&&/^(?:[ab][+-]1|sync[+-]1|free-[ab])$/.test(out.at(-1)))out.pop();
          else out.push(op);
        }
        if(out.length===seq.length)return seq;
        // Dropping a forward/back pair at full history may revive a discarded
        // foot position. Compare every surviving position by *undoing two
        // throwaway machines*, not just the 12 points in the chart.
        const trace=ops=>{
          const probe=replay(ops),v=probe.view(),log=[v.done,v.plot.offsets];
          while(probe.use('undo').ok) {
            if(log.length>34)throw Error('退脚超出量程');
            log.push(probe.view().plot.offsets);
          }
          return JSON.stringify(log);
        };
        try {if(trace(out)===trace(seq))return out;} catch { /* keep the complete operation log */ }
        return seq;
      }
      specs.set(id,{spec,slot,read,initial,replay,verbs,valid,bridge,compact});
    }
    if(!specs.size)return null;
    const list=()=>Array.from(specs.values(),({spec,read})=>{
      const file=read().current;
      return {id:spec.id,title:spec.title,goal:spec.goal,passed:!!file?.payload.seal,temporary:file?.persistent===false};
    });
    function open(id) {
      if(!specs.has(id))throw Error('未登记的实验装置');
      const {slot,read,initial,replay,verbs,valid,bridge,compact}=specs.get(id);
      const {current,damaged}=read(),file=current?.payload;
      let raw=current?.raw??null,state=compact(file?.state??[]),device=replay(state);
      let seal=file?.seal??null,hints=file?.hints??0;
      const history=[];
      let warning=damaged?'试片记录损坏，已取可复核的位置。':current&&!current.persistent?'试片仅保存在本页。':'';
      const view=()=>{
        const v=device.view();
        const full=bridge&&state.length>=2048;
        const limit=full?(v.done?'记录卷已满，验收件已保留。': '记录卷已满，仍可落桥验收。若要移动脚位，请恢复初态。'):'';
        return {...v,passed:!!seal,undo:bridge?!full&&v.plot.history.length>1:history.length>0,
          warning:[warning,limit].filter(Boolean).join(' '),full,hints:v.hints.slice(0,hints),
          explain:seal?notes[id]:null};
      };
      function write() {
        const payload={schema:1,id,hints,seal,state};
        const r=vault.write(slot,payload,{expectedRaw:raw,validate:valid,
          unchanged:(a,b)=>JSON.stringify(a)===JSON.stringify(b)});
        if(r.ok)raw=r.raw;
        warning=r.conflict?'另一窗口动过这台装置。本次改动未保存，返回实验室目录后重新打开可读新记录。':
          r.persistent?'':'试片仅保存在本页。';
      }
      function use(verb) {
        const v=device.view(),before=state;
        let msg;
        if(verb==='hint'){
          hints=Math.min(hints+1,v.hints.length);
          msg={ok:true,code:'hint',text:v.hints[hints-1]};
        } else if(verb==='undo'&&!bridge&&history.length) {
          state=history.pop();device=replay(state);
          msg={ok:true,code:'undo',text:'已回到上一步。'};
        } else {
          if(verb==='recall'&&seal){
            device=replay(seal,true);
            msg={ok:true,code:'recall',text:'已复原首次通过验收的试片。'};
          }else if(bridge&&state.length>=2048&&verb!=='reset'&&verb!=='check'){
            return {ok:false,code:'limit',text:'退脚记录卷已满。请恢复初态，已验收的试片会保留。'};
          }else if(verbs.has(verb))msg=device.use(verb);
          else return {ok:false,code:'invalid',text:'操作不可用。'};
          if(!msg.ok)return msg;
          if(bridge){
            state=verb==='reset'?[]:verb==='recall'?seal:
              msg.code==='held'||(verb==='check'&&v.done)?before:[...before,verb];
            if(verb==='undo'||state.length===2048)state=compact(state);
          }
          else state=recipe(initial,device.view());
          if(!bridge&&JSON.stringify(before)!==JSON.stringify(state)){
            if(history.length===24)history.shift();
            history.push(before);
          }
          if(device.view().done&&!seal)seal=state;
        }
        write();
        return msg;
      }
      return Object.freeze({view,use});
    }
    return Object.freeze({list,open});
  }
  game.Bench=Object.freeze({create});
})(globalThis);
