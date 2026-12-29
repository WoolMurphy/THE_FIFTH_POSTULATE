# FP.geometry 接口手册

**《第五条公设》· 20261226-fifth-math · 1.0.0**

[引擎单文件](../geometry.js) · [完整类型定义](../geometry.d.ts) · [接入指南](integration.md) · [可运行联调](../examples/contract.cjs) · [数学推导](foundations.md) · [验证指南](validation.md)

## 1　加载、单位和错误

~~~html
<script src="./geometry.js"></script>
<script>
  const g = globalThis.FP.geometry
  const player = g.advance(g.pose(), 1)
  console.log(player.point.x) // 0.46211715726000974
</script>
~~~

以上路径假设页面与 `geometry.js` 同级。Node 用 `const g = require('./geometry.js')`。引擎不访问 DOM、计时器、网络或文件。注册时保留 `globalThis.FP` 对象和其他模块，写入 `geometry` 属性。每个实例只读，函数可解构使用，模块之间无需共享可变状态。TypeScript 项目用 `import g = require('./geometry')`，网页脚本的项目可在声明文件中引用 `geometry.d.ts`。

| 类型或字段 | 约定 |
|---|---|
| `Point` | 庞加莱开单位盘 `{x,y}`，无量纲。$x$ 右、$y$ 上。Klein、理想点虽同名字段却不能混用 |
| `Vec2` | 该点正交单位标架中的物理分量 `{x,y}`。其欧氏范数就是真长度 |
| `Point3`、`Vec3` | 在上述各自的二维表示中追加真实竖直量 `z`。地面约定 `z=0`，向上为正 |
| `Pose` | `{point,heading}`，从局部 $+x$ 逆时针量角，单位弧度。0 向右，$\pi/2$ 向上 |
| `Isometry` | `{point,heading,orientation}`，最后一个字段为 $+1$ 保向或 $-1$ 反向 |
| `g.version`、`g.curvature`、`g.k`、`g.origin` | 版本字符串、曲率 $K<0$、$k=\sqrt{-K}$ 和只读盘心 `{x:0,y:0}` |
| `g.create({curvature:-4})` | 新的独立实例，$k=2$。省略参数为 $K=-1$。曲率 0 只作为反演极限 |

下文省略 `g.`，一律用 `Number` 双精度。角度为弧度，长度为物理长度，除非明确写出无量纲值。有限输入是默认要求。非数值、缺字段和错误对象通常抛 `TypeError`。非法范围、退化问题、无法分辨的几何通常抛 `RangeError`。数值守卫有时也会因中间量溢出抛 `TypeError`。不能把错误当成未命中。某些集合问题用 `[]` 或 `null` 表示没有解或特殊状态，以下逐项列明。

## 2　坐标、距离、运动

| 调用 | 结果与范围 |
|---|---|
| `isPoint(p)`、`assertPoint(p)` | 前者返回布尔值。后者返回原引用或抛错，严格要求 $x^2+y^2<1$ |
| `wrapAngle(a)` | 归约到 $[-\pi,\pi)$，正半周写为 $-\pi$。优先传已归约的角 |
| `metricScale(p)` | 坐标微分到真长度的局部倍数 $2/[k(1-\lVert p\rVert^2)]$ |
| `precision(p)` | `gap` 为 $1-\lVert p\rVert^2$，`kleinGap` 为转换后对应值，`radialDistance` 为真极径，`doubleUnit,floatUnit` 为单位坐标精度折算的局部量级 |
| `toKlein(p)`、`fromKlein(q)` | 单位盘内保直表示及逆。靠近视界无法分辨半径时拒绝 |
| `toHyperboloid(p)`、`fromHyperboloid(h)` | 单位未来双曲面 `{x,y,t}`，$x^2+y^2-t^2=-1,\ t\ge1$。逆向检查 $t$ 与 `hypot(1,x,y)` 一致 |
| `lorentzDot(a,b)` | $a_xb_x+a_yb_y-a_tb_t$，不做隐式归一。远处近物体避免用此积求距离 |
| `toLocal(o,p,h=0)`、`fromLocal(o,q,h=0)` | 先移原点到观察者 `o`，将前方 `h` 旋到局部 $+x$。局部 $+y$ 是左侧。第二个函数为逆 |
| `distance(a,b)` | 最短测地距离，重合时为 0 |
| `bearing(a,b)` | 在 `a` 处指向 `b` 的初始方位，重合点抛错 |
| `signedAngle(a,v,b)`、`angleAt(a,v,b)` | 顶点是中间参数。有向角从 `v→a` 量到 `v→b`，后者取绝对值 |
| `orientation(a,b,c)` | 在 Klein 齐次坐标上精确判三点，逆时针 1、共测地线或重复 0、顺时针 −1 |
| `transportDelta(a,b)` | 沿唯一测地线运输产生的坐标角变化，重合为 0 |
| `transportAngle(a,b,h)`、`parallelTransport(a,b,v)` | 将角或切向量从 `a` 平行移至 `b`，保持模长 |
| `log(a,b)`、`exp(a,v)` | `a` 处的对数切向量，及从 `a` 出发的指数映射。重合对数为零，零向量不移动 |
| `move(p,h,s)` | 只返回终点，允许有符号真长度，负数沿反方向 |
| `interpolate(a,b,t)`、`midpoint(a,b)` | $0\le t\le1$ 的真弧长比例及中点。已知两端时优先使用 |
| `geodesic(a,b)` | 不同两点定义的 `{distance,heading,arrivalHeading,at(s)}`。`s` 是从 `a` 量起的有符号距离，可越过两端 |
| `idealEndpoint(p,h)` | 正向射线的理想端点，数学上模长为 1。只当作方向数据 |
| `pose(p=origin,h=0)`、`turn(state,a)` | 复制点、归约方位。后者原地施加主动转角并返回新姿态 |
| `advance(state,s,offset=0)` | 以旧朝向加 `offset` 行走，平行移动旧朝向。横移时速度方向和视线不同 |

~~~js
const p = g.move(g.origin, 0, 1)
const q = g.advance(g.pose(p, 0), 0.8, Math.PI / 2)
console.log(g.distance(p, q.point)) // 约 0.8
console.log(g.log(p, q.point))      // 约 {x:0, y:0.8}
const cameraSpace = g.toLocal(p, q.point, Math.PI / 2)
console.log(cameraSpace)            // 约 {x:0.3799489623, y:0}
~~~

## 3　等距群与矩阵

设 $T_p(z)=(p+z)/(1+\bar p z)$，$C$ 为复共轭。`isometry(p=origin,h=0,e=1)` 表示 $T_p R_h C^{(1-e)/2}$。只在输入侧反射一次。

| 调用 | 作用 |
|---|---|
| `apply(f,p)`、`applyPose(f,state)` | 映射点或带朝向的姿态 |
| `applyAngle(f,p,a)`、`applyVector(f,p,v)` | 在**输入点** `p` 处应用微分，把方位或向量转到输出点标架 |
| `compose(outer,inner)`、`inverse(f)` | 先 `inner` 后 `outer`，及逆映射 |
| `mapFrame(from,to,e=1)` | 将一个姿态映到另一个，另选是否反向。两姿态均为 `Pose` |
| `translation(a,b)` | 将 `a` 平移到 `b` 且在该轴上运输标架的保向等距 |
| `rotation(center,a)`、`reflectLine(a,b)` | 绕盘内点旋转，或对两个不同点所定测地线镜像 |
| `toLorentzMatrix(f)`、`fromLorentzMatrix(m)` | 长度 9 的行主序 `Float64Array`，左乘列向量 $(x,y,t)$。逆向接收长度 9 的类数组并核对正交性、时间方向和精度 |
| `toSU11(f)`、`fromSU11({a,b,conjugate=false})` | 两个复数以 `{x,y}` 写实部、虚部。矩阵第一行为 $a,b$，第二行为 $\bar b,\bar a$。要求 $\lvert a\rvert^2-\lvert b\rvert^2=1$。`conjugate` 代表预先共轭输入 |

~~~js
const mirror = g.reflectLine(g.origin, {x:0.3, y:0})
const quarter = g.rotation(g.origin, Math.PI / 2)
console.log(g.apply(g.compose(quarter, mirror), {x:.1,y:.2}))
// 约 {x:.2,y:.1}
~~~

## 4　三角形、真圆与多边形

边 $a,b,c$ 分别对角 $A,B,C$。边必须为有限正数，角在 $(0,\pi)$。完整三角形返回 `{a,b,c,A,B,C,defect,area}`。理想实数中 `defect` 为 $\pi-A-B-C$，实现独立求取角亏，不能用三个已舍入的角再相减代替。

| 调用 | 使用条件和结果 |
|---|---|
| `sideSAS(a,b,C)`、`triangleSAS(a,b,C)` | 两边及夹角，前者只返回对边 $c$ |
| `triangleSSS(a,b,c)` | 三边严格满足三角不等式 |
| `triangleAAA(A,B,C)` | 三角和严格小于 $\pi$，给定曲率时已确定真大小 |
| `triangleASA(A,c,B)` | 两角及夹边。若延长两射线只在理想边界相交或不相交，抛错 |
| `triangleAAS(A,B,a)` | 两角及第一角对边，要求 $A+B<\pi$ |
| `triangleSSA(a,b,A)` | 两边及第一边对角，返回 0、1 或 2 个三角形的数组，锐角 $B$ 分支在前。近重根见[基础第 8 节](foundations.md) |
| `angleOfParallelism(d)` | 距离 $d\ge0$ 的平行角 $2\arctan e^{-kd}$ |
| `circleMetrics(r)` | $r\ge0$，返回 `{radius,circumference,area}` |
| `diskCircle(p,r)` | 真圆在庞加莱盘上的欧氏 `{center,radius}`，只用于作图。欧氏圆心会偏向盘心 |
| `circleIntersections(p,r,q,s,tol=0)` | 半径和容差非负。无交返回 `[]`，真切或容差内按单点返回，双交点先左后右，相同正半径同心圆返回 `null`。左右相对于 `p→q` |
| `circumcycle(a,b,c)` | 三个不同点的广义外接曲线，精确判定 `kind`。返回额外字段见下文 |
| `regularPolygon(center,n,r,phase=0)` | 整数 $n\ge3$、真外接半径 $r>0$。从 `phase` 出发逆时针排列，首点不重复。边长低于图上可用精度时拒绝 |
| `regularPolygonMetrics(n,r)` | `{n,circumradius,inradius,angle,sideLength,perimeter,area}`，`angle` 为内角 |
| `locatePoint(vertices,p,opts)` | 返回 `{location,winding,edgeIndex}`。`inside` 或 `outside` 时给出带符号整数绕数。`boundary` 给出起边下标，绕数为 `null` |
| `containsPoint(vertices,p,opts)` | 布尔值。默认含边界，额外选项 `boundary:false` 排除边界 |

`circumcycle` 的 `circle` 给 `center,radius`，圆心不可分辨时为 `null`。`horocycle` 给 `ideal,level`，满足
$\log(\lVert p-\text{ideal}\rVert^2/(1-\lVert p\rVert^2))/k=\text{level}$。
`geodesic` 和 `hypercycle` 给 `axis:{normalAngle,offset},distance`。沿 `normalAngle` 从盘心走有符号真长 `offset` 到轴足，轴与此方向正交。三个点在以该方向为正的同一侧，距轴 `distance`。测地线情形为零。

多边形按相邻测地段自动闭合，至少三个点。选项 `rule:'nonzero'` 取非零绕数，`'evenodd'` 取奇数绕数。`tolerance` 为非负真长度，默认依据坐标精度缩放。`exact:true` 必须省略容差或取 0，使用传入浮点值的精确二进制有理数判定。绘制的“看似共线”与精确共线可能不同。

## 5　环路、平行移动与反向构造

| 调用 | 结果 |
|---|---|
| `pathLength(points,closed=false)` | 至少一点，逐段求真长度。闭合时自动加末点到首点 |
| `pathTransport(points,h=0,closed=false)` | `{rotation,heading}`。累计运输角不折叠，最终方位归约。折角处不主动转动道具 |
| `signedArea(v)`、`area(v)` | 闭环按绕数加权的有向面积，逆时针为正。后者取前者绝对值，自交区域可能抵消 |
| `holonomy(v)` | `{signedArea,rotation,angle}`。`rotation` 是 $K$ 乘有向面积，`angle` 是其主值 |
| `regularForHolonomy(o,n,w,phase=0,stride=1)` | 从不折叠的偏转 $0<\lvert w\rvert<(n-2p)\pi$ 设计正多边形或正星形。跨点数 $p$ 为 stride，$1\le p<n/2$ 且与 $n$ 互素，返回 `{vertices,radius,rotation,signedArea}`，正偏转对应顺时针 |
| `holonomyLattice(p,q,network='dual')` | `primal` 沿原镶嵌面，`dual` 沿相邻中心图面，`both` 允许组合两类整面环。返回可达角度的循环群 |

格点对象给 `order` 个不同主角，量子 `quantum=2π/order`。`primal,dual` 为一次逆时针绕相应面的量子数，未启用的取零。`solve(index)` 按任意安全整数求目标，返回 `{index,angle,primalLoops,dualLoops,edges}`。负圈数为反向。`nearest(angle)` 再给出 `error`，即归约后的可达角减目标角。成本只计整面回路的边数，门禁、抵达各环的路线或拼合后消去的共边不在成本内。

~~~js
const design = g.regularForHolonomy(g.origin, 5, -Math.PI / 2)
const check = g.holonomy(design.vertices)
console.log(check.signedArea, check.angle) // 约 1.5707963, -1.5707963
const loops = g.holonomyLattice(5,4)
console.log(loops.order, loops.nearest(2*Math.PI/5).dualLoops) // 5, -1
~~~

### 环路的长度与占地预算 {#budget-api}

`n` 为至少 3 的安全整数，允许自交和重复。以下四个数值函数返回理论实数最优值的双精度近似，可超出单张盘的可绘制视距。角度是未取模总偏转，输入允许正负，要求 $|D|<(n-2)\pi$。给定非负上限或目标 0 时，退化路线可取零长。两项预算各自可行并不保证同时可行，见[专题 C.5](mechanisms.md#budget)。

| 调用 | 返回值 |
|---|---|
| `maxHolonomyForPerimeter(n,P)` | 总长不超过 $P$ 时最大的绝对偏转。正预算由简单正多边形达到 |
| `minPerimeterForHolonomy(n,D)` | 为得到 $D$ 至少要走的总路程 |
| `maxHolonomyInDisk(n,R)` | 半径不超过 $R$ 时最大的绝对偏转 `{defect,stride,period,repeats}` |
| `minDiskForHolonomy(n,D)` | 得到 $D$ 的最小容纳半径 `{radius,stride,period,repeats}`。切换值按 `(n-4*p-2)*Math.PI` 比较，并列取小跨点数 |
| `proveDiskStride(n,R,{maxBits:512})` | 认证精确二进制曲率与半径所对应的最优跨点数。上限 64 至 2048 位，返回 `{status:'certified',bits,stride,period,repeats}` 或 `{status:'inconclusive',bits}`。纯整数或直接不等式可判时 `bits=0`。不认证浮点 `defect` |

`stride` 是每步跨过的圆周分格数，`repeats=gcd(n,stride)`，`period=n/repeats`。需要传给正星形构造器的是**约分后**的顶点数、目标和跨点数。若不允许重复绕行，不应直接把这些值当作可行解。

~~~js
const desired = -.9586137530503879
const budget = g.minDiskForHolonomy(8, desired)
const lap = g.regularForHolonomy(g.origin, budget.period, desired/budget.repeats,
  0, budget.stride/budget.repeats)
const trace = Array.from({length:budget.repeats}, () => lap.vertices).flat()
console.log(lap.radius, g.holonomy(trace).rotation) // 约 0.5, -0.9586137531
console.log(g.pathLength(trace,true), g.minPerimeterForHolonomy(8,desired))
// 占地最小走法约 5.76966，取消占地限制后最短约 3.73178
~~~

**联合预算。** `holonomyEnvelope(n,P,R,V=0)` 要求非负长度，$V\le P$。`P` 是总空间长度上限，`R` 是水平容纳半径，`V` 是固定的上下行程之和。返回 `{achievable,upper,witness,perimeterLimit,diskLimit,chordLimit,horizontal}`。`horizontal` 是水平总长上限，三个 `…Limit` 分别来自周长、圆盘、逐边三角形凹性。`upper` 取三者最小。`achievable` 是正多边形、正星形及重复绕行族中的可达下界。两者间的差距代表未决区间，数值没有作定向舍入。构造方法见[专题 C.6](mechanisms.md#envelope)。

~~~js
const combo = g.holonomyEnvelope(7,4,.5,3)
const {stride,radius,upEdges} = combo.witness
// 跨 stride 格前进。前 upEdges 条平均上升，余下各条平均下降
const spatialLoop = Array.from({length:7}, (_,i) => ({
  ...g.move(g.origin, 2*Math.PI*((i*stride)%7)/7, radius),
  z: 1.5 * (i<=upEdges ? i/upEdges : (7-i)/(7-upEdges))
}))
const walked = spatialLoop.reduce((s,p,i)=>s+g.product.distance(p,spatialLoop[(i+1)%7]),0)
console.log(walked, -g.holonomy(spatialLoop).rotation, combo.upper)
// 约 4, 0.488171486, 0.493554452
~~~

`witness` 中另有 `period,repeats`，它们只描述水平投影，多圈时相同水平位置可以处在不同高度。若给定目标小于 `achievable`，可按见证阶数和约分规则缩小水平半径，维持竖直分量。以上没有计入墙、楼板和真实门的限制。

## 6　相机、竖墙与批量打包

令 `m=g.product`。以下计算在 $H^2\times\mathbb R$ 中，`Point3` 的 `z` 是高度，`Vec3` 的 `z` 是竖直物理分量。射线接受任意非零方向并先归一，射程按三维真长，允许 `Infinity`。

| 调用 | 结果 |
|---|---|
| `m.distance(a,b)`、`m.log(a,b)`、`m.exp(a,v)` | 水平量按地面引擎，竖直量按实轴，三维距离为两分量的斜边长 |
| `m.interpolate(a,b,t)`、`m.parallelTransport(a,b,v)` | $0\le t\le 1$，高度线性插值。平移时向量竖直分量不变 |
| `m.sectionalCurvature(u,v)` | 两个非共线三维切向量张成平面的截面曲率，水平为 $K$、竖直为 0。归一后叉积模小于等于 $16\epsilon$ 时拒绝 |
| `m.areaDensity(direction,d)` | $d\ge0$。每单位立体角的波前面积，含距离平方因子，详见[基础第 7 节](foundations.md) |
| `m.rayAt(eye,v,d)` | 有符号三维弧长处的点 |
| `m.rayPlane(eye,v,z,max=Infinity)` | 水平面命中 `{point,distance,endDistance,normal}` 或 `null`，法线向上。共面时给出整段 |
| `m.rayWall(eye,v,wall,max=Infinity)` | 墙为 `{a,b,minZ,maxZ}`，要求下界不高于上界。返回 `{point,distance,endDistance,normal,u}` 或 `null`。`u` 为墙的真弧长分数。退化点墙的法线为 `null` |

`m.camera({position,heading=0,pitch=0,roll=0,verticalFov=π/3,aspect=16/9})` 返回只读相机。方位逆时针、俯仰向上为正且在 $[-\pi/2,\pi/2]$，正滚转把右向量旋向上向量。垂直视场在 $(0,\pi)$，宽高比为正。

- `position,forward,right,up` 为眼点及三个局部单位基。正前方为 $+x$ 时右侧是 $-y$。
- `ray(x,y)` 输入 NDC 坐标，右上角 $(1,1)$，返回单位切向量。`at(x,y,d)` 直接求该像素射线上距离 $d$ 的点。
- `project(p)` 对眼点和后半空间返回 `null`。否则返回 `{x,y,depth,distance,visible}`。`depth` 是对数向量沿前方的分量，`distance` 是其模。`visible` 只做视锥判断，边界加 $32\epsilon$ 和最多 $10^{-7}$ 的量化余量。它不包含遮挡检测，也不裁剪原始坐标。

`createView(origin,heading=0)` 固定一次观察变换。`view.toLocal(p)` 和 `view.fromLocal(q)` 变换点。`localHeading(p,a)` 接收世界点与世界角，`worldHeading(q,a)` 接收局部点与局部角。`pack(points,opts)` 直接写入局部模型数据。

| `opts` | 默认与行为 |
|---|---|
| `format` | `poincare` 或 `klein` 写两分量，`hyperboloid` 写 $(x,y,t)$，`log` 写局部真切向量 $(v_x,v_y)$，`logSplit` 写其两个 Float32 高位再写两个残差，须保留低位运算 |
| `output` | 默认分配 `Float64Array`，可复用调用者的 `Float32Array` 或 `Float64Array`。返回同一数组 |
| `offset,stride` | 元素下标与元素步距，默认 0 和分量数。容量不足、步距过短均拒绝 |

`pack` 会拒绝视界精度不足的盘半径或完全下溢的水平位移。抛错前可能已写入一部分数组，须丢弃这一批。`log` 可绕过中间盘半径舍入，但无法恢复源坐标已经丢失的信息。需要 GLSL 行列顺序和射线例子请看[接入指南](integration.md)。

## 7　直线、线段、射线与圆形玩家

[碰撞分册](collision.md)给出全部接触字段、算法和四段可运行示例。无限直线由两个不同盘点定义。有限墙允许退化成点。墙表 `walls` 可为 `[{a,b,id?},…]`、`[[a,b],…]`、两者的混合或同一实例的已准备句柄。墙为双面、无厚度、静止的闭测地线段。

| 调用 | 结果 |
|---|---|
| `projectLine(p,a,b)` | `{point,distance,signedDistance,along,normal}`，垂足、真距、有向真距、沿 `a→b` 的有向弧长、`p` 处正向梯度 |
| `distanceToLine(p,a,b)`、`signedDistanceToLine(p,a,b)` | 到无限线的距离。后者左侧为正 |
| `closestOnSegment(p,a,b)`、`distanceToSegment(p,a,b)` | 最近点记录 `{point,distance,along,t,feature,normal}` 或仅真距，`t` 为真弧长比例，`feature` 为 `a,b,edge,point` 中之一 |
| `lineRelation(a,b,c,d)` | `intersecting`、`asymptotic`、`ultraparallel` 或 `coincident`，精确判别 |
| `lineIntersection(a,b,c,d)` | 盘内交点给 `{kind:'point',point,distance,along,alongB,t,u}`，重合给 `{kind:'coincident',point:null}`，其他为 `null` |
| `segmentIntersection(a,b,c,d,{exact=false})` | 第一段上的交点或重叠区间，给额外的 `t,endT`。无交为 `null`。`exact:true` 以二进制有理数判别包含关系 |
| `closestSegments(a,b,c,d)` | `{kind,distance,point,wallPoint,t,u}`，依次为关系、距离、两最近点和两弧长分数。`kind` 取 `point,overlap,endpoint,perpendicular`。公共垂线分支的最近点可能都在内部 |
| `segmentClearance(a,b,c,d,{tolerance})` | 由凸函数支撑线求 `lower,upper`，另给 `distance,point,wallPoint,t,u,evaluations,roundoffAllowance`。可交叉核对静态结果 |
| `raySegment(o,h,a,b,max=Infinity)` | 最近交点或共线区间，没命中为 `null` |
| `prepareWalls(walls)` | 复制墙端点，建立查询结构，返回只读 `{count}` 句柄，不可跨实例或序列化 |
| `raycast(o,h,walls,max=Infinity)` | 对墙表取最近命中，加 `id,wallIndex`，同距优先输入次序 |

射线和有限段的共同命中字段为 `{kind,point,endPoint,distance,endDistance,u,endU,normal}`。`kind` 为 `point` 或 `overlap`。第一条线上的起止按前进方向排序。墙上的真弧长分数 `u,endU` 可递减。`normal` 在首交点处指向有向墙左边，退化墙为 `null`。

| 圆形玩家查询 | 结果 |
|---|---|
| `sweepCircle(o,h,s,r,walls,opts)` | $s\ge0,r>0$。首次 `overlap`、`hit`、`touch` 或 `null`。返回 `{kind,point,distance,fraction,normal,wallIndex,id,contacts,tolerance}` |
| `resolveCircle(o,r,walls,opts)` | 解初始穿入。返回 `{ok,status,point,distance,contacts}`。失败保留原位，不代表存在安全位置 |
| `moveCircle(o,h,s,r,walls,opts)` | 解嵌、扫掠和切向滑动，返回 `{status,point,distance,remaining,heading,rotation,travelHeading,pending,path,contacts,iterations,resolution}` |

选项均可省略。`tolerance` 默认 $10^{-10}r$，取值 $[0,r)$。`blockingOnly=false` 控制扫掠是否包含单纯触切。`resolve=true`、`maxCorrection=2r` 控制解嵌。`slide=true`、`maxIterations=8` 控制移动，允许 1 至 64 次扫掠。每个接触给 `id,wallIndex,point,wallPoint,normal,feature,u,distance,clearance`。法向量在**圆心**处，朝远离墙的方向。位置容差和初始穿入都需交互层处理。

移动状态 `clear`、`contact`、`slid`、`blocked`、`limit`、`unresolved` 分别对应无阻、终点接触、滑动完成、被挡、迭代上限、未解决。`rotation` 是实际折线的运输角，玩家朝向与指针分别加此量。`heading` 从输入的移动方向算起。`remaining` 包含被阻挡后消去的分量，只有 `limit` 状态下的 `pending` 应沿 `travelHeading` 尝试继续。

### 单墙连续贴行

`offsetBoundary(a,b,radius)` 复制墙段，$r>0$。句柄的 `length` 为墙长，`edgeLength` 为单侧等距曲线长，`capLength` 为一个半圆端帽长，`perimeter,area` 为整周长度与包围面积。正向为逆时针，从 $a$ 的右法向起，依次经过右侧、$b$ 端帽、左侧和 $a$ 端帽。点墙以 $+x$ 为参考方向，从负 $y$ 法向开始。

- `sample(s=0)` 用真弧长取样，允许负数与多圈。返回 `{s,point,wallPoint,heading,normal,feature,u}`，其中 `s` 归入半开周长区间，`heading` 为正向切线角，`normal` 是圆心处的外法向，`u` 是垂足在墙上的弧长比例。`feature` 取 `right,end,left,start,point`。
- `transportDelta(s0,s1)` 对有向弧运输，给主值角。超大圈数、相位或半径在当前图上不可分辨时会抛错。圈数和弧长的含义要与单次查询保持一致。
- 该曲线只保证与指定墙等距。其他墙仍须检查。`moveCircle` 的接触滑动保持原有折线语义，见[碰撞分册](collision.md)。

~~~js
const rail = g.offsetBoundary(g.origin, g.move(g.origin,0,1), .15)
const endCap = rail.sample(rail.edgeLength + rail.capLength/2)
console.log(endCap.feature, endCap.u) // end, 1
console.log(rail.transportDelta(0,rail.perimeter)) // K × area 的主值
~~~

## 8　正镶嵌、迷宫、局部图和长射线

`tilingMetrics(p,q)` 要求 $3\le p,q\le1024$ 为整数且 $1/p+1/q<1/2$。返回 `{p,q,angle,inradius,circumradius,sideLength,centerDistance,connectorClearance,area}`。`createTiling({p=5,q=4,seed=0,parentMode='canonical',loopProbability=0})` 返回 `t`。种子为字符串或安全整数，附加环路概率在 $[0,1]$。默认生成固定的最短路树，`seeded` 模式才用种子选择下降父边。[镶嵌分册](tiling.md)详述拓扑模型和存档格式。

`t.root` 是根房号，`t.vertices` 是每一室自己盘中的顶点，边 $i$ 指向 $(i+1)\bmod p$，边 0 中点在 $+x$ 方向。`t.metrics` 是真尺寸。房间编号形如 `F1/5/4/acbc`，完整字符串用于比较，另存种子、生成选项和门状态。

| 调用 | 结果 |
|---|---|
| `t.isRoom(id)` | 是否是当前符号的规范房号。外部存档应先检验 |
| `t.neighbor(id,i)`、`t.walk(id,sides)` | `{id,back}` 给对面房间及返回边。行走一串局部边下标返回最终房号，两者都不查门 |
| `t.graphDistance(a,b)`、`t.shortestPath(a,b)` | 无墙时最少跨边数及路线。关门时另做图搜索 |
| `t.parent(id)`、`t.edge(id,i)` | 父房号或根的 `null`。边给 `{id,back,key,tree,open}`，两侧共享 `key` |
| `t.transition(id,i)` | `{id,back,transform}`。变换由当前盘到邻盘，保向，适合点、指针、相机同步换图 |
| `t.neighborhood(id,depth,opts)` | 拓扑广度展开，返回 `{id,depth}[]` |
| `t.patch(id,depth,opts)` | 另带 `transform`，把**各房间盘嵌回指定起始盘**。方向与跨入房间时相反 |
| `t.cover(id,point,radius,opts)` | `point` 在 `id` 的闭房间内，真半径非负。保守覆盖该度量球所需的局部图，可能多取 |
| `t.traceGeodesic(id,point,h,s,opts)` | 从当前房间内沿给定方向追踪一条真长 $s\ge0$ 的**点射线**，逐边换图。用于离线验证或长距离测量 |

展开的 `maxRooms` 默认 4096，超过即抛错，避免返回错误的截断覆盖。`neighborhood,patch` 还接受 `passagesOnly:true` 以已开边遍历。局部几何图有视距上限，深图用纯拓扑或顺序换图。

追踪的 `maxCrossings` 默认 1024，可为 0。默认 `respectDoors=false`，启用时按 `t.edge` 的开关和居中真宽 `doorWidth` 判定，默认整边宽。`tolerance` 为真距离，默认 $10^{-12}/k$，有基于房间尺度的下限。返回 `{status,reason,id,roomId,point,heading,rotation,distance,remaining,sides,crossings,tolerance,precisionBits}`。

- `complete` 时 `roomId` 是确定的终点室，其他状态为 `null`。所有状态下都用 `id` 解释当前盘位置。`boundary` 为恰落边界，`blocked` 为门墙截断，`limit` 为预算耗尽，`ambiguous` 表示顶点、贴边、门沿或精度不足。
- `sides` 是当前接触边下标，整条路线看 `crossings`。每一项给 `from,id,side,back,distance,point,nextPoint,transform`。两点坐标表示同一缝点，距离从射线原点累计。
- `heading` 为当前盘中的前向，`rotation` 是含换图的主角差。重放须存初始点、初始方向、真长和图参数。按 `back` 逆序可精确回退房号。仅靠末端双精度角反向再发射可能到达别处。
- 追踪采用自适应精度整数区间检查离散选择。常规单帧身体碰撞用 `cover`、`prepareWalls` 和 `moveCircle`。

### 仅按终点换图 {#recenter}

`t.recenter(id,p,options={})` 接受任意开盘内的旧图坐标。`tolerance` 默认为 $10^{-12}/k$，可为零，须小于室内切半径和半边长。`maxCrossings` 为非负安全整数，默认 256。`maxBits` 为 128 至 16384 的整数，默认 1024。结果形状如下。

| 状态 | 返回值和可执行操作 |
|---|---|
| `interior` | `roomId===id` 指最终图的返回字段。可提交 `point`，旧图此点的朝向和指针分别加 `rotation` 后归约 |
| `seam` | `roomId=null`，`id` 为保留的图，`sides` 列出容差带内支撑线的边号。保留缝带状态，不能将其视作唯一归属 |
| `limit`、`inconclusive` | 跨边预算或精度不足。`roomId=null`，没有新位置与朝向，只能用作诊断或重试 |

均给出 `steps:[{from,id,side,back}]`、`precisionBits` 和 `tolerance`。两种成功状态都含 `bounds:{x,y,rotation}`，每项为向外舍入区间。角度界按连续提升理解。真实穿门、碰撞和路径运输另行处理，不能用 `steps` 作为行走轨迹。见[换图证明与示例](tiling.md#recenter)。

### 有门禁的指针最短路

`t.pointerRoutes(from,ids,opts)` 在含源房号的有限房号数组中构造诱导子图。默认 `passages:'doors'` 采用生成门，`'all'` 忽略门锁，也可传 `edge => boolean` 自定。无向边仅决策一次，参数含 `from,side,id,back,key,open,tree`。策略变更后重建。`maxRooms=4096` 限制输入长度，`maxStates=262144` 限制寻找最短路时按需发现的状态数，超限抛 `RangeError`。

把每次过门简化为两室中心间的被动运输。`tick=π/p`，`modulus=2p`。输入的 `ticks` 是安全整数，表示终点局部指针相对起点局部指针的角差刻度。跨盘时已计入标架改变。返回值含 `from,modulus,tick,step,order,componentSize,stateCount` 和三个方法。

- `offset(to)` 为目标室可达刻度关于 `step` 的最小非负余数，不连通返回 `null`。同一连通分量的每间房都可达 `order` 个方向，提升图状态总数为 `componentSize*order`。
- `canReach(to,ticks)` 用同余判定。`shortestPath(to,ticks)` 返回满足相位的最短边号数组，不可达为 `null`。列表外的房号会抛错。
- 目标若为原室，角差可以直接拿来和有向面积核对。开门、墙宽及圆盘净空是不同条件。见[镶嵌分册第 12 节](tiling.md)。

~~~js
const rooms = g.createTiling({p:5,q:4})
const ids = rooms.neighborhood(rooms.root,2).map(r=>r.id)
const routes = rooms.pointerRoutes(rooms.root,ids,{passages:'all'})
console.log(routes.shortestPath(rooms.root,2)) // [0,1,1,0]
console.log(routes.canReach(rooms.root,1))     // false
~~~

## 9　固定步长与转角

操作顺序固定为平行移动一步，再主动转角。`classifyWalk` 等通用轨迹接口要求 $0\le k\ell\le700$。常规分类与周期设计在正的 $k\ell/2$ 落入非正规数范围时拒绝计算。周期、步数及循环下标应为安全整数。数学上的闭合充要条件和自交证明见[专题 A](mechanisms.md#topic-a)。

| 调用 | 作用 |
|---|---|
| `criticalTurn(step)` | 椭圆和双曲型之间的正临界转角 |
| `stepTurn(pose,step,turn)` | 从姿态做一次操作，步长非负，输出新姿态 |
| `classifyWalk(step,turn)` | 返回 `kind,bounded,h,criticalTurn,nearCritical,criticalResolved,step,turn` 及分型参数。`h` 为半迹 |
| `walkDistance(step,turn,n)` | 从起点到第 $n\ge0$ 站的真距离，不必先在盘中表示该站 |
| `closedWalk(step,p,q)` | $0<\lvert p\rvert/q\le1/2$、正步长，符号化设计周期轨道，自动约分 |
| `proveWalk(step,turn,opts)` | 严格按原始二进制实数解释的区间复核，见下文 |
| `nearestWalkReturn(step,turn,maxSteps=1024)` | 有限步数内的近似回归，给 `steps,revolutions,distance,nearCritical,phaseResolution,numericOnly`。`maxSteps` 至少 1 |

静止 `stationary` 给 `positionPeriod:1`。椭圆型 `elliptic` 给 `centralAngle,rotationNumber,radius,apothem,centerBearing,backtrack`。抛物型 `parabolic` 给 `ideal`。双曲型 `hyperbolic` 给 `translationLength,axisDistance,attracting,repelling`。所有中心方位和理想点均在**初始标架**下。`nearCritical` 为精度提醒，`criticalResolved` 表示临界角是否能在当前分辨率下编码。数值上的回归不能证明真旋转数有理。

设计对象给 `step,turn,numerator,period,centralAngle,winding,radius,apothem,signedArea,crossings,turnResolved`。`crossings` 是不计端点的相交边对数，须在安全整数范围。`at(index,initial=pose())` 按符号相位直接采样转完之后的姿态，允许负下标。`crosses(i,j)` 检查以该两顶点为起点的边是否严格交叉。`turnResolved=false` 时，舍入后的主动角不能可靠重现设计值。

~~~js
const star = g.closedWalk(0.8, 2, 5)
console.log(star.period, star.crossings)   // 5, 5
console.log(star.at(5))                    // {point:{x:0,y:0},heading:0}
console.log(g.walkDistance(1, Math.PI/2, 4)) // 约 0.8744625762
~~~

### 转角的存档语义

普通计算把 `Math.PI` 当作半周标志，可以按临界公式为抛物轨道定标。若要复核存入文件的**字面值**，用 `proveWalk(step,turn,{maxSteps=1024,maxBits=512})`。输入的每个有限二进制数，包括 `Math.PI`，都作为它表示的精确有理数，初始 $K$ 按实数开方。$0\le k\ell\le700$，步数上限是正安全整数，精度上限是 64 至 2048 的整数。参见[专题 A.7](mechanisms.md#literal)。

- `status:'certified'` 时给 `bits,kind,bounded,positionPeriod,framePeriod,halfTraceGap,rotationNumber,firstCrossing,nearest`。`halfTraceGap` 是半迹绝对值减 1 的外包，`rotationNumber` 是有向中心转数的外包，仅椭圆型有值。各区间端点均为双精度。浮点输出区间可能包含 0 或简单分数，严格分类使用舍入前的界。
- 周期为 `null` 表示无周期。正步长下只有 `elliptic,hyperbolic` 两类，均无严格周期。`stationary` 的位置周期为 1，只有转角恰为 0 才有标架周期 1。`firstCrossing` 是已走 `maxSteps` 条边中首次与第 0 条边发生真交的零基边号，若无交为 `null`。
- `nearest` 给最早的最小距离步号 `steps`、有符号最近整圈数 `revolutions`（非椭圆型为 `null`）与物理距离区间 `distance`。预算内无法确定返回 `{status:'inconclusive',bits,reason:'precision'}`。这不预测逐步浮点积分后的舍入漂移。
- 设计轨道的 `returnWindow(maxSteps=period)` 要求上限不少于最短周期。返回 `{maxSteps,bits,lower,upper,safeTurnError}`。两侧分界各给精确的有向中心转数分数字符串 `rotation`、竞争步号 `competingStep` 和与精确设计角之间的正弧度差区间 `margin`。共同的转角误差严格小于 `safeTurnError` 时，最早最接近原点的仍是第 `period` 步。该结论固定步长与曲率，不能推出位置误差小于任意给定值。见[专题 A.8](mechanisms.md#window)。

~~~js
const target5 = g.closedWalk(1,2,5)
const window5 = target5.returnWindow()
console.log(window5.lower.rotation, window5.upper.rotation) // 3/8, 3/7
const literal = g.proveWalk(1,2.586405579938002,{maxSteps:5})
if (literal.status==='certified') {
  console.log(literal.nearest.steps, literal.nearest.distance) // 5, 约 3.51e-16
}
~~~

## 10　曲率反演与误差

下表中 `infer…` 都**不使用当前实例的已知曲率**。它们使用标准化残差与二分，对可辨识输入返回 `{status,k,curvature,bracket,iterations}` 和附加量。`negative` 给 $K=-k^2$，`flat-limit` 表示平坦或读数不足以区分平坦。`bracket` 是求根过程中 $k$ 的浮点区间，不代表测量置信度。明显不相容、非法或达到不可反演上极限时抛错。理论和反例见[专题 D](mechanisms.md#topic-d)。

| 调用 | 已知量和附加输出 |
|---|---|
| `inferCurvature(a,b,C,c)` | 铰链两臂、夹角及对边。另给 `flatChord,prediction,residual,nearSaturation` |
| `inferTwoScale(r,c1,c2,R=2*r)` | 两条同源射线上，半径 $0<r<R$ 的整弦长。返回共同 `angle` 及 `nearSaturation` |
| `inferFromHolonomy(a,b,C,D)` | 两臂、夹角及三角形无符号角亏，$0\le D<\pi-C$ |
| `closureDistance(step,n,turn=2π/n)` | 在**本实例**的曲率预测闭合距离。要求正步长，整数 $n\ge3$，$0<\lvert\text{turn}\rvert\le2\pi/n$ |
| `inferClosure(step,n,d,turn=2π/n)` | 同一可辨识角域，实测终点距离 $d$。另给 `flatDistance,prediction,residual,nearSaturation` |
| `inferThreeStep(step,d2,d3)` | 已知步长，未知但相同的两个主动角，第二和第三站到起点的距离。给 `absTurn,turnResolved,flatDistance,saturationDistance,nearSaturation`。退化时返回 `{status:'unidentifiable',reason,flatDistance,saturationDistance}` |
| `hingeSensitivity(a,b,C,noise)` | 在**本实例**的曲率求局部导数 `{c,dcda,dcdb,dcdC,dcdK,sigmaK}`。`noise` 的 `a,b,C,c` 表示独立标准差 |

`residual` 为预测减观测。`nearSaturation` 提示读数逼近其理论上限，有限的点估计也可能没有有用的上界。三步反演中 `backtrack,triangle,straight,resolution` 分别表示半周往返、三步闭合、直行和可分辨范围太窄。只凭距离不能确定角的左右符号。

下面四个接口返回 `{k:[lo,hi],curvature:[-hi²,-lo²]}`，区间按数值升序。允许无穷端点，空集返回 `null`。`errors` 为逐项绝对误差上限，均可省略，默认 0。矩形误差集允许独立组合，含浮点保护余量，未做全程向外舍入。

| 调用 | 允许误差字段 |
|---|---|
| `curvatureBounds(a,b,C,c,errors)` | `{a,b,C,c}`，误差区间中的臂与角必须全部合法 |
| `twoScaleBounds(r,c1,c2,errors,R=2*r)` | `{c1,c2}`。半径精确，弦长区间不碰退化点 |
| `closureBounds(step,n,d,errors,turn=2π/n)` | `{step,turn,distance}`。每次共用相同步长和转角。绝对转角区间可含 0，不得跨过 $2\pi/n$ |
| `threeStepBounds(step,d2,d3,errors)` | `{d2,d3}`，步长精确，自动考虑跨三步闭合点的区间 |

~~~js
const c = g.sideSAS(1,1,.9)
console.log(c, g.inferCurvature(1,1,.9,c).curvature) // 约 .9823639723, -1
const u = g.inferThreeStep(1, 1.7199082562630492, 2.1376646495300973)
console.log(u.curvature, u.absTurn) // 约 -1, 1.2
console.log(g.threeStepBounds(1,1.25,1,{d2:.001,d3:.001}).curvature)
~~~

### 看不见竖直轴的三指针实验 {#tilt-api}

这三个接口接受三维铰链。设 $u,v$ 是从 $O$ 指向 $A,B$ 的测地线起向，$C$ 是它们的空间夹角，$e=(v-u\cos C)/\sin C$。探针按 $u,e,(u+e)/\sqrt2$ 排列。每根只读平行移动一周后与其自身初向的空间夹角。反射符号不可恢复，铰链平面近竖直时误差剧增。证明与极限见[专题 D.9](mechanisms.md#tilted)。

- `g.measureTiltedHolonomy(O,A,B)` 用本实例真实坐标模拟观测，三个点有 `{x,y,z}`，返回 `{a,b,C,deflections:[δ1,δ2,δ45]}`。臂长为乘积空间真长。重合臂端点、无法分辨的空间共线抛错。空间非共线但水平共线时读数全零。先在水平盘累计平行移动角，再计算各探针空间夹角。
- `g.inferTiltedHolonomy(a,b,C,deflections)` 仅使用测量值。要求 $a,b>0$，$0<C<\pi$，读数是三个 $[0,\pi)$ 角。正常返回 `{status:'negative',k,curvature,bracket,iterations,defect,inclination,horizontal,gram,condition,nearSaturation}`。`defect` 是水平三角形角亏，`inclination` 从水平面起算。`horizontal` 含水平 `{a,b,C}`，`gram` 按 $G_{11},G_{12},G_{22}$ 排列，`condition` 是投影 Gram 矩阵谱条件数。全零或精度不足返回 `{status:'unidentifiable',reason:'zero'|'resolution'}`。明显不相容抛 `RangeError`。极近饱和等输入会调用 256 位离线算法，`iterations` 在该分支统计区间残差求值次数。
- `g.tiltedBounds(a,b,C,deflections,errors=[0,0,0],options={bits:192})` 视前三项为精确二进制常数。三项非负误差是独立的绝对角误差，取 64 至 2048 的整数位数。返回 `{k:[lo,hi],curvature:[Klo,Khi],bits}`，对读数盒内所有相容实解作向外舍入。`null` 表示已证无解。宽区间或无限界也可能源自区间过估或位数不足。浮点模拟读数转到此接口时，应把坐标和测量误差计入预算。零误差只证明所输入的数字，不包含其上游的舍入。这个函数适合编辑器、仪器读数确认和验收。

~~~js
const O = {x:.1,y:-.2,z:1.5}
const A = g.product.exp(O, {x:.6,y:0,z:.8})
const B = g.product.exp(O, {x:0,y:1,z:0})
const {a,b,C,deflections:deltas} = g.measureTiltedHolonomy(O,A,B)
const result = g.inferTiltedHolonomy(a,b,C,deltas)
if (result.status === 'negative') {
  console.log(result.curvature, result.inclination) // 约 -1, 0.9272952180
}
const bounds = g.tiltedBounds(a,b,C,deltas,[.0001,.0001,.0001])
console.log(bounds.curvature) // 约 [-1.00661, -0.99602]
~~~

### 用一根可调针改善弱方向分辨率 {#adaptive}

前三根读角存在误差时，直接拼出的矩阵可能不定。此时仍能估计其较小特征值的方向。若装置可在相同铰链上再测一次，按以下顺序操作。

1. `g.planFourthProbe(deltas)` 返回 `{angle,indefinite}`。全零返回 `null`。角从 $u$ 向 $e$ 计，模 $\pi$ 等价。`indefinite` 表示首轮估计的行列式为负，不妨碍选择方向。
2. 沿这个方向复测同一环路。模拟时调用 `g.measureTiltedProbe(O,A,B,angle)`，返回单根针的无符号空间读角。
3. `g.inferAdaptiveHolonomy(a,b,C,deltas,fourth)` 返回与三针相同的估计结构。它假定第四针按同一份前三读数计算的方向摆放，新读数估算小特征值，首轮估计给出大特征值及方向。无法分辨或噪声过大时可返回 `unidentifiable`。点估计未验证全部误差盒相容。
4. 需要外包证明时，在 `tiltedBounds` 的最后一个选项对象增加 `probe:{angle,deflection,error:0}`。可以使用**任意**已知第四方向。定向区间按实际输入的精确二进制方向计算，若摆放有角度误差应在读数预算中额外计入至多两倍的方向误差。理由是同一旋转保持球面距离，初态与终态各贡献一次角距。

~~~js
const fourthPlan = g.planFourthProbe(deltas)
if (fourthPlan) {
  const phi = fourthPlan.angle
  const read = g.measureTiltedProbe(O,A,B,phi)
  const adjusted = g.inferAdaptiveHolonomy(a,b,C,deltas,read)
  const box = g.tiltedBounds(a,b,C,deltas,[1e-6,1e-6,1e-6],
    {probe:{angle:phi,deflection:read,error:1e-6}})
  console.log(adjusted.k,box.k) // 点估计约 1，区间覆盖 1
}
~~~

该方案面向近竖直的弱信号。接近 $\pi$ 的饱和读数优先查看带 `probe` 的严格区间。理论假设、实验和反例见[专题 D.10](mechanisms.md#adaptive)及[独立审查第 15 节](audit.md)。

## 11　变曲率和连续通行性

`curvaturePlan({vertices,toCurvature,mode='radial',anchor=origin,parents,attachments=[]})` 从当前 $k_0$ 出发。`vertices` 为非空点数组，`toCurvature` 也必须严格为负。按 $k(t)=(1-t)k_0+tk_1$ 插值。输入在创建时复制。

| 模式 | 约束 |
|---|---|
| `scaled` | 锁定所有盘坐标。真尺寸乘 $k_0/k(t)$ |
| `radial` | 锁定相对 `anchor` 的真半径和初始方位 |
| `tree` | `parents[i]` 为 −1 表示根，或引用下标更小的父点。父表与原顶点等长。保留树边真长和随动标架相对角 |
| `fan` | 按边界顺序传入严格凸多边形，首点固定，首边方向固定，保留所有边和从首点引出的对角线。最弱曲率端无法保持严格凸性时拒绝 |

`attachments` 每项为 `{a,b,t}`，引用原顶点或前面已追加的点，在其测地段上按真弧长比例 $0\le t\le1$ 追加一个材料点。此处的比例固定，不随时间参数改变。

- `plan.mode,toCurvature,speedBounds,convexity` 是只读设定和界。速度用公共单位曲率图的弧长对 $k$ 求导。`fan` 模式的 `convexity` 含最弱端的 `k,angles,minTurn,allowance`，其他模式为 `null`。
- `plan.at(t)` 要求 $0\le t\le1$，返回 `{k,curvature,points,headingDeltas,positionAllowances}`。真实距离须在 `g.create({curvature:frame.curvature})` 中测量。方向增量由初始帧到本帧，不能逐帧反复累加。
- `plan.certifyPath(path,walls,radius,opts)` 中，路线为一个或多个点下标，墙为 `[[i,j],…]`。这里用的是下标，区别于静态碰撞的点坐标。`radius,margin` 均非负。`margin=0,maxIntervals=1024,maxDepth=32,scaleRadius=false`。中点预算至少 1，最大深度可为 0 至 52。启用同比缩放会连同安全余量一起缩放。
- 返回 `status,evaluations,comparisons`。`clear` 给 `minimumMargin`，无墙时为正无穷。`blocked` 给 `witness`，其中有时间 `t`、曲率、路线与墙下标、各自最近点和比例、`distance,required`。`inconclusive` 给未解决 `interval`。数值余量属于工程估计，实数证明和反例见[专题 E](mechanisms.md#topic-e)。

~~~js
const v = g.regularPolygon(g.origin,4,1)
const plan = g.curvaturePlan({
  vertices:v, mode:'fan', toCurvature:-4,
  attachments:[{a:0,b:1,t:.5}, {a:2,b:3,t:.5}]
})
console.log(plan.at(.5).curvature) // -2.25
console.log(plan.certifyPath([4,5], [[1,2],[3,0]], .2).status) // clear
~~~

### 离线区间判定

`plan.provePath(path,walls,radius,opts)` 具有相同输入及额外选项 `bits=160`，为 64 至 2048 的整数。它用定点向外舍入、实数曲率平方根和整数段距判定，直接从原始输入推导，计算量高于 `certifyPath`。详见[专题 E.8](mechanisms.md#proof)。

| 输出 | 意义 |
|---|---|
| 公共 `status,bits,evaluations,comparisons` | 状态、定点小数位数、取样次数和段对检查次数 |
| `clear` 与 `minimumMargin` | 理想变形全程物理净空减阈值的正下界，空墙表为正无穷 |
| `blocked` 与 `witness` | 给 `t,pathIndex,wallIndex,distanceUpper,requiredLower`，在该时刻物理最短距离的上界严格小于所需阈值下界 |
| `inconclusive` 与 `interval,reason` | 未决时间区间。`budget`、`depth`、`precision` 分别指细分预算、深度和无法严格分离的数值范围，后者包括恰切 |

~~~js
const proof = plan.provePath([4,5],[[1,2],[3,0]],.2,{bits:160})
console.log(proof.status) // clear
~~~

证明对象使用原始二进制输入所定义的实数族。`at(t)` 舍入后的实际碰撞形状仍需单独留余量。`inconclusive` 应视为需要检查，不能直接放行。

本例仅把左右两整边视为墙。真实门还须补上门框的两小段。连续净空检验只对传入的路线、墙和半径生效。
