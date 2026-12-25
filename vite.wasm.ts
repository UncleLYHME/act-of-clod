import type { Plugin } from 'vite'

const INLINED = /[\w$]+\.toByteArray\("([\w+/=]+)"\)\.buffer/g

/** Not .wasm, because Cloudflare does not keep those. nginx says what it really is. */
const NAME = 'rapier.bin'

/** Rapier ships its WebAssembly as text inside its script. Builds put it in a file of its own: smaller, fetched next to the script, and kept from one release to the next. */
export const wasmFile = (): Plugin => {
  let base = '', ref = ''
  return {
    name: 'wasm-file',
    apply: 'build',
    configResolved(config) { base = config.base },
    buildStart() { ref = '' },
    transform(code, id) {
      if (!/\/rapier3d-compat\/.*\.m?js$/.test(id)) return
      const found = [...code.matchAll(INLINED)]
      if (found.length !== 1 || ref) this.error(`expected Rapier's WebAssembly once, found it ${found.length + (ref ? 1 : 0)} times in ${id}`)
      const [whole, text] = found[0], source = Buffer.from(text, 'base64')
      if (source.readUInt32BE(0) !== 0x0061736d) this.error(`what Rapier has inlined is not WebAssembly in ${id}`)
      ref = this.emitFile({ type: 'asset', name: NAME, source })
      return { code: code.replace(whole, () => `fetch(import.meta.ROLLUP_FILE_URL_${ref}, { mode: 'no-cors', credentials: 'include' })`), map: null }
    },
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle = {} }) {
        const file = Object.values(bundle).find((f) => f.type === 'asset' && f.names.includes(NAME))
        if (!file) throw new Error('wasm-file: Rapier was not in the build')
        // Has to ask with the same headers as the fetch above, or Safari downloads it twice. No pair with crossorigin does: https://bugs.webkit.org/show_bug.cgi?id=236009
        return [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', href: base + file.fileName }, injectTo: 'head' }]
      },
    },
  }
}
