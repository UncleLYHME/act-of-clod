// The other end of tools/warm.mjs: asks it for a page that has loaded already.
import { existsSync } from 'node:fs'
import { connect } from 'node:net'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

export const ROOT = fileURLToPath(new URL('../', import.meta.url)), SOCKET = `${ROOT}shots/warm.sock`

/** A line to the keeper. A page is ours for as long as it stays open, so it is given back however we end. */
const dial = () => new Promise((done) => {
  const line = connect(SOCKET)
  line.on('error', () => done(null)).on('connect', () => done(line))
})
/** One question, one answer. Null if the line goes dead first. */
const ask = (line, question) => new Promise((done) => {
  let said = ''
  const end = (answer) => { line.setTimeout(0); line.off('data', hear).off('close', none).off('timeout', none); done(answer) }
  const none = () => end(null), hear = (d) => { said += d; if (said.endsWith('\n')) end(JSON.parse(said)) }
  line.on('data', hear).on('close', none).on('timeout', none).setTimeout(60000)
  line.write(JSON.stringify(question) + '\n')
})

/** A page nobody has used, loaded beforehand. Null if there is none to be had, and then you start your own. `listen` hears about errors from the first moment. */
export async function borrow(base, query, { width, height }, listen) {
  const asked = new URLSearchParams(query)
  // a game that runs by itself would have been running all the time it was kept
  if (process.env.COLD || !asked.has('manual') || !existsSync(SOCKET)) return null
  const line = await dial()
  if (!line) return null
  const spare = await ask(line, { base, query })
  if (!spare) { line.destroy(); return null }
  let browser, timer
  const fit = async () => {
    browser = await chromium.connectOverCDP(spare.endpoint, { timeout: 15000 })
    const page = browser.contexts()[0].pages()[0], errors = []
    listen(page, errors)
    await page.setViewportSize({ width, height })
    // the screen changes a moment after the window, and how sharp the picture is goes by the screen
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h && screen.width === w && screen.height === h, [width, height])
    // the title makes room above itself on a tall window, but only looks when it opens. The lens only looks when time passes, so let none pass
    await page.evaluate('{ const { rig, menus } = clod.game; clod.post.resize(); menus.act.aside(innerHeight > innerWidth); rig.finish(rig.lens, 0) }')
    // a canvas that changes size goes blank, which is what `&blank` asks for anyway
    if (!asked.has('blank')) await page.evaluate('new Promise((done, fail) => requestAnimationFrame(() => { try { done(clod.post.render(0)) } catch (e) { fail(e) } }))')
    // what went wrong before we were listening, only asked for now that we are. Some of it we may have heard as well
    const before = await ask(line, 'errors')
    if (!before) throw new Error('the keeper is gone')
    errors.unshift(...before.filter((e) => !errors.includes(e)))
    return { page, errors }
  }
  try {
    const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('too slow')), 30000) }), ready = await Promise.race([fit(), late])
    const leave = browser.close.bind(browser)
    browser.close = async () => { await leave(); line.destroy() }
    return { browser, ...ready }
  } catch {
    // letting go closes that Chrome
    line.destroy()
    return null
  } finally {
    clearTimeout(timer)
  }
}
