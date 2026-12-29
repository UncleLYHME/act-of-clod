import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import type { Rear } from '../../gfx/rear.ts'
import { LOOK, surfaceUniforms } from '../../gfx/surface.ts'
import type { Axles } from '../axles.ts'
import { wingMirror } from '../car-door.ts'

function pane(rear: Rear, centre: number, width: number, height: number) {
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({
    uniforms: {
      back: { value: rear.target.texture },
      region: { value: new THREE.Vector3(centre, width, height) },
      sky: surfaceUniforms.uMid,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D back;
      uniform vec3 region, sky;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - .5;
        vec2 edge = abs(p) - vec2(.45, .40);
        float rim = length(max(edge * vec2(2., 1.), 0.));
        if (rim > .1) discard;
        vec2 at = vec2(region.x, .49) + vec2(-p.x, p.y) * region.yz;
        vec3 c = texture2D(back, at).rgb;
        float shine = .032 + .05 * smoothstep(.13, .49, p.y + .22 * p.x);
        c = c * vec3(.86, .96, 1.) + sky * shine;
        gl_FragColor = vec4(c * (1. - .31 * smoothstep(.071, .1, rim)), 1.);
      }`,
  }))
  glass.rotation.y = Math.PI
  glass.onBeforeRender = rear.draw
  return glass
}

/** The interior mirror and the two narrower slices down the flanks move
 * with the suspended cab. Only the driver needs the live glass. */
export class Mirrors {
  readonly group = new THREE.Group()
  private readonly housing = new THREE.Group()
  private truck?: boolean
  private readonly sides: ReturnType<typeof pane>[]
  readonly rear: Rear

  constructor(rear: Rear) {
    this.rear = rear
    const face = pane(rear, .5, .549, .89)
    face.position.z = -.012
    face.scale.set(.199, .059, 1)
    const trim = new Batch()
      .box(.218, .078, .022, 0, 0, 0, 0x272637, LOOK.rubber, .011)
      .box(.029, .011, .013, 0, -.041, .002, 0x353143, LOOK.rubber, .005)
      .box(.019, .058, .02, 0, .055, .01, 0x393448, LOOK.rubber, .006)
      .box(.041, .017, .028, 0, .079, .009, 0x212130, LOOK.rubber, .006)
      .mesh(false)
    this.housing.add(trim, face)
    this.housing.rotation.set(.05, .275, -.069, 'YXZ')
    this.sides = [-1, 1].map(side => pane(rear, .5 + side * .278, .296, .86))
    this.group.add(this.housing, ...this.sides)
    this.group.visible = false
  }

  stow(): void {
    this.group.visible = false
    this.rear.hide()
  }

  private mount(truck: boolean): void {
    this.truck = truck
    const { x, y, z, width, height, depth } = wingMirror(truck)
    this.sides.forEach((side, i) => {
      const sign = i ? 1 : -1
      side.position.set(x * sign, y, z - depth / 2 - .0015)
      side.scale.set(width * .96, height * .96, 1)
      const region = side.material.uniforms.region!.value
      if (truck) region.set(.5 + sign * .255, .082, .926)
      else region.set(.5 + sign * .278, .296, .86)
    })
  }

  aim(axles: Axles, cam: THREE.PerspectiveCamera, centre: number, lean: number): void {
    const { group, housing, rear } = this, { truck, chassis, root } = axles
    group.visible = true
    group.position.copy(root.position)
    group.quaternion.copy(root.quaternion).multiply(chassis.quaternion)
    // Follow the seating adjustment on narrow phones. On a short
    // screen leave the map and the fare slip either side of the frame.
    const narrow = 1 - THREE.MathUtils.smoothstep(cam.aspect, .56, 1.38)
    const tall = 1 - THREE.MathUtils.smoothstep(cam.aspect, .63, .92)
    const wide = THREE.MathUtils.smoothstep(cam.aspect, 1.44, 2.3)
    const width = globalThis.innerWidth ?? 1280
    const short = 1 - THREE.MathUtils.smoothstep(width, 585, 886)
    const pocket = tall * (1 - THREE.MathUtils.smoothstep(width, 319, 402))
    housing.scale.setScalar(.709 - .219 * narrow - .079 * pocket)
    housing.position.set((truck ? -.389 : -.36) + (.196 + wide * .113 - .058 * short) * (1 - narrow) - .011 * tall + .03 * pocket,
      (truck ? 1.173 : .867) + .017 * narrow, truck ? 1.356 : .309)
    housing.position.x += centre
    housing.position.y -= .023 * lean
    housing.rotation.y = .21 * (1 - narrow)
    housing.rotation.z = -.048 * (1 - narrow)
    if (truck !== this.truck) this.mount(truck)
    const lens = rear.camera
    lens.position.set(0, truck ? 1.064 : .728, 0).applyQuaternion(group.quaternion).add(group.position)
    lens.quaternion.copy(group.quaternion)
    lens.rotateX(-.071)
    rear.aim()
  }
}
