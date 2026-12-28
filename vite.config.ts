import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VersoPad web scaffold (Lane 2). No external assets/fonts; everything is
// bundled locally for the Capacitor WebView.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    outDir: 'dist',
  },
});
