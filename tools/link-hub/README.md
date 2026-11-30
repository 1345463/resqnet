# ResQNet 本机中继（link-hub）

没有 LoRa 硬件时，用它把**现场端 PWA/APK**、**网页管理端**、**电脑端**连到同一个 WebSocket 上互通：

```
现场端 ── ws://电脑IP:8088/field ──┐
                                   ├── link-hub ── ws://电脑IP:8088/console ── 管理端 / 电脑端
现场端 ── ws://电脑IP:8088/field ──┘
```

## 启动

```bash
node tools/link-hub/server.mjs          # 默认 0.0.0.0:8088
PORT=8090 node tools/link-hub/server.mjs
```

- 现场端：展开「控制台中继（WebSocket）」，地址填 `ws://电脑IP:8088/field`，点“连接中继”
- 管理端：设置 → 网关 WebSocket 地址填 `ws://电脑IP:8088/console`
- 电脑端：同上，它跑的是同一套管理端界面

## 互通内容

| 方向 | 内容 |
|---|---|
| 现场端 → 管理端 | 位置、SOS（生成事件）、文字消息 |
| 管理端 → 现场端 | 指令下发（全部节点或指定节点） |
| 现场端 ↔ 现场端 | 位置与文字互见（经中继转发） |

连接成功时管理端顶栏显示“链路在线”，现场端显示“控制台在线”。

## WebRTC 自定义口令

两台现场端连同一中继，在「WebRTC 口令」里输入相同的自定义口令（如 `TEAM-7`）：

1. 一端点「发起直连」：生成 SDP 并经中继发送 `rtc-offer`
2. 另一端点「加入直连」：发送 `rtc-hello`，发起方自动回 offer，加入方自动回 `rtc-answer`
3. 协商完成后数据走 WebRTC 点对点，不再经过中继

口令只是房间号，不是 SDP；SDP 仍由浏览器生成，中继只负责转发。房间口令为明文，仅用于现场演示。

```json
{"type":"rtc-hello","room":"TEAM-7"}
{"type":"rtc-offer","room":"TEAM-7","code":"<base64 SDP>"}
{"type":"rtc-answer","room":"TEAM-7","code":"<base64 SDP>"}
```

## 限制

- 公网 HTTPS 页面（`https://...qoder.zone`）连局域网 `ws://` 会被浏览器按混合内容拦截。请用：
  - 本地 HTTP 页面（`npm run dev -- --host`），或
  - 现场端 APK（已允许混合内容），或
  - 有 TLS 的 `wss://` 中继
- 中继只做转发与最近位置缓存，不做持久化；管理端自身会存 localStorage。
- 与 LoRa 网关不冲突：现场端也可以继续用 BLE 网关，中继只是无硬件时的替代链路。

## 协议

现场端上行：

```json
{"type":"hello","role":"field","name":"队员-01"}
{"type":"position","nodeId":"field-队员-01","name":"队员-01","lat":30.66,"lon":104.06,"battery":0.8,"ts":1732580000000}
{"type":"text","nodeId":"field-队员-01","name":"队员-01","text":"已到达东岸","ts":1732580000000}
{"type":"sos","nodeId":"field-队员-01","name":"队员-01","lat":30.66,"lon":104.06,"note":"一键求救","level":3,"ts":1732580000000}
{"type":"ack","messageId":"c1"}
```

管理端下行（与网关协议一致）：

```json
{"type":"command","id":"c1","to":"*","text":"请报告位置","ts":1732580000000}
```
