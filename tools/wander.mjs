// Lets somebody loose in the town on foot, with no idea where they are going. Prints what they earned, and anything that should not have happened.
// node tools/wander.mjs [seconds of game time per walk]
import { open } from './browser.mjs'
import { STUDIO } from '../src/world/layout.ts'

const SECONDS = Number(process.argv[2] ?? 40), WORKERS = Number(process.env.WORKERS ?? 6)
if (!Number.isInteger(WORKERS) || WORKERS < 1) throw Error('Bad worker count')
const starts = [[2.7, 15.5, 50], [0, 1, 30], [0, 1, 8], [-20, 1, 6], [22, 1, 6], [0, 1, -30], [25, 1, -50], [-25, 1, -50], [0, 1, -70], [-7, 1, -75], [34, 1, 20], [-34, 1, 20],
  [-83, 1, 25], [83, 1, -55], [25, 1, -148], [-25, 1, 108]]
const results = [], errors = []
async function worker(index) {
  const session = await open('?manual&q=low&blank', { width: 320, height: 180 })
  for (const [i, from] of starts.entries()) {
    if (i % WORKERS !== index) continue
    results.push(await session.page.evaluate(([from, seconds, seed, town]) => {
      const { game, step, input, THREE } = clod, w = game.walker, rnd = (() => { let a = seed * 9301 + 7; return () => (a = (a * 16807) % 2147483647) / 2147483647 })()
      bot.clean()
      game.town.life.wild = true
      game.play('single')
      step(2, 1 / 60, false)
      game.stroll(new THREE.Vector3(...from), rnd() * 6.28, false, () => {})
      const f = game.state.fling, bad = [], seen = { up: 0, down: 0, stuck: 0, longest: 0, far: 0, high: 0 }, was = w.pos.clone(), t0 = performance.now()
      let turn = 0, still = 0, walking = true
      input.press('KeyW')
      for (let n = 0; n < seconds * 60; n++) {
        if (n % 50 === 0) turn = rnd() < 0.3 || still > 40 ? (rnd() - 0.5) * 6 : (rnd() - 0.5) * 1.2
        game.rig.yaw += turn / 50
        if (n % 170 === 0) (rnd() < 0.6 ? input.press('ShiftLeft') : input.release('ShiftLeft'))
        if (rnd() < 0.012) { input.press('Space'); input.release('Space') }
        if (rnd() < 0.0016) { input.press('KeyF'); input.release('KeyF') }
        step(1, 1 / 60, false)
        const p = game.ragdoll.position(new THREE.Vector3())
        if (![p.x, p.y, p.z].every(Number.isFinite)) { bad.push(`lost at ${n}`); break }
        if (p.y < -0.4) bad.push(`under the ground at ${p.toArray().map((v) => v.toFixed(1))}`)
        if (Math.hypot(p.x / town.rx, (p.z - town.z) / town.rz) > 1.01) bad.push(`off the map at ${p.toArray().map((v) => v.toFixed(1))}`)
        if (bad.length > 3) break
        f.foot ? seen.up++ : seen.down++
        still = f.foot && w.pos.distanceTo(was) < 0.008 ? still + 1 : 0
        if (still) seen.stuck++
        seen.longest = Math.max(seen.longest, still)
        // flying does not count, nor does where they came down
        seen.far += f.foot && walking ? w.pos.distanceTo(was) : 0
        walking = f.foot !== null
        seen.high = Math.max(seen.high, p.y)
        was.copy(w.pos)
      }
      input.keys.clear()
      const end = bot.pos(), out = { from, end, total: f.claim.total, lines: f.claim.lines.length, hurt: f.claim.hurt.size, walked: Math.round(seen.far), up: Math.round((seen.up / (seen.up + seen.down)) * 100) + '%', stuck: +(seen.stuck / 60).toFixed(1), longest: +(seen.longest / 60).toFixed(1), high: +seen.high.toFixed(1), ms: +((performance.now() - t0) / (seconds * 60)).toFixed(2), bad }
      f.finish()
      step(2, 1 / 60, false)
      return out
    }, [from, SECONDS, i + 1, STUDIO]))
  }
  errors.push(...session.errors)
  await session.browser.close()
}
await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i)))
for (const r of results) console.log(JSON.stringify(r))
console.log({ perMinute: Math.round((results.reduce((a, r) => a + r.total, 0) / results.length / SECONDS) * 60), wrong: results.flatMap((r) => r.bad).length })
for (const e of new Set(errors)) console.log('ERROR', e)
process.exit(errors.length || results.some((r) => r.bad.length) ? 1 : 0)
