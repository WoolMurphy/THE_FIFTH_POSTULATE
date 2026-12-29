# FP.world 1.0　接入与数据契约

**20261226-fifth-world**　·　运行时 1.0.0　·　存档格式 1　·　中文 UTF-8

[返回入口](../README.md)　·　[单脚本](../dist/fp-world.js)　·　[静态数据](../dist/world.json)　·　[可执行示例](../examples/start.mjs)　·　[全部工单输入](../tests/routes.mjs)

## 1　选择一个入口

无需 npm、打包器、第三方库、网络、DOM 或 WebGL 环境。浏览器直接双击 [PLAY.html](../PLAY.html) 即可单机走查。嵌入宿主只载入下面的一种世界入口。

```html
<script src="./20261226-fifth-world/dist/fp-world.js"></script>
<script>
  const worldSession = globalThis.FP.world.create();
  console.log(worldSession.view().task);
</script>
```

```js
// ESM。以下相对路径以模块根目录为基准。
import world, { world as sameWorld } from './index.mjs';
const session = world.create();
console.assert(world === sameWorld && world === globalThis.FP.world);
```

单脚本适合 file 模式或传统 script。ESM 用于 Node 或由本地 HTTP 提供的页面。需要标准现代 JavaScript 环境，使用 structuredClone、Object.hasOwn、Array.at 和 findLastIndex。本次命令行验证环境为 Node 24.19.0。运行时只在 FP.world 下注册，不写 FP.geometry、FP.renderer、FP.game。演示脚本另外使用 FP.world.demo，宿主无需加载。

逐源引入的顺序与 [index.mjs](../index.mjs) 一致。先后为 story、survey、layout、instruments、jobs、puzzles-a、puzzles-b、relay、navigation、field、workshop、workshop-extra、workshop-closing、runtime，均在 src/ 下，后缀 .js。重复加载会重新建立静态目录，宿主应选择一个入口。

## 2　一分钟接通

所有战役动作同步完成。物件标识与动作词成对使用。选物件时读取当前动作，下一次操作前重新读视图。

```js
const w = globalThis.FP.world;
let run = w.create();
const v0 = run.view();
console.log(v0.room, v0.pose.cell, v0.job);       // r0 floor 第一束光
console.log(run.use('front', 'inc').code);       // far
run.guide('front');
const step = run.use('front', 'inc');
console.log(step.ok, step.code);                 // true changed
console.log(step.text);                         // 靶纸延长线 · 偏下。光相对后孔 · 偏下
const current = run.view();
console.log(current.objects.find(o => o.id === 'front').near); // true
const backup = run.serialize();
run = w.load(backup);                            // 新会话，保留孔架进度
```

执行 `node examples/start.mjs` 可看完整校准到第一章的转场。示例实测输出包括两孔操作位距离 0.450000、验收 clear、下一站门的 locked 为 false、转场 from=r0、to=r1、firstVisit=true。读档副本过门不会移动原会话。

## 3　模块与会话

| 入口 | 内容或行为 |
|---|---|
| `w.id / w.version / w.saveVersion` | 任务号、运行时版本、存档格式。验证存档用 id 和 saveVersion |
| `w.levels` | 按 0 至 7 排列，字段 id、key、title、place、job、rooms、entry、previous、next |
| `w.rooms[roomId]` | 只读场景，含单元、墙、物件、传送门、测线、出生点，以及可选的配对说明 |
| `w.config` | 长度、身位、角尺、仪器几何、轨道端字、卷料清单、齿条、投影样板和印形 |
| `w.story / w.jobs` | 门额、委托、章节句、文书、证据、附页、结局及工单、提示。含剧透，勿整块显示 |
| `w.create() / w.create({save}) / w.load(save)` | 新局，或从独立存档对象、JSON 字符串恢复。显式传入 save 为 undefined 或 null 会拒绝。无单例，多会话隔离 |
| `w.survey / w.field / w.instruments` | 纯几何放样与读数。可供预览、复算与自动测试。和 A 模块可以并存 |
| `w.workshop` | 九件独立桌上试片。单独创建，不产生战役事件。见[首批样片](WORKSHOP.md)、[增补样片](ADDITIONS.md)与[收卷样片](RIGS.md) |
| `w.relay` | 传印间。job 是附间工单，measure(sleeves,direction=1) 复算轮向。状态操作通过会话发送，见[传印间接口](RELAY.md) |
| `w.navigation / w.puzzles / w.ruleTools` | 关卡内部结构，也供白盒复核。宿主通过会话输入，不直接调用底层状态转移 |

| 会话方法 | 返回值及副作用 |
|---|---|
| `s.scene()` | 当前静态场景引用，深冻结，可按 room.id 缓存 |
| `s.pose()` | 轻量位姿副本 {room,cell,p,yaw,wind}。逐帧读取可优先使用 |
| `s.view()` | 可见任务、交互列表、测量、剧情、事件结果的当前快照。静态子对象只读，动态数据复制 |
| `s.route(id)` | 同室建议路径 {tiles,pts}，不可达或不存在为 null。不移动，也不替玩家开门。中心与物件可能重合，动画跳过零长段。总程可以大于 2，自行步进需分段 |
| `s.dispatch(a)` | 处理一条输入，返回结果和本次涉及的有序事件 |
| `s.save() / s.serialize()` | 可独立改写的存档副本 / JSON 字符串。核心不会自行访问 localStorage |
| `s.snapshot()` | 用于测试的完整状态副本，包括未揭示信息。不能作为载入格式 |
| `s.beforeEnding()` | 另开一个会话，去掉本次待决方案及确认，保留其余合法操作。未提出方案时等价于独立副本 |

### 输入动作

每行两种写法等价。移动和旋转使用增量，单位不是每秒。页内速度、键位和时钟只属于演示页。

| 简写 | dispatch 的输入对象 | 语义 |
|---|---|---|
| `s.turn(radians)` | `{type:'turn',radians}` | 原地逆时针为正。实际朝向归约到主值 |
| `s.move(forward,right=0)` | `{type:'move',forward,right}` | 本地正前、正右分量，一次合成一段测地线。合长度最多 2。合成超出不多于 8 × Number.EPSILON 时回缩到 2。沿程平行运输视向 |
| `s.guide(id)` | `{type:'guide',id}` | 可选引路，按步行规则即时走到同室操作位并重新朝向。会触发经过的格子，不执行物件动作 |
| `s.use(id,verb)` | `{type:'use',id,verb}` | 在当前格的触及距离内操作。名称以 view.objects 的 verbs 为准 |
| `s.hint()` | `{type:'hint'}` | 取本阶段下一层，最多三层。主工单与夹层独立。暗门已开后改为收件指引 |
| `s.reset()` | `{type:'reset'}` | 只重置本章未完成的部分，撤销待决处置。保留已经验收的结果、阅件、已见提示、朝向和测量 |
| `s.ruler(tool)` | `{type:'ruler',tool}` | 见第 7 节。测量不会授予通行权，不占用主试验 |

**单步结果。** 一般形状为 `{ok,code,text,events}`，成功完成工单时另带 grant。move、guide、cross 可附 moved、blocked。移动命令可合法执行一部分就碰墙，故 ok=true 与 blocked=true 可同时出现。按 moved 而非请求长度播放脚步。guide 受阻时可能已走过一些单元，不能假定失败会把脚步回滚。

```js
const r = s.dispatch({type:'move',forward:0.012,right:0});
// 在新局入口，r 是下面的对象
// { ok:true, code:'move', text:'', moved:0.012, blocked:false, events:[] }
```

**事件顺序。** 先依次返回本步物理触发，再追加动作回执。有效的 move 与 turn 没有额外回执，也不覆盖 last。输入越界等 invalid 仍有回执。view.last 保留最近一次有回执的结果，读取不会消费，也不含 events。事件从本次动作结果直接取。避免每帧把同一段话当作新事件反复播放。

| 类型或 code | 解释 |
|---|---|
| `{type:'cell',cell}` | 在分格档案库或传印间越过一道共边。只有档案库在持有拓纸时按顺序更新角拓。原地转身不产生事件 |
| `{type:'seam',direction,net}` | 跨过配对缝。direction 为 ±1，net 为当前净数。越前口为正，越后口为负 |
| `{type:code,room,chapter,text}` | 非 move、turn 的动作回执。转场使用到达房间，旧房号在结果顶层 from |
| loaded、guide、cross、enter | 进入会话的 last、引路、引导过缝、过普通门。enter 另有 from、to、firstVisit。firstVisit 指首次到达该章节 |
| changed、observation、reset、hint | 改器件、只读或重复提示、复位、下一层提示 |
| clear、secret | 主工单、夹层机关完成。grant 同名。secret 只开门 |
| inscription、artifact、evidence、reread | 石刻、初读普通文书、首取夹层原件、重读。evidence 可来自任一夹层，三份特定附件另看 view.evidence |
| fifth、addendum、printed | 首次拼角、首次接录、传印间试车压样。返回文字，之后重读是 reread |
| pin、unpin、reverse、conceal、reveal、aim | 放钉、撤钉或清空、对调末两钉、藏起点、显起点、留指痕 |
| missing、proposal、cancel、ending | 缺附件、待复核、暂缓、确认交接。ending 另带 ending 字符串 |
| retry、stop、far、locked、unavailable | 机关未合、碰挡块、超距或异格、门闩或资格不足、当前无此动作 |
| blocked、invalid、unknown、near-pin、full、ended | 引路或过缝受阻、输入不合法、目标缺失、测点过近、已满三钉、卷已封 |

## 4　空间字段

点一律是局部庞加莱开圆盘中的 `{x,y}`，x 向右，y 向上。高度 z 是独立的欧氏轴。地面曲率 −1，距离、身位和操作范围全是内在长度。yaw 用弧度，从 +x 逆时针为正。前向单位分量为 (cos yaw,sin yaw)，正右为 (sin yaw,−cos yaw)。出生点不含高度，走查眼高 0.21，地面为 0，墙高和顶高为 0.56。

| 场景字段 | 解释 |
|---|---|
| id、ch、title、kind | r0…r7 为 main，a0…a7 为 vault，spur 为终章侧室。第四章另有 relay，kind 为 annex。对象键应组合 room.id 和 object.id |
| spawn | {p,yaw}。初次前进通常在此入场。返回门可以把人送到其对应门的内侧锚点 |
| cells[] | {id,outline,center,neighbors}。轮廓按逆时针，边界是相邻端点间测地线，末点接首点。一个格为凸区，房间整体可非凸 |
| walls[] | {id,cell,side,a,b,height,material,also?}。side 从 0 起，a 到 b 按墙程贴图。also 表示共墙另一格，一段只画一次 |
| objects[] | {id,name,p,kind,cell,reach}。门另有 gate 和 to。p 是操作站位，未必是被测墙角或机械端部本身 |
| marks[] | type 为 geodesic 时取 a、b，circle 时取 center 和内在 radius。style 为 scale、wire、chain、seam 等。是测绘线，不会阻挡步行 |
| portals[] | 三类分别见下表。端点 a、b 是通道或门的两端，foot 是中心脚点 |
| quotient | 只在 r7。{type:'cyclic-translation',period:2,axis:'x',halfLength:1}。不能直接对圆盘 x 做模运算 |

| kind | 运行方式 | 需要保留的条件 |
|---|---|---|
| transfer | 普通场景交接。门扇占实体墙上宽 0.22 的区间，操作点从门脚往内约 0.128。调用 use(id,'enter') | 不把门从碰撞墙挖掉。gate=none、clear、secret。to 指目标。可选 returnId 是目标的落点物件 |
| aisle | 档案库 15 处共边通道，各有 0.31 宽的真实开口。other 和 otherSide 给出相邻格 | 走过开口触发 cell。不能靠普通过门事件或直接写 cell 代替 |
| identification | r7 配对边。沿 s 正向过前口，ds=−2 回图，wind 加 1。反向相反 | 同一等距变换作用于位置和切向。无墙、无读盘，保留余步与量尺。引导口的 cross 也走实际路径 |

**碰撞。** 人体底面半径 0.032，普通操作半径 0.235，两处引导口各 0.14。用同格和当前图上距离判断 near。交接环各物件触发范围不越识别边。跨缝的最近像可能很近，使用 near 判断能否动手。器械是非阻挡的交互标记，动态道具碰撞未实现。

**重要区分。** `o.distance` 是不考虑墙的底面最短距离，柱面取最近提升。 `o.chartDistance` 是只看当前图的距离。两者都不是导航路径长。引路在当前图中用共边图的广度优先路线与安全的分段测地线，避免代替玩家选择绕行类别。它可能走得比测线长。手动移动与引路最终调用同一个运动内核。

**环口换图。** 设 $a=\tanh(ds/2)$，地面复点 $p'= (p+a)/(1+ap)$，视向加 $-2\arg(1+ap)$。宿主调用 move 后结果已经折回坐标图，不要重复施加 ds。到墙的安全检查先在未折回的邻域展开图完成。走到识别线上和沿线行走都不计净圈。

## 5　视图与触发点

| view() 中的字段 | 用法 |
|---|---|
| chapter、title、room、place、roomKind | 章节索引、章节名、场景 id、地点名、场景类型。a4 显示自己的地点名，仍用第 4 章进度 |
| displayTitle | 建议玩家抬头栏采用这一项。第一章尚未压完第四跨时只显示直角工间，制作目录和调试界面可用 title |
| pose | {p,yaw,cell,wind}。跨场景用 view.room 或 s.pose().room |
| objects | 场景物件加 verbs、distance、chartDistance、near、locked、collected。verbs 是当前规则允许的 {verb,label} 列表，远处也可预览。真正执行要 near |
| job、task、observe、extra | 工单名、当前任务、操作说明和夹层目标。没有附加目标时 extra 为 null |
| mainHints、extraHints、hints | 已请求的主线提示、附试验提示、当前阶段的已请求提示。不得预先把完整 jobs 放进玩家面板 |
| instrument.lines | 已整理的可读仪表，适合无图备选和黑箱测试 |
| instrument.readings、mechanism | 当前值的精确几何及装置状态。用于绘图、动画和诊断。含机制内部信息，试放前不要泄露预判结果 |
| inventory | 现场取阅的文书，元素为 {ch,kind,title,text}。普通记 artifact，夹层记 secret，满额 16 件 |
| evidence、missing | 已取得的三项专门附件，含 observed、limit、reason。终章 missing 是仍缺的章节号数组，其他章节为空 |
| flags | clear、opened、taken、notes、visited 各是长 8 的布尔数组，依次为主线、开暗门、取原件、读普通文书、进入章节 |
| done、opened | 当前章的 clear 和 opened |
| annex、printSlip | 传印间内 annex 为 {id:'L15',complete}，其他房间为 null。附间有自己的一套 mechanism、instrument、hints。done 和 opened 仍表示第四章。printSlip 在首张试车单压好后给出 title、text |
| needleStub | 第二章通过后可以重读的两张针纸，按场内实际走向生成。通过前为 null |
| anglePaper、addendum | 所有权独立于背包数量。未取得为 null。前者含 text、angles，后者含 title、text、rows、notes、blank |
| survey | 自由量尺的点、线、指归和人类可读读数 |
| pending、ending | 当前待确认方案及已确认结局，空时为 null，非空含 id、label、cost、text。呈现待决时只公开代价，确认后再给结局文字 |
| last | 最近一次有动作回执的结果。载入时为 loaded 或 ending，历史文书从 inventory 和 flags 重建 |

**触发器总表。** 只列 verb 标识。各按钮出现的时机随状态而变，实际渲染从 verbs 读取。相同 verb 可以由不同物件使用，例如 v0 的 attach 铺线，desk 的 attach 接录附页。

| 位置 | 目标 id | 可用动作族 |
|---|---|---|
| 各主室 | note、back、next、hatch | note 用 read。门用 enter。序章无 back，终章无 next |
| a0…a7 | record、return | read、enter。取原件后才更新 taken |
| r0 | slab、lamp、front、rear、target、knot | read / fold、sight、inc / dec、test、inc / dec / lock |
| r1 | gauge、v0…v4 | inc / dec / compare / unroll / star，接角用 attach / undo |
| r2 | pin0、pin1…pin4 | 中座 lift / dock / undo / cancel / blank / test，外托 seat |
| r3 | lever0…lever2、brake、cup | 三柄 inc / dec，闸 test / fold，杯 inc / dec / pour |
| r4 | hub、n0…n4、b0…b4 | 总台 map / paper / rub，近库 flip，背架 bind。角拓另外监听实际过格 |
| r5 | rack、ring0…ring2、beacon | 链架 take0…take7 / put / test，量轮 measure / hang / remove0…remove7，窥镜 inc / dec / lock |
| a4、relay | drive、C、S0…3、A0…3、B0…3、return | drive 和 return 使用 enter。轮上用 belt-相邻轮ID、return-all、compare、press、print、sheet。试车成功返回 printed |
| r6 | ruler、comb、joint、film | 两台 inc / dec / read，覆片桌 test，透光板 flip / cw / ccw / lift |
| r7 | stamp、plus、minus、spur、counter | 环七 ink0…ink2 / copy，前后口 cross 或手动穿过，侧门 enter，返程计 paper / check |
| spur | foil、return | ink0…ink2 / verify，回交接环 enter |
| r7 | desk | inc / dec / file。归档后 attach / fold / plan-seal / plan-publish / plan-witness。待决时 confirm / cancel |

### 机关数据速查

- M0 用 pins、rearHit、blocked、hit 区分孔位、真实后架光斑和推算靶点。rear 与 target 为偏距，knot 及 left、right 是绳扣。
- M1 的 path 与 diagonal 是接角索引。显示真实线段端点用 config.vertices，勿连接向内退让的人体站点。未挂线时先显示尺，主线压完第四跨才揭开章名。小图只印已经实测的墙和具有两边读数的角。
- 图纸特例。config.beaconStops 给的是圆盘欧氏半径 ρ，readings.radius 给的是双曲半径 2 atanh ρ。config.track.baseline 是 Klein 图的横坐标，track.a、b 和 cup 仍是公共圆盘点。
- M2 的 leg 为在途托位，loops 与 checks 记录主、附不同纸。读取已闭圈的 rotation、ticks。空中转头不改变轨道。
- M3 的 arms 有 index、angle、ends、shared、type、d1、d2。type 为 cross、limit、ultra。纸上延长用有向端字 shared，不要把无向挡位直接当作朝向。
- M4 的 neighbors 由共边关系构成，flags 是背架印面而非主线 flags。trip 记录当前角拓，spoiled 表示需要换纸。
- M5 的 loc 每卷 −1 在架、0…2 在对应轮、3 在手。rings 中的 slack 已扣掉链长。measured 决定公开读数。stage 是齿条面，验收前不直接给灯位偏差。
- M6 的 view 选 line / angle，probes 用 hinge×5+stud 对应当前组合。绘图用 config.drawing 和 readings.h、s。覆片另画 config.collar 和 readings.overlay。
- M7 的 stamp、base、copy、foil、checked、single、reverseBase 记录盖印、复印和复核。夹具顺序取 readings.marks。ready 为假时遮住未装齐的纸。风向或盖印先后都不替代覆盖层计数。

## 6　存档、回程与结局

```js
const oldRun = globalThis.FP.world.create();
const json = oldRun.serialize();
let newRun;
try {
  newRun = globalThis.FP.world.load(json);
} catch (error) {
  // 在这里保留旧会话，给玩家读档失败反馈。
  console.warn(error.message);
}
```

示例初始存档，坐标为便于阅读做了近似。实际写盘请直接使用 save 或 serialize。

```json
{
  "id": "20261226-fifth-world",
  "version": 1,
  "actions": [],
  "pose": {
    "room": "r0",
    "cell": "floor",
    "p": { "x": 0, "y": -0.35992133666798826 },
    "yaw": 1.5707963267948966,
    "marks": [],
    "hiddenPin": false,
    "aim": null
  }
}
```

**重放。** 存档保存被接受的语义动作和最终位姿。动作行包括 `['u',id,verb]`、`['h']`、`['r']`、`['t',cell]`、`['w',1]` 或 `['w',-1]`。逐帧 move、turn、guide 不直接写入，重要的越格和越缝保留。无状态阅读与失败不重复写入。自由尺作为末态几何数据保存。旧的格式 1 记录允许缺少新加的 marks、hiddenPin 和 aim。

**验证范围。** 载入会重放可用动作、章节、门、相邻单元、圈数、凭据与结局条件，检查末态格、离墙余量、已访问格上的测点与落闸位置。错误类型为 TypeError 或 RangeError。没有记录每帧朝向和脚步，重放物件动作检查所在单元但跳过历史触及半径。它不能证明每一帧都真实走过，也不是防篡改系统。日志和恢复时间随保留的语义动作增长。宿主在外部导入前控制文件大小。走查页拒绝大于 12 MiB 的导入，浏览器本地存储上限由环境决定。

**分支。** 成功 file 后，两种普通处置立即可用。留点要求 taken[2]、taken[4]、taken[6] 全真。打开原件门或读普通文书不计。plan 操作只提出，取消或过门会撤销。确认后当前局所有动作返回 ended，读取和另开副本仍可用。

```js
// seed 取 examples/checkpoints/decision.json 的文件内容
const run = globalThis.FP.world.load(seed);
run.use('desk', 'attach');               // 自选附页
run.use('desk', 'plan-witness');         // proposal
const report = run.use('desk', 'confirm');
console.log(report.ending);              // witness
const alternative = run.beforeEnding(); // 原局保持 witness
alternative.use('desk', 'plan-publish');
alternative.use('desk', 'confirm');
```

演示页把自动存档、手动槽和每种结局最近一次落闸的底稿分开保存。使用 file 协议时，移动文件或更换浏览器后本地槽可能不可见。跨设备请导出 JSON。十个[验收存档](../examples/checkpoints/)由公开输入生成，r0 至 r7 位于各章开场，relay 位于传印间南轮入口，decision 已收齐 16 件、已读第五行、位于交接桌旁，尚未接录附页或选择结局。试车字样属于支线，decision 默认未取。

**试档与正篇。** 发布的 PLAY.html 从封面进入「读取记录 → 制作组 · 分章走查」，可任取同一批内嵌试档。试档只在内存中结算，退出或刷新即丢弃，允许导出成普通存档。回封面后「继续复测」仍是先前正篇。开发页 demo/index.html 直接引用源文件，没有内嵌验收副本。

## 7　量尺、指归与台面实验

| tool | 结果与边界 |
|---|---|
| pin | 当前脚下留一钉，最多三个。两点须相距至少 0.015，预留 1e−12 浮差 |
| undo、clear | 拔末钉或全收。没有甲钉后指痕一并移除 |
| reverse | 三钉齐时交换乙、丙，甲不动，回针换向 |
| hide、show | 没有点时 hide 会先留甲。只有一钉可遮，清掉上次指痕。按 survey.hidden 隐藏地图与场景中的钉 |
| aim | 用当前位姿指回甲钉，最小起点距离 0.05，舍入裕量 10⁻¹²。保存预测姿态，揭开实际方向。误角 delta 为从指痕到目标，正左负右 |

survey.points、legs 为纸上测点与最短测线。每条 leg 给出 length、k、tie、segments、heading、rotation、back、cut。segments 是适合当前基本域绘图的端点对数组，跨缝时可能分两段。cut 仅提示测线穿过实体墙，不能替代带身体半径的导航。三点齐才给 angles、angleSum、rotation 和 winding。非零净圈时 defect 为 null。两条最短线等长时，普通三角取图内支并标 ambiguous，指归的 aim.candidates 列出两支。过普通门清空量尺，跨识别缝保留。

独立调用 `w.field.shortest(room,a,b)`、leg、inspect、homing 时，应传该房间坐标图的点。交接环的输入须位于基本域，费米纵向坐标 s ∈ [−1,1]。求短路只比相邻三份，不能把渲染端的任意复制像直接送来量距。

- `w.instruments.crossing(v.mechanism,{wind:event.net,done:v.done,opened:v.opened},event.direction)` 为单个 seam 事件生成与跨口按钮相同的回话。返回 basis、net、text。basis 的 walk、stamp、copy、reverse 分别以行走总计、初印、取复印时的相对圈数、返程领纸为准。
- `w.instruments.extendRail(index,s)` 用有向端字 0…23 和 0…8 的有限长度返回射线点 p、垂足 foot、带符号垂距 gap、关系 meet 与有限交点里程 cutAt。meet 为 finite、ideal 或 apart。
- `w.instruments.spread(radius,angle,k=-1)` 的支持范围为半径 0…8、夹角 0…π、高斯曲率 −4…0。返回 chord、arc、circumference、area 和横向 Jacobi 因子 width。
- `w.workshop.create(id)` 的 id 取 L01、L06、L08、L09、L11、L14、L16、L17 或 L18。每次启动新会话，.view()、.use(verb) 只影响当张试片。不要将其动作写入战役日志。

## 8　给集成宿主的检查顺序

1. **加载。** 先只挂单脚本。读取 w.levels、s.scene() 和 s.pose()，确认 r0 的 y 约 −0.36、yaw 约 π/2、眼高 0.21。不要把圆盘 y 和屏幕 y 当成同一方向。
2. **输入。** 让同一条移动只结算一次。若沿用世界的导航，宿主传本地切向分量，渲染端只读新姿态。若要换掉导航，须在 C 的适配层保留逐格与逐缝事件及合法终点，当前没有公开任意写 pose 的入口。
3. **器械。** 走到物件，依 verbs 动态建按钮。可同时有多个物件在触及范围，优先明确选中的那个。地图引路后重新取视图，不能自动执行列表首项。
4. **过门。** enter 后替换静态图，清理上个房间缓存与选中项。遇 seam 不切场景，允许相邻复制像。环室相邻副本共享同一 ID 和同一机械状态，交互按实际基本域内站位。
5. **复核。** 用 r1、r2、r4、r7 的入口档逐项检验五直角、回针正负、角拓、净绕。用 decision 检验三案、撤销和副本。再从 r0 走一条无附件路线。
6. **回归。** 源码修改后运行 `node tools/build.mjs`。运行 `node tests/run.mjs` 检查发行物和场景。各组覆盖与未覆盖条件见[验收索引](QA.md)。
