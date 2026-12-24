// Contact sheets of everybody in everything they can buy, with every stage of bandage: shots/wardrobe-<person>-<page>.png
// node tools/wardrobe.mjs [person ...]
import { writeFileSync } from 'node:fs'
import { ITEMS } from '../src/rules/catalogue.ts'
import { PERSON_IDS } from '../src/rules/people.ts'
import { open } from './browser.mjs'

const who = process.argv.slice(2), COLS = 7
await Promise.all(PERSON_IDS.filter((p) => !who.length || who.includes(p)).map(async (id) => {
  const mine = ITEMS.filter((i) => i.who === id), last = (slot) => mine.findLast((i) => i.slot === slot).id
  const looks = [{}, ...mine.map((i) => ({ [i.slot]: i.id })), Object.fromEntries(['hair', 'eyes', 'body', 'feet', 'back'].map((s) => [s, last(s)])), Object.fromEntries(['eyes', 'hat', 'body', 'back'].map((s) => [s, last(s)]))]
  const { browser, page, errors } = await open('?manual&q=low&blank', { width: 640, height: 720 })
  for (let n = 0; n * COLS < looks.length; n++) {
    const url = await page.evaluate(({ id, looks }) => {
      const { game, camera, step, renderer, THREE } = clod, W = 230, H = 300
      const sheet = Object.assign(document.createElement('canvas'), { width: W * looks.length, height: H * 4 }), c = sheet.getContext('2d')
      bot.seat(id)
      game.toMenu()
      // a plain studio: drawing the town behind every photo takes minutes
      const scene = new THREE.Scene()
      scene.background = new THREE.Color(0x8fa3b5)
      const sun = new THREE.DirectionalLight(0xfff0d8, 2.6)
      sun.position.set(-2, 4, -5)
      scene.add(new THREE.HemisphereLight(0xdfeaf5, 0x8a7a70, 1.7), sun)
      renderer.setRenderTarget(null)
      looks.forEach((worn, x) => {
        game.tryOn(worn)
        for (let stage = 0; stage < 4; stage++) {
          const v = [0, 0.8, 2, 3.2][stage]
          game.doll.treat(Object.fromEntries(['head', 'chest', 'pelvis', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR'].map((p) => [p, v])))
          step(1, 1 / 60, false)
          scene.add(game.doll.root)
          const at = game.ragdoll.limbs.chest.body.translation(), back = worn.back && Object.keys(worn).length === 1, a = back ? 2.4 : 0.35 * (stage % 2 ? 1 : -1)
          camera.clearViewOffset()
          camera.position.set(at.x + Math.sin(Math.PI + a) * 3, at.y + 0.45, at.z + Math.cos(Math.PI + a) * 3)
          camera.lookAt(at.x, at.y - 0.02, at.z)
          camera.fov = 46
          camera.aspect = 640 / 720
          camera.updateProjectionMatrix()
          renderer.render(scene, camera)
          c.drawImage(renderer.domElement, renderer.domElement.width * 0.07, 0, renderer.domElement.width * 0.86, renderer.domElement.height, x * W, stage * H, W, H)
        }
        c.font = '700 15px sans-serif'
        c.lineWidth = 4
        c.strokeStyle = '#fff'
        c.strokeText(Object.values(worn).join(' ') || id, x * W + 6, 18)
        c.fillText(Object.values(worn).join(' ') || id, x * W + 6, 18)
      })
      return sheet.toDataURL('image/png')
    }, { id, looks: looks.slice(n * COLS, (n + 1) * COLS) })
    writeFileSync(`shots/wardrobe-${id}-${n}.png`, Buffer.from(url.split(',')[1], 'base64'))
    console.log(`shots/wardrobe-${id}-${n}.png`)
  }
  for (const e of new Set(errors)) console.log('ERROR', e)
  await browser.close()
}))
