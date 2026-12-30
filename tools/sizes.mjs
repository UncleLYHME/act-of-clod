// Every page on every size of screen: nothing cut off, on top of something else, too small to hit or too small to read.
// node tools/sizes.mjs [part of a size or page name ...]   pictures go to shots/sizes
import { mkdirSync } from 'node:fs'
import { launch, ready } from './browser.mjs'
import { SECRET_BONUS, SECRETS } from '../src/rules/secrets.ts'

/** [width, height, fingers, notch] */
const SIZES = {
  'tiny-upright': [320, 568, true], 'tiny-side': [568, 320, true], 'small-upright': [360, 640, true], 'small-side': [667, 375, true],
  'phone-upright': [402, 874, true, true], 'phone-side': [874, 402, true, true], 'large-upright': [440, 956, true, true], 'large-side': [956, 440, true, true],
  'compact-upright': [540, 720, true], 'compact-side': [720, 540, true], 'fold-upright': [716, 1000, true], 'fold-side': [1000, 716, true], 'tablet-upright': [820, 1180, true], 'tablet-side': [1180, 820, true],
  laptop: [1280, 720, false], desktop: [1920, 1080, false], big: [2560, 1440, false], ultrawide: [3440, 1440, false],
}
const FULL = `(() => { const { game } = clod, c = game.hud
  for (const [text, amount, cover] of [['Crumbs, front wall', 1240, 'building'], ['Family hatchback, somewhat used', 12850, 'motor'], ['Grand piano from the fourth floor', 128500, 'contents'], ['Portable toilet', 1100, 'street'], ['Upstairs window', 190, 'building'], ['Bystander, with hot dog', 900, 'people']]) c.line({ kind: 'cover', text, amount, cover, linked: true, chain: 9 })
  c.follow(0, () => null)
  Object.assign(game.state.fling.claim, { total: 1284500, chain: 12, bestChain: 12, chainLeft: 1.2 })
  // the longest there are, dealt for real, or the next step puts back whatever came up
  clod.save.dares = [{ what: 'street', n: 16 }, { what: 'rooms', n: 6 }, { what: 'people', n: 9 }]
  c.tally.hidden = false; c.tally.textContent = 'Fling 3 of 5. $128,450 banked'
  c.news('Local man seen again. Residents ask who keeps firing him.') })()`
const fling = "clod.game.toMenu(); clod.save.settings; bot.fling({ yaw: 0.05, pitch: 0.4 }); clod.step(40, 1 / 60, false); clod.game.town.life.notices; "
const roam = "clod.game.toMenu(); clod.game.play('roam'); clod.step(12, 1 / 60, false); "
const drive = roam + "clod.input.press('KeyC'); clod.input.release('KeyC'); bot.transfer(true); clod.step(32, 1 / 60, false); clod.game.guide.target = clod.game.guide.addresses[0]"
// A discovery can arrive with the map and pedals up, or in mid-air.
const longest = SECRETS.reduce((a, b) => a.title.length > b.title.length ? a : b)
// Hold it before the first draw. A slow renderer can take longer than
// the entire animation to reach SETTLE, which seeks to the visible frame.
const found = `clod.game.hud.toast(${JSON.stringify(longest.title)}, ${JSON.stringify(longest.note)}, ${SECRET_BONUS});
  document.querySelector('.toast.on').getAnimations()[0].pause()`
const handle = `;(() => {
  const { game, input } = clod, code = input.device === 'touch' ? 'TouchUse' : 'KeyE'
  game.guide.target = game.guide.addresses[0]
  input.press(code)
  input.release(code)
})()`
// A room payment can start a chain while the news and map are visible.
const linked = `(() => {
  const g = clod.game
  const claim = g.state.fling.claim
  g.hud.line(claim.feat('Inspection', 250))
  g.hud.line(claim.feat('Room', 170))
  Object.assign(claim, { chain: 4, chainLeft: 1.2 })
  g.hud.news("Police in pursuit of a van full of other people's money")
  clod.step(1, 1 / 60, false)
  const total = document.querySelector('.hud .total').textContent
  if (total !== '$' + claim.total.toLocaleString('en-US')) throw Error('total behind the receipt: ' + total + ' vs ' + claim.total)
})()`
const indoor = `(() => {
  const { game, step, THREE } = clod
  game.toMenu(); game.play('single'); step(3, 1 / 60, false)
  const b = game.town.buildings.find(b => b.spec.tenants === 'hotel')
  const bay = b.shell.bay(2 * b.structure.grid.cols)
  game.stroll(new THREE.Vector3(...b.to(b.spec.w / 2 - 1.35, bay.y0 + 0.19, -6.98)), -b.spec.ry - Math.PI / 2, false, () => {})
  step(38, 1 / 60, false)
})()`
const PAGES = {
  title: 'clod.game.toMenu()', play: "clod.game.toMenu(); document.querySelector('.doors .main').click()", goals: 'clod.game.toMenu(); clod.game.menus.goals(clod.save)', secrets: "clod.game.toMenu(); clod.game.menus.goals(clod.save, 'secrets')",
  news: "clod.game.toMenu(); document.querySelector('button.version').click()",
  store: "clod.game.toMenu(); clod.game.menus.shop(clod.save, 'hat')", settings: 'clod.game.toMenu(); clod.game.menus.settings(clod.save, () => {})',
  preferences: "clod.game.toMenu(); clod.game.menus.settings(clod.save, () => {}, true); document.querySelector('.radio footer button:last-child').click()", aim: "clod.game.toMenu(); clod.game.play('annual'); clod.step(4, 1 / 60, false)",
  walk: "clod.game.toMenu(); clod.game.play('single'); clod.step(3, 1 / 60, false); clod.input.press('KeyE'); clod.input.release('KeyE'); clod.step(20, 1 / 60, false)",
  roam,
  boarding: roam + handle,
  leaving: drive + handle,
  decision: roam + "clod.input.press('KeyR'); clod.input.release('KeyR')",
  indoor,
  linked: indoor + ';' + linked,
  floorplan: indoor + "; clod.input.press('KeyM'); clod.input.release('KeyM')",
  driving: drive,
  // Finishing the street directory adds a permanent line below the map.
  traffic: drive + ';clod.game.guide.count = clod.game.guide.addresses.length;' + linked,
  roadside: drive + ';clod.game.guide.start(clod.game.guide.courses[0]);' + linked + ';' + found,
  discovery: fling + FULL + ';' + found,
  places: roam + "clod.input.press('KeyM'); clod.input.release('KeyM'); clod.step(2, 1 / 60, false); document.querySelector('.atlas .places-button').click()",
  map: roam + "clod.input.press('KeyM'); clod.input.release('KeyM')",
  routes: roam + "clod.input.press('KeyM'); clod.input.release('KeyM'); clod.step(2, 1 / 60, false); document.querySelector('.routes-button').click()",
  flight: `${fling}${FULL}`, hold: `${fling}document.dispatchEvent(new Event('x')); clod.input.press('KeyP'); clod.step(2, 1 / 60, false); clod.input.release('KeyP')`, controls: "document.querySelector('[data-digit=\"3\"]').click()",
  claim: `(() => {
    const { game, step, input } = clod
    document.querySelector('[data-back]')?.click()
    document.querySelector('[data-digit="1"]')?.click()
    // Walking and driving share the flight state, but Enter only ends a launch.
    if (game.state.kind !== 'flight' || game.state.fling.strolling) {
      game.toMenu()
      bot.fling({ yaw: 0.35, pitch: 0.1 })
    }
    step(420, 1 / 60, false)
    if (game.state.kind === 'flight') { input.press('Enter'); step(2, 1 / 60, false); input.release('Enter') }
    step(70, 1 / 60, false)
  })()`,
}
/** Runs in the page. Says what is wrong with it. */
const AUDIT = (touch) => {
  const bad = new Set(), W = innerWidth, H = innerHeight, name = (e) => (e.className?.baseVal ?? e.className ?? '').split(' ').filter(Boolean).slice(0, 2).join('.') || e.tagName.toLowerCase(), say = (e) => `${name(e)} "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 22)}"`
  const seen = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && r.width > 1 && r.height > 1 && s.pointerEvents !== undefined }
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY + getComputedStyle(p).overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return p }
  const root = document.getElementById('ui')
  const form = root.querySelector('.form')
  if (form) {
    const footer = form.querySelector('footer').getBoundingClientRect()
    for (const item of form.querySelectorAll('output, .stamp')) {
      const r = item.getBoundingClientRect()
      if (r.bottom > footer.top || r.top < 0) bad.add(`scroll to read the result: ${say(item)}`)
    }
  }
  for (const e of root.querySelectorAll('*')) {
    if (!seen(e) || e.closest('svg') !== null && e.tagName !== 'svg') continue
    const r = e.getBoundingClientRect(), own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()), control = e.matches('button, input, select')
    if (e.matches('.pop, .bubble, .zone')) continue
    if (own || control) {
      if (r.left < -1 || r.right > W + 1) { if (!e.closest('.shop-page .shop-tabs')) bad.add(`off the side by ${Math.max(-r.left, r.right - W).toFixed(0)}: ${say(e)}`) }
      if ((r.top < -1 || r.bottom > H + 1) && !scroller(e)) bad.add(`off the end: ${say(e)}`)
      if (own && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === 'hidden') bad.add(`cut short: ${say(e)}`)
      if (own && parseFloat(getComputedStyle(e).fontSize) * (r.height && e.offsetHeight ? r.height / e.offsetHeight : 1) < (W > 1900 ? 13 : 11.5) && !e.closest('.part, svg')) bad.add(`tiny print ${parseFloat(getComputedStyle(e).fontSize).toFixed(1)}: ${say(e)}`)
    }
    if (touch && control && !e.closest('.part')) { const t = e.closest('label') ?? e, b = t.getBoundingClientRect(); if (Math.min(b.width, b.height) < 40) bad.add(`hard to hit ${b.width.toFixed(0)}x${b.height.toFixed(0)}: ${say(e)}`) }
  }
  const hud = [...root.querySelectorAll('.claim-slip, .right:not(.zone), .live, .toast.on, .meters, .street, .pin, .dials, .keys, .chain, .strip, .thumb, .stick.rest, .rest span, .fps, .car-handle')].filter(seen)
  const visible = selector => hud.find(e => e.matches(selector))
  const map = visible('.street'), speed = visible('.dials'), total = visible('.claim-slip')
  if (map) {
    const bounds = map.getBoundingClientRect(), receipt = total?.getBoundingClientRect()
    if (bounds.right < .8 * W || bounds.top > .2 * H) bad.add('map outside top right')
    if (!receipt || receipt.left > .2 * W || receipt.top > .2 * H) bad.add('total outside top left')
    if ((clod.game.moment?.kind === 'driving') !== !!speed) bad.add('speedometer does not match driver')
  }
  if (speed) {
    const r = speed.getBoundingClientRect()
    if (r.left > .2 * W || r.bottom < .8 * H) bad.add('speedometer outside bottom left')
  }
  if (!speed && visible('.thumb.gas, .thumb.lights')) bad.add('vehicle controls without a driver')
  for (const b of hud.filter(e => e.matches('.thumb'))) {
    const r = b.getBoundingClientRect()
    if (Math.min(r.width, r.height) < 44) bad.add('small touch control: ' + say(b))
  }
  for (const [i, a] of hud.entries()) for (const b of hud.slice(i + 1)) { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(), w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); const round = (e) => e.matches('.thumb') && getComputedStyle(e).borderRadius === '50%', apart = Math.hypot((p.left + p.right - q.left - q.right) / 2, (p.top + p.bottom - q.top - q.bottom) / 2); if (w > 3 && h > 3 && !(round(a) && round(b) && apart > (p.width + q.width) / 2 - 2)) bad.add(`${name(a)} on top of ${name(b)}`) }
  const controls = [...root.querySelectorAll('.menus button')].filter(seen), corner = controls.find((e) => e.matches('.version'))
  if (corner) {
    const p = corner.getBoundingClientRect()
    for (const e of controls) { const q = e.getBoundingClientRect(); if (e !== corner && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) bad.add(`under the version: ${say(e)}`) }
    // and there has to be a way there without a mouse
    const go = (key) => { for (const kind of ['keydown', 'keyup']) document.dispatchEvent(new KeyboardEvent(kind, { code: key, bubbles: true })) }
    for (let i = 0; i < 5; i++) go('ArrowDown')
    if (document.activeElement !== corner) go('ArrowRight')
    if (document.activeElement !== corner) bad.add(`the arrows stop at ${say(document.activeElement)}`)
    go('ArrowUp')
    if (document.activeElement === corner) go('ArrowLeft')
    if (document.activeElement === corner) bad.add('no way back from the version')
    // those were keys, and the game has put its keyboard hints up for them
    if (touch) dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))
  }
  // what most people came for should not have to be looked for
  for (const e of root.querySelectorAll('.menus .main:not(.ware *), .menus [data-back], .decision [data-confirm]')) { const r = e.getBoundingClientRect(); if (seen(e) && (r.bottom > H + 1 || r.top < -1)) bad.add(`has to be scrolled to: ${say(e)}`) }
  for (const s of root.querySelectorAll('.sheet, .sheet *')) if (s.scrollWidth > s.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(s).overflowX) && !s.matches('.shop-page .shop-tabs')) bad.add(`scrolls sideways: ${name(s)}`)
  return [...bad]
}

const want = process.argv.slice(2), sizeOf = Object.entries(SIZES).filter(([n]) => !want.some((w) => Object.keys(SIZES).some((k) => k.includes(w))) || want.some((w) => n.includes(w))), pages = Object.entries(PAGES).filter(([n]) => !want.some((w) => w in PAGES) || want.includes(n))
mkdirSync('shots/sizes', { recursive: true })
let wrong = 0
/** How to tell that a page is really there: an audit of nothing finds nothing wrong. */
const THERE = {
  title: '.menus .logo', play: '.setup-page', goals: '.clause-list', secrets: '.clause-list', news: '.sheet.panel', store: '.shop-page', settings: '.radio', preferences: '.preferences', hold: '.phone', controls: '.uses', claim: '.form',
  roam: '.hud .street', indoor: '.street.indoors canvas', floorplan: '.floor-plan', driving: '.hud.roaming .dials', map: '.atlas', places: '.atlas .map-symbol', routes: '.routes',
  boarding: '.car-handle', leaving: '.car-handle', decision: '.decision [data-confirm]',
  linked: '.hud.roaming .chain.on ~ .live.on',
  roadside: '.hud.roaming:has(.dials:not([hidden])):has(.tally:not([hidden])) .toast.on',
  discovery: '.hud.flying .toast.on',
  traffic: '.hud.roaming:has(.street.filed .pin:not([hidden])):has(.dials:not([hidden])) .chain.on ~ .live.on',
  aim: () => clod.game.state.kind === 'aim', walk: () => clod.game.state.kind === 'flight' && !!clod.game.state.fling.foot, flight: () => clod.game.state.kind === 'flight' && !document.querySelector('.menus .sheet'),
}
const there = (name) => (typeof THERE[name] === 'string' ? `!!document.querySelector('${THERE[name]}')?.checkVisibility()` : `(${THERE[name]})()`)
/** What the page looks like once everything has arrived, without waiting for it. What takes longer than a second is a notice or never ends: that is stopped 420 ms further on, while a notice is still up, and goes on from there once the picture is taken. */
const SETTLE = `(async () => {
  const frame = () => new Promise((done) => requestAnimationFrame(done)), been = window.been ??= new WeakMap()
  await frame()
  await frame()
  window.held = []
  for (const a of document.getAnimations()) {
    const at = (been.get(a) ?? 0) + 420
    been.set(a, at)
    const { endTime } = a.effect.getComputedTiming()
    if (at >= endTime || endTime <= 1000) a.finish()
    else { a.pause(); a.currentTime = at; held.push(a) }
  }
  await Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => 0))), new Promise((done) => setTimeout(done, 420))])
  await frame()
})()`
/** One town for every size with the same kind of hands. It is the building that takes the time. */
async function open(touch) {
  const browser = await launch()
  try {
    const context = await browser.newContext({ viewport: { width: 640, height: 360 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }), page = await context.newPage()
    page.setDefaultTimeout(90000)
    const phone = await context.newCDPSession(page)
    await ready(page, '?manual&q=low&blank')
    await page.evaluate('window.asNew = JSON.stringify(clod.save);window.asFramed = clod.game.rig.bookmark();0')
    return { browser, page, phone, touch }
  } catch (e) {
    await browser.close()
    throw e
  }
}
const queue = [...sizeOf]
await Promise.all(Array.from({ length: Math.min(Number(process.env.WORKERS ?? 5), queue.length) }, async () => {
  let town = null
  for (;;) {
    // the same hands again if there are any left, or it means another town
    const next = Math.max(0, queue.findIndex(([, o]) => o[2] === town?.touch)), [job] = queue.splice(next, 1)
    if (!job) break
    const [size, [width, height, touch, notch]] = job
    try {
      if (town?.touch !== touch) { await town?.browser.close(); town = null; town = await open(touch) }
      const { page, phone } = town
      await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: !notch ? { top: 0, bottom: 0, left: 0, right: 0 } : width > height ? { left: 62, right: 62, bottom: 20, top: 0 } : { top: 62, bottom: 34, left: 0, right: 0 } })
      await page.setViewportSize({ width, height })
      await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height])
      // off the phone first, or the town stays on hold
      await page.evaluate(`document.querySelector('.menus [data-back]')?.click(); document.querySelector('[data-digit="5"]')?.click(); document.querySelector('[data-confirm=menu]')?.click(); clod.step(2, 1 / 60, false); 0`)
      // nobody has been here before, on any size
      await page.evaluate('localStorage.clear();asFramed();clod.game.toMenu();Object.assign(clod.save, JSON.parse(asNew));bot.clean();clod.save.people.gary.cash=1284500;clod.save.lifetime=640000;localStorage.setItem("act-of-clod.upright", 1);0')
      // the pages are what matters: a big picture takes a computer without a graphics card for ever
      if (width > 1300) await page.evaluate(`clod.renderer.setPixelRatio(0.3); clod.post.plain.setSize(${Math.floor(width * 0.3)}, ${Math.floor(height * 0.3)}); clod.post.soft.size(${Math.floor(width * 0.3)}, ${Math.floor(height * 0.3)}, 0.3); 0`)
      for (const [name, go] of pages) {
        // out of the store by the door, or the camera stays there. Before anything else: on hold nobody would pose again
        await page.evaluate('if (clod.game.browsing) clod.game.browse(null)')
        if (name === 'controls' && !pages.some(([n]) => n === 'hold')) await page.evaluate(PAGES.hold + ';0')
        await page.evaluate(go + ';clod.step(2, 1 / 60, true);0')
        if (!await page.evaluate(there(name))) throw new Error(`${name} did not open`)
        await page.evaluate('bot.pictures()')
        await page.evaluate(SETTLE)
        if (name === 'roadside' || name === 'discovery') {
          const shown = await page.evaluate(() => document.querySelector('.toast.on strong')?.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
          if (!shown) throw Error(`${name} hid the discovery`)
        }
        const bad = await page.evaluate(`(${AUDIT})(${touch})`)
        wrong += bad.length
        if (bad.length) console.log(`${size} ${name}\n   ${bad.slice(0, 9).join('\n   ')}${bad.length > 9 ? `\n   and ${bad.length - 9} more` : ''}`)
        await page.screenshot({ path: `shots/sizes/${name}-${size}.png` })
        await page.evaluate('for (const a of held) a.play()')
        if (name === 'decision') await page.evaluate("document.querySelector('.decision [data-back]').click(); clod.step(2, 1 / 60, false)")
        if (['map', 'places', 'floorplan', 'routes'].includes(name)) await page.evaluate("document.querySelector('.atlas [data-back]').click(); clod.step(2, 1 / 60, false)")
      }
    } catch (e) {
      wrong++
      console.log('FAIL', size, e.message.split('\n')[0])
      // whatever broke it should not break the next one as well
      await town?.browser.close()
      town = null
    }
  }
  await town?.browser.close()
}))
console.log(wrong ? `${wrong} things wrong` : `PASS ${sizeOf.length} sizes, ${pages.length} pages`)
process.exit(wrong ? 1 : 0)
