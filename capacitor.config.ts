import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.coldakoda.versopad',
  appName: 'VersoPad',
  webDir: 'dist',
  // Dark theme base; matches index.html theme-color. Lane 3 owns the
  // design tokens — if the base background changes there, update both.
  backgroundColor: '#101014',
};

export default config;
