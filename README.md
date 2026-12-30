<div align="center">

<img src="./assets/mascot.png" alt="agy-whip-codex mascot" width="148" />

# agy-whip-codex-alter（Codex 监工 · Alter 定制增强版）

**让发散的 Gemini 给严谨的 Codex 写任务书、抽鞭子验收。**  
基于 [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex)（`v1.5.8`，MIT 协议）持续同步的定制增强版，重点增强 **Windows 本机 Codex Desktop 适配**、**无头标准 MCP 兼容**与**扩展额度元数据**。

**简体中文** · [English](./README.en.md) · [更新日志](./CHANGELOG.md)

[![Upstream Release](https://img.shields.io/github/v/release/kingrichsound/agy-whip-codex?style=flat-square&color=1d4ed8&label=upstream)](https://github.com/kingrichsound/agy-whip-codex/releases/latest)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?style=flat-square)](https://nodejs.org/)
[![Protocol](https://img.shields.io/badge/Protocol-Official%20codex%20app--server-047857?style=flat-square)](https://openai.com/codex/)
[![License: MIT](https://img.shields.io/badge/License-MIT-047857?style=flat-square)](./LICENSE)

</div>

> [!IMPORTANT]
> **相较上游原版（`v1.5.8`）的 Alter 定制内容**：
> 1. **Windows 本机 Codex Desktop 优先探测**：在 `src/codex-runtime.mjs` 按 `CODEX_BINARY_PATH` → `~/.codex/config.toml` 的 `CODEX_CLI_PATH` → `%LOCALAPPDATA%\OpenAI\Codex\bin\*\codex.exe`（按最新修改时间优先，同时间戳时含伴生组件目录加分）→ `~/.codex/plugins/.plugin-appserver/codex.exe` 依次探测，再回退原版 `Get-AppxPackage` / WindowsApps / npm 路径；不再把 `codex-code-mode-host.exe` 作为硬门槛。
> 2. **无头防挂起与按需屏蔽冲突 MCP**：拉起 `codex app-server --stdio` 时默认附加 `-c notify=[]` 防止无头通知钩子卡死；若配置环境变量 `CODEX_OVERSEER_DISABLE_MCP_SERVERS`，仅对 `~/.codex/config.toml` 中实际存在的 `[mcp_servers.*]` 节动态追加 `enabled=false`（默认不写死任何服务名）。
> 3. **标准 MCP 无头模式（`--headless`）**：传入 `--headless` 时仅暴露核心派活、状态、追踪、急停、Worktree 清理与黑板工具，不注册 Antigravity 侧边栏 UI 资源与 `app_*` 隐藏工具，方便 Cline 等标准 MCP 客户端共享同一 `--data-dir`。
> 4. **扩展非 PII 额度元数据与上游追踪**：在 `src/rate-limits.mjs` 保留非 PII 的 `planType`、`credits.balance` 与免费重置券计数（供侧栏悬停提示及外部工具复用）；更新提示默认跟踪上游 `kingrichsound/agy-whip-codex` 新发版。
> 5. **Git for Windows 2.56 清理兼容修复**：修复新版 Git for Windows 在移除含内部 Junction 的 Worktree 时退出码为 `0` 但残留悬空 Junction 导致误报 `GIT_FAILED` 的问题。

> [!WARNING]
> **请勿与上游原版 `agy-whip-codex` 同时启用**：本插件默认部署在 `~/.gemini/config/plugins/agy-whip-codex` 目录以兼容原有 `${PLUGIN_DATA}` 数据目录；若同时将原版与 Alter 版放入不同插件目录并同时开启，会产生重复的 MCP 工具并造成共享数据竞争。

> [!NOTE]
> **上游原版声明与协议**：本项目基于 [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex) 按 MIT 协议衍生并持续跟进上游更新，完整保留原 [LICENSE](./LICENSE)（`Copyright (c) 2026 kingrichsound`）与 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

- **纯官方协议直连**：仅调用本机官方 `codex app-server --stdio`，**不抓包、不碰 Cookie/OAuth、无第三方反代**；任务与黑板仅存本机 `${PLUGIN_DATA}`。
- **零日常打扰**：不挂常驻 `AGENTS.md` 或 `hooks.json`，不提 Codex 时完全隐身；唯一可选外网请求为 6h 缓存的 GitHub 版本检查（设 `CODEX_OVERSEER_DISABLE_UPDATE_CHECK=1` 可关）。

---

## 界面预览

<table>
  <tr>
    <th width="50%">浅色模式 · 任务监控与彩色 Git Diff</th>
    <th width="50%">深色模式 · 多轮 Markdown 验收回复</th>
  </tr>
  <tr>
    <td align="center" valign="top">
      <img src="./assets/sidebar-preview.png" alt="浅色模式：剩余额度条、并行任务、工作区指示器与彩色 Git Diff" width="100%" />
    </td>
    <td align="center" valign="top">
      <img src="./assets/preview-dark-markdown.png" alt="深色模式：多轮 Markdown 验收回复与龙语开关" width="100%" />
    </td>
  </tr>
</table>

<div align="center">
  <p><strong>会话级「协作黑板」· 置顶契约与多 Agent 异步留言</strong></p>
  <img src="./assets/preview-board.png" alt="协作黑板：置顶契约与多 Agent 异步留言" width="480" />
</div>

---

## 核心特性（继承自上游 `v1.5.8`）

- **抗热重载独立 Runner**：每轮任务由 Double-Fork 独立进程执行，触发宿主重载不误杀在途任务，平时 0 常驻守护进程。
- **原子持久化与损坏诊断**：关键状态文件采用 `fsync` 原子写入与严格 UTF-8 / Schema 校验，坏盘或异常中断时不覆盖原数据并给出明确提示。
- **剩余额度 & 静默更新**：顶栏微条原生读取 5h / 周剩余额度（API Key 自动静默降级），支持退避重试与 12s 超时；Alter 悬停提示额外展示方案、Credits 余额与免费重置券。
- **速度档位动态适配**：按所选模型自动拉取可用 `service_tier`（跟随配置 / `standard`/`default` / `fast` / `ultrafast`），侧边栏可设默认值，单次派活与抽鞭子也可临时覆写。
- **工作区指示器 & 彩色 Diff**：并排展示沙箱权限与工作区/Worktree 状态，支持详情一键复制路径与 Diff 文件胶囊直开 Antigravity。
- **多轮 Markdown & 一键抽鞭子**：共享 `原文 / MD` 切换（`marked` + `DOMPurify`），保留最近 20 轮回复与派活指令，可顺着原线程打回返工。
- **并行 Worktree & 协作黑板**：支持多角色 detached Git worktree 并行施工、会话隔离黑板置顶契约与 `fs.watch` 事件唤醒；可在侧边栏任务详情中安全清理独立 Worktree（有未提交改动或原仓库已丢失时触发二次确认）。
- **单向「龙语」彩蛋（L0–L3）**：底部可选开关，默认 `L0` 关闭；开启后仅作用于发给 Codex 的指令与黑板，不污染聊天与代码。

---

## 环境变量一览

| 环境变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `CODEX_BINARY_PATH` | 未设置 | 手动指定 `codex` 可执行文件绝对路径，最高优先级覆盖自动探测。 |
| `CODEX_HOME` | `~/.codex` | 指定 Codex 配置目录（用于读取 `config.toml` 及回退查找 `.plugin-appserver/codex.exe`）。 |
| `CODEX_OVERSEER_DISABLE_MCP_SERVERS` | 未设置（不屏蔽） | 在无头 `codex app-server` 启动时需按需禁用的 MCP 服务名列表（支持逗号、分号或空格分隔，如 `node_repl,windows_mcp`），仅对 `~/.codex/config.toml` 中实际存在的 `[mcp_servers.*]` 节追加 `enabled=false`。 |
| `CODEX_OVERSEER_DISABLE_UPDATE_CHECK` | 未设置 | 设为 `1` 时关闭后台 GitHub Releases 版本检查（完全离线无外网请求）。 |

---

## 源码安装与单源同步

**前置要求**：Google Antigravity · Node.js ≥ 20 · 已登录的官方 Codex CLI / Desktop · Git

推荐将本仓库克隆到独立的本地开发目录，再用内置同步脚本将运行时文件部署到 Antigravity 插件目录，避免两头修改导致分叉：

```powershell
# Windows (PowerShell)
git clone https://github.com/sxczzl2008/agy-whip-codex-alter.git agy-whip-codex-alter
Set-Location agy-whip-codex-alter
npm.cmd ci --no-audit --no-fund
npm.cmd run sync:plugin
```

```bash
# macOS / Linux
git clone https://github.com/sxczzl2008/agy-whip-codex-alter.git agy-whip-codex-alter
cd agy-whip-codex-alter
npm ci --no-audit --no-fund
npm run sync:plugin
```

`npm run sync:plugin` 默认会先执行语法检查、单元测试与 `npm run build:ui`，再仅同步运行时白名单文件至 `~/.gemini/config/plugins/agy-whip-codex`（仅在缺失 `node_modules` 或 `package-lock.json` 变更时安装运行时依赖，避免锁住运行中的 MCP 进程）。常用参数：

- `--target <dir>`：自定义目标插件目录；
- `--skip-tests` / `--skip-build`：跳过测试或 UI 构建；
- `--install-deps`：强制在目标目录重装纯运行时依赖；
- `--prune-git`：从旧版直接 `git clone` 进插件目录的方式迁移时，移除目标目录遗留的 `.git`；
- `--dry-run`：仅预览同步计划，不落盘写入。

部署完成后，在 Antigravity 的 **Customizations / Plugins** 中开启 **Codex 监工 (Alter)**（若已有旧版运行，关闭再重新开启一次即可重载）或在右侧辅助栏点击 **`+` → Codex 监工 (Alter)** 使用。

### 无头模式（Cline 等标准 MCP 客户端）

若需在 Cline 等不支持 Antigravity MCP App 侧边栏的标准 MCP 宿主中复用同一份任务与黑板数据，可在对应客户端的 MCP 配置中追加 `--headless`：

```json
{
  "command": "node",
  "args": [
    "<插件目录>/src/server.mjs",
    "--headless",
    "--data-dir",
    "<共享数据目录，如 ~/.gemini/antigravity/plugin_data/agy-whip-codex>"
  ]
}
```

---

## 常用口令

平时正常聊天零打扰，需要 Codex 时直接自然语言点名（或 `/codex-overseer`）：

- 「让 codex 实现 xxx，完成后你审一下 git diff 并跑测试验收」
- 「让 codex 只读 review 一下刚才的改动，找潜在 bug 和并发边界」
- 「用 `xhigh` 强度（或 `ultrafast` 档位）让 codex 排查这个问题」
- 「开 worktree 并行派两个 codex 做前后端，先在黑板置顶接口契约」

> **小提示**：手动点 `+` 重开侧边栏时 Antigravity 不会自动透传会话 ID，通过顶部会话下拉框点选或派发一次任务即可自动绑定。

---

## 开发与校验命令

```bash
npm test              # 运行全部单元测试
npm run build:ui      # 编译并校验侧边栏 dist/monitor.html
npm run check:privacy # 扫描受追踪文件的敏感凭据与本机路径残留
npm run sync:plugin   # 校验、构建并同步到本机 Antigravity 插件目录
```

---

## 开源协议与署名

- 上游原项目：[kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex)（`Copyright (c) 2026 kingrichsound`，MIT License）
- 本定制版沿用 [MIT License](./LICENSE)，详见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) 与 [CHANGELOG.md](./CHANGELOG.md)。
