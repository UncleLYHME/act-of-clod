/** A round baler rolls a continuous sheet into a spiral. Keep the
 * fibres in axle space so they turn with the bale as it rolls. */
export const STRAW = /* glsl */ `
  float turn = atan(vLP.z, vLP.y + .00001) / 6.2831853;
  float radius = length(vLP.yz);
  float end = step(.583, abs(vLP.x)) * step(.48, an.x);
  vec2 axis = vec2(mix(vLP.x, radius, end), turn);
  // Sample a whole number of tiles around the circumference. Take the
  // short derivative over the wrap to avoid a blurry seam.
  vec2 dx = dFdx(axis), dy = dFdy(axis);
  dx.y -= round(dx.y);
  dy.y -= round(dy.y);
  vec2 scale = vec2(1.52, 4.);
  vec4 knots = textureGrad(uGrain, axis * scale, dx * scale, dy * scale);
  vec2 wisps = axis + vec2(knots.g * .034, axis.x * .097);
  scale = vec2(19., 7.);
  vec4 straw = textureGrad(uGrain, wisps * scale, dx * scale, dy * scale);
  scale = vec2(37., 11.);
  vec4 loose = textureGrad(uGrain, (axis - vec2(.027 * knots.b, axis.x * .144)) * scale, dx * scale, dy * scale);
  float coil = radius * 10.27 - turn + .86 * (knots.a - .5) + .35 * (straw.r - .5);
  float layer = smoothstep(.21, .48, abs(fract(coil) - .5)) - .31;
  float fibres = dot(vec4(straw.ag, loose.gr) - .5, vec4(.94, .77, 1.04, -.67));
  float seam = smoothstep(.004, .034, abs(abs(vLP.x) - .407));
  float shade = mix(.71 + .28 * seam, 1.12 * smoothstep(-.051, .144, radius), end);
  c *= mix(.99, shade * (.99 + clamp(fibres, -.64, .82) + end * layer * .28), near);
  c *= mix(vec3(.85, .97, .7), vec3(1.15, 1.13, 1.18), smoothstep(.31, .66, knots.r));
`
