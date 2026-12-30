# AsyncStorage iOS 串行队列证据（tasks 3.2）

日期：2026-12-30。版本：package.json 声明 `~2.1.2`，npm ci 后 node_modules 实装 2.1.2。

## 证据（node_modules/@react-native-async-storage/async-storage/ios/）

- `RNCAsyncStorage.mm:210-220` `RCTGetMethodQueue()`：`dispatch_queue_create("com.facebook.react.AsyncLocalStorageQueue", DISPATCH_QUEUE_SERIAL)`，dispatch_once 全局共享单队列，注释 "We want all instances to share the same queue since they will be reading/writing the same files."
- `RNCAsyncStorage.mm:456-459` `- (dispatch_queue_t)methodQueue { return RCTGetMethodQueue(); }`——RN bridge 把全部导出方法（multiSet:715、multiRemove:814 等）派发到该串行队列执行。
- `RNCAsyncStorage.h:23-27` 头注释：serial file queue，读写 perceived as atomic（不绕过 API 时）。

结论：iOS 侧全部 AsyncStorage 原生操作在同一串行队列上按入队顺序执行，串行保证成立，可继续 3.3。

## 残余 nuance（明示，不掩盖）

- `src/plugins/storage.ts` 的 saveData 是复合操作（await removeData → await AsyncStorage.multiSet），不是单个原生 op；串行队列保证每个原生 op 的顺序，不保证复合操作整体原子。
- `src/config/setting.ts:110` init 时 `void saveData(storageDataPrefix.setting, updatedSetting.setting)` 未 await，其 payload 在调用时同步 JSON 序列化（buildData），为重置前的快照；它与重置的 saveData 并发，但落盘顺序确定、不存在残余窗口。论证：init 的 saveData 是 getItem→removeItem（分片时 multiRemove）→multiSet 三步（saveData→removeData→multiSet）；重置是 getItem（标记）→getItem→removeItem（分片时 multiRemove）→multiSet（先 getData 读标记，再 saveData 写 setting）。init 先发起，其第一步 getItem 先入队；串行队列按入队顺序执行、回调 FIFO 派发，每步的下一步都在该步回调中入队，故 init 的每一步都比重置的对应步早入队、早执行——init 写的 false 必先于重置写的 true 落盘，不存在 init 的 multiSet 异常延迟到重置 multiSet 之后写回 false 的时序。重置随后 await saveData(setting=true) 完成才写标记，故标记写入时 true 已落盘。另有事实：updateSetting 触发的 100ms 节流落盘（common.ts throttleSaveSetting）会在重置后以 settingState 当前值（true）再写一遍 setting。真机杀进程项（5.3）只验落盘持久、不声称验过上述时序论证本身。
