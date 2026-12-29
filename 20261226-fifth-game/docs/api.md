# FP.game 实装 API 与模块交接

版本 1.0.0　·　D / 20261226-fifth-game　·　2026-12-26

[首版交换协议](../FP-CONTRACT.md)保留了立项时的签名、数据类型和可独立转发的示例。本页说明集成版实际调用的入口、兼容范围与例外。几何量仍使用真距离，内部角度为弧度，显示角可为度。`z` 是乘积高度，双曲面时间分量 `t` 绝不能用作高度。

## 从空目录到现场

只玩游戏时打开 [play.html](../play.html)。开发时使用 [index.html](../index.html)，其中列出了唯一脚本顺序。每个源文件都是经典脚本，使用已有的 `globalThis.FP`。浏览器入口最后装入 `src/app.js`，只在找到游戏根节点时启动。不要在同一页面重复装入单文件和分文件版本。

Node 可直接 `require('./game.cjs')`。入口沿用 HTML 声明的顺序，保留已经存在的兄弟模块。导出 `FP.game`。无需 DOM、网络和 npm 包。以下整段可在游戏目录的 Node REPL 中运行。

```js
const game = require('./game.cjs')
const vault = game.Storage.create({storage:null})
const runtime = game.createRuntime({vault})
const s = runtime.library.begin('field')
s.drain().map(event => event.type)           // ['chapter', 'checkpoint']
s.g.step({x:0,y:0}, 0, 1)                  // {x:0.46211715726000974,y:0}
s.advance(1/30, {forward:1})                // 3 个固定物理步
const guide = game.Guide.follow(s, 'front')
for (let i=0; guide && !guide.done && i<500; i++) guide.update(1/30)
s.target()?.entity.id                       // 'front'
s.interact()
s.pending.choices.map(c => c.id)            // ['dec','inc']
s.choose('inc')                             // true
s.closePanel()
const saved = runtime.library.save(s, 'manual1')
const restored = runtime.library.resume(runtime.library.importFile(saved.raw))
restored.world.actions.at(-1)               // ['u','front','inc']
saved.persistent                            // false，本例显式请求内存存储
```

[可运行的完整示例](../tools/example.cjs)含寻路失败处理。`node tools/example.cjs` 会打印源模块名、输入后的读数和可恢复性。初版协议中的最小射线示例与这段现场路径均进入了[分发测试](../tests/distribution.test.cjs)。

## 工程边界

| 工程 | 获取与实装 | D 的适配约束 |
|---|---|---|
| A　FP.geometry | [本地快照](../vendor/geometry.js)，`Motion.create(engine)` | 主版本 1，曲率 −1。探测距离、方位、步长、转运符号、插值和两种投影。完整通过时 `g.source === 'FP.geometry'`，否则为 `'builtin'` |
| B　FP.renderer | [本地快照](../vendor/renderer.js)，`View.create(container, options)` | 接受 `create(canvas,options)` 后有 `setScene,render,resize` 的实现。存在版本号时要求 1.x。对带 `prepare` 的版本先探测孔壁与孔心，失败或 WebGL2 丢失则更换子画布，用 `'canvas'` 视图 |
| C　FP.world | [本地快照](../vendor/world.js)，`WorldAdapter.create(g,world)` | 要求主版本 1、`saveVersion===1`、曲率 −1、`create/load/rooms/navigation` 及当前内容定义。以首次出生、存储与恢复探测入口。主调查 id 为 `field` |
| D　FP.game | [模块代码](../src)和[样式](../styles) | `createRuntime` 装配，`createApp` 启动浏览器。独立外站 id 为 `calibration`，没有 C 时仍提供完整练习 |

`game.createRuntime({geometry,world,renderer,vault,reducedMotion})` 每项可省略。省略前三项会从 FP 取值。显式传 `null` 可以分别测试缺失情况。返回 `{geometry,world,renderer,campaigns,library,bench,homing,issue}`。其中 `geometry` 已是运动适配器，`renderer` 是候选图形模块，实际使用者在创建视图后才能确定。`issue` 记录主调查或实验装置的装配失败信息。模块探测不会触发输入、音频、GPU 或自动保存。

`game.createApp(document,options)` 接受已有的 [宿主 DOM](../index.html) 和上述模块配置，可传 `adaptive:false`。初次进入使用系统的减少动态效果偏好，本地设置优先。返回值在默认启动时挂在 `FP.game.running`。公开 `snapshot()` 返回当前现场的独立拷贝，主菜单返回 `null`。`diagnostics()` 返回输入状态、章节、场地、当前目标、引路、帧数、来源、回退原因、存储与声音状态。`destroy()` 终止时钟、监听和设备资源。自定义宿主只能在自己掌握 DOM 生命周期时重建。

```js
const d = FP.game.running.diagnostics()
console.log(d.mode, d.source, d.scene, d.viewReason)
// 在支持 WebGL2 的首章现场会看到 play、三个 FP 来源、r0 和空原因
```

### 物理和世界

- 公共点是 `{x,y}`，`x²+y²<1`。角度从右向起逆时针增加。`yaw=π/2` 指向上方，`pitch>0` 向上看。`±π` 视为相同方位，存档允许两端点。每个 `Player` 都有 `p,yaw,pitch,eye,radius,vx,vy,heading`。`heading` 是随路径运输的参考针。
- `g.step(p,a,s)` 对应 A 的 `move`，`transport(p,q,a)` 对应 `transportAngle`，`lerp(p,q,t)` 对应 `interpolate`。`klein/fromKlein/hyperboloid` 负责交换坐标。`g.move(player,input,scene,dt)` 返回新位姿。`canStand(p,scene,radius,height)` 只判净空，`preparePassage(scene,radius,height)` 返回可复用的 `(a,b) => boolean` 连续扫掠判定。详见[运动文档](motion.md)。
- 实装主调查使用 `eye=.21`、`radius=.032`、`ceiling=.56`、通常 `reach=.235`、步行 `.46`、奔跑 `.79`。门口和设备有独立限制。外站使用协议默认尺度。不可把两套尺度硬编码成一种。
- `campaign.start() / scene(state) / spawn(state) / describe(state) / valid(state)` 遵循交换协议。`describe` 额外给出 `chapterId,task,observe,extra,hints,readings,arrival` 等可选内容。`campaign.read(state)`、`journal(state)`、`inspect(state,pins)` 用于主调查读数、当前档案与测量。`entrances(state)` 从动作前缀恢复实际到访入口。`beforeEnding(state)` 产生落印前的可继续副本。
- `campaign.act(clonedState,command,player,rebase?)` 接受独立拷贝。外部应用通过 Session 发命令。D 将 `interact` 映射成 C 的 `use(id,verb)` 或先展开 `panel`，`choose` 再复查操作。普通门的 `enter` 是门设备的动作。仅向 C 交付跨格 `{type:'cell',cell}` 与过缝 `{type:'seam',winding:1|-1}` 两类物理通知，第四参数是已经计算好的新位姿。`measure` 仅在明确启用的自定义内容包上派发。当前主调查由 `FP.world.field.inspect` 读取真实表面落钉的地面投影。
- 场景扩展有 `boundary,waypoints,walkSpeed,runSpeed,traceStep,reach,far,marks,quotient`。墙门 `open` 仅代表物理开口，门机 `active` 可表示允许转场。可通行的跨场地门仍由实体门板封闭。`r4` 的内部边直接步行，`r7` 的配对边是周期为 2 的真实双曲平移。副本 `ghost/baseId/sheet` 只用于视线、接触与绘制，不为每个副本创建保管物或谜题。

- `session.description.evidence` 是当前调查已亲取且可复核的附件数组。条目包含 `{chapter,title,observed,limit,reason}`，章节从 0 起。即便总档案里已有另一条路线收集的纸件，交接前复核也只能引用本次携带的材料。
- 设置对象 `game.Profile.settings({highlight:true})` 可选择让准星对准的近处设备整体高亮。默认关闭。此选项只改变提交给视图的选中状态，操作距离、遮挡和落钉规则保持不变。

### Session

`game.Session.create({geometry:g,campaign})` 返回未启动会话。使用 `s.start()` 或 `s.restore(payload)`。需要首访记录的后续章节从 `library.begin(id,chapter)` 进入。`scene`、`description`、`world` 和 `player` 供只读观察。世界的连续相机位置以 `player` 为准。`s.snapshot()` 会把它同步到 C 的序列化位姿。

| 操作 | 结果与边界 |
|---|---|
| `advance(dt,{forward,right,yaw,pitch,run})` | dt 为秒，四个轴限 [−1,1]，run 为布尔，正 right 向右。返回实际消耗的固定步数。`look(Δyaw,Δpitch)` 用弧度。`stop()` 清速度和物理余时 |
| `target()`、`target(max)` | 前者检查可操作性，后者仅按给定射程查找候选，用于远处标签。命中返回实体及射线交点，未命中为 null |
| `interact(assist=false)`、`choose(verb)`、`closePanel()` | 先对准再操作。`pending.choices` 是当前动作白名单。choose 返回是否提交状态变化，打开面板或仅发提示也可能返回 false，应同时读取事件 |
| `hint()`、`select(id)`、`toggleLight()` | 取提示、取出或收起道具、切换光源。`undo()` 与 `reset()` 成功时返回 true |
| `pin(clear=false,surface)` | 清除或按顺序落钉。显式 null 是实际射线未命中。省略 surface 才使用无图形环境的包络射线。返回 `{id,label,p,z}` 或 null |
| `ping()`、`measure({points})` | 冻结一次水平回波，或同步最多三个自由测点。`instrumentSnapshot(settings)` 供观察仪读取 |
| `snapshot()`、`canRestore(data)`、`restore(data)` | 前者深拷贝，后两者依次提供无副作用的可恢复性判断和完整验证后安装。恢复时人物静止，撤销栈清空 |
| `drain()` | 依次取尽事件，最多保留最近 128 个。以帧为单位消费，操作后也应立刻读取 |

`game.Guide.plan(g,scene,player,id)` 返回 `{id,path,length,aim}` 或 null。`follow(session,id)` 与 `traverse(session,sign)` 返回可用的逐步控制器或 null。只调用一次 `update(dt)` 即可推进该帧，不要再调一次 `s.advance`。读取 `done,ok,remaining`，`cancel()` 立即停下。不会自动替玩家使用设备。

### 有序事件

| 类型 | 载荷 | 宿主动作 |
|---|---|---|
| `chapter`、`checkpoint` | 章节 id 与可选 arrival，或无附加参数 | 更新入口索引，批末保存 |
| `panel` | id、title、text、choices，可选 view | 仅展示本次许可的动作。关闭 UI 不会替玩家提交选择 |
| `message`、`notice`、`document` | text，后两者含 title，文件含 id | 短提示、停步阅览或归档。档案内容以纯文本插入 |
| `travel`、`traverse` | 目标 id、spawn、text，或方向 sign | 前者已在会话切场，后者请求引路过缝，必须等身体实际穿越 |
| `pins`、`equip` | pins 或 id | Session 已处理，宿主刷新显示 |
| `sound`、`probe` | 声音 id，或 probe | 交由本地音频与仪器 |
| `achievement`、`ending` | id，结局另有 title、text | 档案按 id 去重，结局锁定继续操作 |

### 渲染与观察仪

`game.View.create(container,{geometry:g,renderer,backend:'auto'})` 接受 `'auto'|'webgl'|'canvas'`。`resize(cssW,cssH,dpr)` 后调用 `render(frame)`。帧含 `scene,player,settings,focusId,time,dt,flashlight`，视野设置为**垂直度数**。B 端使用 `position,yaw,pitch,eyeHeight,fov`，其中 fov 已转弧度。`sight(frame,max)` 求真实外观的首个表面交点，`source,reason,stats` 提供运行信息。`stats.frameMs` 是 CPU 侧准备和提交耗时。结束调用 `destroy()`。点灯可选 `shadow,fixture,spot:{yaw,pitch,angle,inner},scatter,haze`，光锥参数为弧度。见[光照、相机与视线](view.md)。

`game.Instrument.mount(root,{getSnapshot,onClose,onMeasure,laboratory,initialPoints,onLiveChange})` 返回有 `getPoints,refresh,destroy` 的实例。回调 `onMeasure` 提供测点、测量、当前模型、场地和模式。实走时宿主仍按真实物理前进并调用 refresh。`game.Instrument.math` 可在无 DOM 环境做投影、测线、平移、圆周和平行实验。[完整接口与例子](instrument.md)

`runtime.homing` 可调用 `available(session), mark(session), shoot(session), state(session), clear()`。状态独立于普通钉。`runtime.bench?.list()` 给出试片，`open(id)` 返回 `view()` 与 `use(verb)`。常规动作来自 `view().verbs`，宿主另提供 `hint,recall`。L09 沿用 C 的桥脚 `undo`，其余六台由 D 提供最多 24 步的会话内撤销。`Plates.draw(canvas,v,{highContrast})` 作图。详见[七台仪表](plates.md)。

### 本地保存

`Storage.create({storage,now})` 可注入实现 `getItem/setItem/removeItem` 的存储对象和毫秒时钟。`storage:null` 仅用内存。`Storage.encode(payload,'save',generation,time)` 得到可导出的字符串。`Storage.decode(raw)` 返回含 payload 的对象，异常记录会抛出。格式是 `{format:'FP1',sum,data}`，data 是 `{kind,generation,time,payload}` 的 JSON 字符串。sum 只检测偶发损坏。

`s.snapshot()` 固定含 `schema:1,campaign,version,sceneId,world,player,trail,discoveries,pins,points,flashlight,elapsed,selected,hintLevel`。主调查 world 再含 `id,version,actions,pose`，其中 `['u',id,verb]` 是使用，`['t',cell]` 是实走跨格，`['w',sign]` 是过缝，`['r']` 和 `['h']` 是复位与提示。C 重放后才构建场景。D 不接受单独一份 C 动作表作为可导入文件。

`runtime.library` 提供以下入口。

- `begin(campaignId,chapterId?)`、`resume(record)` 返回全新会话。`importFile(raw)` 先用独立会话验证，返回待确认记录。
- `watch(campaignId,expectedRaw?)` 建立自动槽写入基线。`save(s,slot?,expectedRaw?)` 返回 `ok,persistent,raw,conflict,reason` 等字段。`ok` 与 `persistent` 必须分别判断。`read(slot)` 返回 `current,previous,damaged,reason`。`latest()` 优先找最近一次成功保存留下的书签。
- `record(s,event)` 更新章节、纸件、成就和结局。`chapterAvailable(id,chapter)` 复核真实入口。`saveSettings()` 保存设置。`remove(slot,revision)` 删除已展示且版本未变的记录。
- 键名前缀为 `the-fifth-postulate.game.1.`。`auto.field` 和 `auto.calibration` 各自独立，另有 `manual1…4`。`entry.*`、`profile`、`settings`、`resume` 和 `lab.` 加 `L01, L06, L08, L09, L11, L14, L16` 属于辅助信息，独立于导出现场。上限与冲突处理见[架构](architecture.md)。

### 跨入口迁移

`const transfer = game.Portfolio.create(runtime)` 使用与现场相同的目录、校验器和存储后端。调用方应先退出现场。

- `transfer.exportFile() → {raw,count,skipped}`。`raw` 是整册 `FPP1` JSON。只有 `count>0` 时才应下载。`skipped` 是源端跳过的异常槽数。
- `const plan = transfer.preview(raw)` 检查整册后返回 `{count,available,occupied,apply}`。未知槽、重复、载荷无效或混用单份文件均抛错。预览不写入。
- 确认后调用 `plan.apply() → {saved,skipped,temporary,failed}`。计划一次有效，处于预览名单外的槽不会被补写。随后 `runtime.library.refreshProfile()` 再刷新界面。`vault.empty(slot)` 要求所有副本都确认空白，`vault.write(slot,payload,{expectedRaw:null,onlyEmpty:true})` 提交前再检查。跨进程同时写仍可能竞争。
- 档案是一个整体，已存在时不合并。继续位置属于派生数据。个人设置和旧代副本不迁移。见[整册格式和往返样例](portfolio.md)。

## 独立增补页

收卷装置 `FP.game.Supplement` 只出现在 `supplement.html`。使用 `create()`、`select(id)`、`use(verb)`、`read()`、`load(raw)` 和 `save()`。它使用冻结的 C 世界和追加的单独脚本，对主程序的注册顺序、存档目录和解锁条件没有修改。[接口示例和几何依据](supplement.md)

## 替换上游快照

运行与测试只依赖本目录。上游文件齐备时，才在 D 目录手动执行下面的开发命令。不要在其他工程上运行构建，也不要把未验收的新文件混入发布版。

```powershell
node tools/snapshot.cjs math render world
node tools/build.cjs
node --test tests/*.test.cjs
node tests/journey.cjs --all
node tools/controls-review.cjs
node tools/pixels.cjs --full
node tools/playthrough.cjs --all
```

[snapshot.cjs](../tools/snapshot.cjs) 只读取相邻任务的公开入口。A、B 按原始字节装入，C 按 `index.mjs` 声明顺序连接经典脚本。写入 D 的 [vendor 清单](../vendor/snapshots.json)列出路径、文件顺序、版本、长度和 SHA-256。`build.cjs` 在内联前重新核对清单。上游即使不改版本号也可能改变行为，发布必须同时固定清单及单文件摘要，并以实测作为接入条件。协议没有承诺未验证的 1.x 文件能直接互换。
