// Throws the claimant at the town from many angles without drawing. Prints balance and simulation cost.
// node tools/sweep.mjs [--all]
import { open } from './browser.mjs'

const WORKERS = 6
// every other shot of the full grid, unless asked for all of it: a minute instead of two
const all = process.argv.includes('--all')
const yaws = [-0.42, -0.28, -0.17, -0.08, 0, 0.08, 0.17, 0.24, 0.42]
const shots = [0.7, 1].flatMap((pull) => [-0.15, 0.05, 0.2, 0.36, 0.6].flatMap((pitch) => yaws.map((yaw) => ({ pull, pitch, yaw })))).filter((_, i) => all || i % 2 === 0)

const results = []
const errors = []

async function worker(index) {
  const session = await open('?manual&q=low&blank', { width: 320, height: 180 })
  for (const shot of shots.filter((_, i) => i % WORKERS === index)) {
    const result = await session.page.evaluate((o) => {
      // as if it were the first: bandages and bruises pay
      bot.clean()
      bot.fling(o)
      const started = performance.now()
      const r = bot.finish()
      return { ...o, ...r, ms: (performance.now() - started) / (r.seconds * 60) }
    }, shot)
    results.push(result)
  }
  errors.push(...session.errors)
  await session.browser.close()
}
await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i)))

results.sort((a, b) => b.total - a.total)
for (const r of results.slice(0, 14)) {
  console.log(`$${r.total}  pull ${r.pull} pitch ${r.pitch} yaw ${r.yaw}  ${r.seconds}s chain ${r.chain} hurt ${r.hurt} lines ${r.lines}  ${r.marks.join()}  ${r.at.join()}`)
}
const totals = results.map((r) => r.total).sort((a, b) => a - b)
const quantile = (q) => totals[Math.floor(q * (totals.length - 1))]
const marks = {}
for (const m of results.flatMap((r) => r.marks)) marks[m] = (marks[m] ?? 0) + 1
console.log({
  flings: results.length,
  min: quantile(0), p25: quantile(0.25), median: quantile(0.5), p75: quantile(0.75), max: quantile(1),
  simMsPerFrame: results.reduce((a, r) => a + r.ms, 0) / results.length,
  longest: Math.max(...results.map((r) => r.seconds)),
  lost: results.filter((r) => r.state !== 'claim' || r.at.some((v) => !Number.isFinite(v)) || r.at[1] < -0.5).length,
  marks,
})
for (const e of new Set(errors)) console.log('ERROR', e)
