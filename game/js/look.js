import * as THREE from 'three';
const detail = { value: 1 };
const NOISE = `
float kh(vec2 p){ p = mod(p, 917.); vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + 1.), f.x), f.y); }
`;
const wrap = (m, key, fn) => {
  const base = m.onBeforeCompile, was = m.customProgramCacheKey(), name = key + ':' + was;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.uniforms.uDetail = detail; s.vertexShader = 'varying vec2 kUv; varying vec3 kPos;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n kUv = uv; kPos = position;'); s.fragmentShader = 'uniform float uDetail; varying vec2 kUv; varying vec3 kPos;\n' + NOISE + s.fragmentShader; fn(s); };
  m.customProgramCacheKey = () => name; m.needsUpdate = true;
};
export const roadLook = m => wrap(m, 'road', s => {
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float kRough = 0.;
  { vec2 q = kPos.xz; float px = fwidth(q.x) + fwidth(q.y), lane = fract(kUv.x);
    float mac = kn(q / 11.) * .6 + kn(q / 3.1) * .4; diffuseColor.rgb *= .8 + .4 * mac;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.07, .96), smoothstep(.45, .8, kn(q / 23. + 5.)));
    vec2 cell = vec2(floor(kUv.x), floor(kUv.y / 3.5)), f = vec2(lane, fract(kUv.y / 3.5)); float r = kh(cell + floor(q / 97.) * 13.);
    if (r > .92) { vec2 lo = vec2(.04 + .3 * kh(cell + 3.), .06 + .35 * kh(cell + 5.)), hi = vec2(.96 - .3 * kh(cell + 7.), .94 - .3 * kh(cell + 9.));
      vec2 e = min(f - lo, hi - f) * vec2(3.6, 14.); float d = min(e.x, e.y), inside = smoothstep(-.02, .06, d), seam = 1. - smoothstep(.03, .08 + px, abs(d));
      diffuseColor.rgb *= mix(1., r > .97 ? 1.12 : .83, inside); diffuseColor.rgb *= 1. - .3 * seam; kRough += inside * (r > .97 ? .05 : -.08); }
    float oil = exp(-pow((lane - .5) / .1, 2.)) * (.35 + .9 * kn(vec2(kUv.x * 3., kUv.y * .8))); diffuseColor.rgb *= 1. - .24 * oil;
    float track = exp(-pow((abs(lane - .5) - .25) / .075, 2.)); diffuseColor.rgb *= 1. + .09 * track; kRough -= .14 * track + .1 * oil;
    float seg = floor(kUv.y / 9.), sf = fract(kUv.y / 9.), h = kh(vec2(seg, floor(kUv.x)) + floor(q / 131.) * 7.);
    if (h > .82) { float x = abs(lane - .5 - .1 * sin(sf * 2.6 + h * 40.) * sin(h * 91.)); float mark = (1. - smoothstep(.012, .035, abs(x - .23))) * sin(sf * 3.14159) * (.5 + .5 * kn(q * 2.)); diffuseColor.rgb *= 1. - .24 * mark; }
    if (uDetail > .5 && px < .11) {
      vec2 w = q + (vec2(kn(q * 1.3), kn(q * 1.3 + 7.)) - .5) * 1.1 + (vec2(kn(q * 6.), kn(q * 6. + 3.)) - .5) * .28;
      float crack = (1. - smoothstep(.002, .006 + px * .2, abs(kn(w * .8) - .5))) * smoothstep(.3, .62, kn(q * 1.7 + 11.)), mask = smoothstep(.6, .76, kn(q / 9. + 3.));
      diffuseColor.rgb *= 1. - .42 * crack * mask * clamp(1.8 - px * 9., 0., 1.);
      diffuseColor.rgb *= 1. + (kh(floor(q * 22.)) - .5) * .34 * clamp(1.4 - px * 16., 0., 1.);
    }
  }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + kRough, .05, 1.);');
});
export const paintLook = m => wrap(m, 'paint', s => {
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 q = kPos.xz + kPos.y; float wear = smoothstep(.48, .78, kn(q * 2.1) * .55 + kn(q * 11.) * .45) * (.4 + .6 * kn(q / 17.));
    diffuseColor.rgb = mix(diffuseColor.rgb * .93, vec3(.13, .13, .125), wear * .7); }`);
});
export const grime = (m, fade = .16) => wrap(m, 'grime' + fade, s => {
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float u = kPos.x + kPos.z, y = kPos.y;
    float streak = smoothstep(.48, .82, kn(vec2(u * 2.6, y * .22))) * smoothstep(.2, .8, kn(vec2(u * .37, y * .7)));
    diffuseColor.rgb *= (1. - .34 * streak) * (.84 + .3 * kn(vec2(u * .45, y * .55) + 9.));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), ${fade.toFixed(2)}); }`);
});
export const POST_HEAD = 'uniform float near, far, haze, ao, focal, thin; uniform vec3 hazeCol; uniform vec2 texel;\n';
export const POST_SCENE = `
    if (o.a > .5) { highp float d0 = texture2D(z, u).r;
      if (d0 < .999999) { highp float k = far - near, w0 = (far - d0 * k) / (near * far); float dist = 1. / w0;
        if (ao > 0. && dist < 45.) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), r = clamp(.28 * focal / dist, 2., 11.), occ = 0.;
          for (int i = 0; i < 3; i++) { float an = (float(i) + j) * 1.0472; vec2 off = vec2(cos(an), sin(an)) * r * (.35 + .65 * fract(j * 3.7 + float(i) * .27)) * texel;
            highp float wa = (far - texture2D(z, u + off).r * k) / (near * far), wb = (far - texture2D(z, u - off).r * k) / (near * far);
            float c = ((wa + wb) * .5 - w0) / w0; occ += smoothstep(.008, .045, c) * (1. - smoothstep(.06, .14, max(wa, wb) / w0 - 1.)) * step(.5, min(texture2D(t, u + off).a, texture2D(t, u - off).a)); }
          s *= 1. - ao * min(occ * .26, .5) * (1. - smoothstep(28., 45., dist)); }
        s = mix(s, hazeCol, min(.6, 1. - exp(-max(dist - 50., 0.) / 2200.)) * haze * (1. - thin * smoothstep(1500., 3500., dist))); } }
`;
export const POST_GRADE = `
    { vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(.299, .587, .114)), g = clamp((c.g - max(c.r, c.b)) * 5., 0., 1.);
      c = mix(c, vec3(l) * vec3(1., .99, .9), g * .18) * (1. - .04 * g);
      c = mix(vec3(dot(c, vec3(.299, .587, .114))), c, .88);
      c = mix(c, c * c * (3. - 2. * c), .2);
      c = c * vec3(.97, .962, .95) + vec3(.016, .02, .028);
      c *= 1. - .17 * smoothstep(.32, .8, length((u - .5) * vec2(1.1, 1.)));
      gl_FragColor.rgb = c + (fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 43758.5453) - .5) / 160.; }
`;
export const postUniforms = () => ({ near: { value: .1 }, far: { value: 9000 }, haze: { value: 0 }, thin: { value: 0 }, ao: { value: 0 }, focal: { value: 500 }, hazeCol: { value: new THREE.Color() }, texel: { value: new THREE.Vector2() } });
const TINT = new THREE.Color(.9, .97, 1.08);
export const postFrame = (u, cam, rt, scene, night, lite) => {
  detail.value = lite ? 0 : 1;
  u.near.value = cam.near; u.far.value = cam.far; u.ao.value = lite || scene.fog.far < 1000 ? 0 : 1; u.texel.value.set(1 / rt.width, 1 / rt.height); u.focal.value = rt.height * .5 * cam.projectionMatrix.elements[5];
  u.haze.value = THREE.MathUtils.smoothstep(scene.fog.far, 1500, 6000) * (1 - .85 * night); u.hazeCol.value.copy(scene.fog.color).multiply(TINT);
};
