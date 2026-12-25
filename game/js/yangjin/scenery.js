import { getFlora } from '../central/flora.js';
import { night as dark_ } from '../relief.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { M } from '../world.js';
import { Kit, NAME, SHIELD, car, litPane } from '../east/towns.js';
import { height } from '../east/erelief.js';
import { FOG, CLOSED } from './config.js';
import { CELL } from '../east/eterrain.js';

const ORIGIN = { lat: 25.0766762, lon: 121.4979022 }, KX = 111320 * Math.cos(23.8 * Math.PI / 180), KZ = 110700;
const world_ = (lat, lon) => ({ x: (lon - ORIGIN.lon) * KX, z: (ORIGIN.lat - lat) * KZ });
const XYK = world_(25.17505, 121.54765), DAYOU = world_(25.17254, 121.58047), CULTURE = world_(25.136, 121.53946), ZHONGSHAN = world_(25.1558, 121.55285);
const MACAO = [world_(25.17740, 121.56335), world_(25.17840, 121.56420), world_(25.17905, 121.56250), world_(25.17690, 121.56470)];
const GRASS = [13250, 18600], BAYAN = [25050, 26150], CALLA = [[12800, 13420], [14120, 14300]], CHERRY = [[8950, 10450], [11700, 12300]];
const PADDY = { e0: 4.6, step: 8.5, n: 4 };
const VILLAS = [[1650, 1], [2150, 1], [3950, 1], [4900, 1], [5600, 1], [6150, -1], [6950, -1], [8250, 1]];
const SHOPS = [7625, 7725];
const DORMS = [[7450, 1, 14], [7500, 1, 19], [7560, 1, 13], [7775, 1, 16], [7815, 1, 22], [7860, 1, 14], [7480, -1, 17], [7585, -1, 16], [7810, -1, 16]];
const GAPS = [[2620, 2720, 1], [2950, 3050, 1], [4480, 4580, -1], [6620, 6720, 1]];
const UP = { x: .55, z: .835 };

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 3 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const blossomTex = () => canvasTex(256, 256, (x, w, h, R) => {
  for (let i = 0; i < 420; i++) {
    const a = R() * 6.283, r = Math.pow(R(), .6) * 112, px = 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r * .82, s = 5 + R() * 5;
    x.fillStyle = ['#f6b8cc', '#ee8fb0', '#fbd3df', '#e5709a'][R() * 4 | 0];
    for (let k = 0; k < 5; k++) { const b = k * 1.257 + a; x.beginPath(); x.ellipse(px + Math.cos(b) * s * .7, py + Math.sin(b) * s * .7, s * .62, s * .45, b, 0, 6.3); x.fill(); }
    x.fillStyle = '#b8385f'; x.fillRect(px - 1, py - 1, 2.5, 2.5);
  }
});
const puffTex = () => canvasTex(128, 128, (x, w, h, R) => {
  for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = R() * 34, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, s = 14 + R() * 18, g = x.createRadialGradient(px, py, 1, px, py, s); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); }
});
const stoneTex = () => canvasTex(256, 128, (x, w, h, R) => {
  x.fillStyle = '#3d3c35'; x.fillRect(0, 0, w, h);
  for (let row = 0, y = 0; y < h; row++, y += 26) for (let px = -(row % 2) * 18; px < w;) { const bw = 22 + R() * 34, v = 78 + R() * 66; x.fillStyle = `rgb(${v},${v - 2},${v - 12})`; x.beginPath(); x.roundRect(px + 2, y + 2, bw - 3, 22, 9); x.fill(); px += bw; }
  for (let i = 0; i < 150; i++) { x.fillStyle = `rgba(66,${96 + R() * 46},38,${.25 + R() * .45})`; x.beginPath(); x.ellipse(R() * w, R() * h, 3 + R() * 10, 2 + R() * 4, 0, 0, 6.3); x.fill(); }
});

const geo = (v, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const x = n.getX(i) * .35, y = .9, z = n.getZ(i) * .35, l = Math.hypot(x, y, z); n.setXYZ(i, x / l, y / l, z / l); } return g; };
const miscanthus = (blades, wide, seed) => {
  const R = rng(seed), v = [], c = [], col = h => { const k = new THREE.Color(h); return [k.r, k.g, k.b]; };
  const tri = (a, b, d, ca, cb, cd) => { v.push(...a, ...b, ...d); c.push(...ca, ...cb, ...cd); };
  for (let i = 0; i < blades; i++) {
    const a = R() * 6.283, out = .25 + R() * .85, h = .7 + R() * .75, ux = Math.cos(a), uz = Math.sin(a), w = wide * (.6 + R() * .8), r0 = R() * .22;
    const P = (t, side) => [ux * (r0 + out * t * t) - uz * w * side * (1 - t * .8), h * (t * 1.5 - .62 * t * t), uz * (r0 + out * t * t) + ux * w * side * (1 - t * .8)];
    const base = col('#56663a'), mid = col(['#98a066', '#849456', '#aaa674', '#7c9058'][R() * 4 | 0]), tip = col(['#dcd8b6', '#cdc898', '#ebe8d2'][R() * 3 | 0]);
    tri(P(0, 1), P(0, -1), P(.55, 1), base, base, mid); tri(P(0, -1), P(.55, -1), P(.55, 1), base, mid, mid); tri(P(.55, 1), P(.55, -1), P(1, 0), mid, mid, tip);
  }
  return geo(v, c);
};
const plumeTex = () => canvasTex(128, 256, (x, w, h, R) => {
  x.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const bx = 40 + k * 22 + R() * 10, top = 16 + R() * 40;
    x.strokeStyle = '#9b8c5a'; x.lineWidth = 3; x.beginPath(); x.moveTo(64 + (k - 1) * 5, h); x.quadraticCurveTo(bx, h * .55, bx, top + 50); x.stroke();
    for (let i = 0; i < 17; i++) { const y = top + R() * 55, len = 22 + R() * 46, side = R() < .7 ? 1 : -1; x.strokeStyle = ['#fffaea', '#f2e6c4', '#e6d3b0', '#fffdf4'][R() * 4 | 0]; x.lineWidth = 2 + R() * 1.4; x.beginPath(); x.moveTo(bx, y); x.quadraticCurveTo(bx + side * len * .45, y - 8 + R() * 8, bx + side * len * (.35 + R() * .4), y + len * (.35 + R() * .5)); x.stroke(); }
  }
});
const plumeGeo = (n, seed) => {
  const R = rng(seed), v = [], uv = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, h = 1.55 + R() * .75, lean = R() * .35, cx = Math.cos(a) * .2 * R(), cz = Math.sin(a) * .2 * R(), ux = Math.cos(a), uz = Math.sin(a), w = .2 + R() * .09;
    for (const [px, pz] of [[-uz, ux]]) for (const [i_, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) v.push(cx + px * w * i_ + ux * lean * j, .55 + j * (h - .55) + .1, cz + pz * w * i_ + uz * lean * j), uv.push((i_ + 1) / 2, j);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g;
};
const paint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([k.r, k.g, k.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };

const wind = { value: 0 }, blow = { value: 1 };
const sway = (mat, amount) => {
  mat.onBeforeCompile = s => {
    s.uniforms.uWind = wind; s.uniforms.uBlow = blow;
    s.vertexShader = 'uniform float uWind, uBlow;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
 float ph = instanceMatrix[3].x * .11 + instanceMatrix[3].z * .07, gust = .6 + .4 * sin(uWind * .7 + ph * .3), bend = transformed.y * transformed.y * ${amount.toFixed(3)} * uBlow;
 transformed.x += bend * gust * (1. + .5 * sin(uWind * 2.6 + ph)); transformed.z += bend * .4 * sin(uWind * 1.9 + ph * 1.7);
 #endif`);
  };
  return mat;
};

const steamMat = (tex, color, opacity) => new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uTime: { value: 0 }, uScale: { value: 500 }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } }]),
  vertexShader: `uniform float uTime, uScale; attribute vec4 puff; varying float vA; varying float vR;
#include <fog_pars_vertex>
void main(){ float t = fract(uTime / puff.y + puff.x); vec3 p = position + vec3(puff.w * t * (.25 + t * 1.05) + sin(t * 9. + puff.x * 40.) * puff.z * .18 * t, puff.w * t, sin(t * 7. + puff.x * 23.) * puff.z * .22 * t);
vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition; gl_PointSize = min(520., puff.z * (.45 + 2.1 * t) * uScale / max(1., -mvPosition.z));
vA = smoothstep(0., .1, t) * (1. - t) * smoothstep(3., 14., -mvPosition.z); vR = puff.x * 6.283;
#include <fog_vertex>
}`,
  fragmentShader: `uniform sampler2D map; uniform vec3 uColor; uniform float uOpacity; varying float vA; varying float vR;
#include <fog_pars_fragment>
void main(){ vec2 q = gl_PointCoord - .5; q = mat2(cos(vR), -sin(vR), sin(vR), cos(vR)) * q + .5; float a = texture2D(map, q).a * vA * uOpacity; if (a < .004) discard; gl_FragColor = vec4(uColor, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`, transparent: true, depthWrite: false, fog: true,
});

export default function (world) {
  const T = world.T, P = {};
  if (!M.road.userData.lit) M.road.userData.lit = true, M.road.color.multiplyScalar(1.18);
  const at_ = (s, side, e) => side > 0 ? T.width(s) + e : -e;
  const point = (s, side, e, o = {}) => T.pos(clamp(s, 0, T.length - 1), at_(s, side, e), o);
  const open = s => !T.inTunnel(s) && !T.onBridge(s);
  const inside = (z, s) => s >= z[0] && s < z[1];
  const within = (list, s) => list.some(z => inside(z, s));
  const meshAt = (x, z) => world.land.meshY(x, z) ?? world.land.surface(x, z).h;

  const uw = (x, z, c) => ({ u: (x - c.x) * UP.x + (z - c.z) * UP.z, w: (x - c.x) * UP.z - (z - c.z) * UP.x });
  const scarAt = (x, z, c, k) => { const { u, w } = uw(x, z, c); return Math.hypot(u / (k * (u > 0 ? 205 : 150)), w / (k * 175)) + (noise(x / 41, z / 41) - .5) * .5 + (noise(x / 13, z / 13) - .5) * .18; };
  const calla = (s, side) => side < 0 && within(CALLA, s);
  const paddy = (s, side) => side < 0 && inside(BAYAN, s);
  const cherry = s => within(CHERRY, s);
  const OPEN = [[9970, -1], [12760, -1], [14760, -1], [23000, 1], [27300, 1], [29000, 1], [29800, 1]];
  const sighted = (s, side) => OPEN.some(([q, k]) => side === k && s > q - 130 && s < q + 30);

  const gap = (s, side) => GAPS.some(([a, b, k]) => side === k && s > a && s < b);
  const gate = (s, side, r) => VILLAS.some(([v, k]) => k === side && Math.abs(s - v) < r);
  const dorm = (s, side, r) => DORMS.some(([v, k]) => k === side && Math.abs(s - v) < r);
  const view = T.view; T.view = (s, side) => view?.(s, side) || gap(s, side) || sighted(s, side) || calla(s, side) || paddy(s, side) || side > 0 && s > 13450 && s < 14150 || inside(GRASS, s);
  T.bare = (s, side) => sighted(s, side) && noise(s / 20, side) < .85 || calla(s, side) || paddy(s, side) || inside(GRASS, s) || gap(s, side) || gate(s, side, 3.5) || dorm(s, side, 5) || s > SHOPS[0] && s < SHOPS[1];
  const riseAt = (s, side, e) => { const p = point(s, side, e, {}); return height(p.x, p.z) - T.roadY(clamp(s, 0, T.length - 1)); };
  world.ownWall = (s, side) => {
    if (inside(GRASS, s) || calla(s, side) || paddy(s, side) || inside(BAYAN, s) || s > 9850 && s < 10100 && side < 0) return .05;
    if (s < 1150 || s > 31000 || s > 13200 && s < 18600) return 0;
    if (gate(s, side, 15) || dorm(s, side, 9) || s > SHOPS[0] - 10 && s < SHOPS[1] + 10 || CLOSED.some(([a, b, k]) => k === side && s > a - 8 && s < b + 8)) return .05;
    const r = riseAt(s, side, 6), p = point(s, side, 2.5, {});
    if (s > 11000) { const near = riseAt(s, side, 4.6); return near > 2.2 && riseAt(s, side, 9) > 4 && noise(s / 140, side * 4.1 + 2) >= .46 && world.roadDist(p.x, p.z) > 1.2 ? clamp(near * .5, 1.1, 1.9) : .05; }
    return r > .5 && world.roadDist(p.x, p.z) > 1.2 ? clamp(1.3 + r * .35, 1.5, 2.8) : .05;
  };

  const wallH = (s, side) => [-9, -3, 3, 9].reduce((a, k) => { const v = open(s + k) ? world.ownWall(clamp(s + k, 0, T.length - 1), side) : 0; return a + (v < .5 ? 0 : v); }, 0) / 4;
  const yard = (s, side, e, rs, re, dy = -.15) => ({ ...point(s, side, e, {}), s, side, e, rs, re, y: T.roadY(s) + dy });
  const pads = [yard(9970, -1, 16, 40, 12), yard(14330, 1, 13, 26, 9), yard(25300, -1, 62, 16, 12, -5)];
  world.shapers.push((x, z, h) => { for (const a of pads) if (Math.abs(x - a.x) < a.rs + 16 && Math.abs(z - a.z) < a.rs + 16) h = lerp(h, a.y, 1 - smooth(a.rs, a.rs + 14, Math.hypot(x - a.x, z - a.z))); return h; });

  const local_ = (x, z) => { const q = T.near(x, z); if (q.dist > 70) return null; const p = T.pos(q.s, T.axis(q.s), P), d = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h), side = d > 0 ? 1 : -1; return { s: q.s, side, e: Math.abs(d) - T.width(q.s) / 2 }; };
  const level = e => Math.min(PADDY.n - 1, Math.max(0, Math.floor((e - PADDY.e0) / PADDY.step)));
  const paddyY = (s, k) => T.roadY(s) - .4 - .5 * k;
  world.shapers.push((x, z, h) => {
    const m = local_(x, z); if (!m || m.side > 0 || m.e < 2.2) return h;
    if (inside(BAYAN, m.s)) { const w = smooth(BAYAN[0], BAYAN[0] + 40, m.s) * (1 - smooth(BAYAN[1] - 40, BAYAN[1], m.s)) * (1 - smooth(50, 64, m.e)); return lerp(h, paddyY(m.s, level(m.e + 4)) - .5, w * smooth(1.2, 3.6, m.e)); }
    for (const [a, b] of CALLA) if (m.s > a - 30 && m.s < b + 30) { const w = smooth(a - 30, a + 10, m.s) * (1 - smooth(b - 10, b + 30, m.s)) * (1 - smooth(40, 56, m.e)) * smooth(2.2, 6, m.e); return lerp(h, T.roadY(m.s) - .45 - m.e * .015, w); }
    return h;
  });

  world.paint.push((w, x, z, h, slope, s) => {
    if (inside(GRASS, s)) { w[2] *= noise(x / 90, z / 90) > .68 ? .7 : .08; w[0] = 0; w[1] = 0; }
    if (within(CALLA, s) && slope < .3) w[0] = .9, w[1] = 0, w[2] *= .15;
    if (inside(BAYAN, s) && slope < .3 && (local_(x, z)?.side ?? -1) < 0) w[0] = .9, w[1] = 0, w[2] *= .2;
    if (s > 1150 && s < 11000) w[1] = 0, w[0] = 0, w[2] = Math.max(w[2], .95);
    if (scarAt(x, z, XYK, 1.4) < 1.1 || scarAt(x, z, DAYOU, .8) < 1.1) w[2] = 0;
  });

  const bm = new THREE.MeshLambertMaterial({ map: blossomTex(), alphaTest: .45, side: THREE.DoubleSide, emissive: '#4a1f2c' });
  const grassM = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#2a2814' }), .085);
  const leafM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#10200c' });
  const stoneM = new THREE.MeshLambertMaterial({ map: stoneTex(), side: THREE.DoubleSide, color: '#e8ead8', emissive: '#1c1e16' });
  const waterM = new THREE.MeshStandardMaterial({ color: '#b4ccd4', roughness: .05, metalness: .7, side: THREE.DoubleSide });
  const soilM = new THREE.MeshLambertMaterial({ color: '#6f6844', side: THREE.DoubleSide });
  const riceM = new THREE.MeshLambertMaterial({ color: '#628b30', side: THREE.DoubleSide }), capM = new THREE.MeshLambertMaterial({ color: '#cdcab4', side: THREE.DoubleSide });
  const wallG = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const clumps = [miscanthus(28, .034, 3), miscanthus(32, .04, 17), miscanthus(34, .045, 29)], farClump = [miscanthus(9, .11, 5), miscanthus(10, .13, 9)];
  const plumes = [plumeGeo(6, 41), plumeGeo(4, 43), plumeGeo(2, 47)], farPlume = plumeGeo(3, 53);
  const plumeM = sway(new THREE.MeshLambertMaterial({ map: plumeTex(), alphaTest: .35, side: THREE.DoubleSide, emissive: '#8a805c' }), .085);

  const crownG = (() => { const R = rng(91), v = [], uv = []; for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = Math.pow(R(), .5) * 2.4, c = [Math.cos(a) * r, 3.4 + R() * 1.9 - r * .28, Math.sin(a) * r], s = .75 + R() * .5, b = R() * 3.14, t = (R() - .5) * 1.4, U = [Math.cos(b) * s, 0, Math.sin(b) * s], V = [-Math.sin(b) * Math.sin(t) * s, Math.cos(t) * s, Math.cos(b) * Math.sin(t) * s]; const q = (i, j) => [c[0] + U[0] * i + V[0] * j, c[1] + U[1] * i + V[1] * j, c[2] + U[2] * i + V[2] * j]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) v.push(...q(i, j)), uv.push((i + 1) / 2, (j + 1) / 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g; })();
  const stick = (a, b, r0, r1) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, 5).translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return paint(g.translate(...a), '#4a3428'); };
  const trunkG = mergeGeometries([stick([0, -.4, 0], [.1, 2.2, 0], .22, .16), stick([.1, 2.2, 0], [1.5, 3.7, .4], .13, .05), stick([.1, 2.2, 0], [-1.3, 3.8, -.5], .12, .05), stick([.1, 2.2, 0], [.1, 4.4, -.9], .1, .04), stick([.1, 2.2, 0], [-.4, 3.6, 1.3], .1, .04)]);
  const barkM = new THREE.MeshLambertMaterial({ vertexColors: true });
  const calyx = (near) => {
    const R = rng(12), list = [], tri = (v, hex) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); list.push(paint(g, hex)); };
    for (let i = 0, n = near ? 8 : 5; i < n; i++) {
      const a = i * 2.4 + R(), ux = Math.cos(a), uz = Math.sin(a), L = .34 + R() * .24, out = .2 + R() * .2, wide = (near ? .085 : .14) + R() * .03, at = (t, k) => [ux * out * t - uz * wide * k, L * (1.7 * t - .85 * t * t), uz * out * t + ux * wide * k], hex = ['#4d7a3c', '#5d8a45', '#466b38', '#6a9450'][i % 4];
      tri([...at(0, 0), ...at(.55, -1), ...at(.55, 0), ...at(0, 0), ...at(.55, 0), ...at(.55, 1), ...at(.55, -1), ...at(1.15, 0), ...at(.55, 0), ...at(.55, 0), ...at(1.15, 0), ...at(.55, 1)], hex);
    }
    for (let i = 0, n = near ? 7 : 4; i < n; i++) {
      const a = i * 1.9 + R(), x = Math.cos(a) * (.06 + R() * .24), z = Math.sin(a) * (.06 + R() * .24), h = .5 + R() * .3, r = near ? .056 : .08, t = R() * 6.3, c = Math.cos(t), s = Math.sin(t), q = (u, y, v) => [x + u * c - v * s, h + y, z + u * s + v * c];
      if (near) tri([x - .008, 0, z, x + .008, 0, z, x + .006, h, z, x - .008, 0, z, x + .006, h, z, x - .006, h, z], '#7da651');
      const foot = q(0, 0, 0), left = q(-r, r * 1.5, 0), right = q(r, r * 1.5, 0), back = q(0, r * 1.2, -r * .9), tip = q(0, r * 3.1, r * .7);
      tri([...foot, ...back, ...left, ...foot, ...right, ...back, ...left, ...back, ...tip, ...back, ...right, ...tip], i % 2 ? '#f7f6ec' : '#eef0e2');
      if (near) tri([...q(-.009, r * .5, 0), ...q(.009, r * .5, 0), ...q(0, r * 2.2, .008)], '#e8c33c');
    }
    return mergeGeometries(list);
  };
  const flowerG = calyx(true), farFlowerG = calyx(false);
  const flowerM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#27301e' });
  const boulderG = paint(new THREE.IcosahedronGeometry(1, 0).scale(1, .62, .85), '#ffffff'), boulderM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

  const places = [], put = (s, build) => places.push([s, build]);
  const local = (K, at, s, d, y, turn = 0) => { const p = at(s, d, T.roadY(clamp(s, 0, T.length - 1)) + y); K.at(p.x, p.y, p.z, -p.h + turn); return p; };
  const beside = (K, at, s, side, e, y, turn = -side * Math.PI / 2) => local(K, at, s, at_(s, side, e), y, turn);
  const ground = (s, side, e) => { const p = point(s, side, e, {}); return meshAt(p.x, p.z); };
  const via = (at, s, side, e, y) => { const p = at(s, at_(s, side, e), y); return [p.x, p.y, p.z]; };
  const both = (K, a, b, c, d, color) => { K.quad(a, b, c, d, color); K.quad(b, a, d, c, color); };
  const plaque = (K, x0, x1, y0, y1, z, name, bg = '#0b6b41', ink = '#ffffff') => { K.box(x0 - .12, x1 + .12, y0 - .12, y1 + .12, z - .14, z - .02, bg); K.face(x0, x1, y0, y1, z, ink, NAME(name), .4); };
  const gable = (K, x0, x1, z0, z1, y, h, color, end, eave = .6) => {
    const m = (z0 + z1) / 2, a = x0 - eave, b = x1 + eave;
    K.quad([a, y - .15, z1 + eave], [b, y - .15, z1 + eave], [b, y + h, m], [a, y + h, m], color); K.quad([b, y - .15, z0 - eave], [a, y - .15, z0 - eave], [a, y + h, m], [b, y + h, m], color);
    for (const x of [x0, x1]) both(K, [x, y, z1], [x, y, z0], [x, y + h, m], [x, y + h, m], end);
  };
  const house = (K, w, d, floors, roof, wall, pitch = .5) => {
    const h = floors * 2.7;
    K.box(-w / 2 - .3, w / 2 + .3, -6, 0, -d / 2 - .3, d / 2 + .3, '#8b877c'); K.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, wall);
    for (let f = 0; f < floors; f++) for (let u = -w / 2 + .8; u < w / 2 - 1.3; u += 2.3) { K.box(u - .1, u + 1.3, f * 2.7 + .75, f * 2.7 + 2.15, d / 2, d / 2 + .04, '#e9e6da'); K.box(u, u + 1.2, f * 2.7 + .85, f * 2.7 + 2.05, d / 2, d / 2 + .08, '#2c3b45'); litPane(K, u, u + 1.2, f * 2.7 + .85, f * 2.7 + 2.05, d / 2 + .09); }
    gable(K, -w / 2, w / 2, -d / 2, d / 2, h, d * pitch * .6, roof, wall);
  };
  const signAt = (s, side, e, rows, turn = 0) => put(s, (K, at) => {
    if (!open(s)) return; local(K, at, s, at_(s, side, e), Math.max(-3, ground(s, side, e) - T.roadY(s)), turn);
    const top = 2.5 + rows.length * .95;
    for (const x of [-1.35, 1.35]) K.box(x - .06, x + .06, -1, top, -.1, -.02, '#8d9092');
    rows.forEach(([name, bg], i) => plaque(K, -1.9, 1.9, top - (i + 1) * .95 + .08, top - i * .95 - .08, .04, name, bg));
  });
  const gantry = (s, rows) => put(s, (K, at) => {
    const W = T.width(s); local(K, at, s, W / 2, 0); const h = W / 2 + 1.7;
    for (const u of [-h, h]) K.box(u - .14, u + .14, -1, 6.8, -.14, .14, '#8f9497');
    K.box(-h, h, 6.6, 6.82, -.1, .1, '#8f9497');
    rows.forEach(([name, bg], i) => { const x = -h + 1 + i * (2 * h - 2) / rows.length, w = (2 * h - 2) / rows.length - .35; plaque(K, x, x + w, 5.25, 6.55, .16, name, bg); });
  });
  const BROWN = '#6b4a22', GREEN = '#0b6b41';

  gantry(420, [['仰德大道', GREEN], ['陽明山', BROWN]]);
  signAt(1180, 1, 2.6, [['仰德大道', GREEN]]);
  signAt(3480, 1, 2.6, [['嶺頭', GREEN]]);
  signAt(7180, 1, 2.6, [['山仔后', GREEN]]);
  signAt(7330, -1, 2.6, [['中國文化大學', GREEN]]);
  gantry(9800, [['陽明公園', BROWN], ['北投', GREEN], ['金山', GREEN]]);
  signAt(9480, 1, 2.6, [['中山樓', BROWN]]);
  signAt(10200, -1, 2.6, [['花鐘', BROWN], ['陽明公園', BROWN]]);
  signAt(10900, 1, 2.6, [['陽明山國家公園', BROWN]]);
  signAt(11800, -1, 2.6, [['陽明書屋', BROWN]]);
  gantry(12640, [['竹子湖', BROWN], ['金山', GREEN]]);
  signAt(13640, 1, 2.6, [['小油坑', BROWN], ['七星山', BROWN]]);
  gantry(14640, [['百拉卡公路', GREEN], ['金山', GREEN]]);
  signAt(16300, 1, 2.6, [['七股山', BROWN]]);
  signAt(19050, 1, 2.6, [['馬槽', GREEN], ['溫泉', BROWN]]);
  signAt(19230, -1, 2.4, [['馬槽橋', GREEN]]);
  signAt(23760, 1, 2.6, [['新北市金山區', GREEN]]);
  signAt(24950, 1, 2.6, [['八煙', GREEN]]);
  signAt(25180, -1, 2.6, [['水中央', BROWN]]);
  gantry(30900, [['金山市區', GREEN], ['石門', GREEN], ['萬里', GREEN]]);
  signAt(31300, 1, 2.6, [['金包里老街', BROWN], ['野柳風景區', BROWN]]);
  for (let s = 2000; s < T.length - 800; s += 4000) put(s, (K, at) => { if (!open(s)) return; local(K, at, s, T.width(s) + 2.2, 0); K.box(-.05, .05, -1, 1.9, -.05, .05, '#8d9092'); K.face(-.45, .45, 1.7, 2.6, .05, '#ffffff', SHIELD('2甲'), .3); });

  const bus = (K, x, z, yaw, stripe) => {
    const c = Math.cos(yaw), n = Math.sin(yaw), bx = K.x, by = K.y, bz = K.z, ba = K.a;
    K.at(bx + x * Math.cos(ba) + z * Math.sin(ba), by, bz - x * Math.sin(ba) + z * Math.cos(ba), ba + yaw);
    K.box(-1.22, 1.22, .42, 1.55, -4.8, 4.8, stripe); K.box(-1.2, 1.2, 1.55, 2.5, -4.75, 4.75, '#22303a'); K.box(-1.23, 1.23, 2.5, 3.02, -4.82, 4.82, '#eef1ea'); K.box(-.9, .9, 3.02, 3.25, -2.5, 1.2, '#d5d9d2');
    for (let u = -4.4; u < 4.4; u += 1.45) K.box(-1.235, 1.235, 1.55, 2.5, u, u + .14, '#e3e7df');
    K.box(-.95, .95, 2.55, 2.92, 4.82, 4.86, '#171a1c'); K.box(-1.24, 1.24, 1.0, 1.15, -4.82, 4.82, '#eef1ea');
    for (const u of [-3.1, 3]) for (const s of [-1.12, 1.12]) K.box(s - .16, s + .16, 0, .96, u - .5, u + .5, '#17181a');
    for (const s of [-.85, .85]) { K.box(s - .18, s + .18, .7, .9, 4.8, 4.85, '#fff2c0'); K.box(s - .14, s + .14, .75, 1.05, -4.85, -4.8, '#c8352c'); }
    K.at(bx, by, bz, ba);
  };
  const shelter = (K, at, s, side, e, name) => { beside(K, at, s, side, e, .05); for (const x of [-2, 2]) { K.box(x - .07, x + .07, -1, 2.6, -.7, -.56, '#5f666b'); } K.box(-2.4, 2.4, 2.6, 2.75, -1, .7, '#3f6a52'); K.box(-2, 2, .5, 1.1, -.72, -.66, '#aebfc2'); K.box(-1.6, 1.6, .42, .5, -.45, -.1, '#8a6a48'); plaque(K, -1.6, 1.6, 2.78, 3.45, .5, name, '#1f4f7a'); };

  put(9970, (K, at) => {
    K.at(0, 0, 0, 0);
    for (let s = 9935; s < 10010; s += 5) both(K, via(at, s, -1, 2, T.roadY(s) + .02), via(at, s + 5, -1, 2, T.roadY(s + 5) + .02), via(at, s + 5, -1, 28, T.roadY(s + 5) - .1), via(at, s, -1, 28, T.roadY(s) - .1), '#55585a');
    for (let i = 0; i < 4; i++) { local(K, at, 9945 + i * 14, at_(9945 + i * 14, -1, 10), 0, .12); bus(K, 0, 0, 0, i % 3 === 2 ? '#e9ece4' : '#8ec63f'); }
    beside(K, at, 9985, -1, 24, 0); house(K, 22, 8, 2, '#8a5a34', '#e0b052', .4); plaque(K, -3.6, 3.6, 4.1, 5.2, 4.3, '陽明山總站', '#1f4f7a');
    shelter(K, at, 9925, -1, 3.2, '陽明山總站');
  });
  put(14330, (K, at) => {
    K.at(0, 0, 0, 0);
    for (let s = 14310; s < 14356; s += 4) both(K, via(at, s, 1, 1.6, T.roadY(s) + .02), via(at, s + 4, 1, 1.6, T.roadY(s + 4) + .02), via(at, s + 4, 1, 17, T.roadY(s + 4) - .1), via(at, s, 1, 17, T.roadY(s) - .1), '#5b5d5f');
    local(K, at, 14334, at_(14334, 1, 8), 0, .1); bus(K, 0, 0, 0, '#8ec63f');
    shelter(K, at, 14312, 1, 3.4, '小油坑');
    for (let i = 0; i < 6; i++) { local(K, at, 14316 + i * 6, at_(14316 + i * 6, 1, 13.5), .0, Math.PI / 2); car(K, 0, 0, 0, ['#e8e8e4', '#2b2f36', '#a8342c', '#8d9399', '#31507a'][(i * 2) % 5]); }
  });

  put(7450, (K, at) => {
    const R = rng(745);
    for (const [s, side, e] of DORMS) {
      const p = point(s, side, e, {}), y = meshAt(p.x, p.z) - T.roadY(s); if (world.roadDist(p.x, p.z) < e - 5 || Math.abs(y) > 9) continue;
      beside(K, at, s, side, e, y + .25, -side * Math.PI / 2 + (R() - .5) * .3);
      const w = 11 + R() * 4, wall = ['#d9d4c2', '#9aa58c', '#c9bfa4', '#a9a59a'][R() * 4 | 0];
      house(K, w, 7, 1, ['#6f777c', '#94503e', '#56725a'][R() * 3 | 0], wall, .95);
      K.box(w / 4, w / 4 + .8, 2.7, 5.4, -1, -.2, '#8a5a48'); K.box(-w / 2 - 3, w / 2 + 3, -1, .05, 3.5, 8, '#54782f'); K.box(-.8, .8, .02, .09, 3.5, 8, '#a9a496');
    }
  });
  for (const [v, side] of VILLAS) put(v, (K, at, group, q) => {
    const R = rng(v), y = clamp(ground(v, side, 11) - T.roadY(v), -1.5, 4);
    for (const u of [-2.1, 2.1]) { beside(K, at, v + u, side, 4, 0); K.box(-.32, .32, -1, 2.9, -.32, .32, '#77766a'); K.box(-.42, .42, 2.9, 3.1, -.42, .42, '#55574c'); }
    beside(K, at, v, side, 4.1, 0); K.box(-1.75, 1.75, -.5, 2.3, -.05, .05, R() < .5 ? '#6e2a22' : '#2e4a3a'); K.box(-.04, .04, 0, 2.3, .05, .09, '#c8b260'); K.box(-2.6, 2.6, 2.95, 3.15, -.8, .5, '#5c4a42');
    beside(K, at, v + 3, side, 12, y + .2);
    house(K, 11, 7, 2, ['#5d6a66', '#8a5446', '#4f5a62'][R() * 3 | 0], ['#e4e0d2', '#cfc4a8', '#b9b6aa'][R() * 3 | 0], .8);
  });
  put(SHOPS[0], (K, at) => {
    const R = rng(763), names = ['麵店', '早餐', '藥局', '書店', '冰品', '雜貨', '便利商店', '機車修理'];
    let i = 0;
    for (let v = SHOPS[0] + 6; v < SHOPS[1]; v += 9.2) for (const side of [-1, 1]) {
      const y = ground(v, side, 7) - T.roadY(v); if (Math.abs(y) > 3) continue;
      beside(K, at, v, side, 7.6, .02);
      const h = R() < .55 ? 6 : 3.4, wall = ['#d8d2c2', '#c4b7a2', '#b9c0b8', '#caa793', '#e2ded2'][R() * 5 | 0], name = names[i++ % names.length];
      K.box(-4.4, 4.4, -2, h, -3.5, 2.6, wall); K.box(-4.45, 4.45, h, h + .25, -3.6, 2.7, '#6c6a64');
      K.box(-3.9, 3.9, 0, 2.35, 2.6, 2.64, '#33393c'); for (let u = -3.9; u < 3.9; u += 1.55) K.box(u, u + .07, 0, 2.35, 2.64, 2.68, '#a9aca6');
      K.box(-4.3, 4.3, 2.55, 2.68, 2.6, 4.1, ['#8a3326', '#2f5c49', '#35506e', '#7a6a3a'][R() * 4 | 0]); plaque(K, -2.4, 2.4, 2.75, 3.3, 4.12, name, ['#a8321f', '#1f4f7a', '#2c6a3c', '#5b3a26'][R() * 4 | 0]);
      if (h > 4) for (let u = -3.5; u < 3; u += 2.3) K.box(u, u + 1.5, 3.9, 5.2, 2.6, 2.66, '#2c3b45');
    }
  });

  put(12780, (K, at) => {
    for (const [s, e, name] of [[12835, 9, '竹子湖'], [13150, 30, '海芋園'], [13380, 8, '海芋園']]) {
      const y = ground(s, -1, e) - T.roadY(s); beside(K, at, s, -1, e, y + .1);
      house(K, 11, 7, 1, '#7d6a58', '#8a6a48', .85); K.box(-5.6, 5.6, 2.5, 2.65, 3.5, 6, '#7a3428'); for (const x of [-5.4, 0, 5.4]) K.box(x - .08, x + .08, 0, 2.5, 5.8, 6, '#5b3a26');
      plaque(K, -2.2, 2.2, 2.75, 3.6, 3.7, name, '#5b3a26', '#f4e8c8');
      for (let i = 0; i < 5; i++) { const x = -5 + i * 2.4; K.box(x - .04, x + .04, 0, 3.3, 6.6, 6.68, '#8d9092'); K.box(x + .04, x + .65, 1.2, 3.2, 6.62, 6.66, ['#f2c40f', '#d8442c', '#f2c40f', '#2f8a4a', '#d8442c'][i]); }
    }
  });
  for (const [s, e] of [[25440, 15], [25760, 24]]) put(s, (K, at) => { beside(K, at, s, -1, e, paddyY(s, 1) - T.roadY(s) + .15); house(K, 7, 5, 1, '#a8894a', '#7a5a3a', .8); });
  put(14180, (K, at) => { const s = 14215, e = 26, y = ground(s, -1, e) - T.roadY(s); beside(K, at, s, -1, e, y + .1); house(K, 10, 7, 1, '#7a3428', '#e8e2cf', .55); plaque(K, -2.2, 2.2, 2.1, 2.9, 3.7, '海芋園', '#5b3a26', '#f4e8c8'); });

  put(25300, (K, at) => {
    const thatch = (s, e, turn) => { const y = ground(s, -1, e) - T.roadY(s); beside(K, at, s, -1, e, y + .05, Math.PI / 2 + turn); K.box(-3.6, 3.6, -1, 2.3, -2.4, 2.4, '#8b877a'); K.box(-1, .2, 0, 1.9, 2.4, 2.45, '#3a2c20'); K.box(1.4, 2.6, .8, 1.7, 2.4, 2.45, '#2c3b45'); gable(K, -3.6, 3.6, -2.4, 2.4, 2.2, 2.1, '#b99a5c', '#a08448', 1.1); gable(K, -3.2, 3.2, -1.5, 1.5, 3.3, 1.35, '#a8894c', '#a08448', .9); };
    thatch(25250, 56, .2); thatch(25370, 60, -.3); thatch(25980, 57, .1);
  });
  put(31800, (K, at) => { for (const [s, side] of [[31780, 1], [32150, -1]]) { beside(K, at, s, side, 4.2, .05); K.box(-2.6, 2.6, 0, .9, -.4, .4, '#8a5a34'); plaque(K, -2.6, 2.6, 1.6, 2.7, .1, '金包里老街', '#6a281d', '#f4d06a'); for (const x of [-2.5, 2.5]) K.box(x - .08, x + .08, 0, 2.8, -.1, .1, '#5b3a26'); } });
  put(32500, (K, at) => { const s = 32560, W = T.width(s); local(K, at, s, W / 2, 0); const h = W / 2 + 1.6; for (const u of [-h, h]) K.box(u - .2, u + .2, -1, 6.4, -.2, .2, '#8f9497'); K.box(-h, h, 6, 6.3, -.15, .15, '#8f9497'); plaque(K, -3, 3, 4.7, 5.9, .2, '金山', GREEN); });

  const swardTex = () => canvasTex(512, 512, (x, w, h, R) => {
    x.lineCap = 'round';
    x.fillStyle = '#7f8a52'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) {
      const px = R() * w, py = R() * h, len = 12 + R() * 26, a = -1.25 - R() * .7, tone = R();
      x.strokeStyle = tone < .25 ? '#61703f' : tone < .5 ? '#8a9459' : tone < .78 ? '#a3a672' : tone < .93 ? '#bcb98a' : '#e0dcbc'; x.lineWidth = .8 + R() * 1.1;
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + Math.cos(a) * len * .5, py + oy + Math.sin(a) * len * .7, px + ox + Math.cos(a + .6) * len, py + oy + Math.sin(a + .6) * len); x.stroke(); }
    }
  });
  const skinM = new THREE.MeshLambertMaterial({ map: swardTex(), alphaTest: .25, side: THREE.DoubleSide, emissive: '#24220f' }), sheen = { value: 1 };
  skinM.onBeforeCompile = s => {
    s.uniforms.uWind = wind; s.uniforms.uSheen = sheen;
    s.vertexShader = 'varying vec2 vField;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vField = uv * 9.;');
    s.fragmentShader = 'uniform float uWind, uSheen; varying vec2 vField;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 float gust = sin(vField.x * .11 + vField.y * .19 - uWind * 1.7 + sin(vField.x * .043 - vField.y * .061) * 2.6);
 float tuft = sin(vField.x * 2.3 + sin(vField.y * 1.7) * 2.) * sin(vField.y * 2.9 + sin(vField.x * 1.3) * 2.);
 float silver = smoothstep(-.2, .95, gust + tuft * .55) * uSheen;
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.64, .6, .46) * (.85 + .25 * tuft), silver * .7);`);
  };
  const lite = matchMedia('(pointer: coarse)').matches;
  const sward = [miscanthus(18, .026, 71), miscanthus(20, .03, 73)], tall = [miscanthus(7, .09, 77)];
  const BANK = [13690, 14010];
  const bankTex = () => canvasTex(1024, 256, (x, w, h, R) => {
    const blob = (px, py, rx, ry, color) => { x.fillStyle = color; x.beginPath(); x.ellipse(px, py, rx, ry, R() * 3.1, 0, 6.3); x.fill(); };
    for (let i = 0; i < 4200; i++) { const u = R(), v = R(), edge = Math.min(u, 1 - u) * 5; if (R() > edge + .1 || v > .8 && R() < .7) continue; blob(u * w, v * h, 5 + R() * 15, 4 + R() * 9, ['#aaa595', '#97907f', '#bab6a6', '#857c6b', '#a39780'][R() * 5 | 0]); }
    x.globalCompositeOperation = 'source-atop';
    for (let k = 0; k < 16; k++) { const cx = R() * w, cy = R() * h, color = k % 3 === 2 ? '150,104,58' : '196,170,52'; for (let i = 0; i < 120; i++) { const r = R() * R() * 70; blob(cx + Math.cos(i * 2.4) * r, cy + Math.sin(i * 2.4) * r * .8, 1.5 + R() * 6, 1.5 + R() * 4, `rgba(${color},${.25 + R() * .45})`); } }
    for (let i = 0; i < 620; i++) { let px = R() * w, py = R() * h; x.strokeStyle = R() < .6 ? 'rgba(56,48,38,.55)' : 'rgba(228,224,208,.5)'; x.lineWidth = .8 + R() * 2.4; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) x.lineTo(px += R() * 10 - 5, py += 6 + R() * 16); x.stroke(); }
    for (let i = 0; i < 5200; i++) { const v = 62 + R() * 140 | 0; blob(R() * w, R() * h, .8 + R() * 2.6, .7 + R() * 1.6, `rgb(${v},${v - 6},${v - 18})`); }
  });
  const bankM = new THREE.MeshLambertMaterial({ map: bankTex(), alphaTest: .5, side: THREE.DoubleSide, emissive: '#1f1d16' });
  bankM.map.wrapS = bankM.map.wrapT = THREE.ClampToEdgeWrapping;
  const banked = (s, side, e) => side > 0 && s > BANK[0] + 25 && s < BANK[1] - 25 && e < 30;
  function* slopePlants(q) {
    const { s0, s1, inst, strip, ground: g } = q; if (s1 <= GRASS[0] - 500 || s0 >= GRASS[1] + 700) return;
    const R = rng(q.i * 733 + 5), near = clumps.map(() => []), low = sward.map(() => []), far = [], rocks = [];
    const amountAt = s => smooth(GRASS[0] - 400, GRASS[0] + 250, s) * (1 - smooth(GRASS[1] - 200, GRASS[1] + 600, s));
    const clear = (s, d, r) => { if (s < 0 || s > T.length - 1 || !open(s)) return null; const p = T.pos(s, d, P); if (world.roadDist(p.x, p.z) < r || scarAt(p.x, p.z, XYK, 1.4) < .98) return null; const y = q.groundAt(p.x, p.z); return Math.abs(y - T.roadY(s)) > 55 ? null : y; };
    const E = [1.3, 2.4, 4, 6, 9, 13, 18, 25, 34, 46, 62];
    const a = Math.max(s0, GRASS[0] - 150), b = Math.min(s1, GRASS[1] + 350);
    if (b > a) for (const side of [-1, 1]) {
      strip(s => {
        if (!open(s) || calla(s, side)) return null;
        let last = null;
        return E.map(e => { const d = at_(s, side, e), p = T.pos(s, d, {}); if (last && (world.roadDist(p.x, p.z) < e * .8 || scarAt(p.x, p.z, XYK, 1.4) < 1)) return last; const y = q.groundAt(p.x, p.z); if (last && Math.abs(y - T.roadY(s)) > 55) return last; return last = [d, y + (e < 2 ? .06 : .22 + e * .03)]; });
      }, skinM, { a, b, uv: (s, d) => [s / 9, d / 9] });
      yield;
    }
    if (s1 > BANK[0] && s0 < BANK[1]) strip(s => {
      if (!open(s)) return null;
      let last = null;
      return [1.45, 2.6, 4.2, 6.5, 9, 13, 18, 25, 34].map(e => { const d = at_(s, 1, e), p = T.pos(s, d, {}); if (last && world.roadDist(p.x, p.z) < e * .8) return last; const y = q.groundAt(p.x, p.z); if (last && Math.abs(y - T.roadY(s)) > 55) return last; return last = [d, y + (e < 2 ? .12 : .4 + e * .035)]; });
    }, bankM, { a: Math.max(s0, BANK[0]), b: Math.min(s1, BANK[1]), uv: (s, d) => [(s - BANK[0]) / (BANK[1] - BANK[0]), 1 - (d - T.width(s)) / 36] });
    yield;
    let count = 0;
    for (let s = s0; s < s1; s += 1.5) {
      const amount = amountAt(s); if (amount <= 0) continue;
      for (const side of [-1, 1]) {
        if (calla(s, side) || s > 14305 && s < 14360 && side > 0) continue;
        const put = (list, e, size, lift = .05) => { const v = s + R() * 1.5, d = at_(v, side, e), y = clear(v, d, 1.1); if (y === null) return; const tone = .9 + R() * .3, silver = noise(s / 38, e / 11 + side * 7); list.push([v, d, y - lift, size, size * (.75 + R() * .4), size, R() * 6.3, new THREE.Color(tone * (1.12 + silver * .2), tone * (1.1 + silver * .18), tone * (.82 + silver * .42))]); };
        for (let e = 1.5; e < 14; e += 1.55) if (R() < amount * (lite ? .5 : .85)) put(low[R() * 2 | 0], e + R() * 1.4, .55 + R() * .45);
        for (let e = 14; e < 52; e += 4.2) if (R() < amount * (lite ? .4 : .75)) put(far, e + R() * 3.5, 1.1 + R() * .8, .1);
        if (R() < amount * (lite ? .3 : .55)) put(near[R() * 3 | 0], 2 + R() * R() * 13, .55 + R() * .6, .08);
        if (R() < .02 * amount) { const e = 2.4 + R() * 16, d = at_(s, side, e), y = clear(s, d, 1.8); if (y !== null) { const size = .4 + R() * R() * 1.4, v = .28 + R() * .16; rocks.push([s, d, y, size, size, size, R() * 6.3, new THREE.Color(v, v * .96, v * .88)]); } }
      }
      if (++count % 6 === 0) yield;
    }
    for (let i = 0; i < 2; i++) inst(sward[i], grassM, low[i]);
    yield;
    for (let i = 0; i < 3; i++) inst(clumps[i], grassM, near[i]), inst(plumes[i], plumeM, near[i]);
    inst(farPlume, plumeM, low[0].filter((_, i) => i % 2 === 0).map(([a, b, c, d, e, f, g]) => [a, b, c + .1, d, e, f, g]));
    inst(tall[0], grassM, far); inst(farPlume, plumeM, far.map(([a, b, c, d, e, f, g, h]) => [a, b, c + .2, d * 1.25, e * 1.25, f * 1.25, g, h])); inst(boulderG, boulderM, rocks);
  }

  function* fields(q) {
    const { s0, s1, inst, strip, at } = q, R = rng(q.i * 131 + 9);
    if (CALLA.some(([a, b]) => s1 > a && s0 < b)) {
      const list = [], far = [], thin = lite ? 1.1 : 1;
      for (const [step, row, e0, e1, into, big] of [[.95 * thin, .95 * thin, 5.4, 15, list, 1], [1.9 * thin, 2.1 * thin, 15, 40, far, 1.4]]) {
        for (let s = Math.ceil(s0 / step) * step; s < s1; s += step) {
          if (!within(CALLA, s) || s > 12825 && s < 12848 || s > 13138 && s < 13162 || s > 14205 && s < 14226) continue;
          for (let e = e0; e < e1; e += row) {
            if (e % 9.5 < 1.2 && e > 8) continue;
            const v = s + R() * step * .8, d = -(e + R() * row * .8), p = T.pos(v, d, P); if (world.roadDist(p.x, p.z) < 4.2) continue;
            const y = q.groundAt(p.x, p.z); if (Math.abs(y - T.roadY(v)) > 9) continue;
            const size = (.82 + R() * .42) * big, t = .9 + R() * .2; into.push([v, d, y - .05, size, size * (.8 + R() * .35), size, R() * 6.3, new THREE.Color(t, t, t)]);
          }
        }
        yield;
      }
      inst(flowerG, flowerM, list); inst(farFlowerG, flowerM, far); yield;
    }
    for (const [v, side] of VILLAS) for (const [a, b] of [[-14, -2.3], [2.3, 14]]) if (v + b > s0 && v + a < s1) strip(s => { const d = at_(s, side, 3.9), Y = T.roadY(s); return [[d, Y - 1.8], [d, Y + 2], [d + side * .45, Y + 2.05], [d + side * .5, Y - 1.8]]; }, stoneM, { a: v + a, b: v + b, uv: (s, d, h) => [s / 2.8, (h * 1.5 + d * side) / 1.6] });
    if (s1 > 1150 && s0 < 31000) for (const side of [-1, 1]) {
      strip(s => { if (s < 1150 || s > 31000 || !open(s) || s < 11000 && Math.floor(s / 260) % 4 === 3) return null; const h = wallH(s, side); if (h < .15) return null; const d = at_(s, side, 1.38), Y = T.roadY(s); return [[d, Y - .2], [d + side * .3, Y + h + .1], [d + side * .75, Y + h + .12]]; }, stoneM, { a: s0, b: s1, uv: (s, d, h) => [s / 2.6, (h * 1.6 + d * side) / 1.7] });
      yield;
    }
    if (s1 > 1150 && s0 < 9600) {
      const F = getFlora(), trunks = [], crowns = [];
      for (let s = Math.ceil(Math.max(s0, 1150) / 4.5) * 4.5; s < Math.min(s1, 9600); s += 4.5) for (const side of [-1, 1]) {
        if (!open(s) || gap(s, side) || gate(s, side, 8) || dorm(s, side, 7) || s > SHOPS[0] - 8 && s < SHOPS[1] + 8 || CLOSED.some(([a, b, k]) => k === side && s > a - 6 && s < b + 6) || riseAt(s, side, 5) > -.3) continue;
        const v = s + R() * 2.5, e = 2.4 + R() * 2.4, d = at_(v, side, e), p = T.pos(v, d, P); if (world.roadDist(p.x, p.z) < 2.1) continue;
        const Y = T.roadY(v), y = q.groundAt(p.x, p.z), top = 3.4 + R() * 3, t = .55 + R() * .3;
        trunks.push([v, d, y, .9, (Y + top - y) / 4.2, .9, R() * 6.3, new THREE.Color(.8, .8, .8)]);
        for (let i = 0; i < 6; i++) { const size = 1.8 + R() * 1.2; crowns.push([v + R() * 4 - 2, d + side * (R() * 2.6 - .6), Y + top - 2.6 + R() * 3, size, size, size, R() * 6.3, new THREE.Color(t * .95, t, t * .85)]); }
      }
      inst(trunkG, barkM, trunks); const m = inst(F.shrub, F.leaves, crowns); if (m) m.userData.shared = true; yield;
    }
    if (s1 > BAYAN[0] && s0 < BAYAN[1]) {
      const a = Math.max(s0, BAYAN[0]), b = Math.min(s1, BAYAN[1]), safe = (s, e) => { const p = T.pos(s, -e, P); return open(s) && world.roadDist(p.x, p.z) > 1.5 ? p : null; };
      const CW = 19, kind = (c, k) => { const h = Math.abs(Math.sin(c * 12.9898 + k * 78.233) * 43758.5453) % 1; return h < .24 ? 0 : h < .78 ? 1 : 2; };
      const walls = [], tufts = [], rocks = [];
      for (let k = 0; k < PADDY.n; k++) {
        const e0 = PADDY.e0 + k * PADDY.step, e1 = e0 + PADDY.step;
        for (let c = Math.floor(a / CW); c * CW < b; c++) {
          const sa = Math.max(a, c * CW), sb = Math.min(b, (c + 1) * CW); if (sb - sa < .5) continue;
          const t = kind(c, k), lift = t === 0 ? .08 : .14;
          strip(s => safe(s, e1) ? [[-e0, paddyY(s, k) + lift], [-(e1 - .9), paddyY(s, k) + lift]] : null, t === 0 ? waterM : t === 1 ? riceM : soilM, { a: sa, b: sb });
        }
        strip(s => safe(s, e1) ? [[-(e1 - 1.1), paddyY(s, k) - .1], [-(e1 - 1), paddyY(s, k) + .28], [-(e1 + .1), paddyY(s, k) + .28], [-(e1 + .25), paddyY(s, k) - 2]] : null, stoneM, { a, b, uv: (s, d, y) => [s / 2.6, (y * 1.6 - d) / 1.7] });
        strip(s => safe(s, e1) ? [[-(e1 - 1.35), paddyY(s, k) + .3], [-(e1 + .15), paddyY(s, k) + .3]] : null, capM, { a, b });
        for (let s = Math.ceil(a / CW) * CW; s < b; s += CW) { const p = T.pos(s, -(e0 + PADDY.step / 2), P); if (!safe(s, e1)) continue; walls.push([s, -(e0 + PADDY.step / 2 - .5), paddyY(s, k) - .15, PADDY.step, .62, .9, -p.h]); }
        for (let s = a; s < b; s += 1.25) for (let e = e0 + .7; e < e1 - 1.3; e += 1.2) {
          if (kind(Math.floor(s / CW), k) !== 1 || k > 1 || lite && R() < .5 || !safe(s, e1)) continue;
          const size = .16 + R() * .05; tufts.push([s, -e, paddyY(s, k) + .1, size * 1.7, size * 2.4, size * 1.7, R() * 6.3, new THREE.Color(.72, 1.25, .3)]);
        }
        for (let s = a; s < b; s += lite ? .85 : .6) { if (!safe(s, e1)) continue; const size = .2 + R() * .08, t = .9 + R() * .25; tufts.push([s + R() * .3, -(e1 - .25 - R() * .35), paddyY(s, k) + .26, size * 1.4, size * 1.9, size * 1.4, R() * 6.3, new THREE.Color(.9 * t, 1.5 * t, .3 * t)]); }
        yield;
      }
      strip(s => safe(s, PADDY.e0 + 1) ? [[-1.5, T.roadY(s) - .1], [-3.9, T.roadY(s) - .12], [-4.05, T.roadY(s) - .12], [-4.75, T.roadY(s) - .12], [-4.9, paddyY(s, 0) - .6]] : null, stoneM, { a, b, uv: (s, d, y) => [s / 2.6, (y * 1.6 - d) / 1.7] });
      const green = [], R2 = rng(q.i * 71 + 1);
      for (const [e, h] of [[2.6, .65], [5.6, 1.45], [8.8, 2.35], [12.2, 3.35]]) {
        const up = s => riseAt(s, 1, e + 2) >= h - .7 && open(s);
        strip(s => { if (!up(s)) return null; const d = at_(s, 1, e), y = T.roadY(s); return [[d, y - .3], [d + .18, y + h], [d + .5, y + h + .06]]; }, stoneM, { a, b, uv: (s, d, y) => [s / 2.6, (y * 1.6 + d) / 1.7] });
        strip(s => { if (!up(s)) return null; const d = at_(s, 1, e), y = T.roadY(s); return [[d + .5, y + h + .06], [d + 3.4, y + h + .03]]; }, riceM, { a, b });
        for (let s = a; s < b; s += lite ? .9 : .65) { if (!up(s)) continue; const size = .2 + R2() * .08, t = .9 + R2() * .25; green.push([s + R2() * .3, at_(s, 1, e + .65 + R2() * .35), T.roadY(s) + h, size * 1.5, size * 1.9, size * 1.5, R2() * 6.3, new THREE.Color(.8 * t, 1.45 * t, .32 * t)]); }
      }
      inst(farClump[0], leafM, green);
      for (let s = a; s < b; s += 3.1) { const k = R() * PADDY.n | 0, e = PADDY.e0 + (k + 1) * PADDY.step - 1.1; if (!safe(s, e + 1)) continue; const size = .25 + R() * .4, v = .3 + R() * .15; rocks.push([s, -e, paddyY(s, k) + .45, size, size, size, R() * 6.3, new THREE.Color(v, v, v * .9)]); }
      inst(wallG, stoneM, walls); inst(farClump[0], leafM, tufts); inst(boulderG, boulderM, rocks); yield;
    }
  }

  function* blossoms(q) {
    const { s0, s1, inst } = q; if (!CHERRY.some(([a, b]) => s1 > a && s0 < b)) return;
    const R = rng(q.i * 57 + 3), list = [];
    for (let s = s0 + R() * 4; s < s1; s += 6.5) for (const side of [-1, 1]) {
      if (!cherry(s) || R() > (s < 9900 && s > 9300 ? .85 : .55) || side < 0 && s > 9900 && s < 10040) continue;
      for (let n = 0; n < (s > 9300 && s < 9800 ? 2 : 1); n++) {
        const e = 3.4 + n * 6 + R() * 3, v = s + R() * 3, p = T.pos(clamp(v, 0, T.length - 1), at_(v, side, e), P); if (!open(v) || world.roadDist(p.x, p.z) < 2.6) continue;
        const y = q.groundAt(p.x, p.z); if (Math.abs(y - T.roadY(v)) > 10) continue;
        const size = .7 + R() * .5; list.push([v, at_(v, side, e), y - .2, size, size, size, R() * 6.3]);
      }
    }
    inst(trunkG, barkM, list); inst(crownG, bm, list.map(r => [...r.slice(0, 7), new THREE.Color().setRGB(1, .86 + R() * .14, .9 + R() * .1)])); yield;
  }

  function* creek(q) {
    const { s0, s1, inst } = q; if (s1 < 19150 || s0 > 19650) return;
    const R = rng(q.i * 17 + 1), list = [];
    for (let s = Math.max(s0, 19260); s < Math.min(s1, 19540); s += 1.7) for (let n = 0; n < 4; n++) {
      const d = -70 + R() * 150, p = T.pos(s, d, P), y = q.groundAt(p.x, p.z); if (y > T.roadY(s) - 8) continue;
      const size = .8 + R() * R() * 2.8, o = R(); list.push([s, d, y + .2, size, size, size, R() * 6.3, o < .6 ? new THREE.Color(.62, .3 + R() * .1, .07) : new THREE.Color(.34, .33, .3)]);
    }
    inst(boulderG, boulderM, list); yield;
  }

  function* build(q) {
    const { s0, s1, at, group } = q, here = places.filter(p => p[0] >= s0 && p[0] < s1);
    if (here.length) { const K = new Kit(); for (const [, f] of here) f(K, at, group, q); const m = K.mesh(false); if (m) group.add(m); yield; }
    yield* slopePlants(q);
    yield* fields(q);
    yield* blossoms(q);
    yield* creek(q);
  }

  const far = [], vents = [], scars = [];
  const facet = (x, z) => { const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, H = (a, b) => height((i + a) * CELL, (j + b) * CELL); return p + q <= 1 ? H(0, 0) + p * (H(1, 0) - H(0, 0)) + q * (H(0, 1) - H(0, 0)) : H(1, 1) + (1 - p) * (H(0, 1) - H(1, 1)) + (1 - q) * (H(1, 0) - H(1, 1)); };
  const ridge = (w, u) => { const a = 1 - Math.abs(noise((w + noise(w / 40, u / 40) * 22) / 17, u / 130) * 2 - 1), b = 1 - Math.abs(noise((w + noise(w / 13, u / 17) * 9) / 6.5, u / 60 + 5) * 2 - 1); return { a: a * a, b: b * b }; };
  const crater = (x, z, c, k, sunk) => {
    const { u, w } = uw(x, z, c), r = Math.hypot(x - c.x, z - c.z), lateral = 1 - smooth(80 * k, 175 * k, Math.abs(w)), g = ridge(w, u), inner = 1 - smooth(.55, .95, Math.hypot(u / (k * 180), w / (k * 160)));
    const base = Math.max(height(x, z), facet(x, z), world.land.meshY(x, z) ?? -1e9) + 1.6, own = sunk ? lerp(base, height(x, z) + 1.6, 1 - smooth(110, 170, r)) : base;
    const wallUp = 20 * k * smooth(-80 * k, 50 * k, u) * (1 - smooth(70 * k, 180 * k, u)), floorDown = 16 * k * smooth(-135 * k, -65 * k, u) * (1 - smooth(-40 * k, 15 * k, u)) * (1 - smooth(100, 150, r));
    return own + lateral * (wallUp - (sunk ? floorDown : 0)) + inner * (Math.max(-.1, g.a - .45) * 11 + (g.b - .3) * 3) * k;
  };
  const NOISE = `float sh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh(i), sh(i + vec2(1., 0.)), f.x), mix(sh(i + vec2(0., 1.)), sh(i + vec2(1., 1.)), f.x), f.y); }`;
  const scarMat = new THREE.MeshLambertMaterial({ transparent: true, side: THREE.DoubleSide });
  scarMat.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 sc; varying vec4 vSc; varying float vSteep;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSc = sc; vSteep = 1. - normal.y;');
    s.fragmentShader = 'varying vec4 vSc; varying float vSteep;\n' + NOISE + '\n' + s.fragmentShader.replace('#include <color_fragment>', `
    vec2 q = vSc.xy * .8; float wob = sn(q / 23.) * 14. + sn(q / 7.) * 4.;
    float chute = sn(vec2((q.x + wob) / 8.5, q.y / 70.)), fine = sn(vec2((q.x + wob) / 2.6, q.y / 19.)), big = sn(q / 46. + 7.), mid = sn(q / 17. + 3.), grain = sn(q / 1.7), stone = sn(q / 4.3 + 11.);
    vec3 col = mix(vec3(.45, .42, .36), vec3(.76, .73, .63), smoothstep(.3, .75, big * .6 + fine * .4));
    col = mix(col, vec3(.56, .32, .16), smoothstep(.5, .72, mid * .5 + sn(q / 31. + 19.) * .5) * .85);
    float yellow = clamp(vSc.w * 1.5 * smoothstep(.25, .7, sn(q / 9. + 5.) * .7 + fine * .3) + smoothstep(.34, .5, sn(vec2((q.x + wob) / 44., q.y / 80.) + 13.) * .8 + grain * .2), 0., 1.);
    col = mix(col, mix(vec3(.92, .66, .0), vec3(1., .88, .16), fine), yellow);
    col = mix(col, vec3(.22, .19, .16), smoothstep(.54, .72, chute) * .9);
    col = mix(col, vec3(.86, .83, .72), smoothstep(.34, .18, chute) * .55);
    col *= .74 + .34 * fine + .26 * grain;
    col *= 1. - .45 * smoothstep(.62, .8, stone) * smoothstep(.4, .7, mid);
    float torn = vSc.z + (sn(q / 15.) - .5) * .42 + (sn(q / 4.5) - .5) * .2 + (chute - .5) * .28;
    col = mix(col, vec3(.40, .42, .24) * (.75 + .5 * grain), smoothstep(.62, .86, torn));
    float alpha = 1. - smoothstep(.8, 1.12, torn);
    if (alpha < .02) discard;
    diffuseColor = vec4(diffuse * pow(col, vec3(1.6)), alpha);`);
  };
  scarMat.customProgramCacheKey = () => 'yj-scar';
  const scar = (c, k, seed, from, to, sunk) => {
    far.push({ from, to, x: c.x, z: c.z, make: () => {
      const step = 4, R = rng(seed), pos = [], sc = [], ix = [], n = Math.ceil(250 * k / step), idx = new Map();
      const mouths = scars[seed];
      const vert = (i, j) => { const key = (i + 500) * 4096 + j + 500; let m = idx.get(key); if (m === undefined) { const x = c.x + i * step + (noise(i * .7, j * .7) - .5) * 2, z = c.z + j * step + (noise(i * .9 + 9, j * .9) - .5) * 2, { u, w } = uw(x, z, c), e = scarAt(x, z, c, k); let vent = 0; for (const q of mouths) vent = Math.max(vent, 1 - Math.hypot(x - q.x, z - q.z) / 34); m = pos.length / 3; pos.push(x - c.x, crater(x, z, c, k, sunk), z - c.z); sc.push(w, u, e, Math.max(0, vent)); idx.set(key, m); } return m; };
      for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
        const x = c.x + (i + .5) * step, z = c.z + (j + .5) * step; if (scarAt(x, z, c, k) > 1.18 || world.roadDist(x, z) < 16) continue;
        const a = vert(i, j), b = vert(i + 1, j), d = vert(i, j + 1), e = vert(i + 1, j + 1); ix.push(a, d, b, b, d, e);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('sc', new THREE.Float32BufferAttribute(sc, 4)); g.setIndex(ix); g.computeVertexNormals();
      const group = new THREE.Group(), skin = new THREE.Mesh(g, scarMat); skin.renderOrder = 2.5; skin.frustumCulled = false; group.add(skin);
      const N = lite ? 420 : 900, stones = new THREE.InstancedMesh(boulderG, boulderM, N), X = new THREE.Object3D(), C = new THREE.Color(); let m = 0;
      for (let t = 0; t < N * 4 && m < N; t++) {
        const gully = R() < .45, x = c.x + (R() - .5) * k * 360, z = c.z + (R() - .5) * k * 360, { u, w } = uw(x, z, c); if (scarAt(x, z, c, k) > .9 || world.roadDist(x, z) < 18 || gully && ridge(w, u).a > .2) continue;
        const size = (.7 + R() * R() * R() * 5.5) * k; X.position.set(x - c.x, crater(x, z, c, k, sunk) + size * .15, z - c.z); X.rotation.set(R(), R() * 6.3, R()); X.scale.setScalar(size); X.updateMatrix(); stones.setMatrixAt(m, X.matrix); const t_ = R() < .18 ? .55 + R() * .2 : .16 + R() * .24; stones.setColorAt(m++, R() < .12 ? C.setRGB(.6, .48, .08) : C.setRGB(t_ * 1.05, t_, t_ * .88));
      }
      stones.count = m; stones.frustumCulled = false; group.add(stones);
      return group;
    } });
  };
  const mouthsOf = (c, k, n, seed) => { const R = rng(seed * 7 + 1); return Array.from({ length: n }, () => { const u = (-60 + R() * 130) * k, w = (R() - .5) * 190 * k; return { x: c.x + u * UP.x + w * UP.z, z: c.z + u * UP.z - w * UP.x }; }); };
  const tex = puffTex();
  const steam = (spots, from, to, { count, size, rise, life, color = '#eef0ec', opacity = .8, lift = 1 }) => far.push({ from, to, x: spots[0].x, z: spots[0].z, steam: true, make: () => {
    const R = rng(spots.length * 31 + count), pos = [], data = [];
    for (const q of spots) { const y = (q.on ? crater(q.x, q.z, q.on, q.k, q.sunk) : world.land.meshY(q.x, q.z) ?? height(q.x, q.z)) + lift, k = .6 + R() * .7; for (let i = 0; i < count; i++) pos.push(q.x - spots[0].x, y, q.z - spots[0].z), data.push((i + R() * .6) / count, life * (.85 + R() * .3), size * k * (.8 + R() * .4), rise * k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('puff', new THREE.Float32BufferAttribute(data, 4));
    const mat = steamMat(tex, color, opacity); mat.uniforms.map.value = tex; const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 3;
    m.onBeforeRender = (renderer, scene, camera) => { const h = renderer.getRenderTarget()?.height ?? renderer.domElement.height; mat.uniforms.uScale.value = h * camera.projectionMatrix.elements[5] * .5; };
    vents.push(mat); return m;
  } });
  const scatter = (c, n, rx, rz, seed) => { const R = rng(seed); return Array.from({ length: n }, () => ({ x: c.x + (R() - .5) * 2 * rx, z: c.z + (R() - .5) * 2 * rz })); };
  scars[7] = mouthsOf(XYK, 1.4, 14, 7); scars[11] = mouthsOf(DAYOU, .8, 8, 11);
  scar(XYK, 1.4, 7, 12500, 16200, false);
  scar(DAYOU, .8, 11, 21000, 24400, false);
  const vent = (list, on, k, sunk) => list.map(q => ({ ...q, on, k, sunk }));
  steam(vent(scars[7].slice(0, 9), XYK, 1, false), 12500, 16200, { count: 24, size: 17, rise: 80, life: 10, opacity: .8, lift: 1 });
  steam(vent(scars[7], XYK, 1, false), 13100, 15600, { count: 12, size: 7, rise: 22, life: 5, opacity: .75, lift: 0 });
  steam(vent(scars[11], DAYOU, .8, false), 21000, 24400, { count: 18, size: 18, rise: 75, life: 12, opacity: .7, lift: 1 });
  MACAO.forEach((c, i) => steam(scatter(c, 3, 14, 14, 20 + i), 18700, 20100, { count: 16, size: 9, rise: 34, life: 9, opacity: .55 }));
  const onRoad = (s, d) => { const p = T.pos(s, d, {}); return { x: p.x, z: p.z }; };
  steam([onRoad(25230, -46), onRoad(25330, -52), onRoad(25410, -40), onRoad(25560, -58), onRoad(26040, -50)], 24600, 26200, { count: 15, size: 6, rise: 18, life: 8, opacity: .55, lift: .3 });
  steam([[13760, 9], [13800, 14], [13845, 7], [13885, 18], [13930, 10]].map(([s, e]) => onRoad(s, T.width(s) + e)), 13100, 14400, { count: 16, size: 6, rise: 17, life: 6, opacity: .7, lift: .5 });
  steam([onRoad(19700, -16), onRoad(20150, 26), onRoad(21330, -40)], 19600, 21500, { count: 14, size: 5, rise: 16, life: 7, opacity: .5, lift: .4 });

  for (let s = 15300, i = 0; s < 19300; s += 210, i++) steam([-28, 8, 34].map((d, k) => onRoad(s + k * 45, d * (i % 2 ? 1 : -1))), 14300, 20300, { count: 4, size: 30, rise: 5, life: 16, opacity: .2, color: '#dde2e4', lift: 1 });
  const landmark = (c, from, to, build) => far.push({ from, to, x: c.x, z: c.z, make: () => { const K = new Kit(); K.at(0, 0, 0, 0); build(K, (world.land.meshY(c.x, c.z) ?? height(c.x, c.z))); const g = new THREE.Group(); g.add(K.mesh(false)); return g; } });
  const hall = (K, x, y, z, w, d, floors, roof) => {
    const h = floors * 3.4; K.box(x - w / 2, x + w / 2, y - 20, y + h, z - d / 2, z + d / 2, '#d9c8a0');
    for (let f = 0; f < floors; f++) for (let u = -w / 2 + 1.5; u < w / 2 - 2; u += 3.6) { K.box(x + u, x + u + 1.8, y + f * 3.4 + 1, y + f * 3.4 + 2.6, z + d / 2, z + d / 2 + .1, '#3b4650'); K.box(x + w / 2, x + w / 2 + .1, y + f * 3.4 + 1, y + f * 3.4 + 2.6, z + u * d / w, z + u * d / w + 1.6, '#3b4650'); }
    for (const [dy, s, hh] of [[h, 1.16, 2.6], [h + 3.6, .7, 3.4]]) { const a = x - w / 2 * s, b = x + w / 2 * s, c0 = z - d / 2 * s - 1, c1 = z + d / 2 * s + 1, yy = y + dy, rx = w * s * .28; K.quad([a, yy, c1], [b, yy, c1], [b - rx, yy + hh, z], [a + rx, yy + hh, z], roof); K.quad([b, yy, c0], [a, yy, c0], [a + rx, yy + hh, z], [b - rx, yy + hh, z], roof); both(K, [a, yy, c0], [a, yy, c1], [a + rx, yy + hh, z], [a + rx, yy + hh, z], roof); both(K, [b, yy, c1], [b, yy, c0], [b - rx, yy + hh, z], [b - rx, yy + hh, z], roof); K.box(a + rx, b - rx, yy + hh - .2, yy + hh + .6, z - .4, z + .4, '#a8442c'); }
    K.box(x - w / 2 * .7, x + w / 2 * .7, y + h + 1, y + h + 3.8, z - d / 2 * .6, z + d / 2 * .6, '#b8452e');
  };
  landmark(CULTURE, 6200, 8600, (K, y) => { hall(K, 0, y, 0, 46, 22, 9, '#d98a22'); hall(K, -52, y - 3, 24, 34, 18, 7, '#2f7a55'); hall(K, 44, y - 2, -30, 30, 18, 8, '#2f7a55'); });
  landmark(ZHONGSHAN, 9800, 11600, (K, y) => { hall(K, 0, y, 0, 40, 24, 4, '#2f7a55'); K.cyl(30, 0, y - 10, y + 14, 12, 12, '#d9c8a0', 8); K.cyl(30, 0, y + 14, y + 19, 16, 7, '#2f7a55', 8); K.cyl(30, 0, y + 19, y + 24, 9, .4, '#2f7a55', 8); });

  const mistC = new THREE.Color('#d3d9dc'), tone = new THREE.Color();
  let mist = 0;
  world.layers.push({
    build,
    update(dt, st) {
      if (!st.scene) return;
      const k = st.s / 1000; wind.value = st.clock % 3600; blow.value = .35 + .9 * smooth(12.5, 14, k) * (1 - smooth(18.5, 20, k));
      let i = 0; while (i < FOG.length - 2 && k > FOG[i + 1][0]) i++; const a = FOG[i], b = FOG[i + 1], t = clamp((k - a[0]) / (b[0] - a[0]), 0, 1); st.scene.fog.near = a[1] * (b[1] / a[1]) ** t; st.scene.fog.far = a[2] * (b[2] / a[2]) ** t;
      mist = .85 * smooth(14.4, 16.2, k) * (1 - smooth(17.8, 20.8, k)); st.scene.onBeforeRender = () => { if (mist > 0) st.scene.fog.color.lerp(tone.copy(mistC).multiplyScalar(1 - .93 * THREE.MathUtils.smoothstep(dark_.value, .4, 1)), mist); };
      for (const f of far) {
        const on = st.s > f.from && st.s < f.to;
        if (on && !f.mesh) f.mesh = f.make();
        if (!f.mesh) continue;
        if (!on) { f.mesh.removeFromParent(); continue; }
        if (!f.mesh.parent) st.scene.add(f.mesh);
        f.mesh.position.set(f.x - st.o.x, -st.o.y, f.z - st.o.z);
      }
      const lit = 1 - .92 * THREE.MathUtils.smoothstep(dark_.value, .3, 1); for (const m of [bm, grassM, leafM, flowerM, plumeM]) m.emissiveIntensity = lit; scarMat.color.setScalar(.25 + .75 * lit); stoneM.emissiveIntensity = lit; skinM.emissiveIntensity = lit; sheen.value = lit; bankM.emissiveIntensity = lit;
      for (const m of vents) m.uniforms.uTime.value = st.clock % 3600, m.uniforms.uColor.value.setScalar(.94 - .8 * THREE.MathUtils.smoothstep(dark_.value, .3, 1));
    },
  });
}
