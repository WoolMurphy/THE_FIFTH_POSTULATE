// Collect only redistributable outputs from the reviewed, standalone build.
// In the unpacked distribution use --check (does not need the work directory).
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {build}=require('./build.cjs');
const root=path.resolve(__dirname,'..');
const names=['journey-all-native','journey-main-software','controls-native','controls-software',
  'layout','portfolio','lab','relay-native','relay-software','audio','instrument','ui',
  'pixels-full','lifecycle','recovery','supplement','manual-first-webgl','manual-first-canvas'];
const images=['title','run-station0','machine','run-relay-wheel','echo-klein','lab-hyperboloid','bench-L06','hoist','rivet'];
const tables=['test-results','reach-results'];
const unit=1024*1024;
const signed=(a)=>a>0?'+'+a:String(a);
const f=(value,d=2)=>Number(value).toFixed(d);
const minimum=(a)=>Math.min(...a),maximum=(a)=>Math.max(...a);
function checkTrip(trip,all){
  assert.ok(trip.success&&!trip.short);
  assert.equal(trip.file,all);assert.equal(trip.software,!all);
  assert.equal(trip.entry,'play.html');
  assert.equal(trip.source.geometry,'FP.geometry');
  assert.equal(trip.source.view,all?'FP.renderer':'canvas');
  assert.equal(trip.source.world,'FP.world');
  assert.equal(trip.steps.length,all?131:63);
  assert.equal(trip.rooms.length,all?18:9);
  assert.equal(trip.reloaded,all?'witness':'publish');
  assert.equal(trip.handoff.ending,trip.reloaded);
  assert.equal(trip.replayed,'seal');
  assert.ok(trip.handoff.added);
  assert.equal(trip.chapterCount,8);
  assert.equal(trip.restarted.scene,'r4');
  assert.equal(trip.restarted.done,false);
  assert.deepEqual(trip.handoff.taken,Array(8).fill(all));
  if(all){
    assert.ok(trip.printed);
    assert.deepEqual(trip.handoff.notes,Array(8).fill(true));
  }
  assert.equal(trip.chapters.length,8);
  for(const c of trip.chapters){
    assert.ok(c.rate.frames>0&&c.rate.hz>0);
    assert.ok(c.heap.usedSize>0&&c.heap.usedSize<=c.heap.totalSize);
  }
}
function read(directory){
  const bundle=build(true);
  const files=new Map(),reports={};
  for(const name of [...names.map(n=>n+'.json'),...images.map(n=>n+'.png'),...tables.map(n=>n+'.txt')]){
    const filename=path.join(directory,name);
    assert.ok(fs.lstatSync(filename).isFile(),name);
    const data=fs.readFileSync(filename);
    files.set(name,data);
    if(name.endsWith('.png')){
      assert.equal(data.readUInt32BE(),0x89504e47);
      assert.ok(data.readUInt32BE(16)>=480&&data.readUInt32BE(20)>=320);
      continue;
    }
    const raw=data.toString('utf8').replace(/^\uFEFF/,'');
    assert.ok(!raw.includes('Users\\')&&!raw.includes('file:///')&&!raw.includes('DevToolsActivePort')
      &&!raw.includes(root)&&!raw.includes('user-data-dir=')&&!raw.includes('127.0.0.1:'),name);
    if(name.endsWith('.txt')){
      const n=Number(raw.match(/tests (\d+)\s*$/m)?.[1]);
      assert.ok(n>0&&Number(raw.match(/pass (\d+)\s*$/m)?.[1])===n,name);
      for(const flag of ['fail','skipped','cancelled','todo'])assert.match(raw,new RegExp(flag+' 0\\s*$','m'));
      continue;
    }
    const r=JSON.parse(raw);
    reports[name.slice(0,-5)]=r;
    const product=name==='supplement.json'?require('./build-supplement.cjs').buildSupplement(true):bundle;
    assert.equal(r.entry,product.entry,name);
    assert.equal(r.bundle||r.sha256,product.sha256,name+' must be re-run for this build');
    assert.deepEqual(r.errors||r.failures||[],[],name);
  }
  const n=reports['journey-all-native'],s=reports['journey-main-software'];
  checkTrip(n,true);checkTrip(s,false);
  const p=reports['pixels-full'];
  assert.ok(p.options.full&&p.options.single);
  assert.ok(p.observations.fallback.lost);
  assert.equal(reports.lab.checks.length,7);
  assert.ok(reports.portfolio.passed&&reports.portfolio.cold.chapters===8);
  assert.ok(reports.recovery.reloaded&&reports.lifecycle.passed);
  assert.ok(reports.layout.measurements.every(a=>!a.hits.length));
  assert.equal(reports.layout.evidence.documents,3);
  assert.ok(reports.instrument.entryFocus&&reports.ui.liveDelta);
  assert.ok(reports.supplement.passed&&reports.supplement.sizes.length===10);
  for(const tag of ['webgl','canvas']){
    const manual=reports['manual-first-'+tag];
    assert.ok(manual.success&&manual.scene==='r1'&&!manual.usedGuide&&!manual.aimAssist);
    assert.equal(manual.software,tag==='canvas');
    assert.deepEqual(manual.events.filter(v=>v.interact).map(v=>v.interact),['front','rear','target','next']);
    assert.deepEqual(manual.ledger.at(-1),['u','next','enter']);
  }
  for(const kind of ['native','software']){
    const c=reports['controls-'+kind];
    assert.equal(c.native,kind==='native');assert.ok(c.checks.length>=6&&c.run>c.walk);
    assert.ok(reports['relay-'+kind].checks.every(r=>r.overflow===undefined||r.overflow===0));
  }
  return {bundle,files,reports};
}
function describe(r){
  const n=r['journey-all-native'],s=r['journey-main-software'],p=r['pixels-full'].observations;
  const lines=['# 发行版实测数据','','[验收说明](qa.md)　[画面预览](preview.md)　[原始记录](../evidence)','',
    '本页从浏览器记录自动整理。记录对应单文件 `'+n.bundle+'`。以下包含路线和结局标识。','',
    '## 连续通关','',
    '| 路线 | 入口和画面 | 场地 | 停靠 | 真实耗时 | 交接时游戏时间 | 读档后 | 改签 |',
    '|---|---|---:|---:|---:|---:|---|---|'];
  for(const a of [n,s]){
    const all=a===n,label=all?'全部原件':'仅主线';
    lines.push('| ['+label+'](../evidence/journey-'+(all?'all-native':'main-software')+'.json) | '+
      (a.file?'本地文件 WebGL2':'回环地址 Canvas')+' '+a.width+'×'+a.height+' | '+a.rooms.length+' | '+a.steps.length+
      ' | '+f(a.seconds)+' 秒 | '+f(a.handoff.time)+' 秒 | '+a.reloaded+' | '+a.replayed+' |');
  }
  lines.push('','真实耗时从标题菜单开始，包括两次交接、名单、实验室、刷新后继续和章节回退。游戏时间来自第一次签收后的快照。停靠包括取阅与操作，同一台机器的多次接近分开计数。','',
    '## 行走期间的帧间隔','',
    '仅记录同一段引路中两个相邻的可见播放帧。按回调间隔总和计算频率，每章分列。缓冲为检查点当时的内部像素。堆为该时刻 JS 已用内存，未强制回收。','',
    '| 路线 | 章 | 采样 | Hz | 中位 ms | P95 ms | 最长 ms | JS 堆 MiB | 缓冲 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---|');
  for(const a of [n,s])for(const c of a.chapters){
    const t=c.rate;
    lines.push('| '+[a===n?'WebGL2':'Canvas',c.chapter,t.frames,f(t.hz),f(t.medianMs),f(t.p95Ms),f(t.worstMs),
      f(c.heap.usedSize/unit),c.buffer.join('×')].join(' | ')+' |');
  }
  lines.push('');
  for(const a of [n,s]){
    const q=a.chapters.at(-1).rate.overall,mem=a.chapters.map(c=>c.heap.usedSize/unit);
    lines.push((a===n?'WebGL2':'Canvas')+' 共采 '+q.count+' 个间隔，均值 '+f(q.hz)+' Hz。各章检查点 JS 堆为 '+
      f(minimum(mem))+' 至 '+f(maximum(mem))+' MiB。超过 1.5 秒的浏览器调试请求共 '+(a.slowCalls?.length||0)+' 次。','');
  }
  const life=r.lifecycle;
  lines.push('回调频率受浏览器调度和无头环境影响。不能从这里推算 GPU 峰值帧率、总显存或其他设备的性能。','',
    '[主动丢失与反复回收](../evidence/lifecycle.json)在游戏中触发 WebGL 上下文丢失，保留位姿、落钉、机关和手电。切到软件画面后再次操作，回到标题，继续调查重新获得原生画面。另做 '+
    life.rounds+' 轮读取、仪器、档案和返回。每次取样前请求垃圾回收。末轮和第 '+life.changes.sinceRound+' 轮相比，JS 堆变化 '+
    signed(life.changes.usedBytes)+' 字节，DOM 节点变化 '+signed(life.changes.nodes)+'，监听器变化 '+
    signed(life.changes.listeners)+'。这项短测只用来发现明显的累积。','',
    '## 画面、读数与折返','');
  const seams=['r7','reverse','tape'];
  const refs=[p.r0.reference,...seams.flatMap(k=>p[k].reference)];
  const add=k=>refs.reduce((s,c)=>s+c[k],0);
  lines.push('[高画质读回](../evidence/pixels-full.json)用 481 × 271 的奇数画面固定中央像素。标定墙 '+
    p.wall.checked+' 条光线的最大深度误差 '+p.wall.maxDepth.toExponential(3)+'，沿墙误差 '+p.wall.maxArc.toExponential(3)+
    '。中央理论距离 ln 2，M 值 '+p.wall.aim.range+'。','',
    '七幅画面共 '+add('tests')+' 个 GPU 与 B 射线对照点，ID 不同或深度差超过 0.0005 的有 '+add('bad')+
    ' 个。同编号的最大深度绝对差 '+maximum(refs.map(v=>v.maxDepth)).toExponential(3)+'。排除 '+add('paint')+
    ' 个略抬高的地面涂线点，D 软件射线对照 '+add('software')+' 次，ID 不同或距离差超过 10⁻⁷ 的有 '+
    add('badSoftware')+' 个。','',
    '| 过缝取景 | 总像素 | 内部像素 | 内部超差 | 编号变化 | 深度差 > 0.0005 | RGB 平均绝对差 | 最大通道差 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|');
  for(const k of seams){
    const m=p[k].metrics;
    lines.push('| '+[k,m.pixels,m.interiorCount,m.badInside,m.tagChanges,m.depthChanges,f(m.mae,6),m.max].join(' | ')+' |');
  }
  lines.push('','编号按提升层映回同一周期，涂线归为同类。内部要求两幅图各自的 3×3 邻域同编号，且相邻深度满足局部阈值。RGB 以 0 至 255 计。计算细节在[像素检查器](../tools/pixels.cjs)。','');
  for(const k of seams)for(const e of p[k].metrics.examples)if(e.ai!==e.bi)
    lines.push('取景 '+k+' 在 ('+e.x+', '+e.y+') 的编号从 `'+e.ai+'` 变为 `'+e.bi+'`，深度差 '+e.dz+
      '，最大通道差 '+e.d+'。'+(e.inner?'属于内部区域。':'属于轮廓区域。'),'');
  return lines.join('\n').trimEnd()+'\n';
}
function collect(check=false){
  const out=path.join(root,'evidence');
  const {files,reports,bundle}=read(check?out:path.join(root,'review'));
  const stats=path.join(root,'docs','metrics.md');
  if(!check){
    fs.mkdirSync(out,{recursive:true});
    assert.equal(fs.realpathSync(out),path.join(fs.realpathSync(root),'evidence'));
    for(const [name,data] of files){
      const p=path.join(out,name);
      assert.ok(!fs.existsSync(p)||fs.lstatSync(p).isFile());
      fs.writeFileSync(p,data);
    }
    fs.writeFileSync(stats,describe(reports));
  }
  assert.deepEqual(fs.readdirSync(out).sort(),[...files.keys()].sort());
  for(const [name,data] of files)assert.ok(fs.readFileSync(path.join(out,name)).equals(data),name);
  assert.equal(fs.readFileSync(stats,'utf8'),describe(reports));
  return {files:files.size,entry:bundle.entry,sha256:bundle.sha256};
}
if(require.main===module)console.log(collect(process.argv.includes('--check')));
module.exports={collect,read,describe,checkTrip};
