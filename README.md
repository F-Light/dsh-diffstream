# dsh-diffstream

在 DSH web GUI 的对话流中直接展示代码改动：

- **工具卡片内嵌行级 diff**：每次 `edit` / `write` 工具执行完成后，diff 直接渲染在工具卡片内部（绿色 `+` 新增 / 红色 `−` 删除，带行号），并以**流式逐行动画**展开（1x / 2x / 立即 速度控制），让你清楚改动执行到了什么位置。
- **回合尾部改动汇总**：每个已完成的回合尾部追加「📋 本回合改动汇总」卡片——文件级列表（路径、新增/修改/删除标签、`+N −M` 统计、头部徽标），点击文件行展开行级 diff。
- **git 优先、参数回退**：汇总卡片优先使用真实 git diff（含上下文 hunk，通过 Host RPC 获取）；非 git 项目或 git 命令失败时静默回退为工具参数 diff，视觉一致。

## 安装

本插件以独立 npm 包形式提供，通过 profile 的 `cordis.patch.yml` 注入（无需修改 dsh 源码）。

1. 将包放入 profile 的 `node_modules`（或 `pnpm link` / 本地路径依赖）：

```bash
cd ~/.dsh/profiles/web
pnpm add @f-light/dsh-diffstream
```

2. 在 `~/.dsh/profiles/web/cordis.patch.yml` 追加插件行：

```yaml
- insert:
    - id: diffstream
      name: '@f-light/dsh-diffstream'
```

3. 重启 dsh（或热重载 profile），浏览器打开 GUI 即生效。

## 工作原理

```
浏览器端 (lib/client.js)
├─ tool.call.toolview (key: edit / write)   ← 接管官方卡片，内嵌行级 diff + 流式动画
└─ conversation.chat.turnTail (chain, priority -1)
   └─ 汇总卡片：参数 diff（快照提取）→ git hunk（Host RPC 成功时优先）
Host 端 (lib/index.js)
└─ harness.handle('diffstream/git-status')  ← shell 执行 git status/diff，解析结构化 hunks
```

- 无文件产出的回合自动让位官方 `ProducedFiles`（chain 回退），互不干扰。
- 动画按 `callId` 去重，历史回合（刷新后）直接完整显示。
- 大文件（>200 行）自动截断，可点击展开。

## 开发

```bash
# 本地动态原型（当前会话）
# 通过 DSH 的 Cordis 动态插件工具定义并运行

# 固化后 bundle 结构（本仓库）
# lib/index.js  Host 半（git RPC）
# lib/client.js 浏览器半（window.__ModuleLoader__.load 格式）
```

## License

Apache-2.0
