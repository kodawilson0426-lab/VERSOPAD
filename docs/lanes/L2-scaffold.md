# L2 — Web Scaffold Report (VersoPad M0, 2026-12-28)

## Files created (L2 ownership only)
- `package.json`, `package-lock.json` (npm install run, lockfile committed-ready)
- `vite.config.ts` — React plugin, build target `es2022`, `sourcemap: false`, outDir `dist`
- `tsconfig.json` — strict, `jsx: react-jsx`, `moduleResolution: bundler`,
  `noUnusedLocals/Parameters`, includes `src`, `tests`, `vite.config.ts`,
  `capacitor.config.ts`; types `vite/client` + `vitest/globals`.
  No `tsconfig.node.json` needed (single config covers the config files).
- `index.html` — title VersoPad, `viewport-fit=cover`, theme-color `#101014`,
  `color-scheme: dark`, no external assets/fonts.
- `capacitor.config.ts` — appId `com.coldakoda.versopad`, appName `VersoPad`,
  webDir `dist`, backgroundColor `#101014` (dark base; matches theme-color —
  if Lane 3 changes the base background token, update both places).
- `src/main.tsx` — StrictMode root, imports `App` from `./App` and
  `./design/global.css` (Lane 3), throws clearly if `#root` is missing.
- `src/vite-env.d.ts`, `.gitignore` (node_modules, dist, Capacitor/Android
  generated assets, keystores/secrets, logs, editor/OS files).

`cap add android` was NOT run (coordinator integration step).

## Dependencies (installed versions; licenses via `npm view <pkg>@<ver> license`)
Capacitor core/android/cli exact-pinned `9.2.1`; `@capacitor/app` exact-pinned
to `9.0.3` (latest 9.x; its peer is `@capacitor/core >=9.0.0`, satisfied).
All other ranges are caret with exact resolution in `package-lock.json`.
No Tailwind/shadcn/Lucide/Tiptap, no `prosemirror-schema-basic`
(Lane 4 builds its own schema on the primitives below).

### Runtime
| Package | Installed | License |
|---|---|---|
| @capacitor/core | 9.2.1 (exact) | MIT |
| @capacitor/android | 9.2.1 (exact) | MIT |
| @capacitor/app | 9.0.3 (exact) | MIT |
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| prosemirror-model | 1.26.0 | MIT |
| prosemirror-state | 1.4.4 | MIT |
| prosemirror-view | 1.46.0 | MIT |
| prosemirror-keymap | 1.2.3 | MIT |
| prosemirror-commands | 1.7.3 | MIT |
| prosemirror-history | 1.5.3 | MIT |

### Dev
| Package | Installed | License |
|---|---|---|
| @capacitor/cli | 9.2.1 (exact) | MIT |
| typescript | 7.1.2 | Apache-2.0 |
| vite | 8.4.6 | MIT |
| @vitejs/plugin-react | 6.4.0 | MIT |
| @types/react | 19.3.4 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| vitest | 5.1.2 | MIT |

Transitive dependencies are resolved in `package-lock.json`; L8's
LICENSES.md should cover the full tree if shipped notices are required.

## Scripts
- `dev` — `vite`
- `build` — `tsc --noEmit && vite build`
- `typecheck` — `tsc --noEmit`
- `test` — `vitest run`
- `preview` — `vite preview`

`engines.node >=22.12.0` (Vite 8 requirement; workspace Node is 24.22.1).

## Verification (actually run, 2026-12-28)
- `npm install` — success (4 install steps, no peer errors).
- `npx tsc --version` — `Version 7.1.2`.
- `npx cap --version` — `9.2.1`.
- `npm ls --depth=0` — all 18 direct deps at the versions above, no invalid peers.
- First `npm run build` failed only with
  `src/main.tsx: Cannot find module './App'` (Lane 3 had not landed App.tsx yet;
  `src/design/global.css` already existed). Verified the scaffold itself by
  building a throwaway copy in `/tmp/versopad-l2-verify` with a stub App/css
  (16 modules, built OK), then deleted the copy. No stub was created in the project.
- After Lane 3's `src/App.tsx` landed, real `npm run build` in the project
  **passed**: tsc clean, Vite 8.4.6, 44 modules transformed,
  `dist/index.html` 0.52 kB, CSS 15.33 kB (gzip 3.36 kB),
  JS 468.76 kB (gzip 146.41 kB) + `web-*.js` 0.92 kB chunk
  (Capacitor web fallback). `dist/` is present and gitignored, ready for
  coordinator's `cap add android` / `cap sync`.

## Notes for coordinator
- `@capacitor/app@9.0.3` is installed for Android back-button handling
  (`App.addListener('backButton', …)`); wiring it is Lane 3/coordinator scope —
  L2 did not add app logic to `main.tsx`.
- TypeScript is 7.1.2 and Vite 8.4.6 / plugin-react 6.4.0 / Vitest 5.1.2 /
  React 19.3.1 (current registry latest at install time); tsconfig options were
  validated by the passing build. If any lane hits a TS7-only incompatibility,
  pinning `typescript` down is a one-line package.json change + reinstall.
- `tsconfig.json` typechecks `tests/` as part of `build`/`typecheck`, so test
  type errors will fail the build gate — intentional; loosen the `include`
  if the coordinator prefers tests outside the build gate.
- JS bundle is ~469 kB pre-gzip (React + ProseMirror + Capacitor); fine for a
  local WebView APK, code-splitting can come in M1 if startup profiling asks.
