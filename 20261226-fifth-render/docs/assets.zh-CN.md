# 构件试装台与参数化素材

直接打开 [assets.html](../assets.html)。试装台与第一人称样场使用同一份 [renderer.js](../renderer.js)。试装间单独布置墙架、地面、背景管道和检查灯。导出的文件只含当前构件，开发时可以把接口代码直接粘贴到现有场景构造函数中。

![本地试装台](../tests/bench-ui.png)

## 操作

- 切换五种构件，选择材质、水平曲率、尺寸和仪器读数。材质预览可换线框、法线、测地光程和 UV。
- 拖动或用方向键环视。滚轮调整目距，双击复位。板面、测角环和水平测针支持正视。
- **复制 JS** 会复制完整构造调用。如果浏览器禁止本地文件使用剪贴板，页面会选中代码供手动复制。
- **导出 JSON** 会生成 `fp-构件名.json`。它只含数据，供场景编译器或自己的编辑器读取。集成到游戏时无须引入试装台的 HTML、CSS 和脚本。

## 接口

`FP.renderer.assets` 的五种构造函数均返回 `Parts`，结构为 `{curvature,walls,cylinders,objects,slabs,lights,doors}`。所有数组都存在。数据可以直接交给 `prepare` 或作为 `setScene` 的一部分。使用 `combine(...parts)` 连缀多个片段，它会核对曲率和构件 id，生成新数组，数组内的实体记录按引用保留。不要用此函数合并任意已完成的世界场景，房间、全局平面、相机和材质库由外层程序管理。

每个构件都要有唯一的字符串或数字 id。主要可见件使用该 id，附属件加 `/box`、`/wire1` 等后缀。`interactive` 与 `data` 传给主件。装饰件缺省不参与 solid 筛选，栏杆缺省参与。`castShadow` 控制是否在灯图中加入该片。吊灯外壳、环内发光边、细线和装饰铆钉会主动关闭投影，以免遮死灯芯或引入细小阴影噪点。

| 函数 | 锚点与关键参数 | 功能 |
|---|---|---|
| `panel` | position 是面板中心的地面点，z 默认 1.43，width 与 height 默认 .76，depth .054，rim .032 | 面板、无前盖背盒、四条边框、四枚圆铆钉。material 默认 gauge，housing 和 trim 分别控制外壳和包边，screws:false 可精简 |
| `azimuthRing` | position、z=1.46，radius=.56，width=.067 | 垂直测角圆环。有效孔径半径为 radius−width。material 默认 azimuth，edge 默认 tungsten，edge:false 取消内沿光带。给 ceiling 会增加两条悬索 |
| `compass` | position 为轴心，bottom=.001，height=.069，radius=.262 | 底座、压圈和有双针刻度的圆柱顶盖。yaw 指向青色参考针，琥珀针指向 yaw−value。底座最大半径为 1.145×radius |
| `pendant` | position 为悬线盘点，z=2.37 为灯芯中心，ceiling=3.4，radius=.102 | 软线、接头、钢罩、灯芯、压圈与点灯。净空需超过 1.6×radius。light 接受部分灯参数，light:false 只出几何。默认点光 id 为主 id 加 `/light` |
| `railing` | 输入端点 a、b，bottom=0，height=.94，spacing=.44，radius=.024 | 主杆和中档用有实体遮挡的竖向窄条，圆柱作立柱。rail 与 material 分别控制手扶杆和其余钢件。1–512 跨，跨度必须大于两倍柱半径 |

所有距离是物理数值，所有输入角度为弧度。面板和测角环的 yaw 表示朝向观察者的正面法向。沿此法向平移至另一个安装深度，再把水平右向沿公共垂线平行移动，最后在新支撑线上沿弧长放样。盒体的深度指中点间距。负曲率下，前后支撑面不可能处处保持相同间隔。栏杆把真实弧长 L 均分为 $\lceil L/\text{spacing}\rceil$ 段。若切换曲率时需要保留构件的物理尺寸，应更新 curvature 并重新调用工厂。只替换已编译场景的 K 会保留原有盘点。

## 接入示例

以下示例在一条中心线上放置控制盘和吊灯。观察者从盘中心朝 +y 看。面板法向朝 −y，中心光程为 1.4。灯具悬于视线之上。

```js
const R=globalThis.FP.renderer, A=R.assets, K=-1;
const panel=A.panel({
  id:'meter',position:R.math.along([0,0],Math.PI/2,1.4,K),
  yaw:-Math.PI/2,z:1.45,curvature:K,width:.76,height:.76,
  material:'gauge',interactive:true,data:{channel:5},value:Math.PI/4
});
const lamp=A.pendant({
  id:'lamp',position:[-.13,.28],curvature:K,z:2.34,ceiling:3.4,
  material:'tungsten',light:{intensity:1.6,shadow:true,scatter:.38}
});
const scene={...A.combine(panel,lamp),ceiling:3.4,floor:0};
const camera={position:[0,0],yaw:Math.PI/2,eyeHeight:1.45,fov:1.18};
const h=R.prepare(scene).castRay(camera,[0,1,0]);
console.log(h.id,h.distance,h.data.channel); // meter, 约 1.4, 5
```

运行时转针调用 `view.setValue('meter',Math.PI/2)`。换灯色用 `view.setLight('lamp/light',{color:'#83cbd6'})`。若把整个背盒移到另一面墙，请以同一个新锚点重新生成所有零件再提交。`setObject` 只替换一个顶层对象，不能替所有子件一起改位姿。

## 一项可重复的视觉实验

选仪表板和方形表盘，保持宽高 .78，点击正视。试装台展示的是从眼点指向两边中点的两条切向量间的角度。手动偏转镜头时通过两端对数向量的点积直接量角。正视、同高、光程 D 时另有闭式对照。令半宽 a，半高 b，由水平双曲直角三角形与竖直平坦截面可得

$$
\Theta_x=2\arctan\frac{\tanh(\kappa a)}{\sinh(\kappa D)},\qquad
\Theta_y=2\arctan\frac bD .
$$

对同一个支撑面内的真圆，若取左右与上下两个直径，也得到同一类横纵差异。仪表显示板面宽高的角度，不能把它读成内层刻度圈的角度。保持 D=1.32，试装台的页面校验给出以下读数。

| K | 横角 | 纵角 |
|---:|---:|---:|
| −0.25 | 30.39° | 32.92° |
| −0.50 | 28.10° | 32.92° |
| −1.00 | 24.12° | 32.92° |
| −1.50 | 20.82° | 32.92° |
| −2.25 | 16.85° | 32.92° |

[构件射线测试](../tests/assets.mjs) 独立验证主件、实孔、设备命中和端点等距。[页面测试](../tests/bench-check.js) 在隔离页面内截取导出时的本地 Blob，比较 JSON 与示例 JS 参数生成的全部记录，再以 `R.prepare` 编译。这个测试不往用户的下载目录写文件。页面读数和构件数见[原始记录](../tests/bench-verification.json)。
