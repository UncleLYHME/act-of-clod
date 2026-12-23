import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

export const BASE = process.env.BASE ?? 'http://localhost:5260'

/** Headless Chrome on the game with the loop stopped. Page errors are collected in `errors`. */
export async function open(query = '?manual', viewport = { width: 1280, height: 720 }) {
  mkdirSync('shots', { recursive: true })
  const gpu = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--no-sandbox', ...gpu] })
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(240000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)) })
  await page.goto(`${BASE}/${query}`)
  await page.waitForFunction('document.documentElement.dataset.ready', null, { timeout: 240000 }).catch((e) => { throw new Error([e.message, ...errors].join('\n')) })
  await page.evaluate(readFileSync(new URL('./bot.js', import.meta.url), 'utf8'))
  return { browser, page, errors }
}
