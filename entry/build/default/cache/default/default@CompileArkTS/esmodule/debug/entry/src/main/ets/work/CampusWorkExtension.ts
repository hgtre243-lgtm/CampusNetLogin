import WorkSchedulerExtensionAbility from "@ohos:WorkSchedulerExtensionAbility";
import type workScheduler from "@ohos:resourceschedule.workScheduler";
import { LoginService } from "@normalized:N&&&entry/src/main/ets/service/LoginService&";
import type { LoginResult } from "@normalized:N&&&entry/src/main/ets/service/LoginService&";
import hilog from "@ohos:hilog";
const TAG: string = 'CampusWorkExt';
const DOMAIN: number = 0x0001;
export default class CampusWorkExtension extends WorkSchedulerExtensionAbility {
    async onWorkStart(work: workScheduler.WorkInfo): Promise<void> {
        hilog.info(DOMAIN, TAG, '后台保活任务开始执行');
        try {
            let username: string = '';
            let password: string = '';
            if (work.parameters) {
                username = String(work.parameters['username'] || '');
                password = String(work.parameters['password'] || '');
            }
            if (!username || !password) {
                hilog.warn(DOMAIN, TAG, '后台任务: 缺少账号密码，跳过');
                return;
            }
            let result: LoginResult = await LoginService.doLogin(username, password);
            hilog.info(DOMAIN, TAG, '后台登录结果: success=%{public}s msg=%{public}s', String(result.success), result.message);
        }
        catch (e) {
            hilog.error(DOMAIN, TAG, '后台任务异常: %{public}s', JSON.stringify(e as Error));
        }
    }
    onWorkStop(work: workScheduler.WorkInfo): void {
        hilog.info(DOMAIN, TAG, '后台保活任务停止');
    }
}
