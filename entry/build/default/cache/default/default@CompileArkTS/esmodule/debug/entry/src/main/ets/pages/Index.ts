if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface Index_Params {
    username?: string;
    password?: string;
    autoLogin?: boolean;
    statusText?: string;
    statusColor?: string;
    isLoading?: boolean;
    lastLoginTime?: string;
    keepAliveOn?: boolean;
    isPaused?: boolean;
    darkMode?: string;
    isDark?: boolean;
    wifiSSID?: string;
    wifiRSSI?: number;
    wifiSignalLevel?: number;
    whitelistSSIDs?: string[];
    showWhitelist?: boolean;
    historyList?: HistoryEntry[];
    showHistory?: boolean;
    keepAliveInterval?: number;
    dndEnabled?: boolean;
    dndStartHour?: number;
    dndEndHour?: number;
    showDndSettings?: boolean;
    uiContext?: common.UIAbilityContext;
    keepAliveTimer?: number;
    netConnection?: connection.NetConnection | null;
    probeTimer?: number;
    initTimer?: number;
    resumeTimer?: number;
    wifiMonitorActive?: boolean;
    backgroundTaskRunning?: boolean;
    keepAliveFailureCount?: number;
    signalTimer?: number;
    notificationTimer?: number;
    onlineStartTime?: number;
    onlineNotificationActive?: boolean;
    dndCheckTimer?: number;
    isInDnd?: boolean;
    wifiReconnectTimer?: number;
    wifiManagerConnected?: boolean;
    wifiConnecting?: boolean;
    connectDelayTimer?: number;
}
import { LoginService } from "@normalized:N&&&entry/src/main/ets/service/LoginService&";
import type { LoginResult, HistoryEntry } from "@normalized:N&&&entry/src/main/ets/service/LoginService&";
import preferences from "@ohos:data.preferences";
import type common from "@ohos:app.ability.common";
import wantAgent from "@ohos:app.ability.wantAgent";
import hilog from "@ohos:hilog";
import notificationManager from "@ohos:notificationManager";
import promptAction from "@ohos:promptAction";
import workScheduler from "@ohos:resourceschedule.workScheduler";
import backgroundTaskManager from "@ohos:resourceschedule.backgroundTaskManager";
import connection from "@ohos:net.connection";
import ConfigurationConstant from "@ohos:app.ability.ConfigurationConstant";
const TAG: string = 'Index';
const DOMAIN: number = 0x0001;
const PREF_NAME: string = 'campus_net_prefs';
const NOTIFY_ONGOING_ID: number = 1002;
const SIGNAL_INTERVAL: number = 15000;
class Index extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.__username = new ObservedPropertySimplePU('', this, "username");
        this.__password = new ObservedPropertySimplePU('', this, "password");
        this.__autoLogin = new ObservedPropertySimplePU(true, this, "autoLogin");
        this.__statusText = new ObservedPropertySimplePU('等待操作', this, "statusText");
        this.__statusColor = new ObservedPropertySimplePU('#999999', this, "statusColor");
        this.__isLoading = new ObservedPropertySimplePU(false, this, "isLoading");
        this.__lastLoginTime = new ObservedPropertySimplePU('', this, "lastLoginTime");
        this.__keepAliveOn = new ObservedPropertySimplePU(false, this, "keepAliveOn");
        this.__isPaused = new ObservedPropertySimplePU(false, this, "isPaused");
        this.__darkMode = new ObservedPropertySimplePU('system', this, "darkMode");
        this.__isDark = new ObservedPropertySimplePU(false, this, "isDark");
        this.__wifiSSID = new ObservedPropertySimplePU('', this, "wifiSSID");
        this.__wifiRSSI = new ObservedPropertySimplePU(-100, this, "wifiRSSI");
        this.__wifiSignalLevel = new ObservedPropertySimplePU(0, this, "wifiSignalLevel");
        this.__whitelistSSIDs = new ObservedPropertyObjectPU([], this, "whitelistSSIDs");
        this.__showWhitelist = new ObservedPropertySimplePU(false, this, "showWhitelist");
        this.__historyList = new ObservedPropertyObjectPU([], this, "historyList");
        this.__showHistory = new ObservedPropertySimplePU(false, this, "showHistory");
        this.__keepAliveInterval = new ObservedPropertySimplePU(10, this, "keepAliveInterval");
        this.__dndEnabled = new ObservedPropertySimplePU(false, this, "dndEnabled");
        this.__dndStartHour = new ObservedPropertySimplePU(23, this, "dndStartHour");
        this.__dndEndHour = new ObservedPropertySimplePU(7, this, "dndEndHour");
        this.__showDndSettings = new ObservedPropertySimplePU(false, this, "showDndSettings");
        this.uiContext = this.getUIContext().getHostContext() as common.UIAbilityContext;
        this.keepAliveTimer = -1;
        this.netConnection = null;
        this.probeTimer = -1;
        this.initTimer = -1;
        this.resumeTimer = -1;
        this.wifiMonitorActive = false;
        this.backgroundTaskRunning = false;
        this.keepAliveFailureCount = 0;
        this.signalTimer = -1;
        this.notificationTimer = -1;
        this.onlineStartTime = 0;
        this.onlineNotificationActive = false;
        this.dndCheckTimer = -1;
        this.isInDnd = false;
        this.wifiReconnectTimer = -1;
        this.wifiManagerConnected = false;
        this.wifiConnecting = false;
        this.connectDelayTimer = -1;
        this.setInitiallyProvidedValue(params);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: Index_Params) {
        if (params.username !== undefined) {
            this.username = params.username;
        }
        if (params.password !== undefined) {
            this.password = params.password;
        }
        if (params.autoLogin !== undefined) {
            this.autoLogin = params.autoLogin;
        }
        if (params.statusText !== undefined) {
            this.statusText = params.statusText;
        }
        if (params.statusColor !== undefined) {
            this.statusColor = params.statusColor;
        }
        if (params.isLoading !== undefined) {
            this.isLoading = params.isLoading;
        }
        if (params.lastLoginTime !== undefined) {
            this.lastLoginTime = params.lastLoginTime;
        }
        if (params.keepAliveOn !== undefined) {
            this.keepAliveOn = params.keepAliveOn;
        }
        if (params.isPaused !== undefined) {
            this.isPaused = params.isPaused;
        }
        if (params.darkMode !== undefined) {
            this.darkMode = params.darkMode;
        }
        if (params.isDark !== undefined) {
            this.isDark = params.isDark;
        }
        if (params.wifiSSID !== undefined) {
            this.wifiSSID = params.wifiSSID;
        }
        if (params.wifiRSSI !== undefined) {
            this.wifiRSSI = params.wifiRSSI;
        }
        if (params.wifiSignalLevel !== undefined) {
            this.wifiSignalLevel = params.wifiSignalLevel;
        }
        if (params.whitelistSSIDs !== undefined) {
            this.whitelistSSIDs = params.whitelistSSIDs;
        }
        if (params.showWhitelist !== undefined) {
            this.showWhitelist = params.showWhitelist;
        }
        if (params.historyList !== undefined) {
            this.historyList = params.historyList;
        }
        if (params.showHistory !== undefined) {
            this.showHistory = params.showHistory;
        }
        if (params.keepAliveInterval !== undefined) {
            this.keepAliveInterval = params.keepAliveInterval;
        }
        if (params.dndEnabled !== undefined) {
            this.dndEnabled = params.dndEnabled;
        }
        if (params.dndStartHour !== undefined) {
            this.dndStartHour = params.dndStartHour;
        }
        if (params.dndEndHour !== undefined) {
            this.dndEndHour = params.dndEndHour;
        }
        if (params.showDndSettings !== undefined) {
            this.showDndSettings = params.showDndSettings;
        }
        if (params.uiContext !== undefined) {
            this.uiContext = params.uiContext;
        }
        if (params.keepAliveTimer !== undefined) {
            this.keepAliveTimer = params.keepAliveTimer;
        }
        if (params.netConnection !== undefined) {
            this.netConnection = params.netConnection;
        }
        if (params.probeTimer !== undefined) {
            this.probeTimer = params.probeTimer;
        }
        if (params.initTimer !== undefined) {
            this.initTimer = params.initTimer;
        }
        if (params.resumeTimer !== undefined) {
            this.resumeTimer = params.resumeTimer;
        }
        if (params.wifiMonitorActive !== undefined) {
            this.wifiMonitorActive = params.wifiMonitorActive;
        }
        if (params.backgroundTaskRunning !== undefined) {
            this.backgroundTaskRunning = params.backgroundTaskRunning;
        }
        if (params.keepAliveFailureCount !== undefined) {
            this.keepAliveFailureCount = params.keepAliveFailureCount;
        }
        if (params.signalTimer !== undefined) {
            this.signalTimer = params.signalTimer;
        }
        if (params.notificationTimer !== undefined) {
            this.notificationTimer = params.notificationTimer;
        }
        if (params.onlineStartTime !== undefined) {
            this.onlineStartTime = params.onlineStartTime;
        }
        if (params.onlineNotificationActive !== undefined) {
            this.onlineNotificationActive = params.onlineNotificationActive;
        }
        if (params.dndCheckTimer !== undefined) {
            this.dndCheckTimer = params.dndCheckTimer;
        }
        if (params.isInDnd !== undefined) {
            this.isInDnd = params.isInDnd;
        }
        if (params.wifiReconnectTimer !== undefined) {
            this.wifiReconnectTimer = params.wifiReconnectTimer;
        }
        if (params.wifiManagerConnected !== undefined) {
            this.wifiManagerConnected = params.wifiManagerConnected;
        }
        if (params.wifiConnecting !== undefined) {
            this.wifiConnecting = params.wifiConnecting;
        }
        if (params.connectDelayTimer !== undefined) {
            this.connectDelayTimer = params.connectDelayTimer;
        }
    }
    updateStateVars(params: Index_Params) {
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__username.purgeDependencyOnElmtId(rmElmtId);
        this.__password.purgeDependencyOnElmtId(rmElmtId);
        this.__autoLogin.purgeDependencyOnElmtId(rmElmtId);
        this.__statusText.purgeDependencyOnElmtId(rmElmtId);
        this.__statusColor.purgeDependencyOnElmtId(rmElmtId);
        this.__isLoading.purgeDependencyOnElmtId(rmElmtId);
        this.__lastLoginTime.purgeDependencyOnElmtId(rmElmtId);
        this.__keepAliveOn.purgeDependencyOnElmtId(rmElmtId);
        this.__isPaused.purgeDependencyOnElmtId(rmElmtId);
        this.__darkMode.purgeDependencyOnElmtId(rmElmtId);
        this.__isDark.purgeDependencyOnElmtId(rmElmtId);
        this.__wifiSSID.purgeDependencyOnElmtId(rmElmtId);
        this.__wifiRSSI.purgeDependencyOnElmtId(rmElmtId);
        this.__wifiSignalLevel.purgeDependencyOnElmtId(rmElmtId);
        this.__whitelistSSIDs.purgeDependencyOnElmtId(rmElmtId);
        this.__showWhitelist.purgeDependencyOnElmtId(rmElmtId);
        this.__historyList.purgeDependencyOnElmtId(rmElmtId);
        this.__showHistory.purgeDependencyOnElmtId(rmElmtId);
        this.__keepAliveInterval.purgeDependencyOnElmtId(rmElmtId);
        this.__dndEnabled.purgeDependencyOnElmtId(rmElmtId);
        this.__dndStartHour.purgeDependencyOnElmtId(rmElmtId);
        this.__dndEndHour.purgeDependencyOnElmtId(rmElmtId);
        this.__showDndSettings.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__username.aboutToBeDeleted();
        this.__password.aboutToBeDeleted();
        this.__autoLogin.aboutToBeDeleted();
        this.__statusText.aboutToBeDeleted();
        this.__statusColor.aboutToBeDeleted();
        this.__isLoading.aboutToBeDeleted();
        this.__lastLoginTime.aboutToBeDeleted();
        this.__keepAliveOn.aboutToBeDeleted();
        this.__isPaused.aboutToBeDeleted();
        this.__darkMode.aboutToBeDeleted();
        this.__isDark.aboutToBeDeleted();
        this.__wifiSSID.aboutToBeDeleted();
        this.__wifiRSSI.aboutToBeDeleted();
        this.__wifiSignalLevel.aboutToBeDeleted();
        this.__whitelistSSIDs.aboutToBeDeleted();
        this.__showWhitelist.aboutToBeDeleted();
        this.__historyList.aboutToBeDeleted();
        this.__showHistory.aboutToBeDeleted();
        this.__keepAliveInterval.aboutToBeDeleted();
        this.__dndEnabled.aboutToBeDeleted();
        this.__dndStartHour.aboutToBeDeleted();
        this.__dndEndHour.aboutToBeDeleted();
        this.__showDndSettings.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    private __username: ObservedPropertySimplePU<string>;
    get username() {
        return this.__username.get();
    }
    set username(newValue: string) {
        this.__username.set(newValue);
    }
    private __password: ObservedPropertySimplePU<string>;
    get password() {
        return this.__password.get();
    }
    set password(newValue: string) {
        this.__password.set(newValue);
    }
    private __autoLogin: ObservedPropertySimplePU<boolean>;
    get autoLogin() {
        return this.__autoLogin.get();
    }
    set autoLogin(newValue: boolean) {
        this.__autoLogin.set(newValue);
    }
    private __statusText: ObservedPropertySimplePU<string>;
    get statusText() {
        return this.__statusText.get();
    }
    set statusText(newValue: string) {
        this.__statusText.set(newValue);
    }
    private __statusColor: ObservedPropertySimplePU<string>;
    get statusColor() {
        return this.__statusColor.get();
    }
    set statusColor(newValue: string) {
        this.__statusColor.set(newValue);
    }
    private __isLoading: ObservedPropertySimplePU<boolean>;
    get isLoading() {
        return this.__isLoading.get();
    }
    set isLoading(newValue: boolean) {
        this.__isLoading.set(newValue);
    }
    private __lastLoginTime: ObservedPropertySimplePU<string>;
    get lastLoginTime() {
        return this.__lastLoginTime.get();
    }
    set lastLoginTime(newValue: string) {
        this.__lastLoginTime.set(newValue);
    }
    private __keepAliveOn: ObservedPropertySimplePU<boolean>;
    get keepAliveOn() {
        return this.__keepAliveOn.get();
    }
    set keepAliveOn(newValue: boolean) {
        this.__keepAliveOn.set(newValue);
    }
    private __isPaused: ObservedPropertySimplePU<boolean>;
    get isPaused() {
        return this.__isPaused.get();
    }
    set isPaused(newValue: boolean) {
        this.__isPaused.set(newValue);
    }
    // 暗黑模式
    private __darkMode: ObservedPropertySimplePU<string>;
    get darkMode() {
        return this.__darkMode.get();
    }
    set darkMode(newValue: string) {
        this.__darkMode.set(newValue);
    }
    private __isDark: ObservedPropertySimplePU<boolean>;
    get isDark() {
        return this.__isDark.get();
    }
    set isDark(newValue: boolean) {
        this.__isDark.set(newValue);
    }
    // WiFi 信号
    private __wifiSSID: ObservedPropertySimplePU<string>;
    get wifiSSID() {
        return this.__wifiSSID.get();
    }
    set wifiSSID(newValue: string) {
        this.__wifiSSID.set(newValue);
    }
    private __wifiRSSI: ObservedPropertySimplePU<number>;
    get wifiRSSI() {
        return this.__wifiRSSI.get();
    }
    set wifiRSSI(newValue: number) {
        this.__wifiRSSI.set(newValue);
    }
    private __wifiSignalLevel: ObservedPropertySimplePU<number>;
    get wifiSignalLevel() {
        return this.__wifiSignalLevel.get();
    }
    set wifiSignalLevel(newValue: number) {
        this.__wifiSignalLevel.set(newValue);
    }
    // SSID whitelist
    private __whitelistSSIDs: ObservedPropertyObjectPU<string[]>;
    get whitelistSSIDs() {
        return this.__whitelistSSIDs.get();
    }
    set whitelistSSIDs(newValue: string[]) {
        this.__whitelistSSIDs.set(newValue);
    }
    private __showWhitelist: ObservedPropertySimplePU<boolean>;
    get showWhitelist() {
        return this.__showWhitelist.get();
    }
    set showWhitelist(newValue: boolean) {
        this.__showWhitelist.set(newValue);
    }
    // 登录历史
    private __historyList: ObservedPropertyObjectPU<HistoryEntry[]>;
    get historyList() {
        return this.__historyList.get();
    }
    set historyList(newValue: HistoryEntry[]) {
        this.__historyList.set(newValue);
    }
    private __showHistory: ObservedPropertySimplePU<boolean>;
    get showHistory() {
        return this.__showHistory.get();
    }
    set showHistory(newValue: boolean) {
        this.__showHistory.set(newValue);
    }
    // 保活频率
    private __keepAliveInterval: ObservedPropertySimplePU<number>; // seconds
    get keepAliveInterval() {
        return this.__keepAliveInterval.get();
    }
    set keepAliveInterval(newValue: number) {
        this.__keepAliveInterval.set(newValue);
    }
    // DND period
    private __dndEnabled: ObservedPropertySimplePU<boolean>;
    get dndEnabled() {
        return this.__dndEnabled.get();
    }
    set dndEnabled(newValue: boolean) {
        this.__dndEnabled.set(newValue);
    }
    private __dndStartHour: ObservedPropertySimplePU<number>;
    get dndStartHour() {
        return this.__dndStartHour.get();
    }
    set dndStartHour(newValue: number) {
        this.__dndStartHour.set(newValue);
    }
    private __dndEndHour: ObservedPropertySimplePU<number>;
    get dndEndHour() {
        return this.__dndEndHour.get();
    }
    set dndEndHour(newValue: number) {
        this.__dndEndHour.set(newValue);
    }
    private __showDndSettings: ObservedPropertySimplePU<boolean>;
    get showDndSettings() {
        return this.__showDndSettings.get();
    }
    set showDndSettings(newValue: boolean) {
        this.__showDndSettings.set(newValue);
    }
    private uiContext: common.UIAbilityContext;
    private keepAliveTimer: number;
    private netConnection: connection.NetConnection | null;
    private probeTimer: number;
    private initTimer: number;
    private resumeTimer: number;
    private wifiMonitorActive: boolean;
    private backgroundTaskRunning: boolean;
    private keepAliveFailureCount: number;
    private signalTimer: number;
    private notificationTimer: number;
    private onlineStartTime: number;
    private onlineNotificationActive: boolean;
    private dndCheckTimer: number;
    private isInDnd: boolean;
    private wifiReconnectTimer: number;
    /**
     * 以 wifiManager.getLinkedInfo() 为真实来源的 WiFi 连接状态标记
     * connection.getDefaultNet() 在校园网认证时可能把默认网络识别为移动数据
     * 导致 netAvailable/netLost 不可靠，因此需要独立维护此标志
     */
    private wifiManagerConnected: boolean;
    /**
     * 防止 onWifiConnected() 作为事件源并发调用
     */
    private wifiConnecting: boolean;
    /**
     * onWifiConnected() 内部有 500ms 延迟定时器 ID，用于在 disconnect 时清除   */
    private connectDelayTimer: number;
    // ========== 颜色系统 ==========
    getColor(name: string): string {
        let isDark: boolean = this.isDark ? true : false;
        if (name === 'bg')
            return isDark ? '#1a1a1a' : '#ffffff';
        if (name === 'bgCard')
            return isDark ? '#2a2a2a' : '#f8f8f8';
        if (name === 'bgInput')
            return isDark ? '#333333' : '#f5f5f5';
        if (name === 'text')
            return isDark ? '#e0e0e0' : '#333333';
        if (name === 'textSecondary')
            return isDark ? '#999999' : '#888888';
        if (name === 'textDim')
            return isDark ? '#666666' : '#cccccc';
        if (name === 'textLabel')
            return isDark ? '#aaaaaa' : '#555555';
        if (name === 'border')
            return isDark ? '#444444' : '#e0e0e0';
        if (name === 'btnOutline')
            return isDark ? '#3a3a3a' : '#f0f0f0';
        return '#000000';
    }
    applyTheme(): void {
        try {
            if (this.darkMode === 'system') {
                let colorMode = this.uiContext.config.colorMode;
                this.isDark = (colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_DARK);
            }
            else {
                this.isDark = (this.darkMode === 'dark');
            }
        }
        catch (e) {
            this.isDark = false;
        }
    }
    cycleDarkMode(): void {
        if (this.darkMode === 'system') {
            this.darkMode = 'dark';
        }
        else if (this.darkMode === 'dark') {
            this.darkMode = 'light';
        }
        else {
            this.darkMode = 'system';
        }
        this.applyTheme();
        let cycleSelf = this;
        cycleSelf.saveConfig().catch((e: Error): void => { hilog.warn(DOMAIN, TAG, 'saveConfig failed in cycleDarkMode'); });
    }
    getDarkModeLabel(): string {
        if (this.darkMode === 'system')
            return '跟随系统';
        if (this.darkMode === 'dark')
            return '深色';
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
                    if (err) {
                        hilog.warn(DOMAIN, TAG, 'Unregister WiFi monitor failed: %{public}s', err.message);
                    }
                });
            }
            catch (e) { /* ignore */ }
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
        }
        catch (e) {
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
        }
        catch (e) {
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
        }
        else if (!nowConnected && this.wifiManagerConnected) {
            this.wifiManagerConnected = false;
            hilog.info(DOMAIN, TAG, 'wifiManager检测到WiFi断开');
            this.onWifiDisconnected();
        }
    }
    signalBars(level: number): string {
        if (level <= 0)
            return '·';
        if (level === 1)
            return '1';
        if (level === 2)
            return '▂▄';
        if (level === 3)
            return '3';
        return '▂▄▆█';
    }
    signalBarColor(level: number): string {
        if (level >= 3)
            return '#2e7d32';
        if (level >= 2)
            return '#ff9800';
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
        }
        catch (e) {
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
        }
        catch (e) {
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
        if (type === 'login' && success)
            return 'O';
        if (type === 'login' && !success)
            return 'X';
        if (type === 'logout')
            return '-';
        if (type === 'disconnect')
            return '!';
        if (type === 'auto')
            return 'A';
        return '·';
    }
    getHistoryColor(type: string, success: boolean): string {
        if (type === 'login' && success)
            return '#2e7d32';
        if (type === 'login' && !success)
            return '#c62828';
        if (type === 'logout')
            return '#ff9800';
        if (type === 'disconnect')
            return '#e53935';
        if (type === 'auto')
            return '#1565c0';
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
            }
            else {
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
        }
        catch (e) {
            this.isLoading = false;
            let errMsg = '未知错误';
            if ((e as Error) instanceof Error) {
                errMsg = (e as Error).message;
            }
            else {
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
            }
            else if (result.message.indexOf('2300007') >= 0 || result.message.indexOf('2300028') >= 0 || result.message.indexOf('timeout') >= 0) {
                this.statusText = 'Disconnected (server unreachable, remote logged out)';
            }
            else {
                this.statusText = '已注销: ' + result.message;
            }
            this.statusColor = '#ff9800';
            await LoginService.addHistory('logout', this.statusText, true);
            await this.refreshHistory();
            this.pushNotification('校园网已注销', this.statusText);
        }
        catch (e) {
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
        }
        else {
            let diag = LoginService.diagnoseError(result.message);
            if (result.message.indexOf('2300007') >= 0) {
                this.statusText = source + '，等待服务器响应...';
                this.statusColor = '#ff9800';
                this.startProbe();
            }
            else {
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
                }
                catch (e) {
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
                }
                catch (e) {
                    // wifiManager 查询失败，按断开处理
                }
                self.onWifiDisconnected();
            });
            self.netConnection.register((err: Error): void => {
                if (err) {
                    hilog.warn(DOMAIN, TAG, 'WiFi网络监听注册失败: %{public}s', err.message);
                }
                else {
                    self.wifiMonitorActive = true;
                    hilog.info(DOMAIN, TAG, 'WiFi网络监听器已启动（用于保活）');
                    self.checkCurrentWifiAndLogin();
                }
            });
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, '启动WiFi监听异常: %{public}s', String(e as Error));
        }
    }
    stopWifiMonitor(): void {
        this.stopWiFiReconnectWatch();
        if (this.netConnection !== null) {
            let conn = this.netConnection;
            try {
                conn.unregister((err: Error): void => {
                    if (err) {
                        hilog.warn(DOMAIN, TAG, '注销WiFi监听失败: %{public}s', err.message);
                    }
                });
            }
            catch (e) { /* ignore */ }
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
        }
        catch (e) {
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
                hilog.info(DOMAIN, TAG, '免打扰状态切换: %{public}s -> %{public}s', String(self.isInDnd), String(currentlyInDnd));
                self.isInDnd = currentlyInDnd;
                //
                // Restart keep-alive to apply new interval
                if (self.keepAliveOn) {
                    if (currentlyInDnd) {
                        self.cancelOnlineNotification();
                        self.statusText = 'DND 开启 check every 30 min';
                        self.statusColor = '#1976d2';
                    }
                    else {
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
            }
            else {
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
            }
            else {
                self.keepAliveFailureCount++;
                hilog.warn(DOMAIN, TAG, '保活登录失败(%{public}d次): %{public}s', self.keepAliveFailureCount, result.message);
                let unreachable: boolean = result.message.indexOf('2300007') >= 0 ||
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
        hilog.info(DOMAIN, TAG, '保活定时器已启动，间隔 %{public}dms，免打扰: %{public}s', delay, String(this.isInDndPeriod()));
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
        }
        else {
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
        }
        catch (e) {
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
        }
        catch (e) { /* ignore */ }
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
        }
        catch (e) {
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
        }
        catch (e) {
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
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, '通知发送失败: %{public}s', String(e as Error));
        }
    }
    // ========== UI ==========
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor(this.getColor('bg'));
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Scroll.create();
            Scroll.scrollable(ScrollDirection.Vertical);
            Scroll.scrollBar(BarState.Off);
            Scroll.width('100%');
            Scroll.layoutWeight(1);
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.padding({ left: 20, right: 20, top: 8, bottom: 20 });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 标题
            Text.create('CUST 校园网 Campus Net Login');
            // 标题
            Text.fontSize(22);
            // 标题
            Text.fontWeight(FontWeight.Bold);
            // 标题
            Text.fontColor(this.getColor('text'));
            // 标题
            Text.margin({ top: 12, bottom: 4 });
        }, Text);
        // 标题
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('自动登录 · 无感连接');
            Text.fontSize(13);
            Text.fontColor('#999999');
            Text.margin({ bottom: 8 });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            //
            // WiFi signal bar
            if (this.wifiSSID !== '') {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Row.create();
                        Row.width('100%');
                        Row.padding({ left: 4, right: 4, bottom: 8 });
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.wifiSSID);
                        Text.fontSize(12);
                        Text.fontColor(this.getColor('textSecondary'));
                        Text.maxLines(1);
                        Text.constraintSize({ maxWidth: 120 });
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('  ' + this.signalBars(this.wifiSignalLevel));
                        Text.fontSize(14);
                        Text.fontColor(this.signalBarColor(this.wifiSignalLevel));
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(' ' + String(this.wifiRSSI) + 'dBm');
                        Text.fontSize(11);
                        Text.fontColor(this.getColor('textDim'));
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Blank.create();
                    }, Blank);
                    Blank.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.getDarkModeLabel());
                        Text.fontSize(11);
                        Text.fontColor('#4a90d9');
                        Text.onClick((): void => { this.cycleDarkMode(); });
                    }, Text);
                    Text.pop();
                    Row.pop();
                });
            }
            // 账号
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 账号
            Column.create({ space: 4 });
            // 账号
            Column.width('100%');
            // 账号
            Column.padding({ left: 4, right: 4, bottom: 10 });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('账号');
            Text.fontSize(13);
            Text.fontColor(this.getColor('textSecondary'));
            Text.alignSelf(ItemAlign.Start);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ text: this.username, placeholder: '输入学号' });
            TextInput.fontSize(16);
            TextInput.height(44);
            TextInput.backgroundColor(this.getColor('bgInput'));
            TextInput.borderRadius(8);
            TextInput.onChange((value: string): void => { this.username = value; });
        }, TextInput);
        // 账号
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 密码
            Column.create({ space: 4 });
            // 密码
            Column.width('100%');
            // 密码
            Column.padding({ left: 4, right: 4, bottom: 14 });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('密码');
            Text.fontSize(13);
            Text.fontColor(this.getColor('textSecondary'));
            Text.alignSelf(ItemAlign.Start);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            TextInput.create({ text: this.password, placeholder: '输入密码' });
            TextInput.type(InputType.Password);
            TextInput.fontSize(16);
            TextInput.height(44);
            TextInput.backgroundColor(this.getColor('bgInput'));
            TextInput.borderRadius(8);
            TextInput.onChange((value: string): void => { this.password = value; });
        }, TextInput);
        // 密码
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 开关：自动登录 + 暗黑模式
            Row.create();
            // 开关：自动登录 + 暗黑模式
            Row.width('100%');
            // 开关：自动登录 + 暗黑模式
            Row.padding({ left: 4, right: 4, bottom: 16 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Toggle.create({ type: ToggleType.Switch, isOn: this.autoLogin });
            Toggle.selectedColor('#4a90d9');
            Toggle.onChange((isOn: boolean): void => {
                this.autoLogin = isOn;
                if (!isOn) {
                    this.stopKeepAlive();
                    this.cancelOnlineNotification();
                    this.stopBackgroundRunning();
                }
                else {
                    this.startWifiMonitor();
                    this.ensureBackgroundRunning();
                }
                this.saveConfig();
            });
        }, Toggle);
        Toggle.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(' 自动登录');
            Text.fontSize(13);
            Text.fontColor(this.getColor('textLabel'));
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('主题: ' + this.getDarkModeLabel());
            Text.fontSize(12);
            Text.fontColor('#4a90d9');
            Text.onClick((): void => { this.cycleDarkMode(); });
        }, Text);
        Text.pop();
        // 开关：自动登录 + 暗黑模式
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 登录按钮
            Button.createWithLabel(this.isLoading ? 'Logining...' : 'Login');
            // 登录按钮
            Button.width('100%');
            // 登录按钮
            Button.height(48);
            // 登录按钮
            Button.fontSize(16);
            // 登录按钮
            Button.fontWeight(FontWeight.Medium);
            // 登录按钮
            Button.fontColor('#ffffff');
            // 登录按钮
            Button.backgroundColor(this.isLoading ? '#a0c4e8' : '#4a90d9');
            // 登录按钮
            Button.borderRadius(12);
            // 登录按钮
            Button.enabled(!this.isLoading);
            // 登录按钮
            Button.onClick((): void => {
                try {
                    this.doLogin();
                }
                catch (e) {
                    this.statusText = 'onClick异常: ' + String(e as Error);
                    this.statusColor = '#c62828';
                }
            });
        }, Button);
        // 登录按钮
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 暂停/恢复
            Button.createWithLabel(this.isPaused ? '继续运行' : '暂停自动登录');
            // 暂停/恢复
            Button.width('100%');
            // 暂停/恢复
            Button.height(42);
            // 暂停/恢复
            Button.fontSize(15);
            // 暂停/恢复
            Button.fontWeight(FontWeight.Medium);
            // 暂停/恢复
            Button.fontColor(this.isPaused ? '#ffffff' : this.getColor('textSecondary'));
            // 暂停/恢复
            Button.backgroundColor(this.isPaused ? '#2e7d32' : this.getColor('btnOutline'));
            // 暂停/恢复
            Button.borderRadius(10);
            // 暂停/恢复
            Button.margin({ top: 10 });
            // 暂停/恢复
            Button.enabled(!this.isLoading);
            // 暂停/恢复
            Button.onClick((): void => {
                if (this.isPaused) {
                    this.resumeAll();
                }
                else {
                    this.pauseAll();
                }
            });
        }, Button);
        // 暂停/恢复
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // button row
            Row.create({ space: 12 });
            // button row
            Row.width('100%');
            // button row
            Row.margin({ top: 12 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('诊断网络');
            Button.layoutWeight(1);
            Button.height(40);
            Button.fontSize(14);
            Button.fontColor('#c62828');
            Button.backgroundColor('#fff0f0');
            Button.borderRadius(10);
            Button.borderWidth(1);
            Button.borderColor('#ffcdd2');
            Button.enabled(!this.isLoading);
            Button.onClick((): void => { this.doLogout(); });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('重启后台');
            Button.layoutWeight(1);
            Button.height(40);
            Button.fontSize(14);
            Button.fontColor('#1565c0');
            Button.backgroundColor('#e3f2fd');
            Button.borderRadius(10);
            Button.borderWidth(1);
            Button.borderColor('#bbdefb');
            Button.enabled(!this.isLoading);
            Button.onClick((): void => { this.restartBackground(); });
        }, Button);
        Button.pop();
        // button row
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // SSID whitelist
            Column.create();
            // SSID whitelist
            Column.width('100%');
            // SSID whitelist
            Column.margin({ top: 12 });
            // SSID whitelist
            Column.padding(10);
            // SSID whitelist
            Column.backgroundColor(this.getColor('bgCard'));
            // SSID whitelist
            Column.borderRadius(10);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.showWhitelist ? 'Collapse' : 'Expand');
            Text.fontSize(13);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor(this.getColor('textSecondary'));
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.showWhitelist ? 'Collapse' : 'Expand');
            Text.fontSize(12);
            Text.fontColor('#4a90d9');
            Text.onClick((): void => { this.showWhitelist = !this.showWhitelist; });
        }, Text);
        Text.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.showWhitelist) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Row.create();
                        Row.width('100%');
                        Row.margin({ top: 6 });
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Button.createWithLabel('+ 添加当前WiFi');
                        Button.height(34);
                        Button.fontSize(13);
                        Button.fontColor('#ffffff');
                        Button.backgroundColor('#4a90d9');
                        Button.borderRadius(8);
                        Button.onClick((): void => { this.addCurrentToWhitelist(); });
                    }, Button);
                    Button.pop();
                    Row.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        If.create();
                        if (this.whitelistSSIDs.length > 0) {
                            this.ifElseBranchUpdateFunction(0, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Flex.create({ wrap: FlexWrap.Wrap, justifyContent: FlexAlign.Start });
                                    Flex.width('100%');
                                    Flex.margin({ top: 4 });
                                }, Flex);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    ForEach.create();
                                    const forEachItemGenFunction = _item => {
                                        const ssid = _item;
                                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                                            Row.create();
                                            Row.padding({ left: 10, right: 10, top: 5, bottom: 5 });
                                            Row.margin({ right: 6, top: 4 });
                                            Row.backgroundColor(this.getColor('bgInput'));
                                            Row.borderRadius(12);
                                        }, Row);
                                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                                            Text.create(ssid);
                                            Text.fontSize(12);
                                            Text.fontColor(this.getColor('textLabel'));
                                            Text.maxLines(1);
                                            Text.constraintSize({ maxWidth: 140 });
                                        }, Text);
                                        Text.pop();
                                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                                            Text.create(' ×');
                                            Text.fontSize(14);
                                            Text.fontColor('#c62828');
                                            Text.onClick((): void => { this.removeFromWhitelist(ssid); });
                                        }, Text);
                                        Text.pop();
                                        Row.pop();
                                    };
                                    this.forEachUpdateFunction(elmtId, this.whitelistSSIDs, forEachItemGenFunction);
                                }, ForEach);
                                ForEach.pop();
                                Flex.pop();
                            });
                        }
                        else {
                            this.ifElseBranchUpdateFunction(1, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('空白名单 = 允许所有WiFi自动认证');
                                    Text.fontSize(11);
                                    Text.fontColor(this.getColor('textDim'));
                                    Text.margin({ top: 6 });
                                }, Text);
                                Text.pop();
                            });
                        }
                    }, If);
                    If.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        // SSID whitelist
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 免打扰 & 保活频率
            Column.create();
            // 免打扰 & 保活频率
            Column.width('100%');
            // 免打扰 & 保活频率
            Column.margin({ top: 12 });
            // 免打扰 & 保活频率
            Column.padding(10);
            // 免打扰 & 保活频率
            Column.backgroundColor(this.getColor('bgCard'));
            // 免打扰 & 保活频率
            Column.borderRadius(10);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('免打扰 & 保活频率');
            Text.fontSize(13);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor(this.getColor('textSecondary'));
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.showDndSettings ? 'Collapse' : 'Expand');
            Text.fontSize(12);
            Text.fontColor('#4a90d9');
            Text.onClick((): void => { this.showDndSettings = !this.showDndSettings; });
        }, Text);
        Text.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.showDndSettings) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        // 保活频率滑块
                        Column.create({ space: 4 });
                        // 保活频率滑块
                        Column.width('100%');
                        // 保活频率滑块
                        Column.margin({ top: 10 });
                    }, Column);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Row.create();
                        Row.width('100%');
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('Interval: ' + String(this.keepAliveInterval) + 's');
                        Text.fontSize(12);
                        Text.fontColor(this.getColor('textLabel'));
                    }, Text);
                    Text.pop();
                    Row.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Slider.create({
                            value: this.keepAliveInterval,
                            min: 10,
                            max: 120,
                            step: 5,
                            style: SliderStyle.OutSet
                        });
                        Slider.width('100%');
                        Slider.blockColor('#4a90d9');
                        Slider.trackColor(this.getColor('border'));
                        Slider.selectedColor('#4a90d9');
                        Slider.onChange((value: number): void => {
                            this.keepAliveInterval = value;
                            this.saveConfig();
                            // 如果正在保活且不在免打扰时段，重启定时器
                            if (this.keepAliveTimer !== -1 && !this.isInDndPeriod()) {
                                clearInterval(this.keepAliveTimer);
                                this.keepAliveTimer = -1;
                                this.restartKeepAliveWithDelay();
                            }
                        });
                    }, Slider);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Row.create();
                        Row.width('100%');
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('10s');
                        Text.fontSize(10);
                        Text.fontColor(this.getColor('textDim'));
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Blank.create();
                    }, Blank);
                    Blank.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('120s');
                        Text.fontSize(10);
                        Text.fontColor(this.getColor('textDim'));
                    }, Text);
                    Text.pop();
                    Row.pop();
                    // 保活频率滑块
                    Column.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        // DND toggle
                        Row.create();
                        // DND toggle
                        Row.width('100%');
                        // DND toggle
                        Row.margin({ top: 8 });
                    }, Row);
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('Start DND');
                        Text.fontSize(12);
                        Text.fontColor(this.getColor('textLabel'));
                    }, Text);
                    Text.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Blank.create();
                    }, Blank);
                    Blank.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Toggle.create({ type: ToggleType.Switch, isOn: this.dndEnabled });
                        Toggle.selectedColor('#4a90d9');
                        Toggle.onChange((isOn: boolean): void => {
                            this.dndEnabled = isOn;
                            this.saveConfig();
                            if (this.keepAliveTimer !== -1) {
                                this.isInDnd = this.isInDndPeriod();
                                clearInterval(this.keepAliveTimer);
                                this.keepAliveTimer = -1;
                                this.restartKeepAliveWithDelay();
                            }
                        });
                    }, Toggle);
                    Toggle.pop();
                    // DND toggle
                    Row.pop();
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        If.create();
                        //
                        // DND time range
                        if (this.dndEnabled) {
                            this.ifElseBranchUpdateFunction(0, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Column.create({ space: 6 });
                                    Column.width('100%');
                                    Column.margin({ top: 6 });
                                    Column.padding(10);
                                    Column.backgroundColor(this.getColor('bgInput'));
                                    Column.borderRadius(8);
                                }, Column);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('DND Time');
                                    Text.fontSize(11);
                                    Text.fontColor(this.getColor('textDim'));
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Row.create({ space: 8 });
                                    Row.width('100%');
                                    Row.justifyContent(FlexAlign.Center);
                                }, Row);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    // start time
                                    Column.create({ space: 2 });
                                }, Column);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('h');
                                    Text.fontSize(10);
                                    Text.fontColor(this.getColor('textDim'));
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Row.create({ space: 4 });
                                }, Row);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Button.createWithLabel('-');
                                    Button.width(28);
                                    Button.height(28);
                                    Button.fontSize(14);
                                    Button.fontColor(this.getColor('text'));
                                    Button.backgroundColor(this.getColor('bgInput'));
                                    Button.borderRadius(6);
                                    Button.onClick((): void => {
                                        this.dndStartHour = (this.dndStartHour + 23) % 24;
                                        this.saveConfig();
                                        this.checkDndTransition();
                                    });
                                }, Button);
                                Button.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create(String(this.dndStartHour).padStart(2, '0') + ':00');
                                    Text.fontSize(14);
                                    Text.fontColor(this.getColor('text'));
                                    Text.width(36);
                                    Text.textAlign(TextAlign.Center);
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Button.createWithLabel('+');
                                    Button.width(28);
                                    Button.height(28);
                                    Button.fontSize(14);
                                    Button.fontColor(this.getColor('text'));
                                    Button.backgroundColor(this.getColor('bgInput'));
                                    Button.borderRadius(6);
                                    Button.onClick((): void => {
                                        this.dndStartHour = (this.dndStartHour + 1) % 24;
                                        this.saveConfig();
                                        this.checkDndTransition();
                                    });
                                }, Button);
                                Button.pop();
                                Row.pop();
                                // start time
                                Column.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('  至 ');
                                    Text.fontSize(13);
                                    Text.fontColor(this.getColor('textDim'));
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    // 结束时间
                                    Column.create({ space: 2 });
                                }, Column);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('结束');
                                    Text.fontSize(10);
                                    Text.fontColor(this.getColor('textDim'));
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Row.create({ space: 4 });
                                }, Row);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Button.createWithLabel('-');
                                    Button.width(28);
                                    Button.height(28);
                                    Button.fontSize(14);
                                    Button.fontColor(this.getColor('text'));
                                    Button.backgroundColor(this.getColor('bgInput'));
                                    Button.borderRadius(6);
                                    Button.onClick((): void => {
                                        this.dndEndHour = (this.dndEndHour + 23) % 24;
                                        this.saveConfig();
                                        this.checkDndTransition();
                                    });
                                }, Button);
                                Button.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create(String(this.dndEndHour).padStart(2, '0') + ':00');
                                    Text.fontSize(14);
                                    Text.fontColor(this.getColor('text'));
                                    Text.width(36);
                                    Text.textAlign(TextAlign.Center);
                                }, Text);
                                Text.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Button.createWithLabel('+');
                                    Button.width(28);
                                    Button.height(28);
                                    Button.fontSize(14);
                                    Button.fontColor(this.getColor('text'));
                                    Button.backgroundColor(this.getColor('bgInput'));
                                    Button.borderRadius(6);
                                    Button.onClick((): void => {
                                        this.dndEndHour = (this.dndEndHour + 1) % 24;
                                        this.saveConfig();
                                        this.checkDndTransition();
                                    });
                                }, Button);
                                Button.pop();
                                Row.pop();
                                // 结束时间
                                Column.pop();
                                Row.pop();
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('免打扰期间每30分钟检测一次，暂停通知');
                                    Text.fontSize(10);
                                    Text.fontColor(this.getColor('textDim'));
                                    Text.margin({ top: 2 });
                                }, Text);
                                Text.pop();
                                Column.pop();
                            });
                        }
                        else {
                            this.ifElseBranchUpdateFunction(1, () => {
                            });
                        }
                    }, If);
                    If.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        // 免打扰 & 保活频率
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // status area
            Column.create({ space: 6 });
            // status area
            Column.width('100%');
            // status area
            Column.padding(16);
            // status area
            Column.margin({ top: 14 });
            // status area
            Column.backgroundColor(this.getColor('bgCard'));
            // status area
            Column.borderRadius(10);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.statusText);
            Text.fontSize(14);
            Text.fontColor(this.statusColor);
            Text.textAlign(TextAlign.Center);
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.lastLoginTime !== '') {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('上次登录: ' + this.lastLoginTime);
                        Text.fontSize(11);
                        Text.fontColor(this.getColor('textDim'));
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.keepAliveOn) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('保活: 运行中 ' + this.getCurrentIntervalLabel() + '检测）');
                        Text.fontSize(11);
                        Text.fontColor(this.getColor('textDim'));
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.wifiSSID !== '') {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('当前WiFi: ' + this.wifiSSID + ' · ' + this.signalBars(this.wifiSignalLevel) + ' ' + String(this.wifiRSSI) + 'dBm');
                        Text.fontSize(11);
                        Text.fontColor(this.signalBarColor(this.wifiSignalLevel));
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        // status area
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 登录历史
            Column.create();
            // 登录历史
            Column.width('100%');
            // 登录历史
            Column.margin({ top: 12 });
            // 登录历史
            Column.padding(10);
            // 登录历史
            Column.backgroundColor(this.getColor('bgCard'));
            // 登录历史
            Column.borderRadius(10);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create();
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('登录历史 (' + String(this.historyList.length) + '条)');
            Text.fontSize(13);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor(this.getColor('textSecondary'));
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.historyList.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('清空');
                        Text.fontSize(12);
                        Text.fontColor('#c62828');
                        Text.onClick((): void => { this.clearHistory(); });
                        Text.margin({ right: 10 });
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.showHistory ? 'Collapse' : 'Expand');
            Text.fontSize(12);
            Text.fontColor('#4a90d9');
            Text.onClick((): void => { this.showHistory = !this.showHistory; this.refreshHistory(); });
        }, Text);
        Text.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.showHistory) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        If.create();
                        if (this.historyList.length === 0) {
                            this.ifElseBranchUpdateFunction(0, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Text.create('暂无记录');
                                    Text.fontSize(12);
                                    Text.fontColor(this.getColor('textDim'));
                                    Text.margin({ top: 12, bottom: 4 });
                                }, Text);
                                Text.pop();
                            });
                        }
                        else {
                            this.ifElseBranchUpdateFunction(1, () => {
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    Column.create();
                                    Column.width('100%');
                                    Column.margin({ top: 6 });
                                }, Column);
                                this.observeComponentCreation2((elmtId, isInitialRender) => {
                                    ForEach.create();
                                    const forEachItemGenFunction = _item => {
                                        const item = _item;
                                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                                            Row.create();
                                            Row.width('100%');
                                            Row.padding({ top: 4, bottom: 4 });
                                        }, Row);
                                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                                            Text.create(this.getHistoryIcon(item.type, item.success));
                                            Text.fontSize(14);
                                            Text.fontColor(this.getHistoryColor(item.type, item.success));
                                            Text.width(20);
                                        }, Text);
                                        Text.pop();
                                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                                            Text.create(item.time || '');
                                            Text.fontSize(11);
                                            Text.fontColor(this.getColor('textDim'));
                                            Text.width(60);
                                        }, Text);
                                        Text.pop();
                                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                                            Text.create(item.message || '');
                                            Text.fontSize(11);
                                            Text.fontColor(this.getColor('textLabel'));
                                            Text.maxLines(2);
                                            Text.textOverflow({ overflow: TextOverflow.Ellipsis });
                                        }, Text);
                                        Text.pop();
                                        Row.pop();
                                    };
                                    this.forEachUpdateFunction(elmtId, this.historyList.slice(0, 20), forEachItemGenFunction);
                                }, ForEach);
                                ForEach.pop();
                                Column.pop();
                            });
                        }
                    }, If);
                    If.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        // 登录历史
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('Foreground every ' + String(this.keepAliveInterval) + 's 轮询 auto wait when server unreachable\n' +
                (this.dndEnabled ? ('DND ' + String(this.dndStartHour) + ':00-' + String(this.dndEndHour) + ':00 every 30min') : 'minimized, system wakes every 30min'));
            Text.fontSize(11);
            Text.fontColor(this.getColor('textDim'));
            Text.textAlign(TextAlign.Center);
            Text.margin({ top: 16, bottom: 16 });
        }, Text);
        Text.pop();
        Column.pop();
        Scroll.pop();
        Column.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
    static getEntryName(): string {
        return "Index";
    }
}
registerNamedRoute(() => new Index(undefined, {}), "", { bundleName: "com.campus.netlogin", moduleName: "entry", pagePath: "pages/Index", pageFullPath: "entry/src/main/ets/pages/Index", integratedHsp: "false", moduleType: "followWithHap" });
