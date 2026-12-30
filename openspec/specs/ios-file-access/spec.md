# ios-file-access Specification

## Purpose
在 iOS 沙箱模型上复刻 `src/utils/fs.ts` 的全部存储能力，保证备份与同步数据在 Android/iOS 之间互通。

## Requirements

### Requirement: 适配层行为等价

`fs.ios.ts` SHALL 等价实现 `fs.ts` 的导出面（当前 29 个，含 `importOpenedFile`、`exportFile`）；`stat`/`readDir` 的结果 SHALL 合成 `name`、`mimeType`、`canRead` 字段。

#### Scenario: 全导出可用

- **WHEN** 逐个调用导出面清单（`ciSelfTest` `fs_exports` 断言清单为准）
- **THEN** 无 undefined 返回，行为与 Android 侧语义一致

#### Scenario: 合成字段存在

- **WHEN** 调用 `stat` 或 `readDir`
- **THEN** 返回对象含 `name`、`mimeType`、`canRead` 且有值

### Requirement: gzip 跨端互通

iOS 产出的 gzip 数据 SHALL 为 gzip 格式（非 raw DEFLATE），与 Android 双向可读。

#### Scenario: 备份双向导入

- **WHEN** iOS 导出 `.lxmc` 备份并在 Android 导入，或反向
- **THEN** 导入成功，数据完整

### Requirement: 文件选择与导入

iOS 上 SHALL 通过 DocumentPicker 完成文件选择，替代 Android SAF； managed folder 相关 UI 隐藏。

#### Scenario: 选择文件导入歌单

- **WHEN** 在 iOS 上通过选择器选中一个歌单文件
- **THEN** 文件拷贝进沙箱并完成导入

#### Scenario: 嵌套弹窗关闭竞态不吞选择器

- **WHEN** 文件选择在正在关闭的 RN Modal 内被触发（自定义源导入下拉、歌单列表菜单等）
- **THEN** 选择器 SHALL 最终呈现在稳定的视图控制器上；无法呈现时 SHALL 显式报错，不得静默挂起

### Requirement: 导出保存位置可选

iOS 上歌单与备份数据的导出 SHALL 经系统另存为面板（`UIDocumentPickerViewController` export 模式），用户 SHALL 能把 `.lxmc` 导出保存到「文件」App 的任意位置（含 iCloud 与第三方存储提供者），不得限于应用自身沙箱目录。导出内容格式（gzip + `playList_v2`/`playListPart_v2`）与 Android 侧逐字节一致。

#### Scenario: 导出备份到任意位置

- **WHEN** 用户在 iOS 上触发歌单或备份导出（设置页全量导出、歌单列表单表导出）
- **THEN** 系统另存为面板呈现，建议文件名为目标文件名（`lx_list.lxmc` / `lx_list_part_<歌单名>.lxmc`）；用户选定位置后文件拷贝完成并提示成功

#### Scenario: 另存面板嵌套弹窗竞态不被吞

- **WHEN** 导出在正在关闭的 RN Modal 内被触发（歌单列表菜单同拍退场）
- **THEN** 另存面板 SHALL 走与导入选择器同一竞态安全呈现管线（任务 9.4），最终呈现在稳定视图控制器上；预算耗尽显式报错

#### Scenario: 取消不构成失败

- **WHEN** 用户在另存为面板点取消
- **THEN** 应用不得弹失败提示，暂存打包产物（临时 JSON 与 `.lxmc`）SHALL 清理

### Requirement: 下载文件目录约定

下载功能引入两类目录，语义与可见性 SHALL 区分：用户内容目录 `Documents/Download/` 存放音频与歌词文件，在「文件」App 中可见；内部状态目录 `Library/Application Support/lx-download/` 存放续传数据与事件日志，在「文件」App 中不可见，且整个目录与用户内容目录中的文件均设置 `NSURLIsExcludedFromBackupKey` 排除 iCloud 备份。

#### Scenario: 备份排除生效

- **WHEN** 下载完成后查询文件资源属性
- **THEN** `NSURLIsExcludedFromBackupKey` 读回为已排除

#### Scenario: 重签后路径仍有效

- **WHEN** 侧载包重签后沙箱容器路径变化，应用读取下载任务记录
- **THEN** 通过相对 `Documents` 的路径重新拼接，文件访问不失效

### Requirement: 系统文件选择器失败降级（iOS）

iOS 上系统文件选择器失败时，App SHALL 仅本次降级打开内置文件浏览器，SHALL NOT 把 `common.useSystemFileSelector` 永久写成 `false`；下次导入 SHALL 仍先尝试系统文件选择器。Android 保持现有行为：用户确认回退后永久落盘 `false`。用户在设置中手动关闭「使用系统文件选择器」的知情路径双端不变。

#### Scenario: iOS 失败后环境修复

- **WHEN** iOS 上系统选择器失败、用户确认本次降级，之后运行环境修复（如 LiveContainer 打开「修复文件导入」）并再次导入
- **THEN** 再次先尝试系统文件选择器，不直接进内置浏览器

#### Scenario: Android 行为不变

- **WHEN** Android 上系统选择器失败且用户确认回退
- **THEN** `common.useSystemFileSelector` 被永久写成 `false`，弹窗文案不带错误码、业务回调同步抛错仍走现回退处理，与修复前一致

#### Scenario: iOS 选择器静默返回不降级

- **WHEN** iOS 上系统选择器以空结果结束（用户取消，或原生拷贝失败 resolve(null)）
- **THEN** 不弹回退框、不打开内置浏览器，`common.useSystemFileSelector` 保持开启，下次导入仍先尝试系统文件选择器

#### Scenario: 手动关闭开关

- **WHEN** 用户在新版设置→基本设置手动关闭「使用系统文件选择器」
- **THEN** 导入直接打开内置浏览器，重启后仍为关闭

### Requirement: 失败弹窗信息与恢复指引（iOS）

iOS 失败确认弹窗 SHALL 明示仅本次降级、SHALL 带错误码（无错误码时退错误消息）、SHALL 给出设置恢复指引与 LiveContainer「修复文件导入」引导。文案走 iOS 专用键，Android 弹窗文案与日志不变。iOS 上业务回调的同步异常 SHALL NOT 被误报为系统选择器失败弹窗；Android 上业务回调同步抛错 SHALL 保持修复前的回退处理（弹回退框、确认后落盘）。

#### Scenario: 失败弹窗内容

- **WHEN** iOS 系统选择器以带错误码的失败结束
- **THEN** 弹窗显示本次降级说明、错误码、设置恢复指引与 LiveContainer 引导

#### Scenario: iOS 业务异常不误报

- **WHEN** iOS 上选择成功后的业务回调同步抛错
- **THEN** 不弹选择器失败回退框，异常只记日志

#### Scenario: Android 业务异常保持现语义

- **WHEN** Android 上选择成功后的业务回调同步抛错
- **THEN** 与修复前一致走回退确认框，日志为修复前同一行，确认后永久落盘 `false`

### Requirement: 存量被动降级一次性自愈（iOS）

iOS 上 SHALL 以独立一次性标记键记录自愈是否已执行；无标记时 SHALL 把 `common.useSystemFileSelector` 重置为 `true`，且 SHALL 先立即落盘设置再写标记，进程在重置后立即被杀重启仍为 `true`。有标记时 SHALL NOT 再次重置。Android SHALL NOT 执行重置，存量 `false` 原样保留。设置版本与迁移逻辑 SHALL NOT 因此变更。

#### Scenario: 存量 false 升级

- **WHEN** 旧版已被永久降级为 `false` 的 iOS 用户覆盖安装新版并首次启动
- **THEN** 开关被重置为 `true`，导入先走系统文件选择器

#### Scenario: 重置后立即杀进程

- **WHEN** 首次启动完成重置后立即杀掉进程并重启
- **THEN** 开关仍为 `true`

#### Scenario: 手动关不重复重置

- **WHEN** 自愈后用户手动关闭开关并重启
- **THEN** 开关保持关闭，不被再次重置

#### Scenario: 旧版本直跳升级

- **WHEN** 从设置版本 ≤2.1 直跳升级、存量为 `false` 的 iOS 用户首次启动新版
- **THEN** 开关同样被一次性重置为 `true`（标记键与设置版本无关）

#### Scenario: 自愈存储失败不阻断启动

- **WHEN** iOS 首次启动自愈时标记或设置读写失败
- **THEN** App 正常启动（只记日志），标记未写入，下次启动重试自愈

#### Scenario: Android 存量不变

- **WHEN** 存量为 `false` 的 Android 用户覆盖安装新版并启动
- **THEN** 开关保持 `false`，不执行重置、不写标记

### Requirement: 开关 tip 恢复指引（iOS）

iOS 上「使用系统文件选择器」开关的 tip SHALL 为原 tip 全文加恢复指引（导入时直接打开内置选择器时可在此重新开启系统文件选择器），经 iOS 专用文案键三语同步提供；Android tip 文案 SHALL 保持原样。失败弹窗的 iOS 专用文案键同样 SHALL 三语同步，现有双端文案键 SHALL NOT 因此变更。

#### Scenario: iOS 查看开关 tip

- **WHEN** iOS 用户在设置→基本设置查看「使用系统文件选择器」开关说明
- **THEN** 看到原说明全文与重新开启系统文件选择器的恢复指引

#### Scenario: Android tip 不变

- **WHEN** Android 用户查看同一开关说明
- **THEN** 文案与修复前一致，不含 iOS 恢复指引句
