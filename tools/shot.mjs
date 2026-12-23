// node tools/shot.mjs <name> <js> [<name> <js> ...]   run JS in the page, then save shots/<name>.png
import { open } from './browser.mjs'

const steps = process.argv.slice(2)
const { browser, page, errors } = await open(process.env.QUERY ?? '?manual&q=mid')
for (let i = 0; i < steps.length; i += 2) {
  const out = await page.evaluate(steps[i + 1] ?? '0')
  if (out !== undefined) console.log(steps[i], JSON.stringify(out))
  await page.screenshot({ path: `shots/${steps[i]}.png` })
}
for (const e of errors) console.log('ERROR', e)
await browser.close()
