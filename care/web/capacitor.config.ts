import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bloom.manifestation',
  appName: 'Bloom',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  ios: {
    contentInset: 'automatic',
    scrollEnabled: true,
    limitsNavBarToVisibleBounds: true,
    preferredContentMode: 'mobile'
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false
  },
  plugins: {
    Camera: {
      permissions: ['camera', 'photos']
    },
    Haptics: {},
    Filesystem: {}
  }
};

export default config;
