## Context

- 动机与变更范围见 `proposal.md`（Why / What Changes）。
- 上游 2026-09 squash 重写 `master` 历史后，`origin/main` 与 `cloud/master` 无天然共同祖先；PR #7（`sync-upstream-v192`）已实证 `git replace --graft` 在本机易受 `commit-graph` 干扰报 `unrelated histories`。
- `origin/master` 当前指向 `4807b92`（在 `v1.9.1` `fb84807` 之上包含本仓库提交 `ci(release): 把发布构建触发从 master 改为 main (#2)`），与上游 `cloud/master`（`c7ea485`）已分叉，物理上不可快进；且上游 `c7ea485` 内的 `release.yml` 仍监听 `master` push 且无 `CheckVersion` 门闩，强推覆盖 `origin/master` 会直接触发误发版。
- `AGENTS.md` 第 24 行（分支模型段）与 `docs/update-channel-analysis.md` 第四节仍保留 PR #4 时期的「快进推 `origin/master` + `git replace --graft` 合并」表述，与现行安全实践冲突；按 `AGENTS.md` 事实源纪律需在本次同步中一并修正。
- 上游 `v1.9.2..v1.9.4` 实质改动仅涉及 9 个文件，与本仓库 iOS 自有代码（`ios/`、`rust/`、`src/core/download/`、`src/core/library/`、`*.ios.*`）零交集。
- 本机主工作区当前检出在 `dev-ios`（`850f905`）且含未提交文件，本机 `main` 指针停在 `v1.9.1.2`（`6624ab5`），落后远端 `origin/main`（`f05c4ea`，`v1.9.2.1`）4 个提交。
- `release.yml` 仅由 `main` 分支 push 触发，通过 `CheckVersion` 检查 `v{version}` tag 是否已存在决定是否出包，且与 `ios-verify.yml` 并行独立运行、无前置阻塞关系。

## Goals / Non-Goals

**Goals:**

- 在不触碰本机主工作区未提交内容的前提下，以 `origin/main`（`f05c4ea`）为基线合入上游 `v1.9.2..v1.9.4` 全部实质代码与依赖变更。
- 完整履行 `AGENTS.md` Skills 门禁（产出 `bridge-plan.md`、`spec-compliance-report.md`、`verification-before-completion.md` 并执行 `openspec-verify-change`），经同步 PR 跑绿 `ios-verify.yml` 5 个 job 后 Squash 合入 `main`，再独立推送 `v1.9.4.1` 发布提交（5 个签名 APK + 1 个未签名 IPA）并完成 OpenSpec 归档。
- 将 `docs/upstream-sync-workflow.md` 入库 `main`（同时保留 `dev-ios` 副本），并修正 `AGENTS.md` 与 `docs/update-channel-analysis.md` 中过期的上游合并指引。

**Non-Goals:**

- 不动 `origin/master` 分支，也不向 `origin` 推送上游 `v1.9.3`、`v1.9.4` 三段 tag（与 PR #7 一致，防止覆盖 `4807b92` 触发上游版 `release.yml`）。
- 不纳入上游 `dev` 分支尚未正式发布的 `1.9.5-beta.0` 提交（如 `ee705e8`）。
- 不改动发布工作流（`release.yml`）、验证工作流（`ios-verify.yml`）、客户端单源更新检查逻辑，也不在本变更中处理 `origin/main` 上遗留未归档的 `sync-upstream-v192`（保持 Surgical Changes）。
- 不在本变更内清理存量 `tsc --noEmit` 的 21 个既有类型错误，仅守住零新增基线。

## Decisions

1. **在 `.worktrees/` 独立工作树内基于 `origin/main` 施工，提案目录 `mv` 迁入、流程文档 `cp` 双留**
   - 做法：执行 `git fetch origin main` 与 `git fetch --no-tags cloud master`（仅拉取上游提交对象至本地 `remotes/cloud/master`），基于 `origin/main` 创建 `.worktrees/sync-upstream-v194` 工作树（分支 `codex/sync-upstream-v194`）。将主工作区下的 `openspec/changes/sync-upstream-v194/` 用 `mv` 移入工作树（防止 `dev-ios` 永久残留未归档副本）；将 `docs/upstream-sync-workflow.md` 用 `cp` 拷入工作树 `docs/`（既留痕 `dev-ios`，又随 PR 入 `main`）。因 `.codegraph/codegraph.db` 被 `.gitignore` 忽略，新建工作树内先执行 `codegraph index .` 初始化索引，再按 `openspec-superpowers-bridge` 产出 `evidence/bridge-plan.md`。
   - 备选方案：在主工作区 `git stash` 切 `main`，或用 `cp` 复制提案目录。放弃原因：原地切分支有误动未提交文件风险；`cp` 提案目录会在 `dev-ios` 留下悬空 change，干扰后续 `openspec validate --all`。

2. **强制 `git cherry-pick -n`、剥离 `publish/` 改动，并提取上游精确 `package-lock.json` hunk**
   - 做法：按拓扑顺序对 `e9ae914`、`a9e769f`、`514be98`、`dfa893e`、`5e34976`、`d0e74cf` 统一执行 **`git cherry-pick -n <sha>`**（只暂存不自动建提交），凡带入 `publish/changeLog.md` 改动的一律 `git checkout HEAD -- publish/changeLog.md` 丢弃，保持同步 PR 对 `publish/` 目录零修改。跳过纯版本提交 `223a2ee`、`c327852`、`c7ea485` 及在 `origin/main` 已无差异的 `1847bd0`。对 `94a9dd3`（`发布 v1.9.3`），直接提取其 `package.json`（1 行）与 `package-lock.json`（3 行 `resolved` / `integrity`）的 `react-native-track-player#755501d` 精确变更（同 PR #7 `568b312` 做法，不在本机 Node v26 / npm 12 下跑全量 `npm install`），再用 `npm ci` 验证锁文件一致性。
   - 提交规范：全部提交在执行 `git commit` 前先过 `caveman-commit`（禁止不加 `-n` 自动提交后再 `git commit --amend` 补救）；主题行目标显示宽度 ≤50（硬上限 72），复用既有 scope（`config`、`deps`、`openspec` 等，不新造 `wy` / `kg`），若加 `（同步上游 <sha>）` 超出目标宽度则将上游 SHA 放入正文；配置版本迁移提交（`e9ae914`、`d0e74cf`）与发版提交按 `caveman-commit` 规则必须附正文。
   - 备选方案：不带 `-n` 直接 cherry-pick 或跑 `npm install` 重建 lock。放弃原因：无冲突提交（`514be98`、`5e34976`）会自动采用上游非祈使句原信息建 commit，迫使 `--amend` 违规；Node v26 下跑 `npm install` 会引起传递依赖无关漂移。

3. **先走 PR 跑绿 `ios-verify` Squash 合入，再在工作树游离 `origin/main` 基线上用 `HEAD:main` 推送发版与归档**
   - 做法：
     - 阶段一（同步 PR）：完成代码、依赖、文档口径修正（`AGENTS.md`、`docs/update-channel-analysis.md`、`docs/upstream-sync-workflow.md`）及 `evidence/spec-compliance-report.md`、`evidence/verification-before-completion.md` 后，将 `codex/sync-upstream-v194`（`package.json` 保持 `version: "1.9.2.1"`）提 PR 至 `main`，按 `.github/pull_request_template.md` 填写。待 PR 上 `ios-verify.yml` 5 个 job 全绿后，Squash Merge 进 `main`（标题 `chore: 同步上游 v1.9.4 实质提交`），`release.yml` 因 `v1.9.2.1` tag 已存在自动跳过。
     - 阶段二（独立发版）：因 Squash Merge 后原分支 `codex/sync-upstream-v194` 与 `origin/main` 已分叉且本机 `main` 引用滞后，在工作树内执行 `git fetch origin main && git checkout --detach origin/main`，在其上构建 `chore(release): 发布 v1.9.4.1`（含 5 处版本/日志元数据与 `tasks.md` 勾选），通过 `git push origin HEAD:main` 推送触发 `release.yml`。
     - 阶段三（归档收口）：Release 成功后，在工作树再次 `git fetch origin main && git checkout --detach origin/main`，刷新两份 `evidence/` 报告，运行 `openspec-verify-change` 确认无 CRITICAL 项后执行 `openspec-archive-change` 归档，通过 `git push origin HEAD:main` 推送（`v1.9.4.1` tag 已存在，不重触发发版），最后 `git fetch origin main:main` 对齐本地 `main` 指针，切回仓库根目录移除工作树并删除本地临时分支 `codex/sync-upstream-v194`。
   - 备选方案：Squash 后继续在 `codex/sync-upstream-v194` 分支上合并 `origin/main` 发版，或直接 `git push origin main`。放弃原因：前者会把已压缩的散碎提交重新带回历史，后者因本机 `main` 停在 `v1.9.1.2` 会报 non-fast-forward 错误。

4. **版本号取 `1.9.4.1`、`versionCode` 取 `82`，手工对齐 Xcode 双版本字段与发布日志版式**
   - 做法：`package.json` 的 `version` 设为 `1.9.4.1`；`versionCode` 当前 `origin/main` 为 `81`、上游 `v1.9.4` 亦为 `81`，按 `max(81, 81) + 1` 递增为 `82`。手工修改 `ios/LxMusicMobile.xcodeproj/project.pbxproj` 的 Debug 与 Release 两处配置：`MARKETING_VERSION = 1.9.4;`、`CURRENT_PROJECT_VERSION = 82;`。`publish/changeLog.md` 与 `CHANGELOG.md` 沿用 `68ae612`（`v1.9.2.1`）版式，保留未签名 IPA 重签说明与 Android 签名差异提示。

5. **修补上游 `a9e769f` 升级 `lrc-file-parser@2.5.0` 遗留的构造参数漏改**
   - 做法：上游 `lrc-file-parser@2.5.0`（提交 `5b9ae3c`）将构造参数 `offset` 重命名为 `globalOffset`（默认值改为 `0`，内部 `this.offset` 改存歌词 `[offset:...]` 标签），但上游 `lx-music-mobile` 在 `a9e769f` 升级依赖时未同步修改 `src/plugins/lyric.ts:27` 的 `offset: 100`，因上游无 `tsc --noEmit` 门禁而带病发版，导致本仓 `tsc` 新增 1 处 `TS2353` 报错且运行时 100ms 歌词提前量静默失效。经用户确认采用选项 A，在同步分支单独提交修复，将 `src/plugins/lyric.ts:27` 的 `offset: 100` 改为 `globalOffset: 100`。
   - 备选方案：原样保留 `offset: 100` 并将 `tsc` 登记红项基线升为 22（选项 B）。放弃原因：保留死参数会使双端丢失原有 100ms 歌词提前量设计意图，且劣化类型检查基线。

## Verification Strategy

- **本地必跑六项（同步 PR 前与发版提交前）**：`npm ci`（npm 12+ 需传 `--allow-git=root`）、`npm test`、`npm run lint`（退出码 0）、`cd rust/lxcore && cargo test --locked`（宿主黄金基准与零新增编译告警校验）、`npx tsc --noEmit`（错误总数等于基线 21 errors，零新增）、`openspec validate --all --strict`。
- **CI 门禁**：同步 PR 必须通过 `ios-verify.yml` 全部 5 个 job（`js-verify`、`rust-ios-target`、`ios-build`、`ios-simulator-smoke` 35 项自测、`android-regression` release 打包与 preload 入包校验）。
- **Android 原生改动验证边界**：本次触及 `android/.../lyric/LyricPlayer.java`（`initLines()` 内部时间字符串补零，+4/-1 行）与 `react-native-track-player` fork commit（`MusicManager.java` 音频卸载禁用参数），两处均不涉及 `@ReactMethod` 桥接签名变更，iOS 原生层零改动。Java 编译与打包由 `ios-verify.yml` 的 `android-regression`（`assembleRelease`）覆盖；由于 CI 无 Android 模拟器运行时测试，若本地未在 Android 真机实测桌面歌词与 ExoPlayer 音频卸载开关，须在 PR 描述及 `evidence/verification-before-completion.md` 中如实登记为剩余风险，不得无依据勾选实机已验证。

## Risks / Trade-offs

- `[Risk] 跳过 94a9dd3 发布提交时漏掉 track-player fork commit 升级或跑 npm install 污染 lock` → 任务 `2.6` 显式从 `94a9dd3` 提取精确 1+3 行 `package.json` / `package-lock.json` diff，并用 `npm ci` 验证。
- `[Risk] 无冲突提交直接 cherry-pick 触发自动建 commit，导致事后 --amend 违反提交纪律` → 任务 `2.1` ~ `2.5` 强制要求 `git cherry-pick -n`。
- `[Risk] main 分支 push 不触发 build-test.yml（eslint）且无 tsc CI 门禁` → 同步 PR 与发版提交前均在工作树本地实跑 `npm run lint` 与 `npx tsc --noEmit` 对照基线。
- `[Risk] Squash Merge 后工作树原分支分叉且本地 main 指针滞后` → 阶段二与阶段三统一采用 `git fetch origin main && git checkout --detach origin/main` + `git push origin HEAD:main`。
- `[Risk] GitHub Actions Android job 偶发 runner 侧 Gradle daemon 内存崩溃` → 若 `release.yml` 因 runner 内存报错失败而非代码编译错误，按 `v1.9.2.1` 处置惯例重跑失败 job，并在 `tasks.md` 留痕。

## Migration Plan

- **客户端设置迁移**：随 `e9ae914` 与 `d0e74cf` 自动完成。存量 `version` 为 `'2.0'` 或 `'2.1'` 的客户端升级到 `v1.9.4.1` 首次启动时，`initSetting` 执行 `migrateSetting` 将 `player.isEnableAudioOffload` 置为 `false`，随后 `updateSetting` 将配置 `version` 写为 `'2.2'` 落盘；后续启动不再重复覆盖用户手动修改的开关值。
- **回滚策略**：同步阶段走 PR 先验后合，若 `ios-verify.yml` 失败不合入 `main`；若 `v1.9.4.1` 发布后发现回归缺陷，保留已公开 tag，修复后按后缀递增发布 `1.9.4.2`。
