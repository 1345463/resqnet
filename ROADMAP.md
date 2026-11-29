# 路线图（Roadmap）

> 版本遵循语义化版本；每次发布更新 `CHANGELOG.md` 并打 tag。

## 版本总览

| 版本 | 主题 | 状态 |
|---|---|---|
| v0.1.0 | 协议仿真台（Web 指挥台） | 已发布 |
| v0.2.0 | 手机直连（BLE / Wi-Fi Direct / WebRTC） | 已发布 |
| v0.3.0 | LoRa 网关固件 + 网关模拟器 + 管理端接入 | 已发布 |
| v0.4.0 | 北斗短报文求援与回执 | 已发布（仿真） |
| v0.5.0 | 救援队调度、手机直连演示、跨端联通 | 已发布 |
| **v1.0.0** | **比赛完整版：六端打通 + 文档 + 发布产物** | **已发布（2026-11-29）** |
| v1.1.0 | 真机验证：LoRa 烧录、Android 直连实测、硬件视频 | 进行中 |
| v1.2.0 | iOS 构建与签名 | 计划 |
| v2.0.0 | 安全加固：Ed25519 身份、群组密钥、防重放 | 计划 |

---

## v1.0.0（当前）

已交付：

- [x] 演示台：三场景、SOS 多跳/回执、主中继选举、语音分片、离线队列、北斗、救援队、手机直连
- [x] 管理端：高德底图、台账、事件、消息、WebSocket 网关、USB 串口、JSON 导入导出、应急模式
- [x] 现场端 PWA：定位、SOS、文字、BLE 网关、演示模式
- [x] Android APK：原生 BLE、定位、Wi-Fi Direct、BLE 主机、WebRTC
- [x] 电脑端 exe：Electron 免安装、Web Serial、USB LoRa 桥
- [x] 网关固件：ESP32-S3 + SX1262，LoRa ↔ WebSocket ↔ BLE
- [x] 网关模拟器：无硬件联调
- [x] 文档：架构、协议、无线电、使用说明、电脑端、作品帖
- [x] Qoder Sites 公网部署（演示台 / 管理端 / 现场端）

## v1.1.0 真机验证

- [ ] LoRa 网关实机烧录与双机通信
- [ ] Android APK 在真机验证 BLE / Wi-Fi Direct / WebRTC
- [ ] 记录城区 / 郊区距离、RSSI、丢包并校准链路模型
- [ ] 录制硬件验证视频
- [ ] 补充实拍截图与测试记录

## v1.2.0 iOS

- [ ] Capacitor iOS 工程与签名
- [ ] WebRTC 直连 + 定位权限
- [ ] TestFlight 内测

## v2.0.0 安全

- [ ] Ed25519 设备身份
- [ ] 群组密钥与频道隔离
- [ ] 防重放与消息完整性
- [ ] 密钥轮换与丢失设备撤销

## 发布流程

1. 更新 `CHANGELOG.md`
2. `npm run build` 并通过演示台 / 管理端 / 现场端冒烟测试
3. 提交 `main`，打 tag `vX.Y.Z`
4. 上传 exe / APK 到 GitHub Release
5. 重新部署 Qoder Sites
