import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.resqnet.field',
  appName: 'ResQNet 现场端',
  webDir: 'dist',
  android: {
    allowMixedContent: true
  }
};

export default config;
