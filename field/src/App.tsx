import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { FieldMap } from './components/FieldMap';
import { useBle } from './core/ble';
import { PeerLink, type WifiPeer } from './core/peerLink';
import { useWebRTC } from './core/webrtc';
import type { FieldMessage, LinkState, Peer, SelfPosition } from './core/types';

const DEFAULT_POS: SelfPosition = { lat: 30.6598, lon: 104.0633, accuracy: 50, updatedAt: 0 };

let msgSeq = 1;
const nextId = () => `m${Date.now().toString(36)}${msgSeq++}`;
const makeMessage = (
  direction: FieldMessage['direction'],
  text: string,
  status: FieldMessage['status'] = 'received'
): FieldMessage => ({ id: nextId(), direction, text, ts: Date.now(), status });

export default function App() {
  const [self, setSelf] = useState<SelfPosition>(DEFAULT_POS);
  const [located, setLocated] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [peers, setPeers] = useState<Peer[]>([]);
  const [messages, setMessages] = useState<FieldMessage[]>([]);
  const [linkState, setLinkState] = useState<LinkState>('idle');
  const [linkDetail, setLinkDetail] = useState('');
  const [sim, setSim] = useState(false);
  const [tracking, setTracking] = useState(true);
  const [text, setText] = useState('');
  const [name, setName] = useState(() => localStorage.getItem('resqnet.field.name') ?? '队员-01');
  const [toast, setToast] = useState('');
  const [wifiState, setWifiState] = useState('idle');
  const [wifiDetail, setWifiDetail] = useState('');
  const [wifiPeers, setWifiPeers] = useState<WifiPeer[]>([]);
  const [rtcCode, setRtcCode] = useState('');
  const [directHint, setDirectHint] = useState('');
  const simTimerRef = useRef(0);
  const selfRef = useRef(self);
  selfRef.current = self;
  const nameRef = useRef(name);
  nameRef.current = name;

  const pushLog = useCallback((textValue: string) => {
    setMessages((prev) => [makeMessage('in', textValue), ...prev].slice(0, 60));
  }, []);

  const upsertPeer = useCallback((peer: Peer) => {
    setPeers((prev) => {
      const index = prev.findIndex((p) => p.id === peer.id);
      const next = [...prev];
      if (index >= 0) next[index] = { ...next[index], ...peer };
      else next.push(peer);
      return next;
    });
  }, []);

  const onState = useCallback((state: LinkState, detail?: string) => {
    setLinkState(state);
    setLinkDetail(detail ?? '');
    if (state === 'connected') pushLog('蓝牙网关已连接');
    if (state === 'error' && detail) pushLog(`连接失败：${detail}`);
  }, [pushLog]);

  const handleLine = useCallback((line: string) => {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }
    if (data.type === 'hello') {
      pushLog(`网关 ${String(data.gateway ?? '')} 在线`);
      return;
    }
    if (data.type === 'ack') {
      setMessages((prev) => prev.map((m) => (m.status === 'sent' ? { ...m, status: 'acked' } : m)));
      pushLog('指挥端已回执');
      return;
    }
    if (!data.v) return;
    const kind = String(data.k ?? '');
    const from = String(data.f ?? '');
    const peerName = String(data.n ?? from);
    const lat = Number(data.x ?? 0);
    const lon = Number(data.y ?? 0);
    if (kind === 'p') {
      upsertPeer({
        id: from,
        name: peerName,
        role: String(data.r ?? 'phone'),
        lat,
        lon,
        battery: Number(data.b ?? 100) / 100,
        lastSeen: Date.now(),
        sos: false,
      });
    } else if (kind === 't') {
      upsertPeer({ id: from, name: peerName, role: 'phone', lat, lon, battery: 0.8, lastSeen: Date.now() });
      setMessages((prev) => [makeMessage('in', `${peerName}：${String(data.m ?? '')}`), ...prev].slice(0, 60));
    } else if (kind === 's') {
      upsertPeer({ id: from, name: peerName, role: 'phone', lat, lon, battery: 0.5, lastSeen: Date.now(), sos: true });
      setMessages((prev) => [makeMessage('in', `SOS · ${peerName}：${String(data.m ?? '一键求救')}`), ...prev].slice(0, 60));
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [pushLog, upsertPeer]);

  const ble = useBle(handleLine, onState);
  const rtc = useWebRTC(handleLine, (state, detail) => {
    if (state === 'connected') pushLog('WebRTC 直连已建立');
    if (detail) pushLog(`WebRTC：${detail}`);
  });

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handles: PluginListenerHandle[] = [];
    let cancelled = false;
    void (async () => {
      const messageHandle = await PeerLink.addListener('message', (data) => handleLine(data.data));
      const statusHandle = await PeerLink.addListener('status', (data) => {
        setWifiState(data.state);
        setWifiDetail(data.detail ?? '');
      });
      const peersHandle = await PeerLink.addListener('peers', (data) => setWifiPeers(data.peers));
      if (cancelled) {
        void messageHandle.remove();
        void statusHandle.remove();
        void peersHandle.remove();
        return;
      }
      handles = [messageHandle, statusHandle, peersHandle];
    })();
    return () => {
      cancelled = true;
      handles.forEach((handle) => void handle.remove());
    };
  }, [handleLine]);

  const directActive = wifiState === 'connected' || wifiState === 'hosting' || wifiState === 'bleHosting' || rtc.state === 'connected';

  const makeFrame = (kind: string, extra: Record<string, unknown> = {}) => ({
    v: 1,
    k: kind,
    f: `self-${name}`,
    n: name,
    r: 'phone',
    x: self.lat,
    y: self.lon,
    b: 100,
    ts: Date.now(),
    ...extra,
  });

  const sendDirect = (kind: string, extra: Record<string, unknown> = {}): boolean => {
    const frame = makeFrame(kind, extra);
    if (wifiState === 'bleHosting') {
      void PeerLink.bleSend({ data: `${JSON.stringify(frame)}\n` });
      return true;
    }
    if (wifiState === 'connected' || wifiState === 'hosting') {
      void PeerLink.send({ data: `${JSON.stringify(frame)}\n` });
      return true;
    }
    if (rtc.state === 'connected') {
      return rtc.send(frame);
    }
    return false;
  };

  const directRef = useRef({ active: false, send: (_kind: string) => false as boolean });
  directRef.current = {
    active: directActive,
    send: (kind: string) => sendDirect(kind),
  };

  const hostWifi = async () => {
    try {
      await PeerLink.ensurePermissions();
      await PeerLink.wifiHost();
      pushLog('Wi-Fi Direct 主机已创建，等待另一台手机加入');
    } catch (error) {
      setDirectHint(error instanceof Error ? error.message : '创建直连失败');
    }
  };

  const discoverWifi = async () => {
    try {
      await PeerLink.ensurePermissions();
      const result = await PeerLink.wifiDiscover();
      setWifiPeers(result.peers);
      if (result.peers.length === 0) setDirectHint('没发现设备：确认另一台手机已点「创建直连」');
    } catch (error) {
      setDirectHint(error instanceof Error ? error.message : '搜索失败');
    }
  };

  const joinWifi = async (address: string) => {
    try {
      await PeerLink.wifiConnect({ address });
      pushLog('正在加入 Wi-Fi Direct 群组…');
    } catch (error) {
      setDirectHint(error instanceof Error ? error.message : '连接失败');
    }
  };

  const stopWifi = async () => {
    try {
      await PeerLink.stop();
    } catch {
      // 忽略
    }
    setWifiPeers([]);
  };

  const hostBle = async () => {
    try {
      await PeerLink.ensurePermissions();
      await PeerLink.bleHost();
      pushLog('BLE 手机主机已开启，等待另一台手机连接');
    } catch (error) {
      setDirectHint(error instanceof Error ? error.message : '开启 BLE 主机失败');
    }
  };

  const wifiLabel = wifiState === 'bleHosting'
    ? 'BLE 主机'
    : wifiState === 'hosting'
      ? 'Wi-Fi 主机'
      : wifiState === 'connected'
        ? 'Wi-Fi 已连接'
        : wifiState === 'idle'
          ? '未连接'
          : wifiState;

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      let watchId: string | undefined;
      let cancelled = false;
      void (async () => {
        try {
          await Geolocation.requestPermissions();
          watchId = await Geolocation.watchPosition({ enableHighAccuracy: true }, (position, error) => {
            if (cancelled) return;
            if (position) {
              setSelf({
                lat: position.coords.latitude,
                lon: position.coords.longitude,
                accuracy: position.coords.accuracy,
                updatedAt: Date.now(),
              });
              setLocated(true);
              setGeoError('');
            } else if (error) {
              setGeoError('定位失败，使用示例位置');
            }
          });
        } catch {
          setGeoError('定位权限未开启，使用示例位置');
        }
      })();
      return () => {
        cancelled = true;
        if (watchId) void Geolocation.clearWatch({ id: watchId });
      };
    }
    if (!navigator.geolocation) {
      setGeoError('设备不支持定位，使用示例位置');
      return;
    }
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        setSelf({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          accuracy: position.coords.accuracy,
          updatedAt: Date.now(),
        });
        setLocated(true);
        setGeoError('');
      },
      (error) => setGeoError(error.code === 1 ? '定位权限未开启，使用示例位置' : '定位失败，使用示例位置'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!tracking) return;
      const current = selfRef.current;
      if (linkState === 'connected') {
        void ble.send({ k: 'p', n: nameRef.current, x: current.lat, y: current.lon, b: 100 });
      } else if (directRef.current.active) {
        directRef.current.send('p');
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [ble, linkState, tracking]);

  const sendSOS = async () => {
    if (directActive) {
      if (!sendDirect('s', { m: '一键求救' })) {
        setToast('直连发送失败');
        return;
      }
      setMessages((prev) => [makeMessage('out', 'SOS 一键求救', 'sent'), ...prev].slice(0, 60));
      navigator.vibrate?.([300, 120, 300]);
      setToast('SOS 已通过手机直连发出');
      window.setTimeout(() => setToast(''), 2500);
      return;
    }
    if (linkState === 'connected') {
      const ok = await ble.send({ k: 's', n: name, x: self.lat, y: self.lon, m: '一键求救' });
      if (!ok) {
        setToast('发送失败，请检查网关');
        return;
      }
    } else if (sim) {
      window.setTimeout(() => {
        setMessages((prev) => prev.map((m) => (m.status === 'sent' ? { ...m, status: 'acked' } : m)));
        pushLog('指挥端已回执（演示）');
      }, 2000);
    } else {
      setToast('未连接网关，可先用演示模式');
      return;
    }
    setMessages((prev) => [makeMessage('out', 'SOS 一键求救', 'sent'), ...prev].slice(0, 60));
    navigator.vibrate?.([300, 120, 300]);
    setToast('SOS 已发出');
    window.setTimeout(() => setToast(''), 2500);
  };

  const sendText = async () => {
    const value = text.trim();
    if (!value) return;
    if (directActive) {
      if (!sendDirect('t', { m: value })) {
        setToast('直连发送失败');
        return;
      }
      setMessages((prev) => [makeMessage('out', value, 'sent'), ...prev].slice(0, 60));
      setText('');
      return;
    }
    if (linkState === 'connected') {
      const ok = await ble.send({ k: 't', n: name, m: value });
      if (!ok) {
        setToast('发送失败');
        return;
      }
    } else if (!sim) {
      setToast('未连接网关，可先用演示模式');
      return;
    }
    setMessages((prev) => [makeMessage('out', value, 'sent'), ...prev].slice(0, 60));
    setText('');
  };

  const startSim = () => {
    setSim(true);
    setLinkState('sim');
    setLinkDetail('演示模式：不依赖硬件');
    const base = selfRef.current;
    const seed: Peer[] = [
      { id: 'u1', name: '队员-02', role: 'phone', lat: base.lat + 0.002, lon: base.lon + 0.001, battery: 0.7, lastSeen: Date.now() },
      { id: 'r1', name: '中继-山顶', role: 'relay', lat: base.lat + 0.004, lon: base.lon - 0.002, battery: 0.9, lastSeen: Date.now() },
      { id: 'd1', name: '无人机-01', role: 'drone', lat: base.lat + 0.001, lon: base.lon + 0.004, battery: 0.6, lastSeen: Date.now() },
    ];
    setPeers(seed);
    pushLog('演示模式已开启：模拟 3 个节点');
    window.clearInterval(simTimerRef.current);
    simTimerRef.current = window.setInterval(() => {
      setPeers((prev) => prev.map((p) => ({
        ...p,
        lat: p.lat + (Math.random() - 0.5) * 0.0004,
        lon: p.lon + (Math.random() - 0.5) * 0.0004,
        lastSeen: Date.now(),
      })));
    }, 3000);
    window.setTimeout(() => {
      setMessages((prev) => [makeMessage('in', '队员-02：已到达东岸，正在搜寻'), ...prev].slice(0, 60));
    }, 6000);
  };

  const stopSim = () => {
    setSim(false);
    setLinkState('idle');
    setPeers([]);
    window.clearInterval(simTimerRef.current);
    pushLog('演示模式已关闭');
  };

  const updateName = (value: string) => {
    setName(value);
    localStorage.setItem('resqnet.field.name', value);
  };

  const statusText = linkState === 'connected'
    ? `蓝牙已连接${ble.deviceName ? ` · ${ble.deviceName}` : ''}`
    : linkState === 'sim'
      ? '演示模式'
      : linkState === 'connecting'
        ? '连接中…'
        : linkState === 'error'
          ? `连接失败${linkDetail ? `：${linkDetail}` : ''}`
          : '未连接';

  return (
    <div className="field-app">
      <header className="field-header">
        <div>
          <h1>应急通 · 现场端</h1>
          <p>SOS / 位置 / 文字 · 断网可用</p>
        </div>
        <span className={`field-status status-${linkState}`}>{statusText}</span>
      </header>

      <main className="field-main">
        <FieldMap self={self} peers={peers} />

        <section className="field-actions">
          <button type="button" className="sos" onClick={() => void sendSOS()}>
            SOS 求救
          </button>
          <div className="field-row">
            <input value={text} placeholder="输入文字，发给指挥端" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void sendText()} />
            <button type="button" onClick={() => void sendText()}>发送</button>
          </div>
          <div className="field-row">
            {!sim && (
              <button type="button" disabled={!ble.supported || linkState === 'connected'} onClick={() => void ble.connect()}>
                连接蓝牙网关
              </button>
            )}
            {sim ? (
              <button type="button" onClick={stopSim}>退出演示</button>
            ) : (
              <button type="button" onClick={startSim}>演示模式</button>
            )}
          </div>
          {!ble.supported && <p className="field-hint">当前浏览器不支持 Web Bluetooth（iOS 请用演示模式）</p>}
          {geoError && <p className="field-hint">{geoError}</p>}
          {toast && <p className="field-toast">{toast}</p>}
        </section>

        <details className="peer-panel">
          <summary>手机直连（无网关）{directActive ? ' · 已连接' : ''}</summary>
          <div className="peer-section">
            <h3>Wi-Fi Direct</h3>
            <div className="field-row">
              <button type="button" onClick={() => void hostWifi()}>创建直连</button>
              <button type="button" onClick={() => void discoverWifi()}>发现设备</button>
              <button type="button" onClick={() => void stopWifi()}>断开</button>
            </div>
            <p className="field-hint">状态：{wifiLabel}{wifiDetail ? ` · ${wifiDetail}` : ''}</p>
            {wifiPeers.length > 0 && (
              <ul className="peer-list">
                {wifiPeers.map((peer) => (
                  <li key={peer.address}>
                    <span>{peer.name || peer.address}</span>
                    <button type="button" onClick={() => void joinWifi(peer.address)}>连接</button>
                  </li>
                ))}
              </ul>
            )}
            <p className="field-hint">两台安卓：A 点创建，B 点发现后连接 A 的设备名</p>
          </div>
          <div className="peer-section">
            <h3>蓝牙手机互连</h3>
            <div className="field-row">
              <button type="button" onClick={() => void hostBle()}>本机作为 BLE 主机</button>
            </div>
            <p className="field-hint">另一台手机点上方「连接蓝牙网关」，选 ResQNet-Phone</p>
          </div>
          <div className="peer-section">
            <h3>WebRTC 口令</h3>
            <textarea value={rtcCode} onChange={(e) => setRtcCode(e.target.value)} placeholder="邀约 / 应答码" rows={3} />
            <div className="field-row">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const code = await rtc.createOffer();
                    setRtcCode(code);
                    void navigator.clipboard?.writeText(code);
                  } catch {
                    setDirectHint('生成邀约失败');
                  }
                }}
              >
                生成邀约
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const code = await rtc.acceptOffer(rtcCode);
                    setRtcCode(code);
                    void navigator.clipboard?.writeText(code);
                  } catch {
                    setDirectHint('邀约无效');
                  }
                }}
              >
                生成应答
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await rtc.acceptAnswer(rtcCode);
                  } catch {
                    setDirectHint('应答无效');
                  }
                }}
              >
                完成连接
              </button>
            </div>
            <p className="field-hint">同一 Wi-Fi/热点；状态：{rtc.state}</p>
          </div>
          {directHint && <p className="field-hint">{directHint}</p>}
        </details>

        <section className="field-settings">
          <label>
            名称
            <input value={name} onChange={(e) => updateName(e.target.value)} />
          </label>
          <label className="inline">
            <input type="checkbox" checked={tracking} onChange={(e) => setTracking(e.target.checked)} />
            位置回传（10 秒）
          </label>
          <span className="field-pos">
            {located ? `定位 ±${Math.round(self.accuracy)} m` : '示例位置'} · {self.lat.toFixed(4)}, {self.lon.toFixed(4)}
          </span>
          {!Capacitor.isNativePlatform() && (
            <a className="apk-link" href="/download/ResQNet-field.apk">
              下载 Android App（APK）
            </a>
          )}
        </section>

        <section className="field-log">
          <h2>动态</h2>
          <ul>
            {messages.map((message) => (
              <li key={message.id} className={message.direction}>
                <span className="time">{new Date(message.ts).toLocaleTimeString('zh-CN', { hour12: false })}</span>
                <span className="text">{message.text}</span>
                <span className="state">{message.status === 'acked' ? '已回执' : message.direction === 'out' ? '已发' : ''}</span>
              </li>
            ))}
            {messages.length === 0 && <li className="empty">连接网关或开启演示模式开始</li>}
          </ul>
        </section>
      </main>
    </div>
  );
}