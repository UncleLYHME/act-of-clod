// The other end of tools/warm.mjs: asks it for a page that has loaded already.
import { existsSync } from 'node:fs'
import { connect } from 'node:net'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

export const ROOT = fileURLToPath(new URL('../', import.meta.url)), SOCKET = `${ROOT}shots/warm.sock`

/** One question, one answer. The page is ours for as long as the line stays open, so it is given back however we end. */
const ask = (question) => new Promise((done) => {
  const line = connect(SOCKET)
  let said = ''
  const none = () => { line.destroy(); done(null) }
  line.setTimeout(60000, none)
  line.on('error', none).on('close', () => done(null)).on('connect', () => line.write(JSON.stringify(question) + '\n'))
  line.on('data', (d) => {
    said += d
    if (!said.endsWith('\n')) return
    const answer = JSON.parse(said)
    if (!answer) return none()
    line.setTimeout(0)
    done({ ...answer, line })
  })
})

/** A page nobody has used, loaded beforehand. Null if there is none to be had, and then you start your own. `listen` hears about errors from the first moment. */
export async function borrow(base, query, { width, height }, listen) {
  const asked = new URLSearchParams(query)
  // a game that runs by itself would have been running all the time it was kept
  if (process.env.COLD || !asked.has('manual') || !existsSync(SOCKET)) return null
  const spare = await ask({ base, query })
  if (!spare) return null
  let browser, timer
  const fit = async () => {
    browser = await chromium.connectOverCDP(spare.endpoint, { timeout: 15000 })
    const page = browser.contexts()[0].pages()[0], { errors } = spare
    listen(page, errors)
    await page.setViewportSize({ width, height })
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height])
    // a canvas that changes size goes blank, which is what `&blank` asks for anyway
    if (!asked.has('blank')) await page.evaluate('new Promise((done, fail) => requestAnimationFrame(() => { try { done(clod.post.render(0)) } catch (e) { fail(e) } }))')
    return { page, errors }
  }
  try {
    const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('too slow')), 30000) }), ready = await Promise.race([fit(), late])
    const leave = browser.close.bind(browser)
    browser.close = async () => { await leave(); spare.line.destroy() }
    return { browser, ...ready }
  } catch {
    // letting go closes that Chrome
    spare.line.destroy()
    return null
  } finally {
    clearTimeout(timer)
  }
}
