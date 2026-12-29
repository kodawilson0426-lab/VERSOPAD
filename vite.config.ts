import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// CMUdict web asset (lane I4, closing J3's coordinator wiring): the
// FlowView dictionary internal-rhyme provider fetches /cmudict.tsv,
// but the canonical dictionary is the Android native asset the C++
// core loads. Copying it into public/ would create a second committed
// (or untracked, un-gitignored) copy that can drift from the native
// one — wordnet.tsv lives in public/ because that IS its only copy.
// Instead this plugin emits cmudict.tsv + its license into dist/ from
// the canonical asset on every build (Capacitor sync then carries
// dist/cmudict.tsv into the APK web assets; ~3.6 MB duplicate inside
// the APK, accepted — no size limit) and serves the same files in
// dev. A missing canonical asset fails the build loudly rather than
// shipping a silently dormant dictionary feature.
const CMUDICT_ASSETS = [
  { fileName: 'cmudict.tsv', contentType: 'text/tab-separated-values; charset=utf-8' },
  { fileName: 'cmudict-LICENSE.txt', contentType: 'text/plain; charset=utf-8' },
] as const;

function cmudictWebAsset(): Plugin {
  const sourcePath = (fileName: string) =>
    resolve(process.cwd(), 'android/app/src/main/assets', fileName);
  return {
    name: 'versopad-cmudict-web-asset',
    generateBundle() {
      for (const { fileName } of CMUDICT_ASSETS) {
        let source: Buffer;
        try {
          source = readFileSync(sourcePath(fileName));
        } catch {
          throw new Error(
            `cmudict web asset: canonical source android/app/src/main/assets/${fileName} is missing; ` +
              'refusing to build without the dictionary FlowView fetches as /cmudict.tsv.',
          );
        }
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        const asset = CMUDICT_ASSETS.find(
          ({ fileName }) => pathname === `/${fileName}`,
        );
        if (!asset) {
          next();
          return;
        }
        try {
          const body = readFileSync(sourcePath(asset.fileName));
          res.statusCode = 200;
          res.setHeader('Content-Type', asset.contentType);
          res.setHeader('Content-Length', body.byteLength);
          res.end(body);
        } catch {
          // Dev only: a missing canonical asset reads as the honest
          // 404 FlowView already handles ("dictionary not available
          // in this build"); the production build fails loudly above.
          res.statusCode = 404;
          res.end();
        }
      });
    },
  };
}

// VersoPad web scaffold (Lane 2). No external assets/fonts; everything is
// bundled locally for the Capacitor WebView.
//
// Chunking (D2, then K4 measured 2026-12-28; docs/lanes/K4-perf.md):
// only stable vendor code is grouped. The D2 feature-* directory
// groups (screenplay/board/creative/export via manualChunks) were
// removed because they actively hurt cold start two ways, both
// measured: (1) a group preloads whole-feature code when the entry
// touches one module in the directory (library -> board/binder and
// screenplay/fountain pulled both full feature chunks into the
// initial modulepreload list, and grouping defeated tree-shaking of
// the export barrel); (2) rolldown groups capture dependencies
// recursively, so feature-creative swallowed React core and
// src/icons.tsx, and vendor-react ended up importing React from
// feature-creative. With vendor-only groups at higher priority and
// includeDependenciesRecursively off, rolldown splits app code by
// the real import graph: lazy boundaries (canvas, panels, reader,
// sync, audio) decide what loads when. src/sync stays ungrouped for
// the same reason — its providers sit behind a dynamic import.
export default defineConfig({
  plugins: [react(), cmudictWebAsset()],
  build: {
    target: 'es2022',
    sourcemap: false,
    outDir: 'dist',
    rollupOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
            {
              name: 'vendor-prosemirror',
              test: /node_modules[\\/](prosemirror-|rope-sequence[\\/]|orderedmap[\\/]|w3c-keyname[\\/])/,
              priority: 30,
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
});
