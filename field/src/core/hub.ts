import { useCallback, useEffect, useRef, useState } from 'react';

export type HubState = 'idle' | 'connecting' | 'connected' | 'error';

export function useHub(onMessage: (msg: Record<string, unknown>) => void) {
  const [state, setState] = useState<HubState>('idle');
  const [detail, setDetail] = useState('');
  const socketRef = useRef<WebSocket | null>(null);
  const messageRef = useRef(onMessage);
  messageRef.current = onMessage;

  const disconnect = useCallback(() => {
    const ws = socketRef.current;
    socketRef.current = null;
    if (ws && ws.readyState <= WebSocket.OPEN) ws.close();
    setState('idle');
    setDetail('');
  }, []);

  const connect = useCallback((url: string, name: string) => {
    const target = url.trim();
    if (!target) return;
    disconnect();
    setState('connecting');
    setDetail(target);
    let ws: WebSocket;
    try {
      ws = new WebSocket(target);
    } catch {
      setState('error');
      setDetail('地址无效');
      return;
    }
    socketRef.current = ws;
    ws.onopen = () => {
      if (socketRef.current !== ws) return;
      setState('connected');
      ws.send(JSON.stringify({ type: 'hello', role: 'field', name }));
    };
    ws.onmessage = (event) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      messageRef.current(data);
    };
    ws.onerror = () => {
      if (socketRef.current !== ws) return;
      setState('error');
      setDetail('连接失败，检查地址/网络');
    };
    ws.onclose = () => {
      if (socketRef.current !== ws) return;
      socketRef.current = null;
      setState((prev) => (prev === 'error' ? prev : 'idle'));
    };
  }, [disconnect]);

  const send = useCallback((payload: Record<string, unknown>): boolean => {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  }, []);

  useEffect(() => () => disconnect(), [disconnect]);

  return { state, detail, connected: state === 'connected', connect, disconnect, send };
}
