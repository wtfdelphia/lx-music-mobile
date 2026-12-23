# Verification Before Completion: `sync-upstream-v194`（阶段一：同步 PR）

## 1. Verification（本会话真实运行结果）

执行环境：`.worktrees/sync-upstream-v194`（分支 `codex/sync-upstream-v194`，基线 `origin/main` `f05c4ea`）。

| 验证项 | 实际运行命令 | 结果 | 结论摘要 |
|---|---|---|---|
| 依赖树干净安装 | `npm ci --allow-git=root` | PASS（退出码 0） | 966 packages 安装完成，`postinstall` `patch-package` 应用 `react-native-track-player@2.1.2` 成功（本机 npm 12.0.2 默认 `allow-git=none`，加 `--allow-git=root` 放行根级 Git 依赖） |
| 单元测试 | `npm test` | PASS（退出码 0） | `vitest run`：13 test files passed, 111 tests passed（耗时 1.46s） |
| 代码风格 | `npm run lint` | PASS（退出码 0） | `eslint . --ext .js,.jsx,.ts,.tsx` 零错误 |
| Rust 黄金基准与编译告警 | `cd rust/lxcore && cargo test --locked && cargo check --release --all-targets` | PASS（退出码 0） | 5 项单测 + 6 项黄金基准（`golden_vectors`）全过；`cargo check --release --all-targets` 编译告警数 **0**（改动前后均为 0，零新增告警） |
| TypeScript 类型检查 | `npx tsc --noEmit` | PASS（基线对齐） | 退出码 2，共 **21 errors**（15 个在 `src/utils/ciSelfTest.ts`，6 个在既有业务文件），与 `AGENTS.md` 登记基线完全一致，零新增（修补 `lyric.ts:27` `globalOffset: 100` 后消除了上游 `a9e769f` 引入的 1 个 `TS2353`） |
| OpenSpec 严格校验 | `openspec validate --all --strict` | PASS（退出码 0） | `Totals: 14 passed, 0 failed (14 items)` |
| 发布目录与版本号门闩校验 | `git diff origin/main -- publish/` + `node -p "require('./package.json').version"` | PASS | `publish/` 目录 diff 为空，`package.json` `version` 为 `1.9.2.1` |
| 工作区与敏感文件检查 | 主工作区与工作树分别运行 `git status --short` | PASS | 主工作区既有未提交文件完好未动；工作树无凭据、证书、IPA 或 `.codegraph/codegraph.db` 进入暂存或提交 |
| iOS / Android CI 门禁与模拟器冒烟 | `SKIPPED`（本地阶段） | 待 CI 执行 | 本机为 Linux 环境无 Xcode/模拟器，由任务 `3.3` 同步 PR 触发 GitHub Actions `ios-verify.yml` 5 个 job 实跑验证 |
| Android 真机桌面歌词与音频卸载运行时 | `SKIPPED` | 登记剩余风险 | 本地无 Android 实机；Java 编译与 APK 打包由 CI `android-regression` 覆盖，运行时行为原样跟随上游正式版 `v1.9.4` |

## 2. Documentation Sync（文档同步判断）

| 文件 | 是否需要更新 | 结论与依据 |
|---|---|---|
| `docs/upstream-sync-workflow.md` | **是（已更新）** | 新增入库，沉淀上游版本对齐六大防坑规则与六步 SOP（含 npm 12 `--allow-git=root` 与上游依赖破坏性类型变更排查提示） |
| `AGENTS.md` | **是（已更新）** | 第 24 行分支模型段已将过期的 `git replace --graft` 与 `master` 镜像表述校准为独立 worktree + `git cherry-pick -n` 两阶段流程，指向 `docs/upstream-sync-workflow.md` |
| `docs/update-channel-analysis.md` | **是（已更新）** | 第四节顶部已补充历史方案被 `docs/upstream-sync-workflow.md` 替代的说明批注 |
| `CLAUDE.md` | 否 | 仅承载客户端专属差异，通用分支与合并规则统一引用 `AGENTS.md` |
| `README.md` | 否 | 启动、构建、测试命令及自测用例数未变，无新增用户可见功能模块 |
| `spec/`（`requirements.md` / `design.md` / `structure.md`） | 否 | 产品边界、模块分层、平台扩展文件清单与目录职责均无变化 |
| `openspec/specs/` | 否 | `.openspec.yaml` 设 `skip_specs: true`，无 capability 规范条款变更 |
| `docs/tooling-sources.md` | 否 | 仓库锁定工具链版本未变（本机全局 `openspec` / `codegraph` CLI 升级属无关环境观察项，按 Surgical Changes 不混入本变更） |

## 3. Residual Risk（剩余风险）

1. **待 CI `ios-verify.yml` 实跑**：同步 PR 创建后需等待 `js-verify`、`rust-ios-target`、`ios-build`、`ios-simulator-smoke`、`android-regression` 5 个 job 全绿方可 Squash Merge 入 `main`。
2. **Android 真机运行时未本地实测**：`LyricPlayer.java` 非毫秒一位数时间标签补零与 `react-native-track-player#755501d` 的 `AUDIO_OFFLOAD_MODE_DISABLED` 分支未在本地 Android 设备手动验证；改动范围极小（4 行字符串补零 + ExoPlayer 官方枚举显式赋值）且已在开源上游 `v1.9.3`/`v1.9.4` 发布运行。
3. **阶段二发版与阶段三归档尚未执行**：`v1.9.4.1` 版本元数据提交、`release.yml` 产物核验及 `openspec archive` 将在同步 PR 合入 `main` 后按任务 `4.1` ~ `4.5` 依次推进。

## 4. 阶段二 Verification（同步 PR 合入、发版与归档实际结果，2026-12-23）

执行环境：`.worktrees/sync-upstream-v194`，发版基线 `origin/main` `61e8aaf`（PR #8 Squash 合入），发版提交 `1f8fb8e`；归档基线 `origin/main` `1f8fb8e`（游离 HEAD）。

| 验证项 | 实际运行命令 / 核查方式 | 结果 | 结论摘要 |
|---|---|---|---|
| 同步 PR 合入与防误发版 | PR #8 Squash Merge 后核查 `main` 与 `release.yml` Build run `51089607211` | PASS | `main` 为 `61e8aaf`（`chore: 同步上游 v1.9.4 实质提交`）；`CheckVersion` success，Android / iOS / Release 三个 job 全部 skipped（`v1.9.2.1` tag 已存在），未误发版 |
| 发版前本地门禁复跑 | `npm test`、`npm run lint`、`openspec validate --all --strict` | PASS（退出码均为 0） | `npm test` 111 passed；`eslint` 零错误；OpenSpec 严格校验 14 passed |
| 发布 Build | GitHub Actions run `51094275850`（`release.yml`） | PASS（attempt 11，2026-12-23 13:38 CST） | `CheckVersion` 确认真发版；Android job 首轮 Gradle daemon 内存崩溃（任务 `4.4` 预登记偶发问题），重跑成功；iOS job 多次排队约 15 分钟无 macOS runner 被取消，重跑至 attempt 11 分到 runner 后构建成功，Release job 随之完成 |
| GitHub Release 与 tag | GitHub API 核查 Release `v1.9.4.1` 资产与正文 | PASS | Release 已发布（非 draft / 预发布）；资产 5 个签名 APK + 1 个未签名 IPA（11,016,020 字节）；全产物 MD5 在 Release 正文 `File MD5` 段（无单独 MD5 资产文件）；tag `v1.9.4.1` 指向发版提交 `1f8fb8e` |
| 发版轮 iOS Verify | GitHub Actions run `51094275982`（`ios-verify.yml`） | PASS（attempt 22，2026-12-23 15:09 CST） | JS / Android / Rust / iOS unsigned 构建 / 模拟器冒烟 5 个 job 全绿；macOS job 多次排队取消后经重跑分到 runner（unsigned 构建与模拟器冒烟均实跑完成） |
| AltGallery 自动跟版 | 线上单 App 源 `apps/LXMusicMobile/apps.json` 实测 | PASS | 源中洛雪音乐助手版本已自动更新为 `1.9.4.1` |
| 合入轮 iOS Verify | GitHub Actions run `51089606934`（head `61e8aaf`） | 未完（登记） | JS / Android / Rust / 模拟器冒烟已 success；`iOS unsigned 构建` job 截至归档时仍在 macOS runner 队列重跑中。属 runner 容量问题，不挡发版与归档，监控继续重跑至全绿 |
| 归档前 OpenSpec 校验 | `openspec status --change sync-upstream-v194`、`openspec validate sync-upstream-v194 --strict`、归档后 `openspec validate --all --strict` | PASS | 工件 3/3 complete（specs 因 `skip_specs: true` 跳过），无 CRITICAL 项；归档后全量严格校验通过（结果见归档提交说明） |
| Android 真机运行时 | `SKIPPED` | 登记剩余风险 | 与阶段一一致：本地无 Android 实机，桌面歌词补零与音频卸载分支靠 CI `android-regression` 编译打包覆盖与上游正式版 `v1.9.4` 行为兜底 |

## 5. 阶段二 Documentation Sync 与 Residual Risk

- 文档同步：阶段二仅版本元数据与更新日志变更（发版提交 `1f8fb8e` 已同步 `publish/changeLog.md`、`publish/version.json`、`CHANGELOG.md`）；`README.md`、`AGENTS.md`、`spec/`、`openspec/specs/` 经核对无需再改（`skip_specs: true`，无 capability 条款变更，归档不并入主规范）。
- 剩余风险：(1) 合入轮 Verify run `51089606934` 的 unsigned job 仍排队重跑，未完项如上登记；(2) Android 真机运行时未本地实测；(3) GitHub macOS runner 容量问题预计持续到 2027 年 1–2 月，后续 iOS 相关 CI 仍可能多次排队取消，对策为重跑失败 job；(4) 归档提交推送后须确认 `CheckVersion` 跳过发版，再对齐本地 `main` 并删除 worktree / 同步分支（任务 `4.5` 后半段，推送经用户确认后执行）。
