# 上游版本对齐经验与标准操作流程

记录本仓库（`wtfdelphia/lx-music-mobile`，remote `origin`）同步上游（`lyswhut/lx-music-mobile`，remote `cloud`）的历次实战经验、踩坑记录与标准六步流程，供每次对齐上游新版本时直接对照执行。

## 一、历史对齐脉络与方案演进

本仓库经历过三次历史上游同步，并在 `v1.9.2.1`（PR #7）与 `v1.9.4`（`sync-upstream-v194`）固化为现行标准方案：

| 时期与版本 | 代表提交 / PR | 采用方案 | 经验与结论 |
|---|---|---|---|
| 2026-09-10<br>`v1.8.1 → v1.8.4` | `bf16638` | 常规 `git merge` | `v1.8.4`（`d295604`）仍处于本仓库最初 fork 时的旧上游历史树，`dev-ios` 与 `master` 天然同源；上游在 `v1.8.4` 之后发布 `v1.9.0` 时才 squash 重写了 `master` 根提交，直接 merge 的前提自此消失。 |
| 2026-09-22<br>`v1.9.0 → v1.9.1` | PR #2（`4807b92`）<br>PR #4（`4b667dc`） | `git replace --graft` 嫁接三方合并 | 落地了 `fork-update-channel`（`main` 触发发版、`CheckVersion` 门闩、5 APK + 1 未签名 IPA、单源 `publish/version.json`），并在 `origin/master` 提交防触发补丁 `4807b92`。 |
| 2026-11-23<br>`v1.9.1 → v1.9.2` | PR #7（`280ad5b`）<br>发版 `68ae612`（`v1.9.2.1`） | 独立 worktree + 逐条 cherry-pick + PR Squash Merge + 独立发版提交 | worktree 实测发现 `git replace --graft` 会被本机 `commit-graph` 干扰报 `unrelated histories`；日常版本增量仅数个文件，cherry-pick 实质提交并跳过版本提交能彻底避开固定元数据冲突面。 |
| 2026-12-21<br>`v1.9.2 → v1.9.4`（提案） | `sync-upstream-v194` | 沿用 PR #7 模型并补齐门禁与防坑闭环 | 固化不动 `origin/master`、强制 `cherry-pick -n`、精确提取上游 `package-lock.json` hunk、补齐 `evidence/` 四道门禁及 Squash 后游离 `origin/main` 推送 `HEAD:main` 规则。 |

## 二、六大必防坑点（历次实测教训）

### 1. 严禁快进或强推 `origin/master`，也不向 `origin` 推上游三段 tag
`origin/master` 停在 `4807b92`（在 `v1.9.1` `fb84807` 之上多了一个本仓库提交 `ci(release): 把发布构建触发从 master 改为 main (#2)`），与上游 `cloud/master` 已分叉：
- 执行 `git merge --ff-only` 物理上必然报错失败。
- 上游 `cloud/master` 里的 `.github/workflows/release.yml` 仍是 `on: push: branches: [master]` 且无 `CheckVersion` 门闩。一旦用 `cloud/master` 强推覆盖 `origin/master`，会抹掉 `4807b92`，当场触发 GitHub Actions 用本仓库签名密钥在 Releases 下打出上游版本号安装包。
- **正确做法**：只在本地执行 `git fetch --no-tags cloud master` 获取提交对象供 cherry-pick，全程不碰 `origin/master`，也不往 `origin` 推送上游三段 tag（如 `v1.9.2`、`v1.9.3`、`v1.9.4`）。

### 2. 严禁不看 diff 就盲目跳过上游「发布提交」
上游作者有时会把实质依赖更新直接混在 `发布 vX.Y.Z` 提交里，不单独建业务提交。典型案例：上游 `94a9dd3`（`发布 v1.9.3`）除了改版本号和 `CHANGELOG.md`，还在 `package.json` / `package-lock.json` 里把 `react-native-track-player` fork commit 从 `d76fe8f` 升到了 `755501d`。
- **正确做法**：区间内的每一个上游提交（含 beta 版本号提交与正式发布提交）都必须用 `git show <sha>` 检查完整文件列表，发现混合提交时跳过版本与日志 hunk，手工提取其中的依赖或代码改动。

### 3. 必须加 `-n` 执行 `git cherry-pick -n`，且提取上游精确 `package-lock.json` hunk
- **防自动提交触发 `--amend` 违规**：不触碰 `publish/changeLog.md` 的上游提交在 cherry-pick 时不会产生冲突，若不加 `-n`（`--no-commit`），Git 会直接以上游原始非祈使句信息自动创建 commit，迫使事后用 `git commit --amend` 修改文案，违反 `AGENTS.md`「门禁时点在执行命令之前，禁止先提再 `--amend`」的纪律。
- **防高版本 Node 跑 `npm install` 污染锁文件**：本机环境（如 Node v26 / npm 12）高于 CI（Node v22），跑全量 `npm install` 会造成 `package-lock.json` 传递依赖无关漂移。PR #7（`568b312`）验证过的做法是：直接从上游对应提交提取 `package-lock.json` 的精确变更行（`resolved`、`integrity` 与根 `dependencies`），再用 `npm ci` 校验锁文件自洽。

### 4. 同步提交与发版提交必须拆开，且 Squash Merge 后阶段二须切游离 `origin/main` 推 `HEAD:main`
- **防绕过验证直接发版**：`release.yml` 与 `ios-verify.yml` 并行触发、无前置依赖。第一步同步 PR 必须保持 `package.json` 现有 `version` 不变（且对 `publish/` 目录保持零 diff），先在 PR 上跑绿 `ios-verify.yml` 5 个 job 再 Squash Merge 入 `main`。
- **防 Squash 后分支分叉与本地 `main` 滞后报错**：主工作区常驻 `dev-ios` 时，本机 `main` 分支指针往往滞后于 `origin/main`，而工作树原同步分支在 PR Squash Merge 后与 `origin/main` 已分叉。阶段二发版与阶段三归档前，必须在工作树内执行 `git fetch origin main && git checkout --detach origin/main` 切到最新主干基线，提交后用 `git push origin HEAD:main` 精准推送。

### 5. `npm run publish` 不覆盖 Xcode 工程版本号
`publish/index.js`（`npm run publish <ver>`）只更新 `publish/version.json`、`package.json` 和 `CHANGELOG.md`，不会修改 `ios/LxMusicMobile.xcodeproj/project.pbxproj`。
- **正确做法**：每次发版手工同步 `project.pbxproj` 中 Debug 与 Release 两处的 `MARKETING_VERSION`（取三段上游基线号，如 `1.9.4`，供 iOS `CFBundleShortVersionString` 使用）与 `CURRENT_PROJECT_VERSION`（对齐整数 `versionCode`，如 `82`，供 `CFBundleVersion` 使用）。JS 内部的 `process.versions.app` 直接读取 `package.json` 的四段 `version`（如 `1.9.4.1`），两者独立，不会触发循环更新弹窗。

### 6. `main` 无 CI lint 与 `tsc` 门禁，且 fork 锁定依赖须查上游源码 diff
- `build-test.yml`（`npm run lint`）仅在 `PR → dev` 触发，`main` 与指向 `main` 的 PR 均不自动跑 eslint；`tsc --noEmit` 因存量红项未进 CI（上游同样无 `tsc` 门禁，曾发生 `a9e769f` 升级 `lrc-file-parser@2.5.0` 后漏改 `src/plugins/lyric.ts` 已重命名构造参数 `offset → globalOffset` 的带病发版）。每次同步与发版前必须在本地实跑 `npm run lint` 与 `npx tsc --noEmit`（核对错误总数不高于 `AGENTS.md` 登记基线）。
- `react-native-track-player`、`react-native-file-system`、`react-native-local-media-metadata`、`react-native-background-timer` 四个依赖锁定在 `lyswhut` 的 fork commit。上游切换 commit hash 时，必须去对应 fork 仓库比对两个 commit 的真实源码 diff，确认改动是纯 Android 还是同时波及 iOS / JS 桥接。

## 三、标准六步对齐流程（SOP）

### 第一步：确定真实基线并盘点上游提交

1. 执行 `git fetch origin main` 与 `git fetch --no-tags cloud master`，以远端 `origin/main` 为唯一真实基线（先查 `git log -n 5 origin/main` 确认最近一次已对齐的上游版本）。
2. 反查上次已对齐的上游版本 commit SHA（因 `--no-tags` 不拉上游 tag 到本地），列出待同步区间全部提交并逐个拆检：
   ```bash
   git ls-remote cloud "refs/tags/v<上次已对齐版本>^{}"
   git log --reverse --oneline <上次已对齐的上游commit>..cloud/master
   git show --stat <每个commit>
   ```
3. 将提交归为四类：
   - **实质代码/依赖提交**：列入 `cherry-pick -n` 顺序表。
   - **混合型发布提交**：标记需手工提取的依赖或代码行（含 `package-lock.json` 精确 hunk），跳过版本与日志部分。
   - **本仓库已包含的等价提交**：核对 `origin/main` 对应文件无差异后标记跳过。
   - **纯版本号/日志提交**：直接跳过。

### 第二步：高风险过筛与 OpenSpec 立项

1. 按 `AGENTS.md` 高风险清单核查波及面：
   - **JS 公共层**（`src/utils/musicSdk/`、`src/core/`、`src/store/`、`src/config/`）：评估 Android 与 iOS 双端影响，检查是否触碰本仓库扩展文件（`*.ios.*`）或自有设置键（`defaultSetting.ts` 中的 `download.*`、`library.*`）。
   - **加密 / 自定义源沙箱 / 同步协议**：触及加密必跑 `cargo test --locked` 与模拟器经桥自测；触及 `assets/script/user-api-preload.js` 或 `userApi` 必跑社区音源脚本回归集；触及 `src/plugins/sync/` 必查新旧端双向兼容。
   - **原生层**（`android/.../*.java` 或 fork 原生依赖）：逐参数核对是否改动 `@ReactMethod` 桥接契约；若桥接契约有变，同步检查 `ios/LxMusicMobile/Modules/*.m` 是否需要补齐对应实现。
2. 创建 OpenSpec 变更 `openspec new change "sync-upstream-v<XYZ>"`：
   - 若仅同步上游缺陷修复且不改变 `openspec/specs/` 中已登记的能力规范契约，在 `.openspec.yaml` 设 `skip_specs: true`（不虚造规范条款），补齐 `proposal.md`、`design.md`、`tasks.md` 并过 `humanizer-zh` 与 `openspec validate --all --strict`。
   - 若上游引入了影响既有规范契约的新能力或沙箱/加密行为变化，则正常编写 `specs/<capability>/spec.md` delta。

### 第三步：独立 Worktree 隔离施工、Bridge Plan 与逐条 `cherry-pick -n`

1. 基于 `origin/main` 建立独立工作树（根 `.gitignore` 已忽略 `.worktrees/`）；若提案最初在主工作区起草，必须用 **`mv` 移入**工作树（切勿 `cp` 留在 `dev-ios` 形成悬空未归档副本）：
   ```bash
   git worktree add -b codex/sync-upstream-v<XYZ> .worktrees/sync-upstream-v<XYZ> origin/main
   mv openspec/changes/sync-upstream-v<XYZ> .worktrees/sync-upstream-v<XYZ>/openspec/changes/
   ```
2. 因 `.codegraph/codegraph.db` 被 `.gitignore` 忽略，新建工作树内先执行 `codegraph index .` 建立初始索引，再按 `openspec-superpowers-bridge` 运行 `codegraph status` / `impact` 与 `rg` 补盲，写入 `openspec/changes/sync-upstream-v<XYZ>/evidence/bridge-plan.md`。
3. 在工作树内按拓扑顺序强制带 `-n` 执行 `git cherry-pick -n <sha>`：
   - 遇到上游提交顺带修改 `publish/changeLog.md`，一律执行 `git checkout HEAD -- publish/changeLog.md` 丢弃改动，保证同步分支对 `publish/` 目录零差异。
   - `package.json` 只合入依赖行，保留 `author.name`（`wtfdelphia`）、`repository.url`、`bugs.url`、`homepage` 不变，**`version` 与 `versionCode` 保持 `origin/main` 现值不动**；`package-lock.json` 直接应用上游对应提交的精确 hunk（仅在上游未带 lock 时才用 `npm install --package-lock-only <pkg>`）。
   - 每次执行 `git commit` 前先过 `caveman-commit`：主题行显示宽度控制在目标 ≤50（硬上限 72），复用既有 scope（`config`、`deps`、`openspec`、`release` 等，不新造 scope）；若附 `（同步上游 <7位sha>）` 超出目标宽度，将 `同步上游 <sha>` 写入正文；涉及配置 schema 迁移的提交必须写正文。
   - 单独提交 OpenSpec 工件：`docs(openspec): 建 sync-upstream-v<XYZ> 变更工件`。

### 第四步：本地门禁、合规证据与同步 PR 合入（阶段一提交）

1. 在工作树内实跑六项本地验证：
   ```bash
   npm ci                    # 本机若为 npm 12+（默认 allow-git=none），传 npm ci --allow-git=root
   npm test
   npm run lint
   (cd rust/lxcore && cargo test --locked)
   npx tsc --noEmit          # 对照 AGENTS.md 基线错误数，确保零新增
   openspec validate --all --strict
   ```
2. 按 `spec-compliance-check` 与 `verification-before-completion` 生成 `evidence/spec-compliance-report.md` 与 `evidence/verification-before-completion.md` 并提交入同步分支。
3. 推送分支并向 `main` 提 PR，按 `.github/pull_request_template.md` 填写：
   - 实质提交对照表（提交 SHA、改动内容、影响端）与冲突取舍说明；
   - 本地验证的真实输出摘要；
   - 原生变更验证边界说明（无桥接改动时注明由 `ios-verify` 的 `android-regression` 覆盖编译，未在 Android 真机实测的运行时路径如实登记剩余风险）；
   - 净室声明（不涉及本地曲库时注明「不涉及本地曲库变更，本节不适用」）。
4. 待 PR 上 `ios-verify.yml` 的 5 个 job（`js-verify`、`rust-ios-target`、`ios-build`、`ios-simulator-smoke`、`android-regression`）全部通过后，**Squash Merge** 合入 `main`（提交标题：`chore: 同步上游 vX.Y.Z 实质提交`）。此时 `package.json` 版本号未变，`release.yml` 由 `CheckVersion` 自动跳过。

### 第五步：切换最新主干基线、六项元数据对齐与正式发版（阶段二提交）

同步 PR Squash 合入 `main` 后，在工作树内切到最新 `origin/main` 游离基线，准备发版提交 `chore(release): 发布 vX.Y.Z.1`（发布提交按 `caveman-commit` 必须附正文）：

```bash
git fetch origin main
git checkout --detach origin/main
```

| 检查项 | 目标文件 | 修改口径 |
|---|---|---|
| 1 | `package.json` | `version` 改为 `<上游三段版本>.1`（同基线二次发版则为 `.2`，禁字母后缀）；`versionCode` 取 `max(fork现值, 上游新值) + 1` |
| 2 | `ios/LxMusicMobile.xcodeproj/project.pbxproj` | Debug 与 Release 两处：`MARKETING_VERSION = X.Y.Z;`（三段式）、`CURRENT_PROJECT_VERSION = <新versionCode>;` |
| 3 | `publish/changeLog.md` | 写明本次同步的上游版本范围与修复/变更项；末尾 `### 其他` 固定保留未签名 IPA 需 AltStore / SideStore 重签及 Android 签名不同需先卸载提示 |
| 4 | `publish/version.json` | 旧顶层 `{version, desc}` 压入 `history` 首项，新顶层写入 `X.Y.Z.1` 与纯文本说明，并用 `JSON.parse` 校验语法 |
| 5 | `CHANGELOG.md` | 顶部插入 `## [X.Y.Z.1](https://github.com/wtfdelphia/lx-music-mobile/compare/v<上一版>...vX.Y.Z.1) - YYYY-MM-DD` 段落 |
| 6 | `openspec/changes/sync-upstream-v<XYZ>/tasks.md` | 勾选除最后「CI 发布成功」与「归档」外的已完成任务；文案过 `humanizer-zh` |

本地复跑 `npm test && npm run lint && openspec validate --all --strict` 通过后，经用户确认执行 `git push origin HEAD:main`。`release.yml` 自动签名构建 5 个 ABI APK + 1 个未签名 IPA、打 `vX.Y.Z.1` tag 并发布 GitHub Release（若 `Android` job 偶发 runner 侧 Gradle daemon 内存崩溃且非代码报错，重跑失败 job 并留痕）。

### 第六步：发布核验、OpenSpec 归档与清理（阶段三提交）

1. 核对 GitHub Release `vX.Y.Z.1` 是否完整包含 6 个安装包（`arm64-v8a`、`armeabi-v7a`、`x86_64`、`x86`、`universal` 5 个 APK + `unsigned.ipa`）与 MD5 校验表。
2. 在工作树再次同步最新主干：`git fetch origin main && git checkout --detach origin/main`。
3. 补勾 `tasks.md` 剩余项，刷新 `evidence/spec-compliance-report.md` 与 `evidence/verification-before-completion.md`（确认 `README.md`、`AGENTS.md`、`spec/`、`docs/` 文档同步判断已完成），运行 `openspec-verify-change` 无 CRITICAL 项后执行 `openspec-archive-change` 将 `sync-upstream-v<XYZ>` 归档至 `openspec/changes/archive/`。
4. 复跑 `openspec validate --all --strict` 通过后，提交并经用户确认执行 `git push origin HEAD:main`（`vX.Y.Z.1` tag 已存在，归档提交不会重触发 `release.yml`）。
5. 快进对齐本地 `main` 指针，切回仓库根目录移除工作树并清理已合并的本地临时分支：
   ```bash
   git fetch origin main:main
   cd ../..
   git worktree remove .worktrees/sync-upstream-v<XYZ>
   git branch -D codex/sync-upstream-v<XYZ>
   ```

## 四、例外升级边界

本流程适用于上游常规迭代版本（增量在十余个提交以内、模块结构稳定）。若上游发生跨代重构（例如升级 React Native 主版本、大规模迁移目录结构或重写同步协议），逐条 cherry-pick 的冲突拆解成本将超过合并本身，届时应另建专项架构升级 change，在隔离 worktree 内重新评估合入路径，不强套日常 cherry-pick 流程。
