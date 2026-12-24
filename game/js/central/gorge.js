import * as THREE from 'three';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { height } from '../east/erelief.js';
import { GORGE, inGorge } from './config.js';
import { getFlora } from './flora.js';
import { GROUNDTEX } from '../flora-tex.js';

const STEP = 10, ROWS = 27, SOLID = ['天祥隧道', '布洛灣隧道'], CONCRETE = ['秀富隧道'], POCK = [171450, 172750];

const grain = () => {
  const N = 256, d = new Float32Array(N * N * 4), R = rng(17), lat = n => { const g = Float32Array.from({ length: n * n }, () => R()); return (x, y) => { const u = x / N * n, v = y / N * n, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), at = (s, t) => g[(t % n) * n + s % n]; return lerp(lerp(at(i, j), at(i + 1, j), p), lerp(at(i, j + 1), at(i + 1, j + 1), p), q); }; };
  const layers = [[lat(4), .34], [lat(8), .24], [lat(16), .18], [lat(32), .14], [lat(96), .1]], other = [[lat(6), .5], [lat(24), .3], [lat(64), .2]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4, a = layers.reduce((s, [f, w]) => s + f(x, y) * w, 0), b = other.reduce((s, [f, w]) => s + f(x, y) * w, 0); d[k] = clamp((a - .5) * 1.5 + .5, 0, 1) * 255; d[k + 1] = clamp((b - .5) * 1.6 + .5, 0, 1) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(Uint16Array.from(d, v => THREE.DataUtils.toHalfFloat(v / 255)), N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};

const marble = (tex, glow) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, flatShading: !!glow, side: THREE.DoubleSide, envMapIntensity: .55, emissive: glow ? '#1d1a16' : '#000000' });
  m.customProgramCacheKey = () => 'marble' + glow; m.defines = { ...m.defines, GLOW: glow ? 1 : 0 };
  m.onBeforeCompile = s => {
    s.uniforms.uGrain = { value: tex };
    s.vertexShader = 'attribute vec3 aw; varying vec3 vAw, vGn;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vAw = aw; vGn = normal;');
    s.uniforms.uCanopy = GROUNDTEX.uCanopy;
    s.fragmentShader = `varying vec3 vAw, vGn; uniform sampler2D uGrain, uCanopy; float hb = 0.;
` + s.fragmentShader.replace('#include <color_fragment>', `
{
#if GLOW
  vec3 gn = normalize(cross(dFdx(vAw), dFdy(vAw))),
#else
  vec3 gn = normalize(vGn),
#endif
  wt = pow(abs(gn), vec3(4.)); wt /= wt.x + wt.y + wt.z;
#define TRI(sx, sy, o) (texture2D(uGrain, vAw.zy / vec2(sx, sy) + o).r * wt.x + texture2D(uGrain, vAw.xy / vec2(sx, sy) + o).r * wt.z + texture2D(uGrain, vAw.xz / vec2(sx, sx) + o).r * wt.y)
  float big = TRI(256., 128., 0.), mid = TRI(64., 64., .37), fine_ = TRI(8., 16., .61), grit = TRI(2., 2., .2), fold = TRI(128., 256., .71);
  float leaf = TRI(2., 2., .13), sprig = TRI(8., 8., .5);
#if GLOW
  float a = TRI(8., 8., .15), b = TRI(32., 16., .8), k = TRI(2., 2., .4);
  float sv_ = TRI(16., 8., .3) - .5, seam = smoothstep(.05 + fwidth(sv_) * 2., .0, abs(sv_)) * .55;
  diffuseColor.rgb = mix(vec3(.07, .068, .058), vec3(.3, .285, .245), smoothstep(.3, .72, a * .7 + mid * .3)) * (.62 + .76 * k) * (.75 + .5 * b) * (1. - .5 * seam) * (1. - .75 * max(0., vColor.b)) * (1. + 1.1 * max(0., -vColor.b));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .195, .18) * (.6 + .7 * k + .35 * mid) * (1. - .75 * max(0., vColor.b)) * (1. + 1.1 * max(0., -vColor.b)), step(.5, vColor.g));
  hb = a * mix(.07, .02, step(.5, vColor.g));
#else
  float pol = max(0., -vColor.b), shade = max(0., vColor.b);
  float y = vAw.y + (vAw.x + vAw.z) * .16 + sin((vAw.x + vAw.z) * .02454) * 6. + (big - .5) * 9. + (fold - .5) * 4. + (mid - .5) * 2. + (fine_ - .5) * .7;
  float band = sin(y * .62) * .55 + sin(y * .23 + 1.7) * .46 + sin(y * 1.57 + 2.) * .24 + (mid - .5) * .35;
  vec3 c = mix(vec3(.39, .4, .395), vec3(.165, .185, .19), smoothstep(-.65, .8, band + (sprig - .5) * .5));
  c = mix(c, vec3(.62, .62, .59), smoothstep(.1, 1., -band + (mid - .5) * .6) * smoothstep(.15, .7, big + (mid - .5) + pol * .2) * .95);
  c = mix(c, vec3(.63, .63, .6), smoothstep(.35, 1., sin(y * 1.9 + 4.)) * smoothstep(.45, .7, fold + (grit - .5) * .4) * .3);
  c = mix(c, vec3(.2, .16, .12), smoothstep(.42, .75, TRI(128., 64., .55)) * .45 * (1. - pol));
  c = mix(c, vec3(.31, .19, .09), smoothstep(.62, .82, TRI(64., 128., .2)) * .55 * (1. - pol));
  float streak = smoothstep(.46, .76, TRI(8., 128., .9)) * (1. - wt.y);
  c *= 1. - .44 * streak * (1. - pol);
  float crack = smoothstep(.035, .0, abs(TRI(16., 128., .45) + (fine_ - .5) * .12 - .5)) * (1. - wt.y) * smoothstep(.5, .64, TRI(32., 16., .27)) * .8;
  float joint = smoothstep(.09, .0, abs(fract((y + (sprig - .5) * 3.) / 7.3) - .5)) * smoothstep(.35, .6, big + sprig - .5);
  c *= (1. - .55 * crack) * (1. - .34 * joint) * (.9 + .2 * grit) * (.86 + .28 * fine_) * (.84 + .32 * mid);
  c *= mix(vec3(.91, .96, 1.04), vec3(1.17, 1.14, 1.07), smoothstep(.32, .68, big * .55 + fold * .45));
  c = mix(c, vec3(.6, .59, .55) * (.85 + .3 * fine_), smoothstep(.55, .75, fold + (mid - .5) * .5) * .6 * (1. - pol));
  float hole = 0., lip = 0.;
  if (vColor.g > .5) { float h = wt.x > wt.z ? vAw.z : vAw.x, yy = vAw.y + (TRI(32., 32., .66) - .5) * 4.5, row = floor(yy / 3.6), u = h / 3.4 + fract(row * .437) + (mid - .5) * .8, col = floor(u);
    float r1 = fract(sin(col * 41.3 + row * 289.1) * 43758.5), r2 = fract(r1 * 13.7), r3 = fract(r1 * 71.3);
    vec2 f = vec2((fract(u) - .5 + (r2 - .5) * .24) * 3.4, (fract(yy / 3.6) - .5 + (r3 - .5) * .14) * 3.6) + (vec2(sprig, leaf) - .5) * 1.5 + (vec2(fine_, mid) - .5) * .9;
    float rad = .3 + 1. * r2 * r2 * r2, d = length(f / vec2(.75 + r3 * 1.1, .7 + .3 * r2)) / rad, on = step(r1, .24) * smoothstep(.36, .5, TRI(64., 32., .05)) * (1. - wt.y);
    hole = (1. - smoothstep(.45, 1.15, d)) * on; lip = smoothstep(.85, 1.05, d) * smoothstep(1.55, 1.15, d) * step(f.y, -.1) * on;
    c *= 1. - hole * (.42 + .3 * smoothstep(-.4, .5, f.y)); c += c * lip * .3; }
  float amt = vColor.r * (1. - pol) * (1.05 + .9 * abs(gn.y)) * smoothstep(90., 220., length(vViewPosition)), patch_ = 0.;
  vec2 cq = wt.x > wt.z ? vAw.zy : vAw.xy; vec3 bushes = texture2D(uCanopy, cq / 19.).rgb;
  patch_ = TRI(64., 32., .71) * .6 + clamp(bushes.g * 7., 0., 1.) * .28 + big * .12;
  float veg = smoothstep(.71 - amt * .24, .87 - amt * .24, patch_ + (bushes.g - .03) * 4.5) * step(.02, amt) * (1. - hole);
  c = mix(c, bushes * (.55 + 1.2 * mid), veg);
  c = mix(c, c * 1.22 + .035, pol);
  diffuseColor.rgb = c * mix(.86, .4, shade);
  hb = (fine_ * .4 + sin(y * .46) * .1 - crack * .6 - joint * .4 - hole * 1.2 + veg * bushes.g * 3.) * .08;
#endif
 }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if GLOW\n totalEmissiveRadiance += diffuseColor.rgb * max(0., -vColor.b) * .5;\n#endif').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(hb) * r1 + dFdy(hb) * r2)); }`);
  };
  return m;
};

export const gorgeRock = tint => {
  const m = marble(grain(), false), base = m.onBeforeCompile; m.customProgramCacheKey = () => 'marble-tint';
  m.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace(/#define TRI\(sx, sy, o\).*\n/, '#define TRI(sx, sy, o) texture2D(uGrain, (wt.x > wt.z ? vAw.zy : vAw.xy) / vec2(sx, sy) + o).r\n').replace('#include <emissivemap_fragment>', `diffuseColor.rgb *= vec3(${tint.join(', ')});\n#include <emissivemap_fragment>`); };
  return m;
};

const painted = (g, at) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...at(i)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const stripes_ = () => {
  const p = [], c = [], n = 6;
  for (const x of [-.53, .53]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [upper, tri] of [[0, [[0, 0], [1, 0], [0, 1]]], [1, [[1, 0], [1, 1], [0, 1]]]]) for (const [u, v] of x < 0 ? tri : [tri[0], tri[2], tri[1]]) p.push(x, (j + v) / n, (i + u) / n - .5), c.push(...((i + j + upper >> 1) % 2 ? [.012, .012, .012] : [.85, .5, .02]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
};
const waterMat = (tex, time) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .2, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .8 });
  m.customProgramCacheKey = () => 'liwu';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGrain: { value: tex }, uTime: time });
    s.vertexShader = 'varying vec2 vFl;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vFl = uv;');
    s.fragmentShader = 'varying vec2 vFl; uniform sampler2D uGrain; uniform float uTime; float hw = 0.;\n' + s.fragmentShader.replace('#include <color_fragment>', `
{ vec2 f = vec2(vFl.x - uTime * 2.6, vFl.y);
  float a = texture2D(uGrain, f / vec2(32., 8.)).r, b = texture2D(uGrain, f / vec2(8., 3.) + .3).g, c_ = texture2D(uGrain, vec2(vFl.x - uTime * 4.5, vFl.y) / vec2(4., 1.6) + .7).r, big = texture2D(uGrain, f / vec2(128., 32.)).r;
  float deep = clamp(vColor.g * (.4 + 1.4 * big), 0., 1.);
  vec3 c = mix(vec3(.155, .25, .255), vec3(.008, .095, .098), deep);
  c = mix(c, vec3(.25, .36, .36), smoothstep(.52, .74, a) * .55);
  float rapid = smoothstep(.56, .74, texture2D(uGrain, vec2(vFl.x / 128., .3)).r);
  float foam = smoothstep(.56, .86, vColor.r * 1.1 + (b - .5) * 1.25 + (c_ - .5) * .9 + rapid * .26 + (1. - vColor.g) * .06);
  c = mix(c, vec3(.56, .62, .61), foam);
  diffuseColor.rgb = c; hw = a * .35 + b * .16 + c_ * .07 + foam * .12; }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(hw) * r1 + dFdy(hw) * r2)); }`);
  };
  return m;
};

class Bag {
  constructor() { this.p = []; this.u = []; this.c = []; this.w = []; this.i = []; }
  grid(rows, flip = false) {
    let prev = null;
    for (const row of rows) {
      if (!row) { prev = null; continue; }
      const k = this.p.length / 3; for (const v of row) this.p.push(v[0], v[1], v[2]), this.u.push(v[3], v[4]), this.c.push(v[5], v[6], v[7]), this.w.push(v[8], v[9], v[10]);
      if (prev !== null) for (let j = 0; j < row.length - 1; j++) { const a = prev + j, b = prev + j + 1, d = k + j, e = k + j + 1; flip ? this.i.push(a, d, b, b, d, e) : this.i.push(a, b, d, b, e, d); }
      prev = k;
    }
  }
  mesh(mat) {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aw', new THREE.Float32BufferAttribute(this.w, 3)); g.setIndex(this.i); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }
}

export default function (world) {
  const T = world.T, tex = grain(), rock = marble(tex, false), inner = marble(tex, true);
  const time = { value: 0 }, water = waterMat(tex, time), F = getFlora();
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, flatShading: true }), shingle = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true, side: THREE.DoubleSide });
  const boulder = new THREE.IcosahedronGeometry(1, 1), block = new THREE.BoxGeometry(1, 1, 1, 3, 6, 3).translate(0, .5, 0);
  const column = painted(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(), () => [.36, .35, .32]), hazard = stripes_();
  { const p = boulder.attributes.position, R = rng(29), seen = new Map(), col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); let j = seen.get(k); if (!j) seen.set(k, j = [.7 + R() * .55, R()]); p.setXYZ(i, p.getX(i) * j[0], p.getY(i) * j[0] * .9, p.getZ(i) * j[0]); const v = .78 + .2 * Math.sin((p.getY(i) + p.getX(i) * .4) * 7) * .7 + (j[1] - .5) * .2; col.set([v, v, v * .97], i * 3); } boulder.setAttribute('color', new THREE.BufferAttribute(col, 3)); boulder.computeVertexNormals(); }
  { const p = block.attributes.position, R = rng(3), seen = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); let j = seen.get(k); if (!j) seen.set(k, j = [(R() - .5) * .34, (R() - .5) * .06, (R() - .5) * .3]); p.setXYZ(i, p.getX(i) + j[0], p.getY(i) + j[1], p.getZ(i) + j[2]); } block.computeVertexNormals(); block.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3), 3)); block.setAttribute('aw', new THREE.Float32BufferAttribute(Float32Array.from(p.array, (v, i) => v * (i % 3 === 1 ? 5.6 : 2.6)), 3)); }
  const a0 = GORGE[0] - 300, n = Math.ceil((Math.min(T.length, GORGE[1] + 300) - a0) / STEP) + 1;
  const make = () => new Float32Array(n), river = [make(), make()], cliff = [make(), make()], far = [make(), make()], depth = make();
  const blur = (a, r, k = 2) => { let v = a; for (let t = 0; t < k; t++) v = v.map((_, i) => { let s = 0, c = 0; for (let m = Math.max(0, i - r); m <= Math.min(n - 1, i + r); m++) s += v[m], c++; return s / c; }); return v; };
  const P = {};
  for (let i = 0; i < n; i++) {
    const s = clamp(a0 + i * STEP, 0, T.length - 1), W = T.width(s), Y = T.roadY(s);
    const sample = (side, list) => list.map(e => { T.pos(s, side > 0 ? W + e : -e, P); return height(P.x, P.z) - Y; });
    const near = [-1, 1].map(side => sample(side, [50, 90, 140]).reduce((a, b) => a + b, 0));
    const low = near[1] < near[0] ? 1 : 0; river[low][i] = 1; if (T.onBridge(s)) river[0][i] = river[1][i] = 1;
    const cone = s > 169500 && s < 170500;
    for (let k = 0; k < 2; k++) { const side = k ? 1 : -1; cliff[k][i] = clamp(Math.max(...sample(side, [30, 60, 110, 180])) * 1.5, cone ? 340 : 95, 390); far[k][i] = clamp(Math.max(...sample(side, [90, 150, 230, 320])) * 1.3, cone ? 320 : 100, 360); }
    depth[i] = 8 + noise(s / 420, 7.3) * 11;
  }
  const valley = blur(river[1].map((v, i) => v - river[0][i]), 6);
  for (let k = 0; k < 2; k++) { river[k] = blur(river[k], 4); cliff[k] = blur(cliff[k], 7); far[k] = blur(far[k], 7); }
  const dep = blur(depth, 5);
  const get = (a, s) => { const f = clamp((s - a0) / STEP, 0, n - 1.001), i = f | 0; return lerp(a[i], a[i + 1], f - i); };
  const seen = new Map();
  const slope = s => { const k = s / 40 | 0; let v = seen.get(k); if (v === undefined) { const m = clamp(k * 40 + 20, 0, T.length - 1), W = T.width(m), h = side => [45, 80, 130].reduce((a, e) => { T.pos(m, side > 0 ? W + e : -e, P); return a + height(P.x, P.z); }, 0); seen.set(k, v = h(1) < h(-1) ? 1 : -1); } return v; };
  T.valley = s => s < a0 || s > a0 + (n - 1) * STEP ? slope(s) : get(valley, s) >= 0 ? 1 : -1;
  T.view = (s, side) => s > 76000 && s < 123000 && side === T.valley(s) && noise(s / 90, side * 8.2) < .7;
  world.gorge = { river: (s, side) => get(river[side > 0 ? 1 : 0], s), depth: s => get(dep, s), side: T.valley, water, stone, boulder };

  const bareAt = s => smooth(167200, 168000, s) * (1 - smooth(172600, 173600, s));
  const covered = s => inGorge(s) && (T.inTunnel(s) || T.inShed(s));
  const limit = (s, side) => { let k = 0; for (let e = -40; e <= 40; e += 10) { const c = T.curve(clamp(s + e, 0, T.length - 1)) * side; if (c > k) k = c; } return k > 0 ? Math.max(1.95, .72 * (1 / k - T.width(s) / 2)) : 1e9; };
  const height_ = (x, z) => height(x, z);

  const wide = (s, side) => 8 + noise(s / 310, side * 9) * 13;
  const beds = (s, y, side) => { const v = (y + noise(s / 90, side * 3.3) * 13) / 8.5, k = Math.floor(v), u = smooth(.78, 1, v - k), at = j => noise(s / 24 + j * 3.7, j * 7.7 + side * 3) - .5; return lerp(at(k), at(k + 1), u) * Math.min(8.5, .8 + Math.max(0, y) * .3); };
  const slot = (s, y, side) => { const c = 1 - Math.abs(noise(s / 9 + y / 95, side * 23.5) - .5) / .085; return c > 0 ? c * c : 0; };

  function profile(s, side) {
    const k = side > 0 ? 1 : 0, w = smooth(.12, .88, get(river[k], s)), H = get(cliff[k], s), H2 = get(far[k], s), D = get(dep, s), RW = wide(s, side);
    const lean = .05 + noise(s / 260, side * 5.1) * .22, over = smooth(.5, .78, noise(s / 140, side * 3.7 + 20)) * 5.2, high = smooth(.55, .8, noise(s / 95, side * 7.9 + 4)) * 9, tun = covered(s);
    const ys = [-2.5, -.4, 1.2, 3, 4.6, 6.2, 8, 10, 12.5, 15, 18, 21.5, 25.5, 30, 35.5, 42, 50, 59, 69, 81, 95, 112, 132, H - 14, H, H + 6, 0];
    const C = ys.map((y0, r) => {
      const y = r < 24 ? Math.min(y0, H - (24 - r) * 1.6) : y0;
      if (r === 26) return [95 + lean * H * .3, null];
      const amp = 1 + smooth(3, 42, y) * 13, fold = noise(s / 61 + y / 190, y / 70 + side * 11), rib = noise(s / 21 + y / 260, side * 31), nub = noise(s / 5.5, y / 4.5 + side * 47), crack = slot(s, y, side), bed = beds(s, y, side);
      let e = 1.95 + lean * Math.max(0, y) + (fold - .28) * amp * 1.5 + (rib - .5) * amp * 1.25 + (nub - .5) * Math.min(3.2, .7 + y * .08) + bed + crack * Math.min(9, .5 + Math.max(0, y) * .3);
      const lip = smooth(6.8, 10.5, y) * (1 - smooth(14, 27, y)), lip2 = smooth(31, 40, y) * (1 - smooth(46, 62, y));
      if (y >= 7) e -= (over * lip + high * lip2) * (tun ? 0 : 1);
      e = Math.max(y < 6.8 ? 1.95 + Math.max(0, nub - .5) * 1.4 : -3, e);
      if (tun && y < 11) e += 3.2;
      if (r === 25) e += 17;
      return [e, y, clamp(crack * .75 - bed * .07 + (.5 - rib) * .25 + (fold - .5) * .5 + smooth(14, 9, y) * smooth(5, 9, y) * over * .08, 0, .8)];
    });
    if (w < .002) return C;
    const rv = [[1.95, -.1], [2, -2], [2.4, -4.5], [2.9, -Math.min(7, D * .75)], [3.5, -D * .84], [4, -D * .95], [4.8, -D - .6], [5 + RW * .5, -D - 1.8], [5 + RW, -D - .6], [6 + RW, -D * .8], [7 + RW, -D * .55], [7.6 + RW, -D * .3], [9 + RW, -D * .05], [10 + RW, 2], [10.5 + RW, 5], [11.5 + RW, 9], [13 + RW, 15], [13.5 + RW, 22], [15 + RW, 31], [17 + RW, 43], [19 + RW, 57], [20 + RW, 74], [22 + RW, 94], [23 + RW, 124], [25 + RW, H2], [40 + RW, H2 + 6], [125, null]];
    return C.map(([e, y], r) => {
      let [re, ry] = rv[r], shade = C[r][2];
      if (r > 8 && r < 26) { const crack = slot(s, ry, side + 4), bed = beds(s, ry, side + 4); re += (noise(s / 57 + ry / 160, ry / 60 + side * 71) - .4) * 13 + (noise(s / 15 + ry / 200, side * 3.1) - .5) * 8 + bed + crack * 5; shade = clamp(crack * .75 - bed * .07, 0, .8); }
      else if (r > 1 && r < 7) re += (noise(s / 7, r * 3.1 + side) - .5) * 1.8;
      re = Math.max(1.95, re);
      if (r > 8 && side === T.valley(178500)) re += 13 * (1 - smooth(34, 70, Math.abs(s - 178500)));
      const ne = lerp(e, re, w), ny = y === null || ry === null ? null : lerp(y, ry, w);
      return [ny !== null && ny < 6.8 && ne < 1.95 ? 1.95 : ne, ny, w > .5 ? shade : C[r][2]];
    });
  }

  function* approach(q) {
    const { s0, s1, group, origin: o } = q, a = Math.max(s0, 151500), b = Math.min(s1, GORGE[0]); if (b <= a) return;
    const bag = new Bag(), ox = Math.floor(o.x / 1024) * 1024, oz = Math.floor(o.z / 1024) * 1024, list = []; for (let s = a; s < b - .5; s += 3) list.push(s); list.push(b);
    const R = rng(q.i * 977 + 21), plants = [], sprout = (s, side, e, y, size) => plants.push([s + R() * 2.5, side > 0 ? T.width(s) + e : -e, y, size, size * (.6 + R() * .5), size, R() * 6.3, new THREE.Color().setHSL(.21 + R() * .1, .16 + R() * .22, .5 + R() * .24)]);
    for (const side of [-1, 1]) bag.grid(list.map(s => {
      if (T.inTunnel(s) || T.inShed(s) || T.onBridge(s)) return null;
      const ramp = smooth(151500, 163000, s), grow = smooth(0, .12, noise(s / 130, side * 5.5) - (.78 - ramp * .5)); if (grow <= .02) return null;
      const W = T.width(s), Y = T.roadY(s), at = e => side > 0 ? W + e : -e; T.pos(s, at(14), P); const rise = height(P.x, P.z) - Y; if (rise < 2.5) return null;
      const h = Math.min(4 + ramp * 30, rise * 1.6) * grow, lim = limit(s, side), j = (k, v) => (noise(s / 9, k * 3.3 + side) - .5) * v;
      for (let t = 0; t < 2; t++) { const size = .45 + R() * .7; sprout(s, side, Math.max(size + .35, 2.1), Y - .2, size); const big = .9 + R() * 1.4; sprout(s, side, Math.max(big + .4, Math.min(4.4, lim)), Y + h - big * .5 + R(), big); }
      return [[1.95, -.6], [2.2 + j(1, .8), h * .12], [2.6 + j(2, 2), h * .35], [3.3 + j(3, 3), h * .6], [3.6 + j(4, 3.6), h * .85], [5 + j(5, 3), h], [9, h * .8], [15, Math.min(h * .6, rise)]].map(([e, y], k) => { e = Math.max(1.95, Math.min(e, lim)); T.pos(s, at(e), P); return [P.x - o.x, Y + y - o.y, P.z - o.z, 0, 0, k > 1 ? 1 : .55 + (1 - ramp) * .45, 0, clamp(j(k, 1.4), 0, .5), P.x - ox, Y + y, P.z - oz]; });
    }), side < 0);
    const m = bag.mesh(rock); if (m) group.add(m); const im = q.inst(F.shrub, F.leaves, plants); if (im) im.userData.shared = true; yield;
  }

  function* build(q) {
    const { s0, s1, group, origin: o } = q; yield* approach(q); if (s1 < GORGE[0] || s0 > GORGE[1]) return;
    const a = Math.max(s0, GORGE[0]), b = Math.min(s1, GORGE[1]);
    const list = []; for (let s = a; s < b - .5; s += 3) list.push(s); list.push(b);
    const bag = new Bag(), dark = new Bag(), pool = new Bag(), banks = new Bag(), ox = Math.floor(o.x / 1024) * 1024, oz = Math.floor(o.z / 1024) * 1024;
    const V = (s, d, y, v, veg = 0, pock = 0, shade = 0, u = s) => { T.pos(clamp(s, 0, T.length - 1), d, P); return [P.x - o.x, y - o.y, P.z - o.z, u, v, veg, pock, shade, P.x - ox, y, P.z - oz]; };
    const dOf = (s, side, e) => side > 0 ? T.width(s) + e : -e;
    const profiles = new Map(), prof = (s, side) => { const k = s * side; let p = profiles.get(k); if (!p) profiles.set(k, p = profile(s, side)); return p; };
    const vertex = (s, side, p, r) => {
      const Y = T.roadY(s); let [e, y] = p[r]; const lim = limit(s, side); if (e > lim) e = y !== null && y > 9 ? lim + (e - lim) * .04 : lim;
      const d = dOf(s, side, e);
      if (y === null) { T.pos(s, d, P); y = Math.max(height_(P.x, P.z) - Y, 40); }
      const bare = bareAt(s), veg = r >= 24 ? 1 : lerp(r >= 9 ? 1.25 : r >= 6 ? 1 : r >= 3 ? .65 : r >= 2 ? .25 : 0, r >= 19 ? .55 : r >= 15 ? .25 : 0, bare), pock = s > POCK[0] && s < POCK[1] && y < 55 ? 1 : 0;
      return V(s, d, Y + y, y + e * .35 + Y, veg, pock, y < -1 && get(river[side > 0 ? 1 : 0], s) > .5 ? -smooth(-1, -5, y) : p[r][2] ?? 0);
    };
    const water_ = s => T.roadY(s) - get(dep, s) + .35;
    for (const side of [-1, 1]) {
      bag.grid(list.map(s => { const p = prof(s, side); return Array.from({ length: ROWS }, (_, r) => vertex(s, side, p, r)); }), side < 0);
      yield;
    }
    const bushes = [], rocks = [], wet = [];
    const green = () => new THREE.Color().setHSL(.21 + R() * .1, .16 + R() * .22, .5 + R() * .24);
    let R = rng(q.i * 977 + 5);
    for (let s = a; s < b; s += 1.7) for (const side of [-1, 1]) {
      const near = a + Math.round((s - a) / 3) * 3, p = prof(near > b ? b : near, side), lim = limit(s, side), bare = bareAt(s);
      for (let t = 0; t < 3; t++) {
        const r = 7 + (R() * R() * 17 | 0), [e0, y0] = p[r], [e1, y1] = p[r + 1], f = R(); if (y0 === null || y1 === null) continue;
        const ledge = e1 - e0 > 1.8, crest = r >= 21, clump = noise(s / 23, (y0 + side * 50) / 17); if (!crest && !ledge && p[r][2] < .28 || clump < (crest ? .2 : ledge ? .4 : .46) + bare * .2 - .12) continue;
        const e = lerp(e0, e1, f), y = lerp(y0, y1, f); if (y < (bare > .5 ? 22 : 5) || e < 2.4 || e > lim - .5 || covered(s) && y < 20) continue;
        const size = crest ? 1.6 + R() * 2.2 : .6 + R() * R() * 1.9; bushes.push([s + R() * 1.7, dOf(s, side, Math.max(size + .4, e - size * .5)), T.roadY(s) + y - size * .4, size, size * (.6 + R() * .6), size, R() * 6.3, green()]);
      }
      if (covered(s) || T.onBridge(s) || get(river[side > 0 ? 1 : 0], s) > .5) continue;
      for (let t = 0; t < 2; t++) { if (noise(s / 13, side * 9.1 + t) < .42) continue; const size = .45 + R() * R() * .9, e = Math.max(size + .35, p[2 + t][0] - size * .6); if (e > lim + .3) continue; bushes.push([s + R() * 1.7, dOf(s, side, e), T.roadY(s) + R() * .3 - .15, size * 1.2, size, size * 1.2, R() * 6.3, green()]); }
    }
    const ferns = [];
    R = rng(q.i * 977 + 13);
    for (let s = a; s < b; s += .9) {
      const side = -T.valley(s); if (T.inTunnel(s) || T.onBridge(s) || side === 0) continue;
      const lush = s > 171850 && s < 172080, damp = s > 171400 && s < 173200 ? 1 : noise(s / 70, 8.8) > .55 ? .5 : .12; const p = prof(Math.min(b, a + Math.round((s - a) / 3) * 3), side), lim = limit(s, side);
      for (let t = 0; t < (lush ? 11 : 3); t++) { if (R() > damp) continue; const r = 1 + (R() * R() * (covered(s) ? 3 : lush ? 14 : 9) | 0), [e0, y0] = p[r], [e1, y1] = p[r + 1], f = R(); if (y0 === null || y1 === null) continue; const e = lerp(e0, e1, f), y = lerp(y0, y1, f); if (y < .1 || e < 1.7 || e > lim + .2) continue; const size = (.55 + R() * R() * 1.5) * (lush ? 1.35 : 1); ferns.push([s + R() * .9, dOf(s, side, Math.max(2.05, e - .35)), T.roadY(s) + y - .2, size, size, size, R() * 6.3, new THREE.Color().setHSL(.2 + R() * .1, .3, .55 + R() * .3)]); }
    }
    const white = () => { const v = .24 + R() * R() * .34; return new THREE.Color(v, v * .99, v * (.95 + R() * .06)); };
    for (let c = Math.floor((a - 30) / 11); c < Math.ceil((b + 30) / 11); c++) for (const side of [-1, 1]) {
      R = rng(c * 131 + (side > 0 ? 7 : 3) + 100000); const s = c * 11 + R() * 9;
      if (s < GORGE[0] || s > GORGE[1] || get(river[side > 0 ? 1 : 0], s) < .7) continue;
      const RW = wide(s, side), mode = R(), e = mode < .38 ? 4.6 + R() * 1.8 : mode < .7 ? 3.6 + RW - R() * 1.8 : 5 + R() * (RW - 2), n = 3 + R() * 9 | 0, big = mode < .82 ? 1 : 1.7;
      for (let k = 0; k < n; k++) {
        const size = Math.min(3, (.28 + Math.pow(R(), 3) * 2.3) * (k ? 1 : big)), rs = s + (R() - .5) * 11, re = clamp(e + (R() - .5) * 5, 4.2, 5.6 + RW);
        wet.push([rs, re, side, size, mode >= .38 ? 1 : .6]);
        if (rs >= a && rs < b) rocks.push([rs, dOf(rs, side, Math.min(re, limit(rs, side))), water_(rs) - size * .25 + R() * size * .45, size * (.9 + R() * .5), size * (.55 + R() * .5), size * (.9 + R() * .5), R() * 6.3, white()]);
      }
    }
    for (const side of [-1, 1]) {
      const flowing = s => get(river[side > 0 ? 1 : 0], s) >= .55;
      const near = wet.filter(w => w[2] === side);
      pool.grid(list.map(s => { if (!flowing(s)) return null; const RW = wide(s, side), lim = limit(s, side), y = water_(s), close = near.filter(w => Math.abs(w[0] - s) < 9);
        return Array.from({ length: 9 }, (_, j) => { const u = j / 8, e = Math.min(lim, 3.6 + u * (RW + 3.2)); let foam = 0; for (const [ws, we, , size, power] of close) { const ds = (s - ws - size * 1.1) / (size * 1.9), de = (e - we) / (size * 1.15); foam = Math.max(foam, Math.exp(-ds * ds - de * de) * power); }
          const v = V(s, dOf(s, side, e), y, e, 0, 0, 0, s); v[5] = Math.max(foam, j === 0 || j === 8 ? .42 : 0); v[6] = Math.sin(u * Math.PI); v[7] = 0; return v; }); }), side < 0);
      for (const far of [0, 1]) banks.grid(list.map(s => { if (!flowing(s)) return null; const RW = wide(s, side), lim = limit(s, side), y = water_(s), bar = Math.max(0, noise(s / 34, side * 5 + far * 13) - .42) * 11, edge = far ? 5.6 + RW : 3.8, into = far ? -1 : 1, g = .42 + noise(s / 5, far + side) * .22;
        return [[edge - into * 1.4, y + 1.1], [edge + into * bar * .45, y + .28], [edge + into * bar, y - .35]].map(([e, h], k) => { const v = V(s, dOf(s, side, Math.min(lim, e)), h, 0); v[5] = g * (k === 2 ? .7 : 1); v[6] = g * (k === 2 ? .7 : 1); v[7] = g * .94; return v; }); }), far ? side > 0 : side < 0);
      for (let s = a; s < b; s += 1.6) { if (!flowing(s)) continue; R = rng((s * 10 | 0) + (side > 0 ? 1 : 2)); const far = R() < .5, bar = Math.max(0, noise(s / 34, side * 5 + far * 13) - .42) * 11, e = far ? 5.6 + wide(s, side) - R() * bar : 3.8 + R() * bar; if (bar < .4) continue; const size = .25 + R() * R() * .8; rocks.push([s, dOf(s, side, Math.min(limit(s, side), e)), water_(s) + .1, size, size * .65, size, R() * 6.3, white()]); }
    }
    R = rng(q.i * 977 + 9);
    const tun = list.map(s => covered(s) || covered(clamp(s + 3.9, 0, T.length - 1)));
    if (tun.some(Boolean)) {
      const tunnel = s => T.gorgeTunnels.find(t => s >= t.s0 - 6 && s <= t.s1 + 6), open = s => { const t = tunnel(s); return t && !SOLID.includes(t.name) ? T.valley(s) : 0; };
      const built = s => { const t = tunnel(s); return !!t && (CONCRETE.includes(t.name) || !!t.shed && t.name !== '九曲洞隧道'); }, arch = (s, side) => { const W = T.width(s), rough = built(s) ? .12 : 1, j = (k, v) => (noise(s / 2.6, k * 7.7 + side) - .45) * v * rough; return [[1.9 + j(1, .9), -.4], [2.2 + j(6, 1.5), 1], [2.3 + j(2, 1.9), 2.4], [1.9 + j(3, 1.6), 4.5], [.6 + j(7, 1.4), 5.6 + j(8, 1)], [-W * .12, 6.2 + j(9, 1.3)], [-W * .26, 6.4 + j(4, 1.7)], [-W * .38, 6.8 + j(10, 1.3)], [-W * .5 - .02, 6.85 + j(5, 1.7)]]; };
      for (const side of [-1, 1]) {
        dark.grid(list.map((s, i) => { if (!tun[i]) return null; const pts = arch(s, side), from = open(s) === side ? 3 : 0, Y = T.roadY(s); const t = tunnel(s), mouth = t ? 1 - smooth(2, 34, Math.min(s - t.s0, t.s1 - s)) : 0, lit = open(s) === side ? [0, 0, 0, -.55, -.4, -.2, -.05, 0, 0] : open(s) ? [-.2, -.25, -.22, -.12, -.04, 0, 0, 0, 0] : null; return pts.slice(from).map(([e, y], k) => V(s, dOf(s, side, e), Y + y, y * 3 + e * 4, 0, built(s) ? 1 : 0, lit ? lit[k + from] : mouth)); }), side > 0);
        dark.grid(list.map((s, i) => { if (!tun[i] || open(s) !== side) return null; const Y = T.roadY(s), j = (noise(s / 2.2, side * 13) - .5) * .5; return [V(s, dOf(s, side, 1.95), Y - .5, 0), V(s, dOf(s, side, 1.95), Y + .5 + j, 1), V(s, dOf(s, side, 2.7), Y + .7 + j, 2), V(s, dOf(s, side, 2.9), Y - 2, 3)]; }), side > 0);
      }
      yield;
      bag.grid(list.map((s, i) => {
        const side = open(s) || T.valley(s); if (!tun[i]) return null; const Y = T.roadY(s), H = get(cliff[side > 0 ? 0 : 1], s), lim = limit(s, side);
        const rows = [[2.0, 4.4], [2.7, 5.2], [3.1, 9], [3.4, 16], [5, 32], [8, 66], [12, H * .8], [20, H]];
        const top = prof(s, -side)[15], out = rows.map(([e, y], k) => { const j = k > 1 ? (noise(s / 23, y / 30 + side * 5) - .45) * Math.min(9, y * .2) : 0; return V(s, dOf(s, side, Math.min(lim, Math.max(2, e + j))), Y + y, Y + y + e * .35, k > 4 ? .4 : 0); });
        out.push(V(s, dOf(s, -side, Math.min(limit(s, -side), top[0])), Y + H + 4, Y + H, 1));
        return out;
      }), false);
      for (const side of [-1, 1]) {
        const boxes = [];
        for (let s = Math.ceil(a / 9) * 9; s < b; s += 9) if (covered(s) && open(s) === side && !built(s)) boxes.push([s, dOf(s, side, 2.45), T.roadY(s) - .4, 1, 5.6, 1 + noise(s / 9, 1) * 1.1, 0]);
        const m = q.inst(block, inner, boxes); if (m) m.userData.shared = true;
        const posts = [], white = new THREE.Color(1, 1, 1), boards = boxes.map(b => [b[0], dOf(b[0], side, 2.3), T.roadY(b[0]) + .1, .9, 1.5, 1.1, 0, white]);
        for (let s = Math.ceil(a / 6) * 6; s < b; s += 6) if (covered(s) && open(s) === side && built(s)) posts.push([s, dOf(s, side, 2.3), T.roadY(s) - .4, .9, 6, 1.1, 0, white]), boards.push([s, dOf(s, side, 2.3), T.roadY(s) + .1, .9, 1.7, 1.1, 0, white]);
        for (const [geo, l] of [[column, posts], [hazard, boards]]) { const post = q.inst(geo, stone, l); if (post) post.userData.shared = true; }
      }
      for (const t of T.gorgeTunnels) for (const [s, face] of [[t.s0, 1], [t.s1, -1]]) {
        if (s < s0 || s >= s1 || !covered(clamp(s + face * 3, 0, T.length - 1))) continue;
        const W = T.width(s), Y = T.roadY(s), ring = [[-2, -1], [-2.2, 2.4], [-1.7, 4.5], [W * .22, 6.3], [W * .5, 6.8], [W * .78, 6.3], [W + 1.7, 4.5], [W + 2.2, 2.4], [W + 2, -1]];
        const out = [[-3.6, -2], [-4.4, 4], [-4, 9], [W * .1, 11.5], [W * .5, 13], [W * .9, 11], [W + 4, 9.4], [W + 4.4, 4], [W + 3.6, -2]];
        bag.grid([ring, ring.map(([d, y], k) => [lerp(d, out[k][0], .5) + (noise(s, k) - .5) * 1.4, lerp(y, out[k][1], .5) + (noise(k, s) - .5) * 1.2]), out].map((row, level) => row.map(([d, y], k) => V(s + face * (level === 1 ? -.9 + noise(k * 3, s) * .8 : level ? .3 : .4), d, Y + y, Y + y + d, level === 2 ? .3 : 0))), face < 0);
      }
    }
    yield;
    for (const [bg, mat] of [[bag, rock], [dark, inner], [pool, water], [banks, shingle]]) { const m = bg.mesh(mat); if (m) group.add(m); }
    for (const [geo, mat, l] of [[boulder, stone, rocks], [F.shrub, F.leaves, bushes], [F.shrub, F.leaves, ferns]]) { const m = q.inst(geo, mat, l); if (m) m.userData.shared = true; }
  }
  world.layers.push({ build, update(dt, st) { time.value = st.clock % 3600; } });
}
