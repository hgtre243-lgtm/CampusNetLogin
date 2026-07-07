if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface WidgetCard_Params {
    status?: string;
    statusColor?: string;
    onlineTime?: string;
    lastLogin?: string;
    keepAlive?: string;
}
class WidgetCard extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.status = '未连接';
        this.statusColor = '#999999';
        this.onlineTime = '--';
        this.lastLogin = '';
        this.keepAlive = '';
        this.setInitiallyProvidedValue(params);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: WidgetCard_Params) {
        if (params.status !== undefined) {
            this.status = params.status;
        }
        if (params.statusColor !== undefined) {
            this.statusColor = params.statusColor;
        }
        if (params.onlineTime !== undefined) {
            this.onlineTime = params.onlineTime;
        }
        if (params.lastLogin !== undefined) {
            this.lastLogin = params.lastLogin;
        }
        if (params.keepAlive !== undefined) {
            this.keepAlive = params.keepAlive;
        }
    }
    updateStateVars(params: WidgetCard_Params) {
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
    }
    aboutToBeDeleted() {
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    private status: string;
    private statusColor: string;
    private onlineTime: string;
    private lastLogin: string;
    private keepAlive: string;
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Stack.create();
            Stack.width('100%');
            Stack.height('100%');
            Stack.onClick((): void => {
                postCardAction(this, {
                    action: 'router',
                    abilityName: 'EntryAbility',
                    params: { targetPage: 'main' }
                });
            });
        }, Stack);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.borderRadius(12);
            Column.backgroundColor('#ffffff');
            Column.shadow({
                radius: 8,
                color: '#10000000',
                offsetX: 0,
                offsetY: 2
            });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 标题栏
            Row.create();
            // 标题栏
            Row.width('100%');
            // 标题栏
            Row.padding({ left: 12, right: 12, top: 10 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('校园网');
            Text.fontSize(14);
            Text.fontWeight(FontWeight.Bold);
            Text.fontColor('#333333');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Blank.create();
        }, Blank);
        Blank.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.keepAlive);
            Text.fontSize(10);
            Text.fontColor('#999999');
        }, Text);
        Text.pop();
        // 标题栏
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 状态
            Text.create(this.status);
            // 状态
            Text.fontSize(20);
            // 状态
            Text.fontWeight(FontWeight.Bold);
            // 状态
            Text.fontColor(this.statusColor);
            // 状态
            Text.margin({ top: 8 });
        }, Text);
        // 状态
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // 在线时长
            if (this.onlineTime !== '--') {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create('在线 ' + this.onlineTime);
                        Text.fontSize(12);
                        Text.fontColor('#888888');
                        Text.margin({ top: 4 });
                    }, Text);
                    Text.pop();
                });
            }
            // 上次登录
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // 上次登录
            if (this.lastLogin !== '') {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.lastLogin.substring(11));
                        Text.fontSize(10);
                        Text.fontColor('#cccccc');
                        Text.margin({ top: 2 });
                        Text.maxLines(1);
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
        Column.pop();
        Stack.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
    static getEntryName(): string {
        return "WidgetCard";
    }
}
ViewStackProcessor.StartGetAccessRecordingFor(ViewStackProcessor.AllocateNewElmetIdForNextComponent());
loadEtsCard(new WidgetCard(undefined, {}), "com.campus.netlogin/entry/ets/widget/pages/WidgetCard");
ViewStackProcessor.StopGetAccessRecording();
