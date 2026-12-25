import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { borrow } from './spare.mjs'

export const BASE = process.env.BASE ?? 'http://localhost:5260'

export const ARGS = ['--mute-audio', '--ignore-gpu-blocklist', '--no-sandbox', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])]
const BOT = new URL('./bot.js', import.meta.url)
const listen = (page, errors) => {
  page.setDefaultTimeout(240000)
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)) })
}

/** Goes to the game, waits until it is there and brings the bot along. Says how many milliseconds the game took. */
export async function ready(page, query = '?manual', errors = []) {
  const t0 = Date.now()
  await page.goto(`${BASE}/${query}`)
  await page.waitForFunction('document.documentElement.dataset.ready', null, { timeout: 240000 }).catch((e) => { throw new Error([e.message, ...errors].join('\n')) })
  const took = Date.now() - t0
  await page.evaluate(readFileSync(BOT, 'utf8'))
  return took
}

/** Headless Chrome on the game with the loop stopped, from `pnpm warm` if that is running. Page errors are collected in `errors`. */
export async function open(query = '?manual', viewport = { width: 1280, height: 720 }) {
  mkdirSync('shots', { recursive: true })
  const warm = await borrow(BASE, query, viewport, listen)
  if (warm) {
    await warm.page.evaluate(readFileSync(BOT, 'utf8'))
    return warm
  }
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ARGS })
  const page = await browser.newPage({ viewport }), errors = []
  listen(page, errors)
  await ready(page, query, errors)
  return { browser, page, errors }
}
