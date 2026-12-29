# 第五条公设 · The Fifth Postulate

**第一卷《复线》**　·　双曲空间第一人称解谜游戏　·　简体中文

[开始游戏](#开始游戏)　·　[实机画面](20261226-fifth-game/docs/preview.md)　·　[开发与测试](#开发与测试)　·　[参与贡献](CONTRIBUTING.md)　·　[English](README.en.md)

![第五条公设标题画面，黄铜刻度环中绘着双曲圆盘与测线](20261226-fifth-game/evidence/title.png)

一份旧表把同一个人的两次出入写成了一次。你带着空白工单回到停用的回水岭地线实验站，逐站复测，决定该相信哪一份记录。

试着沿三角形走一圈，看看指针还指不指向原来的方向。站里有八章调查和八处可选夹层。你可以调孔架、追踪回声，也可以在观察仪里把同一条路切换成三种几何视图。

## 开始游戏

1. 打开 [play.html 文件页](20261226-fifth-game/play.html)，点击右上角的 **Download raw file** 下载。也可以[下载整个项目](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/archive/refs/heads/main.zip)，解压后进入 `20261226-fifth-game`。
2. 在电脑上用 Edge 或 Chrome 打开 `play.html`。这一份文件就能离线运行，推荐使用键鼠。
3. 选 **新游戏 → 进入现场**。用 **WASD** 移动，鼠标或方向键转向，**E** 操作。第一次进站可以按 **G** 走近设备，按 **J** 看工单，按 **H** 逐级查看提示。

| 第一间校线厅 | 操作前孔架 |
| --- | --- |
| ![灯座、两座孔架和接收靶](20261226-fifth-game/evidence/run-station0.png) | ![孔架调整面板和光路读数](20261226-fifth-game/evidence/machine.png) |

存档保存在当前浏览器。移动文件、换浏览器或换设备前，先到 **存档管理 → 整册迁移** 导出进度。详见[操作与存档说明](20261226-fifth-game/README.md)。

> **剧透提示**　关卡文档、测试路线和制作图册包含谜题答案及结局。想独立解谜时，先玩主游戏。

## 四个模块

| 模块 | 内容 | 解压后可打开的入口 |
| --- | --- | --- |
| [主游戏](20261226-fifth-game/README.md) | 第一人称调查、操作、声画和存档 | `play.html`、增补页 `supplement.html` |
| [数学引擎](20261226-fifth-math/README.md) | 双曲几何、碰撞、镶嵌和离线研究手册 | `index.html` |
| [渲染器](20261226-fifth-render/README.md) | WebGL2 渲染、七个独立样场和构件试装台 | `THE_FIFTH_POSTULATE.html` |
| [世界与关卡](20261226-fifth-world/README.md) | 叙事、谜题、状态机和制作图册 | `PLAY.html`、`ATLAS.html` |

## 开发与测试

在仓库根目录使用 **Node.js 24**。常规检查只用 Node 内置模块，无需安装 npm 依赖。

```sh
node tools/check.mjs
```

只测一个模块可以运行 `node tools/check.mjs game`，其他选项为 `math`、`render`、`world`。用 `node 20261226-fifth-game/tools/serve.cjs` 启动开发入口，再访问 [本机预览](http://127.0.0.1:8617/)。

游戏使用[固定的模块快照](20261226-fifth-game/vendor/snapshots.json)。修改相邻模块后，主游戏仍会加载当前快照。如何重建、验证和更新快照，见[贡献指南](CONTRIBUTING.md)。

欢迎通过 [Issues](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/issues) 反馈问题，或通过 [Pull Requests](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/pulls) 提交修改、参与评审。请先移除截图、日志和存档中的个人信息。
