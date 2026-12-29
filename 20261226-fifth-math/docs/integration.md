# 接入指南 · 渲染、关卡与交互

本目录只注册 `globalThis.FP.geometry`。其他系统可先把 [geometry.js](../geometry.js) 复制到自己的静态目录，或直接用相对路径引入。所有下列片段围绕同一条可运行路径编写。[examples/contract.cjs](../examples/contract.cjs) 用本地校准墙、视线和规则房间模拟三个调用方，不依赖它们的最终实现。

## 1　先用可复现的路线对齐坐标

在任务目录执行

~~~powershell
node examples/contract.cjs
node --test tests/contract.test.cjs
~~~

默认 $K=-1$，`{5,4}` 正镶嵌，玩家从根室中心面向边 0，半径 0.15，门的真宽 0.72。前进一个房间中心距，换入邻室，再观察房内的校准墙。示例中将门外侧也纳入碰撞候选。

| 检查点 | 本地样例结果 | 如何定位问题 |
|---|---:|---|
| 走出根室 | 1.2537393258123561 | 若只走约 0.556，误把盘半径当作真实弧长 |
| 玩家与点射线的目标室 | `F1/5/4/c` | 检查朝向基准、边号、是否用了反方向换图 |
| 指针方位减玩家方位 | 0.25 弧度 | 检查是否把玩家的主动转角也加给了道具 |
| 眼点到校准墙 | 0.5 | 交点在墙的弧长比例 0.5 处，NDC 约 $(0,0)$ |
| 眼点到画面底边中央所见地面 | 3.24 | 眼高 1.62，垂直视场 $\pi/3$，零俯仰 |
| 两个 GPU 端点 | $(0.544721,\mp0.304520,1.178751)$ | 使用局部单位双曲面，顺序是 $x,y,t$ |

真实环境的相邻图未必把横跨后的玩家留在中心。存档至少保留 `{id,point,heading,pointer}` 及镶嵌符号、种子、父边算法、环概率、世界修订号和当前 $K$。若允许主动旋转，还要独立保存指针是否处于被动运输状态。指针若记录整周数，须另外保存展开角与路径依据。

## 2　面向实时渲染

### 2.1　相机、视线与参考命中

~~~js
const g = globalThis.FP.geometry
const eye = {x:0, y:0, z:1.62}
const camera = g.product.camera({
  position:eye, heading:0, pitch:0, roll:0, verticalFov:Math.PI/3, aspect:16/9
})
const d = camera.ray(0,-1)
const floor = g.product.rayPlane(eye,d,0,8)
console.log(floor.distance, camera.project(floor.point).y) // 3.24, 约 -1
~~~

鼠标以左上为原点时，用画布的显示矩形换算
$x=2(X-X_{\mathrm{left}})/W-1,\ y=1-2(Y-Y_{\mathrm{top}})/H$。若采样物理像素中心，加半像素后再除以**同一种像素单位**下的尺寸。射线长度、深度和水平投影长度是三个不同量。透视除法用对数向量的前向分量。距离雾、视距和跨物体最近命中用三维射线弧长。地面射程是三维弧长乘水平分量模。

设眼点已通过保向等距变换移到盘心，$V$ 是**同一局部标架**中归一后的方向。三维弧长 $s$ 处的盘点、高度为

$$
h=\lVert V_{xy}\rVert,\quad
p(s)=\tanh(khs/2)\frac{V_{xy}}h,\qquad z(s)=z_0+s V_z .
$$

$h=0$ 时直接取 $p=0$。以下 GLSL ES 3.00 函数只示范几何换算，调用者负责精度、曲面相交、剔除及着色。参数 `k` 为正。GPU 上的盘点不能作为 CPU 物理的永久位置。

~~~glsl
vec3 pointOnProductRay(vec3 v, float s, float k, float eyeZ) {
    float h = length(v.xy);
    float x = 0.5 * k * s * h;
    float factor = abs(x) < 1.0e-3
        ? 0.5 * k * s * (1.0 - x*x/3.0)
        : tanh(x) / h;
    return vec3(v.xy * factor, eyeZ + s * v.z);
}
~~~

小参数分支为 $\tanh(x)/x=1-x^2/3+O(x^4)$，阈值处首个遗漏相对项约 $1.34\times10^{-13}$，低于普通单精度量化。半径接近 1 时径向损失会远大于这项截断误差。此处只作 CPU 数学接口示例，未替渲染模块决定任何 shader 管线。

### 2.2　两条一致的观察路径

- **世界图。** 在当前房间图里保留所有 CPU 点。传入真实眼点及其真实朝向给 `product.camera`。`rayWall` 也用世界图墙。
- **观察者图。** `createView(eye,heading)` 把眼点投到盘心、前方投到 $+x$，再在 `{x:0,y:0,z:eye.z}` 创建 `heading:0` 的相机。俯仰、滚转保留。所有世界点和方向用同一观察变换。不要再次扣除世界朝向。

~~~js
const eye2 = {x:.23, y:-.08, z:1.62}
const h2 = .72
const a = {x:-.17, y:.2}, b = {x:.31, y:.07}
const view = g.createView(eye2,h2)
const gpu = new Float32Array(8)
view.pack([a,b],{format:'hyperboloid', output:gpu, offset:0, stride:4})
gpu[3] = 0
gpu[7] = 2.7
console.log(gpu.length) // 8，每条记录为 x, y, t, z
~~~

图元端点用什么格式取决于下一次运算。测地线自身在 Klein 盘里是直线，线段的欧氏分数仍不是真弧长分数。屏幕投影不是全局 Klein 投影，墙顶和墙底在屏幕上也未必是直线。要验证一块墙，可先对比少量像素的 `product.rayWall`，再决定解析求交或自适应细分。纹理的水平量取墙段真弧长或其归一化比例 `u`，竖直量取 $z$。多个面共边时采用统一采样点，避免各自舍入。

**远处方向的打包。** `format:'logSplit'` 输出 $x_h,y_h,x_l,y_l$。$x_h$ 为最接近 $x$ 的 `Float32`，$x_l$ 为 $x-x_h$ 转为目标数组精度，$y$ 同理。高低位拆分只表示观察者图中同一根对数向量。可配合保留低位的算术、局部重建或高精度回读。在两个大而相近的量相减时，先求高位差、低位差再合并可以保留小位移。若第一步便在单精度中直接做 `hi+lo`，通常等价于只用高位。两根对数向量相减也不等于其终点的固有位移，位置比较仍须使用正确的度量。[误差探针](validation.md)单独衡量存储误差，没有假定实际 GPU 会自动执行双精度算法。

~~~js
const split = view.pack([b], {format:'logSplit',output:new Float32Array(4)})
const local = g.exp(g.origin,{x:split[0]+split[2],y:split[1]+split[3]})
console.log(g.distance(b,view.fromLocal(local))) // 约 0
~~~

### 2.3　矩阵方向

`toLorentzMatrix` 使用行主序、列向量，时间分量最后。若调用 WebGL 的 `uniformMatrix3fv(location,false,data)`，数据按列排。下面转换把矩阵存储顺序调整一次。未改变数学上的作用顺序，亦未把双曲面的 $t$ 当作普通高度。列序与 `transpose=false` 的要求参见 [Khronos WebGL 规范的矩阵接口](https://registry.khronos.org/webgl/specs/latest/1.0/#5.14.10)和它引用的 [OpenGL ES 2.0 §2.10.4](https://registry.khronos.org/OpenGL/specs/es/2.0/es_full_spec_2.0.pdf#page=47)。

~~~js
function columnMajor(m) {
  return new Float32Array([m[0],m[3],m[6], m[1],m[4],m[7], m[2],m[5],m[8]])
}
const gpuMatrix = columnMajor(g.toLorentzMatrix(g.isometry({x:.1,y:.2}, .7)))
~~~

尽量在 CPU 以双精度做观察者换图和必要的跨房间组合。长程洛伦兹推进在单精度中容易把两个大数相减，导致时间样向量的范数不再可靠。不能通过把越界点强行缩回圆盘来恢复正确位置。用 `precision` 检查局部位置量级，缩小批次的可见范围，或切到新的房间局部图。

### 2.4　让 WebGL2 回答这两条约定是否一致 {#gpu-test}

打开[本机数值校准页](../examples/webgl-check.html)。它把 §2.1 的 GLSL 函数原样编进顶点着色器，并把 §2.3 的列主序矩阵乘到独立的双曲面点上。通过变换反馈捕获两个 `vec3`，禁用光栅化后用 `getBufferSubData` 读回。未请求任何扩展。缓冲区接口和着色语言见 [Khronos WebGL 2.0 规范](https://registry.khronos.org/webgl/specs/latest/2.0/)与 [GLSL ES 3.00 的精度规定](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf#page=60)。

- 每个输入点先写 `Float32Array`。前四个分量为局部单位方向和真弧长，后三个为洛伦兹 $(X,Y,T)$。顶点步幅 28 字节，两个属性偏移 0 和 16 字节。输出分别为庞加莱点加高度、换图后的双曲面点。
- CPU 参考用 `product.rayAt` 和 `apply`，不把 GPU 的舍入结果当作基准。测试分支包括零路程、正负竖直、近竖直、小参数切换、一般斜视、三种曲率及两种矩阵定向。
- 校准页首表只判定 $ks\le5$ 的固定样本。第二表专门保留超出局部盘安全范围的结果。出现半径 1 时，沿该方向的有限距离已经无法从这个单精度点恢复。需要换图、重算或传递局部对数量，不能把点钳回盘内当作命中。
- 浏览器若没有提供 WebGL2，上方会明确说明未执行。回读会同步等待少量测试数据，仅供开发期校准。真实画面和硬件性能留给渲染模块验证。

本次内置浏览器实际回读了 432 个局部样本，盘点差、绝对高度差、$k$ 倍水平距离误差、矩阵换图盘点差的观察最大值依次约为 $8.42\cdot10^{-8},8.40\cdot10^{-7},3.64\cdot10^{-6},2.09\cdot10^{-7}$。远距轴向样本 $k=1$ 时，$s=14,16$ 分别反算为 $14.070582,16.230067$，$s=18$ 首次观察到盘边界。这些读数包含该实现的着色器数学函数和上传舍入，不能据此给所有驱动或视线设同一硬阈值。

## 3　面向关卡设计

### 3.1　房号、门号和几何缓存

每一间房都有同一套局部墙端点。几何展开时用 `cover` 或 `patch` 取得从各局部盘到当前盘的 `room.transform`，用 `apply` 映射端点。实际穿门方向相反，由 `transition(id,i)` 给出。某一房间不会因为采用另一条生成路径而获得新编号。

~~~js
const atlas = g.createTiling({p:5,q:4,parentMode:'canonical'})
const around = atlas.walk(atlas.root,[0,1,1,0])
const front = atlas.edge(atlas.root,0)
const off = atlas.edge(front.id,front.back)
console.log(around === atlas.root, front.key === off.key) // true true
~~~

1. **持久层。** 用 `(世界版本,房号)` 存每室状态。用 `edge.key` 存门锁、断电等共享边状态。若两门框需分别编号，可按较小房号一侧的边方向定义门框 0 和 1。
2. **布局层。** `edge.open` 是基础生成结果。额外门禁必须对两侧查询同一共享状态。`shortestPath` 走的是全开图。关门后另做图搜索，或使用 `neighborhood` 的 `passagesOnly:true`。业务门禁与基础生成不同的情况需要调用者自行过滤。
3. **几何层。** 以 `edge.key` 去重，同一墙只建立一次。居中门宽 $W$ 由 $f=(1-W/L)/2$ 确定两门框，沿墙调用 `interpolate(a,b,f)` 和 `interpolate(a,b,1-f)`。真实门宽取决于真弧长。完整实现见 `wallPatch`。
4. **覆盖层。** 当前圆心为 $P$，本次移动上限 $s$，半径 $r$，允许解嵌 $c$。墙查询需要覆盖至少 $s+r+c$ 加工程余量。若复用上一次以 $P_0$ 为中心的缓存，还需加上 $d(P_0,P)$。别只看开门图，隔着薄墙的邻室也可能与身体的邻域相交。
5. **换图层。** 房号变化、墙端点移动、曲率实例更新或门切换时重建 `prepareWalls`。静态墙表在多个查询间可复用。使用 `maxRooms` 控制局部展开预算，超出时缩短视距或分段，在新局部图重建。

当前的 `t.traceGeodesic` 直接检查 `t.edge` 所定义的门和统一门宽。额外可交互门禁未注入该追踪器。若自定义门禁，可按几何穿越记录检查每个 `crossing` 的 `from,side,point`，按真实横向位置截断。实体碰撞必须仍以实际墙段为准。

### 3.2　把谜题量换成几何输入

| 目标 | 推荐调用 | 验收量 |
|---|---|---|
| 有理旋转数的五角星 | `closedWalk(.8,2,5)` | 5 步闭合，5 对严格交叉，最后姿态与最初一致 |
| 某个无歧义的指针偏转 | `regularForHolonomy(origin,5,-π/2)` | 路线有向面积 $\pi/(2k^2)$，真实行走后主值 $-\pi/2$ |
| 在规则房间里按圈数配角 | `holonomyLattice(5,4,'dual')` | 可达主值为 $2\pi/5$ 的整数倍。门必须允许环路 |
| 用闭合误差量曲率 | `inferClosure(1,4,d)` | 共同转角 $\pi/2$，$K=-1$ 时 $d\approx0.87446$ |
| 无刻度转台 | `inferThreeStep(1,d2,d3)` | 两次转角须相同，回测必须在同一提升内 |
| 改变曲率但锁定一间凸室墙长 | `curvaturePlan({mode:'fan',…})` | 附加门框、路径样点，校验每一条危险墙的全程净空 |

纯图连通性不足以保证身体可通过。若相邻正房间只有居中门，其余墙完整，中心连线到墙的净空是 $\min(W/2,\text{connectorClearance})$。在这个值之外另留游戏容差。复杂室内物件要加入真实墙表重新验证。专题证明和限制见[迷宫](tiling.md)、[指针与反演](mechanisms.md)。

## 4　面向交互和存档

### 4.1　输入、折线与指针

~~~js
function stepLocal(state, relative, distance, radius, walls, lookDelta) {
  const facing = g.wrapAngle(state.heading + lookDelta)
  const m = g.moveCircle(state.point, facing + relative, distance, radius, walls)
  if (m.status === 'unresolved') return {state, movement:m, committed:false}
  const next = {
    ...state, point:m.point, heading:g.wrapAngle(facing + m.rotation),
    pointer:g.wrapAngle(state.pointer + m.rotation)
  }
  return {state:next, movement:m, committed:true}
}
const tick = stepLocal({point:g.origin,heading:0,pointer:.4},Math.PI/2,.2,.1,[],.1)
console.log(tick.state.pointer, tick.state.heading) // 约 0.4, 0.1
~~~

示例采用先转视线后移动。`relative=π/2` 是左移，后退可选 $\pi$ 与非负长度。角点的速度投影不会主动扭动指针。若只从起点向终点直接运输，会漏掉滑动折线与最短弦之间的面积。`m.rotation` 已计入解嵌。解嵌若是读档修复，关卡可以单独选择是否把这段物理偏转计入谜题。

- `blocked` 停在接触位，丢弃被挡分量。`limit` 可在预算允许时继续 `pending`，方向使用 `travelHeading`。`unresolved` 保留上一已确认的合法姿态，并记录墙号以便诊断。
- 一次移动、关闭门和改曲率的顺序会改变结果。本示例使用静态几何快照完成一次移动，之后再处理变更。若门在同一帧扫过身体，需另加时间相关的碰撞逻辑。
- 到达确切门缝时，坐标可同时属于两室。持有入射房号和接触边，按下一次真实运动的出射方向决定换盘。顶点扇区不能靠数组的先后次序打破平局。`contract.cjs` 为使验收明确，仅提交唯一内部归属，边界时抛出诊断。

### 4.2　跨盘与回放

~~~js
const seam = g.move(g.origin, 0, atlas.metrics.inradius)
const cross = atlas.transition(atlas.root,0)
const nextPose = g.applyPose(cross.transform,g.pose(seam,0))
const nextPointer = g.applyAngle(cross.transform,seam,.25)
console.log(g.wrapAngle(nextPointer-nextPose.heading)) // 约 0.25
~~~

在新盘中保存 `nextPose` 和 `nextPointer`。坐标系本身的旋转并非玩家主动转身。若沿已知路段依次跨多扇门，使用每一次穿过的方向或从 `cover` 候选图取得目标变换的逆。千万不要把同一次换图同时加入平行移动记录和画面朝向两次。

长距离点射线可单独用 `traceGeodesic`。存初始射线和带弧长的跨边序列，在较早位置恢复时从同一初值追到指定参数。仅对房号回退，逆序取每个事件的 `back` 即可。若只保存终点和末端角，重新发射时横向误差约受 $\sinh(ks)/k$ 放大。关卡不宜把这种数值分歧伪装成拓扑异象。

### 4.3　从碰撞终点提交局部坐标

若移动前后都在同一片展开图，可以把 `moveCircle` 的终点送给 `t.recenter`。下例把路径运输和图表旋转分开，足以验证朝向与自由指针相互独立。缝带或资源耗尽时交回诊断，由上层保留原状态和待处理的合法运动结果。长期存档仍用房号与局部坐标。

~~~js
function commitInterior(t,state,movement) {
  if (movement.status==='unresolved') return {committed:false,state}
  const chart=t.recenter(state.id,movement.point)
  if (chart.status!=='interior') return {committed:false,state,chart,movement}
  const phase=movement.rotation+chart.rotation
  return {committed:true,chart,state:{...state,id:chart.id,point:chart.point,
    heading:g.wrapAngle(state.heading+phase),pointer:g.wrapAngle(state.pointer+phase)}}
}
{
  const state = {id:atlas.root,...g.pose(),pointer:.25}
  const move = g.moveCircle(state.point,0,atlas.metrics.centerDistance,.1,[])
  const done = commitInterior(atlas,state,move)
  console.log(g.wrapAngle(done.state.pointer-done.state.heading)) // 约 0.25
}
~~~

这个小例故意用空墙表。投入关卡前，把实际门框和障碍交给 `moveCircle`。`recenter` 不知道哪些门开放，只有对合法运动终点换图才有物理意义。若要在缝带中继续移动，展开缓存需要覆盖当前点在带内的位置偏差。不要把可能略在室外的缝带点直接作为 `cover` 的中心。

## 5　版本、坐标图和时间边界

- 共享实例的方法是无状态几何计算。只读的镶嵌对象可持有内部缓存，房号仍由确定算法得到。准备墙句柄、函数和实例不能作为跨 Worker 的存档。传原始数据，在接收端重建。
- `plan.at(t)` 的 `headingDeltas` 以初始帧为基准。手持物件若附着在材料点上，应加一次当前总增量，或加相邻两次总增量之差。自由飞行物不受这个约定约束。
- 版本 1 的约定是完整负曲率地面乘普通高度。默认实例不包含任意识别的商面、局部曲率场、门户带的时空动力学或三维刚体系统。换图是等距坐标转换。自定义传送门的额外角度、奇偶性和拓扑标记应独立保存。
- 细节索引见[接口手册](api.md)，可复现实验及剩余风险见[验证指南](validation.md)。
