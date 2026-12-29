# FP.renderer 接入手册

## 1　交接给游戏与世界模块

成套设备通过 `FP.renderer.assets` 取得。可用 `panel`、`azimuthRing`、`pendant`、`railing`、`compass` 构造片段，`combine(...parts)` 连缀相同曲率的片段。部件 id、坐标轴、可导出的场景记录及测角实验见[构件接口](assets.zh-CN.md)。可直接打开[构件试装台](../assets.html)调参，查看生成的 JavaScript 和独立 JSON。

加载同目录的 `renderer.js` 即可。脚本只注册 `globalThis.FP.renderer`，不创建游戏循环、键盘监听或全屏 UI。它不读取其他三个模块的文件。相同版本重复载入保留已注册对象；有不同版本时抛错。声明文件 [renderer.d.ts](../renderer.d.ts) 供编辑器使用。

游戏层提供一个由渲染器独占的 HTMLCanvasElement，另用 DOM 层做 HUD。目标环境为 WebGL2 和 GLSL ES 3.00。无需浮点颜色缓冲扩展。后端会改变当前程序、纹理单元、深度和帧缓冲状态，不宜与另一个 WebGL 引擎混用同一上下文。CPU 数学、预编译与拾取可以在 Node 中运行。Canvas2D 铭牌和 WebGL 只在 GPU 渲染器实例化时创建。

| 约定 | 含义 |
|---|---|
| 水平点 | 开单位庞加莱盘，推荐 `[x,y]`，也接受 `{x,y}`。x 向右，y 向上 |
| 高度 z | 实数绝对标高，eyeHeight 为眼点绝对 z，不会再次加楼板高度 |
| 时间 | 秒。用同一个模拟时钟驱动灯与仪表 |
| 朝向 | yaw 从 +x 起逆时针，+y 对应 π/2。pitch 向上为正，范围 [−π/2,π/2] |
| 视场 | fov 为垂直全视场，单位弧度，取 (0.01,π−0.01)。横向由输出画布宽高比确定 |
| 曲率 | 水平 K 为负数，缺省 −1。κ=√(−K)。盘点不变时水平物理距离按 1/κ 缩放，高度不变 |
| 方向 | 三个物理正交分量 [x,y,z]，不同于单位盘中未归一的坐标导数 |
| 屏幕 | 左上为原点，首个像素中心为 (0,0)，坐标采用输出画布实际像素，中心为 ((W−1)/2,(H−1)/2) |
| 色彩 | `#rrggbb` 或 0–1 的 sRGB 三元组。着色入口转换为线性 RGB |
| 标识 | 字符串或数字。需要单独更新的对象使用唯一、稳定的 id，避免数组位置作为持久键 |

### 最小可交互输入

```js
const R = globalThis.FP.renderer;
const camera = {
  position:[0,0], yaw:0, pitch:0, eyeHeight:1.45, fov:Math.PI/3
};
const a = [15/37,-16/37], b = [15/37,16/37];
const entry = R.builders.opening({
  id:'airlock', a,b, bottom:0, top:3.4, width:1.05, height:2.20,
  material:'concrete', curvature:-1
});
const scene = {
  curvature:-1,
  floor:{z:0, material:'floor', anchor:[0,0]},
  ceiling:{z:3.4, material:'ceiling'},
  walls:[
    ...entry.walls,
    {id:'back', a:[0.64,-0.32], b:[0.64,0.32], bottom:0, top:3.4, material:'green'}
  ],
  doors:[{...entry.door, mode:'split', open:0}],
  cylinders:[{id:'post', position:[0.19,0.21], radius:.056, top:2.65, material:'brass'}],
  mechanisms:[{id:'lever', position:[0.25,-0.24], width:.18, depth:.14,
    bottom:.91, height:.36, interactive:true, material:'teal', data:{action:'unlock'}}],
  lights:[{id:'L0',position:[0,-.12],z:2.07,color:'#ffb96b',intensity:2.1,shadow:true}],
  materials:{teal:{base:'green',color:'#215955',roughness:.47}}
};
const view = R.create(document.querySelector('canvas'),{scene,quality:'medium'});
view.resize(960,540,1);
const stats = view.render(camera,{time:0});
const hit = view.pick();
console.log(hit.id, hit.distance, hit.z);
view.setDoor('airlock',1).setLight('L0',{intensity:1.2});
view.render(camera,{time:1});
console.log(view.pick().id);
```

首个输出为 `airlock`、约 0.69314718056、1.45。全开后是 `back`。无 GPU 时可用 `R.prepare(scene).castRay(camera,[1,0,0])` 验证第一步。提交门时先在墙上留洞。若把门与整块不透明墙叠放，移开门叶仍会看到墙体。

### 帧循环

```js
let alive = true;
function frame(milliseconds) {
  if (!alive) return;
  view.render(camera, {time:milliseconds / 1000});
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function release() {
  alive = false;
  view.dispose();
}
```

当相机或场景改变时直接传入新的相机值。模型漂移由 `R.math.moveCamera` 或游戏层正确的平行移动处理。FP.renderer 不执行玩家碰撞、解谜状态或世界图同步。演示的简易行走探针位于 [demo/app.js](../demo/app.js)，可整体移除。

## 2　场景结构

| 键 | 输入与行为 |
|---|---|
| floor、ceiling | 数值高度、材质名、带 z 的面描述或 false。无 rooms 时默认全局 z=0 与 z=3.4。有 rooms 时省略即不加无限面；显式传值才添加 |
| walls、segments | 竖直测地墙数组。一项至少含 a 和 b。bottom、top 默认取全局地面和顶面，也可给 height |
| lines | 完整测地墙数组。a 是 U 的零点，b 确定正向。几何沿两个方向无限延伸，竖向与 walls 相同。支持 uOffset、vOffset、uvWidth、uvHeight，不能带 annulus。`ranging` 为按真实弧长刻印站号的专用材质，保留固定色板，gain 调节自发光 |
| planes、slabs | 水平面数组，含 z，可带 vertices、anchor、yaw。无顶点为无限平面，有限面支持无洞简单多边形、凹形及任一绕序。拒绝交叉、退化和重复相邻顶点 |
| rooms | 由 vertices 定义闭合边界，末尾无需重复首点。floor、ceiling 给数值或 false，wallMaterial、floorMaterial、ceilingMaterial 指材质。edges[i] 对应 i 到 (i+1) mod n，false 或 null 留空，字符串换材质，对象可覆盖墙属性。walls:false 跳过全部侧墙 |
| doors | 独立的 a、b、bottom、top、id、mode、open。也可省略 top 给 height，默认从 bottom 向上 2.35。open∈[0,1]，0 闭合、1 完全收回。lift 上提，slide 从 a 端让出，split 从中央向两端收回。门纹理按原尺寸裁切 |
| objects、mechanisms、interactables | 共用几何入口。给 a、b 表示面板，给 vertices 表示多棱柱；给 position、width、depth、yaw 和标高表示局部切平面矩形四角 Exp 后连测地线的棱柱。角宽与实际侧边弧长一般不同。sides 数组为每侧选材，false 或 null 挖空这一面，省略项用默认材质，topMaterial、bottomMaterial 可分配盖板，caps:false 不建盖板。交互用 interactive:true 显式标明 |
| cylinders | 真测地圆柱。position 为轴的盘坐标，radius 为物理半径，bottom、top 或 height 指高度。caps:false 只保留侧面。也可在 objects 中给 type:'cylinder'。单个半径最多 12 个水平曲率半径 |
| lattice | 可选的周期背景层。支持每格 3–12 边、每点 3–12 格且 1/p+1/q<1/2。参数 p、q、yaw、bottom、top、doorWidth、doorHeight、material、gain、cellUV。所有格以相同方式在边中段开口。cellUV 为 true 时同步周期化无限水平面材质。与普通面共用深度，详见 [穿门递推](lattice.zh-CN.md) |
| lights | position、z、color、intensity、range、radius、shadow、shadowYaw、flicker、phase、haze、enabled、scatter、spot。缺省 z=2.4，强度 3.6，范围 5.5，软芯 .12，投影关闭。灯色在线性空间乘强度。flicker∈[0,1]，haze 是近光晕倍率，id 必须唯一 |
| guides | 模型仪器叠图，含 a、b，可选 color、width、dots、dash。只显示测量轨迹，不进入第一人称或深度 |
| materials | 名称映射到预设名或覆盖预设的对象。面也可直接携带材质对象。最多 1024 种，建议共用名称 |
| camera | 可选的初始相机。仅构造渲染器时用作缺省值，setScene 不擅自移动当前机位 |

所有实体可用 id、material、interactive、solid、visible、castShadow、value、gain、data。solid 只供 CPU 筛选参考。关闭 castShadow 不影响相机遮挡。看不到的发光表面不会自动产生光源，照亮邻近墙面须提交独立的灯。相反，提交一个数学点光源也不会凭空生成灯具。

竖墙 U 自 a 沿真实弧长增加，V 自底边向上。uOffset、vOffset 用于拼接，uvWidth、uvHeight 指完整面板尺寸。可选 `annulus:{inner,outer,u,v}` 在墙面上保留半径区间内的实体，省略中心时自动取整幅中点，inner=0 得圆板。环心之外的洞会同时影响拾取、测地深度和阴影。任意切割孔目前可拆成多个不相交面。

### 材质和设备

`R.materials` 列出全部预设。建筑用 concrete、ash、floor、terrazzo、ceiling、tiles。机械用 steel、black、brass、green、door、grille、rib、ochre、stripe、matte、azimuth。光学用 tungsten、opal、signal、ready。仪器图集依次为 chalkboard、gauge、sector、warning、relay、lightbox、plan、archive。stacks 配合周期层。图集完整定义见 [技术美术规范](art-direction.zh-CN.md)。

```js
const material = {
  base:'steel', color:'#76513a', roughness:.67, metalness:.44,
  emission:0, scale:1.2
};
const dial = {
  id:'theta', a:[-.16,.44], b:[.16,.44], bottom:1.0, top:1.76,
  material:'gauge', value:Math.PI/3, interactive:true
};
```

base 必须为内置预设名，type 可替换程序着色分支。roughness 限至 .03–1，metalness 限至 0–1。scale 缩放程序纹理频率。plate 类用 0–7 的 plate 编号，覆盖整幅面板。角度指针与刻度表使用 value，单位弧度。

还有两种配合平行移动实验的仪器材料。`compass` 用于带盖圆柱的上盖，yaw 是青色固定参考针，value 是从琥珀主针指向固定针的有向角。`survey` 用于有 anchor 的水平盘，value 为以 yaw 为零的扫描方向。若外部已经计算出相对初始朝向的有符号偏角 Δ，希望表盘主针显示 Δ，则传 `view.setValue('compass',-Δ)`。详见 [构件和读数](../demo/scene.js)。

### 投影灯与参与介质

```js
// 沿用上例的 L0。所有方位都以灯所在盘点的共形轴为准。
view.setLight('L0',{
  spot:{yaw:0,pitch:-.23,angle:.49,inner:.29},
  shadow:true, shadowYaw:0, scatter:.58, haze:0
});
view.setOptions({volumeSamples:8,anisotropy:.24,fogDensity:.13});
view.render({time:1.75});
console.log(view.getStats().volumeLights);  // 1
view.setLight('L0',{spot:null,scatter:0});  // 恢复全向直射
```

角度须满足 `0 ≤ inner < angle < π/2`，pitch 取 ±π/2 之间。angle 是外半角。spot 整体替换，省略 inner 时为外半角的 67%。shadowYaw 只旋转极角阴影图的接缝。移动图表时把它和聚光轴一起按共形微分旋转。灯芯半径软化照度，阴影仍来自一点。若希望启用体积散射，需同时设置正的 scatter、fogDensity 和 volumeSamples。最多按当前已选灯的输入顺序积分 4 盏。设置 shadow 的灯还需要有效阴影槽。灯光至受光点的雾吸收只要 scatter>0 即生效，关采样会省下体积积分。散射与点灯光晕可独立开启。误差范围见 [空气与光](air.zh-CN.md)。

## 3　实例方法

| 调用 | 返回与语义 |
|---|---|
| R.create(canvas, options) | 创建独立实例。也接受 R.create({canvas,...options})。无全局单例 |
| resize(w,h,pixelRatio=1) | 更新输出像素尺寸，不改 DOM 样式。CSS 适配由宿主管理 |
| setScene(scene) | 编译并替换全部几何、灯和门状态。直接调用即替换。若使用 `render({scene,camera,time})`，将以最近提交的外部对象身份判断是否要换场。每帧传同一引用保留 setObject 编辑和门、灯、仪表状态，同引用原地改写不会自动触发更新 |
| setOptions(patch) | 设置持久参数。显式 curvature 覆盖场景，传 null 恢复场景值。将重新编译涉及物理尺寸的构件 |
| setDoor(id,open) | 更新门叶。之后可立即拾取，下次 render 更新主视图、阴影和倒影。启用 cacheDoors 时优先只重绘受影响区域 |
| setLight(id,patch) | 移灯、换色或改能量。只改能量不会重绘该灯的静态阴影 |
| setValue(id,value) | 设置同 id 的普通面仪表值，适合测角器指针与刻度盘。角度在双精度中先约化到主值再传给 GPU，只影响材质，镜像也会更新。不会使已有可见性、灯影重新计算 |
| setObject(id,patch) | 事务式替换一个具名顶层墙、平面、棱柱或圆柱。结构更新会重编译，保留动态门、灯和仪表值。要求该 id 唯一；房间内隐式边请直接换场景 |
| highlight(id) | 轻微强调该 id 的可见轮廓，传 null 清除 |
| render(camera,{time,options}) | 绘制并返回统计。第二参数也可直接传秒数，或用 render({scene,camera,time,options})。render({time}) 沿用最近机位，传相机对象时按完整的新机位解释。临时参数不能更换曲率 |
| pick(x,y,camera) | 双精度第一人称拾取，省略参数用最近相机的屏幕中心。返回最近不透明面或 null，未自动过滤不可交互的遮挡面 |
| castRay(camera,dir,{near,far,filter}) | 任意方向的 CPU 首交。filter 接受带 id、kind、solid、interactive 的内部面描述。kind 数字 0/1/2/3/4/5 分别为有限墙、三角面、无限水平面、圆柱、周期层和完整测地墙 |
| project(p,z,camera) | 返回 {x,y,distance,inside}，眼后为 null，inside 只表示在视锥内，需配合深度判遮挡 |
| drawModel(ctx,options) | 在独立 2D 上下文画勘测图。mix=0 为庞加莱，1 为 Klein，center 缺省眼点，可设 rings、pad、labels |
| readVisibility({reflection:false}) | 同步读回首交缓冲，仅供测试。须在有效第一人称帧之后使用，reflection:true 读镜像相机的原始画面，行方向未经翻转 |
| getStats() | 最近一帧统计的副本。模型仪器帧只报告尺寸和提交时间 |
| dispose() | 释放程序、纹理、查询、帧缓冲及上下文事件监听。允许重复调用 |

setter、resize 和 highlight 均返回实例。建议每次构建一次场景，在相机移动时只 render。短暂丢失 WebGL 上下文时实例标记 lost，恢复事件会重建程序和纹理。调用方负责在恢复后请求帧。

### 命中数据与坐标转换

```js
const box = canvas.getBoundingClientRect();
const x = (event.clientX - box.left) * canvas.width / box.width - .5;
const y = (event.clientY - box.top) * canvas.height / box.height - .5;
const hit = view.pick(x,y);
if (hit?.interactive && hit.distance <= 2) view.highlight(hit.id);
```

命中含 id、kind、distance、position、positionInDisc、z、normal、u、v、material、interactive、data。normal 是在观察者局部共形图的径向平移标架中、朝眼的几何法线，绝非屏幕法线或凹凸扰动法线。水平盖板无统一墙面坐标，u、v 返回 null。周期墙另有 transitions，表示在此次射线上实际跨过的边数。几何表面完全等深时，GPU 的定点比较和 CPU 的浮点比较可能选择不同 id，避免叠放共面实体。

```js
const g = view.readVisibility();
const i = Math.floor(g.height/2)*g.width + Math.floor(g.width/2);
const id = g.keys[g.ids[i]]; // 无命中为 null
const s = g.depth[i];        // 无命中为 far
const u = g.along[i];        // 有限墙、完整测地墙或周期墙的 U，其他为 NaN
```

ids 是当前批次局部索引，不能当跨帧实体 id。数组按左上到右下排列，尺寸是内部渲染尺寸。readVisibility 会使 GPU 同步，正常行走、悬停和 HUD 使用 pick 或 project。

## 4　画质、模型与统计

| 设置 | 范围和行为 |
|---|---|
| quality | low、medium、high。设置档位会应用其预设，再应用同一补丁中的显式覆盖值。具体值见 R.presets |
| resolutionScale、maxPixels | 内部采样倍率和像素总量预算。倍率大于 1 可超采样，实际受纹理尺寸与像素预算限制，并取整至最邻近宽高。当宽高均为输出的两倍，lit 视图会解码并平均 4 条射线的线性光强 |
| near、far | 比较真实光程的近远截球。默认 .003、10，far 必须大于 near，远截点不含在内 |
| mode、modelMix | lit、wireframe、normal、depth、uv、shadow、scatter、poincare、klein、model。深度显示 log(1+s)/log(1+far)。shadow 显示参与直射的投影灯中最小可见度。scatter 显示单散射 RGB 截到 0–1 后取平方根。modelMix∈[0,1] 仅作模型坐标插值 |
| maxLights、shadowLights、shadowSize、pcf | 最多 16 个点光，最多 8 个阴影槽。每槽宽 shadowSize，高为宽的一半，PCF 为四次比较。超限优先按灯在相机的估计影响选择，再按输入次序分配有限的投影灯 |
| ambient、occlusion、contact | 环境填光、沿楼板衰减的暗角、屏幕空间近邻遮蔽。后两项 0–1 |
| flashlight、torchPower、torchColor、torchAngle | 眼点手电，torchAngle 为外半角，默认 .392 rad，使用相机 F 对准。可见首交本身已承担眼点手电的遮挡 |
| fogColor、fogDensity、haze | 雾色、每距离单位消光系数、点灯光晕开关 |
| volumeSamples、anisotropy | 每盏参与灯 0–16 个积分点，0 关闭。相函数不对称参数 g 限制在 −.85 到 .85，默认 .24 |
| focus、aperture、blurLimit | 焦点光程、瞳孔半径、输出像素弥散半径上限。aperture=0 或 blurLimit=0 关闭离焦 |
| exposure、vignette、bloom、grain、aa | 线性曝光、镜头暗角、泛光、颗粒、边缘平滑。调试视图旁路后期 |
| reflection、reflectionZ、reflectionScale | 0–1 地面反射权重，反射平面 z 缺省全局地面，镜像线性分辨率比例 .125–1。仅水平顶面且朝眼向上的接收点使用 |
| timing | 请求可用的 WebGL2 GPU 计时。gpuMs 为延迟回收的有效值或 null，并非当前帧的同步时间 |
| cacheDoors | 缺省 true，机位和投影固定时复用静态面并局部重绘门扇。多灯的额外 CPU 阴影缓存有总面数限制。false 可作为整幅重绘对照 |
| unbounded | 验证开关。普通几何按整屏分发，仍保留近远截面和真实求交。仅宜小场景小画幅 |
| preserveDrawingBuffer | 仅构造时生效。测试抓取可打开，实时运行缺省关闭 |

stats 记录 frames、mode、内部 width/height、faces、visibleCandidates、rectangleCoverage、proxyCoverage、activeLights、shadowUpdates、rasterized、mirrorCandidates、cpuMs、gpuMs、timerSupported 和 curvature 等。两种覆盖量均是普通候选在屏幕上的面积和，没有包含着色、周期层、阴影或镜像的额外通道。统计不是实际片元计数。cpuMs 是 JS 侧准备与提交，不能直接倒数当帧率。

`volumeLights` 是本帧参与体积积分的灯数。`surfaceUpdates` 记录复用主视线时更新了多少条普通面的材质记录。`latticeSafeHorizontal` 是周期层的有条件安全水平距离。`rasterized:false` 只表示重用了主视线，动态光照和最后调色仍会执行。

`primaryCoverage`、`mirrorCoverage` 分别为主视图与镜像的本次可见性重绘面积占比。0 表示复用或未启用，1 表示全幅。`shadowCoverage` 是各阴影槽面积占比之和，可大于 1。`shadowUpdates` 为写入的槽数，`shadowRebuilds` 为完整重建的槽数。`shadowCacheBytes` 只计算额外保留的阴影组批 Float32 缓冲，不含 JS 对象和 GPU 图集。见[计时与逐字节对照](validation.zh-CN.md)。

| 预设 | 内部预算 | 点光上限 | 阴影槽与单槽上限 | 单散射 | 水平倒影 |
|---|---:|---:|---|---:|---|
| low | 480,000 | 6 | 1 × 256×128 | 关 | 关 |
| medium | 1,048,576 | 10 | 3 × 512×256 | 关 | 关 |
| high | 2,488,320 | 16 | 5 × 768×384 | 8 点 | 半分辨率 |

独立模块缺省 medium。示例在精确指针设备上选 high，在粗指针设备上选 medium。每个样场会给出自己的光圈、光程、雾和曝光。`shadows:false` 可单独关闭投影。`detail:0` 使用较少的噪声纹理读取。建议先采用 medium，在目标机器上测量后再提升像素预算或反射精度。

## 5　独立数学与构件工具

- **math.lineProbe(observer,yaw,{a,b},curvature=-1)** 以观察点和朝向定义完整水平测地线。返回 relation、signedDistance、clearance、footDistance、footU、normalYaw、angle、parallelAngle。距离符号区分前方和后方交点，未相交或重合为 null。clearance 为两条无向支撑线的最短间距。relation 取 crossing、limiting、ultraparallel、through 或 coincident，分别表示相交、极限平行、超平行、通过起点和重合。垂足 U 不含贴图偏移，angle 是相对指向垂足方向的有向角。起点在墙上时法向约定为沿 a→b 的右法向。见[可执行示例与推导](parallel.zh-CN.md)。
- **math** 提供 distance、relative、fromLocal、klein、along、lerp、bearing、ray、rayPoint、moveCamera、project、hitWall、lightFalloff。lerp 的 t 是弧长比例，moveCamera 的 forward、right 是物理距离，返回含平行移动后 yaw 的新机位。hitWall 解的是给定支撑矩形，省略端高时默认 0 至 3.4，支持 bottom 与 height，完整材质开孔应使用 prepare 后的 castRay。
- **builders.regularCell** 构造正 {p,q} 单元。yaw 为第 0 条边中点方向。返回 center、vertices、inradius、circumradius、side、angle。
- **builders.tessellate** 返回 cells、edges、truncated 等。支持 layers、maxCells、radius、center。默认三层，最多 10 层和 20,000 格。半径按单元中心筛，极限截断为 10 个曲率半径。truncated 指额外的预算或数值截断。
- **builders.opening** 返回 {walls,door}。按物理宽高切分，offset 是门心在整条边上的弧长比例。**builders.footprint** 返回局部矩形的四角。**builders.reflect** 把一点关于支撑测地线镜射。
- **builders.cellSpecification** 和 **foldCamera** 提供周期层的步数安全界及保向重定位。含独特对象的世界重定位时须同步变换对象，详见 [周期层说明](lattice.zh-CN.md)。

`R.math.transportYaw(a,b,yaw)` 给出从 a 沿唯一测地线到 b 时，平行移动后在目标共形轴中的航向。角度按 atan2 规范化。固定公用盘点时，水平常数缩放不会改变联络，因此这里不传曲率。以下试验逆时针绕正直角五边形一周。

```js
const P=R.builders.regularCell().vertices;
let yaw=Math.PI/2;
for (let i=0;i<P.length;i++)
  yaw=R.math.transportYaw(P[i],P[(i+1)%P.length],yaw);
console.log(yaw);  // 约 0，旧方向为 π/2
```

`R.builders.archiveChart(K)` 专用于 p=q=6、yaw=π/2 的书库。`chart.rebase(candidate)` 接收当前图中的新机位，修改单元地址，返回以新图表示的机位及 transitions。`steps` 为累计换图次数。`atEntry` 表示是否位于起始格。`returnGate` 在起始格为 null，其他位置给出 {index,position}，从该门换图时中心距严格下降。`centerDistance` 是两格中心物理距离。`matrix` 返回 9 个 BigInt 的副本，保存到 JSON 需自己转成十进制字符串。`reset()` 清空地址。`map(p)` 与 `heading(p,yaw)` 将入口图的唯一物件投到当前坐标，两格中心距超过 24/κ 时抛 RangeError。重定位只处理坐标，穿墙、速度和门锁仍由宿主管理。

## 6　与其他模块的交界

`pick`、`castRay` 返回的命中和 `math.rayPoint` 都带 `positionInDisc`。它只检查回传的 `position` 是否仍在开盘内。遇到 false 时，水平坐标已舍入到理想边界附近，不能当作新盘点传给 `project`、`distance` 或物理层。请保留射线及光程，换到较近的图再生成坐标。即使为 true，接近边界时也可能损失很多相对有效位。不要将公共盘点当成可无限延伸的单一图。极大坐标、超窄角目标及曲率半径限制见[数值边界](implementation.zh-CN.md)。

A 只需传公共盘点和朝向，B 不覆写 FP.geometry。若 A 使用自己的局部平行标架，应先将 yaw 换算到当前点共形坐标轴。C 的每条共享墙只提交一次。显式图中将门洞切开后另传门叶，并将谜题对象的稳定 id 和 data 交给 D。D 在一帧内先完成移动、碰撞和机关状态，再更新门和灯，最后调用 render。同一条拾取射线应先命中最近的可见实体，再由 D 判断距离和可交互性。未与其他主对话的真实资产或脚本联调。

### 校准场景

[handoff.json](../tests/handoff.json) 是一组可独立传递的已知输入和输出。它只依赖普通 JSON。可以直接拷入宿主的测试数据。画布取 9 × 9，关闭自适应缩放和视图裁剪，像素以左上中心为 (0,0)。每行都给出完整机位。

1. 用 `scene`、`options` 和 `viewport` 初始化。将 `cases` 依次传给实际相机与门的适配层。每次先应用该行的 `curvature`，再给 `gate` 设 `open`。相机的绝对高度为 3，楼面已经在 z=2，实际离地 1。
2. 在指定的 `pixel` 读取 `pick`，比较 `expected` 给出的 id、position、z、distance 和 interactive。`background` 应无命中。将有命中的世界点交给 `project`，应返回最初的像素。`meter` 还应返回 data.channel 为 5。
3. 仅在校准时读回可见性。实际 GPU 索引为 `y * width + x`，查 `keys[ids[i]]` 后比较实体 id，`depth[i]` 为乘积度量下的三维光程。参考试验的 GPU 容差为 2×10⁻⁵，CPU 回投容差为 10⁻⁹ 像素。

**独立复算**　门和仪表在 Klein 盘上分别落于 $x=3/5$ 和 $x=4/5$ 的弦。曲率 −1 时从原点沿 +x 前进，物理距离分别是 $\operatorname{atanh}(3/5)=\ln 2$、$\operatorname{atanh}(4/5)=\ln 3$。向左偏三列取到的方向满足 $dy/dx=2/3$，故交点的 Klein 坐标为 $(3/5,2/5)$，庞加莱坐标为 $(3,2)/(5+\sqrt{12})$。向上偏三行时水平路径不变，升高 $(2/3)\ln 2$，总光程是 $\sqrt{13}\ln 2/3$。半升门的下缘在 z=3.25，中央可看到仪表，而上侧仍应命中门叶。向下偏三行则命中仪表，未触地。改变 K 时，沿同一条直径的水平距离按 $1/\sqrt{-K}$ 缩放。

用 `node tests/handoff.mjs` 比对[公式与 CPU](../tests/handoff.mjs)，用 `node tools/browser.mjs --examples` 校验 GPU、回投和门的逐帧更新。21 条中有 20 次命中和一次背景。CPU 距离和位置最大绝对误差约 5.56×10⁻¹⁶。[硬件](../tests/examples-verification.json)与[软件](../tests/software-examples.json)的 GPU 光程最大误差分别低于 3.76×10⁻⁷ 和 2.21×10⁻⁷，回投误差均小于 9×10⁻¹⁶ 像素。它们只验证 B 模块与这些输入的约定，跨模块适配仍应在宿主内跑同一组数据。
