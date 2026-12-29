# 《第五条公设》模块交换协议 1.0.0

2026-12-26 · 任务 20261226-fifth-game · D 端第一版冻结提案 · UTF-8

此文件可单独转发给 A、B、C。D 在自己的目录承担适配，其他模块可以保留已发布的原生 API。请提供一个无需联网的浏览器入口、版本、极小调用示例和已知数值边界。此文描述 D 内部统一接口，不能据此推断其他工程已经实现了所有接口。

## 1　装载及坐标

- 普通浏览器脚本或预打包后的同等脚本，加载顺序为几何、渲染、世界、游戏。仅在 `globalThis.FP ??= {}` 下分别添加 `geometry`、`renderer`、`world`、`game`。各自声明字符串 `version`。勿重置 FP，勿自行开始帧循环、抓取输入或持久化其他模块状态。D 的适配层负责能力探测。主版本变更需要显式适配，次版本允许新增可选字段。
- 公共 Point 为 `{x:number,y:number}`，曲率 −1 的庞加莱开单位盘，右 +x，上 +y，竖直世界高度 +z。盘上长度元 `2|dp|/(1−|p|²)`。数值必须有限，推荐每个静态场景及玩家可达区域满足 `|p|≤0.995`，超大世界分局部图。不同场景的点不得直接插值或连轨迹。CPU 为 JS Number，GPU 在局部化之后单独打包。
- 角度以 +x 为零，逆时针弧度，标准化到 [−π,π)。向右是 yaw−π/2。俯仰 pitch 正向上。距离、速度、圆柱半径、墙段宽度和坐标 z 用真实单位，时间为秒。屏幕 y 向下仅在最后投影时处理。唯一以度表示的设置为用户界面垂直视野 fov，投影入口转换为弧度。
- H²×R 两点间距 `hypot(dH(a,b),Δz)`。从眼睛出发总路程 s 处，地面推进 `s cos(pitch)`，高度为 `floor+eye+s sin(pitch)`。视线、测距和点击使用同一条射线。

## 2　A → D 几何与运动

A 已发布的原生方法可直接接入 `FP.game.Motion.create(FP.geometry)`。A 不必承担玩家逻辑。

```ts
type Point = {x:number, y:number}
type Pose = {point:Point, heading:number}
interface Geometry {
  version:string
  curvature:number                         // -1
  distance(a:Point,b:Point):number
  bearing(a:Point,b:Point):number           // 重合时由调用者规避
  move(a:Point,angle:number,s:number):Point
  transportAngle(a:Point,b:Point,angle:number):number
  interpolate(a:Point,b:Point,t:number):Point   // t ∈ [0,1]，真实弧长比例
  toKlein(p:Point):Point
  fromKlein(k:Point):Point
  toHyperboloid(p:Point):{x:number,y:number,t:number}  // x²+y²−t²=−1, t>0
}
type Player = {
  p:Point, yaw:number, pitch:number, eye:number, radius:number,
  vx:number, vy:number, heading:number
}
type Controls = {forward:number,right:number,run:boolean,walkSpeed?:number,runSpeed?:number}
```

- 默认眼高 0.62，身体高 eye+0.10，半径 0.095。vx、vy 是当地共形正交标架中的物理速度。heading 为观察仪独立参考方向。沿每段实际路径平行移动朝向、速度和参考方向，鼠标旋转仅影响相机。旋转输入在移动前消费。
- D 的 `g = FP.game.Motion.create(geometry?)` 提供 distance、bearing、step、transport、lerp、klein、fromKlein、hyperboloid、closest、wallDistance、wrap。step 对应 A.move，transport 对应 A.transportAngle，lerp 对应 A.interpolate。
- `g.move(player,controls,scene,dt) → 新 Player`。forward 与 right 在 [−1,1]，默认步行 1.1，奔跑 1.95。模拟常规固定步 1/90 s。用墙段及端点、实体圆柱判定，与接触面相切滑行。`g.canStand(p,scene,radius)` 验证净空，封闭边界的内部判定由关卡负责。
- `g.wallRay(p,yaw,walls,max) → {wall,point,distance,u} | null`，地面距离，u 为从 a 至 b 的弧长比例。`g.ray(player,scene,max=2.1) → {entity,point,z,distance} | null` 返回无遮挡可操作目标。`g.sight(player,scene,max=8) → {kind,id,point,z,distance} | null` 返回首个墙、实体、地面或天花板命中，kind 为 wall / entity / floor / ceiling，距离含高度。

## 3　C → D 场景、状态和命令

```ts
type Wall = {
  id:string, a:Point, b:Point, bottom?:number, top?:number,
  material?:'concrete'|'panel'|'metal'|'door'|'glass'|'tile',
  label?:string, open?:boolean, solid?:boolean
}
type Entity = {
  id:string, p:Point, radius:number, bottom:number, top:number,
  kind:'item'|'door'|'console'|'document'|'beacon'|'switch'|'exit'|'prop'|'lamp',
  label:string, interactive:boolean, solid?:boolean, hidden?:boolean,
  active?:boolean, color?:string, code?:string
}
type Light = {p:Point,z:number,color:string,intensity:number,radius:number}
type Scene = {
  id:string, title:string, revision:number, floor:number, ceiling:number,
  walls:Wall[], entities:Entity[], lights:Light[]
}
type Spawn = {p:Point,yaw:number,pitch?:number}
type Chapter = {id:string,title:string,summary:string}
type Mark = {id:string,p:Point,label:string}
```

- 同一场景的 id 唯一且跨读档稳定，文本作为纯文本。a≠b，墙面是连接两端的有限测地线 × 高度区间，缺省从 floor 到 ceiling。open=true 表示整段移除。solid=false 为无阻挡装饰，若需透明实体请单独约定视觉与射线规则。门由独立墙段和门侧可操作实体组成，开启更新 open 和 revision。不要把开关埋进门后。
- 实体为双曲圆盘 × 世界高度区间，top>bottom，radius>0。hidden 完全退出显示、碰撞和交互。仅 solid=true 的实体阻挡移动。active 表示通电，interactive 表示可操作，两者独立。灯色和实体色为 #rrggbb 字符串，强度非负，半径为真实正数。照明衰减属渲染选择。
- 典型房间 floor=0，ceiling=1.55。建议交互台半径 0.115–0.20，top 0.72–0.95，门宽 0.50–0.85。每场景需一处有效出生点。不同场景切换由明确事件触发，提供下一出生点或等距变换后的位姿。
- D 接收的世界适配器使用以下纯数据边界。WorldState 由世界自定，为 JSON 安全数据。D 负责相机、控制、档案、时间、持久化和撤销。一次命令返回完整新状态及有序事件，拒绝时保持原状态，禁止在预览或渲染中更新剧情。

```ts
type Command =
  | {type:'interact',id:string,item?:string}
  | {type:'choose',id:string,choice:string}
  | {type:'hint',level:number}
  | {type:'enter',id:string}
  | {type:'measure',points:Point[]}
type Effect =
  | {type:'message',text:string}
  | {type:'document',id:string,title:string,text:string}
  | {type:'panel',id:string,title:string,text:string,choices:{id:string,label:string}[]}
  | {type:'sound',id:string}
  | {type:'achievement',id:string}
  | {type:'travel',id:string,spawn:Spawn}
  | {type:'ending',id:string,title:string,text:string}
interface Campaign<State> {
  id:string
  version:string
  chapters:Chapter[]
  start(chapterId:string):State
  scene(state:State):Scene
  spawn(state:State):Spawn
  describe(state:State):{objective:string,inventory:{id:string,label:string}[],marks:Mark[]}
  act(state:State,cmd:Command,player:Player):{state:State,effects:Effect[]}
  valid(state:unknown):boolean
}
```

C 可提供相当的查询、reduce、序列化 API 或单独可读的关卡数据与解谜条件。若有特殊输入、传送门、配对边、目标判定容差或连续触发区，请在原生文档给出具体示例，由 D 转译。提供一条可验证的非调试通关路径有助于回归测试。

## 4　D → B 帧接口

```ts
type Frame = {
  scene:Scene, player:Player, time:number, dt:number, flashlight:boolean,
  focusId:string|null, settings:{
    fov:number, brightness:number, quality:'low'|'medium'|'high',
    reducedMotion:boolean, highContrast:boolean
  }
}
interface View {
  source:string
  resize(cssWidth:number,cssHeight:number,dpr?:number):void
  render(frame:Frame):void
  destroy():void
}
```

D 使用 `FP.game.View.create(container,{geometry:g,renderer:FP.renderer,backend:'auto'|'canvas'|'webgl'})`。由 View 管理其子 canvas，B 可以只提供 canvas 渲染器。输入场景只读，几何缓存至少以 scene.id 和 revision 区分，状态回滚与读档也要失效。视角控制、帧循环、HUD、指针锁由 D 统一持有。B 如需水平视野，请用 `2 atan(aspect tan(fovY/2))`。请标明支持的墙、圆柱、灯光数量及 GPU 功能要求，不能静默丢弃有碰撞的墙。

## 5　存档及观察仪

- 逻辑载荷 v1 包含 `{schema:1,campaign,version,world,player,trail,discoveries,pins,points,flashlight,elapsed}`，可选扩展项不改变已有字段含义。campaign 为内容包 id，version 为内容包版本。world 仅存世界状态，scene、GPU 资源、计时器、锁、回调及 DOM 节点从不序列化。D 独自持有封装、时间戳、校验和、本地命名空间和保存槽。
- 读档先构建候选世界、校验版本、坐标、数值域和出生净空，再一次性替换。无有效存储时可在当前页面游玩。切换场景清除旧轨迹和测量线，保留跨章节档案。撤销按有意义的交互记快照，不按帧记录。
- `FP.game.Instrument.mount(root,{getSnapshot,onClose,onMeasure,laboratory,initialPoints})` 返回 `{destroy(),getPoints()}`。快照 `{scene,player,trail:Point[],discoveries:Mark[],pins:Mark[],settings}`。onMeasure 返回 `{points,distance,angle?,mode,...}`，距离为地面 AB，角为 ∠ABC 弧度。实体测距须另记高度。Tab 打开仪器暂停行走，相机不被地图拖拽改变。

## 6　最小交换示例

```js
const g = FP.game.Motion.create(FP.geometry)
const p = {x:0,y:0}
const a = {x:0.4,y:-0.15}, b = {x:0.4,y:0.15}
const scene = {
  id:'cal', title:'校准间', revision:1, floor:0, ceiling:1.55,
  walls:[{id:'hatch',a,b,material:'door',label:'隔离闸'}],
  entities:[{id:'s1',kind:'switch',label:'联锁',p:{x:0.22,y:0},
    radius:0.12,bottom:0,top:0.8,interactive:true,solid:true}],
  lights:[{p,z:1.2,color:'#96ddd2',intensity:0.9,radius:2}]
}
const player = {p,yaw:0,pitch:0,eye:0.62,radius:0.095,vx:0,vy:0,heading:0}
g.step(p,0,1)                // {x:0.46211715726000974,y:0}
g.ray(player,scene,2.1).entity.id  // 's1'
```

本例仅供接口探测，实际可行走关卡需封闭外边界。缺少 A、B、C 任一交付时，D 分别使用独立几何实现、软件视图、本地校准关卡，并在集成报告记录实际来源。
