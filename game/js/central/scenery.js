import { weather } from '../weather.js';
import { lamplight } from '../daylight.js';
import { night as dark_ } from '../relief.js';
import * as THREE from 'three';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { M } from '../world.js';
import { Kit, NAME, SHIELD } from '../east/towns.js';
import { air } from '../east/eterrain.js';
import { height } from '../east/erelief.js';
import { getFlora } from './flora.js';
import { FOG, LAKE, SHEDS, SCREES, BASINS, RESORT, ORCHARDS, VILLAGES, WALLS } from './config.js';

const canvasTex = (w, h, draw, rep = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 3 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const speckle = (x, w, h, R, n, a) => { for (let i = 0; i < n; i++) { const v = R() < .5 ? 40 : 200; x.fillStyle = `rgba(${v},${v},${v - 8},${R() * a})`; x.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); } };
const stains = (x, w, h, R, n, hue) => { for (let i = 0; i < n; i++) { const px = R() * w, py = R() * h * .6, g = x.createLinearGradient(0, py, 0, py + 40 + R() * 160); g.addColorStop(0, `rgba(${hue},${.15 + R() * .4})`); g.addColorStop(1, `rgba(${hue},0)`); x.fillStyle = g; x.fillRect(px, py, 2 + R() * 14, 200); } };

const anchored = () => canvasTex(512, 256, (x, w, h, R) => {
  x.fillStyle = '#74736a'; x.fillRect(0, 0, w, h); speckle(x, w, h, R, 5000, .34); stains(x, w, h, R, 90, '34,34,26');
  for (let i = 0; i < w; i += 170) { x.fillStyle = 'rgba(30,28,24,.55)'; x.fillRect(i, 0, 3, h); }
  for (const py of [96]) for (let px = 45; px < w; px += 170) { x.fillStyle = 'rgba(20,18,14,.45)'; x.fillRect(px - 2, py + 4, 34, 40); x.fillStyle = '#8d8b81'; x.fillRect(px, py, 28, 34); x.fillStyle = '#45423b'; x.fillRect(px + 9, py + 11, 10, 10); }
});
const masonry = () => canvasTex(512, 256, (x, w, h, R) => {
  x.fillStyle = '#4b4c42'; x.fillRect(0, 0, w, h);
  for (let row = 0, y = 0; y < h; row++) { const bh = 30 + (row % 3) * 4; for (let px = -(row % 2) * 34; px < w;) { const bw = 46 + R() * 44, v = 92 + R() * 62; x.fillStyle = `rgb(${v},${v - 2},${v - 14})`; x.fillRect(px + 2, y + 2, bw - 4, bh - 4); px += bw; } y += bh; }
  speckle(x, w, h, R, 4000, .3); stains(x, w, h, R, 30, '30,44,20'); for (let i = 0; i < 150; i++) { x.fillStyle = `rgba(${50 + R() * 40},${80 + R() * 50},${24 + R() * 20},${.25 + R() * .5})`; x.beginPath(); x.ellipse(R() * w, h * (R() < .5 ? R() * .25 : R()), 3 + R() * 16, 2 + R() * 7, 0, 0, 6.3); x.fill(); }
});
const rubble = () => canvasTex(512, 512, (x, w, h, R) => {
  x.fillStyle = '#8d877b'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 3600; i++) { const v = 88 + R() * 105, px = R() * w, py = R() * h, r = 2 + R() * R() * 13; x.fillStyle = `rgb(${v},${v - 4},${v - 13})`; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * 1.047 + R() * .6, q = r * (.6 + R() * .7); x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q * .8); } x.fill(); }
});
const facade = (wall, trim) => canvasTex(128, 128, (x, w, h, R) => { x.fillStyle = wall; x.fillRect(0, 0, w, h); speckle(x, w, h, R, 400, .2); x.fillStyle = trim; x.fillRect(0, h - 14, w, 6); for (const px of [12, 72]) { x.fillStyle = '#2c3a44'; x.fillRect(px, 34, 44, 62); x.fillStyle = '#d9dcd8'; x.fillRect(px + 20, 34, 4, 62); x.fillRect(px, 62, 44, 4); } });
const corrugated = hex => canvasTex(128, 32, (x, w, h, R) => { x.fillStyle = hex; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 8) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i, 0, 3, h); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(i + 4, 0, 2, h); } speckle(x, w, h, R, 200, .25); });
const falls = () => canvasTex(128, 512, (x, w, h, R) => { for (let i = 0; i < 520; i++) { const px = w / 2 + (R() - .5) * w * (R() < .7 ? .55 : .95), py = R() * h; x.strokeStyle = `rgba(${225 + R() * 30},${235 + R() * 20},255,${.35 + R() * .65})`; x.lineWidth = 1 + R() * 3.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - .5) * 8, py + 20 + R() * 90); x.stroke(); } });

const hip = (K, x0, x1, z0, z1, y, h, color, inset = .28, flare = .35, ridge = '#b8692a') => {
  const ix = (x1 - x0) * inset, iz = (z1 - z0) * .42, A = [x0 - .5, y + flare, z1 + .5], B = [x1 + .5, y + flare, z1 + .5], C = [x1 + .5, y + flare, z0 - .5], D = [x0 - .5, y + flare, z0 - .5], E = [x0 + ix, y + h, z1 - iz], F = [x1 - ix, y + h, z1 - iz], G = [x1 - ix, y + h, z0 + iz], H = [x0 + ix, y + h, z0 + iz];
  const a = [x0 + .2, y, z1], b = [x1 - .2, y, z1], c = [x1 - .2, y, z0], d = [x0 + .2, y, z0];
  for (const q of [[a, b, B, A], [b, c, C, B], [c, d, D, C], [d, a, A, D], [A, B, F, E], [B, C, G, F], [C, D, H, G], [D, A, E, H], [E, F, G, H]]) K.quad(...q, color);
  K.box(x0 + ix, x1 - ix, y + h, y + h + .28, (z0 + z1) / 2 - .14, (z0 + z1) / 2 + .14, ridge);
};
const lion = (K, x, z, y) => { const c = '#e4e0d6'; K.box(x - .45, x + .45, y, y + .55, z - .55, z + .55, '#c9c5ba'); K.box(x - .28, x + .28, y + .55, y + 1.15, z - .35, z + .3, c); K.cyl(x, z + .28, y + 1.05, y + 1.6, .34, .27, c, 8); K.cyl(x, z + .28, y + 1.6, y + 1.8, .22, .08, c, 8); for (const u of [-.17, .17]) K.box(x + u - .09, x + u + .09, y + .55, y + 1, z + .32, z + .5, c); };

export default function (world) {
  const T = world.T, F = getFlora(), G = world.gorge, P = {};
  if (!M.road.userData.lit) M.road.userData.lit = true, M.road.color.multiplyScalar(1.18);
  const textured = (map, extra) => new THREE.MeshStandardMaterial({ map, roughness: .92, side: THREE.DoubleSide, ...extra });
  const wallM = textured(anchored()), ivyM = textured(masonry()), screeM = textured(rubble(), { flatShading: true }), shedM = textured(corrugated('#a8352a'), { roughness: .6, metalness: .25 }), tinM = textured(corrugated('#8c9296'), { roughness: .55, metalness: .3 });
  const fallM = new THREE.MeshBasicMaterial({ map: falls(), transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#f4fbff' });
  fallM.onBeforeRender = () => fallM.color.set('#f4fbff').multiplyScalar(1 - .85 * THREE.MathUtils.smoothstep(dark_.value, .4, 1));
  const panes = canvasTex(512, 512, (x, w, h, R) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (const px of [12, 72]) if (R() < .42) { x.fillStyle = R() < .8 ? '#ffc478' : '#cfe0ff'; x.fillRect(i * 128 + px, j * 128 + 34, 44, 62); x.fillStyle = '#000'; x.fillRect(i * 128 + px + 20, j * 128 + 34, 4, 62); x.fillRect(i * 128 + px, j * 128 + 62, 44, 4); } });
  panes.repeat.set(.25, .25);
  const facades = [['#d9d2c2', '#9c3b2e'], ['#c9b08c', '#6d4a32'], ['#e8e6de', '#2f6f6a'], ['#b7564a', '#e6d9bd']].map(([a, b]) => textured(facade(a, b), { emissive: '#ffffff', emissiveMap: panes, emissiveIntensity: 0 }));
  const headGeo = new THREE.BoxGeometry(1, 1, 1), headM = new THREE.MeshStandardMaterial({ color: '#8e8c82', roughness: .9 });
  const soil = new THREE.MeshStandardMaterial({ color: '#66653f', roughness: 1, side: THREE.DoubleSide });
  const bankM = textured(canvasTex(256, 256, (x, w, h, R) => { x.fillStyle = '#6d7a3c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const px = R() * w, py = R() * h, v = R(); x.strokeStyle = v < .12 ? '#9a9180' : v < .5 ? '#8a9448' : v < .8 ? '#57682c' : '#a59a5c'; x.lineWidth = 1 + R() * 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - .5) * 6, py + 4 + R() * 12); x.stroke(); } }));

  const sideOf = s => G.side(s);
  const meshY = (s, d) => { const p = T.pos(clamp(s, 0, T.length - 1), d, P); return world.land.meshY(p.x, p.z) ?? world.land.surface(p.x, p.z).h; };
  const ground = (s, d) => meshY(s, d) - T.roadY(clamp(s, 0, T.length - 1));
  const at_ = (s, side, e) => side > 0 ? T.width(s) + e : -e;
  const open = s => !T.inTunnel(s) && !T.inShed(s) && !T.onBridge(s);
  const within = (list, s) => list.find(z => s >= z[0] && s < z[1]);

  const basins = BASINS.map(([s, e, depth, name]) => { const side = sideOf(s), W = T.width(s), wide = 30, c = T.pos(s, side > 0 ? W + e + wide : -e - wide, {}), h = T.heading(s); return { s, side, e, wide, depth, name, x: c.x, z: c.z, y: T.roadY(s) - depth, fx: Math.sin(h), fz: -Math.cos(h) }; });
  for (const b of basins) world.shapers.push((x, z, h) => { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > 200 || Math.abs(dz) > 200) return h; const along = dx * b.fx + dz * b.fz, across = dx * b.fz - dz * b.fx, r = Math.hypot(along / 150, across / (b.wide + 14)); if (r >= 1.3) return h; const w = (1 - smooth(.8, 1.3, r)) * smooth(7, 17, T.near(x, z).dist); return lerp(h, Math.min(h, b.y - 7), w); });
  world.shapers.push((x, z, h) => { const q = T.near(x, z); if (q.dist > 70 || q.s < 95800 || q.s > 123500 || T.onBridge(q.s)) return h; const f = T.roadY(q.s) - 1.5 - Math.max(0, q.dist - 16) * .3; if (h >= f) return h; return lerp(h, f, (1 - smooth(42, 70, q.dist)) * smooth(95800, 96400, q.s) * (1 - smooth(122900, 123500, q.s))); });
  const resortRiver = s => s >= RESORT[0] - 150 && s < RESORT[1] + 150;
  world.shapers.push((x, z, h) => { const q = T.near(x, z); if (q.dist > 110 || !resortRiver(q.s)) return h; const p = T.pos(q.s, 0, P), d = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h), side = sideOf(RESORT[0]), e = side > 0 ? d - T.width(q.s) : -d; if (e < 16) return h; const w = smooth(16, 30, e) * (1 - smooth(85, 105, e)) * smooth(RESORT[0] - 150, RESORT[0], q.s) * (1 - smooth(RESORT[1], RESORT[1] + 150, q.s)); return lerp(h, Math.min(h, T.roadY(q.s) - 13), w); });

  const clear = (s, side) => {
    for (const b of basins) if (side === b.side && s > b.s - 230 && s < b.s + 90) return true;
    if (resortRiver(s) && side === sideOf(RESORT[0]) && noise(s / 60, 3.1) < .72) return true;
    if (s > 163320 && s < 163520 && side !== sideOf(s)) return true;
    if (s > 59950 && s < 60300 && side === -1) return true;
    if (side === -1 && (s > 112885 && s < 112945 || s > 123300 && s < 123500)) return true;
    if (side === sideOf(s) && (s > 108750 && s < 109900 || s > 112900 && s < 113450 || s > 118600 && s < 120100)) return noise(s / 70, 4.4) < .5;
    if (side === 1 && s > 79190 && s < 79430) return true;
    if (s > 107860 && s < 108110) return noise(s / 30, side) < .8;
    if (s > LAKE.from && s < LAKE.to && side === -1 && noise(s / 90, 7.7) < .66) return true;
    return side === 1 && s > 178200 && s < 178560;
  };
  const alpine = s => s > 95800 && s < 123500;
  const view = T.view; T.view = (s, side) => (alpine(s) ? side === T.valley(s) && noise(s / 90, side * 8.2) < .36 : view?.(s, side)) || clear(s, side);
  const orchard = (s, side) => { const z = within(ORCHARDS, s); return z && noise(s / 140, side * 3.3 + 40) < z[2] ? z : null; };
  const scree = (s, side) => SCREES.find(z => s >= z[0] && s < z[1] && side === (z[2] || -sideOf(s)));
  T.bare = (s, side) => !!orchard(s, side) || !!scree(s, side) || (resortRiver(s) || !!within(VILLAGES, s)) && noise(s / 45, side * 2.7) < .72;
  T.high = s => s > 92000 && s < 124000 || s > 160000 && s < 181000;

  const walls = (s, side) => {
    if (!open(s) || T.gorge(s) || side === sideOf(s) || orchard(s, side) || scree(s, side) || (world.townAt?.(s) ?? 'farm') !== 'farm') return null;
    const forced = within(WALLS, s); if (forced) return forced[2] === 'slope' ? [wallM, 6.5] : [ivyM, forced[2] === 'low' ? 2 : 3.6];
    if (s > 20000 && s < 45000) return noise(s / 140, side * 6.1) > .6 ? [ivyM, 2.4] : null;
    if (s > 95800 && s < 123500) return noise(s / 210, side * 4.4) > .62 ? [wallM, 6] : noise(s / 130, 9) > .7 ? [ivyM, 2.6] : null;
    if (s > 66000 && s < 95800 || s > 147900 && s < 156000) return noise(s / 170, side * 2.2) > .6 ? [ivyM, 3.2] : null;
    return null;
  };
  const wallHeight = (s, side) => { const w = walls(s, side); if (!w) return 0; const rise = ground(s, at_(s, side, 7)); if (within(WALLS, s)) return w[1]; return rise < 2.6 ? 0 : Math.min(w[1] * (.75 + noise(s / 45, 1.1) * .5), rise + 1.2); };
  world.ownWall = wallHeight;

  const places = [], put = (s, build) => places.push([s, build]);
  const local = (K, at, s, d, y, turn = 0) => { const p = at(s, d, T.roadY(clamp(s, 0, T.length - 1)) + y); K.at(p.x, p.y, p.z, -p.h + turn); return p; };
  const beside = (K, at, s, side, e, y, turn = side * Math.PI / 2) => local(K, at, s, at_(s, side, e), y, turn);
  const plaque = (K, x0, x1, y0, y1, z, name, bg = '#0b6b41') => { K.box(x0 - .15, x1 + .15, y0 - .15, y1 + .15, z - .16, z - .02, bg); K.face(x0, x1, y0, y1, z, '#ffffff', NAME(name), .4); };
  const sign = (s, name, side, bg) => put(s, (K, at) => { local(K, at, s, at_(s, side, 2.2), 0); K.box(-.07, .07, -1, 2.3, -.07, .07, '#8d9092'); plaque(K, -1.3, 1.3, 2.3, 3.15, .05, name, bg); });

  put(180765, (K, at) => {
    const s = 180765, W = T.width(s); local(K, at, s, W / 2, 0);
    const h = W / 2 + 3, red = '#b02a1e', gold = '#e0a41e', green = '#1f5a48';
    for (const x of [-h - 3.2, -h, h, h + 3.2]) { const top = Math.abs(x) > h ? 6.2 : 8.6; K.cyl(x, 0, -3, top, .42, .36, red, 10); K.box(x - .7, x + .7, -3, 1, -.7, .7, '#cfcabd'); K.cyl(x, 0, 1, 1.5, .55, .45, '#cfcabd', 8); }
    for (const [a, b, y] of [[-h, h, 8], [-h - 3.2, -h, 5.6], [h, h + 3.2, 5.6]]) { K.box(a, b, y - .9, y - .4, -.3, .3, red); K.box(a, b, y, y + .55, -.4, .4, green); for (let x = a + .4; x < b; x += .9) K.box(x, x + .45, y + .55, y + .95, -.6, .6, '#2a7a5c'); }
    plaque(K, -4, 4, 8.75, 10.05, .55, '東西橫貫公路', '#7a150f'); K.box(-4.6, 4.6, 8.55, 8.75, -.5, .5, gold);
    hip(K, -h + 1.2, h - 1.2, -1.1, 1.1, 10.4, 2.1, gold, .2, .7); hip(K, -h - .9, -h + 2.8, -.9, .9, 9.2, 1.5, gold, .25, .55);  hip(K, h - 2.8, h + .9, -.9, .9, 9.2, 1.5, gold, .25, .55);
    hip(K, -h - 4.2, -h - .4, -.8, .8, 6.9, 1.3, gold, .25, .5); hip(K, h + .4, h + 4.2, -.8, .8, 6.9, 1.3, gold, .25, .5);
  });

  const shrine = { s: 178545, side: 1 };
  put(shrine.s, (K, at, group, q) => {
    const { s, side } = shrine, D = G.depth(s), e = 8 + noise(s / 310, side * 9) * 13 + 9, turn = -side * Math.PI / 2;
    const p = beside(K, at, s, side, e, 11, turn), white = '#ffffff', roof = '#e08c1c', red = '#a52a20', stone = '#9d998c';
    K.box(-16, 16, -2.2, 0, -4, 4.5, stone); K.box(-16, 16, 0, .9, 4.2, 4.5, white); for (let x = -15.6; x <= 15.6; x += 2.6) K.box(x - .14, x + .14, 0, 1.15, 4.15, 4.55, white);
    for (const x of [-13.5, 13.5]) K.box(x - .9, x + .9, -D - 14, -2.2, -2.5, .8, '#77736a');
    for (const x of [-4.4, 4.4]) K.box(x - .5, x + .5, -D - 14, -2.2, -1, 1.2, stone); K.quad([-4, -5, 1.2], [4, -5, 1.2], [4, -2.2, 1.2], [-4, -2.2, 1.2], red); K.quad([-1.8, -5, 1.22], [1.8, -5, 1.22], [1.2, -3, 1.22], [-1.2, -3, 1.22], '#1c1a17');
    K.box(-11, -3, 0, 5.4, -3, 1.8, white); hip(K, -11.6, -2.4, -3.6, 2.6, 5.4, 2.4, roof); K.box(-9.4, -4.6, 7.4, 8.8, -2.2, .8, white); hip(K, -10, -4, -2.8, 1.4, 8.8, 2.1, roof);
    for (const x of [-10, -8, -6, -4]) K.box(x - .45, x + .45, .2, 3.2, 1.8, 1.92, x === -8 || x === -6 ? '#5a1c14' : '#38444c');
    for (const x of [-.4, 2.6]) for (const w of [-1.4, 1.4]) K.cyl(x, w, 0, 3.4, .18, .18, red, 8); hip(K, -1.2, 3.4, -2, 2, 3.4, 1.7, '#2b4a86', .3, .4, '#24406f');
    for (const x of [9.4, 12.6]) for (const w of [-1.4, 1.6]) K.cyl(x, w, 0, 4, .2, .2, red, 8); hip(K, 8.6, 13.4, -2.2, 2.4, 4, 2.3, roof, .42);
    const n = new THREE.Vector3(), r = new THREE.Vector3(); n.set(Math.sin(turn - p.h), 0, Math.cos(turn - p.h)); r.set(n.z, 0, -n.x);
    const sheet = (x, w, top, bot, z0, z1) => { const g = new THREE.BufferGeometry(), v = [], uv = [], ix = []; for (let i = 0; i <= 8; i++) { const t = i / 8, y = lerp(top, bot, t), z = lerp(z0, z1, Math.sqrt(t)), half = w * (.35 + t * .75) / 2; for (const k of [-1, 1]) v.push(p.x + r.x * (x + k * half) + n.x * z, p.y + y, p.z + r.z * (x + k * half) + n.z * z), uv.push((k + 1) / 2, t * (top - bot) / 14); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, fallM); m.renderOrder = 4; group.add(m); };
    const tufts = []; let G0 = rng(31); for (let i = 0; i < 90; i++) { const x = (G0() - .5) * 34, y = -3 - G0() * (D + 8), z = -3 + G0() * 2.5, a = Math.sin(turn - p.h), c = Math.cos(turn - p.h), size = 1.2 + G0() * 2.4, m = new THREE.Matrix4().compose(new THREE.Vector3(p.x + c * x + a * z, p.y + y, p.z - a * x + c * z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), G0() * 6.3), new THREE.Vector3(size, size * .8, size)); tufts.push(m); }
    const bush = new THREE.InstancedMesh(F.shrub, F.leaves, tufts.length); tufts.forEach((m, i) => bush.setMatrixAt(i, m)); bush.userData.shared = true; bush.computeBoundingSphere(); group.add(bush);
    for (const [x, w, top, bot, z0, z1] of [[0, 6.4, -3.2, -D - 13, 1, 9], [-.6, 3.4, -3.4, -D - 13, 1.6, 10], [6.5, 2.6, -2.4, -D - 13, 4.7, 9], [-6.8, 1.8, -2.4, -D - 13, 4.7, 8], [1.2, 1.4, 22, 0, -5.5, -4.2]]) sheet(x, w, top, bot, z0, z1);
    for (let k = 0; k < 9; k++) K.cyl((k - 4) * 1.1, 8 + (k % 3), -D - 13.5, -D - 12 + (k % 2), 1.6, .4, '#dfe9ea', 7);
  });

  for (const s of [166470, 166610]) put(s, (K, at) => {
    const W = T.width(s), red = '#c42420'; local(K, at, s, W / 2, 0);
    const h = W / 2 + 2.2;
    for (const u of [-1, 1]) { K.quad([u * (h + .9), -16, .7], [u * (h + .1), -16, .7], [u * (h - .5), 19, .5], [u * (h + .1), 19, .5], red); K.quad([u * (h + .9), -16, -.7], [u * (h + .1), -16, -.7], [u * (h - .5), 19, -.5], [u * (h + .1), 19, -.5], '#a11c18'); K.quad([u * (h + .9), -16, .7], [u * (h + .9), -16, -.7], [u * (h + .1), 19, -.5], [u * (h + .1), 19, .5], '#b01f1b'); K.quad([u * (h + .1), -16, .7], [u * (h + .1), -16, -.7], [u * (h - .5), 19, -.5], [u * (h - .5), 19, .5], red); K.box(u * (h - .2) - .5, u * (h - .2) + .5, 19, 19.5, -.7, .7, '#8e1612'); }
    K.box(-h + .2, h - .2, 12.6, 14.6, -.4, .4, red); for (const x of [-2.4, 0, 2.4]) K.box(x - .75, x + .75, 12.95, 14.25, .41, .47, '#e9e4d6');
    for (const x of [-h + .9, h - .9]) lion(K, x, s === 166470 ? -1.6 : 1.6, 0);
  });
  put(166540, (K, at) => {
    const A = 166470, B = 166610; K.at(0, 0, 0, 0);
    for (const side of [-1, 1]) {
      const Pt = (s, e, y) => { const p = at(s, at_(s, side, e), T.roadY(s) + y); return [p.x, p.y, p.z]; };
      for (const [tower, out] of [[A, -1], [B, 1]]) { for (let i = 1; i <= 4; i++) for (const off of [-.18, .18]) K.bar(Pt(tower, 2 + off, 18.6 - i * .5), Pt(tower - out * i * 16, 2 + off, -.2), .13, '#d42a24'); for (const off of [-.3, .3]) K.bar(Pt(tower, 2 + off, 18.8), Pt(tower + out * 28, 2 + off, -2), .24, '#d42a24'); }
      for (let s = A - 20; s < B + 20; s += 2.6) { K.bar(Pt(s, 1.3, -.1), Pt(s, 1.3, 1.35), .26, '#e9e6dd'); K.bar(Pt(s, 1.3, 1.35), Pt(s, 1.3, 1.6), .36, '#f6f4ec'); K.bar(Pt(s, 1.3, 1.05), Pt(s + 2.6, 1.3, 1.05), .14, '#e9e6dd'); K.bar(Pt(s, 1.3, .35), Pt(s + 2.6, 1.3, .35), .12, '#e9e6dd'); K.bar(Pt(s, 1.85, -1.6), Pt(s + 2.6, 1.85, -1.6), 1.1, '#b3221d'); }
    }
  });
  sign(166440, '慈母橋', -1);

  for (const s of [171985, 172026]) put(s, (K, at) => {
    const side = sideOf(s); local(K, at, s, at_(s, side, 1.9), 0);
    K.box(-.7, .7, -3, 2.6, -.7, .7, '#d9d5ca'); const ink = '#14161a', y = 2;
    K.quad([0, y + 3, 2.6], [1, y + 4.2, 0], [0, y + 5, -.8], [-1, y + 4.2, 0], ink); K.quad([-1, y + 4.2, 0], [0, y + 5, -.8], [1, y + 4.2, 0], [0, y + 3, 2.6], ink);
    for (const u of [-1, 1]) { const w = [[u * .5, y + 4.2, .3], [u * 2.3, y + 5.2, -.5], [u * 1.6, y + 4.7, -1], [u * .45, y + 4, -.6]]; K.quad(...w, ink); K.quad(...w.slice().reverse(), ink); }
    const tail = [[0, y + 4, -.8], [2.6, y + 3.8, -4.8], [0, y + 4.4, -2.8], [-2.6, y + 3.8, -4.8]]; K.quad(...tail, ink); K.quad(...tail.slice().reverse(), ink); K.cyl(0, .2, y + .6, y + 3.4, .4, .26, ink, 6);
  });
  put(171950, (K, at) => { const s = 171950, side = sideOf(s); K.at(0, 0, 0, 0); const Pt = (v, e, y) => { const p = at(v, at_(v, side, e), T.roadY(s) + y); return [p.x, p.y, p.z]; }; for (let i = 0; i < 8; i++) { const a = 172000 + i * 14, b = a + 14, e = 12 + i * 3.6; K.bar(Pt(a, e, 12), Pt(b, e + 3.6, 12), 1.4, '#8b887c'); K.bar(Pt(a, e, 13.3), Pt(b, e + 3.6, 13.3), .2, '#b5b2a6'); } for (const i of [2, 5]) { const v = 172000 + i * 14, e = 12 + i * 3.6; K.bar(Pt(v, e, -24), Pt(v, e, 11.4), 1.3, '#aaa79c'); } });
  for (const [s, name] of [[171420, '燕子口'], [171980, '靳珩橋'], [168100, '九曲洞'], [176700, '寧安橋'], [169900, '錐麓斷崖']]) sign(s, name, -sideOf(s));

  put(163515, (K, at) => {
    const s = 163515, side = sideOf(s); beside(K, at, s, side, 34, 0);
    K.cyl(0, 0, -40, 9, 12, 7, '#4d6a38', 10);
    for (let i = 0; i < 7; i++) { const r = 3.4 - i * .32, y = 9 + i * 3.1; K.cyl(0, 0, y, y + 2.3, r * .72, r * .7, '#efe6d2', 8); K.cyl(0, 0, y + 2.3, y + 3.1, r * 1.3, r * .55, '#c0521f', 8); }
    K.cyl(0, 0, 30.6, 34, .35, .02, '#d99a1e', 6);
  });
  put(163420, (K, at) => {
    const s = 163420, side = -sideOf(s); beside(K, at, s, side, 30, 0, -side * Math.PI / 2);
    K.box(-9, 9, -8, .2, -5, 4, '#aaa699'); K.box(-7, 7, .2, 4.4, -4, 1.4, '#f0e8d6'); for (let x = -6.4; x <= 6.4; x += 2.56) K.cyl(x, 2.2, .2, 4.4, .24, .24, '#b3241c', 8);
    hip(K, -7.6, 7.6, -4.4, 2.6, 4.4, 2.6, '#e0a21e'); K.box(-3.6, 3.6, 6.4, 8.2, -2.6, .4, '#f0e8d6'); hip(K, -4.4, 4.4, -3, .9, 8.2, 2.2, '#e0a21e');
  });
  put(163400, (K, at) => {
    const side = -sideOf(163400); K.at(0, 0, 0, 0);
    for (let s = 163330; s < 163520; s += 8) { const Pt = (v, e, y) => { const p = at(v, at_(v, side, e), T.roadY(v) + y); return [p.x, p.y, p.z]; }; K.quad(Pt(s, 2.4, .04), Pt(s + 8, 2.4, .04), Pt(s + 8, 9, .04), Pt(s, 9, .04), (s / 8 | 0) % 2 ? '#b9b2a2' : '#a9a293'); K.quad(Pt(s, 9, .03), Pt(s + 8, 9, .03), Pt(s + 8, 26, -.1), Pt(s, 26, -.1), '#6f7f45'); K.quad(Pt(s, 26, -.1), Pt(s + 8, 26, -.1), Pt(s + 8, 27, -12), Pt(s, 27, -12), '#8d8a7c'); }
    for (let s = 163345; s < 163510; s += 33) { const p = at(s, at_(s, side, 3.4), T.roadY(s)); K.at(p.x, p.y, p.z, -p.h); K.cyl(0, 0, 0, 7, .12, .08, '#c9ccd0', 6); K.box(-.7 * side, 0, 6.8, 7, -.1, .1, '#c9ccd0'); K.box(-side - .3, -side + .3, 6.7, 6.85, -.2, .2, '#f4eed8'); K.at(0, 0, 0, 0); }
  });
  put(163600, (K, at) => {
    const side = -sideOf(163600), a = 163560, b = 163660; K.at(0, 0, 0, 0);
    for (const e of [13, 21]) { const Pt = (s, y) => { const p = at(s, at_(s, side, e), T.roadY(a) + y); return [p.x, p.y, p.z]; }; for (let i = 0; i < 16; i++) { const t = i / 16, u = (i + 1) / 16, rise = v => 2 + Math.sin(v * Math.PI) * 13; K.bar(Pt(lerp(a, b, t), rise(t)), Pt(lerp(a, b, u), rise(u)), .7, '#eef0ee'); if (i) K.bar(Pt(lerp(a, b, t), 1.6), Pt(lerp(a, b, t), rise(t)), .2, '#e4e6e4'); K.bar(Pt(lerp(a, b, t), 1.4), Pt(lerp(a, b, u), 1.4), .9, '#d7d8d4'); K.bar(Pt(lerp(a, b, t), 2.8), Pt(lerp(a, b, u), 2.8), .12, '#e4e6e4'); } }
  });
  sign(163345, '天祥', sideOf(163345));
  put(163420, (K, at, group, q) => {
    const side = -sideOf(163420), list = [];
    for (let s = 163340, i = 0; s < 163520; s += 11, i++) { const e = 4.2 + (i % 3) * 3.6, p = at(s, at_(s, side, e), T.roadY(s)); K.at(p.x, p.y, p.z, -p.h); K.cyl(0, 0, -.5, 3.4, .22, .14, '#6a5540', 7); K.box(-.9, .9, 0, .35, -.9, .9, '#b9b4a6'); list.push([s, at_(s, side, e), T.roadY(s) + 3, 2.6 + (i % 4) * .35, 2.1 + (i % 3) * .3, 2.6 + (i % 4) * .35, i * 1.7, new THREE.Color().setScalar(.7 + (i % 3) * .12)]); }
    const m = q.inst(F.shrub, F.leaves, list); if (m) m.userData.shared = true;
  });

  put(79415, (K, at) => {
    const s = 79415; beside(K, at, s, 1, 15, 6, -Math.PI / 2);
    const red = '#a82a1e', white = '#f1eadb', gold = '#e0a21e';
    K.box(-17, 17, -14, .25, -9, 7.5, '#8b8577'); for (let y = -7; y < 0; y += 1.1) K.box(-17.05, 17.05, y, y + .12, -9.05, 7.55, '#5f5a4e'); for (let x = -14; x < 15; x += 4) K.box(x - .9, x + .9, -5, -2.4, 7.5, 7.6, '#3a342a');
    for (let f = 0; f < 3; f++) { const w = 15 - f * 2.4, y = .25 + f * 3.9; K.box(-w, w, y, y + 3.3, -6, 2 - f * .5, white); for (let x = -w + .6; x <= w - .5; x += (w * 2 - 1.2) / 9) K.cyl(x, 3 - f * .5, y, y + 3.3, .22, .22, red, 8); for (let x = -w + 2; x < w - 1; x += 2.9) K.box(x - .7, x + .7, y + .9, y + 2.5, 2.02 - f * .5, 2.1 - f * .5, '#3a2a22'); K.box(-w, w, y + .95, y + 1.1, 3.1 - f * .5, 3.2 - f * .5, red); hip(K, -w - .8, w + .8, -6.6, 3.8 - f * .5, y + 3.3, f === 2 ? 2.8 : .9, gold, f === 2 ? .3 : .1); }
    plaque(K, -3.4, 3.4, 4.3, 5.4, 3.4, '梨山賓館', '#7a150f');
  });
  sign(79330, '梨山', -1);
  for (const [s, side] of [[79180, -1], [66360, -1], [79700, 1]]) put(s, (K, at) => {
    local(K, at, s, at_(s, side, 2.6), 0, -side * Math.PI / 2);
    for (const x of [-3, 3]) { K.cyl(x, 0, -1, 5.4, .3, .26, '#a5261c', 8); K.box(x - .5, x + .5, -1, .6, -.5, .5, '#b8b2a4'); }
    K.box(-3.4, 3.4, 4.2, 4.9, -.25, .25, '#a5261c'); hip(K, -3.8, 3.8, -.8, .8, 5.3, 1.3, '#2c6a50', .25, .45, '#245844'); for (let x = -2.2; x <= 2.3; x += 1.1) K.cyl(x, .3, 3.3, 4.1, .34, .34, '#d8301f', 8); K.box(-.55, .55, .8, 3.1, .2, .5, '#20262c');
  });
  for (let i = 0; i < 9; i++) { const s = 79470 + i * 34; put(s, (K, at) => { const side = i % 2 ? 1 : -1; local(K, at, s, at_(s, side, 4.2), 0, -side * Math.PI / 2); K.box(-2.4, 2.4, -5, .1, -2.4, 1, '#98958a'); K.box(-2.2, 2.2, 2.3, 2.5, -1.8, 1.3, ['#c0392b', '#2a5796', '#2f7a4a', '#d8942a'][i % 4]); for (const x of [-2, 2]) K.box(x - .05, x + .05, .1, 2.3, .9, 1, '#777'); for (let x = -1.7; x <= 1.3; x += 1) { K.box(x, x + .8, .1, .8, -.2, .7, '#a9814f'); K.box(x + .05, x + .75, .8, .98, -.15, .65, i % 3 ? '#c8261c' : '#e0b41e'); } }); }

  put(108115, (K, at) => { const s = 108115; local(K, at, s, at_(s, 1, 3.4), 0); K.box(-2.2, 2.2, -3, .5, -1.4, 1.4, '#9d998d'); K.box(-.9, .9, .5, 4.6, -.3, .3, '#8a8578'); K.box(-1.1, 1.1, 4.6, 4.9, -.4, .4, '#6f6a5e'); plaque(K, -.78, .78, 2.6, 3.4, .33, '大禹嶺', '#7a150f'); });
  sign(108000, '合歡山', -1);
  put(108060, (K, at) => { const s = 108060, W = T.width(s); local(K, at, s, W / 2, 0); const h = W / 2 + 1.8; for (const x of [-h, h]) K.box(x - .25, x + .25, -1, 7.2, -.25, .25, '#8d9092'); K.box(-h, h, 6.9, 7.2, -.15, .15, '#8d9092'); plaque(K, -4.6, 4.6, 5.3, 6.9, .2, '大禹嶺'); });
  put(112915, (K, at) => {
    const s = 112915; local(K, at, s, -9.2, 0, Math.PI / 2);
    K.box(-13, 13, -9, .05, -8.5, 7.5, '#77746c');
    for (const x of [-7, 7]) for (const z of [-1, 3]) K.cyl(x, z, 0, 4.6, .22, .22, '#e8e8e4', 8);
    K.box(-9, 9, 4.6, 5.0, -3, 5, '#f4f4f0'); K.box(-9.05, 9.05, 5, 5.55, -3.05, 5.05, '#1c4f9c'); K.box(-9.05, 9.05, 5.55, 5.9, -3.05, 5.05, '#d2261e');
    for (const x of [-4, 0, 4]) { K.box(x - .4, x + .4, 0, 1.6, .6, 1.4, '#d2261e'); K.box(-.3 + x, .3 + x, .9, 1.4, 1.4, 1.46, '#22262a'); }
    K.box(-11, 4, 0, 3.6, -8, -5, '#d9d8d0'); for (let x = -10; x < 3; x += 2.4) K.box(x, x + 1.5, 1.2, 2.6, -4.98, -4.9, '#384a55'); K.box(-11.3, 4.3, 3.6, 3.95, -8.3, -4.7, '#8a8f92');
    K.box(9.6, 11.8, 0, 13, -.4, .4, '#8a3a2c'); for (let y = 13; y < 17; y += 1.3) K.cyl(10.7, 0, y, y + .2, .9, .9, '#b9bcc0', 6); K.box(10.55, 10.85, 13, 17.4, -.15, .15, '#8d9092'); plaque(K, 10.05, 11.35, 9, 9.9, .45, '關原', '#7a3326');
  });
  put(112840, (K, at) => { local(K, at, 112840, T.width(112840) + 2.6, 0, 0); for (const x of [-.5, .5]) K.box(x - .07, x + .07, -1, 2.6, -.07, .07, '#8d9092'); K.box(-.75, .75, 3, 4.5, -.12, .12, '#1c4f9c'); K.box(-.75, .75, 2.5, 3, -.12, .12, '#d2261e'); plaque(K, -.6, .6, 3.45, 4.15, .16, '關原', '#1c4f9c'); });
  put(123480, (K, at) => {
    const s = 123480; local(K, at, s, -8.5, 0);
    K.cyl(0, 0, -8, 4, 3.4, 2.3, '#6b4a34', 11); K.cyl(0, 0, 4, 26, 2.3, 1.1, '#765238', 11);
    for (let i = 0; i < 7; i++) { const a = i * 2.4; K.bar([0, 12 + i * 2, 0], [Math.cos(a) * 6, 14 + i * 2.2, Math.sin(a) * 6], .5, '#5e4330'); }
  });
  put(123480, (K, at, group, q) => { const m = new THREE.Mesh(F.conifers[1].needles, F.needles), p = at(123480, -8.5, T.roadY(123480) + 8); m.position.set(p.x, p.y, p.z); m.scale.set(2.3, 1.7, 2.3); m.userData.shared = true; group.add(m); });
  sign(123440, '碧綠神木', -1, '#5a3a22');

  put(33190, (K, at) => { const s = 33190, W = T.width(s); local(K, at, s, W / 2, 0); const h = W / 2 + 2.4; for (const x of [-h, h]) { K.box(x - 1.3, x + 1.3, -2, 8.6, -1, 1, '#b79a6c'); for (let y = .6; y < 8.6; y += .7) K.box(x - 1.33, x + 1.33, y, y + .08, -1.03, 1.03, '#8d7450'); } K.box(-h - 1.3, h + 1.3, 6.2, 8.9, -.7, .7, '#c2a675'); for (let y = 6.55; y < 8.9; y += .5) K.box(-h - 1.32, h + 1.32, y, y + .06, -.73, .73, '#96804f'); plaque(K, -4.4, 4.4, 7.35, 8.6, .8, '東西橫貫公路', '#5d4a2c'); plaque(K, -3, 3, 6.3, 7.15, .8, '谷關風景區', '#5d4a2c'); });
  weir(20380, '馬鞍壩'); weir(34780, '天輪壩'); weir(44915, '谷關');
  function weir(s, name) {
    put(s, (K, at) => {
      const b = basins.find(q => q.s === s); if (!b) return; const mid = b.e + b.wide, p = local(K, at, s, at_(s, b.side, mid), -b.depth), W = b.wide + 6, d = b.depth;
      K.box(-W, W, -16, -4, -2.6, 2.6, '#c3c0b4');
      for (let x = -W + 1.4; x <= W; x += 9) K.box(x - 1.4, x + 1.4, -16, d - 2.6, -4, 4, '#d3d0c4');
      for (let x = -W + 5.9; x < W - 3; x += 9) { K.box(x - 3.1, x + 3.1, -4, .6, -.4, .4, '#4c5a56'); K.box(x - 3.1, x + 3.1, .6, 1, -.5, .5, '#8d2f22'); K.quad([x - 2.6, -10, 10], [x + 2.6, -10, 10], [x + 2.6, -4, 2.7], [x - 2.6, -4, 2.7], '#eef6f6', undefined, .25); }
      K.box(-W - 1, W + 1, d - 2.6, d - 1.4, -3, 3, '#bab7aa'); for (let x = -W; x <= W; x += 2.2) K.box(x - .08, x + .08, d - 1.4, d - .3, -2.9, -2.75, '#8a2a20'); K.box(-W - 1, W + 1, d - .4, d - .25, -2.9, -2.75, '#8a2a20');
      for (const x of [-W + 3, W - 3]) { K.box(x - 2.6, x + 2.6, d - 1.4, d + 6, -3.2, 3.2, '#e4e0d4'); K.box(x - 3.1, x + 3.1, d + 6, d + 7, -3.7, 3.7, '#9c3b2e'); for (let y = d; y < d + 5; y += 2.4) K.box(x - 1.8, x + 1.8, y, y + 1.3, -3.28, -3.2, '#33424c'); }
      for (let x = -W + 5.9; x < W - 3; x += 9) { K.box(x - 1, x + 1, d - 1.4, d + 2.6, -1.4, 1.4, '#c6c3b8'); K.box(x - .8, x + .8, d + 2.6, d + 3.6, -1.2, 1.2, '#2a5796'); }
      plaque(K, -4, 4, d + .3, d + 1.8, -3.05, name);
    });
    put(s - 1, (K, at, group) => {
      const b = basins.find(q => q.s === s); if (!b) return;
      for (const [from, to, y] of [[-150, 0, b.y - 4.5], [0, 140, b.y + .5]]) { const v = [], uv = [], col = [], ix = []; let row = 0; for (let along = from; along <= to; along += (to - from) / 14) { for (let j = 0; j <= 6; j++) { const u = s + along, e = b.e - 2 + j / 6 * (b.wide * 2 + 8), p = at(u, at_(u, b.side, e), y); v.push(p.x, p.y, p.z); uv.push(u, e); col.push(j === 0 || j === 6 ? .5 : along > -30 && along < 0 && j > 0 ? .7 - (-along) / 45 : 0, Math.sin(j / 6 * Math.PI), 0); } if (row) for (let j = 0; j < 6; j++) { const a = (row - 1) * 7 + j, c = row * 7 + j; ix.push(a, c, a + 1, a + 1, c, c + 1); } row++; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, G.water); group.add(m); }
    });
  }

  put(60205, (K, at) => {
    const s = 60205, level = LAKE.y(T); beside(K, at, s, -1, LAKE.dam, level - T.roadY(s), -Math.PI / 2 + .35);
    const quad = (p0, p1, p2, p3, c) => { K.quad(p0, p1, p2, p3, c); K.quad(p3, p2, p1, p0, c); };
    for (let i = 0; i < 16; i++) { const a = (i - 8) / 8 * .9, b = (i - 7) / 8 * .9, Q = (t, y, back) => [Math.sin(t) * 110, y, 60 - Math.cos(t) * 60 - back]; quad(Q(a, -150, -12), Q(b, -150, -12), Q(b, 10, 0), Q(a, 10, 0), i % 2 ? '#d2cfc4' : '#c6c3b8'); quad(Q(a, 10, 0), Q(b, 10, 0), Q(b, 10, 9), Q(a, 10, 9), '#dedbd0'); quad(Q(a, -4, 9), Q(b, -4, 9), Q(b, 10, 9), Q(a, 10, 9), '#b0ada2'); quad(Q(a, 10, .4), Q(b, 10, .4), Q(b, 11.6, .4), Q(a, 11.6, .4), '#8a2a20'); quad(Q(a, 5, -.3), Q(b, 5, -.3), Q(b, 8, -.3), Q(a, 8, -.3), i % 2 ? '#4a5654' : '#c9c6ba'); if (i % 3 === 1) quad(Q(a, -150, -12.6), Q(b, -150, -12.6), Q(b, -8, -.6), Q(a, -8, -.6), '#8d897e'); }
    for (const x of [-30, 30]) { K.box(x - 3.5, x + 3.5, -8, 22, 1, 9, '#d8d5ca'); K.box(x - 4.2, x + 4.2, 22, 23.4, .2, 9.8, '#8a3a2c'); }
    plaque(K, -13, 13, 12, 17, 0, '德基水庫');
  });

  for (const [s0, s1] of SHEDS) put(s0, (K, at) => {
    K.at(0, 0, 0, 0);
    for (let s = s0; s < s1; s += 6) { const Pt = (v, side, e, y) => { const p = at(v, at_(v, side, e), T.roadY(v) + y); return [p.x, p.y, p.z]; }; for (const side of [-1, 1]) { K.bar(Pt(s, side, 1.7, -.5), Pt(s, side, 1.7, 5.6), .42, '#b0342a'); K.bar(Pt(s, side, 1.7, 5.2), Pt(s + 6, side, 1.7, 5.2), .34, '#b0342a'); K.bar(Pt(s, side, 1.7, 2.2), Pt(s + 6, side, 1.7, 5.2), .18, '#94291f'); } K.bar(Pt(s, -1, 1.7, 5.6), Pt(s, 1, 1.7, 5.6), .4, '#b0342a'); K.quad(Pt(s, -1, 2.4, 5.75), Pt(s + 6, -1, 2.4, 5.75), Pt(s + 6, 1, 2.4, 6.5), Pt(s, 1, 2.4, 6.5), (s / 6 | 0) % 2 ? '#a23026' : '#8f2b22'); }
  });
  for (const [s] of SHEDS) sign(s - 40, '谷關', -1, '#c76a10');

  const shield = (K, x, y) => K.face(x - .45, x + .45, y, y + .9, .06, '#ffffff', SHIELD('8'), .3);
  for (let s = 4000; s < T.length - 1000; s += 5000) put(s, (K, at) => { if (!open(s) || T.gorge(s)) return; local(K, at, s, T.width(s) + 2, 0); K.box(-.06, .06, -1, 1.9, -.06, .06, '#8d9092'); shield(K, 0, 1.7); });
  put(147960, (K, at) => { local(K, at, 147960, at_(147960, 1, 2.4), 0); for (const x of [-.6, .6]) K.box(x - .06, x + .06, -1, 1.6, -.06, .06, '#8d9092'); K.box(-.9, .9, 1.6, 5.2, -.05, .05, '#c8261c'); for (let y = 2; y < 5; y += .75) K.box(-.5, .5, y, y + .45, .06, .08, '#f4f1e8'); });

  const lods = new Set(), green = () => null;
  const ribbon = (mat, q, rows, uvf) => {
    const v = [], uv = [], ix = []; let prev = null, k = 0;
    for (const r of rows) { if (!r) { prev = null; continue; } for (const [s, d, y] of r.pts) { const p = q.at(s, d, y); v.push(p.x, p.y, p.z); uv.push(...uvf(s, d, y, p)); } if (prev !== null) for (let j = 0; j < r.pts.length - 1; j++) ix.push(prev + j, k + j, prev + j + 1, prev + j + 1, k + j, k + j + 1); prev = k; k += r.pts.length; }
    if (!ix.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; q.group.add(m);
  };

  function* build(q) {
    const { s0, s1, at, group } = q, here = places.filter(p => p[0] >= s0 && p[0] < s1);
    if (here.length) { const K = new Kit(); for (const [, f] of here) f(K, at, group, q); const m = K.mesh(false); if (m) group.add(m); yield; }

    for (const side of [-1, 1]) {
      const rows = [], ivy = [], heads = [], banks = [];
      const R = rng(q.i * 71 + side + 5);
      for (let s = s0; s <= s1 + .1; s += 4) {
        const v = Math.min(s, T.length - 1), w = walls(v, side), h = w ? wallHeight(v, side) : 0;
        rows.push(h ? { mat: w[0], pts: [[v, at_(v, side, 1.75), T.roadY(v) - .5], [v, at_(v, side, 1.95 + h * .12), T.roadY(v) + h], [v, at_(v, side, 2.5 + h * .12), T.roadY(v) + h + .05], [v, at_(v, side, 6), T.roadY(v) + Math.min(h - .3, ground(v, at_(v, side, 6)))]] } : null);
        banks.push(h && within(WALLS, v)?.[2] === 'slope' ? { pts: [[v, at_(v, side, 2.5 + h * .12), T.roadY(v) + h], [v, at_(v, side, 7), T.roadY(v) + h + 3.5 + noise(v / 17, 2) * 3], [v, at_(v, side, 12), T.roadY(v) + h + 7 + noise(v / 23, 8) * 5], [v, at_(v, side, 19), T.roadY(v) + Math.min(h + 4, ground(v, at_(v, side, 19))) - 2]] } : null);
        if (h && w[0] === ivyM) for (let t = 0; t < 5; t++) { if (R() > noise(v / 30, side * 3) * 1.1) continue; const y = t < 3 ? h - R() * h * .35 : R() * h, size = .35 + R() * .6; ivy.push([v + R() * 4, at_(v, side, 1.8 + y * .12), T.roadY(v) + y - size * .4, size * .5, size, size * 1.5, -T.heading(v), new THREE.Color().setHSL(.22 + R() * .08, .25, .6 + R() * .3)]); }
        if (h && w[0] === wallM && (s / 4 | 0) % 2 === 0) for (const f of [.35, .72]) heads.push([v + 2, at_(v, side, 1.83 + h * f * .12), T.roadY(v) + h * f, .26, .5, .5, -T.heading(v)]);
      }
      for (const mat of [wallM, ivyM]) ribbon(mat, q, rows.map(r => r?.mat === mat ? r : null), (s, d, y) => [s / (mat === wallM ? 8 : 4), (y - T.roadY(clamp(s, 0, T.length - 1))) / (mat === wallM ? 4 : 2)]);
      ribbon(bankM, q, banks, (s, d, y) => [s / 7, (Math.abs(d) + y) / 7]);
      const m = q.inst(F.shrub, F.leaves, ivy); if (m) m.userData.shared = true;
      { const m = q.inst(headGeo, headM, heads); if (m) m.userData.shared = true; }
      yield;
    }

    for (const z of SCREES) {
      if (s1 <= z[0] || s0 >= z[1]) continue;
      const a = Math.max(s0, z[0]), b = Math.min(s1, z[1]), rows = [], rocks = [], R = rng(q.i * 13 + 3);
      for (let s = a; s <= b + .1; s += 5) {
        const side = z[2] || -sideOf(s); if (!open(s)) { rows.push(null); continue; }
        const grow = Math.min(1, (s - z[0]) / 40, (z[1] - s) / 40), reach = (14 + noise(s / 23, 6.6) * 30) * Math.max(.05, grow), es = [1.9, 3.5, 6, 10, 16, 24, 34, 46].map(e => Math.min(e, reach));
        rows.push({ pts: es.map((e, i) => { const rise = Math.max(0, ground(s, at_(s, side, e))), slope = Math.min(rise, e * .75); return [s, at_(s, side, e), T.roadY(s) + (i === 0 ? -.3 : Math.max(slope, Math.min(e * .55, 16) * grow) + .15 + noise(s / 4, e / 3) * .5)]; }) });
        for (let t = 0; t < 3; t++) { const e = 2.3 + R() * R() * reach * .7, size = .25 + R() * R() * R() * 1.8, y = Math.max(Math.min(ground(s, at_(s, side, e)), e * .75), Math.min(e * .55, 16) * grow); rocks.push([s + R() * 5, at_(s, side, e), T.roadY(s) + Math.max(0, y), size, size * .7, size, R() * 6.3, new THREE.Color().setScalar(.3 + R() * .2)]); }
      }
      ribbon(screeM, q, rows, (s, d, y) => [s / 9, (Math.abs(d) + y) / 9]);
      const m = q.inst(G.boulder, G.stone, rocks); if (m) m.userData.shared = true;
      yield;
    }

    const R = rng(q.i * 523 + 11), trees = F.conifers.map(() => []), snags = [], fruit = [], scrub = [];
    const tint = () => { const v = .62 + R() * .5; return new THREE.Color(v * (.85 + R() * .25), v, v * (.85 + R() * .3)); };
    const free = (s, d, r) => { if (world.lot?.(s, d) || s < 0 || s > T.length - 1 || !open(s) || T.gorge(s) || world.townAt?.(s) && world.townAt(s) !== 'farm') return null; const p = T.pos(s, d, {}); if (world.roadDist(p.x, p.z) < r) return null; const y = world.land.meshY(p.x, p.z) ?? world.land.surface(p.x, p.z).h; return Math.abs(y - T.roadY(s)) > 70 ? null : y; };
    let count = 0;
    for (let s = s0; s < s1; s += 4.4) {
      const k = s / 1000, high = smooth(76, 92, k) * (1 - smooth(132, 150, k)), fir = smooth(95, 104, k) * (1 - smooth(118, 128, k));
      if (high > 0) for (const side of [-1, 1]) {
        if (orchard(s, side) || scree(s, side)) continue;
        const wall = walls(s, side);
        if (alpine(s)) for (let n = 0; n < 2; n++) {
          const e = (wall ? 6 : 2.4) + R() * (n ? 12 : 4), d = at_(s, side, e), v = s + R() * 4, y = free(v, d, 2), size = .8 + R() * 1.3; if (y === null || y - T.roadY(s) > 25 || y - T.roadY(s) < -25 || T.view(s, side) && y + size > T.roadY(s) + .8) continue;
          scrub.push([v, d, y - .3, size, size * (.7 + R() * .6), size, R() * 6.3, tint().multiplyScalar(.8)]);
        }
        for (let n = 0; n < (fir > .5 ? 5 : 3); n++) if (R() < high * (.3 + .6 * noise(s / 90, side * 7 + n))) {
          const e = (wall ? 7 : 3.6) + R() * R() * (n === 2 ? 120 : n > 2 ? 24 : 46), d = at_(s, side, e), y = free(s + R() * 4, d, 3); if (y === null) continue;
          const roll = R(), v = roll < .12 + fir * .2 ? 0 : roll < .5 ? 1 : roll < .78 ? 2 : 3, size = (.5 + R() * .7) * (e < 8 ? .62 : 1);
          if (T.view(s, side) && y + F.conifers[v].height * size > T.roadY(s) + 1) continue;
          if (R() < .06 + fir * .05) snags.push([s, d, y - .3, size, size, size, R() * 6.3]); else trees[v].push([s + R() * 2, d, y - .3, size, size * (.8 + R() * .5), size, R() * 6.3, tint()]);
        }
      }
      if (++count % 12 === 0) yield;
    }
    for (let v = 0; v < 4; v++) {
      if (!trees[v].length) continue; const c = F.conifers[v], near = [q.inst(c.trunk, F.bark, trees[v]), q.inst(c.needles, F.needles, trees[v])], far = q.inst(c.far, c.farMat, trees[v]);
      for (const m of [...near, far]) if (m) m.userData.shared = true;
      lods.add({ group, s: (s0 + s1) / 2, near, far });
      yield;
    }
    for (const [geo, mat, l] of [[F.snag, F.bark, snags], [F.shrub, F.leaves, scrub]]) { const m = q.inst(geo, mat, l); if (m) m.userData.shared = true; }

    for (const z of ORCHARDS) {
      if (s1 <= z[0] || s0 >= z[1]) continue;
      for (const side of [-1, 1]) for (const e of [5.5, 9.6, 13.8, 18.2, 23, 28.5, 34.5]) {
        const beds = [], risers = [];
        for (let s = Math.max(s0, z[0]); s <= Math.min(s1, z[1]) + .1; s += 3.3) {
          const d = at_(s, side, e), y = orchard(s, side) && world.roadDist(...(p => [p.x, p.z])(T.pos(s, d, P))) > 2.5 ? free(s, d, 2.5) : null;
          if (y === null || Math.abs(y - T.roadY(s)) > 22) { beds.push(null); risers.push(null); continue; }
          const front = at_(s, side, e - 1.5), back = at_(s, side, e + 1.5), fy = Math.min(y + .2, meshY(s, front) + .9);
          beds.push({ pts: [[s, front, fy], [s, d, y + .22], [s, back, meshY(s, back) + .15]] });
          risers.push({ pts: [[s, at_(s, side, e - 1.62), meshY(s, front) - .4], [s, front, fy]] });
          if (R() < .93) { const size = .8 + R() * .35; fruit.push([s + R() * .7, d + (R() - .5) * .8, y + .1, size, size * (.75 + R() * .3), size, R() * 6.3, tint()]); }
        }
        ribbon(soil, q, beds, (s, d) => [s / 4, d / 4]); ribbon(ivyM, q, risers, (s, d, y) => [s / 6, y / 3]);
        yield;
      }
    }
    for (const [geo, mat] of [[F.orchard.trunk, F.bark], [F.orchard.leaves, F.leaves]]) { const m = q.inst(geo, mat, fruit); if (m) m.userData.shared = true; }
  }

  function* resort(q) {
    const { s0, s1, at, group } = q, zones = [RESORT, ...VILLAGES].filter(z => s1 > z[0] && s0 < z[1]); if (!zones.length) return;
    const K = new Kit();
    const house = (s, side, e, w, depth, floors, mat, roof) => {
      const h = floors * 3.2, p = at(s, at_(s, side, e + depth / 2), T.roadY(s)), turn = -p.h - side * Math.PI / 2, g = new THREE.BoxGeometry(w, h, depth), uv = g.attributes.uv, n = g.attributes.normal;
      for (let i = 0; i < uv.count; i++) { const across = Math.abs(n.getX(i)) > .5 ? depth : w; if (Math.abs(n.getY(i)) < .5) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(across / 6)), uv.getY(i) * floors); else uv.setXY(i, .02, .02); }
      const kx = Math.round(Math.abs(p.x * .37 + p.z * .11)) % 4, ky = Math.round(Math.abs(p.z * .29 + p.x * .07)) % 4; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + kx, uv.getY(i) + ky);
      const m = new THREE.Mesh(g, mat); m.position.set(p.x, p.y + h / 2 - .1, p.z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; group.add(m);
      K.at(p.x, p.y, p.z, turn); K.box(-w / 2, w / 2, -12, 0, -depth / 2, depth / 2, '#8f8b80'); K.quad([-w / 2 - .4, h, depth / 2 + .7], [w / 2 + .4, h, depth / 2 + .7], [w / 2 + .4, h + 1.7, 0], [-w / 2 - .4, h + 1.7, 0], roof); K.quad([-w / 2 - .4, h + 1.7, 0], [w / 2 + .4, h + 1.7, 0], [w / 2 + .4, h, -depth / 2 - .7], [-w / 2 - .4, h, -depth / 2 - .7], roof);
      for (const x of [-w / 2 - .02, w / 2 + .02]) K.quad([x, h, depth / 2], [x, h, -depth / 2], [x, h + 1.7, 0], [x, h + 1.7, 0], '#b8b2a2');
    };
    let R = rng(q.i * 37 + 1);
    for (const z of zones) for (let s = Math.ceil(Math.max(s0, z[0]) / 17) * 17; s < Math.min(s1, z[1]); s += 17) {
      const river = sideOf(z[0]);
      if (!open(s) || Math.abs(s - 33190) < 30) continue; R = rng(s * 3 + 7);
      if (R() < .85) { const big = z === RESORT && R() < .2; house(s, -river, big ? 8 : 3.6 + R() * 2, big ? 15 : 8 + R() * 6, big ? 12 : 8, big ? 4 + (R() * 3 | 0) : 1 + (R() * 2 | 0), facades[R() * 4 | 0], ['#8a3a2c', '#5d6c74', '#2f6a58', '#8d8f8c'][R() * 4 | 0]); }
      if (R() < .25) house(s + 8, river, 3.4, 7 + R() * 3, 6, 1, facades[R() * 4 | 0], '#7b8084');
      if (R() < .6) { const p = at(s + 5, at_(s + 5, -river, 2.2), T.roadY(s)); K.at(p.x, p.y, p.z, -p.h); K.box(-.06, .06, 0, 3.6, -.06, .06, '#777'); K.box(-.35, .35, 1.6, 3.5, -.08, .08, R() < .5 ? '#c4271d' : '#e8e2d0'); }
    }
    const m = K.mesh(true); if (m) group.add(m);
    yield;
    if (s1 <= RESORT[0] || s0 >= RESORT[1]) return;
    const river = sideOf(RESORT[0]), v = [], uv = [], col = [], ix = []; let row = 0;
    for (let s = s0; s <= s1 + .1; s += 8) { for (let j = 0; j <= 5; j++) { const u = Math.min(s, T.length - 1), e = 34 + j * 9 + noise(u / 90, 2) * 6, p = at(u, at_(u, river, e), T.roadY(u) - 11.6); v.push(p.x, p.y, p.z); uv.push(u, e); col.push(j === 0 || j === 5 ? .55 : noise(u / 11, j) > .72 ? .7 : .05, Math.sin(j / 5 * Math.PI), 0); } if (row) for (let j = 0; j < 5; j++) { const a = (row - 1) * 6 + j, c = row * 6 + j; river > 0 ? ix.push(a, a + 1, c, a + 1, c + 1, c) : ix.push(a, c, a + 1, a + 1, c, c + 1); } row++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const w = new THREE.Mesh(g, G.water); group.add(w);
  }

  const CLOUD = [[96, 2230], [101, 2255], [105, 2340], [108.5, 2400], [112.5, 2250], [117.5, 2290], [120.5, 2220], [123, 2080]];
  world.layers.push({
    *build(q) { yield* build(q); yield* resort(q); },
    update(dt, st) {
      if (!st.scene) return;
      const k = st.s / 1000, low = /dawn|pm/.test(weather.time) ? 1 : 0, amount = smooth(low ? 86 : 96, low ? 92 : 104, k) * (1 - smooth(low ? 130 : 119, low ? 136 : 123, k)), L = CLOUD.findIndex(q => q[0] > k), c0 = CLOUD[Math.max(0, L < 0 ? CLOUD.length - 2 : L - 1)], c1 = CLOUD[L < 0 ? CLOUD.length - 1 : Math.max(1, L)], level = lerp(c0[1], c1[1], clamp((k - c0[0]) / (c1[0] - c0[0]), 0, 1));
      for (const m of facades) m.emissiveIntensity = lamplight(dark_.value) * 1.1;
      air.uOrg.value.set(st.o.x, st.o.y, st.o.z); air.uTime.value = st.clock % 3600; air.uSea.value = amount > 0 ? low ? T.roadY(st.s) - 175 : level : -1e6; air.uLow.value = low; air.uAmount.value = amount * .45;
      air.uHaze.value = .22 + .7 * smooth(60, 80, k) * (1 - smooth(140, 158, k)); air.uLake.value = st.s > LAKE.from && st.s < LAKE.to ? LAKE.y(T) : -1e6;
      air.uCrag.value = smooth(148, 163, k);
      let i = 0; while (i < FOG.length - 2 && k > FOG[i + 1][0]) i++; const a = FOG[i], b = FOG[i + 1], t = clamp((k - a[0]) / (b[0] - a[0]), 0, 1); st.scene.fog.near = a[1] * (b[1] / a[1]) ** t; st.scene.fog.far = a[2] * (b[2] / a[2]) ** t;
      for (const l of lods) { if (!l.group.parent) { lods.delete(l); continue; } const d = l.s - st.s, close = d < 340 && d > -220; for (const m of l.near) if (m) m.visible = close; if (l.far) l.far.visible = !close; }
    },
    dispose() { lods.clear(); air.uSea.value = air.uLake.value = -1e6; air.uCrag.value = 0; },
  });
}
