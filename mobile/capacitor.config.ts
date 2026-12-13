import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ultrastudio.mobile',
  appName: 'Ultra Studio',
  webDir: 'www',
  server: {
    url: 'http://100.89.192.127:3013/create',
    cleartext: true,
    androidScheme: 'http',
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
