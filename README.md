# Timed Checklist

一张每日清单，同一件事可以选三种提醒方式。比如「明早七点半叫我起床」。

| 方式 | 到点会发生什么 | 接入条件 |
|---|---|---|
| 消息 | AI 发来一条提醒 | 消息服务 |
| 来电 | AI 发起应用内语音通话，接听后再开始对话 | 通话服务，iPhone 系统来电界面使用 CallKit |
| 系统闹钟 | iPhone 按已确认的时间响铃，点停止即可 | iOS 26+、AlarmKit 授权和手机排程确认 |

来电走网络语音，无需拨打手机号。系统闹钟在应用内管理，苹果「时钟」列表里看不到。
手机到点还没确认排程时，参考实现会发文字提醒。

**[原版在线试玩](https://chai-and-non.pages.dev/#everyday)** · [新版小票源码](examples/receipt-checklist.html) · [给 AI 的完整单文件](llms-full.txt)

下载新版 HTML 后用浏览器打开，在未来事项下选择方式，点「模拟到点」。演示只在本页生效，不会真实拨号或设置手机闹钟。
接入自己的应用时，先读 [第 9 节](SPEC.md#9-来电与-iphone-闹钟可选扩展)，再接入 [SQLite 调度示例](examples/delivery.mjs)。在 Node 24 下运行 `node --test examples/delivery.test.mjs` 可离线验证。原生客户端、推送和语音服务需要自行接入。

## 里面有什么

- **[SPEC.md](SPEC.md)** —— 完整设计:数据模型、时间格式、REST 接口、闹钟/唤醒管线(含"原子认领 + 失败重试"模式和时序图)、以及每日自动清除规则。**面向自带前端的接入方**。
- **[examples/receipt-checklist.html](examples/receipt-checklist.html)** —— 一个自包含的参考 UI(纸质小票风格的底部抽屉)。浏览器直接打开:自带 mock 数据渲染、可在两档高度间拖拽、每处真实 API 调用位置都标了注释。用 `--rc-*` CSS 变量换肤;在 CONFIG 块里填两个名字即可。

## 三种清单项形态

| 形态 | 行为 |
|---|---|
| **固定日常** | 每天都在;零点自动取消勾选(整条保留)。 |
| **一次性** | 只当天的任务;零点清除。 |
| **定时提醒(闹钟)** | 按所选方式触发。已完成 → 次日零点清除;未完成 → 保留、浮到顶部并带一个 `!`。 |

## 设定时间(不用算时间戳)

创建时三选一:

```jsonc
{ "body": "叫我起床", "at": "07:00" }   // 今天 HH:MM,过了则算明天
{ "body": "起来动动", "in": 30 }        // N 分钟后
{ "body": "…",       "trigger_at": 1783696800000 }  // 绝对毫秒时间戳
```

接口、tick、以及为什么要把唤醒放在 CPU 受限的 cron 之外跑,详见 **[SPEC.md](SPEC.md)**。

## 改成你们的名字

参考 UI(`examples/receipt-checklist.html`)开头的 **CONFIG 块**里,改这三行就行:

```js
const NAMES = {
  user:      "YOU",       // ← 你的名字
  assistant: "PARTNER",   // ← char 的名字
};
const APP_NAME = "YOUR-APP";   // ← app 名(小票抬头)
```

改完保存,小票上的"柜员 XX · XX"、每项右边的署名、底部那句"今天也辛苦了,XX"就全跟着变。
(真接进自己 app 时,名字就从你自己存用户信息的地方取,不用写死在这里。)

## 参考与致谢

开发 NEST 时查阅了以下项目和文档。这里按它们帮助解答的问题列出，示例代码独立编写，各项目保留各自许可。

- [Callhome · Cheiineeey](https://github.com/Cheiineeey/callhome) 提供了 AI 伴侣主动来电、未接与留言的交互参考。本示例没有实现留言。
- [AgentRing · mutonby](https://github.com/mutonby/agentring/blob/main/docs/ios.md) 展示了 iPhone 锁屏来电如何结合 CallKit 与 PushKit。具体接入见 [Apple 的 VoIP 推送文档](https://developer.apple.com/documentation/pushkit/responding-to-voip-notifications-from-pushkit)。
- [Apple AlarmKit 排程示例](https://developer.apple.com/documentation/alarmkit/scheduling-an-alarm-with-alarmkit) 是系统闹钟的技术依据。另查阅了 [persona · nwverse 的手机工具文档](https://github.com/nwverse/persona/blob/main/docs/apple/phone-tools.md)，核对第三方闹钟为什么要在应用里单独显示和管理。

## 许可

**非商用 · 署名 · 禁止再开源分发**（见 [LICENSE](LICENSE)）

可以看、可以学、可以改着自己用——但不许拿去商用，不许以开源许可证再发布出去，用了请标明出处和作者 nonchaiovo。
