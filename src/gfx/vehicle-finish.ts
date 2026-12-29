/** The panel press stores stretching as additional roughness. Flakes
 * of primer and exposed metal follow the same crease through repair.
 * Drag marks run along the contact, in the car's own space. */
export const ENAMEL = /* glsl */ `
  if (finish.x > .205) {
    float stress = clamp((finish.x - .2) / .34, 0., 1.);
    vec2 uv = vec2(q.x, q.y + .113 * q.x);
    vec4 gouge = texture2D(uGrain, uv * vec2(.67, 6.24) + .047 * g1.gb);
    vec4 edge = texture2D(uGrain, uv * vec2(3.08, 2.67) + .036 * gouge.ra);
    float wear = gouge.a * .76 + edge.g * .57 + g2.r * .53 + stress * .48;
    float fade = (1. - smoothstep(6., 16., far)) * smoothstep(.07, .5, stress);
    float primer = smoothstep(1.397, 1.50, wear) * fade;
    float zinc = smoothstep(1.532, 1.66, wear) * fade;
    c = mix(c, vec3(.043,.035,.046), primer);
    c = mix(c, vec3(.56,.54,.516), zinc);
    finish.y = zinc * .54;
    localRough += .13 * primer - .39 * zinc;
  }
`

/** Rolled edges stay round. On a hard fold the reflection breaks
 * along the facets of the pressed metal. */
export const FOLDS = (enamel: number) => /* glsl */ `
  if (abs(vLook.w - ${enamel}.) < .5) {
    vec3 flatNormal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    normal = normalize(mix(normal, flatNormal, .38 * smoothstep(.23, .47, vLook.x)));
  }
`

export const TREAD = /* glsl */ `
    // Axle is local X. Continuous rain channels with offset shoulder
    // blocks. Fade the smaller cuts before they can strobe while rolling.
    float x = abs(vLP.x), side = smoothstep(.101, .119, x);
    float px = max(.0001, fwidth(vLP.x));
    float grooves = min(abs(x - .022), abs(x - .064));
    float channel = 1. - smoothstep(.003 - px, .006 + px, grooves);
    float block = atan(vLP.y, vLP.z) * (36. / 6.2831853) + .4 * step(0., vLP.x) + x * 5.;
    float w = min(.5, fwidth(block));
    float siping = (1. - smoothstep(.025 - w, .084 + w, abs(fract(block) - .5))) * smoothstep(.028, .078, x);
    float edge = abs(length(vLP.yz) - .256);
    float ridge = (1. - smoothstep(.002, .007, edge)) * side;
    c *= 1. + (1. - smoothstep(4., 12., far)) * (.35 * ridge - .68 * max(channel, siping * (1. - side)));
    c *= 1. - .16 * uWet;
    localRough -= .34 * uWet;
`
