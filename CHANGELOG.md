# Changelog

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/) 与 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [1.1.1] - 2026-11-30

### Added
- 现场端 WebRTC 支持自定义房间口令：两端连同一中继、输入相同口令即可自动交换 SDP 并直连，无需复制长码

### Changed
- Android APK 与 Windows 免安装包同步到 v1.1.1

## [1.1.0] - 2026-11-30

### Added
- `tools/link-hub/`：无依赖本机 WebSocket 中继，现场端、管理端、电脑端无 LoRa 硬件也能互通
- 现场端「控制台中继（WebSocket）」：上报位置/SOS/文字，接收管理端指令与回执
- 管理端顶栏「定位我」：浏览器定位授权后把本机加入台账并在地图居中，失败有明确提示
- Android 允许混合内容，APK 可连接局域网 `ws://` 中继

### Changed
- 现场端状态栏显示「控制台在线」；中继连接后可和管理端双向收发

## [1.0.0] - 2026-11-29

首个完整可演示版本：协议仿真、管理端、现场端、Android APK、电脑端与 LoRa 网关全部打通。

### Added
- 演示台：手机直连面板，支持 Wi-Fi Direct / 蓝牙 / WebRTC 建链、互发消息与紫色链路可视化
- 演示台：救援队派出/召回与地图移动；北斗短报文求援与回执；离线队列与链路恢复补发
- 现场端 PWA（`field/`）：定位回传、SOS、文字、BLE 网关、演示模式、可安装
- Android APK：原生 BLE、系统定位、Wi-Fi Direct、BLE 主机、WebRTC 口令直连
- 管理端（`console/`）：高德底图 + GCJ-02 纠偏、节点台账、事件处置、消息下发、WebSocket 网关、本地持久化
- 电脑端（`desktop/`）：Electron 壳、本地加载管理台、Web Serial 串口权限、免安装 exe 打包
- 网关固件（`firmware/gateway/`）：ESP32-S3 + SX1262，LoRa ↔ WebSocket ↔ BLE NUS，多跳转发
- USB LoRa 桥固件（`firmware/usb-bridge/`）：LoRa ↔ 串口 JSON
- 网关模拟器（`tools/gw-sim/`）：无硬件联调
- 应急模式：登记呼号、报备编号、机构、频段、功率（条例第 37 条）
- 文档：使用说明、电脑端说明、无线电链路方案、作品帖初稿、路线图
- GitHub：README 重制、截图、MIT 许可证、v1.0.0 发布产物（APK / exe / zip）

### Changed
- 演示台 `?auto=1` 自动演示；管理端 `?demo=1` 加载示例台账
- 直连演示手机改为静止节点，三种链路范围与距离实时提示

### Fixed
- SOS 重发包重复计数、ACK 跳数不足、导航栏在窄屏重叠
- 网关 BLE 通知缺换行导致现场端无法解析

## [0.1.0] - 2026-11-25

### Added
- 协议仿真内核：邻居发现、链路度量（SNR/距离/地形遮挡）、广播去重、TTL、优先级队列
- 主中继选举：SNR、电量、负载、高度综合评分 + 滞后防抖
- SOS：最高优先级多跳扩散、指挥车 ACK 回执、无回执自动重发（最多 3 次）
- 文字消息：多跳广播送达、跳数与时延统计
- 语音消息：按 0.4 s 分片、乱序重组、全部到达后生成可播放条目
- 态势地图：城区 / 山地 / 震后三种场景，节点移动、电量、链路质量、数据包动画
- 指挥台 UI：节点面板、主中继展示、传输日志、指标卡、手机端适配
- `?auto=1` 自动演示：最远节点发起 SOS + 文字
- Qoder Sites 公网部署（公开访问）

### Docs
- 可行性论证与总体架构
- 协议规范 v0.1
- 迭代计划
- 比赛提交 checklist

### Known Limitations
- Web 端为协议仿真，不含真实射频
- 语音为"语音消息"，非实时通话
- iOS 后台 BLE 广播受限；Web 不支持 BLE 外设广播
- 470–510 MHz 组网存在合规限制，硬件演示仅使用认证模块小功率