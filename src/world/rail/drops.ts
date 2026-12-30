import * as THREE from 'three'
import { SUN } from '../../gfx/sky.ts'
import { surfaceUniforms } from '../../gfx/surface.ts'

interface Parcel {
  p: THREE.Vector3
  v: THREE.Vector3
  r: number
  age: number
}

/** Loft a round jet between successive parcels. Each cross section
 * belongs to one parcel, so adjacent pieces meet even on a bend. As
 * the flow breaks up the same rings close into individual droplets. */
export function beads(limit: number, tint = new THREE.Color(0xffffff)) {
  const sleeve = new THREE.CylinderGeometry(1, 1, 2, 8, 4, true)
  const g = new THREE.InstancedBufferGeometry()
  g.setIndex(sleeve.getIndex())
  g.setAttribute('position', sleeve.getAttribute('position'))
  function field(name: string) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(4 * limit), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute(name, a)
    return a
  }
  const from = field('origin'), to = field('target'), start = field('launch'), end = field('arrive')
  const { uLit, uHorizon, uMid, uTop } = surfaceUniforms
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLit, uHorizon, uMid, uTop, tint: { value: tint }, sun: { value: SUN } },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute vec4 origin, target, launch, arrive;
      varying vec3 n, eye;
      varying float fade;
      void main() {
        bool joined = launch.w > 0.;
        float along = .5 + position.y * .5;
        vec3 aim = mix(launch.xyz,arrive.xyz,along);
        float speed = max(.001,length(aim));
        vec3 dir = aim / speed;
        vec3 side = normalize(vec3(aim.z, .0, .00001 - aim.x));
        vec3 radial = side * position.x + cross(side,dir) * position.z;
        vec4 centre = mix(origin,target,along);
        float distanceToEye = distance(cameraPosition,centre.xyz);
        float r = centre.w + clamp(distanceToEye,0.,16.) * .00068;
        vec3 p = centre.xyz;
        if (joined) {
          p += radial * r;
          n = radial;
        } else {
          float a = position.y * 1.570796;
          p += radial * r * cos(a) + dir * sin(a) * (r + .00187 * speed);
          n = radial * cos(a) + dir * sin(a);
        }
        eye = cameraPosition - p;
        fade = abs(launch.w) * smoothstep(.15,.59,distanceToEye);
        vec4 mvPosition = viewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 n, eye;
      varying float fade;
      uniform vec3 uTop, uHorizon, uMid, sun, tint;
      uniform float uLit;
      void main() {
        vec3 v = normalize(eye), normal = normalize(n);
        vec3 ray = reflect(-v,normal);
        float edge = 1. - clamp(dot(v,normal),0.,1.);
        float skyward = smoothstep(-.27,.18,ray.y);
        float bright = 1. - .76 * smoothstep(1.36,2.48,uLit);
        vec3 sky = mix(uHorizon,uMid,smoothstep(.04,.35,ray.y));
        sky = mix(sky,uTop,smoothstep(.41,1.,ray.y));
        vec3 water = mix(vec3(.047,.144,.194)*bright,sky,skyward);
        float light = max(0.,dot(ray,sun));
        float line = 1. - smoothstep(.0,.145,abs(ray.y+.37));
        float rim = smoothstep(.38,.91,edge);
        float shine = pow(light,26.) * 3.4 + pow(light,4.) * .31 + .82 * line + .55 * rim;
        vec3 c = water * .84 + bright * vec3(.078,.158,.19) + shine * bright;
        gl_FragColor = vec4(c * tint,fade * clamp(.52 + .29 * edge + shine * .46,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const object = new THREE.Mesh(g, material)
  object.visible = object.frustumCulled = false
  object.renderOrder = 2
  return {
    object,
    set(i: number, a: Parcel, b: Parcel | undefined, alpha: number) {
      const z = b ?? a
      from.setXYZW(i, a.p.x, a.p.y, a.p.z, a.r * (b ? 1 - .35 * a.age : .846))
      to.setXYZW(i, z.p.x, z.p.y, z.p.z, z.r * (b ? 1 - .35 * z.age : .846))
      start.setXYZW(i, a.v.x, a.v.y, a.v.z, b ? alpha : -alpha)
      end.setXYZW(i, z.v.x, z.v.y, z.v.z, 0)
    },
    show(n: number) {
      object.visible = n !== 0
      g.instanceCount = n
      if (n) start.needsUpdate = end.needsUpdate = from.needsUpdate = to.needsUpdate = true
    },
  }
}
