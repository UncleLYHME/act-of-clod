import * as THREE from 'three'
import { PATTERN, surfaceUniforms } from '../../gfx/surface.ts'
import { SUN } from '../../gfx/sky.ts'
import { TIDE } from './chart.ts'

/** A small, unlit copy of the waterfront reflected below the surface.
 * Share the harbour's geometry. No second pass over downtown, crowds,
 * postprocessing, shadows or rain. Clear pixels are sky in the water. */
export class Reflection {
  private readonly target = new THREE.WebGLRenderTarget(384, 224)
  readonly map = { value: this.target.texture }
  private readonly pass = new THREE.Scene()
  private readonly plane = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * TIDE, 0)
  private readonly pairs: { source: THREE.Mesh; mirror: THREE.Mesh }[] = []
  private readonly guests = new THREE.Group()
  private readonly costumes = new WeakMap<THREE.Mesh, THREE.Mesh>()
  private actor?: THREE.Object3D
  private vehicle?: THREE.Object3D
  private readonly clear = new THREE.Color()
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { uLit: surfaceUniforms.uLit, mid: surfaceUniforms.uMid, sun: { value: SUN } },
    vertexShader: `
      uniform vec3 mid, sun;
      uniform float uLit;
      attribute vec4 aLook, color;
      varying vec3 colour, bays;
      varying float level;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.);
        level = ${TIDE} - p.y;
        vec3 n = normalize(mat3(modelMatrix) * normal) * vec3(1., -1., 1.);
        float sky = clamp(dot(mid, vec3(.4, 1.4, .2)), .08, 1.);
        float light = (.44 + .18 * n.y + 1.21 * max(0., dot(sun, n))) * sky;
        bool windows = aLook.w == ${PATTERN.towers}.;
        bays = windows ? vec3(aLook.xy * .001, 1.) : vec3(0.);
        colour = color.rgb * (light + (windows ? 0. : aLook.z * .001 * uLit));
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform float uLit;
      varying float level;
      varying vec3 colour, bays;
      void main() {
        if (level < -.005) discard;
        vec2 centre = abs(fract(bays.xy) - .5);
        vec3 c = colour;
        if (bays.z > .5 && centre.x < .255 && centre.y < .281) {
          vec2 bay = floor(bays.xy);
          bool lit = fract(dot(bay, vec2(.618, .422))) < (uLit - 1.) * .27;
          c = lit ? vec3(1., .709, .33) : .32 * c;
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  })

  constructor() {
    this.pass.add(this.guests)
  }

  visit(actor: THREE.Object3D, vehicle?: THREE.Object3D): void {
    this.actor = actor
    this.vehicle = vehicle
  }

  /** Keep the reflected hands, face and clothes in step with the doll.
   * A change in the fitting room can replace the whole hierarchy. */
  private readonly guest = (source: THREE.Object3D): void => {
    if (!(source instanceof THREE.Mesh) || !source.geometry.getAttribute('aLook')) return
    let mirror = this.costumes.get(source)
    if (!mirror) {
      mirror = new THREE.Mesh(source.geometry, this.material)
      mirror.frustumCulled = source.frustumCulled
      mirror.matrixAutoUpdate = false
      this.costumes.set(source, mirror)
    }
    mirror.geometry = source.geometry
    mirror.matrix.multiplyMatrices(this.plane, source.matrixWorld)
    mirror.matrixWorldNeedsUpdate = true
    this.guests.add(mirror)
  }

  add(object: THREE.Object3D): void {
    object.traverse(source => {
      if (!(source instanceof THREE.Mesh) || !source.geometry.getAttribute('aLook')) return
      const mirror = new THREE.Mesh(source.geometry, this.material)
      mirror.matrixAutoUpdate = false
      this.pairs.push({ source, mirror })
      this.pass.add(mirror)
    })
  }

  draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    for (const { source, mirror } of this.pairs) {
      mirror.visible = source.visible && !!source.parent?.visible
      if (mirror.visible) {
        mirror.matrix.multiplyMatrices(this.plane, source.matrixWorld)
        mirror.matrixWorldNeedsUpdate = true
      }
    }
    this.guests.clear()
    this.actor?.traverseVisible(this.guest)
    this.vehicle?.traverseVisible(this.guest)
    // Keep the main view's depth buffer and clear colour intact.
    const target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha()
    renderer.getClearColor(this.clear)
    try {
      renderer.setRenderTarget(this.target)
      renderer.setClearColor(0, 0)
      renderer.render(this.pass, camera)
    } finally {
      renderer.setRenderTarget(target)
      renderer.setClearColor(this.clear, alpha)
    }
  }
}
