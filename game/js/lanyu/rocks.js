import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUNDTEX } from '../flora-tex.js';

export const rockU = { uRockT: GROUNDTEX.uRock, uRockO: { value: new THREE.Vector3() }, uRockClock: { value: 0 } };

const HEAD = `uniform sampler2D uRockT; uniform float uRockClock; varying vec3 vRk, vRn;
float rkH(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float rkN(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(rkH(i), rkH(i + vec2(1., 0.)), f.x), mix(rkH(i + vec2(0., 1.)), rkH(i + vec2(1.)), f.x), f.y); }
vec3 rkK(vec3 n){ vec3 k = n * n; k *= k; return k / (k.x + k.y + k.z + 1e-5); }
`;
const COLOR = `
  vec3 rn0 = normalize(vRn), rk = rkK(rn0), rp = vRk;
  vec3 rc = texture2D(uRockT, rp.zy / 5.).rgb * rk.x + texture2D(uRockT, rp.xz / 5.).rgb * rk.y + texture2D(uRockT, rp.xy / 5.).rgb * rk.z;
  vec3 rb = texture2D(uRockT, rp.zy / 27. + .37).rgb * rk.x + texture2D(uRockT, rp.xz / 27. + .37).rgb * rk.y + texture2D(uRockT, rp.xy / 27. + .37).rgb * rk.z;
  float strata = rkN(vec2((rp.x + rp.z) / 17., rp.y / 1.7));
  diffuseColor.rgb *= clamp(rc / vec3(.082, .077, .064), 0., 2.6) * clamp(.35 + .65 * rb.g / .077, .5, 1.6) * (.78 + .44 * strata);
  float moss = smoothstep(.34, .72, rn0.y + (rc.g - .08) * 2.) * smoothstep(3., 6.5, rp.y) * smoothstep(.34, .6, rkN(rp.xz / 5.5));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.018, .045, .012), vec3(.06, .11, .024), rkN(rp.xz / 1.3 + rp.y)), moss);
  float wet = 1. - smoothstep(.7, 1.5, rp.y + rkN(rp.xz / 1.9) * .8);
  diffuseColor.rgb *= 1. - .6 * wet;
  float lap = .18 * sin(uRockClock * 1.5 + rp.x * .31 + rp.z * .23);
  float foam = (1. - smoothstep(.1, .6, abs(rp.y - .12 - lap))) * smoothstep(.25, .62, rkN(rp.xz / .8 + uRockClock * .4) * .65 + rkN(rp.xz / 3.1 - uRockClock * .15) * .5);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .76, .77), foam * .9);
`;
const BUMP = `
  {
    vec3 bn = rn0; const float d = .012, amp = 3.2;
    #define RKG(uv) texture2D(uRockT, uv).g
    vec2 a = rp.zy / 3.4, b = rp.xz / 3.4, c = rp.xy / 3.4;
    float ha = RKG(a), hb = RKG(b), hc = RKG(c);
    bn -= amp * (rk.x * vec3(0., RKG(a + vec2(0., d)) - ha, RKG(a + vec2(d, 0.)) - ha) + rk.y * vec3(RKG(b + vec2(d, 0.)) - hb, 0., RKG(b + vec2(0., d)) - hb) + rk.z * vec3(RKG(c + vec2(d, 0.)) - hc, RKG(c + vec2(0., d)) - hc, 0.));
    normal = normalize((viewMatrix * vec4(normalize(bn), 0.)).xyz);
  }
`;
export const rockMaterial = (color = '#ffffff', mossy = true) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .9 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, rockU);
    s.vertexShader = 'uniform vec3 uRockO; varying vec3 vRk, vRn;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 rw = vec4(transformed, 1.); vec3 rn = objectNormal;
  #ifdef USE_INSTANCING
  mat3 rkm = mat3(instanceMatrix); rn = rkm * (rn / vec3(dot(rkm[0], rkm[0]), dot(rkm[1], rkm[1]), dot(rkm[2], rkm[2]))); rw = instanceMatrix * rw;
  #endif
  vRk = (modelMatrix * rw).xyz + uRockO; vRn = mat3(modelMatrix) * rn;`);
    s.fragmentShader = HEAD + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + (mossy ? COLOR : COLOR.replace('rn0.y + (rc.g - .08) * 2.', '0.'))).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + BUMP);
  };
  m.customProgramCacheKey = () => 'lanyu-rock' + mossy;
  return m;
};

const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
const value = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
};
const fbm = (x, y, z) => value(x, y, z) - .5 + (value(x * 2.3, y * 2.3, z * 2.3) - .5) * .5 + (value(x * 5.1, y * 5.1, z * 5.1) - .5) * .25;
const ball = detail => { const g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); };
const done = g => { g.computeVertexNormals(); const n = g.index ? g.toNonIndexed() : g; return n; };

export function boulder(detail = 2, amp = .55, seed = 1) {
  const g = ball(detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * fbm(x * 1.6 + seed, y * 1.6, z * 1.6) * 1.5 - amp * .5 * Math.abs(value(x * 2.4, y * 2.4 + seed, z * 2.4) - .5);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return done(g);
}

export function crag(rx, ry, rz, seed, { detail, jag = .34, sharp = 0, round = false } = {}) {
  const size = Math.max(rx, ry, rz), g = ball(detail ?? (size > 18 ? 14 : size > 7 ? 9 : 6)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ridge = 1 - Math.abs(value(x * 3 + seed, y * 1.2, z * 3) - .5) * 2;
    const k = 1 + jag * (fbm(x * 1.7 + seed, y * 2.1 + seed, z * 1.7) * 1.5 + (ridge - .75) * .45 + fbm(x * 7, y * 7 + seed, z * 7) * .3);
    const top = y > 0 ? 1 - sharp * y * y : 1;
    p.setXYZ(i, x * rx * k * top, (round || y > -.25 ? y : -.25 + (y + .25) * .3) * ry * (1 + jag * fbm(x * 3, seed, z * 3)), z * rz * k * top);
  }
  return done(g);
}

export function craggy(rx, ry, rz, seed, { detail = 16, jag = .42, ledge = .16, lean = 0, round = false } = {}) {
  const g = ball(detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ridge = 1 - Math.abs(value(x * 3.1 + seed, y * 1.1, z * 3.1) - .5) * 2;
    const crack = Math.max(0, 1 - Math.abs(value(x * 3.6, y * .8 + seed, z * 3.6) - .5) * 11);
    const t = y * 3.4 + value(x * 1.8 + seed, y * 1.8, z * 1.8) * 1.8, shelf = t - Math.floor(t);
    const k = 1 + jag * (fbm(x * 1.6 + seed, y * 1.9, z * 1.6 + seed) * 1.6 + (ridge - .75) * .6 + fbm(x * 6 + seed, y * 6, z * 6) * .45) - crack * .17 + ledge * (shelf * shelf - .35);
    const yy = round || y > -.25 ? y : -.25 + (y + .25) * .3, w = round ? 1 : 1.28 - .56 * Math.max(0, Math.min(1, y + .2));
    p.setXYZ(i, x * rx * k * w + lean * ry * Math.max(0, yy), yy * ry * (1 + jag * .7 * fbm(x * 2.6, y * 2.6 + seed, z * 2.6)), z * rz * k * w);
  }
  return done(g);
}

export function sweep(points, radius, seed, jag = .34) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), N = 70, M = 40, P = [], ix = [], c = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= N; i++) {
    const u = i / N; path.getPoint(u, c); path.getTangent(u, t); side.crossVectors(Z, t).normalize();
    for (let j = 0; j < M; j++) {
      const a = j / M * Math.PI * 2, r = radius(u) * (1 + jag * (fbm(u * 11 + seed, Math.cos(a) * 1.6, Math.sin(a) * 1.6) * 1.6 + fbm(u * 37, Math.cos(a) * 5 + seed, Math.sin(a) * 5) * .35));
      out.copy(side).multiplyScalar(Math.cos(a) * r).addScaledVector(Z, Math.sin(a) * r * 1.15).add(c); P.push(out.x, out.y, out.z);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, d = a + M, e = b + M; ix.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix);
  g.computeVertexNormals();
  const n = g.attributes.normal; path.getPoint(0, c); if ((P[0] - c.x) * n.getX(0) + (P[1] - c.y) * n.getY(0) + (P[2] - c.z) * n.getZ(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); g.computeVertexNormals(); }
  return g.toNonIndexed();
}

const put = (g, x, y, z, ry = 0, rz = 0) => g.rotateZ(rz).rotateY(ry).translate(x, y, z);
export const STACK = {
  mantou: () => [put(crag(30, 38, 28, 3, { jag: .22 }), 0, 0, 0), put(crag(14, 10, 12, 4), 27, 0, 10), put(crag(8, 6, 8, 5), -30, 0, -6)],
  lions: () => [put(craggy(33, 7, 15, 9, { ledge: .2 }), 2, 0, 0), put(craggy(14, 34, 12, 12, { lean: .14 }), -21, 0, 0), put(craggy(9.5, 13, 9, 15, { detail: 11, jag: .34, ledge: .05, round: true }), -16, 23, 1, .3, -.3), put(craggy(13, 23, 12, 14, { lean: -.09 }), 19, 0, -1), put(craggy(8, 10, 8, 17, { detail: 11, jag: .36, ledge: .05, round: true }), 16, 13, -1, -.4, .34), put(craggy(7, 9, 7, 19, { detail: 9 }), 35, 1, 4), put(craggy(6, 6, 7, 21, { detail: 9 }), -3, 3, 5)],
  warship: () => [put(crag(88, 11, 17, 31, { jag: .24 }), 0, 0, 0), put(crag(26, 20, 11, 32, { round: true }), -8, 6, 0), put(crag(12, 12, 8, 37, { round: true }), -8, 24, 0), put(crag(5.5, 38, 5.5, 33, { sharp: .55, round: true }), 12, 4, 0), put(crag(4.5, 30, 4.5, 34, { sharp: .6, round: true }), -32, 4, 2), put(crag(8, 22, 8, 35, { sharp: .2, round: true }), 34, 4, -1), put(crag(22, 9, 9, 36, { sharp: .5 }), 82, 1, 0, 0, .2)],
  tank: () => [put(crag(14, 6, 9, 41, { jag: .18 }), 0, 1, 0), put(crag(7, 5.5, 6, 42, { round: true }), -2, 8.5, 0), put(crag(9, 1.5, 1.5, 43, { jag: .12, detail: 6, round: true }), 9.5, 10, 0, 0, .12)],
  croc: () => [put(crag(17, 4, 5, 51), 0, .6, 0), put(crag(8, 3, 3.5, 52), 19, 1.4, 0, 0, .18), put(crag(1.8, 2.4, 1.8, 53, { round: true }), 17, 4.6, 1.6), put(crag(10, 2.4, 2.4, 54), -21, .4, 0)],
  maiden: () => [put(craggy(9, 4.5, 7.5, 63, { detail: 9 }), 1, 0, 1), put(craggy(5.2, 21, 4.4, 61, { lean: .17, jag: .36 }), -1.5, 0, 0), put(craggy(2.5, 7.5, 2.3, 66, { detail: 8, lean: .22, jag: .32 }), 1.7, 17, 0), put(craggy(3.2, 6, 3, 65, { detail: 7 }), 5, 1, -2)],
  trunk: () => [put(crag(13, 15, 9, 71), -2, 0, 0), put(sweep([[6, 11, 0], [15, 15, 0], [24, 10, 0], [27, 1, 0], [27, -3, 0]], u => 4.6 - 2 * u, 72, .26), 0, 0, 0), put(crag(6, 5, 5, 74), -15, 0, 2)],
  lovers: () => [put(sweep([[-25, -4, 0], [-23, 11, 0], [-16, 25, 0], [-1, 33, 0], [14, 27, 0], [21, 13, 0], [24, -4, 0]], u => 10.5 - 4.2 * Math.sin(Math.PI * u), 80, .36), 0, 0, 0), put(crag(12, 13, 12, 94), 35, 0, 0), put(crag(10, 16, 11, 95), -33, 0, 2), put(crag(6, 6, 6, 96, { round: true }), -9, 36, 0)],
  dragon: () => [put(crag(12, 34, 10, 101, { sharp: .65, jag: .5 }), 0, 0, 0), put(crag(9, 21, 8, 102, { sharp: .65, jag: .5 }), 14, 0, 4), put(crag(10, 14, 9, 103, { sharp: .4 }), -13, 0, -2), put(crag(21, 7, 14, 104), 2, 0, 0)],
  elder: () => [put(crag(6, 11, 5, 111), 0, 0, 0), put(crag(3.6, 4, 3.4, 112, { jag: .2, round: true }), .8, 13, .4), put(crag(10, 4, 8, 113), 0, 0, 0)],
};
export const stack = kind => { const parts = STACK[kind](), g = mergeGeometries(parts); parts.forEach(p => p.dispose()); return g; };
