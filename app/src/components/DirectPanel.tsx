import { useEffect, useMemo, useState } from 'react';
import type { DirectKind, DirectPair, SimNode } from '../core/types';
import { METERS_PER_UNIT } from '../core/terrain';

interface Props {
  nodes: SimNode[];
  pairs: DirectPair[];
  onConnect: (a: string, b: string, kind: DirectKind) => void;
  onSend: (a: string, b: string, text: string) => void;
  onClear: () => void;
}

const rangeOf: Record<DirectKind, number> = { wifi: 300, ble: 100, webrtc: 5000 };

export function DirectPanel({ nodes, pairs, onConnect, onSend, onClear }: Props) {
  const options = useMemo(() => {
    const phones = nodes.filter((node) => node.role === 'phone' && node.online);
    const preferred = phones.filter((node) => node.name.includes('直连'));
    return preferred.length >= 2 ? preferred : phones;
  }, [nodes]);

  const nearest = useMemo(() => {
    let best = { a: options[0]?.id ?? '', b: options[1]?.id ?? '', d: Infinity };
    for (let i = 0; i < options.length; i++) {
      for (let j = i + 1; j < options.length; j++) {
        const d = Math.hypot(options[i].x - options[j].x, options[i].y - options[j].y);
        if (d < best.d) best = { a: options[i].id, b: options[j].id, d };
      }
    }
    return best;
  }, [options]);

  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [text, setText] = useState('直连测试：东侧需要支援');

  useEffect(() => {
    if (!options.some((node) => node.id === a) || !options.some((node) => node.id === b) || a === b) {
      setA(nearest.a);
      setB(nearest.b);
    }
  }, [options, nearest, a, b]);

  const hasPair = pairs.some((pair) => (pair.a === a && pair.b === b) || (pair.a === b && pair.b === a));
  const na = options.find((node) => node.id === a);
  const nb = options.find((node) => node.id === b);
  const distance = na && nb ? Math.round(Math.hypot(na.x - nb.x, na.y - nb.y) * METERS_PER_UNIT) : 0;

  return (
    <details className="panel direct-panel">
      <summary>手机直连（无网关）{pairs.length > 0 ? ` · ${pairs.length} 条` : ''}</summary>
      <p className="muted">选两台手机，建立直连后互发消息；不经过网关和 Mesh</p>
      <div className="direct-selects">
        <select value={a} onChange={(e) => setA(e.target.value)}>
          {options.map((node) => <option key={node.id} value={node.id}>{node.name}</option>)}
        </select>
        <span>↔</span>
        <select value={b} onChange={(e) => setB(e.target.value)}>
          {options.map((node) => <option key={node.id} value={node.id}>{node.name}</option>)}
        </select>
      </div>
      <p className="muted">
        相距约 {distance} m · Wi-Fi 需 ≤300 m · 蓝牙需 ≤100 m · WebRTC 同网络不限
      </p>
      <div className="direct-buttons">
        <button
          type="button"
          disabled={distance > rangeOf.wifi}
          title={distance > rangeOf.wifi ? '超出 Wi-Fi Direct 范围' : '建立 Wi-Fi Direct 直连'}
          onClick={() => onConnect(a, b, 'wifi')}
        >Wi-Fi Direct</button>
        <button
          type="button"
          disabled={distance > rangeOf.ble}
          title={distance > rangeOf.ble ? '超出蓝牙范围' : '建立蓝牙直连'}
          onClick={() => onConnect(a, b, 'ble')}
        >蓝牙直连</button>
        <button
          type="button"
          disabled={distance > rangeOf.webrtc}
          title={distance > rangeOf.webrtc ? '超出 WebRTC 链路范围' : '建立 WebRTC 口令直连'}
          onClick={() => onConnect(a, b, 'webrtc')}
        >WebRTC</button>
      </div>
      <div className="direct-row">
        <input value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="primary" disabled={!hasPair} onClick={() => onSend(a, b, text)}>发消息</button>
        <button type="button" onClick={onClear}>断开</button>
      </div>
      <p className="muted">地图上紫色虚线即直连链路；超出范围会自动断开并记录异常</p>
    </details>
  );
}
