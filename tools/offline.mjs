// A browser game to take away. Vite builds the same entry in memory, so
// making the single file leaves the regular web build and its cache intact.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { build } from 'vite'

const destination = resolve(process.argv[2] ?? 'shots/act-of-clod.html')
const { output } = await build({
  mode: 'offline',
  build: {
    write: false, copyPublicDir: false, modulePreload: false, assetsInlineLimit: () => true,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const file = ending => output.find(f => f.fileName.endsWith(ending))
const entry = file('.html'), code = file('.js'), styles = file('.css')
if (output.length !== 3 || !entry || !code?.isEntry || !styles || code.imports.length || code.dynamicImports.length) {
  throw new Error('Expected one page, script and stylesheet. Got ' + output.map(f => f.fileName).join(', '))
}
const licenses = await Promise.all(['LICENSE', 'public/licenses.txt'].map(f => readFile(f, 'utf8')))
const notices = licenses.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const html = entry.source.toString()
  .replace(/<link\b[^>]*\brel="(?:manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/, () => `<style>${styles.source}</style>`)
  .replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/, () =>
    `<script type="module">${code.code.replace(/<\/script/gi, '<\\/script')}</script>`)
  .replace('</body>', () => `<template id="licenses"><pre>${notices}</pre></template></body>`)
if (html.includes(code.fileName) || html.includes(styles.fileName) || !html.includes('id="licenses"') ||
    !html.includes('<script type="module">') || /url\(["']?(?!data:)[.\w-]+\.woff/.test(styles.source)) {
  throw new Error('A resource still needs a web server')
}
await mkdir(dirname(destination), { recursive: true })
await writeFile(destination, html)
console.log(`Open ${destination} in your browser (${(Buffer.byteLength(html) / 1e6).toFixed(2)} MB)`)
