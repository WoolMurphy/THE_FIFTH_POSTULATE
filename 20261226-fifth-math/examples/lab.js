(function hyperbolicLab(base) {
  'use strict';
  const {sin,cos,atanh,tanh,abs,hypot,PI} = Math, TAU = 2*PI;
  const O = base.origin, U = 252, C = 290;
  const fmt = (n, decimals=4) => Number.isFinite(n) ?
    (abs(n)<.5*10**-decimals ? 0:n).toFixed(decimals).replace('-','−') : n<0?'−∞':'∞';
  const interval = bounds => bounds ? `[${fmt(bounds.curvature[0],3)}, ${fmt(bounds.curvature[1],3)}]` : '无可行读数';
  const trunc = n => Number(n.toFixed(5));
  const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const dot = (p,q) => p.x*q.x+p.y*q.y;
  const radial = (r,a) => ({x:r*cos(a),y:r*sin(a)});
  const coord = p => `${trunc(C+U*p.x)} ${trunc(C-U*p.y)}`;
  function project(p,model) {
    if (model==='poincare') return p;
    const d = 2/(1+dot(p,p));
    return {x:p.x*d,y:p.y*d};
  }
  // For an orthogonal circle the center c satisfies 2 c.p = 1 + |p|².
  // Return a straight chord only in Klein or when sagitta is below 1e-4 px.
  function arc(a,b,model) {
    const end = coord(project(b,model));
    if (model==='klein') return 'L'+end;
    const d = 2*(a.x*b.y-a.y*b.x);
    if (d===0) return 'L'+end;
    const A=1+dot(a,a), B=1+dot(b,b);
    const x=(A*b.y-B*a.y)/d, y=(B*a.x-A*b.x)/d;
    const r=hypot(a.x-x,a.y-y), chord=hypot(a.x-b.x,a.y-b.y);
    if (U*chord*chord < .0004*r) return 'L'+end;
    const sweep=(a.x-x)*(b.y-y)-(a.y-y)*(b.x-x)<0?1:0;
    return `A${trunc(U*r)} ${trunc(U*r)} 0 0 ${sweep} ${end}`;
  }
  function drawing(model) {
    const content=[];
    const proj=p=>project(p,model);
    function trail(points,style='',closed=false) {
      if(points.length<2) return;
      let d='M'+coord(proj(points[0]));
      for(let i=1;i<points.length+(closed?1:0);i++) d+=' '+arc(points[i-1],points[i%points.length],model);
      content.push(`<path class="stroke ${style}" d="${d}${closed?'Z':''}"/>`);
    }
    function circle(p,r,style) {
      content.push(`<circle cx="${trunc(C+p.x*U)}" cy="${trunc(C-p.y*U)}" r="${trunc(r)}" class="${style}"/>`);
    }
    function disk(g,p,r,style='thin') {
      if (!(r>0)) return;
      if (model==='poincare' || (p.x===0 && p.y===0)) {
        const c = g.diskCircle(p,r);
        circle(c.center,U*(model==='poincare'?c.radius:tanh(g.k*r)),'stroke '+style);
      } else {
        // A true circle becomes a conic in Klein. Sample its physical polar angle.
        const pts=Array.from({length:192},(_,i)=>g.move(p,i*TAU/192,r));
        trail(pts,style,true);
      }
    }
    function node(p,style='',r=5) {circle(proj(p),r,`node ${style}`);}
    function label(p,value,dx,dy,style='') {
      const q=proj(p);
      const x=Math.max(20,Math.min(560,C+U*q.x+dx)), y=Math.max(24,Math.min(564,C-U*q.y+dy));
      content.push(`<text x="${trunc(x)}" y="${trunc(y)}" class="label ${style}" text-anchor="middle">${esc(value)}</text>`);
    }
    function arrow(p,h,style='',length=32) {
      const q=proj(p), v=radial(1,h);
      if (model==='klein') {
        const factor=2*dot(p,v)/(1+dot(p,p));
        v.x-=p.x*factor; v.y-=p.y*factor;
      }
      const angle=-Math.atan2(v.y,v.x)*180/PI;
      content.push(`<g transform="translate(${trunc(C+U*q.x)} ${trunc(C-U*q.y)}) rotate(${trunc(angle)})">
        <path class="stroke ${style}" d="M0 0H${length-5}"/>
        <path class="arrow ${style}" d="M${length} 0l-11 -5 2 5 -2 5Z"/></g>`);
    }
    function finish(title,desc) {
      let ticks='',grid='';
      for(let i=0;i<72;i++) {
        const a=TAU*i/72, big=i%6===0;
        ticks+=`<path class="${big?'major':'minor'}" d="M${coord(radial(1.01,a))}L${coord(radial(big?1.044:1.023,a))}"/>`;
        if(big) grid+=`<path class="${i%18===0?'axis':'grid'}" d="M290 290L${coord(radial(1,a))}"/>`;
      }
      for(const d of [.5,1,1.5,2,3,4]) {
        const r=U*tanh(model==='poincare'?d/2:d);
        if (r<U-2) grid+=`<circle class="${d===1?'ring':'grid'}" cx="290" cy="290" r="${trunc(r)}"/>`;
      }
      return `<title id="figure-title">${esc(title)}</title><desc id="figure-desc">${esc(desc)}</desc>
        <circle class="circle-rim" cx="290" cy="290" r="252"/>
        ${grid}${ticks}
        <text x="290" y="20" text-anchor="middle">+y</text>
        <text x="563" y="295" text-anchor="middle">+x</text>
        <text x="290" y="571" text-anchor="middle">−y</text>
        <text x="16" y="295" text-anchor="middle">−x</text>
        <circle cx="290" cy="290" r="2.8" class="node soft"/>
        ${content.join('')}`;
    }
    return {trail,disk,node,label,arrow,finish};
  }

  const pages = {
    A: {
      name:'轨迹分类', question:'每一步都相同，能回到起点吗？',
      presets:[['star','五角星'],['dense','无理旋转'],['critical','临界'],['open','趋向边界'],['free','自由转角']],
      init:{preset:'star', k:1, length:2.6, turn:2.65, count:5},
      controls:[['k','曲率尺度 k',.3,1.8,.01,2],['length','步长 ℓ',.15,3.2,.01,2],
        ['turn','主动转角 α',0,PI,.00001,5],['count','行走次数 n',1,48,1,0]]
    },
    C: {
      name:'目标角反构', question:'走回原地，指针为什么变了？',
      presets:[['triangle','三角形'],['square','正方形'],['star','五角星'],['hepta','七角星'],['budget','双重预算']],
      init:{preset:'star',k:1,target:1.57,loops:1,progress:100,reverse:false,order:8,reach:.5,perimeter:4,vertical:0},
      controls:[['target','每圈偏转的绝对值',.12,3.1,.01,2],['k','曲率尺度 k',.3,1.8,.01,2],
        ['loops','完整圈数',1,4,1,0],['progress','当前进度',0,100,1,0,'%'],
        ['order','路段数 n',3,24,1,0],['reach','容纳半径 R',.15,2,.01,2],
        ['perimeter','总路程上限 P',.5,18,.05,2],['vertical','上下行程占比',0,100,1,0,'%']]
    },
    D: {
      name:'观测与反演', question:'看不到角度，还能测出曲率吗？',
      presets:[['unknown','未知转角'],['square','四次直角'],['hinge','已知夹角'],['cycle','恰好三步闭合'],['tilted','第四根针']],
      init:{preset:'unknown',k:1,length:1,turn:1.2,noise:.001,tilt:3,angular:9.3},
      controls:[['k','实际曲率尺度 k',.2,1.8,.01,2],['length','步长 ℓ',.35,1.8,.01,2],
        ['turn','转台角度 α',.1,3.12,.001,3],['noise','每次测距误差上限',0,.025,.0005,4],
        ['tilt','倾角余弦 ρ',0,4,.05,2],['angular','每针角误差上限 σ',3,12,.1,1]]
    },
    E: {
      name:'连续净空', question:'首尾都能通过，中途会被夹住吗？',
      presets:[['miss','三帧漏检'],['radial','固定半径'],['scaled','等比缩放'],['fan','定长门框']],
      init:{preset:'miss',k:1.25,radius:.03,half:PI/6},
      controls:[['k','当前曲率尺度 k',1,2,.005,3],['radius','身体半径',.01,.95,.005,3],
        ['half','墙端点的半夹角',.25,1.1,.001,3]]
    }
  };
  function usePreset(mode,s,preset) {
    s.preset=preset;
    if(mode==='A') {
      s.count=({star:5,dense:19,critical:10,open:8,free:12})[preset];
      if(preset==='open' || preset==='critical') s.length=1;
    } else if(mode==='C') {
      s.progress=100;
    } else if(mode==='E') {
      s.k=preset==='miss'?1.25:1.5;
      s.radius=({miss:.03,radial:.8,scaled:.8,fan:.15})[preset];
      s.half=PI/6;
    }
  }
  function walk(g,s,d) {
    const l=s.length, n=s.count;
    const star=s.preset==='star', dense=s.preset==='dense';
    const loop=star?g.closedWalk(l,2,5):null;
    const rho=(Math.sqrt(5)-1)/4;
    if(star) s.turn=loop.turn;
    if(dense) s.turn=2*Math.acos(cos(PI*rho)/Math.cosh(g.k*l/2));
    if(s.preset==='critical') s.turn=g.criticalTurn(l);
    if(s.preset==='open') s.turn=.62*g.criticalTurn(l);
    const a=s.turn, cls=g.classifyWalk(l,a);
    const elliptic=cls.kind==='elliptic', center=elliptic && cls.radius*g.k < 3.8;
    let init = g.pose(O,-a/2);
    if(center) {
      const p=g.move(O,PI/2,cls.radius);
      init=g.pose(p,PI/2+PI/2+a/2);
      d.disk(g,O,cls.radius,'soft dash thin');
    } else if (cls.kind==='hyperbolic' || cls.kind==='parabolic') {
      const t=g.isometry(init.point,init.heading);
      const ideals=cls.kind==='parabolic'?[cls.ideal]:[cls.attracting,cls.repelling];
      for(const u of ideals) {
        const v=g.idealEndpoint(t.point,t.heading+Math.atan2(u.y,u.x));
        d.node(v,'blue hollow',6.5);
      }
    }
    const states=[init];
    for(let j=1;j<=n;j++) {
      if (!center && g.k*g.walkDistance(l,a,j)>15) break;
      states.push(star?loop.at(j,init):g.stepTurn(states[j-1],l,a));
    }
    const v=states.map(q=>q.point), last=states.at(-1);
    if (star && n>=5) d.trail(v.slice(0,5),'wash',true);
    else d.trail(v);
    if(v.length>=2) d.trail(v.slice(-2),'orange');
    for(const p of v) d.node(p,'',4.8);
    d.node(v[0],'hollow',8);
    d.arrow(last.point,last.heading,'orange',30);
    d.node(last.point,'orange',5);
    if(center) d.label(v[0],'S',0,-14);
    else d.label(v[0],'S',-15,22);
    const delta=star?g.distance(init.point,last.point):g.walkDistance(l,a,n);
    const nearest=star?null:g.nearestWalkReturn(l,a,48);
    const answer=star?'椭圆型 · 最短周期 5 步':dense?'椭圆型 · 有界且不闭合':
      ({elliptic:'椭圆型 · 有界',parabolic:'抛物型 · 只有一个理想端点',hyperbolic:'双曲型 · 沿轴逃向边界'})[cls.kind];
    const detail=star?'五角星的中心转数是 2/5。最短一圈有 5 对相交边，转完第 5 次后标架也复原。':
      dense?'用 (√5 − 1) / 4 设计无理旋转数。理论上顶点稠密于圆，有限精度的近似回归不能证明闭合。':
      cls.kind==='parabolic'?'转角恰好等于临界值。两个时间方向趋向同一理想点，起点距按对数增长。':
      elliptic?'处在椭圆区间。下方只记录有限步数中的最近回归，不据此断言转数为有理数。':
      '顶点沿一条轴的等距曲线趋向理想边界，真正走过的长度仍按步数增长。';
    const clipped=v.length<n+1;
    return {answer,rows:[
      ['临界角 α*',fmt(cls.criticalTurn,5)],['第 '+n+' 步起点距',fmt(delta,6)],
      elliptic ? ['中心转数',star?'2 / 5':fmt(cls.rotationNumber,7)] :
        ['半迹 h',fmt(cls.h,6)],
      star?['累计路程',fmt(n*l,3)]:['48 步内最近回归',`第 ${nearest.steps} 步 · ${fmt(nearest.distance)}`]],
      legend:[['','测地线'],['orange','末段与朝向'],center?['soft dash','顶点所在圆']:
        elliptic?['dot','步末位置']:['blue dot','理想端点']],
      note:detail+(clipped?' 图中只画至第 '+(v.length-1)+' 步，后续距离仍按解析式计算。':''),
      values:{states,delta,kind:cls.kind}};
  }

  function pointer(g,s,d) {
    if(s.preset==='budget') return budget(g,s,d);
    const [q,p]=({triangle:[3,1],square:[4,1],star:[5,2],hepta:[7,3]})[s.preset];
    const aim=(s.reverse?1:-1)*s.target;
    const shape=g.regularForHolonomy(O,q,aim,PI/2,p);
    const v=shape.vertices, count=s.loops*q, progress=s.progress*count/100;
    const path=Array.from({length:Math.floor(progress)+1},(_,i)=>v[i%q]);
    if(progress%1) path.push(g.interpolate(path.at(-1),v[path.length%q],progress%1));
    const observed=g.pathTransport(path,0), pos=path.at(-1);
    const total=g.holonomy(v), signed=total.signedArea*s.loops;
    d.trail(v,'soft thin dash wash',true);
    d.trail(path);
    v.forEach(pt=>d.node(pt,'',4.5));
    d.arrow(v[0],0,'blue',41);
    d.node(v[0],'blue hollow',6.5);
    d.arrow(pos,observed.heading,'orange',40);
    d.node(pos,'orange',5.5);
    d.label(O,`×${p*s.loops}`,0,6);
    const result=g.wrapAngle(total.rotation*s.loops);
    return {answer:s.progress===100?`闭环 · 指针偏转 ${fmt(result,3)} 弧度`:'携带指针沿测地线前进',
      rows:[['反算外接半径',fmt(shape.radius)],['当前指针方向',fmt(observed.heading)],
        ['整段有向面积',fmt(signed)],['整段未折叠偏转',fmt(total.rotation*s.loops)]],
      legend:[['','已走路径'],['blue','初始指针'],['orange','当前指针']],
      note:`中心区域共绕 ${p*s.loops} 次。过拐点只改变走向，指针保持平行移动。闭合后把有向面积乘 K = ${fmt(g.curvature,3)}，得到未折叠偏转。`,
      values:{aim,observed,result,v,signed,path}};
  }

// Construct a spatial witness, then measure its edges independently.
  function budget(g,s,d) {
    const n=s.order,V=s.perimeter*(s.vertical/100);
    const bounds=g.holonomyEnvelope(n,s.perimeter,s.reach,V);
    const w=bounds.witness,m=w.upEdges,p=w.stride,r=w.radius;
    const direction=s.reverse?-1:1;
    const v=Array.from({length:n},(_,i)=>({
      ...g.move(O,PI/2+direction*TAU*((i*p)%n)/n,r),
      z:.5*V*(i<=m?i/m:(n-i)/(n-m))
    }));
    const length=v.reduce((sum,a,i)=>sum+g.product.distance(a,v[(i+1)%n]),0);
    const observed=g.pathTransport(v,0,true),result=g.wrapAngle(observed.rotation);
    d.disk(g,O,s.reach,'blue thin dash');
    if(r>0){
      d.trail(v.slice(0,w.period),'wash',true);
      for(const a of v.slice(0,w.period))d.node(a,'',4.5);
      d.trail(v.slice(0,2),'orange');
    }
    d.arrow(v[0],0,'blue',39); d.arrow(v[0],result,'orange',37);
    d.node(v[0],'orange',5);
    if(r*g.k>.23)d.label(O,'×'+w.repeats,0,6);
    const gap=bounds.upper-bounds.achievable;
    return {question:'限定总长和半径，能转多少？',paper:'envelope',
      answer:`可达 ${fmt(bounds.achievable)}　上界 ${fmt(bounds.upper)}`,
      rows:[['水平路线',r>0?`跨 ${p} 格 · ${w.period} 段 × ${w.repeats}`:'原地升降'],
        ['实际总长',fmt(length,5)],['未折叠偏转',fmt(observed.rotation,5)],
        ['未决区间宽度',fmt(gap,5)]],
      legend:[['blue dash','容纳圆盘'],['','路线的水平投影'],['orange','首段与末态指针']],
      note:'按等水平边长构造路线，先上后下。图中重复边只画一次。'+
        (gap>1e-6?'可达值与上界之间，还不能断言是否有更好的非等边路线。':'两界在当前显示精度下接近。取等需要另查解析条件。'),
      values:{v,w,length,bounds,result,observed}};
  }

  const sci=(n,digits=3)=>n===0?'0':Number.isFinite(n)?n.toExponential(digits).replaceAll('-','−'):n<0?'−∞':'∞';
  // Radius is the probe's horizontal speed, not a disk coordinate.
  function polarPlot(angle,tilt,axis,title,note) {
    const point=(a,r)=>coord(radial(r,a));
    const speed=a=>hypot(cos(a-axis),tilt*sin(a-axis));
    const line=(a,r,style)=>`<path class="${style}" d="M290 290L${point(a,r)}"/>`;
    const circle=(a,r,size,style)=>{
      const [x,y]=point(a,r).split(' ');
      return `<circle cx="${x}" cy="${y}" r="${size}" class="${style}"/>`;
    };
    let fig=`<title id="figure-title">${esc(title)}</title><desc id="figure-desc">${esc(note)}</desc>`;
    fig+=circle(0,0,U,'circle-rim');
    for(let i=1;i<=3;i++)fig+=circle(0,0,U*i/4,'grid');
    for(let i=0;i<24;i++)fig+=line(TAU*i/24,1,i%6===0?'axis':'grid');
    for(let i=0;i<72;i++){
      const a=TAU*i/72;
      fig+=`<path class="${i%3===0?'major':'minor'}" d="M${point(a,1.01)}L${point(a,i%3===0?1.038:1.021)}"/>`;
    }
    const d=Array.from({length:512},(_,i)=>{
      const a=TAU*i/512;
      return (i?'L':'M')+point(a,speed(a));
    }).join(' ');
    fig+=`<path class="stroke wash" d="${d}Z"/>`;
    for(const [a,name,style] of [[0,'1','blue'],[PI/2,'2','blue'],[PI/4,'3','blue'],[angle,'4','orange']]){
      const alpha=name==='4' && a>-.1?a+PI:a;
      const [x,y]=point(alpha,1.098).split(' ');
      fig+=line(alpha,1,'polar-axis '+style);
      if(name==='4')fig+=line(alpha+PI,1,'polar-axis '+style);
      fig+=circle(alpha,speed(alpha),name==='4'?7:5.5,'node '+style);
      fig+=`<text x="${x}" y="${Number(y)+6}" class="polar-label ${style}" text-anchor="middle">${name}</text>`;
    }
    return fig;
  }
  function tiltExperiment(g,s) {
    const rho=10**(-s.tilt), sigma=10**(-s.angular);
    const phi=.55,l=s.length, f=cos(phi),h=sin(phi),z=Math.sqrt(1-rho*rho);
    const o={...O,z:0};
    const A=g.product.exp(o,{x:l*f,y:-l*rho*h,z:-l*z*h});
    const B=g.product.exp(o,{x:l*h,y:l*rho*f,z:l*z*f});
    const truth=g.measureTiltedHolonomy(o,A,B);
    const noisy=truth.deflections.map((v,i)=>Math.max(0,v+(i===2?.9:-.9)*sigma));
    const plan=g.planFourthProbe(noisy);
    const angle=plan?.angle??0;
    const read=g.measureTiltedProbe(o,A,B,angle)+.9*sigma;
    const estimate=g.inferAdaptiveHolonomy(l,l,PI/2,noisy,read);
    const ok=estimate.status==='negative';
    const question='量第四根针，能找回曲率吗？';
    const answer=ok?'四针估计 K = '+fmt(estimate.curvature,6):'当前读数不能稳定反演';
    const note='前三针的平方弦长矩阵'+(plan?.indefinite?'已不定':'仍半正定')+
      '。把第四根摆到估计偏转最小的方向。四次角读数分别加入 −0.9、−0.9、+0.9、+0.9 倍 σ 的偏差，负读数截为零。';
    return {question,answer,note,polar:true,paper:'adaptive',warning:!ok,
      svg:polarPlot(angle,rho,phi,question,note),
      legend:[['','水平投影长度'],['blue dot','初始三针'],['orange dot','第四根针']],
      rows:[['实际 K',fmt(g.curvature,5)],['第四针方位',fmt(angle,6)],
        ['第四针偏角',sci(read,4)],['前三针偏角',noisy.map(x=>sci(x,1)).join('  ')]],
      values:{rho,sigma,noisy,angle,read,estimate,truth,plan}};
  }

  function measurement(g,s,d) {
    if(s.preset==='tilted') return tiltExperiment(g,s);
    const l=s.length, e=s.noise, square=s.preset==='square', hinge=s.preset==='hinge';
    const cycle=s.preset==='cycle';
    if(square) s.turn=PI/2;
    if(cycle) s.turn=g.closedWalk(l,1,3).turn;
    const a=s.turn;
    let v, z, bounds, readouts, note;
    if(hinge) {
      const A=g.move(O,PI/2+a/2,l), B=g.move(O,PI/2-a/2,l);
      const c=g.distance(A,B);
      v=[A,O,B]; d.trail(v); d.trail([A,B],'orange dash');
      z=g.inferCurvature(l,l,a,c);
      bounds=g.curvatureBounds(l,l,a,c,{c:e});
      readouts=[['实测弦长',fmt(c,6)],['平坦预测',fmt(z.flatChord,6)]];
      note='已知两臂和夹角，量一次对边。比较平坦预测和双曲实测，检查误差区间能否排除零曲率。';
    } else {
      // Align the middle step with the horizontal diameter. Equal turns
      // make the first and third steps mirror images across its bisector.
      const p1=g.move(O,PI,l/2), p2=g.move(O,0,l/2);
      const p0=g.move(p1,PI-a,l), p3=g.move(p2,a,l);
      v=[p0,p1,p2,p3];
      if(square) {
        const h3=g.transportAngle(p2,p3,a);
        v.push(g.move(p3,h3+a,l));
        const dist=g.distance(v[0],v[4]);
        z=g.inferClosure(l,4,dist);
        bounds=g.closureBounds(l,4,dist,{distance:e});
        readouts=[['闭合误差',fmt(dist,6)],['平坦预测','0']];
        note='在每次转角都为直角的前提下，平坦平面会精确闭合。这里按四次实际测地步的终点测量距离。';
      } else {
        if(cycle) v[3]=v[0];
        const v2=cycle?l:g.distance(v[0],v[2]), v3=cycle?0:g.distance(v[0],v[3]);
        z=g.inferThreeStep(l,v2,v3);
        bounds=g.threeStepBounds(l,v2,v3,{d2:e,d3:e});
        readouts=[['二步距 d₂',fmt(v2,6)],['三步距 d₃',fmt(v3,6)]];
        if(z.status!=='unidentifiable') readouts.push(['反演 |α|',fmt(z.absTurn,5)]);
        note=cycle?'正三角形走法的读数恒为一个步长和零。只知道两次转角相等，任何负曲率都能匹配这组读数。':
          '求解时隐去转台角度，只用步长和两次测距。两次转角必须相同，回测弦也不能借助传送门抄近路。';
        d.trail([p0,p2],'blue dash thin');
      }
      d.trail(v); d.trail([v[0],v.at(-1)],'orange dash');
    }
    v.forEach((p,i)=>{
      d.node(p,i===0?'hollow':i===v.length-1?'orange':'',i===0?7:5);
      if (i===0 && !cycle) d.label(p,'S',-13,-12);
    });
    const unknown=z.status==='unidentifiable';
    return {answer:unknown?'读数相同 · 曲率不可辨识':`反演 K = ${fmt(z.curvature,5)}`,
      rows:[['实际 K',fmt(g.curvature,5)],...readouts,['误差允许范围',interval(bounds)]],
      legend:[['','行走路线'],...(square||hinge?[]:[['blue dash','二步距']]),['orange dash',hinge?'弦长':square?'闭合误差':'三步距']],
      warning:unknown,note,values:{z,bounds,v}};
  }

  function profile(values,t,atCurrent) {
    const lo=Math.min(-.025,...values), hi=Math.max(.025,...values);
    const x=t=>26+t*305, y=g=>10+60*(hi-g)/(hi-lo);
    const xy=(t,v)=>trunc(x(t))+' '+trunc(y(v));
    const d=values.map((v,i)=>(i?'L':'M')+xy(i/(values.length-1),v)).join(' ');
    return `<path class="grid" d="M26 7V73H331M178.5 7V73M331 7V73"/>
      <path class="zero" d="M${xy(0,0)}L${xy(1,0)}"/>
      <path class="stroke thin" d="${d}"/>
      <path class="stroke thin orange" d="M${xy(t,lo)}L${xy(t,hi)}"/>
      <circle class="focus" cx="${trunc(x(t))}" cy="${trunc(y(atCurrent))}" r="4"/>
      <text x="17" y="${trunc(y(0)+4)}" text-anchor="end">0</text>
      <text x="25" y="91">k = 1</text><text x="178" y="91" text-anchor="middle">1.5</text>
      <text x="331" y="91" text-anchor="end">2</text>`;
  }
  let lastPlan=null;
  function deformation(s) {
    const key=[s.preset,s.radius,s.half].join('/');
    if(lastPlan?.key===key) return lastPlan;
    const fan=s.preset==='fan', scaled=s.preset==='scaled', miss=s.preset==='miss';
    let plan, path, walls, curve;
    if(fan) {
      const v=base.regularPolygon(O,4,.92,PI/4);
      const attach=(a,b,t)=>({a,b,t});
      const attachments=[attach(0,1,.5),attach(2,3,.5),attach(0,1,.21),
        attach(0,1,.79),attach(2,3,.21),attach(2,3,.79)];
      plan=base.curvaturePlan({vertices:v,mode:'fan',toCurvature:-4,attachments});
      path=[4,5]; walls=[[0,6],[7,1],[1,2],[2,8],[9,3],[3,0]];
    } else {
      const half=miss?PI/6:s.half;
      const distance=k=>atanh(tanh(2*k)*cos(half))/k;
      const r=miss?distance(1.25):0;
      plan=base.curvaturePlan({vertices:[base.move(O,0,r),base.move(O,-half,2),base.move(O,half,2)],
        mode:scaled?'scaled':'radial',toCurvature:-4});
      path=[0]; walls=[[1,2]];
      curve=Array.from({length:101},(_,i)=>{
        const k=1+i/100;
        return (scaled?distance(1)/k:abs(distance(k)-r))-s.radius;
      });
    }
    const check=plan.certifyPath(path,walls,s.radius,{maxIntervals:256});
    lastPlan={key,plan,path,walls,curve,check};
    return lastPlan;
  }
  function clearance(g,s,d) {
    const {plan,path,walls,curve,check}=deformation(s), t=s.k-1;
    const fan=s.preset==='fan', miss=s.preset==='miss';
    const {points:v}=plan.at(t);
    if(fan) {
      d.trail(v.slice(0,4),'wash thin soft dash',true);
      d.trail([v[0],v[2]],'soft thin dash');
      d.trail(path.map(i=>v[i]),'blue thin dash');
    } else {
      d.trail([v[1],O,v[2]],'soft thin dash');
    }
    let best;
    for(const [a,b] of walls) {
      d.trail([v[a],v[b]],'heavy');
      d.node(v[a]);d.node(v[b]);
      const q=g.closestSegments(v[path[0]],v[path.at(-1)],v[a],v[b]);
      if(!best || q.distance<best.distance) best=q;
    }
    const gap=best.distance-s.radius, flag=gap<0;
    d.disk(g,best.point,s.radius,'wash orange');
    d.trail([best.point,best.wallPoint],'orange thin dash');
    d.node(best.point,'orange',3.5);
    if(!flag) d.node(best.wallPoint,'orange hollow',4);
    const result=check.status==='blocked'?'有穿入':check.status==='clear'?'全程通过':'无法确认';
    const answer=`当前${flag?'穿入':gap===0?'相切':'有余量'} · 全程${check.status==='clear'?'可通行':result}`;
    const note=fan?'从首点引出的对角线与四条边都保持真长。虚线连起两扇门的中点，橙圆在当前最窄处。':
      miss?([0,50,100].every(i=>curve[i]>0)?
        '三个刻度处分别取样会漏掉 k = 1.25 时的穿入。曲线显示净空，零线以下表示身体与墙重叠。':
        '身体已大到能在三个刻度之一检测出碰撞。把半径减到 0.03，再比较三个刻度与 k = 1.25 处的净空。'):
      s.preset==='scaled'?'固定盘点后整面墙的位置在图上不动。身体半径按真实长度保持，所以图上大小发生变化。':
      '两端到原点的真距离都是 2。曲率改变时，用新测地线重连的墙与玩家之间的距离会跟着变化。';
    const detail=check.status==='blocked'?['撞墙见证 k',fmt(Math.sqrt(-check.witness.curvature),5)]:
      check.status==='clear'?['全程余量下界',fmt(check.minimumMargin,5)]:['未决时间区间',check.interval.map(z=>fmt(z,3)).join(' – ')];
    return {answer,rows:[['当前净空',fmt(gap,5)],detail,fan?['门的真宽',fmt(g.distance(v[6],v[7]))]:['当前 K',fmt(g.curvature)]],
      legend:[['','测地墙'],['orange','圆形身体'],fan?['blue dash','过门路线']:['soft dash','墙端点径向线']],
      chart:curve?profile(curve,t,gap):'',note,warning:flag||check.status==='inconclusive',
      values:{check,gap,v,curve}};
  }
  function render(mode,s,model='poincare') {
    const g=base.create({curvature:-(s.k*s.k)}), d=drawing(model);
    const frame=({A:walk,C:pointer,D:measurement,E:clearance})[mode](g,s,d);
    if(!frame.svg)frame.svg=d.finish(frame.question||pages[mode].question,frame.answer+'。'+frame.note);
    return frame;
  }
  function activeFields(mode,s) {
    const choices=pages[mode].controls;
    return choices.filter(([key])=>{
      if(mode==='C')return key==='k' || ['order','reach','perimeter','vertical'].includes(key)===(s.preset==='budget');
      if(mode==='D' && s.preset==='tilted')return ['k','length','tilt','angular'].includes(key);
      if(mode==='D' && ['tilt','angular'].includes(key))return false;
      if(mode==='D' && key==='turn') return ['hinge','unknown'].includes(s.preset);
      if(mode==='E' && key==='half') return ['scaled','radial'].includes(s.preset);
      return true;
    });
  }
  function readout(field,s) {
    const [key,label,min,max,step,places,suffix='']=field;
    if(key==='tilt'||key==='angular') return sci(10**-s[key],2);
    return fmt(s[key],places)+suffix;
  }
const caption=(mode,s)=>mode==='A'?'核验浮点转角':mode==='E'?'复核全程净空':
    s.preset==='tilted'?'比较三针与四针区间':s.preset==='budget'?'分解三项上界':'';
  const intervalText=box=>box?'['+box.k.map(v=>fmt(v,6)).join(', ')+']':'已证不相容';
  function inspect(mode,s) {
    const frame=render(mode,s), g=base.create({curvature:-(s.k*s.k)});
    if(mode==='A') {
      const proof=g.proveWalk(s.length,s.turn,{maxSteps:48});
      if(proof.status!=='certified') return {anchor:'literal',text:['这组参数在位数上限内未能判定。']};
      const name={elliptic:'椭圆型',hyperbolic:'双曲型',stationary:'静止'}[proof.kind];
      const nearest=proof.nearest;
      const text=[`保存的转角 α = ${s.turn.toPrecision(17)} 弧度。把 ℓ、α 和 K 的双精度值视为精确实数，轨迹是${name}。${proof.framePeriod===null?'没有有限周期。':'最短周期为 '+proof.framePeriod+'。'}`,
        `前 48 步中第 ${nearest.steps} 步最近，起点距约 ${sci((nearest.distance[0]+nearest.distance[1])/2,5)}。计算使用 ${proof.bits} 位定点区间。`];
      if(s.preset==='star')text.push('图中五角星按整数 2/5 构造，恰好五步闭合。仅保存转角小数会失去严格周期。');
      if(s.preset==='critical')text.push('临界公式指定抛物型。将公式的舍入值当作精确数，往往落在分界线的一侧。');
      return {anchor:'literal',text};
    }
    if(mode==='E'){
      const {plan,path,walls}=deformation(s);
      const proof=plan.provePath(path,walls,s.radius,{bits:160,maxIntervals:96});
      const w=proof.witness;
      const text=[proof.status==='blocked'?
        `已证穿入。t = ${fmt(w.t,6)} 时，距离上界 ${sci(w.distanceUpper,5)} 小于所需净空下界 ${sci(w.requiredLower,5)}。`:
        proof.status==='clear'?'已证全程通过，余量下界约 '+sci(proof.minimumMargin,5)+'。':
        '尚未判定。请缩小待查时间区间或提高位数和细分预算。',
        `${proof.bits} 位定点区间，${proof.evaluations} 次求值。判定针对理想连续几何，未计逐帧位置舍入。`];
      return {anchor:'proof',text,proof};
    }
    if(mode==='D' && s.preset==='tilted'){
      const {noisy,angle,read,sigma}=frame.values;
      const args=[s.length,s.length,PI/2,noisy,[sigma,sigma,sigma]];
      const three=g.tiltedBounds(...args);
      const four=g.tiltedBounds(...args,{probe:{angle,deflection:read,error:sigma}});
      return {anchor:'adaptive',three,four,text:['三针 k 外包约为 '+intervalText(three)+'。',
        '追加第四针后约为 '+intervalText(four)+'。','这里比较正尺度 k。∞ 表示这次包围未给出有限上界，显示端点已舍入。']};
    }
    const {bounds:b}=frame.values;
    return {anchor:'envelope',text:['单看水平总长，上限为 '+fmt(b.perimeterLimit,6)+'。单看半径，上限为 '+fmt(b.diskLimit,6)+'。',
      '按逐边三角形的凹性，上限为 '+fmt(b.chordLimit,6)+'。取三者中的最小值。显示值均为双精度计算的近似。']};
  }

  if (typeof module==='object' && module.exports) {
    module.exports={pages,usePreset,activeFields,render,arc,project,readout,inspect,caption};
    return;
  }

  const $=id=>document.getElementById(id);
  const states=Object.fromEntries(Object.entries(pages).map(([name,page])=>[name,{...page.init}]));
  let mode='A', model='poincare';
  const pressed=(el,value)=>el.setAttribute('aria-pressed',String(value));
  function controls() {
    const s=states[mode], page=pages[mode];
    $('code').textContent=mode+' · '+page.name;
    $('question').textContent=page.question;
    $('paper').href='../handbook/mechanisms.html#topic-'+mode.toLowerCase();
    document.querySelectorAll('[data-mode]').forEach(b=>pressed(b,mode===b.dataset.mode));
    $('choices').innerHTML=page.presets.map(([key,name])=>
      `<button type="button" data-preset="${key}">${name}</button>`).join('')+
      (mode==='C'?'<button type="button" data-reverse>反向行走</button>':'');
    fields();
  }
  function fields() {
    const s=states[mode];
    $('sliders').innerHTML=activeFields(mode,s).map(([key,label,min,max,step])=>`
      <label class="control" for="range-${key}">
        <span class="control-title"><span>${label}</span><output id="read-${key}" for="range-${key}"></output></span>
        <input id="range-${key}" type="range" data-value="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}">
      </label>`).join('');
  }
  function update() {
    const s=states[mode];
    $('inspection').hidden=true;
    $('evidence').hidden=true;
    $('verify').setAttribute('aria-expanded','false');
    $('models').hidden=false;
    $('polar-title').hidden=true;
    document.querySelectorAll('[data-model]').forEach(b=>pressed(b,model===b.dataset.model));
    document.querySelectorAll('[data-preset]').forEach(b=>pressed(b,s.preset===b.dataset.preset));
    document.querySelectorAll('[data-reverse]').forEach(b=>pressed(b,s.reverse));
    const number=pages[mode].presets.findIndex(([key])=>s.preset===key)+1;
    $('serial').textContent=`图 ${mode}.${number}　K = ${fmt(-(s.k*s.k),3)}`;
    $('model-caption').textContent=model==='poincare'?
      '庞加莱盘保角。圆周是理想边界，细环标示固定的 k·r。':
      'Klein 盘把测地线画成直弦。图上的角一般不等于实测角。';
    try {
      const result=render(mode,s,model);
      $('question').textContent=result.question||pages[mode].question;
      $('paper').href='../handbook/mechanisms.html#'+(result.paper||'topic-'+mode.toLowerCase());
      $('models').hidden=!!result.polar;
      $('polar-title').hidden=!result.polar;
      if(result.polar)$('model-caption').textContent='极角表示探针方向，半径为水平投影长度。最外圈为 1。';
      const action=caption(mode,s);
      $('inspection').hidden=!action;
      $('verify').textContent=action;
      $('error').hidden=true;
      $('results').hidden=false;
      $('plot').innerHTML=result.svg;
      $('answer').textContent=result.answer;
      $('results').classList.toggle('warning',!!result.warning);
      $('measurements').innerHTML=result.rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      $('legend').innerHTML=result.legend.map(([k,v])=>`<span class="mark ${k}">${esc(v)}</span>`).join('');
      $('note').textContent=result.note;
      $('chart-wrap').hidden=!result.chart;
      $('chart').innerHTML=result.chart||'';
    } catch(e) {
      $('error').hidden=false;
      $('error').textContent='当前参数超出可表示范围。'+e.message;
      $('results').hidden=true;
      $('chart-wrap').hidden=true;
      $('plot').innerHTML='';
      $('legend').textContent='';
      $('note').textContent='';
    }
    for(const field of activeFields(mode,s)) {
      const key=field[0];
      $('range-'+key).value=String(s[key]);
      $('read-'+key).textContent=readout(field,s);
    }
  }
  $('verify').addEventListener('click',()=>{
    const out=$('evidence');
    if(!out.hidden){
      out.hidden=true;
      $('verify').setAttribute('aria-expanded','false');
      return;
    }
    try {
      const result=inspect(mode,states[mode]);
      out.innerHTML=result.text.map(v=>'<p>'+esc(v)+'</p>').join('')+
        '<a href="../handbook/mechanisms.html#'+result.anchor+'">推导与误差范围 ↗</a>';
    } catch(err) {
      out.textContent='这次复核未完成。'+err.message;
    }
    out.hidden=false;
    $('verify').setAttribute('aria-expanded','true');
  });
  $('choices').addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b) return;
    const s=states[mode];
    if(b.dataset.preset) usePreset(mode,s,b.dataset.preset);
    else s.reverse=!s.reverse;
    fields(); update();
  });
  $('sliders').addEventListener('input',event=>{
    const input=event.target, key=input.dataset.value;
    if(!key) return;
    const s=states[mode];
    s[key]=input.valueAsNumber;
    if(mode==='A' && key==='turn') s.preset='free';
    update();
  });
  document.querySelectorAll('[data-model]').forEach(b=>b.addEventListener('click',()=>{
    model=b.dataset.model; update();
  }));
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{
    mode=b.dataset.mode; controls(); update();
  }));
  const start=window.location.hash.slice(1).toUpperCase();
  if(Object.hasOwn(pages,start)) mode=start;
  controls(); update();
})(typeof module==='object' && module.exports ? require('../geometry.js') : globalThis.FP.geometry);
