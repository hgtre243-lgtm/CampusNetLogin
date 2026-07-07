import WorkSchedulerExtensionAbility from "@ohos:WorkSchedulerExtensionAbility";
import type workScheduler from "@ohos:resourceschedule.workScheduler";
import { LoginService } from "@normalized:N&&&entry/src/main/ets/service/LoginService&";
import type { LoginResult } from "@normalized:N&&&entry/src/main/ets/service/LoginService&";
import hilog from "@ohos:hilog";
import preferences from "@ohos:data.preferences";
import notificationManager from "@ohos:notificationManager";
const TAG: string = 'CampusWorkExt';
const DOMAIN: number = 0x0001;
const PREF_NAME: string = 'campus_net_prefs';
export default class CampusWorkExtension extends WorkSchedulerExtensionAbility {
    async onWorkStart(work: workScheduler.WorkInfo): Promise<void> {
        hilog.info(DOMAIN, TAG, '后台保活任务开始执行');
        try {
            // 1. 获取凭据：优先从 work 参数，fallback 到偏好存储
            let username: string = '';
            let password: string = '';
            if (work.parameters) {
                username = String(work.parameters['username'] || '');
                password = String(work.parameters['password'] || '');
            }
            // 如果参数中没有凭据，从偏好存储读取
            if (!username || !password) {
                try {
                    let pref = await preferences.getPreferences(this.context, PREF_NAME);
                    let u = await pref.get('username', '');
                    let p = await pref.get('password', '');
                    username = u as string;
                    password = p as string;
                    hilog.info(DOMAIN, TAG, '从偏好存储读取凭据: hasUser=%{public}s', String(username !== ''));
                }
                catch (e) {
                    hilog.warn(DOMAIN, TAG, '读取偏好存储失败: %{public}s', String(e as Error));
                }
            }
            if (!username || !password) {
                hilog.warn(DOMAIN, TAG, '后台任务: 缺少账号密码，跳过');
                return;
            }
            // 2. 检查WiFi是否已连接
            let sig = await LoginService.getWifiSignal();
            if (sig.ssid === '') {
                hilog.info(DOMAIN, TAG, '后台任务: WiFi未连接，跳过本次认证');
                return;
            }
            // 3. 检查白名单（从偏好存储读取，Extension有独立context）
            let ssidAllowed: boolean = true;
            try {
                let pref = await preferences.getPreferences(this.context, PREF_NAME);
                let raw = await pref.get('ssidWhitelist', '[]');
                let whitelist: string[] = JSON.parse(raw as string) as string[];
                if (whitelist.length > 0 && whitelist.indexOf(sig.ssid) === -1) {
                    ssidAllowed = false;
                }
            }
            catch (e) {
                // 读取失败，默认允许
            }
            if (!ssidAllowed) {
                hilog.info(DOMAIN, TAG, '后台任务: SSID[%{public}s]不在白名单，跳过', sig.ssid);
                return;
            }
            // 4. 执行登录
            hilog.info(DOMAIN, TAG, '后台任务: WiFi已连接(SSID=%{public}s)，开始认证...', sig.ssid);
            let result: LoginResult = await LoginService.doLogin(username, password);
            hilog.info(DOMAIN, TAG, '后台登录结果: success=%{public}s msg=%{public}s', String(result.success), result.message);
            // 5. 通知用户
            if (result.success) {
                try {
                    notificationManager.publish({
                        id: 2001,
                        content: {
                            notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT,
                            normal: {
                                title: '校园网后台自动登录成功',
                                text: result.message,
                                additionalText: 'CUST 校园网自动登录'
                            }
                        }
                    } as notificationManager.NotificationRequest);
                }
                catch (ne) {
                    // notification may fail in background, ignore
                }
            }
        }
        catch (e) {
            hilog.error(DOMAIN, TAG, '后台任务异常: %{public}s', String(e as Error));
        }
    }
    onWorkStop(work: workScheduler.WorkInfo): void {
        hilog.info(DOMAIN, TAG, '后台保活任务停止');
    }
}
