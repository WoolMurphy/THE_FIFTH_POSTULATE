# 第五条公设 · FP.geometry

**数学与几何引擎 1.0.0**　·　任务 `20261226-fifth-math`　·　默认空间 H² × ℝ，水平曲率 −1

**[打开本地研究手册](index.html)**，或直接进入[几何实验台](examples/lab.html)、[五边形迷宫](examples/tiling.html)和 [WebGL2 数值校准](examples/webgl-check.html)。所有页面都能从本目录离线打开，使用本地脚本、SVG 和浏览器原生 MathML。校准页需要可用的 WebGL2 上下文。

将 [geometry.js](geometry.js) 放到游戏的静态脚本目录即可接入。开发时可一起取走 [geometry.d.ts](geometry.d.ts)。运行时无第三方包、构建器、网络或付费服务要求。本模块只注册 `globalThis.FP.geometry`，保留已有的 `FP.renderer`、`FP.world`、`FP.game`。用自带校准场景验收跨模块约定，未修改另外三个项目的文件。

## 第一次使用

普通网页将以下标签放在调用代码之前。经典 Worker 可以用 `importScripts('./geometry.js')`。

~~~html
<script src="./geometry.js"></script>
~~~

Node.js 在本目录用 `const g = require('./geometry.js')` 取得同一对象。下面示例可直接在已加载脚本的页面控制台执行。

~~~js
const g = globalThis.FP.geometry
const player = g.advance(g.pose(), 1)
console.log(player.point.x, player.heading) // 0.46211715726000974  0
console.log(g.distance(g.origin, player.point)) // 约 1
const star = g.closedWalk(2.6, 2, 5)
console.log(star.period, star.at(5).point) // 5  {x:0,y:0}
const rooms = g.createTiling({p:5,q:4})
console.log(rooms.walk(rooms.root,[0,1]) === rooms.walk(rooms.root,[4,4])) // true
~~~

房号相同只说明拓扑终点相同。`walk` 忽略门禁，移动前还要检查 `edge` 和墙段。[接入指南](handbook/integration.html)和[可执行的校准路线](examples/contract.cjs)展示怎样从真实移动得到房号、指针角、准星命中与 GPU 缓冲。

## 五个适合直接试验的问题

| 进入实验 | 试一试 | 对应推导 |
|---|---|---|
| [A 等距行走](examples/lab.html#A) | 选“五角星”后核验浮点转角。整数转数 2/5 与仅存角度小数有不同的闭合性质 | [分类、最短周期、自交和参数窗口](handbook/mechanisms.html#topic-a) |
| [B 镶嵌迷宫](examples/tiling.html) | 在五边形间顺时针走一圈。回到根室的同时指针转过 2π/5。再切换到最短路树 | [离散房号与局部换图](handbook/tiling.html) |
| [C 指针偏转](examples/lab.html#C) | 反向走星形路线，再给出占地和总长度的双重限制。分别读可达值和上界 | [按绕数计面积及逆向构造](handbook/mechanisms.html#topic-c) |
| [D 测量曲率](examples/lab.html#D) | “第四根针”比较近竖直铰链加测前后的外包区间。只有三次机会时另有[自适应选向脚本](examples/three-probes.cjs) | [可辨识性、噪声与拓扑](handbook/mechanisms.html#topic-d) |
| [E 动态净空](examples/lab.html#E) | 复核“三帧漏检”。三个均匀采样时刻都通过，连续检查却能找到穿墙时刻 | [保长约束与整段证明](handbook/mechanisms.html#topic-e) |

## 报告和接口

| 分册 | 内容 | 可编辑原稿 |
|---|---|---|
| [01 数学基础](handbook/foundations.html) | 三种模型、群、测地线、联络、三角学与乘积空间 | [Markdown](docs/foundations.md) |
| [02 五个几何专题](handbook/mechanisms.html) | 轨道、迷宫、指针、曲率反演及变形的命题与反例 | [Markdown](docs/mechanisms.md) |
| [03 正镶嵌与无限迷宫](handbook/tiling.html) | 规范编号、长射线、带门禁的指针最短路与换图 | [Markdown](docs/tiling.md) |
| [04 正八边形的商曲面](handbook/quotient.html) | 配对分类、测距安全范围及同曲率不同粘合的反例 | [Markdown](docs/quotient.md) |
| [05 求交与连续碰撞](handbook/collision.html) | 有限墙、点墙、圆形玩家、同时接触、贴行与净空 | [Markdown](docs/collision.md) |
| [06 接口手册](handbook/api.html) | 参数、返回值、异常行为、范围和可运行用例 | [Markdown](docs/api.md) |
| [07 接入指南](handbook/integration.html) | 渲染、关卡、交互控制与存档的定量校准 | [Markdown](docs/integration.md) |
| [08 独立数学审查](handbook/audit.html) | 另一套数学推导、参考计算、反例和修复记录 | [Markdown](docs/audit.md) |
| [09 验证指南](handbook/validation.html) | 测试分组、精度、长程漂移、浏览器读回与性能实测 | [Markdown](docs/validation.md) |

## 跨模块接入约定

- 默认曲率 `K = -1`，`const g = FP.geometry.create({curvature:-4})` 创建彼此独立的实例。
  `g.k = sqrt(-K)`。地面点都是庞加莱开单位盘中的 `{x,y}`，x 向右，y 向上。
  切向量用对应正交标架中的物理分量，角度自 +x 轴逆时针，弧度。高度 z 为独立真实距离。
- 玩家 `{point:{x,y},heading}`。 `g.move(p,angle,s)` 只返回终点。
  `g.advance(pose,s,offset=0)` 同时平行移动朝向。 `g.turn(pose,angle)` 原地转向。
  `g.distance(a,b)`、`g.bearing(a,b)`、`g.transportAngle(a,b,heading)`、
  `g.log(a,b)`、`g.exp(a,v)`。重合点的方位没有定义。
- `g.toLocal(origin,p,heading=0)` 把相机移至盘心且前方变成 +x，左侧是 +y。
  `g.fromLocal(origin,q,heading=0)` 为逆。先用双精度转换，再上传 GPU。
  `g.toKlein(p)`、`g.fromKlein(q)`、`g.toHyperboloid(p)`、`g.fromHyperboloid({x,y,t})`。
  洛伦兹符号为 `(+,+,−)`，双曲面归一化到 −1。
- 等距变换 `f = g.isometry(point,heading=0,orientation=1)`，`orientation=−1` 表示含反射。
  `g.apply(f,p)`、`g.applyAngle(f,p,angle)`、`g.compose(outer,inner)`、`g.inverse(f)`。
  `g.toLorentzMatrix(f)` 返回行主序的 3×3 矩阵，左乘列向量。
- 墙 `{a,b,id?}` 或 `[a,b]`，墙表可用 `g.prepareWalls(walls)` 预处理。
  `g.raySegment(origin,angle,a,b,maxDistance=Infinity)`、`g.raycast(origin,angle,walls,maxDistance=Infinity)`
  返回包含 `point,distance` 的命中对象或 `null`。
  `g.sweepCircle(start,angle,distance,radius,walls,options?)` 连续扫掠。
  `g.moveCircle(start,angle,distance,radius,walls,options?)` 返回含 `point,rotation,contacts` 的结果。
  实际朝向用 `g.wrapAngle(oldHeading + result.rotation)`，不要把横移的速度方向当成朝向。
- `g.regularPolygon(center,n,radius,phase=0)` 返回逆时针顶点数组，radius 是真实外接半径。
  `g.containsPoint(vertices,p)` 默认含边界，`g.signedArea(vertices)` 逆时针为正。
  `g.tilingMetrics(p,q)` 及 `g.createTiling({p:5,q:4,seed:0})` 提供正镶嵌和拓扑编号。
  每个房间有自己的盘，`t.transition(id,side).transform` 从当前盘指向邻居盘。

## 本地复现与修改

在本目录运行，验证环境为 Node.js 24.19.0。已有打包文件和手册，通常只需第一行。运行 `npm test` 不会安装任何包。

~~~powershell
npm test
npm run audit:math
node examples/contract.cjs
node examples/three-probes.cjs
node tools/precision.cjs
node tools/bench.cjs
~~~

- 运行时由 [src](src/) 下的 15 个源文件生成。改动源码后执行 `node tools/build.cjs`。用 `node tools/build.cjs --check` 检查打包件。测试直接调用发布的 `geometry.js`。
- [tests](tests/) 中的 `*.test.cjs` 都可以单独用 `node --test` 运行。严格类型检查可用 `tsc --strict --noEmit --target ES2022 --module commonjs tests/types.ts`，已用 TypeScript 5.9.3 检查。
- 修改 [docs](docs/) 后才需重新生成离线页面。发布步骤使用 Pandoc 3.12.1，命令为 `node tools/handbook.cjs`。`npm run check` 在测试外再执行 `node tools/handbook.cjs --check`，不同 Pandoc 版本可能输出不同标记。
- 可选 `node tools/serve.cjs` 仅在 `127.0.0.1` 的临时端口提供本目录预览，终端会给出地址，Ctrl+C 停止。页面无后台存储。

## 使用边界

引擎接受有限的严格负曲率，零曲率只用于极限和反演。内部使用以观察者或房间为中心的庞加莱盘和物理正交标架，配合 Klein 直线、洛伦兹表示及离散群计算。半径接近 1 时误差迅速放大。长期存档应保存房号和局部坐标，绝不能从 GPU 的单精度显示位置还原永久状态。

常规碰撞含浮点余量。区间接口的 `inconclusive` 表示证据不足。`provePath` 只判断指定的理想变形和路线。连续滑动、步长上限和初始重叠的处理见碰撞分册。商曲面实验限定为规定的八边形粘合。指定负曲率随时间变化时，系统提供一族静态几何，跨帧惯性与玩家可用速度需要调用方定义。

下一轮接入应先用[同一条短路线](examples/contract.cjs)核对真距离和坐标轴，再在目标显卡重复本地校准。大世界优先以小图跨门推进，单独验证门禁、玩家半径和非平凡拓扑对测量的影响。
