<div align="center">
  <img src="docs/assets/banner.svg" alt="应急通 ResQNet" width="100%" />
  <h3>断网、断电、没有基站，也能把求救信息送出去。</h3>
  <p>去中心化应急救援信息互通平台 · 每个终端都是中继</p>

  <a href="https://resqnet-t2bci1hjbry.qoder.zone"><img alt="在线演示" src="https://img.shields.io/badge/在线演示-立即体验-0891b2?style=for-the-badge" /></a>
  <a href="https://resqnet-console-t2bci1hjbry.qoder.zone"><img alt="管理端" src="https://img.shields.io/badge/管理端-指挥台-0f766e?style=for-the-badge" /></a>
  <a href="https://resqnet-field-t2bci1hjbry.qoder.zone"><img alt="现场端" src="https://img.shields.io/badge/现场端-手机_PWA-b45309?style=for-the-badge" /></a>
  <a href="https://resqnet-field-t2bci1hjbry.qoder.zone/download/ResQNet-field.apk"><img alt="APK" src="https://img.shields.io/badge/Android-APK-166534?style=for-the-badge" /></a>

  <br /><br />

  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white" />
  <img alt="ESP32" src="https://img.shields.io/badge/ESP32--S3-SX1262-E7352C" />
  <img alt="Android" src="https://img.shields.io/badge/Android-原生直连-3DDC84?logo=android&logoColor=white" />
  <img alt="License" src="https://img.shields.io/badge/License-MIT-blue" />
</div>

---

## 快速导航

**在线体验**：[演示台](https://resqnet-t2bci1hjbry.qoder.zone) · [管理端](https://resqnet-console-t2bci1hjbry.qoder.zone) · [现场端 PWA](https://resqnet-field-t2bci1hjbry.qoder.zone) · [Android APK](https://resqnet-field-t2bci1hjbry.qoder.zone/download/ResQNet-field.apk)

**文档**：[使用说明](docs/06-使用说明.md) · [架构设计](docs/00-可行性论证与总体架构.md) · [协议规范](docs/01-协议规范-v0.1.md) · [无线电方案](docs/03-无线电链路方案.md) · [AI 使用情况](docs/09-AI使用情况说明.md) · [作品帖终稿](docs/08-天池作品帖-终稿.md) · [全部文档](docs/README.md)

**发布**：[GitHub Release v1.0.0](https://github.com/1345463/resqnet/releases/tag/v1.0.0) · [Windows 免安装包](https://github.com/1345463/resqnet/releases/download/v1.0.0/ResQNet-win64.zip) · [电脑端 exe](release/ResQNet/ResQNet.exe)

---

## 在线入口

| 端 | 地址 | 说明 |
|---|---|---|
| 演示台 | [resqnet-t2bci1hjbry.qoder.zone](https://resqnet-t2bci1hjbry.qoder.zone) | 浏览器里的协议仿真：SOS 多跳、中继选举、语音分片、地图态势 |
| 管理端 | [resqnet-console-t2bci1hjbry.qoder.zone](https://resqnet-console-t2bci1hjbry.qoder.zone) | 真实台账 / 事件处置 / 消息下发 / 网关接入（加 `?demo=1` 看示例） |
| 现场端 PWA | [resqnet-field-t2bci1hjbry.qoder.zone](https://resqnet-field-t2bci1hjbry.qoder.zone) | 手机浏览器直接用：定位、SOS、文字、连 BLE 网关 |
| Android APK | [下载 ResQNet-field.apk](https://resqnet-field-t2bci1hjbry.qoder.zone/download/ResQNet-field.apk) | 原生 BLE + 定位 + Wi-Fi Direct / BLE / WebRTC 手机直连 |
| 电脑端 | [release/ResQNet/ResQNet.exe](release/ResQNet/ResQNet.exe) | 免安装，本地指挥台，支持 USB LoRa 串口 |
| 源码 | [github.com/1345463/resqnet](https://github.com/1345463/resqnet) | 全部代码、固件、文档与发布产物 |

> 演示台链接加 `?auto=1` 会自动从最远节点发起一次 SOS；管理端加 `?demo=1` 载入示例台账。

## 界面预览

<table>
  <tr>
    <td width="50%"><img src="docs/assets/demo.png" alt="演示台" /><br /><sub><b>演示台</b>：多跳态势、主中继、手机直连与传输日志</sub></td>
    <td width="50%"><img src="docs/assets/console.png" alt="管理端" /><br /><sub><b>管理端</b>：高德底图、节点台账、事件与消息</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/field.png" alt="现场端" /><br /><sub><b>现场端</b>：定位、SOS、文字、BLE 网关</sub></td>
    <td width="50%"><img src="docs/assets/desktop.png" alt="电脑端" /><br /><sub><b>电脑端</b>：Electron 免安装 exe，USB 串口接 LoRa</sub></td>
  </tr>
</table>

## 它解决什么问题

地震、山洪、火灾之后，基站和光纤最先失效。救援队手里有手机、对讲机、无人机，却缺少一张**能共享位置、文字、语音和 SOS 的无中心网络**。

ResQNet 的做法：

- **没有中心服务器**：每个手机 / 电脑 / 网关既是终端也是中继，消息逐跳转发
- **自动选下一跳**：链路质量、距离、地形、电量、负载、高度综合评分，带滞后防抖
- **SOS 优先且可靠**：最高优先级、多跳扩散、指挥车回执、无回执自动重发
- **多传输可插拔**：BLE、Wi-Fi、LoRa、北斗短报文、WebRTC、仿真，上层只认统一信封
- **断网也能用**：离线队列 + 链路恢复补发；地图与台账本地存储

## 功能总览

### 协议与组网（演示台真实计算）

| 能力 | 说明 | 状态 |
|---|---|---|
| 邻居发现与链路度量 | SNR、距离、地形遮挡、多径代价 | 已实现 |
| 主中继选举 | 链路 / 代价 / 高度 / 电量 / 负载加权评分 + 滞后 | 已实现 |
| 多跳转发与广播抑制 | TTL、消息 ID 去重、按需转发 | 已实现 |
| SOS 可靠送达 | 最高优先级、指挥车 ACK、超时重发（3 次） | 已实现 |
| 文字消息 | 公共频道 / 队伍加密频道（E2EE 标记） | 已实现 |
| 语音消息 | 按链路带宽分片、乱序重组、到达后播放 | 已实现 |
| 位置回传 | 开关控制、省电模式、轨迹与地图态势 | 已实现 |
| 离线队列 | 无外链时入队，链路恢复自动补发 | 已实现 |
| 北斗短报文 | 不依赖 Mesh 的卫星求救与回执 | 已实现（仿真） |
| 应急模式 | 条例第 37 条临时设台登记与横幅提醒 | 已实现 |

### 终端与场景

| 端 | 能力 | 状态 |
|---|---|---|
| 演示台 | 城区 / 山地 / 震后三场景、节点故障、断链绕行、数据包动画 | 已实现 |
| 管理端 | 台账、事件响应/关闭、消息下发、WebSocket 网关、USB 串口、JSON 导入导出 | 已实现 |
| 现场端 PWA | 定位回传、SOS、文字、BLE 网关、演示模式、可安装 | 已实现 |
| Android APK | 原生 BLE、系统定位、Wi-Fi Direct、BLE 主机、WebRTC 口令直连 | 已实现 |
| 电脑端 exe | Electron 免安装、本地静态服务、Web Serial、USB LoRa 桥 | 已实现 |
| 救援队 | 按距离排序、派出/召回、地图移动与抵达 | 已实现 |
| 手机直连 | Wi-Fi Direct（约 300 m）/ 蓝牙（约 100 m）/ WebRTC（同网络） | 已实现 |
| 四端互通 | 现场端 / 管理端 / 电脑端经 link-hub 中继互转位置、SOS、文字与指令 | 已实现 |
| iOS | Capacitor 工程可复用，签名与上架待做 | 规划中 |

### 硬件与无线电

| 能力 | 说明 | 状态 |
|---|---|---|
| LoRa 网关固件 | ESP32-S3 + SX1262：LoRa ↔ WebSocket ↔ BLE NUS，多跳转发 | 已实现（待实机烧录验证） |
| USB LoRa 桥 | ESP32 + SX1262 → 串口 JSON，供电脑端直连 | 已实现（待实机烧录验证） |
| 网关模拟器 | 无硬件联调，4 秒推送位置、6 秒 SOS | 已实现 |
| 433 MHz 微功率 | 10 mW e.r.p，免执照，视距 1–3 km | 方案完成 |
| 业余频段 | B 类 30 MHz 以上 ≤25 W，430–440 MHz，需执照 | 方案完成 |
| Wi-Fi HaLow | USB-C CDC-NCM，视距可达约 1 km | 方案完成 |
| APRS | 430 MHz、5–15 km，需呼号与执照 | 方案完成 |
| LoRa 实时语音 | 带宽不足，仅支持语音消息分片 | 不做实时通话 |

## 架构

```mermaid
flowchart TB
  A["应用层<br/>Web / Android / Desktop / Embedded"] --> B["会话同步层<br/>频道 · 队列 · 回执 · 位置 · 离线缓存"]
  B --> C["安全层<br/>Ed25519 身份 · 群组密钥 · 防重放"]
  C --> D["组网层<br/>邻居表 · 链路度量 · 中继选举 · 路由 · 分片"]
  D --> E["传输抽象层<br/>BLE | Wi-Fi | LoRa | 北斗 | WebRTC | 仿真"]
  E --> F["物理层<br/>手机 · 外接模块 · 车载 · 无人机 · 卫星"]
```

核心原则：**协议先行、传输可插拔**。上层只认 `Envelope`，换射频只加一个 adapter。

## 五分钟上手

**只想看效果**

1. 打开 [演示台](https://resqnet-t2bci1hjbry.qoder.zone)，选一个「居民」节点，点 **SOS 求救**
2. 看红色数据包多跳到达指挥车，日志出现回执；断开某个中继看网络绕行
3. 在「手机直连」里选两台直连手机，建立 Wi-Fi Direct / 蓝牙 / WebRTC 链路并互发消息
4. 打开 [管理端](https://resqnet-console-t2bci1hjbry.qoder.zone/?demo=1) 看台账、事件和地图
5. 手机打开 [现场端](https://resqnet-field-t2bci1hjbry.qoder.zone) 或安装 APK

**本地运行**

```bash
# 演示台
cd app && npm install && npm run dev        # http://localhost:5199

# 管理端
cd console && npm install && npm run dev    # http://localhost:5173

# 现场端
cd field && npm install && npm run dev

# 网关模拟器（无硬件联调）
node tools/gw-sim/server.mjs                # ws://127.0.0.1:8081/

# 四端互通（现场端 / 管理端 / 电脑端，无 LoRa 硬件）
node tools/link-hub/server.mjs              # 管理端填 ws://<电脑IP>:8088/console
                                            # 现场端填 ws://<电脑IP>:8088/field
```

> 本机若因代理证书或作用域包 404 失败：先 `NODE_OPTIONS=--use-system-ca node tools/npm-registry-proxy.js`，并把对应 `.npmrc` 指向 `http://127.0.0.1:4873/`。

**接真实硬件**

1. 烧录 `firmware/gateway`（ESP32-S3 + SX1262，433 MHz 小功率）
2. 电脑与网关同一网络，本地启动管理端
3. 设置 → 网关地址填 `ws://<网关IP>:81/`
4. 手机现场端连接 BLE 网关 `ResQNet-GW`，即可上报位置 / SOS / 文字
5. 或烧 `firmware/usb-bridge`，用电脑端 exe 走 USB 串口

## 目录

```
app/                  演示台（协议仿真 + 态势台）
field/                现场端（手机 PWA + Capacitor Android）
console/              管理端（台账 / 事件 / 消息 / 网关 / 串口）
desktop/              电脑端（Electron 壳 + 免安装 exe）
firmware/gateway/     ESP32 LoRa 网关（LoRa ↔ WebSocket ↔ BLE）
firmware/usb-bridge/  ESP32 USB LoRa 桥（LoRa ↔ 串口 JSON）
tools/gw-sim/         网关模拟器（无硬件联调）
tools/link-hub/       无硬件 WebSocket 中继（现场端/管理端/电脑端互通）
tools/                npm 镜像重写代理
docs/                 架构、协议、无线电、使用说明、作品帖
release/              可执行产物（exe / zip / APK，Git LFS）
```

## 文档

| 文档 | 内容 |
|---|---|
| [可行性论证与总体架构](docs/00-可行性论证与总体架构.md) | 传输选型、法规、问题清单、分层架构、硬件选型 |
| [协议规范 v0.1](docs/01-协议规范-v0.1.md) | 帧格式、消息类型、路由、安全、传输抽象接口 |
| [迭代计划](docs/02-迭代计划.md) | 版本路线、验收标准、发布流程 |
| [无线电链路方案](docs/03-无线电链路方案.md) | B 类权限、LoRa / APRS / HaLow / 北斗、应急临时授权 |
| [使用说明](docs/06-使用说明.md) | 演示台 / 管理端 / 现场端 / 手机直连 / 固件 / 模拟器 / 电脑端 |
| [无硬件四端互通](tools/link-hub/README.md) | link-hub 中继用法、协议与限制 |
| [电脑端说明](docs/07-电脑端.md) | Electron、USB 串口、免安装打包 |
| [AI 使用情况说明](docs/09-AI使用情况说明.md) | AI 参与范围、人工把关、验证方式与代码规模 |
| [作品帖初稿](docs/05-作品帖初稿.md) | 比赛帖五部分结构 |
| [文档索引](docs/README.md) | 全部文档与路线图入口 |

## 版本与迭代

当前版本 **v1.0.0**（2026-11-29）：协议仿真、管理端、现场端 PWA、Android APK、电脑端 exe、LoRa 网关固件与模拟器全部打通。

| 分支 | 用途 |
|---|---|
| `main` | 可演示的发布版本 |
| `develop` | 下一版本集成 |
| `feature/*` | 单功能开发 |

提交信息使用约定式 `feat:` / `fix:` / `docs:` / `refactor:` / `chore:`，变更见 [CHANGELOG](CHANGELOG.md)，路线见 [ROADMAP](ROADMAP.md)。

## 合规声明

本项目为原型与比赛演示。中国境内无线电发射须遵守《无线电管理条例》与微功率设备目录（工信部 2019 年第 52 号公告）：

- 433 MHz 微功率限值 10 mW（e.r.p），不得加功放
- 470–510 MHz 限定为民用计量等用途，**不得用于组网**
- 430–440 MHz 需业余电台执照，B 类 30 MHz 以上 ≤25 W
- 紧急情况可按条例第 37 条临时设台，但须及时报告、事后关闭
- 卫星通道（北斗短报文）需北斗卡与相应资质
- 当前固件未加密、未鉴权，正式使用前必须补齐安全机制

## 赛事

2026 Qoder 高校创造力大赛 · **Hack4Good 技术向善** 赛道参赛作品。使用 Qoder 完成开发、联调与 Qoder Sites 公网部署。
