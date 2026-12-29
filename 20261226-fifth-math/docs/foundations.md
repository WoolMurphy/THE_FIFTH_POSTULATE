# 《第五条公设》双曲几何数学基础

**数学引擎研究报告 · 20261226-fifth-math · FP.geometry 1.0**

本报告从一个二次曲面导出游戏所需的度量、运动、相交、视觉和数值规则。读者若只需接入，先读[接口手册](api.md)和[集成指南](integration.md)。固定步长轨迹、迷宫、指针、曲率测量和形变的研究见[专题报告](mechanisms.md)。

**证据约定。** 标有“经典结果”的论断可在紧邻的文献中核对。标有“推导”的内容由本报告从所列假设推出，未作首创性声明。“实现”专指随附源代码。“数值观察”只对给出的测试和环境负责。演算中的等号按实数理解，浮点实现的条件见末章。

## 1　从一个二次曲面定义世界

### 1.1　长度的单位和曲率的符号

地面曲率 $K=-k^2$，$k>0$ 的量纲为长度的倒数。默认 $k=1$。所有地面坐标按**同一个开单位盘**交换，竖直高度记 $z$，单位同路程。为免和高度混淆，盘中的复数通常写作 $p=x+iy$，叉积 $[p,q]=x_p y_q-y_p x_q$，点积 $p\cdot q=x_p x_q+y_p y_q$。正向为从 $+x$ 往 $+y$ 的逆时针。所有接口中的角度单位均为弧度。

令

$$
J=\operatorname{diag}(1,1,-1),\qquad
\langle X,Y\rangle_L=X^\mathsf T JY,\qquad
\mathcal H=\{X=(X_1,X_2,T):\langle X,X\rangle_L=-1,\ T>0\}.
$$

这里的 $T$ 是嵌入坐标，绝非游戏高度。$\mathcal H$ 上的度量为 $ds_H^2=\langle dX,dX\rangle_L/k^2$。切平面由 $\langle X,V\rangle_L=0$ 给出。写 $X=(v,T)$，则切向量的时间分量为 $v\cdot V_{xy}/T$，故

$$
\langle V,V\rangle_L=|V_{xy}|^2-\frac{(v\cdot V_{xy})^2}{1+|v|^2}
\ \ge\ \frac{|V_{xy}|^2}{1+|v|^2}.
$$

因此限制后的度量正定。固定上叶排除了两点间洛伦兹内积符号的二义性。若使用半径 $1/k$ 的双曲面，则三个嵌入坐标都应再除以 $k$，度量不再另乘 $1/k^2$。引擎始终保存单位双曲面。

**经典结果及出处。** 五种模型及其等距对应可参照 Cannon、Floyd、Kenyon、Parry 的 [Hyperbolic Geometry，MSRI 31，§6–12](https://lelievre.perso.math.cnrs.fr/gg/hyperbolic_2up.pdf)。上半平面、圆盘、凸性和三角学的教材背景见 Anderson 的 [Hyperbolic Geometry，第 3–6 章](https://link.springer.com/book/10.1007/978-1-4471-3987-4)。以下统一改写成空间分量在前的记号。

### 1.2　为什么曲率确为 $-k^2$

**推导。** 以 $O=(0,0,1)$ 为中心，取

$$
X(r,\theta)=(\sinh(kr)\cos\theta,\ \sinh(kr)\sin\theta,\ \cosh(kr)).
$$

直接求导得 $\langle X_r,X_r\rangle_L=k^2$，$\langle X_r,X_\theta\rangle_L=0$，$\langle X_\theta,X_\theta\rangle_L=\sinh^2(kr)$。于是

$$
ds_H^2=dr^2+S_k(r)^2d\theta^2,\qquad
S_k(r)=\frac{\sinh(kr)}k,\qquad dA=S_k(r)\,dr\,d\theta.
$$

从中心到极径 $r$ 的任意曲线，长度至少为 $\int|dr|\ge r$，仅径向匀向前进达界。此度量的非零 Christoffel 符号是 $\Gamma^r_{\theta\theta}=-S_kS_k'$ 和 $\Gamma^\theta_{r\theta}=\Gamma^\theta_{\theta r}=S_k'/S_k$。代入曲率定义得 $K=-S_k''/S_k=-k^2$。在原点由极限连续延拓。测地射线分离函数 $S_k$ 也满足 Jacobi 方程 $S''+KS=0$，初值 $S(0)=0,S'(0)=1$。

物理含义很直接。玩家从同一点向相差 $d\theta$ 的两个方向各走 $r$，两端的无穷小横向间隔是 $S_k(r)d\theta$。偏离欧氏值的第一项是 $k^2r^3d\theta/6$，而远处的角向放大因子约为 $e^{kr}/(2k)$。这同时解释了小房间中的欧氏错觉、远处方向误差放大和可视房间数快速增长。

### 1.3　距离和全局测地线

将任意 $X$ 配上两根洛伦兹正交的单位空间切向量，可组成将 $O$ 送往 $X$ 的保未来洛伦兹矩阵。故径向最短性可搬到每一点。对 $X,Y\in\mathcal H$，在 $X$ 为原点的标架中 $Y$ 的时间坐标恰为 $-\langle X,Y\rangle_L$，从而

$$
D=kd(X,Y)=\operatorname{arcosh}(-\langle X,Y\rangle_L).
$$

若 $U$ 满足 $\langle U,U\rangle_L=1,\langle X,U\rangle_L=0$，则单位物理速度的轨迹为

$$
\gamma(s)=\cosh(ks)X+\sinh(ks)U.
$$

它满足 $\gamma''=k^2\gamma$，加速度完全沿法向，切向加速度为零。初值唯一性说明全部非平凡测地线都是过环境原点的类时二维平面与 $\mathcal H$ 的交。两不同点张成唯一这样的平面。其连线按弧长比例 $t\in[0,1]$ 参数化为

$$
X_t=\frac{\sinh((1-t)D)}{\sinh D}X+
    \frac{\sinh(tD)}{\sinh D}Y.
$$

令 $U=(Y-\cosh D\,X)/\sinh D$ 即可验证。重合点直接返回该点。`interpolate` 在非常小的 $D$ 以 $1-t,t$ 取代两个比值，系数误差为 $O(D^2)$，阈值 $10^{-8}$。这条路径不必先把远端压进以起点为中心的圆盘。具体公式也可对照 Ferreira、Németh、Zhu 的[双曲凸性论文，预印本 §2](https://arxiv.org/abs/2110.06514)。

## 2　三套坐标，一种长度

### 2.1　庞加莱开单位盘

从 $(0,0,-1)$ 经过 $X=(v,T)$ 的直线与 $T=0$ 平面交于 $p=v/(T+1)$。把 $v=(T+1)p$ 代回二次型得

$$
m_p=1-|p|^2,\qquad
H(p)=\left(\frac{2p}{m_p},\frac{1+|p|^2}{m_p}\right),\qquad
H^{-1}(v,T)=\frac{v}{T+1}.
$$

对任意坐标微分 $w$，

$$
dH_p(w)=\left(\frac{2w}{m_p}+\frac{4p(p\cdot w)}{m_p^2},
                    \frac{4(p\cdot w)}{m_p^2}\right).
$$

展开洛伦兹平方时，含 $(p\cdot w)^2$ 的项互消。于是

$$
ds_H^2=\lambda(p)^2(dx^2+dy^2),\quad
\lambda(p)=\frac2{k m_p},\quad
dA=\frac{4\,dx\,dy}{k^2 m_p^2}.
$$

保角性由各方向乘同一标量得出。接口中的切向量 $v=(v_x,v_y)$ 表示正交标架 $e_i=\lambda^{-1}\partial_i$ 下的**物理分量**。若外部输入是坐标速度 $\dot p$，应先算 $v=\lambda(p)\dot p$。盘心坐标长度 $0.01$ 已约等于物理长度 $0.02/k$。

由极坐标或积分 $\int_0^\rho 2\,du/[k(1-u^2)]$ 得

$$
\rho_P=\tanh(kr/2),\qquad r=\frac2k\operatorname{artanh}\rho_P .
$$

故单位圆周无一有限点。全盘与 $\mathcal H$ 微分同胚，单连通且径向无限长。任意有界闭球经等距变换成为盘心处的紧集，因此度量完备。

### 2.2　Klein 盘

从环境原点中心投影到 $T=1$ 平面，定义 $u=v/T$。于是

$$
X=\frac{(u,1)}{\sqrt{1-|u|^2}},\qquad
u=\frac{2p}{1+|p|^2},\qquad
p=\frac{u}{1+\sqrt{1-|u|^2}}.
$$

最后一式采用有理化后的根，在 $u=0$ 也可直接计算。径向坐标 $\rho_K=\tanh(kr)$。过环境原点的平面投影成直线，故无向线段连通性、交点次序和凸性可以精确搬到直弦上。从逆映射求导得

$$
ds_H^2=\frac1{k^2}\left(\frac{|du|^2}{1-|u|^2}
+\frac{(u\cdot du)^2}{(1-|u|^2)^2}\right),\qquad
dA=\frac{du_x\,du_y}{k^2(1-|u|^2)^{3/2}}.
$$

同一坐标步长在径向和切向的放大率分别是 $1/[k(1-|u|^2)]$ 和 $1/[k\sqrt{1-|u|^2}]$。离盘心后，量角必须用该度量或回到保角盘。Klein 中点一般也不对应真中点。

若弦按 $u(t)=a+t(b-a)$ 取参数，解 $|u(t)|=1$ 得根 $t_-<0<1<t_+$。用一维射影变换把两理想端点映到直径两端，积分径向度量即得交比检验式

$$
kd(a,b)=\frac12\log\frac{(1-t_-)t_+}{(-t_-)(t_+-1)} .
$$

`tests/core.test.cjs` 直接解此二次式，对照盘距离和洛伦兹距离。

### 2.3　三种表示的可计算性

| 表示 | 每点实数 | 最合适的计算 | 随 $R=kr$ 增大的病态量 |
|---|---:|---|---|
| 庞加莱 | 2 | 存档接口、局部移动、视觉方位、等距标架 | $1-\rho_P^2\sim4e^{-R}$ |
| Klein | 2 | 线段拓扑、凸半平面、投影包围盒 | $1-\rho_K^2\sim4e^{-2R}$ |
| 单位双曲面 | 3 | 证明、法向量、矩阵、独立交叉检验 | $T^2-\lvert v\rvert^2=1$ 由两项 $O(e^{2R})$ 相减 |
| 房间图册 | 离散 ID 加局部标架 | 长途运动、邻室重建、存档 | 拓扑代价随规范字增长，不靠全局浮点半径 |

每个定长点运算均为常数阶。盘上的一次 Möbius 作用有复除法，已知洛伦兹矩阵作用只需 9 次乘和 6 次加，Klein 方向判定只需行列式符号。若输入输出都是盘点，频繁往返转换会改变实际成本。**本引擎以房间局部的庞加莱点与正交标架为持续状态**，以双曲面求线性公式、Klein 求拓扑。离散房间编号单独保存。各模型对同一问题的误差具有不同来源，因此也互为检验。

上述条件数解释与 Mishne 等人 [ICML 2023 的表示容量分析，§3](https://proceedings.mlr.press/v202/mishne23a/mishne23a.pdf) 相容。文献的学习优化结果依赖其任务和参数化，本工程仅借用表示精度的分析。

## 3　等距群、玩家标架和朝向

### 3.1　从一个点构造局部坐标图

记 $T_a(w)=(a+w)/(1+\bar a w)$。两条代数恒等式给出全部所需性质，

$$
T_a'(w)=\frac{m_a}{(1+\bar a w)^2},\qquad
1-|T_a(w)|^2=\frac{m_a(1-|w|^2)}{|1+\bar a w|^2}.
$$

因此 $\lambda(T_a(w))|T_a'(w)|=\lambda(w)$。它保距，逆映射是 $T_{-a}$，且 $T_a(0)=a$、$T_a'(0)=m_a>0$。把玩家位置 $a$ 移至局部原点，朝向 $\theta$ 变为 $+x$，可用

$$
q=e^{-i\theta}\frac{p-a}{1-\bar a p},\qquad
p=T_a(e^{i\theta}q).
$$

此时 $+y$ 指向玩家左侧。`toLocal` 和 `fromLocal` 都返回盘点，只有 `log` 给出按米或项目长度单位度量的切向位移。

**距离。** 令 $w=T_{-a}(b)$，利用 $\sinh(\operatorname{artanh}t)=t/\sqrt{1-t^2}$，

$$
\begin{aligned}
kd(a,b)&=2\operatorname{artanh}|w|\\
 &=2\operatorname{arsinh}\frac{|b-a|}{\sqrt{m_a m_b}},\\
\cosh(kd)&=1+\frac{2|b-a|^2}{m_a m_b}.
\end{aligned}
$$

最后一个式子在两点相近时会把 $1+\delta$ 舍入成 1。实现直接采用第二式。由 §2.1 的导数，$a$ 点的前进方位就是

$$
\arg w=\operatorname{atan2}(y_b-y_a,x_b-x_a)+
\operatorname{atan2}([a,b],1-a\cdot b).
$$

重合点的位移为零，方位无定义。起点、末点两个切平面通常不能用相同的坐标角代表同一条前进方向。

### 3.2　为什么一个标架足够

令 $\epsilon\in\{1,-1\}$，$C_+(w)=w,C_-(w)=\bar w$。所有地面等距变换都唯一写为

$$
F_{a,\theta,\epsilon}(w)=T_a(e^{i\theta}C_\epsilon(w))
$$

其中 $\theta$ 模 $2\pi$。证明如下。先应用 $T_{-F(0)}$ 使等距变换固定原点，其微分为正交矩阵。等距变换保测地线和弧长，原点出发的每条射线由初向量决定。故该微分在全盘确定它的作用，平面正交矩阵又由旋转和一次可选的共轭给出。该论证还说明用镜面对称生成镶嵌时，坐标图的奇偶和玩家身体的手性应分别跟踪。

写 $v=e^{i\theta}C_\epsilon(p)$。$F$ 把点 $p$ 处物理方向角 $\alpha$ 送至

$$
\theta+\epsilon\alpha-2\arg(1+\bar a v).
$$

由此无须累积非紧群的巨大矩阵。`compose(F,G)` 的点为 $F(G(0))$，角取上式作用在 $G(0)$ 的首轴，奇偶相乘。`inverse(F)` 的点为 $C_\epsilon(-e^{-i\theta}a)$，角为 $-\epsilon\theta$，奇偶不变。转动视角只改变玩家标架，绕世界点 $a$ 主动旋转则为 $T_aR_\alpha T_{-a}$。通过 $a,b$ 的反射，先用 $F_{a,\operatorname{bearing}(a,b),+}$ 的逆把该线送到实轴，共轭后换回。

### 3.3　两套矩阵表示

保向等距群可写为 $PSU(1,1)$，与 $PSL(2,\mathbb R)$ 经 Cayley 坐标变换共轭。取

$$
M(F)=\begin{pmatrix}A&B\\\bar B&\bar A\end{pmatrix},\quad
A=\frac{e^{i\theta/2}}{\sqrt{m_a}},\quad B=a\bar A,\qquad |A|^2-|B|^2=1.
$$

在 $w$ 上的分式作用为 $(Aw+B)/(\bar B w+\bar A)$。$M$ 和 $-M$ 给出同一作用。若 $\epsilon=-1$，先把输入共轭。含反射的矩阵复合须让外层共轭作用于内层矩阵系数。直接乘两块复矩阵会漏掉该操作。引擎用标架复合处理。迹、轴和共轭分类可参照 [Petri 的讲义 §9.3](https://webusers.imj-prg.fr/~bram.petri/t_tt/notes_240212.pdf)。恒等元须从迹平方等于 4 的情形单独排除。

令 $H(a)=(v,T)$。在洛伦兹表示中，列向量左乘

$$
B_a=
\begin{pmatrix}
I_2+vv^\mathsf T/(T+1)&v\\
v^\mathsf T&T
\end{pmatrix},\qquad
L_F=B_a\begin{pmatrix}R_\theta\operatorname{diag}(1,\epsilon)&0\\0&1\end{pmatrix}.
$$

记 $S=I_2+vv^\mathsf T/(T+1)$，由 $|v|^2=T^2-1$ 有 $Sv=Tv,\ S^2=I_2+vv^\mathsf T$。故 $B_a^\mathsf TJB_a=J$。末列决定原点像，前两列决定正交标架，正好实现同一个 $F$。逆矩阵为 $J L_F^\mathsf T J$。从矩阵抽回首轴时，无需用两个 $O(T^2)$ 数相减。若首列为 $(w,s)$，则 $B_a^{-1}(w,s)$ 的空间部分等于 $w-a s$，由 $v\cdot w=Ts$ 可得。

`toLorentzMatrix` 返回按行展开的 9 个双精度数，索引为 $3i+j$。着色器若采用列主序连续存储，须显式重排。曲率参数只出现在物理长度和无量纲距离的换算中。对固定盘点、固定局部方向，上述变换与 $k$ 无关。

## 4　运动、平行移动和面积

### 4.1　指数与对数映射

用 §2 的正交物理分量，令 $r=\|v\|$，$w=T_{-a}(b)$。径向最短性和等距变换的微分给出

$$
\exp_a(v)=T_a\left(\tanh(kr/2)\frac{v}{r}\right),\qquad
\log_a(b)=d(a,b)\frac{w}{|w|}.
$$

在 $v=0$ 或 $b=a$ 时连续延拓。实现按 $b-a$ 和 $1-\bar a b$ 的方向求单位向量，避免先把遥远目标舍入到单位圆周。`move(a,angle,s)` 与把 $s(\cos\theta,\sin\theta)$ 交给 `exp` 等价，$s$ 可以为负。

在双曲面上，令 $U$ 为 §1.3 的单位洛伦兹空间向量。要表达正交物理分量 $v$，先取 $B_a(v_x,v_y,0)$，它的洛伦兹长度为 $\|v\|$，对应双曲面上的实际坐标速度须再乘 $k$。反向转换时剥去 $B_a$ 后再除以 $k$。直接把盘坐标差投给指数映射会造成随位置漂移的速度。

### 4.2　平行移动的三个推导

**第一种，沿同一条直线。** 在盘心出发的半径上，轴向单位切向量是测地线速度，因此平行。与之正交且正定向的单位向量也平行。将路径由 $T_a$ 送往 $a\to b$，首端的微分相位为 0，末端为 $-2\arg(1+\bar a w)$。利用 $1+\bar a w=m_a/(1-\bar a b)$，得到运输角增量

$$
\Delta(a,b)=2\arg(1-\bar a b)=
-2\operatorname{atan2}([a,b],1-a\cdot b).
$$

由于实部严格为正，每条有限边有唯一落在 $(-\pi,\pi)$ 的连续增量。其反向恰好相反。`parallelTransport` 旋转物理向量而不改变长度。若运输坐标微分，还须乘 $\lambda(a)/\lambda(b)=m_b/m_a$。`advance` 用运动的实际起点和终点运输原朝向，即使玩家在侧移、倒退，目光也不会被强制指向速度方向。

**第二种，双曲面投影。** 对 $X,Y\in\mathcal H$，$V$ 切于 $X$，有

$$
P_{X\to Y}V=V+\frac{\langle Y,V\rangle_L}{1-\langle X,Y\rangle_L}(X+Y).
$$

代入可见结果与 $Y$ 正交，内积和范数保持。它在 $\operatorname{span}(X,Y)^\perp$ 上恒等，把 $X\to Y$ 的初速度映到终速度，故在整个切空间给出所需运输。该式独立于盘内复数推导，适合作为测试基准。沿 $a\to b$ 的无扭转平移是将 $a$ 送至 $b$、微分为此平行移动的唯一保向等距。`translation(a,b)` 采用这个定义。

**第三种，联络形式。** 对共形度量 $e^{2f}(dx^2+dy^2)$，取正交标架 $e_1=e^{-f}\partial_x,e_2=e^{-f}\partial_y$。从 Levi-Civita 联络定义得到 $\nabla e_1=\omega e_2,\nabla e_2=-\omega e_1$，其中

$$
\omega=-f_y\,dx+f_x\,dy=\frac{2(x\,dy-y\,dx)}{1-x^2-y^2},\qquad
d\omega=\frac{4\,dx\wedge dy}{(1-x^2-y^2)^2}=-K\,dA.
$$

若平行向量写作 $\cos\theta\,e_1+\sin\theta\,e_2$，平行条件是 $d\theta=-\omega$。由 Stokes 定理，正向单闭曲线一周的连续偏转为 $K A$。该符号对应本项目的逆时针正向。活动标架和 Gauss–Bonnet 的经典论述可参照 [Shifrin，第 3 章](https://math.franklin.uga.edu/sites/default/files/inline-files/ShifrinDiffGeo.pdf)及 [Peskin 的平行移动讲义](https://math.nyu.edu/~peskin/gauss.pdf)。

### 4.3　一个同时检验符号与单位的例子

取 $a=(0,0), b=(1/2,0), c=(0,1/2)$。两条直径方向边上 $\Delta=0$，$b\to c$ 的增量为 $-2\arctan(1/4)$。故有向面积为 $2\arctan(1/4)/k^2$，偏转约 $-0.4899573263$。在 $K=-4$ 时，同一份盘坐标的边长减半，面积变为四分之一，指针仍转过同样的角度。

任意闭合测地折线 $p_0,\ldots,p_{n-1},p_n=p_0$ 都有

$$
k^2 A_{\mathrm{alg}}
 =\sum_{j=0}^{n-1}2\operatorname{atan2}
  \left([p_j,p_{j+1}],1-p_j\cdot p_{j+1}\right)
 =-\sum_j\Delta(p_j,p_{j+1}).
$$

普通正向多边形的同类计算式见 [Bailey，Area of Polygons in Hyperbolic Geometry](https://arxiv.org/abs/math/0407151)。这里只对单边取主值，整条路径的和保持未取模。自交和反复绕行的有向面积按绕数加权，证明及关卡逆构造见[专题 C](mechanisms.md#topic-c)。`area` 返回 $|A_{\mathrm{alg}}|$，两个反向的等面积环会抵消。要求覆盖并集的面积时必须先构造平面分割。

**小环的数值处理。** 若所有顶点距首点的无量纲距离不超过 $2\operatorname{arsinh}1$，先把首点移至原点再求和。这样远处直径 $h$ 的小环会直接相加 $O(h^2)$ 的项，减轻 $O(h)$ 项相消。其余情况在当前图中用补偿累加。直接沿边连续运输和角亏法仍留作独立测试。

## 5　双曲三角学与稳定求解

字母 $a,b,c$ 表示三边真长度，$A,B,C$ 分别是它们的对角。写 $x=ka,y=kb,z=kc$，本节 $z$ 暂作无量纲边长。三角形非退化，三个角均在 $(0,\pi)$。

### 5.1　基本恒等式

将夹角 $C$ 的顶点移到 $O$，另两点的双曲面坐标取 $(\sinh x,0,\cosh x)$ 与 $(\sinh y\cos C,\sinh y\sin C,\cosh y)$。内积给出余弦定律。三顶点的行列式绝对值为 $\sinh x\sinh y\sin C$，循环重标后除以三个双曲正弦之积即得正弦定律。用余弦定律写出 $\cos A,\cos B$，配合正弦定律消去边的双曲正弦，得对偶式。

$$
\begin{aligned}
\cosh z&=\cosh x\cosh y-\sinh x\sinh y\cos C,\\
\frac{\sin A}{\sinh x}&=\frac{\sin B}{\sinh y}=\frac{\sin C}{\sinh z},\\
\cos C&=-\cos A\cos B+\sin A\sin B\cosh z .
\end{aligned}
$$

故 $C=\pi/2$ 时有 $\cosh z=\cosh x\cosh y$，$\sin A=\sinh x/\sinh z$，$\cos A=\tanh y/\tanh z$，$\tan A=\tanh x/\sinh y$。右三角形顶点退至无穷远得到平行角 $\Pi(r)=2\arctan(e^{-kr})$，满足 $\sin\Pi=\operatorname{sech}(kr)$、$\cos\Pi=\tanh(kr)$。从距直线 $r$ 的点向垂足方向偏离 $\Pi$ 恰得渐近线，偏角更小会相交，更大且仍取锐角则支撑线超平行。

**参考。** 三角法则、角亏和双曲海伦公式核对了 [Horváth，On the Hyperbolic Triangle Centers，§1.1 式 (1)–(5)](https://math.bme.hu/~ghorvath/hyperbolictrianglecenters.pdf)。直角情形可对照[肯塔基大学课程公式页](https://www.ms.uky.edu/~droyster/courses/spring99/math3181/classnotes/HyperbolicTrigFormulas.pdf)。

### 5.2　已知两边及夹角 SAS

将 $\cos C=1-2\sin^2(C/2)$ 代回，

$$
\sinh^2(z/2)=\sinh^2((x-y)/2)+\sinh x\,\sinh y\,\sin^2(C/2).
$$

右边各项非负，使用 `hypot` 求平方根。边很长时在对数域计算。角度用

$$
A=\operatorname{atan2}\!\left(
  \sin C,\ \frac{\sinh(y-x)}{\sinh x}+2\cosh y\sin^2(C/2)
\right)
$$

和其交换式求解。它由 $\cot A=(\coth x\sinh y-\cosh y\cos C)/\sin C$ 导出，正确保留钝角。若再由 $c$ 反求角，$c$ 舍入到 $a+b$ 时会误报退化。实现避免这次回代。

由 §4 的盘心三角形边积分，无量纲面积 $D=k^2 A_{\mathrm{geom}}$ 可直接写成

$$
D=2\operatorname{atan2}(U\sin C,1-U\cos C),\qquad
U=\tanh(x/2)\tanh(y/2).
$$

用 $(1-U)+2U\sin^2(C/2)$ 计算分母。即使双曲正切已经舍入成 1，仍可由 $1-\tanh(x/2)=2/(e^x+1)$ 得到剩余量。$D$ 也等于角亏 $\pi-A-B-C$。证明是沿三条测地边的切向量平行移动，三次外转角和为 $3\pi-(A+B+C)$，而一圈总转角为 $2\pi$。运输偏转为 $-D$，故 $3\pi-(A+B+C)-D=2\pi$。

### 5.3　已知三边 SSS

取 $s=(x+y+z)/2$，$u=s-x,\ v=s-y,\ w=s-z$。有限非退化的充要条件为 $u,v,w>0$。从余弦定律分解 $1\pm\cos A$ 可得

$$
\sin^2\frac A2=\frac{\sinh v\sinh w}{\sinh y\sinh z},\quad
\cos^2\frac A2=\frac{\sinh s\sinh u}{\sinh y\sinh z},\quad
\tan^2\frac A2=\frac{\sinh v\sinh w}{\sinh s\sinh u}.
$$

程序先对 $-a+b+c$ 等式作补偿求和，再统一乘 $k/2$。对数化后依次相减，避免大双曲正弦相乘溢出。双曲海伦公式为

$$
\tan\frac D4=
\sqrt{\tanh\frac{s}{2}\tanh\frac{u}{2}
      \tanh\frac{v}{2}\tanh\frac{w}{2}} .
$$

一种验证方式是用 SAS 面积式求 $\cos(D/2)$。由余弦定律化为
$(1+\cosh x+\cosh y+\cosh z)/(4\cosh(x/2)\cosh(y/2)\cosh(z/2))$。将其代入 $(1-\cos(D/2))/(1+\cos(D/2))$，以 $x=v+w,\ y=w+u,\ z=u+v$ 代换，分子分母用双曲和差化积，得到上式的平方。若三边同阶趋零，$\tanh r\sim r$，于是 $D/k^2$ 精确趋向欧氏海伦面积。

### 5.4　已知三个角 AAA

充要条件为三个角严格正，$D=\pi-A-B-C>0$。由对偶余弦定律得到

$$
\sinh^2(x/2)=
\frac{\cos A+\cos(B+C)}{2\sin B\sin C}
=\frac{\sin(D/2)\sin(A+D/2)}{\sin B\sin C}.
$$

循环求三边。曲率一旦给定，三个角决定绝对长度。靠近欧氏极限时，给定角度的有效位数决定可分辨的最小角亏。若三角都远离 $0,\pi$ 且其他正弦因子的相对误差可忽略，当 $D\ll1$ 时边长近似正比于 $\sqrt D$，相对误差约为角亏相对误差的一半。不能把结论用于细长三角形。例如 $A=B=\pi/2-\delta,\ C=D=\delta\to0$，此时 $a\to 2\operatorname{arsinh}(1/\sqrt2)/k$。若角噪声大于角亏，仅凭这组测量一般无法可靠读取尺度。实现对接近 $\pi$ 的正弦参数使用 $B+C+D/2$ 等补角表达。

### 5.5　已知两角和夹边 ASA

设 $M=(A+B)/2,\quad f=\sqrt{\sin A\sin B}\sinh(z/2)$。必须有 $A+B<\pi$。令 $N=(\pi-C)/2$，用对偶式可得

$$
\sin^2N=\sin^2M+f^2,\qquad \cos^2 N=(\cos M-f)(\cos M+f).
$$

有限交点要求 $f<\cos M$。等号时两射线在理想点相遇，超出时支撑线不相交。由 $C=2\operatorname{atan2}(\cos N,\sin N)$ 和正弦定律求另两边。角亏 $D=2(N-M)$ 很小时，用 $\sin(N-M)=f^2/\sin(N+M)$ 避免减法损失。

### 5.6　已知两角和非夹边 AAS

给定 $A,B,a$，要求 $A+B<\pi$。令 $t=\tan(C/2)$，把 $\cos A=-\cos B\cos C+\sin B\sin C\cosh x$ 写成

$$
(\cos A-\cos B)t^2-2\sin B\cosh x\,t+\cos A+\cos B=0.
$$

在 $0<C<\pi-A-B$ 内仅有一个根。原式右侧从 $-\cos B<\cos A$ 起步，在容许区间另一端严格大于 $\cos A$，区间内至多先增后减。把可行根有理化，

$$
t=\frac{2\sin((\pi-A-B)/2)\cos((A-B)/2)}
{\sin B\cosh x+\sqrt{\sin^2 A+\sinh^2 x\,\sin^2 B}}.
$$

其余的边用正弦定律，角亏用 SAS 公式恢复。

### 5.7　两边和非夹角 SSA 的二义性

给定 $a,b,A$，令 $s_B=\sin A\,\sinh y/\sinh x$。枚举 $\arcsin s_B$ 及其补角，仅保留 $A+B<\pi$ 的分支。具体分类为

| 条件 | 有限解个数 |
|---|---:|
| $A\ge\pi/2$ 且 $b\ge a$ | 0 |
| $b<a$，或 $b=a$ 且 $A<\pi/2$ | 1 |
| $A<\pi/2,\ b>a$ | $s_B>1$ 时 0，等于 1 时 1，小于 1 时 2 |

**本实现的稳定化推导。** 在 AAS 公式中用 $\sin B=\sin A\sinh y/\sinh x$，分母化成 $\sin A\sinh(x+y)/\sinh x$。若 $\cos A,\cos B$ 异号，再乘以两者之差并利用
$\sinh^2 y-\sinh^2 x=\sinh(y+x)\sinh(y-x)$。得到两种等价形式

$$
\tan(C/2)=\frac{(\cos A+\cos B)\sinh x}{\sin A\,\sinh(x+y)}
=\frac{\sin A\,\sinh(y-x)}{\sinh x\,(\cos A-\cos B)}.
$$

第二式要求 $\cos A\ne\cos B$，等腰情形用第一式。选择避免相消的一式，特别是 $b$ 只比 $a$ 大一个可表示间隔时。若 $s_B$ 从上方超出 1 不多于 8 个机器 epsilon，按临界处理。浮点测量无法保证在切触阈值附近区分两个极近解。

数值例。$k=1,\ a=2,\ b=3,\ A=0.1683141243246506$ 给出两个合法三角形，其中一个 $C=1$ 且 $c\approx3.59631$，另一个 $C$ 很小。约束求解时需保存候选分支，再以额外观测消歧。

## 6　圆、曲线族与多边形

### 6.1　周长、面积和显示圆

由极坐标直接积分，

$$
L(r)=2\pi\frac{\sinh(kr)}{k},\qquad
A(r)=\frac{2\pi}{k^2}(\cosh(kr)-1)
=\frac{4\pi}{k^2}\sinh^2(kr/2).
$$

对盘心之外的圆心 $a$，令 $t=\tanh(kr/2)$，圆满足 $|p-a|^2=t^2|1-\bar a p|^2$。配方后得到盘坐标中的欧氏显示圆

$$
c_E=\frac{(1-t^2)a}{1-|a|^2t^2},\qquad
r_E=\frac{m_a t}{1-|a|^2t^2}.
$$

把玩家碰撞半径画成以盘点 $a$ 为欧氏圆心的固定像素圆会产生系统误差。两真圆相交的数量由 $|r_1-r_2|\le d\le r_1+r_2$ 判定，等号是切触。非退化时，三边为 $r_1,r_2,d$ 的三角形给出两中心连线两侧的偏角。相同正半径且中心重合有无限多交点，`circleIntersections` 返回 `null`。

**数值求交的另一条路。** 对两个大圆，从远处圆心按角度发射会把误差放大约 $\sinh(kr)$ 倍。令 $x=kr_a,\ y=kr_b,\ D=kd(a,b),\ S=(x+y+D)/2$，以圆心连线为 Fermi 基线，交点相对基线的无量纲垂高为 $H$，垂足从 $a$ 量起的有向参数为 $U$。由直角三角公式 $\cosh x=\cosh H\cosh U$、$\cosh y=\cosh H\cosh(D-U)$，以及半角正切式或 $\sinh H=\sinh x\sin\angle a$ 得

$$
\sinh H=\frac{2\sqrt{\sinh S\sinh(S-x)\sinh(S-y)\sinh(S-D)}}{\sinh D},
\qquad
\sinh(U-D/2)=\frac{\sinh((x+y)/2)\sinh((x-y)/2)}
 {\sinh(D/2)\cosh H}.
$$

将较小圆置于 $a$，令 $U\le D/2$。若 $U\ge0$，用已知两端插值得垂足，再沿法线正负方向各走 $H/k$。$U<0$ 时从 $a$ 反向延长。两圆中较小者若满足 $x\le 2$，优先半角法。算法还会检验两圆残差，理论不同的交点若舍成同一盘点会报错。显示圆所需的 $1-\tanh^2(x/2)$ 用 $4e^{-x}/(1+e^{-x})^2$ 独立求出，可在半径接近数值上限时保留其低位。

### 6.2　三点未必有外接圆

双曲面上三个不同的点不可能共一条环境直线，因为 $T=\sqrt{1+|v|^2}$ 严格凸。设通过它们的环境仿射平面为 $n_x X+n_yY+n_tT=h$，定义 $Q=n_x^2+n_y^2-n_t^2$。按法向的洛伦兹类型做标准化，三种情形分别化为固定时间、固定光锥方向内积、固定空间投影。

| 判别 | 几何对象 | 恢复量 |
|---|---|---|
| $Q<0$ | 真圆 | $\cosh(kr)=\lvert h\rvert/\sqrt{-Q}$，圆心是法向 $(n_x,n_y,-n_t)$ 归一化后的未来向量 |
| $Q=0$ | 极限圆 horocycle | 理想点 $\xi=-(n_x,n_y)/n_t$，水平值 $\log(\lvert h/n_t\rvert)/k$ |
| $Q>0,\ h\ne0$ | 等距曲线 hypercycle | 到轴 $n_x X+n_yY+n_tT=0$ 的距离为 $\operatorname{arsinh}(\lvert h\rvert/\sqrt Q)/k$ |
| $Q>0,\ h=0$ | 测地线 | 轴本身 |

极限圆的水平函数为 $b_\xi(p)=\log(|p-\xi|^2/m_p)/k$。在等距曲线情形固定 $h>0$，轴的法向角为 $(n_x,n_y)$ 的方向，轴在该方向上离原点的有符号坐标是 $\operatorname{arsinh}(-n_t/\sqrt Q)/k$。可据此取轴上最近点，再把法向向左转 $\pi/2$ 得到轴的方向。经典的三类外接曲线可参照 [DeBlois 的循环双曲多边形研究](https://arxiv.org/abs/1101.4971)。

**实现。** `circumcycle` 对每个二进制有理输入以公分母 $H=2^j$ 写作 $(x/H,y/H)$，使用整数四元组
$(2xH,2yH,H^2+x^2+y^2,H^2-x^2-y^2)$。前三项除以第四项即为双曲面点。先通分相减再叉乘即可精确判别 $Q$ 和 $h$ 的符号。分类采用 BigInt，恢复半径、圆心和方向时转回双精度。如果分类为真圆但中心已不可在开盘中可靠表示，`center` 可为 `null`。该判别只说明输入坐标作为精确二进制数时的类型。一次三角函数舍入就可能把理论上的极限圆变成半径极大的圆。

### 6.3　正多边形和正镶嵌

将圆心到顶点、到边中点的连线和半边组成直角三角形。设 $n$ 边，$u=\pi/n$，外接半径 $R$，内切半径 $r$，边长 $\ell$，内角 $\beta$。由 §5，

$$
\sinh(k\ell/2)=\sinh(kR)\sin u,\qquad
\tanh(kr)=\tanh(kR)\cos u,\qquad
\tan(\beta/2)=\frac{\cot u}{\cosh(kR)} .
$$

面积为 $((n-2)\pi-n\beta)/k^2$。取 $R\to\infty$，面积严格趋于上确界 $(n-2)\pi/k^2$，边长没有有限上界。对于任意简单测地 $n$ 边形，三角剖分有 $n-2$ 个三角形，角亏可加，故同样有 $k^2 A=(n-2)\pi-\sum_j\beta_j$，凹角须按内侧取超过 $\pi$ 的值。自交路径应回到 §4.3。

若每顶点接 $q$ 个正 $p$ 边形，约束为 $\beta=2\pi/q$。记 $u=\pi/p,\ v=\pi/q$，由直角三角形再得

$$
\cosh(kr)=\frac{\cos v}{\sin u},\qquad
\cosh(k\ell/2)=\frac{\cos u}{\sin v},\qquad
\cosh(kR)=\cot u\cot v.
$$

有限非退化存在条件为 $1/p+1/q<1/2$。反射三角形的角 $\pi/p,\pi/q,\pi/2$ 都是 $\pi$ 的整数分之一，从而能无缝延拓出全平面镶嵌。如何从这个几何陈述得到不会因舍入漂移而分裂的房间编号，见[专题 B 的组合证明](tiling.md)。

### 6.4　交点、最近点和多边形包含

洛伦兹单位空间法向 $N$ 决定直线 $\langle X,N\rangle_L=0$。若 $h=\langle X,N\rangle_L$，则

$$
Q=\frac{X-hN}{\sqrt{1+h^2}},\qquad
d_\perp=\frac1k\operatorname{arsinh}h.
$$

$Q$ 为线上的垂足。因为对线上任一点 $Y$，
$-\langle X,Y\rangle_L=\sqrt{1+h^2}(-\langle Q,Y\rangle_L)$，最小值在 $Q$ 达到。有限墙把垂足弧长夹到闭段，投影越界时由端点接管。沿单位速度射线 $X(s)$，侧碰方程等价于
$\langle X(s),N\rangle_L=\pm\sinh(kr)$，端帽方程为 $-\langle X(s),Q_{\mathrm{end}}\rangle_L=\cosh(kr)$。二者都是 $\cosh(ks),\sinh(ks)$ 的线性组合，求根后还须验证投影范围、入射方向和时刻。完整分支、滑动、初始重叠解法和限制见[连续碰撞报告](collision.md)。

在 Klein 图中把两支撑线的齐次坐标叉乘得交点 $(x,y,t)$。若全零则重合，非零时 $t^2-x^2-y^2$ 为正、零、负分别表示盘内相交、共享理想端点、超平行。欧氏平行的两条不同 Klein 直弦会在射影无穷远相交，属于最后一类。有限射线或线段还需裁剪。

包含判定的实时分支先把查询点送到盘心，取 Klein 顶点。原点到直弦的最小欧氏半径恰为 $\tanh(kd_{\min})$，可直接同真实容差换算后的半径比较。其余点用半开过射线规则累计有向绕数。精确分支对齐次 Klein 点 $(X,Y,T)$ 使用相对查询点的整数对 $(X T_0-X_0 T,Y T_0-Y_0 T)$。丢掉的分母均正，因此叉积、上下关系和共线时的夹持符号都严格正确。两种分支均支持奇偶填充与非零绕数填充。

## 7　从地面到 $H^2\times\mathbb R$

### 7.1　乘积度量与曲率各向异性

现在 $z$ 恢复为竖直高度。设 $P=(p,z_0),Q=(q,z_1)$，

$$
ds^2=ds_H^2+dz^2,\qquad
d(P,Q)=\sqrt{d_H(p,q)^2+(z_1-z_0)^2}.
$$

任意连接曲线的长度为 $\int\|(\|\dot p\|_H,\dot z)\|_2\,dt$，由向量积分三角不等式至少为右式。令水平分量沿唯一测地线等速前进，同时让高度线性变化，即可取等。乘积联络的混合 Christoffel 符号消失，因为地面度量与高度无关，且 $g_{zz}=1$。因此

$$
\operatorname{Exp}_P(v,w)=(\exp_p v,z_0+w),\qquad
\operatorname{Log}_P Q=(\log_p q,z_1-z_0).
$$

平行移动只改变水平分量，竖直分量保持。对独立的正交标架向量 $u,v$（此处只要求线性独立，分量取在正交标架），曲率张量仅由水平分量贡献，截面曲率为

$$
K(u,v)=-k^2\frac{(u_xv_y-u_yv_x)^2}{\|u\times v\|^2}.
$$

水平面曲率为 $-k^2$，任一含竖直方向的平面为 0。由任一地面测地线与竖轴生成的竖墙是一张内蕴欧氏平面。沿一面墙做勾股实验测得零曲率完全合理。若错误地使用三维恒负曲率空间 $H^3$，墙高、竖直射线和光通量都会发生可检验的变化。

**外部校核。** Coulon、Matsumoto、Segerman、Trettel 在 [Ray-marching Thurston geometries，§3 和 §8](https://arxiv.org/abs/2010.15801) 给出了乘积几何的视图、流和光照处理。下面采用物理高度及本项目自己的朝向约定。

### 7.2　相机、投影与单像素射线

视点 $P$ 处把水平正交标架和竖轴合成三维欧氏切空间。令偏航 $\psi$、抬头 $\eta$，$e=(\cos\psi,\sin\psi,0)$，$Z=(0,0,1)$。无滚转时

$$
F=e\cos\eta+Z\sin\eta,\qquad
R=(\sin\psi,-\cos\psi,0),\qquad
U=-e\sin\eta+Z\cos\eta.
$$

$R\times U=-F$，因相机朝向前方而屏幕正面朝向观察者。滚转 $\chi$ 将右轴改成 $R'=R\cos\chi+U\sin\chi$，上轴改成 $U'=-R\sin\chi+U\cos\chi$。即使正看天顶，偏航仍确定屏幕的水平参照。

对归一化屏幕坐标 $(\xi,\upsilon)$，右和上为正，设视口宽高比 $a$，垂直全视场 $\nu$，$s_y=\tan(\nu/2),s_x=a\,s_y$。单位射线和反投影为

$$
V=\frac{F+\xi s_xR'+\upsilon s_yU'}{\|F+\xi s_xR'+\upsilon s_yU'\|},\qquad
\Gamma(t)=\operatorname{Exp}_P(tV).
$$

给定目标 $Q$，求 $L=\operatorname{Log}_P Q$，深度 $D=L\cdot F$。$D\le0$ 时位于相机平面上或后方，`project` 返回 `null`。否则

$$
\xi=\frac{L\cdot R'}{D\,s_x},\qquad
\upsilon=\frac{L\cdot U'}{D\,s_y}.
$$

$D$ 是前向深度，$\|L\|$ 是真路程，两者之比取决于像素。屏幕采样的横纵坐标在切空间中线性，越过指数映射以后不再保持直线关系。只投影一条测地边的两个端点再在屏幕中线性插值，一般会偏离其真实投影。每像素按上式求射线，或按已验证的误差界细分，可保留实际几何。

### 7.3　地板与竖墙

$h=\sqrt{V_x^2+V_y^2}$。射线走过真长 $t$ 后水平弧长为 $ht$，高度为 $z_0+tV_z$。地板高 $z_f$ 的候选时刻为 $(z_f-z_0)/V_z$，舍弃负时刻并单列平行和共面。

一段薄竖墙的参数域是地面闭段 $[a,b]$ 乘闭高度区间 $[z_-,z_+]$。当 $h>0$ 时，用水平单位方位和 `raySegment` 得闭弧长区间 $[s_0,s_1]$，把 $[s_0/h,s_1/h]$ 与高度约束、相机射程求交。共线命中可能在水平进入墙段以后才达到墙底，不能只检查最早的水平交点。$h=0$ 时先判定脚点是否在线段上。$V_z=0$ 时高度只做一次区间判断。墙面横向纹理坐标取 $d_H(a,p)/d_H(a,b)$，高度取真实 $z$。完整调用例见[集成指南](integration.md)。

### 7.4　光束扩张和几何衰减

设 $0<h\le1$。沿单位射线平行运输两个正交单位横向量，第一根为水平方向内垂直于水平射线的向量，第二根位于射线与竖轴张成的平面。对应截面曲率分别为 $-k^2h^2$ 和 0。两根 Jacobi 场满足初值 $J(0)=0,J'(0)=1$，故长度为 $\sinh(kht)/(kh)$ 和 $t$。单位立体角在真长 $t$ 波前上的面积密度为

$$
\mathcal A(t,V)=t^2\frac{\sinh(kht)}{kht}.
$$

竖直极限为 $t^2$，水平为 $t\sinh(kt)/k$。这与[原论文第 8 节式 (8.1)](https://arxiv.org/pdf/2010.15801#page=72) 在 $k=1$ 时相符。各向同性点光源、无吸收、无遮挡的几何通量密度与 $1/\mathcal A$ 成正比。光源的有限尺寸、表面散射、雾和遮挡仍由渲染层决定。`areaDensity` 不主动套用艺术参数。`tests/product.test.cjs` 用指数映射的两条独立中心差分估算面积，核对闭式。

## 8　数值边界、稳定公式与工程取舍

### 8.1　误差怎样从坐标变成长程误差

令单位坐标误差量级为 $\varepsilon$。局部坐标误差 $\delta p$ 在物理尺度上约为 $2|\delta p|/(k m_p)$。对 Poincaré 径向位置，远处放大因子渐近于 $e^{kr}/(2k)$。对 Klein 径向位置则渐近于 $e^{2kr}/(4k)$。对双曲面，$T^2-|v|^2$ 的相对误差上界也按 $O(\varepsilon e^{2kr})$ 变坏。若两个盘点坐标已舍入成同一点，改用更好的距离公式也无法重建原始间隔。

JavaScript 的 [Number 类型](https://tc39.es/ecma262/2026/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-number-type) 按二进制 64 位语义工作，数学库的多项超越函数由[规范第 21 章](https://tc39.es/ecma262/2026/multipage/numbers-and-dates.html) 允许实现近似。这里用 `Number.EPSILON` $=2^{-52}$ 表示 1 到下一个较大数的距离。单精度对应 $2^{-23}$。这两个量比常见的“舍入到最近”单位舍入误差大一倍。

**实现的拒绝阈值。** `createView(...).pack` 先在双精度中将点送入玩家图册，再独立判断输出格式。庞加莱要求 $1-\rho_P^2\ge 8\varepsilon$，Klein 和单位双曲面要求 $\operatorname{sech}^2(kr)\ge 8\varepsilon$。换算成无量纲半径为

| 格式 | Float32 近似上界 | Float64 近似上界 |
|---|---:|---:|
| 庞加莱 | 15.249 | 35.351 |
| Klein 或双曲面 | 7.625 | 17.675 |
| 局部对数向量 | 无盘边界舍入，仍受原始坐标和输出指数范围限制 | 同左 |

这里用 $2\operatorname{arcosh}(1/\sqrt{8\varepsilon})$ 和 $\operatorname{arcosh}(1/\sqrt{8\varepsilon})$ 得表值。它们是拒绝明显失分辨数据的工程阈值，绝不代表靠近上界仍有高精度。实际选半径应同时满足场景容差，例如单精度盘坐标需将局部位置误差压到约 $10^{-4}/k$，则按 $2\varepsilon/(k m_p)$ 粗估，宜让 $kr$ 低于约 7.4，并为累计误差留额外余量。高精度碰撞和房间编号始终留在 CPU。

### 8.2　实现中避免的相消

1. **开盘判定。** $m_p=1-x^2-y^2$ 在斜向边界会受两个平方舍入影响。`diskMath.gap` 在关键范围内以 Dekker 拆分捕获每个平方被舍去的低位，再补偿加法。拆分常数 $2^{27}+1$ 用于双精度有效尾数。其原理见 [Dekker，Numerische Mathematik 18，1971](https://doi.org/10.1007/BF01397083)。该处理提高可用精度，其他实数计算仍会舍入。
2. **复分母。** $1-a\cdot b=(m_a+m_b+|b-a|^2)/2$ 由同号项相加得到。相近点叉积用 $[a,b-a]$，分量较小时避免大数相减。对于 $T_a(w)$，细微的位移用 $a+m_aw/(1+\bar a w)$，靠近 $w=-a$ 时单独保留分子。
3. **远处向内运动。** 令给定单位方向为 $u$，$L=k|s|,\ \rho=\tanh(L/2),\ \tau=2/(e^L+1)$。在射线标架中设 $e=1+\Re(\bar u a)=(m_a+|a+u|^2)/2$，$f=\Im(\bar u a)$，则
   $$
   T_a(\rho u)=u\frac{(e-\tau)+i f}{\tau+e\rho-i f\rho}.
   $$
   直接保存 $\tau$，允许 $\rho$ 已舍入为 1 而终点仍可分辨。例如沿直径从 $1-2^{-53}$ 往回走到盘心再走 1，正确结果是 $-\tanh(1/2)$。任意偏斜的远射线可能仍对初始角的最后几个有效位极敏感。若两个端点已知，应首选插值。
4. **极限方向。** $|u|=1$ 时 $T_a(u)=u\,\overline{(1+\bar a u)}/(1+\bar a u)$，只取相位。该点是方向数据，不能重新作为盘内点参与碰撞。
5. **批量转换。** 记 $d=b-a,\ M=m_am_b,\ L=|d|^2,\ N=e^{-i\theta}d(1-a\bar b)$。则局部庞加莱点、Klein 点、双曲面分别为
   $$
   \frac{N}{M+L},\qquad\frac{2N}{M+2L},\qquad
   \left(\frac{2N}{M},1+\frac{2L}{M}\right).
   $$
   在 $L>0$ 时局部对数向量为 $d_H(a,b)N/|N|$。这些式子直接由 $|1-\bar a b|^2=M+L$ 导出，避免把已舍入的局部盘半径当成中间精确值。输出复用调用者的连续数组，偏移和步距以元素计。
6. **可判定性。** 对静态输入，直线关系、线段相交可选路径、多边形包含可选路径、三点曲线类型用精确整数判符号。动态的扫掠时刻、位置、面积和角都由浮点数给出。判定设计图的精确共线时，须保存同一份端点引用或解析约束，独立计算的近似共线点可能严格不共线。

7. **半径核对。** 对已知精确公式的 $m_{\mathrm{pred}}$，例如 $T_{-a}(b)$ 的 $m_am_b/(m_am_b+|b-a|^2)$，同时计算实际输出盘点的 $m_{\mathrm{out}}$。转换、运动和插值等分支在二者相对差超过 $1/16$ 时拒绝结果。门限用于拦截明显的径向失真。更严格的允许误差应由使用者按真实尺度设置。`pack` 还会拒绝一个非零位移的两个水平分量同时舍成 0。
8. **接近退化的角。** 在 AAS 和 SSA 中先由半角正切 $t=N/D$ 得到 $\sin C=2z/(1+z^2)$，其中 $z=\min(t,1/t)$，再算对边和亏角。先舍入 $C\approx\pi$ 再调 `sin` 可导致一条边大于另两边之和。已知的钝角使用针对 `Math.PI` 基准的补角。在 SSA 的直角临界，利用
   $$
   \cos^2 B=\cos^2 A+
     \sin^2 A\frac{\sinh(x+y)\sinh(x-y)}{\sinh^2 x}
   $$
   保留已知的 $x-y=k(a-b)$。在条件数很大且差值落入舍入带内时，仍可能把接近临界的两解并为一解。
9. **接近零曲率。** 小多边形先放在首点的局部图。若 $k<1$ 且所有局部分量小于 $2^{-470}$，则 $1-p\cdot q$ 与 1 的差和 $\arctan z-z$ 在本精度均可忽略。先将两端坐标各除以 $k$ 再做叉积，避免可表示的物理面积因角亏下溢而归零。连续偏转若小于可表示范围仍会返回 0。小三角和正多边形在 $kL<10^{-8}$ 的适用分支可用欧氏领先项，非退化固定形状的相对截断量为 $O((kL)^2)$。包含判定中极小的 Klein 方向则在做点积前共同乘以二的幂。角亏、距离比较和曲率反演有不同的条件数，不能据此许诺任意尺度下反演都可靠。

### 8.3　曲率变化与零曲率极限

单位盘固定时，同一份地面坐标给出的长度按 $1/k$ 缩放，面积按 $1/k^2$ 缩放，角保持。乘积中的高度保持普通物理单位，改变 $k$ 不会自动缩放它。固定物理位移并令 $k\to0$ 时，居中盘坐标为 $p=k v/2+O(k^3\|v\|^3)$。使用 $2p/k$ 才得到非退化欧氏极限。固定非零盘点再让 $k\to0$ 会将它推到无限远。

`create` 要求 $K<0$，曲率反演可以返回 $K=0$ 的极限。正曲率需要球面图册、共轭点及非唯一测地线的约定，本模块不在同一张开盘上混用。动态保持边长、门宽和图连接的相容条件见[专题 E](mechanisms.md#topic-e)。

### 8.4　范围与复现

- 过长的图册、不可分辨的 Klein 半径、不合规矩阵和非法输入会触发显式错误。靠近边界而仍能表示的点可能具有较大误差。`precision` 的估计应结合业务容差读取。
- 单次地面等距复合没有离散拓扑信息。不要把世界固定在一个不断趋近圆周的原点。跨室时用邻接图换盘，旧房间的几何从稳定 ID 重建。
- 时间变化的 `curvaturePlan` 处理一族静态度量。它没有定义时空度量或自动增加惯性力。相邻时刻怎样更新速度和道具属于交互约定。
- [独立审查](audit.md)列出替代推导、实际反例和回归结果。[验证指南](validation.md)给出运行命令、测试覆盖与误差解释。
