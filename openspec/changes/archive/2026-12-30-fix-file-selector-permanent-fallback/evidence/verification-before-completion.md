# Verification Before Completion（tasks 6.5，2026-12-30）

## 验证

- PR #10 CI 五项全绿（run 52692868788，head bce147d9）：JS 门禁、Android release 回归、iOS unsigned 构建、iOS 模拟器冒烟、Rust iOS target 交叉编译。
- 真机核心验收（fei）：弹窗带 picker_present_failed、确认只本次降级、勾选不变（device-acceptance-20261230.md）。
- 发版提交本地门禁（7567，node v24.14.1；.nvmrc v22、CI 用 v22）：npm test 14 文件 112 用例全过、npm run lint 退出码 0、openspec validate --all 与 --all --strict 均 13 passed / 0 failed（归档后活跃 change 减一）。

## 文档同步

- CHANGELOG.md、publish/changeLog.md、publish/version.json 更新至 1.9.4.2，说明含存量重置与手动关用户会被重置一次。
- AGENTS.md 平台扩展清单新增两个 .ios.ts、测试计数更新为 14 文件 112 用例；spec/design.md 平台差异表新增两行；docs/tooling-sources.md OpenSpec 版本更新为实测 1.10.0。tsc 登记 21 errors 与 gate-results.md 实测一致，不改。README 无版本号与用例数引用，不更新；spec/structure.md 目录职责无变化，不更新。
- 归档时 delta 同步至 openspec/specs/ios-file-access/spec.md。

## 剩余风险

- 0.4、5.1、5.3、5.4、5.2 两轮对照、Android 真机未验证（见 device-acceptance-20261230.md），fei 批准核心验收后发版。
- LC 冷启动连开三次为原生呈现问题，另案。
- 回滚：已发版出问题须 revert 后 bump 新版本号发 hotfix（release.yml 见已有 tag 跳过）；已写自愈标记用户回滚后标记被旧版忽略。
