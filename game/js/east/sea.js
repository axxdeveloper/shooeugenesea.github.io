import * as THREE from 'three';
import { uniforms } from './shore.js';
import { C, SUHUA } from './cfg.js';

const NEAR = 3000;
let tile = null;
export const prepare = () => { tile ??= waves(); };
function waves() {
  const N = 256, h = new Float32Array(N * N); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 70; n++) { const kx = Math.round((R() - .5) * 2 * (3 + n * .4)), ky = Math.round((R() - .5) * 2 * (3 + n * .4)), k = Math.hypot(kx, ky); if (!k) continue; const a = 1 / k ** 1.35, ph = R() * 6.283; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] += a * (1 - Math.abs(Math.sin((kx * x + ky * y) / N * Math.PI + ph))); }
  const d = new Uint8Array(N * N * 4); let lo = 1e9, hi = -1e9; for (const v of h) lo = Math.min(lo, v), hi = Math.max(hi, v);
  const at = (x, y) => h[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; d[k] = 128 + Math.max(-127, Math.min(127, (at(x + 1, y) - at(x - 1, y)) * 520)); d[k + 1] = 128 + Math.max(-127, Math.min(127, (at(x, y + 1) - at(x, y - 1)) * 520)); d[k + 2] = (at(x, y) - lo) / (hi - lo) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const VERT = `
varying vec3 vS; varying vec2 vW, vC; uniform vec2 uOw, uCoastO;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vS = w.xyz; vW = w.xz + uOw; vC = (w.xz - uCoastO) / 6144.; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = min(gl_Position.z, gl_Position.w * .99999); }`;
const FRAG = `
varying vec3 vS; varying vec2 vW, vC;
uniform sampler2D uWave, uCoastA, uCoastB; uniform vec3 top, hor, sun, dir, fogColor; uniform float t, night;
vec3 lin(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
void main(){
  vec3 V = cameraPosition - vS; float dist = length(V); V /= dist;
  float D = -400., milky = .15, calm = 0., inside = 0.;
  if (vC.x > 0. && vC.y > 0. && vC.x < 1. && vC.y < 1.) { vec4 a = texture2D(uCoastA, vC), b = texture2D(uCoastB, vC); inside = smoothstep(0., .06, min(min(vC.x, 1. - vC.x), min(vC.y, 1. - vC.y))); D = mix(-400., (a.r - .5) * 640., inside); milky = b.r; calm = b.g; }
  float depth = max(0., -D);
  vec2 g = vec2(0.);
  vec4 w1 = texture2D(uWave, vW / 64. + vec2(t * .018, t * .011)), w2 = texture2D(uWave, vec2(vW.y, -vW.x) / 23.27 + vec2(-t * .031, t * .024)), w3 = texture2D(uWave, vW / 256. + vec2(t * .006, -t * .004));
  g += (w1.rg - .5) * 1.05; g += vec2(-(w2.g - .5), w2.r - .5) * .5; g += (w3.rg - .5) * 1.1;
  g *= (1. - .62 * calm) / (1. + dist / 1400.);
  float bend = texture2D(uWave, vW / 420. + vec2(t * .002, .2)).b * 9.;
  float p1 = dot(vW, vec2(.0884, -.0342)) - t * .95 + bend, p2 = dot(vW, vec2(.0467, .0232)) - t * .7 - bend * .7;
  float swell = (sin(p1) * .6 + sin(p2) * .4) * (1. - .7 * calm) * (1. - smoothstep(900., 2600., dist));
  g += (vec2(.0884, -.0342) * cos(p1) * 4.6 + vec2(.0467, .0232) * cos(p2) * 5.) * (1. - .7 * calm) * (1. - smoothstep(900., 2600., dist));
  vec3 n = normalize(vec3(-g.x * .55, 1., -g.y * .55));
  vec3 r = reflect(-V, n); r.y = abs(r.y);
  vec3 sky = mix(hor, top, pow(clamp(r.y * 1.7, 0., 1.), .66));
  float fres = .02 + .98 * pow(1. - max(dot(n, V), 0.), 5.); fres = min(fres, .34);
  vec3 deep = lin(3., 50., 112.), mid = lin(4., 88., 146.), shal = lin(30., 148., 156.), surf = lin(64., 190., 178.);
  vec3 body = mix(shal, mid, smoothstep(12., 85., depth)); body = mix(body, deep, smoothstep(70., 330., depth));
  float cloud = texture2D(uWave, vW / 2048. + vec2(.31, .72)).b;
  body = mix(body, surf, (1. - smoothstep(9., 46., depth + (w3.b - .5) * 26.)) * inside * .85);
  body = mix(body, lin(98., 168., 168.), milky * (1. - smoothstep(25., 190. + 130. * cloud, depth + (w3.b - .5) * 60.)) * .92);
  body = mix(body, lin(96., 118., 102.), (1. - smoothstep(1., 8., depth)) * .5);
  body *= (.82 + .36 * cloud) * (.9 + .2 * w3.b) * (1. + swell * .3);
  vec3 lightAmt = (hor * .45 + top * .35 + sun * max(dir.y, .1) * .4);
  vec3 c = mix(body * lightAmt * 1.75, sky * vec3(.66, .84, 1.02), fres);
  float s = max(dot(r, normalize(vec3(dir.x, max(dir.y, .06), dir.z))), 0.);
  c += sun * (pow(s, 600.) * 7. + pow(s, 90.) * .42 + pow(s, 14.) * .05) * (1. - night * .85);
  float ft = texture2D(uWave, vW / 17.3 + vec2(t * .02, 0.)).b, fu = texture2D(uWave, vW / 61. - vec2(0., t * .012)).b;
  float foam = 0.;
  if (D > -110.) {
    float wob = (fu - .5) * 16. + (ft - .5) * 5.;
    float ph = fract((D + wob) / 17. - t * .17);
    float crest = smoothstep(.72, .97, ph) * (1. - smoothstep(.975, 1., ph));
    float near = smoothstep(-36. + 18. * calm, -6., D + wob * .5);
    foam = crest * near * smoothstep(.28, .62, ft + (fu - .5) * .7);
    float swash = 1.6 + 1.4 * sin(t * .9 + fu * 9.);
    foam = max(foam, smoothstep(-6.5 + wob * .12, -swash, D) * (.45 + .75 * ft));
    foam = max(foam, smoothstep(-22., -4., D + wob) * smoothstep(.55, .85, ft) * .65);
    float roll = fract((D + wob * 1.6) / 34. - t * .13);
    foam = max(foam, smoothstep(.8, .93, roll) * (1. - smoothstep(.95, 1., roll)) * smoothstep(-100., -34., D + wob) * smoothstep(.3, .6, ft * .5 + fu * .5));
    foam *= (1. - .7 * calm) * inside * (1. - .92 * smoothstep(-.5, 6., D + (ft - .5) * 12. + (fu - .5) * 8.));
  }
  float cap = smoothstep(.8, .93, w3.b * .55 + w1.b * .45) * smoothstep(.55, .8, ft) * smoothstep(60., 200., depth) * (1. - calm) * (1. - smoothstep(500., 1800., dist));
  cap = max(cap, smoothstep(.86, 1., swell) * smoothstep(.62, .82, ft * .55 + fu * .45) * smoothstep(20., 90., depth) * (1. - calm));
  foam = clamp(max(foam, cap * .85), 0., 1.);
  c = mix(c, lin(104., 108., 100.) * lightAmt * (.8 + .5 * ft), smoothstep(-3., 5., D + (fu - .5) * 9.) * inside * .85);
  c = mix(c, vec3(.82, .85, .86) * (hor * .35 + sun * .5 + top * .2), foam);
  float spark = smoothstep(.74, .9, texture2D(uWave, vW / 9.7 + vec2(t * .05, -t * .037)).b * .5 + w2.b * .5);
  c += sun * spark * pow(s, 24.) * 2.4 * (1. - night) * (1. - smoothstep(500., 1500., dist)) * (1. - foam);
  vec3 haze = mix(hor, mix(hor, vec3(dot(hor, vec3(.33))), .35) * 1.04, .55);
  c = mix(c, fogColor * vec3(.8, .9, 1.), (1. - exp(-dist / 16000.)) * .38);
  c = mix(c, haze * .96, smoothstep(14000., 60000., dist) * .86);
  c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.85, .95, 1.15), night * .6);
  gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

const SUHUA_SEA = [['lin(3., 50., 112.)', 'lin(22., 74., 124.)'], ['lin(4., 88., 146.)', 'lin(36., 112., 152.)'], ['lin(30., 148., 156.)', 'lin(58., 172., 170.)'], ['smoothstep(25., 190. + 130. * cloud', 'smoothstep(70., 420. + 130. * cloud']];
export function makeSea(scene) {
  const u = { ...uniforms, uWave: { value: tile ?? waves() }, uOw: { value: new THREE.Vector2() }, t: { value: 0 }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, fogColor: { value: new THREE.Color() }, night: { value: 0 } };
  const make = (geo, order, opt) => { const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: SUHUA ? SUHUA_SEA.reduce((f, [a, b]) => f.replace(a, b), FRAG) : (C?.SEA ?? []).reduce((f, [a, b]) => f.replace(a, b), FRAG), fog: false, ...opt }); const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), mat); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; };
  const near = make(new THREE.RingGeometry(.01, NEAR, 72, 6), 0, {}), far = make(new THREE.RingGeometry(NEAR, 70000, 72, 4), -1.5, { depthWrite: false, depthTest: false });
  return {
    update(state) {
      const k = state.sky.u, o = state.o, p = state.cam.position;
      u.top.value.copy(k.top.value); u.hor.value.copy(k.hor.value); u.sun.value.copy(k.sun.value); u.dir.value.copy(k.dir.value); u.night.value = state.night; u.fogColor.value.copy(state.scene.fog.color);
      u.t.value = state.clock % 3600; u.uOw.value.set(o.x % 2048, o.z % 2048);
      for (const m of [near, far]) m.position.set(p.x, -o.y, p.z);
    },
    dispose() { for (const m of [near, far]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } u.uWave.value.dispose(); },
  };
}

export function hideFarWater(mat) {
  const base = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'farsea-cut';
  mat.onBeforeCompile = s => { base.call(mat, s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'if (vColor.b > vColor.g * 1.2 && vColor.b > vColor.r * 2.2) discard;\n#include <color_fragment>'); };
  mat.needsUpdate = true;
}
