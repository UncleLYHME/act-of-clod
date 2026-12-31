import '@fontsource/bowlby-one'
import '@fontsource/courier-prime/400.css'
import '@fontsource/courier-prime/700.css'
import '@fontsource-variable/nunito'
import './ui/style.css'
import './ui/hold.css'
import './ui/shop.css'
import './ui/settings.css'
import './ui/fit.css'
import './ui/street.css'
import './ui/city-map.css'
import './ui/folio.css'
import './ui/driving.css'
import './ui/workshop.css'
import * as THREE from 'three'
import { hurry } from './core/breathe.ts'
import { clamp } from './core/math.ts'
import { Sound } from './audio/sound.ts'
import { outfitOf } from './actor/outfits.ts'
import { currentPad, Input, type Device } from './core/input.ts'
import { Arrears, Beat, breather, Pace } from './core/pace.ts'
import { storageWarning } from './ui/preferences.ts'
import { loadSave, firstVisit, storeSave, type Settings, type Setup } from './core/save.ts'
import { Game } from './game/game.ts'
import { Hold } from './game/hold.ts'
import { Photos } from './game/photos.ts'
import { Post } from './gfx/post.ts'
import { build, type Quality } from './gfx/tier.ts'
import { cracks, surfaceUniforms } from './gfx/surface.ts'
import { RAPIER } from './physics/physics.ts'
import { Hud } from './ui/hud.ts'
import { Loading } from './ui/loading.ts'
import { Menus } from './ui/menus.ts'
import { Navigator } from './ui/navigate.ts'
import { TouchPad } from './ui/touch.ts'
import { layDown, turnFirst } from './ui/turn.ts'

const need = <T extends Element>(id: string, type: new () => T): T => {
  const e = document.getElementById(id)
  if (!(e instanceof type)) throw new Error(`Missing #${id}`)
  return e
}

const loading = new Loading()

/** Signs are painted once, so their font is worth a short wait, but never the game. The page swaps its own in whenever they arrive. */
const fonts = (): Promise<unknown> => {
  const load = (font: string): Promise<unknown> => document.fonts.load(font, 'AB').catch(() => undefined)
  const signs = load('40px "Bowlby One"')
  void load('700 20px "Courier Prime"')
  void load('700 16px "Nunito Variable"')
  return Promise.race([signs, new Promise((late) => setTimeout(late, 4000))])
}

/** Anything but a browser that cannot run it means that the file did not get here. */
const physics = (): Promise<void> => RAPIER.init().catch((e: unknown) => {
  if (typeof WebAssembly === 'object' && !(e instanceof WebAssembly.CompileError)) {
    loading.fail('Gravity did not arrive: reload the page to order it again.')
    dispatchEvent(new Event('broke'))
  }
  throw e
})

async function boot(): Promise<void> {
  // the first thing in style.css, which would have been here before this
  if (!getComputedStyle(document.documentElement).getPropertyValue('--shout')) {
    loading.fail()
    dispatchEvent(new Event('broke'))
    throw new Error('The stylesheet did not arrive')
  }
  const params = new URLSearchParams(location.search), save = loadSave()
  // building the town already stores something
  const seen = !firstVisit()
  // for tests that ask questions and never look: no loading screen and no first picture, which are most of the work without a graphics card
  const blank = params.has('blank')
  if (blank) loading.remove()
  loading.dress(outfitOf(save.outfit))
  await loading.report(0.03, 'Switching the gravity on')
  await Promise.all([physics(), fonts()])
  const canvas = need('stage', HTMLCanvasElement), ui = need('ui', HTMLDivElement)
  storageWarning(ui)
  const forced = params.get('q'), manual = params.has('manual')
  // nothing with a battery wants to start on High, but whoever has chosen it may have it
  if (firstVisit() && matchMedia('(pointer: coarse)').matches) save.settings.quality = 'low'
  let asked = save.settings.quality, adaptive = save.settings.adaptive ?? true
  const quality: Quality = forced === 'low' || forced === 'mid' || forced === 'high' ? forced : save.settings.quality

  // phones never get the fine edges: nobody could see them, and they are three quarters of the work
  build.coarse = quality === 'low' || matchMedia('(pointer: coarse)').matches
  build.keep = blank

  await loading.report(0.04, 'Sharpening two enormous pencils')
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false })
  // three asks after every shader whether it went well, and has to wait for each answer. Nobody but a tool ever hears it
  renderer.debug.checkShaderErrors = manual || import.meta.env.DEV
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.15, 1400)

  const photos = new Photos(renderer), sound = new Sound(), input = new Input(canvas), hud = new Hud(ui)
  const touch = new TouchPad(ui, input, hud.pocketMap)
  let paused = false
  /** Whether there is a town to be thrown at, and what was picked before there was. */
  let ready = false, waiting = null as Setup | null
  /** They pressed Start before there was a town, and another tab may have saved something else since. */
  const begin = (s: Setup): void => {
    game.setting(s)
    game.play(s.mode)
  }
  /** `there`: the town was up when they pressed it. */
  const start = (s: Setup, there: boolean): void => {
    if (there) return game.play(s.mode)
    if (ready) return begin(s)
    waiting = s
    hurry()
    renderer.setAnimationLoop(null)
    menus.close()
    loading.comeForward()
  }
  const menus = new Menus(ui, {
    play: (m) => {
      sound.wake()
      sound.play('pick')
      // a phone has little enough screen without the address bar
      if (input.device === 'touch' && !document.fullscreenElement) void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(layDown, () => undefined)
      // what they see now, whatever another tab does while they turn the phone
      const s = { ...save.setup, mode: m }, there = ready
      if (input.device === 'touch') turnFirst(ui, () => start(s, there))
      else {
        start(s, there)
        grip()
      }
    },
    setting: (s) => game.setting(s),
    seat: (id) => {
      game.sit(id)
      loading.dress(outfitOf(save.outfit))
    },
    hire: (id) => game.hire(id),
    discharge: () => game.discharge(),
    redeal: () => game.redeal(),
    aside: (on) => game.rig.aside(on ? -0.17 : 0),
    browse: (department) => game.browse(department),
    tryOn: (w) => game.tryOn(w),
    settings: (s, graphics) => {
      sound.setVolume(s.volume, s.music)
      tune(s, graphics)
      storeSave(save)
    },
    sound: (k, step) => sound.play(k, { step }),
    device: () => input.device,
    photos: () => photos,
    buzz: () => input.rumble(0.9),
  })
  const nav = new Navigator(menus.root, () => menus.goBack())
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let pace: Pace | undefined
  const tune = (s: Settings, graphics = false): void => {
    // A slow stretch can lower detail for this tab. Picking a preset again,
    // or switching adaptation off, restores the requested picture immediately.
    const enabled = s.adaptive ?? true
    if (s.quality !== asked || graphics || (!forced && adaptive && !enabled)) {
      setQuality(asked = s.quality)
      pace?.reset()
    }
    adaptive = enabled
    game.rig.calm = game.climate.calm = s.calm ?? reduced.matches
    if (game.town.life?.lights) game.town.life.lights.calm = game.rig.calm
    document.documentElement.classList.toggle('calm', game.rig.calm)
    if (!s.replay && game.state.kind === 'flight') game.replay.reset()
    input.sensitivity = s.sensitivity
    input.invert = s.invert
    input.rumbles = s.rumble
  }
  const show = (d: Device): void => { document.documentElement.dataset.device = d }
  input.onDevice = show
  show(input.device)
  const game = new Game({ renderer, camera, hud, menus, sound, save })
  /** Takes hold of the mouse, or lets go of it. Safari only hands it over during the click itself, not a frame later. Up here because the menu can be used before the town is finished. */
  const grip = (): void => {
    if (game.wantsMouse === input.wantLock || paused) return
    input.wantLock = game.wantsMouse
    input.flush()
    if (game.wantsMouse) input.lock()
    else input.unlock()
  }
  const post = new Post(renderer, game.scene, camera, quality, () => game.doll.opacity, () => game.town.foreground)
  let setQuality = (q: Quality, automatic = false): void => post.setQuality(q, automatic)
  sound.setVolume(save.settings.volume, save.settings.music)
  tune(save.settings)
  addEventListener('resize', () => {
    post.resize()
    game.rig.reframe()
    if (game.replay.show()) post.blank = false
    else if (ready && !blank) post.render(0, true)
  })
  // the same game in another tab
  addEventListener('pagehide', () => game.nitrous.stop())
  addEventListener('storage', () => { game.guide.refresh(); tune(save.settings) })
  reduced.addEventListener('change', () => tune(save.settings))
  addEventListener('pointerdown', () => sound.wake())
  addEventListener('keydown', (e) => {
    sound.wake()
    if (e.code === 'Escape' && !e.repeat && !input.wantLock) {
      menus.goBack()
      input.flush()
    }
  })

  // nobody has to wait for the town to read the menu, except the tools, which look at both
  if (!manual && !blank) {
    menus.main(save)
    loading.stepBack()
    // the first click may come long before the town
    sound.prepare()
    let last = performance.now()
    renderer.setAnimationLoop((now) => {
      const dt = clamp((now - last) / 1000, 0, 0.05)
      last = now
      nav.update(dt, currentPad())
      menus.tick(dt, input)
      // notices when somebody picks up a controller
      input.read(dt)
    })
  }
  await game.build(loading.part(0.06, 0.95))
  // saving looks at what other tabs have stored
  sound.setVolume(save.settings.volume, save.settings.music)
  tune(save.settings)
  if (manual || blank) menus.main(save)
  const distances = (): void => {
    const detail = post.detail
    game.sky.setShadows(detail.shadow.size)
    game.town.see(detail)
    if (game.pool) game.pool.fine = detail.fine
  }
  setQuality = (q, automatic) => {
    post.setQuality(q, automatic)
    distances()
    game.sky.shine(post.shiny)
  }
  setQuality(post.quality)

  const hold = new Hold(game, { camera, hud, sound })
  const resume = (): void => {
    paused = false
    hold.stop()
    menus.close()
    input.flush()
    input.wantLock = true
    input.lock()
  }
  const pause = (page?: 'map' | 'controls' | 'restart' | 'sling' | 'workshop'): void => {
    if (paused || !game.wantsMouse) return
    if (game.state.kind === 'flight' && game.state.fling.done) return
    paused = true
    game.letGo()
    input.wantLock = false
    // Safari passes on the Esc that let go of the mouse as well, and that would carry on again in the next frame
    input.flush()
    input.unlock()
    const limbo = hold.start(!!page), guide = game.state.kind === 'flight' && game.state.fling.foot && !game.guide.recovery.active ? game.guide : undefined
    if (page === 'workshop') return game.workshop(resume)
    if (page === 'controls') return menus.controls(resume)
    if (page === 'map' && guide) return menus.map(guide, resume)
    const restart = (): void => { resume(); game.retry() }
    if (page === 'restart') return menus.checkExit('restart', limbo, restart, resume)
    if (page === 'sling') return menus.checkExit('sling', limbo, () => {
      resume()
      if (game.state.kind === 'flight') game.state.fling.finish()
    }, resume)
    menus.pause(save, limbo, { guide, resume, restart, menu: () => { paused = false; hold.stop(); input.flush(); game.toMenu() } })
  }
  // tests go from the menu to a fling faster than the browser lets go of the mouse
  document.addEventListener('pointerlockchange', () => {
    // A pending request can finish after pausing or switching to touch.
    if (input.locked && (!input.wantLock || input.device === 'touch')) input.unlock()
    else if (!manual && !input.locked && game.wantsMouse && input.wantLock && input.device === 'keys') pause()
  })
  addEventListener('gamepaddisconnected', () => { if (input.device === 'pad') pause() })
  addEventListener('blur', () => {
    if (game.state.kind === 'flight') game.state.fling.foot?.drive.intent.clear()
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    pause()
    // nothing moves until somebody comes back, so the wind and the rain have to stop here
    sound.update({ speed: 0, pull: 0, slow: 1, ear: camera.matrixWorld.elements })
  })

  const playing = (): boolean => game.wantsMouse && !paused
  const gl = renderer.getContext() as WebGL2RenderingContext
  const drawGame = (dt: number, since: number, calm = false): void => {
    if (game.replay.show()) { post.blank = false; return }
    post.render(dt, calm)
    if (!paused && !blank && save.settings.replay && game.state.kind === 'flight') game.replay.capture(gl, game.state.fling, since, post.quality)
  }
  const sim = (dt: number, elapsed = dt): void => {
    const before = playing()
    // Start on a page further in only goes back to the phone
    const { holding } = menus
    nav.update(dt, currentPad())
    menus.tick(dt, input)
    grip()
    const foot = game.state.kind === 'flight' ? game.state.fling.foot : null
    // Still on foot while approaching a car. The transfer consumes the
    // action, and LB must not turn into the airborne tantrum (a dive).
    const c = input.read(dt, !!foot?.drive.car, !!foot && !foot.drive.car, elapsed)
    if (game.replay.screen) return
    if (c.tune && before && foot?.drive.canTune && !game.guide.trial && !game.guide.recovery.active) pause('workshop')
    else if (c.help && !paused) pause('controls')
    else if (c.map && game.state.kind === 'flight' && game.state.fling.foot && !game.guide.recovery.active) {
      if (!paused) pause('map')
      else if (menus.root.querySelector('.map')) resume()
    } else if (c.pause) {
      if (!paused) pause()
      else if (holding) resume()
    } else if (before && game.state.kind === 'flight' && game.state.fling.strolling && (c.retry || c.file)) {
      // A walk can last hours, including the moments spent off your feet.
      pause(c.retry ? 'restart' : 'sling')
    }
    // they have only just come back, and this time went by behind the menu
    if (!before && playing()) return
    if (paused) {
      touch.show(null)
      hold.update(dt)
      return
    }
    hud.needsClick(input.wantLock && input.canLock && !input.locked && !manual && input.device === 'keys')
    if (c.tow && foot && !foot.hook.active && !c.hook && !c.retry && !game.guide.recovery.active && game.guide.recovery.offer && !game.guide.requestTow()) sound.play('denied')
    game.update(dt, c)
    // A handle can come into reach or change from Open to Close this
    // frame. Show the button for the same moment as the rendered hand.
    touch.show(input.device === 'touch' ? game.moment : null, game.guide.showTow, save.settings.hints)
    if (game.rig.thump > 0.15) input.rumble(Math.min(1, game.rig.thump))
    post.uniforms.punch.value = game.rig.calm ? 0 : Math.max(post.uniforms.punch.value * Math.exp(-12 * dt), clamp(game.rig.thump - 0.48) * 0.5)
    game.rig.thump = 0
    surfaceUniforms.uTime.value += dt
    cracks.grow(dt)
    const speed = game.state.kind === 'flight' ? game.ragdoll.velocity(new THREE.Vector3()).length() : 0
    const u = post.uniforms
    u.rush.value = game.rig.calm ? 0 : u.rush.value + (clamp((speed - 20) / 26) - u.rush.value) * Math.min(1, dt * 6)
  }

  pace = new Pace((k) => {
    const before = post.detail, change = post.sharpen(k)
    if (before !== post.detail) distances()
    return change
  }, (severe) => {
    if (post.quality === 'low') {
      if (!severe) return false
      if (post.shiny) {
        setQuality('low')
        return true
      }
      post.strip()
      return false
    }
    // Keep the current lighting while reducing distant detail. Rebuilding every material mid-turn can stall a frame.
    setQuality(post.quality === 'high' ? 'mid' : 'low', true)
    return true
  })
  const meter = params.has('fps') ? ui.appendChild(Object.assign(document.createElement('output'), { className: 'fps' })) : null
  /** `dt` is how long the last frame really took. */
  const watch = (dt: number): void => {
    // half a second is somebody switching tabs, not a slow machine
    if (forced || !adaptive || paused || !game.wantsMouse || document.hidden || dt > 0.5) pace.skip()
    else pace.frame(dt)
  }
  let smooth = 1 / 60
  /** `dt` is how long it has been since the last picture, which is not always the last frame. */
  const count = (dt: number): void => {
    if (!meter || !dt) return
    smooth += (dt - smooth) * 0.05
    meter.textContent = `${Math.round(1 / smooth)} fps · ${post.quality} · ${post.pixels.toFixed(2)}x`
  }

  /** Whether it is worth starting again: not twice in a minute, and not if there is nowhere to write down that it happened. */
  const fresh = (): boolean => {
    try {
      const before = Number(sessionStorage.getItem('lost') ?? 0)
      sessionStorage.setItem('lost', String(Date.now()))
      return Date.now() - before > 60000
    } catch {
      return false
    }
  }
  let gone = false
  /** Starts again, or says why not. Only once: the check below and the event can both be about the same loss. */
  const lost = (): void => {
    if (gone) return
    gone = true
    if (fresh()) return location.reload()
    renderer.setAnimationLoop(null)
    loading.remove()
    ui.replaceChildren(Object.assign(document.createElement('p'), { className: 'lost', role: 'alert', textContent: 'This device ran out of room for the town. Close some other apps or tabs, then reload.' }))
  }
  // a phone that runs short of memory takes the picture away; everything that matters is already saved
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    storeSave(save)
    lost()
  })
  // not listening any sooner: what goes while the town is being built is mostly back by now, and then nothing is wrong
  if (renderer.getContext().isContextLost()) return lost()

  /** Drive the game by hand: used by the screenshot and test tools with ?manual. */
  let sinceDraw = 0
  const step = (n = 1, dt = 1 / 60, draw = true): void => {
    for (let i = 0; i < n; i++) sim(dt)
    sinceDraw += dt * n
    if (draw) { drawGame(dt, sinceDraw); sinceDraw = 0 }
  }
  // only what the tools use, one property at a time: passing THREE itself, or destructuring it, puts all of three.js in the script
  const classes = {
    Vector3: THREE.Vector3, Matrix4: THREE.Matrix4, Quaternion: THREE.Quaternion, Box3: THREE.Box3, Sphere: THREE.Sphere, Frustum: THREE.Frustum, Raycaster: THREE.Raycaster,
    Object3D: THREE.Object3D, Scene: THREE.Scene, Color: THREE.Color, DirectionalLight: THREE.DirectionalLight, HemisphereLight: THREE.HemisphereLight,
    Mesh: THREE.Mesh, PlaneGeometry: THREE.PlaneGeometry, MeshBasicMaterial: THREE.MeshBasicMaterial,
  }
  Object.assign(window, { clod: { game, post, input, camera, renderer, save, step, THREE: classes } })
  if (manual) {
    Object.assign(window, { audition: await import('./audio/audition.ts') })
    step(2, 1 / 60, !blank)
  }
  else {
    await loading.report(0.95, 'Lighting it from its best side')
    await post.warm()
    await loading.report(0.965, 'Telling your next of kin')
    post.render(0)
    game.rig.driverView.warm(renderer)
    game.town.life.glass.warm(renderer, game.doll.root, game.ragdoll.position(new THREE.Vector3()))
    await loading.report(1, 'Letting go')
    // taken away during one of these waits
    if (gone) return
    const beat = new Beat(), arrears = new Arrears()
    let last = performance.now(), drawn = last, was = false
    renderer.setAnimationLoop((now) => {
      // Firefox still gives a hidden tab a frame now and then, and one is enough to bring the rain back
      if (document.hidden) return
      const real = Math.max(0, (now - last) / 1000), changed = was !== playing()
      // The menu and putting the town back can take several simulation
      // steps. None of that time was spent playing the new round.
      const dt = Math.min(changed && !was ? 1 / 60 : 0.05, beat.steady(real))
      last = now
      if (changed) {
        was = !was
        arrears.forget()
      }
      arrears.add(dt)
      // before drawing: a canvas that changes size goes blank
      if (changed) pace.skip()
      else watch(real)
      const early = (): boolean => !post.blank && now - drawn < breather(was, document.hasFocus(), menus.covered), busy = input.fiddling() || now - input.touched < 100
      // nobody is shown what the town does in between, so it is worked out in time for the picture. Except for a key or a button: that may be up again by then
      if (early() && !busy) return
      arrears.settle((part) => {
        // Live play samples controls every frame. Menus can batch steps.
        sim(part, was ? real : part)
        return was === playing()
      })
      // the camera only turns back to the game in the next one
      if (was !== playing() || early()) return
      count(Math.max(0, (now - drawn) / 1000))
      drawn = now
      drawGame(dt, dt, (!game.wantsMouse || paused) && now - input.touched > 300)
    })
  }
  ready = true
  menus.openStore(save)
  document.documentElement.dataset.ready = 'true'
  // it all arrived, so the page may try again the next time it does not
  try { sessionStorage.removeItem('broke') } catch { /* then there never was a note */ }
  if (waiting) begin(waiting)
  if (manual) loading.remove()
  else loading.launch(seen)
}

boot().catch((e: unknown) => {
  const able = typeof WebAssembly === 'object' && document.createElement('canvas').getContext('webgl2') !== null
  // whatever page was open is of no use any more
  document.getElementById('ui')?.replaceChildren()
  loading.fail(able ? 'Act of Clod could not start. A browser extension may be in the way: turn them off for this page and reload.' : 'Act of Clod could not start. It needs a browser with WebGL 2 and WebAssembly.')
  throw e
})
