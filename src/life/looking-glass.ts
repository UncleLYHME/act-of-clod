import * as THREE from 'three'
import type { Ragdoll } from '../actor/ragdoll.ts'
import { LAYER } from '../gfx/layers.ts'
import { Roll } from '../gfx/roll.ts'
import { mirrorSides, PATTERN, surfaceUniforms } from '../gfx/surface.ts'
import type { Limb } from '../physics/physics.ts'
import { fractures } from '../world/cars/laminate.ts'
import type { Site } from '../world/context.ts'
import { GLASS } from '../world/rooms/dressing.ts'
import type { Furniture, Suite } from '../world/shell.ts'
import { CLOTH, POSE, type Crowd } from './crowd.ts'
import type { Switchboard } from './switchboard.ts'

const { width, height, y, z } = GLASS
const glass = new THREE.Matrix4().makeTranslation(0, y, z)
const BACK = new THREE.Quaternion(0, 1, 0, 0)

/** Put the eye behind the glass at its own height and lateral position.
 * Use the four edges of the frame as the camera frustum. Anything behind
 * the silver (including the stand) is on the near side of the cut. */
export function reflect(camera: THREE.PerspectiveCamera, pane: THREE.Matrix4, eye: THREE.Vector3): boolean {
  const inverse = camera.matrixWorldInverse.copy(pane).invert()
  const p = camera.position.copy(eye).applyMatrix4(inverse)
  const { x: u, y: v, z: d } = p
  if (d <= .02) return false
  p.setZ(-d).applyMatrix4(pane)
  camera.quaternion.setFromRotationMatrix(pane).multiply(BACK)
  camera.near = d
  camera.far = d + 21
  camera.projectionMatrix.makePerspective(u - width / 2, u + width / 2, height / 2 - v, -height / 2 - v, d, camera.far)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld()
  return true
}

/** A close, single pass over the interior batches, nearby shoppers and
 * the actual doll. No second draw of the street, sky or post effects. */
function reflectedPaint(left: THREE.Vector4, right: THREE.Vector4): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { left: { value: left }, right: { value: right } },
    vertexShader: /* glsl */ `
      #include <batching_pars_vertex>
      attribute vec4 color;
      varying vec3 vDye, vPrint, vPoint;
      #ifdef USE_BATCHING
        attribute vec4 aLook;
      #endif
      #ifdef USE_INSTANCING
        ${POSE}
      #endif
      void main() {
        #include <batching_vertex>
        mat4 placement = modelMatrix;
        vec3 p = position, n = normal, dye = color.rgb;
        vPrint = vec3(-1.);
        vPoint = vec3(0.);
        #ifdef USE_BATCHING
          placement *= batchingMatrix;
          vec3 axis = abs(n);
          vPrint.xy = axis.y > .6 ? p.xz : axis.x > axis.z ? p.zy : p.xy;
          vPrint.z = mod(aLook.w, 32.);
          vPoint = (placement * vec4(p, 1.)).xyz;
        #elif defined(USE_INSTANCING)
          placement *= instanceMatrix;
          p = clodWorn() ? clodPose(position, false) : vec3(0., -.3, 0.);
          n = clodPose(normal, true);
          ${CLOTH}
          dye = cloth;
        #endif
        vec3 surface = normalize(mat3(viewMatrix * placement) * n);
        float key = max(0., dot(surface, vec3(.49, .58, .65)));
        float rim = pow(max(0., 1. - abs(surface.z)), 3.);
        vDye = dye * (.42 + .58 * key + .12 * surface.y) + rim * .026;
        gl_Position = projectionMatrix * viewMatrix * placement * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDye, vPrint, vPoint;
      uniform vec4 left, right;
      float contact(vec4 shoe) {
        vec3 d = (vPoint - shoe.xyz) * vec3(4.4, 9., 4.4);
        return shoe.w * (1. - smoothstep(0., 1., dot(d, d)));
      }
      void main() {
        vec3 colour = vDye;
        if (vPrint.z > -.5) {
          vec2 q = vPrint.xy * 2.;
          float blur = .004 + fwidth(q.x) + fwidth(q.y);
          if (abs(vPrint.z - ${PATTERN.checks}.) < .5) {
            float check = mod(floor(q.x) + floor(q.y), 2.);
            colour *= mix(1. - check * .5, .75, smoothstep(.18, .75, blur));
          } else if (abs(vPrint.z - ${PATTERN.stripes}.) < .5) {
            colour *= 1. - .34 * smoothstep(-blur, blur, abs(fract(q.x) - .5) - .25);
          }
          colour *= 1. - .69 * max(contact(left), contact(right));
        }
        gl_FragColor = vec4(colour, 1.);
      }`,
  })
}

function silver(texture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      picture: { value: texture }, cracks: { value: fractures() },
      broken: { value: false }, hit: { value: new THREE.Vector2() },
      silvering: { value: 1 }, light: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 pane;
      void main() {
        pane = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 pane;
      uniform sampler2D picture, cracks;
      uniform vec2 hit;
      uniform float silvering, light;
      uniform bool broken;
      void main() {
        vec2 uv = vec2(1. - pane.x, pane.y);
        vec2 inset = abs(uv - .5);
        float bevel = smoothstep(.482, .5, max(inset.x, inset.y));
        float gleam = 1. - smoothstep(.0, .06, abs(uv.x - uv.y * 1.55 - .365));
        vec3 face = texture2D(picture, uv).rgb;
        vec3 tint = vec3(.65, .81, .91);
        vec3 colour = mix(tint * .52, face * vec3(.83, .918, 1.) + tint * .014, silvering);
        colour = (colour + tint * (.052 * gleam + .18 * bevel)) * light;
        if (broken) {
          vec2 p = (pane - hit) * vec2(.73, 1.54);
          float line = texture2D(cracks, .5 + p).a;
          float edge = texture2D(cracks, .5 + p + vec2(.0026, .0021)).a;
          colour = mix(colour * (1. - edge * .89), vec3(.87, .98, 1.), min(1., 1.4 * line));
        }
        gl_FragColor = vec4(colour, 1.);
      }`,
  })
}

function screen({ piece, thing }: Furniture, suite: Suite) {
  const hit = new THREE.Vector2(.5, .5)
  thing.spec.onSmack = (t, { at }) => {
    if (t.knocked) return
    const p = at.clone().sub(t.body.translation() as THREE.Vector3)
    p.applyQuaternion(new THREE.Quaternion().copy(t.body.rotation() as THREE.Quaternion).invert())
    hit.set(.5 + p.x / width, .5 + (p.y - y) / height).clampScalar(.035, .965)
  }
  thing.spec.onReset = () => hit.set(.5, .5)
  return { piece, thing, suite, hit }
}

export class LookingGlass {
  private visitor?: THREE.Group
  private readonly left = new THREE.Vector4()
  private readonly right = new THREE.Vector4()
  private readonly point = new THREE.Vector3()
  private readonly area = new THREE.Sphere(new THREE.Vector3(), .92)
  private readonly target = new THREE.WebGLRenderTarget(288, 608)
  private readonly pass = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera()
  private readonly frustum = new THREE.Frustum()
  private readonly view = new THREE.Matrix4()
  private readonly mount = new THREE.Matrix4()
  private readonly screens: ReturnType<typeof screen>[]
  private readonly people: Crowd
  private readonly site: Site
  private readonly pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), silver(this.target.texture))

  constructor(site: Site, suites: readonly Suite[], people: Crowd) {
    this.site = site
    this.people = people
    this.screens = suites.flatMap(s => s.goods.filter(g => g.put.key === 'fitting').map(g => screen(g, s)))
    const { pass, pane } = this
    pass.matrixWorldAutoUpdate = false
    pass.background = surfaceUniforms.uMid.value
    pass.overrideMaterial = reflectedPaint(this.left, this.right)
    mirrorSides(pass.overrideMaterial)
    for (const child of site.scene.children) if (child instanceof Roll) pass.children.push(child)
    this.camera.layers.enable(LAYER.away)
    this.camera.layers.enable(LAYER.portrait)
    pane.visible = pane.matrixAutoUpdate = false
    pane.renderOrder = 1
    pane.onBeforeRender = renderer => this.paint(renderer)
    site.scene.add(pane)
  }

  /** The reflection uses its own material on the town, clothes and doll.
   * Draw all three variants while the rest of the game is warming up. */
  warm(renderer: THREE.WebGLRenderer, visitor: THREE.Group, at: THREE.Vector3): void {
    const { camera, people } = this
    camera.position.copy(at).z += 3
    camera.far = 21
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const residents = this.shoppers()
    if (residents) {
      residents.count = 0
      residents.visible = true
    }
    this.visitor = visitor
    try { this.paint(renderer) } finally {
      if (residents) residents.visible = false
      people.mirror()
    }
  }

  visit(root: THREE.Group, doll: Ragdoll, floor: number): void {
    if (!this.pane.visible) return
    this.visitor = root
    this.shoe(this.left, doll.limbs.shinL, floor)
    this.shoe(this.right, doll.limbs.shinR, floor)
  }

  private shoe(shadow: THREE.Vector4, { body }: Limb, floor: number): void {
    if (!isFinite(floor)) { shadow.w = 0; return }
    const p = this.point.set(0, -.2, 0).applyQuaternion(body.rotation() as THREE.Quaternion).add(body.translation() as THREE.Vector3)
    shadow.set(p.x, floor, p.z, 1 - THREE.MathUtils.smoothstep(p.y - floor, .08, .29))
  }

  /** Only the closest visible face needs a live image. The wooden
   * stand and its back are ordinary physics furniture at any distance. */
  aim(eye: THREE.PerspectiveCamera, lights: Switchboard): void {
    const { pane, mount, view, frustum, area } = this
    pane.visible = false
    let reach = 6
    for (const { piece, thing, hit, suite } of this.screens) {
      if (!this.site.goods.attachment(piece, eye.position, reach + 1.5, mount)) continue
      mount.multiply(glass)
      const distance = eye.position.distanceTo(area.center.setFromMatrixPosition(mount))
      if (distance >= reach) continue
      frustum.setFromProjectionMatrix(view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse))
      if (!frustum.intersectsSphere(area)) continue
      if (this.point.copy(eye.position).applyMatrix4(view.copy(mount).invert()).z <= .02) continue
      pane.matrix.copy(mount)
      pane.matrixWorldNeedsUpdate = pane.visible = true
      pane.material.uniforms.broken!.value = thing.knocked
      pane.material.uniforms.hit!.value = hit
      pane.material.uniforms.light!.value = .34 + .66 * Math.min(1, lights.glow(suite, area.center))
      reach = distance
    }
    if (!pane.visible || !reflect(this.camera, pane.matrix, eye.position)) {
      pane.visible = false
      this.people.mirror()
      return
    }
    pane.material.uniforms.silvering!.value = 1 - THREE.MathUtils.smoothstep(reach, 4, 6)
    this.shoppers()
  }

  private shoppers(): THREE.InstancedMesh | undefined {
    const { frustum, view, camera } = this
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const residents = this.people.mirror(frustum)
    if (residents && residents.parent !== this.pass) this.pass.add(residents)
    return residents
  }

  private paint(renderer: THREE.WebGLRenderer): void {
    const { pass, visitor } = this, original = pass.children.length
    const old = renderer.getRenderTarget()
    // At eye level the body is hidden as a group. Borrow the children
    // so their own visibility (clothes, bandages, either hand) survives.
    if (visitor) {
      visitor.updateWorldMatrix(true, true)
      pass.children.push(...visitor.children)
    }
    try {
      renderer.setRenderTarget(this.target)
      renderer.render(pass, this.camera)
    } finally {
      pass.children.length = original
      renderer.setRenderTarget(old)
    }
  }
}
