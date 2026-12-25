// What a frame is allowed to cost on Low, which is what phones play on. Counts, not times: no test machine is a phone.
const COUNT = `
  const r = clod.renderer, gl = r.getContext(), undo = [], C = { draws: 0, pieces: 0, corners: 0 }
  // counted, not drawn: nobody looks at these pictures, and without a graphics card they are most of the work
  const spy = (o, k, f) => { const own = Object.hasOwn(o, k), old = o[k]; o[k] = f; undo.push(() => { if (own) o[k] = old; else delete o[k] }) }
  const count = () => {
    spy(gl, 'drawElements', (m, n) => { C.draws++; C.corners += n })
    spy(gl, 'drawArrays', (m, s, n) => { C.draws++; C.corners += n })
    spy(gl, 'drawElementsInstanced', (m, n, t, o, i) => { C.draws++; C.corners += n * i })
    spy(gl, 'drawArraysInstanced', (m, s, n, i) => { C.draws++; C.corners += n * i })
    const md = r.extensions.get('WEBGL_multi_draw')
    if (md) spy(md, 'multiDrawElementsWEBGL', (m, c, o, t, s, p, n) => { C.draws++; C.pieces += n; for (let i = 0; i < n; i++) C.corners += c[o + i] })
  }
  // shadows are not drawn every time
  const frames = (n) => { C.draws = C.pieces = C.corners = 0; for (let i = 0; i < n; i++) clod.step(1, 1 / 60, true); return { draws: Math.round(C.draws / n), pieces: Math.round(C.pieces / n), triangles: Math.round(C.corners / 3 / n) } }
`
export default [
  {
    name: 'speed-budget',
    js: `(() => {
      const { game } = clod, out = {}
      ${COUNT}
      try {
        count()
        game.play('single')
        clod.step(20, 1 / 60, false)
        out.aim = frames(6)
        bot.fling({ yaw: 0.05, pitch: 0.3 })
        clod.step(50, 1 / 60, false)
        out.flight = frames(6)
      } finally { for (const u of undo) u() }
      for (const [k, v] of Object.entries(out)) if (v.triangles > 1.2e6 || v.draws > 320 || v.pieces > 2400) throw new Error('too much to draw: ' + k + ' ' + JSON.stringify(v))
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
      const { game, THREE } = clod, { pool, scene } = game, M = new THREE.Matrix4()
      game.play('single')
      bot.fling({ yaw: 0.02, pitch: 0.05 })
      let checked = 0
      ${COUNT}
      try { count(); for (let n = 0; n < 6; n++) {
        clod.step(30, 1 / 60, false)
        clod.step(1, 1 / 60, true)
        for (const { all, members } of pool.tubs) for (const m of members) {
          let shown = !m.mesh.layers.isEnabled(1)
          for (let o = m.mesh; o; o = o.parent) { shown &&= o.visible; if (!o.parent) shown &&= o === scene }
          if (all.getVisibleAt(m.id) !== shown) throw new Error('seen ' + !shown + ', should be ' + shown)
          if (!shown) continue
          all.getMatrixAt(m.id, M)
          if (M.elements.some((e, i) => Math.abs(e - m.mesh.matrixWorld.elements[i]) > 1e-3)) throw new Error('left behind')
          checked++
        }
      } } finally { for (const u of undo) u() }
      if (!C.draws) throw new Error('nothing was drawn')
      if (pool.size < 500 || checked < 500) throw new Error('nobody in the pool: ' + [pool.size, checked])
      return { size: pool.size, checked }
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
      // every shadow that was left out of the last map, and from where it falls
      for (const m of rolls) {
        const usual = m.onBeforeShadow
        m.onBeforeShadow = (...a) => {
          usual(...a)
          left = left.filter((l) => l.m !== m)
          toward.copy(sun.position).sub(sun.target.position).normalize()
          LIT.setFromProjectionMatrix(M.multiplyMatrices(a[3].projectionMatrix, a[3].matrixWorldInverse))
          const got = new Set(m._indirectTexture.image.data.subarray(0, m._multiDrawCount)), { ids, n: size } = m.sun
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
      try { count(); for (let n = 0; n < 40; n++) {
        clod.step(6, 1 / 60, true)
        spared += left.length
        F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        for (const m of rolls) {
          const got = new Set(m._indirectTexture.image.data.subarray(0, m._multiDrawCount)), { ids, n: size } = m.camera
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
      } } finally { for (const u of [...undo, ...undone]) u() }
      if (!C.draws) throw new Error('nothing was drawn')
      if (edge > same * 1e-4) throw new Error('wrong about ' + edge + ' of ' + same)
      if (!spared) throw new Error('the sun draws everything')
      return { same, edge, spared: Math.round(spared / 40), resting: resting.length }
    })()`,
  },
]
