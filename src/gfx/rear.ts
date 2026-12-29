import * as THREE from 'three'
import { CLOTH, POSE, type Crowd } from '../life/crowd.ts'
import { LAYER } from './layers.ts'
import type { Pool } from './pool.ts'
import { mirrorSides, PATTERN, surfaceUniforms } from './surface.ts'
import { SUN } from './sky.ts'

/** A single wide, short-range view behind the car. Share the street
 * batches and the passengers' poses. No repeat of the main lighting,
 * shadow maps, weather effects, labels, outlines or water reflections. */
export class Rear {
  readonly target = new THREE.WebGLRenderTarget(544, 100)
  readonly camera = new THREE.PerspectiveCamera(25, 5.44, 2.18, 44)
  private readonly frustum = new THREE.Frustum()
  private readonly view = new THREE.Matrix4()
  private readonly pass = new THREE.Scene()
  private readonly pool: Pool
  private readonly people: Crowd
  private readonly scene: THREE.Scene
  private readonly far = { value: 44 }
  private pending = false

  constructor(scene: THREE.Scene, pool: Pool, people: Crowd, footprints: THREE.InstancedMesh) {
    this.scene = scene
    this.pool = pool
    this.people = people
    const { pass } = this
    pass.matrixWorldAutoUpdate = false
    pass.background = surfaceUniforms.uHorizon.value
    pass.overrideMaterial = new THREE.ShaderMaterial({
      uniforms: {
        sky: surfaceUniforms.uMid, horizon: surfaceUniforms.uHorizon,
        wet: surfaceUniforms.uWet, snow: surfaceUniforms.uSnow,
        lit: surfaceUniforms.uLit, sun: { value: SUN }, reach: this.far,
      },
      vertexShader: /* glsl */ `
        #include <batching_pars_vertex>
        uniform vec3 sky, sun;
        uniform float lit, snow, wet;
        attribute vec4 color, aLook;
        varying vec3 paint;
        #ifdef USE_INSTANCING
          ${POSE}
        #endif
        void main() {
          #include <batching_vertex>
          mat4 placement = modelMatrix;
          vec3 p = position, n = normal, dye = color.rgb;
          #ifdef USE_BATCHING
            placement *= batchingMatrix;
          #elif defined(USE_INSTANCING)
            placement *= instanceMatrix;
            p = clodPose(position, false);
            n = clodPose(normal, true);
            ${CLOTH}
            dye = cloth;
          #endif
          n = normalize(mat3(placement) * n);
          float light = clamp(dot(sky, vec3(.4, 1.35, .25)), .205, 1.);
          float day = (.51 + .10 * n.y + max(0., dot(sun, n)) * (.74 - .48 * wet)) * light;
          bool road = aLook.w == ${PATTERN.asphalt}. || aLook.w == ${PATTERN.paving}.;
          if (road && n.y > .8) dye = mix(dye * (.67 - .19 * wet), vec3(.87, .9, .96), snow * .8);
          float glow = aLook.w == ${PATTERN.towers}. ? 0. : aLook.z * .001 * lit;
          paint = dye * (day + glow) + sky * .018;
          gl_Position = projectionMatrix * viewMatrix * placement * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 paint;
        uniform float reach;
        uniform vec3 horizon;
        void main() {
          float fog = smoothstep(.29, 1., 1. / (gl_FragCoord.w * reach));
          gl_FragColor = vec4(mix(paint, horizon, fog), 1.);
        }`,
    })
    mirrorSides(pass.overrideMaterial)
    pass.children.push(footprints)
    // Borrow the big batches without reparenting them. Their lists
    // are culled by each camera, from the same frame's world matrices.
    for (const child of scene.children) {
      if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || child.layers.isEnabled(LAYER.pooled)) continue
      if (child.geometry.hasAttribute('aLook')) pass.children.push(child)
    }
  }

  /** Actually draw once. Compiling only the material misses the driver
   * work for the instanced people and the batched buildings. */
  warm(renderer: THREE.WebGLRenderer): void {
    this.camera.position.set(0, 1.4, 14)
    const people = this.aim()
    if (people) {
      people.count = 0
      people.visible = true
    }
    try { this.draw(renderer) } finally { this.hide() }
  }

  aim(): THREE.InstancedMesh | undefined {
    const { camera, scene, pass } = this
    this.far.value = scene.fog instanceof THREE.Fog ? Math.min(camera.far, scene.fog.far) : camera.far
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const pedestrians = this.people.mirror(this.frustum)
    if (pedestrians && pedestrians.parent !== pass) pass.add(pedestrians)
    this.pending = true
    return pedestrians
  }

  hide(): void {
    this.people.mirror()
  }

  /** The first pane in the picture pays for all three. The pool has
   * already moved, and the main shadow pass has finished by now. */
  readonly draw = (renderer: THREE.WebGLRenderer): void => {
    if (!this.pending) return
    this.pending = false
    const { pass, scene } = this, fixed = pass.children.length
    for (const mesh of this.pool.separate) {
      if (!mesh.geometry.hasAttribute('aLook')) continue
      let o: THREE.Object3D | null = mesh
      while (o?.visible && o !== scene) o = o.parent
      if (o === scene) pass.children.push(mesh)
    }
    const old = renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(this.target)
      renderer.render(pass, this.camera)
    } finally {
      pass.children.length = fixed
      renderer.setRenderTarget(old)
    }
  }
}
