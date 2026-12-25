import { weather } from '../weather.js';
import { night as dark_ } from '../relief.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { M } from '../world.js';
import { Kit, NAME, SHIELD, car, litPane } from '../east/towns.js';
import { air } from '../east/eterrain.js';
import { cliffMat } from '../east/verge-e.js';
import { gorgeRock } from '../central/gorge.js';
import { bushes } from '../flora-tex.js';
import { height } from '../east/erelief.js';
import { getFlora } from '../central/flora.js';
import { FOG } from './config.js';

const SUMMIT = 52700, RED = [26000, 62400], ALPINE = 50200;
const GORGE = [14500, 17500], RIVERS = [[3200, 14000, 8], [14000, 17600, 10]];
const ROCK = [[14750, 15420, 26], [15800, 16060, 24], [16510, 17250, 22]];
const SLATE = [[44100, 44600, 9], [48900, 49400, 8], [50300, 50540, 9], [50900, 51600, 11], [51900, 52350, 9], [52420, 52560, 8], [53350, 53900, 10], [55000, 55600, 8], [58500, 59000, 9]];
const PASTURE = [[30250, 30950], [31100, 32700]];
const HOUSES = [[28850, 1, 14], [28960, -1, 18], [29120, 1, 24], [29260, -1, 13], [29430, 1, 30], [29620, -1, 22], [30050, 1, 15], [30140, -1, 26], [32900, 1, 11], [32960, -1, 10], [33010, 1, 24], [33080, -1, 16], [33180, 1, 10], [33300, 1, 22], [33520, -1, 13], [33800, 1, 16], [34100, -1, 20], [34350, 1, 26]];
const OPEN = [[31060, -1], [45545, 1], [52735, 1], [100, 1], [21120, 1], [21475, -1], [29430, 1], [29750, 1], [29875, -1], [45605, 1], [50595, -1], [52640, -1], [52700, -1], [54085, 1], [57710, 1], [62150, -1]];
const PADS = [[100, 1, 12, 9], [29750, 1, 30, 24], [45605, 1, 10, 9], [50595, -1, 16, 16], [52700, -1, 15, 13], [52600, -1, 9, 7], [57710, 1, 12, 10]];

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 3 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const slateTex = () => canvasTex(512, 512, (x, w, h, R) => {
  x.fillStyle = '#34332f'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { const v = 52 + R() * 70, px = R() * w, py = R() * h, l = 18 + R() * 60, t = 4 + R() * 12, a = -.5 + R() * .16; x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${v + R() * 14},${v + 4},${v})`; x.beginPath(); x.moveTo(0, 0); x.lineTo(l, -t * .3); x.lineTo(l * .9, t * .7); x.lineTo(l * .1, t); x.fill(); x.fillStyle = 'rgba(200,198,185,.3)'; x.fillRect(2, -1, l * .8, 1.5); x.restore(); }
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(${90 + R() * 50},${100 + R() * 40},40,${.2 + R() * .4})`; x.beginPath(); x.ellipse(R() * w, R() * h, 4 + R() * 12, 2 + R() * 6, 0, 0, 6.3); x.fill(); }
});
const brickTex = () => canvasTex(256, 256, (x, w, h, R) => {
  x.fillStyle = '#6a4a40'; x.fillRect(0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += 16, row++) for (let px = -(row % 2) * 16; px < w; px += 32) { x.fillStyle = `rgb(${140 + R() * 40},${70 + R() * 24},${56 + R() * 18})`; x.fillRect(px + 1, y + 1, 30, 14); }
});

export default function (world) {
  const T = world.T, F = getFlora(), P = {};
  if (!M.road.userData.lit) M.road.userData.lit = true, M.road.color.multiplyScalar(1.18);
  const slateM = new THREE.MeshLambertMaterial({ map: slateTex(), side: THREE.DoubleSide, vertexColors: true }), rockM = cliffMat();
  const redM = new THREE.MeshLambertMaterial({ color: '#c0392b', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const brickM = new THREE.MeshLambertMaterial({ map: brickTex(), side: THREE.DoubleSide });
  const at_ = (s, side, e) => side > 0 ? T.width(s) + e : -e;
  const open = s => !T.inTunnel(s) && !T.inShed(s) && !T.onBridge(s);
  const within = (list, s) => list.find(z => s >= z[0] && s < z[1]);
  const inside = (z, s) => s >= z[0] && s < z[1];
  const point = (s, side, e, o = {}) => T.pos(clamp(s, 0, T.length - 1), at_(s, side, e), o);
  const meshAt = (x, z) => world.land.meshY(x, z) ?? world.land.surface(x, z).h;

  const chunk = (size, f) => { const seen = new Map(), get = k => { let v = seen.get(k); if (v === undefined) seen.set(k, v = f(clamp(k * size, 0, T.length - 1))); return v; }; return s => { const u = s / size, k = Math.floor(u); return lerp(get(k), get(k + 1), u - k); }; };
  const probe = (s, side, list, f) => list.map(e => { point(s, side, e, P); return height(P.x, P.z); }).reduce(f);
  const lean = chunk(100, s => clamp((probe(s, -1, [30, 60, 100, 160], (a, b) => a + b) - probe(s, 1, [30, 60, 100, 160], (a, b) => a + b)) / 80, -1, 1));
  const floor = chunk(200, s => Math.min(...[-1, 1].map(side => probe(s, side, [30, 60, 100, 150, 220, 300], (a, b) => Math.min(a, b)))));
  T.valley = s => lean(s - 150) + lean(s) * 1.5 + lean(s + 150) >= 0 ? 1 : -1;
  const sideOf = s => T.valley(s);

  const inPasture = s => !!within(PASTURE, s);
  const climb = chunk(50, s => [14, 30].reduce((a, e) => { point(s, 1, e, P); a += height(P.x, P.z); point(s, -1, e, P); return a - height(P.x, P.z); }, 0));
  const uphill = (a, b) => climb((a + b) / 2) >= 0 ? 1 : -1;
  const faced = (s, side) => [...ROCK, ...SLATE].some(([a, b]) => s > a && s < b && side === uphill(a, b));
  const sighted = (s, side) => OPEN.some(([q, k]) => side === k && s > q - 110 && s < q + 30) || s > SUMMIT - 160 && s < SUMMIT + 60;
  const lodge = (s, side) => HOUSES.some(([q, k]) => side === k && s > q - 70 && s < q + 16);
  const view = T.view; T.view = (s, side) => view?.(s, side) || sighted(s, side) || side === sideOf(s) && (s > 28000 && s < 35000 || s > 38000 ? noise(s / 80, side * 8.2) < .78 : noise(s / 90, side * 8.2) < .3);
  T.bare = (s, side) => sighted(s, side) && noise(s / 20, side) < .9 || s > 15900 && s < 16420 && (s > 16060 && s < 16380 || noise(s / 18, side * 3) < .72) || s > 31300 && s < 31660 && side < 0 || s > 30930 && s < 31030 && side < 0 || lodge(s, side) || inPasture(s) || s > ALPINE && s < 61000;
  world.ownWall = (s, side) => faced(s, side) || inPasture(s) || s > 39000 ? .05 : 0;

  const pads = [...PADS, ...HOUSES.map(([s, side, e]) => [s, side, e, 8])].map(([s, side, e, r]) => ({ ...point(s, side, e, {}), r, y: T.roadY(s) - .15 }));
  world.shapers.push((x, z, h) => { for (const a of pads) if (Math.abs(x - a.x) < a.r + 14 && Math.abs(z - a.z) < a.r + 14) h = lerp(h, a.y, 1 - smooth(a.r, a.r + 14, Math.hypot(x - a.x, z - a.z))); return h; });

  world.paint.push((w, x, z, h, slope, s) => {
    const set = (a, b, c, d) => { w[0] = a; w[1] = b; w[2] = c; w[3] = d; };
    const r = within(RIVERS, s);
    if (r && slope < .3 && h < floor(s) + r[2] && h < T.roadY(s) - 3) return set(0, 0, 0, h < floor(s) + 2.5 ? 1 : -1);
    if (inside(GORGE, s) && slope > .5 && noise(x / 45, z / 45 + h / 30) > .34) return set(0, 0, w[2] * .2, -1);
    if (inPasture(s)) return set(.45, 0, w[2] * (slope > .8 ? .5 : 0), 0);
    if (s > 43000 && slope > .8 && noise(x / 60, z / 60 + h / 40) > .55) return set(0, 0, 0, -1);
    if (s > 44000) w[2] *= s > ALPINE ? .12 + .7 * smooth(120, 260, T.near(x, z).dist) * (noise(x / 180, z / 180) > .55) : .5;
  });

  const places = [], put = (s, build) => places.push([s, build]);
  const local = (K, at, s, d, y, turn = 0) => { const p = at(s, d, T.roadY(clamp(s, 0, T.length - 1)) + y); K.at(p.x, p.y, p.z, -p.h + turn); return p; };
  const lot = (K, at, a, b, side, e0, e1) => {
    K.at(0, 0, 0, 0); const Q = (s, e, y) => { const p = at(s, at_(s, side, e), T.roadY(s) + y); return [p.x, p.y, p.z]; }, two = (p, q, r, t, c) => { K.quad(p, q, r, t, c); K.quad(t, r, q, p, c); };
    for (let s = a; s < b; s += 4) {
      const t = Math.min(b, s + 4); two(Q(s, e0, .03), Q(t, e0, .03), Q(t, e1, .03), Q(s, e1, .03), '#56575a'); two(Q(s, e1, -10), Q(t, e1, -10), Q(t, e1, .75), Q(s, e1, .75), '#8b8980'); two(Q(s, e1 - .3, .03), Q(t, e1 - .3, .03), Q(t, e1 - .3, .75), Q(s, e1 - .3, .75), '#9a988f'); two(Q(s, e1 - .3, .75), Q(t, e1 - .3, .75), Q(t, e1, .75), Q(s, e1, .75), '#a8a69c');
    }
    for (const s of [a, b]) two(Q(s, e0, -10), Q(s, e1, -10), Q(s, e1, .03), Q(s, e0, .03), '#8b8980');
  };
  const beside = (K, at, s, side, e, y, turn = -side * Math.PI / 2) => local(K, at, s, at_(s, side, e), y, turn);
  const plaque = (K, x0, x1, y0, y1, z, name, bg = '#0b6b41', ink = '#ffffff') => { K.box(x0 - .15, x1 + .15, y0 - .15, y1 + .15, z - .16, z - .02, bg); K.face(x0, x1, y0, y1, z, ink, NAME(name), .4); };
  const gable = (K, x0, x1, z0, z1, y, h, color, end) => {
    const m = (z0 + z1) / 2, a = x0 - .6, b = x1 + .6;
    K.quad([a, y - .2, z1 + .7], [b, y - .2, z1 + .7], [b, y + h, m], [a, y + h, m], color); K.quad([b, y - .2, z0 - .7], [a, y - .2, z0 - .7], [a, y + h, m], [b, y + h, m], color);
    for (const x of [x0, x1]) { K.quad([x, y, z1], [x, y, z0], [x, y + h, m], [x, y + h, m], end); K.quad([x, y, z0], [x, y, z1], [x, y + h, m], [x, y + h, m], end); }
  };
  const house = (K, w, d, floors, roof, wall) => {
    const h = floors * 2.8;
    K.box(-w / 2 - .5, w / 2 + .5, -7, 0, -d / 2 - .5, d / 2 + .5, '#8f8b80'); K.box(-w / 2, w / 2, 0, h, -d / 2, d / 2, wall);
    for (let f = 0; f < floors; f++) for (let u = -w / 2 + .9; u < w / 2 - 1.4; u += 2.4) { K.box(u - .1, u + 1.5, f * 2.8 + .75, f * 2.8 + 2.25, d / 2, d / 2 + .04, '#f4f1e8'); K.box(u, u + 1.4, f * 2.8 + .85, f * 2.8 + 2.15, d / 2, d / 2 + .08, '#31414c'); litPane(K, u, u + 1.4, f * 2.8 + .85, f * 2.8 + 2.15, d / 2 + .09); }
    for (const u of [-w / 2, -w / 6, w / 6, w / 2 - .18]) K.box(u, u + .18, 0, h, d / 2, d / 2 + .06, '#5b3a26'); for (let f = 1; f <= floors; f++) K.box(-w / 2, w / 2, f * 2.8 - .2, f * 2.8, d / 2, d / 2 + .07, '#5b3a26');
    gable(K, -w / 2, w / 2, -d / 2, d / 2, h, d * .62, roof, wall);
    for (const u of [-w / 4, w / 4]) { K.box(u - .8, u + .8, h + .3, h + 1.8, d / 4 - .4, d / 2 + .1, wall); K.box(u - .5, u + .5, h + .6, h + 1.5, d / 2 + .1, d / 2 + .14, '#31414c'); gable(K, u - .8, u + .8, d / 4 - .4, d / 2 + .1, h + 1.8, .7, roof, wall); }
    K.box(w / 4, w / 4 + .7, h, h + d * .62 + .6, -d / 4, -d / 4 + .7, '#8a5a48');
  };

  for (const [s, name, side, bg] of [[260, '埔里', 1], [16060, '人止關', 1, '#6a4a2c'], [21300, '霧社', 1], [23700, '春陽', 1], [28700, '清境', 1], [37150, '梅峰', 1], [39100, '翠峰', 1], [45450, '鳶峰', 1, '#6a4a2c'], [50450, '昆陽', 1], [57600, '小風口', 1, '#6a4a2c'], [62050, '大禹嶺', 1]]) put(s, (K, at) => {
    local(K, at, s, at_(s, side, 2.2), 0); const half = Math.max(1.3, name.length * .34);
    K.box(-.07, .07, -1, 2.3, -.07, .07, '#8d9092'); plaque(K, -half, half, 2.3, 3.15, .05, name, bg);
  });
  for (let s = 4000; s < T.length - 1000; s += 5000) put(s, (K, at) => { if (!open(s)) return; local(K, at, s, T.width(s) + 2, 0); K.box(-.06, .06, -1, 1.9, -.06, .06, '#8d9092'); K.face(-.45, .45, 1.7, 2.6, .06, '#ffffff', SHIELD(s < 22000 ? '14' : '14甲'), .3); });

  const ground = (s, side, e) => { const p = point(s, side, e, {}); return meshAt(p.x, p.z); };
  const via = (at, s, side, e, y) => { const p = at(s, at_(s, side, e), y); return [p.x, p.y, p.z]; };
  const both = (K, a, b, c, d, color) => { K.quad(a, b, c, d, color); K.quad(d, c, b, a, color); };
  const renzhi = gorgeRock(['1.02', '.94', '.82']);
  put(16100, (K, at, group) => {
    const R = rng(41), spots = [];
    for (const [side, near, tall] of [[-1, 2.8, 74], [1, 11, 62]]) {
      const pos = [], uv = [], col = [], aw = [], ix = [], rows = 22, A = 16070, B = 16370; let prev = -1;
      for (let s = A; s <= B; s += 3) {
        const ramp = smooth(0, 1, Math.min(1, (s - A) / 38 + .06, (B - s) / 38 + .06)), H = tall * ramp * (.82 + noise(s / 41, side * 5.3) * .36), Y = T.roadY(s), low = Math.min(Y, ground(s, side, near), ground(s, side, near + 6)) - 3, k = pos.length / 3;
        const put_ = (e, y, shade) => { const d = at_(s, side, e), l = at(s, d, y), q = T.pos(s, d, {}); pos.push(l.x, l.y, l.z); uv.push(s / 14, y / 10); col.push(y - Y > H * .9 ? .6 : 0, 0, shade); aw.push(q.x % 1024, y, q.z % 1024); };
        let e = near;
        for (let j = 0; j <= rows; j++) {
          const f = j / rows, y = lerp(low, Y + H, f), flute = (noise(s / 13 + f * 1.4, side * 3.1) - .5) * 7 + (noise(s / 4.6 - f * 3, side * 7.7) - .5) * 2.6, ledge = f * 5 + noise(s / 23, side) * 1.7, step = Math.floor(ledge) * .9;
          e = Math.max(near, near + H * .13 * f * f + step + flute * Math.min(1, f * 5));
          put_(e, y, .06 + .3 * smooth(.45, .8, noise(s / 9, f * 4 + side)));
          if (j > 1 && R() < (ledge % 1 < .24 ? .22 : .025) + (j === rows ? .9 : 0)) spots.push([s + R() * 3, side, e - (side > 0 || e > near + 1 ? .5 : 0), y - .5, (j === rows ? 1.6 : .7) + R() * 1.6]);
        }
        const top = e + 34; put_(e + 12, Y + H + 2, .25); put_(top, Math.max(ground(s, side, top) - 2, Y + H * .55), .4);
        if (prev >= 0) for (let j = 0; j < rows + 2; j++) { const a = prev + j, c = k + j; ix.push(a, c, a + 1, a + 1, c, c + 1); }
        prev = k;
        if (R() < .55) spots.push([s, side, near - .2 + R(), Y - .4, .6 + R() * .9]);
      }
      const g = new THREE.BufferGeometry(); for (const [n, v, z] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['aw', aw, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(v, z));
      g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, renzhi); m.receiveShadow = true; group.add(m);
    }
    const im = new THREE.InstancedMesh(bushes.g, bushes.mat, spots.length), D = new THREE.Object3D(), tint = new THREE.Color();
    spots.forEach(([s, side, e, y, size], k) => { const l = at(s, at_(s, side, Math.max(side < 0 ? 1.4 + size * .9 : e, e)), y); D.position.set(l.x, l.y, l.z); D.rotation.y = R() * 6.3; D.scale.set(size, size * (.7 + R() * .6), size); D.updateMatrix(); im.setMatrixAt(k, D.matrix); im.setColorAt(k, tint.setHSL(.22 + R() * .09, .18 + R() * .2, .45 + R() * .22)); });
    im.userData.shared = true; im.computeBoundingSphere(); group.add(im);
  });

  put(31000, (K, at) => {
    const s = 31030, e = 14, y = ground(s, -1, e); local(K, at, s, at_(s, -1, e), y - T.roadY(s), -Math.PI / 4);
    K.cyl(0, 0, -5, 12, 3.6, 2.3, '#eee8da', 10); K.cyl(0, 0, 12, 15.4, 2.8, .1, '#7a3428', 10); K.box(-.8, .8, 0, 2.6, 3.3, 3.7, '#5b3a26'); K.box(-.5, .5, 6, 7.4, 2.7, 3.1, '#31414c'); K.cyl(0, 2.6, 11.2, 12.2, .5, .5, '#3a3634', 8);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + .5, u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], P_ = (r, o) => [u[0] * r + n[0] * o, 11.7 + u[1] * r + n[1] * o, 3.3];
      K.bar(P_(0, 0), P_(9.5, 0), .28, '#5b3a26'); both(K, P_(2.2, .2), P_(9.4, .2), P_(9.4, 2), P_(2.2, 2), '#f4f1e8');
      for (let r = 2.2; r < 9.6; r += 1.8) K.bar(P_(r, 0), P_(r, 2.1), .12, '#5b3a26');
    }
  });
  put(31400, (K, at) => {
    local(K, at, 31290, at_(31290, -1, 3.6), 0); for (const x of [-2, 2]) K.box(x - .1, x + .1, -1, 3.4, -.1, .1, '#6a4a2c'); plaque(K, -2.4, 2.4, 3.4, 4.8, .05, '青青草原', '#4f7a3a');
    const R = rng(77);
    for (let i = 0; i < 44; i++) {
      const s = 31160 + R() * 420, e = 4.4 + R() * R() * 26, y = ground(s, -1, e) - T.roadY(s); if (Math.abs(y) > 14 || world.roadDist(point(s, -1, e, {}).x, point(s, -1, e, {}).z) < 3) continue;
      local(K, at, s, at_(s, -1, e), y + (e < 12 ? .35 : 0), R() * 6.3);
      K.box(-.45, .45, .45, 1.15, -.75, .65, '#f2eee2'); K.box(-.22, .22, .85, 1.35, .6, 1.08, '#332e29'); for (const [x, z] of [[-.3, -.5], [.3, -.5], [-.3, .4], [.3, .4]]) K.box(x - .07, x + .07, -.2, .5, z - .07, z + .07, '#332e29');
    }
  });

  for (const [s, side, e, i] of [[28100, -1, 16, 0], [28020, -1, 95, 1], [28950, 1, 60, 2], [29460, -1, 55, 3], [29470, -1, 98, 4], [29740, -1, 70, 5], [32440, 1, 18, 6], [32910, -1, 30, 7], [32930, -1, 62, 8], [33390, -1, 58, 9]]) put(s, (K, at) => {
    const R = rng(s + i * 13), roof = ['#a8341f', '#2f5a7a', '#8a4a2c', '#3f6a4a', '#7a3428'][i % 5], wall = ['#f4efe0', '#e8c690', '#f2f0ea', '#e2a98a'][i % 4];
    for (const [ds, de, w, floors] of [[0, 0, 13, 3], [19, 7, 8, 2], [-17, 11, 7, 2]]) {
      const v = s + ds, o = e + de, p = point(v, side, o, {}), y = meshAt(p.x, p.z) - T.roadY(v); if (world.roadDist(p.x, p.z) < 11 || y < -16 || y > 55) continue;
      beside(K, at, v, side, o, y + .6, -side * Math.PI / 4 * (side < 0 ? 1 : 3)); house(K, w, 8, floors, roof, wall);
      if (!ds && i % 3 === 0) plaque(K, -2.6, 2.6, 2.5, 3.4, 4.3, '景觀民宿', '#5b3a26', '#f4e8c8');
    }
  });

  put(45520, (K, at) => {
    local(K, at, 45530, at_(45530, 1, 4.6), 0); for (const x of [-2.6, 2.6]) K.box(x - .1, x + .1, -1, 2.4, -.1, .1, '#8d9092'); plaque(K, -3, 3, 2.4, 3.8, .06, '鳶峰觀景台', '#1c1d20', '#f4d06a');
    lot(K, at, 45538, 45592, 1, 1, 6.4);
    for (let i = 0; i < 8; i++) { const v = 45544 + i * 6; local(K, at, v, at_(v, 1, 3.6), .06, 0); car(K, 0, 0, 0, ['#e8e8e4', '#2b2f36', '#a8342c', '#8d9399', '#31507a'][(i * 2) % 5]); }
  });

  put(SUMMIT + 22, (K, at) => {
    K.at(0, 0, 0, 0); const wood = '#a57a4c', dark = '#5b3a26';
    const Q_ = (s, e, y) => via(at, s, 1, e, T.roadY(s) + y);
    for (let s = SUMMIT + 14; s < SUMMIT + 38; s += 4) {
      both(K, Q_(s, 4, 1.5), Q_(s + 4, 4, 1.5), Q_(s + 4, 11, 1.5), Q_(s, 11, 1.5), wood);
      for (const e of [4, 11]) { K.bar(Q_(s, e, -5), Q_(s, e, 2.7), .24, dark); K.bar(Q_(s, e, 2.6), Q_(s + 4, e, 2.6), .18, wood); K.bar(Q_(s, e, 2.05), Q_(s + 4, e, 2.05), .1, wood); }
    }
    for (let i = 0; i < 5; i++) both(K, Q_(SUMMIT + 14 - (i + 1) * .7, 5, 1.5 - (i + 1) * .3), Q_(SUMMIT + 14 - i * .7, 5, 1.5 - i * .3), Q_(SUMMIT + 14 - i * .7, 8, 1.5 - i * .3), Q_(SUMMIT + 14 - (i + 1) * .7, 8, 1.5 - (i + 1) * .3), '#a8a296');
    local(K, at, SUMMIT + 9, at_(SUMMIT + 9, 1, 3.4), 0); for (const x of [-1.5, 1.5]) K.box(x - .07, x + .07, -1, 2.1, -.07, .07, dark); plaque(K, -1.8, 1.8, 2.1, 3, .05, '武嶺瞭望臺', '#6a281d', '#f4d06a');
  });

  put(100, (K, at) => {
    beside(K, at, 100, 1, 11, .1);
    K.box(-9, 9, -5, 0, -6, 4, '#b9b4a8'); K.box(-2.6, 2.6, 0, .9, -2.6, 2.6, '#8f8b80'); K.box(-1.9, 1.9, .9, 1.6, -1.9, 1.9, '#a8a49a');
    K.cyl(0, 0, 1.6, 8.4, .75, .45, '#d9d5ca', 8); K.cyl(0, 0, 8.4, 9.2, .45, .05, '#c8392c', 8);
    plaque(K, -3.4, 3.4, 2.1, 3.4, 2.2, '台灣地理中心', '#6a281d', '#f4d06a');
    for (const x of [-7.5, 7.5]) { K.box(x - .5, x + .5, 0, 3.6, 2.6, 3.6, '#a43a2c'); K.box(x - .75, x + .75, 3.6, 4, 2.3, 3.9, '#5b6166'); }
  });
  put(21120, (K, at) => {
    beside(K, at, 21120, 1, 4, 0);
    K.box(-.9, .9, -3, .5, -.6, .6, '#9d998c'); K.box(-.65, .65, .5, 9, -.3, .3, '#e9e2cf'); K.cyl(0, .32, 7.4, 8.4, .42, .42, '#d8442c', 10);
    for (const [ch, y] of [['仁', 5.4], ['愛', 3.9], ['鄉', 2.4]]) K.face(-.55, .55, y, y + 1.2, .34, '#ffffff', NAME(ch), .4);
    K.box(-4, -1.6, .9, 2.8, -.1, .1, '#cfd8d2'); for (const x of [-3.8, -1.8]) K.box(x - .08, x + .08, -1, .9, -.08, .08, '#2b4a86');
  });
  put(21475, (K, at) => {
    beside(K, at, 21475, -1, 12, .1);
    K.box(-5, 5, -5, 0, -3, 3, '#8f8b80'); K.box(-3.2, 3.2, 0, 1.2, -1.4, 1.4, '#55565a');
    for (const [x, h, z] of [[-2.2, 1.7, .2], [-.9, 2.5, -.3], [.4, 2.1, .3], [1.6, 2.8, -.2], [2.5, 1.2, .4]]) { K.cyl(x, z, 1.2, 1.2 + h * .7, .36, .26, '#2f3a34', 7); K.cyl(x, z, 1.2 + h * .7, 1.2 + h, .22, .2, '#2f3a34', 7); K.bar([x, 1.2 + h * .6, z], [x + .7, 1.2 + h * .5, z + .2], .12, '#2f3a34'); }
    plaque(K, -2.6, 2.6, .2, 1, 1.45, '霧社紀念公園', '#23241f', '#f4d06a');
  });

  for (const [s, side, e] of HOUSES) put(s, (K, at) => {
    const p = point(s, side, e, {}), y = meshAt(p.x, p.z) - T.roadY(s); if (world.roadDist(p.x, p.z) < e - 5 || Math.abs(y) > 10) return;
    const R = rng(s); beside(K, at, s, side, e, y + .2);
    house(K, 8 + R() * 6, 6 + R() * 2.5, 2 + (R() < .4 ? 1 : 0), ['#7a3428', '#4a3328', '#2f4a5a', '#8a4a2c', '#3f5a44'][R() * 5 | 0], ['#efe8d8', '#e8d2a8', '#f2efe8', '#d9b49a'][R() * 4 | 0]);
    if (R() < .35) plaque(K, -2, 2, .9, 1.7, 5.2, R() < .5 ? '高山咖啡' : '山莊民宿', '#5b3a26', '#f4e8c8');
  });
  put(29750, (K, at, group) => {
    beside(K, at, 29750, 1, 34, .1);
    house(K, 12, 8, 2, '#5d646c', '#efe8d8');
    for (const x of [-9.5, 9.5]) { K.cyl(x, 0, -4, 9, 1.9, 1.9, '#e8e2d2', 10); K.cyl(x, 0, 9, 17, 2.4, .05, '#6c737c', 10); for (const y of [2.4, 5.6]) K.box(x - .45, x + .45, y, y + 1.3, 1.8, 2, '#31414c'); }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(12, 28).rotateX(-Math.PI / 2).scale(1, 1, .7), new THREE.MeshStandardMaterial({ color: '#2f5a44', roughness: .12, metalness: .35 })), c = at(29750, at_(29750, 1, 17), T.roadY(29750) + .05); pond.position.set(c.x, c.y, c.z); group.add(pond);
    for (let i = 0; i < 9; i++) { const v = 29710 + i * 10, p = at(v, at_(v, 1, 4.5), T.roadY(v) - .2); for (const [g, m] of [[F.conifers[3].trunk, F.bark], [F.conifers[3].needles, F.needles]]) { const q = new THREE.Mesh(g, m); q.position.set(p.x, p.y, p.z); q.scale.set(.6, .8, .6); q.userData.shared = true; group.add(q); } }
  });
  put(29875, (K, at) => {
    beside(K, at, 29875, -1, 13, .1); const R = rng(3);
    K.box(-13, 13, -6, 0, -6, 4, '#8f8b80'); K.box(-11, 11, 0, 4.4, -5, 0, '#f4f4f0');
    for (let i = 0; i < 46; i++) { const x = -10.6 + R() * 20.6, y = .2 + R() * 3.4; K.box(x, x + .4 + R() * 1.3, y, y + .3 + R() * .8, 0, .03 + i * .001, '#1c1c1c'); }
    for (let x = -8; x <= 6; x += 3.5) K.box(x, x + 2.4, 0, 2.6, .06, .12, '#31414c'); K.box(-11.6, 11.6, 4.4, 5, -5.4, 1.4, '#f2b616');
    K.box(9.6, 12.8, 0, 11, .6, 1.6, '#f2b616'); plaque(K, -6.5, 6.5, 5.2, 6.6, .9, '清境旅遊服務中心', '#f2b616', '#3a2a10');
  });
  put(39245, (K, at) => {
    for (const [ds, e] of [[0, 9], [34, 11], [-30, 10]]) { beside(K, at, 39245 + ds, -1, e, .1); house(K, 8, 5, 1, '#5b4a3a', '#d9d4c4'); }
    local(K, at, 39245, at_(39245, -1, 2.4), 0); for (const x of [-2.4, 2.4]) K.box(x - .08, x + .08, -1, 3, -.08, .08, '#8d9092'); plaque(K, -2.6, 2.6, 3, 4, .05, '雪季管制站', '#c8821e', '#1a1a18');
  });
  put(45605, (K, at) => {
    const s = 45605; beside(K, at, s, 1, 9, .05);
    K.box(-13, 13, -12, 0, -5, 4, '#b9b4a8'); for (let i = 0; i < 8; i++) { const a = -.62 + i * .155, b = a + .155, q = t => [Math.sin(t) * 18, 16 - Math.cos(t) * 18]; const [x0, z0] = q(a), [x1, z1] = q(b); K.quad([x0, .5, z0], [x1, .5, z1], [x1, 2.2, z1], [x0, 2.2, z0], '#6b717c'); K.quad([x1, .5, z1 - .3], [x0, .5, z0 - .3], [x0, 2.2, z0 - .3], [x1, 2.2, z1 - .3], '#6b717c'); K.quad([x0, 0, z0 + .03], [x1, 0, z1 + .03], [x1, .5, z1 + .03], [x0, .5, z0 + .03], '#9a968a'); K.quad([x1, 0, z1 - .33], [x0, 0, z0 - .33], [x0, .5, z0 - .33], [x1, .5, z1 - .33], '#9a968a'); K.quad([x0, 2.2, z0], [x1, 2.2, z1], [x1, 2.2, z1 - .3], [x0, 2.2, z0 - .3], '#c9c5b8'); }
    plaque(K, -6.2, 1.2, .7, 1.7, -1.65, '合歡山國際暗空公園', '#1c1d20'); plaque(K, 2.4, 5.6, .7, 2, -1.3, '鳶峰', '#1c1d20', '#e0b23a');
    for (let x = -12.6; x <= 12.6; x += 1.4) K.box(x - .06, x + .06, 0, 1.2, -4.8, -4.68, '#eef0ee'); K.box(-12.8, 12.8, 1.15, 1.28, -4.85, -4.65, '#eef0ee');
  });
  put(50595, (K, at) => {
    beside(K, at, 50595, -1, 22, .05); house(K, 14, 7, 1, '#4a4f54', '#cfc8b8'); plaque(K, -2.4, 2.4, 2.2, 3.2, 3.7, '昆陽', '#6a4a2c');
    for (let i = 0; i < 6; i++) { const v = 50566 + i * 10; local(K, at, v, at_(v, -1, 8), .05, Math.PI / 2); car(K, 0, 0, 0, ['#e8e8e4', '#2b2f36', '#a8342c', '#8d9399', '#31507a'][i % 5]); }
  });
  put(54085, (K, at) => { const p = point(54085, 1, 60, {}), y = meshAt(p.x, p.z) - T.roadY(54085); beside(K, at, 54085, 1, 60, y); house(K, 24, 9, 3, '#3a3f46', '#b9b6ac'); plaque(K, -3, 3, 8.6, 9.6, 4.8, '松雪樓', '#3a3f46'); });
  put(57710, (K, at) => {
    beside(K, at, 57710, 1, 16, .05); house(K, 9, 6, 1, '#5b4a3a', '#d9d4c4'); plaque(K, -2, 2, 2.1, 3, 3.2, '小風口', '#6a4a2c');
    lot(K, at, 57662, 57702, 1, 1, 7.8);
    for (let i = 0; i < 5; i++) { const v = 57668 + i * 7; local(K, at, v, at_(v, 1, 5), .05, 0); car(K, 0, 0, 0, ['#e8e8e4', '#2b2f36', '#8d9399'][i % 3]); }
  });
  put(62150, (K, at) => {
    beside(K, at, 62150, -1, 7, .05);
    K.box(-4, 4, -5, 0, -2.5, 2.5, '#8f8b80'); K.box(-1.8, 1.8, 0, .8, -1.2, 1.2, '#a8a49a'); K.box(-.7, .7, .8, 6.4, -.5, .5, '#d9d5ca'); K.cyl(0, 0, 6.4, 7.2, .7, .05, '#9d998c', 4);
    plaque(K, -2.4, 2.4, 1.2, 2.3, 1.25, '開路紀念碑', '#6a281d', '#f4d06a');
  });

  put(SUMMIT - 70, (K, at) => {
    const s = SUMMIT - 70, W = T.width(s); local(K, at, s, W / 2, 0); const h = W / 2 + 1.5;
    for (const u of [-1, 1]) { K.box(u * h - .28, u * h + .28, -1, 7.4, -.28, .28, '#7a2a1e'); K.box(u * h - .5, u * h + .5, -1, .7, -.5, .5, '#9d998c'); }
    K.box(-h - .8, h + .8, 7.4, 7.8, -.4, .4, '#7a2a1e'); gable(K, -h - .8, h + .8, -.8, .8, 7.9, .9, '#b23a22', '#7a2a1e');
    plaque(K, -4.4, -1.2, 5.6, 7.2, .3, '武嶺', '#6a281d', '#f4d06a'); plaque(K, -.6, 4.6, 5.9, 6.9, .3, '海拔 3275 公尺', '#6a281d');
  });
  put(SUMMIT - 25, (K, at) => {
    local(K, at, SUMMIT - 25, at_(SUMMIT - 25, 1, 2.4), 0); for (const x of [-2.6, 2.6]) K.box(x - .09, x + .09, -1, 2.6, -.09, .09, '#8d9092'); plaque(K, -3, 3, 2.6, 3.8, .06, '台灣公路最高點');
    plaque(K, -3, 3, 1.3, 2.3, .06, '海拔 3275 公尺', '#6a4a2c');
  });
  put(SUMMIT, (K, at, group) => {
    const s = SUMMIT; beside(K, at, s, -1, 8, .05);
    const red = '#b0301f', tile = '#a8341f', stone = '#e8e6de';
    K.box(-6, 6, -6, .05, -6, 5, '#8a5244'); K.box(-2.4, 2.4, .05, .6, -1, 1, '#5a3326');
    for (const x of [-1.7, 1.7]) K.box(x - .17, x + .17, .6, 3.3, -.17, .17, red);
    K.box(-1.5, 1.5, .8, 3, -.14, .14, stone); plaque(K, -1.25, 1.25, 1.7, 2.8, .18, '武嶺', '#e8e6de', '#1a1a18'); plaque(K, -1.3, 1.3, .95, 1.4, .18, '海拔 3275 公尺', '#e8e6de', '#1a1a18');
    for (const [y, c] of [[2.9, '#e0b23a'], [.75, '#2b4a86']]) K.box(-1.52, 1.52, y, y + .14, .12, .17, c);
    K.box(-2.3, 2.3, 3.3, 3.6, -.5, .5, red);
    const roof = (x, z, y0, y1, up) => { const A = [-x, y0 + up, z], B = [x, y0 + up, z], C = [x, y0 + up, -z], D = [-x, y0 + up, -z], m0 = [0, y0, z], m1 = [x * .9, y0, 0], m2 = [0, y0, -z], m3 = [-x * .9, y0, 0], e = [-x * .5, y1, 0], f = [x * .5, y1, 0]; for (const q of [[A, m0, f, e], [m0, B, f, f], [B, m1, f, f], [m1, C, f, f], [C, m2, e, f], [m2, D, e, e], [D, m3, e, e], [m3, A, e, e]]) { K.quad(...q, tile); K.quad(q[0], q[3], q[2], q[1], '#6a1f14'); } K.box(-x * .55, x * .55, y1 - .05, y1 + .25, -.14, .14, '#d9772a'); };
    roof(3.3, 1.8, 3.55, 4.7, .65);
    for (let x = -5.8; x <= 5.8; x += 1.45) K.box(x - .07, x + .07, .05, 1.15, -5.9, -5.76, '#9a9da0'); K.box(-5.9, 5.9, 1.1, 1.24, -5.95, -5.72, '#9a9da0');
    for (let z = -5.8; z <= 4; z += 1.4) for (const x of [-5.85, 5.85]) K.box(x - .07, x + .07, .05, 1.15, z - .07, z + .07, '#9a9da0'); for (const x of [-5.85, 5.85]) K.box(x - .1, x + .1, 1.1, 1.24, -5.9, 4, '#9a9da0');
    for (let i = 0; i < 7; i++) K.box(6.2 + i * .55, 7 + i * .55, -4, .1 + i * .38, -4, -1, '#a8a296');
  });
  put(SUMMIT - 90, (K, at) => {
    for (let i = 0; i < 9; i++) { const v = SUMMIT - 130 + i * 5.2; if (i === 4) continue; local(K, at, v, at_(v, -1, 6.2), .08, 0); car(K, 0, 0, 0, ['#e8e8e4', '#2b2f36', '#a8342c', '#8d9399', '#31507a'][(i * 3) % 5]); }
    for (let i = 0; i < 6; i++) { const v = SUMMIT - 55 + i * 18, p = at(v, at_(v, 1, 1.8), T.roadY(v)); K.at(p.x, p.y, p.z, -p.h); K.box(-.04, .04, -.5, 4.2, -.04, .04, '#cfd2d4'); K.quad([0, 4.2, 0], [0, 3.2, 0], [1.1, 3.4, .2], [1.1, 4.1, .2], ['#d9432c', '#f2b616', '#2b6ea8'][i % 3]); K.quad([0, 3.2, 0], [0, 4.2, 0], [1.1, 4.1, .2], [1.1, 3.4, .2], ['#d9432c', '#f2b616', '#2b6ea8'][i % 3]); }
  });

  const paint = (g, hex) => { const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const sheepG = mergeGeometries([paint(new THREE.IcosahedronGeometry(.5, 1).scale(.95, .8, 1.35).translate(0, .75, 0), '#eee9dc'), paint(new THREE.IcosahedronGeometry(.22, 1).scale(.8, .9, 1.2).translate(0, .98, .8), '#2e2a26'), ...[[-.24, -.4], [.24, -.4], [-.24, .4], [.24, .4]].map(([x, z]) => paint(new THREE.BoxGeometry(.11, .46, .11).toNonIndexed().translate(x, .23, z), '#2e2a26'))].map(g => g.index ? g.toNonIndexed() : g));
  const sheepM = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2a2822' });

  const ribbon = (mat, q, rows, uvf, tint) => {
    const v = [], uv = [], col = [], ix = []; let prev = null, k = 0;
    for (const r of rows) { if (!r) { prev = null; continue; } for (const [x, y, z, c, s, t] of r) { v.push(x - q.origin.x, y - q.origin.y, z - q.origin.z); uv.push(...uvf(s, t)); if (tint) col.push(c, c, c); } if (prev !== null) for (let j = 0; j < r.length - 1; j++) ix.push(prev + j, k + j, prev + j + 1, prev + j + 1, k + j, k + j + 1); prev = k; k += r.length; }
    if (!ix.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; q.group.add(m);
  };

  function* slopes(q) {
    const { s0, s1 } = q;
    for (const [list, mat] of [[ROCK, rockM], [SLATE, slateM]]) for (const [a, b, H] of list) {
      if (s1 <= a || s0 >= b) continue;
      const side = uphill(a, b), rows = [];
      for (let s = Math.max(s0, a); s <= Math.min(s1, b) + .1; s += 4) {
        const v = Math.min(s, T.length - 1), p = point(v, side, 2.1, {}), grow = Math.min(1, (v - a) / 45 + .12, (b - v) / 45 + .12);
        if (!open(v) || world.roadDist(p.x, p.z, v) < .5) { rows.push(null); continue; }
        const h = H * grow * (.65 + noise(v / 33, side) * .7), base = T.roadY(v), jag = mat === slateM ? 2.2 : 1.6;
        rows.push([0, .12, .28, .46, .7, 1].map((k, i) => { const y = i / 5 * h, o = point(v, side, 2.1 + h * k * .55 + (noise(v / 6, i * 3.1) - .5) * jag * (i ? 1 : .2), {}); return [o.x, base - .6 + y, o.z, .7 + noise(v / 17, i * 1.7) * .6, v, y]; }).concat([[0, 1]].map(() => { const e = 3 + h * .9, o = point(v, side, e, {}); return [o.x, Math.min(base - .6 + h + 1.5, meshAt(o.x, o.z)), o.z, .6, v, h + 2]; })));
      }
      ribbon(mat, q, side < 0 ? rows : rows.map(r => r && r.slice().reverse()), (s, t) => [s / 14, t / 10], true);
      yield;
    }
  }

  const free = (s, d, r) => { if (world.lot?.(s, d) || s < 0 || s > T.length - 1 || !open(s) || (world.townAt?.(s) ?? 'farm') !== 'farm') return null; const p = T.pos(s, d, {}); if (world.roadDist(p.x, p.z) < r) return null; const y = meshAt(p.x, p.z); return Math.abs(y - T.roadY(s)) > 60 ? null : y; };
  const lods = new Set();

  function* plants(q) {
    const { s0, s1 } = q; if (s1 < 29000) return;
    const R = rng(q.i * 733 + 5), trees = F.conifers.map(() => []), grass = [], sheep = [], Y = s => T.roadY(s);
    let count = 0;
    for (let s = s0; s < s1; s += 4) {
      const pine = smooth(34000, 36500, s) * (1 - smooth(48500, ALPINE, s)) + .9 * smooth(60000, 61500, s), tuft = smooth(40000, 47000, s), fir = smooth(50500, 52000, s) * (1 - smooth(60000, 61000, s)), row = s > 28600 && s < 34500;
      for (const side of [-1, 1]) {
        if (sighted(s, side) || faced(s, side) || lodge(s, side) || side < 0 && s > 31330 && s < 31640) continue;
        for (let n = 0; n < 3; n++) if (R() < pine * (.25 + .5 * noise(s / 80, side * 7 + n))) {
          const e = 3.8 + [0, 7, 20][n] + R() * [6, 13, 34][n], v = s + R() * 3, d = at_(s, side, e), y = free(v, d, 2.8); if (y === null) continue;
          const kind = R() < .55 ? 1 : R() < .5 ? 0 : 3, size = .45 + R() * .55;
          if (T.view(s, side) && y + F.conifers[kind].height * size > Y(s) + 1) continue;
          const tone = .62 + R() * .4; trees[kind].push([v, d, y - .3, size, size * (.85 + R() * .4), size, R() * 6.3, new THREE.Color(tone * .95, tone, tone * .92)]);
        }
        if (fir > 0 && side === sideOf(s) && noise(s / 110, 3.3) > .52) for (let n = 0; n < 3; n++) { const e = 22 + R() * 55, d = at_(s, side, e), y = free(s + R() * 4, d, 4); if (y === null || y > Y(s) - 6) continue; const size = .35 + R() * .35, tone = .45 + R() * .2; trees[0].push([s + R() * 3, d, y - .3, size, size, size, R() * 6.3, new THREE.Color(tone * .9, tone, tone)]); }
        if (row && side < 0 && noise(s / 160, 9.1) > .62) { const y = free(s, at_(s, side, 24), 3); if (y !== null && Math.abs(y - Y(s)) < 14) trees[0].push([s, at_(s, side, 24), y - .3, .55, .75, .55, 0, new THREE.Color(.62, .7, .66)]); }
        if (tuft > 0) for (let n = 0; n < 6; n++) { if (R() > tuft * .8) continue; const e = 2.3 + R() * R() * 26, d = at_(s, side, e), v = s + R() * 3.5, y = free(v, d, 1.8); if (y === null) continue; const size = .55 + R() * .9, tone = .85 + R() * .4; grass.push([v, d, y - .05, size, size * .65, size, R() * 6.3, new THREE.Color(tone * 1.9, tone * 1.55, tone * .7)]); }
        if (inPasture(s) && noise(s / 55, side * 4.7) > .5) for (let n = 0; n < 2; n++) { if (R() > .4) continue; const e = 6 + R() * 26, d = at_(s, side, e), v = s + R() * 4, y = free(v, d, 3); if (y === null || Math.abs(y - Y(v)) > 14) continue; const size = .9 + R() * .35; sheep.push([v, d, y - .05, size, size, size, R() * 6.3]); }
      }
      if (++count % 8 === 0) yield;
    }
    for (let v = 0; v < 4; v++) {
      if (!trees[v].length) continue; const c = F.conifers[v], near = [q.inst(c.trunk, F.bark, trees[v]), q.inst(c.needles, F.needles, trees[v])], distant = q.inst(c.far, c.farMat, trees[v]);
      for (const m of [...near, distant]) if (m) m.userData.shared = true;
      lods.add({ group: q.group, s: (s0 + s1) / 2, near, far: distant });
      yield;
    }
    { const m = q.inst(F.shrub, F.leaves, grass); if (m) m.userData.shared = true; }
    { const m = q.inst(sheepG, sheepM, sheep); if (m) m.userData.shared = true; }
  }

  function* fences(q) {
    const { s0, s1, at } = q; if (!PASTURE.some(([a, b]) => s1 > a && s0 < b)) return;
    const K = new Kit(); K.at(0, 0, 0, 0);
    for (const side of [-1, 1]) {
      let prev = null;
      for (let s = s0; s <= s1 + .1; s += 3) {
        const v = Math.min(s, T.length - 1), p = point(v, side, 3.6, {});
        if (!inPasture(v) || !open(v) || world.roadDist(p.x, p.z) < 2) { prev = null; continue; }
        const o = at(v, at_(v, side, 3.6), meshAt(p.x, p.z)); K.box(o.x - .09, o.x + .09, o.y - .4, o.y + 1.15, o.z - .09, o.z + .09, '#8a6a48');
        if (prev) for (const h of [.5, 1]) K.bar([prev.x, prev.y + h, prev.z], [o.x, o.y + h, o.z], .07, '#9a7a54');
        prev = { x: o.x, y: o.y, z: o.z };
      }
    }
    const m = K.mesh(false); if (m) q.group.add(m); yield;
  }

  function* build(q) {
    const { s0, s1, at, group, strip } = q, here = places.filter(p => p[0] >= s0 && p[0] < s1);
    if (here.length) { const K = new Kit(); for (const [, f] of here) f(K, at, group, q); const m = K.mesh(false); if (m) group.add(m); yield; }
    if (s1 > RED[0] && s0 < RED[1]) { const Y = s => T.roadY(s) + .032, W = s => T.width(s); for (const [a, b] of [[() => .1, () => .23], [s => W(s) - .23, s => W(s) - .1]]) strip(s => [[a(s), Y(s)], [b(s), Y(s)]], redM, { a: Math.max(s0, RED[0]), b: Math.min(s1, RED[1]) }); }
    const floorSlab = (a, b, e0, e1) => { if (s1 <= a || s0 >= b) return; strip(s => [[at_(s, -1, e0), T.roadY(s) + .02], [at_(s, -1, e1), T.roadY(s) + .02]], brickM, { a: Math.max(s0, a), b: Math.min(s1, b), uv: (s, d) => [s / 4, d / 4] }); };
    floorSlab(SUMMIT - 140, SUMMIT + 24, 2.2, 9);
    yield* slopes(q);
    yield* fences(q);
    yield* plants(q);
  }

  let last = 0;
  const mistC = new THREE.Color('#d3d9dc'), tone = new THREE.Color();
  let mist = 0;
  world.layers.push({
    build,
    update(dt, st) {
      if (!st.scene) return;
      const k = st.s / 1000, low = /dawn|pm/.test(weather.time) ? 1 : 0, amount = smooth(low ? 24 : 38, low ? 28 : 41, k) * (1 - smooth(low ? 60 : 58.5, low ? 61.8 : 60.5, k)), sea = low ? clamp(T.roadY(st.s) - 165, 1500, 2950) : clamp(T.roadY(st.s) - 240, 2250, 2850);
      air.uLow.value = low;
      air.uOrg.value.set(st.o.x, st.o.y, st.o.z); air.uTime.value = st.clock % 3600; air.uSea.value = amount > 0 ? sea : -1e6; air.uAmount.value = amount * .5;
      air.uHaze.value = .24 + .3 * smooth(46, 52, k); air.uLake.value = -1e6; air.uCrag.value = .7 * smooth(43, 50, k) * (1 - smooth(59, 61, k));
      let i = 0; while (i < FOG.length - 2 && k > FOG[i + 1][0]) i++; const a = FOG[i], b = FOG[i + 1], t = clamp((k - a[0]) / (b[0] - a[0]), 0, 1); st.scene.fog.near = a[1] * (b[1] / a[1]) ** t; st.scene.fog.far = a[2] * (b[2] / a[2]) ** t;
      mist = .75 * smooth(36, 40, k) * (1 - smooth(47, 52, k)); st.scene.onBeforeRender = () => { if (mist > 0) st.scene.fog.color.lerp(tone.copy(mistC).multiplyScalar(1 - .93 * THREE.MathUtils.smoothstep(dark_.value, .4, 1)), mist); };
      for (const l of lods) { if (!l.group.parent) { lods.delete(l); continue; } const d = l.s - st.s, close = d < 340 && d > -220; for (const m of l.near) if (m) m.visible = close; if (l.far) l.far.visible = !close; }
      if (st.G?.mode === 'race' && last < SUMMIT - 80 && st.s >= SUMMIT - 80 && st.s - last < 200) st.G.say?.('武嶺 3275 公尺', '台灣公路最高點', 3.5);
      last = st.s;
    },
  });
}
