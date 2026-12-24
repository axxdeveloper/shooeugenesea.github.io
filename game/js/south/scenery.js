import * as THREE from 'three';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { M } from '../world.js';
import { Kit, NAME, SHIELD } from '../east/towns.js';
import { air } from '../east/eterrain.js';
import { height } from '../east/erelief.js';
import { cliffMat } from '../east/verge-e.js';
import { getFlora } from '../central/flora.js';
import { FOG, SIGHTS, SUSPENSION, UNSURE } from './config.js';

const RIVERS = [[20700, 22900, 7, 1], [35500, 53500, 9, 1], [53500, 68500, 8, 1], [139800, 145800, 8, 2], [153500, 162600, 8, 1]];
const CUTS = [[53500, 68000, 14, .45, .6, .52], [72500, 76900, 16, .34, .45, .45], [76900, 78050, 30, .36, .12, 0], [78050, 86000, 18, .34, .45, .48], [101500, 104100, 14, .55, .25, .42], [104990, 107500, 20, .68, .12, .3], [116000, 129000, 10, .6, .4, .62], [139000, 145200, 46, .3, .2, 0], [145200, 153500, 34, .5, .45, .38]];
const SHADE = [[85100, 85700], [111700, 115800]], TALL = [140930, 141360], GALLERY = [154680, 154930], MURAL = [52750, 52880], RED = [68000, 112000];
const SCREES = [[43800, 43960], [47000, 47160], [94900, 95130], [56200, 56460], [62900, 63060], [105250, 105600], [106100, 106520], [108080, 108360], [110300, 110520], [118480, 118660], [120420, 120590]];
const CLOUD = [[93, 2000], [101, 2180], [105, 2360], [109.5, 2250], [115, 1950], [122, 1750]];

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 3 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const rubble = () => canvasTex(512, 512, (x, w, h, R) => {
  x.fillStyle = '#9a988f'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 3600; i++) { const v = 105 + R() * 115, px = R() * w, py = R() * h, r = 2 + R() * R() * 13; x.fillStyle = `rgb(${v},${v - 2},${v - 8})`; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * 1.047 + R() * .6, q = r * (.6 + R() * .7); x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q * .8); } x.fill(); x.strokeStyle = 'rgba(40,38,32,.45)'; x.stroke(); }
});
const netTex = () => canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(96,128,100,1)'; x.lineWidth = 4.5; for (let i = -w; i < w * 2; i += 21.3) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); } x.fillStyle = 'rgba(150,158,150,1)'; x.fillRect(0, 0, 3, h); });

const hip = (K, x0, x1, z0, z1, y, h, color, ridge = color) => {
  const ix = (x1 - x0) * .24, iz = (z1 - z0) * .42, A = [x0 - .5, y, z1 + .5], B = [x1 + .5, y, z1 + .5], C = [x1 + .5, y, z0 - .5], D = [x0 - .5, y, z0 - .5], E = [x0 + ix, y + h, z1 - iz], F = [x1 - ix, y + h, z1 - iz], G = [x1 - ix, y + h, z0 + iz], H = [x0 + ix, y + h, z0 + iz];
  for (const q of [[A, B, F, E], [B, C, G, F], [C, D, H, G], [D, A, E, H], [E, F, G, H]]) K.quad(...q, color);
  K.box(x0 + ix, x1 - ix, y + h, y + h + .25, (z0 + z1) / 2 - .14, (z0 + z1) / 2 + .14, ridge);
};
const gable = (K, x0, x1, z0, z1, y, h, color, end) => {
  const m = (z0 + z1) / 2, a = x0 - .5, b = x1 + .5;
  K.quad([a, y, z1 + .6], [b, y, z1 + .6], [b, y + h, m], [a, y + h, m], color); K.quad([b, y, z0 - .6], [a, y, z0 - .6], [a, y + h, m], [b, y + h, m], color);
  for (const x of [x0, x1]) { K.quad([x, y, z1], [x, y, z0], [x, y + h, m], [x, y + h, m], end); K.quad([x, y, z0], [x, y, z1], [x, y + h, m], [x, y + h, m], end); }
};

export default function (world) {
  const T = world.T, F = getFlora(), P = {};
  if (!M.road.userData.lit) M.road.userData.lit = true, M.road.color.multiplyScalar(1.18);
  const rockM = cliffMat(), screeM = new THREE.MeshStandardMaterial({ map: rubble(), roughness: .95, side: THREE.DoubleSide, flatShading: true });
  const redM = new THREE.MeshLambertMaterial({ color: '#b8412f', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const netM = new THREE.MeshLambertMaterial({ map: netTex(), transparent: false, alphaTest: .4, side: THREE.DoubleSide });
  const at_ = (s, side, e) => side > 0 ? T.width(s) + e : -e;
  const isNet = (s, side) => (s >= 72500 && s < 86000) && noise(s / 60, side * 9.1) > .25;
  const point = (s, side, e, o = {}) => T.pos(clamp(s, 0, T.length - 1), at_(s, side, e), o);
  const open = s => !T.inTunnel(s) && !T.inShed(s) && !T.onBridge(s);
  const within = (list, s) => list.find(z => s >= z[0] && s < z[1]);

  const chunk = (size, f) => { const seen = new Map(), get = k => { let v = seen.get(k); if (v === undefined) seen.set(k, v = f(clamp(k * size, 0, T.length - 1))); return v; }; return s => { const u = s / size, k = Math.floor(u); return lerp(get(k), get(k + 1), u - k); }; };
  const probe = (s, side, list, f) => list.map(e => { point(s, side, e, P); return height(P.x, P.z); }).reduce(f);
  const lean = chunk(100, s => clamp((probe(s, -1, [30, 60, 100, 160], (a, b) => a + b) - probe(s, 1, [30, 60, 100, 160], (a, b) => a + b)) / 80, -1, 1));
  const floor = chunk(200, s => Math.min(...[-1, 1].map(side => probe(s, side, [30, 60, 100, 150, 220, 300, 380], (a, b) => Math.min(a, b)))));
  T.valley = s => lean(s - 150) + lean(s) * 1.5 + lean(s + 150) >= 0 ? 1 : -1;

  for (const b of SUSPENSION) { const a = point(b.s, b.side, b.e0, {}), c = point(b.s, b.side, b.e1, {}); b.L = Math.hypot(c.x - a.x, c.z - a.z); b.x = a.x; b.z = a.z; b.ux = (c.x - a.x) / b.L; b.uz = (c.z - a.z) / b.L; }
  const lidao = UNSURE.lidao, village = point(lidao.s, lidao.side, lidao.e, {}); village.y = height(village.x, village.z);
  const far = (x, z) => Math.hypot(x - village.x, z - village.z);

  const pads = [[28945, 1, 17, 17], [93150, 1, 24, 18], [68690, -1, 28, 18], [142712, -1, 16, 16], [166880, 1, 20, 18], [167215, -1, 26, 22]].map(([s, side, e, r]) => ({ ...point(s, side, e, {}), r, y: T.roadY(s) - .1 }));
  world.shapers.push((x, z, h) => {
    for (const a of pads) if (Math.abs(x - a.x) < a.r + 14 && Math.abs(z - a.z) < a.r + 14) h = lerp(h, a.y, 1 - smooth(a.r, a.r + 14, Math.hypot(x - a.x, z - a.z)));
    const d = far(x, z);
    if (d < lidao.r && T.near(x, z).dist > 55) h = lerp(h, village.y + (h - village.y) * .08, 1 - smooth(lidao.r * .65, lidao.r, d));
    for (const b of SUSPENSION) {
      const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > 220 || Math.abs(dz) > 220) continue;
      const along = dx * b.ux + dz * b.uz, across = Math.abs(dx * b.uz - dz * b.ux);
      const w = smooth(0, 16, Math.min(along - 3, b.L - 3 - along)) * (1 - smooth(30, 80, across));
      if (w > 0) h = Math.min(h, lerp(h, T.roadY(b.s) - b.deep, w));
    }
    return h;
  });

  world.paint.push((w, x, z, h, slope, s) => {
    const k = s / 1000, set = (a, b, c, d) => { w[0] = a; w[1] = b; w[2] = c; w[3] = d; };
    if (far(x, z) < lidao.r * .85 && slope < .3) return set(1, 0, 0, 0);
    const r = within(RIVERS, s);
    if (r && slope < .3 && h < floor(s) + r[2] && h < T.roadY(s) - 3) return set(0, 0, 0, r[3] === 2 && h < floor(s) + 2.5 ? 2 : 1);
    if (k > 161 && slope < .14) return set(1, 0, 0, 0);
    if (k < 9 && slope < .1) return set(.85, w[1], .2, 0);
    if (slope > (k > 55 && k < 66 ? .42 : .6)) {
      const scar = noise(x / 60, z / 60 + h / 45) * .72 + noise(x / 14, h / 30) * .28, limit = k > 101 && k < 111 ? .52 : k > 55 && k < 66 ? .45 : k > 36 && k < 101 ? .7 : k > 139 && k < 153 ? .55 : .9;
      if (scar > limit) set(0, 0, w[2] * .15, -1);
    }
  });

  const sideOf = s => T.valley(s);
  const sighted = (s, side) => SIGHTS.some(q => s > q.s - 170 && s < q.s + 30 && side === (q.side === '左' ? -1 : 1));
  const view = T.view; T.view = (s, side) => view?.(s, side) || sighted(s, side) || side === sideOf(s) && noise(s / 90, side * 8.2) < (within(RIVERS, s) ? .66 : s > 86000 && s < 130000 ? .62 : .4);
  const mango = (s, side) => { const z = within(UNSURE.mango, s); return z && noise(s / 150, side * 3.3 + 40) < z[2] && (world.townAt?.(s) ?? 'farm') === 'farm' ? z : null; };
  const scree = s => SCREES.find(z => s >= z[0] && s < z[1]);
  T.bare = (s, side) => s > TALL[0] && s < TALL[1] || !!mango(s, side) || s > 161200 && noise(s / 70, side * 2.7) < .82 || !!scree(s) && side !== sideOf(s) || sighted(s, side) && noise(s / 25, side) < .75;
  world.ownWall = (s, side) => isNet(s, side) && side !== sideOf(s) || side > 0 && s > 28880 && s < 28975 ? .05 : 0;
  T.high = s => s > 101000 && s < 110500;

  const meshY = (s, d) => { const p = T.pos(clamp(s, 0, T.length - 1), d, P); return world.land.meshY(p.x, p.z) ?? world.land.surface(p.x, p.z).h; };
  const ground = (s, side, e) => meshY(s, at_(s, side, e)) - T.roadY(clamp(s, 0, T.length - 1));

  const places = [], put = (s, build) => places.push([s, build]);
  const local = (K, at, s, d, y, turn = 0) => { const p = at(s, d, T.roadY(clamp(s, 0, T.length - 1)) + y); K.at(p.x, p.y, p.z, -p.h + turn); return p; };
  const beside = (K, at, s, side, e, y, turn = side * Math.PI / 2) => local(K, at, s, at_(s, side, e), y, turn);
  const plaque = (K, x0, x1, y0, y1, z, name, bg = '#0b6b41', ink = '#ffffff') => { K.box(x0 - .15, x1 + .15, y0 - .15, y1 + .15, z - .16, z - .02, bg); K.face(x0, x1, y0, y1, z, ink, NAME(name), .4); };
  const sign = (s, name, side, bg) => put(s, (K, at) => { local(K, at, s, at_(s, side, 2.2), 0); const half = Math.max(1.3, name.length * .32); K.box(-.07, .07, -1, 2.3, -.07, .07, '#8d9092'); plaque(K, -half, half, 2.3, 3.15, .05, name, bg); });

  for (const [s, name, side, bg] of [[140, '南橫公路', 1], [1350, '玉井', 1], [9300, '南化', 1], [21080, '甲仙', 1], [35700, '荖濃', 1], [41600, '寶來', 1], [52700, '桃源', 1], [54690, '勤和橋', 1, '#24508a'], [60230, '拉法阿勒吊橋', -1, '#6a4a2c'], [68380, '梅山口', 1], [85560, '禮觀', 1], [88420, '中之關', -1, '#6a4a2c'], [93020, '天池', 1], [104040, '大關山隧道', 1], [111700, '向陽', 1], [128600, '摩天', 1], [132700, '利稻', 1], [140300, '霧鹿', 1], [142560, '天龍吊橋', -1, '#6a4a2c'], [154800, '新武', 1], [160860, '初來', 1], [166300, '池上', 1]]) sign(s, name, side, bg);

  put(300, (K, at) => { local(K, at, 300, at_(300, -1, 3.4), 0); K.box(-.25, .25, -1, 2.4, -.25, .25, '#6d8a3a'); K.cyl(0, 0, 2.4, 3.5, .5, 1.15, '#d23a1e', 10); K.cyl(0, 0, 3.5, 4.7, 1.15, .8, '#e9772a', 10); K.cyl(0, 0, 4.7, 5.1, .8, .15, '#e9772a', 10); K.box(-.1, .1, 5.1, 5.8, -.1, .1, '#5a4630'); K.box(0, .9, 5.5, 5.62, -.3, .3, '#3f7a34'); });

  put(21200, (K, at) => {
    K.at(0, 0, 0, 0); const white = '#dcd9e6';
    const Pt = (s, side, e, y) => { const p = at(s, at_(s, side, e), T.roadY(s) + y); return [p.x, p.y, p.z]; };
    for (const [a, b, H] of [[21224, 21392, 27], [21392, 21512, 19]]) {
      const up = s => .3 + Math.sin((s - a) / (b - a) * Math.PI) * H;
      for (const side of [-1, 1]) {
        for (let s = a; s < b - .1; s += (b - a) / 24) K.bar(Pt(s, side, 1.6, up(s)), Pt(s + (b - a) / 24, side, 1.6, up(s + (b - a) / 24)), 1.25, white);
        for (let s = a + 8; s < b - 4; s += 8) K.bar(Pt(s, side, 1.6, -.2), Pt(s, side, 1.6, up(s)), .12, '#b9bcc4');
        K.bar(Pt(a, side, 1.6, -.3), Pt(b, side, 1.6, -.3), .7, white);
      }
      for (let s = a + 12; s < b - 8; s += 12) if (up(s) > 8) K.bar(Pt(s, -1, 1.6, up(s)), Pt(s, 1, 1.6, up(s)), .55, white);
    }
    for (const s of [21224, 21392, 21512]) for (const side of [-1, 1]) K.bar(Pt(s, side, 1.2, -22), Pt(s, side, 1.2, -.6), 1.9, '#b9b4a8');
  });
  for (const [s, side] of [[21196, -1], [21196, 1], [21540, -1], [21540, 1]]) put(s, (K, at) => {
    local(K, at, s, at_(s, side, 4), 0); K.box(-1.3, 1.3, -3, 1, -1.3, 1.3, '#b9b4a8');
    K.cyl(0, 0, 1, 2, .6, 1.25, '#7b5a84', 10); K.cyl(0, 0, 2, 3.6, 1.25, .9, '#8a6a90', 10); K.cyl(0, 0, 3.6, 4.4, .9, .3, '#a888a8', 10);
    for (const u of [-1, 1]) { K.bar([0, 4.2, 0], [u * .7, 5.6, 0], .12, '#4f7a38'); K.quad([u * .2, 5.4, -.7], [u * 1.9, 5.9, 0], [u * .2, 5.4, .7], [u * .5, 5.5, 0], '#4f8a3a'); K.quad([u * .5, 5.5, 0], [u * .2, 5.4, .7], [u * 1.9, 5.9, 0], [u * .2, 5.4, -.7], '#4f8a3a'); }
  });

  const temple = (K, wall, roof) => {
    K.box(-11, 11, -9, 0, -6, 5, '#9d998c'); for (let x = -10.6; x <= 10.6; x += 2.1) K.box(x - .12, x + .12, 0, 1.1, 4.6, 5, '#eeeae0'); K.box(-11, 11, 1.1, 1.3, 4.6, 5, '#eeeae0');
    K.box(-8, 8, 0, 5.2, -4.5, 0, wall); for (let x = -7.6; x <= 7.7; x += 3.04) K.cyl(x, 2.4, 0, 5.2, .28, .28, '#b3241c', 8);
    for (const x of [-4.6, 0, 4.6]) K.box(x - 1.1, x + 1.1, .1, 3.6, .02, .08, '#5a1c14'); K.box(-8.2, 8.2, 4.4, 5.2, 2.2, 2.7, '#7a150f');
    hip(K, -9, 9, -5, 3, 5.2, 2.4, roof, '#c0521f'); K.box(-4.5, 4.5, 7, 8.6, -3, .6, wall); hip(K, -5.4, 5.4, -3.6, 1.2, 8.6, 2.2, roof, '#c0521f');
  };
  put(28945, (K, at) => { beside(K, at, 28945, 1, 13, .2, .8); temple(K, UNSURE.templeWall, UNSURE.templeRoof); plaque(K, -2.4, 2.4, 5.6, 6.7, 3.2, '白雲寺', '#7a150f', '#f4d06a'); });
  put(93150, (K, at) => { beside(K, at, 93150, 1, 20, .8, .8); temple(K, '#f1ece0', '#e08c1c'); plaque(K, -2.4, 2.4, 5.6, 6.7, 3.2, '長青祠', '#7a150f', '#f4d06a'); });
  put(93150, (K, at, group) => { for (const [e, ds, k] of [[13, -20, 1], [13, 20, .9], [30, -26, 1.2], [34, 8, 1.1], [30, 28, 1]]) { const c = F.conifers[1], p = at(93150 + ds, at_(93150, 1, e), T.roadY(93150) - .5); for (const [g, m] of [[c.trunk, F.bark], [c.needles, F.needles]]) { const q = new THREE.Mesh(g, m); q.position.set(p.x, p.y, p.z); q.scale.setScalar(k); q.userData.shared = true; group.add(q); } } });

  put(68690, (K, at) => {
    beside(K, at, 68690, -1, 24, 1.2);
    K.box(-13, 13, -10, 0, -10, 2, '#8e8a80'); for (let i = 0; i < 6; i++) K.box(-5 - i * .1, 5 + i * .1, -10, -.25 * i, 2, 2.6 + i * .7, '#b4afa4');
    K.box(-11, 11, 0, 4.6, -8, -1, '#a59c8c'); for (let y = .5; y < 4.6; y += .7) K.box(-11.05, 11.05, y, y + .08, -8.05, -.95, '#6f685c');
    for (let x = -9; x <= 9; x += 3.6) K.box(x - 1, x + 1, 1, 3.4, -1, -.92, '#2c3a44');
    gable(K, -11, 11, -8, -1, 4.6, 3, '#5b6166', '#8a7a62'); K.box(-3, 3, 0, 4.2, -1, 1.2, '#b7ad9a'); gable(K, -3, 3, -3, 1.2, 4.2, 1.8, '#5b6166', '#8a7a62');
    plaque(K, -3.6, 3.6, 4.4, 5.5, 1.9, '梅山遊客中心', '#4a3a28');
  });
  put(68150, (K, at) => { const s = 68150, W = T.width(s); local(K, at, s, W / 2, 0); for (const u of [-1, 1]) K.box(u * (W / 2 + 1.7) - .2, u * (W / 2 + 1.7) + .2, -1, 6.4, -.2, .2, '#8d9092'); K.box(-W / 2 - 1.9, W / 2 + 1.9, 6.1, 6.4, -.15, .15, '#8d9092'); K.box(-3.6, 3.6, 4.8, 6.6, .1, .3, '#15181b'); plaque(K, -3.2, 3.2, 5.05, 6.35, .34, '南橫公路', '#15181b', '#ffae1e'); });

  put(106200, (K, at) => {
    const wood = UNSURE.lodgeWood; beside(K, at, 106200, 1, 40, 2);
    K.box(-14, 14, -14, 0, -7, 6, '#8b877c'); for (let x = -10; x <= -1; x += 3) for (const z of [-2, 4]) K.cyl(x, z, 0, 4, .24, .24, wood, 8);
    gable(K, -11, 0, -2.5, 4.5, 4, 3.4, '#3b3430', wood); K.box(2, 12, 0, 3.6, -5, 1, '#6a5442'); for (let x = 3; x < 11; x += 2.4) K.box(x, x + 1.4, 1, 2.6, 1, 1.08, '#2c3a44'); gable(K, 2, 12, -5, 1, 3.6, 2.6, '#3b3430', wood);
    plaque(K, -9, -2, 3.1, 4, 4.7, '埡口山莊', wood);
  });

  put(104780, (K, at) => { local(K, at, 104780, at_(104780, -1, 2.6), 0); for (const x of [-1.8, 1.8]) K.box(x - .1, x + .1, -1, 2.4, -.1, .1, '#8d9092'); plaque(K, -2.4, 2.4, 2.4, 3.9, .05, '埡口 2722m'); });

  put(111840, (K, at) => {
    beside(K, at, 111840, -1, 6, 0); for (const x of [-5, 5]) K.box(x - .5, x + .5, -2, 3.4, -.5, .5, '#77706a');
    K.box(-5.4, 5.4, 1.3, 3.1, -.3, .1, '#7a3f24'); plaque(K, -4.6, 4.6, 1.6, 2.8, .2, '向陽森林遊樂區', '#8a4a2a', '#f4e8c8');
  });

  for (const b of SUSPENSION) put(b.s, (K, at) => {
    const d = e => at_(b.s, b.side, e), Y = T.roadY(b.s) + b.deck, A = at(b.s, d(b.e0), Y), B = at(b.s, d(b.e1), Y); K.at(0, 0, 0, 0);
    const vx = B.x - A.x, vz = B.z - A.z, L = Math.hypot(vx, vz), nx = -vz / L, nz = vx / L;
    const Q = (t, off, y) => [A.x + vx * t + nx * off, A.y + y, A.z + vz * t + nz * off];
    const H = 15, sag = t => 1.6 + (H - 1.8) * (2 * t - 1) ** 2, n = Math.ceil(L / 4);
    for (let i = 0; i < n; i++) {
      const t = i / n, u = (i + 1) / n;
      K.quad(Q(t, -1.3, 0), Q(u, -1.3, 0), Q(u, 1.3, 0), Q(t, 1.3, 0), i % 2 ? '#8a6a48' : '#7a5c3e'); K.quad(Q(t, 1.3, -.2), Q(u, 1.3, -.2), Q(u, -1.3, -.2), Q(t, -1.3, -.2), '#5b4430');
      for (const off of [-1.4, 1.4]) { K.bar(Q(t, off, sag(t)), Q(u, off, sag(u)), .42, b.cable); K.bar(Q(t, off, -.1), Q(t, off, sag(t)), .12, b.cable); K.bar(Q(t, off, 1.15), Q(u, off, 1.15), .14, b.cable); K.bar(Q(t, off, -.15), Q(u, off, -.15), .34, b.cable); }
    }
    for (const [t, out] of [[0, -1], [1, 1]]) {
      for (const off of [-1.9, 1.9]) { K.bar(Q(t, off, -34), Q(t, off, H + 1), 1.15, b.tower); K.bar(Q(t, off * .74, H), Q(t + out * 15 / L, off, -3), .36, b.cable); }
      K.bar(Q(t, -2.6, H + .4), Q(t, 2.6, H + .4), 1.5, b.tower); K.bar(Q(t, -1.9, H - 3), Q(t, 1.9, H - 3), .8, b.tower);
      if (b.paint) for (const off of [-1.9, 1.9]) for (let y = 2; y < H - 2; y += 2.6) { K.bar(Q(t + out * .7 / L, off, y), Q(t + out * .72 / L, off, y + .9), .8, b.paint); K.bar(Q(t + out * .7 / L, off, y + 1.2), Q(t + out * .72 / L, off, y + 1.8), .5, '#3f8a3a'); }
    }
  });
  put(142712, (K, at) => {
    beside(K, at, 142712, -1, 9, 0);
    K.box(-11, 11, -10, .2, -9, 1, '#8d897e'); K.box(-10, 10, .2, 6.6, -8, -2, '#8a4634'); for (let y = 1; y < 6; y += 3) for (let x = -9; x < 9; x += 3) K.box(x, x + 1.8, y, y + 1.6, -2, -1.92, '#33424c');
    gable(K, -10, 10, -8, -2, 6.6, 2.2, '#4a3a34', '#8a4634'); plaque(K, -2.8, 2.8, 5.6, 6.6, -1.85, '天龍飯店', '#7a150f');
  });

  for (const s of [104145, 104730]) put(s, (K, at) => {
    const t = T.tunnels.find(q => q.s0 < 104400 && q.s1 > 104400); if (!t) return;
    const f = s < 104400 ? 1 : -1, m = f > 0 ? t.s0 : t.s1, W = T.width(m), r = W / 2 + 1.3, red = UNSURE.portal, pale = '#b9ae9c';
    local(K, at, m - f * .6, W / 2, 0, f > 0 ? 0 : Math.PI);
    for (const u of [-1, 1]) { const x0 = Math.min(u * (r + .5), u * (r + 3.6)), x1 = Math.max(u * (r + .5), u * (r + 3.6)); K.box(x0, x1, -1.5, 12.4, -.8, .3, red); K.box(x0 - .1, x1 + .1, -1.5, 1.1, -.85, .45, pale); for (let y = 3; y < 12; y += 2.2) K.box(x0, x1, y, y + .1, .3, .34, '#5f2a20'); }
    let prev = null;
    for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12), q = [Math.cos(a) * (r + .55), 3.4 + Math.sin(a) * (r + .55)]; if (prev) K.quad([prev[0], prev[1], .15], [q[0], q[1], .15], [q[0], 11.2, .15], [prev[0], 11.2, .15], red); prev = q; }
    K.box(-r - 3.6, r + 3.6, 11.2, 12.4, -.8, .35, red); K.box(-r - 3.9, r + 3.9, 12.4, 12.9, -1, .55, pale);
    plaque(K, -3.6, 3.6, 9.7, 11.1, .4, '大關山隧道', '#6a281d', '#f2c14e');
    K.box(r + 3.8, r + 4, -1, 4.2, .9, 1.1, '#555a5e'); K.box(r + 3.5, r + 4.3, 3.2, 4.9, 1.1, 1.4, '#22262a'); K.box(r + 3.75, r + 4.05, 4.4, 4.7, 1.4, 1.45, '#d8301f'); K.box(r + 3.75, r + 4.05, 3.5, 3.8, 1.4, 1.45, '#3fbf6a');
  });
  for (const [s, side] of [[104095, -1], [104095, 1], [104770, -1], [104770, 1], [150440, 0], [150470, 0]].map(([s, side]) => [s, side || -sideOf(s)])) put(s, (K, at, group) => {
    const R = rng(s + side), geo = new THREE.BoxGeometry(2.6, 1.3, 1.5);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) { const v = s - 12 + i * 2.8 + row * 1.4, p = at(v, at_(v, side, 2.9 + row * .5), T.roadY(v) + .6 + row * 1.3), b = new THREE.Mesh(geo, screeM); b.position.set(p.x, p.y, p.z); b.rotation.y = -p.h + Math.PI / 2 + (R() - .5) * .08; b.castShadow = b.receiveShadow = true; group.add(b); }
  });

  for (const [s, side] of [[54735, -1], [54735, 1], [54830, -1], [54830, 1]]) put(s, (K, at) => { local(K, at, s, at_(s, side, 1.5), 0); K.box(-.45, .45, -1, 2.6, -.45, .45, '#c9c3b4'); K.box(-.6, .6, 2.6, 2.95, -.6, .6, '#a8402c'); K.cyl(0, 0, 2.95, 3.7, .45, .05, '#e0b23a', 8); });

  put(160962, (K, at) => {
    K.at(0, 0, 0, 0);
    for (let s = 160966; s < 161826; s += 4) for (const side of [-1, 1]) { const Pt = (v, y) => { const p = at(v, at_(v, side, .95), T.roadY(v) + y); return [p.x, p.y, p.z]; }; K.bar(Pt(s, 1.02), Pt(s + .7, 1.02), .24, '#e8641e'); }
  });

  put(GALLERY[0], (K, at) => {
    K.at(0, 0, 0, 0); const side = sideOf((GALLERY[0] + GALLERY[1]) / 2), conc = '#c3c0b6', dark = '#a5a298';
    const Pt = (s, k, e, y) => { const p = at(s, at_(s, k, e), T.roadY(s) + y); return [p.x, p.y, p.z]; };
    const span = 7.5, n = Math.round((GALLERY[1] - GALLERY[0]) / span);
    for (let i = 0; i < n; i++) {
      const a = GALLERY[0] + i * span, b = a + span;
      K.bar(Pt(a, side, 1.7, -.6), Pt(a, side, 1.7, 5.2), .9, conc);
      let prev = null;
      for (let j = 0; j <= 8; j++) { const t = j / 8, s = lerp(a + .45, b - .45, t), y = 3.3 + Math.sin(t * Math.PI) * 1.6; if (prev) { K.quad(Pt(prev[0], side, 1.7, prev[1]), Pt(s, side, 1.7, y), Pt(s, side, 1.7, 5.7), Pt(prev[0], side, 1.7, 5.7), conc); K.quad(Pt(prev[0], side, 1.7, 5.7), Pt(s, side, 1.7, 5.7), Pt(s, side, 1.7, y), Pt(prev[0], side, 1.7, prev[1]), conc); } prev = [s, y]; }
      K.quad(Pt(a, side, 2.1, 5.7), Pt(b, side, 2.1, 5.7), Pt(b, -side, 2.6, 6.1), Pt(a, -side, 2.6, 6.1), dark); K.quad(Pt(a, -side, 2.6, 6.1), Pt(b, -side, 2.6, 6.1), Pt(b, side, 2.1, 5.7), Pt(a, side, 2.1, 5.7), dark);
      K.bar(Pt(a, side, 1.7, 5.5), Pt(a, -side, 2.2, 5.9), .45, dark);
      K.quad(Pt(a, -side, 2.2, -1), Pt(b, -side, 2.2, -1), Pt(b, -side, 2.6, 6.1), Pt(a, -side, 2.6, 6.1), '#b0ab9c'); K.quad(Pt(a, -side, 2.6, 6.1), Pt(b, -side, 2.6, 6.1), Pt(b, -side, 2.2, -1), Pt(a, -side, 2.2, -1), '#b0ab9c');
      if (i % 3 === 0) for (let h = 0; h < 4; h++) K.quad(Pt(a + h * .5, -side, 2.12, .4), Pt(a + h * .5 + .25, -side, 2.12, .4), Pt(a + h * .5 + .65, -side, 2.14, 1.5), Pt(a + h * .5 + .4, -side, 2.14, 1.5), '#e2b31c');
    }
  });

  put(166880, (K, at) => {
    const wood = UNSURE.stationWood; beside(K, at, 166880, 1, 17, 0);
    K.box(-13, 13, -4, .1, -8, 6, '#9a968b'); K.box(-12, 2, .1, 5.6, -7, -1, wood); for (let x = -11.6; x < 2; x += .8) K.box(x, x + .1, .1, 5.6, -1, -.94, '#5f3c22');
    for (let x = -10.6; x < 0; x += 3.4) K.box(x, x + 2.2, .6, 3, -.96, -.9, '#2c3a44'); gable(K, -12, 2, -7, -1, 5.6, 2.6, '#4a4f54', wood); plaque(K, -10.2, .2, 3.7, 4.8, -.8, '池上飯包文化故事館', '#4a2c18', '#f4e8c8');
    for (let x = 3; x < 13; x += .9) K.box(x, x + .3, .1, .2, .6, 4.4, '#4a3a2c'); for (const z of [1.4, 3.6]) K.box(3, 13, .2, .32, z - .06, z + .06, '#8d9092');
    K.box(3.4, 12.6, .9, 3.9, 1, 4, '#2a5796'); K.box(3.2, 12.8, 3.9, 4.35, .9, 4.1, '#8a96a0'); for (let x = 4; x < 12; x += 1.7) K.box(x, x + 1.2, 2.2, 3.4, 4, 4.06, '#d9e4ea'); K.box(3.4, 12.6, 1.6, 1.8, 4, 4.05, '#f4eed8'); for (const x of [4.6, 6, 10, 11.4]) K.box(x - .4, x + .4, .3, .95, 1.2, 3.8, '#22262a');
    K.cyl(14.2, 3, 0, 3.6, .09, .09, '#e8c21e', 6); for (const u of [-1, 1]) K.bar([13.5, 3.6 + u * .5, 3], [14.9, 3.6 - u * .5, 3], .16, '#f4f1e8'); for (const u of [-.35, .35]) K.cyl(14.2 + u, 3.1, 2.6, 2.95, .17, .17, '#d8301f', 8);
  });
  put(167215, (K, at) => {
    const wood = UNSURE.stationWood; beside(K, at, 167215, -1, 22, 0);
    K.box(-18, 18, -4, .2, -10, 6, '#aaa699'); K.box(-14, 14, .2, 6, -8, -1, '#d9b98a'); for (let x = -13.4; x <= 13.5; x += 2.7) K.box(x - .12, x + .12, .2, 6, -1, -.85, wood);
    for (let x = -12; x < 12; x += 5.4) K.box(x, x + 2.7, .2, 3.6, -.95, -.88, '#3a4850');
    gable(K, -15, 15, -9, 1, 6, 4.4, '#8a5232', '#d9b98a'); plaque(K, -4, 4, 4.3, 5.7, 1.3, '池上車站', '#4a2c18', '#f4e8c8');
  });

  put(MURAL[0], (K, at) => {
    K.at(0, 0, 0, 0); const side = -sideOf((MURAL[0] + MURAL[1]) / 2), R = rng(17);
    const Pt = (s, e, y) => { const p = at(s, at_(s, side, e), T.roadY(s) + y); return [p.x, p.y, p.z]; };
    for (let s = MURAL[0]; s < MURAL[1]; s += 3) {
      for (const [y0, y1, c] of [[-1, .7, '#8d887c'], [3.4, 4, '#b5b0a2']]) K.quad(Pt(s, 2, y0), Pt(s + 3, 2, y0), Pt(s + 3, 2, y1), Pt(s, 2, y1), c);
      for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) K.quad(Pt(s + u, 2, .7 + v * .9), Pt(s + u + 1, 2, .7 + v * .9), Pt(s + u + 1, 2, 1.6 + v * .9), Pt(s + u, 2, 1.6 + v * .9), ['#a8432f', '#2f6b8a', '#d9c9a8', '#3f6a3a', '#1f1c1a', '#c98a2a'][R() * 6 | 0]);
      K.bar(Pt(s, 2.2, 4), Pt(s, 2.2, 5), .2, '#3a3634'); K.bar(Pt(s, 2.2, 5), Pt(s + 3, 2.2, 5), .14, '#3a3634');
    }
  });
  put(104760, (K, at) => {
    K.at(0, 0, 0, 0); const Pt = (s, e, y) => { const p = at(s, at_(s, -1, e), T.roadY(s) + y); return [p.x, p.y, p.z]; };
    for (let s = 104765; s < 104990; s += 5) { const h = v => 1.3 + 1.9 * smooth(104760, 104830, v) * (1 - smooth(104930, 104995, v)), c = (s / 5 | 0) % 6 ? '#aeaca2' : '#8f8d84'; K.quad(Pt(s, 1.9, -.6), Pt(s + 5, 1.9, -.6), Pt(s + 5, 2.3, h(s + 5)), Pt(s, 2.3, h(s)), c); K.quad(Pt(s, 2.3, h(s)), Pt(s + 5, 2.3, h(s + 5)), Pt(s + 5, 3, h(s + 5)), Pt(s, 3, h(s)), '#c2c0b6'); K.quad(Pt(s, 3, h(s)), Pt(s + 5, 3, h(s + 5)), Pt(s + 5, 4.5, -.6), Pt(s, 4.5, -.6), '#7d7b70'); }
  });
  const shield = (K, x, y) => K.face(x - .45, x + .45, y, y + .9, .06, '#ffffff', SHIELD('20'), .3);
  for (let s = 4000; s < T.length - 1000; s += 5000) put(s, (K, at) => { if (!open(s)) return; local(K, at, s, T.width(s) + 2, 0); K.box(-.06, .06, -1, 1.9, -.06, .06, '#8d9092'); shield(K, 0, 1.7); });

  const lods = new Set(), boulder = new THREE.IcosahedronGeometry(1, 0);
  const ribbon = (mat, q, rows, uvf, tint) => {
    const v = [], uv = [], col = [], ix = []; let prev = null, k = 0;
    for (const r of rows) { if (!r) { prev = null; continue; } for (const [s, d, y, c] of r) { const p = q.at(s, d, y); v.push(p.x, p.y, p.z); uv.push(...uvf(s, d, y)); if (tint) col.push(...c); } if (prev !== null) for (let j = 0; j < r.length - 1; j++) ix.push(prev + j, k + j, prev + j + 1, prev + j + 1, k + j, k + j + 1); prev = k; k += r.length; }
    if (!ix.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; q.group.add(m);
  };
  const clearOf = (s, side, e) => { point(s, side, e, P); return world.roadDist(P.x, P.z, s) > 5; };

  function* build(q) {
    const { s0, s1, at, group } = q, here = places.filter(p => p[0] >= s0 && p[0] < s1);
    if (here.length) { const K = new Kit(); for (const [, f] of here) f(K, at, group, q); const m = K.mesh(false); if (m) group.add(m); yield; }
    const Y = s => T.roadY(s), R = rng(q.i * 523 + 11);
    const tint = () => { const v = .62 + R() * .5; return new THREE.Color(v * (.85 + R() * .25), v, v * (.85 + R() * .3)); };

    if (s1 > RED[0] && s0 < RED[1]) for (const side of [-1, 1]) {
      const rows = [];
      for (let s = Math.max(s0, RED[0]); s <= Math.min(s1, RED[1]) + .1; s += 4) { const v = Math.min(s, T.length - 1), a = [v, at_(v, side, -.55), Y(v) + .045], b = [v, at_(v, side, -.38), Y(v) + .045]; rows.push(T.inTunnel(v) ? null : side < 0 ? [a, b] : [b, a]); }
      ribbon(redM, q, rows, () => [0, 0]);
    }

    for (const [a, b, max, light, veg, gate] of CUTS) {
      if (s1 <= a || s0 >= b) continue;
      for (const side of [-1, 1]) {
        const rows = [], nets = [], from = Math.max(s0, a), to = Math.min(s1, b), netted = a >= 68000 && a < 101000 || a === 76900;
        for (let s = from; s <= to + .1; s += 4) {
          const v = Math.min(s, T.length - 1), skip = () => { rows.push(null); nets.push(null); };
          if (!open(v) || side === sideOf(v) && !(a === 139000 || a === 145200) || scree(v) || (world.townAt?.(v) ?? 'farm') !== 'farm') { skip(); continue; }
          const n = noise(v / 90, side * 5.5 + 2); if (n < gate) { skip(); continue; }
          const tall = v > TALL[0] && v < TALL[1], rise = Math.max(tall ? 34 : 0, ground(v, side, 10), ground(v, side, 22), ground(v, side, 36)), grow = Math.min(1, (v - a) / 50 + .15, (b - v) / 50 + .15, gate ? (n - gate) * 14 + .15 : 1);
          const H = Math.min(max * (.6 + noise(v / 47, side * 1.7) * .8), rise + 1.5) * grow; if (H < 2.2 || !clearOf(v, side, 6)) { skip(); continue; }
          const j = k => (noise(v / 6.5, k * 3.7 + side) - .5) * Math.min(1.8, .5 + H * .06), top = 2.4 + Math.min(H, 9) / 2.2 + Math.max(0, H - 9) / .9 + 3;
          const rows_ = [[1.95, -.8, .45], [2.05 + H * .04 + j(1), H * .16, .1], [2.2 + H * .07 + j(2), H * .42, veg * .4], [2.3 + H * .1 + j(3), H * .7, veg * .7], [2.7 + H * .14 + j(4), H, veg + .3], [Math.max(top, 4 + H * .2), tall ? Math.max(H * .7, Math.min(H + 1, ground(v, side, Math.max(top, 4 + H * .2)))) : Math.min(H + 1, ground(v, side, Math.max(top, 4 + H * .2))), 1]];
          rows.push(rows_.map(([e, y, g], k) => [v, at_(v, side, Math.max(1.95, e)), Y(v) + y, [clamp(light + (noise(v / 31, y / 9 + side) - .5) * .35, 0, 1), k === 2 && light > .75 ? -.6 : 0, g]]));
          nets.push(netted && H > 3 && isNet(v, side) ? rows_.slice(0, 4).map(([e, y], k) => [v, at_(v, side, Math.max(1.6, e - [.2, .45, .6, .6][k])), Y(v) + y]) : null);
        }
        const flip = list => side < 0 ? list : list.map(r => r && r.slice().reverse());
        ribbon(rockM, q, flip(rows), (s, d, y) => [s, y], true);
        ribbon(netM, q, flip(nets), (s, d, y) => [s / 3, y / 3]);
        yield;
      }
    }

    for (const z of SCREES) {
      if (s1 <= z[0] || s0 >= z[1]) continue;
      const a = Math.max(s0, z[0]), b = Math.min(s1, z[1]), rows = [], rocks = [];
      for (let s = a; s <= b + .1; s += 5) {
        const side = -sideOf((z[0] + z[1]) / 2); if (!open(s)) { rows.push(null); continue; }
        const grow = Math.min(1, (s - z[0]) / 40 + .1, (z[1] - s) / 40 + .1), reach = (16 + noise(s / 23, 6.6) * 30) * grow, es = [1.95, 3.5, 6, 10, 16, 24, 34, 46].map(e => Math.min(e, Math.max(2, reach)));
        rows.push(es.map((e, i) => { const rise = Math.max(0, ground(s, side, e)), slope = Math.min(rise, e * .75); return [s, at_(s, side, e), Y(s) + (i === 0 ? -.3 : Math.max(slope, Math.min(e * .55, 16) * grow) + .15 + noise(s / 4, e / 3) * .5)]; }));
        for (let t = 0; t < 3; t++) { const e = 2.3 + R() * R() * reach * .7, size = .25 + R() * R() * R() * 1.6, y = Math.max(Math.min(ground(s, side, e), e * .75), Math.min(e * .55, 16) * grow); rocks.push([s + R() * 4, at_(s, side, e), Y(s) + Math.max(0, y), size, size * .7, size, R() * 6.3, new THREE.Color().setScalar(.8 + R() * .5)]); }
      }
      ribbon(screeM, q, rows, (s, d, y) => [s / 9, (Math.abs(d) + y) / 9]);
      const m = q.inst(boulder, screeM, rocks); if (m) m.userData.shared = true;
      yield;
    }

    const free = (s, d, r) => { if (s < 0 || s > T.length - 1 || !open(s) || (world.townAt?.(s) ?? 'farm') !== 'farm') return null; const p = T.pos(s, d, {}); if (world.roadDist(p.x, p.z) < r) return null; const y = world.land.meshY(p.x, p.z) ?? world.land.surface(p.x, p.z).h; return Math.abs(y - T.roadY(s)) > 70 ? null : y; };
    const trees = F.conifers.map(() => []), snags = [], fruit = [];
    let count = 0;
    for (let s = s0; s < s1; s += 4.4) {
      const k = s / 1000, high = smooth(82, 95, k) * (1 - smooth(122, 136, k)), fir = smooth(92, 100, k) * (1 - smooth(112, 122, k));
      if (high > 0) for (const side of [-1, 1]) {
        if (scree(s) && side !== sideOf(s)) continue;
        for (let n = 0; n < 3; n++) if (R() < high * (.3 + .6 * noise(s / 90, side * 7 + n))) {
          const e = 3.8 + R() * R() * (n === 2 ? 120 : 46), d = at_(s, side, e), y = free(s + R() * 4, d, 3); if (y === null) continue;
          const roll = R(), v = roll < .12 + fir * .25 ? 0 : roll < .5 ? 1 : roll < .8 ? 2 : 3, size = (.5 + R() * .7) * (e < 8 ? .62 : 1);
          if ((T.view(s, side) || sighted(s, side)) && y + F.conifers[v].height * size > Y(s) + 1) continue;
          if (R() < .05 + fir * .06) snags.push([s, d, y - .3, size, size, size, R() * 6.3]); else trees[v].push([s + R() * 2, d, y - .3, size, size * (.8 + R() * .5), size, R() * 6.3, tint()]);
        }
      }
      if (++count % 12 === 0) yield;
    }
    for (let v = 0; v < 4; v++) {
      if (!trees[v].length) continue; const c = F.conifers[v], near = [q.inst(c.trunk, F.bark, trees[v]), q.inst(c.needles, F.needles, trees[v])], distant = q.inst(c.far, c.farMat, trees[v]);
      for (const m of [...near, distant]) if (m) m.userData.shared = true;
      lods.add({ group, s: (s0 + s1) / 2, near, far: distant });
      yield;
    }
    { const m = q.inst(F.snag, F.bark, snags); if (m) m.userData.shared = true; }

    const arch = [];
    for (const [a, b] of SHADE) for (let s = Math.max(s0, a); s < Math.min(s1, b); s += 3.2) {
      if (!open(s) || noise(s / 46, 8.8) < .3) continue;
      for (const side of [-1, 1]) if (R() < .8) { const v = .34 + R() * .24, size = 1.5 + R() * 1.1; arch.push([s + R() * 2, at_(s, side, 1.4 - R() * 3.2), Y(s) + 5.2 + R() * 3, size, size * .6, size, R() * 6.3, new THREE.Color(v * .85, v, v * .7)]); }
    }
    { const m = q.inst(F.orchard.leaves, F.leaves, arch); if (m) m.userData.shared = true; }

    for (const z of UNSURE.mango) {
      if (s1 <= z[0] || s0 >= z[1]) continue;
      for (const side of [-1, 1]) for (const e of [6, 11.5, 17.5, 24, 31]) {
        for (let s = Math.max(s0, z[0]) + R() * 3; s < Math.min(s1, z[1]); s += 6.4) {
          if (!mango(s, side)) continue; const d = at_(s, side, e + (R() - .5) * 1.4), y = free(s, d, 3); if (y === null || Math.abs(y - Y(s)) > 16) continue;
          const size = 1.1 + R() * .45; fruit.push([s, d, y - .15, size, size * (.85 + R() * .3), size, R() * 6.3, tint()]);
        }
        yield;
      }
    }
    for (const [geo, mat] of [[F.orchard.trunk, F.bark], [F.orchard.leaves, F.leaves]]) { const m = q.inst(geo, mat, fruit); if (m) m.userData.shared = true; }
  }

  function* lidaoVillage(q) {
    if (lidao.s < q.s0 || lidao.s >= q.s1) return;
    const K = new Kit(), o = q.at(lidao.s, at_(lidao.s, lidao.side, 0), 0), base = T.pos(lidao.s, at_(lidao.s, lidao.side, 0), {}), R = rng(61);
    for (let i = 0; i < 34; i++) {
      const a = R() * 6.283, r = 8 + Math.sqrt(R()) * 62, x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r, y = world.land.meshY(x, z) ?? world.land.surface(x, z).h;
      K.at(x - base.x + o.x, y - base.y + o.y, z - base.z + o.z, (R() < .5 ? 0 : 1.571) + .3);
      const w = 7 + R() * 7, d = 5 + R() * 3, h = 3 + (R() < .3 ? 2.8 : 0), roof = ['#a8402c', '#3f6f8a', '#5d7f52', '#8d9092', '#b4662c'][R() * 5 | 0];
      K.box(-w / 2, w / 2, -4, h, -d / 2, d / 2, ['#e8e3d4', '#d9c9a8', '#c9cfcc', '#e0b49a'][R() * 4 | 0]); gable(K, -w / 2, w / 2, -d / 2, d / 2, h, 1.8, roof, '#cfc8b8');
      for (let u = -w / 2 + 1; u < w / 2 - 1; u += 2.4) K.box(u, u + 1.2, 1, 2.3, d / 2, d / 2 + .06, '#2c3a44');
    }
    const m = K.mesh(true); if (m) q.group.add(m); yield;
  }

  world.layers.push({
    *build(q) { yield* build(q); yield* lidaoVillage(q); },
    update(dt, st) {
      if (!st.scene) return;
      const k = st.s / 1000, amount = smooth(93, 101, k) * (1 - smooth(114, 122, k)), L = CLOUD.findIndex(c => c[0] > k), c0 = CLOUD[Math.max(0, L < 0 ? CLOUD.length - 2 : L - 1)], c1 = CLOUD[L < 0 ? CLOUD.length - 1 : Math.max(1, L)], level = lerp(c0[1], c1[1], clamp((k - c0[0]) / (c1[0] - c0[0]), 0, 1));
      air.uOrg.value.set(st.o.x, st.o.y, st.o.z); air.uTime.value = st.clock % 3600; air.uSea.value = amount > 0 ? level : -1e6; air.uAmount.value = amount * .5;
      air.uHaze.value = .2 + .7 * smooth(60, 85, k) * (1 - smooth(140, 162, k)); air.uLake.value = -1e6; air.uCrag.value = 0;
      let i = 0; while (i < FOG.length - 2 && k > FOG[i + 1][0]) i++; const a = FOG[i], b = FOG[i + 1], t = clamp((k - a[0]) / (b[0] - a[0]), 0, 1); st.scene.fog.near = lerp(a[1], b[1], t); st.scene.fog.far = lerp(a[2], b[2], t);
      for (const l of lods) { if (!l.group.parent) { lods.delete(l); continue; } const d = l.s - st.s, close = d < 340 && d > -220; for (const m of l.near) if (m) m.visible = close; if (l.far) l.far.visible = !close; }
    },
    dispose() { lods.clear(); air.uSea.value = -1e6; },
  });
}
