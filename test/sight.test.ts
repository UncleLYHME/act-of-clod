import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { makeRng } from '../src/core/math.ts'
import { Sight } from '../src/gfx/sight.ts'
import { SUN } from '../src/gfx/sky.ts'

const r = makeRng(7), F = new THREE.Frustum(), BALL = new THREE.Sphere(), AT = new THREE.Vector3()
function camera(): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(r.range(48, 100), r.range(0.45, 2.2), 0.15, 1400)
  c.position.set(r.range(-40, 40), r.range(0.4, 40), r.range(-90, 60))
  c.rotation.set(r.range(-1.2, 0.6), r.range(-3.1, 3.1), 0, 'YXZ')
  // the paperwork pushes the picture to one side
  if (r.range(0, 1) > 0.6) c.setViewOffset(1280, 720, 1280 * r.range(-0.2, 0.21), 0, 1280, 720)
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
  return c
}
/** Three's own answer, every half metre of the way down. */
function shaded(c: THREE.PerspectiveCamera, x: number, y: number, z: number, size: number): boolean {
  F.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))
  for (let down = 0; y - down > -size; down += 0.5) if (F.intersectsSphere(BALL.set(AT.set(x, y, z).addScaledVector(SUN, -down / SUN.y), size))) return true
  return false
}
const SUNS = [[-0.52, 0.56, 0.5], [-0.5, 0.3, -0.72], [0.76, 0.42, 0.26], [0.44, 0.6, -0.56]] as const

test('no shadow is missing from any picture the map is still good for, however the camera has moved', () => {
  let kept = 0, left = 0, moved = 0, lost = 0
  for (let n = 0; n < 400; n++) {
    const [x, y, z] = SUNS[n % 4] ?? SUNS[0]
    SUN.set(x, y, z).normalize()
    const s = new Sight(), c = camera()
    s.take(c)
    assert.equal(s.lost(c), false, 'good for the camera it was made for')
    const turn = r.range(0, 0.4), step = r.range(0, 4)
    c.rotation.y += r.range(-turn, turn)
    c.rotation.x += r.range(-turn, turn) / 2
    c.position.add(AT.set(r.range(-step, step), r.range(-step, step), r.range(-step, step)))
    c.fov += r.range(-3, 3)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    if (s.lost(c)) {
      lost++
      continue
    }
    moved++
    for (let i = 0; i < 150; i++) {
      const x = r.range(-70, 70), y = r.range(0, 45), z = r.range(-120, 80), size = r.range(0.1, 6)
      if (s.catches(x, y, z, size)) kept++
      else {
        left++
        assert.equal(shaded(c, x, y, z, size), false, `left out ${[x, y, z, size]}`)
      }
    }
  }
  assert.ok(moved > 100 && lost > 100 && left > kept, `worth the trouble: ${[moved, lost, left, kept]}`)
})

test('after a quick look round the next maps have everything in them, and are good for any camera', () => {
  const s = new Sight(), c = camera(), behind = [c.position.x, 1, c.position.z] as const
  s.take(c)
  c.rotation.y += Math.PI
  c.updateMatrixWorld()
  assert.equal(s.lost(c), true)
  for (let n = 0; n < 10; n++) {
    s.take(c)
    assert.equal(s.lost(camera()), false)
    assert.equal(s.catches(behind[0] + 500, 1, behind[2] + 500, 0.1), true)
  }
  s.take(c)
  assert.equal(s.catches(behind[0] + 500, 1, behind[2] + 500, 0.1) && s.catches(behind[0] - 500, 1, behind[2] - 500, 0.1), false, 'and then it is choosy again')
})
