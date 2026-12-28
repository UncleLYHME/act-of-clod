import * as THREE from 'three'
import { surfaceUniforms } from '../gfx/surface.ts'

/** Cloth rides a travelling crease from the pole. Fit a narrow hem and
 * a light stripe near the loose end. The wind shifts with the rain. */
export function flag(w: number, h: number, color: number, phase = 0, taper = 0, racing = false): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h, 13, 4).translate(w / 2, 0, 0)
  const { uTime, uLit, uWet } = surfaceUniforms
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: true,
    defines: racing ? { RACING: 1 } : {},
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime, uWet, uLit,
      tint: { value: new THREE.Color(color) }, phase: { value: phase }, taper: { value: taper },
    },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float phase, taper, uWet, uTime;
      varying vec2 stitch;
      varying float fold;
      void main(){
        vec3 p = position;
        float t = uTime * (3.4 + 1.5 * uWet) + phase;
        float a = uv.x * 7.6 - t + .32 * sin(uv.y * 4. + t * .66);
        float gust = .115 + .05 * sin(t * .44) + .058 * uWet;
        p.y = p.y * (1. - taper * uv.x) + p.x * (.054 * sin(a - .9) - .15 + .064 * sin(t * .72));
        p.z += p.x * gust * sin(a);
        p.x *= .91 + .05 * sin(a);
        stitch = uv;
        fold = .82 + .2 * cos(a) + .075 * sin(a * 1.8);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 tint;
      uniform float uLit;
      varying vec2 stitch;
      varying float fold;
      void main() {
        #ifdef RACING
          vec2 grid = stitch * vec2(7., 4.);
          vec2 mask = clamp((.25 - abs(fract(grid * .5) - .5)) * 4. / max(fwidth(grid), vec2(.001)), -1., 1.);
          float white = .5 + .5 * mask.x * mask.y;
        #else
          float white = max(step(stitch.x, .054), 1. - step(.046, abs(stitch.x - .817)));
        #endif
        vec3 thread = mix(tint, vec3(.95,.885,.67), white);
        gl_FragColor = vec4(thread * fold * mix(1., .32, smoothstep(1.3, 2.8, uLit)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  const m = new THREE.Mesh(g, material)
  m.renderOrder = 1
  return m
}
