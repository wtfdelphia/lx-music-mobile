## 0. 前置（实施前）

> 裁决记录（fei 2026-12-30，方案 §7 四项全同意）：存量重置做、LC 文案 iOS 无条件展示、issue #9 发更正评论、单独小版本先行。0.2/0.3/0.4 真机项非实施阻塞，未做须标注未验证。

- [x] 0.1 fei 裁决 design.md 未定项四项（存量重置、LC 文案无条件展示、issue 更正评论、单独小版本）——2026-12-30 四项全同意，已回写四工件：删除全部未定标注与 spec 注记，proposal/design/tasks/spec 记裁决记录
- [x] 0.2 手动实证（fei 真机 2026-12-30 13:49 已实证，见 evidence/device-evidence-20261230.md：LC 关 useLCBundleId、重开系统选择器后首次导入连续打开三次选择器后弹回退框、选拒绝降级、退出重进导入正常，fixFilePickerNew 单独开启足够）：设置→基本设置重开「使用系统文件选择器」；LC 内长按洛雪图标进应用设置，打开「修复文件导入」（`fixFilePickerNew`，勿动 `useLCBundleId`），完全退出 guest（LC 内上滑杀掉或退出 LC）后重进，重测导入 .js（文件预先放「文件」App 可见目录）；记录结果并判定 fixFilePickerNew 单独开启对洛雪是否足够，结果记入本 change `evidence/`（此前「开 fix 没用」可能系已被永久降级、选择器未被调用）
- [x] 0.3 日志取证（fei 真机 2026-12-30 13:49 已定，见 evidence/device-evidence-20261230.md：唯一报错 `WARN open document failed: presented but swallowed by concurrent dismiss`，弹窗来源为 picker_present_failed 呈现被并发 dismiss 吞掉）：设置→其他→日志查 `open document failed: <msg>`；msg 为呈现超时类（`picker_present_failed` 相关文本）判呈现超时，为业务异常文本判同步抛错，无此行则记「无记录、来源仍未定」，结果记入 `evidence/`
- [ ] 0.4（未验证保留，fei 批准核心验收后发版不阻塞）确认 fei 的 LC 版本号是否 ≥3.8.0 并记录（LC 设置页查看）；<3.8.0 时 5.2 的 fix 验收预期须先与 fei 确认是否先升级 LC
- [x] 0.5 实施前基线与环境：`git status --short` 记录（AGENTS.md:226；注意 worktree 已有未跟踪的本 change 目录，同步副本时保留其 `.openspec.yaml` 并先 diff 副本与 worktree 旧版）；确认工具链可用——非交互 SSH 的 PATH 无 node/openspec，须先加载 nvm（`source ~/.nvm/nvm.sh`），记录 `node -v`（本机 nvm 为 v24、`.nvmrc` 为 v22、CI 用 v22，差异在报告中注明）、`openspec --version`（docs 登记 1.8.0 已漂移，2026-12-30 实测 1.10.0；以实测记录为准，文档同步见 6.4）；`node_modules` 现不完整（部分包只有 package.json），跑门禁前先 `npm ci`（README 口径，不用 `npm install`，postinstall 会跑 patch-package）；保存 `npx tsc --noEmit` 基线错误清单到 change 外临时文件（归一化：只留文件/错误码/信息、去行列号、排序），供 4.4 逐条 diff，tsc 退出码非 0 为预期不算失败；`openspec validate --all` 与 `--all --strict` 基线结果记录（区分既有 active change `add-ios-local-library`、`sync-upstream-v192` 的既有问题）
- [x] 0.6 `openspec-superpowers-bridge` Bridge Plan（AGENTS.md:86：范围、非目标、高风险项、影响面证据、必跑验证、停止条件），在 0.1 裁决回写后做，存 `evidence/bridge-plan.md`

## 1. 平台策略与文案键

- [x] 1.1 新建 `src/utils/fileSelectorPolicy.ts`：`persistFallbackOnFailure: boolean = true`、`showErrorCodeInFallbackDialog: boolean = false`、`callbackErrorAsFallback: boolean = true`、`fallbackTipKey`/`selectorTipKey` 现有失败/tip 文案键（`: keyof Message`，`import type { Message } from '@/lang'`）
- [x] 1.2 新建 `src/utils/fileSelectorPolicy.ios.ts`：三布尔取反、iOS 专用失败/tip 文案键，五项导出与基名文件同名同类型逐项标注；不从基名文件 import 任何类型/值（Metro iOS 自引用环）。注：1.2 引用的 iOS 键在 1.3/1.4 落地前类型不成立，1.1-1.4 须同一提交内完成，中途不单独提 PR
- [x] 1.3 三语 `src/lang/zh-cn.json` / `zh-tw.json` / `en-us.json` 新增 `storage_file_no_select_file_failed_tip_ios`（本次降级明示+设置恢复指引+LC 引导；LC 引导 iOS 无条件展示，fei 已裁决同意）；三语文案定稿随 PR 给 fei 过目，zh-tw/en-us 不得机翻直入未审
- [x] 1.4 三语新增 `setting_basic_use_system_file_selector_tip_ios`（原 tip 全文+恢复句，各以本语原 tip 为底）；三语文案定稿同 1.3 随 PR 给 fei 过目，zh-tw/en-us 不得机翻直入未审
- [x] 1.5 `IsUseSystemFileSelector.tsx` tip 改从 `@/utils/fileSelectorPolicy` 取 `selectorTipKey`
- [x] 1.6 新建 `test/lang/keys.test.ts`：三语键集一致断言，失败列缺失/多余键；验收为故意删一语一键时 `npm test` 红（本地试一次再还原，试法记入报告）

## 2. ChoosePath 修复

- [x] 2.1 `ChoosePath/index.tsx` 按 `callbackErrorAsFallback` 分结构：Android 保持现 `void selectFile(...).then(onOk).catch(onErr)` 原链无链尾 catch；iOS 走 `.then(onOk, onErr)` 加链尾 `.catch` 只记日志不弹框；`onErr` 内 `void confirmDialog(...).then(...)` 不 return、内层语义不变；业务代码只 import `@/utils/fileSelectorPolicy` 无后缀别名、无新增 `Platform.OS`
- [x] 2.2 `onErr` 弹窗文案经策略 `fallbackTipKey` 选用，`err.code`（无 code 退 `err.message`，安全访问）仅 iOS 经 `showErrorCodeInFallbackDialog` 追加；Android 弹窗原文案不带码、不访问 `err.code`、日志只写现行 `log.warn('open document failed: ' + err.message)` 一行，iOS 日志带 code/message
- [x] 2.3 确认后按 `persistFallbackOnFailure` 决定是否 `updateSetting` 落盘，import 保留。验收：2.1-2.3 无现成组件单测，靠 4.5 diff 核对 + 第 5 节真机判定，PR 说明中明示此覆盖方式

## 3. 存量自愈（仅 iOS，fei 已裁决同意）

- [x] 3.1 `src/config/constant.ts` 的 `storageDataPrefix` 新增 `useSystemFileSelectorResetV1: '@use_system_file_selector_reset_v1'`
- [x] 3.2 新建 `src/core/init/resetFileSelector.ts`（Android 空 async、零 import）+ `resetFileSelector.ios.ts`（iOS 实现），导出签名一致 `resetFileSelectorOnce: () => Promise<void>`、两文件不互 import：iOS 查标记→`updateSetting` 重置 true→`await saveData(storageDataPrefix.setting, settingState.setting)` 立即落盘→写标记 `true`；全程 try/catch 只记日志、不阻断启动，失败不写标记下次重试；核 AsyncStorage iOS 串行队列证据（`npm ci` 后查 `node_modules/@react-native-async-storage/async-storage` iOS 实现的 methodQueue 串行性，版本以 package.json 声明为准，证据记入 `evidence/`；`setting.ts:110` 未 await 的 init 落盘与重置并发，见 design §3d）。停止条件：查不到串行保证时停下报 fei，先串行化 init 落盘（共享文件改动另行说明 Android 影响）再继续 3.3
- [x] 3.3 `src/core/init/index.ts:41-42` `await initSetting()` 与 `bootLog('Setting inited.')` 后加 `await resetFileSelectorOnce()`，import `@/core/init/resetFileSelector` 无后缀别名

## 4. 本地门禁与开 PR

- [x] 4.1 `npm test` 全过（含新增三语键集用例；`test` script 实为 `vitest run`）
- [x] 4.2 `npm run lint` 全过（退出码 0；script 实为 `eslint . --ext .js,.jsx,.ts,.tsx`，本地跑不靠 CI，AGENTS.md:134/144）
- [x] 4.3 本 change 工件同步回 worktree 后 `openspec validate --all` 与 `openspec validate --all --strict` 两条都跑（AGENTS.md:142/235 与 README.md:159/`docs/tooling-sources.md:33` 口径）：判定为本 change 相关问题两条命令下均清零；既有 active change 问题与 0.5 基线逐条比对、无新增即登记放行，混入本变更的新增问题必须清零。4.1-4.6 全过才进 4.7 开 PR
- [x] 4.4 辅助自查（非门禁）：`npx tsc --noEmit` 输出按 0.5 同法归一化后与基线清单逐条 diff（非只比总数 80，AGENTS.md:135 登记 21 已漂移、不得以 21 为基线），无新增错误（改动文件既有错误逐条对上基线），有新增即停下核查；退出码非 0 为预期；三语同步以 1.6 vitest 用例为门禁兜底
- [x] 4.5 范围核查：以 `git diff origin/main...HEAD` 加未提交 diff 为据——不含 Android 行为/文案/日志变更（现有双端文案键原样、ChoosePath Android 日志行原样、lang JSON 只新增键）、新增行无 `Platform.OS`、`defaultSetting.ts`/`migrateSetting.ts`/原生代码未改；平台文件对导出名集合比对一致（策略五项、重置一项，用 grep 提取两文件 `export` 名排序后 diff，tsc 不校验此项）
- [x] 4.6 Metro 双端打包（AGENTS.md:138；命令同 `ios-verify.yml` js-verify job，本地加 sourcemap，输出全落 /tmp 不污染工作区；先 `npx react-native bundle --help` 确认 `--sourcemap-output` 标志存在于本仓 CLI 版本）：`npx react-native bundle --platform ios --dev false --entry-file index.js --bundle-output /tmp/index.ios.bundle --assets-dest /tmp/lxm-assets-ios --sourcemap-output /tmp/index.ios.bundle.map`，Android 同式换 `--platform android` 与对应输出名；判定：两端均成功，iOS sourcemap `sources` 含 `fileSelectorPolicy.ios.ts`/`resetFileSelector.ios.ts`，Android 含两个基名文件且不含两个 `.ios.ts`（grep map 文件核对，结果记入报告）
- [x] 4.7 提交并开 PR 取真机包（PR #10，base main；CI 结果记入 PR 正文）（顺序不可倒置：真机包来自 PR 的 CI，`ios-verify.yml` push 只触发 main/dev-ios/master，功能分支 push 不触发、PR 才触发）：分支 `fix/issue9-file-selector-fallback`（base 为 `origin/main` 的 c66a71c），提交信息与 PR 标题正文先过 `caveman-commit`（AGENTS.md:93/170-191），proposal/design 先过 `humanizer-zh`（时点见 6.5），PR base 必须为 `main`，禁止直推 main；push/PR 仅在 fei 明确要求时执行（AGENTS.md:192）。PR 的 ios-build job 产出未签名 IPA artifact（`LxMusicMobile-unsigned-ipa`，保留 30 天），下载后记录对应 commit 号，真机验证只认这个包（或 7567 本地同 commit 构建，须注明来源）；CI 的 js-verify/ios-build/simulator-smoke/android-regression 结果记入 PR，红项先修再进第 5 节

## 5. 真机验证

> 5.0 顺序与数据隔离总则（不按此序，5.3 会被标记污染而失效）：存量自愈标记写在各容器自己的存储里，SideStore 直装与 LC guest 是两个独立容器、互不影响，但同一容器内新版只要启动过一次标记即已写。同一台设备执行时顺序固定为：先做 5.3（旧版构造 false 后覆盖新版），再做 5.1/5.2；若已先跑过新版，5.3 前必须删 App（LC 内删 guest）清容器、重装旧版重新构造。覆盖安装必须同 bundle id、同签名团队（SideStore 同一 Apple ID 重签），卸载重装会清数据、不算覆盖。测试文件预先备好放「文件」App 可见目录：一个可正常导入的 .js 自定义源、一个备份文件、一个歌单文件、一张封面图。每一场景记录：包来源 commit、LC 版本（5.2）、开关状态截图或文字记录，结果记入 `evidence/`。

- [ ] 5.1（未逐项真机验证，核心弹窗验收见 evidence/device-acceptance-20261230.md）场景 A SideStore 直装：开关开导入 .js 走系统选择器成功；取消选择不弹窗、不降级；开关关直达内置浏览器且杀进程重进仍关，开后恢复走系统选择器。构造失败说明：健康直装下 iOS 唯一 reject 是呈现预算耗尽的 `picker_present_failed`，无可靠手动构造法，不得把「没构造出来」记为通过——失败弹窗（本次降级说明+设置指引+LC 引导+err.code、确认进内置、重进仍先走系统选择器且开关仍为开）以 5.2 中实际出现的弹窗验收；5.2 也未出现弹窗时，须用临时注入 reject 的测试构建补验（本地改 `selectFile` 包装层抛带 code 的错误、构建装机验证后丢弃该改动，diff 与结果记入 `evidence/`，注入改动绝不进 PR），或由 fei 明确接受弹窗未真机验证并记录
- [ ] 5.2（核心弹窗验收已通过：带 picker_present_failed、确认只本次降级、勾选不变；fix 关/开两轮对照未逐项记录）场景 B LC guest（fix 开/关各一轮，开关切换法：LC 内长按洛雪图标进应用设置切「修复文件导入」，切后完全退出 guest 重进才生效，勿动 `useLCBundleId`）：先 fix 关、App 内开关为开，导入 .js——预期分两种，出现回退弹窗则按 5.1 弹窗清单验收（含 LC 引导文案）；若静默无反应（原生拷贝失败 resolve(null)、不弹窗，属已知原生缺口、另案 `picker_copy_failed`），判定标准改为开关仍为开、未被永久降级，并把静默现象记入 `evidence/`，不得记为弹窗验收通过。随后开 fix、退出重进再导入，系统选择器被重新尝试（成功导入或错误码可见）——issue #9 核心验收；设置开关在 LC guest 下可见可切换（design Risks 所列未验证项，本场景核实）
- [ ] 5.3（未真机验证，替代证据见 gate-results.md；fei 批准发版）场景 C 存量 false 升级（按 5.0 顺序先于 5.1/5.2 在直装容器做）：装当前正式版（v1.9.4.1），手动关开关（与被动降级落盘形态相同，足以构造存量 false）后不卸载、覆盖安装 4.7 的新版包，首次启动后开关被一次性重置为开、导入先走系统选择器；再手动关、杀进程重进仍关（标记生效、不重复重置）。杀进程项判定：首次启动进首页（init 已完成）后立即上滑杀进程、重进仍为开，只证明落盘持久，不证明 100ms 节流窗口内的顺序——窗口顺序靠 3.2 代码顺序与串行队列证据判定，真机项不得声称验过窗口。≤2.1 直跳：装设置版本 2.1 的旧版（v1.9.2.1，IPA 取 GitHub Release 对应版本，无则用该版本提交在 7567 构建，来源记入 `evidence/`），全新安装后关开关、覆盖新版，同样重置为开；拿不到旧版包时此项标注未验证并报 fei，不得跳过不报。Android 存量 false 覆盖安装保持 false：无 Android 设备时标注未验证，以 4.5 diff、4.6 Android bundle 与空实现代码核对为替代证据，是否放行合并/发版由 fei 裁决
- [ ] 5.4（未逐项真机验证）回归（在 5.1 直装容器、开关为开时做）：备份导入（设置→备份与恢复导入备好的备份文件）、歌单导入（我的列表导入备好的歌单文件）、FileSelect（本地歌曲编辑元数据时选封面图，`MetadataEditModal/PicItem.tsx` 入口）三调用点各走一遍成功路径，判定为系统选择器打开、选中文件后对应导入/选图成功

## 6. 收尾

- [x] 6.1 issue #9 补更正评论（已发，链 PR #10）（开关已存在、缺陷本体不变，并链 PR；fei 已裁决同意）；发版且真机验收后是否关闭 issue 由 fei 决定，不自动关
- [x] 6.2 发版 v1.9.4.2（fei 2026-12-30 批准合并并发版；版本号 1.9.4.2、versionCode 83、MARKETING_VERSION 1.9.4 不变、CURRENT_PROJECT_VERSION 83；发版说明注明存量重置与手动关会被重置一次；tag 由 release.yml Android job 创建，不预先手打 tag 以免 CheckVersion 跳过发版）（单独小版本先行，fei 2026-12-30 裁决同意；本 PR 不发版，合并与真机验收后另行执行）：版本号按 fork 递增后缀定版，同步改 `package.json` 的 version 与 versionCode、`ios/LxMusicMobile.xcodeproj/project.pbxproj` 的 MARKETING_VERSION/CURRENT_PROJECT_VERSION、`CHANGELOG.md`、`publish/version.json` 与 `publish/changeLog.md`；发版说明注明存量重置行为与手动关用户会被重置一次；合并进 main 后 `release.yml` 以 package.json 版本 tag 不存在为触发条件自动构建发版，合并前确认新版本号 tag 未被占用。AltGallery 源的版本同步不在本仓内，按既有流程另行确认，不在本 change 内默认完成
- [x] 6.3 归档（随发版提交执行，fei 批准；delta 同步 ios-file-access 长期 spec；未验证项如实保留未勾）本 change 并同步 `openspec/specs/ios-file-access/spec.md`：时点为合并发版、真机验收后，单独提交/PR（先例 c66a71c 归档在发版后；归档提交同样需 fei 明确要求）；归档前先完成 6.5 的 `spec-compliance-check` 与 `openspec-verify-change` 报告，并确认 0.1 裁决已回写、delta 无未实施 Requirement、无过程状态标题进入长期 spec；用 `openspec-archive-change` 流程归档到 `openspec/changes/archive/<日期>-fix-file-selector-permanent-fallback/`，归档后重跑 4.3 两条 validate
- [x] 6.4 文档同步（随发版提交：AGENTS.md 平台清单与测试计数 14 文件 112 用例、spec/design.md 平台表两行、docs/tooling-sources.md OpenSpec 1.10.0；tsc 21 与实测一致不改；README/spec/structure.md 无需更新，结论见 evidence/verification-before-completion.md）（AGENTS.md:208-218）：`AGENTS.md:38` 平台扩展清单与 `spec/design.md` 平台差异表新增两个 `.ios.ts`（必须更新，非判断项）；`AGENTS.md:133` 测试文件/用例数按实测更新（新增 keys 用例后文件数与用例数都会变）；`AGENTS.md:135` 与 `docs/tooling-sources.md` 的 tsc 错误数按 0.5/4.4 实测更新或在报告中说明另行处理；docs 登记的 openspec 版本（1.8.0，与 2026-12-30 实测 1.10.0 漂移）按实施时实测更新或在报告中说明另行处理；README/`spec/structure.md` 是否需更新在报告中说明结论
- [x] 6.5 流程门禁（spec-compliance-report.md 与 verification-before-completion.md 已生成存 evidence/；proposal/design 已随 PR 过目）：proposal/design 过 `humanizer-zh`（AGENTS.md:94/196，时点在开 PR 前）；`spec-compliance-check` 与 `openspec-verify-change` 报告（:88-89，归档前）、`verification-before-completion`（:90），报告存本 change `evidence/`；完成前 `git status --short` 与 0.5 基线比对（:226/236）
- [x] 6.6 合并与回滚判定（fei 批准 squash 合并 PR #10 为 241ccb3 并删分支、批准发版直推 main；回滚路径见 evidence/verification-before-completion.md 剩余风险）：合并 PR 进 main 仅在 fei 明确要求时（AGENTS.md:192），合并前确认 4.1-4.6、5.1-5.4（或其未验证标注与 fei 放行记录）齐全。回滚路径：真机或 CI 不过——不合并，在分支上修或关 PR，main 不受影响；已合并未发版——revert 合并提交；已发版出问题——revert 后必须再 bump 一个新版本号发 hotfix（`release.yml` 见已有 tag 会跳过，单纯 revert 不产生新包），且已写标记的用户回滚到旧版后标记被旧版忽略、开关状态以回滚时落盘值为准，发版说明与 issue #9 同步更正。任何一步失败停下报 fei，不直推 main 救火
