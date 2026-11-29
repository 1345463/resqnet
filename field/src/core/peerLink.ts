import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export interface WifiPeer {
  name: string;
  address: string;
  status: number;
}

export interface PeerLinkPlugin {
  ensurePermissions(): Promise<void>;
  wifiHost(): Promise<void>;
  wifiDiscover(): Promise<{ peers: WifiPeer[] }>;
  wifiConnect(options: { address: string }): Promise<void>;
  bleHost(): Promise<void>;
  bleSend(options: { data: string }): Promise<void>;
  send(options: { data: string }): Promise<void>;
  stop(): Promise<void>;
  addListener(event: 'message', cb: (data: { data: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: 'status', cb: (data: { state: string; detail?: string; role?: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: 'peers', cb: (data: { peers: WifiPeer[] }) => void): Promise<PluginListenerHandle>;
}

export const PeerLink = registerPlugin<PeerLinkPlugin>('PeerLink');