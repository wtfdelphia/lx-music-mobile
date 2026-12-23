# Bridge Plan: `sync-upstream-v194`

## 1. 范围、非目标与关键设计决策

- **范围**：基于 `origin/main`（`f05c4ea`，`v1.9.2.1`），在独立工作树 `.worktrees/sync-upstream-v194`（分支 `codex/sync-upstream-v194`）合入上游 `v1.9.2..v1.9.4` 的 6 个实质提交（`e9ae914`、`a9e769f`、`514be98`、`dfa893e`、`5e34976`、`d0e74cf`）与 `94a9dd3` 混入的 `react-native-track-player` 依赖升级（`d76fe8f → 755501d`）；同步新增 `docs/upstream-sync-workflow.md` 并校准 `AGENTS.md`（第 24 行）与 `docs/update-channel-analysis.md`（第四节）中的过期合并指引；经同步 PR 跑绿 `ios-verify.yml` 后 Squash 合入 `main`，再独立推送 `v1.9.4.1`（`versionCode: 82`）发布提交并归档。
- **非目标**：不碰主工作区（`dev-ios`）既有未提交文件；不动 `origin/master` 与远端上游三段 tag；不纳入上游 `dev` 分支 `1.9.5-beta.0` 提交（`ee705e8`）；不改发布/验证工作流与更新通道逻辑；不处理既有 21 个 `tsc --noEmit` 存量错误与悬空的 `sync-upstream-v192`。
- **关键决策**：
  1. 提案目录 `mv` 迁入工作树防 `dev-ios` 悬空残留，`docs/upstream-sync-workflow.md` `cp` 双留。
  2. 全程强制 `git cherry-pick -n` + `git checkout HEAD -- publish/changeLog.md`，杜绝自动建提交后 `--amend` 违规，保持同步分支对 `publish/` 零 diff。
  3. 依赖锁直接采用上游 `a9e769f`（4 行）与 `94a9dd3`（3 行）的精确 `package-lock.json` hunk，不在本机 Node v26 下跑全量 `npm install`。
  4. Squash Merge 后阶段二发版与阶段三归档在工作树通过 `git fetch origin main && git checkout --detach origin/main` + `git push origin HEAD:main` 执行。

## 2. 高风险项核查

| 高风险域 | 本变更是否触及 | 核查证据与处置 |
|---|---|---|
| 加密实现 | 否 | `wy` 歌单由 `linuxapi` 切至既有 `eapiRequest`，未改 AES/RSA 实现与 `rust/lxcore`；本地仍跑 `cargo test --locked` 守黄金基准 |
| 原生模块 | 是（仅 Android 内部） | `LyricPlayer.java` 仅改私有方法 `initLines()` 时间标签字符串补零（+4/-1 行），无 `@ReactMethod` 桥接签名变更；`track-player` `d76fe8f..755501d` 仅改 Android `MusicManager.java` 音频卸载参数，无 iOS 变更 |
| 自定义源沙箱 | 否 | 未触碰 `assets/script/user-api-preload.js` 与 `userApi` 模块 |
| 播放链路 | 是（Android 配置） | `player.isEnableAudioOffload` 存量迁移首次置 `false`，版本升 `2.2` 后保留用户手动开关；`track-player` 禁用时显式设 `AUDIO_OFFLOAD_MODE_DISABLED` |
| 发布配置 | 是（阶段二） | `version` `1.9.2.1 → 1.9.4.1`，`versionCode` `81 → 82`，同步 `project.pbxproj` 的 `MARKETING_VERSION = 1.9.4` 与 `CURRENT_PROJECT_VERSION = 82` |
| 工作区边界 | 是 | 主工作区 `M openspec/changes/add-ios-local-library/evidence/device-verification-checklist.md` 及 `docs/` 下未跟踪文件已隔离保护 |

## 3. CodeGraph 证据

在 `.worktrees/sync-upstream-v194` 执行 `codegraph index .` 建立完整图谱（820 文件、10,305 节点、31,217 边）：

- `codegraph status`：索引最新（`Index is up to date`）。
- `codegraph impact migrateSetting`：仅命中 2 个符号（`src/config/migrateSetting.ts:1` 与 `src/config/setting.ts:1`），将默认导出重命名为具名导出 `migrateOldSetting` / `migrateSetting` 不会破坏其他模块。
- `codegraph impact eapiRequest`：命中 `src/utils/musicSdk/wy/` 内部 7 个符号（`wy/utils/index.js:4`、`hotSearch.js`、`musicSearch.js`、`songList.js`、`lyric.js` 内部同名局部函数）；为 `wy/utils/index.js` 的 `eapiRequest(url, data, cookie)` 增加第 3 个可选参数 `cookie` 向后兼容既有 2 参数调用方。

## 4. `rg` 与源码补盲证据

- `rg -n "migrateSetting|isEnableAudioOffload" src/ test/`：确认 `test/` 下无 `migrateSetting` 直接单测耦合；`isEnableAudioOffload` 在 `defaultSetting.ts:30` 已为 `false`，`src/plugins/player/index.ts:35` 透传给 `TrackPlayer.setupPlayer({ audioOffload })`。
- `rg -n "lrc-file-parser|react-native-track-player" package.json src/`：`lrc-file-parser` 被 `src/plugins/lyric.ts:2` 与 `src/screens/PlayDetail/components/PlayLine.tsx:5` 引用（双端共用）。实跑 `tsc --noEmit` 发现 `lrc-file-parser@2.5.0`（上游提交 `5b9ae3c`）将构造参数 `offset` 重命名为 `globalOffset`，上游 `a9e769f` 漏改 `src/plugins/lyric.ts:27`；经用户确认采用选项 A 同步修正为 `globalOffset: 100`。`react-native-track-player` JS 调用签名无变化。
- `rg -n "npm run lint|npm test|tsc|cargo" .github/workflows/`：确认 `npm run lint` 仅在 `build-test.yml`（`PR → dev`）出现，`tsc` 无 CI 覆盖，必须在工作树本地实跑。
- 源码精读 `src/core/music/utils.ts:444,480`：确认上游 `1847bd0`（移除两处 `.getLyric(...) as any`）在 `origin/main` 已存在，无需重复合入。

## 5. 任务到执行步骤与验证映射

| 任务 | 执行动作 | 验证方式 | 停止条件 |
|---|---|---|---|
| `1.1`~`1.3` | 拉取远端、建 worktree、`mv` 提案、`cp` 流程文档、建 CodeGraph 索引与本文 | `git rev-parse` 核对 SHA、主工作区 `git status --short`、`codegraph status` | 主工作区未提交文件被改动或基线 SHA 不符 |
| `2.1`~`2.6` | 逐条 `git cherry-pick -n` + 剥离 `publish/changeLog.md` + 提取 `94a9dd3` 精确 1+3 行依赖与锁 | 每步 `git diff --staged` 核对、提交文案过 `caveman-commit` | 出现预期外代码冲突或锁文件无关漂移 |
| `2.7`~`2.8` | 更新 `AGENTS.md:24`、`update-channel-analysis.md` 第四节，提交 `docs` 与 `openspec` 工件 | `git diff origin/main -- publish/` 为空，`package.json` `version` 仍为 `1.9.2.1` | 误改 `publish/` 或版本号 |
| `3.1`~`3.3` | 跑本地六项门禁，写两份 `evidence/` 报告，经用户确认提 PR 并待 CI 5 job 全绿后 Squash Merge | 5 项命令退出码 0、`tsc` 21 errors 零新增、`ios-verify.yml` 全绿 | 任一门禁红、新增 `tsc` 错误或用户未确认推送 |
| `4.1`~`4.5` | 游离 `origin/main` 升 `1.9.4.1` / `82`、经用户确认推 `HEAD:main`、核验 Release、归档清理 | `JSON.parse` 通过、Release 含 5 APK + 1 IPA + MD5、`openspec validate --all --strict` 通过 | tag 已存在冲突、构建失败或归档校验报错 |

## 6. 必跑验证清单

1. `npm ci`
2. `npm test`
3. `npm run lint`
4. `cd rust/lxcore && cargo test --locked`
5. `npx tsc --noEmit`（核对错误数 ≤ 21 基线，零新增）
6. `openspec validate --all --strict`

## 7. 文档同步判断

- `docs/upstream-sync-workflow.md`：新增入库 `main`（任务 `2.7`）。
- `AGENTS.md`：需同步更新第 24 行分支模型段的上游合并指引，指向 `docs/upstream-sync-workflow.md`（任务 `2.7`）。
- `docs/update-channel-analysis.md`：需在第四节顶部补充方案已被 `docs/upstream-sync-workflow.md` 替代的批注（任务 `2.7`）。
- `README.md`、`spec/`、`openspec/specs/`、`docs/tooling-sources.md`：本次不新增用户侧入口命令、不改变长期架构边界与 capability 规范条款，无需修改。

## 8. 停止条件

- 任一 cherry-pick 出现 `proposal.md` / `design.md` 范围外的代码冲突；
- `npm ci`、`npm test`、`npm run lint`、`cargo test --locked`、`openspec validate --all --strict` 任一失败，或 `npx tsc --noEmit` 错误数高于 21；
- `git status --short` 出现凭据、证书、IPA 或 `.codegraph/codegraph.db` 等不应入库文件；
- 涉及远端推送（`3.3`、`4.3`、`4.5`）前必须停下等待用户确认。
