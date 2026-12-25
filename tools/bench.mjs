// What a frame costs, in the situations that matter. Same town, same people, same flings every time.
// CDP=http://localhost:9333 BASE=http://localhost:5261 node tools/bench.mjs [low|mid|high] [name to save as] [name to compare with]
// Without CDP it starts Chrome here. Only believe the picture times from a machine with a real graphics chip.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { BASE } from './browser.mjs'

const [, , quality = 'low', name = 'last', against] = process.argv, only = process.env.ONLY?.split(','), DIR = 'shots/bench'
// the largest phone we know of, unfolded. SIZE=844x390 for an ordinary one
const [width, height] = (process.env.SIZE ?? '1225x827').split('x').map(Number)
const phone = { viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }
const browser = process.env.CDP ? await chromium.connectOverCDP(process.env.CDP) : await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--ignore-gpu-blocklist', '--no-sandbox', '--enable-precise-memory-info', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] })
const context = await browser.newContext(phone), page = await context.newPage()
page.on('pageerror', (e) => console.log('ERROR', e.message))
// the same dice for everybody
await page.addInitScript(() => { let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } })
const t0 = Date.now()
await page.goto(`${BASE}/?manual&q=${quality}`)
await page.waitForFunction('document.documentElement.dataset.ready', null, { timeout: 120000 })
const load = Date.now() - t0
await page.evaluate(readFileSync(new URL('./bot.js', import.meta.url), 'utf8'))
// as the real start does
await page.evaluate(() => clod.post.warm().then(() => clod.post.render(0)))

const SCENES = {
  menu: [120, () => bot.clean()],
  aim: [120, () => { bot.clean(); clod.game.play('single') }],
  flight: [150, () => { bot.clean(); bot.fling({ yaw: 0.05, pitch: 0.3 }) }],
  crash: [240, () => { bot.clean(); bot.fling({ yaw: 0.35, pitch: 0.1 }); clod.step(40, 1 / 60, false) }],
  // down among the people, looking up the whole of the main street
  street: [150, () => { bot.clean(); clod.game.play('single'); window.eye = [0, 2.2, 24, 0, 3, -60] }],
  corner: [150, () => { bot.clean(); clod.game.play('single'); window.eye = [-12, 9, -8, 30, 2, -60] }],
  storm: [150, () => { bot.clean(); clod.game.setting({ mode: 'single', time: 'night', weather: 'storm' }); bot.fling({ yaw: 0.05, pitch: 0.3 }) }],
  snow: [150, () => { bot.clean(); clod.game.setting({ mode: 'single', time: 'sunset', weather: 'snow' }); clod.game.play('single') }],
  topple: [300, () => {
    const { game } = clod, hotel = game.town.buildings.find((b) => b.spec.name.includes('Hotel') || b.id === 'hotel') ?? game.town.buildings[0]
    for (const [yaw, pitch] of [[0.4778, 0.17], [0.5, 0.17], [0.45, 0.17], [0.53, 0.17], [0.4778, 0.2], [0.5, 0.2]]) {
      bot.clean(); bot.fling({ yaw, pitch })
      for (let i = 0; i < 260 && !game.town.falling && game.state.kind === 'flight'; i++) clod.step(1, 1 / 60, false)
      if (game.town.falling) return
    }
    throw new Error(`nothing fell (${hotel.spec.name})`)
  }],
}
const measure = async ([frames, js]) => {
  const { game, post, renderer, THREE } = clod, gl = renderer.getContext(), px = new Uint8Array(4), now = () => performance.now()
  const sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
  const at = (l, p) => l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))]
  window.eye = null
  js()
  const move = game.moveCamera
  if (window.eye) { const [x, y, z, u, v, w] = window.eye; game.moveCamera = () => { game.camera.position.set(x, y, z); game.camera.lookAt(new THREE.Vector3(u, v, w)); game.camera.updateMatrixWorld() } }
  const sim = [], draw = [], all = [], slow = []
  let made = 0, was = performance.memory?.usedJSHeapSize ?? 0
  for (let i = 0; i < frames; i++) {
    const a = now(); clod.step(1, 1 / 60, false); const b = now(); post.render(1 / 60); const c = now(); sync(); const d = now()
    sim.push(b - a); draw.push(c - b); all.push(d - a)
    if (d - a > 25) slow.push(`#${i} ${(b - a).toFixed(0)}+${(c - b).toFixed(0)}+${(d - c).toFixed(0)}`)
    const heap = performance.memory?.usedJSHeapSize ?? 0
    if (heap > was) made += heap - was
    was = heap
    if (i % 60 === 59) await new Promise((r) => setTimeout(r))
  }
  // flat out, so that the chip does not doze off between frames
  const flat = (shadow) => { let best = 1e9; for (let r = 0; r < 5; r++) { post.render(0); sync(); const a = now(); for (let i = 0; i < 12; i++) { post.frame = shadow ? 0 : 1; post.render(0) } sync(); best = Math.min(best, (now() - a) / 12) } return best }
  const picture = flat(false), shadow = flat(true)
  const C = { draws: 0, pieces: 0, tris: 0 }, undo = [], spy = (o, k, f) => { const old = o[k]; o[k] = function (...a) { f(...a); return old.apply(o, a) }; undo.push(() => { o[k] = old }) }
  spy(gl, 'drawElements', (m, n) => { C.draws++; C.tris += n / 3 }); spy(gl, 'drawArrays', (m, f, n) => { C.draws++; C.tris += n / 3 })
  spy(gl, 'drawElementsInstanced', (m, n, t, o, i) => { C.draws++; C.tris += n / 3 * i }); spy(gl, 'drawArraysInstanced', (m, f, n, i) => { C.draws++; C.tris += n / 3 * i })
  spy(renderer.extensions.get('WEBGL_multi_draw'), 'multiDrawElementsWEBGL', (m, c, o, t, s, p, n) => { C.draws++; C.pieces += n; for (let i = 0; i < n; i++) C.tris += c[o + i] / 3 })
  post.frame = 1; post.render(0)
  for (const f of undo) f()
  game.moveCamera = move
  return { sim: at(sim, 0.5), sim99: at(sim, 0.99), simMax: at(sim, 1), ask: at(draw, 0.5), all: at(all, 0.5), all99: at(all, 0.99), allMax: at(all, 1), picture, shadow, kB: made / frames / 1024, ...C, slow }
}
const out = { load }
for (const [k, [n, js]] of Object.entries(SCENES)) {
  if (only && !only.includes(k)) continue
  try { out[k] = await page.evaluate(`(${measure})([${n}, ${js}])`) } catch (e) { console.log(k, 'failed:', e.message.slice(0, 200)) }
}
if (!only) out.reset = await page.evaluate(() => { const l = []; for (let i = 0; i < 6; i++) { bot.clean(); bot.fling({ yaw: 0.35, pitch: 0.1 }); clod.step(200, 1 / 60, false); const a = performance.now(); clod.game.toMenu(); l.push(performance.now() - a) } return l.sort((a, b) => a - b)[3] })
await context.close()
if (!process.env.CDP) await browser.close()

// first, or a run compared with the last one of the same name is compared with itself
const old = against && existsSync(`${DIR}/${against}.json`) ? JSON.parse(readFileSync(`${DIR}/${against}.json`, 'utf8')) : null
mkdirSync(DIR, { recursive: true })
writeFileSync(`${DIR}/${name}.json`, JSON.stringify(out, null, 1))
const COLUMNS = { sim: 2, sim99: 1, simMax: 1, ask: 2, picture: 2, shadow: 2, all: 2, all99: 1, allMax: 1, kB: 0, draws: 0, pieces: 0, tris: 0 }
console.log(''.padEnd(9), ...Object.keys(COLUMNS).map((c) => c.padStart(old ? 13 : 9)))
for (const k of Object.keys(SCENES)) if (out[k]) console.log(k.padEnd(9), ...Object.entries(COLUMNS).map(([c, d]) => (old?.[k] ? `${old[k][c].toFixed(d)}>${out[k][c].toFixed(d)}` : out[k][c].toFixed(d)).padStart(old ? 13 : 9)))
for (const k of Object.keys(SCENES)) if (out[k]?.slow.length) console.log(`slow in ${k} (game+asking+drawing): ${out[k].slow.join(', ')}`)
console.log(`load ${old ? `${old.load}>` : ''}${out.load} ms, reset ${old?.reset ? `${old.reset.toFixed(0)}>` : ''}${out.reset?.toFixed(0)} ms`)
process.exit(0)
