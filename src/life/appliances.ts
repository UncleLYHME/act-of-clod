import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, surface } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { TimeId, WeatherId } from '../rules/conditions.ts'
import type { Building } from '../world/building.ts'
import type { Site } from '../world/context.ts'
import type { Suite } from '../world/shell.ts'
import { forecast } from './forecast.ts'
import type { Switchboard } from './switchboard.ts'

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
const one = new THREE.Vector3(1, 1, 1), view = new THREE.Vector3(), normal = new THREE.Vector3()
interface Fan { suite: Suite; pivot: THREE.Vector3; rate: number; angle: number }
interface Set { suite: Suite; tv: Thing; piece: number }

function blades(): THREE.BufferGeometry {
  const b = new Batch()
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * Math.PI / 2, () => {
    b.box(0.189, 0.03, 0.55, 0, 0, 0.467, 0x814328, LOOK.wood, 0.014, { rz: 0.13 })
    b.box(0.07, 0.026, 0.217, 0, 0, 0.172, 0xd3a259, LOOK.metal, 0)
    b.box(0.18, 0.033, 0.025, 0, 0, 0.683, 0xe9b15b, LOOK.metal, 0, { rz: 0.13 })
  })
  return b.bake()
}

/** Two draws for the whole town. The fan motors stay in the ceiling mesh,
 * and the cabinets and dark glass travel with the actual breakable sets. */
export class Appliances {
  private readonly fans: Fan[] = []
  private readonly sets: Set[] = []
  private readonly rotors: THREE.InstancedMesh
  private readonly screens: THREE.InstancedMesh
  private readonly picture: THREE.CanvasTexture
  private readonly studio: CanvasRenderingContext2D
  private readonly goods: Site['goods']
  private elapsed = 0
  private last = ''

  constructor({ scene, goods }: Site, buildings: readonly Building[]) {
    this.goods = goods
    for (const { shell, structure } of buildings) for (const [cell, suite] of shell.rooms) {
      if (suite.room.decor.lamp === 'fan') {
        const top = structure.cell(cell).f === structure.grid.floors - 1
        const pivot = suite.at.clone().setY(shell.bay(cell).y1 - (top ? 0.3 : 0.15) - 0.089)
        this.fans.push({ suite, pivot, rate: 1.26 + (suite.number % 5) * 0.27, angle: cell * 0.7 })
      }
      for (const { put, thing: tv, piece } of suite.goods) if (put.key === 'telly') this.sets.push({ suite, tv, piece })
    }
    const canvas = Object.assign(document.createElement('canvas'), { width: 384, height: 216 })
    this.studio = canvas.getContext('2d', { alpha: false })!
    this.picture = new THREE.CanvasTexture(canvas)
    this.picture.colorSpace = THREE.SRGBColorSpace
    const glass = new THREE.PlaneGeometry(1.393, 0.775).translate(0, 0.17, 0.063)
    this.screens = new THREE.InstancedMesh(glass, new THREE.MeshBasicMaterial({ map: this.picture }), this.sets.length)
    this.rotors = new THREE.InstancedMesh(blades(), surface(), this.fans.length)
    for (const mesh of [this.screens, this.rotors]) {
      mesh.frustumCulled = false
      mesh.count = 0
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      scene.add(mesh)
    }
  }

  draw(dt: number, eye: THREE.Vector3, lights: Switchboard, time: TimeId, weather: WeatherId): void {
    const { rotors, screens } = this
    rotors.count = screens.count = 0
    if (!lights.calm && !lights.dark) this.elapsed += dt
    for (const f of this.fans) {
      if (f.suite.lost) continue
      if (!lights.calm && lights.powered(f.suite)) f.angle += dt * f.rate
      if (eye.distanceToSquared(f.pivot) > 42 ** 2) continue
      rotors.setMatrixAt(rotors.count++, m.compose(f.pivot, q.setFromAxisAngle(up, f.angle), one))
    }
    for (const { suite, tv, piece } of this.sets) {
      if (!this.goods.attachment(piece, eye, 30, m) || tv.displaced || !lights.powered(suite) || lights.mood(suite) === 'off') continue
      view.setFromMatrixPosition(m).sub(eye)
      if (view.dot(normal.setFromMatrixColumn(m, 2)) > -0.063) continue
      screens.setMatrixAt(screens.count++, m)
    }
    for (const mesh of [rotors, screens]) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
    if (!screens.count) return
    const frame = Math.floor(this.elapsed * 12), key = time + weather + frame
    if (this.last === key) return
    this.last = key
    forecast(this.studio, time, weather, frame / 12)
    this.picture.needsUpdate = true
  }
}
