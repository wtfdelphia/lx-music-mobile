# Spec Compliance Report: `sync-upstream-v194`（阶段一：同步 PR 合入前）

**总体状态**：`PASS`

## 1. 六维合规审查表

| 维度 | 状态 | 检查结论与证据 |
|---|---|---|
| Scope | PASS | 实际代码与文档改动严格对应 `proposal.md`、`design.md`、`tasks.md` 声明范围（上游 `v1.9.2..v1.9.4` 实质提交、`lyric.ts:27` `globalOffset: 100` 参数适配、`docs/upstream-sync-workflow.md` 入库及 `AGENTS.md`/`docs/update-channel-analysis.md` 过期合并指引校准）；`git diff origin/main -- publish/` 为空，未触碰 `origin/master`、上游 `1.9.5-beta.0` 或既有 `sync-upstream-v192` |
| Design | PASS | 遵循 `design.md` 全部 5 项决策：独立 `.worktrees/sync-upstream-v194` 隔离施工、全程 `git cherry-pick -n` + 剥离 `publish/changeLog.md`、精确提取 `94a9dd3` 的 1+3 行 `react-native-track-player` 锁文件变更、修补 `lrc-file-parser@2.5.0` `globalOffset` 构造参数漏改、保持 `package.json` 版本 `1.9.2.1` 防提前触发 `release.yml` |
| Scenarios | PASS | `.openspec.yaml` 声明 `skip_specs: true`（已通过 `openspec validate --all --strict` 校验），无 capability 契约变更；既有 `release-distribution` 与 `update-channel` 规范契约（`author.name: "wtfdelphia"`、单源 `publish/version.json`、`main` 触发发版）完整保持 |
| Project Rules | PASS | 遵守 `AGENTS.md` 全部纪律：主工作区（`dev-ios`）未提交文件零触碰；实现中发现 `lrc-file-parser@2.5.0` 偏差先更新工件再改代码；11 个分支提交及 PR 标题/正文均先过 `caveman-commit`（无 `--amend` 补救、无 AI 归属 trailer）；新增与改写文档已过 `humanizer-zh`；无任何凭据、证书、IPA 或 `.codegraph/codegraph.db` 入库 |
| Verification | PASS | 六项本地验证均已真实运行并记录输出摘要（见 `evidence/verification-before-completion.md`）；未在本地实跑的 Android 真机运行时测试已如实声明剩余风险 |
| README/AGENTS Sync | PASS | 已同步更新 `AGENTS.md`（第 24 行分支模型段）与 `docs/update-channel-analysis.md`（第四节过期批注）并新增 `docs/upstream-sync-workflow.md`；已核对 `README.md`、`spec/`、`openspec/specs/`、`docs/tooling-sources.md` 无需修改 |

## 2. 发现项与处置记录

1. **上游 `a9e769f` 升级 `lrc-file-parser@2.5.0` 漏改构造参数**：阶段一首次运行 `npx tsc --noEmit` 检出 `src/plugins/lyric.ts(27,7): error TS2353`（22 errors > 基线 21）。核查 `lyswhut/lrc-file-parser` 提交 `5b9ae3c` 确认 `2.5.0` 将 `offset` 重命名为 `globalOffset`；经用户确认选择选项 A，先更新 `proposal.md` / `design.md` / `tasks.md` / `bridge-plan.md` 后提交 `fee6f8e` 修复为 `globalOffset: 100`，复测 `tsc --noEmit` 恢复 21 errors 基线。
2. **本机 npm 12 `EALLOWGIT` 默认策略**：本机 npm 12.0.2 默认 `allow-git=none`，改用 `npm ci --allow-git=root` 后 966 包干净安装成功，并已将该提示写入 `docs/upstream-sync-workflow.md`。

## 3. 证据路径

- 变更范围对比：`git diff origin/main..codex/sync-upstream-v194`
- 前置影响面与停止条件：`openspec/changes/sync-upstream-v194/evidence/bridge-plan.md`
- 验证命令与文档同步明细：`openspec/changes/sync-upstream-v194/evidence/verification-before-completion.md`

## 4. 剩余风险

- 同步 PR 尚待 GitHub Actions `ios-verify.yml` 5 个门禁 job（含 `ios-build`、`ios-simulator-smoke` 35 项自测与 `android-regression` release 构建）跑绿后合入（任务 `3.3`）。
- 阶段二正式发版 `v1.9.4.1` 与归档收口（任务 `4.1` ~ `4.5`）留待同步 PR 合入 `main` 后执行。
- 本地无 Android 真机环境，`LyricPlayer.java` 桌面歌词一位数时间标签补零与 `react-native-track-player` `AUDIO_OFFLOAD_MODE_DISABLED` 参数在 Android 真机上的运行时表现未本地实测（编译打包由 CI `android-regression` 覆盖）。

## 5. 阶段二合规结论（同步 PR 合入、发版与归档，2026-12-23）

**总体状态**：`PASS`（含 1 项未完登记，不挡归档）

| 维度 | 状态 | 检查结论与证据 |
|---|---|---|
| Scope | PASS | 阶段二改动严格限于任务 `4.1` ~ `4.3` 声明范围：发版提交 `1f8fb8e`（`chore(release): 发布 v1.9.4.1`）仅改 6 个文件（`package.json` 版本 `1.9.4.1` / `versionCode 82`、iOS `MARKETING_VERSION 1.9.4` / `CURRENT_PROJECT_VERSION 82`、`publish/changeLog.md`、`publish/version.json`、`CHANGELOG.md`、`tasks.md` 勾选）；同步 PR #8 已 Squash 合入 `main`（`61e8aaf`，标题 `chore: 同步上游 v1.9.4 实质提交`），合入轮 `release.yml` 因 `v1.9.2.1` tag 已存在被 `CheckVersion` 跳过，未误发版 |
| Design | PASS | 两阶段发布链路按 `design.md` 执行：先合入同步提交（版本号不动），再单独发版提交升版触发 `release.yml`，最后归档收口；`skip_specs: true` 保持不变，无 capability 契约变更 |
| Scenarios | PASS | `release-distribution` 与 `update-channel` 规范契约保持：单源 `publish/version.json` 顶层更新为 `1.9.4.1`、原 `1.9.2.1` 压入 `history` 首项；AltGallery 源已自动跟版到 `1.9.4.1`（线上单 App 源实测） |
| Project Rules | PASS | 发版与归档推送均经用户逐项确认；主工作区（`dev-ios`）未提交文件零触碰；未推送本地 `master`；无凭据、证书或 IPA 入库 |
| Verification | PASS | 发版前本地门禁复跑全绿（`npm test` 111 passed、`npm run lint` 零错误、`openspec validate --all --strict` 14 passed）；CI 与 Release 实际结果见 `evidence/verification-before-completion.md` 阶段二记录 |
| README/AGENTS Sync | PASS | 阶段二无新增用户可见功能模块，`README.md`、`AGENTS.md`、`spec/`、`openspec/specs/` 无需再改；版本与更新日志已由发版提交同步 |

### 阶段二发现项与处置记录

1. **GitHub macOS runner 容量不足，iOS job 多次排队取消**：发布 Build run `51094275850` 与 iOS Verify run `51094275982` 的 macOS job 多次排队约 15 分钟无 runner 被取消（非代码错误），经多次重跑失败 job 后分别于 attempt 11（2026-12-23 13:38 CST）与 attempt 22（15:09 CST）全绿。GitHub 官方已确认 mac 池峰值会取消 job、2027 年 1 月加机器、约 1–2 月大致恢复，后续发版仍可能遇到同类排队，对策为重跑失败 job。
2. **Android job 首轮 Gradle daemon 内存崩溃**：任务 `4.4` 预登记的偶发问题实际发生，重跑失败 job 后成功，Release 产物完整。
3. **Release 资产无单独 MD5 文件**：全产物 MD5 位于 GitHub Release `v1.9.4.1` 正文的 `File MD5` 段，资产为 5 个签名 APK + 1 个未签名 IPA（11,016,020 字节），tag `v1.9.4.1` 指向发版提交 `1f8fb8e`。

### 阶段二剩余风险与未完项

- 合入轮 iOS Verify run `51089606934` 的 `iOS unsigned 构建` job 截至归档时仍在 macOS runner 队列重跑中（其余 4 个 job 已 success）；该 run 只补齐 `main` 合入点 `61e8aaf` 的验证记录，不挡发版与归档，监控继续重跑至全绿后另行汇报。
- Android 真机桌面歌词补零与音频卸载分支仍未本地实测，靠 CI `android-regression` 与上游正式版行为兜底（与阶段一登记一致）。
- 归档提交推送 `main` 后须确认 `CheckVersion` 跳过发版（tag `v1.9.4.1` 已存在），并对齐本地 `main` 指针、删除 worktree 与同步分支回收空间（任务 `4.5` 后半段，经用户确认推送后执行）。
