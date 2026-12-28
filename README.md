<p align="center">
  <img src="agy-capsule/logo.svg" width="76" alt="" />
</p>

<h1 align="center">agy-capsule</h1>

<p align="center">
  <b>给 Antigravity 桌面 App 的输入框加一行额度栏。</b><br />不用离开对话，就能看到 Gemini 与 Claude / GPT 的剩余额度和重置时间。
</p>

<p align="center">
  <b>中文</b> · <a href="./README.en.md">English</a> · <a href="#安装">安装</a> · <a href="#相对原版">相对原版</a> · <a href="#额度">功能介绍</a>
</p>

本仓库是 [Lumidarin/agy-capsule](https://github.com/Lumidarin/agy-capsule) 的精简分支。`main` 保留原版完整代码；当前精简版在 `develop` 分支，基于原版 2.0.2 一带的桌面插件，只保留额度、重置倒计时和 Gemini 重置动态。

面向 **Antigravity 桌面 App**。不支持独立 IDE、VS Code 侧栏扩展和 SSH 远程窗口。

## 相对原版

对照对象是本仓库 `main` 上的原版插件。下面按删除、保留、变更、新增说明。

### 删除

- 上下文占用、缓存命中率、缓存过期提醒、上下文过载提醒。
- 生成速度、速度动效、最近请求、本轮统计、全对话均值、压缩轮数、全对话累计。
- 请求失败提醒、首字等待提醒。
- 增强模型菜单、思考强度滑条、模型列表定制。
- 用量统计、套餐额度历史、配额 JSON 导出。
- 启动面板、输入框桌宠、Windows 桌面桌宠。
- 底栏 Git 分支、对话时间轴、气泡颜色、侧边聊天胶囊。
- 一键检查更新和更新胶囊。
- IDE 扩展、SSH 远程转发、对话数据库读取和历史扫描。
- 原版测试、宣传图和演示素材。

### 保留

- 各额度池的 5 小时与每周剩余额度、重置时间。
- Vertex AI 按量计费账号在没有套餐额度时隐藏额度显示。
- 隐藏宿主未返回的额度窗口；实测剩余 0% 仍显示。
- Gemini 重置动态，可打开原帖。
- 底栏胶囊依赖本机调试端口；侧栏可提示并修复快捷方式。
- 设置语言与显示语言分开，支持 English、简体中文、繁體中文。
- 安装、更新、卸载脚本，以及设置文件在更新和卸载后保留。

### 变更

- 底栏改为额度专用：左侧固定 Gemini，右侧只在选中 Claude / GPT 时附加对应额度。
- 侧栏只保留「额度」和「设置」两页。
- 默认显示语言改为简体中文；额度图形默认进度条；重置时间默认 24 小时时刻。
- 默认高亮当前模型对应的额度池。
- Gemini 与 Claude / GPT 的底栏样式可分别设置。
- 不再读取本机对话数据库，也不再扫描历史用量。

### 新增

- 底栏和侧栏增加可见的刷新按钮；开启 Gemini 重置动态后，刷新时一并更新公告。
- 底栏可开关重置倒计时。
- 单日周额度消耗达到设定比例时，将周额度标红。
- 可自定义严重、警告、正常三段额度颜色，以及红 / 黄预警阈值。
- 可设置 Gemini 重置动态的自动刷新间隔；填 0 表示只在手动刷新时更新。

## 额度

底栏默认显示：

- **Gemini**：5 小时与每周剩余进度和百分比，以及重置倒计时。选中细分 Gemini 模型时优先显示对应额度池，否则显示主 Gemini 池。
- **Claude / GPT**：仅在当前选中 Claude 或 GPT 模型时显示在右侧。切回其他模型后隐藏。窗口变窄时优先收起这一组，始终保留 Gemini 和刷新按钮。
- **刷新**：立即重新读取账号额度。若已开启 Gemini 重置动态，同时更新公告。

悬停或点击底栏可打开详情，查看全部额度池、精确重置时间和当日周额度消耗。

**Vertex AI（Google Cloud 按量计费）**：宿主未返回套餐额度，且确认账号使用 Cloud 按量计费时，隐藏额度显示。

## 设置

在对话顶部 **… → Extensions → agy-capsule** 打开侧栏。顶部可切换「额度」和「设置」。

额度相关默认值：

| 项目 | 默认 |
|---|---|
| 底栏显示额度 | 开启 |
| 侧栏显示额度 | 开启 |
| Gemini 底栏样式 | 进度条内嵌百分比 |
| Claude / GPT 底栏样式 | 仅百分比 |
| 底栏显示重置倒计时 | 开启 |
| 选中 Claude / GPT 时底栏附加显示 | 开启 |
| 隐藏不存在的窗口 | 开启 |
| 高亮当前匹配池 | 开启 |
| 重置时间格式 | 24 小时时刻 |
| 红色预警 | 剩余 ≤ 20% |
| 黄色预警 | 剩余 < 60% |
| 单日周额度消耗标红 | 当天累计消耗周额度达到 20%；填 0 关闭 |
| 详情图形 | 进度条 |
| Gemini 重置动态 | 关闭 |
| 重置动态刷新间隔 | 15 分钟；填 0 表示仅手动刷新 |

外观仍可改字体、底栏字号和字重、面板间距、渐显动画、阴影和透明度。语言设置只影响本插件界面，不会翻译 Antigravity 本身。

设置保存在 <code>~/.gemini/config/agy-capsule/settings.json</code>（Windows 为 <code>%USERPROFILE%\.gemini\config\agy-capsule\settings.json</code>）。更新和卸载插件都不会覆盖这份文件。

当日周额度消耗记录在同一目录下的 `daily_weekly_usage.json`，按本机日期累计，跨日清零。

## 性能

- 不再读取对话数据库，也不再做历史用量扫描。
- 额度按窗口是否在用调度：大约每 60 秒刷新一次，失败后逐步延长间隔；遇到限流会暂停自动刷新，仍可手动刷新。
- 侧栏打开时大约每 5 秒向插件读取一次当前额度结果；底栏倒计时在页面内每 15 秒更新一次。

## 安装

精简版在 `develop` 分支。`main` 仍是原版完整插件，不要用 `main` 安装本说明中的版本。

### Windows

请按 [Windows 安装指南](./docs/windows-install.md#中文) 安装。想让 AI 代装时，把这句话发给 Antigravity：

```text
请按 https://github.com/hippoibj/agy-capsule/blob/develop/docs/windows-install.md 帮我安装 agy-capsule。
```

### macOS

请按 [macOS 安装指南](./docs/macos-install.md#中文) 安装。不熟悉终端时，把这句话发给 Antigravity：

```text
请按 https://github.com/hippoibj/agy-capsule/blob/develop/docs/macos-install.md 帮我安装 agy-capsule。
```

### Linux

请按 [Linux 安装指南](./docs/linux-install.md#中文) 安装。想让 AI 代装时，把这句话发给 Antigravity：

```text
请按 https://github.com/hippoibj/agy-capsule/blob/develop/docs/linux-install.md 帮我安装 agy-capsule。
```

### 常见问题

> **客户端更新后底栏额度消失，需要重新安装插件吗？**
> **不需要。** 只有重启时没带 `--remote-debugging-port=0`，底栏才会因为调试端口没开而消失。完全退出 Antigravity，再从带参数的快捷方式或启动图标重新打开即可。侧栏仍可查看额度。

## 贡献

欢迎提 Issue 和 PR，详见[贡献指南](./CONTRIBUTING.md#中文)。

## 来源与许可

本精简版基于 [Lumidarin/agy-capsule](https://github.com/Lumidarin/agy-capsule)，保留其 MIT 许可。原版功能、致谢和第三方素材说明以原仓库为准。本分支已去掉桌宠、启动面板、用量统计等模块，不再附带那些素材。

项目代码采用 [MIT](./LICENSE) 许可。
