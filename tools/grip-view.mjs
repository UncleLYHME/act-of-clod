// Run after handles.mjs has installed the same doorway setup in the page.
export async function checkReturns(page) {
  await page.setViewportSize({ width: 390, height: 844 })
  const report = await page.evaluate(() => {
    const { game, post, step, input, camera, THREE: T } = clod
    post.resize()
    const point = new T.Vector3(), toLever = new T.Matrix4()
    let contacts = 0, presses = 0, closest = Infinity
    const routes = [
      [4, 0, -1, 'gary'], [4, 4, 1, 'gary'], [4, 0, -1, 'gary', true],
      [0, 2, 1, 'nana'], [24, 8, 1, 'unit'], [24, 8, 1, 'dusty'],
    ]
    for (const hz of [30, 60, 120]) for (const [building, index, side, who, jump] of routes) {
      const { d, w, door, local, swing } = visit.start(index, side, who, 1.03, building)
      const tick = () => step(1, 1 / hz, false)
      const check = (ok, why) => { if (!ok) throw Error(door.name + ' ' + who + ' ' + hz + ' Hz: ' + why) }
      const inFrame = palm => {
        camera.updateMatrixWorld()
        const p = palm.getWorldPosition(point).project(camera)
        check(palm.visible && p.z < 1 && Math.max(Math.abs(p.x), Math.abs(p.y)) < .9, 'grip out of frame on ' + d.touch.phase)
        return p
      }
      let pressed = 0
      input.press('KeyW')
      for (let i = 0; i < hz * 2 && local().z * side > -.51; i++) {
        tick()
        const hand = game.ragdoll.reach
        if (d.touch?.phase !== 'press' || hand?.weight !== 1 || hand.curl !== 1) continue
        inFrame(game.doll.hands[hand.side])
        pressed++
      }
      input.release('KeyW')
      check(pressed > 0, 'no grip on approach')
      presses += pressed
      for (let i = 0; i < hz / 10; i++) tick()
      check(d.nearby === door && d.action === 'Close', 'no Close on leaving the room')
      visit.tap()
      if (jump) {
        for (let i = 0; i < hz * .25; i++) tick()
        check(d.touch?.phase === 'catch' && !swing()?.closing, 'no pivot to interrupt')
        visit.tap('Space')
        tick()
        check(!d.touch && !d.reach && !swing()?.closing && w.vel.y > 0, 'Close ate the jump')
        continue
      }
      let held = 0, returning = 0
      for (let i = 0; i < 2 * hz && swing(); i++) {
        tick()
        const hand = game.ragdoll.reach
        if (!hand?.lever) continue
        // At high frame rates the fingertips used to cross the brass on
        // the way down, between two frames that both looked fine at 60 Hz.
        const palm = game.doll.hands[hand.side]
        if (!palm.visible) continue
        palm.updateWorldMatrix(true, false)
        toLever.makeRotationFromQuaternion(hand.frame).setPosition(hand.at).invert().multiply(palm.matrixWorld)
        const vertices = palm.geometry.getAttribute('position')
        for (let j = 0; j < vertices.count; j++) {
          point.fromBufferAttribute(vertices, j).applyMatrix4(toLever)
          if (Math.abs(point.x) < .07) check(point.y ** 2 + point.z ** 2 > .012 ** 2, 'finger through lever on return')
        }
        if (hand.weight !== 1 || hand.curl !== 1) continue
        const p = inFrame(palm)
        const pay = document.querySelector('.pop')?.getBoundingClientRect()
        if (pay) {
          const x = (1 + p.x) * innerWidth / 2, y = (1 - p.y) * innerHeight / 2
          const distance = Math.hypot(Math.max(0, pay.left - x, x - pay.right), Math.max(0, pay.top - y, y - pay.bottom))
          check(distance > 36, 'room payment over the hand')
          closest = Math.min(closest, distance)
        }
        held++
        if (swing()?.closing) returning++
      }
      check(held >= hz * .15 && returning >= hz * .06 && !swing(), 'missed the returning handle')
      contacts += held
    }
    if (!Number.isFinite(closest)) throw Error('no payment during turn')
    return { presses, contacts, clearance: Math.floor(closest) }
  })
  console.log('Portrait, 30–120 Hz, interrupted turns and room payments', report)
}
