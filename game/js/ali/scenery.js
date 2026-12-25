import { weather } from '../weather.js';
import { night as dark_ } from '../relief.js';
import * as THREE from 'three';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { M } from '../world.js';
import { Kit, NAME, SHIELD, car } from '../east/towns.js';
import { air } from '../east/eterrain.js';
import { cliffMat } from '../east/verge-e.js';
import { height } from '../east/erelief.js';
import { getFlora } from '../central/flora.js';
import { FOG } from './config.js';

const TEA = [[21300, 24700], [28600, 30850], [31950, 33200]], TEA_ROWS = 15;
const CEDAR = [44900, 56600], PINE = [56600, 75300], GRASS = [72600, 75850];
const CUTS = [[6950, 7450, 16], [16900, 17300, 8], [52700, 53250, 14], [71050, 71600, 9]], BANKS = [[3150, 3300, 2.5], [30050, 30340, 3.2], [33700, 34100, 2.8]];
const PARKED = [[20720, 20880, -1], [20760, 20870, 1], [75690, 75810, -1]];
const OPEN = [[2800, -1], [3335, -1], [3400, -1], [21120, -1], [21190, -1], [55810, -1], [65350, 1], [69120, -1], [75230, -1]], VISTA = { at: 74450, x: [23.47, 120.9573] };
const SKYLINE = [[[-34, .02], [-26, .1], [-19, .085], [-12, .15], [-7, .135], [0, .215], [3, .17], [7, .19], [12, .125], [18, .14], [26, .07], [36, .015]], [[-40, .04], [-28, .13], [-20, .115], [-10, .1], [-2, .13], [9, .1], [15, .175], [21, .12], [30, .135], [42, .02]]];
const BRIDGE = [38700, 38895], TRAIN = { s0: 44290, s1: 44620, side: -1, e: 10 };

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 3 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const teaTex = () => canvasTex(256, 256, (x, w, h, R) => {
  x.fillStyle = '#39602c'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = R(); x.fillStyle = v < .3 ? '#22401d' : v < .7 ? '#4a7a34' : v < .93 ? '#62913c' : '#86aa4c'; x.beginPath(); x.ellipse(R() * w, R() * h, 2 + R() * 5, 1.5 + R() * 3, R() * 3.14, 0, 6.3); x.fill(); }
});
const stoneTex = () => canvasTex(256, 128, (x, w, h, R) => {
  x.fillStyle = '#3f3f39'; x.fillRect(0, 0, w, h);
  for (let row = 0, y = 0; y < h; row++, y += 21) for (let px = -(row % 2) * 20; px < w;) { const bw = 24 + R() * 30, v = 80 + R() * 62; x.fillStyle = `rgb(${v},${v - 1},${v - 9})`; x.beginPath(); x.roundRect(px + 2, y + 2, bw - 4, 17, 6); x.fill(); px += bw; }
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(70,${100 + R() * 40},40,${.2 + R() * .4})`; x.beginPath(); x.ellipse(R() * w, R() * h * .4, 3 + R() * 10, 2 + R() * 4, 0, 0, 6.3); x.fill(); }
});

const hip = (K, x0, x1, z0, z1, y, h, color, ridge = color) => {
  const ix = (x1 - x0) * .24, iz = (z1 - z0) * .42, A = [x0 - .6, y, z1 + .6], B = [x1 + .6, y, z1 + .6], C = [x1 + .6, y, z0 - .6], D = [x0 - .6, y, z0 - .6], E = [x0 + ix, y + h, z1 - iz], F = [x1 - ix, y + h, z1 - iz], G = [x1 - ix, y + h, z0 + iz], H = [x0 + ix, y + h, z0 + iz];
  for (const q of [[A, B, F, E], [B, C, G, F], [C, D, H, G], [D, A, E, H], [E, F, G, H]]) K.quad(...q, color);
  K.box(x0 + ix, x1 - ix, y + h, y + h + .25, (z0 + z1) / 2 - .14, (z0 + z1) / 2 + .14, ridge);
};

export default function (world) {
  const T = world.T, F = getFlora(), P = {};
  if (!M.road.userData.lit) M.road.userData.lit = true, M.road.color.multiplyScalar(1.18);
  const tea = teaTex(), teaM = new THREE.MeshLambertMaterial({ map: tea, vertexColors: true, side: THREE.DoubleSide, emissive: '#26381c', emissiveMap: tea });
  const stoneM = new THREE.MeshLambertMaterial({ map: stoneTex(), side: THREE.DoubleSide });
  const soilM = new THREE.MeshLambertMaterial({ color: '#8d7552', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const bedM = new THREE.MeshLambertMaterial({ color: '#7c756a', side: THREE.DoubleSide });
  const at_ = (s, side, e) => side > 0 ? T.width(s) + e : -e;
  const open = s => !T.inTunnel(s) && !T.inShed(s) && !T.onBridge(s);
  const within = (list, s) => list.find(z => s >= z[0] && s < z[1]);
  const inside = (z, s) => s >= z[0] && s < z[1];
  const point = (s, side, e, o = {}) => T.pos(clamp(s, 0, T.length - 1), at_(s, side, e), o);

  const chunk = (size, f) => { const seen = new Map(), get = k => { let v = seen.get(k); if (v === undefined) seen.set(k, v = f(clamp(k * size, 0, T.length - 1))); return v; }; return s => { const u = s / size, k = Math.floor(u); return lerp(get(k), get(k + 1), u - k); }; };
  const probe = (s, side) => [30, 60, 100, 160].reduce((a, e) => { point(s, side, e, P); return a + height(P.x, P.z); }, 0);
  const lean = chunk(100, s => clamp((probe(s, -1) - probe(s, 1)) / 80, -1, 1));
  T.valley = s => lean(s - 150) + lean(s) * 1.5 + lean(s + 150) >= 0 ? 1 : -1;
  const sideOf = s => T.valley(s);

  const teaAt = (s, side) => !!within(TEA, s) && noise(s / 170, side * 3.7 + 20) < .7 && (world.townAt?.(s) ?? 'farm') === 'farm';
  const railZone = (s, side) => side === TRAIN.side && s > TRAIN.s0 - 20 && s < TRAIN.s1 + 20;
  const faced = (s, side) => [...CUTS, ...BANKS].some(([a, b]) => s > a && s < b && side === -sideOf((a + b) / 2));
  const farm = s => s > 120 && s < 2150;
  const gateway = (s, side) => side === -1 && s > 55610 && s < 55830;
  const sighted = (s, side) => OPEN.some(([q, k]) => side === k && s > q - 110 && s < q + 30);
  const view = T.view; T.view = (s, side) => view?.(s, side) || gateway(s, side) || sighted(s, side) || side === sideOf(s) && (s > 19800 && s < 27500 ? noise(s / 80, side * 8.2) < .78 : inside(GRASS, s) || inside(BRIDGE, s) || noise(s / 90, side * 8.2) < .3);
  T.bare = (s, side) => gateway(s, side) || sighted(s, side) && noise(s / 20, side) < .85 || farm(s) && noise(s / 55, side * 4.1) < .8 || teaAt(s, side) || railZone(s, side) || inside(GRASS, s) && noise(s / 60, side * 2.7) < .7;
  const eyes = [55650, 55675, 55700, 55725, 55750, 55775].map(s => T.pos(s, T.width(s) / 2, {})), ends = [5, 16, 28].map(e => T.pos(55810, -e, {}));
  world.hides = (x, z, r, top) => top > T.roadY(55810) + 1 && eyes.some(a => ends.some(b => { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < r + 1; }));
  world.ownWall = (s, side) => railZone(s, side) || faced(s, side) || s > GRASS[0] - 700 ? .05 : 0;

  world.shapers.push((x, z, h) => {
    const q = T.near(x, z); if (q.dist > 40 || q.s < TRAIN.s0 - 30 || q.s > TRAIN.s1 + 30) return h;
    const p = T.pos(q.s, 0, P), d = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h), e = TRAIN.side > 0 ? d - T.width(q.s) : -d;
    if (e < 2) return h;
    const w = (1 - smooth(TRAIN.e + 4, TRAIN.e + 16, e)) * smooth(TRAIN.s0 - 30, TRAIN.s0, q.s) * (1 - smooth(TRAIN.s1, TRAIN.s1 + 30, q.s));
    return lerp(h, T.roadY(q.s) - .5, w);
  });

  world.paint.push((w, x, z, h, slope, s) => {
    if (farm(s) && slope < .12) w[0] = .9, w[1] = 0, w[2] *= .1;
    if (within(TEA, s) && slope < .9) w[2] *= .25, w[0] = 0, w[1] = 0;
    if (s > GRASS[0] - 600) { w[2] *= .2; if (noise(x / 70, z / 70) < .72) w[0] = .5, w[1] = 0; }
  });

  const bearing = (() => { const [la, lo] = VISTA.x, o = T.pos(VISTA.at, 0, {}); const x = (lo - 121.4979022) * 111320 * Math.cos(23.8 * Math.PI / 180), z = -(la - 25.0766762) * 110700; return { x: o.x, y: o.y, z: o.z, a: Math.atan2(x - o.x, o.z - z) }; })();
  world.shapers.push((x, z, h) => {
    const dx = x - bearing.x, dz = z - bearing.z, d = Math.hypot(dx, dz); if (d < 25 || d > 7000) return h;
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, -dz) - bearing.a), Math.cos(Math.atan2(dx, -dz) - bearing.a))); if (off > .7) return h;
    const w = (1 - smooth(.42, .7, off)) * smooth(25, 110, d), cap = bearing.y + 2 + d * .05; return h > cap ? lerp(h, cap, w) : h;
  });

  const skyline = new THREE.Group(), RAD = 5200;
  SKYLINE.forEach((line, i) => {
    const v = [], ix = [];
    line.forEach(([deg, el], k) => { const a = bearing.a + deg * Math.PI / 180, r = RAD - i * 60, x = Math.sin(a) * r, z = -Math.cos(a) * r; v.push(x, -600, z, x, el * r, z); if (k) ix.push(2 * k - 2, 2 * k, 2 * k - 1, 2 * k, 2 * k + 1, 2 * k - 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: i ? '#566d8c' : '#7f97b4', side: THREE.DoubleSide, fog: false })); m.onBeforeRender = () => m.material.color.set(i ? '#566d8c' : '#7f97b4').multiplyScalar(1 - .9 * THREE.MathUtils.smoothstep(dark_.value, .4, 1)); m.renderOrder = -.6 + i * .1; m.frustumCulled = false; skyline.add(m);
  });
  skyline.visible = false; world.scene.add(skyline);

  const meshAt = (x, z) => world.land.meshY(x, z) ?? world.land.surface(x, z).h;
  const meshY = (s, d) => { const p = T.pos(clamp(s, 0, T.length - 1), d, P); return meshAt(p.x, p.z); };

  const places = [], put = (s, build) => places.push([s, build]);
  const local = (K, at, s, d, y, turn = 0) => { const p = at(s, d, T.roadY(clamp(s, 0, T.length - 1)) + y); K.at(p.x, p.y, p.z, -p.h + turn); return p; };
  const lot = (K, at, a, b, side, e0, e1) => {
    K.at(0, 0, 0, 0); const Q = (s, e, y) => { const p = at(s, at_(s, side, e), T.roadY(s) + y); return [p.x, p.y, p.z]; }, two = (p, q, r, t, c) => { K.quad(p, q, r, t, c); K.quad(t, r, q, p, c); };
    for (let s = a; s < b; s += 4) {
      const t = Math.min(b, s + 4); two(Q(s, e0, .03), Q(t, e0, .03), Q(t, e1, .03), Q(s, e1, .03), '#56575a'); two(Q(s, e1, -10), Q(t, e1, -10), Q(t, e1, .75), Q(s, e1, .75), '#8b8980'); two(Q(s, e1 - .3, .03), Q(t, e1 - .3, .03), Q(t, e1 - .3, .75), Q(s, e1 - .3, .75), '#9a988f'); two(Q(s, e1 - .3, .75), Q(t, e1 - .3, .75), Q(t, e1, .75), Q(s, e1, .75), '#a8a69c');
    }
    for (const s of [a, b]) two(Q(s, e0, -10), Q(s, e1, -10), Q(s, e1, .03), Q(s, e0, .03), '#8b8980');
  };
  const beside = (K, at, s, side, e, y, turn = side * Math.PI / 2) => local(K, at, s, at_(s, side, e), y, turn);
  const plaque = (K, x0, x1, y0, y1, z, name, bg = '#0b6b41', ink = '#ffffff') => { K.box(x0 - .15, x1 + .15, y0 - .15, y1 + .15, z - .16, z - .02, bg); K.face(x0, x1, y0, y1, z, ink, NAME(name), .4); };

  for (const [s, name, side, bg] of [[180, '番路', 1], [2500, '觸口', 1], [2690, '觸口橋', 1], [17595, '龍美', -1], [22450, '隙頂', 1], [30780, '石棹', 1], [38640, '芙谷峩橋', 1, '#6a4a2c'], [44180, '十字路', 1], [55700, '阿里山', 1, '#6a3a28'], [63225, '信義鄉', -1], [63665, '自忠', 1], [69060, '鹿林神木', -1, '#6a4a2c'], [74920, '塔塔加', -1, '#6a3a28']]) put(s, (K, at) => {
    local(K, at, s, at_(s, side, 2.2), 0); const half = Math.max(1.3, name.length * .34);
    K.box(-.07, .07, -1, 2.3, -.07, .07, '#8d9092'); plaque(K, -half, half, 2.3, 3.15, .05, name, bg);
  });
  for (let s = 4000; s < T.length - 1000; s += 5000) put(s, (K, at) => { if (!open(s)) return; local(K, at, s, T.width(s) + 2, 0); K.box(-.06, .06, -1, 1.9, -.06, .06, '#8d9092'); K.face(-.45, .45, 1.7, 2.6, .06, '#ffffff', SHIELD('18'), .3); });
  put(30950, (K, at) => {
    const s = 30950, W = T.width(s); local(K, at, s, W / 2, 0);
    for (const u of [-1, 1]) K.box(u * (W / 2 + 1.6) - .18, u * (W / 2 + 1.6) + .18, -1, 6.8, -.18, .18, '#8d9092');
    K.box(-W / 2 - 1.8, W / 2 + 1.8, 6.3, 6.6, -.12, .12, '#8d9092');
    plaque(K, -4.2, -.2, 5.4, 6.3, .2, '↑ 阿里山'); plaque(K, .2, 4.2, 5.4, 6.3, .2, '← 奮起湖'); plaque(K, .2, 4.2, 4.3, 5.2, .2, '達邦 →');
  });

  const temple = (K, x, w, y, tiers) => {
    for (let i = 0; i < tiers; i++) {
      const q = w * (1 - i * .24), h = y + i * 4.2;
      K.box(x - q / 2, x + q / 2, h, h + 3, -4 + i * .6, 1 - i * .6, '#c8a878');
      for (let u = x - q / 2; u <= x + q / 2 + .01; u += q / 5) K.cyl(u, 1.7 - i * .6, h, h + 3, .2, .2, '#b3241c', 8);
      for (let u = x - q / 2 + .6; u < x + q / 2 - 1; u += q / 5) K.box(u, u + q / 9, h + .3, h + 2.3, 1.02 - i * .6, 1.08 - i * .6, '#5a1c14');
      hip(K, x - q / 2 - .4, x + q / 2 + .4, -4.6 + i * .6, 2.2 - i * .6, h + 3, 1.6, '#e0901c', '#3f7a52');
    }
  };
  const ground = (s, side, e) => { const p = point(s, side, e, {}); return meshAt(p.x, p.z); };
  const via = (at, s, side, e, y) => { const p = at(s, at_(s, side, e), y); return [p.x, p.y, p.z]; };
  const hanging = (K, at, from, to) => {
    K.at(0, 0, 0, 0); const n = 18, red = '#c23a26', white = '#e6e2d8', wire = '#3c4044';
    const spot_ = (t, o, y) => { const s = lerp(from[0], to[0], t), e = lerp(from[1], to[1], t), x = from[1] === to[1] ? 0 : 1; return via(at, s + (x ? o : 0), -1, e + (x ? 0 : o), lerp(from[2], to[2], t) + y); };
    const sag = t => -Math.sin(t * Math.PI) * 2.4, cable = t => 1.6 + 11 * (2 * t - 1) ** 2;
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n;
      for (const o of [-1.2, 1.2]) {
        K.bar(spot_(a, o, sag(a)), spot_(b, o, sag(b)), .5, white); K.bar(spot_(a, o, sag(a) + 1.3), spot_(b, o, sag(b) + 1.3), .16, red);
        K.bar(spot_(a, o, cable(a)), spot_(b, o, cable(b)), .32, wire); if (i) K.bar(spot_(a, o, sag(a)), spot_(a, o, cable(a)), .12, red);
      }
      K.quad(spot_(a, -1.2, sag(a)), spot_(b, -1.2, sag(b)), spot_(b, 1.2, sag(b)), spot_(a, 1.2, sag(a)), '#8d877a'); K.quad(spot_(a, 1.2, sag(a)), spot_(b, 1.2, sag(b)), spot_(b, -1.2, sag(b)), spot_(a, -1.2, sag(a)), '#8d877a');
    }
    for (const t of [0, 1]) { for (const o of [-1.6, 1.6]) { K.bar(spot_(t, o, -22), spot_(t, o, 6), 1.5, '#aaa598'); K.bar(spot_(t, o, 6), spot_(t, o, 13.4), .9, red); } for (const y of [9.5, 13]) K.bar(spot_(t, -1.6, y), spot_(t, 1.6, y), .9, y > 10 ? red : white); }
  };
  put(2725, (K, at) => hanging(K, at, [2725, 7, T.roadY(2725) + .4], [2868, 24, T.roadY(2868) + .2]));
  put(3365, (K, at) => hanging(K, at, [3365, 36, T.roadY(3365) + 2], [3365, 165, Math.max(ground(3365, -1, 165), T.roadY(3365)) + 2]));
  put(21110, (K, at) => {
    local(K, at, 21110, at_(21110, -1, 3.6), 0); for (const x of [-1.9, 1.9]) K.box(x - .09, x + .09, -1, 2.4, -.09, .09, '#6a4a2c'); plaque(K, -2.1, 2.1, 2.4, 3.4, .05, '二延平步道', '#6a4a2c', '#f4e8c8');
    K.at(0, 0, 0, 0); let last = null;
    for (let i = 0; i <= 44; i++) {
      const s = 21112 + i * 1.1, e = 3.4 + i * 1.3, y = ground(s, -1, e) + .5, here = [via(at, s - .9, -1, e, y), via(at, s + .9, -1, e, y)];
      if (last) { K.quad(last[0], last[1], here[1], here[0], '#a57a4c'); K.quad(here[0], here[1], last[1], last[0], '#a57a4c'); for (const j of [0, 1]) { const up = p => [p[0], p[1] + 1.1, p[2]]; K.bar(here[j], up(here[j]), .16, '#5b3a26'); K.bar(up(last[j]), up(here[j]), .14, '#c39a68'); } }
      last = here;
    }
    const s = 21164, e = 63, y = ground(s, -1, e) + .6; local(K, at, s, at_(s, -1, e), y - T.roadY(s), -Math.PI / 4);
    K.box(-4, 4, -4, 0, -4, 4, '#8a6a48'); for (const x of [-3.4, 3.4]) for (const z of [-3.4, 3.4]) K.cyl(x, z, 0, 3.6, .24, .24, '#8a2c1c', 6); hip(K, -4.8, 4.8, -4.8, 4.8, 3.6, 2.2, '#6a3a28'); for (const z of [-3.9, 3.9]) K.box(-4, 4, 1, 1.18, z - .08, z + .08, '#c39a68');
  });

  put(3335, (K, at) => {
    beside(K, at, 3335, -1, 22, .2, -Math.PI / 4);
    K.box(-15, 15, -12, 0, -6, 4, '#9d998c'); for (let x = -14.6; x <= 14.6; x += 2.2) K.box(x - .12, x + .12, 0, 1.1, 3.6, 4, '#eeeae0'); K.box(-15, 15, 1.1, 1.3, 3.6, 4, '#eeeae0');
    temple(K, 0, 11, 0, 3); for (const x of [-10, 10]) temple(K, x, 6.5, 0, 2);
    plaque(K, -2.2, 2.2, 3.2, 4.2, 2.5, '龍隱寺', '#1c1a17', '#f4d06a');
  });

  put(55810, (K, at) => {
    beside(K, at, 55810, -1, 16, .1, -Math.PI / 14);
    const wood = '#a8743c', stone = '#b4afa4';
    K.box(-13, 13, -6, 0, -4, 6, '#77736a');
    for (const x of [-10.5, -3.6, 3.6, 10.5]) { K.box(x - 1.1, x + 1.1, 0, 2.2, -1.1, 1.1, stone); K.box(x - .9, x + .9, 2.2, 6.2, -.9, .9, wood); for (let y = 2.6; y < 6; y += .55) K.box(x - .93, x + .93, y, y + .07, -.93, .93, '#7a5228'); }
    K.box(-12.2, 12.2, 6.2, 12.2, -.8, .8, wood); hip(K, -12.6, 12.6, -1.4, 1.4, 12.2, 2, '#5b6166', '#41464a');
    plaque(K, -8, 8, 8.9, 11.9, .85, '阿里山', '#8a5a2c', '#f4d06a'); plaque(K, -10.6, 10.6, 6.4, 8.7, .85, '國家森林遊樂區', '#8a5a2c', '#f4d06a');
  });
  put(65350, (K, at) => {
    beside(K, at, 65350, 1, 10, 0);
    K.box(-6, 6, -4, .1, -6, 2, '#8f8b80'); K.box(-5, 5, .1, 4, -5, -1, '#b0703c'); for (let y = .5; y < 4; y += .45) K.box(-5.03, 5.03, y, y + .06, -5.03, -.97, '#7a4a24');
    K.box(-1.7, 1.7, .1, 2.6, -1, -.9, '#9c3b2e'); K.cyl(0, -.99, 2.2, 3.2, 1.7, .6, '#9c3b2e', 10); K.box(-1.2, 1.2, .1, 2.6, -.9, -.86, '#8d9092');
    hip(K, -5.4, 5.4, -5.4, -.4, 4, 1.8, '#4a3a34'); plaque(K, 2.2, 4.8, 1.8, 2.6, -.8, '石山服務站', '#6a281d');
  });
  put(69120, (K, at, group) => {
    const p = at(69120, at_(69120, -1, 30), T.roadY(69120) - 9), c = F.conifers[1];
    for (const [g, m, sx, sy] of [[c.trunk, F.bark, 6, 2.9], [c.needles, F.needles, 2.8, 2.9]]) { const q = new THREE.Mesh(g, m); q.position.set(p.x, p.y, p.z); q.scale.set(sx, sy, sx); q.userData.shared = true; q.castShadow = true; group.add(q); }
  });
  put(75120, (K, at) => {
    const s = 75110, R = rng(5); lot(K, at, 75026, 75168, -1, 1, 8);
    for (let k = 0; k < 9; k++) { const v = s + k * 6.5; local(K, at, v, at_(v, -1, 5.2), .05, Math.PI); car(K, 0, 0, 0, ['#e8e8e4', '#2b2f36', '#a8342c', '#8d9399', '#31507a'][R() * 5 | 0]); }
    beside(K, at, 75230, -1, 17, 0); K.box(-8, 8, -5, .1, -7, 2, '#8f8b80'); K.box(-7, 7, .1, 3.6, -6, -1, '#b7ad9a'); for (let x = -6; x < 6; x += 2.4) K.box(x, x + 1.4, 1, 2.6, -1, -.92, '#2c3a44'); hip(K, -7.4, 7.4, -6.4, -.6, 3.6, 2, '#5b4a3a'); plaque(K, -2.4, 2.4, 2.8, 3.6, -.85, '塔塔加遊客中心', '#6a3a28');
  });

  put(BRIDGE[0], (K, at) => {
    K.at(0, 0, 0, 0); const [a, b] = BRIDGE, red = '#d32a1c', dark = '#a81f16';
    const Pt = (s, side, e, y) => { const p = at(s, at_(s, side, e), T.roadY(s) + y); return [p.x, p.y, p.z]; };
    const up = s => .2 + Math.sin(clamp((s - a - 8) / (b - a - 16), 0, 1) * Math.PI) * 24, step = (b - a - 16) / 28;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 28; i++) { const u = a + 8 + i * step; K.bar(Pt(u, side, 1.9, up(u)), Pt(u + step, side, 1.9, up(u + step)), 1.15, red); }
      for (let s = a + 16; s < b - 12; s += 8) K.bar(Pt(s, side, 1.9, 0), Pt(s, side, 1.9, up(s)), .14, red);
      for (let s = a; s < b - 1; s += 4) { K.bar(Pt(s, side, 1.75, -1), Pt(s + 4, side, 1.75, -1), 1, dark); K.bar(Pt(s, side, 1.15, 1.25), Pt(s + 4, side, 1.15, 1.25), .18, '#b9bec2'); K.bar(Pt(s, side, 1.15, .65), Pt(s + 4, side, 1.15, .65), .1, '#b9bec2'); K.bar(Pt(s, side, 1.15, -.1), Pt(s, side, 1.15, 1.3), .14, '#8d9296'); }
    }
    for (let s = a + 20; s < b - 16; s += 14) if (up(s) > 9) K.bar(Pt(s, -1, 1.9, up(s)), Pt(s, 1, 1.9, up(s)), .55, red);
    for (const s of [a + 8, b - 8]) for (const side of [-1, 1]) K.bar(Pt(s, side, 1.6, -28), Pt(s, side, 1.6, -1), 2, '#aaa598');
  });

  put(TRAIN.s0, (K, at) => {
    K.at(0, 0, 0, 0); const side = TRAIN.side, e = TRAIN.e;
    const Pt = (s, o, y) => { const p = at(s, at_(s, side, e + o), T.roadY(s) + y); return [p.x, p.y, p.z]; };
    for (let s = TRAIN.s0; s < TRAIN.s1; s += 4) {
      K.quad(Pt(s, -1.1, -.36), Pt(s + 4, -1.1, -.36), Pt(s + 4, 1.1, -.36), Pt(s, 1.1, -.36), '#8a8276'); K.quad(Pt(s, 1.1, -.36), Pt(s + 4, 1.1, -.36), Pt(s + 4, -1.1, -.36), Pt(s, -1.1, -.36), '#8a8276');
      for (const o of [-.42, .42]) K.bar(Pt(s, o, -.18), Pt(s + 4, o, -.18), .09, '#5a4a42');
      for (let t = 0; t < 4; t += .8) K.bar(Pt(s + t, -.75, -.28), Pt(s + t, .75, -.28), .2, '#4a3a2c');
    }
    const body = (a, L, top, loco) => {
      const b = a + L, red = '#c8281c', cream = '#eee2c0';
      const ends = new Map(), Q = (v, k, y) => { const id = k + ' ' + y; let e = ends.get(id); if (!e) ends.set(id, e = [Pt(a, k, y), Pt(b, k, y)]); const t = (v - a) / L; return e[0].map((p, i) => lerp(p, e[1][i], t)); };
      const slab = (o, y0, y1, c, u = a, v = b) => { for (const k of [-o, o]) { K.quad(Q(u, k, y0), Q(v, k, y0), Q(v, k, y1), Q(u, k, y1), c); K.quad(Q(v, k, y0), Q(u, k, y0), Q(u, k, y1), Q(v, k, y1), c); } for (const w of [u, v]) { K.quad(Q(w, -o, y0), Q(w, o, y0), Q(w, o, y1), Q(w, -o, y1), c); K.quad(Q(w, o, y0), Q(w, -o, y0), Q(w, -o, y1), Q(w, o, y1), c); } K.quad(Q(u, -o, y1), Q(u, o, y1), Q(v, o, y1), Q(v, -o, y1), c); K.quad(Q(v, -o, y1), Q(v, o, y1), Q(u, o, y1), Q(u, -o, y1), c); };
      slab(.8, .1, .45, '#22211f');
      if (loco) { slab(.95, .45, 1.9, red, a, b - 2.6); slab(1.05, .45, top, red, b - 2.6, b); slab(1.07, 1.7, 2.3, '#2c3a44', b - 2.3, b - .3); slab(1.1, top, top + .2, '#3a3634', b - 2.8, b + .2); slab(.97, 1, 1.15, cream, a, b - 2.6); }
      else { slab(1.05, .45, top, red); slab(1.07, 1.35, 2.05, cream); for (let w = a + .5; w < b - 1; w += 1.25) slab(1.14, 1.45, 1.95, '#2c3a44', w, w + .85); slab(1.1, top, top + .22, '#d9d4c4'); }
      for (const w of [a + 1, b - 1]) slab(.72, -.15, .2, '#181716', w - .6, w + .6);
    };
    body(44392, 7.4, 2.7, false); body(44400.4, 7.4, 2.7, false); body(44408.8, 7.4, 2.7, false); body(44417.2, 6.4, 2.6, true);
  });

  for (let s = 260, i = 0; s < 1900; s += 62, i++) put(s, (K, at) => {
    const side = i % 3 ? -1 : 1, p = point(s, side, 18, {}); if (world.roadDist(p.x, p.z) < 14) return;
    beside(K, at, s, side, 20, 0);
    for (const x of [-18, -6, 6]) { let last = null; for (let k = 0; k <= 6; k++) { const a = Math.PI * k / 6, q = [x + 6 - Math.cos(a) * 6, .2 + Math.sin(a) * 3.4]; if (last) K.quad([last[0], last[1], 7], [q[0], q[1], 7], [q[0], q[1], -7], [last[0], last[1], -7], '#e4e8e6'); if (last) K.quad([x + 6, .2, 7], [x + 6, .2, 7], [q[0], q[1], 7], [last[0], last[1], 7], '#cfd6d4'); last = q; } }
  });
  put(75035, (K, at) => {
    ['#e8e6e0', '#d9d4c4', '#5a4a8a'].forEach((paint, i) => {
      const v = 75035 + i * 16; local(K, at, v, at_(v, -1, 5.4), .1);
      K.box(-1.3, 1.3, .6, 3.5, -6, 6, paint); K.box(-1.34, 1.34, 1.9, 3, -5.6, 5.6, '#26323c'); K.box(-1.32, 1.32, 1.1, 1.4, -6.02, 6.02, i % 2 ? '#2f7a6a' : '#c0562a');
      for (const x of [-1.15, 1.15]) for (const z of [-4, 4]) K.box(x - .22, x + .22, -.1, .95, z - .5, z + .5, '#181716');
    });
  });

  for (const [a, b, side] of PARKED) for (let s = a, i = 0; s < b; s += 7, i++) put(s, (K, at) => {
    if (i % 4 === 3 || !open(s)) return;
    local(K, at, s, at_(s, side, 3.4), .05, side > 0 ? 0 : Math.PI); car(K, 0, 0, 0, ['#e8e8e4', '#2b2f36', '#a8342c', '#8d9399', '#31507a'][(i * 3 + (side > 0)) % 5]);
  });

  const rockM = cliffMat();
  function* slopes(q) {
    const { s0, s1 } = q;
    for (const [list, mat, rock] of [[CUTS, rockM, true], [BANKS, stoneM, false]]) for (const [a, b, H] of list) {
      if (s1 <= a || s0 >= b) continue;
      const side = -sideOf((a + b) / 2), rows = [];
      for (let s = Math.max(s0, a); s <= Math.min(s1, b) + .1; s += 4) {
        const v = Math.min(s, T.length - 1), p = point(v, side, 2.1, {}), grow = Math.min(1, (v - a) / 40 + .15, (b - v) / 40 + .15);
        if (!open(v) || world.roadDist(p.x, p.z, v) < .5) { rows.push(null); continue; }
        const h = H * grow * (rock ? .7 + noise(v / 37, side) * .6 : 1), base = T.roadY(v), lean = rock ? [0, .08, .2, .34, .5] : [0, .05, .1, .15, .2];
        rows.push(lean.map((k, i) => { const y = i / 4 * h, o = point(v, side, 2 + h * k + (rock ? (noise(v / 7, i * 3.1) - .5) * 1.1 : 0), {}); return [o.x, base - .6 + y, o.z, rock ? .55 + noise(v / 23, i) * .4 : 1, v, y]; }).concat([[0, 1]].map(() => { const e = 3 + h * .75, o = point(v, side, e, {}); return [o.x, Math.min(base - .6 + h + 1, meshAt(o.x, o.z)), o.z, .6, v, h + 2]; })));
      }
      const list_ = side < 0 ? rows : rows.map(r => r && r.slice().reverse());
      ribbon(mat, q, list_, (s, t) => rock ? [s, t] : [s / 4, t / 1.2], rock);
      yield;
    }
  }

  const lods = new Set();
  const ribbon = (mat, q, rows, uvf, tint) => {
    const v = [], uv = [], col = [], ix = []; let prev = null, k = 0;
    for (const r of rows) { if (!r) { prev = null; continue; } for (const [x, y, z, c, s, t] of r) { v.push(x - q.origin.x, y - q.origin.y, z - q.origin.z); uv.push(...uvf(s, t)); if (tint) col.push(c * .97, c, c * .9); } if (prev !== null) for (let j = 0; j < r.length - 1; j++) ix.push(prev + j, k + j, prev + j + 1, prev + j + 1, k + j, k + j + 1); prev = k; k += r.length; }
    if (!ix.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; q.group.add(m);
  };
  const spot = (s, side, e) => { if (!open(s)) return null; const p = point(s, side, e, {}); if (world.roadDist(p.x, p.z) < e - 2.5) return null; const y = meshAt(p.x, p.z); return Math.abs(y - T.roadY(s)) > 45 ? null : [p.x, y, p.z]; };

  function* terraces(q) {
    const { s0, s1 } = q;
    if (!TEA.some(([a, b]) => s1 > a && s0 < b)) return;
    for (const side of [-1, 1]) {
      for (let row = 0; row < TEA_ROWS; row++) {
        const e = 4.6 + row * 2.6 + (row / 3 | 0) * 1.4, rows = [], wall = [], soil = [];
        const walled = row % 3 === 0;
        for (let s = s0; s <= s1 + .1; s += 4) {
          const v = Math.min(s, T.length - 1), grow = teaAt(v, side) && noise(v / 60 + row * .13, side + row * .31) < .86;
          const c = grow ? spot(v, side, e) : null, l = c && spot(v, side, e - .65), r = c && spot(v, side, e + .65), a = c && spot(v, side, e - 1.3), b = c && spot(v, side, e + 1.3);
          soil.push(a && b && c ? [[a[0], a[1] + .05, a[2], 1, v, 0], [c[0], c[1] + .09, c[2], 1, v, .5], [b[0], b[1] + .05, b[2], 1, v, 1]] : null);
          if (!c || !l || !r) rows.push(null);
          else { const tone = .84 + noise(v / 23, row * 1.7) * .34, mid = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; rows.push([[l, -.05, 0], [mid(l, c, .2), .68, .25], [c, .9, .5], [mid(r, c, .2), .68, .75], [r, -.05, 1]].map(([p, h, t]) => [p[0], p[1] + h, p[2], tone * (.72 + h * .3), v, t])); }
          if (walled) { const w = grow ? spot(v, side, e - 1.5) : null; wall.push(w ? [[w[0], w[1] - .6, w[2], 1, v, 0], [w[0], w[1] + 1.15, w[2], 1, v, 1]] : null); }
        }
        ribbon(soilM, q, soil, (s, t) => [s / 4, t]);
        ribbon(teaM, q, rows, (s, t) => [s / 3.2, t], true);
        if (walled) ribbon(stoneM, q, wall, (s, t) => [s / 4, t]);
        yield;
      }
    }
  }

  const free = (s, d, r) => { if (world.lot?.(s, d) || s < 0 || s > T.length - 1 || !open(s) || (world.townAt?.(s) ?? 'farm') !== 'farm') return null; const p = T.pos(s, d, {}); if (world.roadDist(p.x, p.z) < r) return null; const y = meshAt(p.x, p.z); return Math.abs(y - T.roadY(s)) > 70 ? null : y; };

  function* forest(q) {
    const { s0, s1 } = q; if (s1 < CEDAR[0] || s0 > PINE[1]) return;
    const R = rng(q.i * 641 + 7), trees = F.conifers.map(() => []), grass = [], Y = s => T.roadY(s);
    let count = 0;
    for (let s = s0; s < s1; s += 3.6) {
      const cedar = smooth(CEDAR[0], CEDAR[0] + 900, s) * (1 - smooth(CEDAR[1] - 500, CEDAR[1] + 300, s)), pine = smooth(CEDAR[1] - 500, CEDAR[1] + 300, s) * (1 - smooth(72200, 73400, s)), meadow = smooth(72200, 73400, s);
      for (const side of [-1, 1]) {
        if (railZone(s, side) || sighted(s, side)) continue;
        for (let n = 0; n < 4; n++) {
          const roll = R(), tall = cedar > roll, mid = !tall && pine * .7 > roll, low = !tall && !mid && meadow * (n ? 0 : .3) > roll;
          if (!tall && !mid && !low) continue;
          const e = 3.6 + [0, 4, 11, 24][n] + R() * [3.5, 6, 12, 30][n], v = s + R() * 2.6, d = at_(s, side, e), y = free(v, d, 2.6); if (y === null) continue;
          const kind = tall ? (R() < .82 ? 2 : 0) : mid ? (R() < .5 ? 1 : R() < .7 ? 0 : 3) : R() < .6 ? 1 : 3;
          const w = tall ? .62 + R() * .3 : mid ? .55 + R() * .45 : .35 + R() * .35, h = tall ? (kind === 2 ? 1.15 + R() * .45 : 1.3 + R() * .5) : w * (.85 + R() * .4);
          if (T.view(s, side) && e < 60 && y + F.conifers[kind].height * h > Y(s) + 1 && !tall) continue;
          const q = T.pos(clamp(v, 0, T.length - 1), d, P); if (world.hides(q.x, q.z, 2.5 * w, y + F.conifers[kind].height * h)) continue;
          const tone = .62 + R() * .42; trees[kind].push([v, d, y - .35, w, h, w, R() * 6.3, new THREE.Color(tone * .95, tone, tone * .93)]);
        }
        if (meadow > 0) for (let n = 0; n < 5; n++) { if (R() > meadow * .85) continue; const e = 2.4 + R() * R() * 34, d = at_(s, side, e), y = free(s + R() * 3, d, 1.8); if (y === null) continue; const size = .5 + R() * .8, tone = .9 + R() * .35; grass.push([s + R() * 3, d, y - .2, size, size * .6, size, R() * 6.3, new THREE.Color(tone * 1.7, tone * 1.35, tone * .75)]); }
      }
      if (++count % 8 === 0) yield;
    }
    for (let v = 0; v < 4; v++) {
      if (!trees[v].length) continue; const c = F.conifers[v], near = [q.inst(c.trunk, F.bark, trees[v]), q.inst(c.needles, F.needles, trees[v])], distant = q.inst(c.far, c.farMat, trees[v]);
      for (const m of [...near, distant]) if (m) m.userData.shared = true;
      lods.add({ group: q.group, s: (s0 + s1) / 2, near, far: distant });
      yield;
    }
    const m = q.inst(F.shrub, F.leaves, grass); if (m) m.userData.shared = true;
  }

  function* build(q) {
    const { s0, s1, at, group } = q, here = places.filter(p => p[0] >= s0 && p[0] < s1);
    if (here.length) { const K = new Kit(); for (const [, f] of here) f(K, at, group, q); const m = K.mesh(false); if (m) group.add(m); yield; }
    yield* slopes(q);
    yield* terraces(q);
    yield* forest(q);
  }

  const sea = T.roadY(22800) - 165;
  world.layers.push({
    build,
    update(dt, st) {
      if (!st.scene) return;
      skyline.visible = st.s > 71800; skyline.position.copy(st.cam.position);
      const k = st.s / 1000, low = /dawn|pm/.test(weather.time) ? 1 : 0, high = low && k > 45, amount = high ? smooth(50, 54, k) * (1 - smooth(73, 75.5, k)) : smooth(19.2, 21.2, k) * (1 - smooth(27, 29, k));
      air.uLow.value = low;
      air.uOrg.value.set(st.o.x, st.o.y, st.o.z); air.uTime.value = st.clock % 3600; air.uSea.value = amount > 0 ? high ? T.roadY(st.s) - 175 : sea : -1e6; air.uAmount.value = amount * .5;
      air.uHaze.value = .22 + .5 * smooth(70, 74, k); air.uLake.value = -1e6; air.uCrag.value = 0;
      let i = 0; while (i < FOG.length - 2 && k > FOG[i + 1][0]) i++; const a = FOG[i], b = FOG[i + 1], t = clamp((k - a[0]) / (b[0] - a[0]), 0, 1); st.scene.fog.near = a[1] * (b[1] / a[1]) ** t; st.scene.fog.far = a[2] * (b[2] / a[2]) ** t;
      for (const l of lods) { if (!l.group.parent) { lods.delete(l); continue; } const d = l.s - st.s, close = d < 340 && d > -220; for (const m of l.near) if (m) m.visible = close; if (l.far) l.far.visible = !close; }
    },
  });
}
