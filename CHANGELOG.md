# 更新日志

## v1.1.0 (2026-07-07)

### 🐛 BUG 修复

**1. "诊断网络"按钮文案错误 + 登录按钮防重复点击**
- 按钮文字从"诊断网络"修正为"断开网络"
- 登录按钮在请求进行中自动禁用（`.enabled(!this.isLoading)`）

**2. 校园网白名单样式丢失**
- 白名单标题修复：之前错写成 Collapse/Expand 文案 → 改为固定标题"校园网白名单"
- 折叠开关文案修复为"收起/展开"

**3. 前端界面全面中文化**
- 所有用户可见英文文本翻译为中文，共 60+ 处：
  - 通知标题：`Campus Net Login Success` → `校园网登录成功`
  - 登录按钮：`Login / Logining...` → `登录 / 登录中...`
  - 状态文字：`Auto login paused` → `自动登录已暂停`
  - DND 面板：`Start DND` → `开启免打扰`，`DND Time` → `免打扰时段`
  - 保活标签：`DND (30min)` → `免打扰（30分钟）`，`every Xs` → `每X秒`
  - 白名单提示：`Not connected to WiFi` → `未连接WiFi，无法添加`

**4. 🚨 后台自动登录不工作（核心修复）**

> 问题：只有打开 APP 才能检测校园网并自动登录，关掉 APP 后后台完全不能自动登录。

**根因分析：**
- `aboutToDisappear()` 在 APP 销毁时无条件清理所有 WiFi 监听器和保活定时器
- `ensureBackgroundRunning()` 仅在首次登录成功后注册 workScheduler，未登录时不存在
- `CampusWorkExtension` 不做 WiFi 状态检测就盲目发起请求

**修复内容：**

| 文件 | 改动 |
|---|---|
| `Index.ets` — `aboutToDisappear()` | 自动登录开启时保留 workScheduler 注册，不停止 WiFi 监听和保活 |
| `Index.ets` — `ensureBackgroundRunning()` | 改为：只要本地有保存的凭据就立即注册 workScheduler，不依赖首次登录成功 |
| `CampusWorkExtension.ets` | 全面重写：WiFi 状态检测 → 偏好存储读取凭据 → 独立加载白名单 → 登录 → 通知 |

**现在的后台流程：**

```
打开 APP 一次（保存凭据）
    ↓
关掉 / 切后台 / 锁屏
    ↓
WiFi 断开又恢复
    ↓
workScheduler 最多 30 秒内触发
    ↓
后台检测 WiFi 已连接 → 自动认证成功 → 通知栏提示
```

不再需要手动打开 APP。

---

## v1.0.1 (2026-07-06)

### 🔧 编译修复

修复 6 类致命编译错误 + 12 个逻辑/资源问题，确保在 HarmonyOS SDK 5.0.0(12) strict mode 下零错误编译：

- `setInterval` + `async` 回调 → 改用递归 `setTimeout` + `.then()` 链（Strict mode 禁止）
- `ToastOptions` → `ShowToastOptions`（SDK 5.0 API 变更）
- `wantAgent.WantAgent` 类型注解移除（SDK 5.0 不再导出该类型）
- `TextDecoder.decode({ stream: true })` 参数类型不兼容 → 移除 options 参数
- `build()` 方法中 `let self = this;` 被编译器计为额外根节点 → 删除，全局使用 `this.`
- 60+ 处 GBK→UTF-8 损坏导致的中文乱码修复

---

## v1.0.0 (2026-07-03)

### 🎉 首次发布

**核心功能：**
- 长春理工大学 Dr.COM ePortal 校园网自动认证
- 双策略登录：Socket 直连 WiFi + HTTP fallback
- SSID 白名单：只对指定 WiFi 自动认证
- 登录历史时间线（50 条记录，折叠式 UI）
- 通知栏常驻（在线时长实时显示）
- 暗黑模式（系统跟随 / 深色 / 浅色三档切换）
- WiFi 信号强度显示（SSID + 信号格 + dBm）
- 桌面小组件（2×2 卡片，显示在线状态和时长）
- DND 免打扰时段（定时降低检测频率）
- 智能诊断（错误码 → 中文友好提示）
