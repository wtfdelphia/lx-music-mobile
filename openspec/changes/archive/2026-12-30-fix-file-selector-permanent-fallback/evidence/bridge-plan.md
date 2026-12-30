# Bridge Plan：fix-file-selector-permanent-fallback（issue #9）

日期：2026-12-30。裁决：fei 方案 §7 四项全同意（存量重置做、LC 文案 iOS 无条件展示、issue 更正评论、单独小版本先行；本 PR 不发版、不改版本号、不合并）。

## 范围

- 平台策略双文件 `src/utils/fileSelectorPolicy.ts` / `.ios.ts`（五导出：persistFallbackOnFailure、showErrorCodeInFallbackDialog、callbackErrorAsFallback、fallbackTipKey、selectorTipKey）。
- `ChoosePath/index.tsx` 按 callbackErrorAsFallback 分结构；iOS 失败仅本次降级不落盘、弹窗带 err.code、业务同步抛错不误报；Android 原链/原日志/原文案/原落盘。
- iOS 专用三语文案键两枚（失败 tip 含本次降级明示+设置恢复指引+LC「修复文件导入」引导无条件展示；开关 tip 为原 tip 全文+恢复句），开关组件改取 selectorTipKey。
- 存量自愈：constant 标记键 `useSystemFileSelectorResetV1`、resetFileSelector 双文件、init 接线（initSetting + bootLog 之后）。
- `test/lang/keys.test.ts` 三语键集一致用例。
- openspec 四工件裁决回写、本 evidence、issue #9 更正评论、PR（base main）。

## 非目标

- 原生 picker 改造、LC_HOME_PATH 环境检测、E_WRONG_DIR 透出、URL 导入 fallback（另案）。
- defaultSetting.version / migrateSetting 不动；Android 任何行为/文案/日志变更；发版与版本号；合并 PR；关闭 issue。

## 高风险项

- Android 零变更（AGENTS.md:160）：ChoosePath 分结构、日志行、弹窗不访问 err.code、落盘顺序逐项门控；以 diff 核查 + Android bundle sourcemap 核查兜底，无 Android 真机时标注未验证。
- 存量重置杀进程窗口：顺序 updateSetting → await saveData(setting) 立即落盘 → 写标记；依赖 AsyncStorage iOS 串行 methodQueue（证据见 async-storage-serial-queue.md）。saveData 为复合操作（removeData+multiSet）非单 op 原子，init 未 await 落盘与重置并发的残余风险在证据文件中明示；updateSetting 的 100ms 节流落盘随后以 true 再写一遍。
- 平台文件对导出面 tsc 不校验：grep 导出名比对 + Metro 双端 sourcemap 核查。
- 文案 zh-tw/en-us 为人工翻译未机翻直入，PR 中请 fei 过目。

## 影响面证据

- ChoosePath 4 调用点共用（自定义源/备份/歌单/FileSelect），一处修复全局生效（design Context）。
- 开关组件已存在（Basic 无门控渲染），issue「无 UI 恢复入口」不成立，更正评论说明。
- tsc 基线 main 实测 80 errors（归一化清单 /tmp/tsc-baseline-normalized.txt，实施机本地），AGENTS.md 登记 21 已漂移，不以 21 为基线。
- openspec validate --all 与 --all --strict 基线均 14 passed / 0 failed（2026-12-30，openspec 1.10.0，node v24.14.1；.nvmrc 为 v22、CI 用 v22，差异注明）。

## 必跑验证

- npm test、npm run lint、openspec validate --all、openspec validate --all --strict。
- tsc 归一化与基线逐条 diff 无新增。
- 范围核查：Android 零变更 diff、新增行无 Platform.OS、平台文件对导出名比对、现有双端文案键原样、defaultSetting/migrateSetting/原生未改。
- Metro 双端 bundle + sourcemap 平台文件核查（iOS 含两 .ios.ts，Android 含两基名且不含 .ios.ts）。
- keys 用例故意删一语一键试红再还原。
- PR CI：ios-verify（js-verify/ios-build/simulator-smoke/android-regression），红项修复再推。

## 停止条件

- AsyncStorage iOS 串行队列查不到证据 → 停下报 fei，不继续 3.3（已查到，见证据文件）。
- 任一门禁红且非既有基线问题 → 修复后再开 PR，不带红开 PR。
- 触碰 Android 行为变更 → 停下确认（AGENTS.md:160）。
- 真机项 0.2/0.3/0.4 与第 5 节场景非本 PR 阻塞，未验证项在 PR 明示，等 fei 真机。

## 未验证（非阻塞，标注）

- 0.2 LC「修复文件导入」单独开启是否足够、0.3 日志取证、0.4 LC 版本 ≥3.8.0：待 fei 真机。
- 第 5 节真机三场景（存量升级/直装/LC）与三调用点回归：待 fei 用 PR ios-build artifact 验证，顺序先 C 后 A/B。
- Android 存量 false 保持：无设备，未验证，以 diff+bundle+空实现为替代证据。
