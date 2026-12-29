// Plays the real game in headless Chrome. See tools/cases for what it plays.
// node tools/e2e.mjs [--failed] [name or start of a name ...]   needs `pnpm dev` running
// --failed plays only what did not pass the last time it was asked for, which includes what a run that was cut short never got to
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { BASE, open } from './browser.mjs'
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
import tidy from './cases/tidy.mjs'
import town from './cases/town.mjs'
import weather from './cases/weather.mjs'

/** One empty file for every case that still has to pass at this address, so that two runs at once, or one that is killed, cannot spoil the list. */
const OWED = `shots/owed/${encodeURIComponent(BASE)}`
mkdirSync(OWED, { recursive: true })
const owe = (name) => writeFileSync(`${OWED}/${name}`, '')

const args = process.argv.slice(2), again = args.includes('--failed'), only = args.filter((a) => a !== '--failed'), due = new Set(readdirSync(OWED))
const queue = [...solid, ...fair, ...foot, ...people, ...cars, ...life, ...shop, ...town, ...weather, ...landmarks, ...tidy, ...secrets, ...speed].filter((c) => (!only.length || only.some((o) => c.name.startsWith(o))) && (!again || due.has(c.name)))
let failed = 0

const WORKERS = Number(process.env.WORKERS ?? 7)
// nothing played is not a pass
if (!queue.length || !Number.isInteger(WORKERS) || WORKERS < 1) {
  console.error(queue.length ? 'WORKERS has to be 1 or more' : again ? 'Nothing is waiting to be played again' : `No case starts with ${only.join(' or ')}`)
  process.exit(2)
}
for (const c of queue) owe(c.name)
async function worker() {
  let session = null, last = 'nothing'
  for (let c = queue.shift(); c; c = queue.shift()) {
    session ??= await open(`?manual&q=low&blank${process.env.ARGS ?? ''}`, { width: 320, height: 180 })
    const { page, errors } = session, t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)}s`
    // Other tabs can change the renderer through a storage event.
    // Restoring the old save here doesn't notify the tab that wrote it.
    let retire = c.retire
    try {
      await page.evaluate('bot.clean()')
      const out = await page.evaluate(c.js)
      if (errors.length) throw new Error(errors.join(' | '))
      rmSync(`${OWED}/${c.name}`, { force: true })
      console.log('PASS', c.name, took(), JSON.stringify(out))
    } catch (e) {
      failed++
      owe(c.name)
      console.log('FAIL', c.name, took(), `after ${last}:`, e.message.split('\n')[0])
      retire = true
    }
    if (retire) {
      await session.browser.close()
      session = null
    }
    last = c.name
  }
  await session?.browser.close()
}
await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, worker))
process.exit(failed ? 1 : 0)
