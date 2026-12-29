import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kirinyan.slash',
  appName: '일섬! 벚꽃 냥',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'never',
    preferredContentMode: 'mobile',
    scrollEnabled: false,
    backgroundColor: '#F6EFE0',
  },
  android: {
    backgroundColor: '#F6EFE0',
    allowMixedContent: false,
  },
};

export default config;
