// What you see is what you hit, nobody leaves the set, and the camera stays out of the walls.
const ghosts = (k) => ({
  name: `solid-${k}`,
  // compares the picture with the physics along rays fired from all over town
  js: `(() => {
    // things that have just been put somewhere are only there after a step, and what the pool draws only after a picture
    clod.step(3, 1 / 60, true)
    const { game, THREE } = clod, { world } = game.physics, ray = new THREE.Raycaster(), meshes = [], bad = {}
    game.scene.updateMatrixWorld(true)
    // confetti, the sling and the player are not part of the town
    const skip = new Set([game.dots, game.sling.seat, game.sling.table, ...game.sling.tapes.map((t) => t.mesh)])
    game.doll.root.traverse((o) => skip.add(o))
    for (const kind of Object.values(game.particles.kinds)) skip.add(kind.mesh)
    game.scene.traverseVisible((o) => { if (o.isMesh && !skip.has(o)) meshes.push(o) })
    // a cloud is fluffier than what can be hit of it, and nobody can hit the strings
    const sky = game.physics.things.filter((t) => t.name === 'Cloud, on a string'), clouds = sky.map((t) => t.body.translation()), fluff = (p) => clouds.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < 6 && p.y > c.y - 3)
    if (!clouds.length) throw new Error('no clouds')
    // but the middle of every one of them is there
    for (const [i, c] of clouds.entries()) {
      const from = { x: c.x, y: c.y - 5, z: c.z }, hit = world.castRay({ origin: from, dir: { x: 0, y: 1, z: 0 }, pointAt: () => from }, 5, true)
      if (hit?.collider.parent()?.handle !== sky[i].body.handle) throw new Error('nothing holds up the cloud at ' + [c.x, c.y, c.z].map(Math.round))
    }
    let n = 0, wrong = 0, i = ${k} * 1000
    const R = (a) => { const s = Math.sin((i += 1) * 12.9898) * 43758.5453; return (s - Math.floor(s)) * a }
    const end = performance.now() + 14000
    while (performance.now() < end && n < 500) {
      const o = new THREE.Vector3(R(120) - 60, 1.5 + R(40), R(200) - 118)
      if (Math.hypot(o.x / 74, (o.z + 20) / 122) > 0.9 || game.town.buildings.some((b) => b.near(o.x, o.z, 1) && o.y < b.spec.h + 3)) continue
      const d = new THREE.Vector3(R(2) - 1, R(1.3) - 0.8, R(2) - 1).normalize()
      ray.set(o, d)
      const seen = ray.intersectObjects(meshes, false)[0], felt = world.castRay({ origin: o, dir: d, pointAt: () => o }, 300, true)
      n++
      if (!felt) { bad['a way out'] = [o, d].flatMap((v) => v.toArray().map((x) => +x.toFixed(1))); wrong++; continue }
      if (!seen || felt.timeOfImpact - seen.distance < 0.75 || fluff(seen.point)) continue
      // skimming past the edge of an awning is not going through it: nobody is as thin as a ray
      const side = new THREE.Vector3(d.z, 0, -d.x).normalize(), up = new THREE.Vector3().crossVectors(d, side)
      if ([[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([a, b]) => {
        const from = o.clone().addScaledVector(side, a * 0.25).addScaledVector(up, b * 0.25), hit = world.castRay({ origin: from, dir: d, pointAt: () => from }, 300, true)
        return hit && hit.timeOfImpact - seen.distance < 0.75
      })) continue
      wrong++
      const p = seen.point, key = [p.x, p.y, p.z].map((v) => Math.round(v / 4) * 4).join()
      bad[key] = +(felt.timeOfImpact - seen.distance).toFixed(1)
    }
    if (bad['a way out'] || wrong / n > 0.01) throw new Error(wrong + ' of ' + n + ' rays: ' + JSON.stringify(bad))
    return { rays: n, wrong, bad }
  })()`,
})
const contained = (k) => ({
  name: `contained-${k}`,
  // flings in every direction, hard, watching the player and the lens
  js: `(() => {
    const { game, camera, step } = clod, { world } = game.physics
    let frames, buried, worst = 0, where
    // the camera is allowed one bad day, the player is not
    for (let go = 0; go < 2 && !(buried / frames <= 0.01); go++) {
    // from the same start: whoever has flung before has a better sling
    if (go) bot.clean()
    frames = buried = 0; where = null
    for (let j = 0; j < 7; j++) {
      const yaw = (${k} + j / 7) * Math.PI / 2 - Math.PI
      if (game.state.kind === 'claim') game.toMenu()
      if (game.state.kind === 'flight') game.retry()
      bot.fling({ yaw, pitch: [0.1, 0.45, 0.8][j % 3], pull: 1 })
      for (let n = 0; n < 420 && game.state.kind === 'flight'; n++) {
        step(1, 1 / 60, false)
        for (const l of game.physics.limbs) {
          const p = l.body.translation(), out = Math.hypot(p.x / 74, (p.z + 20) / 122)
          worst = Math.max(worst, out)
          if (out > 1 || p.y < -0.6 || p.y > 81) throw new Error('left the set at ' + [p.x, p.y, p.z].map((v) => v.toFixed(1)) + ' yaw ' + yaw.toFixed(2))
        }
        frames++
        let inside = false
        world.intersectionsWithPoint(camera.position, (c) => { if (!c.isSensor() && c.parent()?.isFixed()) inside = true; return !inside })
        if (inside) { buried++; where ??= [yaw.toFixed(2), n, game.rig.filming, ...camera.position.toArray().map((v) => +v.toFixed(1))].join() }
      }
    }
    }
    if (buried / frames > 0.01) throw new Error('camera in a wall for ' + buried + ' of ' + frames + ' frames, first ' + where)
    return { frames, buried, worst: +worst.toFixed(3) }
  })()`,
})
export default [0, 1, 2, 3].flatMap((k) => [ghosts(k), contained(k)])
