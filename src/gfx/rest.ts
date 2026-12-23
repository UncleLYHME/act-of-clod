import * as THREE from 'three'

/** Frames after which it is looked over anyway, whatever it says. */
const LAP = 10
let turns = 0

/** What a resting object had to say for itself last time. */
export interface Rest { /** Goes up every time it, or something about it, has changed. */ news: number }

/**
 * Three works out where everything in the scene is in every frame. Nearly all of a town is exactly where it was.
 * From now on this object only has it done when it has been moved or hidden. If it has parts that move by themselves,
 * whoever moves them adds one to `userData.stir`.
 */
export function rest(o: THREE.Object3D): Rest {
  const r: Rest = { news: 0 }, usual = o.updateMatrixWorld, { position: p, userData: u } = o
  let x = NaN, y = 0, z = 0, shown = false, mask = 0, stir = u.stir, t = turns++ % LAP
  o.updateMatrixWorld = function (force) {
    // nothing in this town turns on the spot without so much as a wobble, and if it does it only has to wait for its turn
    if (x === p.x && y === p.y && z === p.z && shown === o.visible && mask === o.layers.mask && stir === u.stir && !force && ++t % LAP) return
    x = p.x
    y = p.y
    z = p.z
    shown = o.visible
    mask = o.layers.mask
    stir = u.stir
    r.news++
    usual.call(o, force)
  }
  return r
}
