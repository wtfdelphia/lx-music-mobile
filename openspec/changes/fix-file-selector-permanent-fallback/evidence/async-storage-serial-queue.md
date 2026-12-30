# AsyncStorage iOS 串行队列证据（tasks 3.2）

日期：2026-12-30。版本：package.json 声明 `~2.1.2`，npm ci 后 node_modules 实装 2.1.2。

## 证据（node_modules/@react-native-async-storage/async-storage/ios/）

- `RNCAsyncStorage.mm:210-220` `RCTGetMethodQueue()`：`dispatch_queue_create("com.facebook.react.AsyncLocalStorageQueue", DISPATCH_QUEUE_SERIAL)`，dispatch_once 全局共享单队列，注释 "We want all instances to share the same queue since they will be reading/writing the same files."
- `RNCAsyncStorage.mm:456-459` `- (dispatch_queue_t)methodQueue { return RCTGetMethodQueue(); }`——RN bridge 把全部导出方法（multiSet:715、multiRemove:814 等）派发到该串行队列执行。
- `RNCAsyncStorage.h:23-27` 头注释：serial file queue，读写 perceived as atomic（不绕过 API 时）。

结论：iOS 侧全部 AsyncStorage 原生操作在同一串行队列上按入队顺序执行，串行保证成立，可继续 3.3。

## 残余 nuance（明示，不掩盖）

- `src/plugins/storage.ts` 的 saveData 是复合操作（await removeData → await AsyncStorage.multiSet），不是单个原生 op；串行队列保证每个原生 op 的顺序，不保证复合操作整体原子。
- `src/config/setting.ts:110` init 时 `void saveData(storageDataPrefix.setting, updatedSetting.setting)` 未 await，其 payload 在调用时同步 JSON 序列化（buildData），为重置前的快照；它与重置的 saveData 并发。init 的 saveData 先发起、其原生 op 先入队，正常时序下先于重置的 multiSet 落盘；重置随后 await saveData(setting=true) 完成才写标记，故标记写入时 true 已落盘。理论残余窗口：init 的 multiSet 若异常延迟到重置 multiSet 之后、标记已写时落盘，会把 false 写回且标记已在。缓解事实：updateSetting 触发的 100ms 节流落盘（common.ts throttleSaveSetting）在重置后以 settingState 当前值（true）再写一遍 setting，覆盖该窗口的绝大部分；仅「init 写回 false 后、节流写 true 前」被杀进程的极窄窗口残留。此 nuance 随 PR 报告 fei，真机杀进程项（5.3）只验落盘持久、不声称验过该窗口。
