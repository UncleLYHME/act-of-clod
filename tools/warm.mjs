// Keeps a page with the town already built, so that nobody has to wait for one: `pnpm warm`, and leave it running.
// Everything that uses open() in browser.mjs asks here first. A page is used once, and thrown away when the game changes. COLD=1 does without.
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, connect } from 'node:net'
import { availableParallelism, freemem, loadavg, tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { ARGS, BASE } from './browser.mjs'
import { placeNow } from './places.mjs'
import { ROOT, SOCKET } from './spare.mjs'

/** Kinds of page to keep, one of each: the ones asked for last. */
const KINDS = 2, IDLE = 30 * 60000
const kinds = new Map(), pages = new Set(), loads = new Set()
let lent = 0, busy = Date.now(), stopping = false

const TOKEN = `${ROOT}shots/warm.id`, me = randomUUID()
const get = (url) => fetch(url, { signal: AbortSignal.timeout(3000) })
/** Changes whenever the game at this address does. Null if nobody can tell: no answer, or a dev server for some other copy of the game. */
async function stamp(base) {
  try {
    const html = await (await get(`${base}/`)).text(), sum = createHash('sha1').update(html)
    // a build has the hash of everything in the names of its files; a dev server only has the files, and they have to be these
    if (html.includes('/@vite/client')) {
      if ((await (await get(`${base}/@fs${TOKEN}`)).text()) !== me) return null
      const files = ['src', 'public'].flatMap((d) => readdirSync(ROOT + d, { recursive: true }).map((f) => `${d}/${f}`))
      for (const f of [...files.sort(), ...readdirSync(ROOT).filter((f) => f.startsWith('vite.')).sort(), 'index.html', 'package.json', 'pnpm-lock.yaml']) { const s = statSync(ROOT + f); sum.update(`${f} ${s.mtimeMs} ${s.size}\n`) }
    }
    return sum.digest('hex')
  } catch {
    return null
  }
}

/** On the list until it is really gone, or stop() would leave before that. Twice does no harm. */
const bin = async (page) => {
  if (!page) return
  await page.context?.close().catch(() => undefined)
  rmSync(page.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  pages.delete(page)
}
async function load({ base, query }) {
  const made = await stamp(base)
  if (!made || stopping) return null
  // loading is work like any other. Once it is there it only waits, and whoever borrows it brings a place
  const leave = await placeNow()
  if (!leave) return null
  const errors = [], it = { dir: mkdtempSync(join(tmpdir(), 'clod-warm-')), errors, made }
  pages.add(it)
  try {
    // no viewport of our own: whoever borrows the page brings one
    it.context = await chromium.launchPersistentContext(it.dir, { channel: 'chrome', headless: true, viewport: null, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, args: [...ARGS, '--window-size=1280,720', '--remote-debugging-port=0'] })
    if (stopping) throw new Error('stopping')
    const page = it.context.pages()[0]
    page.on('pageerror', (e) => errors.push(e.stack ?? e.message))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)) })
    await page.goto(`${base}/${query}`)
    await page.waitForFunction('document.documentElement.dataset.ready', null, { timeout: 60000 })
    const [port, path] = readFileSync(join(it.dir, 'DevToolsActivePort'), 'utf8').split('\n')
    it.endpoint = `ws://127.0.0.1:${port}${path}`
    return it
  } catch (e) {
    console.log('could not load', query, e.message.split('\n')[0])
    await bin(it)
    return null
  } finally {
    leave()
  }
}
const nameOf = ({ base, query }) => `${base} ${query}`
/** Get one ready, unless somebody is using one or the computer has better things to do. */
const fill = (kind) => {
  if (stopping || lent || kind.page || kinds.get(nameOf(kind)) !== kind || loadavg()[0] > 2 * availableParallelism() || freemem() < 3 * 2 ** 30) return
  const page = kind.page = load(kind)
  loads.add(page)
  void page.then((p) => {
    loads.delete(page)
    if (p) console.log('ready', kind.query)
    else if (kind.page === page) kind.page = null
  })
}
const empty = async (kind) => { const page = kind.page; kind.page = null; await bin(await page) }

async function lend({ base, query }, line, loan) {
  const gone = new Promise((done) => (line.destroyed ? done() : line.once('close', done))), key = nameOf({ base, query }), kind = kinds.get(key) ?? { base, query, page: null }
  // from here on nothing else is loaded until this one is back
  lent++
  kinds.delete(key)
  kinds.set(key, kind)
  for (const [k, old] of kinds) if (kinds.size > KINDS) { kinds.delete(k); void empty(old) }
  const coming = kind.page
  kind.page = null
  let page = null
  try {
    page = await coming
    const fresh = page && page.made === await stamp(base)
    if (fresh) loan.page = page
    if (!line.destroyed) line.write(JSON.stringify(fresh ? { endpoint: page.endpoint } : null) + '\n')
    await gone
  } finally {
    await bin(page)
    lent--
    busy = Date.now()
    fill(kind)
  }
}

mkdirSync(`${ROOT}shots`, { recursive: true })
if (await new Promise((done) => connect(SOCKET).on('connect', function () { this.destroy(); done(true) }).on('error', () => done(false)))) {
  console.log('Somebody is keeping pages warm already')
  process.exit(0)
}
rmSync(SOCKET, { force: true })
writeFileSync(TOKEN, me)
/** Everything the page has complained about up to now. It answers a question of ours first, so nothing is still on its way. */
const tell = async ({ page }, line) => {
  await page?.context.pages()[0].evaluate('0').catch(() => undefined)
  if (!line.destroyed) line.write(JSON.stringify(page?.errors ?? null) + '\n')
}
const server = createServer((line) => {
  const loan = {}
  let said = ''
  line.on('error', () => undefined).on('data', (d) => { said += d; if (said.endsWith('\n')) { const q = JSON.parse(said); said = ''; void (q === 'errors' ? tell(loan, line) : lend(q, line, loan)) } })
}).listen(SOCKET)
const stop = async () => {
  if (stopping) return
  stopping = true
  server.close()
  await Promise.all([...pages].map(bin))
  await Promise.all(loads)
  await Promise.all([...pages].map(bin))
  process.exit(0)
}
process.on('SIGINT', stop).on('SIGTERM', stop).on('SIGHUP', stop)

const first = { base: BASE, query: '?manual&q=low&blank', page: null }
kinds.set(nameOf(first), first)
fill(first)
console.log(`Keeping a page of ${BASE} warm. Stops by itself after half an hour without work.`)
const seen = new Map()
while (!stopping) {
  await new Promise((next) => setTimeout(next, 2000))
  if (!lent && Date.now() - busy > IDLE) await stop()
  for (const kind of [...kinds.values()]) {
    const now = await stamp(kind.base), before = seen.get(kind.base), page = kind.page
    seen.set(kind.base, now)
    // somebody is still typing
    if (now !== before) continue
    const made = (await page)?.made
    if (kind.page !== page) continue
    if (made && made !== now) await empty(kind)
    fill(kind)
  }
}
