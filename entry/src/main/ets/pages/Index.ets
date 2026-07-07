import { LoginService, LoginResult, WifiSignalInfo, HistoryEntry } from '../service/LoginService';
import { preferences } from '@kit.ArkData';
import { common, wantAgent } from '@kit.AbilityKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { notificationManager } from '@kit.NotificationKit';
import { promptAction } from '@kit.ArkUI';
import { workScheduler, backgroundTaskManager } from '@kit.BackgroundTasksKit';
import { connection } from '@kit.NetworkKit';
import { ConfigurationConstant } from '@kit.AbilityKit';
const TAG: string = 'Index';
const DOMAIN: number = 0x0001;
const PREF_NAME: string = 'campus_net_prefs';
const NOTIFY_ONGOING_ID: number = 1002;
const SIGNAL_INTERVAL: number = 15000;
@Entry
@Component
struct Index {
  @State username: string = '';
  @State password: string = '';
  @State autoLogin: boolean = true;
  @State statusText: string = '等待操作';
  @State statusColor: string = '#999999';
  @State isLoading: boolean = false;
  @State lastLoginTime: string = '';
  @State keepAliveOn: boolean = false;
  @State isPaused: boolean = false;
  // 暗黑模式
  @State darkMode: string = 'system';
  @State isDark: boolean = false;
  // WiFi 信号
  @State wifiSSID: string = '';
  @State wifiRSSI: number = -100;
  @State wifiSignalLevel: number = 0;
  // SSID whitelist
  @State whitelistSSIDs: string[] = [];
  @State showWhitelist: boolean = false;
  // 登录历史
  @State historyList: HistoryEntry[] = [];
  @State showHistory: boolean = false;
  // 保活频率
  @State keepAliveInterval: number = 10; // seconds
  // DND period
  @State dndEnabled: boolean = false;
  @State dndStartHour: number = 23;
  @State dndEndHour: number = 7;
  @State showDndSettings: boolean = false;
  private uiContext: common.UIAbilityContext = this.getUIContext().getHostContext() as common.UIAbilityContext;
  private keepAliveTimer: number = -1;
  private netConnection: connection.NetConnection | null = null;
  private probeTimer: number = -1;
  private initTimer: number = -1;
  private resumeTimer: number = -1;
  private wifiMonitorActive: boolean = false;
  private backgroundTaskRunning: boolean = false;
  private keepAliveFailureCount: number = 0;
  private signalTimer: number = -1;
  private notificationTimer: number = -1;
  private onlineStartTime: number = 0;
  private onlineNotificationActive: boolean = false;
  private dndCheckTimer: number = -1;
  private isInDnd: boolean = false;
  private wifiReconnectTimer: number = -1;
  /**
   * 以 wifiManager.getLinkedInfo() 为真实来源的 WiFi 连接状态标记
   * connection.getDefaultNet() 在校园网认证时可能把默认网络识别为移动数据
   * 导致 netAvailable/netLost 不可靠，因此需要独立维护此标志
   */
  private wifiManagerConnected: boolean = false;
  /**
   * 防止 onWifiConnected() 作为事件源并发调用
   */
  private wifiConnecting: boolean = false;
  /**
   * onWifiConnected() 内部有 500ms 延迟定时器 ID，用于在 disconnect 时清除   */
  private connectDelayTimer: number = -1;
  // ========== 颜色系统 ==========
  getColor(name: string): string {
    let isDark: boolean = this.isDark ? true : false;
    if (name === 'bg')       return isDark ? '#1a1a1a' : '#ffffff';
    if (name === 'bgCard')   return isDark ? '#2a2a2a' : '#f8f8f8';
    if (name === 'bgInput')  return isDark ? '#333333' : '#f5f5f5';
    if (name === 'text')     return isDark ? '#e0e0e0' : '#333333';
    if (name === 'textSecondary') return isDark ? '#999999' : '#888888';
    if (name === 'textDim')  return isDark ? '#666666' : '#cccccc';
    if (name === 'textLabel')return isDark ? '#aaaaaa' : '#555555';
    if (name === 'border')   return isDark ? '#444444' : '#e0e0e0';
    if (name === 'btnOutline')return isDark ? '#3a3a3a' : '#f0f0f0';
    return '#000000';
  }
  applyTheme(): void {
    try {
      if (this.darkMode === 'system') {
        let colorMode = this.uiContext.config.colorMode;
        this.isDark = (colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_DARK);
      } else {
        this.isDark = (this.darkMode === 'dark');
      }
    } catch (e) {
      this.isDark = false;
    }
  }
  cycleDarkMode(): void {
    if (this.darkMode === 'system') {
      this.darkMode = 'dark';
    } else if (this.darkMode === 'dark') {
      this.darkMode = 'light';
    } else {
      this.darkMode = 'system';
    }
    this.applyTheme();
    let cycleSelf = this;
    cycleSelf.saveConfig().catch((e: Error): void => { hilog.warn(DOMAIN, TAG, 'saveConfig failed in cycleDarkMode'); });
  }
  getDarkModeLabel(): string {
    if (this.darkMode === 'system') return '跟随系统';
    if (this.darkMode === 'dark') return '深色';
    return '浅色';
  }
  // ========== 生命周期 ==========
  aboutToAppear(): void {
    LoginService.setContext(this.uiContext);
    this.applyTheme();
    this.loadConfig();
  }
  aboutToDisappear(): void {
    if (this.initTimer !== -1) {
      clearTimeout(this.initTimer);
      this.initTimer = -1;
    }
    if (this.resumeTimer !== -1) {
      clearTimeout(this.resumeTimer);
      this.resumeTimer = -1;
    }
    if (this.connectDelayTimer !== -1) {
      clearTimeout(this.connectDelayTimer);
      this.connectDelayTimer = -1;
    }
    this.stopWiFiReconnectWatch();
    this.stopSignalMonitor();
    this.cancelOnlineNotification();
    this.stopProbe();
    if (this.keepAliveTimer !== -1) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = -1;
    }
    this.stopDndChecker();
    if (this.netConnection !== null) {
      try {
        this.netConnection.unregister((err: Error): void => {
          if (err) { hilog.warn(DOMAIN, TAG, 'Unregister WiFi monitor failed: %{public}s', err.message); }
        });
      } catch (e) { /* ignore */ }
      this.netConnection = null;
      this.wifiMonitorActive = false;
    }
  }
  // ========== 配置读写 ==========
  async loadConfig(): Promise<void> {
  let self = this;
    try {
      let pref = await preferences.getPreferences(this.uiContext, PREF_NAME);
      let u = await pref.get('username', '');
      let p = await pref.get('password', '');
      let a = await pref.get('autoLogin', true);
      let t = await pref.get('lastLoginTime', '');
      let dm = await pref.get('darkMode', 'system');
      let keepAliveSaved = await pref.get('keepAliveOn', false);
      let onlineStart = await pref.get('onlineStartTime', 0);
      let kaInterval = await pref.get('keepAliveInterval', 10);
      let dndOn = await pref.get('dndEnabled', false);
      let dndStart = await pref.get('dndStartHour', 23);
      let dndEnd = await pref.get('dndEndHour', 7);
      this.username = u as string;
      this.password = p as string;
      this.autoLogin = a as boolean;
      this.lastLoginTime = t as string;
      this.darkMode = dm as string;
      this.onlineStartTime = onlineStart as number;
      this.keepAliveInterval = kaInterval as number;
      this.dndEnabled = dndOn as boolean;
      this.dndStartHour = dndStart as number;
      this.dndEndHour = dndEnd as number;
      this.applyTheme();
      // restore keepAlive state
      if (keepAliveSaved) {
        this.keepAliveOn = true;
        // 恢复在线通知（免打扰时段跳过）
        if (this.onlineStartTime > 0 && !this.isInDndPeriod()) {
          this.startOnlineNotification();
        }
      }
      // 加载白名单和历史
      await LoginService.loadWhitelist();
      this.whitelistSSIDs = LoginService.getWhitelist();
      await this.refreshHistory();
      if (this.username !== '' && this.password !== '' && this.autoLogin) {
        this.startWifiMonitor();
        this.ensureBackgroundRunning();
        this.startSignalMonitor();
        self.initTimer = setTimeout((): void => {
          self.doLogin();
        }, 300);
      }
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '加载配置失败: %{public}s', String(e as Error));
    }
  }
  async saveConfig(): Promise<void> {
    try {
      let pref = await preferences.getPreferences(this.uiContext, PREF_NAME);
      await pref.put('username', this.username);
      await pref.put('password', this.password);
      await pref.put('autoLogin', this.autoLogin);
      await pref.put('lastLoginTime', this.lastLoginTime);
      await pref.put('darkMode', this.darkMode);
      await pref.put('keepAliveOn', this.keepAliveOn);
      await pref.put('onlineStartTime', this.onlineStartTime);
      await pref.put('keepAliveInterval', this.keepAliveInterval);
      await pref.put('dndEnabled', this.dndEnabled);
      await pref.put('dndStartHour', this.dndStartHour);
      await pref.put('dndEndHour', this.dndEndHour);
      await pref.flush();
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '加载配置失败: %{public}s', String(e as Error));
    }
  }
  // ========== WiFi 信号监控 ==========
  startSignalMonitor(): void {
    if (this.signalTimer !== -1) {
      return;
    }
    this.refreshWifiSignal();
    let self = this;
    self.signalTimer = setInterval((): void => {
      self.refreshWifiSignal();
    }, SIGNAL_INTERVAL);
  }
  stopSignalMonitor(): void {
    if (this.signalTimer !== -1) {
      clearInterval(this.signalTimer);
      this.signalTimer = -1;
    }
  }
  async refreshWifiSignal(): Promise<void> {
    await this.checkWifiStateByManager();
  }
  /**
   * 以 wifiManager 为真实来源检查 WiFi 状态
   * 当系统把默认网络切到移动数据时，connection 事件可能误诊断开
   * 但 wifiManager 仍能读到 SSID，据此修正状态并触发认证
   */
  async checkWifiStateByManager(): Promise<void> {
    let sig = await LoginService.getWifiSignal();
    this.wifiSSID = sig.ssid;
    this.wifiRSSI = sig.rssi;
    this.wifiSignalLevel = sig.level;
    let nowConnected = sig.ssid !== '';
    if (nowConnected && !this.wifiManagerConnected) {
      this.wifiManagerConnected = true;
      hilog.info(DOMAIN, TAG, 'wifiManager detected WiFi connection (SSID=%{public}s), trigger auth', sig.ssid);
      await this.onWifiConnected();
    } else if (!nowConnected && this.wifiManagerConnected) {
      this.wifiManagerConnected = false;
      hilog.info(DOMAIN, TAG, 'wifiManager检测到WiFi断开');
      this.onWifiDisconnected();
    }
  }
  signalBars(level: number): string {
    if (level <= 0) return '·';
    if (level === 1) return '1';
    if (level === 2) return '▂▄';
    if (level === 3) return '3';
    return '▂▄▆█';
  }
  signalBarColor(level: number): string {
    if (level >= 3) return '#2e7d32';
    if (level >= 2) return '#ff9800';
    return '#c62828';
  }
  // ========== 通知栏常驻 ==========
  startOnlineNotification(): void {
    let self = this;
    if (this.onlineNotificationActive) {
      return;
    }
    this.onlineNotificationActive = true;
    this.updateOnlineNotification();
    self.notificationTimer = setInterval((): void => {
      self.updateOnlineNotification();
    }, 60000);
  }
  updateOnlineNotification(): void {
    try {
      let elapsed = Math.floor((Date.now() - this.onlineStartTime) / 1000);
      let h = Math.floor(elapsed / 3600);
      let m = Math.floor((elapsed % 3600) / 60);
      let timeStr = h > 0 ? h + '小时' + m + '分钟' : m + '分钟';
      notificationManager.publish({
        id: NOTIFY_ONGOING_ID,
        content: {
          notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT,
          normal: {
            title: '校园网已连接',
            text: 'Online ' + timeStr + '  keepalive',
            additionalText: 'CUST Campus Net Auto Login'
          }
        },
        isOngoing: true
      } as notificationManager.NotificationRequest);
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '更新在线通知失败');
    }
  }
  cancelOnlineNotification(): void {
    this.onlineNotificationActive = false;
    if (this.notificationTimer !== -1) {
      clearInterval(this.notificationTimer);
      this.notificationTimer = -1;
    }
    try {
      notificationManager.cancel(NOTIFY_ONGOING_ID);
    } catch (e) {
      // ignore
    }
  }
  // ========== SSID 白名单 ==========
  async addCurrentToWhitelist(): Promise<void> {
    let ssid = await LoginService.getCurrentSSID();
    if (ssid === '') {
      this.statusText = 'Not connected to WiFi, cannot add';
      this.statusColor = '#ff9800';
      return;
    }
    await LoginService.addToWhitelist(ssid);
    this.whitelistSSIDs = LoginService.getWhitelist();
    this.statusText = '已添加白名单: ' + ssid;
    this.statusColor = '#2e7d32';
  }
  async removeFromWhitelist(ssid: string): Promise<void> {
    await LoginService.removeFromWhitelist(ssid);
    this.whitelistSSIDs = LoginService.getWhitelist();
  }
  // ========== 登录历史 ==========
  async refreshHistory(): Promise<void> {
    this.historyList = await LoginService.getHistory();
  }
  getHistoryIcon(type: string, success: boolean): string {
    if (type === 'login' && success) return 'O';
    if (type === 'login' && !success) return 'X';
    if (type === 'logout') return '-';
    if (type === 'disconnect') return '!';
    if (type === 'auto') return 'A';
    return '·';
  }
  getHistoryColor(type: string, success: boolean): string {
    if (type === 'login' && success) return '#2e7d32';
    if (type === 'login' && !success) return '#c62828';
    if (type === 'logout') return '#ff9800';
    if (type === 'disconnect') return '#e53935';
    if (type === 'auto') return '#1565c0';
    return '#999999';
  }
  async clearHistory(): Promise<void> {
    await LoginService.clearHistory();
    this.historyList = [];
  }
  // ========== 登录/注销 ==========
  async doLogin(): Promise<void> {
    try {
      if (this.username === '' || this.password === '') {
        this.statusText = '请输入账号和密码';
        this.statusColor = '#e53935';
        return;
      }
      this.isLoading = true;
      await this.saveConfig();
      this.statusText = '正在登录...';
      this.statusColor = '#1565c0';
      let result: LoginResult = await LoginService.doLogin(this.username, this.password);
      this.isLoading = false;
      if (result.success) {
        this.statusText = '登录成功: ' + result.message;
        this.statusColor = '#2e7d32';
        this.lastLoginTime = this.getNowStr();
        this.onlineStartTime = Date.now();
        await this.saveConfig();
        await LoginService.addHistory('login', result.message, true);
        await this.refreshHistory();
        this.pushNotification('Campus Net Login Success', result.message);
        this.startOnlineNotification();
        // show toast, auto close after 10s
        let toastOpt: promptAction.ShowToastOptions = { message: "登录成功: " + result.message, duration: 10000 };
        promptAction.showToast(toastOpt);
        if (this.autoLogin) {
          this.startKeepAlive();
        }
      } else {
        let diag = LoginService.diagnoseError(result.message);
        this.statusText = diag;
        this.statusColor = '#c62828';
        await LoginService.addHistory('login', result.message, false);
        await this.refreshHistory();
        if (result.message.indexOf('2300007') >= 0 || result.message.indexOf('2300028') >= 0 ||
            result.message.indexOf('timeout') >= 0 || result.message.indexOf('Timeout') >= 0) {
          this.statusColor = '#ff9800';
          if (result.message.indexOf('2300007') >= 0) {
            this.startProbe();
          }
        }
        this.pushNotification('Campus Net Login Failed', diag);
      }
    } catch (e) {
      this.isLoading = false;
      let errMsg = '未知错误';
      if ((e as Error) instanceof Error) {
        errMsg = (e as Error).message;
      } else {
        errMsg = String(e as Error);
      }
      this.statusText = LoginService.diagnoseError(errMsg);
      this.statusColor = '#c62828';
      hilog.error(DOMAIN, TAG, 'doLogin异常: %{public}s', errMsg);
    }
  }
  async doLogout(): Promise<void> {
    try {
      if (this.username === '' || this.password === '') {
        this.statusText = '请输入账号和密码';
        this.statusColor = '#e53935';
        return;
      }
      this.isLoading = true;
      this.isPaused = false;
      this.statusText = '正在注销...';
      this.statusColor = '#1565c0';
      this.stopKeepAlive();
      this.cancelOnlineNotification();
      this.onlineStartTime = 0;
      await this.saveConfig();
      let result: LoginResult = await LoginService.doLogout(this.username, this.password);
      this.isLoading = false;
      if (result.success) {
        this.statusText = '已注销: ' + result.message;
      } else if (result.message.indexOf('2300007') >= 0 || result.message.indexOf('2300028') >= 0 || result.message.indexOf('timeout') >= 0) {
        this.statusText = 'Disconnected (server unreachable, remote logged out)';
      } else {
        this.statusText = '已注销: ' + result.message;
      }
      this.statusColor = '#ff9800';
      await LoginService.addHistory('logout', this.statusText, true);
      await this.refreshHistory();
      this.pushNotification('校园网已注销', this.statusText);
    } catch (e) {
      this.isLoading = false;
      this.statusText = 'Disconnected (local logged out)';
      this.statusColor = '#ff9800';
    }
  }
  async doAutoLogin(source: string): Promise<void> {
    this.statusText = source + '，正在自动登录...';
    this.statusColor = '#1565c0';
    let result: LoginResult = await LoginService.doLogin(this.username, this.password);
    if (result.success) {
      this.statusText = '登录成功: ' + result.message;
      this.statusColor = '#2e7d32';
      this.lastLoginTime = this.getNowStr();
      this.onlineStartTime = Date.now();
      await this.saveConfig();
      await LoginService.addHistory('auto', result.message, true);
      await this.refreshHistory();
        this.pushNotification('Campus Net Auto Login Success', result.message);
      this.startOnlineNotification();
      // show auto-login toast, auto close after 10s
      let toastAuto: promptAction.ShowToastOptions = { message: "自动登录成功: " + result.message, duration: 10000 };
      promptAction.showToast(toastAuto);
      if (this.autoLogin) {
        this.startKeepAlive();
      }
    } else {
      let diag = LoginService.diagnoseError(result.message);
      if (result.message.indexOf('2300007') >= 0) {
        this.statusText = source + '，等待服务器响应...';
        this.statusColor = '#ff9800';
        this.startProbe();
      } else {
        this.statusText = '自动登录失败: ' + diag;
        this.statusColor = '#ff9800';
      }
      await LoginService.addHistory('auto', result.message, false);
      await this.refreshHistory();
    }
  }
  // ========== 探测 ==========
  async startProbe(): Promise<void> {
    let self = this;
    if (this.probeTimer !== -1) {
      return;
    }
    this.statusText = '正在检测校园网服务器...\n连接后将自动完成认证';
    this.statusColor = '#ff9800';
    hilog.info(DOMAIN, TAG, 'Start connection probe, check every 5s');
    self.probeTimer = setInterval(async (): Promise<void> => {
      let reachable: boolean = await LoginService.quickProbe();
      if (reachable) {
        hilog.info(DOMAIN, TAG, 'Server reachable, trigger login now');
        self.stopProbe();
        await this.doAutoLogin('服务器已恢复');
      }
    }, 5000);
  }
  stopProbe(): void {
    if (this.probeTimer !== -1) {
      clearInterval(this.probeTimer);
      this.probeTimer = -1;
      hilog.info(DOMAIN, TAG, '连接轮询已停止');
    }
  }
  // ========== WiFi 监听 ==========
  startWifiMonitor(): void {
    let self = this;
    if (self.wifiMonitorActive) {
      return;
    }
    try {
      self.netConnection = connection.createNetConnection();
      self.netConnection.on('netAvailable', async (netHandle: connection.NetHandle): Promise<void> => {
        hilog.info(DOMAIN, TAG, '网络可达事件, netId=%{public}d', netHandle.netId);
        try {
          let caps: connection.NetCapabilities = await connection.getNetCapabilities(netHandle);
          if (caps && caps.bearerTypes) {
            for (let i = 0; i < caps.bearerTypes.length; i++) {
              if (caps.bearerTypes[i] === connection.NetBearType.BEARER_WIFI) {
                hilog.info(DOMAIN, TAG, 'WiFi网络已连接，开始自动认证...');
                await self.onWifiConnected();
                break;
              }
            }
          }
        } catch (e) {
          hilog.warn(DOMAIN, TAG, '处理网络可达事件失败: %{public}s', String(e as Error));
        }
      });
      self.netConnection.on('netLost', async (netHandle: connection.NetHandle): Promise<void> => {
        hilog.info(DOMAIN, TAG, '网络断开, netId=%{public}d', netHandle.netId);
        // netLost may fire when system switches to mobile data,
        // but WiFi still physically connected; verify with wifiManager first
        try {
          let sig = await LoginService.getWifiSignal();
          if (sig.ssid !== '') {
            hilog.info(DOMAIN, TAG, 'netLost but wifiManager still sees SSID=%{public}s, ignore', sig.ssid);
            return;
          }
        } catch (e) {
          // wifiManager 查询失败，按断开处理
        }
        self.onWifiDisconnected();
      });
      self.netConnection.register((err: Error): void => {
        if (err) {
          hilog.warn(DOMAIN, TAG, 'WiFi网络监听注册失败: %{public}s', err.message);
        } else {
          self.wifiMonitorActive = true;
          hilog.info(DOMAIN, TAG, 'WiFi网络监听器已启动（用于保活）');
          self.checkCurrentWifiAndLogin();
        }
      });
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '启动WiFi监听异常: %{public}s', String(e as Error));
    }
  }
  stopWifiMonitor(): void {
    this.stopWiFiReconnectWatch();
    if (this.netConnection !== null) {
      let conn = this.netConnection;
      try {
        conn.unregister((err: Error): void => {
          if (err) { hilog.warn(DOMAIN, TAG, '注销WiFi监听失败: %{public}s', err.message); }
        });
      } catch (e) { /* ignore */ }
      this.netConnection = null;
      this.wifiMonitorActive = false;
      hilog.info(DOMAIN, TAG, 'WiFi监听器已停止');
    }
  }
  async onWifiConnected(): Promise<void> {
    // 重入守卫：避免 netAvailable + checkWifiStateByManager 并发调用导致冲突
    if (this.wifiConnecting) {
      hilog.info(DOMAIN, TAG, 'onWifiConnected已在处理中，忽略重复调用');
      return;
    }
    this.wifiConnecting = true;
    this.stopWiFiReconnectWatch(); // WiFi已回来，停止主动检测
    //
    // clear old delay timer to avoid stale setTimeout triggers
    if (this.connectDelayTimer !== -1) {
      clearTimeout(this.connectDelayTimer);
      this.connectDelayTimer = -1;
    }
    this.wifiManagerConnected = true;
    if (this.isPaused) {
      this.wifiConnecting = false;
      return;
    }
    if (this.username === '' || this.password === '') {
      this.wifiConnecting = false;
      return;
    }
    //
    // SSID whitelist check
    let ssid = await LoginService.getCurrentSSID();
    let allowed = await LoginService.isSSIDAllowed(ssid);
    if (!allowed) {
      hilog.info(DOMAIN, TAG, 'WiFi SSID[%{public}s] not in whitelist, skip', ssid);
      this.statusText = '已连接 ' + (ssid || 'WiFi') + '\n不在白名单中，未触发认证';
      this.statusColor = '#888888';
      this.wifiConnecting = false;
      return;
    }
    //
    // WiFi reconnected, old keepAlive session invalid, force re-auth
    // stop using checkInternet() to pre-judge; campus net route may
    // be temporarily reachable before Portal auth, causing false "already online"
    if (this.keepAliveOn || this.keepAliveTimer !== -1) {
      hilog.info(DOMAIN, TAG, 'WiFi reconnected, stop old keepalive and wait route stable');
      this.stopKeepAlive();
      // 等 500ms 等 DHCP/路由稳定后再认证，避免 2300007
      let self = this;
      self.connectDelayTimer = setTimeout((): void => {
        self.connectDelayTimer = -1;
        self.wifiConnecting = false;
        hilog.info(DOMAIN, TAG, 'WiFi重连，立即触发自动认证');
        self.doAutoLogin('检测到WiFi');
      }, 500);
      return;
    }
    this.wifiConnecting = false;
    hilog.info(DOMAIN, TAG, 'WiFi已连接，立即触发自动认证');
    this.doAutoLogin('检测到WiFi');
  }
  async checkCurrentWifiAndLogin(): Promise<void> {
    try {
      //
      // use wifiManager as ground truth, avoid connection marking unauthenticated campus net as no-network
      let sig = await LoginService.getWifiSignal();
      if (sig.ssid !== '') {
        this.wifiSSID = sig.ssid;
        this.wifiRSSI = sig.rssi;
        this.wifiSignalLevel = sig.level;
        this.wifiManagerConnected = true;
        hilog.info(DOMAIN, TAG, 'Probe sees connected WiFi(SSID=%{public}s), trigger auth', sig.ssid);
        await this.onWifiConnected();
        return;
      }
      hilog.info(DOMAIN, TAG, '当前无WiFi，等待WiFi连接');
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '主动检查当前网络失败: %{public}s', String(e as Error));
    }
  }
  onWifiDisconnected(): void {
    // WiFi 断开后立即停止保活，避免无效请求消耗电量和 API 调用
    this.wifiManagerConnected = false;
    this.wifiConnecting = false; // 释放 onWifiConnected 的重入锁
    // 清除 onWifiConnected 中到期的 500ms 延迟定时器
    // 防止断开后旧定时器仍触发登录
    if (this.connectDelayTimer !== -1) {
      clearTimeout(this.connectDelayTimer);
      this.connectDelayTimer = -1;
    }
    if (this.keepAliveOn) {
      this.stopKeepAlive();
    }
    this.stopProbe();
    this.wifiSSID = '';
    this.wifiRSSI = -100;
    this.wifiSignalLevel = 0;
    this.statusText = 'WiFi已断开，等待重新连接...';
    this.statusColor = '#ff9800';
    LoginService.addHistory('disconnect', 'WiFi disconnected', false)
      .then((): Promise<void> => this.refreshHistory())
      .catch((e: Error): void => { hilog.warn(DOMAIN, TAG, 'History/save failed in onWifiDisconnected'); });
    //
    // Start active watch: use wifiManager as source, probe reconnection every 3s
    this.startWiFiReconnectWatch();
  }
  startWiFiReconnectWatch(): void {
    if (this.wifiReconnectTimer !== -1) {
      return;
    }
    hilog.info(DOMAIN, TAG, 'Start WiFi reconnect watch (every 3s, based on wifiManager)');
    this.scheduleWifiReconnectCheck();
  }
  private scheduleWifiReconnectCheck(): void {
    let self = this;
    this.wifiReconnectTimer = setTimeout((): void => {
      self.checkWifiStateByManager().then((): void => {
        self.scheduleWifiReconnectCheck();
      }).catch((_reason: Object): void => {
        self.scheduleWifiReconnectCheck();
      });
    }, 3000);
  }
  stopWiFiReconnectWatch(): void {
    if (this.wifiReconnectTimer !== -1) {
      clearTimeout(this.wifiReconnectTimer);
      this.wifiReconnectTimer = -1;
      hilog.info(DOMAIN, TAG, 'WiFi reconnect watch stopped');
    }
  }
  // ========== 免打扰 & 保活频率 ==========
  /**
   * 判断当前时间是否在免打扰时段   */
  isInDndPeriod(): boolean {
    if (!this.dndEnabled) {
      return false;
    }
    let now: number = new Date().getHours();
    if (this.dndStartHour < this.dndEndHour) {
      // 同日: 如 2:00-6:00
      return now >= this.dndStartHour && now < this.dndEndHour;
    }
    // 跨日: 如 23:00-7:00
    return now >= this.dndStartHour || now < this.dndEndHour;
  }
  /**
   * 获取当前应使用的保活间隔（毫秒）
   */
  getCurrentKeepAliveDelay(): number {
    if (this.isInDndPeriod()) {
      return 1800000; // 30分钟
    }
    return this.keepAliveInterval * 1000;
  }
  /**
   * 启动免打扰时段检测定时器（每分钟检查一次）
   */
  startDndChecker(): void {
    let self = this;
    if (this.dndCheckTimer !== -1) {
      return;
    }
    this.isInDnd = this.isInDndPeriod();
    self.dndCheckTimer = setInterval((): void => {
      let currentlyInDnd: boolean = self.isInDndPeriod();
      if (currentlyInDnd !== self.isInDnd) {
        hilog.info(DOMAIN, TAG, '免打扰状态切换: %{public}s -> %{public}s',
          String(self.isInDnd), String(currentlyInDnd));
        self.isInDnd = currentlyInDnd;
        //
        // Restart keep-alive to apply new interval
        if (self.keepAliveOn) {
          if (currentlyInDnd) {
            self.cancelOnlineNotification();
            self.statusText = 'DND 开启 check every 30 min';
            self.statusColor = '#1976d2';
          } else {
            self.statusText = 'DND ended 恢复正常 check';
            self.statusColor = '#2e7d32';
            // 恢复通知
            if (self.onlineStartTime > 0) {
              self.startOnlineNotification();
            }
          }
          //
          // Restart keep-alive timer
          if (self.keepAliveTimer !== -1) {
            clearInterval(self.keepAliveTimer);
            self.keepAliveTimer = -1;
          }
          self.restartKeepAliveWithDelay();
        }
      }
    }, 60000); // check every minute
  }
  stopDndChecker(): void {
    if (this.dndCheckTimer !== -1) {
      clearInterval(this.dndCheckTimer);
      this.dndCheckTimer = -1;
    }
    this.isInDnd = false;
  }
  /**
   * 用户手动修改 DND 时间后，立即检查并应用状态切换   */
  checkDndTransition(): void {
    if (!this.dndEnabled || this.keepAliveTimer === -1) {
      return;
    }
    let currentlyInDnd: boolean = this.isInDndPeriod();
    if (currentlyInDnd !== this.isInDnd) {
      this.isInDnd = currentlyInDnd;
      if (currentlyInDnd) {
        this.cancelOnlineNotification();
        this.statusText = 'DND 开启 check every 30 min';
        this.statusColor = '#1976d2';
      } else {
        this.statusText = 'DND ended 恢复正常 check';
        this.statusColor = '#2e7d32';
        if (this.onlineStartTime > 0) {
          this.startOnlineNotification();
        }
      }
    }
    //
    // Always restart timer to apply latest interval
    clearInterval(this.keepAliveTimer);
    this.keepAliveTimer = -1;
    this.restartKeepAliveWithDelay();
  }
  /**
   * 用当前有效的间隔重启保活定时器
   */
  restartKeepAliveWithDelay(): void {
    let self = this;
    if (this.keepAliveTimer !== -1) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = -1;
    }
    let delay: number = this.getCurrentKeepAliveDelay();
    self.keepAliveTimer = setInterval(async (): Promise<void> => {
      //
      // Skip actual login during DND period
      if (self.isInDndPeriod()) {
        hilog.info(DOMAIN, TAG, 'DND period, skip keepalive probe');
        return;
      }
      hilog.info(DOMAIN, TAG, 'Keepalive probe start');
      let result: LoginResult = await LoginService.doLogin(self.username, self.password);
      if (result.success) {
        self.keepAliveFailureCount = 0;
        hilog.info(DOMAIN, TAG, '保活登录成功: %{public}s', result.message);
      } else {
        self.keepAliveFailureCount++;
        hilog.warn(DOMAIN, TAG, '保活登录失败(%{public}d次): %{public}s', self.keepAliveFailureCount, result.message);
        let unreachable: boolean =
          result.message.indexOf('2300007') >= 0 ||
          result.message.indexOf('2300028') >= 0 ||
          result.message.indexOf('timeout') >= 0 ||
          result.message.indexOf('Timeout') >= 0 ||
          result.message.indexOf('网络') >= 0;
        if (unreachable || self.keepAliveFailureCount >= 3) {
          if (self.keepAliveTimer !== -1) {
            clearInterval(self.keepAliveTimer);
            self.keepAliveTimer = -1;
          }
          self.keepAliveOn = false;
          self.saveConfig();
          self.cancelOnlineNotification();
          self.statusText = '网络已断开，等待校园网恢复...';
          self.statusColor = '#ff9800';
          self.startProbe();
        }
      }
    }, delay);
    hilog.info(DOMAIN, TAG, '保活定时器已启动，间隔 %{public}dms，免打扰: %{public}s',
      delay, String(this.isInDndPeriod()));
  }
  getCurrentIntervalLabel(): string {
    if (this.keepAliveOn || this.keepAliveTimer !== -1) {
      return this.isInDndPeriod() ? 'DND (30min)' : `every ${this.keepAliveInterval}s`;
    }
    return `every ${this.keepAliveInterval}s`;
  }
  // ========== 保活 ==========
  pauseAll(): void {
    this.isPaused = true;
    this.stopProbe();
    this.stopKeepAlive();
    this.statusText = 'Auto login paused';
    this.statusColor = '#ff9800';
    hilog.info(DOMAIN, TAG, '所有自动任务已暂停');
  }
  resumeAll(): void {
    let self = this;
    this.isPaused = false;
    if (this.username !== '' && this.password !== '') {
      this.statusText = '恢复中，正在登录...';
      this.statusColor = '#1565c0';
      self.resumeTimer = setTimeout(async (): Promise<void> => {
        await self.doAutoLogin('恢复登录');
      }, 300);
    } else {
      self.statusText = 'Resumed (enter account first)';
      self.statusColor = '#ff9800';
    }
    hilog.info(DOMAIN, TAG, 'Resume task done');
  }
  restartBackground(): void {
    this.stopKeepAlive();
    this.ensureBackgroundRunning();
    this.statusText = '后台任务已重新启动，正在登录...';
    this.statusColor = '#1565c0';
    this.doAutoLogin('重启后台');
    hilog.info(DOMAIN, TAG, '后台任务手动重启，已触发登录');
  }
  getNowStr(): string {
    let d = new Date();
    let mm = String(d.getMonth() + 1).padStart(2, '0');
    let dd = String(d.getDate()).padStart(2, '0');
    let hh = String(d.getHours()).padStart(2, '0');
    let mi = String(d.getMinutes()).padStart(2, '0');
    let ss = String(d.getSeconds()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd + ' ' + hh + ':' + mi + ':' + ss;
  }
  async ensureBackgroundRunning(): Promise<void> {
    if (this.backgroundTaskRunning) {
      return;
    }
    try {
      let agentInfo: wantAgent.WantAgentInfo = {
        wants: [{ bundleName: 'com.campus.netlogin', abilityName: 'EntryAbility' }],
        requestCode: 0,
        actionType: wantAgent.OperationType.START_ABILITY
      };
      let agent = await wantAgent.getWantAgent(agentInfo);
      await backgroundTaskManager.startBackgroundRunning(this.uiContext, ['dataTransfer'], agent);
      this.backgroundTaskRunning = true;
      hilog.info(DOMAIN, TAG, '后台长时任务已启动（用于保活）');
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '启动后台长时任务失败: %{public}s', String(e as Error));
    }
  }
  stopBackgroundRunning(): void {
    if (!this.backgroundTaskRunning) {
      return;
    }
    try {
      backgroundTaskManager.stopBackgroundRunning(this.uiContext);
      this.backgroundTaskRunning = false;
      hilog.info(DOMAIN, TAG, 'Background long-running task stopped');
    } catch (e) { /* ignore */ }
  }
  startKeepAlive(): void {
    if (this.keepAliveTimer !== -1) {
      return;
    }
    this.keepAliveOn = true;
    this.keepAliveFailureCount = 0;
    let startKaSelf = this;
    startKaSelf.saveConfig().catch((e: Error): void => { hilog.warn(DOMAIN, TAG, 'saveConfig failed in startKeepAlive'); });
    this.restartKeepAliveWithDelay();
    this.startDndChecker();
    this.startBackgroundWork();
  }
  stopKeepAlive(): void {
    this.stopProbe();
    this.stopDndChecker();
    if (this.keepAliveTimer !== -1) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = -1;
      hilog.info(DOMAIN, TAG, 'Keepalive timer stopped');
    }
    this.keepAliveOn = false;
    this.saveConfig();
    this.stopBackgroundWork();
  }
  startBackgroundWork(): void {
    try {
      let params: Record<string, string> = {
        'username': this.username,
        'password': this.password
      };
      let work: workScheduler.WorkInfo = {
        workId: 1001,
        bundleName: 'com.campus.netlogin',
        abilityName: 'CampusWorkExtension',
        isRepeat: true,
        repeatCycleTime: 30,
        isPersisted: true,
        parameters: params
      };
      workScheduler.startWork(work);
      hilog.info(DOMAIN, TAG, 'Background keepalive work registered');
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '注册后台任务异常: %{public}s', String(e as Error));
    }
  }
  stopBackgroundWork(): void {
    try {
      let work: workScheduler.WorkInfo = {
        workId: 1001,
        bundleName: 'com.campus.netlogin',
        abilityName: 'CampusWorkExtension'
      };
      workScheduler.stopWork(work, true);
      hilog.info(DOMAIN, TAG, 'Background keepalive work stopped');
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '停止后台任务异常: %{public}s', String(e as Error));
    }
  }
  pushNotification(title: string, text: string): void {
    try {
      notificationManager.publish({
        id: 1001,
        content: {
          notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT,
          normal: {
            title: title,
            text: text,
            additionalText: 'CUST Campus Net Auto Login'
          }
        }
      } as notificationManager.NotificationRequest);
    } catch (e) {
      hilog.warn(DOMAIN, TAG, '通知发送失败: %{public}s', String(e as Error));
    }
  }
  // ========== UI ==========
  build() {
    Column() {
      Scroll() {
        Column() {
          // 标题
          Text('CUST 校园网 Campus Net Login')
            .fontSize(22)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.getColor('text'))
            .margin({ top: 12, bottom: 4 })
          Text('自动登录 · 无感连接')
            .fontSize(13)
            .fontColor('#999999')
            .margin({ bottom: 8 })
          //
          // WiFi signal bar
          if (this.wifiSSID !== '') {
            Row() {
              Text(this.wifiSSID)
                .fontSize(12)
                .fontColor(this.getColor('textSecondary'))
                .maxLines(1)
                .constraintSize({ maxWidth: 120 })
              Text('  ' + this.signalBars(this.wifiSignalLevel))
                .fontSize(14)
                .fontColor(this.signalBarColor(this.wifiSignalLevel))
              Text(' ' + String(this.wifiRSSI) + 'dBm')
                .fontSize(11)
                .fontColor(this.getColor('textDim'))
              Blank()
              Text(this.getDarkModeLabel())
                .fontSize(11)
                .fontColor('#4a90d9')
                .onClick((): void => { this.cycleDarkMode(); })
            }
            .width('100%')
            .padding({ left: 4, right: 4, bottom: 8 })
          }
          // 账号
          Column({ space: 4 }) {
            Text('账号').fontSize(13).fontColor(this.getColor('textSecondary')).alignSelf(ItemAlign.Start)
            TextInput({ text: this.username, placeholder: '输入学号' })
              .fontSize(16)
              .height(44)
              .backgroundColor(this.getColor('bgInput'))
              .borderRadius(8)
              .onChange((value: string): void => { this.username = value; })
          }
          .width('100%')
          .padding({ left: 4, right: 4, bottom: 10 })
          // 密码
          Column({ space: 4 }) {
            Text('密码').fontSize(13).fontColor(this.getColor('textSecondary')).alignSelf(ItemAlign.Start)
            TextInput({ text: this.password, placeholder: '输入密码' })
              .type(InputType.Password)
              .fontSize(16)
              .height(44)
              .backgroundColor(this.getColor('bgInput'))
              .borderRadius(8)
              .onChange((value: string): void => { this.password = value; })
          }
          .width('100%')
          .padding({ left: 4, right: 4, bottom: 14 })
          // 开关：自动登录 + 暗黑模式
          Row() {
            Toggle({ type: ToggleType.Switch, isOn: this.autoLogin })
              .selectedColor('#4a90d9')
              .onChange((isOn: boolean): void => {
                this.autoLogin = isOn;
                if (!isOn) {
                  this.stopKeepAlive();
                  this.cancelOnlineNotification();
                  this.stopBackgroundRunning();
                } else {
                  this.startWifiMonitor();
                  this.ensureBackgroundRunning();
                }
                this.saveConfig();
              })
            Text(' 自动登录')
              .fontSize(13)
              .fontColor(this.getColor('textLabel'))
            Blank()
            Text('主题: ' + this.getDarkModeLabel())
              .fontSize(12)
              .fontColor('#4a90d9')
              .onClick((): void => { this.cycleDarkMode(); })
          }
          .width('100%')
          .padding({ left: 4, right: 4, bottom: 16 })
          // 登录按钮
          Button(this.isLoading ? 'Logining...' : 'Login')
            .width('100%')
            .height(48)
            .fontSize(16)
            .fontWeight(FontWeight.Medium)
            .fontColor('#ffffff')
            .backgroundColor(this.isLoading ? '#a0c4e8' : '#4a90d9')
            .borderRadius(12)
            .enabled(!this.isLoading)
            .onClick((): void => {
              try { this.doLogin(); } catch (e) {
                this.statusText = 'onClick异常: ' + String(e as Error);
                this.statusColor = '#c62828';
              }
            })
          // 暂停/恢复
          Button(this.isPaused ? '继续运行' : '暂停自动登录')
            .width('100%')
            .height(42)
            .fontSize(15)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.isPaused ? '#ffffff' : this.getColor('textSecondary'))
            .backgroundColor(this.isPaused ? '#2e7d32' : this.getColor('btnOutline'))
            .borderRadius(10)
            .margin({ top: 10 })
            .enabled(!this.isLoading)
            .onClick((): void => {
              if (this.isPaused) { this.resumeAll(); }
              else { this.pauseAll(); }
            })
          // button row
          Row({ space: 12 }) {
            Button('诊断网络')
              .layoutWeight(1)
              .height(40)
              .fontSize(14)
              .fontColor('#c62828')
              .backgroundColor('#fff0f0')
              .borderRadius(10)
              .borderWidth(1)
              .borderColor('#ffcdd2')
              .enabled(!this.isLoading)
              .onClick((): void => { this.doLogout(); })
            Button('重启后台')
              .layoutWeight(1)
              .height(40)
              .fontSize(14)
              .fontColor('#1565c0')
              .backgroundColor('#e3f2fd')
              .borderRadius(10)
              .borderWidth(1)
              .borderColor('#bbdefb')
              .enabled(!this.isLoading)
              .onClick((): void => { this.restartBackground(); })
          }
          .width('100%')
          .margin({ top: 12 })
          // SSID whitelist
          Column() {
            Row() {
              Text(this.showWhitelist ? 'Collapse' : 'Expand')
                .fontSize(13)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.getColor('textSecondary'))
              Blank()
              Text(this.showWhitelist ? 'Collapse' : 'Expand')
                .fontSize(12)
                .fontColor('#4a90d9')
                .onClick((): void => { this.showWhitelist = !this.showWhitelist; })
            }
            .width('100%')
            if (this.showWhitelist) {
              Row() {
                Button('+ 添加当前WiFi')
                  .height(34)
                  .fontSize(13)
                  .fontColor('#ffffff')
                  .backgroundColor('#4a90d9')
                  .borderRadius(8)
                  .onClick((): void => { this.addCurrentToWhitelist(); })
              }
              .width('100%')
              .margin({ top: 6 })
              if (this.whitelistSSIDs.length > 0) {
                Flex({ wrap: FlexWrap.Wrap, justifyContent: FlexAlign.Start }) {
                  ForEach(this.whitelistSSIDs, (ssid: string): void => {
                    Row() {
                      Text(ssid)
                        .fontSize(12)
                        .fontColor(this.getColor('textLabel'))
                        .maxLines(1)
                        .constraintSize({ maxWidth: 140 })
                      Text(' ×')
                        .fontSize(14)
                        .fontColor('#c62828')
                        .onClick((): void => { this.removeFromWhitelist(ssid); })
                    }
                    .padding({ left: 10, right: 10, top: 5, bottom: 5 })
                    .margin({ right: 6, top: 4 })
                    .backgroundColor(this.getColor('bgInput'))
                    .borderRadius(12)
                  })
                }
                .width('100%')
                .margin({ top: 4 })
              } else {
                Text('空白名单 = 允许所有WiFi自动认证')
                  .fontSize(11)
                  .fontColor(this.getColor('textDim'))
                  .margin({ top: 6 })
              }
            }
          }
          .width('100%')
          .margin({ top: 12 })
          .padding(10)
          .backgroundColor(this.getColor('bgCard'))
          .borderRadius(10)
          // 免打扰 & 保活频率
          Column() {
            Row() {
              Text('免打扰 & 保活频率')
                .fontSize(13)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.getColor('textSecondary'))
              Blank()
              Text(this.showDndSettings ? 'Collapse' : 'Expand')
                .fontSize(12)
                .fontColor('#4a90d9')
                .onClick((): void => { this.showDndSettings = !this.showDndSettings; })
            }
            .width('100%')
            if (this.showDndSettings) {
              // 保活频率滑块
              Column({ space: 4 }) {
                Row() {
                  Text('Interval: ' + String(this.keepAliveInterval) + 's')
                    .fontSize(12)
                    .fontColor(this.getColor('textLabel'))
                }
                .width('100%')
                Slider({
                  value: this.keepAliveInterval,
                  min: 10,
                  max: 120,
                  step: 5,
                  style: SliderStyle.OutSet
                })
                  .width('100%')
                  .blockColor('#4a90d9')
                  .trackColor(this.getColor('border'))
                  .selectedColor('#4a90d9')
                  .onChange((value: number): void => {
                    this.keepAliveInterval = value;
                    this.saveConfig();
                    // 如果正在保活且不在免打扰时段，重启定时器
                    if (this.keepAliveTimer !== -1 && !this.isInDndPeriod()) {
                      clearInterval(this.keepAliveTimer);
                      this.keepAliveTimer = -1;
                      this.restartKeepAliveWithDelay();
                    }
                  })
                Row() {
                  Text('10s').fontSize(10).fontColor(this.getColor('textDim'))
                  Blank()
                  Text('120s').fontSize(10).fontColor(this.getColor('textDim'))
                }
                .width('100%')
              }
              .width('100%')
              .margin({ top: 10 })
              // DND toggle
              Row() {
                Text('Start DND')
                  .fontSize(12)
                  .fontColor(this.getColor('textLabel'))
                Blank()
                Toggle({ type: ToggleType.Switch, isOn: this.dndEnabled })
                  .selectedColor('#4a90d9')
                  .onChange((isOn: boolean): void => {
                    this.dndEnabled = isOn;
                    this.saveConfig();
                    if (this.keepAliveTimer !== -1) {
                      this.isInDnd = this.isInDndPeriod();
                      clearInterval(this.keepAliveTimer);
                      this.keepAliveTimer = -1;
                      this.restartKeepAliveWithDelay();
                    }
                  })
              }
              .width('100%')
              .margin({ top: 8 })
              //
              // DND time range
              if (this.dndEnabled) {
                Column({ space: 6 }) {
                  Text('DND Time')
                    .fontSize(11)
                    .fontColor(this.getColor('textDim'))
                  Row({ space: 8 }) {
                    // start time
                    Column({ space: 2 }) {
                      Text('h').fontSize(10).fontColor(this.getColor('textDim'))
                      Row({ space: 4 }) {
                        Button('-')
                          .width(28).height(28)
                          .fontSize(14)
                          .fontColor(this.getColor('text'))
                          .backgroundColor(this.getColor('bgInput'))
                          .borderRadius(6)
                          .onClick((): void => {
                            this.dndStartHour = (this.dndStartHour + 23) % 24;
                            this.saveConfig();
                            this.checkDndTransition();
                          })
                        Text(String(this.dndStartHour).padStart(2, '0') + ':00')
                          .fontSize(14)
                          .fontColor(this.getColor('text'))
                          .width(36)
                          .textAlign(TextAlign.Center)
                        Button('+')
                          .width(28).height(28)
                          .fontSize(14)
                          .fontColor(this.getColor('text'))
                          .backgroundColor(this.getColor('bgInput'))
                          .borderRadius(6)
                          .onClick((): void => {
                            this.dndStartHour = (this.dndStartHour + 1) % 24;
                            this.saveConfig();
                            this.checkDndTransition();
                          })
                      }
                    }
                    Text('  至 ')
                      .fontSize(13)
                      .fontColor(this.getColor('textDim'))
                    // 结束时间
                    Column({ space: 2 }) {
                      Text('结束').fontSize(10).fontColor(this.getColor('textDim'))
                      Row({ space: 4 }) {
                        Button('-')
                          .width(28).height(28)
                          .fontSize(14)
                          .fontColor(this.getColor('text'))
                          .backgroundColor(this.getColor('bgInput'))
                          .borderRadius(6)
                          .onClick((): void => {
                            this.dndEndHour = (this.dndEndHour + 23) % 24;
                            this.saveConfig();
                            this.checkDndTransition();
                          })
                        Text(String(this.dndEndHour).padStart(2, '0') + ':00')
                          .fontSize(14)
                          .fontColor(this.getColor('text'))
                          .width(36)
                          .textAlign(TextAlign.Center)
                        Button('+')
                          .width(28).height(28)
                          .fontSize(14)
                          .fontColor(this.getColor('text'))
                          .backgroundColor(this.getColor('bgInput'))
                          .borderRadius(6)
                          .onClick((): void => {
                            this.dndEndHour = (this.dndEndHour + 1) % 24;
                            this.saveConfig();
                            this.checkDndTransition();
                          })
                      }
                    }
                  }
                  .width('100%')
                  .justifyContent(FlexAlign.Center)
                  Text('免打扰期间每30分钟检测一次，暂停通知')
                    .fontSize(10)
                    .fontColor(this.getColor('textDim'))
                    .margin({ top: 2 })
                }
                .width('100%')
                .margin({ top: 6 })
                .padding(10)
                .backgroundColor(this.getColor('bgInput'))
                .borderRadius(8)
              }
            }
          }
          .width('100%')
          .margin({ top: 12 })
          .padding(10)
          .backgroundColor(this.getColor('bgCard'))
          .borderRadius(10)
          // status area
          Column({ space: 6 }) {
            Text(this.statusText)
              .fontSize(14)
              .fontColor(this.statusColor)
              .textAlign(TextAlign.Center)
              .width('100%')
            if (this.lastLoginTime !== '') {
              Text('上次登录: ' + this.lastLoginTime)
                .fontSize(11)
                .fontColor(this.getColor('textDim'))
            }
            if (this.keepAliveOn) {
              Text('保活: 运行中 ' + this.getCurrentIntervalLabel() + '检测）')
                .fontSize(11)
                .fontColor(this.getColor('textDim'))
            }
            if (this.wifiSSID !== '') {
              Text('当前WiFi: ' + this.wifiSSID + ' · ' + this.signalBars(this.wifiSignalLevel) + ' ' + String(this.wifiRSSI) + 'dBm')
                .fontSize(11)
                .fontColor(this.signalBarColor(this.wifiSignalLevel))
            }
          }
          .width('100%')
          .padding(16)
          .margin({ top: 14 })
          .backgroundColor(this.getColor('bgCard'))
          .borderRadius(10)
          // 登录历史
          Column() {
            Row() {
              Text('登录历史 (' + String(this.historyList.length) + '条)')
                .fontSize(13)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.getColor('textSecondary'))
              Blank()
              if (this.historyList.length > 0) {
                Text('清空')
                  .fontSize(12)
                  .fontColor('#c62828')
                  .onClick((): void => { this.clearHistory(); })
                  .margin({ right: 10 })
              }
              Text(this.showHistory ? 'Collapse' : 'Expand')
                .fontSize(12)
                .fontColor('#4a90d9')
                .onClick((): void => { this.showHistory = !this.showHistory; this.refreshHistory(); })
            }
            .width('100%')
            if (this.showHistory) {
              if (this.historyList.length === 0) {
                Text('暂无记录')
                  .fontSize(12)
                  .fontColor(this.getColor('textDim'))
                  .margin({ top: 12, bottom: 4 })
              } else {
                Column() {
                  ForEach(this.historyList.slice(0, 20), (item: HistoryEntry): void => {
                    Row() {
                      Text(this.getHistoryIcon(item.type, item.success))
                        .fontSize(14)
                        .fontColor(this.getHistoryColor(item.type, item.success))
                        .width(20)
                      Text(item.time || '')
                        .fontSize(11)
                        .fontColor(this.getColor('textDim'))
                        .width(60)
                      Text(item.message || '')
                        .fontSize(11)
                        .fontColor(this.getColor('textLabel'))
                        .maxLines(2)
                        .textOverflow({ overflow: TextOverflow.Ellipsis })
                    }
                    .width('100%')
                    .padding({ top: 4, bottom: 4 })
                  })
                }
                .width('100%')
                .margin({ top: 6 })
              }
            }
          }
          .width('100%')
          .margin({ top: 12 })
          .padding(10)
          .backgroundColor(this.getColor('bgCard'))
          .borderRadius(10)
          Blank()
          Text('Foreground every ' + String(this.keepAliveInterval) + 's 轮询 auto wait when server unreachable\n' +
            (this.dndEnabled ? ('DND ' + String(this.dndStartHour) + ':00-' + String(this.dndEndHour) + ':00 every 30min') : 'minimized, system wakes every 30min'))
            .fontSize(11)
            .fontColor(this.getColor('textDim'))
            .textAlign(TextAlign.Center)
            .margin({ top: 16, bottom: 16 })
        }
        .width('100%')
        .padding({ left: 20, right: 20, top: 8, bottom: 20 })
      }
      .scrollable(ScrollDirection.Vertical)
      .scrollBar(BarState.Off)
      .width('100%')
      .layoutWeight(1)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.getColor('bg'))
  }
}
