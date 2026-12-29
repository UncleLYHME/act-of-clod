import * as THREE from 'three'

// One horizontal depth profile per bulb. Store the distance along the
// car's axis so a wall spanning the street has a straight cutoff.
export const REACH = 22
export const SLOPE = .57
export const WIDTH = 49
export const stops = new Uint8Array(WIDTH * 2)
const depth = new THREE.DataTexture(stops, WIDTH, 1, THREE.RGFormat)
depth.magFilter = depth.minFilter = THREE.LinearFilter
depth.needsUpdate = true
export const dipped = {
  uLampA: { value: new THREE.Vector4(0, 0, 0, 0) },
  uLampB: { value: new THREE.Vector4(0, 0, 0, 0) },
  uBeam: { value: new THREE.Vector4(0, 0, 0, 0) },
  uStops: { value: depth },
}

export const BEAMS = /* glsl */ `
uniform vec4 uBeam, uLampA, uLampB;
uniform sampler2D uStops;
float headlight(vec3 p, vec3 n, vec4 lamp, vec2 channel, float toe) {
  if (lamp.w == 0.) return 0.;
  vec3 r = p - lamp.xyz;
  float ahead = dot(r.xz, uBeam.xy);
  if (ahead <= .016 || ahead > ${REACH}.) return 0.;
  float across = dot(r.xz, vec2(uBeam.y, -uBeam.x));
  float height = r.y - uBeam.w * ahead;
  float width = .23 + ahead * .49;
  float spread = abs(across - toe * ahead) / width;
  float cutoff = 1. - smoothstep(.039 - .015 * ahead, .22 + .015 * ahead, height);
  float pool = cutoff * (1. - smoothstep(.31, 1., spread))
    * smoothstep(-.28 - ahead * .52, -.11 - ahead * .115, height);
  if (pool <= 0.) return 0.;
  float slope = across / max(ahead, .27);
  float sampleAt = .5 + slope * ${(WIDTH - 1) / (2 * WIDTH * SLOPE)};
  float stopAt = dot(texture2D(uStops, vec2(sampleAt, .5)).rg, channel) * ${REACH}.;
  // Body colliders sit just inside the visible panel. Fade behind
  // them, allowing the near face itself to pick up the light.
  float open = 1. - smoothstep(stopAt + .12, stopAt + .53 + .043 * ahead, ahead);
  float facing = max(0., dot(n, -normalize(r)));
  float floorLight = .56 * max(0., n.y);
  float range = (1. - smoothstep(9., ${REACH}., ahead)) / (1. + ahead * ahead * .008);
  return open * pool * range * min(1., facing + floorLight) * lamp.w;
}
`

export const LIT_SURFACE = /* glsl */ `
if (uBeam.z > 0.) {
  vec3 world = cameraPosition - vViewPosition * mat3(viewMatrix);
  vec3 n = vWN;
  float beam = headlight(world, n, uLampA, vec2(1., 0.), -.059) +
               headlight(world, n, uLampB, vec2(0., 1.), .059);
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .912, .72) * (uBeam.z * beam);
}
`
