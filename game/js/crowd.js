import * as THREE from 'three';
import { clamp, rng } from './track.js';
import { merge, paint, box, parkedGeo } from './cars.js';
import { weather } from './weather.js';

const V3 = (a) => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);
class Fig {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.part = 0; this.slot = 0; this.prop = 0; this.col = new THREE.Color('#fff'); }
  set(part, slot, prop = 0, col = '#ffffff') { this.part = part; this.slot = slot; this.prop = prop; this.col = new THREE.Color(col); return this; }
  tri(a, b, c, na, nb, nc) { for (const [p, n] of [[a, na], [b, nb], [c, nc]]) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(this.col.r, this.col.g, this.col.b); this.t.push(this.part, this.slot, this.prop); } }
  tube(rings, n, cap0 = false, cap1 = false) {
    const R = rings.map(([c, rx, rz], i) => {
      const o = V3(c), d = V3(rings[Math.min(i + 1, rings.length - 1)][0]).sub(V3(rings[Math.max(i - 1, 0)][0])).normalize(), u = new THREE.Vector3().crossVectors(d, Math.abs(d.x) > .9 ? UP : SIDE).normalize(), w = new THREE.Vector3().crossVectors(u, d).normalize();
      const X = Math.abs(w.x) > Math.abs(u.x) ? w : u, Z = X === w ? u : w; if (X.x < 0) X.negate(); if (Z.z < 0) Z.negate();
      return Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a); return { p: o.clone().addScaledVector(X, ca * rx).addScaledVector(Z, sa * rz), n: X.clone().multiplyScalar(ca / Math.max(rx, .001)).addScaledVector(Z, sa / Math.max(rz, .001)).normalize(), o }; });
    });
    const face = (a, b, c) => { const f = b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p)), out = a.p.clone().add(b.p).add(c.p).multiplyScalar(1 / 3).sub(a.o.clone().add(b.o).add(c.o).multiplyScalar(1 / 3)); if (f.dot(out) >= 0) this.tri(a.p, b.p, c.p, a.n, b.n, c.n); else this.tri(a.p, c.p, b.p, a.n, c.n, b.n); };
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n; face(R[i][k], R[i][m], R[i + 1][m]); face(R[i][k], R[i + 1][m], R[i + 1][k]); }
    for (const [on, i, j] of [[cap0, 0, 1], [cap1, R.length - 1, R.length - 2]]) if (on) {
      const d = R[i][0].o.clone().sub(R[j][0].o).normalize(), c = R[i][0].o;
      for (let k = 0; k < n; k++) { const a = R[i][k].p, b = R[i][(k + 1) % n].p; if (a.clone().sub(c).cross(b.clone().sub(c)).dot(d) >= 0) this.tri(c, a, b, d, d, d); else this.tri(c, b, a, d, d, d); }
    }
    return this;
  }
  quad(a, b, c, d) { const [A, B, C, D] = [a, b, c, d].map(V3), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), m = n.clone().negate(); this.tri(A, B, C, n, n, n); this.tri(A, C, D, n, n, n); this.tri(A, C, B, m, m, m); this.tri(A, D, C, m, m, m); return this; }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c], ['tag', this.t]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; }
}

const figure = lv => {
  const F = new Fig(), near = lv === 0, far = lv === 2, n = near ? 8 : far ? 4 : 5, waist = near ? 10 : far ? 4 : 8;
  for (const k of [-1, 1]) {
    const leg = k < 0 ? 4 : 5, hip = [k * .088, .9, 0], knee = [k * .092, .5, -.005], ankle = [k * .098, .09, .005];
    F.set(leg, 2);
    if (far) F.tube([[hip, .085, .095], [ankle, .05, .055]], 4);
    else F.tube([[[k * .082, .93, 0], .066, .076], [hip, .072, .086], [[k * .09, .68, 0], .072, .078], [knee, .058, .064], [[k * .095, .34, .008], .06, .068], [ankle, .044, .048]], near ? 7 : 4);
    F.set(leg, 0, 0, '#2a2927');
    if (!far) F.tube([[[k * .1, .05, .055], .04, .035], [[k * .1, .055, -.03], .056, .05], [[k * .102, .035, -.14], .042, .028]], near ? 6 : 4, true, true); else F.tube([[[k * .1, .05, .04], .05, .05], [[k * .1, .05, -.12], .05, .04]], 3);
    const up = k < 0 ? 2 : 3, lo = k < 0 ? 7 : 8, sh = [k * .2, 1.39, 0], el = [k * .235, 1.11, .005], wr = [k * .25, .86, -.01];
    if (far) { F.set(up, 1).tube([[sh, .05, .05], [el, .038, .038]], 3); F.set(lo, 3).tube([[el, .035, .035], [[k * .25, .8, -.01], .028, .028]], 3); continue; }
    F.set(up, 1).tube([[[k * .15, 1.43, 0], .045, .06], [sh, .062, .064], [[k * .216, 1.27, 0], .047, .05], [el, .037, .039]], n - 1, true);
    F.set(lo, near && k > 0 ? 3 : 3).tube([[el, .037, .039], [[k * .242, 1.02, .002], .036, .036], [wr, .024, .022]], n - 1);
    F.tube([[wr, .024, .018], [[k * .252, .8, -.014], .036, .02], [[k * .253, .745, -.016], .018, .012]], near ? 6 : 3, false, true);
  }
  F.set(0, 2).tube(far ? [[[0, .86, 0], .13, .09], [[0, 1.0, 0], .11, .08]] : [[[0, .84, 0], .1, .075], [[0, .9, 0], .148, .102], [[0, .97, 0], .13, .092]], waist, !far);
  F.set(0, 1).tube(far ? [[[0, .95, 0], .17, .115], [[0, 1.36, 0], .2, .11], [[0, 1.48, 0], .06, .06]] : [[[0, .93, 0], .17, .122], [[0, 1.0, -.002], .152, .11], [[0, 1.08, -.004], .136, .098], [[0, 1.22, -.012], .155, .112], [[0, 1.34, -.008], .178, .112], [[0, 1.42, 0], .185, .092], [[0, 1.47, 0], .11, .072], [[0, 1.49, 0], .056, .056]], waist);
  F.set(1, 3);
  if (far) F.tube([[[0, 1.5, 0], .06, .06], [[0, 1.63, -.005], .1, .105], [[0, 1.73, 0], .06, .07]], 4, false, true);
  else F.tube([[[0, 1.46, .004], .048, .048], [[0, 1.54, 0], .046, .048], [[0, 1.555, -.012], .062, .07], [[0, 1.6, -.008], .084, .094], [[0, 1.66, 0], .093, .104], [[0, 1.715, .004], .082, .095], [[0, 1.75, .006], .046, .056]], near ? 10 : 6, false, true);
  F.set(1, 4);
  if (far) F.tube([[[0, 1.64, .025], .102, .1], [[0, 1.745, .015], .075, .085], [[0, 1.775, .012], .02, .02]], 4);
  else F.tube([[[0, 1.6, .045], .082, .07], [[0, 1.665, .026], .101, .098], [[0, 1.72, .014], .092, .103], [[0, 1.755, .008], .06, .07], [[0, 1.77, .008], .012, .016]], near ? 10 : 6);
  if (near) {
    F.set(1, 0, 0, '#2a1d18'); for (const k of [-1, 1]) F.quad([k * .022, 1.655, -.106], [k * .047, 1.655, -.101], [k * .047, 1.67, -.101], [k * .022, 1.67, -.106]);
    F.set(1, 0, 0, '#8a4a40').quad([-.022, 1.592, -.098], [.022, 1.592, -.098], [.018, 1.602, -.1], [-.018, 1.602, -.1]);
    F.set(1, 3).tube([[[0, 1.655, -.1], .009, .006], [[0, 1.625, -.116], .016, .01], [[0, 1.615, -.1], .012, .006]], 4);
  }
  if (!far) {
    F.set(1, 4, 2).tube([[[0, 1.48, .085], .075, .028], [[0, 1.58, .08], .1, .042], [[0, 1.68, .055], .095, .06]], near ? 8 : 5, true);
    F.set(1, 5, 1).tube([[[0, 1.715, 0], .112, .122], [[0, 1.775, .002], .094, .102], [[0, 1.8, .002], .03, .03]], near ? 10 : 6, false, true).tube([[[0, 1.722, -.02], .165, .17], [[0, 1.708, -.02], .175, .182]], near ? 10 : 6, false, true);
    F.set(0, 5, 6).tube([[[0, 1.06, .13], .09, .05], [[0, 1.15, .155], .125, .075], [[0, 1.34, .14], .115, .065], [[0, 1.4, .11], .07, .04]], near ? 8 : 5, true, true);
    F.set(8, 0, 3, '#17181b').tube([[[.25, .8, -.035], .042, .008], [[.25, .71, -.035], .042, .008]], 4, true, true);
  }
  F.set(8, 0, 4, '#b9bcc0').tube([[[.25, .83, -.01], .009, .009], [[.25, .3, -.01], .007, .007]], 3, false, true);
  F.set(8, 5, 4).quad([.25, .52, -.01], [.25, .3, -.01], [.25, .3, .32], [.25, .52, .32]);
  F.set(8, 0, 5, '#54575c').tube([[[.25, .83, -.01], .01, .01], [[.25, .08, -.01], .008, .008]], 3);
  F.set(8, 5, 5).tube([[[.25, .0, -.01], .012, .012], [[.25, .1, -.01], .36, .36], [[.25, .25, -.01], .56, .56]], far ? 6 : 10);
  return F.done();
};

const stillKit = new Map();
export const still = (shirt, pants, hair, pose = 0, style = 0, skin = '#c9956f') => {
  const key = [shirt, pants, hair, pose, style, skin].join(); let g = stillKit.get(key); if (g) return g;
  const src = figure(1), P = src.attributes.position, N = src.attributes.normal, C = src.attributes.color, T = src.attributes.tag, out = { p: [], n: [], c: [] };
  const cols = [null, shirt, pants, skin, hair, style % 2 ? '#e6dfcd' : '#4a5560'].map(c => c && new THREE.Color(c)), bag = style % 3 === 0;
  const rx = (v, py, pz, a) => { const c = Math.cos(a), s = Math.sin(a), y = v.y - py, z = v.z - pz; v.y = py + y * c - z * s; v.z = pz + y * s + z * c; };
  const p = new THREE.Vector3(), nn = new THREE.Vector3(), O = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    const part = T.getX(i), slot = T.getY(i), prop = T.getZ(i);
    if (prop && !(prop === 1 && style % 5 === 2 || prop === 2 && style % 3 === 1 || prop === 6 && bag && style || prop === 3 && pose === 2)) continue;
    p.fromBufferAttribute(P, i); nn.fromBufferAttribute(N, i);
    for (const [v, o] of [[p, 1], [nn, 0]]) {
      const leg = part === 4 || part === 5, k = part === 4 || part === 2 || part === 7 ? -1 : 1;
      if (pose === 1 && leg) rx(v, o && .9, 0, k * .24);
      if (pose === 3 && leg) { if (!o || v.y > .5) { rx(v, o && .9, 0, 1.5); if (o) v.y -= .37; } else v.z -= .4; }
      if (pose === 3 && !leg && o) v.y -= .37;
      if (part === 7 || part === 8) rx(v, o && (pose === 3 ? .74 : 1.11), 0, pose === 3 ? 1.0 : pose === 2 && k > 0 ? 1.9 : .16);
      if (part === 2 || part === 3 || part === 7 || part === 8) rx(v, o && (pose === 3 ? 1.02 : 1.39), 0, pose === 2 && k > 0 ? .55 : pose === 3 ? .25 : pose === 1 ? -k * .28 : 0);
    }
    const c = slot ? cols[slot] : O.fromBufferAttribute(C, i);
    out.p.push(p.x, p.y, p.z); out.n.push(nn.x, nn.y, nn.z); if (slot) out.c.push(c.r, c.g, c.b); else out.c.push(C.getX(i), C.getY(i), C.getZ(i));
  }
  g = new THREE.BufferGeometry(); for (const [k, a] of [['position', out.p], ['normal', out.n], ['color', out.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  stillKit.set(key, g); return g;
};

const uT = { value: 0 }, uCar = { value: [new THREE.Vector3(1e6, 0, 0), new THREE.Vector3(1e6, 0, 0)] };
const POSE = `
uniform float uT; uniform vec3 uCar[2]; attribute vec3 tag; attribute vec4 iA; attribute vec3 iShirt, iPants, iAcc; vec3 pp;
void rotX(inout vec3 p, inout vec3 n, vec3 o, float a) { float c = cos(a), s = sin(a); mat3 m = mat3(1., 0., 0., 0., c, s, 0., -s, c); p = o + m * (p - o); n = m * n; }
void rotY(inout vec3 p, inout vec3 n, vec3 o, float a) { float c = cos(a), s = sin(a); mat3 m = mat3(c, 0., -s, 0., 1., 0., s, 0., c); p = o + m * (p - o); n = m * n; }
void rotZ(inout vec3 p, inout vec3 n, vec3 o, float a) { float c = cos(a), s = sin(a); mat3 m = mat3(c, s, 0., -s, c, 0., 0., 0., 1.); p = o + m * (p - o); n = m * n; }
void pose(inout vec3 p, inout vec3 n) {
  float part = tag.x, prop = tag.z, ph = iA.x, act = iA.y, look = iA.z, t = uT + ph * 31.;
  if (prop > .5) {
    bool on = prop < 1.5 ? mod(look, 2.) >= 1. : prop < 2.5 ? mod(floor(look / 2.), 2.) >= 1. : prop < 3.5 ? act == 3. : prop < 4.5 ? act == 4. || act == 7. : prop < 5.5 ? act == 5. : mod(floor(look / 4.), 2.) >= 1.;
    if (!on) { p = vec3(0.); return; }
  }
  vec3 at = instanceMatrix[3].xyz, d = uCar[0] - at; vec3 d1 = uCar[1] - at; if (dot(d1.xz, d1.xz) < dot(d.xz, d.xz)) d = d1;
  vec3 l = transpose(mat3(instanceMatrix)) * vec3(d.x, 0., d.z);
  float far = length(d.xz), turn = clamp(atan(-l.x, -l.z), -1.35, 1.35) * smoothstep(130., 70., far), x = smoothstep(90., 55., far) * (.88 + .12 * fract(ph * 13.));
  float side = part == 4. || part == 2. || part == 7. ? -1. : 1., leg = step(3.5, part) * step(part, 5.5), arm = part == 2. || part == 3. || part == 7. || part == 8. ? 1. : 0., fore = step(6.5, part);
  float walk = act == 6. ? 1. : 0., w = t * 5.2;
  if (act == 11.) turn *= x;
  float a = .05 + .02 * sin(t * 1.3), f = .03 * sin(t * .9 + side), ex = .18, ez = 0.;
  if (act == 1.) { a = mix(a, 2.55 + .28 * sin(t * 9. + side), x); ex = mix(ex, .2, x); ez = x * .35 * sin(t * 9.); }
  else if (act == 2. && side > 0.) { a = mix(a, 2.2, x); ez = x * (.45 + .55 * sin(t * 8.)); }
  else if (act == 3.) { float u = smoothstep(.0, .3, x + .35); f = mix(f, 1.05, u); ex = mix(ex, 1.35, u); a = mix(a, -.12, u); }
  else if (act == 4. && side > 0.) { a = 1.35 + .35 * sin(t * (3. + 6. * x)) * (.3 + x); f = .3; ex = 1.15; ez = .25 * sin(t * 7.) * x; }
  else if (act == 5. && side > 0.) { f = .45; ex = 2.45; a = .03; }
  else if (act == 7. && side > 0.) { a = 1.35 + .5 * sin(t * 3.2); f = .25; ex = .3; }
  else if (act == 8.) { float c = max(0., sin(t * 13.)) * x; f = mix(f, .75, x); ex = mix(ex, 1.35, x); a = mix(a, -.16, x); ez = -x * (.7 - .4 * c); }
  else if (act == 9. && side > 0.) { f = mix(f, 1.55, x); ex = mix(ex, .04, x); a = mix(a, .16, x); }
  else if (act == 10.) { a = .72; f = -.08; ex = -.1; ez = -1.5; }
  else if (act == 11. && side > 0.) { f = .25 + .14 * sin(t * 2.3); ex = 1.05 + .4 * sin(t * 3.1); ez = .2 * sin(t * 1.7); }
  if (walk > 0.) { f = -side * .38 * sin(w); ex = .3; }
  if (arm > 0.) {
    if (fore > 0.) { vec3 e = vec3(side * .235, 1.11, .005); rotZ(p, n, e, side * ez); rotX(p, n, e, ex); }
    vec3 s = vec3(side * .2, 1.39, 0.); rotZ(p, n, s, side * a); rotX(p, n, s, f);
    if (act == 9. && side > 0.) rotY(p, n, s, turn * .65);
  }
  if (leg > 0. && walk > 0.) { if (p.y < .5) rotX(p, n, vec3(side * .092, .5, 0.), -.6 * max(0., cos(w) * side)); rotX(p, n, vec3(side * .088, .9, 0.), side * .42 * sin(w)); }
  if (part == 1.) rotY(p, n, vec3(0., 1.5, 0.), turn * .65 * (1. - walk * .5));
  if (leg < .5) {
    float sway = .012 * sin(t * 1.1) + (act == 1. ? .02 * x * sin(t * 9.) : 0.);
    p.x += sway * max(0., p.y - .9) * 2.;
    p.y += (act == 1. ? .05 * x * abs(sin(t * 4.5)) : .004 * sin(t * 2.1)) + walk * .02 * abs(cos(w));
    if (walk < .5) rotY(p, n, vec3(0.), turn * .35);
  }
  if (walk > 0.) {
    float u = fract(uT * .09 + ph), dir = u < .5 ? 1. : -1.;
    rotY(p, n, vec3(0.), -dir * 1.5708);
    p.x += (abs(u * 2. - 1.) - .5) * -6.;
  }
}
`;
const material = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = uT; s.uniforms.uCar = uCar;
    s.fragmentShader = 'varying vec3 vRest, vSkin, vLow; varying vec2 vSplit;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float sl = vSplit.x, lk = floor(vSplit.y + .5);
    if (sl > 1.5 && sl < 2.5 && mod(floor(lk / 8.), 2.) >= 1.) diffuseColor.rgb = vRest.y < .55 ? vSkin : mod(floor(lk / 2.), 2.) >= 1. ? vLow : diffuseColor.rgb;
    if (sl > .5 && sl < 1.5 && mod(floor(lk / 16.), 2.) >= 1. && vRest.z < 0. && abs(vRest.x) < .014 + max(0., vRest.y - .95) * .11) diffuseColor.rgb = vec3(.72, .71, .67); }`);
    s.vertexShader = 'varying vec3 vRest, vSkin, vLow; varying vec2 vSplit;\n' + POSE + s.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
  { float sl = tag.y, h = fract(iA.x * 7.31), g = fract(iA.x * 3.77); vec3 skin = mix(vec3(.68, .39, .25), vec3(.36, .18, .1), h * h); vRest = position; vSkin = skin; vLow = iAcc * .8; vSplit = vec2(tag.y, iA.z); vec3 c = sl < .5 ? color.rgb : sl < 1.5 ? iShirt : sl < 2.5 ? iPants : sl < 3.5 ? skin : sl < 4.5 ? (g > .9 ? vec3(.26, .25, .24) : mix(vec3(.008, .006, .005), vec3(.06, .032, .018), g * g)) : iAcc; vColor.rgb = c; }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n pp = vec3(position); pose(pp, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = pp;');
  };
  m.customProgramCacheKey = () => 'crowd2';
  return m;
};

const lists = new Map();
let dirty = true;
export const CROWD = {
  each(f) { for (const { list } of lists.values()) f(list); },
  touch() { dirty = true; },
  time() { return uT.value; },
  add(key, list, owner = null) { lists.set(key, { list, owner, seen: false }); dirty = true; },
  drop(key) { if (lists.delete(key)) dirty = true; },
  get(key) { return lists.get(key)?.list ?? []; },
  near(x, z, r) { for (const { list } of lists.values()) if (list.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < r * r)) return true; return false; },
};

const SHIRTS = ['#c94f3d', '#e8e4da', '#3f6f9a', '#4a8a6c', '#dca53a', '#2f3238', '#c47f92', '#7a9cc4', '#b23a4a', '#f0efe8', '#59678a', '#d9762c', '#3c7a86', '#8a6aa0', '#9aa06a', '#d8cdb4'];
const TROUSERS = ['#2c3444', '#3b3d42', '#6e604b', '#26272c', '#4d607f', '#a89f8a', '#1f2430', '#5a4a3c'];
const pick = (R, a) => a[R() * a.length | 0];
export const soul = (R, q, act) => {
  q.act = act ?? (r => r < .2 ? 1 : r < .32 ? 2 : r < .49 ? 3 : r < .63 ? 8 : r < .73 ? 9 : r < .81 ? 10 : r < .9 ? 0 : r < .97 ? 4 : 5)(R());
  q.ph = R(); q.shirt ??= pick(R, SHIRTS); q.pants ??= pick(R, TROUSERS); q.acc = q.act === 7 ? '#d8261c' : q.act === 5 ? pick(R, ['#2f6fb0', '#c9323a', '#e8e4da', '#3d8a68', '#40424a', '#e0b23a', '#b06090']) : q.act === 4 ? pick(R, ['#d8332a', '#f0b820', '#2a7ac0', '#2f9a5a', '#e86aa0']) : pick(R, ['#e6dfcd', '#2f4a6b', '#8a5a34', '#b8402f', '#3a3a3c']);
  q.look = (R() < (q.act === 7 ? 1 : .3) ? 1 : 0) + (R() < .34 ? 2 : 0) + (R() < .25 ? 4 : 0) + (q.act !== 7 && R() < .22 ? 8 : 0) + (q.act !== 7 && R() < .26 ? 16 : 0); q.size ??= .93 + R() * .13;
  return q;
};

const SPOTS = {
  east: [['清水斷崖', 45], ['多良車站', 45], ['三仙台遊憩區', 30], ['北回歸線標誌', 35], ['石牌縣界公園', 35], ['九彎十八拐景觀會館', 30], ['南方澳觀景台', 30], ['石雨傘觀景點', 25], ['金崙觀景平台', 22], ['日出觀景台', 22]],
  central: [['太魯閣牌樓', 50], ['梨山觀景台', 28], ['立霧溪觀景台', 22]],
  neicoast: [['石花凍', 18], ['海鮮快炒', 24]],
  yangjin: [['小油坑噴氣孔', 26], ['竹子湖海芋田', 30], ['陽明山櫻花', 34], ['八煙水中央', 16]],
  wuling: [['武嶺停車場與合歡山坡', 60], ['鳶峰觀景台', 30], ['合歡山國際暗空公園', 20]],
  south: [['埡口標示牌', 40], ['向陽國家森林遊樂區入口', 32], ['觀景平台', 20]],
  ali: [['阿里山遊樂區大門', 55], ['隙頂象山觀景台', 26]],
};

const fenceGeo = () => merge([box(.05, 1.0, .05, 0, .5, -.95, '#9aa0a5'), box(.05, 1.0, .05, 0, .5, .95, '#9aa0a5'), box(.05, .06, 1.98, 0, 1.0, 0, '#c9cdd0'), box(.04, .05, 1.98, 0, .45, 0, '#c9cdd0'), ...[-.64, -.32, 0, .32, .64].map(z => box(.025, .55, .025, 0, .72, z, '#b4b9bd'))]);
const scooterGeo = c => merge([...[-.62, .66].map(z => paint(new THREE.CylinderGeometry(.24, .24, .1, 10).rotateZ(Math.PI / 2).translate(0, .24, z), '#17181a')), box(.34, .36, .7, 0, .55, -.48, c), box(.24, .08, .62, 0, .79, -.36, '#1d1d1f'), box(.3, .07, .5, 0, .36, .1, '#3a3b3e'), box(.34, .72, .12, 0, .72, .5, c), box(.6, .05, .06, 0, 1.11, .48, '#26272a'), box(.16, .12, .06, 0, 1.0, .57, '#f0ecd8')]);
const stallGeo = (awn, R) => {
  const v = [box(2.4, .85, .9, 0, .43, 0, '#8f9496'), box(2.5, .08, 1, 0, .9, 0, '#c9c4b4'), ...[-1.2, 1.2].flatMap(x => [-.45, .65].map(z => box(.05, 2.3, .05, x, 1.15, z, '#8a8f93'))), paint(new THREE.BoxGeometry(2.8, .06, 1.7).rotateX(-.16).translate(0, 2.36, .1), awn)];
  for (let i = 0; i < 6; i++) v.push(paint(new THREE.BoxGeometry(.32, .06, .34).translate(-1.05 + i * .42, 2.19, -.72), i % 2 ? '#f0ede2' : awn));
  for (let i = 0; i < 14; i++) v.push(paint(new THREE.SphereGeometry(.09, 6, 4).translate(-1 + i % 7 * .33, 1.01, -.2 + (i / 7 | 0) * .34), pick(R, ['#d8842a', '#7a9a3a', '#c23a30', '#e0c04a'])));
  return merge(v);
};

export default function crowds(scene, T, world, route, G, lite) {
  const root = new THREE.Group(); scene.add(root);
  const east = !!route, ground = world.groundY ? p => world.groundY(p) : null;
  const FAR = 320, caps = () => lite() ? [36, 110, 260] : [90, 240, 650];
  const geos = [0, 1, 2].map(figure), mat = material(), X = new THREE.Object3D(), col = new THREE.Color();
  const meshes = geos.map((g, i) => {
    const max = [90, 240, 650][i], m = new THREE.InstancedMesh(g, mat, max);
    for (const [k, z] of [['iA', 4], ['iShirt', 3], ['iPants', 3], ['iAcc', 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * z), z));
    m.frustumCulled = false; m.receiveShadow = i < 2; m.count = 0; m.visible = false; root.add(m); return m;
  });
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const x = dot.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const blot = new THREE.InstancedMesh(new THREE.PlaneGeometry(.85, .85).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 330);
  blot.frustumCulled = false; blot.count = 0; root.add(blot);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), fGeo = fenceGeo();

  const from = T.span?.[0] ?? 0, to = T.span?.[1] ?? T.length;
  const named = [...T.data?.landmarks ?? [], ...T.data?.places ?? []];
  const spots = [], add = (s, n, kind, side = 0, name = '') => { if (s < from || s > to - 20) return false; if (spots.some(q => Math.abs(q.s - s) < (kind === 'hairpin' ? 700 : 130))) return false; spots.push({ s, n, kind, side, name, seed: spots.length * 97 + (s | 0) }); return true; };
  add(from + 45, 34, 'start', 1, 'start'); if (east) add(to - 90, 48, 'finish', 1, 'finish');
  if (east) {
    for (const [name, n] of SPOTS[['nine', 'suhua'].includes(route) ? 'east' : route] ?? []) { const q = named.find(l => l.name === name); if (q) add(q.s, n, 'sight', q.side === 'L' ? -1 : 1, name); }
    for (const q of named) if (/寺|宮|廟|茶/.test(q.name) && q.dist < 70) add(q.s, 4 + (q.s / 5 | 0) % 5, 'temple', q.side === 'L' ? -1 : 1, q.name);
    let last = -1e9, count = 0;
    for (let s = from + 400; s < to - 400 && count < 60; s += 10) {
      const k = Math.abs(T.curve(s)); if (k < 1 / 32 || s - last < 900 || k < Math.abs(T.curve(s + 10))) continue;
      const a = T.pos(s - 18, 0, {}), b = T.pos(s + 18, 0, {}), m = T.pos(s, 0, {}), r = T.pos(s, 1, {});
      const toward = ((a.x + b.x) / 2 - m.x) * (r.x - m.x) + ((a.z + b.z) / 2 - m.z) * (r.z - m.z);
      if (add(s, 3 + (s / 7 | 0) % 8, 'hairpin', toward > 0 ? -1 : 1)) last = s, count++;
    }
  }

  const P = {}, safe = (s, side, off, loose) => {
    if (s < 5 || s > T.length - 5 || T.inTunnel?.(s) || T.inShed?.(s) || T.onBridge?.(s)) return null;
    const e = east ? T.barrier(s, side).e + .45 : 5.1, d = side > 0 ? T.width(s) + e + off : -e - off;
    if (!east) { if (side < 0 || T.at(T.up, s) > .3 || T.areas.some(a => s > a.sMin - 50 && s < a.sMax + 50)) return null; T.pos(s, d, P); return { x: P.x, y: T.roadY(s) - .05, z: P.z, h: P.h, d }; }
    if (!loose && world.clear && !world.clear(s, d, .25)) return null;
    T.pos(s, d, P); const x = P.x, y = P.y, z = P.z, h = P.h, g = ground({ x, y, z });
    const cliff = T.shore?.(s).type === 'cliff' && side === T.coast(s).sign;
    if (g < y - (cliff ? 1 : 1.7) || g > y + .5 || T.barrier?.(s, side).kind === 'cut') return null;
    for (const more of cliff ? [3, 8, 12] : [3, 8]) { const q = T.pos(s, d + side * more, {}); if (ground(q) < y - (cliff ? 1.5 : 2.4)) return null; }
    return { x, y: g > y - .2 ? g : y - .1, z, h, d, deck: g > y - .2 ? 0 : y - .1 - g };
  };

  const lineUp = q => {
    const R = rng(q.seed), b = q.ramp, list = [], group = new THREE.Group(), most = Math.round(q.n * (lite() ? .55 : 1)), p = {};
    for (let k = 0; k < 60 && list.length < most; k++) for (const side of [-1, 1]) for (const e of [7.9, 8.8, 9.7]) {
      if (R() < (e > 8 ? .45 : .2) || list.length >= most) continue;
      b.pos(b.fin + 8 - k * .78 + R() * .4, side * e + R() * .4 - .2, p); list.push(soul(R, { x: p.x, y: p.y - .02, z: p.z, yaw: -p.h + side * Math.PI / 2 + R() * .5 - .25 }));
    }
    root.add(group); return { list, group };
  };

  const build = q => {
    if (q.ramp) return lineUp(q);
    const R = rng(q.seed), list = [], fence = new Map(), decks = new Map(), props = [], group = new THREE.Group();
    const n = Math.round(q.n * (lite() ? .55 : 1)), rows = q.n > 14 ? [.9, 1.75, 2.6] : [.9, 1.7];
    const tries = q.side ? [q.side, -q.side] : [1, -1];
    let side = tries[0], base = null;
    for (let k = 0; k < 60 && base === null; k++) { const s = q.s + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 14; for (const w of tries) if (safe(s, w, 1.2) && safe(s + 5, w, 1.2) && safe(s - 5, w, 1.2)) { base = s; side = w; break; } }
    if (base === null) return { list, group };
    const face = p => -p.h + side * Math.PI / 2;
    for (let k = 0; k < 160 && list.length < n; k++) {
      const s = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .78;
      for (let r = 0; r < rows.length && list.length < n; r++) {
        if (R() < (r ? .5 : .28)) continue;
        const p = safe(s + R() * .5 - .25, side, rows[r] + R() * .45 - .15); if (!p) continue;
        const u = R(), m = u < .05 && list.length < n - 1 ? safe(s + .72, side, rows[r]) : null;
        if (m) { list.push(soul(R, { x: p.x, y: p.y, z: p.z, yaw: -p.h }, 11), soul(R, { x: m.x, y: m.y, z: m.z, yaw: -m.h + Math.PI }, 11)); k++; }
        else {
          list.push(soul(R, { x: p.x, y: p.y, z: p.z, yaw: face(p) + R() * .5 - .25 }));
          const c = u > .87 ? safe(s + .42, side, rows[r] - .12, true) : null;
          if (c) list.push(soul(R, { x: c.x, y: c.y, z: c.z, yaw: face(c), size: .66 + R() * .08 }, R() < .5 ? 2 : R() < .5 ? 9 : 0));
        }
        const cell = Math.round(s / 2); if (!fence.has(cell)) { const e = safe(cell * 2, side, .3, true); if (e) fence.set(cell, e); }
        if (p.deck && !decks.has(cell)) { const m = safe(cell * 2, side, (rows.at(-1) + .9) / 2, true); if (m) decks.set(cell, m); }
      }
    }
    for (let k = 0; k < Math.min(3, list.length / 10); k++) { const p = safe(base + (R() - .5) * n * .5, side, rows.at(-1) + 1.2); if (p) list.push(soul(R, { x: p.x, y: p.y, z: p.z, yaw: face(p) }, 6)); }
    const o = list[0] ?? { x: 0, y: 0, z: 0 };
    const place = (g, p, yaw) => { const c = g.clone().rotateY(yaw).translate(p.x - o.x, p.y - o.y, p.z - o.z); props.push(c); };
    if (q.kind !== 'hairpin' || list.length > 6) {
      const end = base + n * .22 + 3, p = safe(end, side, 2.4);
      if (p && q.kind !== 'hairpin') {
        place(stallGeo(pick(R, ['#c23a32', '#2f7a55', '#2a5d9c', '#d8922a']), R), p, face(p));
        const v = safe(end, side, 3.6); if (v) list.push(soul(R, { x: v.x, y: v.y, z: v.z, yaw: face(v), look: 1 }, 0)), list.at(-1).look |= 1;
      }
      for (let k = 0; k < (q.n > 20 ? 5 : 2); k++) { const s = base - n * .2 - 3 - k * .85, p = safe(s, side, 2.2); if (p) place(scooterGeo(pick(R, ['#d8d8d4', '#8a2f2a', '#2d4a74', '#1e1f22', '#c9a23a'])), p, face(p) + .3); }
      if (q.n > 20) { const p = safe(end + 9, side, 3.2); if (p && safe(end + 12, side, 3.2) && safe(end + 6, side, 3.2)) place(parkedGeo(pick(R, ['sedan', 'suv', 'mpv', 'hatch']), R() * 3 | 0, true), p, -p.h); }
    }
    for (const p of fence.values()) place(fGeo, p, -p.h);
    for (const p of decks.values()) { const w = rows.at(-1) + .5, h = Math.max(.3, p.deck + .3), top = p.deck ? p.y : p.y - .12; place(merge([box(w, h, 2.04, 0, -h / 2 - .01, 0, '#a7a49a'), box(w, .02, .06, 0, 0, 0, '#8d8a81')]), { x: p.x, y: top, z: p.z }, -p.h); }
    if (props.length) {
      const clean = props.map(g => { const c = g.index ? g.toNonIndexed() : g, out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) out.setAttribute(k, c.getAttribute(k) ?? new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 3).fill(.5), 3)); return out; });
      const m = new THREE.Mesh(merge(clean), solid); m.receiveShadow = true; m.geometry.computeBoundingSphere(); group.add(m); group.userData.o = o;
    }
    root.add(group); return { list, group };
  };

  const at = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(0, 0, 1), fw = new THREE.Vector3(), BROLLY = ['#2f6fb0', '#c9323a', '#e8e4da', '#3d8a68', '#40424a', '#e0b23a', '#b06090'];
  let sky = 'day';
  const api = {
    spots, safe, total: 0, shown: [0, 0, 0],
    update(cam, O, now) {
      uT.value = now % 3600;
      if (!east) {
        const b = G.course?.exit, i = spots.findIndex(q => q.ramp), old = spots[i];
        if (old && old.ramp !== b) { if (old.built) root.remove(old.built.group), CROWD.drop(old); spots.splice(i, 1); dirty = true; }
        if (b && !spots.some(q => q.ramp)) spots.push({ s: b.at(b.s, b.fin), n: 40, kind: 'finish', side: 0, name: 'finish', seed: 4001 + (b.s0 | 0), ramp: b });
      }
      for (const q of spots) {
        const near = G.s > q.s - 700 && G.s < q.s + 450;
        if (q.built && q.built.list.length < q.n * .3 && q.tries < 6 && (Math.abs(G.s - q.tried) > 60 || now - q.time > 1.5 || now < q.time)) root.remove(q.built.group), CROWD.drop(q), q.built = null;
        if (near && !q.built) { q.built = build(q); q.tried = G.s; q.time = now; q.tries = (q.tries ?? 0) + 1; CROWD.add(q, q.built.list); }
        else if (q.built && (G.s < q.s - 1100 || G.s > q.s + 800)) { root.remove(q.built.group); q.built.group.traverse(m => m.geometry?.dispose()); CROWD.drop(q); q.built = null; q.tries = 0; }
        if (q.built) { const o = q.built.group.userData.o; if (o) q.built.group.position.set(o.x - at.x, o.y - at.y, o.z - at.z); q.built.group.visible = Math.abs(G.s - q.s) < 600; }
      }
      const x = cam.position.x + O.x, y = cam.position.y + O.y, z = cam.position.z + O.z; cam.getWorldDirection(fw);
      for (const [k, v] of lists) if (v.owner) { if (v.owner.parent) v.seen = true; else if (v.seen) lists.delete(k), dirty = true; }
      if (sky !== weather.now) sky = weather.now, dirty = true;
      if (dirty || (x - at.x) ** 2 + (z - at.z) ** 2 > 25 || fw.dot(dir) < .93) {
        dirty = false; at.set(x, y, z); dir.copy(fw);
        for (const q of spots) if (q.built) { const o = q.built.group.userData.o; if (o) q.built.group.position.set(o.x - x, o.y - y, o.z - z); }
        const near = [];
        for (const { list } of lists.values()) for (const q of list) { const dx = q.x - x, dz = q.z - z, d = dx * dx + dz * dz; if (d > FAR * FAR || d > 400 && dx * fw.x + dz * fw.z < -.25 * Math.sqrt(d)) continue; if ((sky === 'night' || sky === 'rain') && q.act !== 7 && q.ph > (sky === 'night' ? .55 : .5)) continue; q.dd = d; near.push(q); }
        near.sort((a, b) => a.dd - b.dd);
        const max = caps(), used = [0, 0, 0]; let blots = 0;
        for (const q of near) {
          let lv = q.dd < 28 * 28 ? 0 : q.dd < 100 * 100 ? 1 : 2; while (lv < 3 && used[lv] >= max[lv]) lv++; if (lv > 2) break;
          const m = meshes[lv], i = used[lv]++, a = m.geometry.attributes;
          X.position.set(q.x - x, q.y - y, q.z - z); X.rotation.set(0, q.yaw, 0); X.scale.setScalar(q.size); X.updateMatrix(); m.setMatrixAt(i, X.matrix);
          const brolly = sky === 'rain' && q.act !== 7 && q.act !== 6 && (q.ph * 17.3) % 1 < .7;
          a.iA.setXYZW(i, q.ph, brolly ? 5 : q.act, q.look, 0); for (const [k, c] of [['iShirt', q.shirt], ['iPants', q.pants], ['iAcc', brolly && q.act !== 5 ? BROLLY[q.ph * 97 % BROLLY.length | 0] : q.acc]]) { col.set(c); a[k].setXYZ(i, col.r, col.g, col.b); }
          if (lv < 2 && q.act !== 6 && blots < 330) { X.position.y += .03; X.updateMatrix(); blot.setMatrixAt(blots++, X.matrix); }
        }
        meshes.forEach((m, i) => { m.count = used[i]; m.visible = used[i] > 0; m.instanceMatrix.needsUpdate = true; for (const k of ['iA', 'iShirt', 'iPants', 'iAcc']) m.geometry.attributes[k].needsUpdate = true; });
        blot.count = blots; blot.visible = blots > 0; blot.instanceMatrix.needsUpdate = true; api.shown = used; api.total = near.length;
      }
      root.position.set(at.x - O.x, at.y - O.y, at.z - O.z);
      const me = { ...T.pos(clamp(G.s, 0, T.length - 1), G.d ?? 0, P) }, cars = uCar.value; cars[0].set(me.x - at.x, me.y - at.y, me.z - at.z);
      let best = 1e18; cars[1].set(1e6, 0, 0);
      for (const r of G.rivals ?? []) if (r.on && Math.abs(r.s - G.s) > 8) { const d = Math.abs(r.s - G.s); if (d < best) { best = d; const p = T.pos(clamp(r.s, 0, T.length - 1), r.d, P); cars[1].set(p.x - at.x, p.y - at.y, p.z - at.z); } }
      const h = T.pos(clamp(G.s, 0, T.length - 1), 0, P).h;
      G.cheer = spots.filter(q => q.built?.list.length && Math.abs(q.s - G.s) < 160).map(q => { const p = q.built.list[0]; return { x: p.x, y: p.y, z: p.z, size: q.built.list.length, distance: Math.abs(q.s - G.s), side: (p.x - me.x) * Math.cos(h) + (p.z - me.z) * Math.sin(h) }; });
    },
  };
  return api;
}
