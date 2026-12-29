# 玩家运动、碰撞与拾取

《第五条公设》D 端 · `FP.game.Motion` 1.0.0 · 2026-12-26

入口为 [src/motion.js](../src/motion.js)，可独立运行的验证见 [tests/motion.test.cjs](../tests/motion.test.cjs)。与其他模块交换数据时采用 [FP-CONTRACT.md](../FP-CONTRACT.md)。本说明分别标注既有理论、实现推导、控制取舍和实测边界。

## 1　接入

经典脚本加载后只添加 `globalThis.FP.game.Motion`。工厂默认读取当前 `FP.geometry`，也可以显式传入。通过版本、曲率、方法与小型数值样本检查后，D 使用 A 的距离、方向、指数步进、平行移动、插值和模型转换。有限墙、端帽、实体、控制响应和首交查询由 D 统一处理。独立后备同样按曲率 −1 计算。

```js
const g = FP.game.Motion.create()      // g.source 为 'FP.geometry' 或 'builtin'
const standalone = FP.game.Motion.create(null)
const origin = {x: 0, y: 0}
const wall = {id: 'plate', a: {x: 15/37, y: -16/37}, b: {x: 15/37, y: 16/37}}
const device = {
  id: 'probe', p: {x: 0.22, y: 0}, radius: 0.12, bottom: 0, top: 0.8,
  kind: 'console', label: '检视台', interactive: true, solid: true
}
const scene = {floor: 0, ceiling: 1.55, walls: [wall], entities: [device]}
const player = {p: origin, yaw: 0, pitch: 0, heading: 0, eye: 0.62,
  radius: 0.095, vx: 0, vy: 0}
const next = g.move(player, {forward: 1, right: 0, run: false}, scene, 1/90)
g.distance(origin, g.step(origin, 0, 1))  // 约 1
g.wallRay(origin, 0, scene.walls)         // 距离 ln(2)，u=0.5，点 (1/3,0)
g.ray(player, scene).entity.id            // 'probe'
g.sight(player, scene).kind               // 'entity'
g.canStand(device.p, scene)               // false
const free = g.preparePassage(scene, player.radius + 0.004, player.eye + 0.10)
free(origin, {x: 0.30, y: 0})           // false，直达路径与检视台相交
```

所有几何量均用 JS Number。点为开单位盘中的 `{x,y}`，右为 +x，上为 +y。角为当地共形正交标架中的弧度，逆时针正，向右为 `yaw−π/2`。高度 z 取世界绝对值，眼高为地板上的增量。所有长度含碰撞半径、位移、交互量程均为真实长度。函数保留输入，不改写对象。命中结果的 `wall` 和 `entity` 引用源对象，调用方应按只读处理。

| 方法 | 返回值与边界 |
|---|---|
| `distance(a,b)`、`bearing(a,b)` | 双曲距离、起始方位。重合点的方向无几何定义，为 HUD 约定返回 0 |
| `step(p,yaw,d)` | 沿测地线有符号前进 d，返回新点 |
| `transport(a,b,angle)`、`wrap(angle)` | 沿唯一测地段平移后的方位、归一到 $[-\pi,\pi)$ 的角 |
| `lerp(a,b,t)` | 从 a 出发，按弧长比例 $t\in[0,1]$ 取点 |
| `direction(p,yaw)` | 点 p 的物理正交标架分量 `{x:cos(yaw),y:sin(yaw)}` |
| `klein(p)`、`fromKlein(k)`、`hyperboloid(p)` | Klein 开盘点、庞加莱点、上叶双曲面 `{x,y,t}` |
| `closest(p,a,b)`、`wallDistance(p,a,b)` | 到有限段的最近点和距离，垂足超出时用端点 |
| `wallRay(p,yaw,walls,max=Infinity)` | 水平投影首交 `{wall,point,distance,u}`。u 为从 a 起的弧长比例，忽略高度，查不到返回 null |
| `ray(player,scene,max=2.1)` | 可操作圆柱的无遮挡首交 `{entity,point,z,distance}` 或 null |
| `sight(player,scene,max=8)` | 测量首交 `{kind,id,point,z,distance}` 或 null。kind 取 wall、entity、floor、ceiling |
| `canStand(p,scene,radius=0.095,height=0.72)` | 验证身体净空，输入异常时为 false。自定义身体需传 `player.eye+0.10`。房间边界归属另由世界检查 |
| `preparePassage(scene,radius=0.095,height=0.72)` | 预备障碍快照，返回 `(a,b)=>boolean`，判定身体能否沿唯一测地段直达。与 `canStand` 采用相同高度和半径 |
| `move(player,input,scene,dt)` | 纯函数，返回完整新玩家。保留额外字段。dt 为秒，输入为 `{forward,right,run,walkSpeed?,runSpeed?}` |

`open` 或 `solid===false` 的墙整段跳过。`hidden` 实体整件跳过。实体仅在 `solid` 时阻挡身体，只有 `interactive` 时能操作。非实心非交互装饰可被测量，不遮断操作。实体与眼位重叠时，操作查询返回距离 0，表面测量查询取正向出口。墙、地板及天花板与目标同距时，先算遮挡。测量时瞄准的圆柱用真实高度和半径，装饰轮廓若小于圆柱，会存在视觉边缘差。

## 2　地面与朝向

**既有理论。** 盘的双曲度量对保向 Möbius 自同构不变。双曲面上弧长参数测地线为 $P\cosh s+V\sinh s$，其中 $P$ 在上叶，$V$ 是 P 处单位切向。参见 [Thurston，Plane hyperbolic geometry，命题 2.1.2](https://matrixeditions.com/TVol1.Chap2.pdf#page=2) 和 [Loustau，Hyperbolic Geometry，第 5 章](https://brice.loustau.eu/ressources/book.pdf#page=90)。半径方向平行移动在庞加莱坐标标架中只有尺度因子，见 [Ganea 等，Hyperbolic Neural Networks，定理 4](https://proceedings.neurips.cc/paper/2018/file/dbab2adc8f9d078009ee3fa810bea142-Paper.pdf#page=4)。

**本实现推导。** 将点写成复数，令 $m_p=1-|p|^2$，$T_p(q)=(q-p)/(1-\bar p q)$。其在 p 的导数为正实，故当地零向不转。中心坐标中以角 $\theta$ 出发，则

$$
d(p,q)=2\,\operatorname{asinh}\frac{|q-p|}{\sqrt{m_p m_q}},\qquad
\beta(p,q)=\arg T_p(q),\qquad
\operatorname{step}(p,\theta,s)=T_p^{-1}\left(e^{i\theta}\tanh(s/2)\right).
$$

逆映射是 $T_p^{-1}(w)=(p+w)/(1+\bar p w)$，导数为 $m_p/(1+\bar p w)^2$。沿中心径向移动后映回，角增量为

$$
\Delta(p,q)=2\arg(1-\bar p q).
$$

实际发生碰撞后，路径由若干小测地段串联。每段都旋转 `yaw`、`heading`、`(vx,vy)`，角度增量逐段相加。仅用总起点和终点计算一次会抹去转角包围的有向面积。逆时针测地三角形的方向变化是负角亏，测试从三边的双曲余弦定理独立重建内角和。角亏与面积的关系见 [Cannon、Floyd、Kenyon、Parry，Hyperbolic Geometry](https://lelievre.perso.math.cnrs.fr/gg/hyperbolic_2up.pdf#page=16)。

**控制取舍。** 先分别限制两轴到 $[-1,1]$，若二范数超过 1 就归一化。向前和向右的基向量依次为 $(\cos\theta,\sin\theta)$ 和 $(\sin\theta,-\cos\theta)$。默认步速 1.1、跑速 1.95，场景可覆盖。单步把目标速度 $u$ 固定在沿途平行移动的标架内，控制方程为 $\dot v=k(u-v)$。有输入时 $k=13$，松键时 $k=19$。令 $a=1-e^{-kh}$，则

$$
v_1=v_0+a(u-v_0),\qquad
\delta=u h+(v_0-u)a/k .
$$

代码用 `-Math.expm1(-k*h)` 算 a。速度积分在这个固定标架内精确。变向时用一段指数映射推进 $\delta$，实际路径和连续转弯存在离散误差。每子步最多 $1/90$ 秒，单次请求最多消耗 0.25 秒，避免页面恢复后一帧走出过长距离。碰撞会投影残余位移与速度。在同一小步中，投影后不再重新积分按键加速度。

## 3　静态有限墙与连续碰撞

**模型选择。** 盘坐标直接平移会让同一按键在远处走得更快。Klein 线段可做拓扑相交，但普通欧氏加宽无法保持身体半径。逐帧检查终点会漏掉中间穿越，按距离保守步进又可能停在擦边处。这里在正交切平面里处理控制，在双曲面上求碰撞的连续进入时间。以下公式为本实现的推导。

### 3.1　投影与法线

用 $X(p)=(2p/m_p,2/m_p-1)$，内积号 $+,+,-$。对有限段 $ab$，令 $u$ 为 a 处指向 b 的单位物理切向，$n=(-u_y,u_x)$。任意 a 处物理向量 $v$ 的提升为

$$
V=(v+a\,v_t,v_t),\qquad v_t=2(a\cdot v)/m_a .
$$

将 $u,n$ 提升为 $U,N$。定义 $X=\langle X(p),U\rangle$ 和 $Y=\langle X(p),N\rangle$。在这条支撑线的 Fermi 坐标下，沿线弧长 $\ell$ 及有符号垂距 $\eta$ 满足

$$
X=\cosh\eta\sinh\ell,\qquad Y=\sinh\eta .
$$

可直接反算 $\eta=\operatorname{asinh}Y$，$\ell=\operatorname{asinh}(X/\sqrt{1+Y^2})$。到支撑线上参数 t 点的距离 d 满足 $\cosh d=\cosh\eta\cosh(\ell-t)$，故最近点由 $\ell$ 裁到 $[0,L]$，其中 $L=d(a,b)$。端点外的身体接触沿端点径向处理。

为避免大分量相减，令 $r=p-a$，法线对应表达式化为

$$
Y=\frac{2r\cdot n-|r|^2n_t}{m_p},\qquad
\nabla Y=n-r n_t+pY.
$$

梯度在 p 的物理标架内，模为 $\sqrt{1+Y^2}$。X 同理。令 $e=b-a$，$D=|e|\,|1-\bar a b|$，则

$$
u=\frac{m_a e-|e|^2 a}{D},\qquad n_t=-\frac{2\det(a,e)}{D}.
$$

对远端长墙，先消去 $m_a$ 再算 $n_t$ 显著减小偏差。小于 $10^{-12}$ 的墙段在运动与净空查询中按点处理。正式场景要求 a、b 不重合。

### 3.2　测地扫掠圆盘

把玩家半径 $r>0$ 吸收到障碍里。实体圆柱的扩张半径为 $r+r_e$，墙段扩张后的边界由两侧等距曲线和两个端圆组成。先检查玩家竖直区间 $[floor,floor+eye+0.10]$ 与障碍是否有正高度重叠。

设水平位移单位方向为 v。取 $y=|Y|$，$g=\operatorname{sign}(Y)\nabla Y\cdot v$，$R=\sinh r$。由双曲面测地线方程，进入支撑线带的一侧满足

$$
y\cosh s+g\sinh s=R.
$$

有 $y\ge R$、$g<0$ 才需解入射根。将 $h=\tanh(s/2)$ 代入，得到二次式 $(y+R)h^2+2gh+(y-R)=0$。取有理化小根

$$
h=\frac{y-R}{-g+\sqrt{g^2-(y-R)(y+R)}} .
$$

排除负判别式、纯相切和超步长根。长距离下由 $|\nabla Y|^2=1+Y^2$ 得等价判别式 $\cosh^2r-\det(v,\nabla Y)^2$，并用 $s=\log((y-g)/(R+\sqrt{D}))$ 计算较大的入射距离，其中 D 是判别式。还需验证该点的沿线坐标 $X(s)=X\cosh s+(\nabla X\cdot v)\sinh s$ 落入 $[0,\cosh r\sinh L]$，防止撞上延长线。若起点在无限带内而在有限胶囊外，首次进入可能来自端圆，仍需检查两端。

圆心在眼点局部双曲面的水平坐标记为 c，令 $w=\det(v,c)$、$h_0=\sqrt{1+w^2}$。到圆心的距离满足 $\cosh d(s)=h_0\cosh(s-s_0)$，其中 $s_0=\operatorname{asinh}((v\cdot c)/h_0)$。于是半径 r 的圆盘与射线支撑线有交当且仅当 $|w|\le\sinh r$，区间为

$$
s_0\ \pm\ \operatorname{asinh}\frac{\sqrt{(\sinh r-w)(\sinh r+w)}}{h_0}.
$$

运动求最早进入，单纯相切不会阻止穿过等宽门口。射线拾取保留相切。端圆和墙带取所有合法候选的最小入射距离，所以一次子步跨过整堵薄墙仍会触发首次接触。

### 3.3　滑墙、角落与恢复

停在首次接触前 $2\times10^{-8}$ 真实单位处。将附近各有效接触的外法向记为 $n_i$，允许的切速度构成闭凸锥 $n_i\cdot v\ge 0$。二维最近投影只可能是原向量、某一条边界上的正交投影或零。枚举并检查全部约束后选最近者，同一规则分别用于剩余步长和速度。由此避免在两堵墙间按数组顺序反复推挤。贴墙时用短测地线近似滑行，切向测地线与等距边界的偏离随单步长度二次增长，位移结束后可能有小量外离。

单子步最多处理八次接触，达到上限时舍弃剩余位移并清零速度，不跳过碰撞。对导入后的小量重叠，最多试十次局部推出，总距离上限 0.25，且不穿过此前分离的障碍。失败保留原位置、清零速度。该补救不替代事务校验。读档、出生、关门、更新静态物件布局前都应先用 `canStand` 验证候选世界。

### 3.4　引路和直达性

`preparePassage` 在构造时复制有效墙段与圆柱几何，场景内改变坐标或开关不会污染已有快照。门、机关、身体半径或高度变化时应重建。检查函数拒绝非法点与净空不足的端点，重合的合法点可通行。它沿整条测地段做连续扫掠，接触恰好落在终点或纯相切均可接受，不能靠滑墙偏离既定路线。

贴边端点需额外处理。距离函数 f 沿单位测地线的二阶导，在正距离的墙带内为 $\tanh(f)(1-(f')^2)$，在端圆内为 $\coth(f)(1-(f')^2)$。这可直接对前两节的 $\sinh f$ 和 $\cosh f$ 求导得到。最近特征过渡处的一阶导相同，故距离函数凸。若端点在边界上且从该端指向另一端时距离导数非负，可排除此障碍。这样避免浅角接触的根因浮点舍入提前少许而被误判。

按点引用和坐标缓存端点检查。引路可用真实半径外加 0.004 留量，但贴墙起步时要先用真实半径驶向净空充足的首个节点。商空间应传展开图及准备走到的那个副本。只给两个不同图幅的规范点会选错路径。墙封闭性与场景边界归属仍由关卡负责。

## 4　测量与交互射线

**既有理论。** 在 $H^2\times\mathbb R$ 上，单位速度射线的两个因子各自沿常速测地线前进。见 [Coulon、Matsumoto、Segerman、Trettel，Ray-marching Thurston geometries，第 8 节](https://arxiv.org/pdf/2010.15801#page=69)。

**本实现推导。** 设俯仰为 $\alpha$，总路程 s 对应地面弧长 $s\cos\alpha$、世界高度 $floor+eye+s\sin\alpha$。分别求水平区间和高度区间，换到相同的 s 参数再相交。纯竖直射线直接判断水平点是否在柱内，平视射线直接判断眼高。地面及顶面也参与最近距离比较。

墙段的局部双曲面端点为 A、B，记 $a'=\det(v,A_{xy})$、$b'=\det(v,B_{xy})$。若两点分列方向轴两侧，令 $\mu=b'/(b'-a')$，$\nu=a'/(a'-b')$。分开计算两权以改善接近端点时的精度。对 $Z=\mu A+\nu B$，

$$
M=\sqrt{-\langle Z,Z\rangle}=\sqrt{1+4\mu\nu\sinh^2(L/2)},\qquad
s_H=\operatorname{asinh}\frac{v\cdot Z_{xy}}{M},\qquad
u=\frac{\operatorname{asinh}(\nu\sinh L/M)}{L}.
$$

负向命中剔除。共线重叠用两个端点的有符号真实弧长裁剪。很远处若先转成 Klein 半径再取 atanh，可能丢失有效位。乘积空间还不能用 Klein 弦的欧氏比例来线性插值高度。测试中的窄挡板正好区分这两种结果。

## 5　终章环缝

[src/charts.js](../src/charts.js) 给出沿 x 轴的周期等距识别。Motion 在展开图上做一次常规物理步，随后 Session 再化约玩家。对 $a=\tanh(\Delta s/2)$，等距变换 $z\mapsto(z+a)/(1+az)$ 的微分使每个物理方向旋转 $-2\arg(1+az)$。视向、独立参考箭头和速度共用这一旋转。累计步距应取化约前的物理位移。跨缝轨迹需断开连接，否则在单个盘内会出现一条没有走过的跨域长线。

**本实现推导。** Fermi 度量为 $dt^2+\cosh^2 t\,ds^2$，故水平距离至少为 $|\Delta s|$。周期 2、相机 $|s|\le1$、原胞与两侧各两份副本时，最远端点 $|s|=5, |t|=1$，模型盘半径约 0.9913051。再远的未展开原胞至少相距 4。终章实体半径均小于 0.2，现有量程 3.8 不会遗漏未展开实体。更远的轴向视野须由渲染模块限制或继续展开。若光照影响半径更大，需单独检查各副本灯光贡献。声路的覆盖界和反向配对另见 [可达性报告附录](reach.md)。

终章两侧墙连接 $(-1,\pm1)$ 和 $(1,\pm1)$ 的 Fermi 端点，实际是测地段。设 $a=\tanh(1)/\cosh(1)$，上方墙在双曲面上的支撑面为 $Y=aT$。在 $s=\pm1$，两侧相邻副本到圆心的垂距相同。身体半径为 r 时，轴外可达上界为

$$
|t|\le 1-\operatorname{asinh}\left(\sinh r\cosh(1)\sqrt{1-a^2}\right).
$$

$r=0.032$ 时约为 0.9570605769。直接用 $1-r$ 会多放出约 0.011 个单位。这一差值足以让玩家卡进斜墙。

## 6　精度、验证与边界

**工程条件。** 静态点与可达玩家位置推荐满足 $|p|\le0.995$。近理想边界时盘坐标舍入会被 $2/(1-|p|^2)$ 放大。双曲表示的精度风险可参见 [Mishne 等，The Numerical Stability of Hyperbolic Representation Learning，ICML 2023](https://proceedings.mlr.press/v202/mishne23a)。上述数值域与下列阈值为游戏工程选择，均非该论文所给误差界。

- 净空与距离同判容差为 $10^{-10}$。物理扫掠单独使用更严格的擦边阈值，进入深度约 $5\times10^{-13}$ 以内或低于相应舍入尺度时按相切处理。C 存档校验要求净空不低于身体半径减 $2\times10^{-12}$，导入时还应调用其 `legalPose`。极端擦墙回归见 [可达性报告](reach.md)。近乎共线、平视及竖直方向的分类阈值为 $10^{-13}$。高于或低于实体仅因数值误差擦过边缘的射线可能归入邻面。
- 有效输入为有限盘内点、正身体与实体半径、严格递增的高度区间、$|\mathrm{pitch}|\le\pi/2$、非负 dt 和速度设置。非法参数通常抛出 TypeError 或 RangeError，`canStand` 将这两类错误转为 false。退化到无法用开盘表示的巨步会失败。应分图或缩短单步。
- 纯轴向输入用精确的 0、±1 分量。若直接取 `Math.sin(Math.PI)`，约 $1.22\times10^{-16}$ 的偏角会按 $\sinh d$ 放大。只对精确输入的坐标轴作此处理，相邻真实方向仍会分离。
- 实现支持在两次模拟步之间切换静态门和机关。连续移动的墙、斜坡、跳跃、台阶、垂直重力和动态刚体尚未纳入碰撞求解。快速运动的机关需增加随时间变化的相对运动查询。
- 复杂度与障碍数量线性相关。若有 $k$ 个同时接触约束，切锥投影最多做 $O(k^2)$ 次检查。大场景可先用保守的局部包围体筛选，再复用当前精确窄相位。

**可复验结果。** 在集成目录运行 `node --test tests/motion.test.cjs`。脚本不写盘、不访问网络，无 A 时跳过原生对照，无 Charts 时跳过终章专测。Node 24.19.0、A 1.0.0 快照及 Charts 在场时，2026-12-26 共 27 组通过。示例阈值是有限样本验收条件。

| 样本 | 检查 |
|---|---|
| 盘点、双曲面、Klein、三角平移 | 用 Lorentz 距离、弦共线和独立角亏公式验证 |
| 48 条随机墙 | 直接在 Klein 弦上做一维最小化，距离差小于 $2\times10^{-10}$ |
| 100 条 $|p|=0.995$ 长墙 | 构造已知垂足与 0.095 净空，复测的偏差小于 $2\times10^{-11}$ |
| 开闭门、夹角、端帽、初始重叠 | 速度 90、单步 1 的试件不会穿墙。宽度恰为 2r 的门可沿中轴穿过，缩窄 $2\times10^{-8}$ 后阻挡 |
| A 的 120 个确定性样本 | 对照段距离、首交和乘积射线。对净空合格的试件另与 `moveCircle` 比较高速滑行，位置差小于 $4\times10^{-7}$，偏航差小于 $2\times10^{-7}$。D 的碰前留量是差异来源之一 |
| r7 上墙、下墙、跨域圆柱 | 逐步化约与完全展开的 22 步路径双向对照，位置、朝向、参考方向及速度偏差小于 $10^{-11}$。另验有限测距、缝处净空和正反各 24 圈轴线闭合 |
| 直达路线 | 54 组确定性随机路径与沿路最小化净空对照，另验长弦接触墙带、端点和圆柱、浅角终点接触、原地及动态场景快照 |

数值试件不能替代浏览器端手感与性能验证。地图上的无障碍最短距离、沿既定路径的实际行程和第一人称射程分别回答不同问题，遇到障碍或商空间多条路径时尤其需要区分。
