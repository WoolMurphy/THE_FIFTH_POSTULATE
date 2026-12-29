'use strict';
(() => {
  // A test driver for the renderer. All interaction is local to this page.
  const $=id=>document.getElementById(id);
  const canvas=$('view'), panel=$('drawer'), stage=$('stage');
  const R=globalThis.FP?.renderer, M=R?.math;
  const params=new URLSearchParams(location.search);
  const pi=Math.PI,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const pad=n=>String(n).padStart(2,'0');
  let mobile=params.has('touch')?params.get('touch')==='1':matchMedia('(pointer:coarse)').matches;
  stage.classList.toggle('touchable',mobile);
  const sceneIds=['atrium','laboratory','library','optics','well','pentagon','parallel'];
  const labels=['测量中庭','测角实验室','无穷书库','测地光轨','悬垂井','正交五边形','平行角测站'];
  const captions=['THE SURVEY ATRIUM','GONIOMETRY LAB','THE UNBOUNDED ARCHIVE',
    'GEODESIC DEVIATION','THE PLUMB SHAFT','RIGHT-ANGLED PENTAGON','LIMITING PARALLELS'];
  const descriptions=[
    '测角环悬在门前。向侧面移动，观察黄铜圆环、门楣与背后红色标线的相对位移。',
    '对准测角盘按 E 调整指针。黑板和图纸记录了初始曲率 −1 的实验，右侧闸门通向复核廊。',
    '每道门通向另一个正六边形。按 E 核对当前视线穿过的门数。离开入口后按 M，跟随每间书库中心的铜色线段，穿过它指向的门即可逐间返回。',
    '',
    '五根悬索共用铅垂方向。按 M 切到共形圆盘，核对悬台的五个直角。',
    '按 E 让测针沿五边移动。青针守住初始方向，黄针显示沿径向带回中央的读数。可暂停、续行或在一圈后原路返回。按 M 核对路径，G 控制闸门。',
    '青线标出两个极限方向。琥珀光束从固定仪器发出，量程为 4。按 E 换挡，观察光点沿长墙远去。按 M 可查看两端延伸到盘边的整条墙。'
  ];
  const views=['lit','wireframe','normal','depth','uv','shadow','scatter'];
  const buttons=[],held=new Set();
  let renderer,study,cam,door,doorGoal=0,angle=0,mode='lit',surveyMix=0;
  let index=Math.max(0,sceneIds.indexOf(params.get('scene')));
  let K=[-.25,-.5,-1,-1.5,-2.25].includes(Number(params.get('K')))?Number(params.get('K')):-1;
  let quality=['low','medium','high'].includes(params.get('quality'))?params.get('quality'):(mobile?'medium':'high');
  let flashlight=false,drawTime=0,statsTime=0,hoverTime=0,frames=0,prevNow=0,noticeEnd=0;
  let dirty=true,animated=true,stopped=false,hover=null,pointer=null,blend=null,frameId=0,pendingK=null;
  const touch={x:0,y:0};
  let hoverDirty=true,loop=null,manualLens=false,aimStep=0;
  const mark=()=>{dirty=true;hoverDirty=true;};
  const isModel=()=>['poincare','klein','model'].includes(mode);
  function error(err) {
    stopped=true;
    $('failure').hidden=false;
    $('failure').textContent='观测中断\n请使用支持 WebGL2 的浏览器，并启用硬件加速。\n\n'+String(err?.message ?? err);
    console.error(err);
  }
  function toast(message,ms=1700) {
    $('notice').textContent=message;
    $('notice').classList.toggle('show',!!message);
    noticeEnd=performance.now()+ms;
  }
  function selectMode(value,instant=false) {
    const from=surveyMix;
    const to=value==='klein'?1:value==='poincare'?0:Number($('mix').value)/100;
    const nextModel=['poincare','klein','model'].includes(value);
    if (!instant && isModel() && nextModel && value!=='model' && from!==to) {
      blend={start:performance.now(),from,to};
    } else {
      blend=null;surveyMix=to;
    }
    mode=value;$('mode').value=value;
    $('mixRow').hidden=value!=='model';
    stage.classList.toggle('map',isModel());
    renderer.setOptions({mode:value,modelMix:surveyMix});
    hover=null;$('scope').classList.remove('live');toast('',0);
    if (value==='scatter' && !renderer.options.volumeSamples)
      toast('请在观测仪中调高散射采样次数');
    mark();
  }
  function fitStudy() {
    if (!study || manualLens) return;
    const minimum=study.transport ? .833 : (study.readings || study.instrument ? 1.026 : 0);
    const widen=Math.max(1,minimum*canvas.height/canvas.width);
    cam.fov=Math.min(132*pi/180,2*Math.atan(widen*Math.tan(study.camera.fov/2)));
  }
  function size() {
    const pixelRatio=Math.min(2,devicePixelRatio || 1);
    renderer.resize(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight),pixelRatio);
    if (study) {fitStudy();sync();}
    mark();
  }
  function change(patch) { renderer.setOptions(patch);mark(); }
  function record(name,key,value,rows,note) {
    $('sheetName').textContent=name;
    $('keyLabel').textContent=key;$('valueLabel').textContent=value;
    const body=$('samples');body.replaceChildren();
    for (const [u,v] of rows) {
      const row=body.insertRow();row.insertCell().textContent=u;row.insertCell().textContent=v;
    }
    $('verdict').textContent=note;
    $('sheet').hidden=false;
  }
  function archiveReadings() {
    const chart=study.chart;
    const gate=chart.returnGate;
    const k=Math.sqrt(-K),r=Math.acosh(Math.sqrt(3))/k;
    record('书库测绘','项目','读数',[
      ['单元','{6,6}'],['相邻中心距',(2*r).toFixed(3)],
      ['累计穿门',String(chart.steps)],['与入口中心距',chart.centerDistance.toFixed(3)],
      ['所在位置',gate?'书库内部':'入口单元']
    ],gate?'沿铜线所指的门返回':'入口处有一盏独立吊灯');
  }
  function readInstrument(progress) {
    loop.progress=progress;
    const {turn}=study.transport.apply(renderer,progress);
    const value=(turn<-.00005?'−':'')+(Math.abs(turn)/pi).toFixed(3)+'π';
    $('progress').textContent=progress.toFixed(2)+' / 5';
    $('rotation').textContent=value;
    $('runLabel').textContent=loop.running?'暂停测针':progress===0?'沿边测量':progress===5?'原路返回':'继续测量';
    $('verdict').textContent=loop.note+'  ·  回转 '+value;
    mark();
  }
  function toggleInstrument() {
    if (loop.progress===5) loop.sign=-1;
    if (loop.progress===0) loop.sign=1;
    loop.running=!loop.running;
    readInstrument(loop.progress);
  }
  function aim(n,manual=null) {
    const meter=study.instrument;
    aimStep=n%meter.stops.length;
    const shot=meter.shot(manual ?? meter.stops[aimStep]);
    const {alpha,state,hit,probe}=shot;
    study.scene=shot.scene;
    renderer.setScene(study.scene);
    const d=probe.signedDistance;
    const r=alpha/meter.Pi,distance=d!=null?d.toFixed(4):'—';
    const gap=probe.relation==='ultraparallel'?probe.clearance.toFixed(5):'0';
    const detail=hit?'量程内命中 '+distance:d!=null?'真交点光程 '+distance:
      probe.relation==='limiting'?'只共享理想端点':'公垂距 '+gap;
    $('progress').textContent=manual==null?pad(aimStep+1)+' / '+pad(meter.stops.length):'手动';
    $('rotation').textContent=state;
    $('runLabel').textContent='切换方向';
    $('aim').value=String(Math.round(r*1000));
    $('aim').previousElementSibling.value=r.toFixed(6);
    $('rangeReport').textContent='Π = '+meter.Pi.toFixed(6)+' rad   ·   右偏 '+alpha.toFixed(6)+' rad。'+detail+'。';
    record('平行角测站','观测量','读数',[['垂距 d','1.050'],['平行角 Π',meter.Pi.toFixed(6)],
      ['右偏角',alpha.toFixed(6)],['交点光程',distance],['最短间距',gap]],state+'  ·  量程 4');
    mark();
  }
  function loadScene(n,keepView=false) {
    index=(n+sceneIds.length)%sceneIds.length;
    study=FPScenes[sceneIds[index]](K);
    cam={...study.camera,position:[...study.camera.position]};
    manualLens=false;fitStudy();
    door=study.scene.doors?.find(d=>d.id==='gate');
    doorGoal=door?.open ?? 0;
    angle=study.scene.walls?.find(w=>w.id==='dial')?.value ?? 0;
    renderer.setScene(study.scene);
    const options={quality,flashlight,reflectionZ:null,grain:.008,vignette:.26,bloom:R.presets[quality].bloom,
      ...study.options};
    if (quality==='low') {options.bloom=0;options.aperture=0;}
    change(options);
    if (!keepView) selectMode('lit',true);
    $('bayNumber').textContent='NO. '+pad(index+1);
    $('index').textContent=pad(index+1);
    $('name').textContent=study.name;
    $('subtitle').textContent=captions[index];
    $('curvature').textContent='K −'+(-K).toFixed(2);
    $('description').textContent=descriptions[index];
    $('sheet').hidden=true;
    loop=null;
    $('transport').hidden=!study.transport && !study.instrument;
    $('labTitle').textContent=study.instrument?'平行角':'平行移动';
    $('aimRow').hidden=$('rangeReport').hidden=!study.instrument;
    stage.classList.toggle('surveying',!!study.transport || !!study.instrument);
    $('far').max=study.chart?Math.min(200,5*Math.floor(24/Math.sqrt(-K))):200;
    if (study.chart) archiveReadings();
    if (study.instrument) aim(keepView?aimStep:0);
    if (sceneIds[index]==='optics') {
      const spacing=study.readings.at(-1)[1];
      $('description').textContent='七束光垂直于同一条基线，起点间距 0.238。各走 3.40 后，相邻端点的最短距离为 '+spacing.toFixed(3)+'。虚线连接相同行程的测量点。';
      record('同程测距','行程 s','相邻点距离',study.readings.map(([s,d])=>[s.toFixed(2),d.toFixed(3)]),
        '末距为初距的 '+(spacing/study.spacing).toFixed(2)+' 倍');
    } else if (['well','pentagon'].includes(sceneIds[index])) {
      const P=study.scene.guides.slice(0,5).map(line=>line.a);
      const angles=P.map((p,i)=>Math.acos(Math.cos(M.bearing(p,P[(i+4)%5])-M.bearing(p,P[(i+1)%5]))));
      const deficit=3*pi-angles.reduce((s,v)=>s+v);
      record('五角测量','顶点','内角 / π',angles.map((a,i)=>['P'+(i+1),(a/pi).toFixed(3)]),
        '角亏 '+(deficit/pi).toFixed(3)+'π  ·  面积 '+(deficit/-K).toFixed(3));
      if (study.transport) {
        loop={progress:0,running:false,sign:1,note:$('verdict').textContent};
        readInstrument(0);
      }
    }
    $('gate').disabled=!door;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    hover=null;
    animated=study.scene.lights?.some(l=>l.flicker>0)||index===1||index===0;
    sync();
    mark();
  }
  function reset() {
    if (study.instrument) aim(0);
    if (loop) { loop.running=false;loop.sign=1;readInstrument(0); }
    if (study.chart) {
      study.chart.reset();renderer.setScene(study.scene);archiveReadings();
    }
    cam={...study.camera,position:[...study.camera.position]};
    manualLens=false;fitStudy();
    selectMode('lit',true);sync();toast('已回到初始机位');
  }
  function toggleDoor() {
    if (!door) return toast('当前观测点没有活动闸门');
    doorGoal=doorGoal>.5?0:1;
    toast(doorGoal?'闸门正在开启':'闸门正在关闭',920);mark();
  }
  function use() {
    if (study.instrument) return aim(aimStep+1);
    if (loop) return toggleInstrument();
    if (isModel()) return selectMode('lit');
    const h=renderer.pick(undefined,undefined,cam);
    if (h?.id==='dial') {
      angle=((Math.round(angle*12/pi)+1)%24)*pi/12;renderer.setValue('dial',angle);
      toast('测角盘   '+angle.toFixed(3)+' rad',1220);mark();
    } else if (door && (h?.id==='gate' || ['gate/A','gate/B','gate/lintel'].includes(h?.id))) toggleDoor();
    else if (h?.kind==='lattice') toast('穿门 '+h.transitions+' 次   /   光程 '+h.distance.toFixed(3));
    else if (h) toast('光程 '+h.distance.toFixed(3)+'    高度 '+h.z.toFixed(2));
    else toast('视线已抵达远截面');
  }
  function torch() {
    flashlight=!flashlight;
    change({flashlight});
    $('torch').setAttribute('aria-pressed',String(flashlight));
    toast(flashlight?'手电已开':'手电已关',740);
  }
  function panelOpen(open) {
    if (open && !panel.open) {
      document.exitPointerLock?.();held.clear();pointer=null;touch.x=touch.y=0;
      panel.showModal();sync();
    } else if (!open && panel.open) panel.close();
    $('open').setAttribute('aria-expanded',String(open));
  }
  function showHud() {
    const hidden=stage.classList.toggle('pure');
    $('reveal').hidden=!(hidden && mobile);
  }
  function graph() {
    selectMode(mode==='poincare'?'klein':isModel()?'lit':'poincare');
  }
  function cycle() { selectMode(views[(views.indexOf(mode)+1)%views.length]); }
  function stats(enabled) {
    $('metrics').hidden=!enabled;$('timing').checked=enabled;change({timing:enabled});
  }
  function range(id,n,display) {
    const input=$(id);input.value=n;
    input.previousElementSibling.value=display;
  }
  function sync() {
    const o=renderer.options;
    $('quality').value=quality;
    $('scale').value=String(o.resolutionScale);
    $('touchMode').checked=mobile;
    $('shadows').checked=o.shadows;
    $('reflection').checked=o.reflection>0;
    $('timing').checked=o.timing;
    range('K',100*K,'−'+(-K).toFixed(2));
    range('fov',cam.fov*180/pi,Math.round(cam.fov*180/pi)+'°');
    range('eye',100*cam.eyeHeight,cam.eyeHeight.toFixed(2));
    range('far',o.far*10,o.far.toFixed(1));
    range('exposure',100*o.exposure,o.exposure.toFixed(2));
    range('fog',1000*o.fogDensity,o.fogDensity.toFixed(3));
    range('volume',o.volumeSamples,o.volumeSamples?o.volumeSamples+' 次':'关');
    range('focus',100*o.focus,o.focus.toFixed(2));
    range('aperture',1e4*o.aperture,o.aperture.toFixed(4));
    range('mix',100*surveyMix,Math.round(surveyMix*100)+'%');
  }
  function setup() {
    for (const [i,name] of labels.entries()) {
      const b=document.createElement('button');
      const no=document.createElement('span');no.textContent=pad(i+1);
      b.append(no,name);b.onclick=()=>loadScene(i);
      buttons.push(b);$('rooms').append(b);
    }
    $('count').textContent=pad(labels.length);
    $('open').onclick=()=>panelOpen(true);
    $('close').onclick=()=>panelOpen(false);
    panel.addEventListener('close',()=>{canvas.focus({preventScroll:true});$('open').setAttribute('aria-expanded','false');});
    panel.addEventListener('click',e=>{if (e.target===panel && e.clientX<panel.getBoundingClientRect().left) panelOpen(false);});
    $('prev').onclick=()=>loadScene(index-1);
    $('next').onclick=()=>loadScene(index+1);
    $('gate').onclick=toggleDoor;$('reset').onclick=reset;
    $('torch').onclick=torch;$('touchUse').onclick=use;
    $('reveal').onclick=showHud;
    $('full').onclick=async()=>{
      try { if (document.fullscreenElement) await document.exitFullscreen(); else await stage.requestFullscreen(); }
      catch { toast('此环境无法进入全屏'); }
    };
    $('mode').onchange=e=>selectMode(e.target.value);
    $('aim').oninput=e=>{if (study.instrument) aim(0,study.instrument.Pi*Number(e.target.value)/1000);};
    $('quality').onchange=e=>{
      quality=e.target.value;change({quality});sync();
    };
    $('scale').onchange=e=>{
      const resolutionScale=Number(e.target.value);
      change({resolutionScale});sync();
      const budget=Math.sqrt(renderer.options.maxPixels/(canvas.width*canvas.height));
      if (resolutionScale>budget+.001) toast('受画质预算限制，实际倍率约 '+budget.toFixed(2)+' ×');
    };
    $('K').oninput=e=>{
      pendingK=Number(e.target.value)/100;
      e.target.previousElementSibling.value='−'+(-pendingK).toFixed(2);
    };
    $('shadows').onchange=e=>change({shadows:e.target.checked});
    $('reflection').onchange=e=>change({reflection:e.target.checked ? .82 : 0});
    $('timing').onchange=e=>stats(e.target.checked);
    $('touchMode').onchange=e=>{
      mobile=e.target.checked;touch.x=touch.y=0;
      stage.classList.toggle('touchable',mobile);
    };
    const ranges={fov:v=>{manualLens=true;cam.fov=v*pi/180;mark();},eye:v=>{cam.eyeHeight=v/100;mark();},
      far:v=>change({far:v/10}),fog:v=>change({fogDensity:v/1000}),volume:v=>change({volumeSamples:v}),
      focus:v=>change({focus:v/100}),aperture:v=>change({aperture:v/1e4}),
      exposure:v=>change({exposure:v/100}),mix:v=>{surveyMix=v/100;blend=null;change({modelMix:surveyMix});}};
    for (const [id,fn] of Object.entries(ranges)) $(id).oninput=e=>{fn(Number(e.target.value));sync();};
  }

  function rotate(dx,dy) {
    const factor=.0022*cam.fov/1.18;
    cam.yaw-=dx*factor;
    cam.pitch=clamp(cam.pitch-dy*factor,-1.504,1.504);mark();
  }
  function keyboard(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code=e.code;
    if (code==='Tab' && !panel.open && !e.shiftKey) {
      e.preventDefault();panelOpen(true);return;
    }
    if (panel.open || e.repeat) return;
    if (code.startsWith('Digit') && +e.key>0 && +e.key<=labels.length) {loadScene(+e.key-1);return;}
    const action={KeyE:use,KeyF:torch,KeyM:graph,KeyV:cycle,KeyH:showHud,
      KeyG:toggleDoor,KeyR:reset,KeyT:()=>stats(!renderer.options.timing),
      BracketLeft:()=>loadScene(index-1),BracketRight:()=>loadScene(index+1)};
    if (action[code]) {e.preventDefault();action[code]();return;}
    if (/^Arrow|^Key[WASD]$|^Shift/.test(code)) {e.preventDefault();held.add(code);}
  }
  function controls() {
    window.addEventListener('keydown',keyboard);
    window.addEventListener('keyup',e=>held.delete(e.code));
    window.addEventListener('blur',()=>{held.clear();pointer=null;touch.x=touch.y=0;});
    window.addEventListener('resize',size);
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('pointerdown',e=>{
      canvas.focus({preventScroll:true});
      if (document.pointerLockElement!==canvas && !pointer) {
        pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        canvas.setPointerCapture(e.pointerId);
      }
    });
    canvas.addEventListener('pointermove',e=>{
      if (panel.open) return;
      if (document.pointerLockElement===canvas) rotate(e.movementX,e.movementY);
      else if (pointer?.id===e.pointerId) {
        const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
        rotate(dx*(mobile?1.72:1),dy*(mobile?1.72:1));
        pointer.moved=pointer.moved || Math.abs(dx)+Math.abs(dy)>2;
        pointer.x=e.clientX;pointer.y=e.clientY;
      }
    });
    canvas.addEventListener('pointerup',e=>{
      if (pointer?.id===e.pointerId) {
        if (!pointer.moved && e.button===2) use();
        pointer=null;
      }
    });
    canvas.addEventListener('pointercancel',()=>{pointer=null;});
    canvas.addEventListener('dblclick',async()=>{
      if (mobile) return;
      try { await canvas.requestPointerLock(); }
      catch { toast('按住鼠标拖动即可环顾'); }
    });
    document.addEventListener('pointerlockchange',()=>{
      pointer=null;
      if (document.pointerLockElement===canvas) toast('按 Esc 释放鼠标');
    });
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();manualLens=true;
      cam.fov=clamp(cam.fov+Math.sign(e.deltaY)*.059,35*pi/180,132*pi/180);sync();mark();
    },{passive:false});
    const stick=$('stick');
    function joystick(e) {
      if (!stick.hasPointerCapture(e.pointerId)) return;
      const box=stick.getBoundingClientRect();
      const x=(e.clientX-box.left-box.width/2)/35,y=(e.clientY-box.top-box.height/2)/35;
      const d=Math.max(1,Math.hypot(x,y));
      touch.x=x/d;touch.y=-y/d;
      stick.firstElementChild.style.transform='translate('+touch.x*34+'px,'+(-touch.y)*34+'px)';
    }
    stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId);joystick(e);});
    stick.addEventListener('pointermove',joystick);
    stick.addEventListener('lostpointercapture',()=>{touch.x=touch.y=0;stick.firstElementChild.style.transform='';});
    canvas.addEventListener('webglcontextlost',()=>toast('图形设备暂时断开，正在等待恢复',10000));
    canvas.addEventListener('webglcontextrestored',()=>{size();toast('图形设备已恢复');});
  }

  // Thin test-driver collision probe. The production controller belongs to FP.game.
  function onPlatform(p) {
    const P=study.platform;
    if (!P) return true;
    const x=M.klein(p);
    let left=false,right=false;
    for(let i=0;i<P.length;i++) {
      const a=M.klein(P[i]),b=M.klein(P[(i+1)%P.length]);
      const d=(b[0]-a[0])*(x[1]-a[1])-(b[1]-a[1])*(x[0]-a[0]);
      left=left||d>0;right=right||d<0;
    }
    return !(left&&right);
  }
  function walk(forward,strafe,dt) {
    let l=Math.hypot(forward,strafe);
    if (l<.04) return;
    const speed=held.has('ShiftLeft')||held.has('ShiftRight')?1.85:.97;
    const d=Math.min(l,1)*dt*speed;
    const heading=cam.yaw+Math.atan2(-strafe,forward),u=[Math.cos(heading),Math.sin(heading),0];
    const hit=renderer.castRay({...cam,eyeHeight:Math.min(cam.eyeHeight,.77/Math.sqrt(-K))},u,
      {near:1e-6,far:d+.16,filter:f=>f.solid && f.kind!==2 && f.kind!==1});
    const step=hit?Math.max(0,Math.min(d,hit.distance-.078)):d;
    if (step<1e-6) return;
    const candidate=M.moveCamera(cam,forward*step/l,strafe*step/l,K);
    if (study.chart) {
      cam=study.chart.rebase(candidate);
      if (cam.transitions) {
        renderer.setScene(study.chartScene());archiveReadings();
      }
      mark();
    } else if (onPlatform(candidate.position) && M.distance([0,0],candidate.position)<12) {
      cam=candidate;mark();
    }
  }
  function update(dt,t) {
    if (pendingK!=null) {
      K=pendingK;pendingK=null;loadScene(index,true);
    }
    if (door && door.open!==doorGoal) {
      const change=Math.sign(doorGoal-door.open)*dt*.94;
      door.open=clamp(door.open+change,0,1);renderer.setDoor('gate',door.open);mark();
    }
    if (blend) {
      const p=clamp((t-blend.start)/576,0,1);
      surveyMix=blend.from+(blend.to-blend.from)*p*p*(3-2*p);
      change({mode:p<1?'model':mode,modelMix:surveyMix});
      if (p>=1) blend=null;
    }
    if (panel.open || renderer.lost) return;
    if (loop?.running) {
      const next=clamp(loop.progress+loop.sign*dt/1.15,0,5);
      if (next===0 || next===5) loop.running=false;
      readInstrument(next);
    }
    const delta=(a,b)=>Number(held.has(a))-Number(held.has(b));
    const dx=delta('ArrowRight','ArrowLeft'),dy=delta('ArrowDown','ArrowUp');
    if (dx||dy) rotate(dx*720*dt,dy*643*dt);
    walk(delta('KeyW','KeyS')+touch.y,delta('KeyD','KeyA')+touch.x,dt);
  }
  function draw(time) {
    if (stopped) return;
    try {
      const dt=prevNow?Math.min(.052,(time-prevNow)/1000):0;prevNow=time;
      update(dt,time);
      const measure=renderer.options.timing;
      if (!renderer.lost && (dirty || measure || (animated && mode==='lit' && time-drawTime>49))) {
        const frame=renderer.render(cam,{time:time/1000});
        dirty=false;drawTime=time;frames++;
        if (measure && time-statsTime>500) {
          const fps=1000*frames/Math.max(1,time-statsTime);
          const fmt=n=>Number.isFinite(n)?n.toFixed(2):'—';
          const text=[frame.width+' × '+frame.height+'     '+fps.toFixed(0)+' fps',
            'JS  '+fmt(frame.cpuMs)+' ms     GPU  '+fmt(frame.gpuMs)+' ms'];
          if (!isModel()) {
            text.push('候选  '+frame.visibleCandidates+' / '+frame.faces+'    覆盖  '+fmt(frame.proxyCoverage)+'×');
            if (hover) text.push('光程  '+hover.distance.toFixed(3)+'    z  '+hover.z.toFixed(3));
            if (hover?.kind==='lattice') text.push('连续穿门  '+hover.transitions);
          }
          $('metrics').textContent=text.join('\n');frames=0;statsTime=time;
        } else if (!measure) {frames=0;statsTime=time;}
      }
      if (hoverDirty && !renderer.lost && !panel.open && !isModel() && time-hoverTime>108) {
        hover=renderer.pick();hoverTime=time;hoverDirty=false;
        $('scope').classList.toggle('live',!!hover?.interactive);
      }
      if (time>noticeEnd) {
        if (hover?.interactive && !panel.open && !loop) toast(hover.id==='dial'?'E   调整测角盘':'E   控制闸门',470);
        else $('notice').classList.remove('show');
      }
      $('guide').classList.toggle('dim',time>9800 && !panel.open);
      frameId=requestAnimationFrame(draw);
    } catch (err) { error(err); }
  }
  try {
    if (!R) throw new Error('未找到 renderer.js');
    const scale=Number(params.get('scale'));
    renderer=R.create(canvas,{quality,resolutionScale:[.75,1,1.5,2].includes(scale)?scale:1});
    setup();controls();size();loadScene(index);
    const leg=Number(params.get('leg'));
    if (loop && leg>0 && leg<=5) readInstrument(leg);
    if (study.instrument && leg>0 && leg<=6 && Number.isInteger(leg)) aim(leg);
    if (R.modes.includes(params.get('mode'))) selectMode(params.get('mode'),true);
    if (params.get('hud')==='0') showHud();
    if (params.has('panel')) panelOpen(true);
    if (params.has('metrics')) stats(true);
    canvas.addEventListener('webglcontextrestored',mark);
    window.addEventListener('pagehide',e=>{
      if (!e.persisted) {cancelAnimationFrame(frameId);renderer.dispose();stopped=true;}
    });
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) {prevNow=0;mark();}});
    draw(performance.now());
  } catch(err) {error(err);}
})();
