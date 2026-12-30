// 系统文件选择器失败降级策略（issue #9）：基名文件为 Android 实现，
// iOS 走 fileSelectorPolicy.ios.ts（Metro 平台扩展解析，同 exportPicker 模式）。
// Android 保持现有行为：失败确认回退后永久落盘关闭、弹窗原文案不带错误码、
// then 回调同步抛错仍进 catch 回退处理（AGENTS.md:160 零变更）。
// 注：基名文件必须存在——tsc 不做平台扩展解析，共享代码 import
// '@/utils/fileSelectorPolicy' 时基名缺失会新增 Cannot find module 错误。
// 两文件五项导出同名同类型，互不 import（Metro iOS 自引用环，见 design §3a）。
import type { Message } from '@/lang'

export const persistFallbackOnFailure: boolean = true
export const showErrorCodeInFallbackDialog: boolean = false
export const callbackErrorAsFallback: boolean = true
export const fallbackTipKey: keyof Message = 'storage_file_no_select_file_failed_tip'
export const selectorTipKey: keyof Message = 'setting_basic_use_system_file_selector_tip'
