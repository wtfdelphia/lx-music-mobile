# 本地门禁结果（tasks 4.1-4.6，2026-12-30，7567 worktree）

环境：node v24.14.1（.nvmrc v22、CI 用 v22，差异注明）、openspec 1.10.0（docs 登记 1.8.0 已漂移，文档同步见 tasks 6.4）。
注：初跑时 node_modules 不完整（git 依赖 react-native-track-player 的 prepare 未产出 lib/），lint 39 / tsc 80 均为该假象；经 Clash 重跑 `npm ci` 补全后下述结果与 AGENTS.md 登记口径一致（lint 绿、tsc 21）。

- 4.1 `npm test`：退出码 0，14 文件 112 用例全过（新增 test/lang/keys.test.ts 1 用例）。
  keys 试红：临时删 en-us 的 `storage_file_no_select_file_failed_tip_ios` 后 `npx vitest run test/lang/keys.test.ts` 退出码 1，报 `en-us 缺失键: storage_file_no_select_file_failed_tip_ios`；还原后 1 passed，en-us diff 仍仅新增 2 键。
- 4.2 `npm run lint`：退出码 0。
- 4.3 `openspec validate --all` 与 `--all --strict`：均 14 passed / 0 failed（基线同为 14/0，本 change 与既有 change 均无问题）。
- 4.4 `npx tsc --noEmit`：退出码 2（预期红），归一化清单（文件/错误码/信息、去行列、排序，存实施机 /tmp）当前 21 条，与 origin/main 基线 21 条逐条 diff 无差异、无新增。
- 4.5 范围核查：lang 三语 diff 仅新增 iOS 两键、现有双端键原样；新增行无 `Platform.OS`；defaultSetting.ts/migrateSetting.ts/原生未改；平台文件对导出名比对一致（策略五项、重置一项）；ChoosePath Android 路径保持原 `.then(onOk).catch(onErr)` 链、无链尾 catch、原日志行、弹窗不访问 err.code、确认后先落盘后开内置浏览器。
- 4.6 Metro 双端 bundle（--dev false + --sourcemap-output，输出 /tmp）：iOS/Android 均退出码 0；iOS sourcemap sources 含 `fileSelectorPolicy.ios.ts`/`resetFileSelector.ios.ts`，Android 含两基名文件且不含两个 `.ios.ts`。

已实证（fei 2026-12-30 13:49，见 device-evidence-20261230.md）：0.2 fixFilePickerNew 单独开启足够、0.3 弹窗来源为 picker_present_failed 呈现被并发 dismiss 吞掉。未验证：0.4 LC 版本 ≥3.8.0、第 5 节真机三场景与三调用点回归、Android 存量 false 真机（无设备，替代证据为 4.5 diff + 4.6 Android bundle + 空实现代码核对）。
