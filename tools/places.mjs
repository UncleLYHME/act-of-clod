// How many Chromes may be at work on this computer at once, whoever starts them.
import { createServer } from 'node:net'
import { availableParallelism, totalmem } from 'node:os'

/** Without a graphics card each one draws on every core there is and takes 1.5 GB, and with too many of them good tests run out of time. */
const ROOM = Number(process.env.CHROMES ?? Math.max(1, Math.min(12, Math.floor(availableParallelism() / 2), Math.floor(totalmem() / 2 ** 31))))
if (!Number.isInteger(ROOM) || ROOM < 1) throw new Error('CHROMES has to be 1 or more')
/** A place is a port that somebody listens on: the system gives it back however its owner ends. */
const FIRST = 5270
const claim = (port) => new Promise((done, fail) => {
  const s = createServer()
  s.once('error', (e) => (e.code === 'EADDRINUSE' ? done(null) : fail(e)))
  s.listen({ port, host: '127.0.0.1', exclusive: true }, () => done(s.unref()))
})

/** A place if there is one now, or null. Call what you get to give it back. */
export async function placeNow() {
  for (let i = 0; i < ROOM; i++) {
    const s = await claim(FIRST + i)
    if (s) return () => void s.close()
  }
  return null
}
/** A place, as soon as there is one. */
export async function place() {
  for (let told = false; ; told = true) {
    const leave = await placeNow()
    if (leave) return leave
    if (!told) console.error(`${ROOM} Chromes are at work already. Waiting for one of them to finish.`)
    await new Promise((next) => setTimeout(next, 500))
  }
}
