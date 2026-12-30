# 更新日志

本项目基于 [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex)（MIT）持续同步并维护 Alter 定制增强，按时间倒序记录历次上游合并与定制变更。

## v1.5.8-alter（开源通用化与 Windows 兼容增强）

- **开源解耦与动态化**：
  - 移除 `src/codex-runtime.mjs` 中写死的无头屏蔽 MCP 列表，改为通过环境变量 `CODEX_OVERSEER_DISABLE_MCP_SERVERS` 按需配置并与 `~/.codex/config.toml` 取交集。
  - 放宽 `isValidCodexDesktopBinary` 校验，改为通用非空常规文件判定，并将伴生组件降级为同时间戳候选排序加分项，兼容后续 Codex Desktop 目录结构调整。
  - 恢复通用开源版 `skills/codex-overseer/SKILL.md`，剥离个人插件路径与私人调度红线，补充 Alter 的 `--headless` 与扩展额度元数据说明。
- **工程化与运维脚本**：
  - 新增跨平台单源部署脚本 `scripts/sync-plugin.mjs`（`npm run sync:plugin`）与受追踪文件隐私脱敏守卫 `scripts/check-privacy.mjs`（`npm run check:privacy`）。
  - 补充 `tests/codex-runtime-alter.test.mjs` 单元测试，覆盖环境变量解析、二进制候选排序与同步脚本白名单行为。
  - 重写中文 `README.md`、同步英文 `README.en.md`、中文插件介绍及本更新日志。
- **Git for Windows 2.56 兼容修复**：
  - 修复 `src/worktree-cleanup.mjs`：新版 Git for Windows 移除含内部 Junction 的 Worktree 时可能注销注册信息并返回退出码 `0` 但残留悬空 Junction，现将已核验的内部 Junction 兜底清理放宽至任何残留场景，避免误报 `GIT_FAILED`。

## 同步上游 v1.5.8

- 合并上游 `kingrichsound/agy-whip-codex` `v1.5.7..v1.5.8`：
  - 引入 `src/atomic-file.mjs`：对关键状态文件执行 `fsync` 原子写入、严格 UTF-8 与 Schema 校验及无状态损坏诊断。
  - 引入 `src/server-polling.mjs`：`jobs.json` 不可变快照缓存、空闲轮询减负与额度刷新退避（默认 12s 超时）。
  - 引入 `src/worktree-cleanup.mjs` 与 `src/ui/diff-state.ts`：支持侧边栏安全清理独立 Worktree、未提交改动/孤儿工作树二次确认及实时 Diff 基线修正。
  - `service_tier` 支持 `standard` 作为 `default` 别名。

## 同步上游 v1.5.7

- 合并上游 `v1.5.6..v1.5.7`：Windows NTFS 文件 I/O 重试加固、Runner 心跳与 `jobs.json` 解耦、锁回收与瞬态 `ENOENT` 防护。
- 保留全部 Alter 定制（Windows Codex Desktop 探测、`--headless`、扩展额度元数据）。

## 同步上游 v1.5.6

- 合并上游 `v1.5.0..v1.5.6`：抗热重载独立 Runner、模型速度档位（Fast / Ultrafast）、5h/周剩余额度条、深色模式与彩色 Diff、选择性黑板清理与保活机制。
- 新增 `src/rate-limits.mjs` 与 `src/ui/app.ts` 的非 PII 扩展额度字段（`planType`、`credits.balance`、免费重置券计数），并在 `src/server.mjs` 默认跟踪上游 `kingrichsound/agy-whip-codex` 新发版。

## 初始分叉定制（基于上游 v1.4.2）

- 新增 Windows 本机 Codex Desktop 二进制优先探测与 `-c notify=[]` 无头防挂起启动参数。
- 新增 `--headless` 无头模式，支持 Cline 等标准 MCP 客户端共享同一 `--data-dir`。
- 以 `agy-whip-codex-alter`（`Codex 监工 (Alter)`）独立命名，完整保留上游 MIT `LICENSE`。
