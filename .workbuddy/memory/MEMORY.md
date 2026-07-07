# 项目记忆

## 项目概述
HarmonyOS 校园网自动登录应用（长春理工大学 Dr.COM ePortal），Bundle Name: com.campus.netlogin，目标 SDK 5.0.0(12)。

## 2026-07-07 BUG 修复记录

### BUG1-3: UI 修复
- 按钮"诊断网络"→"断开网络"
- 白名单标题修复（Collapse/Expand→校园网白名单+收起/展开）
- 前端所有英文→中文翻译（通知、按钮、状态、DND面板、保活标签等60+处）

### BUG4: 后台自动登录机制重构
- `aboutToDisappear()`: autoLogin开启时保留workScheduler，不停止WiFi监听
- `ensureBackgroundRunning()`: 有凭据时立即注册workScheduler
- `CampusWorkExtension` 重写：WiFi状态检测 → 偏好存储读凭据 → 独立白名单检查 → 登录 → 通知
- 关键架构：workScheduler是APP销毁后唯一的后台保活机制，30秒间隔由系统管理

## 技术栈
- HarmonyOS ArkTS (Stage 模型)
- 核心源文件：EntryAbility.ets / Index.ets / LoginService.ets / CampusWorkExtension.ets
- 桌面小组件：CampusFormAbility.ets / WidgetCard.ets
- 认证服务器：http://172.16.30.98:801/eportal/portal/
- 双策略登录：Socket 直连 WiFi + HTTP fallback

## 新功能（2026-07-03 下午）
- **SSID 白名单**：只对白名单 WiFi 自动认证，支持手动添加/移除当前 WiFi
- **登录历史时间线**：50 条记录，折叠式 UI，含登录/注销/断网/自动重连
- **通知栏常驻**：登录成功显示"在线 Xh Ym"，每分钟更新
- **暗黑模式**：系统跟随/深色/浅色三档切换
- **智能诊断**：错误码→中文友好提示（2300007→检查WiFi等）
- **WiFi 信号强度**：SSID + 信号格 + dBm，15 秒刷新
- **桌面小组件**：FormAbility 2×2 卡片，显示在线状态和时长

## 已修复 BUG（2026-07-03 下午）
- **B1**：socketHttpGet 的 finally 在 Promise settle 前关闭 socket → 改为 `await new Promise` + clearTimeout
- **B2**：repeatCycleTime 从 15 改回 30（系统最小值）
- **B3**：stopWork needCancel 从 false 改为 true，确保用户注销后任务彻底取消
- **B4**：6 处 HTTP 请求异常路径添加 try-finally destroy，杜绝资源泄漏
- **B5**：bindToWifi 方法1失败时，unregister 并清 Null wifiConnection
- **B6**：doLogin 添加 loginInProgress 互斥锁，防止并发竞态
- **B7**：loadConfig/resumeAll 中的 setTimeout 存储 ID，在 aboutToDisappear 中清除
- **B8**：quickProbe 中 tcpSocket.close() 改为 await
- **B9**：注释"每1分钟"修正为"每10秒"
- **B11**：CampusWorkExtension 参数类型从 `as string` 改为 `String(x || '')`
- **B12**：socketHttpGet 超时定时器在 resolve/reject 前 clearTimeout
- **B13**：所有 Promise 的 `Function` 类型替换为具体回调签名 `() => void`

## 未修改
- **B10**：保活间隔 10 秒过于激进（用户要求跳过）

## ArkTS 严格模式编码规则（2026-07-06）
SDK 5.0.0(12) strict mode 下必须遵守：

### 1. build() 方法中使用 `this`
- **SDK 5.0(12) 实测：`let self = this;` 在 build() 顶层会被编译器计为「额外根节点」，触发 "only one root node" 错误！**
- **正确做法：build() 内只放一个容器组件，全局使用 `this.`（模板和回调都行）**
- 回调需显式返回类型：`.onClick((): void => { ... })`
- ~~旧规则（废弃）：声明 `let self = this;`，回调用 `self.`~~ — SDK 5.0 不适用！

### 2. catch 语句
- 统一使用 `catch (e)`，不在 catch 参数上标注类型
- 错误信息用 `String(e)` 获取

### 3. 对象字面量
- 所有 `{ key: value }` 需对应显式声明的 class/interface
- 本地变量先赋值为 `let x: SomeType = { ... }` 再使用

### 4. Arrow 函数返回类型
- 所有箭头函数回调需添加 `: void` 或对应的返回类型

### 5. 文件编码
- `.ets` 文件必须 UTF-8 编码
- **严禁**用简单的 Python 文本处理脚本批量修改 ArkTS 代码（容易破坏编码和结构）
- 优先使用 Edit 工具逐处修改

## 已知文件问题（2026-07-06）
- Index.ets 中文文本为乱码（GBK→UTF-8 损坏），仅影响可读性
- 约 25 处对象字面量待显式类型化（非阻塞编译）

## BUG 记录（2026-07-03 傍晚）
- **B-STRUCT**：`startOnlineNotification()` 缺少闭合 `}`（L254-263），导致 struct Index 括号不平衡（361 `{` vs 360 `}`，depth=1）。该 BUG 也存在于 .bak 备份文件中，是原始代码的 bug（可能是乱码损坏过程中合并行导致闭括号丢失）。修复：在 L263 后（`}, 60000);` 与 `updateOnlineNotification()` 之间）添加 `  }`。

## WiFi 自动认证（2026-07-03 下午）
- **问题**：校园网没弹出系统认证网页时，APP 无法连接
- **根因**：WiFi 监听在保活期间才有效，未登录前不监听；startProbe 引导用户手动点弹窗
- **修复**：`startWifiMonitor()` 独立于保活，APP 启动即监听 WiFi 连接；WiFi 连接事件自动触发认证，不依赖系统弹窗
- **修改文件**：仅 Index.ets（新增 4 个方法，删除 setupNetListener，调整生命周期）

## 后台自动认证状态机（2026-07-03 15:19）
- 目标：打开一次 APP 后，无需任何操作，后台持续检测 WiFi → 自动认证
- 关键改动：
  1. `aboutToDisappear()` 不再停止 WiFi 监听/保活/轮询
  2. `loadConfig()` 中立即启动 `ensureBackgroundRunning()`（后台长时任务）
  3. `restartBackground()` 立即触发 `doAutoLogin()`，不再只改状态
  4. `startKeepAlive()` 连续失败 3 次或服务器不可达时，降级到 `startProbe()` 轮询
  5. `onWifiConnected()` 即使 `keepAliveOn=true` 也会确认在线状态，不在线则重新认证
- 预期行为：
  - WiFi 已连 → 打开 APP 即认证
  - 掉线 → 自动等待，恢复后认证
  - 切后台/锁屏 → 监听和任务继续
  - 点击"重启后台" → 立即重新登录

