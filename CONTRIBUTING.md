# Contributing to agy-capsule

[中文](#中文) | [English](#english)

## 中文

欢迎提 Issue 和 PR。小改动可以直接开 PR。请从最新的 `develop` 开分支；`main` 保留原版完整代码。

1. **新增展示或交互**：优先沿用现有底栏和侧栏的做法。会改变默认体验的新功能做成设置项。
2. **修问题或减占用**：不改变用户已有选择的修复可以直接改。
3. **方便核对**：一个 PR 尽量只做一件事。界面改动请说明默认看到什么、改完看到什么。

本精简版目前没有自动化测试目录。改完后请实际安装，确认侧栏能看到额度，底栏在调试端口开启时能显示额度。

## English

Issues and pull requests are welcome. Start from the latest `develop` branch. `main` keeps the full upstream plugin.

1. **New UI or interactions:** Prefer the existing footer and sidebar patterns. If a change would alter the default experience, make it a setting.
2. **Fixes and resource use:** Fixes that keep the user's current choices can land directly.
3. **Make reviews easy:** Keep each PR focused. For UI changes, describe what users see by default and after the change.

This slim build currently has no automated test directory. After a change, install it and confirm the sidebar shows quota, and that the footer shows quota when the debugging port is open.
