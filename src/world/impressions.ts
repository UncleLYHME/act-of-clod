import * as THREE from 'three'
import { surfaceUniforms } from '../gfx/surface.ts'

// A 20 m run needs more short segments on wheels than on foot.
const SIZE = 160
export const PRINT = { shoe: 0, springs: 1, slippers: 2, flippers: 3, skates: 4, roll: 5 }

/** The shoe points down +Z. Its heel ends 11 cm behind the ankle,
 * and the toe comes 21 cm ahead. Mirror the arch on the other foot. */
export function impressions() {
  const clock = { value: 0 }
  const material = new THREE.ShaderMaterial({
    uniforms: { clock, grain: surfaceUniforms.uGrain, uLit: surfaceUniforms.uLit },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      uniform float clock;
      attribute vec2 angles;
      varying vec2 shoe;
      varying vec3 spot;
      varying float ink, snow, style;
      void main() {
        // The plane never uses its Z column. Pack the strike time,
        // signed strength and type of surface alongside the pose.
        vec3 data = instanceMatrix[2].xyz;
        shoe = position.xy * vec2(sign(data.y), 1.);
        style = floor(data.z * .5);
        vec3 p = position;
        // Each line segment starts at the preceding axle and ends
        // at the current one. Share their edges even during a turn.
        if (style > 4.5) {
          float turn = position.y < 0. ? angles.x : angles.y;
          p.x *= cos(turn);
          p.y += position.x * sin(turn) / length(instanceMatrix[1].xz);
        }
        spot = (instanceMatrix * vec4(p, 1.)).xyz;
        snow = data.z - 2. * style;
        float age = (clock - data.x) / mix(6.7, 11., snow);
        ink = abs(data.y) * (1. - smoothstep(.18, 1., age));
        ink *= 1. - smoothstep(13., 27., distance(cameraPosition, spot));
        gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 shoe;
      varying vec3 spot;
      varying float ink, snow, style;
      uniform sampler2D grain;
      uniform float uLit;
      void main() {
        vec2 q = shoe;
        float grit = texture2D(grain, spot.xz * 1.48).g;
        float heel = length((q - vec2(-.002,-.107)) * vec2(1.,1.097)) - .056;
        float toe = length((q - vec2(.004,.050)) * vec2(1.,.708)) - .077;
        float arch = length(q - vec2(.109,-.051)) - .080;
        float d = min(heel, max(toe,-arch));
        float ridges = cos(255. * (q.y + abs(q.x) * .23));
        if (style > 4.5) {
          // A pair of rubber rollers in contact along a curved path.
          d = abs(abs(q.x) - .074) - .019;
          ridges = cos(661. * q.x);
        } else if (style > 3.5) {
          // At rest, two contact patches per axle.
          d = length((abs(q) - vec2(.074,.1035)) * vec2(1.,1.55)) - .021;
          ridges = cos(576. * q.x);
        } else if (style > 2.5) {
          // Rubber foot pocket. The flexible end of the fin curves upwards.
          vec2 corner = abs(q) - vec2(.079, .146);
          d = length(max(corner, 0.)) + min(max(corner.x,corner.y),0.) - .012;
          ridges = cos(189. * q.x);
        } else if (style > 1.5) {
          d = (length(q * vec2(1.,.445)) - .083) * 1.3;
          ridges = cos(155. * (q.y - abs(q.x) * .31));
        } else if (style > .5) {
          d = length(q) - .088;
          ridges = cos(290. * length(q));
        }
        d += (grit - .5) * (style > 3.5 ? .007 : .019);
        float w = max(.002, fwidth(d) * .65);
        float full = 1. - smoothstep(-w,w,d);
        float seam = smoothstep(.001,.007 + w,abs(d + .006));
        float tread = 1. - .36 * smoothstep(.38,.87,ridges) * (1. - smoothstep(.003,.013,w));
        float weight = full * (.43 + .57 * seam) * tread * (.67 + .48 * grit);
        float glance = 1. - clamp(normalize(cameraPosition - spot).y, 0., 1.);
        vec3 colour = mix(vec3(.009,.012,.024) + vec3(.148,.205,.278) * pow(glance,3.), vec3(.084,.109,.18), snow);
        float edge = snow * .29 * (1. - smoothstep(.002,.012 + w,abs(d - .005)));
        float light = mix(1., .249, smoothstep(1.35, 2.5, uLit));
        gl_FragColor = vec4(light * mix(colour, vec3(.94,.97,1.), edge * 3.), ink * (weight + edge));
      }`,
  })
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(.23, .42), material, SIZE)
  const angles = new THREE.InstancedBufferAttribute(new Float32Array(SIZE * 2), 2).setUsage(THREE.DynamicDrawUsage)
  mesh.geometry.setAttribute('angles', angles)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  return { mesh, clock, angles }
}
