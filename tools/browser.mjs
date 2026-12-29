import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { place } from './places.mjs'
import { borrow } from './spare.mjs'

export const BASE = process.env.BASE ?? 'http://localhost:5260'

const graphics = process.env.CLOD_GPU === 'vulkan'
  ? ['--enable-gpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface']
  : process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
export const ARGS = ['--mute-audio', '--ignore-gpu-blocklist', '--no-sandbox', ...graphics]
const BOT = new URL('./bot.js', import.meta.url)
const listen = (page, errors) => {
  page.setDefaultTimeout(240000)
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)) })
}

/** Goes to the game, waits until it is there and brings the bot along. Says how many milliseconds the game took. */
export async function ready(page, query = '?manual', errors = []) {
  const t0 = Date.now()
  // Point the same walks and frame checks at the packaged browser file.
  await page.goto(BASE.startsWith('file:') ? BASE + query : `${BASE}/${query}`)
  await page.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 240000 }).catch((e) => { throw new Error([e.message, ...errors].join('\n')) })
  const took = Date.now() - t0
  await page.evaluate(readFileSync(BOT, 'utf8'))
  return took
}

/** Let the first 3D frame or a phone rotation reach the compositor
 * before the shorter timeout for finding and tapping a button starts. */
export async function painted(page) {
  await page.waitForFunction(async () => {
    await document.fonts.ready
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    return true
  }, null, { timeout: 30000 })
}

/** Headless Chrome in a place that is already ours, which is given back when it closes. */
async function start(leave, more = []) {
  try {
    const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...ARGS, ...more] })
    browser.once('disconnected', leave)
    return browser
  } catch (e) {
    leave()
    throw e
  }
}
/** Headless Chrome, as soon as there is room for one more. */
export const launch = async (...more) => start(await place(), more)

/** Headless Chrome on the game with the loop stopped, from `pnpm warm` if that is running. Page errors are collected in `errors`. */
export async function open(query = '?manual', viewport = { width: 1280, height: 720 }) {
  mkdirSync('shots', { recursive: true })
  // a page that is only kept takes no place, but somebody using it does
  const leave = await place(), warm = await borrow(BASE, query, viewport, listen), browser = warm?.browser ?? await start(leave)
  if (warm) {
    browser.once('disconnected', leave)
    // it may have gone while it was handed over, and it only says so once
    if (!browser.isConnected()) leave()
  }
  try {
    if (warm) {
      await warm.page.evaluate(readFileSync(BOT, 'utf8'))
      return warm
    }
    const page = await browser.newPage({ viewport }), errors = []
    listen(page, errors)
    await ready(page, query, errors)
    return { browser, page, errors }
  } catch (e) {
    await browser.close()
    throw e
  }
}
