import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, brotliDecompress, constants, gunzip, gzip } from 'node:zlib'
import type { Plugin } from 'vite'

/** The same files as in nginx/default.conf, which counts on every one of them being packed. Fonts and pictures already are. */
const PACKED = /^assets\/.+\.(js|css|bin)$/

const [br, unbr, gz, ungz] = [promisify(brotliCompress), promisify(brotliDecompress), promisify(gzip), promisify(gunzip)]

/** Packs the big files as small as they go, once, so nginx does not do it worse for every visitor. Brotli goes in a folder of its own, where files keep the ending that tells nginx what they are. */
export const packed = (): Plugin => ({
  name: 'packed',
  apply: 'build',
  async writeBundle({ dir }, bundle) {
    if (!dir) return this.error('nowhere to put the packed files')
    const names = Object.keys(bundle).filter((name) => PACKED.test(name))
    // under any other name they would go out unpacked, and nobody would notice
    for (const kind of ['.js', '.css', '.bin']) if (!names.some((name) => name.endsWith(kind))) this.error(`no ${kind} in assets to pack`)
    await Promise.all(names.map(async (name) => {
      const file = join(dir, name), small = join(dir, 'br', name), plain = await readFile(file)
      const [b, g] = await Promise.all([br(plain, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: plain.length } }), gz(plain, { level: 9 })])
      if (!plain.equals(await unbr(b)) || !plain.equals(await ungz(g))) this.error(`${name} does not unpack to what it was`)
      await mkdir(dirname(small), { recursive: true })
      await Promise.all([writeFile(small, b), writeFile(`${file}.gz`, g)])
    }))
  },
})
