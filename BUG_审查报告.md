# 校园网登录项目 — 代码 BUG 审查报告

审查日期：2026-07-03
项目：HarmonyOS 校园网自动登录应用（长春理工大学 Dr.COM ePortal）
审查范围：4 个 .ets 源文件（LoginService.ets / Index.ets / CampusWorkExtension.ets / EntryAbility.ets）

---

## 一、严重 BUG（3 个）— 导致功能异常

### B1. socketHttpGet 的 finally 块在 Promise settle 前关闭 socket（竞态条件）

**文件**：`LoginService.ets` 第 190-233 行
**严重度**：严重 — socket 登录策略可能始终拿不到响应数据

**问题分析**：

```
try {
  // ... connect, send ...
  return new Promise<string>((resolve, reject) => {
    tcpSocket.on('message', ...);   // 注册消息监听
    tcpSocket.on('close', () => { resolve(fullData); });
    tcpSocket.on('error', ...);
    setTimeout(() => { reject(...); }, 10000);
  });
} finally {
  tcpSocket.close();  // <--- BUG: Promise 还未 settle 就关闭了 socket
  await connection.setAppNet(undefined);
}
```

JavaScript 的 `try-finally` 语义：`return new Promise(...)` 先创建 Promise（此时 executor 同步执行，注册事件监听），然后 **立即执行 finally 块**。finally 中 `tcpSocket.close()` 会在 Promise 等待数据期间就关闭 socket，可能导致：

1. 服务器响应还没到，socket 就被关闭 → 'close' 事件触发 → `resolve('')` 空字符串
2. 即使 `close()` 是异步的，它也可能在数据接收完成前生效

**后果**：socketGetLocalIP 拿到空 IP → socketLogin 返回 `无法获取本机IP` 或 `无法解析服务器响应`。后者会触发 doLogin 提前返回（第 537 行匹配 `无法解析`），**不回退到 HTTP 策略**，登录直接失败。

**为什么 app 可能仍然能用**：finally 中的 `await connection.setAppNet(undefined)` 会让出事件循环，如果服务器响应极快（局域网毫秒级），数据可能在 close 生效前到达。但这取决于时序，不可靠。

**修复方案**：将 socket 清理移到 Promise 的 finally 中，而不是函数的 finally 中：

```typescript
try {
  await connection.setAppNet(netHandle);
  await tcpSocket.bind({ address: '0.0.0.0', port: 0, family: 1 });
  await tcpSocket.connect({ address: { address: host, port: port, family: 1 }, timeout: 10000 });
  await tcpSocket.send({ data: httpRequest, encoding: 'UTF-8' });

  let fullData: string = '';
  let decoder = util.TextDecoder.create('utf-8');
  let receivedClose = false;

  let result = await new Promise<string>((resolve: (value: string) => void, reject: (reason: Error) => void) => {
    let timerId = setTimeout(() => { reject(new Error('socket receive timeout')); }, 10000);
    tcpSocket.on('message', (value: socket.SocketMessageInfo) => {
      let bytes = new Uint8Array(value.message);
      fullData += decoder.decodeWithStream(bytes);
    });
    tcpSocket.on('close', () => {
      receivedClose = true;
      clearTimeout(timerId);
      resolve(fullData);
    });
    tcpSocket.on('error', (err: Error) => {
      clearTimeout(timerId);
      reject(new Error('socket error: ' + err.message));
    });
  });
  return result;
} finally {
  try { tcpSocket.close(); } catch (ce) { /* ignore */ }
  try { await connection.setAppNet(undefined); } catch (ue) { /* ignore */ }
}
```

关键改动：用 `await new Promise(...)` 替代 `return new Promise(...)`，确保 finally 在 Promise settle 后才执行。

---

### B2. repeatCycleTime=15 低于系统最小值 30 分钟（回归 BUG）

**文件**：`Index.ets` 第 409 行
**严重度**：严重 — 后台保活任务可能无法注册或被系统忽略

**问题分析**：

```typescript
let work: workScheduler.WorkInfo = {
  workId: 1001,
  bundleName: 'com.campus.netlogin',
  abilityName: 'CampusWorkExtension',
  isRepeat: true,
  repeatCycleTime: 15,  // <--- BUG: 系统最小值是 30 分钟
  isPersisted: true,
  parameters: params
};
```

根据 2026-06-30 的修复记录，`repeatCycleTime` 之前从 `1` 修复为 `30`（系统最小 30 分钟）。但当前代码又改回了 `15`，低于系统最小值。这会导致：
- `workScheduler.startWork()` 抛出异常（被 catch 静默吞掉）
- 或系统忽略该参数，使用默认值

**修复方案**：改回 `repeatCycleTime: 30`

---

### B3. stopBackgroundWork 使用 needCancel=false 不取消已调度任务

**文件**：`Index.ets` 第 427 行
**严重度**：严重 — 用户注销/暂停后后台任务仍然继续执行

**问题分析**：

```typescript
stopBackgroundWork(): void {
  let work: workScheduler.WorkInfo = { workId: 1001, ... };
  workScheduler.stopWork(work, false);  // <--- BUG: needCancel=false 只停止当前执行
}
```

HarmonyOS `workScheduler.stopWork(work, needCancel)` 的语义：
- `needCancel=false`（默认）：仅停止当前执行，**任务仍在调度队列中，下个周期还会执行**
- `needCancel=true`：完全取消任务，从调度队列中移除

用户点击「断开网络」或「暂停自动登录」时，期望完全停止后台保活。但 `needCancel=false` 意味着后台任务每 30 分钟（如果 B2 修复后）仍然会唤醒执行登录。

**修复方案**：改为 `workScheduler.stopWork(work, true)`

---

## 二、一般 BUG（5 个）— 可能导致问题

### B4. HTTP 请求对象在异常路径未 destroy（资源泄漏）

**文件**：`LoginService.ets` 多处
**严重度**：一般 — 长期运行可能耗尽连接资源

**问题分析**：

以下所有位置，`req.destroy()` 只在 `req.request()` 成功后调用。如果 `request()` 抛异常，`req` 永远不会被销毁：

| 位置 | 行号 | 函数 |
|------|------|------|
| LoginService.ets | 406-412 | checkCampusPortal |
| LoginService.ets | 443-451 | checkInternet |
| LoginService.ets | 495-501 | getLocalIP |
| LoginService.ets | 584-594 | doLogin 策略2 |
| LoginService.ets | 653-663 | doLogin 重试 |
| LoginService.ets | 772-782 | doLogout |

**修复方案**：统一使用 try-finally 模式：

```typescript
let req = http.createHttp();
try {
  let resp = await req.request(url, { ... });
  // ... 处理响应 ...
} catch (e) {
  // ... 处理异常 ...
} finally {
  req.destroy();
}
```

---

### B5. bindToWifi 返回 false 时 wifiConnection 未清理（资源泄漏）

**文件**：`LoginService.ets` 第 43-111 行
**严重度**：一般 — NetConnection 对象泄漏

**问题分析**：

```typescript
static async bindToWifi(): Promise<boolean> {
  // 方法1: createNetConnection
  let conn = connection.createNetConnection(netSpecifier);
  conn.on('netAvailable', ...);
  conn.register(...);
  LoginService.wifiConnection = conn;  // 已存储

  // 等待 10 次 × 300ms = 3秒
  for (let i = 0; i < 10; i++) { ... }

  if (wifiReady) {
    return true;  // OK, wifiConnection 会在 unbindFromWifi 中清理
  }
  // wifiReady=false, 继续方法2...

  // 方法2: setAppNet
  // ... 如果方法2也失败 ...
  return false;
}
```

当 `bindToWifi` 返回 `false` 时：
1. `wifiConnection` 已被设置为方法1创建的 conn（已 register）
2. 但调用方 `doLogin` 中 `bound=false`，不会调用 `unbindFromWifi()`
3. `wifiConnection` 中的 NetConnection 永远不会被 unregister

如果 `bindToWifi` 被多次调用（每次 doLogin/doLogout），泄漏会累积。

**修复方案**：在 `bindToWifi` 返回 false 前清理 wifiConnection：

```typescript
if (!wifiReady) {
  // 方法1失败，清理已注册的连接
  try {
    conn.unregister();
  } catch (e) { /* ignore */ }
  LoginService.wifiConnection = null;
}
```

---

### B6. 并发 doLogin 调用导致 setAppNet 竞态

**文件**：`Index.ets` + `LoginService.ets`
**严重度**：一般 — 并发登录可能互相干扰

**问题分析**：

三个入口都可能同时调用 `LoginService.doLogin()`：
1. **保活定时器**：每 10 秒触发一次（第 292 行）
2. **网络事件监听**：WiFi 连接事件触发（第 342 行）
3. **探测轮询**：服务器可达后触发（第 216 行）

`doLogin` 内部调用 `setAppNet(wifiHandle)` 和 `setAppNet(undefined)`，这是全局应用级设置。如果两个 `doLogin` 并发执行：

```
doLogin-A: setAppNet(wifi) → ... → setAppNet(undefined) → doLogin-B 正在用 wifi
doLogin-B: setAppNet(wifi) → 被 A 的 setAppNet(undefined) 干扰
```

**修复方案**：添加互斥锁或进行中的标志位：

```typescript
private static loginInProgress: boolean = false;

static async doLogin(username: string, password: string): Promise<LoginResult> {
  if (LoginService.loginInProgress) {
    return { success: false, message: '登录正在进行中' };
  }
  LoginService.loginInProgress = true;
  try {
    // ... 原有逻辑 ...
  } finally {
    LoginService.loginInProgress = false;
  }
}
```

---

### B7. loadConfig 中的 setTimeout 未在组件销毁时清除

**文件**：`Index.ets` 第 56-58 行 和 第 243-245 行
**严重度**：一般 — 可能在已销毁的组件上调用方法

**问题分析**：

```typescript
// loadConfig 中
if (this.username !== '' && this.password !== '' && this.autoLogin) {
  setTimeout(() => {
    this.doLogin();  // <--- 300ms 后执行，组件可能已销毁
  }, 300);
}

// resumeAll 中
setTimeout(async () => {
  await this.doAutoLogin('恢复登录');  // 同样问题
}, 300);
```

`aboutToDisappear()` 只调用了 `stopProbe()` 和 `stopKeepAlive()`，没有清除这些 setTimeout。如果用户快速退出 App，300ms 后 `doLogin` 会在已销毁的组件上执行。

**修复方案**：存储 timer ID 并在 aboutToDisappear 中清除：

```typescript
private initTimer: number = -1;

// loadConfig 中
this.initTimer = setTimeout(() => { this.doLogin(); }, 300);

// aboutToDisappear 中
if (this.initTimer !== -1) {
  clearTimeout(this.initTimer);
  this.initTimer = -1;
}
```

---

### B8. quickProbe 中 tcpSocket.close() 未 await

**文件**：`LoginService.ets` 第 384 行
**严重度**：一般 — socket 可能未正确关闭

**问题分析**：

```typescript
static async quickProbe(): Promise<boolean> {
  // ...
  await tcpSocket.connect({ ... timeout: 2000 });
  hilog.info(DOMAIN, TAG, 'socket探测: 服务器可达');
  tcpSocket.close();  // <--- 未 await，异步关闭
  return true;
  // finally 中: await connection.setAppNet(undefined)
}
```

`tcpSocket.close()` 返回 Promise 但未 await。在 finally 中 `setAppNet(undefined)` 可能在 socket 完全关闭前执行，干扰 socket 的关闭过程。

**修复方案**：`await tcpSocket.close()`

---

## 三、轻微 BUG（5 个）— 代码质量/注释

### B9. 注释 "每1分钟" 与实际 10 秒不符

**文件**：`Index.ets` 第 291 行

```typescript
// 前台保活：每1分钟   <--- 实际是 KEEPALIVE_INTERVAL=10000ms=10秒
this.keepAliveTimer = setInterval(async () => { ... }, KEEPALIVE_INTERVAL);
```

UI 文本（第 595、608 行）正确写了「每10秒」，但代码注释写「每1分钟」。修复：改为 `// 前台保活：每10秒`。

---

### B10. 保活间隔 10 秒过于激进

**文件**：`Index.ets` 第 13 行

```typescript
const KEEPALIVE_INTERVAL: number = 10000; // 10秒
```

每 10 秒发送一次完整登录请求过于激进：
- 认证服务器压力大
- 可能被识别为异常行为
- 电池消耗显著

建议改为 60 秒（60000ms）或更长。真正的保活应先检测网络连通性（`checkInternet`），仅在断线时重新登录。

---

### B11. work.parameters 参数类型不安全

**文件**：`CampusWorkExtension.ets` 第 16-17 行

```typescript
username = work.parameters['username'] as string;
password = work.parameters['password'] as string;
```

`as string` 类型断言不安全，如果值不是字符串（如 undefined），后续的 `!username` 检查可以处理，但类型不够严谨。建议使用 `String(work.parameters['username'] || '')`。

---

### B12. socketHttpGet 的 setTimeout 超时定时器未清除

**文件**：`LoginService.ets` 第 225-227 行

```typescript
setTimeout(() => {
  reject(new Error('socket receive timeout'));
}, 10000);
```

即使 Promise 已通过 'close' 或 'error' 事件 settle，这个 10 秒的 timeout 仍然挂着。虽然重复 reject 是 no-op，但 timer 资源未释放。应在 resolve/reject 前清除 timer（见 B1 修复方案中的 `clearTimeout(timerId)`）。

---

### B13. Promise 构造函数参数类型为 Function 过于宽松

**文件**：`LoginService.ets` 多处（第 73、212、225、556、637、723 行）

```typescript
new Promise<void>((resolve: Function) => { setTimeout(resolve, 300); })
new Promise<string>((resolve: Function, reject: Function) => { ... })
```

`Function` 类型过于宽松，不符合 ArkTS 的类型安全要求。应使用具体回调类型：

```typescript
new Promise<void>((resolve: () => void) => { setTimeout(resolve, 300); })
new Promise<string>((resolve: (value: string) => void, reject: (reason?: Error) => void) => { ... })
```

---

## 四、修复优先级建议

| 优先级 | BUG | 原因 |
|--------|-----|------|
| P0 立即修复 | B1 | socket 策略可能完全失效，且阻止 HTTP 回退 |
| P0 立即修复 | B2 | 后台保活任务可能无法注册 |
| P0 立即修复 | B3 | 用户注销后后台仍在登录，体验和安全问题 |
| P1 尽快修复 | B4 | 长期运行资源泄漏 |
| P1 尽快修复 | B5 | NetConnection 泄漏 |
| P1 尽快修复 | B6 | 并发竞态可能导致登录失败 |
| P2 计划修复 | B7 | 边缘场景，快速退出时触发 |
| P2 计划修复 | B8 | 潜在资源清理问题 |
| P3 随手修复 | B9-B13 | 代码质量和健壮性改进 |
