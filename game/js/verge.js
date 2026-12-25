import { leaf, clump as leafBall, leafShade } from './flora-tex.js';
import { hides } from './landmarks.js';
import * as THREE from 'three';
import { clamp, noise, rng, zone } from './track.js';

const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const oval = (x, X, Y, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, a, b, r, 0, 6.283); x.fill(); };
const hue = (R, l) => { const k = R(); return k < .12 ? `rgb(${l * 1.12 | 0},${l * .92 | 0},${l * .46 | 0})` : k < .4 ? `rgb(${l * .86 | 0},${l | 0},${l * .42 | 0})` : `rgb(${l * .68 | 0},${l | 0},${l * .5 | 0})`; };
const atlas = canvas(1024, 512, x => {
  const R = rng(21);
  leafBall(x, R, 256, 256, 185, 44, 24, 34, .2, .9, 1);
  x.lineCap = 'round';
  for (let i = 0; i < 260; i++) { const X = 768 + (R() - .5) * 200, dx = (R() - .5) * 320, h = 150 + R() * 330; x.strokeStyle = hue(R, 70 + R() * 100); x.lineWidth = 2.5 + R() * 4; x.beginPath(); x.moveTo(X, 512); x.quadraticCurveTo(X + dx * .25, 512 - h, clamp(X + dx, 516, 1020), 512 - h * (.45 + R() * .5)); x.stroke(); }
  for (let i = 0; i < 26; i++) { const X = 640 + R() * 256, Y = 40 + R() * 190; x.lineWidth = 1.1; for (let k = 0; k < 46; k++) { const u = k / 46, px = X + u * u * 30, py = Y + u * 46 + (R() - .5) * 6, l = 128 + (1 - u) * 56 + R() * 44; x.strokeStyle = `rgb(${l | 0},${l * .93 | 0},${l * .74 | 0})`; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - .25) * 17, py + 4 + R() * 12); x.stroke(); } }
});
const thicket = canvas(1024, 512, x => {
  const R = rng(33), top = X => 150 + 120 * noise(X / 1024 * 9 % 9, 2.5) + 50 * Math.sin(X / 1024 * 6.283 * 3);
  const wrap = f => { for (const o of [-1024, 0, 1024]) f(o); };
  x.fillStyle = '#2a3b1c'; x.beginPath(); x.moveTo(0, 512); for (let X = 0; X <= 1024; X += 16) x.lineTo(X, top(X % 1024) + 45); x.lineTo(1024, 512); x.fill();
  for (let i = 0; i < 520; i++) {
    const X = R() * 1024, T = top(X), Y = T + (i < 150 ? R() * 40 : R() * R() * (512 - T) + R() * 60), r = 16 + R() * 34, l = 36 + 70 * clamp((470 - Y) / 330, 0, 1) + R() * 38, k = R(), seed = R() * 1e6 | 0;
    wrap(o => { if (X + o + r * 1.3 < 0 || X + o - r * 1.3 > 1024) return; const Q = rng(seed), h = k < .24 ? 0 : k > .7 ? 2 : 1; oval(x, X + o, Y + r * .5, r * .7, r * .42, 0, 'rgba(24,38,14,.45)'); for (let n = 0; n < 90; n++) { const a = Q() * 6.283, q = Math.sqrt(Q()) * r * 1.15, up = -Math.sin(a) * q / r, len = 6.5 + Q() * 5.5; leaf(x, X + o + Math.cos(a) * q, Y + Math.sin(a) * q * .75, Q() * 6.283, len, len * .52, (l + up * 52 + Q() * 26 - 36) / 110 + (k < .08 ? .25 : 0), 1, Q() * 6 | 0, h); } });
  }
  for (let i = 0; i < 34; i++) { const X = R() * 1024, Y = 330 + R() * 90, seed = R() * 1e6 | 0; wrap(o => { const Q = rng(seed); x.strokeStyle = 'rgba(132,120,96,.55)'; x.lineWidth = 2 + Q() * 3; x.beginPath(); x.moveTo(X + o, 512); x.lineTo(X + o + (Q() - .5) * 40, Y); x.stroke(); }); }
  for (let i = 0; i < 1500; i++) { const X = R() * 1024, h = 20 + R() * 70, dx = (R() - .5) * 50, l = 66 + R() * 80; x.strokeStyle = hue(R, l); x.lineWidth = 2 + R() * 2; x.beginPath(); x.moveTo(X, 512); x.quadraticCurveTo(X + dx * .3, 512 - h, X + dx, 512 - h * .7); x.stroke(); }
});
thicket.wrapS = THREE.RepeatWrapping;

// Back faces keep the front normal, otherwise half the leaf cards light as black.
export const wind = { value: 0 };
export const lit = o => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true, ...o }); m.onBeforeCompile = s => { s.uniforms.wind = wind; leafShade(s);
  s.vertexShader = 'uniform float wind; varying vec2 kLeaf;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  kLeaf = vec2(.5, position.y);
  #ifdef USE_INSTANCING
  kLeaf.x = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .071);
  float ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .53, sway = .045 * smoothstep(0., 4., position.y), leaf = .014 * sin(wind * 5.3 + ph + position.x * 4.1 + position.z * 3.3);
  transformed.x += sin(wind * 1.5 + ph + position.y * .5) * sway + leaf; transformed.z += sin(wind * 2.1 + ph * 1.7) * sway * .7 + leaf;
  #endif`);
  s.fragmentShader = 'varying vec2 kLeaf;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(.8, .87, .82), vec3(1.16, 1.07, .86), kLeaf.x) * (.7 + .34 * smoothstep(0., 3., kLeaf.y));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n #if NUM_DIR_LIGHTS > 0\n vec3 sunL = directionalLights[0].direction; totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * vec3(.95, 1.12, .72) * (.02 + .15 * pow(max(dot(normalize(-vViewPosition), sunL), 0.), 3.));\n #endif').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <alphatest_fragment>', 'vec2 tx = dFdx(vMapUv * 512.), ty = dFdy(vMapUv * 512.); diffuseColor.a *= 1. + .22 * max(0., .5 * log2(max(dot(tx, tx), dot(ty, ty))));\n#include <alphatest_fragment>'); }; return m; };
export const leafMat = lit({ map: atlas, alphaTest: .4 }), wallMat = lit({ map: thicket, alphaTest: .45 });

const geometry = (v, n, u, c, ix) => { const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', v, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setIndex(ix); return g; };
// Crossed pairs of cards; each normal points away from the centre of its clump.
const clump = (blobs, n, size, seed) => {
  const R = rng(seed), v = [], u = [], nn = [], c = [], ix = [], q = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Vector3(), top = Math.max(...blobs.map(b => b[1] + b[3]));
  for (let i = 0; i < n / 2; i++) {
    const [bx, by, bz, br] = blobs[i % blobs.length]; q.set(R() - .5, (R() - .5) * .9, R() - .5).normalize(); const r = br * (.35 + R() * .65), px = bx + q.x * r, py = Math.max(size * .6, by + q.y * r), pz = bz + q.z * r; X.set(R() - .5, R() - .5, R() - .5).cross(q).normalize(); Y.crossVectors(q, X).normalize(); Z.crossVectors(X, Y);
    const z = size * (.55 + R() * .45), m = (.76 + .48 * clamp(py / top, 0, 1) + R() * .16) * (.84 + .34 * clamp(.5 + (py - by) / br * .55, 0, 1)), warm = R();
    for (const A of [X, Z]) { const k = v.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const vx = px + (A.x * a + Y.x * b) * z, vy = py + (A.y * a + Y.y * b) * z, vz = pz + (A.z * a + Y.z * b) * z; N.set(vx - bx, (vy - by) * .8 + br * 1.6, vz - bz).normalize(); v.push(vx, vy, vz); u.push((a + 1) / 4, (b + 1) / 2); nn.push(N.x, N.y, N.z); c.push(m * (.9 + .24 * warm), m, m * (1.14 - .3 * warm)); }
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  }
  return geometry(v, nn, u, c, ix);
};
const blades = (() => {
  const R = rng(8), v = [], u = [], n = [], c = [], ix = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + R(), dx = Math.cos(a) * .8, dz = Math.sin(a) * .8, ox = (R() - .5) * .7, oz = (R() - .5) * .7, h = .8 + R() * .5, k = v.length / 3;
    for (const [e, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { v.push(ox + dx * e, y * h, oz + dz * e); u.push(.5 + (e + 1) / 4, y); n.push(0, 1, 0); const m = .6 + .6 * y; c.push(m, m, m); }
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return geometry(v, n, u, c, ix);
})();
const SPECIES = [
  clump([[0, 1.1, 0, 1.4], [1.3, .8, .4, 1], [-1.2, .9, -.5, 1.1], [.2, 2, -.2, .8]], 42, .72, 11),
  clump([[0, 4.6, 0, 1.7], [1.7, 3.3, .5, 1.3], [-1.8, 3.1, -.6, 1.4], [.2, 1.4, .8, 1.5], [-.5, 6.3, .2, 1.1], [1, 1.2, -1, 1.3], [1.4, 5.2, -.9, .9], [-1.3, 4.9, 1, .9]], 76, 1, 12),
  clump([[0, 10.5, 0, 1.6], [.7, 8.6, .4, 1.7], [-.9, 7.4, -.3, 1.8], [.2, 5.2, .5, 1.9], [-.3, 2.6, -.4, 2], [.5, 11.8, -.3, 1]], 92, 1.15, 13),
  blades,
];
export const PLANTS = SPECIES;
export const COLS = ['#ffffff', '#cfdcb4', '#a9bd94', '#e6d9a8', '#93a878', '#dbe8c4', '#c4ae86', '#b9c7a4'].map(h => new THREE.Color(h));

export const greenness = s => { const z = zone(s); return clamp(z.t * 1.25 - Math.max(0, z.b - .35) * 1.7 - Math.max(0, z.f - .3) * 2 + .1, 0, 1); };
// Sight lines to landmarks on the left.
export const sight = (s, side) => side < 0 ? s > 163800 && s < 167600 || s > 334800 && s < 338800 : s > 125000 && s < 129900;

// Stretches matched to Street View: cut slopes on the right, tree lines on the right, open paddies on the left.
export const CUTS = [[18300, 19900, true], [132600, 133900, false]], BELTS = [[163800, 176000], [232000, 248000]], PADDY = [[165000, 178000], [232000, 248000]];
export const within = (list, s) => list.find(q => s > q[0] && s < q[1]);

export function verge({ T, s0, len, o, inst, group, wet, elev, near, walls, cut }) {
  const R = rng(s0 * 31 + 7), P = {}, lists = [[], [], [], []], v = [], n = [], u = [], c = [], ix = [];
  if (wet || elev || T.at(T.up, s0) > 3 || T.at(T.up, s0 + len) > 3) return;
  const ramped = s => near.some(q => s > q[0] - 290 && s < q[0] + 510);
  for (const side of [1, -1]) {
    const on = s => { if (side > 0 && within(CUTS, s) || side < 0 && within(PADDY, s)) return false; if (side > 0 && within(BELTS, s)) return true; const g = greenness(s); return g > .15 && noise(s / 130, side * 5.3) < g * 1.25 - .08 && !(side < 0 && sight(s, side)) && !(s < 1400); };
    const start = s => { const w = T.width(s); if (side < 0) return w + (cut(side) ? 11.5 : 7.2); const k = T.deckR(s); return Math.max(ramped(s) ? w + 27 : w + (cut(side) ? 8 : 4.6), k && k[2] < T.roadY(s) + 11 && k[0] < w + 16 ? k[1] + 2 : 0); };
    const cap = s => (side < 0 ? T.deckL(s) && s < T.e0 : T.deckR(s)) ? .65 : 1;
    const high = (s, e) => Math.max(0, T.ground(s, side * (start(s) + e)) - T.roadY(s));
    for (const [off, h0, h1, sink, tone, row] of [[2, 1.8, 4.2, .4, 1.05, 0], [9.5, 6, 8.5, 1, .8, 1]]) {
      let m = 0;
      for (let s = s0; s <= s0 + len + .1; s += 8) {
        const d0 = start(s), d = side * (d0 + off + 2.4 * noise(s / 23, row * 7 + side)), show = on(s) && !(row && sight(s, side)) && !T.blocked(s, d) && !T.onLoop(s, d, 14);
        if (!show) { m = 0; continue; }
        const y = T.ground(s, d) - sink, h = (h0 + h1 * noise(s / 37, side * 3 + row) ** 1.5 + 2.5 * noise(s / 9, row)) * cap(s); T.pos(s, d, P); if (hides(T, P.x, P.z, y + h)) { m = 0; continue; }
        const k = v.length / 3, shade = tone * (.82 + .36 * noise(s / 51, side * 11 + row));
        for (const [e, lift] of [[0, 0], [1, h]]) { T.pos(s, d + side * e * 1.2, P); v.push(P.x - o.x, y + lift - o.y, P.z - o.z); n.push(-side * Math.cos(P.h) * .12, .99, -side * Math.sin(P.h) * .12); u.push(s / (row ? 27 : 17) + row * .37 + (side < 0 ? .5 : 0), e); c.push(shade, shade * (e ? 1.04 : .96), shade * .92); }
        if (m) ix.push(k - 2, k - 1, k, k - 1, k + 1, k);
        m++;
      }
    }
    for (let s = s0 + R() * 3; s < s0 + len; s += 3.1 + R() * 1.6) {
      if (!on(s)) continue;
      const tall = walls(s, side), e = R() * R() * 7, k = R(), type = sight(s, side) ? 0 : tall ? (k < .55 ? 2 : 1) : k < .48 ? 0 : k < .82 ? 1 : 2, q = (.75 + R() * .6) * cap(s), climb = high(s, e) > 2.5;
      lists[type].push([s, side * (start(s) + (tall ? 1.4 : type === 2 ? 4.5 : type === 1 ? 2.2 : .4) + e), T.ground(s, side * (start(s) + e)) - (climb ? .8 : .35), q, q * (.8 + R() * .5), q, R() * 6, COLS[R() * COLS.length | 0]]);
      if (R() < .55) { const x = 1 + R() * 9, p = .7 + R() * .8, at = side * (start(s) + x); lists[sight(s, side) || R() < .6 ? 0 : 1].push([s + R() * 3, at, T.ground(s, at) - .5, p * .8, p * .75 * cap(s), p * .8, R() * 6, COLS[R() * COLS.length | 0]]); }
    }
  }
  for (const side of [1, -1]) for (let s = s0 + R(); s < s0 + len; s += 1.7 + R() * 1.7) {
    if (s < 420 || side > 0 && ramped(s) || zone(s).b > .85 && R() < .7) continue;
    const d = side * (T.width(s) + (side > 0 ? 3.75 : 6.25) + R() * R() * 3.2), q = .45 + R() * .75, tall = noise(s / 31, side * 13) > .68 && greenness(s) > .3;
    lists[3].push([s, d, T.ground(s, d) - .12, q * (tall ? 1.7 : 1), q * (tall ? 2.6 : .8), q * (tall ? 1.7 : 1), R() * 6, COLS[R() * COLS.length | 0]]);
  }
  lists.forEach((l, k) => inst(SPECIES[k], leafMat, l, false));
  if (ix.length) { const m = new THREE.Mesh(geometry(v, n, u, c, ix), wallMat); m.receiveShadow = true; group.add(m); }
}
