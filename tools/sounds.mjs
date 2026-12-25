// Records every sound through the real mixer, measures it, and writes a .wav of each to shots/sounds.
// node tools/sounds.mjs [name ...]   e.g. fling-gary-1 twang boom
import { mkdirSync, writeFileSync } from 'node:fs'
import { open } from './browser.mjs'

const RATE = 48000, only = process.argv.slice(2)
mkdirSync('shots/sounds', { recursive: true })

const wav = (l, r) => {
  const b = Buffer.alloc(44 + l.length * 4)
  b.write('RIFF', 0); b.writeUInt32LE(36 + l.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22)
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(l.length * 4, 40)
  l.forEach((v, i) => { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4) })
  return b
}
/** Peak, loudest 50 ms, and how long until it has died away. */
const measure = (l, r) => {
  let peak = 0, loud = 0, end = 0, bad = 0
  for (let i = 0; i < l.length; i++) {
    const v = Math.max(Math.abs(l[i]), Math.abs(r[i]))
    if (!Number.isFinite(v)) bad++
    peak = Math.max(peak, v)
    if (v > 0.003) end = i
  }
  for (let i = 0; i + 2400 < l.length; i += 1200) {
    let e = 0
    for (let j = i; j < i + 2400; j++) e += (l[j] ** 2 + r[j] ** 2) / 2
    loud = Math.max(loud, Math.sqrt(e / 2400))
  }
  return { peak: +peak.toFixed(2), loud: +(20 * Math.log10(loud + 1e-9)).toFixed(1), seconds: +(end / RATE).toFixed(2), bad }
}

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 160, height: 90 })
const names = await page.evaluate('audition.effects')
const jobs = [...names.map((n) => [n, `audition.effect('${n}')`]), ['boom-far', "audition.effect('boom', 4.5, { at: { x: 80, y: 0, z: -40 } })"], ...['gary', 'nana', 'dusty', 'unit'].map((w) => [`fling-${w}`, `audition.fling('${w}')`]), ['fling-feeble', "audition.fling('gary', 0.15)"], ['fling-music', "audition.fling('gary', 1, 0.35)"]]
  .filter(([n]) => !only.length || only.includes(n))
const unknown = only.filter((n) => !jobs.some(([name]) => name === n))
if (unknown.length) {
  console.error(`No sound called ${unknown.join(' or ')}. There is ${names.join(', ')}, and those that are listed in tools/sounds.mjs`)
  await browser.close()
  process.exit(2)
}
let failed = 0
const record = async ([name, js]) => {
  const [l, r] = (await page.evaluate(`${js}.then((c) => c.map((d) => { const b = new Uint8Array(d.buffer, d.byteOffset, d.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s) }))`)).map((s) => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) })
  const m = measure(l, r), ok = m.bad === 0 && m.peak > 0.02 && m.peak < 0.99 && m.loud > -38
  if (!ok) failed++
  console.log(ok ? 'PASS' : 'FAIL', name.padEnd(14), JSON.stringify(m))
  writeFileSync(`shots/sounds/${name}.wav`, wav(l, r))
}
// each recording has a thread of its own, so take them six at a time
const queue = jobs.values()
await Promise.all(Array.from({ length: 6 }, async () => { for (const job of queue) await record(job) }))
if (errors.length) { failed++; console.log('FAIL page errors', errors) }
await browser.close()
process.exitCode = failed ? 1 : 0
