<div align="center">

<img src="./assets/mascot.png" alt="agy-whip-codex mascot" width="148" />

# agy-whip-codex-alter (Codex Overseer · Alter Edition)

**Let divergent Gemini brief rigorous Codex — and whip it through review loops.**  
An actively synced fork of [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex) (`v1.5.8`, MIT) enhanced for **Windows Codex Desktop auto-detection**, **headless standard MCP compatibility**, and **extended quota metadata**.

[简体中文](./README.md) · **English** · [Changelog](./CHANGELOG.md)

[![Upstream Release](https://img.shields.io/github/v/release/kingrichsound/agy-whip-codex?style=flat-square&color=1d4ed8&label=upstream)](https://github.com/kingrichsound/agy-whip-codex/releases/latest)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?style=flat-square)](https://nodejs.org/)
[![Protocol](https://img.shields.io/badge/Protocol-Official%20codex%20app--server-047857?style=flat-square)](https://openai.com/codex/)
[![License: MIT](https://img.shields.io/badge/License-MIT-047857?style=flat-square)](./LICENSE)

</div>

> [!IMPORTANT]
> **Alter Customizations Over Upstream (`v1.5.8`)**:
> 1. **Windows Codex Desktop Priority Detection**: Resolves `CODEX_BINARY_PATH` → `CODEX_CLI_PATH` in `~/.codex/config.toml` → `%LOCALAPPDATA%\OpenAI\Codex\bin\*\codex.exe` (newest `mtime` first, using sibling companion binaries as a tie-breaker rather than a hard gate) → `~/.codex/plugins/.plugin-appserver/codex.exe`, before falling back to upstream WindowsApps / npm lookup.
> 2. **Headless Hang Protection & Env-Driven MCP Suppression**: Passes `-c notify=[]` by default to prevent headless notification hook hangs, and reads `CODEX_OVERSEER_DISABLE_MCP_SERVERS` to selectively append `-c mcp_servers.<name>.enabled=false` only for servers configured in `~/.codex/config.toml` (none disabled by default).
> 3. **Headless Mode (`--headless`)**: Exposes only the core dispatch, status, trace, abort, worktree cleanup, and blackboard MCP tools without Antigravity sidebar UI resources or `app_*` tools, allowing standard MCP clients such as Cline to share the same `--data-dir`.
> 4. **Extended Non-PII Quota Metadata & Upstream Update Tracking**: Preserves non-PII `planType`, `credits.balance`, and reset credit counts in `rate-limits.json` and the sidebar tooltip, while tracking upstream `kingrichsound/agy-whip-codex` releases for update notices.
> 5. **Git for Windows 2.56 Worktree Cleanup Fix**: Cleans leftover verified internal junctions even when Git for Windows exits `0` after unregistering a worktree.

> [!WARNING]
> **Do not enable alongside upstream `agy-whip-codex`**: By default this fork deploys to `~/.gemini/config/plugins/agy-whip-codex` to share the same `${PLUGIN_DATA}` directory. Running both plugins simultaneously from different directories causes duplicate MCP tools and competing state access.

> [!NOTE]
> **Upstream Attribution**: Derived from [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex) under the MIT License (`Copyright (c) 2026 kingrichsound`). See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

---

## Preview

<table>
  <tr>
    <th width="50%">Light Mode · Job Monitor & Colored Git Diff</th>
    <th width="50%">Dark Mode · Multi-Turn Markdown Replies</th>
  </tr>
  <tr>
    <td align="center" valign="top">
      <img src="./assets/sidebar-preview-en.png" alt="Light Mode: remaining quota strip, parallel worktree jobs, workspace badges, and colored Git Diff" width="100%" />
    </td>
    <td align="center" valign="top">
      <img src="./assets/preview-dark-markdown-en.png" alt="Dark Mode: multi-turn Markdown replies and GPT-Speak dock" width="100%" />
    </td>
  </tr>
</table>

<div align="center">
  <p><strong>Conversation-Scoped Collaboration Board · Pinned Contracts & Multi-Agent Feed</strong></p>
  <img src="./assets/preview-board-en.png" alt="Collaboration Board: pinned Markdown contracts and async agent messages" width="480" />
</div>

---

## Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `CODEX_BINARY_PATH` | Unset | Explicit absolute path to the `codex` binary (highest priority). |
| `CODEX_HOME` | `~/.codex` | Override Codex home directory for reading `config.toml` and fallback discovery. |
| `CODEX_OVERSEER_DISABLE_MCP_SERVERS` | Unset (none) | Comma/semicolon/whitespace-separated MCP server names to disable via `-c mcp_servers.<name>.enabled=false` when present in `~/.codex/config.toml`. |
| `CODEX_OVERSEER_DISABLE_UPDATE_CHECK` | Unset | Set to `1` to disable the 6h-cached GitHub Releases update check. |

---

## Install & Sync From Source

**Prerequisites**: Google Antigravity · Node.js ≥ 20 · Signed-in official Codex CLI / Desktop · Git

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

`npm run sync:plugin` runs syntax checks, unit tests, and `npm run build:ui`, then mirrors only runtime plugin files into `~/.gemini/config/plugins/agy-whip-codex` (supporting `--target`, `--skip-tests`, `--skip-build`, `--install-deps`, `--prune-git`, and `--dry-run`).

### Headless Mode (Standard MCP Clients)

```json
{
  "command": "node",
  "args": [
    "<plugin-dir>/src/server.mjs",
    "--headless",
    "--data-dir",
    "<shared-data-dir>"
  ]
}
```

---

## Development Scripts

```bash
npm test              # Run unit tests
npm run build:ui      # Build and verify dist/monitor.html
npm run check:privacy # Scan tracked files for accidental secrets or local paths
npm run sync:plugin   # Verify, build, and sync runtime files to the plugin folder
```
