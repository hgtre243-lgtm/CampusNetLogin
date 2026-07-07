import formBindingData from "@ohos:app.form.formBindingData";
import FormExtensionAbility from "@ohos:app.form.FormExtensionAbility";
import formProvider from "@ohos:app.form.formProvider";
import hilog from "@ohos:hilog";
import preferences from "@ohos:data.preferences";
import type Want from "@ohos:app.ability.Want";
const TAG: string = 'CampusForm';
const DOMAIN: number = 0x0001;
export default class CampusFormAbility extends FormExtensionAbility {
    onAddForm(want: Want): formBindingData.FormBindingData {
        hilog.info(DOMAIN, TAG, '桌面卡片已添加');
        let data = this.getDefaultData();
        let fd = formBindingData.createFormBindingData(data);
        return fd;
    }
    onUpdateForm(formId: string): void {
        hilog.info(DOMAIN, TAG, '卡片更新: %{public}s', formId);
        this.updateFormData(formId);
    }
    onFormVisible(formId: string): void {
        hilog.info(DOMAIN, TAG, '卡片可见: %{public}s', formId);
        this.updateFormData(formId);
    }
    onCastToNormalForm(formId: string): void {
        hilog.info(DOMAIN, TAG, '卡片转普通: %{public}s', formId);
    }
    onRemoveForm(formId: string): void {
        hilog.info(DOMAIN, TAG, '桌面卡片已移除: %{public}s', formId);
    }
    async updateFormData(formId: string): Promise<void> {
        try {
            let data = await this.loadStatusData();
            let fd = formBindingData.createFormBindingData(data);
            formProvider.updateForm(formId, fd).catch((err: Error) => {
                hilog.warn(DOMAIN, TAG, '更新卡片失败: %{public}s', err.message);
            });
        }
        catch (e) {
            hilog.warn(DOMAIN, TAG, '读取状态数据失败');
        }
    }
    async loadStatusData(): Promise<Record<string, string | number>> {
        let status: string = '未连接';
        let statusColor: string = '#999999';
        let onlineTime: string = '--';
        let lastLogin: string = '';
        let keepAlive: string = '';
        try {
            let ctx = this.context;
            let pref = await preferences.getPreferences(ctx, 'campus_net_prefs');
            let lastLoginTime = await pref.get('lastLoginTime', '');
            let keepAliveOn = await pref.get('keepAliveOn', false);
            let onlineStart = await pref.get('onlineStartTime', 0);
            if (lastLoginTime) {
                lastLogin = String(lastLoginTime);
            }
            if (keepAliveOn) {
                status = '已连接';
                statusColor = '#2e7d32';
                keepAlive = '保活中';
            }
            else if (lastLogin) {
                status = '等待连接';
                statusColor = '#ff9800';
            }
            if (onlineStart && keepAliveOn) {
                let start = onlineStart as number;
                let elapsed = Math.floor((Date.now() - start) / 1000);
                let h = Math.floor(elapsed / 3600);
                let m = Math.floor((elapsed % 3600) / 60);
                if (h > 0) {
                    onlineTime = h + 'h ' + m + 'm';
                }
                else {
                    onlineTime = m + '分钟';
                }
            }
        }
        catch (e) {
            // ignore
        }
        return {
            'status': status,
            'statusColor': statusColor,
            'onlineTime': onlineTime,
            'lastLogin': lastLogin,
            'keepAlive': keepAlive
        };
    }
    getDefaultData(): Record<string, string | number> {
        return {
            'status': '未连接',
            'statusColor': '#999999',
            'onlineTime': '--',
            'lastLogin': '',
            'keepAlive': ''
        };
    }
}
