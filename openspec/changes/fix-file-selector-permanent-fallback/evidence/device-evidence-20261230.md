# 真机实证（fei，2026-12-30 13:49 CST；tasks 0.2/0.3）

## 0.2 fixFilePickerNew 单独开启是否足够——已实证：足够

- 环境：LiveContainer guest，`useLCBundleId` 关闭（未动），「修复文件导入」（`fixFilePickerNew`）开启。
- 洛雪内重新开启「使用系统文件选择器」后首次导入：系统选择器连续打开三次，随后弹回退确认框；fei 选拒绝降级（未确认回退）。
- 退出重进后导入正常。
- 判定：`fixFilePickerNew` 单独开启对洛雪足够，已实证。此前「开 fix 没用」与已被永久降级、系统选择器根本未被调用的解释一致。
- 附带观察：首次导入选择器连续打开三次才弹回退框，现象如实记录，成因未定，不在本 change 范围内追查。

## 0.3 日志取证弹窗来源——已定

- 设置→其他→日志唯一相关报错：`WARN open document failed: presented but swallowed by concurrent dismiss`。
- 判定：弹窗来源为原生呈现失败（`picker_present_failed` 类：present 被并发 dismiss 吞掉），与菜单关闭中 present 的已知问题同类；不是 then 回调内业务同步抛错被 catch 误报。
- 本 PR 的 `err.code` 透出后，真机失败弹窗可直接区分此类呈现失败。

## 0.4 LC 版本——仍未确认

- fei 的 LiveContainer 版本号是否 ≥3.8.0 仍未确认，保持未验证；5.2 fix 验收预期如需以版本为前提，先与 fei 确认。
