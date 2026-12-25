import * as THREE from 'three'
import { SUN } from './sky.ts'

/** How much wider than the picture, and how many metres of room round that. */
const WIDER = 1.3, ROOM = 6
/** Shadows do not fall any deeper than this. */
const FLOOR = -3
/** How many shadow maps get everything after somebody has looked round in a hurry. */
const WARY = 10
const PV = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), AHEAD = new THREE.Vector3(), EYE = new THREE.Vector3(), IN = new THREE.Vector3()

/**
 * Whose shadows are worth drawing: whatever throws one into the picture, or close enough to be in it before the next
 * map. Half of what the sun can see does neither. `lost` says when a camera has got further than that, and then there
 * has to be a new map at once, so that no shadow is ever missing.
 */
export class Sight {
  /** Left, right, bottom and top of the picture: which way is in, and how far. */
  private readonly sides = new Float64Array(16)
  /** How much further in a shadow gets for every metre it falls. */
  private readonly slant = new Float64Array(4)
  /** Everything is in the map, so it will do for any picture. */
  private all = true
  private wary = 0

  /** A new map, for this camera. */
  take(camera: THREE.PerspectiveCamera): void {
    const { sides, slant } = this, e = PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements
    this.all = this.wary > 0
    this.wary = Math.max(0, this.wary - 1)
    for (let i = 0; i < 4; i++) {
      const row = i >> 1, k = (i % 2 ? -1 : 1) / WIDER, at = (c: number): number => (e[c * 4 + 3] ?? 0) + (e[c * 4 + row] ?? 0) * k, long = IN.set(at(0), at(1), at(2)).length()
      IN.divideScalar(long).toArray(sides, i * 4)
      sides[i * 4 + 3] = at(3) / long + ROOM
      slant[i] = Math.max(0, -IN.dot(SUN) / SUN.y)
    }
  }
  /** Whether a ball, or its shadow on the way down, comes anywhere near the picture. */
  catches(x: number, y: number, z: number, r: number): boolean {
    if (this.all) return true
    const { sides: s, slant } = this, fall = Math.max(0, y + r - FLOOR)
    for (let i = 0, k = 0; i < 4; i++, k += 4) if ((s[k] as number) * x + (s[k + 1] as number) * y + (s[k + 2] as number) * z + (s[k + 3] as number) + (slant[i] as number) * fall < -r) return false
    return true
  }
  /** True if this camera sees places the map was not drawn for. */
  lost(camera: THREE.PerspectiveCamera): boolean {
    if (this.all) return false
    const { sides } = this, p = camera.projectionMatrix.elements, w = 1 / (p[0] ?? 1), h = 1 / (p[5] ?? 1)
    camera.matrixWorld.extractBasis(X, Y, AHEAD)
    // straight ahead is not the middle while the picture is slid to one side
    AHEAD.negate().addScaledVector(X, (p[8] ?? 0) * w).addScaledVector(Y, (p[9] ?? 0) * h)
    EYE.setFromMatrixPosition(camera.matrixWorld)
    for (let k = 0; k < 16; k += 4) {
      IN.fromArray(sides, k)
      // the eye with some room to spare, and then all four corners, however far away they are
      if (IN.dot(EYE) + (sides[k + 3] ?? 0) >= ROOM / 2 && IN.dot(AHEAD) >= Math.abs(IN.dot(X)) * w + Math.abs(IN.dot(Y)) * h) continue
      this.wary = WARY
      return true
    }
    return false
  }
}
/** There is one sun, and one camera. */
export const SIGHT = new Sight()
