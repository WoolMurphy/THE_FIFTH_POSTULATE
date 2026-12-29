# 参与《第五条公设》 · Contributing

欢迎用中文或英文提交 [Issue](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/issues) 和 [Pull Request](https://github.com/WoolMurphy/THE_FIFTH_POSTULATE/pulls)。如果内容涉及解法或剧情，请在标题加上 `[剧透]` 或 `[Spoilers]`，把具体内容放在正文里。

## 反馈问题

说明使用的入口、最短复现步骤、预期现象和实际结果。图形问题请注明浏览器主版本，以及使用 WebGL2 还是软件视图。几何问题可以附一组输入、使用的坐标系、期望值和容差。

提交前请裁掉截图里的桌面、个人头像、地址栏与文件路径。日志只贴必要片段，移除用户名、邮箱、令牌和设备标识。用最小复现或合成测试数据替代个人存档。

## 本地开发

1. Fork 仓库，从最新的 `main` 新建分支。
2. 在仓库根目录使用 Node.js 24，执行 `node tools/check.mjs`。常规检查无需安装依赖。可在命令末尾指定一个或多个模块名。
3. 在对应模块修改源文件。如影响可离线打开的入口，按下表重建，再运行检查。
4. 发起面向 `main` 的 PR，说明原因、复现方法和测试结果。界面改动可附脱敏截图。

| 模块 | 在各模块目录内执行的重建命令 | 从仓库根目录执行的检查 |
| --- | --- | --- |
| [主游戏](20261226-fifth-game/README.md) | `node tools/build.cjs`，增补页另用 `node tools/build-supplement.cjs` | `node tools/check.mjs game` |
| [数学](20261226-fifth-math/README.md) | `node tools/build.cjs` | `node tools/check.mjs math` |
| [渲染](20261226-fifth-render/README.md) | 依次运行 `node tools/build.mjs` 和 `node tools/portable.mjs` | `node tools/check.mjs render` |
| [世界](20261226-fifth-world/README.md) | `node tools/build.mjs`，会更新演示、图册和示例检查点 | `node tools/check.mjs world` |

修改数学手册时，在数学目录用 Pandoc 3.12.1 和 `node tools/handbook.cjs` 重建，再运行 `node tools/handbook.cjs --check`。常规检查不包含手册重建、实际浏览器通关或 GPU 回读。涉及画面时，请说明在哪个浏览器中验证了哪些场景。

## 模块边界

主游戏的 `index.html` 加载本目录的源码及 `vendor/` 中的固定快照，`play.html` 是合并后的独立文件。相邻模块的新版本需要单独集成。只有准备升级快照时才按[集成说明](20261226-fifth-game/docs/api.md#替换上游快照)更新清单、重建并复验。保留构建输入原有的换行格式，以免改变文件摘要。

发行实测记录对应特定版本。原始调试输出、临时浏览器配置、导出存档和本地 ZIP 包留在本机。更新公开记录时，移除完整浏览器标识、设备详情和私人路径。

## English quick start

Fork the repository, branch from `main` and make a focused change. Run `node tools/check.mjs` at the root with Node.js 24. The table lists build commands relative to each module and check commands relative to the root. The optional math handbook build uses Pandoc 3.12.1. Browser and GPU checks are separate.

Edit source files first and regenerate the affected offline pages. The game loads pinned copies of its dependencies. Keep snapshot upgrades explicit and test the integrated game. In your PR, describe the change, how to reproduce it, and what you tested. Mark spoilers and remove personal details from logs and screenshots. Use synthetic fixtures instead of personal saves.
