import * as THREE from 'three'
import { GRAVITY } from '../physics/physics.ts'
import type { Sling } from './sling.ts'

const DOTS = 26
const V = new THREE.Vector3(), M = new THREE.Matrix4()

export function dots(): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd447, fog: false }), DOTS)
  mesh.frustumCulled = false
  mesh.visible = false
  return mesh
}

/** Where this is probably going. Only the first part; the rest is the claimant's problem. */
export function drawDots(mesh: THREE.InstancedMesh, s: Sling, time: number): void {
  const dir = s.direction(V), show = s.pull > 0.04
  mesh.visible = show
  if (!show) return
  const v = s.launchSpeed, wave = (time * 1.6) % 1
  for (let i = 0; i < DOTS; i++) {
    const t = ((i + wave) / DOTS) * 1.75
    // grow with distance so the line stays readable, fade out before it gives the answer away
    const k = (1 - t / 1.75) * Math.min(1, t * 5) * (0.7 + t * 2.6)
    M.makeScale(k, k, k).setPosition(s.pouch.x + dir.x * v * t, s.pouch.y + 0.35 + dir.y * v * t - 0.5 * GRAVITY * t * t, s.pouch.z + dir.z * v * t)
    mesh.setMatrixAt(i, M)
  }
  mesh.instanceMatrix.needsUpdate = true
}
