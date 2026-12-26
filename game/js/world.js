import { clump } from './flora-tex.js';
import * as THREE from 'three';
import { LANE, clamp, lerp, noise, rng, smooth, zone } from './track.js';
import { box, cyl, merge, paint } from './cars.js';
import { Terrain, landMaterial, height, night, CELL } from './relief.js';
import { Landmarks, hides, lid } from './landmarks.js';
import { verge, greenness, leafMat, sight, lit, wind, PLANTS, CUTS, BELTS, PADDY, within } from './verge.js';
import { facadeMaterial } from './facades.js';
import { forkGap, joinGap } from './wuyang.js';
import { ROWS, lamplight } from './daylight.js';
const carriageway = (strip, W, Y, span, ruv, s0) => strip(6.25, s => [...span(-1.2, W(s), Y(s)), [W(s), Y(s)], [W(s) + 3, Y(s)]], M.road, (s, d, y, j) => j > 12 ? [64 + (d - W(s)) / LANE, (s - s0) / 4] : ruv(s, d));

export const CH = 400;
const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const fit = (x, s, X, Y, max, size, wt = 700) => { x.font = `${wt} ${size}px ${FONT}`; const w = x.measureText(s).width; if (w > max) x.font = `${wt} ${size * max / w}px ${FONT}`; x.fillText(s, X, Y); };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const speckle = (x, w, h, n, lo, hi, a) => { for (let i = 0; i < n; i++) { const v = lo + Math.random() * (hi - lo) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } };
// Cross-fades a photo texture with a half-shifted copy near its edges so it tiles; 'ground' also becomes light grey because the game tints it.
const bake = (img, grey) => {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
  const im = x.getImageData(0, 0, n, n), p = im.data, B = 110, w = i => 1 - smooth(0, B, Math.min(i, n - 1 - i));
  for (const [a, b] of [[4, 4 * n], [4 * n, 4]]) { const src = p.slice(); for (let i = 0; i < n; i++) { const k = w(i); if (!k) continue; const o = (i + n / 2) % n; for (let j = 0; j < n; j++) for (let q = 0; q < 3; q++) p[i * a + j * b + q] = src[i * a + j * b + q] * (1 - k) + src[o * a + j * b + q] * k; } }
  if (grey) { let m = 0; for (let i = 0; i < p.length; i += 4) m += p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; m /= n * n; for (let i = 0; i < p.length; i += 4) { const l = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; for (let q = 0; q < 3; q++) p[i + q] = 208 + (l * .75 + p[i + q] * .25 - m) * .95; } }
  x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
};
const PROC = {
  asphalt: () => canvas(512, 512, (x, w, h) => { x.fillStyle = '#62656a'; x.fillRect(0, 0, w, h); speckle(x, w, h, 26000, 50, 150, .35); for (const a of [128, 384]) { const g = x.createLinearGradient(a - 70, 0, a + 70, 0); g.addColorStop(0, 'rgba(20,20,22,0)'); g.addColorStop(.5, 'rgba(20,20,22,.22)'); g.addColorStop(1, 'rgba(20,20,22,0)'); x.fillStyle = g; x.fillRect(a - 70, 0, 140, h); } }),
  concrete: () => canvas(256, 256, (x, w, h) => { x.fillStyle = '#b4b2aa'; x.fillRect(0, 0, w, h); speckle(x, w, h, 7000, 120, 210, .3); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(60,58,50,${Math.random() * .12})`; x.fillRect(Math.random() * w, 0, 3 + Math.random() * 12, h * Math.random()); } x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(0, 0, w, 2); }),
  ground: () => canvas(512, 512, (x, w, h) => { x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, w, h); speckle(x, w, h, 22000, 130, 255, .3); }),
  ...Object.fromEntries([['#e8b21e', '#1b1b1b', '保持安全距離', '時速三百也一樣'], ['#1c4f9c', '#ffffff', '累了就休息', '下一個服務區見'], ['#c8372d', '#fff3d6', '一路向南', '三重到高雄 348 公里'], ['#f3efe2', '#00693e', '港都快到了', '記得減速']].map(([bg, ink, a, b], i) => ['billboard_' + (i + 1), () => canvas(1024, 512, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillRect(0, h - 34, w, 34); fit(x, a, w / 2, h * .4, w - 120, 170, 900); fit(x, b, w / 2, h * .74, w - 160, 68); })])),
};
export const loaded = [];
const tex = {}, loader = new THREE.TextureLoader();
for (const k of Object.keys(PROC)) {
  tex[k] = PROC[k]();
  if (!k.startsWith('billboard') && !(k === 'ground' && /[?&]route=(east|nine|suhua|central|south|ali|wuling|guo5|guo3|guo3n|guo3c|guo6|guo10|yangjin|neicoast|nanhui|penghu|mazu|lanyu|kinmen|kenting|sunmoon)\b/.test(location.search))) loader.load(`textures/${k}.webp`, t => { loaded.push(k); if (k === 'asphalt' || k === 'ground') t = bake(t.image, k === 'ground'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; for (const m of Object.values(M)) for (const s of ['map', 'emissiveMap']) if (m[s] === tex[k]) { m[s] = t; m.needsUpdate = true; } }, undefined, () => {});
}
const std = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o }), D = THREE.DoubleSide;
const leafy = canvas(512, 256, (x, w, h) => { x.fillStyle = '#2c4520'; x.fillRect(0, 0, w, h); const R = rng(9); for (let i = 0; i < 2600; i++) { const l = 48 + R() * 92; x.save(); x.translate(R() * w, R() * h); x.rotate(R() * 6.283); x.fillStyle = `rgb(${l * .72 | 0},${l | 0},${l * .4 | 0})`; x.beginPath(); x.ellipse(0, 0, 3 + R() * 3, 6 + R() * 5, 0, 0, 6.283); x.fill(); x.restore(); } });
const panels = (base, post, rib) => canvas(256, 256, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); speckle(x, w, h, 3000, 100, 220, .18); x.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < w; i += rib) x.fillRect(i, 0, rib * .4, h); x.fillStyle = 'rgba(0,0,0,.3)'; for (const y of [0, 84, 170, 250]) x.fillRect(0, y, w, 4); x.fillStyle = post; x.fillRect(0, 0, 16, h); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(16, 0, 4, h); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(70,64,52,${Math.random() * .12})`; x.fillRect(Math.random() * w, h * (.55 + Math.random() * .45), 3 + Math.random() * 9, h); } });
export const M = {
  road: std({ map: tex.asphalt }), conc: std({ map: tex.concrete, side: D }), ground: std({ map: tex.ground, vertexColors: true, roughness: 1 }),
  white: std({ color: '#f1f1ea', roughness: .6 }), yellow: std({ color: '#f0b41c', roughness: .6 }), steel: std({ color: '#a9b0b3', metalness: .6, roughness: .45, side: D }), wall: std({ color: '#7d978b', side: D }),
  road2: std({ map: tex.asphalt, color: '#a3a5a9' }), glare: std({ color: '#1f7a4a', roughness: .55, side: D }), crop: std({ map: tex.ground, roughness: 1 }), pond: std({ roughness: .06, metalness: .55 }),
  prop: std({ vertexColors: true, side: D }), lamp: std({ color: '#fff3d8', emissive: '#ffdca0', emissiveIntensity: 0 }),
  build: facadeMaterial(), roof: std({ roughness: .5, metalness: .3 }), beacon: new THREE.MeshBasicMaterial({ color: '#ff3a24' }),
};
for (let i = 1; i < 5; i++) M['bill' + i] = std({ map: tex['billboard_' + i], emissive: '#fff', emissiveMap: tex['billboard_' + i], emissiveIntensity: .1, roughness: .6 });
for (const m of [M.white, M.yellow]) { m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4; }
const cellUv = s => {
  s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
  #ifdef USE_INSTANCING
  vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec2 cells = vec2(max(1., floor((abs(normal.x) > .5 ? sc.z : sc.x) / 3.6)), max(1., floor(sc.y / 3.3))) / 8.;
  vec2 off = floor(fract(sc.xy * 7.31) * 8.) / 8.;
  vec2 q = normal.y > .5 ? vec2(.01) : uv * cells + off;
  vMapUv = q;
  #ifdef USE_EMISSIVEMAP
  vEmissiveMapUv = q;
  #endif
  #endif`);
};
// Foliage: cards with a leaf-cluster cut-out, normals pointing out of the crown so the light wraps around it.
const leafTex = canvas(512, 512, (x, w, h) => { x.clearRect(0, 0, w, h); clump(x, rng(5), 256, 256, 185, 44, 24, 34, .25, .9, 1); });
M.leaf = lit({ map: leafTex, alphaTest: .42 });
const crown = (blobs, n, size, seed, tint = 1) => {
  const R = rng(seed), v = [], u = [], nn = [], c = [], ix = [], q = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Vector3(), top = Math.max(...blobs.map(b => b[1] + b[3])), low = Math.min(...blobs.map(b => b[1] - b[3]));
  for (let i = 0; i < n / 2; i++) { const [bx, by, bz, br] = blobs[i % blobs.length]; q.set(R() - .5, (R() - .5) * .9, R() - .5).normalize(); const r = br * (.45 + R() * .5), px = bx + q.x * r, py = by + q.y * r, pz = bz + q.z * r; X.set(R() - .5, R() - .5, R() - .5).cross(q).normalize(); Y.crossVectors(q, X).addScaledVector(q, R() - .5).normalize(); Z.crossVectors(X, Y).normalize(); const z = size * (.75 + R() * .5), m = tint * (.55 + .55 * (py - low) / (top - low) + R() * .12) * (.84 + .36 * Math.max(0, Math.min(1, .5 + (py - by) / br * .55))), warm = R();
    for (const A of [X, Z]) { const k = v.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const vx = px + (A.x * a + Y.x * b) * z, vy = py + (A.y * a + Y.y * b) * z, vz = pz + (A.z * a + Y.z * b) * z; N.set(vx - bx, (vy - by) * .8 + br * 1.1, vz - bz).normalize(); v.push(vx, vy, vz); u.push((a + 1) / 2, (b + 1) / 2); nn.push(N.x, N.y, N.z); c.push(m * (.9 + .24 * warm), m, m * (1.12 - .3 * warm)); }
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', v, 3], ['uv', u, 2], ['normal', nn, 3], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setIndex(ix); return g;
};
const TREES = [ // [crown, trunk]
  [crown([[0, 5.2, 0, 1.8], [2.8, 4.6, .9, 1.4], [-2.7, 5, -.8, 1.5], [.7, 5.6, 2.6, 1.2], [-.8, 5.4, -2.7, 1.1], [4.3, 4, -.7, .9], [-4.2, 4.1, 1, 1], [.4, 6.9, -.4, 1.2], [2.1, 6.2, -1.6, .9], [-1.9, 6.4, 1.3, .9]], 76, .98, 1), merge([cyl(.2, .34, 2.6, 0, 1.3, 0, '#5b4c3c', 6), ...[[1.2, 0, -.75], [-1.2, -.2, .75], [.1, 1.2, -.1]].map(([x, z, r]) => cyl(.07, .15, 3.2, x * .7, 3.6, z * .7, '#5b4c3c', 5, z * .5, r))])],
  [crown([[0, 7.4, 0, 1.7], [.5, 9.2, .2, 1.9], [-.5, 10.8, 0, 1.8], [.2, 12.3, -.2, 1.5], [0, 13.6, 0, 1], [-.7, 8.4, .5, 1.5]], 66, .9, 2, 1.05), merge([cyl(.09, .2, 13, 0, 6.5, 0, '#a59a86', 6), cyl(.03, .06, 2.4, .5, 7.4, .1, '#a59a86', 5, 0, -.6)])],
  [crown([[0, 3.8, 0, 2.2], [1.2, 3, -.9, 1.5], [-1.1, 3.2, .7, 1.4]], 52, .95, 3, .88), cyl(.11, .19, 3, 0, 1.5, 0, '#4d4134', 6)]];
const bare = (() => { const R = rng(41), parts = [], up = new THREE.Vector3(0, 1, 0), limb = (p, dir, len, r, depth) => { const end = p.clone().addScaledVector(dir, len), mid = p.clone().lerp(end, .5); parts.push(paint(new THREE.CylinderGeometry(r * .62, r, len, depth > 2 ? 6 : 4, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir)).translate(mid.x, mid.y, mid.z), depth > 1 ? '#5d5247' : '#7a6d5e')); if (depth) for (let i = 0; i < 3; i++) { const a = i * 2.1 + R() * 1.5; limb(i ? p.clone().lerp(end, .55 + R() * .45) : end, new THREE.Vector3(Math.cos(a) * (.55 + R() * .6), .35 + R() * .7, Math.sin(a) * (.55 + R() * .6)).add(dir).normalize(), len * (.62 + R() * .16), r * .56, depth - 1); } }; limb(new THREE.Vector3(), up.clone(), 2.3, .24, 4); return merge(parts); })();
const hedge = crown([[-.8, .75, 0, .6], [0, .85, .1, .7], [.8, .7, -.1, .6], [0, .4, 0, .7]], 22, .48, 4, 1.05);
const palm = merge([cyl(.12, .2, 8, 0, 4, 0, '#a39c88', 6), cyl(.17, .15, 1, 0, 8.3, 0, '#7fa04a', 6), ...Array.from({ length: 9 }, (_, i) => { const g = new THREE.PlaneGeometry(.75, 2.7, 1, 4), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const u = (p.getY(j) + 1.35) / 2.7; p.setXYZ(j, p.getX(j) * (1 - u * .8), 8.8 + u * 1.1 - u * u * 2.3, u * 2.5); } g.computeVertexNormals(); return paint(g.rotateY(i / 9 * 6.283), i % 2 ? '#5d8a3a' : '#47752f'); })]);
const flare = (() => { const p = [[-1.25, 0], [1.25, 0], [1.4, 1.2], [1.9, 2.6], [2.9, 3.8], [2.9, 4.2], [-2.9, 4.2], [-2.9, 3.8], [-1.9, 2.6], [-1.4, 1.2]]; const g = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(q => new THREE.Vector2(...q))), { depth: 2.1, bevelEnabled: false }).translate(0, 0, -1.05); return g; })();
const pylon = (() => { const m = [], bar = (a, b, t = .16) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); m.push(paint(new THREE.CylinderGeometry(t, t, d.length(), 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), '#b9beb9')); }, w = y => 4.2 * (1 - y / 48) + .5; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bar([x * w(0), 0, z * w(0)], [x * w(44), 44, z * w(44)], .2); for (let y = 0; y < 40; y += 8) for (const k of [-1, 1]) { bar([-w(y), y, k * w(y)], [w(y + 8), y + 8, k * w(y + 8)], .1); bar([w(y), y, k * w(y)], [-w(y + 8), y + 8, k * w(y + 8)], .1); bar([k * w(y), y, -w(y)], [k * w(y + 8), y + 8, w(y + 8)], .1); } for (const y of [28, 35, 42]) { bar([-7, y, 0], [7, y, 0], .16); bar([-7, y, 0], [0, y + 2.6, 0], .1); bar([7, y, 0], [0, y + 2.6, 0], .1); } return merge(m); })();
const lampTwin = merge([cyl(.08, .15, 11, 0, 5.5, 0, '#b4babc', 8), ...[-1, 1].flatMap(k => [box(1.5, .08, .08, k * .7, 11.15, 0, '#b4babc', 0, 0, k * .2), box(1.4, .07, .07, k * 2.05, 11.36, 0, '#b4babc', 0, 0, k * .04)])]), twinHead = merge([-1, 1].map(k => box(.75, .12, .28, k * 2.9, 11.36, 0, '#fff')));
const reflector = new THREE.BoxGeometry(.085, .085, .035).translate(0, .08, 0), bracket = new THREE.BoxGeometry(.025, .045, .05).translate(0, .018, 0);
const wallTex = (top, low) => canvas(256, 256, (x, w, h) => { x.fillStyle = top; x.fillRect(0, 0, w, h); x.fillStyle = low; x.fillRect(0, h * .62, w, h * .38); for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, i * 16 + 13, w, 3); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(0, i * 16, w, 2); } x.fillStyle = '#e8ece6'; x.fillRect(0, 0, 9, h); });
Object.assign(M, { wallGreen: std({ map: wallTex('#8fbf94', '#2c6b4a'), side: D }), wallWhite: std({ map: wallTex('#dfe3e1', '#cfd5d3'), side: D }), orange: std({ color: '#d9822b', roughness: .7 }), amber: std({ color: '#ff9a1f', emissive: '#ff8a10', emissiveIntensity: .35 }), soffit: std({ map: tex.concrete, side: D, color: '#a3abb5' }), grid: std({ map: canvas(256, 256, (x, w) => { x.fillStyle = '#5f7a41'; x.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${50 + Math.random() * 70 | 0},${90 + Math.random() * 60 | 0},50,.5)`; x.fillRect(Math.random() * w, Math.random() * w, 5, 5); } x.fillStyle = '#aeaca3'; x.fillRect(0, 0, w, 34); x.fillRect(0, 0, 34, w); }), side: D }) });
Object.assign(M, { land: landMaterial(), hedge: std({ map: leafy, roughness: 1 }), wallGrey: std({ map: panels('#c6c8c5', '#8f9392', 256), side: D }), corr: std({ map: panels('#e8e8e8', '#cfcfcf', 14), roughness: .55, metalness: .25 }), patch: std({ map: tex.asphalt, color: '#8c8f94', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), seam: std({ color: '#3a3b3f', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }) });
const turf = (base, blade, rows) => canvas(512, 512, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); const R = rng(17); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < .5 ? '196,190,108' : '62,92,34'},${.05 + R() * .12})`; x.beginPath(); x.ellipse(R() * w, R() * h, 6 + R() * 26, 4 + R() * 14, R() * 3, 0, 7); x.fill(); } for (let i = 0; i < 9000; i++) { x.fillStyle = blade[i % blade.length]; x.fillRect(rows ? (i % 32) * 16 + R() * 7 : R() * w, R() * h, 2, 3 + R() * 6); } if (rows) { x.fillStyle = '#9a9674'; x.fillRect(0, 0, w, 9); x.fillRect(0, 0, 9, h); } });
Object.assign(M, { turf: std({ map: turf('#728638', ['#93a646', '#576c28', '#aaa262', '#69842f']), side: D, roughness: 1 }), paddy: std({ map: turf('#7fa832', ['#a8cc3c', '#5f8a26', '#c3d85a'], true), roughness: 1 }) });
M.corr.onBeforeCompile = cellUv; M.corr.customProgramCacheKey = () => 'corr'; M.road.vertexColors = true; M.wallGrey.color.set('#c6cac2'); M.road.color.set('#d6d0c3'); M.road2.color.set('#d6d0c3'); M.patch.color.set('#b3afa6'); M.conc.color.set('#aeb6bf');
const slat = new THREE.BoxGeometry(.2, .7, .035).rotateY(.5).translate(0, .37, 0);
const lampPole = merge([cyl(.07, .13, 10, 0, 5, 0, '#a9b0b3', 6), box(2.6, .09, .09, -1.25, 10, 0, '#a9b0b3')]);
const lampHead = new THREE.BoxGeometry(.9, .13, .32).translate(-2.4, 9.94, 0);
const sign = new THREE.BoxGeometry(.3, 4.5, 9), unit = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), post = new THREE.BoxGeometry(.12, .85, .12).translate(0, .42, 0);
const roofGeo = new THREE.CylinderGeometry(.5, .5, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 6).translate(0, .25, 0);
const col = h => new THREE.Color(h), PAL = { field: ['#7fa344', '#93b04c', '#6b9440', '#b8b061', '#8a7a52'].map(col), forest: col('#3f6331'), city: col('#8b8b7e'), grass: col('#6d8a48'), sand: col('#a39c86'), water: col('#4f7480') };
const held = new Map(), keep = t => { t.onUpdate = () => { held.delete(t); held.set(t, t.image.width * t.image.height * 16 / 3); let sum = 0; for (const b of held.values()) sum += b; for (const [o, b] of held) { if (sum <= 2e7 || o === t) break; held.delete(o); sum -= b; o.dispose(); } }; return t; };
const panel = (w, h, green, draw) => { const t = keep(canvas(512, Math.round(512 * h / w), (x, W, H) => { x.fillStyle = green; x.fillRect(0, 0, W, H); x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.roundRect(9, 9, W - 18, H - 18, 20); x.stroke(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, W, H); })); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .22, roughness: .5 })); m.userData.own = true; return m; };

const roadText = t => { const c = canvas(256, 256 * t.length, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#bcbbb2'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 236px ${FONT}`; [...t].forEach((q, i) => x.fillText(q, w / 2, (t.length - i - .5) * 256)); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900 * t.length; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .5})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 5); } }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.3 * t.length).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: c, alphaTest: .4, alphaToCoverage: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); m.userData.own = true; return m; };
const vms = t => { const c = canvas(512, 256, (x, w, h) => { x.fillStyle = '#0b0c0b'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffb02e'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 104px ${FONT}`; x.fillText(t.slice(0, 4), w / 2, 72); x.fillStyle = '#7dff5a'; x.fillText(t.slice(4), w / 2, 188); x.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 512; i += 5) x.fillRect(i, 0, 1.5, h); for (let i = 0; i < 256; i += 5) x.fillRect(0, i, w, 1.5); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.9), new THREE.MeshBasicMaterial({ map: c })); m.userData.own = true; return m; };
export const tools = { canvas, fit, panel, unit, TREES, hedge, palm, lampPole, lampHead };
const marks = { TREES, palm, leaf: M.leaf, prop: M.prop };
{ const x = document.createElement('canvas').getContext('2d'); for (const w of [700, 900]) { x.font = `${w} 64px ${FONT}`; x.measureText('國道南下北上交流道服務區公里出口終點系統收費'); } }
const tint = ['#ffffff', '#d5e4bc', '#bfd0a4', '#ece2b4', '#a9c0a0', '#f2f6e2'].map(h => new THREE.Color(h));
const WHITE = new THREE.Color(1, 1, 1), SPLIT = new Map(['steel', 'seam', 'white', 'conc'].map(k => [M[k], M[k + 'Inst'] = M[k].clone()]));
const tank = merge([cyl(.5, .5, .75, 0, .62, 0, '#c9ced1', 10), cyl(.12, .5, .18, 0, 1.08, 0, '#aab1b5', 10), box(.8, .26, .8, 0, .13, 0, '#6d6e6c')]);
const house = new THREE.CylinderGeometry(.5, .5, 1, 9, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), film = std({ color: '#d4dbd6', roughness: .35, side: D });
// Strips that share a material become one mesh per chunk.
const weld = function* (g) {
  const sets = new Map();
  for (const m of [...g.children]) if (m.isMesh && !m.isInstancedMesh && !m.userData.own && !m.userData.shared && !m.position.lengthSq() && !m.rotation.x && !m.rotation.y) { const k = m.material.id + Object.keys(m.geometry.attributes).sort().join() + m.receiveShadow; (sets.get(k) ?? sets.set(k, []).get(k)).push(m); }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const out = new THREE.BufferGeometry(), first = list[0].geometry, verts = list.reduce((n, m) => n + m.geometry.attributes.position.count, 0), ix = new (verts > 65535 ? Uint32Array : Uint16Array)(list.reduce((n, m) => n + m.geometry.index.count, 0)); let base = 0, end = 0;
    for (const name in first.attributes) { const a = new Float32Array(list.reduce((n, m) => n + m.geometry.attributes[name].array.length, 0)); let at = 0; for (const m of list) { a.set(m.geometry.attributes[name].array, at); at += m.geometry.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, first.attributes[name].itemSize)); }
    for (const { geometry } of list) { const q = geometry.index.array; for (let i = 0; i < q.length; i++) ix[end++] = q[i] + base; base += geometry.attributes.position.count; geometry.dispose(); }
    out.setIndex(new THREE.BufferAttribute(ix, 1)); const m = new THREE.Mesh(out, list[0].material); m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder; g.remove(...list); g.add(m); yield;
  }
};
export class World {
  constructor(scene, track) { this.scene = scene; this.T = track; this.chunks = new Map(); this.job = null; this.reach = 8; this.lodFar = 1300; this.budget = 4; }
  update(s, o, sync) {
    this.extra?.update(s, o, sync); wind.value = performance.now() / 1000;
    this.land ??= new Terrain(this.scene, this.T, M.land); this.land.update(s, o); (this.marks ??= new Landmarks(this.scene, this.T, marks)).update(s, o, sync, night.value);
    const a = Math.floor(s / CH) - (this.T.areas.some(q => s > q.s0 && s < q.s1) ? 2 : 1), b = a + this.reach, max = Math.floor(this.T.length / CH) - 1;
    for (const [i, c] of this.chunks) if (i < a || i > b) { this.drop(c); this.chunks.delete(i); }
    if (sync || this.job && (this.job.i < a || this.job.i > b || this.chunks.has(this.job.i))) this.job = null;
    for (let i = Math.max(0, a); i <= Math.min(b, max); i++) if (!this.chunks.has(i)) { if (sync || i * CH - s < 1600) { if (this.job?.i === i) this.job = null; this.chunks.set(i, this.build(i)); if (!sync) break; continue; } if (this.job?.i !== i) this.job = { i, gen: this.parts(i) }; const t = performance.now(); let r; do r = this.job.gen.next(); while (!r.done && performance.now() - t < this.budget); if (r.done) { this.chunks.set(i, r.value); this.job = null; } break; }
    this.rest ??= new Map(); for (const q of this.T.areas) { const near = s > q.s0 - 3000 && s < q.s1 + 900; if (near && !this.rest.has(q)) { const c = this.makeRest(q); this.scene.add(c.g); this.rest.set(q, c); } else if (!near && this.rest.has(q)) { this.drop(this.rest.get(q)); this.rest.delete(q); } }
    for (const c of [...this.chunks.values(), ...this.rest.values()]) c.g.position.set(c.o.x - o.x, c.o.y - o.y, c.o.z - o.z);
    for (const [i, c] of this.chunks) for (const m of c.lod) m.visible = i * CH - s < this.lodFar && i * CH - s > -900;
  }
  *warm(s, o) {
    if (this.extra?.warm) yield* this.extra.warm(s);
    this.land ??= new Terrain(this.scene, this.T, M.land); yield; this.land.last = s;
    for (let n = -1; n !== this.land.made.size;) { n = this.land.made.size; this.land.update(s, o); yield; }
    this.marks ??= new Landmarks(this.scene, this.T, marks);
    do { this.marks.update(s, o, false, night.value); yield; } while (this.marks.marks.some(m => m.job));
    this.rest ??= new Map(); for (const q of this.T.areas) if (s > q.s0 - 3000 && s < q.s1 + 900 && !this.rest.has(q)) { const c = this.makeRest(q); this.scene.add(c.g); this.rest.set(q, c); yield; }
    const a = Math.floor(s / CH) - (this.T.areas.some(q => s > q.s0 && s < q.s1) ? 2 : 1), b = Math.min(a + this.reach, Math.floor(this.T.length / CH) - 1);
    for (let i = Math.max(0, a); i <= b; i++) if (!this.chunks.has(i)) { this.chunks.set(i, yield* this.parts(i)); yield; }
  }
  reset() { this.extra?.reset(); this.job = null; for (const c of this.chunks.values()) this.drop(c); this.chunks.clear(); for (const c of this.rest?.values() ?? []) this.drop(c); this.rest?.clear(); }
  drop(c) { this.scene.remove(c.g); c.g.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh && !m.userData.shared) m.geometry.dispose(); if (m.userData.own) { m.material.map.dispose(); m.material.dispose(); } }); }
  build(i) { const g = this.parts(i); let r; do r = g.next(); while (!r.done); return r.value; }
  *parts(i) {
    const T = this.T, s0 = i * CH, g = new THREE.Group(), o = T.pos(s0, 0), R = rng(i * 7919 + 13), z = zone(s0 + CH / 2), P = {}, up = T.at(T.up, s0 + CH / 2), elev = up > 5, wet = T.at(T.water, s0 + CH / 2) > .5;
    const wear = (s, d) => { const l = Math.abs(((d / LANE) % 1 + 1) % 1 - .5), t = .93 + .2 * (noise(s / 42, d / 3.7) - .5) + .14 * (noise(s / 9, d * 1.3) - .5) - .085 * Math.exp(-((l - .26) ** 2) / .009) - (noise(s / 70, Math.floor(d / LANE) * 7.3) > .72 ? .12 : 0); return new THREE.Color(t * 1.01, t, t * .98); };
    const strip = (step, prof, mat, uv, color = mat === M.road ? wear : null, a0 = s0, b0 = s0 + CH) => {
      a0 = Math.max(a0, s0); b0 = Math.min(b0, s0 + CH); if (b0 - a0 < .5) return; const n = Math.max(1, Math.round((b0 - a0) / step)); step = (b0 - a0) / n; const v = [], u = [], c = [], ix = []; let m = 0;
      for (let k = 0; k <= n; k++) {
        const s = Math.min(a0 + k * step, T.length - .01), pr = prof(s, k); m = pr.length;
        pr.forEach(([d, y], j) => { T.pos(s, d, P); v.push(P.x - o.x, y - o.y, P.z - o.z); if (uv) u.push(...uv(s, d, y, j, P)); if (color) { const q = color(s, d, y); c.push(q.r, q.g, q.b); } });
        if (k < n) for (let j = 0; j < m - 1; j++) { const a = k * m + j; ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
      }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (uv) b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (color) b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      if (mat === M.land) b.setAttribute('lw', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 4), 4));
      b.setIndex(ix); b.computeVertexNormals(); const M_ = new THREE.Mesh(b, mat); M_.receiveShadow = true; if (mat === M.land) M_.renderOrder = 1; g.add(M_); return M_;
    };
    const X = new THREE.Object3D(), batch = new Map(), lod = [], inst = (geo, mat, list, shadow, own) => {
      const big = mat === M.build || mat === M.corr || geo === roofGeo; if (T.areas.length) list = list.filter(q => !T.blocked(q[0], q[1]) && !T.onLoop(q[0], q[1], big || Math.hypot(q[3] ?? 1, q[5] ?? 1) > 20 ? Math.max(8.6, Math.hypot(q[3], q[5]) / 2 + 4) : 8.6));
      if (!own) list = list.filter(([s, d]) => { const e = Math.abs(d) - W(s); return !(d > 0 ? e > 4.4 && e < (big ? 40 : 22) && within(CUTS, s) : e > 6.5 && e < (big ? 115 : 105) && within(PADDY, s)); }); if (!list.length) return;
      if ((mat === M.leaf || mat === M.prop || mat === leafMat || big)) { if (!geo.boundingBox) geo.computeBoundingBox(); const B = geo.boundingBox, wide = Math.max(-B.min.x, B.max.x, -B.min.z, B.max.z) * .8; list = list.filter(([s, d, y, sx = 1, sy = 1]) => { const p = T.pos(s, d, P), r = wide * sx, top = y + B.max.y * sy; return !hides(T, p.x, p.z, top) && !hides(T, p.x - r, p.z, top) && !hides(T, p.x + r, p.z, top) && !hides(T, p.x, p.z - r, top) && !hides(T, p.x, p.z + r, top); }); if (!list.length) return; }
      const k = geo.id + ':' + mat.id + ':' + !!shadow + !!own; (batch.get(k) ?? batch.set(k, { geo, mat, shadow, own, list: [] }).get(k)).list.push(...list);
    };
    const flush = function* () { let done = 0; for (const { geo, mat, shadow, own, list } of batch.values()) {
      yield;
      if (++done % 4 === 0) yield; const m = new THREE.InstancedMesh(geo, SPLIT.get(mat) ?? mat, list.length);
      list.forEach(([s, d, y, sx = 1, sy = 1, sz = 1, ry = 0, c], k) => { T.pos(s, d, P); X.position.set(P.x - o.x, y - o.y, P.z - o.z); X.rotation.set(sy < .01 && sz > 1.5 ? Math.atan((T.roadY(s + 2) - T.roadY(s - 2)) / 4) : 0, ry - P.h, 0, 'YXZ'); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(k, X.matrix); m.setColorAt(k, c || WHITE); });
      m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); if (mat === leafMat && !own) lod.push(m);
    } };
    let noisy = [false, false], cut = () => false;
    const underDeck = (s, d) => [T.deckR(s), T.deckL(s)].some(q => q && d > q[0] - 5 && d < q[1] + 5);
    const Y = s => T.roadY(s), G = s => T.at(T.gy, s), W = s => T.width(s), ruv = (s, d) => [d / LANE, (s - s0) / 4], cuv = (s, d, y, j) => [(s - s0) / 6, j * .35];
    // the terrain mesh is coarser than the ramps, so it is cut below them
    const under = (s, d, y) => { if (d > W(s) + 4 && d < W(s) + 24 && within(CUTS, s)) y = Math.min(y, Y(s) - .5); for (const a of T.areas) if (a.ramp && Math.abs(d) < 480 && s > a.sMin - 40 && s < a.sMax + 40) { const p = T.pos(s, d, P); for (let k = 0; k < a.n; k += 2) { const e = Math.hypot(a.x[k] - p.x, a.z[k] - p.z); if (e < 70) y = Math.min(y, a.y[k] - .25 + Math.max(0, e - 34) * .35); } } if (d > W(s) + 4 || d < -W(s) - 8) { const p = T.pos(s, d, P); y = Math.min(y, Math.max(lid(T, p.x, p.z) - .5, Y(s) - .5)); } return y; };
    // terrain
    const ds = [], land = strip(25, s => { const w = W(s), row = [-470, -452, -400, -345, -290, -235, -185, -140, -104, -72, -46, -w - 19, -w - 13, -w - 7.5, 0, w + 4.5, w + 9, w + 13, w + 17, w + 24, w + 34, w + 48, w + 68, w + 95, w + 130, w + 175, w + 225, w + 280, w + 340, w + 400, w + 452, w + 470]; return row.map((d, j) => { ds.push(s, d); return [d, under(s, d, T.ground(s, d)) - (j === 0 || j === row.length - 1 ? 30 : 0)]; }); }, M.land, (s, d, y, j, p) => [p.x, p.z]).geometry;
    { const at = land.attributes.uv, lw = land.attributes.lw; for (let k = 0; k < at.count; k++) { const s = ds[2 * k], d = ds[2 * k + 1], x = at.getX(k), zz = at.getY(k), a = Math.abs(d) - W(s); const q = T.land(x, zz, height(x, zz), height, CELL), farm = zone(s).f; if (a < 200) q[1] *= 1 - farm * .75; if (a < 17 - farm * 9) { q[1] = a > 14 ? q[1] * .5 : 0; q[0] = 0; q[2] = clamp(T.berm(s, d) / 4, 0, .6); } lw.setXYZW(k, ...q); } }
    const nj = (d, h = .95) => s => { const c = typeof d === 'function' ? d(s) : d, y = Y(s); return [[c - .32, y - .1], [c - .16, y + .35], [c - .1, y + h], [c + .1, y + h], [c + .16, y + .35], [c + .32, y - .1]]; };
    const line = (d, w, m, dy = .02, yy = Y) => strip(12.5, s => { const c = typeof d === 'function' ? d(s) : d; return [[c - w / 2, yy(s) + dy], [c + w / 2, yy(s) + dy]]; }, m);
    const line2 = (d, w, yy, a, b) => strip(10, s => [[d(s) - w / 2, yy(s) + .02], [d(s) + w / 2, yy(s) + .02]], M.white, null, null, a, b);
    const put = (m, s, d, y, tilt = 0) => { T.pos(s, d, P); m.position.set(P.x - o.x, y - o.y, P.z - o.z); m.rotation.set(tilt, -P.h, 0, 'YXZ'); g.add(m); return m; };
    const dashes = [], dash = (d, s, y) => dashes.push([s, d, y + .02, .15, .006, 4]);
    yield;
    // carriageways
    const hard = p => p.flatMap((q, i) => i && i < p.length - 1 ? [q, q] : [q]), span = (a, b, y) => Array.from({ length: 13 }, (_, i) => [lerp(a, b, i / 12), y]);
    const flank = s0 + 200 < T.e0, od = s => -2.4 - W(s) - 3, near = T.ic.filter(q => /交流道|轉接道/.test(q[1]) && q[0] > s0 - 1200 && q[0] < s0 + CH + 1200), aux = s => near.some(q => s > q[0] - 550 && s < q[0] + 450) || s > 300 && s < 700;
    const steepUp = !elev && Math.max(T.at(T.up, s0), T.at(T.up, s0 + CH)) > .3, style = noise(i * .37, 4.2), city = z.b > .55 || flank;
    carriageway(strip, W, Y, span, ruv, s0);
    yield;
    line(-.1, .16, M.yellow); line(s => W(s) + .1, .18, M.white);
    yield;
    for (let k = 1; k < 5; k++) { for (let s = s0 + 2; s < s0 + CH; s += 10) if (k < T.laneCount(s) - (aux(s) ? 1 : 0)) dash(k * LANE, s, Y(s)); for (let s = s0 + 1; s < s0 + CH; s += 4) if (k === T.laneCount(s) - 1 && aux(s)) dashes.push([s, k * LANE, Y(s) + .02, .32, .006, 2]); }
    yield;
    strip(12.5, s => hard(nj(-1.3)(s)), M.conc, cuv);
    const lamps = [], heads = [], twins = [], lit = T.lit(s0 + 1), piers = [], flares = [], hedges = [];
    // box-girder viaduct: haunched soffit, parapets, flared piers
    const soffit = s => 1.7 + 1.35 * Math.cos(Math.PI * (s - 20) / 40) ** 4;
    const viaduct = (at, cap, rail = true) => {
      const mid = at(s0 + CH / 2); if (!at(s0) && !at(s0 + CH) && !mid) return; const A = at(s0) ? s0 : (() => { let q = s0; while (!at(q)) q += 10; return q; })(), B = at(s0 + CH) ? s0 + CH : (() => { let q = s0 + CH; while (!at(q)) q -= 10; return q; })();
      strip(5, s => { const [l, r, y, k = 1] = at(s), h = soffit(s), w = (r - l) * .27; return hard([[r, y + k], [r, y - .5], [r - w * .75, y - .95], [r - w * 1.15, y - h], [l + w * 1.15, y - h], [l + w * .75, y - .95], [l, y - .5], [l, y + 1]]); }, M.soffit, (s, d, y, j) => [(s - s0) / 9, j * .22], null, A, B);
      if (cap) strip(12.5, s => { const [l, r, y] = at(s); return hard([[r, y + 1], [r - .25, y + 1], [r - .3, y], [l + .3, y], [l + .25, y + 1], [l, y + 1]]); }, M.conc, cuv, null, A, B);
      if (rail) for (const e of [0, 1]) strip(12.5, s => { const q = at(s), d = q[e] + (e ? -.1 : .1); return [[d, q[2] + 1.28], [d, q[2] + 1.36]]; }, M.steel, null, null, A, B);
      for (let s = s0 + 20; s < s0 + CH; s += 40) if (at(s)) { const [l, r, y] = at(s), c = (l + r) / 2, g0 = G(s) - .5, t = y - soffit(s); if (t - g0 > 5.2) { piers.push([s, c, g0, 2.5, t - 4.2 - g0 + .05, 2.1]); flares.push([s, c, t - 4.2]); } else if (t > g0) piers.push([s, c, g0, 4.4, t - g0, 2.1]); }
      for (let s = s0 + 40; s < s0 + CH; s += 80) if (at(s)) { const q = at(s); lamps.push([s, q[1] - .1, q[2] + 1]); heads.push([s, q[1] - .1, q[2] + 1]); }
    };
    yield;
    if (s0 < T.e1) { viaduct(s => T.deckL(s), true); if (!elev) viaduct(s => T.deckR(s), true); }
    yield;
    // Wugu: a second, higher viaduct on the left
    if (flank && s0 < 9200) viaduct(s => { const q = T.deckL(s), k = smooth(600, 1800, s) * (1 - smooth(7600, 9000, s)); return k < .03 || !q ? null : [q[0] - 14, q[0] - 3, q[2] + 7 * k - 1]; }, true);
    yield;
    if (elev) {
      const open = T.areas.filter(r => r.ramp).map(r => r.mouth[0]), lip = s => open.some(([a, b]) => s > a && s < b) ? .04 : 1;
      { let a = s0; for (const [p, q] of [...[...open, joinGap].sort((x, y) => x[0] - y[0]).filter(([p, q]) => q > s0 && p < s0 + CH), [s0 + CH, s0 + CH]]) { strip(12.5, s => hard(nj(s => W(s) + 3.1, 1.1)(s)), M.conc, cuv, null, a, p); strip(12.5, s => [[W(s) + 3.05, Y(s) + 1.4], [W(s) + 3.05, Y(s) + 1.5]], M.steel, null, null, a, p); a = Math.max(a, q); } }
      yield;
      viaduct(s => [-1.65, W(s) + 3.45, Y(s) - .06, lip(s)], false, false);
      const gy = s => G(s) + .3; strip(12.5, s => span(-34, -5, gy(s)), M.road, ruv); strip(12.5, s => { const y = gy(s); return [[-19.9, y], [-19.8, y + .85], [-19.4, y + .85], [-19.3, y]]; }, M.conc, cuv); line(-20.6, .16, M.yellow, .03, gy); line(-18.6, .16, M.yellow, .03, gy); line(-7, .16, M.white, .03, gy); line(-32, .16, M.white, .03, gy);
      yield;
      for (let s = s0 + 2; s < s0 + CH; s += 10) { for (const d of [-14.9, -11, -24.4, -28.2]) dash(d, s, gy(s)); const q = T.deckL(s); if (q) for (const k of [1, 2]) dash(q[1] - k * LANE - .6, s, q[2]); }
      yield;
      for (let s = s0; s < s0 + CH; s += 3) hedges.push([s, -19.6, gy(s) + .7, .8, .75, 1, 0]);
    } else {
      yield;
      strip(6.25, s => span(od(s), -1.4, Y(s)), M.road, ruv); line(-2.5, .16, M.yellow); line(s => -2.6 - W(s), .18, M.white);
      yield;
      for (let s = s0 + 2; s < s0 + CH; s += 10) for (let k = 1; k < T.laneCount(s); k++) dash(-2.5 - k * LANE, s, Y(s));
      // median: hedge or anti-glare panels
      const green = !wet && (s0 > 150000 ? noise(i * .19, 1.3) > .2 : s0 > 9500 && s0 < 21000 ? false : style > .55);
      yield;
      if (green) { strip(6.25, s => { const y = Y(s), k = (within(PADDY, s) ? .2 : .42) + .12 * noise(s / 3.1, 4); return [[-1.55, y + .8], [-1.57, y + .8 + .5 * k], [-1.42, y + .86 + .6 * k], [-1.16, y + .84 + .62 * k], [-1.04, y + .8 + .45 * k], [-1.06, y + .8]]; }, M.hedge, (s, d, y, j) => [(s - s0) / 4, j * .3]); for (let s = s0 + 1; s < s0 + CH; s += 1.25) { const low = within(PADDY, s) ? .45 : 1; hedges.push([s + R() * .5, -1.3 + (R() - .5) * .3, Y(s) + .95 + R() * .25 * low - (1 - low) * .2, (.36 + R() * .12) * (low + .2), (.34 + R() * .18) * low, .5, R() * 6]); } if (noise(i * .53, 7.7) > .6) { const q = []; for (let s = s0 + 2; s < s0 + CH; s += 4) q.push([s, -1.85, Y(s) + .85, 1, 1.25, 1]); inst(slat, M.glare, q); } } else if (!wet || s0 > 190000) { const q = []; for (let s = s0 + .8; s < s0 + CH; s += 1.6) q.push([s, -1.3, Y(s) + .93]); inst(slat, M.glare, q); }
      // edges
      const deco = near.filter(q => !T.areas.some(r => r.sMax > q[0] - (r.ramp ? 450 : 260) && r.sMin < q[0] + (r.ramp ? 700 : 480)) && !T.closed?.some(v => Math.abs(v - q[0]) < 50));
      const gaps = deco.filter(q => !flank && !wet).map(q => [q[0] - 262, q[0] - 95, q[0] + 60, q[0] + 215]).concat(T.areas.filter(q => q.s1 > s0 - 900 && q.s0 < s0 + CH + 900).map(q => [...q.mouth[0], ...q.mouth[1]])).concat([[...forkGap, ...forkGap], [...joinGap, ...joinGap]]);
      const solid = []; { let a = s0; for (const [p, q] of gaps.flatMap(q => [[q[0], q[1]], [q[2], q[3]]]).sort((x, y) => x[0] - y[0])) { if (p > a) solid.push([a, p]); a = Math.max(a, q); } if (a < s0 + CH) solid.push([a, s0 + CH]); }
      yield;
      for (const q of T.areas) if (!q.ramp && q.sMax > s0 && q.sMin < s0 + CH) for (let k = solid.length - 1; k >= 0; k--) { const [a, b] = solid[k], keep = []; for (let t = a, from = null; ; t = Math.min(b, t + 2)) { const p = T.pos(t, W(t) + 3.3, P), open = t > q.sMin && t < q.sMax && q.dist(p.x, p.z) < 9.2; if (!open) from ??= t; if (from != null && (open || t >= b)) { if (t - from > 3) keep.push([from, t]); from = null; } if (t >= b) break; } solid.splice(k, 1, ...keep); }
      const kerb = city || wet || steepUp || noise(i * .41, 2.7) > .34, belt = s0 < 1600, vista = s0 > 333000 && s0 < 345000 || s0 > 147000 && s0 < 151500, clearOf = d => { for (let s = s0; s < s0 + CH; s += 8) { const p = T.pos(s, d(s), P); if (hides(T, p.x, p.z, Y(s) + 4)) return false; } return true; }, soundR = clearOf(s => W(s) + 3.7) && !vista && !within(CUTS, s0 + CH / 2) && !within(BELTS, s0 + CH / 2) && !wet && !steepUp && !belt && (s0 < 2800 || (z.b > .6 && R() > .35) || s0 > 98000 && s0 < 132000 && noise(i * .31, 3.3) > .6), soundL = !vista && !wet && !steepUp && city && noise(i * .29, 8.8) > .45 && clearOf(s => -2.4 - W(s) - 3.6);
      noisy = [soundR, soundL];
      const refl = [], green_ = s0 < 9000 || s0 < 98000 && noise(i * .23, 6.1) > .62;
      const cuts = [false, false]; cut = side => cuts[side > 0 ? 0 : 1];
    yield;
      // retaining wall at the foot of real cut slopes
      for (const k of [1, -1]) { const off = s => k > 0 ? W(s) + 6.5 : od(s) - 4.5, rise = s => T.blocked(s, off(s)) || T.areas.some(q => s > q.sMin - 60 && s < q.sMax + 60) ? 0 : clamp(T.ground(s, off(s) + k * 8) - Y(s) - .4, 0, 4); if (flank && k < 0 || near.length || [0, .25, .5, .75, 1].some(t => { const p = T.pos(s0 + t * CH, off(s0 + t * CH), P); return hides(T, p.x, p.z, Y(s0 + t * CH) + 3); }) || k > 0 && (sight(s0 + CH / 2, 1) || CUTS.some(q => s0 + CH > q[0] && s0 < q[1])) || noise(i * .21, 9 + k) < .58 || ![0, .25, .5, .75, 1].some(t => rise(s0 + t * CH) > 1)) continue; strip(12.5, s => { const d = off(s), h = rise(s), y = Y(s) - (h < .5 ? 1.8 : .3); return hard([[d, y], [d + k * .45, y + h + .3], [d + k * .9, y + h + .3], [d + k * 1.1, Math.min(y + h, T.ground(s, d + k * 1.1))]]); }, M.conc, cuv); cuts[k > 0 ? 0 : 1] = true; }
      yield;
      for (const [a, b] of solid) {
        yield;
        if (kerb) { strip(12.5, s => hard(nj(s => W(s) + 3.2, .85)(s)), M.conc, cuv, null, a, b); if (flank && s0 > 9000) strip(12.5, s => [[W(s) + 3.02, Y(s) + .62], [W(s) + 3.08, Y(s) + .82]], M.orange, null, null, a, b); for (let s = Math.ceil(a / 12) * 12; s < b; s += 12) refl.push([s, W(s) + 3.2, Y(s) + .85]); }
        else { strip(12.5, s => [[W(s) + 3.2, Y(s) + .45], [W(s) + 3.26, Y(s) + .54], [W(s) + 3.2, Y(s) + .62], [W(s) + 3.26, Y(s) + .7], [W(s) + 3.2, Y(s) + .8]], M.steel, null, null, a, b); const p = []; for (let s = Math.ceil(a / 4) * 4; s < b; s += 4) p.push([s, W(s) + 3.35, Y(s) - .05]); inst(post, M.steel, p); }
        yield;
        if (kerb) { strip(12.5, s => [[W(s) + 3.24, Y(s) + 1.06], [W(s) + 3.16, Y(s) + 1.13], [W(s) + 3.24, Y(s) + 1.2], [W(s) + 3.3, Y(s) + 1.13]], M.steel, null, null, a, b); const p = []; for (let s = Math.ceil(a / 3) * 3; s < b; s += 3) p.push([s, W(s) + 3.24, Y(s) + .82, .7, .4, .7]); inst(post, M.steel, p); }
        yield;
        if (soundR) strip(12.5, s => [[W(s) + 3.7, Y(s) + 3.9], [W(s) + 3.7, Y(s) + .5]], green_ ? M.wallGreen : M.wallGrey, (s, d, y, j) => [(s - s0) / 4, 1 - j], null, a, b);
      }
      yield;
      if (kerb) for (let s = s0 + 6; s < s0 + CH; s += 24) refl.push([s, -1.3, Y(s) + .962]); inst(reflector, M.amber, refl); inst(bracket, M.steel, refl);
      yield;
      if (kerb) strip(12.5, s => hard(nj(od, .85)(s)), M.conc, cuv); else strip(12.5, s => [[od(s) - .2, Y(s) + .45], [od(s) - .26, Y(s) + .54], [od(s) - .2, Y(s) + .62], [od(s) - .26, Y(s) + .7], [od(s) - .2, Y(s) + .8]], M.steel);
      yield;
      if (soundL) strip(12.5, s => [[od(s) - .6, Y(s) + 3.7], [od(s) - .6, Y(s) + .4]], s0 < 6000 ? M.wallGreen : green_ ? M.wallWhite : M.wallGrey, (s, d, y, j) => [(s - s0) / 4, 1 - j]);
      yield;
      if (wet) { strip(12.5, s => hard([[W(s) + 3.5, Y(s) - .1], [W(s) + 3.5, Y(s) - 1.1], [W(s) + 1, Y(s) - 2.5], [od(s) + 2, Y(s) - 2.5], [od(s) - .4, Y(s) - 1.1], [od(s) - .4, Y(s) - .1]]), M.soffit, cuv); for (let s = s0 + 20; s < s0 + CH; s += 40) for (const c of [W(s) / 2, -W(s) / 2 - 3]) piers.push([s, c, G(s) - 2, 3, Y(s) - G(s), 2]); }
      yield;
      if (steepUp) for (const f of [s => W(s) + 3.5, s => od(s) - .4]) strip(12.5, s => [[f(s), Y(s)], [f(s), G(s) - 1]], M.soffit, (s, d, y, j) => [(s - s0) / 5, j * 1.4]);
    yield;
      // exit and entry ramps with their own rails, plus gore lines
      for (const q of deco) if (!flank && !wet) for (const [a, b, dir] of [[q[0] - 260, q[0] + 190, 1], [q[0] + 30, q[0] + 480, -1]]) {
        const t = s => dir > 0 ? (s - a) / (b - a) : (b - s) / (b - a), off = s => W(s) + 3.4 - 5.4 + 21 * smooth(0, .95, t(s)) ** 1.25, yy = s => Y(s) + .012 + 5.5 * smooth(.35, 1, t(s)) * (/系統/.test(q[1]) ? 1 : .55), lo = Math.max(a, s0), hi = Math.min(b, s0 + CH); if (hi <= lo) continue;
      yield;
        strip(10, s => span(off(s), off(s) + 5.4, yy(s)), M.road, ruv, wear, a, b); line2(s => off(s) + 5, .16, yy, a, b); line2(s => off(s) + .4, .16, yy, dir > 0 ? a + 165 : a, dir > 0 ? b : b - 165);
        yield;
        strip(10, s => [[off(s) + 5.9, yy(s) + .35], [off(s) + 5.97, yy(s) + .55], [off(s) + 5.9, yy(s) + .75]], M.steel, null, null, a, b); strip(10, s => [[off(s) - .5, yy(s) + .75], [off(s) - .57, yy(s) + .55], [off(s) - .5, yy(s) + .35]], M.steel, null, null, dir > 0 ? a + 185 : a, dir > 0 ? b : b - 185);
        yield;
        for (const e of [-.55, 5.95]) strip(10, s => [[off(s) + e, yy(s)], [off(s) + e + Math.sign(e) * 3.2, Math.min(yy(s), T.ground(s, off(s) + e + Math.sign(e) * 3.2)) - .4]], M.land, (s, d, y, j, p) => [p.x, p.z], null, e < 0 ? (dir > 0 ? a + 230 : a) : a, e < 0 ? (dir > 0 ? b : b - 230) : b);
      }
    yield;
      // concrete lattice on cut slopes
      if (!wet && !flank && !within(CUTS, s0 + CH / 2) && !T.blocked(s0 + 200, W(s0 + 200) + 6) && !T.areas.some(q => s0 + CH > q.sMin - 30 && s0 < q.sMax + 30) && [0, .25, .5, .75, 1].every(t => T.ground(s0 + t * CH, W(s0 + t * CH) + 15.4) - Y(s0 + t * CH) > 1.5) && z.t > .7 && style > .45 && style < .62) strip(12.5, s => [4.8, 7, 9.5, 12, 15.4].map(e => [W(s) + e, T.ground(s, W(s) + e) + .06]), M.grid, (s, d, y, j) => [(s - s0) / 2.6, j * 1.05]);
      // road bridge crossing overhead
      const cross = [...near.filter(q => !flank && q[0] + 20 >= s0 && q[0] + 20 < s0 + CH).map(q => q[0] + 20), ...(!flank && !wet && !steepUp && !near.length && i % 9 === 4 && !T.blocked(s0 + 180, W(s0 + 180) + 6) ? [s0 + 180] : [])];
      yield;
      for (const s of cross) { const y = Y(s) + 6, sk = (noise(i, 2.2) - .5) * .5, w = W(s), c = 0, L = 2 * (w + 34); inst(unit, M.soffit, [[s, c, y, L, 1.5, 9.5, sk], [s - 4.7, c, y + 1.5, L, .95, .25, sk], [s + 4.7, c, y + 1.5, L, .95, .25, sk], ...[w + 6.5, -w - 9.5].flatMap(d => [[s, d, G(s) - .5, 1.1, y - G(s) + .5, 6.5, sk]])], true); inst(unit, M.road2, [[s, c, y + 1.5, L, .02, 9.2, sk]]); for (const k of [-1, 1]) piers.push([s, k * (w + 34), G(s) - 2, 16, 8.6, 10]); inst(unit, M.steel, [[s - 4.7, c, y + 2.7, L, .07, .07, sk], [s + 4.7, c, y + 2.7, L, .07, .07, sk]]); }
      // painted road names
      const word = near.find(q => q[0] - 420 >= s0 && q[0] - 420 < s0 + CH); if (word || i % 5 === 2) { const s = word ? word[0] - 420 : s0 + 210, d = (T.laneCount(s) - .5) * LANE; put(roadText(word ? word[1].replace(/交流道$/, '交流道') : i % 2 ? '中山高速公路' : '國道1號'), s, d, Y(s) + .035, Math.atan((Y(s + 6) - Y(s - 6)) / 12)); }
      // variable message sign
      if (!wet && i % 13 === 6 && !T.blocked(s0 + 150, W(s0 + 150) + 5) && !T.onLoop(s0 + 150, W(s0 + 150) + 4.6, 12)) { const s = s0 + 150, d = W(s) + 4.6, y = Y(s); inst(unit, M.steel, [[s, d, y - .5, .3, 7.6, .3], [s - .1, d - 1.6, y + 5.1, 4.3, 2.1, .25]]); put(vms(['前方路況正常', '保持安全車距', '注意側風減速', '平面順暢 90'][i % 4]), s - .26, d - 1.6, y + 6.15); }
    }
    { const patches = [], seams = [];
      yield;
      for (let k = 0; k < 14; k++) { const s = s0 + 10 + R() * (CH - 30), lanes = T.laneCount(s), l = R() * (lanes + .7) | 0, len = 3 + R() ** 2 * 22; if (elev && k > 6) continue; patches.push([s, l < lanes ? (l + .5) * LANE : W(s) + 1.5, Y(s) + .004, l < lanes ? 1.6 + R() * 1.9 : 2.4, .006, len]); if (R() < .6) seams.push([s + len / 2, patches.at(-1)[1], Y(s) + .006, patches.at(-1)[3], .006, .09]); }
      yield;
      for (let s = s0 + 12; s < s0 + CH; s += 23 + R() * 40) seams.push([s, W(s) / 2 + 1.4, Y(s) + .006, W(s) + 2.8, .005, .06]);
      yield;
      for (let s = s0; s < s0 + CH; s += 8) { seams.push([s + 4, W(s) + .55, Y(s) + .006, .05, .005, 8]); if (T.laneCount(s) > 2 && noise(s / 260, 1.5) > .5) seams.push([s + 4, LANE * 2 + .2, Y(s) + .006, .04, .005, 8]); }
      yield;
      inst(unit, M.patch, patches); inst(unit, M.seam, seams); }
    yield;
    if (!wet && !elev && !flank && s0 < T.length - CH) { const side = noise(i * .13, 2.2) > .5 ? 1 : -1, off = s => side > 0 ? W(s) + 27 : -W(s) - 34, poles = [], arms = [];
      yield;
      for (let s = s0; s < s0 + CH; s += 40) { const d = off(s), y = T.ground(s, d) - .5; if (T.blocked(s, d) || T.onLoop(s, d) || T.at(T.water, s) > .1) continue; poles.push([s, d, y, .3, 12, .3]); arms.push([s, d, y + 11.3, 2.2, .14, .14], [s, d, y + 10.4, 1.6, .12, .12]); }
      yield;
      inst(unit, M.soffit, poles, true); inst(unit, M.steel, arms);
      yield;
      if (poles.length > 8) for (const [x, h] of [[-1, 11.4], [0, 11.95], [1, 11.4], [.6, 10.5]]) strip(10, s => { const d = off(s) + x, u = (s % 40) / 40, y = T.ground(Math.floor(s / 40) * 40, off(s)) * (1 - u) + T.ground(Math.floor(s / 40) * 40 + 40, off(s)) * u + h - .5 - 2 * u * (1 - u); return [[d, y], [d + .035, y + .035]]; }, M.seam); }
    yield;
    if (piers.length) inst(unit, M.soffit, piers, true); inst(flare, M.soffit, flares, true); inst(hedge, M.leaf, hedges); inst(unit, M.white, dashes);
    yield;
    if (lit) for (let s = s0 + 20; s < s0 + CH; s += 40) { if (!elev && !wet && city && s0 < 9000 || !elev && z.b > .85) twins.push([s, -1.3, Y(s) + .8]); else { lamps.push([s, W(s) + 3.5, Y(s)]); heads.push([s, W(s) + 3.5, Y(s)]); } }
    yield;
    inst(lampPole, M.prop, lamps); inst(lampHead, M.lamp, heads); inst(lampTwin, M.prop, twins); inst(twinHead, M.lamp, twins);
    yield;
    // scenery
    const ponds = [], banks = [];
    yield;
    if (!wet && z.p > .35) for (const side of [-1, 1]) for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) {
      const s = s0 + a * 66 + 33, d = side > 0 ? W(s) + 44 + b * 48 : -(s0 < T.e1 ? 92 : 62) - b * 48, y = T.ground(s, d); if (noise(s / 500, d / 260) < .56 || R() < .25 || T.near(T.pos(s, d, P).x, P.z).dist < 30 || Math.abs(T.ground(s + 30, d) - y) + Math.abs(T.ground(s - 30, d) - y) > 1.2) continue;
      ponds.push([s, d, y - .7, 38, 1, 54, 0, col(R() < .5 ? '#33524f' : '#3f5a44')]); for (const k of [-1, 1]) banks.push([s, d + k * 20.5, y - .4, 3.4, 1.1, 60], [s + k * 29.5, d, y - .4, 44, 1.1, 3.4]);
    }
    yield;
    inst(unit, M.pond, ponds); inst(unit, M.conc, banks);
    const trees = [[], [], []], palms = [], builds = [], sheds = [], signs = [[], [], [], []], roofs = [], tanks = [], huts = [], films = [], rural = z.f > .45, hue = ['#ffffff', '#f4ecda', '#dde5e8', '#f4e0d2', '#d6cdbd', '#fffaee', '#dcbcac', '#ccdacc', '#efe2b8'].map(col), tin = ['#ffffff', '#e4ecf0', '#c2d4e8', '#f2f2ec', '#cfe0d4'].map(col), rh = ['#3f7f63', '#3c6f9b', '#a4463a', '#8f9698', '#c2c6c4'].map(col);
    yield;
    if (!wet) {
      const L0 = s0 < T.e1 ? 60 + (s0 < 9200 && flank ? 6 : 0) : W(s0) + 15, R0 = flank ? 23 : 14, wood = clamp(z.t * 1.15 - z.f * .5 - z.b * .35, .06, 1), tallL = flank && s0 > 9000;
      yield;
      for (let k = 0, n = 22 + wood * 170; k < n; k++) { const side = R() < .5 ? -1 : 1, s = s0 + R() * CH, e = R() < .55 ? R() ** 1.5 * 34 : 20 + R() ** 1.4 * 300, d = side > 0 ? W(s) + R0 + e : -L0 - e, q = .8 + R() * .6, type = (side < 0 && tallL && e < 40) || R() < .07 ? 1 : R() < .5 ? 0 : 2; if (near.some(v => side > 0 && s > v[0] - 270 && s < v[0] + 490 && e < 16)) continue; trees[type].push([s, d, T.ground(s, d) - .3, q, q * (.85 + R() * .35), q, R() * 6, tint[R() * tint.length | 0]]); }
      yield;
      if (z.t > .35 && !elev && greenness(s0 + 200) < .35) for (const side of [-1, 1]) for (let s = s0 + 2; s < s0 + CH; s += 4.5) { const d = side > 0 ? W(s) + 14 + R() * 9 : -L0 + 14 - R() * 16, q = .55 + R() * .5; if (side < 0 && flank || noise(s / 120, side * 7) < .5 - z.t * .18 || side > 0 && near.some(v => s > v[0] - 270 && s < v[0] + 490) || side < 0 && d > -W(s) - 9) continue; trees[R() < .5 ? 0 : 2].push([s + R() * 3, d, T.ground(s, d) - .8, q, q * (.9 + R() * .5), q, R() * 6, tint[R() * tint.length | 0]]); }
      yield;
      for (let k = 0, n = z.p * 34; k < n; k++) { const side = R() < .5 ? -1 : 1, s = s0 + R() * CH, d = side > 0 ? W(s) + 12 + R() * 150 : -(s0 < T.e1 ? 72 : 45) - R() * 150, q = .8 + R() * .5; palms.push([s, d, T.ground(s, d) - .2, q, q, q, R() * 6]); }
      yield;
      for (const side of [-1, 1]) for (let k = 0, n = Math.round(z.b * 34); k < n; k++) {
        const s = s0 + (k + R()) / n * CH, gapL = s0 < T.e1 ? 74 : 52, d0 = (s0 < 800 ? 40 : 24) + R() ** 1.3 * 310, d = side > 0 ? W(s) + d0 : -gapL - d0 + 14, y = T.ground(s, d) - 2; if (Math.abs(y + 2 - G(s)) > 35) continue;
        yield;
        if (side < 0 && s0 > 334000 && s0 < 340000 || sight(s, side)) continue;
        const factory = R() < (z.b > .75 ? .42 : .3) && d0 > 30, w = factory ? 20 + R() * 26 : 9 + R() * 13, dp = factory ? 18 + R() * 24 : 10 + R() * 10, h = 2 + (factory ? 4 + R() * 4 : rural ? 3.5 + R() * 4.5 : (R() < .14 * z.b ? 38 + R() * 42 : 7 + R() ** 1.4 * 22 * (.4 + z.b * .6)));
        (factory ? sheds : builds).push([s, d, y, w, h, dp, (R() - .5) * .3, (factory ? tin : hue)[R() * (factory ? tin : hue).length | 0]]);
        yield;
        if (factory && d0 < 110 && R() < .3 && y + h + 2 > Y(s) + 4) signs[R() * 4 | 0].push([s, d - side * w / 2, y + h + 3, 1, 1, 1]);
        yield;
        if (factory) roofs.push([s, d, y + h, w * 1.04, 3, dp * 1.1, sheds.at(-1)[6], rh[R() * rh.length | 0]]); else if (h < 34) { if (rural || R() < .35) roofs.push([s, d, y + h, w * 1.02, 2.4, dp * 1.05, builds.at(-1)[6], rh[R() * rh.length | 0]]); else { for (let t = R() * 3 | 0; t >= 0; t--) { const q = 1.5 + R(); tanks.push([s + (R() - .5) * dp * .7, d + (R() - .5) * w * .7, y + h, q, q * (1 + R() * .5), q]); } if (R() < .6) huts.push([s, d + (R() - .5) * w * .3, y + h, w * (.4 + R() * .5), 2.4 + R(), dp * (.4 + R() * .5), builds.at(-1)[6], rh[R() * rh.length | 0]]); } }
      }
      yield;
      if (z.b > .6 && !elev) for (const side of [-1, 1]) for (let s = s0 + 4, w; s < s0 + CH - 6; s += w + 1 + R() * 9) {
        w = 7 + R() * 13; if (sight(s, side) || R() > z.b * .8 || noisy[side > 0 ? 0 : 1] && R() < .5 || near.some(v => side > 0 && s > v[0] - 300 && s < v[0] + 530) || side < 0 && s0 > 334000 && s0 < 340000) continue;
        const dp = 8 + R() * 9, d = side > 0 ? W(s) + 8.5 + dp / 2 + R() * 6 : -W(s) - 14 - dp / 2 - R() * 7, y = T.ground(s, d) - .6, shed = R() < .42, h = shed ? 4 + R() * 4 : 7 + R() * 9, c = (shed ? tin : hue)[R() * (shed ? tin : hue).length | 0];
        yield;
        if (Math.abs(y - G(s)) > 9) continue;
        (shed ? sheds : builds).push([s + w / 2, d, y, dp, h, w, 0, c]);
        yield;
        if (shed) roofs.push([s + w / 2, d, y + h, dp * 1.05, 2.2, w * 1.04, 0, rh[R() * rh.length | 0]]);
        else { const q = 1.4 + R(); tanks.push([s + 2 + R() * (w - 4), d + (R() - .5) * dp * .6, y + h, q, q * 1.3, q]); if (R() < .65) huts.push([s + w / 2, d, y + h, dp * (.5 + R() * .45), 2.3 + R(), w * (.4 + R() * .55), 0, rh[R() * rh.length | 0]]); }
      }
      yield;
      if (rural) for (let k = 0; k < 3; k++) { if (R() > .7) continue; const side = R() < .5 ? -1 : 1, s = s0 + R() * 340, d0 = 26 + R() * 130, len = 24 + R() * 22; for (let e = 0, n = 3 + R() * 5 | 0; e < n; e++) { const d = side > 0 ? W(s) + d0 + e * 7.4 : -(s0 < T.e1 ? 74 : 40) - d0 - e * 7.4; films.push([s, d, T.ground(s, d) - .4, 7, 7, len, 0]); } }
      yield;
      if (z.b > .65) for (let k = 0; k < 5; k++) { const side = R() < .5 ? -1 : 1, s = s0 + (k + R()) * 80, d = side > 0 ? W(s) + 8 + R() * 7 : -W(s) - 15 - R() * 9, y = T.ground(s, d), h = 6 + R() * 6; if (near.some(v => side > 0 && s > v[0] - 290 && s < v[0] + 510) || noisy[side > 0 ? 0 : 1] && h < 8) continue; signs[R() * 4 | 0].push([s, d, y + h, .6, .7 + R() * .4, .7 + R() * .3, (R() - .5) * .25 + side * 1.2]); huts.push([s, d, y - .5, .35, h - 1, .35]); }
    }
    yield;
    if (s0 < 1600) { const q = s => s < 300 ? T.ramp(s) + 1 : 0; for (let k = 0; k < 230; k++) { const s = s0 + R() * CH, d = W(s) + 6 + q(s) + R() * 5.5, h = .55 + R() * .4; trees[R() < .72 ? 2 : 0].push([s, d, T.ground(s, d) - .8, h, h * (.95 + R() * .3), h, R() * 6]); } const low = []; for (let s = s0; s < s0 + CH; s += 1.5) low.push([s, W(s) + 4.7 + q(s) + R() * .5, Y(s) - .1, .9, 1.1 + R() * .8, 1.2, R() * 6]); inst(hedge, M.leaf, low); }
    const bushes = []; if (!wet && !elev) for (let k = 0, n = 70 * (1 - greenness(s0 + 200)); k < n; k++) { const side = R() < .5 ? -1 : 1, s = s0 + R() * CH, d = side > 0 ? W(s) + 5.6 + R() ** 1.4 * 14 : -W(s) - 8 - R() ** 1.4 * 14, q = .6 + R() * .7; if (side > 0 && s < 330 || near.some(v => side > 0 && s > v[0] - 270 && s < v[0] + 490)) continue; bushes.push([s, d, T.ground(s, d) - .2, q, q, q, R() * 6]); }
    yield;
    inst(hedge, M.leaf, bushes); yield; verge({ T, s0, len: CH, o, inst, group: g, wet, elev, near, walls: (s, side) => noisy[side > 0 ? 0 : 1], cut }); trees.forEach((l, k) => { l = l.filter(([s, d]) => !underDeck(s, d) && !sight(s, Math.sign(d))); inst(TREES[k][0], M.leaf, l, k !== 1); inst(TREES[k][1], M.prop, l); });
    yield;
    if (!wet && i % 5 === 1 && z.b < .8) { const s = s0 + 120, d = (i % 2 ? 1 : -1) * (120 + R() * 60); inst(pylon, M.prop, [[s, d, T.ground(s, d) - 1, 1, 1, 1, .4]]); }
    yield;
    if (!wet) { const far = [];
      yield;
      for (let k = 0; k < 420 + greenness(s0 + 200) * 480; k++) { const side = R() < .5 ? -1 : 1, s = s0 + R() * CH, d = side > 0 ? W(s) + 24 + R() * 420 : -(s0 < T.e1 ? 70 : 44) - R() * 420; if (T.ground(s, d) - G(s) < 4.5 || noise(s / 90, d / 70) < .3) continue; const q = 3 + R() * 2.5; far.push([s, d, T.ground(s, d) - .6, q, q * (.9 + R() * .7), q, R() * 6, tint[R() * tint.length | 0]]); }
      yield;
      if (z.f > .45) for (let k = 0; k < 7; k++) { const side = R() < .5 ? -1 : 1, s = s0 + R() * CH, d = side > 0 ? W(s) + 30 + R() * 340 : -60 - R() * 340, along = R() < .5; for (let e = 0; e < 14; e++) { const a = s + (along ? e * 5 : R()), b = d + (along ? R() : e * 5 * side), q = 2 + R() * 1.6; far.push([a, b, T.ground(a, b) - .5, q, q * (1 + R()), q, R() * 6, tint[R() * tint.length | 0]]); } }
      yield;
      inst(hedge, M.leaf, far); }
    yield;
    inst(palm, M.prop, palms); inst(unit, M.build, builds); inst(unit, M.corr, sheds); inst(unit, M.corr, huts); inst(tank, M.prop, tanks); inst(house, film, films); inst(roofGeo, M.roof, roofs); signs.forEach((l, k) => inst(sign, M['bill' + (k + 1)], l));
    yield;
    if (!wet && !elev) for (const [a, b, walled] of CUTS) {
      const lo = Math.max(a, s0), hi = Math.min(b, s0 + CH); if (hi <= lo) continue;
      const taken = s => s < a || s > b || T.blocked(s, W(s) + 12) || T.onLoop(s, W(s) + 12, 15), rise = s => { let k = 1; for (let e = 8; e <= 56 && k === 1; e += 8) if (taken(s - e) || taken(s + e)) k = (e - 8) / 56; return k; };
      const face = walled ? [[4.6, -.2], [7, 1], [10, 2.6], [10.2, 2.6], [11, 6.4], [11.7, 6.5], [15, 8], [19, 8.2], [25, -.8]] : [[4.6, -.2], [6.5, .2], [9, 1.7], [12.5, 3.9], [14, 4.4], [18, 4.5], [25, -.8]];
      const at = (s, e, k) => { let i = 0; while (i < face.length - 2 && e > face[i + 1][0]) i++; const [x0, y0] = face[i], [x1, y1] = face[i + 1], y = lerp(y0, y1, clamp((e - x0) / (x1 - x0), 0, 1)); return Y(s) + (y > 0 ? y * k : y); };
      const sheet = (from, to, mat, u, v) => strip(8, s => { if (taken(s)) return face.slice(from, to).map(([e]) => [W(s) + e, Y(s) - 1]); const k = rise(s); return face.slice(from, to).map(([e, y]) => [W(s) + e, Y(s) + (y > 0 ? y * k : y)]); }, mat, (s, d, y, j) => [(s - s0) / u, (d - W(s) + y - Y(s)) / v], null, lo, hi);
      yield;
      if (walled) { sheet(0, 3, M.turf, 14, 10); sheet(2, 6, M.conc, 6, 3); sheet(5, 9, M.turf, 14, 10); } else sheet(0, 7, M.turf, 14, 10);
      const tufts = [], shrubs = [], trees = [], dead = [];
      const set = (list, s, e, q, h = q, sink = .1) => { if (!taken(s)) list.push([s, W(s) + e, at(s, e, rise(s)) - sink, q, h, q, R() * 6, tint[R() * tint.length | 0]]); };
      yield;
      for (let s = lo; s < hi; s += .7) set(tufts, s, 4.8 + R() * (walled ? 5 : 9), .25 + R() * .35, .2 + R() * .35);
      yield;
      if (walled) { for (let s = lo + 3; s < hi; s += 9 + R() * 9) set(dead, s, 6 + R() * 3, .8 + R() * .5); for (let s = lo; s < hi; s += 2.6 + R() * 3) set(shrubs, s, 12.5 + R() * 4, .7 + R() * .6, .6 + R() * .6, .3); for (let s = lo; s < hi; s += 14 + R() * 14) set(dead, s, 13 + R() * 4, .5 + R() * .3); }
      else for (let s = lo; s < hi; s += 3.5 + R() * 2.5) if (noise(s / 70, 3.3) > .34) { set(trees, s, 14 + R() * 3.5, .75 + R() * .5, .7 + R() * .45, .4); if (R() < .5) set(shrubs, s + 2, 13 + R() * 2, .6 + R() * .4); }
      yield;
      inst(PLANTS[3], leafMat, tufts, false, true); inst(PLANTS[0], leafMat, shrubs, false, true); inst(PLANTS[1], leafMat, trees, false, true); inst(bare, M.prop, dead, false, true);
    }
    const flats = PADDY.find(q => s0 + CH > q[0] && s0 < q[1]);
    yield;
    if (flats && !wet && !elev && !flank) {
      const open = s => T.blocked(s, -W(s) - 20) || T.at(T.water, s) > .05;
      yield;
      strip(25, s => [-104, -72, -46, -W(s) - 19, -W(s) - 13, -W(s) - 7.5].map(d => [d, T.ground(s, d) + (open(s) ? -.5 : .14)]), M.paddy, (s, d) => [d / 26, (s - s0) / 50], null, flats[0], flats[1]);
      const line = [], shrubs = [];
      yield;
      for (let s = s0 + R() * 3; s < s0 + CH; s += 3.5 + R() * 3) { if (!within(PADDY, s) || sight(s, -1) || noise(s / 190, 8.1) < .42) continue; const d = -W(s) - 92 - R() * 14, q = .7 + R() * .5; line.push([s, d, T.ground(s, d) - .3, q, q * (.8 + R() * .5), q, R() * 6, tint[R() * tint.length | 0]]); }
      yield;
      if (flats[0] < 200000) for (let s = s0 + R(); s < s0 + CH; s += 1.8 + R()) { if (!within(PADDY, s) || noise(s / 85, 2.4) < .45) continue; const d = -W(s) - 7.6 - R(), q = .6 + R() * .5; shrubs.push([s, d, T.ground(s, d) - .2, q, q * (.8 + R() * .4), q, R() * 6, tint[R() * tint.length | 0]]); }
      yield;
      inst(PLANTS[1], leafMat, line, false, true); inst(PLANTS[0], leafMat, shrubs, false, true);
    }
    yield;
    // signs
    const gantry = s => { const w = W(s), y = Y(s), L = w + 5.2; inst(unit, M.steel, [[s, -1.3, y, .35, 8.6, .35], [s, w + 3.7, y, .35, 8.6, .35], [s, w / 2 + 1.2, y + 7.9, L, .2, .2], [s, w / 2 + 1.2, y + 6.5, L, .2, .2], ...Array.from({ length: 9 }, (_, k) => [s, -1 + k * L / 8.4, y + 6.5, .1, 1.5, .1])]); };
    yield;
    for (const [s, name, ref] of T.ic) for (const [off, note] of [[1000, '1 公里'], [250, '出口 ↗']]) {
      const q = s - off; if (q < s0 || q >= s0 + CH || T.areas.some(a => q > a.s0 - a.fun - 90 && q < a.s1 + 30 || Math.abs(q - a.s0 + 1000) < 60)) continue; const svc = /服務區/.test(name), end = /端$/.test(name), num = ref.replace('高架', '');
      yield;
      gantry(q); yield; const p = panel(6.6, 3.3, svc ? '#1c4f9c' : '#00693e', () => {}), c = p.material.map.image, x = c.getContext('2d'), w = c.width, h = c.height; fit(x, name.replace('交流道', ''), w / 2, h * .4, w - 60, 100, 900); yield; fit(x, end && off < 999 ? '終點' : note, w / 2, h * .77, w - 160, 58); if (num) { x.fillStyle = '#ffd23a'; fit(x, num, w - 62, h * .8, 90, 44); }
      put(p, q - .3, W(q) - 1.4, Y(q) + 7.2);
      yield;
      const n = T.ic.find(v => v[0] > s + 500); if (n && W(q) > 9) { const p = panel(5, 2.5, '#00693e', () => {}), c = p.material.map.image, x = c.getContext('2d'), w = c.width, h = c.height; fit(x, '國道 1 南下', w / 2, h * .34, w - 60, 62); yield; fit(x, n[1].replace('交流道', '') + ' ' + Math.round((n[0] - q) / 1000) + ' km', w / 2, h * .7, w - 50, 62, 900); put(p, q - .3, W(q) - 8, Y(q) + 7.2); }
    }
    yield;
    for (let k = Math.ceil(T.realKm(s0)); k < T.realKm(s0 + CH); k++) { yield; const s = s0 + (k - T.realKm(s0)) / (T.realKm(s0 + CH) - T.realKm(s0)) * CH; if (T.onLoop(s, W(s) + 4) || T.blocked(s, W(s) + 5)) continue; put(panel(1.1, .9, '#00693e', (x, w, h) => fit(x, String(k), w / 2, h * .54, w - 70, 270, 900)), s, W(s) + 4, Y(s) + 2.2); inst(post, M.steel, [[s, W(s) + 4, Y(s) - .3, 1, 2.6, 1]]); }
    yield;
    if (i % 7 === 3 && !wet && !T.blocked(s0 + 230, W(s0 + 230) + 20) && !T.onLoop(s0 + 230, W(s0 + 230) + (flank ? 34 : 20), 16)) {
      const s = s0 + 230, d = W(s) + (flank ? 34 : 20), y = T.ground(s, d) - 1, top = Math.max(Y(s) + (flank ? 17 : 8), y + 13);
      yield;
      inst(unit, M.steel, [[s, d, y, 1.1, top - y, 1.1], [s - .5, d, top - .4, 14.6, 7.6, .5]]); put(new THREE.Mesh(new THREE.PlaneGeometry(14, 7), M['bill' + (Math.floor(i / 7) % 4 + 1)]), s - .9, d, top + 3.4);
    }
    yield;
    if (i % 17 === 9 && !T.onLoop(s0 + 200, W(s0 + 200) + 3.7, 12)) { const s = s0 + 200; gantry(s); inst(unit, M.white, Array.from({ length: T.laneCount(s) }, (_, k) => [s - .4, (k + .5) * LANE, Y(s) + 5.9, .7, .5, .8])); inst(unit, M.beacon, [[s, .5, Y(s) + 6.1, .15, .15, .15]]); }
    yield; yield* flush(); yield; yield* weld(g); this.scene.add(g); return { g, o, lod };
  }
}
const K = [ // position 0..1, zenith, horizon, sun colour, sun, ambient, sun height, sun east(+)/west(-), night
  [0, '#5a86b4', '#f2d3b4', '#ffc890', 2.6, 1.15, .22, .9, .05], [.12, '#4a88c4', '#d3e0e6', '#fff0d6', 3.2, 1.4, .6, .7, 0], [.45, '#4180bd', '#ccd9df', '#fff8ec', 3.6, 1.5, 1.6, .15, 0],
  [.74, '#5386bb', '#ddd9cc', '#ffe2b0', 3.3, 1.35, .6, -.75, 0], [.85, '#6b8cb4', '#ebcfa6', '#ffc072', 3, 1.25, .28, -.95, 0], [.92, '#647a9e', '#dfb59c', '#ff9650', 2.2, 1.15, .1, -1, .1],
  [.962, '#31466c', '#8f8b97', '#e89068', 1, 1.15, .04, -1, .55], [1, '#0b1428', '#353d52', '#8fa8e0', .8, 1.25, .5, -.6, 1]];
K.push(...ROWS);
export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.pm = new THREE.PMREMGenerator(renderer); this.last = -9; this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, t: { value: 0 }, night: { value: 0 }, cover: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `
      varying vec3 p; uniform vec3 top, hor, sun, dir; uniform float t, night, cover;
      float h(vec2 q){ return fract(sin(dot(q, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fb(vec2 q){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n(q); q = q * 2.13 + vec2(17.3, 9.1); a *= .52; } return v; }
      void main(){ vec3 d = normalize(p); float e = max(d.y, 0.); vec3 c = mix(hor, top, pow(clamp(e * mix(3.6, 1.7, cover), 0., 1.), .66));
        float low = 1. - smoothstep(.1, .5, dir.y), a = max(dot(d, dir), 0.), side = dot(normalize(d.xz + 1e-5), normalize(dir.xz + 1e-5)), band = 1. - smoothstep(0., .34, e), dusk = low * (1. - night * .85);
        c = mix(c, c * vec3(.74, .84, 1.), dusk * band * smoothstep(.7, -.6, side));
        c = mix(c, mix(c, sun, .7), dusk * band * pow(max(side, 0.), 4.) * .75);
        c = mix(c, mix(hor, vec3(dot(hor, vec3(.33))), .35) * 1.04, exp(-e * 15.) * .55 * mix(.4, 1., cover));
        c += sun * (pow(a, 1400.) * 5. + pow(a, 90.) * .3 + pow(a, 12.) * .1) * (1. - night * .85);
        if (d.y > .004) {
          vec2 q = d.xz / (d.y + .09), w = vec2(fb(q * .7 + t), fb(q * .7 - t + 5.));
          float cov = fb(q * .34 + 3.) , puff = fb(q * 1.25 + w * 1.3 + t * 2.), body = smoothstep(.5, .78, puff * .65 + cov * .5 - (1. - cover) * .14);
          float lit = fb(q * 1.25 + w * 1.3 + t * 2. + normalize(dir.xz + 1e-5) * .16), shade = clamp((puff - lit) * 4. + .62, 0., 1.);
          float veil = smoothstep(.45, .85, fb(vec2(q.x * .35 + w.x, q.y * 2.3) + 11.)), dap = smoothstep(.55, .8, fb(q * 5.5 + w * 2.)) * smoothstep(.45, .7, fb(q * .8 + 23.));
          vec3 bright = mix(vec3(.93, .94, .95), mix(sun, hor, .35) * 1.08, dusk * (.45 + .55 * max(side, 0.))), dim = mix(top, hor, .62) * mix(vec3(.93), vec3(.8, .77, .86), dusk);
          vec3 cl = mix(dim, bright, shade); cl = mix(cl, mix(top, hor, .25) * 1.15 + vec3(.012, .009, .006), night);
          float fade = smoothstep(.004, .13, d.y);
          c = mix(c, mix(hor, bright, .5) * mix(1., .35, night), veil * .34 * fade * cover * cover);
          c = mix(c, cl, max(body * .9, dap * .45 * cover) * fade * mix(1., .6, night));
          vec2 g = floor(d.xz / (d.y + .3) * 190.); c += step(.9984, h(g)) * smoothstep(.62, .97, night) * smoothstep(.12, .45, d.y) * (1. - body) * .5; }
        gl_FragColor = vec4(c, 1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('vec4(c, 1.); #include', 'vec4(c, 1.);\n#include') });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(7000, 32, 20), mat); this.dome.renderOrder = -2; this.dome.frustumCulled = false; scene.add(this.dome);
    this.mt = new THREE.Object3D(); scene.add(this.mt);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 400 }); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .04; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#7c7a68', 1); scene.add(this.hemi); this.pool = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ffc987', 0, 42, 1.5); scene.add(l); return l; }); scene.fog = new THREE.Fog('#fff', 400, 34000);
  }
  update(f, time, groundY) {
    let i = 0; while (i < K.length - 2 && f > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = clamp((f - a[0]) / (b[0] - a[0]), 0, 1), v = j => lerp(a[j], b[j], t), c = (j, o) => o.set(a[j]).lerp(new THREE.Color(b[j]), t);
    const u = this.u; c(1, u.top.value); c(2, u.hor.value); c(3, u.sun.value); const q = f < .75 ? this.tune : null; u.cover.value = q?.cover ?? 1; if (q) u.top.value.set(q.top), u.hor.value.set(q.hor); u.dir.value.set(v(7), v(6), .35).normalize(); u.t.value = time * .004; const n = u.night.value = v(8);
    this.sun.color.copy(u.sun.value); this.sun.intensity = v(4) * 1.12 * (q?.sun ?? 1); this.sun.position.copy(u.dir.value).multiplyScalar(160); this.sun.target.position.set(0, 0, 0); this.hemi.intensity = v(5) * .84 * (q?.hemi ?? 1); this.hemi.color.copy(u.top.value).lerp(new THREE.Color('#fff'), .55);
    this.scene.fog.color.copy(u.hor.value).lerp(u.top.value, .2); this.night = night.value = n;
    M.lamp.emissiveIntensity = n * 5; M.build.emissiveIntensity = lamplight(n) * 1.15; for (let i = 1; i < 5; i++) M['bill' + i].emissiveIntensity = .1 + n * .7;
    if (Math.abs(f - this.last) > .012) { this.last = f; const s = new THREE.Scene(); s.add(this.dome); const r = this.pm.fromScene(s, 0, 1, 8000); this.scene.add(this.dome); this.rt?.dispose(); this.rt = r; this.scene.environment = r.texture; this.scene.environmentIntensity = .55; }
  }
}
