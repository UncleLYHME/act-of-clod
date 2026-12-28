// Render the lane function from the running light shader. Compare the
// result with the road map every half metre, a little off the paint edges.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { BORDER, CROSS, LOOP, STUNT, WASH, newRoad } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=mid&blank', { width: 800, height: 450 })
const w = 524, h = 552, left = -130.077, top = -159.013
try {
  const data = await page.evaluate(({ w, h, left, top }) => {
    const { game: g, step, post, renderer, camera, THREE: T } = clod
    g.setting({ weather: 'rain', time: 'night' })
    g.play('roam')
    step(16, 1 / 60, true)
    const lights = g.climate.glints.patches
    const quad = lights.clone()
    const mat = quad.material = lights.material.clone()
    const map = mat.fragmentShader.split('void main()')[0]
    mat.vertexShader = 'void main(){gl_Position=vec4(position.xy,0.,1.);}'
    mat.fragmentShader = map + `
      void main() {
        vec2 p = vec2(${left}, ${top}) + (gl_FragCoord.xy - .5) * .5;
        vec3 road = lane(p);
        gl_FragColor = vec4(float(abs(road.x) <= road.z), rut(road,.5), road.z * .1, 1.);
      }`
    mat.transparent = false
    quad.geometry = lights.geometry.clone()
    quad.geometry.instanceCount = 1
    quad.frustumCulled = false
    quad.visible = true
    const target = post.body.clone()
    target.setSize(w, h)
    const raw = new Uint8Array(w * h * 4), scene = new T.Scene()
    scene.add(quad)
    const old = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, w, h, raw)
    renderer.setRenderTarget(old)
    target.dispose()
    quad.geometry.dispose()
    mat.dispose()
    const rows = []
    for (let i = 0; i < h; i++) rows.push(btoa(String.fromCharCode(...raw.subarray(w * 4 * i, w * 4 * (i + 1)))))
    return rows
  }, { w, h, left, top })
  assert.deepEqual(errors, [])
  const rows = data.map(s => Buffer.from(s, 'base64'))
  const wrong = []
  let streets = 0, count = 0
  for (let j = 0; j < h; ++j) for (let i = 0; i < w; ++i) {
    const x = left + i / 2, z = top + j / 2
    const street = (Math.abs(x) < 5.2 && z > -42 && z < 48) ||
      (Math.abs(z - CROSS) < 4.2 && Math.abs(x) < BORDER.end) || newRoad(x, z)
    if (street) streets++
    if (street !== (rows[j][4 * i] > 128)) {
      if (wrong.length < 6) wrong.push({ x, z, street })
      count++
    }
  }
  assert.equal(count, 0, count + ' samples disagree with the map, including ' + JSON.stringify(wrong))
  let tyres = 0
  function tread(x, z) {
    const i = Math.round((x - left) * 2), j = Math.round((z - top) * 2)
    const k = rows[j][4 * i + 1]
    assert.ok(k > 55, 'no tyre wear at ' + [x, z, k])
    tyres++
  }
  for (const offset of [-.83, .83]) {
    tread(WASH.x + offset, WASH.start)
    tread(STUNT.x - 1.62 + offset, STUNT.start)
    for (const e of [-1, 1]) {
      const r = LOOP.bend + e * LOOP.lane + offset
      for (const a of [0, Math.PI / 6, Math.PI / 4, Math.PI / 2]) {
        tread(LOOP.x - LOOP.bend + r * Math.cos(a), LOOP.south - LOOP.bend + r * Math.sin(a))
      }
    }
  }
  console.log('PASS', { samples: w * h, streets, tyres })
} finally {
  await browser.close()
}
