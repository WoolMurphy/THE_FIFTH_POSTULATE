# 第五条公设 · THE FIFTH POSTULATE

B 组实时图形与技术美术　/　20261226-fifth-render　/　`globalThis.FP.renderer`

直接打开 [THE_FIFTH_POSTULATE.html](THE_FIFTH_POSTULATE.html)。这是包含七个样场和构件试装台的单文件演示，可单独复制。请用支持 WebGL2 的现代桌面浏览器，启用硬件加速。首次启动需编译着色器并生成铭牌。运行时无需服务器、依赖包、登录或网络请求。

![测量中庭首屏](tests/local-start.png)

开发入口为 [index.html](index.html) 和 [assets.html](assets.html)。游戏层只需载入 [renderer.js](renderer.js)，接口见 [API 手册](docs/api.zh-CN.md) 和 [类型声明](renderer.d.ts)。可先浏览[七个样场的实机画面和观测方法](docs/gallery.zh-CN.md)。

## 建议先做三个实验

- **按 7 试平行角**　按 E 调到第 3、4、5 挡。三挡在量程 4 内都没有光点。按 M 查看读数。K=−1 时，第 3 挡的交点在 5.0649，第 4 挡只共享理想端点，第 5 挡两线间的最小距离仍有 0.01584。按 Tab 可连续调角。
- **按 6 看平行移动**　按 E 启动测针。沿正直角五边形逆时针走一圈，带回中心的指针顺时针偏转 π/2。中途可按 E 暂停和继续。到终点后再按 E，反向走回读数零点。
- **按 3 进无穷书库**　按 E 读出中央射线穿过的门数。穿门后按 M 查看附近单元和指向入口的铜色短线。跟随它逐间回到唯一的吊灯。

按 1 在测量中庭侧移，按 G 对照闸门前后的遮挡。按 2 操作实验室黄铜表盘。按 4 观察七条法测地线，改变 K 后复核相同行程处的相邻距离。按 5 俯视铅垂悬井。七站都是 B 组独立验证场景，未载入 A、C、D 的资源或控制器。

| 操作 | 键位 |
|---|---|
| 环顾、移动、加速 | 拖动或方向键，WASD，Shift |
| 锁定与释放鼠标 | 双击画面，Esc |
| 操作或读数、闸门、手电筒 | E、G、F |
| 换场景、重置机位、调视场 | 数字 1–7 或方括号、R、滚轮 |
| 观测仪、模型、调试视图 | Tab、M、V |
| 性能数据、隐藏仪表 | T、H |

触屏使用左下摇杆和画面拖动，E 触发操作。可在观测仪中切换触屏布局。调试视图有线框、几何法线、光程、UV、阴影、单散射。M 在第一人称、庞加莱盘和 Klein 盘之间切换。观测仪还能连续改变两种盘图的混合比例。默认键位只在独立示例中注册。

在观测仪底部打开[构件试装台](assets.html)，可调整仪表板、测角环、测针、吊灯、栏杆的尺寸、材料和曲率，复制 JS，或把可直接编译的场景片段导出为 JSON。试装台的横纵角读数取自真正的视线。详见[构件与测角实验](docs/assets.zh-CN.md)。

## 接入项目

将 [renderer.js](renderer.js) 作为普通脚本载入。它内含 GLSL 和程序材质，无须导入器或第三方库。请给渲染器独占的 WebGL2 画布，HUD 可用另一 DOM 层。

```html
<canvas id="world" width="960" height="540"></canvas>
<script src="./renderer.js"></script>
<script>
  const R = globalThis.FP.renderer;
  const scene = R.createTestScene({curvature: -1});
  const view = R.create(document.getElementById('world'), {scene, quality:'medium'});
  view.render(scene.camera, {time:0});
  console.log(view.pick());
</script>
```

给宿主做坐标校准时，可直接读 [21 组输入和预期值](tests/handoff.json)，使用方法见[接入校准](docs/api.zh-CN.md#校准场景)。样本包含普通射线、屏幕四向、俯仰、非零楼面、曲率切换、门叶遮挡和背景。

上例的中央射线命中 `gate`，光程约 0.893844。游戏循环自行传相机与秒数，静态场景只需提交一次。更换场景用 `setScene`，局部动作有 `setDoor`、`setValue`、`setLight` 和 `setObject`。结束使用调用 `dispose()`。完整约定见 [API 与集成](docs/api.zh-CN.md) 和 [类型声明](renderer.d.ts)。

## 原理与边界

相机由局部正交标架发射乘积测地线。GPU 在保守范围内解有限竖墙、水平多边形、圆柱与环形面，比较同一条射线的真实光程。正多边形周期空间另有逐单元解析推进。深度、拾取、阴影和镜像相机按同一个度量工作。几何真值不依赖后期处理。

支持负的水平曲率和欧氏高度。公共坐标为单位庞加莱圆盘；yaw 从 +x 逆时针，pitch 向上为正，fov 是垂直视场，角度全用弧度。CPU 用 JavaScript 双精度，上传前重定位，GPU 使用 highp。画面中的雾、屏幕空间接触暗化、有限精度灯影、粗糙反射、离焦、泛光与材质磨损均有近似。周期书库以局部标架复用同一种布局，唯一灯具不会自动复制。未实现一般三角网格的精确非欧蒙皮或完整全局光照。

## 研究、设计与核验

| 文件 | 内容 |
|---|---|
| [技术选型和推导](docs/architecture.zh-CN.md) | 七种路线、正交相机、有限墙、法线、深度、代理证明 |
| [论文核查](docs/literature.zh-CN.md) | 原始论文、代表项目、WebGL 规范、不同空间的适用边界 |
| [周期书库](docs/lattice.zh-CN.md) | 保向半转、边界递推、穿门次数上界、编码 |
| [平行角测站](docs/parallel.zh-CN.md) | 完整测地墙、临界像素符号、超平行距离和量程实验 |
| [光在空气中的传播](docs/air.zh-CN.md) | 乘积测地线上的单散射、积分变量、误差和反例 |
| [技术美术规范](docs/art-direction.zh-CN.md) | 色板、灯光、建筑比例、铭牌与程序纹理 |
| [几何奇观](docs/spectacles.zh-CN.md) | 11 组场景设计与成本分析，区分设计与实装 |
| [验证设计](docs/verification-design.zh-CN.md) | 独立真值、解析反例、误差与边界 |
| [实现补充](docs/implementation.zh-CN.md) | 圆柱、真实倒影、材质导数、扇区裁剪和 GPU 数据 |
| [性能与正确性记录](docs/validation.zh-CN.md) | 硬件与测法、误差、已知局限和后续建议 |

## 修改、构建与测试

源文件在 [src](src)，可单独查看 [GLSL](src/glsl)。`renderer.js` 是构建产物。源码改动后在此目录运行以下命令。Node 仅用于开发和自动校验。

```powershell
node tools/build.mjs
node tools/portable.mjs
node tests/run.mjs --record
node tools/browser.mjs suite=1 lifecycle=1 record=webgl-verification
node tools/browser.mjs --software suite=1 record=software-verification
node tools/browser.mjs --examples record=examples-verification
node tools/browser.mjs --software --examples record=software-examples
node tools/browser.mjs --demo exercise=1 quality=low vw=640 vh=360
node tools/browser.mjs --assets vw=856 vh=486
node tools/browser.mjs --layout
node tools/browser.mjs --layout scene=parallel
node tools/browser.mjs --portable --demo exercise=1 quality=low vw=640 vh=360
node tools/browser.mjs --portable --assets vw=856 vh=486
node tools/browser.mjs profile=matrix w=960 h=540 record=profile-matrix
node tools/browser.mjs profile=cost w=960 h=540 record=profile-cost
node tools/browser.mjs profile=budget w=1280 h=720 record=profile-final
```

也可直接打开 [tests/browser.html?suite=1](tests/browser.html?suite=1) 查看 WebGL 回归。命令行浏览器工具使用本机 Chromium 系浏览器和隔离的临时用户目录，仅在 127.0.0.1 临时提供本项目白名单文件。可用环境变量 `FP_BROWSER` 指定浏览器路径。独立游戏页面本身无需服务端。

Windows 下可在本目录执行 `.\tools\package.ps1 -Name fifth-render-local` 生成源码包。脚本只收录本模块的文件，会逐一对比解压数据流与原文件的 SHA-256。已有同名压缩包时请改用新名称。
