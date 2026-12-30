// iOS 系统文件选择器失败降级策略（issue #9）：失败仅本次降级打开内置
// 浏览器、不落盘关闭开关，下次导入仍先尝试系统选择器（LC 等环境修复后
// 立即受益）；弹窗带错误码与恢复/LC 引导（iOS 专用文案键）；业务回调
// 同步抛错只记日志、不误报为选择器失败。
// 平台扩展解析：iOS 命中本文件，Android 命中基名 fileSelectorPolicy.ts。
// 两文件五项导出同名同类型，互不 import（Metro iOS 自引用环，见 design §3a）。
import type { Message } from '@/lang'

export const persistFallbackOnFailure: boolean = false
export const showErrorCodeInFallbackDialog: boolean = true
export const callbackErrorAsFallback: boolean = false
export const fallbackTipKey: keyof Message = 'storage_file_no_select_file_failed_tip_ios'
export const selectorTipKey: keyof Message = 'setting_basic_use_system_file_selector_tip_ios'
