import * as THREE from 'three'
import { surfaceUniforms } from '../../gfx/surface.ts'
import { WASH } from '../layout.ts'

/** A film of water above the painted steel. Reflect the two illuminated
 * lintels and the sky analytically so the wash needs no second camera. */
export function runoff() {
  const { uMid, uHorizon, uGrain } = surfaceUniforms
  const state = new THREE.Vector3()
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uMid, uHorizon, uGrain, state: { value: state },
    },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 p;
      varying vec2 q;
      void main() {
        p = (modelMatrix * vec4(position,1.)).xyz;
        q = vec2(position.x,-position.y);
        vec4 mvPosition = viewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 p;
      varying vec2 q;
      uniform vec3 uMid, uHorizon, state;
      uniform sampler2D uGrain;
      void main() {
        vec3 v = normalize(cameraPosition - p);
        vec4 grain = texture2D(uGrain,q * .137);
        float drain = abs(q.y) - ${WASH.gate};
        float wet = 1. - smoothstep(7.41,9.62,abs(q.y) + grain.r * 1.57);
        wet *= 1. - smoothstep(1.78,2.31,abs(q.x) + .195 * grain.g);
        if (wet < .01) discard;
        float jet = 1. - smoothstep(.11,2.21,abs(drain));
        vec4 ripple = texture2D(uGrain, q * vec2(.32,.746) + vec2(.02,-.11) * state.x);
        vec2 n = (ripple.gb - .5) * (.025 + .22 * jet * state.y);
        vec3 reflected = reflect(-v,normalize(vec3(n.x,1.,n.y)));
        vec2 top = q + reflected.xz * 4.3 / max(.027,reflected.y);
        float light = (1. - smoothstep(.21,.53,abs(abs(top.y) - ${WASH.gate}))) *
          (1. - smoothstep(2.62,2.91,abs(top.x)));
        float foam = (1. - smoothstep(.02,.117,abs(drain - .74 * (grain.r - .5)))) *
          (.42 + .58 * ripple.r) * state.y;
        foam += jet * smoothstep(.81,1.22,ripple.b + .67 * grain.g) * state.z;
        float edge = pow(1. - clamp(v.y,0.,1.),3.);
        vec3 sky = mix(uHorizon,uMid,clamp(reflected.y,0.,1.));
        vec3 shine = mix(vec3(.021,.072,.093),sky,.22 + .49 * edge);
        shine += vec3(.55,.97,1.) * (light + .66 * foam);
        float intensity = wet * (.31 + .27 * edge + .28 * jet * state.y + .12 * ripple.r + .39 * foam);
        gl_FragColor = vec4(shine,clamp(intensity,0.,.92));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  const object = new THREE.Mesh(new THREE.PlaneGeometry(4.58, 19.36), material)
  object.position.y = .056
  object.rotation.x = -Math.PI / 2
  return { state, object }
}
