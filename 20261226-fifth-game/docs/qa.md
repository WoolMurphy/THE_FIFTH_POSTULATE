# 《第五条公设》第一卷验收报告

FP.game 1.0.0　·　20261226-fifth-game　·　2026-12-26

[开始游戏](../play.html)　[操作手册](../README.md)　[接口说明](api.md)　[技术选择](architecture.md)　[后续路线](roadmap.md)

这里记录 D 端能用脚本或画面复核的结果。路线、实测记录和测试源码包含解法及结局标识。只想游玩可直接打开单文件。

[发行版数据表](metrics.md)逐章列出帧间隔、JS 堆、内部缓冲尺寸和两次通关的完整记录。想先看画面可打开[值班室照片夹](preview.md)。

## 验收结论

本地发行单文件和软件画面的主线都能从标题走到交接，重启可继续。主游戏 8 章，18 个调查场地，7 台通关工房装置。另有两间外站练习与独立增补页的 2 台仪器。

[Node 自动测试](../evidence/test-results.txt)通过 **343 / 343**，无跳过。另以扩展路径配置重跑[通路与回声组](../evidence/reach-results.txt)，通过 **31 / 31**。后者与完整套件有重叠，不叠加计数。两条连续通关和各项浏览器操作另计。两次通关的行走回调均约 29.95 Hz，软件画面的内部缓冲较小。

## 版本与测试环境

- 发行入口 `play.html` 1,221,529 字节，SHA-256 为 `6d1ecfacb1ab637f539c5eb9c00866bd69c30787ab97113f892abe6e2b6d18f8`。同目录的 `index.html` 按顺序加载三份[冻结快照](../vendor/snapshots.json)、D 代码与样式。浏览器运行不需 Node、网络或登录。
- Windows x64，Node 24.19.0，Microsoft Edge 159 无头模式。WebGL 2 经 ANGLE 使用 NVIDIA GPU 和 Direct3D 11。公开记录仅保留浏览器主版本和图形后端。性能结果只描述这一环境。
- 每项浏览器测试启动自己的临时配置，调试端点与可选 HTTP 服务只在回环地址上工作。测试浏览器静音。受限模式可明确模拟拒绝 WebGL 2、存储、声音或指针锁。详见[浏览器驱动](../tools/browser.cjs)、[Edge DevTools Protocol](https://learn.microsoft.com/en-us/microsoft-edge/devtools/protocol/)及[无头模式说明](https://developer.chrome.com/docs/automation-and-testing/headless)。
- 真实游玩流程使用鼠标点选和键盘事件，G 只控制角色行走与瞄准，E 和设备面板逐次提交动作。不写入玩家位置、谜题状态或预制存档，不加速游戏时间。局部试验明确使用合法路线生成的快照，从特定设备或结局开始。两者分开计数。

## 覆盖范围和边界

- [手动控制](manual-walk.md)完全绕开引路，用给定的前后左右、跑步、视向与按键完成第一章、夹层往返、外站和升降机。交互射线在 400 个小偏转试件上均可操作，真实表面命中 368 个。外站设备的部件间有空隙，居中 144 个试件均一致。该组使用会话级输入。
- [行走审查](reach.md)覆盖 18 场地、111 台实体、34 个有向转场、31 道实体门洞。五角工间的五处孤立角落已经纳入坏档拒绝条件。算法以有限候选搜索路径，不能证明任意连续起点下皆可自动引路。
- [准星和取景](optics.md)比较不同视场角、移动件和近看的 1,665 次软件表面探测。侧看飞轮时方向标记可能只有约 4.5 像素，可按 Q 复读。[运动与滑移](motion.md)记录碰撞分段、角落、门缝和数值误差。
- [首玩审阅](field-review.md)和[跨章复核](continuity.md)涵盖拿漏原件、补件、走回未签方案、撤销、读旧记录、回针和多次交接。未招募外部盲测玩家。通关计时不代表首次推理与阅读需要的时间。
- [长档和旧版](preservation.md)覆盖旧档、截断、容量和回放边界。[整册迁移](portfolio.md)逐项检查 22 个有效内容槽。导入仅填空，源档案不会覆盖或合并目标档案。文件校验和只检查损坏。
- [实验室](instrument.md)近盘缘的短垂线曾对 A、B 的输入次序敏感。修复后从 C 投影到直线的洛伦兹平面，保留两个回归反例。靠近理想边界且垂距极短时，浮点坐标误差仍会放大为角误差。通关与实验室的输入上限各自独立。

## 操作和异常路径

- [键盘与鼠标](../tools/controls-review.cjs)测试拖动、俯仰反转、右键近看、步行、Shift 奔跑、盲指回程、返回工单、画质和视场设置。按住移动键切换到第二个本地页，回到游戏后停在暂停菜单，恢复时角色保持静止。测试同时做手动下载、取消和确认删除、截断文件拒绝、恢复与 1.25 倍像素密度缩放。
- [首章键盘回放](../tools/manual-browser.cjs)从标题新游戏开始。关闭辅助瞄准。进入现场后只发送 W、D、Shift、方向键、E、数字和返回键，按实际帧回调测算松键时刻。没有改写游戏时钟、坐标或存档。在 [WebGL2](../evidence/manual-first-webgl.json) 与 [Canvas](../evidence/manual-first-canvas.json) 上都按前孔、后孔、接收靶和正门的次序到达第二章。固定按键时长受调度抖动和帧率影响，在其他机器上可能需要人工修正。完整两条通关路线仍使用 G 引路。
- [键盘全过程](../tools/ui-review.cjs)经过标题、移动、落钉、手电、仪器实走、G 引路、设备操作、快速保存、撤销、快速读取、手动二、设置和重载。[布局检查](../tools/layout-review.cjs)以 13 个画面组合发现 HUD 相交或出界。另查到达文字从首行开始、改绑数字 1 后不会误签，复核三份附件再返回时仍保留原提案。
- [观察仪](../tools/instrument-review.cjs)在三个投影间切换，查垂线及正、负两条极限平行。输入 P 盘三点 $(0,0),(0.5,0),(0,0.25)$，垂距应为 $2\operatorname{artanh}(0.25)$，显示 0.511。末章敲杆另有一条绕返回线，水平总程 2.037。缩到 640 × 360，打开 140% 字号与高对比后再次录入。
- [声响检查](../tools/audio-review.cjs)在浏览器离线音频缓冲中取左右两侧各一次敲击。墙距为 $\operatorname{artanh}(0.65)$，双程延时按演示速度 8 得 0.193825 秒。主声道回波约为另一边的 15.9 倍，静音峰值为零。只检查数值与路由，没有在用户扬声器上试听。
- [迁移检查](../tools/portfolio-review.cjs)把一个独立配置中的真实下载交给另一配置。原档案、首访、回执、试片与两个项目进度跟随，画面和键位沿用目标配置。截断文件、未确认的方案和重复导入不得擦除目标进度。

## 运行结果与故障复核

- 本地单文件的全收集流程走完 18 个场地和 131 次停靠。八份笔记、八份原件和传印件全部取到，交接后打开名单和实验室。重载后继续，在落印前改签，再从章节选择进入未验收的第五章。禁用 WebGL2 的 HTTP 主线完成 9 个场地、63 次停靠。两条路线合计到达三种主调查结局。[两条路线的记录与帧间隔](metrics.md)
- [图形切换与重复进入](../evidence/lifecycle.json)使用实际 WebGL 丢失扩展。在场景中途换为软件画面，之后能再转动一次孔架并增加一枚测量钉，回到标题再继续后恢复 WebGL。另做 10 轮开关观察仪、档案和现场，回收后监听器数量没有增加。
- [受限浏览器](../evidence/recovery.json)通过测试脚本模拟存储读取抛错、无 Web Audio、锁定拒绝以及 WebGL2 上下文不可用。左键拖动、领取提示、引路和试拨照常工作。从临时记录实际下载 3,198 字节的单份现场。解除模拟限制后重新载入校验，再刷新一次仍可继续。无头环境未授予真正的鼠标锁，已锁定后的行为只做过模拟事件复核。
- [整册往返](../evidence/portfolio.json)共 22 槽，51,931 字节。在新的隔离来源恢复 19 份文件、8 章入口、4 个手动槽、七台合格试片及主调查与外站回执。[工房](../evidence/lab.json)逐台做过实际失败和成功操作。
- 前两次开发期长测在受限环境启动约 60 秒后失去与 Edge 测试进程的连接，第二次有浏览器创建进程失败记录。换用沙箱外独立临时浏览器配置后，原版与修订版全收集流程均能通过同一角台，修订版亦通过软件流程。没有将失败尝试计入成功数据。无头测试与日常双击游玩的授权环境有差异。
- [增补页](supplement.md)使用与主游戏不同的单文件摘要。另验 2 台装置、423 对绕行档位及 224 个角模状态。[增补页报告](../evidence/supplement.json)单独记录，未把增补页计入 18 个场地。

## 发布边界

真实浏览器复核只覆盖这里列出的 Edge 版本。Chrome、Firefox、Safari、系统读屏、输入法和各种屏幕缩放仍需[人工检查](access-review.md)。键鼠是完整控制方式。文件地址的存储隔离由浏览器决定，换电脑或移动文件先导出整册。两个窗口同时写入仍有竞争窗口。每次手动导入前都应保留原件。

几何世界由各个场地组成。普通门通过明确的机关转场。档案库与传印间可步行穿过格门，交接环通过周期为 2 的配对缝连续折返，有限视距 3.8 取中央及两侧各两份提升。场外没有全局无缝地图。手电、湿地反射、环境声与水平单次回声是演示级近似。软件模式优先保留可行走性、操作与测量，光照细节和输出分辨率会下降。

## 复跑

解压后在包含 `play.html` 的目录运行。无需包管理器。以下命令按 Windows PowerShell 编写，浏览器工具也可以通过环境变量 `FP_BROWSER` 指定本机 Chromium 系可执行文件。长流程会占用数分钟。测试只在自己的临时配置里保存或删除测试存档。

```powershell
node tools/build.cjs --check
node tools/example.cjs
node --test --test-concurrency=2 --test-reporter=spec tests/*.test.cjs
node tests/journey.cjs --all
$env:FP_REACH_EXHAUSTIVE = '1'
node --test --test-concurrency=1 --test-reporter=spec tests/reach.test.cjs tests/echo-audit.test.cjs
Remove-Item Env:FP_REACH_EXHAUSTIVE
```

```powershell
node tools/playthrough.cjs --all --pictures
node tools/playthrough.cjs --http --software --size=960x540
node tools/pixels.cjs --full --single
node tools/browser.cjs --single
node tools/manual-browser.cjs
node tools/manual-browser.cjs --software
node tools/ui-review.cjs --native --single
node tools/controls-review.cjs --pictures
node tools/controls-review.cjs --software --http
node tools/relay-review.cjs --pictures
node tools/relay-review.cjs --software --http --pictures
node tools/instrument-review.cjs --single --native
node tools/bench-review.cjs --pictures
node tools/audio-review.cjs --single
node tools/layout-review.cjs --pictures
node tools/portfolio-review.cjs --pictures
node tools/recovery-review.cjs --pictures
node tools/lifecycle-review.cjs --pictures
node tools/build-supplement.cjs --check
node tools/supplement-review.cjs
```

普通复跑的截图和 JSON 写往 `review/`。分发目录 `evidence/` 始终保留随包的原始记录。运行 `node tools/evidence.cjs --check` 可核对报告内的单文件摘要、路线结果和数据表。完整更新证据时，先将两条 Node 测试命令的 spec 文本分别以 UTF-8 保存至 `review/test-results.txt`、`review/reach-results.txt`，再运行上列浏览器测试与 `node tools/evidence.cjs`。未通过的报告不得替换分发记录。

用 `node tools/package.cjs` 按白名单生成 ZIP，`node tools/package.cjs --check` 对照当前源文件逐项解压核验。ZIP 内的 `SHA256SUMS.txt` 覆盖除清单自身以外的分发文件。浏览器配置、调试端口、个人存档和开发过程的临时目录都不在清单内。
