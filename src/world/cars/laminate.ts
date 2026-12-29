import * as THREE from 'three'
import { makeRng, TAU } from '../../core/math.ts'

let shared: THREE.CanvasTexture | undefined

/** A metre of fractured glass. Draw the thin branches once and let
 * the mipmaps soften them as the car recedes. All panes share this
 * texture, with a different angle, centre and reach at each impact. */
export function fractures(): THREE.CanvasTexture {
  if (shared) return shared
  const panel = document.createElement('canvas')
  panel.width = panel.height = 768
  const g = panel.getContext('2d')!, rng = makeRng(791)
  g.translate(384, 384)
  g.strokeStyle = g.fillStyle = '#fff'
  g.lineJoin = 'round'

  // A few long, spreading faults and shorter forks. The tiny steps
  // around the impact grow into much longer edges in unbroken glass.
  function fault(x: number, y: number, angle: number, length: number, width: number, split: boolean): void {
    g.beginPath()
    g.moveTo(x, y)
    let turn = angle
    for (let r = 0; r < length;) {
      const step = rng.range(3, 9) + .078 * r
      turn += rng.range(-.23, .23) + (angle - turn) * .17
      x += step * Math.cos(turn)
      y += step * Math.sin(turn)
      g.lineTo(x, y)
      r += step
      if (split && rng.chance(.09) && r < length * .8) {
        forks.push([x, y, turn + rng.pick([-1, 1]) * rng.range(.28, .83), (length - r) * rng.range(.18, .61)])
      }
    }
    g.globalAlpha = rng.range(.6, .98)
    g.lineWidth = width
    g.stroke()
  }
  const forks: [number, number, number, number][] = []
  for (let i = 0; i < 38; i++) {
    const long = i % 3 === 0
    fault(0, 0, (i + rng()) * TAU / 38, long ? rng.range(174, 350) : rng.range(42, 161),
      long ? rng.range(1.2, 2.1) : rng.range(.5, 1.3), true)
  }
  for (const fork of forks) fault(...fork, rng.range(.57, 1.13), false)

  // Incomplete arcs around the crushed centre, with a bright fringe
  // where individual chips are still held in the interlayer.
  for (let i = 0; i < 71; i++) {
    const r = 6 + 149 * rng() ** 2.86, start = TAU * rng()
    const end = start + rng.range(.24, 1.35)
    g.beginPath()
    for (let a = start; a < end; a += rng.range(.045, .15)) {
      const radius = r + rng.range(-2.4, 2.4) + Math.sin(a * 6.4) * r * .049
      g.lineTo(Math.cos(a) * radius, Math.sin(a) * radius)
    }
    g.globalAlpha = rng.range(.4, .95)
    g.lineWidth = rng.range(.63, 1.76)
    g.stroke()
  }
  for (let i = 0; i < 970; i++) {
    const angle = TAU * rng(), r = 86 * rng() ** 2.3
    g.globalAlpha = rng.range(.31, .92)
    g.fillRect(r * Math.cos(angle), r * Math.sin(angle), rng.range(.7, 3.1), rng.range(.8, 3.4))
  }
  return shared = new THREE.CanvasTexture(panel)
}

export const FRACTURE = /* glsl */ `
if (vHit.z > 0.) {
  vec2 p = vPane - vHit.xy;
  float spin = vHit.w * 6.28318;
  vec2 uv = .5 + mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * p;
  float radius = .085 + .43 * vHit.z;
  float strength = 1. - smoothstep(radius * .61, radius, length(p));
  float cut = texture2D(uFractures, uv).a * strength;
  float rim = texture2D(uFractures, uv + vec2(.0015, -.001)).a * strength * (1. - cut);
  outgoingLight *= 1. - .84 * rim;
  vec3 fleck = vec3(.74, .93, 1.) * (.43 + .72 * uHorizon);
  outgoingLight = mix(outgoingLight, fleck, cut);
  diffuseColor.a = min(1., diffuseColor.a + .58 * cut + .31 * rim);
}
`
