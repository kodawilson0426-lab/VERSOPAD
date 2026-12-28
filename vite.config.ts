import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VersoPad web scaffold (Lane 2). No external assets/fonts; everything is
// bundled locally for the Capacitor WebView.
//
// Chunking (D2, measured 2026-12-28): the app was one 889 kB entry
// chunk. manualChunks below splits stable vendor code (React,
// ProseMirror) and heavy feature areas (screenplay/board/creative/
// export) into their own files. This does NOT reduce total bytes and
// does not lazy-load anything — every chunk is still imported by the
// entry and loaded at startup inside the APK. What it buys: smaller
// individual parse units, and (for any future web deployment) vendor
// chunks that stay cached across app updates. True lazy loading of
// panels needs dynamic import() in the screens, which is coordinator
// work, not config. src/sync is deliberately NOT grouped: its
// providers are already behind a dynamic import and grouping them
// would pull them into the initial load.
function chunkFor(id: string): string | undefined {
  const path = id.replace(/\\/g, '/');
  if (path.includes('/node_modules/react') || path.includes('/node_modules/scheduler')) {
    return 'vendor-react';
  }
  if (path.includes('/node_modules/prosemirror-')) return 'vendor-prosemirror';
  if (path.includes('/src/screenplay/')) return 'feature-screenplay';
  if (path.includes('/src/board/')) return 'feature-board';
  if (path.includes('/src/creative/')) return 'feature-creative';
  if (path.includes('/src/export/')) return 'feature-export';
  return undefined;
}

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: chunkFor,
      },
    },
  },
});
