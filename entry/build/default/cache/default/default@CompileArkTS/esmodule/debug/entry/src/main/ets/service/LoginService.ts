import http from "@ohos:net.http";
import connection from "@ohos:net.connection";
import socket from "@ohos:net.socket";
import hilog from "@ohos:hilog";
import util from "@ohos:util";
import wifiManager from "@ohos:wifiManager";
import preferences from "@ohos:data.preferences";
import type common from "@ohos:app.ability.common";
const TAG: string = 'LoginService';
const DOMAIN: number = 0x0001;
const PORTAL_API: string = 'http://172.16.30.98:801/eportal/portal/';
const LOGIN_URL: string = PORTAL_API + 'login';
const AUTH_PAGE: string = 'http://172.16.30.98/';
const CHECK_URLS: string[] = [
    'https://connectivitycheck.gstatic.com/generate_204',
    'https://www.baidu.com',
    'https://captive.apple.com/hotspot-detect.html'
];
export interface LoginResult {
    success: boolean;
    message: string;
}
export interface WifiSignalInfo {
    ssid: string;
    rssi: number;
    level: number;
}
export interface HistoryEntry {
    type: string;
    message: string;
    success: boolean;
    time: string;
    timestamp: number;
}
function buildQuery(params: Record<string, string>): string {
    let parts: string[] = [];
    let keys = Object.keys(params);
    for (let i = 0; i < keys.length; i++) {
        let key = keys[i];
        let val = params[key];
        parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(val));
    }
    return parts.join('&');
}
export class LoginService {
    private static wifiConnection: connection.NetConnection | null = null;
    private static loginInProgress: boolean = false;
    private static context: common.UIAbilityContext | null = null;
    private static ssidWhitelist: string[] = [];
    private static whitelistLoaded: boolean = false;
    static setContext(ctx: common.UIAbilityContext): void {
        LoginService.context = ctx;
    }
    // ========== SSID 白名单 ==========
    static async loadWhitelist(): Promise<void> {
        if (LoginService.whitelistLoaded || LoginService.context === null) {
            return;
        }
        try {
            let pref = await preferences.getPreferences(LoginService.context, 'campus_net_prefs');
            let raw = await pref.get('ssidWhitelist', '[]');
            LoginService.ssidWhitelist = JSON.parse(raw as string) as string[];
            LoginService.whitelistLoaded = true;
            hilog.info(DOMAIN, TAG, 'SSID白名单已加载: %{public}s', JSON.stringify(LoginService.ssidWhitelist));
        }
        catch (e) {
            LoginService.ssidWhitelist = [];
            LoginService.whitelistLoaded = true;
        }
    }
    static async saveWhitelist(): Promise<void> {
        if (LoginService.context === null) {
            return;
        }
        try {
            let pref = await preferences.getPreferences(LoginService.context, 'campus_net_prefs');
            await pref.put('ssidWhitelist', JSON.stringify(LoginService.ssidWhitelist));
            await pref.flush();
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, '保存SSID白名单失败');
        }
    }
    static getWhitelist(): string[] {
        return LoginService.ssidWhitelist;
    }
    static async addToWhitelist(ssid: string): Promise<void> {
        if (ssid === '') {
            return;
        }
        if (LoginService.ssidWhitelist.indexOf(ssid) === -1) {
            LoginService.ssidWhitelist.push(ssid);
            await LoginService.saveWhitelist();
            hilog.info(DOMAIN, TAG, 'SSID白名单添加: %{public}s', ssid);
        }
    }
    static async removeFromWhitelist(ssid: string): Promise<void> {
        let idx = LoginService.ssidWhitelist.indexOf(ssid);
        if (idx !== -1) {
            LoginService.ssidWhitelist.splice(idx, 1);
            await LoginService.saveWhitelist();
            hilog.info(DOMAIN, TAG, 'SSID白名单移除: %{public}s', ssid);
        }
    }
    static async isSSIDAllowed(ssid: string): Promise<boolean> {
        await LoginService.loadWhitelist();
        if (LoginService.ssidWhitelist.length === 0) {
            return true; // 空白名单 = 允许所有WiFi
        }
        return LoginService.ssidWhitelist.indexOf(ssid) >= 0;
    }
    // ========== WiFi 信号 & SSID 获取 ==========
    static async getCurrentSSID(): Promise<string> {
        try {
            let info: wifiManager.WifiLinkedInfo = await wifiManager.getLinkedInfo();
            if (info && info.ssid) {
                return info.ssid;
            }
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, '获取SSID失败: %{public}s', JSON.stringify(e as Error));
        }
        return '';
    }
    static async getWifiSignal(): Promise<WifiSignalInfo> {
        try {
            let info: wifiManager.WifiLinkedInfo = await wifiManager.getLinkedInfo();
            if (info && info.ssid) {
                let ssid: string = info.ssid.replace(/"/g, '');
                let rssi: number = info.rssi;
                let level: number = 0;
                if (rssi >= -50)
                    level = 4;
                else if (rssi >= -60)
                    level = 3;
                else if (rssi >= -70)
                    level = 2;
                else if (rssi >= -80)
                    level = 1;
                let signal: WifiSignalInfo = { ssid: ssid, rssi: rssi, level: level };
                return signal;
            }
        }
        catch (e) {
            // ignore
        }
        let emptySignal: WifiSignalInfo = { ssid: '', rssi: -100, level: 0 };
        return emptySignal;
    }
    // ========== 智能诊断 ==========
    static diagnoseError(message: string): string {
        if (message.indexOf('2300007') >= 0 || message.indexOf('unreachable') >= 0) {
            return '无法连接校园网服务器\n请确认已连接到校园WiFi（不是移动数据）';
        }
        if (message.indexOf('2300028') >= 0 || message.indexOf('timeout') >= 0 || message.indexOf('Timeout') >= 0) {
            return '连接超时\n请检查WiFi信号是否良好，或临时关闭移动数据后重试';
        }
        if (message.indexOf('账号') >= 0 || message.indexOf('密码') >= 0 || message.indexOf('用户名') >= 0 || message.indexOf('user') >= 0) {
            return '账号或密码错误\n请检查学号和密码是否正确输入';
        }
        if (message.indexOf('已在线') >= 0 || message.indexOf('online') >= 0) {
            return '账号已在线\n无需重复登录';
        }
        if (message.indexOf('已登录') >= 0) {
            return '账号已登录\n无需重复认证';
        }
        if (message.indexOf('网络') >= 0 || message.indexOf('Network') >= 0 || message.indexOf('connect') >= 0) {
            return '网络连接异常\n请确保WiFi已连接且信号正常';
        }
        if (message.indexOf('socket') >= 0 || message.indexOf('Socket') >= 0) {
            return 'Socket连接失败\n校园网可能暂未分配IP地址，请等待几秒后重试';
        }
        if (message.indexOf('无法解析') >= 0) {
            return '服务器响应异常\n请稍后重试';
        }
        if (message.indexOf('登录正在进行中') >= 0) {
            return '登录进行中\n请等待当前登录完成';
        }
        return message;
    }
    // ========== 登录历史 ==========
    static async addHistory(type: string, message: string, success: boolean): Promise<void> {
        if (LoginService.context === null) {
            return;
        }
        try {
            let pref = await preferences.getPreferences(LoginService.context, 'campus_net_prefs');
            let raw = await pref.get('loginHistory', '[]');
            let history: HistoryEntry[] = JSON.parse(raw as string) as HistoryEntry[];
            let now: Date = new Date();
            let hh: string = String(now.getHours()).padStart(2, '0');
            let mi: string = String(now.getMinutes()).padStart(2, '0');
            let ssTime: string = String(now.getSeconds()).padStart(2, '0');
            let entry: HistoryEntry = {
                type: type,
                message: LoginService.diagnoseError(message),
                success: success,
                time: hh + ':' + mi + ':' + ssTime,
                timestamp: now.getTime()
            };
            history.unshift(entry);
            // 最多保留 50 条
            if (history.length > 50) {
                history = history.slice(0, 50);
            }
            await pref.put('loginHistory', JSON.stringify(history));
            await pref.flush();
        }
        catch (e) {
            // ignore
        }
    }
    static async getHistory(): Promise<HistoryEntry[]> {
        if (LoginService.context === null) {
            return [];
        }
        try {
            let pref = await preferences.getPreferences(LoginService.context, 'campus_net_prefs');
            let raw = await pref.get('loginHistory', '[]');
            return JSON.parse(raw as string) as HistoryEntry[];
        }
        catch (e) {
            return [];
        }
    }
    static async clearHistory(): Promise<void> {
        if (LoginService.context === null) {
            return;
        }
        try {
            let pref = await preferences.getPreferences(LoginService.context, 'campus_net_prefs');
            await pref.put('loginHistory', '[]');
            await pref.flush();
        }
        catch (e) {
            // ignore
        }
    }
    /**
     * 将整个App的网络绑定到WiFi（即使默认网络是移动数据）
     * 绑定后所有 http.createHttp() 请求都走WiFi
     */
    static async bindToWifi(): Promise<boolean> {
        try {
            // 方法1：createNetConnection + register 主动请求WiFi网络连接
            // 这比 setAppNet 更可靠，能触发系统建立WiFi数据通道
            try {
                let netSpecifier: connection.NetSpecifier = {
                    netCapabilities: {
                        bearerTypes: [connection.NetBearType.BEARER_WIFI]
                    }
                };
                let conn = connection.createNetConnection(netSpecifier);
                let wifiReady: boolean = false;
                conn.on('netAvailable', (netHandle: connection.NetHandle): void => {
                    hilog.info(DOMAIN, TAG, 'createNetConnection: WiFi网络可用, netId=%{public}d', netHandle.netId);
                    wifiReady = true;
                });
                conn.register((err: Error): void => {
                    if (err) {
                        hilog.warn(DOMAIN, TAG, 'createNetConnection注册失败: %{public}s', err.message);
                    }
                    else {
                        hilog.info(DOMAIN, TAG, 'createNetConnection注册成功');
                    }
                });
                LoginService.wifiConnection = conn;
                // 等待网络就绪
                for (let i = 0; i < 10; i++) {
                    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 300); });
                    if (wifiReady) {
                        hilog.info(DOMAIN, TAG, 'WiFi连接已通过createNetConnection激活');
                        break;
                    }
                }
                if (wifiReady) {
                    return true;
                }
                // Method 1 failed: cleanup registered NetConnection before falling through to method 2
                try {
                    conn.unregister((err: Error): void => {
                        if (err) {
                            hilog.warn(DOMAIN, TAG, 'cleanup unregister failed: %{public}s', err.message);
                        }
                    });
                }
                catch (cleanupErr) { /* ignore */ }
                LoginService.wifiConnection = null;
            }
            catch (e) {
                hilog.warn(DOMAIN, TAG, 'createNetConnection方式失败: %{public}s', JSON.stringify(e as Error));
            }
            // 方法2：setAppNet 切换到已有WiFi网络
            let nets: connection.NetHandle[] = await connection.getAllNets();
            hilog.info(DOMAIN, TAG, '活跃网络数量: %{public}d', nets.length);
            for (let i = 0; i < nets.length; i++) {
                let caps: connection.NetCapabilities = await connection.getNetCapabilities(nets[i]);
                if (caps && caps.bearerTypes) {
                    hilog.info(DOMAIN, TAG, '网络%{public}d bearerTypes: %{public}s', i, JSON.stringify(caps.bearerTypes));
                    for (let j = 0; j < caps.bearerTypes.length; j++) {
                        if (caps.bearerTypes[j] === connection.NetBearType.BEARER_WIFI) {
                            hilog.info(DOMAIN, TAG, '找到WiFi网络, netId=%{public}d, 正在绑定App到WiFi...', nets[i].netId);
                            await connection.setAppNet(nets[i]);
                            hilog.info(DOMAIN, TAG, 'App已绑定到WiFi网络');
                            return true;
                        }
                    }
                }
            }
            hilog.warn(DOMAIN, TAG, '未找到WiFi网络');
            return false;
        }
        catch (e) {
            hilog.error(DOMAIN, TAG, '绑定WiFi失败: %{public}s', JSON.stringify(e as Error));
            return false;
        }
    }
    /**
     * 解绑App网络，恢复系统默认路由
     */
    static async unbindFromWifi(): Promise<void> {
        try {
            await connection.setAppNet(undefined);
            hilog.info(DOMAIN, TAG, 'setAppNet已解绑');
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, 'setAppNet解绑失败: %{public}s', JSON.stringify(e as Error));
        }
        // 清理 createNetConnection
        if (LoginService.wifiConnection !== null) {
            try {
                LoginService.wifiConnection.unregister((err: Error): void => {
                    if (err) {
                        hilog.warn(DOMAIN, TAG, 'unregister失败: %{public}s', err.message);
                    }
                });
            }
            catch (e) {
                // ignore
            }
            LoginService.wifiConnection = null;
            hilog.info(DOMAIN, TAG, 'createNetConnection已注销');
        }
    }
    /**
     * 检测当前是否在 WiFi 上（区分数据流量）
     */
    static async isOnWifi(): Promise<boolean> {
        try {
            let netHandle = await connection.getDefaultNet();
            if (netHandle && netHandle.netId > 0) {
                let caps: connection.NetCapabilities = await connection.getNetCapabilities(netHandle);
                if (caps && caps.bearerTypes) {
                    for (let i = 0; i < caps.bearerTypes.length; i++) {
                        // BEARER_WIFI = 102 in HarmonyOS
                        if (caps.bearerTypes[i] === connection.NetBearType.BEARER_WIFI) {
                            hilog.info(DOMAIN, TAG, '当前网络: WiFi');
                            return true;
                        }
                    }
                    hilog.info(DOMAIN, TAG, '当前网络: 非WiFi (bearerTypes=%{public}s)', JSON.stringify(caps.bearerTypes));
                }
            }
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, '检测网络类型失败: %{public}s', JSON.stringify(e as Error));
        }
        return false;
    }
    /**
     * 查找WiFi网络的NetHandle（用于socket绑定）
     */
    private static async findWifiNetHandle(): Promise<connection.NetHandle | null> {
        try {
            let nets: connection.NetHandle[] = await connection.getAllNets();
            for (let i = 0; i < nets.length; i++) {
                let caps: connection.NetCapabilities = await connection.getNetCapabilities(nets[i]);
                if (caps && caps.bearerTypes) {
                    for (let j = 0; j < caps.bearerTypes.length; j++) {
                        if (caps.bearerTypes[j] === connection.NetBearType.BEARER_WIFI) {
                            hilog.info(DOMAIN, TAG, 'socket: 找到WiFi netId=%{public}d', nets[i].netId);
                            return nets[i];
                        }
                    }
                }
            }
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, 'findWifiNetHandle异常: %{public}s', JSON.stringify(e as Error));
        }
        return null;
    }
    /**
     * 通过socket发送HTTP GET请求（setAppNet绑定WiFi后走socket）
     */
    private static async socketHttpGet(host: string, port: number, path: string, netHandle: connection.NetHandle): Promise<string> {
        let tcpSocket = socket.constructTCPSocketInstance();
        try {
            // 绑定App到WiFi（即使未认证的captive portal WiFi）
            await connection.setAppNet(netHandle);
            await tcpSocket.bind({ address: '0.0.0.0', port: 0, family: 1 });
            await tcpSocket.connect({
                address: { address: host, port: port, family: 1 },
                timeout: 10000
            });
            hilog.info(DOMAIN, TAG, 'socket: 已连接 %{public}s:%{public}d', host, port);
            let httpRequest = 'GET ' + path + ' HTTP/1.1\r\n' +
                'Host: ' + host + ':' + port + '\r\n' +
                'Referer: http://' + host + '/\r\n' +
                'User-Agent: Mozilla/5.0 (Linux; HarmonyOS) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile\r\n' +
                'Connection: close\r\n' +
                '\r\n';
            await tcpSocket.send({ data: httpRequest, encoding: 'UTF-8' });
            let fullData: string = '';
            let decoder = util.TextDecoder.create('utf-8');
            let result = await new Promise<string>((resolve: (value: string) => void, reject: (reason: Error) => void): void => {
                let timerId = setTimeout((): void => {
                    reject(new Error('socket receive timeout'));
                }, 10000);
                tcpSocket.on('message', (value: socket.SocketMessageInfo): void => {
                    let bytes = new Uint8Array(value.message);
                    let chunk: string = decoder.decode(bytes);
                    fullData += chunk;
                });
                tcpSocket.on('close', (): void => {
                    clearTimeout(timerId);
                    hilog.info(DOMAIN, TAG, 'socket: 响应长度=%{public}d', fullData.length);
                    resolve(fullData);
                });
                tcpSocket.on('error', (err: Error): void => {
                    clearTimeout(timerId);
                    reject(new Error('socket error: ' + err.message));
                });
            });
            return result;
        }
        finally {
            try {
                tcpSocket.off('message');
            }
            catch (ce) { /* ignore */ }
            try {
                tcpSocket.off('close');
            }
            catch (ce) { /* ignore */ }
            try {
                tcpSocket.off('error');
            }
            catch (ce) { /* ignore */ }
            try {
                tcpSocket.close();
            }
            catch (ce) { /* ignore */ }
            try {
                await connection.setAppNet(undefined);
            }
            catch (ue) { /* ignore */ }
        }
    }
    private static extractHttpBody(rawResponse: string): string {
        let bodyIndex = rawResponse.indexOf('\r\n\r\n');
        if (bodyIndex >= 0) {
            return rawResponse.substring(bodyIndex + 4);
        }
        return '';
    }
    private static async socketGetLocalIP(netHandle: connection.NetHandle): Promise<string> {
        try {
            let raw = await LoginService.socketHttpGet('172.16.30.98', 80, '/', netHandle);
            let body = LoginService.extractHttpBody(raw);
            let re1: RegExp = new RegExp("v4ip='([^']+)'");
            let m1 = body.match(re1);
            if (m1 !== null && m1.length > 1) {
                hilog.info(DOMAIN, TAG, 'socket: 本机IP=%{public}s', m1[1]);
                return m1[1];
            }
            let re2: RegExp = new RegExp("lip='([^']+)'");
            let m2 = body.match(re2);
            if (m2 !== null && m2.length > 1) {
                return m2[1];
            }
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, 'socketGetLocalIP失败: %{public}s', JSON.stringify(e as Error));
        }
        return '';
    }
    private static async socketLogin(username: string, password: string, netHandle: connection.NetHandle): Promise<LoginResult> {
        try {
            let localIP = await LoginService.socketGetLocalIP(netHandle);
            if (!localIP) {
                return { success: false, message: 'socket: 无法获取本机IP' };
            }
            let params: Record<string, string> = {
                'login_method': '1',
                'user_account': username,
                'user_password': password,
                'wlan_user_ip': localIP,
                'wlan_user_ipv6': '',
                'wlan_user_mac': '000000000000',
                'wlan_ac_ip': '',
                'wlan_ac_name': '',
                'jsVersion': '4.2.1',
                'terminal_type': '2',
                'lang': 'zh',
                'v': String(Math.floor(Math.random() * 9500 + 500))
            };
            let path = '/eportal/portal/login?' + buildQuery(params);
            let raw = await LoginService.socketHttpGet('172.16.30.98', 801, path, netHandle);
            let body = LoginService.extractHttpBody(raw).trim();
            hilog.info(DOMAIN, TAG, 'socket登录响应: %{public}s', body.substring(0, 300));
            let data: Record<string, string | number | boolean> | null = null;
            try {
                data = JSON.parse(body) as Record<string, string | number | boolean>;
            }
            catch (e) {
                let start = body.indexOf('(');
                let end = body.lastIndexOf(')');
                if (start > 0 && end > start) {
                    try {
                        data = JSON.parse(body.substring(start + 1, end)) as Record<string, string | number | boolean>;
                    }
                    catch (e2) { /* ignore */ }
                }
            }
            if (data !== null) {
                let result: string | number | boolean | undefined = data['result'];
                let msg: string = '';
                if (typeof data['msg'] === 'string') {
                    msg = data['msg'] as string;
                }
                if (result === 1 || result === 'ok' || result === '1') {
                    return { success: true, message: msg || '登录成功' };
                }
                if (msg.indexOf('已登录') >= 0 || msg.toLowerCase().indexOf('online') >= 0) {
                    return { success: true, message: '账号已在线' };
                }
                return { success: false, message: msg || '登录失败' };
            }
            return { success: false, message: 'socket: 无法解析服务器响应' };
        }
        catch (e) {
            return { success: false, message: 'socket: ' + JSON.stringify(e as Error) };
        }
    }
    private static async socketLogout(username: string, password: string, netHandle: connection.NetHandle): Promise<LoginResult> {
        try {
            let localIP = await LoginService.socketGetLocalIP(netHandle);
            let params: Record<string, string> = {
                'login_method': '1',
                'user_account': username,
                'user_password': password,
                'wlan_user_ip': localIP || '0.0.0.0',
                'wlan_user_mac': '000000000000',
                'jsVersion': '4.2.1',
                'terminal_type': '2',
                'lang': 'zh',
                'v': String(Math.floor(Math.random() * 9500 + 500))
            };
            let path = '/eportal/portal/logout?' + buildQuery(params);
            let raw = await LoginService.socketHttpGet('172.16.30.98', 801, path, netHandle);
            let body = LoginService.extractHttpBody(raw).trim();
            hilog.info(DOMAIN, TAG, 'socket注销响应: %{public}s', body.substring(0, 300));
            let data: Record<string, string | number | boolean> | null = null;
            try {
                data = JSON.parse(body) as Record<string, string | number | boolean>;
            }
            catch (e) {
                let start = body.indexOf('(');
                let end = body.lastIndexOf(')');
                if (start > 0 && end > start) {
                    try {
                        data = JSON.parse(body.substring(start + 1, end)) as Record<string, string | number | boolean>;
                    }
                    catch (e2) { /* ignore */ }
                }
            }
            if (data !== null) {
                let msg: string = '';
                if (typeof data['msg'] === 'string') {
                    msg = data['msg'] as string;
                }
                return { success: true, message: msg || '注销完成' };
            }
            return { success: true, message: '注销请求已发送' };
        }
        catch (e) {
            return { success: false, message: 'socket注销: ' + JSON.stringify(e as Error) };
        }
    }
    /**
     * 快速探测校园网服务器是否可达（socket直连WiFi，2秒超时）
     */
    static async quickProbe(): Promise<boolean> {
        try {
            let wifiHandle = await LoginService.findWifiNetHandle();
            if (wifiHandle === null) {
                return false;
            }
            // 绑定App到WiFi
            await connection.setAppNet(wifiHandle);
            let tcpSocket = socket.constructTCPSocketInstance();
            try {
                await tcpSocket.bind({ address: '0.0.0.0', port: 0, family: 1 });
                await tcpSocket.connect({
                    address: { address: '172.16.30.98', port: 801, family: 1 },
                    timeout: 2000
                });
                hilog.info(DOMAIN, TAG, 'socket探测: 服务器可达');
                await tcpSocket.close();
                return true;
            }
            catch (e) {
                try {
                    await tcpSocket.close();
                }
                catch (ce) { /* ignore */ }
            }
            finally {
                try {
                    await connection.setAppNet(undefined);
                }
                catch (ue) { /* ignore */ }
            }
        }
        catch (e) {
            // 不可达，忽略
        }
        return false;
    }
    /**
     * 检测校园网认证服务器是否可达（确认在校园网内）
     */
    static async checkCampusPortal(): Promise<boolean> {
        // 尝试两个地址：主页面和801端口
        let portalUrls: string[] = [AUTH_PAGE, 'http://172.16.30.98:801/'];
        for (let i = 0; i < portalUrls.length; i++) {
            let url = portalUrls[i];
            let req = http.createHttp();
            try {
                let resp = await req.request(url, {
                    method: http.RequestMethod.GET,
                    connectTimeout: 5000,
                    readTimeout: 5000
                });
                hilog.info(DOMAIN, TAG, '校园网探测响应码: %{public}d url: %{public}s', resp.responseCode, url);
                // 能收到任何响应（含重定向）都说明服务器可达
                if (resp.responseCode > 0) {
                    // 如果有文本内容，进一步确认是 Dr.COM
                    if (typeof resp.result === 'string') {
                        let body = resp.result as string;
                        if (body.indexOf('Dr.COM') >= 0 || body.indexOf('eportal') >= 0 ||
                            body.indexOf('172.16.30.98') >= 0 || body.indexOf('ACSetting') >= 0) {
                            hilog.info(DOMAIN, TAG, '校园网认证服务器可达(内容匹配): %{public}s', url);
                            return true;
                        }
                        // 有响应但不是 Dr.COM 页面，可能已认证或被其他页面替换
                        hilog.info(DOMAIN, TAG, '校园网探测有响应但内容不匹配, code=%{public}d', resp.responseCode);
                    }
                    else {
                        // ArrayBuffer 响应 = 服务器可达
                        hilog.info(DOMAIN, TAG, '校园网认证服务器可达(ArrayBuffer): %{public}s', url);
                        return true;
                    }
                }
            }
            catch (e) {
                hilog.info(DOMAIN, TAG, '校园网探测失败: %{public}s err: %{public}s', url, JSON.stringify(e as Error));
            }
            finally {
                req.destroy();
            }
        }
        return false;
    }
    static async checkInternet(): Promise<boolean> {
        for (let i = 0; i < CHECK_URLS.length; i++) {
            let url = CHECK_URLS[i];
            let req = http.createHttp();
            try {
                let resp = await req.request(url, {
                    method: http.RequestMethod.GET,
                    connectTimeout: 5000,
                    readTimeout: 5000,
                    usingProtocol: http.HttpProtocol.HTTP2
                });
                // 301/302 重定向 = 被 captive portal 拦截
                if (resp.responseCode === 301 || resp.responseCode === 302) {
                    hilog.info(DOMAIN, TAG, '检测到重定向(未认证): %{public}s', url);
                    continue;
                }
                // 状态码不是 200/204 = 未通过
                if (resp.responseCode !== 200 && resp.responseCode !== 204) {
                    hilog.info(DOMAIN, TAG, '状态码 %{public}d: %{public}s', resp.responseCode, url);
                    continue;
                }
                // 检查响应内容是否被替换成了 Dr.COM 登录页
                let body: string = '';
                if (typeof resp.result === 'string') {
                    body = resp.result;
                }
                else if (resp.result instanceof ArrayBuffer) {
                    // ArrayBuffer 无法直接检查，信任 HTTPS 响应
                    hilog.info(DOMAIN, TAG, '外网检测通过(HTTPS): %{public}s', url);
                    return true;
                }
                if (body.indexOf('Dr.COM') >= 0 ||
                    body.indexOf('eportal') >= 0 ||
                    body.indexOf('172.16.30.98') >= 0 ||
                    body.indexOf('ACSetting') >= 0) {
                    hilog.info(DOMAIN, TAG, '检测到 Dr.COM 页面(未认证): %{public}s', url);
                    continue;
                }
                hilog.info(DOMAIN, TAG, '外网检测通过: %{public}s', url);
                return true;
            }
            catch (e) {
                // HTTPS 请求失败(证书错误等) = 未认证
                hilog.info(DOMAIN, TAG, '检测失败(可能未认证): %{public}s', url);
                continue;
            }
            finally {
                req.destroy();
            }
        }
        return false;
    }
    static async getLocalIP(): Promise<string> {
        let req = http.createHttp();
        try {
            let resp = await req.request(AUTH_PAGE, {
                method: http.RequestMethod.GET,
                connectTimeout: 5000,
                readTimeout: 5000
            });
            let body: string = '';
            if (typeof resp.result === 'string') {
                body = resp.result;
            }
            // 从页面 JS 中提取 IP: v4ip='10.13.xxx.xxx' 或 lip='10.13.xxx.xxx'
            let re1: RegExp = new RegExp("v4ip='([^']+)'");
            let m1 = body.match(re1);
            if (m1 !== null && m1.length > 1) {
                return m1[1];
            }
            let re2: RegExp = new RegExp("lip='([^']+)'");
            let m2 = body.match(re2);
            if (m2 !== null && m2.length > 1) {
                return m2[1];
            }
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, '获取IP失败: %{public}s', JSON.stringify(e as Error));
        }
        finally {
            req.destroy();
        }
        return '';
    }
    static async doLogin(username: string, password: string): Promise<LoginResult> {
        if (LoginService.loginInProgress) {
            hilog.warn(DOMAIN, TAG, '登录正在进行中，跳过并发调用');
            return { success: false, message: '登录正在进行中' };
        }
        LoginService.loginInProgress = true;
        try {
            // 策略1：socket直连WiFi（不依赖setAppNet，移动数据开着也能用）
            try {
                let wifiHandle = await LoginService.findWifiNetHandle();
                if (wifiHandle !== null) {
                    hilog.info(DOMAIN, TAG, '尝试socket直连登录...');
                    let socketResult = await LoginService.socketLogin(username, password, wifiHandle);
                    if (socketResult.success) {
                        hilog.info(DOMAIN, TAG, 'socket直连登录成功');
                        return socketResult;
                    }
                    // socket返回明确失败（非连接错误），直接返回结果
                    if (socketResult.message.indexOf('登录失败') >= 0 ||
                        socketResult.message.indexOf('已在线') >= 0 ||
                        socketResult.message.indexOf('无法解析') >= 0) {
                        return socketResult;
                    }
                    hilog.warn(DOMAIN, TAG, 'socket登录未成功: %{public}s，尝试http方式', socketResult.message);
                }
            }
            catch (e) {
                hilog.warn(DOMAIN, TAG, 'socket策略异常: %{public}s', JSON.stringify(e as Error));
            }
            // 策略2：setAppNet + http（fallback）
            let bound: boolean = false;
            try {
                // 如果当前默认网络不是WiFi，强制绑定到WiFi
                let wifi = await LoginService.isOnWifi();
                if (!wifi) {
                    hilog.info(DOMAIN, TAG, '默认网络非WiFi，尝试绑定App到WiFi...');
                    bound = await LoginService.bindToWifi();
                    if (bound) {
                        // 等待路由表更新
                        await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 500); });
                    }
                }
                // 1. 获取本机 IP（此时请求走WiFi）
                let localIP = await LoginService.getLocalIP();
                hilog.info(DOMAIN, TAG, '本机IP: %{public}s', localIP);
                // 2. 构造参数
                let queryParams: Record<string, string> = {
                    'login_method': '1',
                    'user_account': username,
                    'user_password': password,
                    'wlan_user_ip': localIP,
                    'wlan_user_ipv6': '',
                    'wlan_user_mac': '000000000000',
                    'wlan_ac_ip': '',
                    'wlan_ac_name': '',
                    'jsVersion': '4.2.1',
                    'terminal_type': '2',
                    'lang': 'zh',
                    'v': String(Math.floor(Math.random() * 9500 + 500))
                };
                let queryString = buildQuery(queryParams);
                let fullUrl = LOGIN_URL + '?' + queryString;
                // 3. 发送 GET 请求
                let req = http.createHttp();
                try {
                    let resp = await req.request(fullUrl, {
                        method: http.RequestMethod.GET,
                        connectTimeout: 10000,
                        readTimeout: 10000,
                        header: {
                            'Referer': 'http://172.16.30.98/',
                            'User-Agent': 'Mozilla/5.0 (Linux; HarmonyOS) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile'
                        }
                    });
                    let body: string = '';
                    if (typeof resp.result === 'string') {
                        body = resp.result.trim();
                    }
                    hilog.info(DOMAIN, TAG, '响应: %{public}s', body.substring(0, 300));
                    // 4. 解析响应 (JSON 或 JSONP)
                    let data: Record<string, string | number | boolean> | null = null;
                    try {
                        data = JSON.parse(body) as Record<string, string | number | boolean>;
                    }
                    catch (e) {
                        // 尝试 JSONP: jsonpReturn({...});
                        let start = body.indexOf('(');
                        let end = body.lastIndexOf(')');
                        if (start > 0 && end > start) {
                            let jsonStr = body.substring(start + 1, end);
                            try {
                                data = JSON.parse(jsonStr) as Record<string, string | number | boolean>;
                            }
                            catch (e2) {
                                hilog.warn(DOMAIN, TAG, 'JSONP 解析失败');
                            }
                        }
                    }
                    if (data !== null) {
                        let result: string | number | boolean | undefined = data['result'];
                        let msg: string = '';
                        if (typeof data['msg'] === 'string') {
                            msg = data['msg'] as string;
                        }
                        if (result === 1 || result === 'ok' || result === '1') {
                            return { success: true, message: msg || '登录成功' };
                        }
                        if (msg.indexOf('已登录') >= 0 || msg.toLowerCase().indexOf('online') >= 0) {
                            return { success: true, message: '账号已在线' };
                        }
                        return { success: false, message: msg || '登录失败' };
                    }
                    // 解析失败，等 2 秒后检测外网
                    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 1000); });
                    let ok = await LoginService.checkInternet();
                    if (ok) {
                        return { success: true, message: '外网已通，登录成功' };
                    }
                    return { success: false, message: '无法解析服务器响应' };
                }
                catch (e) {
                    hilog.error(DOMAIN, TAG, '请求异常: %{public}s', JSON.stringify(e as Error));
                    let errMsg = JSON.stringify(e as Error);
                    // 如果绑定了WiFi但连接失败，解绑后用默认网络重试一次
                    if (bound && (errMsg.indexOf('2300007') >= 0 || errMsg.indexOf('2300028') >= 0)) {
                        hilog.info(DOMAIN, TAG, 'WiFi绑定后连接失败，解绑后用默认网络重试...');
                        await LoginService.unbindFromWifi();
                        bound = false;
                        let retryReq = http.createHttp();
                        try {
                            let retryResp = await retryReq.request(fullUrl, {
                                method: http.RequestMethod.GET,
                                connectTimeout: 10000,
                                readTimeout: 10000,
                                header: {
                                    'Referer': 'http://172.16.30.98/',
                                    'User-Agent': 'Mozilla/5.0 (Linux; HarmonyOS) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile'
                                }
                            });
                            let retryBody: string = '';
                            if (typeof retryResp.result === 'string') {
                                retryBody = retryResp.result.trim();
                            }
                            hilog.info(DOMAIN, TAG, '重试响应: %{public}s', retryBody.substring(0, 300));
                            // 解析重试响应
                            let retryData: Record<string, string | number | boolean> | null = null;
                            try {
                                retryData = JSON.parse(retryBody) as Record<string, string | number | boolean>;
                            }
                            catch (pe) {
                                let start = retryBody.indexOf('(');
                                let end = retryBody.lastIndexOf(')');
                                if (start > 0 && end > start) {
                                    try {
                                        retryData = JSON.parse(retryBody.substring(start + 1, end)) as Record<string, string | number | boolean>;
                                    }
                                    catch (pe2) {
                                        // ignore
                                    }
                                }
                            }
                            if (retryData !== null) {
                                let r: string | number | boolean | undefined = retryData['result'];
                                let m: string = '';
                                if (typeof retryData['msg'] === 'string') {
                                    m = retryData['msg'] as string;
                                }
                                if (r === 1 || r === 'ok' || r === '1') {
                                    return { success: true, message: m || '登录成功' };
                                }
                                if (m.indexOf('已登录') >= 0 || m.toLowerCase().indexOf('online') >= 0) {
                                    return { success: true, message: '账号已在线' };
                                }
                                return { success: false, message: m || '登录失败' };
                            }
                            return { success: false, message: '重试: 无法解析服务器响应' };
                        }
                        catch (retryErr) {
                            hilog.error(DOMAIN, TAG, '重试也失败: %{public}s', JSON.stringify(retryErr));
                            return { success: false, message: '请求异常: ' + JSON.stringify(retryErr) };
                        }
                        finally {
                            retryReq.destroy();
                        }
                    }
                    return { success: false, message: '请求异常: ' + errMsg };
                }
                finally {
                    req.destroy();
                }
            }
            finally {
                // 无论成功失败，都解绑恢复正常路由
                if (bound) {
                    await LoginService.unbindFromWifi();
                }
            }
        }
        finally {
            LoginService.loginInProgress = false;
        }
    }
    static async doLogout(username: string, password: string): Promise<LoginResult> {
        // 策略1：socket直连注销
        try {
            let wifiHandle = await LoginService.findWifiNetHandle();
            if (wifiHandle !== null) {
                hilog.info(DOMAIN, TAG, '尝试socket直连注销...');
                let socketResult = await LoginService.socketLogout(username, password, wifiHandle);
                if (socketResult.success) {
                    hilog.info(DOMAIN, TAG, 'socket注销成功');
                    return socketResult;
                }
                hilog.warn(DOMAIN, TAG, 'socket注销未成功: %{public}s，尝试http方式', socketResult.message);
            }
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, 'socket注销策略异常: %{public}s', JSON.stringify(e as Error));
        }
        // 策略2：setAppNet + http（fallback）
        let bound: boolean = false;
        try {
            let wifi = await LoginService.isOnWifi();
            if (!wifi) {
                bound = await LoginService.bindToWifi();
                if (bound) {
                    await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 500); });
                }
            }
            let localIP = await LoginService.getLocalIP();
            let logoutUrl = PORTAL_API + 'logout';
            let params: Record<string, string> = {
                'login_method': '1',
                'user_account': username,
                'user_password': password,
                'wlan_user_ip': localIP,
                'wlan_user_mac': '000000000000',
                'jsVersion': '4.2.1',
                'terminal_type': '2',
                'lang': 'zh',
                'v': String(Math.floor(Math.random() * 9500 + 500))
            };
            let fullUrl = logoutUrl + '?' + buildQuery(params);
            let req = http.createHttp();
            try {
                let resp = await req.request(fullUrl, {
                    method: http.RequestMethod.GET,
                    connectTimeout: 10000,
                    readTimeout: 10000,
                    header: {
                        'Referer': 'http://172.16.30.98/',
                        'User-Agent': 'Mozilla/5.0 (Linux; HarmonyOS) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile'
                    }
                });
                let body: string = '';
                if (typeof resp.result === 'string') {
                    body = resp.result.trim();
                }
                hilog.info(DOMAIN, TAG, '注销响应: %{public}s', body.substring(0, 300));
                let data: Record<string, string | number | boolean> | null = null;
                try {
                    data = JSON.parse(body) as Record<string, string | number | boolean>;
                }
                catch (e) {
                    let start = body.indexOf('(');
                    let end = body.lastIndexOf(')');
                    if (start > 0 && end > start) {
                        try {
                            data = JSON.parse(body.substring(start + 1, end)) as Record<string, string | number | boolean>;
                        }
                        catch (e2) {
                            // ignore
                        }
                    }
                }
                if (data !== null) {
                    let result: string | number | boolean | undefined = data['result'];
                    let msg: string = '';
                    if (typeof data['msg'] === 'string') {
                        msg = data['msg'] as string;
                    }
                    if (result === 1 || result === 'ok' || result === '1') {
                        return { success: true, message: msg || '注销成功' };
                    }
                    return { success: true, message: msg || '注销完成' };
                }
                return { success: true, message: '注销请求已发送' };
            }
            finally {
                req.destroy();
            }
        }
        catch (e) {
            hilog.error(DOMAIN, TAG, '注销异常: %{public}s', JSON.stringify(e as Error));
            return { success: false, message: '注销失败: ' + JSON.stringify(e as Error) };
        }
        finally {
            if (bound) {
                await LoginService.unbindFromWifi();
            }
        }
    }
}
