import { defineConfig } from 'vite'
import manifest from './package.json' with { type: 'json' }
import { packed } from './vite.pack.ts'
import { paintFirst } from './vite.paint.ts'
import { wasmFile } from './vite.wasm.ts'

/** Importing the version lets Vite watch it during development. Show 0.1.0 as 0.1 and keep 0.1.1 intact. */
const shown = manifest.version.replace(/\.0$/, '')

export default defineConfig(({ mode }) => ({
  base: './',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: { target: 'es2023', chunkSizeWarningLimit: 4000 },
  define: { __VERSION__: JSON.stringify(shown) },
  // the loading screen is up before the bundle is, so it has to be in the page itself
  plugins: [{ name: 'version', transformIndexHtml: (html) => html.replace('%VERSION%', shown) },
    // Keep Rapier's own inline physics for the single-file browser build.
    mode !== 'offline' && [wasmFile(), paintFirst(), packed()]],
}))
