# 打不中的墙

第 7 站　·　平行角测站　·　[第一人称](../index.html?scene=parallel)　·　[盘面复核](../index.html?scene=parallel&leg=3&mode=poincare)

![平行角测站的第四挡](../tests/range-ui.png)

图中带刻度的长墙由一条完整的水平测地线与一个竖直区间相乘。它在画面上看起来像圆柱。走到侧面或者打开 Klein 图，能检查两端一直伸到盘边。两旁的混凝土支柱才是有半径的圆柱体。观察者可以绕着仪器走动，测量起点不随相机移动。

## 1　一次可以重做的实验

按 7 进入测站，默认 K=−1。琥珀光束从高 0.94 的固定发射器出发，量程 4，墙的垂距为 1.05。两条青线标出左右两个极限方向，显示在稍低的平行切片，便于从斜上方辨认。量程内的命中点会发光。按 E 依次选择七挡，按 M 可切换圆盘、Klein 和透视。观测仪中的滑块可连续调节右偏角和平行角的比值。右偏为正数的**读数大小**，换回共形标架时 yaw=π/2−右偏角。

| 挡位 | 右偏角 rad | 仪器显示 | 无限支撑线上的解释 |
|---|---:|---|---|
| 1 | 0.477999 | 命中长墙 | 光程 1.3780 |
| 2 | 0.649675 | 命中长墙 | 光程 2.3458 |
| 3 | 0.673139 | 交点超量程 | 延长到 5.0649 会相交 |
| 4 | 0.673239 | 极限平行 | 与墙共享一个理想端点，没有有限交点 |
| 5 | 0.673339 | 超平行 | 两条支撑线之间的最短距离约 0.01584 |
| 6 | 0.894239 | 超平行 | 公垂距约 0.69385 |
| 7 | 0 | 命中长墙 | 正对垂足，光程 1.0500 |

第 3 至 5 挡在固定量程内都有一样的现象。仅凭光点消失不能判断平行。改变曲率时，垂距和发射高度保留物理数值，临界挡位跟随平行角重算。第三、第五挡的偏置取 $10^{-4}$ 与量程所容许临界角差的一半之中的较小值，以便继续区分三种结果。佩戴者视图的 far 只负责成像，和仪器量程是两个参数。

场景里的发光束是实际测地轨迹上的窄竖条与顶盖，其中心在固定高度上沿测地线运动。有限宽度、色彩和亮度属于示意。读数用单独的无装置干扰的几何层求解，墙面和光源在第一人称画面里仍与所有装置逐像素比较深度。见[测站构造](../demo/scene.js)、[操作](../demo/app.js)和[刻度材质](../src/glsl/ranging.glsl)。

## 2　平行角与三种结局

**已有结果**　平行角是从 P 指向垂足 F 的射线与指向墙的一个理想端点的射线的夹角。单位负曲率下，$d=\tfrac12\log((1+\cos\Pi)/(1-\cos\Pi))$。可核对 [Anton Petrunin, Euclidean Plane and its Relatives, §13.1, Proposition 1](https://math.libretexts.org/Bookshelves/Geometry/Euclidean_Plane_and_its_Relatives_%28Petrunin%29/13%3A_Geometry_of_the_h-plane/13.01%3A_Angle_of_parallelism)。改变曲率只需以 $D=\kappa d$ 代替 d。

**本实现的推导**　令水平曲率为 $-\kappa^2$。在以 P 为原点的盘图中，$e$ 指向 F，$J$ 表示逆时针转 $\pi/2$。取 $T=\tanh D$、$S=\operatorname{sech}D$。在 Klein 坐标中，墙是 $X\cdot e=T$ 在开圆盘内的整条弦，两个理想端点为 $T e\pm S J e$。初始单位水平方向 $u=e\cos\alpha+Je\sin\alpha$，取 $c=\cos\alpha$、$b=\sin\alpha$。几何量满足

$$
\cos\Pi=T,\qquad\sin\Pi=S,\qquad
\Pi=2\arctan e^{-D}=\operatorname{atan2}(1,\sinh D).
$$

射线水平真距离 ρ 处的 Klein 点为 $u\tanh(\kappa\rho)$，所以向前有限相交当且仅当 $c>T$。反向相交则 $c<-T$。交点和有向弧长为

$$
\sinh r=\frac{T}{\sqrt{c^2-T^2}},\qquad
r=\kappa \rho,\qquad
U=U_F+\frac{\epsilon}{\kappa}\operatorname{asinh}(b\sinh r).
$$

这里最后一式用于向前相交，$\epsilon=+1$ 表示墙的正向在 F 处为 $Je$，否则取 −1。$U_F$ 是从定义点 a 向 b 积分至 F 的有符号弧长。它可以为负，超过 b 也有效。在双曲面上沿 $Je$ 取空间分量，一边为 $b\sinh r$，另一边为 $\epsilon\sinh(\kappa(U-U_F))$，给出上式。带竖直速度的单位射线 $D_{\rm view}=(qu,w)$ 还需检查 $s=\rho/q$、$z=z_{\rm eye}+sw$ 是否在近远截面和墙高范围内。$q=0$ 没有孤立穿越。

另从双曲面得到沿完整发射线到墙的有符号距离函数

$$
\sinh(\kappa d_\perp(r))=
\sinh D\cosh r-\cosh D\,c\sinh r .
$$

当 $|c|<T$ 时它有唯一极小点 $\tanh r_*=c/T$。代入得 $\cosh(\kappa d_{\min})=\cosh D\,|b|$。两线有正间距，称超平行。若只允许向前且 $c\le 0$，最近点在 P。若 $|c|=T$ 且 P 不在墙上，距离的下确界为零，在有限处不取得。极限平行和超平行都没有有限交点。P 已在墙上时单独处理穿越和重合。

## 3　从任意两个定义点恢复整条墙

把定义点 a 用 Möbius 图移至 0，b 的归一化方向记为 t，观测点在这张图中为 p。定义

$$
H=\frac{2p}{1-|p|^2},\quad h=\det(t,H),\quad C=\sqrt{1+h^2},\quad
U_F=\frac1\kappa\operatorname{asinh}\frac{t\cdot H}{C}.
$$

双曲面在 t 和 $Jt$ 上的坐标为 $C\sinh(\kappa U_F)$ 和 $h$。因此 $D=\operatorname{asinh}|h|$，$\epsilon=\operatorname{sign}h$。把 $h$ 当成 p 的函数求梯度，再按共形因子归一化，得到左单位法向 $(Jt+hp)/C$。乘 $-\epsilon$ 后再撤销图变换的微分相位，即为观测者共形标架中的 e。实现见 [space.js 的 lineFrame](../src/space.js)。从反面看墙时，眼向法线会翻转，纹理的计量正向不翻转。

## 4　使角落的像素也能分辨临界角

直接在片元中比较两个近乎相同的 Float32 余弦会在极限方向附近丢失符号。透视射线的未归一水平部分 V 对屏幕坐标是仿射的。取

$$
L_\pm=(S e\pm T Je)\cdot V,\quad
L_+L_-=\|V\|^2(c^2-T^2).
$$

两个因子都为正才可能向前相交。CPU 在双精度下将每个 $L$ 写成整像素坐标 $i=2x+1-W,\ j=2y+1-H$ 和 1 的线性组合，此处 y 从帧缓冲底部起算。乘 $2^{29}/(1+|t_x|+|t_y|)$，其中 $t_x,t_y$ 为半视场正切。各系数分解为 Float32 可准确承载的整数部分与浮点余项。GPU 先对整数乘积以 32 位整数求和，再补余项。三项绝对值及舍入余量的总和在常见 WebGL2 纹理上限下小于 $2^{30}$。关键的正负抵消发生在精确整数部分，余项的误差随分辨率增加。保守符号带在缩放后为 $2\times10^{-6}+3\times10^{-7}(|i|+|j|)$。该带内不生成虚假的近处命中，代价是可能丢失极接近理想端点的有限交点。这是数值工程选择，不是任意精度证明。极角阴影图的方向依赖正弦余弦，直接用两因子，精度另计。

每条完整墙仅有一个矩形记录。水平裁剪取两个理想端点，投影高度项的下限包含趋向无穷时的零值。墙上从垂足量起的有向弧长绝对值不超过水平光程，所以可把它映射到 $[-\mathrm{far},+\mathrm{far}]$ 的 16 位编码中。每次解码的理想量化误差上限为 far/65535，另有浮点和方向误差。实现见[打包与裁剪](../src/batch.js)和[可见性程序](../src/glsl/visibility.frag.glsl)。

## 5　复用与复核

`scene.lines` 的 a、b 定义整条墙，不会变成两道端边。`uOffset` 是纹理的附加平移，`uvWidth` 为重复面板的周期。圆环开孔只用于有限墙。`math.lineProbe` 的无偏移 U、符号距离和间距针对完整水平支撑线，与材质、门、截面及观察者眼高无关。

```js
const R=globalThis.FP.renderer;
const a=[0,Math.tanh(1.05/2)], b=R.math.along(a,0,.8);
const target={a,b,bottom:0,top:4.6,id:'datum',material:'ranging'};
const line=R.math.lineProbe([0,0],Math.PI/2,target);
const yaw=Math.PI/2-line.parallelAngle+1e-4;
const exact=R.math.lineProbe([0,0],yaw,target);
const room=R.prepare({lines:[target],floor:false,ceiling:false});
const hit=room.castRay({eyeHeight:.94},[Math.cos(yaw),Math.sin(yaw),0],{far:4});
console.log(exact.relation,exact.signedDistance,hit); // crossing, 5.0649… , null
```

[上半平面对照](../tests/line-oracle.mjs)把墙放在 x=0，通过欧氏圆与竖轴求交，用 Cayley 变换及四种不同盘图复核。它还覆盖反射、反向、起点在墙上、两线重合、量程、正负 U 和五档曲率的 35 个测站状态。[显卡对照](../tests/gpu-lines.js)将临界方向放在正中、两角、两个偏心像素，再用一面只在定义线段之外挡光的无限墙检查极角阴影。数值见[验证报告](validation.zh-CN.md)。
