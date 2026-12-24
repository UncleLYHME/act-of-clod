// Plays the real game in headless Chrome. See tools/cases for what it plays.
// node tools/e2e.mjs [name or start of a name ...]   needs `pnpm dev` running
import { open } from './browser.mjs'
import cars from './cases/cars.mjs'
import fair from './cases/fair.mjs'
import foot from './cases/foot.mjs'
import landmarks from './cases/landmarks.mjs'
import life from './cases/life.mjs'
import people from './cases/people.mjs'
import secrets from './cases/secrets.mjs'
import shop from './cases/shop.mjs'
import solid from './cases/solid.mjs'
import speed from './cases/speed.mjs'
import town from './cases/town.mjs'
import weather from './cases/weather.mjs'

const only = process.argv.slice(2)
const queue = [...solid, ...fair, ...foot, ...people, ...cars, ...life, ...shop, ...town, ...weather, ...landmarks, ...secrets, ...speed].filter((c) => !only.length || only.some((o) => c.name.startsWith(o)))
let failed = 0

const WORKERS = Number(process.env.WORKERS ?? 7)
// nothing played is not a pass
if (!queue.length || !Number.isInteger(WORKERS) || WORKERS < 1) {
  console.error(queue.length ? 'WORKERS has to be 1 or more' : `No case starts with ${only.join(' or ')}`)
  process.exit(2)
}
async function worker() {
  let session = null, last = 'nothing'
  for (let c = queue.shift(); c; c = queue.shift()) {
    session ??= await open(`?manual&q=low&blank${process.env.ARGS ?? ''}`, { width: 320, height: 180 })
    const { page, errors } = session, t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)}s`
    try {
      await page.evaluate('bot.clean()')
      const out = await page.evaluate(c.js)
      if (errors.length) throw new Error(errors.join(' | '))
      console.log('PASS', c.name, took(), JSON.stringify(out))
    } catch (e) {
      failed++
      console.log('FAIL', c.name, took(), `after ${last}:`, e.message.split('\n')[0])
      // whatever broke it should not break the next one as well
      await session.browser.close()
      session = null
    }
    last = c.name
  }
  await session?.browser.close()
}
await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, worker))
process.exit(failed ? 1 : 0)
