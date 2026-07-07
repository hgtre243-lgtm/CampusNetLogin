import { WorkSchedulerExtensionAbility, workScheduler } from '@kit.BackgroundTasksKit';
import { LoginService, LoginResult } from '../service/LoginService';
import { hilog } from '@kit.PerformanceAnalysisKit';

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
      hilog.info(DOMAIN, TAG, '后台登录结果: success=%{public}s msg=%{public}s',
        String(result.success), result.message);
    } catch (e) {
      hilog.error(DOMAIN, TAG, '后台任务异常: %{public}s', JSON.stringify(e as Error));
    }
  }

  onWorkStop(work: workScheduler.WorkInfo): void {
    hilog.info(DOMAIN, TAG, '后台保活任务停止');
  }
}
