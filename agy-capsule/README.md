# agy-capsule（精简额度版）

面向 Antigravity 桌面 App 的额度插件。输入框底栏显示 Gemini 与 Claude / GPT 的剩余额度和重置时间，侧栏提供额度明细和设置。

相对原版删除、保留、变更和新增的内容见仓库根目录 [README.md](../README.md)。

## 安装 / 更新 / 卸载

在仓库根目录运行：

| 操作 | Windows | macOS / Linux |
|---|---|---|
| 安装 | `install.bat` | `sh install.sh` |
| 更新 | 先拉取 `develop` 最新代码，再运行 `update.bat` | 先拉取 `develop` 最新代码，再运行 `sh update.sh` |
| 卸载 | `uninstall.bat` | `sh uninstall.sh` |

- 安装和更新会把本插件目录同步到 `~/.gemini/config/plugins/agy-capsule`（Windows 为 `%USERPROFILE%\.gemini\config\plugins\agy-capsule`），并清理旧版残留文件。
- 设置保存在 `~/.gemini/config/agy-capsule/settings.json`（Windows 为 `%USERPROFILE%\.gemini\config\agy-capsule\settings.json`），更新和卸载都会保留。

## 许可

代码采用 [MIT](../LICENSE) 许可。本精简版基于 [Lumidarin/agy-capsule](https://github.com/Lumidarin/agy-capsule)。
