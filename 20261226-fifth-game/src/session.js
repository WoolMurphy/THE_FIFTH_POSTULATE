// Headless gameplay. Nothing here depends on DOM clocks, renderers or persistent storage.
(function installSession(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  game.version = '1.0.0';
  const MAX_TRAIL = 640, MAX_HISTORY = 24, MAX_DISCOVERIES = 160;
  const fixed = 1 / 90;
  const {isFinite:finite} = Number;
  const clone = value => JSON.parse(JSON.stringify(value));
  const bounded = (v,a,b) => finite(v) && v >= a && v <= b;
  const id = s => typeof s === 'string' && s.length > 0 && s.length <= 160;
  const point = p => !!p && finite(p.x) && finite(p.y) && p.x*p.x + p.y*p.y < 1;
  const mark = m => point(m?.p) && id(m.id) && id(m.label);
  const listOf = (v,n,is) => Array.isArray(v) && v.length <= n && v.every(is);
  function assert(ok,message) { if (!ok) throw new Error(message); }
  // The vertical section through the eye and the cylinder axis is isometric
  // to a Euclidean plane in H² × R. Bisect its angular extent, which differs
  // from aiming at half height when the eye is close to an instrument.
  function framingPitch(d,e,zEye) {
    const near=Math.max(1e-7,d-e.radius),far=d+e.radius;
    const lo=e.bottom-zEye,hi=e.top-zEye;
    const a=Math.atan2(lo,lo<=0?near:far);
    const b=Math.atan2(hi,hi>=0?near:far);
    return Math.max(-1.45,Math.min(1.45,(a+b)*.5));
  }
  function validateScene(scene) {
    assert(id(scene?.id) && id(scene?.title) && finite(scene.floor) && finite(scene.ceiling) &&
      scene.ceiling - scene.floor >= 0.4, '场地编号或净高无效');
    const seen = new Set();
    function unique(o) {
      assert(id(o?.id) && !seen.has(o.id), '场内记录缺少编号或重名');
      seen.add(o.id);
    }
    assert(Array.isArray(scene.walls) && Array.isArray(scene.entities) && Array.isArray(scene.lights), '场地列表缺失');
    for (const wall of scene.walls) {
      unique(wall);
      const z0 = wall.bottom ?? scene.floor, z1 = wall.top ?? scene.ceiling;
      assert(point(wall.a) && point(wall.b) &&
        (wall.a.x !== wall.b.x || wall.a.y !== wall.b.y) &&
        finite(z0) && finite(z1) && z0 < z1, '墙段几何无效 · ' + wall.id);
    }
    for (const e of scene.entities) {
      unique(e);
      assert(point(e.p) && bounded(e.radius,1e-5,5) && finite(e.bottom) && finite(e.top) && e.top > e.bottom &&
        id(e.label) && id(e.kind) && typeof e.interactive === 'boolean', '设备几何无效 · ' + e.id);
    }
    for (const lamp of scene.lights) {
      assert(point(lamp.p) && finite(lamp.z) && finite(lamp.intensity) && lamp.intensity >= 0 &&
        finite(lamp.radius) && lamp.radius > 0 && /^#[a-f\d]{6}$/i.test(lamp.color), '灯光无效');
    }
    return scene;
  }
  function validateDescription(d) {
    assert(typeof d?.objective === 'string' &&
      listOf(d.inventory,100,item => id(item?.id) && id(item?.label)) &&
      listOf(d.marks,MAX_DISCOVERIES,mark), '操作说明或道具表缺失');
    return d;
  }
  function validateSurvey(data,scene) {
    // Closed rooms are bounded by geodesic segments. A disk centered on
    // chart zero that contains all structural endpoints contains each
    // segment. Leave .5 units for finite trim and measurement housings.
    let radius=0;
    for(const wall of scene.walls)if(!wall.ghost)radius=Math.max(radius,
      Math.hypot(wall.a.x,wall.a.y),Math.hypot(wall.b.x,wall.b.y));
    const bound=radius?Math.tanh(Math.atanh(radius)+.25):Math.tanh(4);
    const local=p=>Math.hypot(p.x,p.y)<=bound&&(!scene.quotient||
      Math.abs(game.Charts.longitude(p))<=scene.quotient.period*.5+1e-8);
    assert(data.pins.every(m=>local(m.p)&&bounded(m.z,scene.floor-1e-6,scene.ceiling+1e-6)),
      '测量钉不在当前图幅或高度范围内');
    assert(data.trail.every(p=>local(p)&&(p.breakBefore===undefined||typeof p.breakBefore==='boolean'))&&
      data.discoveries.every(m=>local(m.p)), '轨迹或走访记录超出场地');
    // Operator-entered points are mathematical probes, not field positions.
    // They are allowed anywhere strictly inside the Poincaré disk.
  }
  function body(spawn) {
    return {p:{...spawn.p},yaw:spawn.yaw,pitch:spawn.pitch ?? 0,eye:spawn.eye ?? 0.62,
      radius:spawn.radius ?? 0.095,vx:0,vy:0,heading:spawn.heading ?? spawn.yaw};
  }
  function validatePlayer(player,spawn,scene) {
    assert(point(player?.p) && bounded(player.yaw,-Math.PI,Math.PI) && bounded(player.heading,-Math.PI,Math.PI) &&
      bounded(player.pitch,-1.46,1.46) && bounded(player.eye,0.1,scene.ceiling - scene.floor - 0.1) &&
      bounded(player.radius,0.015,0.5) && player.eye === (spawn.eye ?? 0.62) && player.radius === (spawn.radius ?? 0.095) &&
      bounded(player.vx,-6,6) && bounded(player.vy,-6,6), '位姿或身体参数无效');
    return player;
  }
  // Even/odd containment in Klein coordinates is exact for simple geodesic polygons
  // apart from roundoff. The player must also pass the metric clearance check.
  function inside(g,p,ring) {
    if (!ring) return true;
    const k = g.klein(p);
    let last = g.klein(ring[ring.length-1]), odd = false;
    for (const v of ring) {
      const next = g.klein(v);
      if ((next.y > k.y) !== (last.y > k.y) &&
        k.x < (last.x-next.x) * (k.y-next.y) / (last.y-next.y) + next.x) odd = !odd;
      last = next;
    }
    return odd;
  }
  class Session {
    constructor({campaign,geometry}) {
      assert(campaign && geometry, '缺少场地或几何模块');
      this.campaign = campaign;
      this.g = geometry;
      this.events = [];
      this.history = [];
      this.revision = 0;
      this.pending = null;
      this.ending = null;
      this.scene = null;
      this.timer = 0;
      this.stride = 0;
    }
    emit(event) {
      if (this.events.length >= 128) this.events.shift();
      this.events.push(event);
    }
    drain() { return this.events.splice(0); }
    message(text) { this.emit({type:'message',text}); }
    award(id) { this.emit({type:'achievement',id}); }
    assess(world,pos) {
      const c = this.campaign;
      assert(c.valid(world), '关卡记录与当前内容不兼容');
      const scene = validateScene(c.scene(world));
      const spawn = c.spawn(world);
      const player = validatePlayer(pos || body(spawn),spawn,scene);
      const description = validateDescription(c.describe(world));
      const chapterId = description.chapterId || scene.id;
      assert(c.chapters.some(ch => ch.id === chapterId), '章节索引无效');
      assert(inside(this.g,player.p,scene.boundary) && (!c.contains || c.contains(world, player.p)) &&
        (!c.validPose || c.validPose(world,player)) &&
        this.g.canStand(player.p,scene,player.radius,player.eye+0.10), '当前位置与门、墙或边界冲突');
      return {world,scene,player,description,chapterId};
    }
    prepare(raw) {
      game.Storage.checkTree(raw);
      assert(raw?.schema === 1 && raw.campaign === this.campaign.id && raw.version === this.campaign.version,
        '记录属于其他内容包或版本');
      assert(raw.player&&typeof raw.player==='object'&&!Array.isArray(raw.player),'记录缺少玩家位姿');
      assert(listOf(raw.trail,MAX_TRAIL,point) && raw.trail.length > 0 &&
        listOf(raw.pins,3,m => mark(m) && bounded(m.z,-50,50)) &&
        listOf(raw.points,3,point) && listOf(raw.discoveries,MAX_DISCOVERIES,mark) &&
        typeof raw.flashlight === 'boolean' && bounded(raw.elapsed,0,1e9), '轨迹、测量或时长无效');
      const data = clone(raw);
      if(this.campaign.matchingPose)assert(this.campaign.matchingPose(data.world,data.player),'相机与关卡中的存档位置不符');
      if(this.campaign.normalize)data.world=this.campaign.normalize(data.world);
      const assessment = this.assess(data.world,data.player);
      assert(data.sceneId === assessment.scene.id, '记录场地不一致');
      validateSurvey(data,assessment.scene);
      if(data.campaign==='field'&&['r4','r7'].includes(data.sceneId)){
        const distinct=new Map();
        for(const d of data.discoveries){
          const id=data.sceneId==='r4'?d.id.replace(/^cell-(hub|[nb][0-4])$/,'$1'):d.id;
          const m=(data.sceneId==='r4'||id==='plus'||id==='minus')&&assessment.description.marks.find(m=>m.id===id);
          distinct.set(id,m?{id,label:m.label,p:{...m.p}}:d);
        }
        data.discoveries=Array.from(distinct.values());
      }
      if(data.campaign==='calibration'&&data.sceneId==='rule'){
        // Before 1.0 the first recorded seat could be B or C yet the next
        // free surface mark was again called B. Keep old positions intact.
        const complete=data.pins.length===3&&data.pins.every((p,i)=>p.id==='point-'+i);
        for(const [i,pin] of data.pins.entries())if(/^point-[012]$/.test(pin.id)){
          const seat='ABC'[Number(pin.id.at(-1))];
          pin.label=complete?seat:'ABC'[i]+' · 座 '+seat;
        }
      }
      const selected = assessment.description.inventory.some(a => a.id === data.selected) ? data.selected : null;
      return {...assessment, trail:data.trail, discoveries:data.discoveries, points:data.points,
        pins:data.pins, flashlight:data.flashlight, elapsed:data.elapsed, selected,
        hintLevel:bounded(data.hintLevel,0,3) && Number.isInteger(data.hintLevel) ? data.hintLevel : 0,
        ending:this.campaign.ending?.(data.world) || null};
    }
    canRestore(raw) { try { this.prepare(raw); return true; } catch { return false; } }
    snapshot() {
      assert(this.scene, '还没有开始调查');
      const {world,player,trail,discoveries,pins,points,flashlight,elapsed,selected,hintLevel} = this;
      return clone({schema:1,campaign:this.campaign.id,version:this.campaign.version,sceneId:this.scene.id,
        world:this.campaign.atPose?.(world,player) ?? world,player,trail,discoveries,pins,points,flashlight,elapsed,selected,hintLevel});
    }
    install(next,clearHistory) {
      if (clearHistory) this.history.length = 0;
      this.events.length = 0;
      Object.assign(this,next);
      this.scene = {...this.scene,revision:++this.revision};
      this.pending = null;
      this.lastProbe = null;
      this.timer = this.stride = this.walked = 0;
      this.stop();
      this.discover();
      this.emit({type:'chapter',id:this.chapterId});
      if (this.ending) this.emit(this.ending);
    }
    restore(raw) { this.install(this.prepare(raw),true); }
    start(chapterId = this.campaign.chapters[0].id) {
      this.startAt(this.campaign.start(chapterId));
    }
    startAt(state) {
      const next = this.assess(clone(state));
      assert(!this.campaign.ending?.(next.world),'已交接的记录不能作为章节入口');
      this.install({...next,trail:[{...next.player.p}],discoveries:[],pins:[],points:[],
        flashlight:false,elapsed:0,selected:null,hintLevel:0,ending:null},true);
      this.emit({type:'checkpoint'});
    }
    remember(snapshot) {
      if (this.history.length >= MAX_HISTORY) this.history.shift();
      this.history.push(snapshot);
    }
    undo() {
      if (!this.history.length) { this.message('没有可撤销的操作'); return false; }
      const next = this.prepare(this.history[this.history.length-1]);
      this.history.pop();
      this.install(next,false);
      this.message('已回到上一次操作前');
      this.emit({type:'checkpoint'});
      return true;
    }
    reset() {
      const before = this.snapshot();
      let next;
      try {next=this.assess(this.campaign.restart?.(this.world) ?? this.campaign.start(this.chapterId));}
      catch(error){this.message('未能重置 · '+error.message);return false;}
      this.install({...next,trail:[{...next.player.p}],discoveries:[],pins:[],points:[],flashlight:this.flashlight,
        elapsed:this.elapsed,selected:null,hintLevel:0,ending:null},false);
      this.remember(before);
      this.message('已按当前工单复位，可撤销');
      this.emit({type:'checkpoint'});
      return true;
    }
    stop() { this.timer = 0; this.player.vx = this.player.vy = 0; }
    look(dYaw,dPitch) {
      if (this.ending || !finite(dYaw) || !finite(dPitch)) return;
      this.player.yaw = this.g.wrap(this.player.yaw + dYaw);
      this.player.pitch = Math.max(-1.46,Math.min(1.46,this.player.pitch + dPitch));
    }
    discover() {
      for (const m of this.description.marks) {
        if (this.discoveries.length === MAX_DISCOVERIES || this.discoveries.some(x => x.id === m.id)) continue;
        if (m.known || this.g.distance(this.player.p,m.p) <= (m.range ?? 0.52)) {
          this.discoveries.push({id:m.id,label:m.label,p:{...m.p}});
        }
      }
    }
    appendTrace(p) {
      if (this.trail.length >= MAX_TRAIL) {
        // Never draw through a seam just because its first sample was decimated.
        const kept=[];
        let cut=false;
        for(let i=0;i<this.trail.length;i++) {
          const sample=this.trail[i];
          if (sample.breakBefore) cut=true;
          if (i < MAX_TRAIL/2 && i%2 !== 0) continue;
          kept.push(cut ? {...sample,breakBefore:true} : sample);
          cut=false;
        }
        this.trail=kept;
      }
      this.trail.push({...p});
    }
    trace() {
      const p = this.player.p;
      if (this.g.distance(p,this.trail[this.trail.length-1]) < (this.scene.traceStep ?? 0.036)) return;
      this.appendTrace(p);
      this.discover();
      if (this.campaign.probe) {
        const action = this.campaign.probe(this.world,this.player);
        if (action) this.commit(action);
      }
    }
    advance(dt,controls = {}) {
      if (this.ending || this.pending || !(dt > 0) || !finite(dt)) return 0;
      const axis = v => bounded(v,-1,1) ? v : 0;
      const input = {forward:axis(controls.forward),right:axis(controls.right),run:controls.run === true,
        walkSpeed:this.scene.walkSpeed,runSpeed:this.scene.runSpeed};
      this.timer += Math.min(dt,0.15);
      let count = 0;
      const initial = this.scene.id;
      while (this.timer + 1e-12 >= fixed && count < 14 && !this.pending && !this.ending && this.scene.id === initial) {
        this.timer -= fixed;
        count++;
        this.elapsed += fixed;
        if (controls.yaw || controls.pitch) this.look(axis(controls.yaw)*1.68*fixed,axis(controls.pitch)*1.14*fixed);
        const before = this.player;
        if (!input.forward && !input.right && !before.vx && !before.vy) continue;
        const moved = this.g.move(before,input,this.scene,fixed);
        const seam = this.scene.quotient && game.Charts.fold(this.g,before,moved,this.scene.quotient.period);
        const local = seam ? seam.player : moved;
        if (!point(local.p) || !inside(this.g,local.p,this.scene.boundary) ||
          (this.campaign.contains && !this.campaign.contains(this.world,local.p))) {
          this.stop();
          this.message('已抵达测区边界');
          break;
        }
        const change = seam ? {type:'seam',winding:seam.winding} : this.campaign.passage?.(this.world,before,local);
        if (change) {
          // Commit the winding number and the rebased pose as one reversible step.
          if (!this.commit(change,local)) {
            this.stop();
            break;
          }
          if(seam) {
            this.appendTrace(seam.exit);
            this.appendTrace(seam.entry);
          }
        } else this.player = moved;
        const ds = this.g.distance(before.p,moved.p);
        // Pre-fold chord per accepted step. Tangential contact may traverse
        // a longer broken path inside a step. Never measure across the chart cut.
        this.walked += ds;
        this.stride += ds;
        if (this.stride >= (input.run ? 0.58 : 0.44)*this.player.eye/.62) {
          this.stride = 0;
          this.emit({type:'sound',id:input.run ? 'run' : 'step'});
        }
        if (ds > 0) this.trace();
      }
      return count;
    }
    target(reach) {
      const hit=this.g.ray(this.player,this.scene,Math.min(reach ?? this.scene.reach ?? 2.1,this.scene.far ?? Infinity));
      return hit && reach===undefined && hit.entity.reach && this.g.distance(this.player.p,hit.entity.p)>hit.entity.reach+1e-10 ? null : hit;
    }
    // Keyboard-accessible aiming. A position is never changed by this method.
    orient(next = false, angleLimit = Math.PI, reach = 8) {
      const p = this.player;
      reach = Math.min(reach,this.scene.far ?? Infinity);
      const visible = [];
      for (const e of this.scene.entities) {
        if (e.hidden || !e.interactive) continue;
        const d = this.g.distance(p.p,e.p);
        if (d < 1e-6 || d - e.radius > reach) continue;
        const yaw = this.g.bearing(p.p,e.p);
        const zEye = this.scene.floor+p.eye;
        const pitch = framingPitch(d,e,zEye);
        const delta = this.g.wrap(p.yaw-yaw);
        const error = Math.acos(Math.min(1,Math.max(-1,
          Math.sin(p.pitch)*Math.sin(pitch)+Math.cos(p.pitch)*Math.cos(pitch)*Math.cos(delta))));
        if (error > angleLimit) continue;
        const hit = this.g.ray({...p,yaw,pitch},this.scene,reach);
        if (hit?.entity.id === e.id) {
          visible.push({yaw,pitch,error,order:delta > 1e-4 ? delta : delta + Math.PI*2,hit});
        }
      }
      const key = next ? 'order' : 'error';
      visible.sort((a,b) => a[key]-b[key]);
      if (visible[0]) {
        this.player.yaw = visible[0].yaw;
        this.player.pitch = visible[0].pitch;
        return visible[0].hit;
      }
      return null;
    }
    interact(assist = false) {
      if (this.pending || this.ending) return;
      let hit=this.target();
      if(!hit&&assist&&this.orient(false,0.15,this.scene.reach??2.1))hit=this.target();
      if (!hit) { this.message(this.target(8) ? '设备太远，请走近些' : '将准星对准设备或纸卷'); return; }
      const action = {type:'interact',id:hit.entity.baseId || hit.entity.id};
      if (hit.entity.ghost) action.sheet = hit.entity.sheet;
      if (this.selected) action.item = this.selected;
      this.commit(action);
    }
    choose(choice) {
      const panel = this.pending;
      if (!panel?.choices.some(v => v.id === choice && !v.disabled)) return false;
      this.pending = null;
      return this.commit({type:'choose',id:panel.id,choice});
    }
    closePanel() { this.pending = null; }
    hint() {
      this.hintLevel = Math.min(3,this.hintLevel + 1);
      this.commit({type:'hint',level:this.hintLevel});
    }
    select(item) {
      const picked = this.description.inventory.find(v => v.id === item);
      this.selected = picked?.id || null;
      this.message(picked ? '已取出 · ' + picked.label : '已收回道具');
    }
    toggleLight() {
      this.flashlight = !this.flashlight;
      this.emit({type:'sound',id:'click'});
      this.message(this.flashlight ? '手电已点亮' : '手电已关闭');
    }
    ping() {
      if(this.ending||this.pending)return null;
      const probe=game.Acoustics.trace(this.g,this.scene,this.player);
      this.lastProbe=probe;
      this.emit({type:'probe',probe});
      return probe;
    }
    pin(clear = false, surface) {
      if (clear) {
        this.pins = [];
        this.message('已取下测量钉');
        return null;
      }
      const range = Math.min(8,this.scene.far ?? Infinity);
      // undefined = headless geometric proxy. null = visible ray missed,
      // e.g. the reticle passed through an actual aperture in the housing.
      const hit = surface===undefined ? this.g.sight(this.player,this.scene,range) : surface;
      if (!hit || !point(hit.point) || !bounded(hit.distance,0,range+1e-8) ||
        !bounded(hit.z,this.scene.floor-1e-6,this.scene.ceiling+1e-6)) {
        this.message('量程外 · 请对准 '+range+' 个单位内的表面');
        return null;
      }
      const rayLength=Math.hypot(this.g.distance(this.player.p,hit.point),
        hit.z-this.player.eye-this.scene.floor);
      if(Math.abs(rayLength-hit.distance)>2e-5*(1+hit.distance)) {
        this.message('表面读数不一致 · 请调整视角后复测');
        return null;
      }
      if (this.pins.length === 3) this.pins = [];
      const label = 'ABC'[this.pins.length];
      const L = this.scene.quotient?.period;
      const pin = {id:'pin-' + label,p:L ? game.Charts.canonical(hit.point,L) : {...hit.point},z:hit.z,label};
      const prior = this.pins[this.pins.length-1];
      let text = label + '  ·  视距 ' + hit.distance.toFixed(3) + '    高 ' + hit.z.toFixed(3);
      if (prior) {
        const ground = L ? game.Charts.distance(this.g,prior.p,pin.p,L) : this.g.distance(prior.p,pin.p);
        const product = Math.hypot(ground,pin.z-prior.z);
        text = 'ABC'[this.pins.length-1] + label + (L ? '  ·  无障碍柱面最短 ' : '  ·  地面 ') + ground.toFixed(3) + '    空间 ' + product.toFixed(3);
        if (product > 0.01) this.award('survey');
      }
      this.pins.push(pin);
      this.emit({type:'sound',id:'pin'});
      this.message(text);
      return pin;
    }
    measure(data) {
      if (!listOf(data?.points,3,point)) return;
      this.points = clone(data.points);
      if (this.points.length === 3) {
        const [a,b,c] = this.points;
        const g = this.g;
        if (g.distance(a,b) > 1e-5 && g.distance(b,c) > 1e-5 &&
          Math.abs(Math.sin(g.bearing(b,a)-g.bearing(b,c))) > 1e-5) this.award('triangle');
      }
      if (this.campaign.measures) this.commit({type:'measure',points:this.points});
    }
    commit(action,rebase = null) {
      if (this.ending) return false;
      const before = this.snapshot();
      const result = this.campaign.act(clone(this.world),action,clone(this.player),rebase);
      assert(result && Array.isArray(result.effects), '世界没有返回有效的操作记录');
      const fx = result.effects;
      if(result.refused){
        for(const ev of fx)this.emit(ev);
        return false;
      }
      const travel = fx.find(ev => ev.type === 'travel');
      const changed = !!travel || !!rebase || JSON.stringify(this.world) !== JSON.stringify(result.state);
      if (changed) {
        let next;
        try {
          game.Storage.checkTree(result.state);
          next = this.assess(result.state,travel ? body(travel.spawn || this.campaign.spawn(result.state)) : (rebase || this.player));
          assert(travel || next.scene.id === this.scene.id, '场地切换缺少出生点');
          if (travel) assert(travel.id === next.scene.id, '目标场地不匹配');
        } catch (error) {
          this.message('操作未执行 · ' + error.message);
          return false;
        }
        if (result.undoable !== false) this.remember(before);
        const changedGoal = this.description.objective !== next.description.objective;
        Object.assign(this,next);
        this.scene = {...next.scene,revision:++this.revision};
        if (changedGoal || travel) this.hintLevel = 0;
        if (this.selected && !this.description.inventory.some(item => item.id === this.selected)) this.selected = null;
        if (travel) {
          this.pins = [];
          this.lastProbe = null;
          this.points = [];
          this.trail = [{...this.player.p}];
          this.walked = 0;
          this.discoveries = [];
          this.stop();
          this.emit({type:'chapter',id:this.chapterId,arrival:true});
          this.award('transit');
        }
        this.discover();
        if (action.type === 'interact' || action.type === 'choose') this.award('contact');
      }
      for (const ev of fx) {
        if (ev.type === 'pins' && listOf(ev.pins,3,m => mark(m) && bounded(m.z,-50,50))) {
          this.pins = clone(ev.pins);
          this.points = this.pins.map(m => ({...m.p}));
        }
        if (ev.type === 'equip') this.select(ev.id);
        if (ev.type === 'panel') this.pending = ev;
        if (ev.type === 'ending') this.ending = ev;
        this.emit(ev);
      }
      if (changed) this.emit({type:'checkpoint'});
      return changed;
    }
    instrumentSnapshot(settings) {
      return {scene:this.scene,player:this.player,trail:this.trail,discoveries:this.discoveries,pins:this.pins,
        probe:this.lastProbe,settings};
    }
  }
  game.Session = Object.freeze({create:options=>new Session(options),validateScene,inside,framingPitch,fixed,MAX_TRAIL,MAX_HISTORY});
})(globalThis);
