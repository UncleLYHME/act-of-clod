import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { packed } from './vite.pack.ts'
import { paintFirst } from './vite.paint.ts'
import { wasmFile } from './vite.wasm.ts'

const { version }: { version: string } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
/** What players see: 0.1.0 is 0.1, 0.1.1 stays as it is. */
const shown = version.replace(/\.0$/, '')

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
