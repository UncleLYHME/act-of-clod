import * as THREE from 'three'
import { currentPad } from '../core/input.ts'
import type { Contact } from '../gfx/contact.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import type { Slot } from '../rules/tuning.ts'
import type { Vehicle } from '../world/garage/customs.ts'
import type { Game } from './game.ts'

/** Turn the camera about the real car. The tyres, occupant and chassis
 * stay exactly where the player parked them, even when parked askew. */
export function showroom(game: Game, vehicle: Vehicle, camera: THREE.PerspectiveCamera, contact: Contact) {
  const { town, rig, doll } = game
  const a = vehicle.car.spec.axles!, hood = a.covers.find(c => c.kind === 'hood')
  const boot = a.covers.find(c => c.kind === 'boot')
  const closed = hood?.angle ?? 0, latched = boot?.angle ?? 0
  rig.driverView.restore(camera)
  const back = rig.bookmark(), lightsOff = game.sky.workshop()
  const aim = new THREE.Vector3(), eye = new THREE.Vector3()
  surfaceUniforms.uPeep.value.setScalar(0)
  doll.reveal(1, false)
  let angle = -.81, part: Slot = 'paint', detail = false, dirty = true
  let width = 0, height = 0
  const draw = () => {
    camera.updateMatrixWorld()
    town.draw(0, camera)
    contact.draw(game.physics, town, game.walker, game.ragdoll, true, camera.position)
    game.sky.update(a.root.position)
    game.climate.draw(0, camera.position, false)
  }
  function focus(slot: Slot, close = slot !== 'paint'): void {
    part = slot
    detail = close
    angle = slot === 'rims' ? -1.36 : slot === 'wing' ? -2.62 : slot === 'engine' ? -.16 : slot === 'boost' ? Math.PI + .06 : -.81
    hood?.pose(detail && part === 'engine' ? hood.arc : 0)
    boot?.pose(detail && part === 'boost' ? boot.arc : 0)
    dirty = true
  }
  function turn(rad: number): void {
    if (detail) {
      detail = false
      hood?.pose(0)
      boot?.pose(0)
    }
    angle += rad
    dirty = true
  }
  function frame(area: HTMLElement, dt: number): void {
    const stick = currentPad()?.axes[2] ?? 0
    if (Math.abs(stick) > .23) turn(stick * dt * 2.6)
    if (!dirty && width === innerWidth && height === innerHeight) return
    const r = area.getBoundingClientRect()
    if (!r.width || !r.height) return
    width = innerWidth
    height = innerHeight
    dirty = false
    const { truck } = a
    // Fit the subject into the unobscured rectangle after notches, portrait
    // layouts and any UI zoom. Do not change the drawing buffer or its aspect.
    let range = 6.7, pitch = .317
    let across = truck ? 6.14 : 5.53, high = truck ? 4.11 : 3.43
    aim.set(0, truck ? .38 : .21, 0)
    if (detail && part === 'engine') {
      aim.set(0, truck ? .243 : .194, truck ? 2.05 : 1.34)
      pitch = truck ? .117 : .89
      range = 2.75
      across = truck ? 1.59 : 2.25
      high = truck ? 1.14 : 1.6
    } else if (detail && part === 'rims') {
      aim.copy(a.tyres[1]!.position)
      pitch = .086
      range = 2.22
      across = 1.7
      high = 1.21
    } else if (detail && part === 'boost') {
      aim.set(0, .223, -1.476)
      pitch = .512
      range = 2.12
      across = 1.47
      high = 1.02
    } else if (detail && part === 'wing') {
      aim.set(0, .42, -1.46)
      pitch = .29
      range = 3.67
      across = 3.19
      high = 2.28
    }
    const horizontal = Math.cos(pitch) * range
    eye.set(Math.sin(angle) * horizontal, Math.sin(pitch) * range, Math.cos(angle) * horizontal)
    aim.applyQuaternion(a.root.quaternion).add(a.root.position)
    camera.position.copy(eye).applyQuaternion(a.root.quaternion).add(aim)
    camera.lookAt(aim)
    const span = Math.max(across / r.width, high / r.height) * height
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(span / (2 * range)))
    camera.setViewOffset(width, height, (width - r.left - r.right) / 2, (height - r.top - r.bottom) / 2, width, height)
    town.shopView(camera.position)
    draw()
  }
  return {
    vehicle, focus, turn, frame,
    get detail() { return detail },
    close() {
      town.shopView()
      hood?.pose(closed)
      boot?.pose(latched)
      lightsOff()
      back()
      camera.updateProjectionMatrix()
      draw()
    },
  }
}

export type Showroom = ReturnType<typeof showroom>
