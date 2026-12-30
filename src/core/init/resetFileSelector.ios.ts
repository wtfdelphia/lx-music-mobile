// iOS 存量被动降级一次性自愈（issue #9）：旧版选择器失败一次即永久
// 落盘关闭开关，存量 false 绝大多数是被动降级（iOS 内置浏览器只能看
// 沙盒，主动长期关闭几乎无收益）；无标记时重置为 true 一次，误伤的
// 主动关闭用户手动再关即可，标记保证不重复重置。
// 平台扩展解析：iOS 命中本文件，Android 命中基名空实现。
// 两文件导出签名一致、互不 import（Metro iOS 自引用环，见 design §3d）。
import { storageDataPrefix } from '@/config/constant'
import { updateSetting } from '@/core/common'
import { getData, saveData } from '@/plugins/storage'
import settingState from '@/store/setting/state'
import { log } from '@/utils/log'

export const resetFileSelectorOnce: () => Promise<void> = async() => {
  try {
    const done = await getData<boolean>(storageDataPrefix.useSystemFileSelectorResetV1)
    if (done) return
    // 顺序防杀进程窗口：先重置、立即落盘设置、最后写标记。
    // updateSetting 只节流落盘（100ms），故紧跟 saveData 立即落盘；
    // 先写标记则节流落盘前被杀会标记已在、设置仍 false、永不重置。
    // 串行依据：AsyncStorage iOS 全局 DISPATCH_QUEUE_SERIAL methodQueue
    // （证据见 openspec change evidence/async-storage-serial-queue.md）。
    updateSetting({ 'common.useSystemFileSelector': true })
    await saveData(storageDataPrefix.setting, settingState.setting)
    await saveData(storageDataPrefix.useSystemFileSelectorResetV1, true)
  } catch (err: any) {
    // 只记日志不向上抛：存储失败不得阻断启动；标记未写，下次启动重试
    log.error('reset file selector failed: ' + (err?.message ?? String(err)))
  }
}
