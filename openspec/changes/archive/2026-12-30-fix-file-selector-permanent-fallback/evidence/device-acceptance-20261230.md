# 真机核心验收（fei，2026-12-30）

包来源：PR #10 ios-build artifact（head bce147d9），7567 本地同 commit 构建经 HTTP 交付 fei 下载安装。

## 已验收（核心）

- 失败弹窗带错误码 `picker_present_failed`。
- 确认降级后只本次打开内置浏览器，开关勾选不变（未被永久写成 false）。

## 另案不阻塞

- LC 冷启动连开三次选择器为原生呈现问题，另案处理，不阻塞本版本合并与发版。

## 未验证（如实保留）

- tasks 0.4 LC 版本是否 ≥3.8.0：未确认。
- tasks 5.1 SideStore 直装全场景、5.3 存量 false 覆盖升级与 ≤2.1 直跳、5.4 备份/歌单/FileSelect 三调用点回归：未逐项真机验证。
- tasks 5.2 LC fix 关/开两轮全流程：核心弹窗验收已覆盖确认降级路径，两轮对照未逐项记录。
- Android 存量 false 保持：无 Android 设备，替代证据为 diff 核查、Android bundle 平台文件核查与空实现代码核对（见 gate-results.md 4.5/4.6）。
