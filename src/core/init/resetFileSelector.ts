// 存量被动降级一次性自愈（issue #9）：基名文件为 Android 空实现，
// iOS 走 resetFileSelector.ios.ts（Metro 平台扩展解析，同 exportPicker 模式）。
// Android 不执行重置、不读/写 storage、不写标记，存量 false 原样保留
// （AGENTS.md:160 零变更）；零 import，Android bundle 不带 storage/setting 依赖。
// 注：基名文件必须存在——tsc 不做平台扩展解析，共享代码 import
// '@/core/init/resetFileSelector' 时基名缺失会新增 Cannot find module 错误。
// 两文件导出签名一致、互不 import（Metro iOS 自引用环，见 design §3d）。

export const resetFileSelectorOnce: () => Promise<void> = async() => {}
