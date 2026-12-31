import { crown } from '../../src/world/city/avenues.ts'
import { terrain } from '../../src/world/city/terrain.ts'
import { morrison, stationAt } from '../../src/world/transit/lines.ts'

// What a frame is allowed to cost on Low, which is what phones play on. Counts, not times: no test machine is a phone.
const COUNT = `
  const C = bot.count()
  // shadows are not drawn every time
  const frames = (n) => { C.draws = C.pieces = C.corners = 0; for (let i = 0; i < n; i++) clod.step(1, 1 / 60, true); return { draws: Math.round(C.draws / n), pieces: Math.round(C.pieces / n), triangles: Math.round(C.corners / 3 / n) } }
`
const budget = `
  for (const [k, v] of Object.entries(out)) if (v.triangles > 1.2e6 || v.draws > 320 || v.pieces > 2400) throw new Error('too much to draw: ' + k + ' ' + JSON.stringify(v))
`
const streets = [
  ['bridge', 159, 9.05, 1.57, .02],
  ['park', 862, -31, -1.8, -.11],
  ['peak', 1228, -88, -1.74, .09],
  ['ridge', 1110, -110, -1.5, 0],
  ['city', 517, 14, 1.57, -.08],
  ['west', 1043, 14, -1.57, .01],
  ['river', 238, 14, -1.54, -.03],
  ['approach', 368, 12, -1.57, -.06],
  ['crossing', 517, 12, -1.57, -.06],
].map(([k, x, z, yaw, tilt]) => [k, x, z, yaw, tilt, k === 'bridge' ? crown(x) : terrain(x, z)])

// These westbound views see over the first row of trees all the way
// to the opposite bank. Start just inside the safety gate.
for (const name of ['Grand Square', 'East Woods']) {
  const stop = morrison.stops.find(s => s.name === name)
  const { x, z } = stationAt(morrison, stop, 3.25)
  streets.push([name, x, z, -1.57, -.03, morrison.floor, name + ' platform'])
}

export default [
  {
    name: 'speed-budget',
    js: `(() => {
      const { game, camera, post } = clod, out = {}
      if (post.quality !== 'low' || game.pool.fine !== post.detail.fine) throw new Error('expected Fast graphics, got ' + [post.quality, game.pool.fine])
      ${COUNT}
      try {
        game.play('single')
        clod.step(20, 1 / 60, false)
        out.aim = frames(6)
        // Look behind between scheduled maps, then back at the sling.
        // The next frames include shadows from every direction.
        const facing = camera.quaternion.clone()
        try {
          post.frame = 1
          camera.rotateY(Math.PI)
          post.render(0)
        } finally { camera.quaternion.copy(facing) }
        out.turn = frames(6)
        bot.fling({ yaw: 0.05, pitch: 0.3 })
        clod.step(50, 1 / 60, false)
        out.flight = frames(6)
      } finally { C.stop() }
      ${budget}
      return out
    })()`,
  },
  {
    name: 'speed-city',
    js: `(() => {
      const { game, camera, post, input, THREE } = clod, out = {}
      if (post.quality !== 'low') throw Error('expected Fast graphics')
      ${COUNT}
      try {
        game.setting({ mode: 'roam', time: 'day', weather: 'clear' })
        game.play('roam')
        for (const [k, x, z, yaw, tilt, y, platform] of ${JSON.stringify(streets)}) {
          const start = new THREE.Vector3(x, y + .18, z)
          game.stroll(start.clone(), yaw, false, () => {})
          clod.step(22, 1 / 60, false)
          input.look(0, tilt / (.0022 * input.sensitivity))
          clod.step(28, 1 / 60, false)
          out[k] = frames(6)
          if (platform && game.walker.underfoot?.name !== platform) throw Error('missed ' + platform)
          if (!game.walker.on || camera.position.distanceTo(start) > 10 || out[k].triangles < 1e5)
            throw Error('lost the view at ' + k)
        }
      } finally { C.stop() }
      ${budget}
      return out
    })()`,
  },
  {
    name: 'speed-asleep',
    js: `(() => {
      // furniture that fidgets costs more than everything else together
      const { game } = clod, awake = () => { let n = 0; game.physics.world.forEachActiveRigidBody((b) => { if (b.isDynamic()) n++ }); return n }
      game.play('single')
      clod.step(30, 1 / 60, false)
      const first = awake()
      bot.fling({ yaw: 0.1, pitch: 0.2 })
      clod.step(600, 1 / 60, false)
      game.toMenu()
      game.play('single')
      clod.step(30, 1 / 60, false)
      const again = awake()
      // after a proper wreck as well: putting things back must not wake them
      let hit = 0
      for (const t of game.physics.things) if (t.spec.nature === 'loose' && t.state === 'home' && !t.spec.offstage && hit < 600) { hit++; t.body.setLinvel({ x: 3, y: 2, z: 1 }, true) }
      clod.step(60, 1 / 60, false)
      const wreck = awake()
      game.toMenu()
      game.play('single')
      clod.step(2, 1 / 60, false)
      const after = awake()
      if (first > 150 || again > 150 || after > 150 || wreck < 200) throw new Error('awake for nothing: ' + [first, again, wreck, after])
      return { first, again, wreck, after }
    })()`,
  },
  {
    name: 'speed-pieces',
    js: `(() => {
      // half a floor is one drawing until something breaks off it, and again once it is mended
      const { game } = clod, kit = game.town.site.masonry, before = kit.tally()
      if (before.whole !== before.bundles || before.bundles < 100) throw new Error('not in one piece to begin with: ' + JSON.stringify(before))
      game.play('single')
      let least = before.whole
      for (const pitch of [0.05, 0.15, 0.25]) {
        bot.fling({ yaw: 0.35, pitch })
        for (let i = 0; i < 500 && game.state.kind === 'flight'; i++) clod.step(1, 1 / 60, false)
        least = Math.min(least, kit.tally().whole)
        game.toMenu()
        game.play('single')
      }
      const after = kit.tally()
      if (least === before.whole) throw new Error('nothing broke')
      if (after.whole !== after.bundles) throw new Error('not put back: ' + JSON.stringify(after))
      return { bundles: before.bundles, least }
    })()`,
  },
  {
    name: 'speed-pool',
    js: `(() => {
      // drawn together has to mean drawn in the same place, and not at all when it is hidden
      const { game, THREE, camera, post } = clod, { pool, scene } = game, M = new THREE.Matrix4(), ball = new THREE.Sphere()
      game.play('single')
      // The serving counter takes the ice cream van past the normal
      // limit for pooled meshes. Its lighter drawings still have to run.
      const van = game.town.districts.ices.van.spec.axles.chassis
      const tub = pool.tubs.find(t => t.members.some(m => m.mesh === van))
      const body = tub?.members.find(m => m.mesh === van)
      if (!body || body.shapes.length !== 4) throw new Error('missing distant van')
      bot.fling({ yaw: 0.02, pitch: 0.05 })
      let checked = 0, tiny = 0, distant = 0
      const eyes = new Map()
      ${COUNT}
      try { for (let n = 0; n < 6; n++) {
        clod.step(30, 1 / 60, false)
        const before = pool.eye.clone()
        clod.step(1, 1 / 60, true)
        const eye = camera.position.clone(), cut = before.distanceToSquared(eye) > 9
        if (!n && (body.level < 1 || !(tub.all.camera.count[body.id] < van.geometry.index.count / 2))) throw new Error('full counter from the sling')
        for (const { all, members, material } of pool.tubs) for (const m of members) {
          let shown = !m.mesh.layers.isEnabled(1)
          if (m.mesh.geometry !== m.geometry || m.mesh.material !== material) {
            if (m.mesh.layers.isEnabled(0) !== shown || m.mesh.layers.isEnabled(2) || all.getVisibleAt(m.id) || m.copy?.visible || m.seen) throw new Error('private copy still in pool')
            continue
          }
          if (!m.mesh.layers.isEnabled(2) || m.mesh.layers.isEnabled(0)) throw new Error('original outside pool')
          for (let o = m.mesh; o; o = o.parent) { shown &&= o.visible; if (!o.parent) shown &&= o === scene }
          if (m.seen !== shown) throw new Error('scene visibility disagrees with pool')
          // Tiny details like the buttons on Fizzo vanish down the road.
          // They should still track their parent, ready to come back.
          const shape = m.shapes[m.level]
          if (shown && (shape === undefined || (shape === null && m.level === 0))) throw new Error('missing detail level')
          const repeated = Boolean(m.copy && shown && m.level === 3)
          if (Boolean(m.copy?.visible) !== repeated || repeated && !m.copy.matrix.equals(m.mesh.matrixWorld))
            throw new Error('wrong pose or visibility for a repeated silhouette')
          if (all.getVisibleAt(m.id) !== (!repeated && shown && shape !== null && !m.tiny)) throw new Error('wrong visibility at level ' + m.level)
          // Resting stock takes turns over six pictures. Test its size
          // from the eye that last looked at it, including cuts and moves.
          const last = eyes.get(m)
          if (!last || !m.rest || cut || last.news !== m.news || (pool.frame - 1 + m.id) % 6 === 0)
            eyes.set(m, { eye, news: m.news })
          if (!shown) continue
          ball.copy(m.geometry.boundingSphere).applyMatrix4(m.mesh.matrixWorld)
          const range = 2 * Math.max(post.detail.fine, post.detail.sharp * ball.radius)
          const distance = ball.distanceToPoint(eyes.get(m).eye)
          if (m.tiny && distance < range * .95 - .01) throw new Error('lost a nearby fitting ' + [distance, range])
          if (m.kept && m.tiny) throw new Error('lost a signal or silhouette')
          if (!m.kept && !m.tiny && distance > range + .01) throw new Error('kept a distant fitting ' + [distance, range])
          if (m.tiny && shape !== null) distant++
          if (shape === null) tiny++
          all.getMatrixAt(m.id, M)
          if (M.elements.some((e, i) => Math.abs(e - m.mesh.matrixWorld.elements[i]) > 1e-3)) throw new Error('left behind')
          checked++
        }
      } } finally { C.stop() }
      if (!C.draws) throw new Error('nothing was drawn')
      if (pool.size < 500 || checked < 500) throw new Error('nobody in the pool: ' + [pool.size, checked])
      if (!distant) throw new Error('no distant fittings')
      return { size: pool.size, checked, tiny, distant }
    })()`,
  },
  {
    name: 'speed-strip',
    js: `(() => {
      // a machine that cannot keep up gets less and less, still gets a picture, and gets everything back with a new setting
      const { game, post, renderer } = clod, gl = renderer.getContext(), was = post.quality, seen = []
      const look = () => { clod.step(1, 1 / 60, true); const px = new Uint8Array(4 * 64); gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px); const e = gl.getError(); if (e) throw new Error('graphics error ' + e); if (!px.some((v, i) => i % 4 < 3 && v > 8)) throw new Error('nothing to see after ' + seen.length); seen.push([post.plain.samples, post.uniforms.shade.value > 0, post.uniforms.glow.value > 0].join()) }
      game.play('single')
      post.setQuality('low')
      look()
      while (post.strip()) look()
      const [full, , , bare] = seen
      if (seen.length !== 4 || full !== '2,true,true' || bare !== '0,false,false') throw new Error(seen.join(' / '))
      post.setQuality(was)
      if (post.bare) throw new Error('still bare')
      return { seen }
    })()`,
  },
  {
    name: 'speed-peep',
    js: `(async () => {
      // once nobody has touched anything for a moment, the first wall that opens finds every shader made and drawn with twice. The settings are changed the way a player does it: Best has reflections, which are other shaders, and Medium and Fast share theirs
      const { game, input, post, renderer, save, THREE } = clod, { scene } = game, { rehearsal } = post, gl = renderer.getContext(), md = renderer.extensions.get('WEBGL_multi_draw'), was = post.quality, undone = [], drawn = new Map(), out = {}
      let now = null, used = null, whole = false
      const swap = (o, k, f) => { const own = Object.hasOwn(o, k), old = o[k]; o[k] = f(old); undone.unshift(() => { if (own) o[k] = old; else delete o[k] }) }
      const names = () => renderer.info.programs.filter((p) => p.type === 'MeshStandardMaterial'), keys = new Map(), key = (p) => { if (!keys.has(p)) keys.set(p, names().find((x) => x.program === p)?.cacheKey ?? ''); return keys.get(p) }, holed = (p) => key(p).includes(',PEEP,')
      // without a graphics card the town is most of the work, so all of it is only drawn when it matters. Anything with a hole in it always is, and nothing counts that is not drawn
      const watch = (o, k, some = () => true) => swap(o, k, (old) => (...a) => {
        if (!some(a) || (!whole && !holed(now))) return
        const n = drawn.get(now) ?? 0
        // the shaders of this picture, and how often each had been drawn with before it
        if (used && !used.has(now)) used.set(now, n)
        drawn.set(now, n + 1)
        old.apply(o, a)
      })
      swap(gl, 'useProgram', (old) => (p) => { now = p; old.call(gl, p) })
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) watch(gl, k)
      if (md) watch(md, 'multiDrawElementsWEBGL', (a) => a[6] > 0)
      const press = (q) => document.querySelector('[data-quality=' + q + ']').click()
      const choose = (q) => {
        game.toMenu()
        ;[...document.querySelectorAll('.doors .btn')].at(-1).click()
        // '?q' goes before what is stored, and pressing what is stored already changes nothing
        if (save.settings.quality === q && post.quality !== q) press(q === 'mid' ? 'low' : 'mid')
        press(q)
        if (post.quality !== q || Boolean(scene.environment) !== (q === 'high')) throw new Error('not really on ' + q)
      }
      const change = (q) => {
        choose(q)
        game.play('single')
        clod.step(20, 1 / 60, false)
        post.render(0)
      }
      const wall = (q) => {
        // whatever is in the picture without a hole, and in the shadows, which are not drawn every time
        whole = true
        for (let i = 0; i < 2; i++) { renderer.shadowMap.needsUpdate = true; post.render(0) }
        const made = renderer.info.programs.length
        used = new Map()
        game.rig.hole(game.ragdoll.position(new THREE.Vector3()), 1)
        post.render(0)
        game.rig.hole(null, 0)
        const seen = [...used], open = seen.filter(([p]) => holed(p)).length, late = seen.filter(([, n]) => n < 2)
        used = null
        whole = false
        if (open < 3) throw new Error('no hole on ' + q + ': ' + open + ' of ' + seen.length)
        if (late.length || renderer.info.programs.length > made) throw new Error('not ready on ' + q + ': ' + late.map(([p, n]) => n + ' x ' + key(p).slice(-60)) + ', ' + (renderer.info.programs.length - made) + ' new')
        out[q] += ' pictures, ' + open + ' shaders'
      }
      const rehearse = (q) => {
        const props = scene.children.length, alone = () => { if (scene.children.length !== props || renderer.shadowMap.needsUpdate) throw new Error('somebody can see it') }
        // in the middle of a game nothing happens
        for (let i = 0; i < 3; i++) post.render(0)
        let n = 0, slips = 0
        for (; !rehearsal.over && n < 400; n++) {
          if (!slips && rehearsal.stage.length) {
            // a picture that fails leaves nobody behind, and does not count
            const usual = renderer.render, left = () => rehearsal.stage[0]?.left, before = left()
            renderer.render = () => { throw new Error('slip') }
            try { post.render(0, true) } catch (e) { if (e.message !== 'slip') throw e; slips++ } finally { renderer.render = usual }
            if (!slips || left() !== before || scene.children.length !== props) throw new Error('somebody stayed behind')
            renderer.shadowMap.needsUpdate = false
          }
          post.render(0, true)
          alone()
        }
        if (n < 40 || !slips || !rehearsal.over) throw new Error(q + ' took ' + n)
        out[q] = n
      }
      try {
        // nothing is played or drawn before this, or it would have made whatever is missing by itself
        choose('mid')
        game.toMenu()
        // somebody goes to the settings in the middle of it
        let n = 0
        swap(renderer, 'compile', (old) => (...a) => { if (++n === 12) choose('high'); return old.apply(renderer, a) })
        await post.warm()
        if (n < 24 || post.quality !== 'high') throw new Error('not in the middle: ' + n)
        // the town, and what goes over the whole picture
        const all = () => renderer.info.programs.filter((p) => p.type === 'MeshStandardMaterial' || p.type === 'ShaderMaterial').length, made = all()
        game.play('single')
        clod.step(20, 1 / 60, false)
        post.render(0)
        if (all() > made) throw new Error('not made behind the loading screen: ' + (all() - made))
        rehearse('high')
        wall('high')
        change('mid')
        rehearse('mid')
        // no hole on Medium: what was rehearsed there is all that Fast has
        change('low')
        if (!rehearsal.over) throw new Error('all over again for the same shaders')
        out.low = 0
        wall('low')
        // a controller is only heard by asking: a button, a stick that scrolls slowly, and one that is only worn out
        const { device } = input, pad = { connected: true, mapping: 'standard', id: 'pad' }
        swap(navigator, 'getGamepads', () => () => [pad])
        for (const [pressed, stick, want] of [[true, 0, true], [false, 0.25, true], [false, 0.1, false]]) {
          Object.assign(pad, { axes: [0, 0, 0, stick], buttons: [{ pressed, value: Number(pressed) }] })
          input.touched = 0
          input.read(0)
          input.use(device)
          if (input.touched > 0 !== want) throw new Error('wrong about the controller: ' + [pressed, stick])
        }
      } finally {
        for (const u of undone) u()
        input.flush()
        change(was)
        game.toMenu()
      }
      return out
    })()`,
  },
  {
    name: 'speed-shadow-map',
    js: `(() => {
      // nothing in it but how deep everything is, on every setting, and shadows to show for it from the first picture on
      const { game, post, renderer } = clod, gl = renderer.getContext(), { sky } = game, { shadow } = sky.sun, was = [post.quality, shadow.map.width], seen = []
      const shot = (frame) => { post.frame = frame; post.render(0); const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px); return px }
      const apart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return +(n / a.length * 400).toFixed(2) }
      const look = (q, size, colour) => {
        post.setQuality(q)
        sky.setShadows(size)
        renderer.setRenderTarget(shadow.map)
        const has = gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) !== gl.NONE
        renderer.setRenderTarget(null)
        const first = shot(1), again = shot(0)
        shadow.intensity = 0
        const none = shot(1), e = gl.getError(), out = [q, shadow.map.width, has, apart(first, again), apart(first, none), e]
        shadow.intensity = 1
        seen.push(out.join(' '))
        if (shadow.map.width !== size || has !== colour || out[3] > 0.5 || out[4] < 1 || e) throw new Error('not the shadows we know: ' + seen.at(-1))
      }
      game.play('single')
      clod.step(5, 1 / 60, false)
      // the case before may have counted what it drew instead of drawing it
      shot(0)
      for (const [q, size] of [['low', 2048], ['high', 4096], ['mid', 2048]]) look(q, size, false)
      // a browser that wants a colour to go with it
      gl.checkFramebufferStatus = () => gl.FRAMEBUFFER_UNSUPPORTED
      try { look('high', 4096, true) } finally { delete gl.checkFramebufferStatus; look(...was, false) }
      return { seen }
    })()`,
  },
  {
    name: 'speed-roll',
    js: `(() => {
      // whoever keeps the lists has to agree with three about who is in the picture and whose shadow is, and nothing at rest may have moved
      const { game, camera, THREE } = clod, { scene } = game, usual = THREE.Object3D.prototype.updateMatrixWorld, rolls = scene.children.filter((o) => o.isBatchedMesh), undone = [], M = new THREE.Matrix4(), ball = new THREE.Sphere(), F = new THREE.Frustum()
      const resting = scene.children.filter((o) => Object.hasOwn(o, 'updateMatrixWorld'))
      if (rolls.length < 3 || resting.length < 300) throw new Error('not in use: ' + [rolls.length, resting.length])
      // long shadows
      game.setting({ mode: 'single', time: 'sunset', weather: 'clear' })
      bot.fling({ yaw: 0.4778, pitch: 0.17 })
      let same = 0, edge = 0, left = []
      const { sun } = game.sky, toward = new THREE.Vector3(), at = new THREE.Vector3(), LIT = new THREE.Frustum()
      // Expand real GPU ranges back into faces. Check the offsets and
      // lengths instead of trusting the renderer about what got joined.
      const wall = game.town.site.masonry, faces = new Map()
      for (const b of wall.bundles.values()) for (const view of b.views) for (const face of view) faces.set(face.id, view)
      const fixed = rolls.find(m => m.name === 'Fixed scenery'), skyline = rolls.find(m => m.name === 'Studio skyline')
      if (!fixed || !skyline) throw new Error('missing street or skyline')
      const identity = new THREE.Matrix4()
      for (const m of [fixed, skyline]) for (let i = 0; i < m.instanceCount; ++i) {
        m.getMatrixAt(i, M)
        if (!identity.equals(M)) throw new Error('joined scenery has a local transform')
      }
      const stock = game.town.site.goods, fronts = new Map(), pose = new THREE.Matrix4()
      for (const [key, geo] of stock.shared) {
        const match = /^(?:sheet|flat)([0-9]+)/.exec(key)
        if (match) fronts.set(geo, match[1])
      }
      const shop = stock.items.map(it => fronts.get(it.geo))
      let joined = 0, streets = 0, boards = 0, skipped = 0, towers = 0, unseen = 0
      const sent = (m, list) => {
        const got = new Set(), bytes = m.geometry.index.array.BYTES_PER_ELEMENT
        for (let i = 0; i < m._multiDrawCount; i++) {
          const first = m._indirectTexture.image.data[i]
          let start = m._multiDrawStarts[i], n = m._multiDrawCounts[i], id = first
          do {
            if (id !== first) {
              if (m === fixed) streets++
              else if (m === skyline) towers++
              else if (m === stock.mesh) {
                if (!shop[first] || shop[first] !== shop[id] || !m.getMatrixAt(first, pose).equals(m.getMatrixAt(id, M))) throw new Error('joined different shop panels')
                boards++
              } else {
                if (m !== wall.mesh || !faces.has(first) || faces.get(first) !== faces.get(id)) throw new Error('joined across walls')
                joined++
              }
            }
            if (list.at[id] < 0 || got.has(id) || list.start[id] !== start || list.count[id] > n) throw new Error('wrong face in draw range')
            got.add(id)
            start += bytes * list.count[id]
            n -= list.count[id++]
          } while (n > 0)
        }
        return got
      }
      // every shadow that was left out of the last map, and from where it falls
      for (const m of rolls) {
        const usual = m.onBeforeShadow
        m.onBeforeShadow = (...a) => {
          usual(...a)
          left = left.filter((l) => l.m !== m)
          toward.copy(sun.position).sub(sun.target.position).normalize()
          LIT.setFromProjectionMatrix(M.multiplyMatrices(a[3].projectionMatrix, a[3].matrixWorldInverse))
          const got = sent(m, m.sun), { ids, n: size } = m.sun
          for (let i = 0; i < size; i++) if (!got.has(ids[i])) {
            m.getMatrixAt(ids[i], M)
            m.getBoundingSphereAt(m.getGeometryIdAt(ids[i]), ball).applyMatrix4(M)
            if (LIT.intersectsSphere(ball)) left.push({ m, x: ball.center.x, y: ball.center.y, z: ball.center.z, r: ball.radius })
          }
        }
        undone.push(() => { m.onBeforeShadow = usual })
      }
      let spared = 0
      const missing = () => {
        F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        for (const { x, y, z, r } of left) for (let down = 0; y - down > -r; down += 1) {
          ball.set(at.set(x, y, z).addScaledVector(toward, -down / toward.y), r * 0.99)
          if (F.intersectsSphere(ball)) throw new Error('a shadow is missing from the picture: ' + [x, y, z, r, down])
        }
      }
      ${COUNT}
      try { for (let n = 0; n < 40; n++) {
        clod.step(6, 1 / 60, true)
        spared += left.length
        F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        for (const m of rolls) {
          const got = sent(m, m.camera), { ids, n: size } = m.camera
          if (m === fixed) skipped += size - got.size
          if (m === skyline) unseen += size - got.size
          for (let i = 0; i < size; i++) {
            m.getMatrixAt(ids[i], M)
            m.getBoundingSphereAt(m.getGeometryIdAt(ids[i]), ball).applyMatrix4(M)
            if (F.intersectsSphere(ball) === got.has(ids[i])) same++
            else edge++
          }
        }
        missing()
        for (const o of resting) {
          const were = []
          o.traverse((x) => were.push([x, x.matrixWorld.clone()]))
          usual.call(o, true)
          for (const [x, was] of were) if (x.matrixWorld.elements.some((e, i) => Math.abs(e - was.elements[i]) > 1e-3)) throw new Error('moved without saying so: ' + game.physics.things.find((t) => t.spec.object === o)?.name)
        }
      }
      // another sun and another size of map, when it is not time for a new one yet
      game.play('single')
      clod.step(60, 1 / 60, false)
      for (const time of ['morning', 'day', 'night', 'sunset']) {
        // the first few after a quick look round have everything in them
        for (let n = 0; n < 12; n++) { clod.post.frame = 0; clod.post.render(0) }
        if (!left.length) throw new Error('nothing to miss')
        game.setting({ mode: 'single', time, weather: 'clear' })
        clod.step(1, 1 / 60, false)
        game.sky.setShadows(sun.shadow.map.width === 2048 ? 1024 : 2048)
        clod.post.frame = 1
        clod.post.render(0)
        missing()
      } } finally { C.stop(); for (const u of undone) u() }
      if (!C.draws) throw new Error('nothing was drawn')
      if (!joined) throw new Error('no adjacent faces were joined')
      if (!streets || !skipped) throw new Error('scenery never joined or culled')
      if (edge > same * 1e-4) throw new Error('wrong about ' + edge + ' of ' + same)
      if (!spared) throw new Error('the sun draws everything')
      if (!boards) throw new Error('no shop panels joined')
      if (!towers || !unseen) throw new Error('skyline never joined or culled')
      return { same, edge, joined, streets, boards, skipped, towers, unseen, spared: Math.round(spared / 40), resting: resting.length }
    })()`,
  },
]
