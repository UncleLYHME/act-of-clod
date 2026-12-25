import * as THREE from 'three'

/**
 * Works out the box and the ball a shape fits in, the way Three would, but straight from the numbers. Three goes through
 * a function call for every coordinate, and for a whole town on a phone that is nine seconds.
 */
export function bounds<G extends THREE.BufferGeometry>(g: G): G {
  const p = g.getAttribute('position').array, used = g.index?.array, box = g.boundingBox = new THREE.Box3(), ball = g.boundingSphere = new THREE.Sphere()
  if (used && !used.length || !p.length) return g
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] ?? 0, y = p[i + 1] ?? 0, z = p[i + 2] ?? 0
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
    if (z < z0) z0 = z
    if (z > z1) z1 = z
  }
  box.min.set(x0, y0, z0)
  box.max.set(x1, y1, z1)
  const { x: cx, y: cy, z: cz } = box.getCenter(ball.center)
  let far = 0
  for (let i = 0; i < p.length; i += 3) far = Math.max(far, ((p[i] ?? 0) - cx) ** 2 + ((p[i + 1] ?? 0) - cy) ** 2 + ((p[i + 2] ?? 0) - cz) ** 2)
  ball.radius = Math.sqrt(far)
  return g
}

/** The same for some of the corners in `place`. */
export function reach(corners: ArrayLike<number>, place: Float32Array): { box: THREE.Box3; ball: THREE.Sphere } {
  const box = new THREE.Box3(), ball = new THREE.Sphere()
  if (!corners.length) return { box, ball }
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let i = 0; i < corners.length; i++) {
    const v = (corners[i] as number) * 3, x = place[v] as number, y = place[v + 1] as number, z = place[v + 2] as number
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
    if (z < z0) z0 = z
    if (z > z1) z1 = z
  }
  box.min.set(x0, y0, z0)
  box.max.set(x1, y1, z1)
  const { x: cx, y: cy, z: cz } = box.getCenter(ball.center)
  let far = 0
  for (let i = 0; i < corners.length; i++) {
    const v = (corners[i] as number) * 3, x = (place[v] as number) - cx, y = (place[v + 1] as number) - cy, z = (place[v + 2] as number) - cz, d = x * x + y * y + z * z
    if (d > far) far = d
  }
  ball.radius = Math.sqrt(far)
  return { box, ball }
}
