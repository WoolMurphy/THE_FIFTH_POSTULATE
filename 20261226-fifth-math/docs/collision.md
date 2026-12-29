# 双曲测地墙、圆盘连续碰撞与第一人称移动

属于《第五条公设》数学引擎，任务 `20261226-fifth-math`。实现见 [src/collision.js](../src/collision.js)，运行时由 [geometry.js](../geometry.js) 统一注册到 `FP.geometry`。

**接入要点。** 地面墙是有限测地线段，玩家是半径固定的测地圆盘。一次输入沿测地线前进，先解首个接触位置，再在圆心的正交切平面里处理所有同时接触。相机和携带物的方向沿真实行走折线平行移动。只需判断是否会撞墙时用 `sweepCircle`，需要得到安全终点和朝向改变量时用 `moveCircle`。关卡编译有独立的精确拓扑模式。

## 1　可运行示例

以下示例假设已加载 `geometry.js`，在 Node 中也可将首行换为 `const g = require('./geometry.js')`。

~~~js
const g = globalThis.FP.geometry
const o = g.origin
const middle = g.move(o, 0, 1)
const gate = {
  id: 'north-gate',
  a: g.move(middle, -Math.PI / 2, 1),
  b: g.move(middle,  Math.PI / 2, 1)
}
const walls = g.prepareWalls([gate])
const ray = g.raycast(o, 0, walls, 4)
const hit = g.sweepCircle(o, 0, 4, 0.17, walls)
const step = g.moveCircle(o, 0, 4, 0.17, walls)
console.log(ray.distance, hit.distance, hit.contacts[0].feature, step.status)
// 数值约为 1、0.83，特征为 edge，移动状态为 blocked
~~~

同一条地面射线可扫过 4 个距离单位。射线到墙走 1，圆心到首次接触只走 0.83。盘中直线 `x = middle.x` 和上面的墙通常不同，约定的墙是过 `a,b` 且与单位圆正交的测地弧。

第一人称横移时，速度方向和视线方向可以不同。下例把返回的总平行移动角应用于旧视线。`path` 可用于精确记录每个折点，支持携带方向谜题。

~~~js
function stepPlayer(state, relativeAngle, distance, radius, collisionWalls) {
  const result = g.moveCircle(
    state.point, state.heading + relativeAngle, distance, radius, collisionWalls
  )
  return {
    point: result.point,
    heading: g.wrapAngle(state.heading + result.rotation),
    status: result.status,
    partialPath: result.path,
    recovery: result.resolution,
    pending: result.pending,
    pendingDirection: result.travelHeading
  }
}
const player = stepPlayer(g.pose(), 0, 4, 0.17, walls)
console.log(g.distance(o, player.point), player.heading)
// 约为 0.83、0
~~~

若 `status === 'limit'`，返回位置已经过检查，`pending` 是仍可尝试的**投影后**位移量。下一次可从 `point` 沿 `travelHeading` 继续扫掠。`remaining` 含已经被阻挡而消去的法向运动，不宜直接重放。`status === 'unresolved'` 需要检查 `resolution.status` 和墙的局部几何，保留最近可用的合法姿态。不要在同一帧直接跳至原计划终点。

## 2　接口约定与异常

实例 `g.k = sqrt(-g.curvature)`，默认 1。本文以 \(K=-k^2<0\) 为准。点为开单位盘的 `{x,y}`。角度自当前位置的局部 \(+x\) 轴起算，逆时针为正，单位为弧度。函数参数和返回的距离都用**物理双曲弧长**。文中无量纲推导用 \(s=k\,d\)。法向量以所指明点的局部正交标架表达，不能当成盘坐标的微分直接加到点上。

### 2.1　点、直线和线段

| 调用 | 返回与行为 |
|---|---|
| `projectLine(p,a,b)` | 无限直线的正交投影。返回 `{point,distance,signedDistance,along,normal}`。`along` 是从 `a` 沿 `a→b` 到垂足的有向真弧长，可超出有限线段。`normal` 是 `p` 处使有向距离增大的单位向量 |
| `signedDistanceToLine(p,a,b)` | 以 `a→b` 为正方向，左侧为正。对调端点后变号 |
| `distanceToLine(p,a,b)` | 上一项的绝对值 |
| `closestOnSegment(p,a,b)` | 返回 `{point,distance,along,t,feature,normal}`。`along` 在闭区间内，`t` 是真弧长比例。`feature` 为 `edge`、`a`、`b`、`point`。`normal` 在 `p` 处指向远离墙的一侧 |
| `distanceToSegment(p,a,b)` | 到闭线段的最小距离，包含两端 |
| `lineRelation(a,b,c,d)` | 静态精确分类，返回 `intersecting`、`asymptotic`、`ultraparallel` 或 `coincident` |
| `lineIntersection(a,b,c,d)` | 两条无限直线有有限交点时返回 `{kind:'point',point,distance,along,alongB,t,u}`，其中 `distance = abs(along)`。`along,alongB` 是两条线从各自首端量起的有向弧长，`t,u` 为各自除以给定两点间弧长后的值。重合时返回 `{kind:'coincident',point:null}`，仅在理想边界相遇和超平行均返回 `null` |

无限直线要由两个不同点定义。有限段允许两个端点完全相同，此时按点处理，`t=0`。若 `p` 落在墙上，到墙距离没有唯一的外向梯度，`closestOnSegment` 取支撑直线的左法向。退化点与查询点重合时取 \(+x\)。这个约定用于获得确定结果，不能用它推断玩家原本在墙的哪一边。

### 2.2　射线和交点区间

| 调用 | 返回与行为 |
|---|---|
| `raySegment(origin,angle,a,b,maxDistance=Infinity)` | 无交为 `null`，否则返回下面的闭区间记录，范围已裁剪到 `[0,maxDistance]` |
| `raycast(origin,angle,walls,maxDistance=Infinity)` | 最近的一条墙，同一记录加 `wallIndex,id`。完全同距离按输入顺序优先 |
| `segmentIntersection(a,b,c,d,{exact=false}={})` | 无交为 `null`，否则从 `a` 出发按 `a→b` 排序，记录再加 `t,endT`。两段都允许退化为点。`exact:true` 用输入双精度数的精确二进制有理值作拓扑判断 |

命中记录为 `{kind,point,endPoint,distance,endDistance,u,endU,normal}`。

- `kind` 取 `point` 或 `overlap`。单点命中两端字段相等。共线并覆盖射线起点时，首端是起点，`distance=0`。
- `distance,endDistance` 是沿第一条射线或线段的弧长。`t,endT` 是第一条**有限段**的弧长比例。
- `u,endU` 是第二条有向墙上的弧长比例，可能递减。退化墙取零。
- `normal` 是首交点处墙的左法向，退化墙为 `null`。如需面向观察者，按入射方向的内积自行翻转。碰撞记录提供的是圆心外向法向，两者表达的点和方向约定不同。

`exact:true` 适合拓扑审查、自交统计、合并共边前的判断。精确的是给定二进制坐标的关联关系。输入在调用前已经经过三角函数或等距变换舍入，几何上希望共线的三点可能在这些坐标中严格不共线。运行时默认模式按局部误差合并极小横向残差，关卡连接身份应由拓扑编号决定。返回点、弧长、比例均为双精度近似量。

### 2.3　墙、扫掠和移动

`walls` 可以是 `[{a,b,id?}, ...]`、`[[a,b], ...]`，也允许混合。墙双面、静止、无厚度，两个端点闭合。圆盘半径必须为正，零半径请使用射线。墙表与每次运动都在同一个坐标图内。

- `prepareWalls(walls)` 复制端点并预计算系数，返回只有 `count` 可见的只读句柄。重复传入同一实例的句柄直接复用。不能跨 `g.create(...)` 实例或跨 Worker 序列化复用。`id` 按原值保留，推荐使用稳定的字符串或整数。开关门、换局部坐标图、修改端点后重新准备。
- `sweepCircle(start,angle,distance,radius,walls,options={})` 返回 `null` 或 `{kind,point,distance,fraction,normal,wallIndex,id,contacts,tolerance}`。记录的是圆心**首次接触**。`fraction` 是本次行程比例，零行程取零。`kind` 为 `overlap`（初始穿入超过容差）、`hit`（入射接触）或 `touch`（静止、离开或相切）。默认包含单点相切和起点接触。`blockingOnly:true` 用于只查阻挡和初始穿入。`tolerance` 给出该次接触判断实际采用的长度容差。
- `resolveCircle(start,radius,walls,options={})` 返回 `{ok,status,point,distance,contacts}`。`clear` 和 `resolved` 对应 `ok:true`。`disabled`、`infeasible`、`limit` 和 `precision` 对应 `ok:false`，返回原位置及零修正距离。四者分别表示关闭了修正、局部半平面约束不相容、超出最大修正量和验证未能确认净空。失败并不能证明整个关卡无合法位置。
- `moveCircle(start,angle,distance,radius,walls,options={})` 先尝试解嵌，再做阻挡扫掠和滑动。返回 `{status,point,distance,remaining,heading,rotation,travelHeading,pending,path,contacts,iterations,resolution}`。`distance` 只累计命令产生的折线长度，初始修正另见 `resolution.distance`。`path` 从原位置开始，包含非零修正和各次行进的终点。`rotation` 为全路径的平行移动角，`heading` 为输入 `angle` 加上该角后归一化的方向。`travelHeading` 为最后的速度方向，遇到 `blocked` 或 `unresolved` 时为 `null`。

| 移动状态 | 含义 |
|---|---|
| `clear` | 命令未遇阻挡。仅有初始修正时也可为此值 |
| `contact` | 到达命令终点时恰好接触 |
| `slid` | 遇阻后按切向速度继续，本次投影后的行程已用完 |
| `blocked` | 剩余投影速度为零或不可分辨，或禁用了滑动 |
| `limit` | 达到最大扫掠次数，仍有 `pending` |
| `unresolved` | 初始解嵌失败或后续发现超过本地容差的穿入 |

每个接触记录含 `wallIndex,id,point,wallPoint,normal,feature,u,distance,clearance`。`point` 为圆心，`wallPoint` 是当时的最近墙点。`normal` 是圆心处远离该墙的单位法向。`u` 是最近墙点的弧长比例。`clearance = d(圆心,墙) − radius`，负数表示穿入。`distance` 从本次查询开始量起，在 `moveCircle.contacts` 中为累计移动距离，不含初始修正。修正前的穿入另见 `resolution.contacts`。一个时刻可以同时接触多条墙，按原输入顺序返回。首选法向先取最深穿入，再取入射分量最负的墙。滑动使用整个接触集合。

| 选项 | 默认值 | 行为 |
|---|---|---|
| `tolerance` | `1e-10 * radius` | 物理距离，要求 `0 ≤ tolerance < radius`。零值仍有计算舍入下限 |
| `blockingOnly` | `false` | 控制 `sweepCircle` 是否忽略单纯触切、起点沿墙或离墙。`moveCircle` 固定使用阻挡模式 |
| `resolve` | `true` | 尝试初始解嵌，仍可检查被禁用时的初始重叠 |
| `maxCorrection` | `2 * radius` | 非负物理长度，限制单次解嵌量，避免把角色推出局部区域 |
| `slide` | `true` | 为假时在首次阻挡处停下 |
| `maxIterations` | `8` | `1..64` 的整数，限制一次移动的扫掠次数，含无碰撞的末段 |

坐标、角度、距离和选项数值应为有限 `Number`，射线最大长度允许 `Infinity`。负的运动长度无效，如需后退请将角度加 \(\pi\)。非数值字段、错误墙表、选项类型错误一般抛 `TypeError`。盘外点、非法半径、非法次数、退化直线或无法可靠表示的相关位置抛 `RangeError`。数值失败应优先重新选局部坐标图，不能把异常当作“前方无墙”。

### 2.4　单墙等距边界

`g.offsetBoundary(a,b,radius)` 为一条静止闭墙和正圆心距创建只读句柄。它保存两个盘点的副本。连续贴墙的运动受指定轨迹约束，`moveCircle` 仍按第 6.3 节处理自由滑动。其他墙的净空需要独立检查，见第 6.6 节。

| 字段或调用 | 含义 |
|---|---|
| `length, radius` | 原墙真长和指定圆心距 |
| `edgeLength, capLength` | 单侧等距曲线真长和单个半圆端帽真长 |
| `perimeter, area` | 整条边界的真周长和内部双曲面积 |
| `sample(s=0)` | 以真弧长采样，返回 `{s,point,wallPoint,heading,normal,feature,u}` |
| `transportDelta(s0,s1)` | 在给定的两个弧长参数间沿实际曲线被动运输方向，返回 \([-\pi,\pi)\) 的角增量。允许反向或多圈 |

`point` 是圆心，`wallPoint` 是最近墙点，`u` 是该墙点沿原墙的真弧长比例。`normal` 是圆心处离墙的单位法向。`heading` 是沿参数增加方向的单位切向角，倒走时若要面朝速度，另加 \(\pi\)。返回的 `s` 已归入 \([0,\texttt{perimeter})\)。保存运动进度时应另外保留**未折回的**弧长。两次采样位置相同，方向指针可能已经转过整圈路径的曲率积分。

## 3　由双曲面推导正交投影

**理论依据。** 采用洛伦兹乘积 \(\langle X,Y\rangle=X_xY_x+X_yY_y-X_tY_t\)，上叶 \(\langle X,X\rangle=-1\)。双曲面测地线指数公式和闭凸集投影唯一性可参见 Ferreira、Németh 与 Zhu 的公式 (9)、命题 3。[Convexity of sets and quadratic functions on the hyperbolic space](https://arxiv.org/pdf/2110.06514)

以下各式是针对游戏数据布局的推导。令 \(m_p=1-|p|^2\)，盘点提升为

\[
P=\left(\frac{2p}{m_p},\frac{2-m_p}{m_p}\right).
\]

记大写 \(A,B,P\) 为相应提升点，\(L=k\,d(a,b)>0\)。从 \(A\) 指向 \(B\) 的单位切向量为 \(T=(B-\cosh L\,A)/\sinh L\)，选向左的单位类空向量 \(N\) 同时正交于 \(A,T\)。于是直线、法向平移和费米坐标为

\[
Y(u)=A\cosh u+T\sinh u,\qquad
P=\cosh v\,Y(u)+\sinh v\,N.
\]

可直接对 \(u,v\) 求导验证度量

\[
k^2\,d\ell^2=dv^2+\cosh^2 v\,du^2.
\]

取内积得 \(S=\langle P,N\rangle=\sinh v\) 和 \(W=\langle P,T\rangle=\cosh v\sinh u\)，从而

\[
 v=\operatorname{asinh} S,\qquad
 u=\operatorname{asinh}\!\left(\frac{W}{\operatorname{hypot}(1,S)}\right).
\]

因为 \(\cosh(k d(P,Y(w)))=\cosh v\,\cosh(u-w)\)，在整条直线上唯一最近点为 \(Y(u)\)，在线段上只需将 \(u\) 截到 \([0,L]\)。这还给出一个免去远端相减的判据。比较 \(|p-a|^2 m_b\) 和 \(|p-b|^2 m_a\) 即可确定较近端点。从该端点向另一端建立标架，其纵向坐标不大于 \(L/2\)。只要它大于零，垂足就在段内。若选了反向标架，必须将有向距离和梯度的符号一同翻转。

### 3.1　盘内直接求值

实际代码不逐点构造三个大洛伦兹坐标。记 \(e\) 为 \(a\) 处朝 \(b\) 的正交单位切向量，\(z=p-a\)，\(J(x,y)=(-y,x)\)。盘点增量与物理标架的尺度相差 \(k m_p/2\)。在无量纲长度下，切向量 \(e\) 的提升是

\[
 T=\left(e+2a\,\frac{a\cdot e}{m_a},\ 2\frac{a\cdot e}{m_a}\right).
\]

将 \(e\) 换为 \(Je\) 得 \(N\)。代入 \(\langle P,N\rangle,\langle P,T\rangle\) 展开，记 \(\lambda=\det(a,e)/m_a,\ \nu=-a\cdot e/m_a\)，便有

\[
 S=\frac{2}{m_p}\left[\det(e,z)+\lambda |z|^2\right],\qquad
 W=\frac{2}{m_p}\left[e\cdot z+\nu |z|^2\right].
\]

\(S\) 对无量纲正交标架的梯度和有向距离的物理单位梯度分别为

\[
 G=Je+2\lambda z+pS,\qquad
 n=G/\sqrt{1+S^2}.
\]

可由直接求导或 \(\|N+SP\|^2=1+S^2\) 验证。正交投影也可写成 \(\exp_p[-(v/k)n]\)。物理距离的绝对值梯度在 \(v\ne0\) 时为 \(\operatorname{sgn}(v)n\)。若最近点是端点 \(q\)，则改用 \(-\log_p(q)/d(p,q)\)。

实现使用

\[
\ell=|b-a|,\quad D=\sqrt{\ell^2+m_a m_b},\quad
e=\frac{m_a(b-a)/\ell-a\ell}{D},\qquad
\lambda=\frac{\det(a,b)}{\ell D}.
\]

最后一式在除以近零的 \(m_a\) 前就消去了共同因子。长墙恰好穿过盘心附近时，若始终围绕端点计算，两个量级为 1 的项可能抵消到小于 \(10^{-12}\)。此时切换到等价的中心式

\[
 n_0=Je-2\lambda a,\quad
 S=\frac{2}{m_p}\left[n_0\cdot p+\lambda(1+|p|^2)\right],\quad
 G=n_0+(S+2\lambda)p.
\]

对接近直径的墙，\(\det(a,b)\) 用乘积残差补偿。所用二进制拆分技术来自 Dekker 的浮点乘法研究。补偿改善通常精度，不能消除输入本身已经丢失的位数。[Dekker，A Floating-Point Technique for Extending the Available Precision](https://doi.org/10.1007/BF01397083)

## 4　相交、重合与理想边界

### 4.1　实时射线

把上一节的标架建立在射线原点，以射线方向为 \(T\)。墙端点记为 \(A,B\)，它们的横向分量为 \(S_A,S_B\)，纵向分量为 \(W_A,W_B\)。

两横向分量严格同号时，整条有限段位于给定测地线的同一侧。两者均为零时，端点的有向坐标分别为 \(\operatorname{asinh} W_A,\operatorname{asinh} W_B\)，直接与射线截取区间求交。这样同时覆盖相反方向重合、点墙、起点落在墙上和零长度射线。

其余情况取 \(\alpha=|S_B|,\ \beta=|S_A|\)，并按相同因子缩放使两者最大值为 1。未来向量 \(Z=\alpha A+\beta B\) 的横向分量为零，正系数组合恰位于闭线段所张的锥内。由 \(-\langle A,B\rangle=\cosh L\) 得

\[
 M=\sqrt{-\langle Z,Z\rangle}=
 \operatorname{hypot}\!\left(\alpha+\beta,\ 2\sqrt{\alpha\beta}\sinh(L/2)\right).
\]

交点为 \(Z/M\)，射线上的有向长度和墙上的弧长比例为

\[
 s=\operatorname{asinh}\!\frac{\alpha W_A+\beta W_B}{M},\qquad
 u=\frac1L\operatorname{asinh}\!\frac{\beta\sinh L}{M}.
\]

最后检查 \(0\le s\le k\,d_{\max}\)。只有一个端点在支撑线上时直接取比例 0 或 1。若纵向项抵消超过七个二进制位，可用墙的独立法向公式 \(S_0\cosh s+B_0\sinh s=0\) 在原点附近重新求 \(s\)，其中 \(B_0=G\cdot T\)。这一步仅针对 \(|S_0/B_0|<1/2\)、方向分辨率足够的近交点，避免把近边界大距离强行表示成已舍入到 1 的 \(\tanh s\)。

重算后，起点接触判据也要改用独立估计。令 \(z\) 为射线起点在墙上的投影弧长，截到 \([0,L]\)，两端法向扰动上界估计为 \(e_A,e_B\)。解法向 Jacobi 方程 \(J''=J\) 给出

\[
 |J(z)|\le e_A\frac{\sinh(L-z)}{\sinh L}
             +e_B\frac{\sinh z}{\sinh L}.
\]

以该量配合起点坐标误差判断 \(S_0\) 是否可视作零。若继续使用已丢失精度的纵向和来判断，会把可分辨的正距离也合并到起点。取墙 \((k,\pm0.7)\) 和原点发出的 \(\pi/4\) 射线，墙在 Klein 模型中为 \(x=2k/(1.49+k^2)\)，故真距离趋于 \(2\sqrt2/1.49\approx1.89827\)。即使 \(k=10^{-16}\)，两端点横向小坐标仍提供充足的有效位。

### 4.2　关卡编译的精确静态判别

盘点在 Klein 圆盘的射影齐次坐标是 \(H(p)=(2x,2y,1+x^2+y^2)\)。有限二进制浮点数可写成整数除以二的整数次幂。给单点两个坐标选共同分母 \(D\)，即 \(p=(X/D,Y/D)\)，将 \(H\) 同比例放大为

\[
 (2XD,\ 2YD,\ D^2+X^2+Y^2).
\]

这三个数可由 `BigInt` 精确生成。给定两个不退化的有向点对，构造 \(\ell_1=H(a)\times H(b),\ \ell_2=H(c)\times H(d)\)，再令 \(Q=\ell_1\times\ell_2=(X,Y,T)\)。

| 判据 | 几何含义 |
|---|---|
| \(Q=0\) | 两条支撑直线重合 |
| \(D_Q=T^2-X^2-Y^2>0\) | 唯一盘内交点 |
| \(D_Q=0,\ Q\ne0\) | 共用一个理想端点，无有限交点 |
| \(D_Q<0\) | 超平行，延长 Klein 弦所得的射影交点在盘外 |

有限交点恢复为 \((X,Y)/(T+\operatorname{sgn}(T)\sqrt{D_Q})\)。如果目标位置在本坐标图里不能表示为开盘点，`lineRelation` 仍能提供拓扑，求坐标则可能抛 `RangeError`。

**静态坐标舍入。** 分别把分子与分母转成双精度再相除，可能损失距边界仅余的一个浮点间隔。实现先缩放取得初值，再用整数逐坐标校正到最近的双精度数，恰逢中点时取尾数为偶数的一侧。以横坐标绝对值 \(x=|X|/(|T|+\sqrt{D_Q})\) 为例，若所在指数区间的间距为 \(2^{-j}\)，相邻格点的中点为 \(i\,2^{-j-1}\)，\(i\) 为正奇数。令

\[
 R=2^{j+1}|X|-i|T|.
\]

若 \(R<0\) 则 \(x\) 在中点左边，否则由 \(R^2-i^2D_Q\) 的整数符号精确决定。类似地先和二的整数幂比较，找出正确的指数区间。次正规数统一取 \(j=1074\)。这个步骤只在静态交点和静态最短点对恢复坐标时使用。

**弧长与法向独立计算。** 设 \(\epsilon=2^{-53}\)，取 \(a=(1-2\epsilon,0)\)、\(b=(1-\epsilon,0)\)，第二条线经过 \(c=(a_x,-\epsilon)\)、\(d=(b_x,\epsilon)\)。横轴交点满足 \(1-x=\sqrt{7/2}\,\epsilon+O(\epsilon^2)\)，横坐标只能舍到 \(a_x\)，但实际从 \(a\) 出发的弧长比例约为 \(0.09632254\)。故交点参数由下一节的齐次距离公式计算。若第二条线的协向量为 \((u,v,w)\)，其左法向平行于 \((u,v)+w(x,y)\)。代入精确交点时先以整数算出 \(uT+wX,vT+wY\)，最后才处理根号和归一化。不要把返回的舍入点重新量距，当作对极端尺度参数的精确复核。

精确有限段模式先以 \(\ell_i\cdot H(p)\) 的整数符号做双侧测试。在共线、退化和端点接触时，沿正分母的 Klein 齐次坐标做整数交叉相乘比较，选出处于两段上的端点并按第一段方向排序。只在输出实际物理长度时回到双精度。该实现直接使用二进制有理数，几何谓词与近似位置分开。关于近退化时行列式符号的重要性，可参阅 Shewchuk 的原始研究说明。[Robust Predicates for Computational Geometry](https://www.cs.cmu.edu/~quake/robust.html)

**反例。** 取横轴直径和经过 \((1/2,1/4),(5/8,1/8)\) 的测地线。后者是圆心 \((1,5/8)\)、半径 \(5/8\) 的正交圆，理想端点为 \((1,0)\)。把第二个点的纵坐标向下减 \(2^{-56}\)，分类变成相交。向上加 \(2^{-55}\)，分类变成超平行。三种输入相差各方向上一个双精度间隔，固定的通用 epsilon 无法区分它们。

### 4.3　两条有限段的最短距离

`closestSegments(a,b,c,d)` 返回 `{kind,distance,point,wallPoint,t,u}`。`point` 和 `wallPoint` 分别在第一段和第二段上，`t,u` 是各自的真弧长比例。相交时距离为零，`kind` 取 `point` 或 `overlap`。若重合一段，则取从 `a` 出发最早到达的公共点。正距离时，至少有一侧取端点归为 `endpoint`，两垂足都在段内则为 `perpendicular`。两个点段、一个点段与一条普通段均可输入。该接口适合静态关卡、斜通道净空和离线复核。

**容易漏掉的情形。** 在第 3 节的费米坐标中，令两墙各自垂直于横轴，分别经过 \(u=\pm0.35\)，每段覆盖 \(-2\le v\le2\)。最短距离为 0.7，发生在两段中点。把四个端点分别投影到另一段，四个结果都比 0.7 大。超平行直线的唯一公垂线使距离最小，这是经典定理。[Caroline Series，Hyperbolic Geometry，定理 2.22](https://warwick.ac.uk/fac/sci/maths/people/staff/caroline_series/hyperbolic_geometry_ma448_lecture_notes.pdf#page=42)

~~~js
function perpendicularWall(s) {
  const foot = g.move(o, 0, s)
  return [g.move(foot, -Math.PI / 2, 2), g.move(foot, Math.PI / 2, 2)]
}
const pair = g.closestSegments(...perpendicularWall(-0.35), ...perpendicularWall(0.35))
console.log(pair.kind, pair.distance, pair.t, pair.u)
// perpendicular，约 0.7、0.5、0.5
~~~

**有限候选的完备性。** 两闭线段紧致，距离达到最小值。先由精确求交处理零距离。对于正距离，若一个最优点是端点，另一点必为另一段的垂足或端点。其余情形下两个弧长参数都在开区间，距离函数对二者的偏导都为零，第一变分公式给出最短连接段同时正交于两条支撑线。因此最多只需比较四个端点对、四个“端点与垂足”对以及一对内部公垂足。垂足在有限段外时舍弃该候选。仅在理想边界相遇的支撑线并无有限公垂线，有限段的最小值仍在上述端点分支中。

**整数形式的同一算法。** 沿用第 4.2 节的齐次整向量。将支撑线协向量 \(\ell=(x,y,t)\) 转成洛伦兹法向 \(n=(x,y,-t)\)，无需除以它的范数。记 \(a_n=\langle n,n\rangle>0\)，则

\[
 \Pi_n(P)=a_nP-\langle P,n\rangle n
\]

是正交投影的齐次代表，因为它在 \(n^\perp\) 上且与 \(P\) 共同张成包含法向 \(n\) 的平面。若另一条线的法向为 \(m\)，令

\[
 B=\langle m,n\rangle^2-a_m a_n.
\]

当且仅当 \(B>0\) 时两线超平行。此时 \(\Pi_n(m)\) 与 \(\Pi_m(n)\) 的洛伦兹平方分别为 \(-a_n B\) 和 \(-a_m B\)，两者同在 \(\operatorname{span}(m,n)\) 内，分别代表两条线上的公垂足。齐次向量的时间分量可为负，恢复盘点时取指向未来的同一射影代表。垂足是否落在相应 Klein 弦上仍可用整数比较。该判别有效区分“支撑线有公垂线”和“最短公垂足确实落在有限墙内”。

对任意一对候选类时齐次整向量 \(U,V\)，定义

\[
 R(U,V)=
 \frac{\langle U,V\rangle^2-\langle U,U\rangle\langle V,V\rangle}
      {\langle U,U\rangle\langle V,V\rangle}
 =\sinh^2(kd).
\]

分母严格为正。比较 \(R\) 的有理数交叉乘积即可精确选出最小候选。最后用 \(d=k^{-1}\operatorname{asinh}\sqrt R\) 返回物理长度。代码先按二进制位数拆分分子和分母，再按偶数指数开方。这样即使真间隔为 \(10^{-300}\)，也不必先把其平方存入 `Number`。正距离超出浮点可表示域时抛 `RangeError`。在远端坐标图中，返回的两个点可能因舍入而比解析距离更不准确。需要距离时应直接取 `distance`。拓扑、最优候选选择与第 4.2 节的坐标舍入由整数比较决定，开方、反双曲函数和弧长比例仍按双精度近似。

**与变形模块的分工。** `g.segmentClearance` 通过凸距离函数的支撑线给出可调容差的数值上下界，适合反复评估路径变形。`g.closestSegments` 用上面的有限候选与精确整数比较，独立验证每个固定配置。它只回答某个确定曲率与端点配置下的最短距离。检查一次或有限次静态帧不等于认证整个连续变形期间的净空。

## 5　圆盘玩家的连续碰撞

### 5.1　几何对象与算法选择

半径 \(r>0\) 的玩家在圆心 \(P\) 处与静止墙段 \(C\) 相交，当且仅当 \(d(P,C)\le r\)。因此圆心的禁入区域由两条等距曲线和两个端帽围成。若在圆盘图中给墙加上固定像素半宽，物理半径将随位置变化。若仅检查帧末位置，移动路径可从墙的一侧穿到另一侧且两个端点都合法。

| 方法 | 数学性质 | 在这个模块中的用途 |
|---|---|---|
| 固定步长采样 | 任意有限步长都可以构造被漏掉的窄穿入区间 | 只用于调试观察 |
| 以净空作步长 | \(d(\cdot,C)\) 为 1-Lipschitz，精确算术下不会跳过首碰。近切时前进量可能极小 | 复杂隐式障碍的备选 |
| 分支解析根 | 测地线与支撑线等距曲线、端点圆都有显式表达 | 实时主路径 |
| 凸距离最小化和二分 | 利用整条有限段的距离凸性，可独立复核近重根 | 病态分支和测试参考 |

通用曲空间的测地线步进、商空间和光照问题可参阅 Coulon 等人的实现研究。此处的有限墙段解析碰撞与下文多墙响应是针对本项目的推导，未主张文献首创。[Ray-marching Thurston geometries](https://arxiv.org/abs/2010.15801)

**完备性论证。** 设起点严格在禁入区外。若首碰的最近点是端点，必在对应端点圆上。若最近点在段内，首碰必在无限支撑线的两条等距曲线上。某个端点的整个闭圆盘都属于禁入区，因此端点圆的候选入口不必再检验是否位于“半圆”一侧。相反，无限支撑线带状区域有段外部分，带状入口必须检验垂足是否在段内。如果初始已经在带内但投影在段外，进入有限区域前必先遇端帽。由第 6 节的凸性，带状区域与一条测地线的交是区间，离开后不会再次进入。取所有有效入口的最小值即可。

这种分解顺便给出独立设计量。物理长度为 \(D\) 的测地墙段扩张半径 \(r\) 后，禁入区面积与周长为

\[
 \mathcal A=\frac{2D}{k}\sinh(kr)+\frac{2\pi}{k^2}(\cosh(kr)-1),\qquad
 \mathcal P=2D\cosh(kr)+\frac{2\pi}{k}\sinh(kr).
\]

第一项由费米度量积分或计算等距曲线弧长得到，两端帽相加形成一个圆。可检查 \(\partial_r\mathcal A=\mathcal P\)，以及 \(k\to0\) 时得到 \(2Dr+\pi r^2\) 和 \(2D+2\pi r\)。多个墙段的扩张区域一般重叠，计算关卡剩余面积时不能直接把这些单段面积相加。

### 5.2　支撑线两侧的入口

归一化半径为 \(\rho=kr\)，记 \(R=\sinh\rho,\ C=\cosh\rho\)。圆心从 \(P\) 出发，正交单位速度 \(U\) 的提升仍记为 \(U\)，归一化位移为 \(s\)。

\[
 X(s)=P\cosh s+U\sinh s,\qquad
 S(s)=\langle X(s),N\rangle=S_0\cosh s+B_0\sinh s.
\]

这里 \(S_0=S(P),\ B_0=G(P)\cdot U\)，右式的点积在圆心二维正交标架计算。若 \(a=|S_0|>R\) 且 \(b=-\operatorname{sgn}(S_0)B_0>0\)，第一次抵达支撑线带状区域需解

\[
 a\cosh s-b\sinh s=R.
\]

令 \(z=\tanh(s/2)\)，得到 \((a+R)z^2-2bz+(a-R)=0\)。取较早的根。为避开接近起点时的相消和长路径上双曲正切的饱和，分别使用

\[
 \Delta=b^2-(a-R)(a+R),\qquad
 z=\frac{a-R}{b+\sqrt\Delta},\qquad
 s=\begin{cases}
 2\operatorname{atanh}z & z<1/2,\\
 \log(a+b)-\log(R+\sqrt\Delta)& z\ge1/2.
 \end{cases}
\]

第二式也可直接将方程乘 \(2e^s\) 得到。若 \(b\le0\)，向前只会离开带状区域。若判别式严格为负则没有带状接触。因为 \(\|G\|^2=1+a^2\)，同一判别式还可写成

\[
 \Delta=C^2-\det(U,G)^2.
\]

代码在 \(a<1\) 时优先使用前一种形式，对较大的 \(a\) 使用后一种形式。这样避免在几乎平直的区域直接相减两个约为 1 的数，也避免在远距离正对墙时相减两个巨大的数。计算完成后，还需以接触时刻的最近端标架验证垂足落在墙段上。

### 5.3　端点圆的入口

对任意一个端点 \(Q\)，在圆心射线的费米标架内取分量 \(S_Q,W_Q\)，记

\[
 h=|S_Q|,\qquad c=\sqrt{1+h^2},\qquad
 u_Q=\operatorname{asinh}(W_Q/c).
\]

由第 3 节距离恒等式，

\[
 \cosh(k\,d(Q,X(s)))=c\cosh(s-u_Q).
\]

从圆外出发，若 \(W_Q\le0\) 则最近时刻不在前方。若 \(h>R\)，射线支撑线与该圆盘无交。其余情形下的首碰为

\[
 s=u_Q-\operatorname{asinh}\left(\frac{\sqrt{(R-h)(R+h)}}{c}\right).
\]

这避免用 \(\operatorname{acosh}(C/c)\) 计算接近 1 的参数。两个端点相同的墙只需这一支。

### 5.4　不把不确定的正判别式消掉

判别式接近零时，首碰时刻本身是病态量。在持续靠近的一侧，若真实净空误差约为 \(\varepsilon\)，法向闭合速度为 \(\sigma\)，简单根的一阶时刻误差约为 \(\varepsilon/|\sigma|\)。切触时 \(\sigma=0\)，二阶项主导。对边接触和端帽接触，无量纲距离在切点的二阶导数分别为 \(\tanh\rho\) 和 \(\coth\rho\)，由上述双曲余弦恒等式二次求导即可得到。数值上相同的长度误差在两类切触下造成的时间误差可能相差几个数量级。

运行时区分明确未命中、明确正根和需要复核的窄带。窄带内直接对**整段**距离函数进行凸搜索。已有初值严格在外，沿射线的距离导数为圆心外法向与已平行移动的单位行进方向之内积。导数单调，先二分极小值所在区间。一旦找到可靠内点，改为在起点和内点间二分首个入口。若始终只在舍入带内触及，闭查询返回触点，阻挡模式允许通过。每阶段最多 64 轮，浮点中点不可再细分时提前结束。

搜索上界可取

\[
 \min\{s_{\max},\ k\max(d(P,A),d(P,B))+\rho\}
\]

再加比较容差。理由是到 \(P\) 的距离在墙段上为凸函数，最大值在端点取得。三角不等式给出任何圆心接触位置到起点的上界。该界也避免为一次极长扫掠在障碍之后很远的地方构造无关盘点。

圆心落点还要通过有限段净空残差检查。若解析候选与净空矛盾，执行独立凸求根复核。`moveCircle` 准备提交无阻挡终点时再次检查候选墙。仍不能确认的位置会报告失败或抛出坐标精度异常。复核针对浮点病态情况，不能替代数学上的连续求交证明。

## 6　同时接触、解嵌与相机

### 6.1　同一平面内的响应

双曲平面是 CAT(0) 空间。对闭凸集 \(C\)，距离 \(d_C\) 是 1-Lipschitz 且沿测地线凸。可参阅 Bridson 与 Haefliger 的 II.2，特别是命题 2.2、2.4 和推论 2.5。[Metric Spaces of Non-Positive Curvature](https://link.springer.com/book/10.1007/978-3-662-12494-9) [推论 2.5 所在页](https://webhomes.maths.ed.ac.uk/~v1ranick/papers/bridsonhaefligerx.pdf#page=201)

具体地，取两个圆心的唯一投影，在墙内连接两投影。原圆心间的测地线与这条墙内测地线按相同比例走，其间距离不超过两端距离的线性插值。沿途每个圆心到墙的最小距离更小，这就是所需凸性。三角不等式给出 1-Lipschitz 性。对一段物理切向位移 \(v\)，在 \(p\) 处选择单位外法向 \(n\)，于是

\[
 d_C(\exp_p(tv))\ \ge\ d_C(p)+t\,n\cdot v,\qquad 0\le t\le1.
\]

在墙外这是凸函数的一阶支撑不等式。在墙上可以取支撑直线任一侧的单位法向作为次梯度，因为到支撑线的距离提供下界。对退化点墙任意单位方向都可作次梯度。

这条不等式同时解释三个操作。

1. 初始距离 \(d_0\) 超过半径且 \(n\cdot U\ge0\) 时可直接排除该墙。若 \(n\cdot U<0\)，只有 \(d_0+s_{\max}\,n\cdot U\le r\) 才可能命中。这里 \(s_{\max}\) 用物理弧长。
2. 正常接触后，只要本次投影后的速度对所有接触墙都满足 \(n_i\cdot v\ge0\)，这段新的测地线就不会再进入这些墙。仍须对其余墙重新扫掠。
3. 初始重叠时，可解保守约束 \(n_i\cdot v\ge r-d_i(p)\)。若成立，修正终点的净空达到要求，原本合法的墙在修正中途也不会被穿过。按最大修正量排除更远的墙是 1-Lipschitz 性的直接应用。

### 6.2　为什么不用逐墙反复推开

两个不正交的约束依次投影，后一次可能破坏前一次。以单位法向 \(n_1=(1,0)\)、\(n_2=(-1/2,\sqrt3/2)\) 和速度 \(u=(-1,-1)\) 为例。先把速度投影到 \(n_1\cdot v\ge0\) 得 \((0,-1)\)，再投到第二半平面得 \((-\sqrt3/4,-1/4)\)，其横分量又为负。

本实现每次在**同一个圆心切平面**求

\[
 \arg\min_v\|v-u\|^2,\qquad n_i\cdot v\ge b_i.
\]

滑动时 \(u\) 为入射单位速度，\(b_i=0\)。解嵌时 \(u=0,\ b_i=r-d_i(p)\)。依次加入约束。若旧最优点落在新增半平面外，新最优点必位于新增边界。否则沿新点到旧点的线段稍微移动，仍满足全部约束且目标严格下降，矛盾。写边界为 \(v=b_i n_i+\lambda Jn_i\)，前面的每个约束都给 \(\lambda\) 一个上界、下界或可行性条件。将 \(u\cdot Jn_i\) 截入共同区间就是新解。空区间说明该组半平面无公共点。若同时处理 \(m\) 个约束，最坏复杂度为 \(O(m^2)\)，无需任意次数的逐墙推挤。

零距离时没有唯一外侧。解嵌将线法向定向到横分量为正的一侧，横分量恰好为零时取纵分量为正的一侧。此约定可使反向重复墙在精确重合时使用同一修正约束。该平局规则依赖坐标标架。若关卡有明确可行侧，最好从最近已知合法姿态重放运动。两面正好相对的重叠墙可能使半平面系统无解，即使绕过墙端后在远处仍有可行空间。实现会原地报告 `infeasible`，不会声称找到了全局最短逃逸路径。

### 6.3　滑动模型的物理含义

去掉不可行的法向速度后，剩余位移按投影向量长度同比缩短。之后沿新的测地线自由飞行。这是一次无反弹的局部速度约束。接触后并不强迫角色贴在等距曲线上。

在光滑边上，从距离 \(r\) 的位置沿切向自由前进物理弧长 \(s\)，到支撑线的距离满足

\[
 \sinh(kd(s))=\sinh(kr)\cosh(ks).
\]

因此 \(d(s)-r=\tfrac12 k\tanh(kr)s^2+O(s^4)\)。离开墙面是负曲率下切向自由运动的几何结果。若设计要求全程保持净空 \(r\)，可以直接采用以下单墙边界参数化。以速度 \(v\) 沿弯曲轨迹行进需要持续的法向加速度 \(v^2\kappa_g\)，其物理来源可由关卡设计决定。

相机按每段真实位移累计 `transportDelta`。将折线加上终点返回起点的闭合弦，折线与直接平行移动之间的角差等于该闭合路径的曲率积分，按本项目符号为 \(-k^2 A_{\mathrm{signed}}\pmod{2\pi}\)。若直接用起点到终点的一次移动更新指针，会抹去玩家实际绕过拐角产生的偏转。若初始修正来自存档修复且不应影响谜题，可取 `resolution.point` 作为谜题参考路径的真正起点，忽略修正段。

### 6.4　贴墙轨迹的真弧长与接缝

设有向墙 \(W=[a,b]\) 长 \(L\)，\(\rho=kr\)，\(C=\cosh\rho,\ S=\sinh\rho,\ R=S/k\)。令 \(E=LC,\ H=\pi R,\ B=E+H,\ P=2B\)。沿逆时针巡行，禁入区域始终在左侧。令 \(\gamma(t)\) 以真弧长从 \(a\) 走向 \(b\)，\(\theta(t)\) 是其平行切向角。以墙点 \(Q\) 为起点沿相对角 \(\alpha\) 走半径 \(r\) 到 \(X\)。表中的角都相对于 \(a\to b\) 的正切方向。

| 弧长区间 | `feature` | 最近墙点 \(Q=\gamma(t)\) | \(\alpha\) |
|---|---|---|---|
| \([0,E)\) | `right` | \(t=s/C\) | \(-\pi/2\) |
| \([E,B)\) | `end` | \(t=L\) | \(-\pi/2+(s-E)/R\) |
| \([B,B+E)\) | `left` | \(t=L-(s-B)/C\) | \(\pi/2\) |
| \([B+E,P)\) | `start` | \(t=0\) | \(\pi/2+(s-B-E)/R\) |

相邻段共用接缝位置，以参数增加方向上的后一段命名。对 \(nP+E\)、\((n+1/2)P\)、\((n+1)P-H\) 等由公开尺寸直接构造的接缝值，代码检查对应的浮点表达式，避免求余时因一个浮点间隔之差选到前段。不同接缝落在同一输入值时可能因相位无法区分抛出 `RangeError`。墙退化为一点时设 \(\theta=0\)，从向下半径出发，\(\alpha=-\pi/2+s/R\)，`feature` 恒为 `point`，`u=0`。非退化墙对调两端后，整条轨迹的起点平移半个周期，正向仍为逆时针。

**证明。** 物理费米坐标下度量为 \(dv^2+\cosh^2(kv)\,dt^2\)。固定法距 \(|v|=r\) 时每单位墙长对应 \(C\) 单位圆心弧长。端帽的极坐标度量为 \(dv^2+(\sinh(kv)/k)^2\,d\alpha^2\)，故角速度为 \(1/R\)。法向是 \(\theta(t)+\alpha\) 沿半径平移到 \(X\) 的方向。把它逆时针转 \(\pi/2\) 就得到单位切向，四处接缝均连续。

**从接触恢复弧长。** 普通移动遇墙后若要切换到贴墙状态，可由 `sweepCircle` 的圆心 `point` 或 `moveCircle` 的接触记录反算周期内参数。先确认该接触没有深度重叠，并另行检查其他同时接触的墙。下面的 `tol` 是调用者接受的重定位误差。重定位后应以 `rail.sample(s).point` 作为后续轨迹的圆心。

~~~js
{
  function contactPhase(a, b, rail, x, tol) {
    const q = g.closestOnSegment(x, a, b)
    if (Math.abs(q.distance - rail.radius) > tol) throw new RangeError('off boundary')
    const E = rail.edgeLength, H = rail.capLength, R = H / Math.PI
    if (q.feature === 'edge') {
      return g.signedDistanceToLine(x, a, b) < 0 ? E * q.t : E + H + E * (1 - q.t)
    }
    if (q.feature === 'point') {
      const angle = g.bearing(a, x) + Math.PI / 2
      return R * (angle < 0 ? angle + 2 * Math.PI : angle)
    }
    const end = q.feature === 'b'
    const theta = g.transportAngle(a, q.point, g.bearing(a, b))
    const phi = g.bearing(q.point, x) - theta + (end ? 1 : -1) * Math.PI / 2
    const turn = Math.atan2(Math.max(0, Math.sin(phi)), Math.cos(phi))
    return ((end ? E : E + H + E) + R * turn) % rail.perimeter
  }
  const a = {x: -0.4, y: 0}, b = {x: 0.5, y: 0}
  const rail = g.offsetBoundary(a, b, 0.27)
  const start = g.move(g.origin, -Math.PI / 2, 1)
  const hit = g.sweepCircle(start, Math.PI / 2, 2, 0.27, [[a, b]])
  const s = contactPhase(a, b, rail, hit.point, hit.tolerance)
  const resumed = rail.sample(s)
  console.log(resumed.feature, g.distance(hit.point, resumed.point))
  // right，误差接近零
}
~~~

当原始速度大小为 \(v\)，相对当前正切的夹角为 \(\psi\)，可取有向切向速度 \(v\cos\psi\) 作为开始贴墙时的初值。若控制器选择保持这个切向速度，时间 \(\Delta t\) 后使用 \(s_1=s_0+v\cos\psi\,\Delta t\)。随身指针按下一节的弧段运输角更新。

对度量 \(dv^2+f(v)^2\,dt^2\)，Christoffel 符号 \(\Gamma^v_{tt}=-ff'\) 给出等坐标线的向内曲率 \(f'(r)/f(r)\)。边和端帽的有向测地曲率分别为

\[
 \kappa_e=k\tanh\rho,\qquad \kappa_h=k\coth\rho .
\]

非退化时 \(\kappa_e<k<\kappa_h\)，故轨迹为 \(C^1\)，接缝处二阶导数有跳变。相关经典曲率值见 [Cooper、Hodgson、Kerckhoff，第 5.4 节，第 95 页](https://web.math.ucsb.edu/~cooper/37.pdf#page=103)。

### 6.5　任意弧段的被动平行移动

记 \(T(A,B)\) 为沿测地线段的 `g.transportDelta(A,B)`。对起终参数 \(s_0,s_1\)，记 \(X_i\) 为圆心，\(Q_i\) 为最近墙点。令 \(\ell_e,\ell_h\) 分别为所走两侧等距曲线和两端帽的带符号总长度，反走为负，保留整圈。则

\[
\begin{aligned}
 \Omega &= k\ell_e\tanh\rho+k\ell_h\tanh(\rho/2),\\
 \Delta &= \operatorname{wrap}\!\left[
 -T(Q_0,X_0)+T(Q_0,Q_1)+T(Q_1,X_1)-\Omega
 \right].
\end{aligned}
\]

**推导。** 将曲线弧 \(X_0\to X_1\) 接上两条半径和反向的垂足路径。垂足只在一条测地线上来回走，折返运输相消。正向巡行时每段弧及对应半径围成正向区域，按高斯曲率积分得到 \(-k^2\) 倍其面积。等距边扫过的窄带面积为 \(S\,dt/k\)，对应弧长 \(C\,dt\)。端帽扇形面积为 \((C-1)\,d\alpha/k^2\)，对应弧长 \(R\,d\alpha\)。利用 \((C-1)/S=\tanh(\rho/2)\) 正好得到上式。多个区间拼接时内部半径也相消。平行移动与局部 Gauss–Bonnet 的关系可参阅 [Charles S. Peskin，Parallel Transport and Gaussian Curvature](https://math.nyu.edu/~peskin/gauss.pdf#page=1)。

走一整圈得 \(\Delta\equiv-k^2\mathcal A\pmod{2\pi}\)。另一条独立检验是 \(\oint\kappa_g\,ds=2E\kappa_e+2H\kappa_h=2\pi+k^2\mathcal A\)。因此切线回到原方向，玩家携带的自由指针一般没有回到原方向。用 \(\tanh(\rho/2)\) 和 \(4\pi(\sinh(\rho/2)/k)^2\) 计算角与圆面积，可保留小曲率下直接算 \(C-1\) 丢掉的部分。

~~~js
{
  const rail = g.offsetBoundary({x: -0.4, y: 0}, {x: 0.5, y: 0}, 0.27)
  const s = rail.edgeLength + rail.capLength / 2
  const stop = rail.sample(s)
  const pointer = g.wrapAngle(0.6 + rail.transportDelta(0, s))
  console.log(stop.feature, stop.heading, pointer, rail.transportDelta(0, rail.perimeter))
  // end，约 1.57079633、0.11783893、−1.29402201
}
~~~

**同一光滑段上的微小位移。** 当 \(h=s_1-s_0>0\) 很小时，分别计算上式的三项测地运输再相加会损失低位。先以 \(Q_0\) 为局部盘心，横轴沿 \(X_0\) 的正切平移回 \(Q_0\) 的方向 \(\theta\)。用复数记 \(w=\tanh(\rho/2)\)，\(z_0=-iw\)，\(\zeta=\overline{Q_0}e^{i\theta}\)。局部盘到公共盘的 Möbius 变换分母为 \(1+\zeta z\)，其导数的方向变化由分母幅角的负两倍给出。初始分母 \(D=1-iw\zeta\)。

- 边上 \(u=\tanh(kh/(2C))\)，局部终点为 \((u+z_0)/(1+u z_0)\)。把沿墙平移的分母乘回，合成分母增量 \(\delta D=u(\zeta-iw)\)。
- 端帽上 \(\phi=h/R\)，局部终点为 \(e^{i\phi}z_0\)，得到 \(\delta D=2w\sin(\phi/2)e^{i\phi/2}\zeta\)。

三项测地运输之和等于 \(-2\arg(|D|^2+\overline D\,\delta D)\)。直接取虚部 \(\operatorname{Im}(\overline D\,\delta D)\) 可避开两个近似幅角之差。实现只在同一片段、\(kh<1/4\) 且 \(w|Q_0|\le1/2\) 时采用该式，此时 \(|D|\ge1/2,\ |\delta D|\le1/4\)。跨接缝和长弧用前述闭合路径公式。两种方法均无需以帧为单位对方向做积分。

### 6.6　其他墙的安全范围

以下把接触视为合法，距离严格小于 \(r\) 才算穿入。轨迹在一张 \(H^2\) 坐标图中，墙均静止。对商空间须包含可能碰到的各提升像。只检查初末两点可能跳过一整段碰撞。直接用两点间的测地线代替真实轨迹又会切入原墙的扩张区域。

**整圈判据。** 对另外一条有限闭墙 \(V\)，沿 \(W\) 的整圈边界都能避免穿入 \(V\)，当且仅当

\[
 V\subseteq W \quad\text{或}\quad d(W,V)\ge 2r .
\]

充分性分别来自集合包含和三角不等式。证明必要性时，若两条件均不成立，连续性及 \(V\) 的连通性给出一点 \(Y\in V\)，满足 \(0<d(Y,W)<2r\)。其投影为 \(Q\)。从 \(Q\) 向 \(Y\) 的射线上取距 \(Q\) 恰为 \(r\) 的点 \(X\)。若 \(Q\) 在开段内，射线与墙垂直。若在端点，射线与从该端点指向段内的方向夹角至少为直角，由双曲余弦定理，墙上任何点到 \(X\) 的距离均不小于 \(r\)。点墙情形同样成立。故 \(X\) 在所走边界上，且 \(d(X,Y)=|r-d(Y,W)|<r\)，证毕。

静态距离可用 `g.closestSegments` 核对。重复墙或完全包含的墙段是零距离仍安全的例外。在一组彼此分离的墙中要逐条应用判据。若将一个被包含的点和一个足够远的点直接合为不连通集合，最小距离为零，以上必要性证明不能使用。

**局部可证弧长。** 设当前位置 \(X\) 到其他墙联合体的距离至少为 \(r+m\)，\(m\ge0\)。沿任意单位速路径前进不超过 \(m\) 必安全。对每段光滑轨迹可以得到更长且只依赖 \(m\) 的保证。由第 3 节的双曲面内积或极坐标余弦定理，弧长 \(h\) 对应的端点测地弦长 \(d_h\) 满足

\[
 \sinh(kd_h/2)=
 \begin{cases}
 C\sinh(kh/(2C)),&\text{边},\\
 S\sin(kh/(2S)),&\text{端帽}.
 \end{cases}
\]

在一条边或一个半圆端帽中右边单调增加。令 \(M=\sinh(km/2)\)。将以下界截到行进方向的下一接缝，可安全选择一段贴墙弧长

\[
 h_e=\frac{2C}{k}\operatorname{asinh}(M/C),\qquad
 h_h=\frac{2S}{k}\arcsin\!\big(\min(1,M/S)\big).
\]

证明只需对这段弧上的每个点使用 \(d_h\le m\) 和三角不等式。若 \(m\ge2r\)，从同一半径出发的整圆都在弦长界内。若反函数给出的界严格落在当前光滑段内，任取稍超过它的位置 \(X'\)，从 \(X\) 沿 \(XX'\) 延伸到距离 \(m+r\) 处放置点墙。初始额外净空仍为 \(m\)，但 \(X'\) 已穿入。这说明只知道一个标量净空时，不能普遍保证更长的一段。

上述判据为精确算术结论。在数值实现中应给 \(m\) 使用净空下界并扣除误差。到达下一接缝后重新求界。若 \(m=0\)，需要额外的接触法向或多墙事件求解。`offsetBoundary` 没有把曲线上的多墙连续求交、动态门或者转接到另一条墙的控制规则并入 `moveCircle`。

### 6.7　内接多边形的面积与运输误差

对一段长 \(h\) 的光滑轨迹及其测地弦，令 \(\beta\) 为出发正切到弦方向的夹角。关于中点法线的反射对称给出末端同样的夹角。将弦投影到出发点切平面，取法向与切向分量之比可得

\[
 \beta_e=\arctan(S\tanh u),\quad u=kh/(2C),\qquad
 \beta_h=\operatorname{atan2}(C\sin v,\cos v),\quad v=kh/(2S).
\]

例如在双曲面上从 \((0,-S,C)\) 出发，初始切向为 \((1,0,0)\)，向内法向为 \((0,C,-S)\)，终点为 \((C\sinh(2u),-S,C\cosh(2u))\)。终点与两基向量的内积之比为 \(S\tanh u\)。把圆心移至盘心，端帽终点变为 \((S\sin(2v),-S\cos(2v),C)\)，同样给出另一公式。

弧与反向弦围成的弓形有两个外角 \(\pi-\beta\)。用 Gauss–Bonnet 得到 \(F(h)=k^2 A_{\mathrm{bow}}=\kappa_g h-2\beta\)。由上式求导并代入弦长公式，两类轨迹都有

\[
 F'(h)=\kappa_g\tanh^2(kd_h/2),\qquad
 0\le F(h)\le \frac{\kappa_g k^2 h^3}{12}.
\]

最后一步用 \(d_h\le h\) 和 \(\tanh x\le x\)。这也是把一次弧段平移替换为测地弦平移产生的未取模角误差。若四个光滑片段各均分 \(n\) 份并包含接缝，内接多边形面积 \(A_n\) 满足

\[
 0\le k^2(\mathcal A-A_n)
 \le \frac{k^2}{6n^2}\left(\kappa_e E^3+\kappa_h H^3\right).
\]

[独立测试](../tests/collision-offset.test.cjs) 取 \(K=-2.25,\ a=(-0.43,0.31),\ b=(0.37,0.04),\ r=0.45\)。弧形区域面积约 \(1.8658929071\)，单圈未取模运输角约 \(-4.1982590409\)，接口返回 \(2.0849262662\)。下表以离散顶点内角亏求面积，并独立累计沿各条弦的运输角。

| 每段细分 \(n\) | 内角亏面积 \(A_n\) | 未取模角误差 | 上界 |
|---:|---:|---:|---:|
| 16 | 1.85797221 | 0.01782157 | 0.01789848 |
| 32 | 1.86390633 | 0.00446979 | 0.00447462 |
| 64 | 1.86539586 | 0.00111835 | 0.00111865 |
| 128 | 1.86576862 | 0.000279645 | 0.000279664 |

**数值适用范围。** 每次采样和整段运输均为常数成本，整圈按次数相乘。若周长或面积不能表示为有限正数，或某个非空片段的中点已舍入到接缝上，构造器抛 `RangeError`。采样时若半径重测残差超过 \(r/16\) 会要求换图。弧长相位精度约为 \(\epsilon |s|\)，在端帽上引入约 \(\epsilon |s|/R\) 的角误差，\(\epsilon\) 取 `Number.EPSILON`。达到 \(|s/P|\ge2^{50}\) 时不再分解圈数。若 \(\epsilon|\Omega|\ge1\)，运输接口也会报告角分辨率不足。以上拒绝条件并不保证其他输入都达到某个固定角精度。长期行走宜分开保存整数圈数和周期内余长，在每次短位移时更新指针方向。

## 7　正镶嵌、门宽和动态曲率

### 7.1　可直接验证的关卡条件

同一直线上的两段墙留出真宽 \(w\) 的门。假定没有其他障碍，路径必须从开口穿过该支撑线，不能绕过墙的另一端。半径 \(r\) 的圆盘若允许单点相切，穿过开口的充要条件为 \(w\ge2r\)。

必要性来自圆心过线的瞬间。若穿过开口，到较近门端的墙上距离至多为 \(w/2\)。充分性取开口中垂线为路径，距中点的有向弧长记为 \(s\)。最近墙点为门端，直角三角形给出

\[
 d_{\min}(s)=\frac1k\operatorname{acosh}\!\left(\cosh(kw/2)\cosh(ks)\right).
\]

最小值 \(w/2\) 恰在 \(s=0\) 达到。等号代表两端同时切触。若要求严格正净空，需要 \(w>2r\)。对目标安全余量 \(b\)，应设计 \(w\ge2(r+b)\)。多墙、斜门和转角还有额外约束，可用 [正镶嵌章节](tiling.md) 的净空分析与实际扫掠共同复核。

固定盘坐标时，\(k_0\) 下测得的门宽 \(w_0\) 随曲率变化成为 \(w(k)=k_0 w_0/k\)。固定玩家半径的通行阈值为

\[
 k\le \frac{k_0 w_0}{2r}.
\]

若连同角色半径、移动速度、墙厚、交互射程都按 \(k_0/k\) 缩放，所有此类归一化判据保持不变，玩家仅靠这些无量纲比值无法识别变化。要把曲率开关做成真实的通行谜题，需要另选不随 \(k\) 同比缩放的物理尺度。以下代码在相同盘坐标上展示变化。

~~~js
const radius = 0.2
const atX = d => g.move(o, 0, d)
const opening = [[atX(-2), atX(-radius)], [atX(radius), atX(2)]]
const start = g.move(o, -Math.PI / 2, 1)
for (const k of [0.9, 1, 1.1]) {
  const z = g.create({curvature: -(k * k)})
  const fixed = z.moveCircle(start, Math.PI / 2, 2 / k, radius, opening)
  const scaled = z.moveCircle(start, Math.PI / 2, 2 / k, radius / k, opening)
  console.log(k, fixed.status, scaled.status)
}
// 0.9 clear clear
// 1   clear clear
// 1.1 blocked clear
~~~

### 7.2　跨房间与高度

每帧只在同一个局部盘中计算。用房间过渡等距变换把可能到达的邻居墙端点转换到当前盘，按拓扑边编号去重，然后构造 `prepareWalls` 快照。跨门更换坐标图时，对位置使用 `g.apply`，对朝向和携带方向使用 `g.applyAngle`。若出现镜像图，左法向的符号也会改变，不能仅靠一对相邻坐标相减决定新朝向。长路径宜按房间或局部可表示范围分段。离开候选图覆盖范围时先补齐其余墙。

水平圆盘与双曲直积世界中的直立圆柱相容。对竖墙 \(C\times[z_0,z_1]\) 和空间点 \((p,z)\)，两个坐标的最小化独立，

\[
 d_3^2=d(p,C)^2+\operatorname{dist}(z,[z_0,z_1])^2.
\]

固定高度的直立圆柱先依高度区间是否重叠筛墙，再对水平投影调用本模块。固定球心高度的球形物体可在竖向距离为 \(h<r\) 时使用有效水平半径 \(\sqrt{(r-h)(r+h)}\)。若 \(h=r\)，只有点接触。视线射向有高度的墙请用 `g.product.rayWall`。单次水平扫掠不包含跳跃、墙体运动或帧内连续变曲率。高度线性变化的圆柱可先求高度重叠的时间区间，再在相应水平子段上求首碰。球体高度也变化时，需联合求解上述两项之和，不能把起始有效半径沿整帧沿用。

## 8　静态墙的候选筛选

### 8.1　球的 Klein 包围盒

设圆心的 Klein 坐标为 \((x,y)\)，\(d=1/P_t=m_p/(2-m_p)\)，无量纲搜索半径为 \(R\)。令 \(h=d\sinh R\)。固定 Klein 横坐标 \(u\) 表示一条测地线，其单位洛伦兹法向为 \((1,0,u)/\sqrt{1-u^2}\)。点到这条线的最短距离不超过 \(R\) 的条件为

\[
 (u-x)^2\le h^2(1-u^2).
\]

解二次不等式，再利用 \(1-x^2=d^2+y^2\)，得到闭球的水平投影区间

\[
 \frac{x\pm h\,\operatorname{hypot}(d,y,h)}{1+h^2}.
\]

纵向结果交换 \(x,y\) 即得。这里不直接从 1 减去一个已经舍入到 1 的 \(x^2\)。区间边界再向外扩大舍入余量。Klein 里的有限墙段是直弦，端点分量的最大和最小值给出其完整包围盒。

任何能在行程 \(D\) 内接触半径 \(r\) 玩家并且至多先修正 \(c\) 的墙，至少有一点属于以起点为中心、物理半径 \(D+r+c\) 的闭球。这来自三角不等式和滑动投影不增加速度。代码还向外加入有效比较容差的上界。候选筛选仅用于剔除不可能相遇的墙，最终命中点和时刻仍按双曲度量求解。

### 8.2　成本与适用场景

原始数组直接线性扫描，便于动态门和少量局部墙。`prepareWalls` 对至少 24 段的快照建平衡包围盒层次树，每个叶节点至多 6 段。每层按最长包围维度排序，在中位数处分割。静态建立成本 \(O(n\log^2 n)\)，存储 \(O(n)\)。一次查询若访问 \(v\) 个树节点并得到 \(m\) 个候选，筛选和恢复原序的成本为 \(O(v+m\log m)\)。大量包围盒重叠时可能没有加速。无限射线和无量纲搜索半径至少 36 的查询直接扫描。单个非退化分支只需求常数个初等函数，近重根额外调用第 5.4 节复核。运动的成本还随实际折点数和同时约束的数量增长。这里给的是算法成本，没有把特定电脑的运行时间当成帧率保证。

## 9　尺度、精度与回归证据

物理坐标微分的放大率是 \(2/(k m_p)\)。设 \(\epsilon=\texttt{Number.EPSILON}=2^{-52}\)。碰撞在无量纲计算中采用

\[
 \epsilon_{\mathrm{chart}}(p,s)=64\epsilon
 \left(\rho+s+\frac{|p_x|+|p_y|}{m_p}\right),
\]

再与 \(k\) 倍用户容差取最大值。`sweepCircle.tolerance` 在起点与命中点的两项中再取较大者，并除以 \(k\) 返回。这个量是用于防止不可靠提交的工程阈值，非对所有输入成立的严格区间算术误差证明。需要检查的点若图内分辨率项达到 \(\rho/4\)，碰撞会要求改用更合适的局部图。即使没有墙，正位移在当前图舍入为原坐标时，移动也会报告分辨率不足。已接触情况下不可分辨的微小投影残余按阻挡处理。

短段决定的方向也有条件数。归一化长度 \(L\) 的段若两端法向扰动为 \(e_a,e_b\)，法向 Jacobi 场满足 \(J''=J\)。由边界条件解得 \(J'(0)=-e_a\coth L+e_b\operatorname{csch}L\)。实时段段相交借此估计角误差，另加入端点舍入和行列式的残差尺度。在极短、近共线或近理想边界的情形，最好保存房间内的原始局部位置，静态关联用精确模式。已经在远处盘点中舍掉的位数不能靠随后平移视图找回。

**实测。** 下表对应 [collision-property.test.cjs](../tests/collision-property.test.cjs) 的远图用例，Node 24.19，固定种子 73472613。取 \(k=1\)，每种盘心距离独立构造 40 组朝向，在玩家前方 0.5 处构造垂直墙，两侧各长 0.6，玩家半径 0.15。表中数字为绝对误差样本最大值的约数，含生成端点时的舍入。它们用于说明条件数，不能外推为最坏情形界。

| 玩家距图心 | 预计射线长度 0.5 的误差 | 预计扫掠长度 0.35 的误差 | 垂足位置误差 |
|---:|---:|---:|---:|
| 10 | \(1.35\times10^{-12}\) | \(1.35\times10^{-12}\) | \(1.99\times10^{-12}\) |
| 16 | \(4.55\times10^{-10}\) | \(4.55\times10^{-10}\) | \(4.78\times10^{-10}\) |
| 20 | \(2.07\times10^{-8}\) | \(2.07\times10^{-8}\) | \(4.42\times10^{-8}\) |
| 24 | \(1.36\times10^{-6}\) | \(1.36\times10^{-6}\) | \(1.33\times10^{-6}\) |
| 28 | \(7.28\times10^{-5}\) | \(7.28\times10^{-5}\) | \(9.11\times10^{-5}\) |

小 \(k\) 时建议从当前局部盘心用 `g.exp`、`g.move` 构造物理尺度的关卡，避免以固定非中心盘坐标保存微小物理步长。局部测试覆盖 \(k=10^{-8},10^{-12},10^{-16}\) 及 \(\sqrt{\texttt{Number.MIN_VALUE}}\)。这些算例的通过仅说明相应局部输入在这些尺度仍能工作。实时求解依赖 \(kr\)、\(k\,d\) 及相关坐标差保有足够的相对精度。进入次正规数区间后，即使精确静态交点仍能区分两段，运动中的方向、距离、容差也可能失去有效位。若 \(kr\) 本身过小，换图或更换物理单位均无法增加它的有效位，需另用高精度实现或调整无量纲设计参数。接口不接受 \(K=0\)。

**发现并修复的反例。**

- 独立审查给出 \(R=10,16\) 的两个远端擦碰场景。在横轴的费米坐标 \((R,h)\) 放置点墙，玩家半径为 0.2，\(h\) 分别为 \(0.2-1.2\times10^{-10}\)、\(0.2-5\times10^{-8}\)。曾经把窄正判别式归为切触并跳过。现对横向项单独估计误差，并在不确定带内对整段距离求极小值和入口，终点提交前再查净空。两个入口分别约为 9.9999931、15.9998599。
- 半径 \(10^{-7}\) 到 \(10^{-12}\) 的圆盘横穿约 2 个曲率长度的长墙中部时，一律围绕端点计算会造成消去误差。中心式、补偿行列式和短法向投影消除了该组残差异常。
- 若把共线射线的结果压成单点，仰视射线会漏掉先沿墙行进、随后进入墙体高度区间的情况。返回闭区间后，直积模块可以正确裁剪到有效高度。

## 10　独立测试与后续建议

在模块目录执行

~~~powershell
node --test tests/collision.test.cjs tests/collision-property.test.cjs tests/collision-clearance.test.cjs tests/collision-offset.test.cjs
~~~

[确定性测试](../tests/collision.test.cjs) 以费米闭式、直角三角形、正交圆、门宽阈值和一个浮点间隔的拓扑反例为基准。[性质测试](../tests/collision-property.test.cjs) 包含以下独立路径。

- 320 组固定种子的双曲面直接投影与凸距离三分搜索，再二分首碰，对照解析扫掠。参考实现只在适中尺度使用。
- 240 组有限段相交，将浮点射线法、反向查询和精确齐次整数判断相互核对。
- 在三种曲率下从接触点反向构造边、端帽和退化点的已知首碰，共 324 例。
- 对照变换前后的实际运动、正交法向和视线平行移动。对每段完整运动用独立距离极小化检查途中的净空。
- 同一组墙分别走静态加速树与逐墙扫描，对比完整结果对象，覆盖小曲率和离心坐标。
- [静态净空测试](../tests/collision-clearance.test.cjs) 以 160 组固定种子检查解析最短距离是否处于独立凸搜索的上下界内，并覆盖半长达 34 的超平行段、\(10^{-300}\) 量级间隙、次正规浮点距离和近欧氏极限的公垂线。
- [等距边界测试](../tests/collision-offset.test.cjs) 用双曲面直接参数、解析弦长、内接多边形和连接一形式的独立数值积分验证连续贴墙轨迹，特别检查接缝、往返、整圈、变换协变性和多墙反例。

后续可将游戏的常驻墙与开关门分层索引，并把曲率改变或跳跃拆成明确的事件区间。若需要严格认证接近判别式零点的动态接触，可对三角函数、坐标变换和根区间引入带有向舍入的区间算术。现有的整数精确判别覆盖给定盘点确定的静态拓扑、最短距离候选排序和相关坐标舍入，动态过程仍是双精度数值求解。
