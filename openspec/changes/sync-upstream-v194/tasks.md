## 1. 工作树准备与开工前 Bridge Plan

- [x] 1.1 执行 `git fetch origin main` 与 `git fetch --no-tags cloud master`（不动主工作区分支与未提交文件，不推 `origin/master`，不写上游 tag 到 `origin`），确认本地已获取 `origin/main`（`f05c4ea`）及上游 `v1.9.4`（`c7ea485`）提交链
- [x] 1.2 基于 `origin/main` 创建独立工作树 `.worktrees/sync-upstream-v194`（分支 `codex/sync-upstream-v194`），将主工作区 `openspec/changes/sync-upstream-v194/` 用 `mv` 移入工作树（消除 `dev-ios` 悬空副本），将 `docs/upstream-sync-workflow.md` 用 `cp` 拷入工作树 `docs/`（保留 `dev-ios` 副本），运行 `git status --short` 确认主工作区既有未提交文件未被触碰
- [x] 1.3 在工作树先执行 `codegraph index .` 初始化代码图谱索引，再按 `openspec-superpowers-bridge` 运行 `codegraph status` / `impact` 与 `rg` 补盲，生成 `openspec/changes/sync-upstream-v194/evidence/bridge-plan.md` 并核对停止条件清零

## 2. 同步上游 v1.9.2..v1.9.4 实质提交与文档口径修正（全程 `-n` 暂存，`publish/` 零改动）

- [x] 2.1 在工作树执行 `git cherry-pick -n e9ae914`（拆分 `migrateOldSetting` / `migrateSetting` 并在 `setting.ts` 对存量配置调用迁移），执行 `git checkout HEAD -- publish/changeLog.md` 丢弃日志改动，核对 `git diff --staged` 后按 `caveman-commit`（主题行 ≤50 显示宽度，配置迁移必写正文并注明 `同步上游 e9ae914`）提交
- [x] 2.2 执行 `git cherry-pick -n a9e769f`（修复 `LyricPlayer.java` 时间标签补零并升级 `lrc-file-parser` 至 `^2.5.0`），丢弃 `publish/changeLog.md`，核对 `LyricPlayer.java`、`package.json` 及 `package-lock.json` 的 4 行变更后按 `caveman-commit` 独立提交（注明 `同步上游 a9e769f`）
- [x] 2.3 执行 `git cherry-pick -n 514be98`（修复 `src/utils/musicSdk/kg/musicSearch.js` 折叠子项去重键为 `childItem.Audioid + childItem.FileHash`），核对 `git diff --staged` 后按 `caveman-commit` 一次性提交（注明 `同步上游 514be98`，禁止无 `-n` 自动建提交后再 `--amend`）
- [x] 2.4 依次执行 `git cherry-pick -n dfa893e`（丢弃 `publish/changeLog.md`）与 `git cherry-pick -n 5e34976`（`wy` 歌单详情切换至 `eapiRequest` 并透传 `cookie`），分别按 `caveman-commit` 独立提交并注明对应上游 SHA；核对 `1847bd0` 在 `origin/main` 已无差异并跳过
- [x] 2.5 执行 `git cherry-pick -n d0e74cf`（`src/config/defaultSetting.ts` 的 `version` 升至 `'2.2'`），丢弃 `publish/changeLog.md`，确认本仓库 `download.*` 与 `library.*` 配置项完整保留后按 `caveman-commit`（配置版本迁移附正文并注明 `同步上游 d0e74cf`）提交
- [x] 2.6 从上游 `94a9dd3`（`发布 v1.9.3`）提取 `package.json`（1 行）与 `package-lock.json`（3 行 `resolved` / `integrity`）的 `react-native-track-player#755501dfcc82ca0b3ffc90f9a8a9fc3f4240a8c9` 精确变更（不跑全量 `npm install`），确认 `author.name`（`wtfdelphia`）、`repository.url` 与 `version`（仍保持 `1.9.2.1`）未变，按 `caveman-commit` 提交 `chore(deps)`（注明 `同步上游 94a9dd3`）
- [x] 2.7 同步长期事实源：更新工作树内 `AGENTS.md` 第 24 行（分支模型段）上游合并口径指向 `docs/upstream-sync-workflow.md`，在 `docs/update-channel-analysis.md` 第四节顶部补充方案已被 `docs/upstream-sync-workflow.md` 替代的批注，连同 `docs/upstream-sync-workflow.md` 过 `humanizer-zh` 后按 `caveman-commit` 提交 `docs`
- [x] 2.8 提交 `docs(openspec): 建 sync-upstream-v194 变更工件`（含 `evidence/bridge-plan.md`），运行 `git diff origin/main -- publish/` 确认为空输出，且 `package.json` 版本号仍为 `1.9.2.1`
- [x] 2.9 修补上游 `a9e769f` 升级 `lrc-file-parser@2.5.0` 遗留的参数漏改：先更新 `proposal.md` / `design.md` / `tasks.md` / `bridge-plan.md` 登记偏差，再将 `src/plugins/lyric.ts:27` 的 `offset: 100` 改为 `globalOffset: 100` 并按 `caveman-commit` 独立提交，确保 `npx tsc --noEmit` 恢复 21 errors 基线

## 3. 本地门禁、合规证据与同步 PR 合入

- [x] 3.1 在工作树实跑 `npm ci`、`npm test`、`npm run lint`、`cd rust/lxcore && cargo test --locked`、`openspec validate --all --strict` 确认退出码均为 0，并运行 `npx tsc --noEmit` 确认错误总数不高于基线（21 errors，零新增）
- [x] 3.2 按 `spec-compliance-check` 与 `verification-before-completion` 生成 `evidence/spec-compliance-report.md` 与阶段一 `evidence/verification-before-completion.md`（如实登记 Android 真机未测路径剩余风险与文档同步结论），勾选 `1.1` ~ `3.2` 后提交入 `codex/sync-upstream-v194`
- [ ] 3.3 经用户确认推送 `codex/sync-upstream-v194` 并创建指向 `main` 的 PR（按 `.github/pull_request_template.md` 填写实质提交对照表、本地实测数据、原生验证边界及净室条款不适用声明）；待 PR 上 `ios-verify.yml` 5 个 job 全绿后，Squash Merge 进 `main`（标题 `chore: 同步上游 v1.9.4 实质提交`），确认 `release.yml` 因 `v1.9.2.1` tag 已存在而跳过

## 4. 发布 v1.9.4.1 与归档收口（同步 PR 合入且验证通过后）

- [ ] 4.1 在工作树执行 `git fetch origin main && git checkout --detach origin/main` 切到最新主干基线，将 `package.json` 的 `version` 更新为 `1.9.4.1`、`versionCode` 更新为 `82`，手工将 `ios/LxMusicMobile.xcodeproj/project.pbxproj` Debug 与 Release 两处的 `MARKETING_VERSION` 改为 `1.9.4`、`CURRENT_PROJECT_VERSION` 改为 `82`，用 `git diff` 逐项核对
- [ ] 4.2 参照 `68ae612`（`v1.9.2.1`）版式更新 `publish/changeLog.md`、`publish/version.json`（顶层 `1.9.4.1`，原 `1.9.2.1` 压入 `history` 首项）与 `CHANGELOG.md` 顶部段落（含双端修复明细、未签名 IPA 重签说明与 Android 签名差异提示），文案过 `humanizer-zh` 并用 `node -e "JSON.parse(require('fs').readFileSync('publish/version.json','utf8'))"` 校验 JSON 合法
- [ ] 4.3 在 `openspec/changes/sync-upstream-v194/tasks.md` 勾选 `3.3` ~ `4.3` 已完成项，复跑 `npm test`、`npm run lint`、`openspec validate --all --strict` 通过后，按 `caveman-commit`（发布改动必附正文）提交 `chore(release): 发布 v1.9.4.1`，经用户确认执行 `git push origin HEAD:main`
- [ ] 4.4 确认 `release.yml` 触发并成功产出 GitHub Release `v1.9.4.1`（含 5 个签名 APK、1 个未签名 IPA 与全产物 MD5）且 tag `v1.9.4.1` 已建立（若 Android job 偶发 runner Gradle daemon 内存崩溃，重跑失败 job 并记录）
- [ ] 4.5 在工作树执行 `git fetch origin main && git checkout --detach origin/main`，补勾 `4.4` 与本项，刷新 `evidence/spec-compliance-report.md` 与 `evidence/verification-before-completion.md`，运行 `openspec-verify-change` 无 CRITICAL 项后执行 `openspec-archive-change` 将 `sync-upstream-v194` 归档至 `openspec/changes/archive/`；经 `openspec validate --all --strict` 通过并经用户确认执行 `git push origin HEAD:main`（确认 `CheckVersion` 跳过发版），最后执行 `git fetch origin main:main` 对齐本地 `main` 指针，切回仓库根目录运行 `git worktree remove .worktrees/sync-upstream-v194 && git branch -D codex/sync-upstream-v194`
