## Why

issue #9（https://github.com/wtfdelphia/lx-music-mobile/issues/9）：iOS 上系统文件选择器失败一次，用户在回退确认弹窗点确认后，`src/components/common/ChoosePath/index.tsx:88` 把 `common.useSystemFileSelector` 永久写成 `false` 并落盘。此后所有走 ChoosePath 的导入（自定义源、备份、歌单、FileSelect 共 4 个调用点）直接进内置浏览器，不再尝试系统选择器。弹窗文案只问是否回退，未告知永久切换。

fei 2026-12-30 在 LiveContainer（LC）中实测：系统选择器报「无权限」后被永久降级，之后在 LC 侧打开「修复文件导入」也无用，因为系统选择器根本没被调用。环境临时故障（LC hostIdentifier 等）时点一次确认，等于不知情地关掉系统选择器，环境修好后也不自动恢复。

前提更正：issue #9 称「iOS 无 UI 恢复入口」不成立。开关组件 `IsUseSystemFileSelector.tsx` 已存在，`Basic/index.tsx:35` 无门控渲染，`Setting/Main.tsx:36` 在 iOS 上只隐藏 `lyric_desktop`。缺陷本体是「一次失败永久降级且不告知」加恢复入口可发现性差。

设计依据：《lx-issue9永久降级修复方案-v2-20261230.md》v2.3（外部审核逐项核查修正版）；其中 tsc 口径按 main 实测更新（见下，与方案 v2.3 登记的 21 不同）。硬约束：AGENTS.md:160 不引入任何 Android 行为变更；AGENTS.md:38 平台差异走 `*.ios.ts` 平台扩展，业务代码不散落 `Platform.OS` 分支；AGENTS.md:51 OpenSpec 门禁（本 change 即为此建，触发项含 :53 新增用户可见行为、:54 跨模块、:59 深链与文件导入）；AGENTS.md:133-144 本地门禁 `npm test` + `npm run lint` + `openspec validate --all`（AGENTS.md:142/235 原文；README.md:159 与 `docs/tooling-sources.md:33` 另写 `--all --strict`，实施时两条都跑，见 tasks 4.3）。另：`useLCBundleId` 能修导入但换沙盒丢配置，不可作常规恢复手段；Android `selectFile` 的 reject 形态未查，本方案不动 Android、无需查。

## What Changes

- 新增平台策略文件 `src/utils/fileSelectorPolicy.ts` / `fileSelectorPolicy.ios.ts`：iOS 失败降级不落盘（仅本次打开内置浏览器），Android 保持现有落盘行为，零变更。
- `ChoosePath/index.tsx` 按策略分结构：iOS（`callbackErrorAsFallback=false`）走 `selectFile(...).then(onOk, onErr)`，`onErr` 只接 `selectFile` 自身 reject（现 `.then().catch()` 会把 then 回调内同步抛错——含 `onConfirm`、filter 判断、toast——误报为选择器失败），链尾加只记日志的 `.catch` 防未处理 rejection；Android（`callbackErrorAsFallback=true`）保持现 `.then(onOk).catch(onErr)` 原链、无链尾 catch。弹窗带 `err.code` 与「业务同步抛错不误报」仅 iOS：Android 弹窗文案不带错误码、不访问 `err.code`、日志保持现 `log.warn('open document failed: ' + err.message)` 一行（日志页用户可见，改级别/内容/条数即 Android 可见变更）、同步抛错与 `onErr` 内抛错的未处理 rejection 语义不变，否则触 AGENTS.md:160。落盘按策略决定，`updateSetting` import 保留。
- 新增 iOS 专用文案键（三语同步）：失败文案含本次降级明示、设置恢复指引、LC「修复文件导入」引导（LC 引导 iOS 无条件展示，fei 2026-12-30 裁决同意）；开关 tip 专用键为原 tip 全文加恢复句。现有双端键不动，Android 用户看不到新措辞。开关组件 `IsUseSystemFileSelector.tsx` 改从策略文件取 tip 键。
- 存量自愈（仅 iOS，fei 2026-12-30 裁决同意实施）：独立一次性标记键（`src/config/constant.ts` 的 `storageDataPrefix` 新增 `useSystemFileSelectorResetV1: '@use_system_file_selector_reset_v1'`，读写走 `src/plugins/storage.ts`），重置模块为 `src/core/init/resetFileSelector.ts`（Android 空实现、零 import）+ `resetFileSelector.ios.ts`，`src/core/init/index.ts:41-42` `await initSetting()` 与 `bootLog('Setting inited.')` 之后接 `await resetFileSelectorOnce()`；顺序为 `updateSetting` 重置 true → `await saveData` 立即落盘 → 写标记，防节流落盘杀进程窗口。Android 为空函数。不动 `defaultSetting.version` 与 `migrateSetting`（与上游共有文件，抢占 2.3 会撞号；版本迁移还会漏 ≤2.1 直跳升级者）。
- 新增三语键集一致 vitest 用例 `test/lang/keys.test.ts`，进 `npm test`（tsc 现状红：main 实测 80 errors，AGENTS.md:135 登记的 21 已漂移、不得再以 21 为基线；且无 CI 覆盖，`keyof Message` 只作编辑期提示，三语同步靠此用例兜底，vitest 为主兜底不变）。
- issue #9 补更正评论：开关实际已存在（fei 2026-12-30 裁决同意）。

不改变：Android 任何行为与文案、原生代码、`defaultSetting.ts`、`migrateSetting.ts`、手动关开关的知情路径（存量重置会把旧版手动关者一次性重置，见 design.md §3d 取舍）。

## Capabilities

### Modified Capabilities

- `ios-file-access`：新增「系统文件选择器失败降级」要求——iOS 失败仅本次降级不落盘、失败弹窗信息（错误码、本次降级明示、恢复与 LC 引导）与开关 tip 恢复指引、iOS 业务异常不误报（Android 保持现回退语义）、存量被动降级一次性自愈（LC 引导无条件展示与存量自愈均经 fei 2026-12-30 裁决同意）。

## Impact

- 代码：本 change 目录 `openspec/changes/fix-file-selector-permanent-fallback/`（proposal/design/tasks/specs 已建）、`src/utils/fileSelectorPolicy.ts`（新建）、`src/utils/fileSelectorPolicy.ios.ts`（新建）、`src/core/init/resetFileSelector.ts` + `resetFileSelector.ios.ts`（新建，与策略常量分开导出）、`src/components/common/ChoosePath/index.tsx`、`src/screens/Home/Views/Setting/settings/Basic/IsUseSystemFileSelector.tsx`、`src/core/init/index.ts`（双端共用，加一行调用，Android 为空函数）、`src/config/constant.ts`、`src/lang/zh-cn.json` / `zh-tw.json` / `en-us.json`、`test/lang/keys.test.ts`（新建）。文档同步：`AGENTS.md:38` 平台扩展清单与 `spec/design.md` 平台差异表新增两个 `.ios.ts` 文件；`AGENTS.md:133` 测试文件/用例数与 :135 tsc 错误数按实测更新或在报告中说明另行处理（AGENTS.md:18/208-218）；docs 登记的 openspec 版本 1.8.0 与实测 1.10.0 漂移，同步按实测更新或说明（见 tasks 0.5/6.4）。
- Android：用户可见行为、文案、落盘、日志与弹窗时机零变更（逐文件等价表见 design.md「Android 零变更逐文件核」；仅新增不可达的 iOS 文案键入包、常量对象新增属性、init 多 await 一个空 async 函数的微任务延迟）。
- 估算（R4 修订）：代码加文案加 openspec 约 0.5 人日，本地门禁、PR 与 CI 往返、文档同步与流程报告约 0.5 人日，真机三场景加回归约 0.5-1 人日，归档、issue 评论与发版收尾约 0.25 人日，合计约 1.75-2.25 人日，不含 fei 裁决与手动实证等待。执行顺序：本地门禁（tasks 4.1-4.6）全过先开 PR（base `main`，不直推），真机包取 PR 的 ios-build artifact，真机场景先存量升级（C）后直装/LC（A/B）防自愈标记污染；回滚分未合并关 PR、已合并 revert、已发版 revert 加 bump 新版本号发 hotfix 三档（见 design.md 回滚策略）。存量重置发版说明须注明该行为；单独小版本先行（fei 2026-12-30 裁决同意，本 PR 不发版、不改版本号，发版另行执行）。与治本替代方向的关系：本变更的 `err.code` 透出与 LC 文案是其 JS 侧先行件，LC 环境检测落地后可改条件展示。
- 裁决记录（fei 2026-12-30，方案 §7 四项全同意）：存量重置做、LC 文案 iOS 无条件展示、issue #9 发更正评论、单独小版本先行。
