@Entry
@Component
struct WidgetCard {
  status: string = '未连接';
  statusColor: string = '#999999';
  onlineTime: string = '--';
  lastLogin: string = '';
  keepAlive: string = '';

  build() {
    Stack() {
      Column() {
        // 标题栏
        Row() {
          Text('校园网')
            .fontSize(14)
            .fontWeight(FontWeight.Bold)
            .fontColor('#333333')
          Blank()
          Text(this.keepAlive)
            .fontSize(10)
            .fontColor('#999999')
        }
        .width('100%')
        .padding({ left: 12, right: 12, top: 10 })

        // 状态
        Text(this.status)
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.statusColor)
          .margin({ top: 8 })

        // 在线时长
        if (this.onlineTime !== '--') {
          Text('在线 ' + this.onlineTime)
            .fontSize(12)
            .fontColor('#888888')
            .margin({ top: 4 })
        }

        // 上次登录
        if (this.lastLogin !== '') {
          Text(this.lastLogin.substring(11))
            .fontSize(10)
            .fontColor('#cccccc')
            .margin({ top: 2 })
            .maxLines(1)
        }
      }
      .width('100%')
      .height('100%')
      .borderRadius(12)
      .backgroundColor('#ffffff')
      .shadow({
        radius: 8,
        color: '#10000000',
        offsetX: 0,
        offsetY: 2
      })
    }
    .width('100%')
    .height('100%')
    .onClick((): void => {
      postCardAction(this, {
        action: 'router',
        abilityName: 'EntryAbility',
        params: { targetPage: 'main' }
      });
    })
  }
}
