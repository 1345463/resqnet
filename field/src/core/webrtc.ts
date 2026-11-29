import { useCallback, useEffect, useRef, useState } from 'react';

export type RtcState = 'idle' | 'offer' | 'answer' | 'connected' | 'error';

function encodeDescription(pc: RTCPeerConnection): string {
  const desc = pc.localDescription;
  if (!desc) return '';
  const json = JSON.stringify({ type: desc.type, sdp: desc.sdp });
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeDescription(code: string): RTCSessionDescriptionInit {
  const binary = atob(code.trim());
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const parsed = JSON.parse(new TextDecoder().decode(bytes)) as RTCSessionDescriptionInit;
  return parsed;
}

function waitIce(pc: RTCPeerConnection): Promise<void> {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    const timer = window.setTimeout(resolve, 3000);
    const onChange = () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onChange);
  });
}

export function useWebRTC(onLine: (line: string) => void, onState: (state: RtcState, detail?: string) => void) {
  const [state, setState] = useState<RtcState>('idle');
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const bufferRef = useRef('');
  const lineRef = useRef(onLine);
  lineRef.current = onLine;
  const stateRef = useRef(onState);
  stateRef.current = onState;

  const emitState = useCallback((next: RtcState, detail?: string) => {
    setState(next);
    stateRef.current(next, detail);
  }, []);

  const bindChannel = useCallback((channel: RTCDataChannel) => {
    dcRef.current = channel;
    channel.onopen = () => emitState('connected');
    channel.onclose = () => emitState('idle', '对端已断开');
    channel.onmessage = (event: MessageEvent<string>) => {
      bufferRef.current += String(event.data);
      let index = bufferRef.current.indexOf('\n');
      while (index >= 0) {
        const line = bufferRef.current.slice(0, index).trim();
        bufferRef.current = bufferRef.current.slice(index + 1);
        index = bufferRef.current.indexOf('\n');
        if (line) lineRef.current(line);
      }
    };
  }, [emitState]);

  const close = useCallback(() => {
    try {
      dcRef.current?.close();
    } catch {
      // 忽略
    }
    try {
      pcRef.current?.close();
    } catch {
      // 忽略
    }
    dcRef.current = null;
    pcRef.current = null;
    bufferRef.current = '';
    emitState('idle');
  }, [emitState]);

  const createOffer = useCallback(async (): Promise<string> => {
    close();
    emitState('offer');
    const pc = new RTCPeerConnection({ iceServers: [] });
    pcRef.current = pc;
    bindChannel(pc.createDataChannel('resqnet'));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIce(pc);
    return encodeDescription(pc);
  }, [bindChannel, close, emitState]);

  const acceptOffer = useCallback(async (code: string): Promise<string> => {
    close();
    emitState('answer');
    const pc = new RTCPeerConnection({ iceServers: [] });
    pcRef.current = pc;
    pc.ondatachannel = (event) => bindChannel(event.channel);
    await pc.setRemoteDescription(decodeDescription(code));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitIce(pc);
    return encodeDescription(pc);
  }, [bindChannel, close, emitState]);

  const acceptAnswer = useCallback(async (code: string): Promise<void> => {
    const pc = pcRef.current;
    if (!pc) {
      emitState('error', '请先生成邀约');
      return;
    }
    await pc.setRemoteDescription(decodeDescription(code));
  }, [emitState]);

  const send = useCallback((payload: Record<string, unknown>): boolean => {
    const channel = dcRef.current;
    if (!channel || channel.readyState !== 'open') return false;
    channel.send(`${JSON.stringify(payload)}\n`);
    return true;
  }, []);

  useEffect(() => () => {
    close();
  }, [close]);

  return { state, createOffer, acceptOffer, acceptAnswer, send, close };
}