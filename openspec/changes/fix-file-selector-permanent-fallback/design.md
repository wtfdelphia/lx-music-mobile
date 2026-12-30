## Context

根因链（main `c66a71c` 代码实查）：

1. `ChoosePath/index.tsx:55`：`common.useSystemFileSelector` 为 false（或 `dirOnly`）时 `show()` 直接走内置浏览器，不再尝试系统选择器。4 个调用点共用（自定义源 `ScriptImportExport.tsx:95`、备份 `Backup/ListImportExport.tsx:95`、歌单 `Mylist/MyList/ListImportExport.tsx:130`、FileSelect `FileSelect.tsx:30`），一处降级全局生效。
2. `ChoosePath/index.tsx:65-91`：`selectFile` 失败进 catch 弹确认框（文案键 `storage_file_no_select_file_failed_tip`，三语 `src/lang/*.json:484`），确认后 :88 `updateSetting({ 'common.useSystemFileSelector': false })` 永久落盘。`updateSetting` import 在 :14，只此一处使用。
3. 落盘：`src/core/common.ts:39-42` 更新状态并节流持久化（`common.ts:22` `throttleSaveSetting`，delay 100ms）；默认值 `src/config/defaultSetting.ts:15` 为 `true`，设置版本 `2.2`。
4. 弹窗来源未定：iOS 原生 `selectFile`（`UtilsModule.m:771-848`）唯一 reject 是 :846 `picker_present_failed`（3 秒呈现预算耗尽）；拷贝失败（delegate 内 `copyItemAtURL` 失败）、读失败（`toPath` 为空分支）、取消、上一选择器未结束全部 `resolve(null)` 不弹窗；系统层「无权限」在 delegate 之前。fei 的回退弹窗只可能来自呈现超时、then 回调内同步抛错（`onConfirm`/filter/toast 等）被 catch 误报，或 JS 包装层（`fs.ios.ts:73-78`）自身 reject。取证：设置 → 其他 → 日志查 `open document failed: <msg>`（`ChoosePath/index.tsx:79`）。
5. 开关已存在：`IsUseSystemFileSelector.tsx`，`Basic/index.tsx:35` 无门控渲染，三语文案键 362/363 行。fei 没找到原因待真机核实。

硬约束（AGENTS.md 原文）：:160「不引入任何 Android 行为变更（iOS 适配并入 main 后仍是硬约束）；触碰即停下确认」；:38「平台差异靠 Metro 的平台扩展解析（*.ios.ts / *.android.ts），业务代码不做 Platform.OS 分支散落」（已有 12 个平台扩展先例）；:51 OpenSpec 门禁（触发项含 :53/:54/:59）；:133-144 本地门禁 `npm test` + `npm run lint` + `openspec validate --all`（AGENTS.md:142；lint CI 仅 PR→dev 触发；README.md:159/`docs/tooling-sources.md:33` 另写 `--all --strict`，两条都跑）。另有 skills 门禁（:80-94：实现前 Bridge Plan、归档前 spec-compliance/verify、proposal/design 过 humanizer-zh）与文档同步纪律（:208-218），任务见 tasks.md 第 0/6 节。

## Goals / Non-Goals

Goals：

- iOS 选择器失败仅本次降级，下次仍先尝试系统选择器，LC 环境修好后立即受益。
- 存量已被被动降级的 iOS 用户升级后自动恢复一次（fei 2026-12-30 裁决同意）。
- 失败弹窗明示本次降级、带错误码、给恢复与 LC 引导（LC 引导 iOS 无条件展示，fei 2026-12-30 裁决同意）。
- Android 行为与文案零变更。

Non-Goals：

- 原生 picker 改造（现代 init 在 LC 下被 swizzle 等价、零收益，已证伪不做；原生 reject 错误透出 `picker_copy_failed` 等另案）。
- `getenv("LC_HOME_PATH")` 环境检测条件引导（另案；本变更 LC 文案 iOS 无条件展示，fei 已裁决同意）。
- `E_WRONG_DIR` 透出、URL 导入/分享打开 fallback 入口（治本替代方向，另案）。
- 设置版本迁移（不动 `defaultSetting.version` / `migrateSetting`）。

## Decisions

### 3a 平台策略文件

新增 `src/utils/fileSelectorPolicy.ts` 与 `fileSelectorPolicy.ios.ts`，业务代码只以无后缀别名路径 import（`@/utils/fileSelectorPolicy`，同 `@/utils/fs`/`@/utils/exportPicker` 先例），不得写 `.ios` 后缀、不得新增 `Platform.OS` 分支；按策略布尔值分支有 `systemExportPicker` 先例（`listAction.ts:67` 等四处）：

- `persistFallbackOnFailure: boolean`——默认（Android）`true`，iOS `false`。
- `fallbackTipKey`——Android 用现有 `storage_file_no_select_file_failed_tip`，iOS 用新增专用键。
- `selectorTipKey`——Android 用现有 `setting_basic_use_system_file_selector_tip`，iOS 用新增专用键。
- `showErrorCodeInFallbackDialog: boolean`——iOS `true`，Android `false`（Android 弹窗文案不带错误码，保持原文案）。
- `callbackErrorAsFallback: boolean`——Android `true`（then 回调同步抛错保持现 catch 语义：弹回退框、确认后落盘），iOS `false`（只记日志、不误报）。无此门控，§3b 结构修正本身即 Android 行为变更，触 AGENTS.md:160。
- 文案键类型标 `keyof Message`（`src/lang/index.ts`，三语公共键），两文件均以 `import type { Message } from '@/lang'` 引入（值 import 会把 lang 模块拉进策略文件求值链，Android 侧多一层副作用面）。tsc 现状红：main 实测 80 errors，AGENTS.md:135 登记的 21 已漂移（方案 v2.3 的 21 口径以此实测为准修正）、无 CI（AGENTS.md:146 明言未进 CI 因当前红），只作编辑期提示；三语同步靠 vitest 用例兜底（主兜底不变），tsc 计数仅辅助自查、非门禁。
- 两文件五项导出逐项同名同类型标注（布尔标 `: boolean` 防字面量收窄、文案键标 `: keyof Message`）。不得从基名文件 import 共享类型/值到 `.ios.ts`：Metro 在 iOS 上把 `./fileSelectorPolicy` 解析回 `.ios.ts` 自身，值 import 成自引用环；`import type` 虽会被擦除也易误导维护者，一律不写。
- 解析口径（实查）：`metro.config.js` 只加 `extraNodeModules.buffer`，平台扩展走 Metro 默认 resolver——iOS 命中 `.ios.ts` 优先于基名，Android 无 `.android.ts`/`.native.ts` 时回退基名 `.ts`；`babel.config.js` 的 module-resolver 对 `@` 别名只做前缀替换、不解析扩展（相对 import 原样保留），最终平台选择只在 Metro。`tsconfig.json` 无 `moduleSuffixes`（AGENTS.md:146 登记的实验未落地）、继承 `@react-native/typescript-config` 的 `moduleResolution: bundler`，`@/*` paths 指向 `src/*`：tsc 把 `@/utils/fileSelectorPolicy` 解析到基名文件，`.ios.ts` 作为独立文件被检查，但**不校验两文件导出面一致**（iOS 缺导出 tsc 不报错、运行时为 undefined）。故门禁须加导出名集合比对（tasks 4.5）与 Metro 双端打包 sourcemap 平台文件核查（tasks 4.6）。基名文件存在即不新增 Cannot find module 错误（同 `exportPicker.ts` 头注释口径；`toast` 无基名是既有 tsc 错误来源之一，本方案不重蹈）。

备选否决：双平台都不落盘（改 Android 行为，违反 AGENTS.md:160）；`Platform.OS === 'android'` 分支（违反 AGENTS.md:38）。

### 3b ChoosePath 结构修正

- 按 `callbackErrorAsFallback` 分结构（布尔策略分支，非 `Platform.OS`）：Android（true）保持现链 `void selectFile(...).then(onOk).catch(onErr)` 原样、无链尾 catch——onOk 同步抛错（`onConfirm`、filter 判断、toast、`file.data` 访问等）仍进 `onErr` 弹回退框，`onErr` 自身抛错仍为未处理 rejection，弹窗/日志时机与现版同为 catch 微任务。iOS（false）走 `void selectFile(...).then(onOk, onErr).catch(err => log.error(...))`，`onErr` 只接 `selectFile` 自身 reject，onOk 同步抛错只记日志不误报；`handleImportLocalFile`（`UserApiEditModal/action.ts:16-24`）自带 `readFile().then().catch()` 异步兜底，其异步业务异常不进此链。统一链加 try/catch 转发会改变 Android 弹窗微任务时机与未处理 rejection 语义，不采用。
- `onErr` 内部结构双端不变：先查 `isUnmounted`、再记日志、再 `void confirmDialog(...).then(...)`（不 return 该 promise，确认回调内 toast/`updateSetting`/`handleOpenExternalStorage` 的抛错与现版一样不进外链 catch）。
- 日志门控：Android 只写现行一行 `log.warn('open document failed: ' + err.message)`（`ChoosePath/index.tsx:79`），不访问 `err.code`、不加链尾日志——日志经设置→其他→日志用户可见（`src/utils/log.ts` 落 `error.log`），改级别/内容/条数即 Android 可见变更，触 AGENTS.md:160。iOS 日志可带 code/message（安全访问，err 为 null/字符串时不二次抛错遮蔽弹窗）。
- 弹窗门控：`err.code`（无 code 退 `err.message`，安全访问）仅当 `showErrorCodeInFallbackDialog` 为 true（iOS）追加；Android 弹窗为 `t(fallbackTipKey)` 原文案、不带码。确认后 `persistFallbackOnFailure` 为 true 才 `updateSetting` 落盘且顺序不变（先落盘、后 `handleOpenExternalStorage`）；`updateSetting` import 保留。

### 3c iOS 专用文案键（三语；LC 引导 iOS 无条件展示，fei 2026-12-30 裁决同意）

- 新增失败文案键 `storage_file_no_select_file_failed_tip_ios`（键名定版，不再用「如」）：本次降级明示、设置恢复指引、LC「修复文件导入」引导。现有双端键不动。
- 新增 tip 专用键 `setting_basic_use_system_file_selector_tip_ios`（键名定版）：内容为**原 tip 全文加恢复句**（三语各以本语原 tip 为底），只写追加句 iOS 用户看不到原说明。追加句若写进共用键会显示给 Android，触 AGENTS.md:160。
- `IsUseSystemFileSelector.tsx` 现直接 `t('setting_basic_use_system_file_selector_tip')` 只显示一个键，改为从策略文件取 `selectorTipKey`。
- 三语必须都加：`keyof Message` 只含公共键，缺一语类型层面报错但无门禁；运行时 `getMessage`（`src/lang/i18n.ts`）缺键兜底 `zh_cn`、再缺为空串。

### 3d 存量自愈（仅 iOS，独立标记键；fei 2026-12-30 裁决同意）

- 不动 `defaultSetting.version` / `migrateSetting`：版本迁移漏 ≤2.1 直跳升级者，且两文件与上游逐行相同，抢占 2.3 下次同步撞号。
- 标记键常量加在 `src/config/constant.ts:42` 的 `storageDataPrefix`，定版为 `useSystemFileSelectorResetV1: '@use_system_file_selector_reset_v1'`（属性名与存储值都写死，不再用「如」），读写走 `src/plugins/storage.ts` 的 `getData` / `saveData`。标记不能放 setting 对象，`mergeSetting`（`src/config/setting.ts:15`）只遍历已有键、未知键丢弃。
- 重置模块定版路径 `src/core/init/resetFileSelector.ts` + `resetFileSelector.ios.ts`（init 域内，避免 `src/utils/` 反向 import `src/core/common` 的层级倒置与潜在环），导出签名双文件一致：`resetFileSelectorOnce: () => Promise<void>`。基名文件零 import、空 async 实现（Android bundle 不带 storage/setting 依赖）；`.ios.ts` 才 import `updateSetting`/`getData`/`saveData`/`settingState`/`storageDataPrefix`/`log`。两文件同样不互 import（Metro 自引用环，见 §3a），导出名一致靠 tasks 4.5 比对。
- 接线点 `src/core/init/index.ts:41-42`：`await initSetting()` 与 `bootLog('Setting inited.')` 之后加 `await resetFileSelectorOnce()`（保 bootLog 顺序），import 用 `@/core/init/resetFileSelector` 无后缀别名；此时 store 已由 `common.ts:31` 写好。`init/index.ts` 双端共用，Android 为空函数，仅多一个微任务延迟。
- iOS 顺序防杀进程窗口：① `updateSetting({ 'common.useSystemFileSelector': true })`（节流落盘 100ms，非立即写）；② `await saveData(storageDataPrefix.setting, settingState.setting)` 立即落盘（`storageDataPrefix.setting` 即 `'@setting_v1'`，`constant.ts:43`；`settingState` 为 `@/store/setting/state` 默认导出）；③ 最后写标记。先写标记则节流落盘前被杀会标记已在、设置仍 false、永不重置。
- 重置函数与策略常量分开导出（独立模块成对新建，同 `exportPicker.ts`/`exportPicker.ios.ts` 先例——基名缺失会新增 tsc Cannot find module 错误），避免策略文件被 import 带副作用。标记值写 `true`（`saveData` JSON 序列化、`getData` 读回）。
- 重置全程 try/catch 只记日志、不向上抛：`getData`/`saveData` 失败（`src/plugins/storage.ts:46-73` 均 throw）不得阻断启动（`init` reject 会走 `src/app.ts` 初始化失败退出路径）；失败时不写标记，下次启动重试。
- 杀进程保证的串行假设须明示：`src/config/setting.ts:110` init 时 `void saveData(...)` 未 await，与重置的落盘/写标记并发；保证依赖 AsyncStorage iOS 串行 methodQueue（`@react-native-async-storage/async-storage` ~2.1.2）使三笔写按发起顺序落盘。实施时核该版本串行队列证据并记录；无保证则须先串行化 init 落盘再写标记（共享文件改动另行说明 Android 影响）。
- 取舍：无法区分主动关与被动降级。iOS 内置浏览器只能看沙盒，主动长期关闭几乎无收益，存量 false 绝大多数是被动降级；误伤者手动再关一次，标记保证只重置一次。发版说明注明。

### 3e issue #9 更正评论

补评论：开关实际已存在（设置→基本设置「使用系统文件选择器」），「无 UI 恢复入口」不成立；缺陷本体不变。fei 2026-12-30 裁决同意发更正评论。

### Android 零变更逐文件核（AGENTS.md:160）

等价口径：用户可见行为、文案、落盘、日志内容/级别/条数、弹窗时机不变；不要求指令级零差异（新增常量求值、微任务延迟不计）。

| 文件 | Android 侧 | 等价依据 |
|---|---|---|
| `fileSelectorPolicy.ts` | `persist=true`、`showError=false`、`callbackError=true`、失败/tip 键为现有双端键 | 值与现硬编码一致；`import type` 零运行时副作用 |
| `fileSelectorPolicy.ios.ts` | 不入 Android bundle | Metro Android 无 `.android`/`.native` 回退基名（tasks 4.6 sourcemap 核） |
| `ChoosePath/index.tsx` | 原 `.then(onOk).catch(onErr)` 链、无链尾 catch；日志现行一行；弹窗 `t(现有键)` 不访问 `err.code`；确认后先落盘后开内置浏览器；`void confirmDialog` 内层语义不变 | §3b 分结构门控 |
| `IsUseSystemFileSelector.tsx` | `selectorTipKey` 为现有 tip 键 | 仅字面量换变量 |
| `resetFileSelector.ts` | 空 async、零 import | 不读/写 storage、不写标记 |
| `resetFileSelector.ios.ts` | 不入 Android bundle | 同策略文件 |
| `src/core/init/index.ts` | 多 `await` 空函数一行 | bootLog 顺序不变，仅微任务延迟 |
| `src/config/constant.ts` | `storageDataPrefix` 新增一属性 | 全仓无 `Object.keys/values/entries(storageDataPrefix)` 迭代（实查 grep 无命中），Android 代码不读该属性 |
| `src/lang/*.json` | 新增两 iOS 键入包但不可达 | Android 策略键指向现有键；现有键文案原样（tasks 4.5 diff 核） |
| `test/lang/keys.test.ts`、openspec/文档 | 无运行时代码 | — |
| `defaultSetting.ts`/`migrateSetting.ts`/原生 | 不改 | diff 核 |

## 回滚策略

分支 `fix/issue9-file-selector-fallback` 以 `origin/main`（c66a71c）为 base，PR base 为 `main`，禁止直推 main；push、开 PR、合并、归档提交均仅在 fei 明确要求时（AGENTS.md:192）。真机包来自 PR 的 ios-build artifact（`ios-verify.yml` push 只触发 main/dev-ios/master，功能分支靠 PR 触发），故顺序为本地门禁→开 PR→CI 产包→真机→合并，不能真机后再开 PR。回退分三档：未合并时关 PR 或在分支修复，main 不受影响；已合并未发版时 revert 合并提交；已发版时 revert 后必须再 bump 新版本号发 hotfix——`release.yml` 在 package.json 版本 tag 已存在时跳过构建，单纯 revert 不产生新包。存量自愈标记回滚后被旧版忽略，不需清理；开关状态以回滚时落盘值为准。发版出问题时同步更正 issue #9 与发版说明。

## Risks / Trade-offs

- 弹窗来源未定（呈现超时 vs 同步抛错），待日志取证；不影响本变更成立，`err.code` 透出后可区分。真机验收须注意：LC fix 关时拷贝失败走原生 resolve(null) 静默返回、不弹窗（已知原生缺口，另案 `picker_copy_failed`），健康直装下唯一 reject 是呈现预算耗尽、无可靠手动构造法；失败弹窗验收以实际出现的弹窗为准，未出现时用临时注入 reject 的测试构建补验或由 fei 接受未验证，不得把没构造出来记为通过（tasks 5.1/5.2）。
- 存量自愈标记按容器隔离（直装与 LC guest 各一份），同一容器新版启动过一次标记即写；真机场景顺序必须先 5.3 后 5.1/5.2，或删容器重构，否则 5.3 失效（tasks 5.0）。杀进程真机项只能证明落盘持久，100ms 节流窗口顺序靠代码顺序与 AsyncStorage 串行队列证据判定。
- 开关 LC guest 真机可见性未验证；fixFilePickerNew 单独开启是否足够待手动实证；fei 的 LC 版本是否 ≥3.8.0 未确认（#1430 修复进 3.8.0 已核实，commit `aa7273f` 为 tag 祖先）。
- Android 存量 false 保持不变无真机验证时标注未验证（空实现，风险低）。
- 存量重置误伤主动关用户一次，靠发版说明与手动再关兜底。
- LC 引导文案 iOS 无条件展示，非 LC 的 iOS 用户也会看到该句，fei 2026-12-30 裁决接受。
- tsc 基线已漂移（main 实测 80 vs AGENTS.md:135 登记 21），不得以 21 判定新增错误；三语同步以 vitest 用例为门禁兜底。tsc 不校验平台文件对导出面一致（§3a），靠导出名比对与双端打包核查补位。
- `openspec validate --all` 覆盖全部 active change（另有 `add-ios-local-library`、`sync-upstream-v192`）与全部 specs，失败须区分本 change 与既有问题；审计副本未同步回 worktree 前，validate 结果只证明 worktree 旧版工件，不证明副本。

## 裁决记录（fei 2026-12-30，方案 §7 四项全同意）

1. §3d 存量重置——做。
2. §3c LC 文案 iOS 无条件展示（不等 LC_HOME_PATH 检测）——同意。
3. §3e issue #9 补更正评论——补。
4. 单独小版本先行（与治本替代方向无依赖，且是其实证前置）——同意；本 PR 不发版、不改版本号，发版在合并与真机验收后另行执行（tasks 6.2）。

## 验证计划（摘要，任务见 tasks.md）

本地门禁 `npm test`（`vitest run`）、`npm run lint`（`eslint . --ext .js,.jsx,.ts,.tsx`）、`openspec validate --all` 与 `--all --strict`（AGENTS.md:142/235 与 README/tooling 口径并跑，本 change 问题清零、既有问题与基线比对），与下述 Metro 双端打包加 sourcemap 平台文件核查（AGENTS.md:138，命令同 ios-verify js-verify job 加 `--sourcemap-output`，输出落 /tmp）、tsc 辅助自查（以实施前归一化基线错误清单逐条 diff、非只比总数）及范围核查（tasks 4.1-4.6）全过才开 PR。环境前置：非交互 SSH 须先加载 nvm 才有 node/openspec，`node_modules` 不完整须先 `npm ci`（tasks 0.5）。新增 `test/lang/keys.test.ts` 三语键集一致断言（现状三语各 693 键一致，落地即绿，`npm test` 在 ios-verify CI 内）。发版前手动实证（fei，非实施阻塞、未做须标注）：重开开关、LC 开「修复文件导入」完全退出重进重测 .js、日志取证。真机包取 PR 的 ios-build artifact；场景顺序先 C 后 A/B（标记污染，tasks 5.0）：C 存量 false 升级（含手动关不重复重置、≤2.1 直跳用 v1.9.2.1 旧包构造、杀进程只验落盘持久）、A SideStore 直装（成功/取消/手动开关，失败弹窗无可靠构造法时按 tasks 5.1 补验）、B LC guest fix 开/关（fix 关可能静默 resolve(null)，判定标准见 tasks 5.2）。回归备份/歌单/FileSelect（元数据编辑选封面图）三调用点成功路径。Android 无设备时标注未验证，替代证据与放行由 fei 裁决。

估算（R4 修订，含流程与真机全程）：代码加文案加 openspec 约 0.5 人日；本地门禁、PR 与 CI 往返、文档同步与三份流程报告约 0.5 人日；真机三场景加回归约 0.5-1 人日（≤2.1 旧包构造与失败弹窗补验是主要变量）；归档、issue 评论与发版收尾约 0.25 人日。合计约 1.75-2.25 人日，不含 fei 裁决与手动实证等待。
