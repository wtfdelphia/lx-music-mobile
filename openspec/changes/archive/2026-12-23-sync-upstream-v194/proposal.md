## Why

上游已发布正式版 v1.9.4（相对于远端 `origin/main` 已对齐的 v1.9.2，`v1.9.2..v1.9.4` 共 11 个提交、13 个文件，含 v1.9.3 与 v1.9.4）。当前 `origin/main` 停在 v1.9.2.1（`f05c4ea`），缺少四项实质修复：网易云（`wy`）歌单因 `linuxapi` 失效无法加载、酷狗（`kg`）搜索折叠子项去重键写错导致子版本丢失、歌词时间标签解析错误（`lrc-file-parser` 2.5.0 与 Android `LyricPlayer.java` 补零修正），以及 v1.9.2 遗留的存量设置未触发迁移与音频卸载每次冷启动被重置回关闭的问题（#1225）。同时，仓库长期事实源 `AGENTS.md`（第 24 行分支模型段）与 `docs/update-channel-analysis.md`（第四节）仍残留「快进推 `origin/master` + `git replace --graft` 合并」的过期指引，需随本次同步一并修正并落地上游对齐标准流程文档。本次仅同步上游正式版 `v1.9.4`，不纳入上游 `dev` 分支尚未发版的 `1.9.5-beta.0` 提交。

## What Changes

- 同步上游 `v1.9.2..v1.9.4` 的实质代码与依赖变更，跳过纯版本号与发布日志部分（`223a2ee`、`c327852`、`94a9dd3` 的版本元数据、`c7ea485`），全程使用 `git cherry-pick -n` 并在同步 PR 分支内剔除上游对 `publish/changeLog.md` 的改动（保持 `publish/` 零差异）：
  - `e9ae914` 与 `d0e74cf`：`src/config/migrateSetting.ts` 拆分为 `migrateOldSetting` 与 `migrateSetting`，在 `src/config/setting.ts` 中对存量配置调用 `migrateSetting`；`src/config/defaultSetting.ts` 的 `version` 从 `'2.1'` 升至 `'2.2'`，使音频卸载默认关闭迁移仅执行一次，修复手动开启后重启又被置回关闭的问题。
  - `a9e769f`：升级双端共用的 `lrc-file-parser`（`^2.4.2` → `^2.5.0`，连同上游精确 4 行 `package-lock.json` 变更），并修复 `android/app/src/main/java/cn/toside/music/mobile/lyric/LyricPlayer.java` 非毫秒一位数时间标签补零错误；同时修补上游 `a9e769f` 遗漏的破坏性参数重命名调用处，将 `src/plugins/lyric.ts:27` 的 `offset: 100` 更新为 `globalOffset: 100`（消除新增 `TS2353` 类型错误并恢复双端 100ms 歌词提前量）。
  - `514be98`：修复 `src/utils/musicSdk/kg/musicSearch.js` 遍历 `item.Grp` 子项时误用外层 `item` 拼接去重键的问题。
  - `dfa893e` 与 `5e34976`：`src/utils/musicSdk/wy/songList.js` 弃用失效的 `linuxapi`，改走 `eapiRequest('/api/v3/playlist/detail', ..., this.cookie)`，并在 `src/utils/musicSdk/wy/utils/index.js` 为 `eapiRequest` 增加 `cookie` 请求头透传。
  - 提取上游 `94a9dd3`（`发布 v1.9.3`）混入的依赖更新：`react-native-track-player` fork commit 从 `d76fe8ff483548a022f29e8b3e8f33111e9c28b6` 升至 `755501dfcc82ca0b3ffc90f9a8a9fc3f4240a8c9`（直接提取上游 `package.json` 1 行与 `package-lock.json` 3 行精确变更，仅涉及 Android `MusicManager.java` 音频卸载禁用分支参数）。
  - `1847bd0`（移除 `src/core/music/utils.ts` 两处多余 `as any`）在 `origin/main` 已生效，核对一致后跳过。
- 同步修正长期事实源并沉淀流程文档：
  - 将 `docs/upstream-sync-workflow.md` 一并合入 `main`（同时保留 `dev-ios` 工作区副本供日常查阅）。
  - 更新 `AGENTS.md` 分支模型段的上游合并口径（改指 `docs/upstream-sync-workflow.md`，替换已废弃的 `git replace --graft` 指引）。
  - 在 `docs/update-channel-analysis.md` 第四节顶部补充历史方案已由 `docs/upstream-sync-workflow.md` 替代的说明。
- 保留本仓库自有配置：`package.json` 的 `author.name`（`wtfdelphia`）、`repository.url` 等身份字段不变；`src/config/defaultSetting.ts` 保留 `download.*` 与 `library.*` 键；`publish/version.json` 与 `publish/changeLog.md` 维持本仓库单源更新通道格式。
- 完整履行 `AGENTS.md` Skills 门禁与两阶段发布链路：
  - 第一阶段（同步 PR）：在独立工作树产出 `evidence/bridge-plan.md`、逐条提交实质改动与文档同步、产出 `evidence/spec-compliance-report.md` 与 `evidence/verification-before-completion.md`，保持 `package.json` 的 `version: "1.9.2.1"` 不动；提 PR 至 `main` 跑绿 `ios-verify.yml` 5 个门禁 job 后，Squash Merge 为 `chore: 同步上游 v1.9.4 实质提交`。
  - 第二阶段（发版与归档）：在工作树切换到最新 `origin/main` 游离基线，单独提交版本发布变更（`version: "1.9.4.1"`、`versionCode: 82`、`project.pbxproj` 双版本字段、`publish/*`、`CHANGELOG.md`、`tasks.md` 勾选）并通过 `git push origin HEAD:main` 推送；待 `release.yml` 发布成功后，执行 `openspec-verify-change` 与 `openspec-archive-change` 归档收口。

不改变：本仓库发布流水线与更新检查通道（`fork-update-channel`）、`origin/master` 分支与远端上游 tags、Rust 加密核心（`rust/lxcore`）、iOS 下载与本地曲库模块、自定义源沙箱（`assets/script/user-api-preload.js`）。

## Capabilities

### New Capabilities

- 无。

### Modified Capabilities

- 无。本次变更为上游正式版 `v1.9.4` 缺陷修复同步、常规版本发布及工程流程文档校准，不新增或改动 `openspec/specs/` 中已登记能力的规范契约（`.openspec.yaml` 设 `skip_specs: true`）。

## Impact

- 代码：`src/config/defaultSetting.ts`、`src/config/migrateSetting.ts`、`src/config/setting.ts`、`src/plugins/lyric.ts`、`src/utils/musicSdk/kg/musicSearch.js`、`src/utils/musicSdk/wy/songList.js`、`src/utils/musicSdk/wy/utils/index.js`、`android/app/src/main/java/cn/toside/music/mobile/lyric/LyricPlayer.java`。
- 依赖与发布元数据：`package.json`、`package-lock.json`（`lrc-file-parser` `^2.4.2 → ^2.5.0`；`react-native-track-player` `d76fe8f → 755501d`）、`ios/LxMusicMobile.xcodeproj/project.pbxproj`、`publish/version.json`、`publish/changeLog.md`、`CHANGELOG.md`。
- 文档同步：`docs/upstream-sync-workflow.md`（新增入库）、`AGENTS.md`（分支模型合并口径校准）、`docs/update-channel-analysis.md`（第四节过期批注）。
- iOS 与 Android 双端：同步获得 `wy` 歌单加载、`kg` 搜索子项去重、`lrc-file-parser` 歌词时间标签解析及设置迁移修复；iOS 原生代码与桥接层无改动。
- Android 专项：桌面歌词 `LyricPlayer.java` 一位数时间标签补零修复（内部解析逻辑，无 `@ReactMethod` 桥接签名变更）、`track-player` 关闭音频卸载时显式传入 `AUDIO_OFFLOAD_MODE_DISABLED`。
- 工作区边界：主工作区当前检出在 `dev-ios` 且存在未提交文件；实施阶段将本提案目录 `mv` 迁入基于 `origin/main`（`f05c4ea`）新建的 `.worktrees/sync-upstream-v194` 工作树，不在 `dev-ios` 残留悬空 change，也不触碰现有未提交内容。
