# Spec Compliance Report（tasks 6.5，2026-12-30）

对照 delta `specs/ios-file-access/spec.md` 四项 Requirement 与合并提交 241ccb3（PR #10 squash，head bce147d9）：

- 系统文件选择器失败降级（iOS）：`fileSelectorPolicy.ios.ts` persistFallbackOnFailure=false，ChoosePath 确认后不落盘；Android 基名文件为 true 且原链不变。真机核心验收确认勾选不变（device-acceptance-20261230.md）。静默空结果不降级、手动关闭路径未改。
- 失败弹窗信息与恢复指引（iOS）：iOS 专用文案键三语同步，弹窗追加 err.code（无码退 message），含本次降级明示、设置恢复指引与 LC 引导；真机弹窗带 picker_present_failed。iOS 业务回调同步异常只记日志；Android 弹窗/日志/回退语义保持原样（gate-results.md 4.5 diff 核查）。
- 存量被动降级一次性自愈（iOS）：resetFileSelector.ios.ts 查标记→重置 true→await saveData 立即落盘→写标记，失败只记日志下次重试；Android 空实现零 import。AsyncStorage 串行队列证据见 async-storage-serial-queue.md。存量覆盖升级真机场景（5.3）未验证，如实保留。
- 开关 tip 恢复指引（iOS）：selectorTipKey iOS 专用键为原 tip 全文加恢复句，三语同步且有 keys.test.ts 键集门禁；Android tip 原样。

结论：delta 无未实施 Requirement；未验证项为真机场景覆盖面（0.4、5.1、5.3、5.4、5.2 两轮对照、Android 真机），fei 已批准核心验收后合并发版，另案项（LC 冷启动连开三次原生呈现）不阻塞。
