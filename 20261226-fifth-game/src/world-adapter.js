// C owns all puzzle transitions, narrative, evidence, conditions and endings.
// This adapter adds physical devices, camera clearance, light and traces. Only the
// replay-validated C ledger is serialized. Meshes are always rebuilt.
(function installWorldAdapter(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const warm='#f0b879', cold='#97d9ca', blue='#90c8d7';
  function create(g,world=global.FP.world) {
    const w=world;
    if (!w?.create || !w?.load || !w?.rooms || !w?.navigation || w.config?.curvature!==-1 ||
      w.version?.split('.')[0]!=='1' || w.saveVersion!==1) throw new Error('FP.world 接口版本不可用');
    const {rooms,config:c,story,survey:m,navigation:nav}=w;
    const chapters=w.levels.map((level,i)=>({id:level.key,title:level.title,summary:level.place,index:i}));
    const cache=new WeakMap();
    const physical=new Map();
    let isolated=null;
    const chapterFor=i=>chapters[i].id;
    function atPose(state,player,cell=state.pose.cell) {
      return {...state,pose:{...state.pose,cell,p:{x:player.p.x,y:player.p.y},yaw:player.yaw}};
    }
    function query(s) {
      if(cache.has(s))return cache.get(s);
      const engine=w.load(s);
      const view=engine.view(),room=engine.scene();
      const data={view,room};
      cache.set(s,data);
      return data;
    }
    function valid(s) {
      try {
        if(!s || s.id!==w.id || s.version!==w.saveVersion || !s.pose || !Object.hasOwn(rooms,s.pose.room) ||
          !Array.isArray(s.actions) || s.actions.length>8192) return false;
        if(s.actions.some(row=>!Array.isArray(row) || row.length>3 ||
          row.some(x=>!(typeof x==='string' && x.length<=120) && !Number.isSafeInteger(x))))return false;
        const {view}=query(s);
        return view.room===s.pose.room && view.pose.cell===s.pose.cell;
      } catch {return false;}
    }
    function matchingPose(state,player) {
      const pose=state?.pose;
      return !!pose && pose.p?.x===player?.p?.x && pose.p?.y===player?.p?.y && pose.yaw===player?.yaw;
    }
    // C replays every action. Preserve a normal playthrough verbatim. On a
    // very long record, fold idempotent runs only after comparing the entire
    // reconstructed C state (including unpublished puzzle fields and wind).
    function normalize(state) {
      if(!Array.isArray(state?.actions)||state.actions.length<2048)return state;
      const shorter=[];
      let hints=0;
      for(const row of state.actions) {
        const last=shorter[shorter.length-1];
        hints=row?.[0]==='h'?hints+1:0;
        if(hints>3||(row?.[0]==='r'&&last?.[0]==='r'))continue;
        // The drawing-room rulers deliberately record measurements even if
        // an opposite click restores the gear. Keep their entire trace.
        if(row?.[0]==='u'&&last?.[0]==='u'&&row[1]===last[1]&&
          !['ruler','comb'].includes(row[1])&&((row[2]==='inc'&&last[2]==='dec')||
          (row[2]==='dec'&&last[2]==='inc')))shorter.pop();
        else shorter.push(row);
      }
      // A walk that returns to the same grid or sheet can still have
      // spoiled a print. Check it independently of knob compression, so a
      // nonempty trip never either vanishes or blocks another reduction.
      let result=state,original;
      function attempt(actions) {
        if(actions.length>=result.actions.length)return;
        try {
          original??=JSON.stringify(w.load(state).snapshot());
          const reduced=w.load({...state,actions});
          if(original===JSON.stringify(reduced.snapshot()))result=reduced.save();
        }catch { /* A candidate may no longer be legal. Retain the last good log. */ }
      }
      attempt(shorter);
      const legs=[];
      for(const row of result.actions) {
        const last=legs.at(-1),prev=legs.at(-2);
        if(row?.[0]==='w'&&last?.[0]==='w'&&last[1]===-row[1])legs.pop();
        else if(row?.[0]==='t'&&last?.[0]==='t'&&prev?.[0]==='t'&&prev[1]===row[1])legs.pop();
        else legs.push(row);
      }
      attempt(legs);
      return result;
    }
    function roomContains(room,p) {
      return room.cells.some(cell=>m.contains(cell.outline,p));
    }
    function contains(s,p) {return roomContains(rooms[s.pose.room],p);}
    function validPose(s,player) {
      const room=rooms[s.pose.room];
      if(!nav.legalPose(room,player.p,s.pose.cell))return false;
      if(room.id!=='r1')return true;
      // A vertex post and both adjacent walls may enclose a tiny island.
      // V-F+ and V-F- are walls. F±-P are completely covered by the two
      // collision offsets when length(F±,P)<body+(body+post radius).
      // Thus a legal center in V,F+,P,F- cannot come from the main hall.
      if(!isolated){
        isolated=[];
        const vertices=c.vertices;
        const entities=scene(s).entities;
        for(const [i,V] of vertices.entries()) {
          const post=entities.find(e=>e.id==='v'+i);
          if(!post)continue;
          const P=post.p;
          const feet=[1,-1].map(d=>g.closest(P,V,vertices[(i+d+vertices.length)%vertices.length]));
          if(feet.every(f=>g.distance(f,P)<2*c.bodyRadius+post.radius-1e-9))
            isolated.push([V,feet[0],P,feet[1]]);
        }
      }
      return !isolated.some(island=>m.contains(island,player.p));
    }
    function passage(s,before,after) {
      const room=rooms[s.pose.room];
      if(room.cells.length===1)return null;
      const old=nav.getCell(room,s.pose.cell);
      if(m.contains(old.outline,after.p))return null;
      const cell=room.cells.find(cell=>m.contains(cell.outline,after.p));
      return cell ? {type:'cell',cell:cell.id} : null;
    }
    function createShell(room) {
      if(physical.has(room.id)) return physical.get(room.id);
      const walls=[],waypoints=[];
      const finishes=['concrete','metal','concrete','tile','panel','concrete','panel','tile'];
      for(const [i,wall] of room.walls.entries()) {
        const doors=room.portals.filter(o=>o.kind==='transfer' && o.wall===wall.id).map(o=>{
          const a=g.distance(wall.a,o.a),b=g.distance(wall.a,o.b);
          return a<b?{...o,start:a,end:b}:{...o,a:o.b,b:o.a,start:b,end:a};
        }).sort((a,b)=>a.start-b.start);
        const base={id:wall.id,a:wall.a,b:wall.b,material:finishes[(i+room.ch)%finishes.length]};
        if(!doors.length) {
          if(i===1||i===Math.floor(room.walls.length*.62))base.label=room.title;
          walls.push(base);
          continue;
        }
        // More than one door may share a supporting geodesic. The entire
        // support remains solid, including each transfer plate.
        let from=wall.a,offset=0;
        const length=g.distance(wall.a,wall.b);
        for(const [n,door] of doors.entries()) {
          if(door.start<offset-1e-8||door.end>length+1e-8||
            Math.abs(door.end+g.distance(door.b,wall.b)-length)>1e-8||
            Math.abs(door.start+g.distance(door.a,wall.b)-length)>1e-8)
            throw new Error('门框区间重叠或离开墙面 · '+room.id+'/'+door.id);
          const obj=nav.getObject(room,door.id);
          if(door.start>offset+1e-9)walls.push({...base,id:n?wall.id+'-part-'+n:wall.id,a:from,b:door.a});
          walls.push({id:'door-'+door.id,a:door.a,b:door.b,label:obj.name,material:'door',portal:door.id});
          offset=door.end;from=door.b;
        }
        if(length>offset+1e-9)walls.push({...base,id:wall.id+'-tail',a:from});
      }
      for(const port of room.portals) {
        if(port.kind!=='aisle')continue;
        waypoints.push(port.foot);
        for(const cell of [port.cell,port.other]) {
          waypoints.push(g.step(port.foot,g.bearing(port.foot,nav.getCell(room,cell).center),.115));
        }
      }
      const shell={walls,waypoints};
      physical.set(room.id,shell);
      return shell;
    }
    const codeNames={slab:'IV',back:'←',next:'→',hatch:'Ⅱ',note:'卷',record:'正',return:'回',
      lamp:'L',front:'01',rear:'02',target:'T',knot:'K',gauge:'尺',
      brake:'验',cup:'杯',hub:'总',rack:'井',beacon:'镜',ruler:'直',comb:'角',joint:'压',film:'图',
      minus:'−',plus:'+',stamp:'印',foil:'廊',counter:'返',desk:'夹',spur:'廊七',drive:'轮'};
    function device(o,i,v) {
      const r=v.instrument.readings;
      let kind='console',radius=.052,top=.267,active=!!o.collected;
      let code=codeNames[o.id] || String(i+1).padStart(2,'0');
      const extra={};
      if(o.kind==='door') {
        kind=o.id==='next'?'exit':'door';radius=.042;top=.254;active=!o.locked;
      } else if(['artifact','inscription','secret'].includes(o.kind)) {
        kind='document';radius=.049;top=.22;
      } else if(o.kind==='seam') {
        // Touch flag next to the route, leaving the Fermi axis walkable.
        kind='beacon';radius=.021;top=.19;active=true;
      } else if(o.kind==='pin') {
        kind='beacon';radius=.034;top=.225;
      } else if(o.kind==='lever'||o.id.startsWith('lever')||['front','rear','knot'].includes(o.id)) {
        kind='switch';radius=.043;top=.233;
      } else if(o.kind==='bin') {
        kind='console';radius=.062;top=.293;
      } else if(o.kind==='aux') {
        kind='item';radius=.039;top=.22;
      }
      if(v.chapter===0) {
        if(['lamp','front','rear','target'].includes(o.id)) {
          const index=['lamp','front','rear','target'].indexOf(o.id);
          extra.axis=index===3?g.wrap(g.bearing(o.p,c.lampP[0])+Math.PI):g.bearing(o.p,c.lampP[3]);
          extra.adjustment=v.mechanism[o.id]??0;
          extra.opticalPoint=r.pins[index];
          radius=index===0||index===3?.062:.064;
          top=.255;
        }
        if(o.id==='lamp') {kind='lamp';active=true;}
        if(o.id==='target') active=r.ok;
        if(o.id==='front'||o.id==='rear'){
          active=v.mechanism[o.id]===0;
          const reading=v.instrument.lines[o.id==='front'?0:1];
          extra.info='游标第 '+(extra.adjustment+5)+' 齿 / 9　'+reading+'　'+v.instrument.lines[2];
        }
      } else if(v.chapter===1&&o.id==='gauge') {
        extra.adjustment=v.mechanism.gauge;extra.detents=c.gauges.length;
      } else if(v.chapter===1&&/^v\d$/.test(o.id)) {
        const j=Number(o.id[1]);
        code=c.corners[j];active=(v.mechanism.star?v.mechanism.diagonal:v.mechanism.path).includes(j);
      } else if(v.chapter===2&&/^pin\d$/.test(o.id)) {
        const j=Number(o.id[3]);code=['中','东','北','西','南'][j];active=v.mechanism.leg.includes(j);
      } else if(v.chapter===3&&o.id.startsWith('lever')){
        const j=Number(o.id[5]);code=['甲','乙','护'][j];
        // Fixed service faces for the three track approaches. They stay in
        // the room frame, independent of the observer and of the dial value.
        extra.yaw=g.wrap(Math.PI+[0,-Math.PI/4,Math.PI/12][j]);
        extra.adjustment=v.mechanism.hand[j];extra.detents=12;
        const k=extra.adjustment;
        extra.info='当前齿位 '+(k+1)+' / 12　端印 '+c.glyphs[k]+' · '+c.glyphs[k+12];
      } else if(v.chapter===3&&o.id==='cup'&&v.done) {
        extra.adjustment=v.mechanism.cup;extra.detents=12;
      } else if(v.chapter===4) {
        if(o.kind==='lever'){code=c.names[Number(o.id[1])];active=v.mechanism.levers[Number(o.id[1])];}
        if(o.kind==='bin'){code='七';active=r.flags[Number(o.id[1])];}
        if(v.annex&&o.kind==='drive'){
          code=o.name;radius=.058;top=.271;
          extra.drive=r.drive[o.id];
          extra.info='以图纸为准　'+(o.id==='C'?'机心':/^[AB]/.test(o.id)?'近路':'轮轴')+
            (extra.drive===1?'顺转':'逆转')+(/^[AB]/.test(o.id)?'　可对照两路轮向':'');
          extra.adjustment=extra.drive===1?1:0;extra.detents=2;
          active=/^[AB]/.test(o.id)?v.mechanism.samples[Number(o.id[1])]:
            o.id==='C'?r.ok:rooms[v.room].annex.links.some((pair,j)=>pair.includes(o.id)&&v.mechanism.sleeves.includes(j));
        }
      } else if(v.chapter===5&&o.id.startsWith('ring')) {
        const j=Number(o.id[4]);code=['内','中','外'][j];active=r.rings[j].ok;
      } else if(v.chapter===5&&o.id==='beacon'&&v.done){
        extra.adjustment=v.mechanism.beacon;extra.detents=c.beaconStops[0].length;
      } else if(v.chapter===6&&['ruler','comb'].includes(o.id)){
        const ruler=o.id==='ruler';
        extra.adjustment=ruler?v.mechanism.hinge:v.mechanism.stud;
        extra.detents=(ruler?c.drawing.hinges:c.drawing.studs).length;
      } else if(v.chapter===7){
        if(o.id==='stamp')active=v.mechanism.stamp!==null;
        if(o.id==='foil')active=v.mechanism.checked;
        if(o.id==='desk')active=r.ok;
      }
      const p=o.kind==='seam' ? m.fermi(m.readFermi(o.p).s,.063) : o.p;
      const awaiting=o.kind==='aux'&&!v.done&&!o.verbs.length;
      return {id:o.id,kind,code,label:o.name,p,radius,top,bottom:0,active,solid:true,interactive:true,awaiting,
        info:o.locked?'门闩扣着。检查旁边的通行记录。':awaiting?'完成本间验收后可用':
          o.verbs.map(a=>a.label).join('  ·  ') || '本轮只供查看',
        reach:o.kind==='seam' ? o.reach-.063 : o.reach,cell:o.cell,locked:o.locked,...extra,
        color:o.locked?'#b67e53':active?'#9cdbbd':kind==='document'?'#e5c791':'#d1a168'};
    }
    function marksFor(room,v) {
      const marks=room.marks.map(mark=>({...mark}));
      if(v.annex)for(const m of marks)if(m.style==='belt') {
        // C's link is an index. D's link is the physical tick pitch.
        m.belt=m.link;delete m.link;
        if(v.mechanism.sleeves.includes(m.belt)){m.style='chain';m.link=.072;}
        else m.style='wire';
      }
      if(room.kind!=='main')return marks;
      const r=v.instrument.readings, p=v.mechanism;
      function line(a,b,style='wire') {
        if(a&&b&&g.distance(a,b)>1e-6)marks.push({type:'geodesic',a,b,style});
      }
      if(v.chapter===0)line(r.pins[0],r.blocked&&r.rearHit?r.rearHit:r.hit);
      if(v.chapter===1) {
        const series=p.star?p.diagonal:p.path;
        for(let i=1;i<series.length;i++)line(c.vertices[series[i-1]],c.vertices[series[i]]);
      }
      if(v.chapter===3) for(const arm of r.arms)line(m.radial(arm.angle,1.54),m.radial(arm.angle+Math.PI,1.54));
      if(v.chapter===5) for(const mark of marks) if(mark.style==='chain')mark.link=c.link;
      if(v.chapter===6) {line(r.h,r.s);line(r.s,c.drawing.q);}
      return marks;
    }
    function lightPlan(room,entities,v) {
      const lights=[];
      const add=(p,color,intensity,radius,z=.428,shadow=false,fixture=true)=>
        lights.push({p,color,intensity,radius,z,shadow,fixture});
      const amber=room.ch%2?warm:'#eab57e',fluor='#b4ded8',rust='#d78452';
      const rig=(id,color,power,radius=.86,shadow=false,z=.415,fixture=true)=>{
        const target=entities.find(e=>e.id===id);
        if(target)add(target.p,color,power,radius,z,shadow,fixture);
      };
      // A practical task light aims from the overhead fixture at a workbench.
      // It is independent of the surveyed ray painted on the ground in r0.
      function spot(p,id,color,intensity,radius,z,angle) {
        const target=entities.find(e=>e.id===id);
        if(!target)return;
        const q=target.p;
        const yaw=g.bearing(p,q),pitch=Math.atan2(target.top*.75-z,g.distance(p,q));
        lights.push({p,color,intensity,radius,z,shadow:true,fixture:true,scatter:1.6,haze:.22,
          spot:{yaw,pitch,angle,inner:angle*.53}});
      }
      if(room.kind==='vault'){
        rig('record','#f2c582',.9,.93,true,.402);
        rig('return','#7fabb7',.31,.78,false,.432);
        if(room.id==='a4')rig('drive',fluor,.55,.7,false,.451);
      } else if(v.annex){
        for(const cell of room.cells) {
          const core=cell.id==='C',spoke=cell.id.startsWith('S');
          add(cell.center,core?warm:spoke?'#b0d4ce':cell.id[0]==='A'?'#ddae84':'#97bbd0',
            core?1.16:spoke?.94:.71,core?1.23:1.01,.454,core);
        }
      } else if(room.kind==='spur'){
        rig('foil','#cce4c7',.74,.84,true);
        rig('return',rust,.52,.86,true);
      } else if(room.id==='r4') {
        // The five outward stacks intentionally repeat the same equipment and
        // color. A unique lamp would give away the archive's navigation test.
        for(const cell of room.cells){
          const central=cell.id==='hub',stack=cell.id[0]==='b';
          add(cell.center,central?warm:stack?'#92bcc3':'#c0d3af',central?1.05:stack?.61:.73,
            central?1.34:1.04,.46,central);
        }
      } else if(room.quotient) {
        add(m.fermi(-.53,.13),cold,.76,1,.42);
        add(m.fermi(.46,0),amber,.95,.93,.43,true);
        add(m.fermi(.15,.42),blue,.46,.8,.32);
      } else {
        const center=room.cells[0].center;
        switch(room.ch){
          case 0:
            add(center,'#edca92',.82,1.24,.448,true);
            spot(c.lampP[0],'front',fluor,1.14,1.18,.416,.42);
            rig('target',warm,.76,.93,true,.43);
            rig('note','#84aebd',.48,.94);
            rig('slab','#a4c6b7',.42,.91);
            break;
          case 1:
            rig('gauge',amber,.98,1.28,true);
            for(let i=0;i<5;i++)rig('v'+i,i%2?fluor:warm,.45,.77,i===1||i===3,.391);
            break;
          case 2:
            rig('pin0','#d9e4ba',.89,1.35,true,.455);
            for(let i=1;i<=4;i++)rig('pin'+i,i===3?warm:'#8ac8d3',.65,1.12,i===1||i===3);
            rig('note',rust,.39,.87);
            break;
          case 3:
            rig('lever0',rust,.83,1.12,true);
            rig('lever1',amber,.94,1.32,true,.46);
            rig('lever2',cold,.68,1.07);
            rig('brake',blue,.72,1.17,true);
            rig('cup',warm,.46,.93);
            break;
          case 5:
            rig('rack',warm,1.09,1.31,true,.46);
            for(let i=0;i<3;i++)rig('ring'+i,[fluor,blue,amber][i],.88,1.28,i!==1,.445);
            rig('beacon',cold,.77,1.04);
            rig('note',rust,.55,.86);
            break;
          case 6:
            rig('ruler','#a1c6ec',1.01,1.27,true);
            rig('comb',fluor,.68,1.16);
            spot(center,'joint','#d3e3d5',1.27,1.26,.45,.36);
            rig('joint',warm,.84,1.04,true);
            rig('film',blue,.69,1.05);
            break;
          default:add(center,amber,.92,1.25,.45,true);
        }
        if(room.ch>1)add(room.spawn.p,fluor,.38,.87,.424);
        rig('next',v.done?'#a1deae':amber,v.done?.9:.43,.9,false,.425);
        rig('hatch',v.opened?warm:rust,v.opened?.84:.24,.71,false,.36);
      }
      return lights;
    }
    function scene(state) {
      const data=query(state);
      if(data.scene)return data.scene;
      const {room,view:v}=data;
      const {walls,waypoints}=createShell(room);
      const entities=v.objects.map((o,i)=>device(o,i,v));
      const assembled={id:room.id,title:room.title,revision:1,floor:0,ceiling:room.ceiling,
        walkSpeed:.46,runSpeed:.79,reach:c.reach,traceStep:.019,
        walls,entities,lights:lightPlan(room,entities,v),marks:marksFor(room,v),waypoints};
      if(room.quotient) {assembled.quotient=room.quotient;assembled.far=3.8;}
      else if(room.cells.length===1)assembled.boundary=room.cells[0].outline;
      data.scene=game.Charts.cover(assembled);
      return data.scene;
    }
    function spawn(state) {
      const {room}=query(state);
      const {p,yaw,cell}=state.pose;
      const layout=scene(state);
      const center=nav.getCell(room,cell).center;
      const okay=pt=>m.contains(nav.getCell(room,cell).outline,pt)&&g.canStand(pt,layout,c.bodyRadius,c.eye+.1);
      let origin={...p};
      // C's walkable reference marks include the exact center of a return object.
      // D adds solid machinery and therefore places the eye on its safe approach side.
      if(!okay(origin)) {
        const dir=g.distance(origin,center)>1e-6?g.bearing(origin,center):yaw;
        let found=false;
        for(const d of [.106,.143,.188,.26,.35]) {
          for(const a of [0,.7,-.7,1.5,-1.5,2.2,-2.2,Math.PI]) {
            const next=g.step(p,dir+a,d);
            if(okay(next)){origin=next;found=true;break;}
          }
          if(found)break;
        }
        if(!found)throw new Error('回程设备附近没有足够净空');
      }
      const initial = room.id==='r0'&&(!state.actions.length||
        (state.actions.at(-1)?.[0]==='r'&&!query(state).view.done));
      const heading=initial?g.bearing(origin,c.lampP[1]):g.wrap(yaw);
      return {p:origin,yaw:heading,pitch:-.035,radius:c.bodyRadius,eye:c.eye};
    }
    function describe(state) {
      const data=query(state);
      if(data.description)return data.description;
      const {view:v,room}=data;
      const marks=v.objects.map(o=>({id:o.id,label:o.name+(o.kind==='seam'?' · 轴线':''),p:o.p,
        range:room.id==='r4'&&room.cells.some(cell=>cell.id===o.id)?.51:.39,known:o.collected||o.id==='back'}));
      const inventory=v.inventory.map(item=>({id:item.kind+'-'+item.ch,label:item.title,text:item.text,document:true}));
      if(v.anglePaper)inventory.push({id:'angle-paper',label:'第五行 · 旧拓本',...v.anglePaper,document:true});
      if(v.addendum)inventory.push({id:'addendum',label:v.addendum.title,text:v.addendum.text,document:true});
      if(v.printSlip)inventory.push({id:'relay-slip',label:v.printSlip.title,text:v.printSlip.text,document:true});
      if(v.needleStub)inventory.push({id:'needle-stub',label:'站针与复验针 · 历次印迹',text:v.needleStub,document:true,
        verified:!!v.flags.opened[2]});
      if(v.chapter===5 && v.instrument.readings.held>=0) {
        const n=v.instrument.readings.held;
        inventory.unshift({id:'chain-'+n,label:c.spoolNames[n]+'卷',text:'两手正抱着这卷链。到量轮上挂，或放回井心架。',held:true});
      }
      if(v.chapter===2&&v.mechanism.leg.length)inventory.unshift({id:'needle',label:'游针',text:'沿轨走向下一只底托。',held:true});
      if(v.room==='r4'&&!v.opened&&v.mechanism.trip?.length)
        inventory.unshift({id:'rubbing',label:'角拓纸',text:'走过的格子会留下角印。离开档案库后须回总台重领。',held:true});
      const chapter=story.chapters[v.chapter];
      const inVault=room.kind==='vault';
      data.description={chapterId:chapterFor(v.chapter),objective:v.task,inventory,marks,
        evidence:(v.evidence||[]).map(({chapter,title,observed,limit,reason})=>({chapter,title,observed,limit,reason})),
        task:room.kind==='main'||v.annex?v.job:room.title,
        observe:inVault?[v.extra,'取阅后原件会装入随身夹，回程门始终可以使用。'].filter(Boolean).join('\n'):v.observe,
        extra:room.kind==='main'?v.extra:null,hints:inVault?[]:v.hints,readings:inVault?[]:v.instrument.lines,
        arrival:room.kind==='main'?chapter.arrival:v.task};
      if(spurNote(v)) {
        data.description.arrival=data.description.objective=spurNote(v);
        data.description.observe=v.done?'三枚印已并联归档。':'本次核实仍然有效。重新取印后需要再来。';
        data.description.hints=[];
      }
      if(room.id==='a4'&&v.extra)data.description.objective=v.task+' '+v.extra;
      return data.description;
    }
    function spurNote(v) {
      if(v.roomKind!=='spur'||!v.mechanism.checked)return '';
      return '廊七已核实。'+(v.done?'交接环已验收。可从回程门「回交接环」返回。':
        '从回程门「回交接环」返回，到「交接桌 · 双夹」比对三枚印。');
    }
    // Use only the active ledger. A profile may have later chapters from
    // another playthrough, which must not leak text into the current one.
    function journal(state) {
      const {flags,printSlip}=query(state).view;
      const pages=[{id:'letter',title:'卷首 · 秦苹的来信',text:story.opening}];
      for(const {index:i,id,title,summary} of chapters) {
        if(!flags.visited[i])continue;
        const ch=story.chapters[i];
        const lines=['到场　'+ch.arrival];
        if(flags.clear[i])lines.push('验收　'+ch.cleared);
        if(flags.clear[i]&&(flags.visited[i+1]||i===chapters.length-1))
          lines.push((i===chapters.length-1?'交接　':'转场　')+ch.transition);
        pages.push({id,title:String(i+1).padStart(2,'0')+'　'+title,text:lines.join('\n\n'),summary});
        if(i===4&&story.relay&&state.actions.some(a=>a[0]==='u'&&a[1]==='drive'&&a[2]==='enter')){
          pages.push({id:'relay',title:'05 附　传印间',summary:printSlip?'四角已印 · '+printSlip.title:'南轮旁的门可以原路退出。',
            text:story.relay.arrival+(printSlip?'\n\n'+printSlip.title+'\n'+printSlip.text:'')});
        }
      }
      return pages;
    }
    function ending(state) {
      const e=query(state).view.ending;
      return e ? {type:'ending',id:e.id,title:e.label,text:e.text} : null;
    }
    function receipt(id) {
      const e=story.endings.find(e=>e.id===id);
      return e ? {id:e.id,title:e.label,text:e.text} : null;
    }
    function inspect(s,pins) {
      if(!w.field?.inspect || !pins?.length)return null;
      return w.field.inspect(rooms[s.pose.room],pins.map(pin=>pin.p));
    }
    function start(chapterId='r0') {
      if(chapterId!=='r0') throw new Error('章节需要首次到访的记录');
      return w.create().save();
    }
    // Replay a prefix ending immediately after each first transfer. A mid-
    // chapter import must not turn its edited machines into the chapter start.
    function entrances(s) {
      if(!valid(s))throw new Error('不能从损坏的记录重建章节');
      const first=new Map();
      let room=rooms[chapters[0].id];
      first.set(room.id,start());
      for(const [i,row] of s.actions.entries()) {
        if(row[0]!=='u'||row[2]!=='enter')continue;
        const portal=room.portals.find(p=>p.kind==='transfer'&&p.id===row[1]);
        if(!portal)throw new Error('无法重建转场记录');
        room=rooms[portal.to];
        if(room.kind!=='main'||first.has(room.id))continue;
        const pose={};
        nav.enter(pose,room.id,portal.returnId);
        first.set(room.id,{id:s.id,version:s.version,actions:s.actions.slice(0,i+1),pose});
      }
      return first;
    }
    function restart(s) {
      const engine=w.load(s);
      engine.reset();
      const state=normalize(engine.save()),room=rooms[state.pose.room];
      if(state.actions.length>8192)throw new Error('记录卷已满。请从章节选择重走本章。');
      const spawnCell=room.cells.find(cell=>m.contains(cell.outline,room.spawn.p));
      return spawnCell?.id===state.pose.cell ? atPose(state,room.spawn) : state;
    }
    function panel(v,o,text='') {
      if(o.id==='desk'&&v.pending) {
        text=[v.pending.label,v.pending.cost,story.disposition,
          '再次确认才会落闸。选「暂缓」可更换方案，离开本室会取消待确认的方案。'].filter(Boolean).join('\n');
      } else if(o.id==='desk'&&v.done&&!text)text=v.task;
      else if(v.annex&&!text)text=v.observe;
      else if(o.id==='foil'&&spurNote(v)&&!text)text=spurNote(v);
      return {type:'panel',id:o.id,title:o.name,
        text,view:v,choices:o.verbs.map(a=>({id:a.verb,label:a.label}))};
    }
    function act(s,cmd,player,rebase) {
      const result=dispatch(s,cmd,player,rebase);
      result.state=normalize(result.state);
      if(result.state.actions.length>8192) {
        return {state:null,refused:true,effects:[{type:'message',text:'记录卷已满。请先导出存档，再从章节选择重走本章。'}]};
      }
      return result;
    }
    function dispatch(s,cmd,player,rebase) {
      const effects=[];
      const res={state:s,effects};
      const say=text=>effects.push({type:'message',text});
      const sound=id=>effects.push({type:'sound',id});
      if(cmd.type==='seam'||cmd.type==='cell') {
        if(!rebase) throw new Error('缺少连续移动结果');
        const room=rooms[s.pose.room];
        if(cmd.type==='seam') {
          if(!room.quotient || ![1,-1].includes(cmd.winding))throw new Error('非法配对边');
          s.actions.push(['w',cmd.winding]);
          res.state=atPose(s,rebase);
          const v=query(res.state).view;
          sound('echo');
          const reading=v.instrument.lines.find(line=>line.includes('净过缝'));
          say((cmd.winding>0?'越过前口':'越过后口')+'  ·  '+(reading||'全程净过缝 · '+v.pose.wind));
        } else {
          if(!nav.adj(room,s.pose.cell,cmd.cell))throw new Error('档案格不相邻');
          s.actions.push(['t',cmd.cell]);
          res.state=atPose(s,rebase,cmd.cell);
          const label=cmd.cell==='hub'?'总台':nav.getObject(room,cmd.cell)?.name;
          if(label)say(label);
          res.undoable=query(res.state).view.mechanism.trip?.length>0;
        }
        return res;
      }
      const engine=w.load(atPose(s,player));
      const v=engine.view();
      if(cmd.type==='hint') {
        if(v.room==='r0'&&v.opened&&v.flags.taken[0]){
          effects.push({type:'notice',title:'工单复核',text:'本间已验收，夹层原件已取。可前往下一站。'});
          return res;
        }
        if(rooms[v.room].kind==='vault'||spurNote(v)){
          effects.push({type:'notice',title:rooms[v.room].title,text:spurNote(v)||[v.task,v.room==='a4'?v.extra:null].filter(Boolean).join('\n')});
          return res;
        }
        const result=engine.hint();
        if(result.code==='hint')res.state=engine.save();
        effects.push({type:'notice',title:v.annex?'传印间 · 试车提示':v.done?'夹层线索':'工单提示',text:result.text});
        res.undoable=false;
        return res;
      }
      if(!['interact','choose'].includes(cmd.type))return res;
      const o=v.objects.find(x=>x.id===cmd.id);
      if(!o?.near) {say('请站到这台设备前，同一间内距离不超过 '+c.reach);return res;}
      if(o.kind==='seam') {
        effects.push({type:'traverse',sign:o.id==='plus'?1:-1});
        return res;
      }
      const quick=['artifact','secret','inscription','door'].includes(o.kind)&&o.verbs.length===1;
      if(cmd.type==='interact'&&!quick) {
        if(o.verbs.length)effects.push(panel(v,o));
        else effects.push({type:'notice',title:o.name,text:(o.kind==='aux'&&!v.done?
          '完成本间验收后可用。\n\n':'')+(spurNote(v)||(v.done?v.extra:v.task)||v.task)});
        return res;
      }
      const verb=cmd.type==='choose'?cmd.choice:o.verbs[0]?.verb;
      if(!o.verbs.some(a=>a.verb===verb)) {say('这项操作已不可用');return res;}
      const r=engine.use(o.id,verb);
      const after=engine.view();
      const saved=engine.save();
      if(saved.actions.length!==s.actions.length)res.state=saved;
      if(r.code==='enter') {
        const arrive=spawn(saved);
        res.state=atPose(saved,arrive);
        const transfer=[r.text];
        if(after.chapter!==v.chapter) {
          if(v.chapter===2&&v.mechanism.leg?.length)transfer.push('游针留在原轨，回来可接着走。');
          if(v.room==='r4'&&!v.opened&&v.mechanism.trip?.length)
            transfer.push('角拓纸离场失效，回来须向总台重领。');
          if(v.chapter===5&&v.instrument.readings.held>=0)transfer.push('链卷暂留在量周廊，回来继续安装。');
          if(after.chapter===2&&after.mechanism.leg?.length)transfer.push('已接回游针，按原来的次序继续走。');
          if(after.chapter===5&&after.instrument.readings.held>=0)transfer.push('已抱起上次留下的链卷，仍可挂上量轮。');
        }
        effects.push({type:'travel',id:saved.pose.room,spawn:arrive,text:transfer.join('\n\n')});
        sound('door');
      } else if(r.code==='ending') {
        sound('seal');effects.push(ending(saved));
      } else if(v.annex&&after.printSlip&&['printed','reread'].includes(r.code)){
        sound(r.code==='printed'?'success':'paper');
        effects.push({type:'document',id:'relay-slip',title:after.printSlip.title,text:after.printSlip.text});
      } else if(verb==='attach'&&o.id==='desk'&&after.addendum) {
        sound('paper');
        effects.push({type:'document',id:'addendum',title:after.addendum.title,text:after.addendum.text});
      } else if(verb==='fold'&&after.anglePaper) {
        sound('paper');
        effects.push({type:'document',id:'angle-paper',title:'第五行 · 旧拓本',...after.anglePaper});
      } else if(['artifact','reread','inscription','evidence'].includes(r.code)) {
        const source=o.kind==='secret'?story.chapters[v.chapter].secret:
          o.kind==='artifact'?story.chapters[v.chapter].artifact:{title:'门额 · 四行石刻',text:r.text};
        sound('paper');
        effects.push({type:'document',id:o.kind+'-'+v.chapter,...source});
        if(o.kind==='secret')effects.push({type:'achievement',id:'secret'});
      } else if(r.code==='clear'||r.code==='secret') {
        sound('success');
        if(after.chapter===2&&after.needleStub)
          effects.push({type:'document',id:'needle-stub',title:'站针与复验针 · 历次印迹',text:after.needleStub,
            verified:!!after.flags.opened[2]});
        effects.push({type:'notice',title:r.code==='clear'?'验收通过 · '+after.job:'夹层门开启',text:r.text+'\n\n'+after.task});
      } else if(o.kind==='door') {
        sound('fail');effects.push({type:'notice',title:o.name,text:r.text});
      } else {
        const focus=after.objects.find(e=>e.id===o.id);
        sound(r.ok?'turn':'fail');
        // C's missing[] indexes are zero based. Always use the same chapter
        // numbering as the chapter menu and identify the actual room.
        const message=r.code==='missing'&&after.missing?.length?
          '申请留点尚缺以下原件。\n'+after.missing.map(i=>String(i+1).padStart(2,'0')+'　'+chapters[i].summary+
            '　「'+story.chapters[i].secret.title+'」').join('\n')+'\n可从回程门补取。'+story.disposition:r.text;
        if(focus?.verbs.length) effects.push(panel(after,focus,message));
        else say(message);
      }
      return res;
    }
    // An ending can be reopened on the last unsealed copy without forging a new action.
    function beforeEnding(s) {
      const engine=w.load(s).beforeEnding();
      return engine.save();
    }
    return Object.freeze({id:'field',version:'1.0.0',title:story.caseTitle,source:'FP.world',
      opening:story.opening,chapters,start,valid,scene,spawn,describe,ending,act,restart,atPose,
      contains,validPose,matchingPose,normalize,passage,beforeEnding,receipt,entrances,inspect,journal,read:s=>query(s).view});
  }
  game.WorldAdapter=Object.freeze({create});
})(globalThis);
