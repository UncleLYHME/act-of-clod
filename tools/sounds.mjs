// Records every sound through the real mixer, measures it, and writes a .wav of each to shots/sounds.
// node tools/sounds.mjs [name ...]   e.g. fling-gary-1 twang boom
// node tools/sounds.mjs same [name ...]   the effects the game keeps recordings of (takes.ts): do they still sound like the ones made on the spot?
import { mkdirSync, writeFileSync } from 'node:fs'
import { open } from './browser.mjs'
import { TREAD } from '../src/audio/tread.ts'

const RATE = 48000, same = process.argv[2] === 'same', only = process.argv.slice(same ? 3 : 2)
const output = process.env.OUT ?? 'shots/sounds'
mkdirSync(output, { recursive: true })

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

const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000], N = 4096
/** How much there is in each octave, in dB. */
const spectrum = (l, r) => {
  const sum = BANDS.map(() => 0), re = new Float64Array(N), im = new Float64Array(N)
  for (let from = 0; from + N <= l.length; from += N / 2) {
    for (let i = 0; i < N; i++) {
      let j = 0
      for (let b = 1, k = i; b < N; b <<= 1, k >>= 1) j = (j << 1) | (k & 1)
      re[j] = ((l[from + i] + r[from + i]) / 2) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))
      im[j] = 0
    }
    for (let size = 2; size <= N; size *= 2) for (let k = 0; k < size / 2; k++) {
      const c = Math.cos((2 * Math.PI * k) / size), s = -Math.sin((2 * Math.PI * k) / size)
      for (let a = k; a < N; a += size) {
        const b = a + size / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y
      }
    }
    for (let i = 1; i < N / 2; i++) {
      const b = Math.round(Math.log2((i * RATE) / N / 63))
      if (b >= 0 && b < BANDS.length) sum[b] += re[i] ** 2 + im[i] ** 2
    }
  }
  return sum.map((v) => 10 * Math.log10(v + 1e-12))
}

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 160, height: 90 })
const names = await page.evaluate('audition.effects')
const footsteps = Object.entries(TREAD).filter(([, step]) => step).map(([name, step]) =>
  ['step-' + name, `audition.effect('step', 1.2, { step: ${step} })`])
const jobs = [...names.map((n) => [n, `audition.effect('${n}')`]), ...footsteps, ['boom-far', "audition.effect('boom', 4.5, { at: { x: 80, y: 0, z: -40 } })"], ...['gary', 'nana', 'dusty', 'unit'].map((w) => [`fling-${w}`, `audition.fling('${w}')`]), ['fling-feeble', "audition.fling('gary', 0.15)"], ['fling-music', "audition.fling('gary', 1, 0.35)"]]
  .filter(([n]) => !only.length || only.includes(n))
const unknown = only.filter((n) => !jobs.some(([name]) => name === n))
if (unknown.length) {
  console.error(`No sound called ${unknown.join(' or ')}. There is ${names.join(', ')}, and those that are listed in tools/sounds.mjs`)
  await browser.close()
  process.exit(2)
}
let failed = 0
const play = async (js) => (await page.evaluate(`${js}.then((c) => c.map((d) => { const b = new Uint8Array(d.buffer, d.byteOffset, d.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s) }))`)).map((s) => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) })
const record = async ([name, js]) => {
  const [l, r] = await play(js), m = measure(l, r), ok = m.bad === 0 && m.peak > 0.02 && m.peak < 0.99 && m.loud > -38
  if (!ok) failed++
  console.log(ok ? 'PASS' : 'FAIL', name.padEnd(14), JSON.stringify(m))
  writeFileSync(`${output}/${name}.wav`, wav(l, r))
}
/** How hard the game hits them, if not all the way from soft to hard. */
const HARD = { glass: [0.5, 1], boom: [0.65, 1], thud: [0.15, 0.4, 0.5, 1], cubes: [1], door: [1], creak: [1], paper: [1], fizz: [1] }
/** Twelve plays made on the spot against twelve played back, as soft and as hard as they get. Nobody listens to it: this only says that they are as alike as two plays on the spot are. */
async function compare() {
  const PLAYS = 12, SETS = 6, kept = (await page.evaluate('audition.kept')).filter((n) => !only.length || only.includes(n))
  if (!kept.length) throw new Error(`the game keeps no recordings of ${only.join(' or ')}`)
  await page.evaluate(`Promise.all(Array.from({ length: ${SETS} }, (_, i) => audition.rehearse(i))).then(() => 1)`)
  const got = {}
  await each(kept.flatMap((n) => (HARD[n] ?? [0.4, 1]).flatMap((k) => [0, 1].flatMap((i) => Array.from({ length: PLAYS }, (_, j) => [n, k, i ? `await audition.rehearse(${j % SETS})` : 'null', i])))), async ([n, k, from, i]) => {
    const [l, r] = await play(`(async () => audition.effect('${n}', ${n === 'rumble' ? 5.5 : 3.5}, { k: ${k} }, ${from}))()`), m = measure(l, r)
    if (m.bad || m.peak >= 0.99) failed++
    ;((got[`${n} ${k}`] ??= [[], []])[i]).push([m.seconds, 20 * Math.log10(m.peak), m.loud, ...spectrum(l, r)])
  })
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, sd = (l) => Math.sqrt(mean(l.map((v) => (v - mean(l)) ** 2)))
  console.log('kept minus made on the spot (spread of one, spread of the other). dB, and seconds for the length')
  for (const [name, [made, back]] of Object.entries(got)) {
    const top = Math.max(...made.map((m) => Math.max(...m.slice(3)))), off = []
    const line = ['length', 'peak', 'loud', ...BANDS].map((what, i) => {
      const a = made.map((m) => m[i]), b = back.map((m) => m[i]), d = mean(b) - mean(a), least = i ? 1.5 : 0.15
      // a band 40 dB below the loudest is not heard
      if (Math.abs(d) > Math.max(least, 2 * sd(a)) && (i < 3 || mean(a) > top - 40)) off.push(what)
      return `${what} ${d >= 0 ? '+' : ''}${d.toFixed(i ? 1 : 2)} (${sd(a).toFixed(i ? 1 : 2)} ${sd(b).toFixed(i ? 1 : 2)})`
    })
    if (off.length) failed++
    console.log(off.length ? 'FAIL' : 'PASS', name.padEnd(11), line.join('  '), off.length ? `<- ${off}` : '')
  }
}
// each recording has a thread of its own, so take them six at a time
const each = async (list, fn) => {
  const queue = list.values()
  await Promise.all(Array.from({ length: 6 }, async () => { for (const job of queue) await fn(job) }))
}
if (same) await compare()
else await each(jobs, record)
if (errors.length) { failed++; console.log('FAIL page errors', errors) }
await browser.close()
process.exitCode = failed ? 1 : 0
