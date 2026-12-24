import * as THREE from 'three';
import { clamp, lerp, smooth, rng, geo } from '../track.js';
import { HARBOUR } from './shore.js';
import { Kit, TILE, HSIGN, VSIGN, WSIGN, NAME, DIGIT, SHIELD, STYLES, ZONES, flats, building, temple, church, car, person } from './towns.js';

const PI = Math.PI, DEST = [[0, '新店'], [27000, '坪林'], [61500, '礁溪'], [72000, '宜蘭'], [79000, '羅東'], [93200, '蘇澳'], [108400, '東澳'], [119000, '南澳'], [145900, '和平'], [169500, '太魯閣'], [184000, '新城'], [192400, '花蓮'], [208000, '鹽寮'], [218400, '水璉'], [231100, '磯崎'], [244700, '豐濱'], [258000, '石梯坪'], [264000, '北回歸線'], [270400, '八仙洞'], [280500, '長濱'], [304200, '三仙台'], [307000, '成功'], [325000, '東河'], [339000, '都蘭'], [357600, '台東'], [380900, '太麻里'], [391000, '金崙'], [394400, '多良'], [414900, '大武'], [447100, '楓港']];
const SPOTS = { '金崙': ['#e8d9b0', '#c8502f'], '東澳': ['#e6e2d8', '#3d5f8a'], '長濱': ['#d9e2dc', '#8c4a3a'], '成功': ['#f0e8d8', '#2f6a6a'], '都蘭': ['#e9e3d2', '#a8453a'], '豐濱': ['#cfd9e2', '#a8453a'], '樟原': ['#ddd6c4', '#47663f'] };
const CHURCH = [[108305, 1, 14, '東澳'], [244900, -1, 13, '豐濱'], [268100, 1, 12, '樟原'], [280700, 1, 15, '長濱'], [307900, 1, 16, '成功'], [338825, 1, 17, '都蘭'], [391110, 1, 14, '金崙']];
const TEMPLES = [[385, -1, 10], [26550, 1, 9], [61900, -1, 12], [80200, 1, 12], [93655, 1, 9], [119500, -1, 11], [146300, 1, 10], [168200, -1, 12], [185200, 1, 12], [192900, -1, 11], [207890, 1, 12], [218500, 1, 9], [231300, 1, 9], [244300, 1, 10], [289600, -1, 9], [307300, -1, 10], [324900, -1, 10], [352090, 1, 12], [356500, -1, 11], [380700, -1, 12], [415100, -1, 10], [446300, 1, 10]];
const LIGHTS = [950, 27300, 61600, 78900, 93000, 119100, 191000, 192600, 280600, 307100, 355800, 357400, 381200, 414900];
const STOPS = [640, 1500, 13400, 27500, 57700, 63200, 76000, 94000, 108600, 119300, 146100, 168000, 185000, 207900, 218600, 231200, 244400, 263200, 268200, 275000, 280300, 289700, 294300, 307000, 312200, 317700, 322300, 325200, 338700, 364000, 380600, 391000, 415300, 422200, 432000, 439600];
const BETEL = [1850, 25900, 60150, 91500, 118040, 183200, 189500, 279590, 305900, 354110, 380000, 414000, 445400];

const ISLES = [
  [24.8422, 121.95, 0, 45000, [[-1550, 10, 0], [-1380, 90, 5], [-1000, 60, 6], [-800, 190, 14], [-640, 420, 70], [-420, 620, 190], [-120, 760, 275], [160, 720, 365], [400, 640, 398], [620, 540, 350], [820, 390, 230], [980, 190, 120], [1100, 130, 88], [1240, 260, 165], [1400, 230, 140], [1550, 20, 0]]],
  [22.662, 121.49, 1.45, 115000, [[-2300, 30, 0], [-1900, 900, 60], [-1300, 1500, 190], [-700, 1700, 170], [-100, 1900, 281], [500, 1800, 210], [1100, 1500, 250], [1700, 900, 130], [2300, 30, 0]]],
  [22.05, 121.55, .75, 115000, [[-6500, 50, 0], [-5400, 1600, 190], [-4200, 2500, 400], [-3000, 2700, 320], [-1600, 3200, 480], [-300, 3300, 390], [1000, 3200, 548], [2300, 2900, 370], [3600, 2500, 440], [5000, 1500, 210], [6500, 50, 0]]],
];
const isle = ([, , turn, , st], mat, seed) => {
  const R = rng(seed), K = [-1, -.72, -.36, 0, .36, .72, 1], E = [0, .5, .88, 1, .86, .48, 0];
  const rows = st.flatMap((q, i) => i ? [[(st[i - 1][0] + q[0]) / 2, (st[i - 1][1] + q[1]) / 2, (st[i - 1][2] + q[2]) / 2 * (.9 + R() * .2)], q] : [q]).map(([u, w, h]) => K.map((k, j) => [u + (R() - .5) * 90, h * E[j] * (j === 3 ? 1 : .86 + R() * .28) - (E[j] ? 0 : 6), k * w * (.92 + R() * .16)]));
  const v = []; for (let i = 1; i < rows.length; i++) for (let j = 1; j < K.length; j++) { const a = rows[i - 1][j - 1], b = rows[i][j - 1], c = rows[i][j], d = rows[i - 1][j]; v.push(...a, ...d, ...c, ...a, ...c, ...b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.rotateY(-turn); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -1.2; if (seed === 40) m.scale.set(1.8, 2.2, 1.8); return m;
};
const isleMat = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { fogColor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) } }, vertexShader: `varying vec3 vN; varying vec2 vFar;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); float rr = length(w.xz - cameraPosition.xz); vN = normal; vFar = vec2(rr, w.y); w.y -= rr * rr / 14640000.; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = (clamp(rr / 200000., 0., 1.) * 2. - 1.) * gl_Position.w; }`, fragmentShader: `uniform vec3 fogColor, sun; varying vec3 vN; varying vec2 vFar;
void main(){ float lit = abs(dot(normalize(vN), normalize(sun))), far_ = smoothstep(5000., 130000., vFar.x);
  vec3 c = fogColor * mix(vec3(.12, .23, .33), vec3(.5, .66, .86), far_) * (.7 + .6 * lit);
  c = mix(c, fogColor * vec3(.8, .88, .98), (1. - smoothstep(0., 90., vFar.y)) * .12);
  gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });

export default function (world) {
  const F = flats(world), T = world.T;
  const posOf = (s, d) => T.pos(clamp(s, 0, T.length - 1), d, {});
  const edge = (s, side, e) => side > 0 ? T.width(s) + e : -e;
  const sea = s => T.coast(s).sign;
  for (const [s, side, e] of TEMPLES) world.plot(s - 9, s + 9, side);
  for (const [s, side] of CHURCH) world.plot(s - 9, s + 9, side);
  for (const s of BETEL) world.plot(s - 4, s + 4, 1);
  for (const [s0, s1, side, reach] of [[263960, 264110, 1, 30], [159370, 159450, -1, 16], [169470, 169560, 1, 45], [226240, 226310, -1, 18], [258000, 258080, sea(258040), 30], [339180, 339320, 1, 40], [339870, 339950, 1, 12], [393900, 394900, 1, 15], [270100, 270740, 1, 34], [258062, 258110, 1, 26], [191220, 191820, 1, 9], [191220, 191820, -1, 8]]) { F.add({ s0, s1, side, reach, ramp: 45, st: null }); world.plot(s0, s1, side); }

  const nfa = { x: HARBOUR.x, z: HARBOUR.z, a: 330, b: 250, c: 1, s: 0 };
  const basins = [[23.0987, 121.3825, 190, 120, 0]].map(([la, lo, a, b, rot]) => { const [x, z] = geo(la, lo); return { x, z, a, b, c: Math.cos(rot), s: Math.sin(rot) }; });
  world.shapers.push((x, z, h) => { for (const q of basins) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > 300 || Math.abs(dz) > 300) continue; const u = (dx * q.c + dz * q.s) / q.a, v = (dz * q.c - dx * q.s) / q.b; if (u * u + v * v < 1 && h < 30) return -2; } return h; });
  world.paint.push((w, x, z, h) => { for (const q of [nfa, ...basins]) if (h > .3 && h < 18 && Math.hypot(x - q.x, z - q.z) < q.a + 60) w[0] = 0, w[1] = .45, w[2] = .55, w[3] = 0; });
  { const [ga, gb] = [324150, 324650]; let s0 = 0, s1 = 0; for (let s = ga; s < gb; s += 5) if (T.onBridge(s)) s0 ||= s, s1 = s; if (s1 - s0 > 20) { const m = (s0 + s1) / 2, p = T.pos(m, T.axis(m), {}), c = Math.cos(p.h), n = Math.sin(p.h), half = Math.max(70, (s1 - s0) / 2);
    const gorge = (x, z) => { const dx = x - p.x, dz = z - p.z, across = Math.abs(dx * c + dz * n), along = Math.abs(dx * n - dz * c); return across > 220 || along > half + 14 ? 0 : (1 - smooth(half - 6, half + 14, along)) * (1 - smooth(140, 220, across)); };
    world.shapers.push((x, z, h) => { const t = gorge(x, z); return t ? lerp(h, Math.min(h, p.y - 17), t) : h; });
    world.paint.push((w, x, z, h) => { if (gorge(x, z) > .5) w[0] = 0, w[1] = 0, w[2] = h < p.y - 15 ? 0 : 1, w[3] = h < p.y - 15 ? 1 : 0; }); } }

  const park = []; for (let s = 159376; s <= 159446; s += 2) park.push(posOf(s, -6.2));
  world.shapers.push((x, z, h) => { if (Math.abs(x - park[18].x) > 90 || Math.abs(z - park[18].z) > 90) return h; let best = 1e9, y = 0; for (const p of park) { const d = Math.hypot(p.x - x, p.z - z); if (d < best) best = d, y = p.y; } return Math.max(h, y - .4 - Math.max(0, best - 6.5) * .9); });
  const marks = [];
  const mark = (name, s, before, after, anchor, build) => marks.push({ name, s, before, after, anchor, build, mesh: null, gen: null });
  const road = (s, d) => () => { const p = posOf(s, d); return [p.x, p.y - .15, p.z, -p.h]; };
  const site = (la, lo, rot = 0) => () => { const [x, z] = geo(la, lo); return [x, 0, z, rot]; };
  const ground = (x, z) => world.land.meshY(x, z) ?? world.land.surface(x, z).h;
  const frameOf = (K, ax, ay, az, a0) => (s, d, turn = 0, lift = 0, deck = false) => { const p = posOf(s, d), y = (deck ? p.y - .15 : Math.min(p.y - .15, ground(p.x, p.z) + .1)) + lift; K.at(p.x - ax, y - ay, p.z - az, -p.h + turn); return y; };

  mark('tropic', 264040, 2200, 300, road(264045, 0), (K, on) => {
    const s = 264045, W = T.width(s);
    on(s, W + 8, 0, .5); K.box(-6.8, 6.8, -1, 0, -40, 40, '#77756f');
    for (let z = -36; z <= 36; z += 4.6) K.box(-5.8, .2, .005, .015, z, z + .12, '#e4e2da', 'fk');
    for (const z of [-22, -12, 6, 24]) car(K, -2.8, 0, z, ['#d8d8d4', '#5a6068', '#8a2f2a', '#e8e8e4'][(z + 40) % 4 | 0]);
    for (let z = -30; z <= 30; z += 3) K.cyl(3.6, z, 0, .7, .24, .12, '#e8e6de', 6);
    for (let k = 0; k < 4; k++) K.box(4.2 + k * .8, 14, 0, .2 * (k + 1), -16 + k, 16 - k, k % 2 ? '#a9a499' : '#8f9a74');
    on(s, W + 18, 0, 1.2);
    const R = y => 3.6 * Math.pow(1 - y / 21, 1.8) + .8;
    K.box(-5, 5, -2.5, .2, -5, 5, '#c9c6bc');
    for (let y = 0; y < 20; y += 2) K.cyl(0, 0, y, y + 2, R(y), R(y + 2), '#f2f0ea', 10, false);
    K.cyl(0, 0, 20, 20.3, .85, .85, '#e8e6de', 10); K.cyl(0, 0, 20.3, 20.8, .2, .2, '#c9c6bc', 6); K.cyl(0, 0, 20.8, 21.5, .4, .95, '#f2f0ea', 10, false); K.cyl(0, 0, 21.5, 22.3, .95, .25, '#f2f0ea', 10);
    for (let y = 8; y <= 17; y += 2.2) K.face(-.14, .14, y, y + .55, R(y) + .02, '#3f4a52');
    on(s - 34, W + 24, -PI / 2, 1); building(K, K, { ...STYLES.village, wall: ['#e8e6df'], up: [9], low: [6], tiled: 0, sign: 0 }, rng(5), 18, 8, 2, { sign: false });
    on(s - 46, W + 1.9, 0); K.cyl(0, 0, -1, 3, .07, .07, '#8d9092', 6); K.box(-.55, .55, 2.3, 3.4, -.04, .04, '#e8e8e4'); K.face(-.5, .5, 2.35, 3.35, .045, '#2458b0'); K.face(-.14, .0, 2.55, 3.15, .05, '#ffffff'); K.face(0, .22, 2.85, 3.15, .05, '#ffffff');
    on(s - 14, W + 17, 0); K.box(-.2, .2, -1, 2.3, -2.6, 2.6, '#c9c6bc'); K.face(-2.4, 2.4, .7, 2.1, .21, '#ffffff', NAME('北回歸線'), .4);
  });

  mark('qingshui', 159405, 700, 200, road(159405, 0), (K, on) => {
    deck(K, 159405, 159376, 159446, -11, -1, 1.2, '#86847e'); deck(K, 159405, 159376, 159446, -11.15, -10.85, -1.05, '#b9b7b0');
    for (const s of [159376.3, 159445.7]) { on(s, -6.4, 0, 0, true); K.box(-4.6, 4.6, 0, 1.05, -.15, .15, '#b9b7b0'); }
    for (let s = 159380; s <= 159444; s += 3.2) { on(s, -6.2, 0, .045, true); K.box(-2.6, 2.6, -.02, 0, -.06, .06, '#e8e6de'); }
    on(159418, -6, 0, 0, true); car(K, 0, .02, 0, '#e3e1da'); on(159432, -6, 0, 0, true); car(K, -.5, .02, 0, '#2d4a74');
    on(159398, -8.2, PI / 2 + .7, 0, true); K.box(-2.2, 2.2, -.2, 2.5, -.5, 0, '#8d8a82'); K.box(-1.6, 1.6, 2.5, 2.95, -.45, -.05, '#7d7a72'); K.face(-1.9, 1.9, .8, 2, .012, '#ffffff', NAME('清水斷崖'), .4);
    on(159385, -2.4, 0, 0, true); K.cyl(0, 0, -1, 2.6, .06, .06, '#8d9092', 6); K.face(-1.3, 1.3, 2.5, 3.32, .05, '#ffffff', NAME('清水斷崖'), .4); K.box(-1.32, 1.32, 2.48, 3.34, -.02, .045, '#6d6f70', 'f');
  });

  mark('taroko', 169505, 1400, 250, road(169505, 0), (K, on) => {
    const W = T.width(169515);
    on(169515, W + 24, -.25, .1);
    for (const x of [-7.5, -3.2, 3.2, 7.5]) { K.box(x - .55, x + .55, -3, 1, -.55, .55, '#b9b5aa'); K.cyl(x, 0, 1, Math.abs(x) < 4 ? 7.6 : 6, .34, .3, '#a5342a', 8, false); }
    const roof = (x0, x1, y, col) => { K.box(x0, x1, y - .7, y, -.5, .5, '#8e2f26'); K.quad([x0 - .9, y + .05, 1.5], [x1 + .9, y + .05, 1.5], [x1 + .3, y + 1.2, 0], [x0 - .3, y + 1.2, 0], col, TILE(13)); K.quad([x1 + .9, y + .05, -1.5], [x0 - .9, y + .05, -1.5], [x0 - .3, y + 1.2, 0], [x1 + .3, y + 1.2, 0], col, TILE(13)); K.box(x0 - .35, x1 + .35, y + 1.15, y + 1.42, -.13, .13, '#c9a23c'); for (const [x, e] of [[x0, -1], [x1, 1]]) { K.bar([x + e * .3, y + 1.3, 0], [x + e * 1.3, y + 1.95, 0], .11, '#c9a23c'); K.bar([x + e * .7, y + .15, 1.4], [x + e * 1.4, y + .7, 1.7], .09, '#3d8a66'); } };
    roof(-7.5, -3.2, 6.7, '#3f8a62'); roof(3.2, 7.5, 6.7, '#3f8a62'); roof(-3.6, 3.6, 8.5, '#3f8a62');
    K.face(-2.7, 2.7, 6.2, 7.5, .52, '#ffffff', NAME('太魯閣'), .4); K.face(-2.6, 2.6, 5.9, 6.2, .5, '#d9a62c');
    on(169470, W + 2.4, 0); K.cyl(-1.5, 0, -1, 3.2, .09, .09, '#8d9092', 6); K.cyl(1.5, 0, -1, 3.2, .09, .09, '#8d9092', 6); K.face(-1.9, 1.9, 3, 4.2, .1, '#ffffff', NAME('太魯閣'), .4); K.box(-1.95, 1.95, 2.95, 4.25, -.02, .09, '#6d6f70', 'f');
    on(169620, W + 75, 0, 3, true);
    const span = 55, ay = x => 16 * (1 - x * x / (span * span));
    K.box(-span - 30, span + 30, 3.4, 4.6, -5, 5, '#b9372b');
    for (const z of [-5, 5]) { for (let x = -span; x < span - 1; x += 11) { K.bar([x, 4.6 + ay(x), z], [x + 11, 4.6 + ay(x + 11), z], .65, '#c4392b'); if (x > -span) K.bar([x, 4.6, z], [x, 4.6 + ay(x), z], .22, '#c4392b'); } }
    for (const x of [-span, span]) K.box(x - 3, x + 3, -20, 3.4, -5, 5, '#a9a69c');
  });

  const deck = (K, at, s0, s1, d0, d1, depth, color, rail) => {
    const [ax, ay, az] = road(at, 0)(), y = depth < 0 ? -depth : .03, low = rail ? y - .14 : depth < 0 ? 0 : -depth; K.at(0, 0, 0, 0);
    const P = (s, d, h) => { const p = posOf(s, d); return [p.x - ax, p.y - .15 + h - ay, p.z - az]; };
    for (let s = s0; s < s1 - .1; s += 6) { const e = Math.min(s1, s + 6);
      K.quad(P(s, d0, y), P(s, d1, y), P(e, d1, y), P(e, d0, y), color); K.quad(P(e, d0, low), P(s, d0, low), P(s, d0, y), P(e, d0, y), color); K.quad(P(s, d1, low), P(e, d1, low), P(e, d1, y), P(s, d1, y), color);
      if (s === s0) K.quad(P(s, d0, low), P(s, d1, low), P(s, d1, y), P(s, d0, y), color); if (e === s1) K.quad(P(e, d1, low), P(e, d0, low), P(e, d0, y), P(e, d1, y), color);
    }
  };
  mark('nanfangao', 95845, 1900, 1400, () => [HARBOUR.x + 206, 0, HARBOUR.z + 225, 0], K => {
    K.at(0, 0, 0, Math.atan2(.674, .739));
    const h = x => 44 * (1 - x * x / 8100);
    K.box(-135, 135, 17, 19, -7, 7, '#d5d8d6');
    for (let x = -90; x < 89; x += 12) { K.bar([x, 19 + h(x), 0], [x + 12, 19 + h(x + 12), 0], 1.5, '#eef0ee'); if (x > -90) for (const z of [-6, 6]) K.bar([x, 19 + h(x), 0], [x + 6, 19, z], .28, '#dfe3e2'); }
    for (const x of [-90, 90]) K.bar([x, -3, 0], [x, 19, 0], 3, '#c9cbc6');
    for (const x of [-128, 128]) K.box(x - 4, x + 4, -3, 17, -6, 6, '#b4b2aa');
  });
  const boat = (K, x, y, z, yaw, R) => {
    K.at(x, y, z, yaw); const l = 6 + R() * 6, col = ['#2a5a96', '#e8e6de', '#2f7a6a', '#b4402f'][R() * 4 | 0];
    K.box(-1.6, 1.6, -.5, 1.1, -l, l * .7, col); K.quad([-1.6, 1.1, l * .7], [0, 1.7, l + 1], [0, 1.7, l + 1], [-1.6, -.2, l * .7], col); K.quad([0, 1.7, l + 1], [1.6, 1.1, l * .7], [1.6, -.2, l * .7], [0, 1.7, l + 1], col); K.quad([-1.6, 1.1, l * .7], [1.6, 1.1, l * .7], [0, 1.7, l + 1], [0, 1.7, l + 1], '#d8d6cc'); K.box(-1.1, 1.1, 1.1, 3, -l * .6, -l * .1, '#e8e6de'); K.bar([0, 3, -l * .3], [0, 6.5, -l * .3], .08, '#55544e');
  };
  const town = (name, s, la, lo, radius, count, seed, st, boats) => mark(name, s, 1900, 1400, site(la, lo), function* (K, on, ax, ay, az) {
    const R = rng(seed), used = [];
    for (let n = 0, t = 0; n < count && t < count * 8; t++) {
      const x = (R() - .5) * 2 * radius, z = (R() - .5) * 2 * radius, h = ground(ax + x, az + z), r = T.near(ax + x, az + z);
      if (h < .6 || h > 18 || r.dist < 40 || used.some(([u, v]) => Math.hypot(u - x, v - z) < 9.5)) continue;
      used.push([x, z]); K.at(x, h - ay - .1, z, (R() < .5 ? 0 : PI / 2) + .7); n++;
      building(K, K, st, R, 6 + R() * 7, 8 + R() * 3, st.fl[0] + (R() * (st.fl[1] - st.fl[0] + 1) | 0), { sign: false }); if (n % 4 === 0) yield;
    }
    for (let n = 0, t = 0; n < boats && t < boats * 30; t++) {
      const x = (R() - .5) * 1.8 * radius, z = (R() - .5) * 1.8 * radius; if (ground(ax + x, az + z) > -.4) continue;
      n++; boat(K, x, .3 - ay, z, .8 + (R() - .5) * .25, R);
      if (n % 6 === 0) yield;
    }
  });
  mark('nfa-town', 95845, 1900, 1400, site(24.5834, 121.8668), function* (K, on, ax, ay, az) {
    const R = rng(7), q = nfa, used = [], spare = new Kit(), st = { ...STYLES.suao, walk: 0, vsign: .25 }; let n = 0;
    const ring = (off, t) => { const o = off + 14 * Math.sin(3 * t) + 8 * Math.sin(7 * t + 1), u = (q.a + o) * Math.cos(t), v = (q.b + o) * Math.sin(t); return [q.x + u * q.c - v * q.s, q.z + u * q.s + v * q.c]; };
    for (const off of [24, 46, 68, 90, 112, 134]) for (let t = off * .013, run = 0; t < 6.28 + off * .013 && n < 640;) {
      const w = 4.6 + R() * 2.6, step = (w + .25) / Math.hypot((q.a + off) * Math.sin(t), (q.b + off) * Math.cos(t)), m = t + step / 2; t += step;
      if (++run > 7 + R() * 5) { run = 0; t += step * .9; }
      const [x, z] = ring(off, m), nu = Math.cos(m) / (q.a + off), nv = Math.sin(m) / (q.b + off), yaw = Math.atan2(-(nu * q.c - nv * q.s), -(nu * q.s + nv * q.c)), bx = x - Math.sin(yaw) * 4.5, bz = z - Math.cos(yaw) * 4.5, h = ground(bx, bz);
      if (h < .5 || h > 22 || ground(x, z) < .2 || T.near(bx, bz).dist < 26 || used.some(([a, b]) => Math.hypot(a - bx, b - bz) < 6)) continue;
      used.push([bx, bz]); K.at(x - ax, Math.min(h, ground(x, z)) - ay, z - az, yaw); spare.at(K.x, K.y, K.z, yaw);
      building(K, spare, st, R, w, 8 + R() * 2, 2 + (R() * 3 | 0) + (off > 50 ? 0 : 1), { sign: false });
      if (++n % 4 === 0) yield;
    }
  });
  town('chenggong-port', 307245, 23.0992, 121.3795, 270, 60, 11, STYLES.chenggong, 22);
  town('fenggang-port', 446900, 22.1905, 120.691, 330, 40, 13, STYLES.fenggang, 8);

  mark('heping', 146800, 2600, 700, () => { const p = posOf(147000, -420); return [p.x, Math.max(1.5, ground(p.x, p.z)), p.z, -p.h]; }, K => {
    K.box(-110, 90, -6, .4, -170, 150, '#98968e');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = -20 + j * 27, z = -110 + i * 27; K.cyl(x, z, 0, 46, 12, 12, '#c4c2ba', 12); K.cyl(x, z, 46, 50, 12, 3, '#a9a79f', 12); }
    for (const [x, z, h] of [[45, -20, 95], [62, 5, 62]]) { K.cyl(x, z, 0, h, 4.2, 2.8, '#b9b7af', 10); for (let k = 0; k < 3; k++) K.cyl(x, z, h - 4 - k * 8, h - 1 - k * 8, 3.05, 2.95, k % 2 ? '#e8e6de' : '#b0473a', 10, false); }
    const t = '#8d8f8c'; for (const x of [2, 22]) for (const z of [10, 26]) K.box(x - .8, x + .8, 0, 74, z - .8, z + .8, t);
    for (let y = 12; y <= 72; y += 12) { K.box(0, 24, y, y + 1.4, 8, 28, t); K.cyl(12, 18, y - 9, y - 1.5, 2.2, 6, '#a9aba6', 10); }
    for (let i = 0; i < 3; i++) { const z = 55 + i * 30; K.box(-90, 20, 0, 14, z - 11, z + 11, '#b4b8b6'); K.quad([-90, 14, z + 11], [20, 14, z + 11], [20, 21, z], [-90, 21, z], '#8fa3ad', TILE(14)); K.quad([20, 14, z - 11], [-90, 14, z - 11], [-90, 21, z], [20, 21, z], '#8fa3ad', TILE(14)); }
    K.cyl(-65, -60, 0, 16, 30, 30, '#a9a79f', 16, false); K.cyl(-65, -60, 16, 30, 30, 1, '#9aa4a8', 16, false);
    K.bar([-65, 30, -60], [2, 62, 18], 1.6, '#77746c'); K.bar([-20, 46, -110], [-65, 30, -60], 1.2, '#77746c'); K.bar([-90, 12, 60], [-300, 9, 90], 1.8, '#8a877d');
  });

  mark('sanxian', 304225, 3600, 2800, site(23.1232, 121.4094), function* (K, on, ax, ay, az) {
    const rel = (la, lo) => { const [x, z] = geo(la, lo); return [x - ax, z - az]; };
    const A = rel(23.1232, 121.4093), B = rel(23.1237, 121.4129), N = 8, L = Math.hypot(B[0] - A[0], B[1] - A[1]), a = -Math.atan2(B[1] - A[1], B[0] - A[0]);
    K.at(A[0], 0, A[1], a);
    for (let i = 0; i < N; i++) {
      const x = i * L / N, w = L / N, y = t => 4 + 21 * Math.sin(t * PI);
      for (let k = 0; k < 8; k++) { const p = k / 8, q = (k + 1) / 8, x0 = x + p * w, x1 = x + q * w;
        K.quad([x0, y(p), 4], [x1, y(q), 4], [x1, y(q), -4], [x0, y(p), -4], '#f1ede0');
        for (const z of [-4, 4]) { K.quad(...(z > 0 ? [[x0, y(p) - 3.4, z], [x1, y(q) - 3.4, z], [x1, y(q) + 1.6, z], [x0, y(p) + 1.6, z]] : [[x1, y(q) - 3.4, z], [x0, y(p) - 3.4, z], [x0, y(p) + 1.6, z], [x1, y(q) + 1.6, z]]), '#e2ddcc'); } }
      K.box(x - 2.4, x + 2.4, -4, 3.4, -4.6, 4.6, '#a9a496');
    }
    K.box(L - 2.4, L + 2.4, -4, 3.4, -4.6, 4.6, '#a9a496'); yield;
    const R = rng(33);
    for (const [la, lo, rx, h, rz] of [[23.1238, 121.4133, 34, 62, 42], [23.1228, 121.4146, 44, 74, 36], [23.1217, 121.4137, 38, 46, 44], [23.1231, 121.4160, 90, 24, 70], [23.1249, 121.4137, 30, 14, 36]]) {
      const [cx, cz] = rel(la, lo), rows = 7, n = 16; K.at(cx, 0, cz, 0);
      const ring = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: n }, (_, i) => { const t = j / rows, a = i / n * 6.2832, r = (j === rows ? .12 : Math.pow(1 - t, .45) * .85 + .15) * (.7 + .6 * R()); return [Math.cos(a) * rx * r, -4 + (h + 4) * Math.min(1, t * (.85 + .3 * R())), -Math.sin(a) * rz * r]; }));
      for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) K.quad(ring[j][i], ring[j][(i + 1) % n], ring[j + 1][(i + 1) % n], ring[j + 1][i], j > 3 && R() < .7 || j === rows - 1 ? (R() < .5 ? '#4a5c34' : '#3d5230') : ['#8d8272', '#776d60', '#9a8e7a'][R() * 3 | 0]);
      for (let i = 0; i < n; i++) K.quad(ring[rows][i], ring[rows][(i + 1) % n], [0, h, 0], [0, h, 0], '#45592f');
      yield;
    }
  });

  mark('baxian', 270400, 2500, 400, road(270400, 0), function* (K, on, ax, ay, az) {
    const s0 = 270060, s1 = 270780, step = 12, rows = 9, R = rng(57), cols = [], n = (s1 - s0) / step;
    for (let i = 0; i <= n; i++) {
      const s = s0 + i * step, W = T.width(s), f = i / n, bell = Math.pow(Math.sin(f * PI), .5), top = T.roadY(s) + 14 + bell * (62 + 22 * Math.sin(f * 9) + 10 * R());
      let e = 34; while (e < 90) { const p = posOf(s, W + e); if (world.land.surface(p.x, p.z).h > T.roadY(s) + 9) break; e += 4; }
      const base = posOf(s, W + e), low = world.land.surface(base.x, base.z).h - 5, col = [];
      for (let j = 0; j <= rows; j++) { const t = j / rows, p = posOf(s, W + e + t * t * 16 + (j && j < rows ? (R() - .5) * 7 : 0)); col.push([p.x - ax, lerp(low, top, t) - ay, p.z - az]); }
      for (const g of [14, 34, 60]) { const p = posOf(s, W + e + 16 + g); col.push([p.x - ax, Math.max(world.land.surface(p.x, p.z).h - 3, top - g * .8) - ay, p.z - az]); }
      cols.push(col);
    }
    K.at(0, 0, 0, 0);
    for (let i = 0; i < n; i++) { for (let j = 0; j < cols[i].length - 1; j++) { const green = j >= rows || j === rows - 1 && R() < .7 || j < 2 && R() < .75, c = green ? ['#45582f', '#3a4e2a', '#53643a'][R() * 3 | 0] : ['#a89a82', '#8e8270', '#b7aa90', '#6f665a', '#9a8c74'][(i * 3 + (j > 3 ? 1 : 0) + (R() < .2 ? 2 : 0)) % 5]; K.quad(cols[i][j], cols[i + 1][j], cols[i + 1][j + 1], cols[i][j + 1], c, green ? undefined : TILE(12)); } yield; }
    for (const [f, j, w, h] of [[.28, 2, 9, 9], [.43, 4, 6, 6], [.56, 2, 13, 11], [.66, 5, 5, 4], [.72, 3, 7, 7]]) {
      const i = f * n | 0, p = cols[i][j], s = s0 + i * step, q = posOf(s, 0); K.at(p[0] - Math.cos(q.h) * 5, p[1], p[2] - Math.sin(q.h) * 5, -q.h - PI / 2);
      for (let k = 0; k < 7; k++) { const a = PI * (1 - k / 7), b = PI * (1 - (k + 1) / 7); K.quad([0, 0, 0], [Math.cos(a) * w / 2, Math.sin(a) * h, 0], [Math.cos(b) * w / 2, Math.sin(b) * h, 0], [0, 0, 0], '#14110e'); }
      K.box(-w / 2 - 1, w / 2 + 1, -1.2, -.2, -.5, 2, '#8a847a');
    }
    for (let s = 270395; s < 270455; s += 5) { on(s, T.width(s) + 14, 0); for (const x of [-3.5, 3.5]) K.box(x - .15, x + .15, -1, 3, -.15, .15, '#8d8a82'); K.quad([-4.4, 2.9, 2.55], [0, 4.6, 2.55], [0, 4.6, -2.55], [-4.4, 2.9, -2.55], '#6d5648', TILE(13)); K.quad([0, 4.6, 2.55], [4.4, 2.9, 2.55], [4.4, 2.9, -2.55], [0, 4.6, -2.55], '#6d5648', TILE(13)); K.quad([0, 4.55, 2.55], [-4.4, 2.85, 2.55], [-4.4, 2.85, -2.55], [0, 4.55, -2.55], '#4a3c34'); K.quad([4.4, 2.85, 2.55], [0, 4.55, 2.55], [0, 4.55, -2.55], [4.4, 2.85, -2.55], '#4a3c34'); }
    const s = 270375; on(s, T.width(s) + 6, 0); K.cyl(-2, 0, -1, 4, .2, .2, '#8d5a3a', 6); K.cyl(2, 0, -1, 4, .2, .2, '#8d5a3a', 6); K.face(-2.6, 2.6, 3, 4.6, .25, '#ffffff', NAME('八仙洞'), .4); K.box(-2.7, 2.7, 2.9, 4.7, -.15, .24, '#8d5a3a', 'f');
  });

  mark('donghe', 324395, 900, 250, road(324395, 0), (K, on) => {
    const span = 56, z0 = 0, y = -.6, arch = x => y - 3 - 17 * Math.pow(x / span, 2);
    on(324395, T.width(324395) + 40, PI / 2, 0, true);
    K.box(-span - 16, span + 16, y - 1.1, y, -3.4, 3.4, '#b4ae9e');
    for (let x = -span; x < span - 1; x += 8) { for (const z of [-2.4, 2.4]) K.bar([x, arch(x), z], [x + 8, arch(x + 8), z], .75, '#a9a290'); if (arch(x) < y - 3.5) for (const z of [-2.4, 2.4]) K.bar([x, arch(x), z], [x, y - 1, z], .28, '#a9a290'); }
    for (let x = -span - 16; x <= span + 16; x += 2.5) for (const z of [-3.2, 3.2]) K.box(x - .08, x + .08, y, y + .9, z - .08, z + .08, '#b9b2a0');
    for (const z of [-3.2, 3.2]) K.box(-span - 16, span + 16, y + .9, y + 1.05, z - .1, z + .1, '#c4bdaa');
  });

  mark('duoliang', 394400, 1300, 350, road(394380, 0), function* (K, on, ax, ay, az) {
    let prev = null; const at = (s, d, y) => { const p = posOf(s, d); return [p.x - ax, p.y + y - ay, p.z - az]; };
    for (let s = 393900, n = 0; s <= 394900; s += 10, n++) {
      const d = T.width(s) + 8.5, A = at(s, d - 3, 11), B = at(s, d + 3, 11), C = at(s, d - 3, 12.6), D = at(s, d + 3, 12.6);
      K.at(0, 0, 0, 0);
      if (prev) { const [a, b, c, e] = prev; K.quad(a, A, C, c, '#a9a89f'); K.quad(B, b, e, D, '#a9a89f'); K.quad(c, C, D, e, '#8a857a'); K.quad(b, B, A, a, '#77766e'); K.bar([c[0], c[1] + 1, c[2]], [C[0], C[1] + 1, C[2]], .07, '#7d8283'); K.bar([c[0], c[1] + 4.4, c[2]], [C[0], C[1] + 4.4, C[2]], .03, '#33332f'); }
      prev = [A, B, C, D];
      if (n % 3 === 0) { const p = posOf(s, d), g = Math.min(ground(p.x, p.z), p.y) - 2; on(s, d, 0); K.box(-1.6, 1.6, g - p.y, 11.1, -.9, .9, '#b4b2a8'); K.box(-3.1, 3.1, 10.2, 11.05, -1.3, 1.3, '#b4b2a8'); K.at(0, 0, 0, 0); const q = at(s, d - 2.7, 12.6); K.box(q[0] - .12, q[0] + .12, q[1], q[1] + 5.2, q[2] - .12, q[2] + .12, '#8d9295'); }
      if (n % 6 === 0) yield;
    }
    for (let s = 394150; s < 394620; s += 6) {
      if (s > 394270 && s < 394490) continue;
      const d = T.width(s) + 3.2; on(s + 3, d, 0);
      K.box(0, .5, -1, 2.5, -3.05, 3.05, '#b9b6ab', 't'); K.box(-.02, .52, 2.5, 2.75, -3.05, 3.05, '#8f8b80');
      const col = ['#4a8ab0', '#d9a04a', '#5f9a68', '#c96a52', '#e8e2cc', '#3f6f8a'][s / 6 % 6 | 0];
      K.side(-2.9, 2.9, .3, 2.2, -.015, -1, col, TILE(12));
      K.side(-2, .5, .3, 1.2 + s % 3 * .25, -.03, -1, '#2f5d72', TILE(12));
    }
    { const P = (s, e, h) => at(s, T.width(s) + e, h - .15), A = 394300, Z = 394470, red = '#d8231f';
      K.at(0, 0, 0, 0);
      for (let s = A; s < Z; s += 10) { const v = s + 10, q = (e0, h0, e1, h1, c) => K.quad(P(s, e0, h0), P(v, e0, h0), P(v, e1, h1), P(s, e1, h1), c);
        q(3.2, -1.5, 3.2, 3.6, '#bdb9ac'); q(3.15, 2.9, 3.15, 3.6, '#8f8b80'); q(3.2, 3.6, 8, 3.6, '#c9c4b8'); q(8, 3.6, 8, 2.9, '#8f8b80'); q(8, 2.9, 15, 2.9, '#6f665a'); q(15, 2.9, 17, 7, '#66774a');
        for (const e of [10, 11.5]) K.bar(P(s, e, 3.05), P(v, e, 3.05), .09, '#4a3f36');
        for (const h of [4.25, 4.75]) K.bar(P(s, 3.35, h), P(v, 3.35, h), .11, red);
        for (let u = s; u < v; u += 2) K.bar(P(u, 3.35, 3.6), P(u, 3.35, 4.85), .09, red);
        yield;
      }
      for (const [s, face] of [[394292, 1], [394476, -1]]) {
        on(s, T.width(s) + 11, 0, 0, true); K.box(-4.6, -2.6, 0, 10, -1.2, 1.2, '#b4b0a4'); K.box(2.6, 4.6, 0, 10, -1.2, 1.2, '#b4b0a4'); K.box(-2.6, 2.6, 7.4, 10, -1.2, 1.2, '#b4b0a4'); K.box(-5.2, 5.2, 10, 10.8, -1.5, 1.5, '#8f8b80');
        K.box(-2.6, 2.6, 2.9, 7.4, -.2, .2, '#14130f'); K.box(-5.6, 5.6, -1, 2.9, -3, 3, '#a9a59a'); for (let n = 0; n < 9; n++) { const z = face * -(3 + (n % 5) * 2.4), x = (n * 3.7) % 9 - 4.5, h = 7.5 + n * 1.3 % 4; K.cyl(x, z, 1, h, 3, 1.2, ['#4f6334', '#5d7040', '#66774a'][n % 3], 7); K.cyl(x, z, h, h + 1.6, 1.8, .2, '#566a39', 7); }
      }
      for (let c = 0; c < 3; c++) { on(394340 + c * 22, T.width(394340 + c * 22) + 10.75, 0, 3.2, true); K.box(-1.45, 1.45, .3, 3.5, -10, 10, '#eef0ee'); K.box(-1.5, 1.5, 1, 1.45, -10.02, 10.02, '#e8641e'); K.box(-1.5, 1.5, 1.9, 2.75, -9.4, 9.4, '#243238'); K.box(-1.3, 1.3, 3.5, 3.8, -9.6, 9.6, '#9aa0a2'); K.box(-1.2, 1.2, 0, .3, -9, 9, '#33332f'); }
      for (let k = 0; k < 12; k++) { on(394322 + k * .55, T.width(394322) + 1.9, 0, 0, true); K.box(0, 1.5, -.5, (k + 1) * .3, -.3, .3, '#c9c4b8'); K.box(-.08, .02, (k + 1) * .3, (k + 1) * .3 + 1, -.3, .3, red); }
      for (const s of [394312, 394420]) { on(s, T.width(s) + 2.6, -.35, 0, true); K.box(-.14, .14, 0, 8.6, -.14, .14, '#6b3a2a'); K.box(3.86, 4.14, 0, 8.6, -.14, .14, '#6b3a2a'); K.box(-.2, 4.2, 5.8, 8.8, -.1, .08, '#ffffff'); K.face(0, 4, 6, 8.6, .09, '#ffffff', NAME('多良車站'), .5); }
    }
    on(394372, T.width(394372) + 2.2, 0); K.cyl(0, 0, -1, 3.6, .08, .08, '#8d9092', 6); K.face(-1.2, 1.2, 3.3, 4.05, .1, '#ffffff', NAME('多良'), .4); K.box(-1.22, 1.22, 3.28, 4.07, -.02, .09, '#6b3a2a', 'f');
  });

  const gate = (K, name, w, h, post) => { for (const x of [-w / 2, w / 2]) K.box(x - .3, x + .3, -1, h, -.3, .3, post); K.box(-w / 2 - .6, w / 2 + .6, h, h + .5, -.5, .5, post); K.box(-w / 2 + .3, w / 2 - .3, h - 2.6, h - .1, -.12, .1, '#6b3a2a'); K.face(-w / 2 + .5, w / 2 - .5, h - 2.45, h - .25, .11, '#ffffff', NAME(name), .5); };
  const rocks = (K, R, n, spread, h, cols) => { for (let i = 0; i < n; i++) { const x = (R() - .5) * spread, z = (R() - .5) * spread * 1.6, y = h * (.45 + R() * .55), r = .8 + R() * 1.1; K.cyl(x, z, -2, y, r * 1.3, r * .6, cols[i % cols.length], 7); K.cyl(x, z, y, y + r * .9, r * 1.6, r * .9, cols[(i + 1) % cols.length], 7); } };
  mark('h-nine', 51500, 9000, 7000, road(51500, 0), function* (K, on) {
    for (let s = 45400, last = 0; s < 58000; s += 6) {
      const k = T.curve(s); if (Math.abs(k) < 1 / 50 || T.onBridge(s) || T.inTunnel(s)) continue; const turn = Math.sign(k), e = d => turn > 0 ? -d : T.width(s) + d;
      on(s, e(2.3), 0, 0, true); K.box(-.04, .04, -.6, 1, -.04, .04, '#8d9092'); K.box(-.45, .45, .9, 1.75, -.05, 0, '#f2bb1a');
      for (const u of [-1, 1]) K.bar([-.2 * turn, 1.325 + u * .3, .03], [.22 * turn, 1.325, .03], .14, '#17170f');
      if (s - last > 90) {
        last = s; on(s - 8, e(2.2), -turn * .35, 0, true); K.cyl(0, 0, -.6, 2.5, .08, .08, '#e8641e', 7);
        const disc = (r, z, c) => { for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) { const P = i => [Math.cos(i * PI / 3) * r, 2.95 + Math.sin(i * PI / 3) * r, z]; K.quad([0, 2.95, z], P(a * 1), P(a + 1), P(a + 2), c); } };
        disc(.62, 0, '#e8641e'); disc(.48, .03, '#b9d3e0'); disc(.2, .05, '#e9f4fa');
      }
      yield;
    }
  });
  mark('h-qingshui', 159400, 700, 100, road(159400, 0), (K, on) => { on(159400, -5, .35, 0, true); gate(K, '清水斷崖', 7, 8, '#8d8a82'); });
  mark('h-shitiping', 258030, 700, 100, road(258030, 0), (K, on) => { on(258030, -10, 0, 0, true); rocks(K, rng(91), 11, 11, 11, ['#d8cdb4', '#b9a98c', '#9a8b72']); on(258012, -5.5, .35, 0, true); gate(K, '石梯坪', 6, 7, '#8a7258'); });
  mark('h-water', 339890, 700, 100, road(339890, 0), (K, on) => { on(339900, T.width(339900) / 2, 0, 0, true); gate(K, '水往上流', T.width(339900) + 5.6, 9.6, '#8a5a36'); });
  mark('h-donghe', 324395, 900, 200, road(324395, 0), K => {
    K.at(0, 0, 0, 0);
    const p0 = posOf(324395, 0), P = (s, e, h) => { const p = posOf(s, -e); return [p.x - p0.x, p.y - .15 + h - (p0.y - .15), p.z - p0.z]; }, arch = t => 15 * 4 * t * (1 - t);
    for (const e of [24, 30]) for (let i = 0; i < 16; i++) { const s = 324355 + i * 5, t = i / 16, u = (i + 1) / 16; K.bar(P(s, e, arch(t) - 2), P(s + 5, e, arch(u) - 2), .8, '#d2321f'); K.bar(P(s, e, -2), P(s + 5, e, -2), .7, '#a8281a'); if (i) K.bar(P(s, e, -2), P(s, e, arch(t) - 2), .3, '#d2321f'); K.bar(P(s, e, arch(t) - 2), P(s, e, arch(t) - 2), .1, '#d2321f'); }
    for (const s of [324355, 324435]) for (const e of [24, 30]) K.bar(P(s, e, -20), P(s, e, -2), 1.6, '#b4b0a4');
    for (let i = 0; i <= 16; i += 2) K.bar(P(324355 + i * 5, 24, arch(i / 16) - 2), P(324355 + i * 5, 30, arch(i / 16) - 2), .25, '#d2321f');
  });
  mark('h-jialulan', 349280, 700, 100, road(349280, 0), (K, on) => {
    on(349280, -9, 0, 0, true); const R = rng(77), wood = ['#b9a079', '#9a805c', '#cbb892'];
    for (let n = 0; n < 5; n++) for (let i = 0; i < 12; i++) { const t = i / 12 * PI, u = (i + 1) / 12 * PI, z = n * 1.3 - 2.6, r = 5.5 + R() * .8; K.bar([Math.cos(t) * r, Math.sin(t) * (r + 2), z + R() - .5], [Math.cos(u) * r, Math.sin(u) * (r + 2), z + R() - .5], .45, wood[(i + n) % 3]); }
    on(349258, -5.5, .35, 0, true); gate(K, '加路蘭', 6, 7, '#8a7258');
  });
  mark('h-xiaoyeliu', 350390, 700, 100, road(350390, 0), (K, on) => { on(350395, -11, 0, 0, true); rocks(K, rng(53), 12, 12, 9, ['#c9a56a', '#a8875a', '#8f7350']); on(350372, -5.5, .35, 0, true); gate(K, '小野柳', 6, 7, '#7a6248'); });
  mark('nanhui', 421900, 900, 200, road(421900, 0), (K, on) => {
    for (const s of [421905, 421990]) { const W = T.width(s); on(s, W / 2, 0, 0, true); const h = W / 2 + 3.2; for (const x of [-h, h]) { K.box(x - .9, x + .9, -12, 20, -.9, .9, '#e2ded2'); K.box(x - .5, x + .5, 20, 24, -.5, .5, '#c4392b'); } K.box(-h, h, 8.4, 11.6, -.35, .35, '#e2ded2'); K.face(-h + 1.2, h - 1.2, 8.7, 11.3, .36, '#ffffff', NAME('南迴高架橋'), .5); }
  });

  mark('jinlun-bridge', 391560, 2600, 900, road(391560, 0), K => {
    const at = (s, e, y) => { const p = posOf(s, T.width(s) + e); return [p.x - ax0, y - ay0, p.z - az0]; }, p0 = posOf(391560, 0), ax0 = p0.x, ay0 = p0.y - .15, az0 = p0.z, y = 74;
    const a = posOf(391350, T.width(391350) + 270), b = posOf(391900, T.width(391900) + 330), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
    K.at(a.x - ax0, -ay0, a.z - az0, -Math.atan2(dz, dx));
    K.box(-60, L + 60, y, y + 4.5, -5, 5, '#c9c8c0'); K.box(-60, L + 60, y + 4.5, y + 5.6, -5.3, -4.9, '#b4b4ac'); K.box(-60, L + 60, y + 4.5, y + 5.6, 4.9, 5.3, '#b4b4ac');
    for (let x = 0; x <= L; x += 46) { K.box(x - 2.6, x + 2.6, -5, y, -3, 3, '#bdbbb2', 't'); K.box(x - 3.4, x + 3.4, y - 3, y, -5, 5, '#bdbbb2'); }
  });

  mark('water-up', 339905, 500, 100, road(339905, 0), (K, on) => {
    const W = T.width(339905);
    for (let s = 339875; s < 339945; s += 5) { const k = (s - 339875) / 70; on(s + 2.5, W + 4.6, 0); K.box(-.75, .75, -.8, .25 + k * .9, -2.55, 2.55, '#9a968a', 't'); K.quad([-.55, .27 + k * .9, 2.55], [.55, .27 + k * .9, 2.55], [.55, .32 + k * .9, -2.55], [-.55, .32 + k * .9, -2.55], '#5d97a0'); K.box(-.75, -.55, .25 + k * .9, .42 + k * .9, -2.55, 2.55, '#b4b0a2'); K.box(.55, .75, .25 + k * .9, .42 + k * .9, -2.55, 2.55, '#b4b0a2'); }
    on(339898, W + 3, 0); K.box(-.25, .25, -.5, 2.4, -1.5, 1.5, '#8d8a82'); K.side(-1.35, 1.35, .8, 1.7, -.26, -1, '#ffffff', NAME('水往上流'), .4); K.face(-.24, .24, .2, 2.2, 1.51, '#77746c');
    on(339880, W + 2, 0); K.cyl(0, 0, -1, 3, .07, .07, '#8d9092', 6); K.face(-1.2, 1.2, 2.8, 3.55, .08, '#ffffff', NAME('水往上流'), .4);
  });

  mark('jialulan', 349280, 700, 150, road(349280, 0), function* (K, on) {
    const side = sea(349280), R = rng(71);
    for (let i = 0; i < 16; i++) {
      const s = 349250 + i * 9 + R() * 4, d = edge(s, side, 5 + R() * 14); on(s, d, R() * 6, 0);
      if (i % 3 === 0) { K.cyl(0, 0, -1, 4.2, .12, .08, '#8a7a62', 5); for (let k = 0; k < 6; k++) { const a = k * 1.047 + R() * .3; K.bar([0, 4.2, 0], [Math.cos(a) * 1.5, 4.2 + Math.sin(a) * 1.5, .1], .09, ['#d9d2bc', '#4a8a9a', '#c9822c'][i % 3 === 0 ? k % 3 : 0]); K.bar([Math.cos(a) * 1.5, 4.2 + Math.sin(a) * 1.5, .1], [Math.cos(a + .6) * 1, 4.2 + Math.sin(a + .6) * 1, .1], .06, '#b9a888'); } }
      else for (let k = 0; k < 14; k++) { const a = [(R() - .5) * 2.6, R() * .8, (R() - .5) * 2.6]; K.bar(a, [a[0] * .4 + (R() - .5) * 1.6, a[1] + R() * 2.2, a[2] * .4 + (R() - .5) * 1.6], .05 + R() * .1, ['#b9aa8e', '#998a70', '#cfc3a8'][R() * 3 | 0]); }
      if (i % 5 === 0) yield;
    }
    on(349262, edge(349262, side, 3), side < 0 ? PI / 2 : -PI / 2); K.box(-2, 2, -.6, 1.3, -.3, 0, '#8a7258'); K.face(-1.6, 1.6, .25, 1.2, .012, '#ffffff', NAME('加路蘭'), .4);
  });

  mark('xiaoyeliu', 350410, 700, 200, road(350410, 0), (K, on) => {
    const side = sea(350410); on(350340, edge(350340, side, 2.4), 0); K.cyl(0, 0, -1, 3, .07, .07, '#8d9092', 6); K.face(-1.2, 1.2, 2.8, 3.55, .08, '#ffffff', NAME('小野柳'), .4);
  });

  const pavilion = (K, x, z, col) => { K.box(x - 3, x + 3, -1.5, .3, z - 3, z + 3, '#a9a498'); for (const a of [-2.3, 2.3]) for (const b of [-2.3, 2.3]) K.cyl(x + a, z + b, .3, 3, .16, .16, '#7a5a40', 6, false); for (let k = 0; k < 4; k++) { const c = [[-3.4, 3.4], [3.4, 3.4], [3.4, -3.4], [-3.4, -3.4]], p = c[k], q = c[(k + 1) % 4]; K.quad([x + p[0], 3, z + p[1]], [x + q[0], 3, z + q[1]], [x, 5, z], [x, 5, z], col, TILE(13)); K.quad([x + q[0], 2.96, z + q[1]], [x + p[0], 2.96, z + p[1]], [x, 4.9, z], [x, 4.9, z], '#5a4634'); } };
  mark('shitiping', 258020, 900, 200, road(258020, 0), (K, on) => {
    const side = sea(258040);
    on(258045, edge(258045, side, 12), 0); pavilion(K, 0, 0, '#8a6a4a');
    on(258018, edge(258018, side, 8), 0); K.box(-1.6, 1.6, -1, .6, -1.2, 1.2, '#8d877a'); K.cyl(0, 0, .6, 2.6, .55, .28, '#d8dcdc', 8, false); for (const e of [-1, 1]) { K.quad([0, 2.4, .08], [e * 1.2, 2.9, .08], [e * 2, 3.9, .08], [e * .3, 3.2, .08], '#e2e6e6'); K.quad([e * .3, 3.2, -.08], [e * 2, 3.9, -.08], [e * 1.2, 2.9, -.08], [0, 2.4, -.08], '#c9cfcf'); }
    on(258085, T.width(258085) + 12, -PI / 2, .1); building(K, K, { ...STYLES.village, wall: ['#e2e0d8'], up: [2], low: [7], tiled: 0 }, rng(15), 26, 8, 2, { sign: false });
    on(258068, T.width(258068) + 4, -PI / 2); K.box(-.5, .5, -.3, 2.2, -.2, 0, '#e2b42c'); K.face(-.42, .42, .25, 2.1, .012, '#ffffff', VSIGN(2), .5);
    for (let s = 258004; s < 258076; s += 3) { on(s, edge(s, side, 2.3), 0); K.box(-.07, .07, -.5, .75, -.07, .07, '#8a7258'); K.box(-.04, .04, .6, .68, -1.5, 1.5, '#8a7258'); }
    on(258062, edge(258062, side, 4), side < 0 ? PI / 2 : -PI / 2); K.box(-2.2, 2.2, -.5, 1.5, -.4, 0, '#98928a'); K.face(-1.8, 1.8, .3, 1.35, .012, '#ffffff', NAME('石梯坪'), .4);
  });

  mark('baqi', 226270, 700, 200, road(226270, 0), (K, on) => {
    deck(K, 226270, 226242, 226308, -13.6, -2.4, 10, '#8d8a80'); deck(K, 226270, 226244, 226306, -13.6, -13.45, -1.12, '#c9c6bc', 1);
    for (let s = 226244.5; s < 226306; s += 1.5) { on(s, -13.52, 0, 0, true); K.box(-.06, .06, 0, 1.05, -.06, .06, '#b9b6ac'); }
    on(226262, -9, 0); pavilion(K, 0, 0, '#3f6a5a'); person(K, -3.6, 0, 5, '#c25a44', rng(3)); person(K, -4, 0, 6.2, '#3d6a8a', rng(4));
    on(226292, -5, .5); K.cyl(0, 0, -1, 2.6, .07, .07, '#8d9092', 6); K.face(-1.3, 1.3, 2.4, 3.2, .08, '#ffffff', NAME('芭崎'), .4);
  });

  mark('sugar', 339205, 800, 200, road(339205, 0), function* (K, on) {
    const W = T.width(339250);
    for (const [s, e, w, d] of [[339215, 14, 26, 12], [339262, 12, 30, 14], [339300, 24, 18, 10]]) {
      on(s, W + e, -PI / 2, .1); K.box(-w / 2, w / 2, -2, 5.2, -d, 0, '#a96a50'); K.quad([-w / 2 - .5, 5.1, .5], [w / 2 + .5, 5.1, .5], [w / 2 + .5, 8, -d / 2], [-w / 2 - .5, 8, -d / 2], '#8d5a48', TILE(14)); K.quad([w / 2 + .5, 5.1, -d - .5], [-w / 2 - .5, 5.1, -d - .5], [-w / 2 - .5, 8, -d / 2], [w / 2 + .5, 8, -d / 2], '#8d5a48', TILE(14));
      for (const x of [-w / 2, w / 2]) { K.quad(...(x > 0 ? [[x, 5.2, 0], [x, 5.2, -d], [x, 8, -d / 2], [x, 8, -d / 2]] : [[x, 5.2, -d], [x, 5.2, 0], [x, 8, -d / 2], [x, 8, -d / 2]]), '#a96a50'); }
      for (let x = -w / 2 + 2; x < w / 2 - 1; x += 4.2) K.face(x, x + 2.2, 1.4, 3.6, .01, '#c9c2b0', TILE(1));
      yield;
    }
    on(339238, W + 30, 0); K.cyl(0, 0, -2, 26, 1.5, .95, '#a2664c', 10); K.cyl(0, 0, 26, 27, 1.15, 1.15, '#7d4a3a', 10);
    on(339190, W + 3, 0); K.cyl(0, 0, -1, 2, .08, .08, '#5a4634', 6); K.face(-1.2, 1.2, 1.9, 2.65, .1, '#ffffff', NAME('都蘭'), .4);
  });

  mark('hualien-wall', 191500, 900, 400, road(191500, 0), function* (K, on) {
    for (let s = 191225, n = 0; s < 191815; s += 5, n++) {
      const W = T.width(s + 2.5); on(s + 2.5, W + 4.2, 0); K.box(0, .6, -1, 3.4, -2.55, 2.55, '#c9c8c0', 't'); K.box(-.08, .68, 3.4, 3.65, -2.55, 2.55, '#8f8d85'); K.side(-2.55, 2.55, .15, 3.25, -.012, -1, ['#c4c8c6', '#b9c2c4', '#cfcdc4'][n % 3], TILE(12)); if (n % 3 === 1) K.side(-1.8, 1.8, 1, 2.3 + n % 2 * .4, -.024, -1, '#9fb0b4', TILE(12));
      on(s + 2.5, -3.4, 0); K.box(-.2, 0, -1, .7, -2.55, 2.55, '#a9a79f'); for (const z of [-1.7, 0, 1.7]) K.box(-.13, -.07, .7, 1.5, z - .04, z + .04, '#5f7468'); K.box(-.14, -.06, 1.45, 1.55, -2.55, 2.55, '#5f7468');
      if (n % 20 === 0) yield;
    }
  });

  const lamp2 = (K, h) => { K.cyl(0, 0, -.5, h, .14, .08, '#aeb4b6', 6); for (const e of [-1, 1]) { K.bar([0, h - .15, 0], [e * 1.2, h + .35, 0], .05, '#aeb4b6'); K.bar([e * 1.2, h + .35, 0], [e * 2, h + .42, 0], .05, '#aeb4b6'); K.box(e * 2 - .32, e * 2 + .32, h + .34, h + .48, -.16, .16, '#d5d8d4'); K.quad([e * 2 - .26, h + .335, -.12], [e * 2 + .26, h + .335, -.12], [e * 2 + .26, h + .335, .12], [e * 2 - .26, h + .335, .12], '#fff1cf', undefined, 2); } };
  const names = (s, k) => DEST.filter(q => q[0] > s + 700).slice(0, k);

  const isles = ISLES.map(q => { const [x, z] = geo(q[0], q[1]); return { q, x, z, mesh: null }; }), sky = isleMat();
  world.layers.push({
    *build(q) {
      const { i, s0, s1, group, at } = q, K = new Kit(), R = rng(i * 977 + 3), inside = s => s >= s0 && s < s1;
      const open = (s, d, r = .3) => inside(s) && !T.onBridge(s) && !T.inTunnel(s) && world.clear(s, d, r);
      const drive = (s, d, turn = 0) => { const p = at(s, d), y = Math.min(p.y, q.ground(s, d) + .15); K.at(p.x, y - .1, p.z, -p.h + turn); };
      const num = (text, cx, y, h, z, glow) => { const w = h * .62; let x = cx - w * text.length / 2; for (const c of text) { K.face(x, x + w, y, y + h, z, '#ffffff', DIGIT(c), glow); x += w; } };
      const a = T.realKm(s0), b = T.realKm(s1);
      if (b > a && b - a < .5) for (let km = Math.ceil(a); km < b; km++) {
        const s = s0 + (km - a) / (b - a) * (s1 - s0), d = T.width(s) + 1.75, ref = T.ref(s).replace(/\D.*/, ''); if (!open(s, d, .2)) continue;
        drive(s, d); K.cyl(0, -.05, -1, 2.3, .05, .05, '#b9bdbd', 6);
        K.face(-.34, .34, 1.62, 2.34, .02, '#ffffff', SHIELD(['9', '11', '26'].includes(ref) ? ref : '9'), .3);
        K.box(-.45, .45, 1.08, 1.56, -.02, .012, '#0b6b41'); num(String(km), 0, 1.11, .42, .018, .3);
      }
      const post = (x, h) => K.cyl(x, -.1, -1.2, h, .09, .09, '#9ea4a6', 7);
      for (let s = Math.ceil((s0 - 1800) / 4300) * 4300 + 1800; s < s1; s += 4300) {
        const d = T.width(s) + 3.3; if (!open(s, d, 1.2)) continue; const list = names(s, 2); if (!list.length) continue;
        drive(s, d); post(-1.1, 3); post(1.1, 3);
        K.box(-1.75, 1.75, 2.6, 2.6 + list.length * .78 + .2, -.06, .02, '#0b6b41'); K.face(-1.7, 1.7, 2.66, 2.68, .025, '#ffffff');
        list.forEach(([v, name], k) => { const y = 2.6 + (list.length - 1 - k) * .78 + .12; K.face(-1.68, .48, y, y + .675, .028, '#ffffff', NAME(name), .3); num(String(Math.max(1, Math.round((v - s) / 1000))), 1.05, y + .1, .48, .03, .3); K.face(1.5, 1.66, y + .15, y + .45, .03, '#ffffff', DIGIT('K'), .3); });
      }
      const warn = (s, text, d = T.width(s) + 1.6) => { if (!open(s, d, .25)) return; drive(s, d, -.12); post(0, 1.3); K.box(-.36, .36, 1.2, 4.3, -.05, -.01, '#8a6a12'); K.face(-.34, .34, 1.22, 4.28, 0, '#ffffff', WSIGN(text), .25); };
      const id = q.region.id;
      for (const w of T.warn) if (/beiyi|nineturns|nanhui|suao|baqi|shiti|nanao/.test(id) && Math.floor(w.s / 90) % 5 === 0) warn(w.s - 38, ['連續彎道', '減速慢行', '禁止超車', '易肇事路段'][Math.floor(w.s / 450) % 4]);
      if (/qingshui|nanao|suao|changbin|shiti/.test(id)) for (let s = Math.ceil(s0 / 1300) * 1300 + 90; s < s1; s += 1300) warn(s, '注意落石');
      for (const t of T.tunnels) if (!t.shed && t.len > 300 && inside(t.s0 - 90)) warn(t.s0 - 90, '隧道開燈');
      for (const [s0_] of ZONES) warn(s0_ - 70, '注意行人');
      for (const s of STOPS) for (const side of [-1, 1]) {
        const v = s + (side > 0 ? 0 : 26), d = edge(v, side, 2.6); if (!open(v, d, 1)) continue;
        drive(v, d, -side * PI / 2);
        K.cyl(2, .5, -.5, 2.8, .05, .05, '#8d9092', 6); K.box(1.7, 2.3, 2.2, 2.9, .46, .54, '#e8e6de'); K.face(1.74, 2.26, 2.45, 2.85, .545, '#1f57a8', undefined, .3);
        if (R() < .7) { K.box(-1.7, 1.3, -.5, .1, -1.3, .5, '#98958c'); for (const x of [-1.55, 1.15]) for (const z of [-1.15, .3]) K.box(x - .06, x + .06, .1, 2.45, z - .06, z + .06, '#6d7072'); K.box(-1.85, 1.45, 2.45, 2.6, -1.4, .6, ['#3d6a8a', '#8a3a30', '#4a6a4a'][s % 3]); K.face(-1.55, 1.15, .7, 2.2, -1.14, '#cfd4d2', TILE(12)); K.box(-1.4, 1, .5, .6, -1.05, -.65, '#8a6a48'); if (R() < .5) person(K, -.4, .1, -.5, '#e3e1da', R); }
      }
      for (const s of BETEL) {
        const side = 1, d = edge(s, side, 4); if (!open(s, d, 2)) continue;
        drive(s, d, -PI / 2); K.box(-1.6, 1.6, -.6, .25, -2.2, 0, '#77746c'); K.box(-1.5, 1.5, .25, 2.7, -2.1, -.9, '#c9ccc8'); K.face(-1.45, 1.45, .9, 2.4, -.89, '#cfe8e0', TILE(6), 1);
        K.box(-1.7, 1.7, 2.7, 2.85, -2.2, .2, '#8a3a30'); for (const x of [-1.55, 1.55]) K.box(x - .05, x + .05, .25, 2.7, -.85, -.75, '#3fe08a'); K.face(-1.3, 1.3, 2.86, 3.5, .1, '#ffffff', HSIGN('阿發雜貨'), 1);
        K.side(-.2, .2, .4, 2.6, 1.9, -1, '#ffffff', VSIGN(3), 1); K.side(-.2, .2, .4, 2.6, 1.9, 1, '#ffffff', VSIGN(3), 1); person(K, .5, .25, -.4, '#c25a44', R);
      }
      for (const [s, side, e] of TEMPLES) { const d = edge(s, side, e + 3); if (!open(s, d, 3.5)) continue; drive(s, d - side * 0, -side * PI / 2); temple(K, 9); yield; }
      for (const [s, side, e, name] of CHURCH) { const d = edge(s, side, e); if (!open(s, d, 3)) continue; drive(s, d, -side * PI / 2); church(K, ...SPOTS[name]); }
      for (const s of LIGHTS) {
        const d = T.width(s) + 1.9; if (!open(s, d, .3)) continue;
        drive(s, d); K.cyl(0, 0, -1, 6.4, .15, .11, '#8a8f90', 8); K.bar([0, 6.1, 0], [-d + T.width(s) * .55, 6.35, 0], .08, '#8a8f90');
        for (const x of [-d + T.width(s) * .62, -.65]) { K.box(x - .62, x + .62, 5.85, 6.3, -.16, .12, '#23262a'); for (const e of [-.4, 0, .4]) K.face(x + e - .14, x + e + .14, 5.94, 6.21, .125, e < 0 ? '#3a1512' : e ? '#12301c' : '#3a2e10'); }
      }
      const twin = s => s > 57600 && s < 91600 || s > 189800 && s < 194600 || s > 354800 && s < 358700 || s > 26100 && s < 28100;
      for (let s = Math.ceil(s0 / 42) * 42; s < s1; s += 42) {
        if (twin(s)) for (const side of [-1, 1]) { const d = edge(s + (side > 0 ? 0 : 21), side, 2.1), v = s + (side > 0 ? 0 : 21); if (!open(v, d, .2)) continue; drive(v, d); lamp2(K, 9.5); }
        else if (ZONES.some(z => s >= z[0] && s < z[1] && z[2] !== 'farm')) { const d = T.width(s) + 2.1; if (!open(s, d, .2)) continue; drive(s, d); K.cyl(0, 0, -1, 8, .11, .07, '#9ea4a6', 6); K.bar([0, 7.9, 0], [-1.6, 8.4, 0], .05, '#9ea4a6'); K.box(-2.1, -1.55, 8.3, 8.46, -.15, .15, '#d5d8d4'); K.quad([-2.05, 8.29, -.11], [-1.6, 8.29, -.11], [-1.6, 8.29, .11], [-2.05, 8.29, .11], '#ffe2a8', undefined, 2); }
      }
      if (s1 > 324100 && s0 < 324700) { K.at(0, 0, 0, 0); for (let s = s0; s < s1; s += 3) { if (!T.onBridge(s)) continue; for (const d of [-1.2, T.width(s) + 1.2]) { const A = at(s, d), B = at(Math.min(s1, s + 3), d), P = (p, y) => [p.x, p.y + y, p.z]; K.bar(P(A, 1.3), P(B, 1.3), .09, '#d99aa4'); K.bar(P(A, .75), P(B, .75), .05, '#f2eeea'); K.bar(P(A, 0), P(A, 1.3), .06, '#d99aa4'); } } }
      const junction = 445250; if (inside(junction)) { const W = T.width(junction); drive(junction, W + 2.6); K.cyl(0, 0, -1, 6.6, .18, .14, '#8a8f90', 8); K.bar([0, 6.4, 0], [-W * .8, 6.4, 0], .12, '#8a8f90'); const x = -W * .5 - 1.5; K.box(x - 2.5, x + 2.5, 5.2, 7.2, -.02, .1, '#0b6b41'); K.face(x - 2.35, x - .4, 6.3, 6.95, .11, '#ffffff', NAME('楓港'), .3); K.face(x - .2, x + 1.95, 6.3, 6.95, .11, '#ffffff', NAME('屏東'), .3); K.face(x - 2.35, x - .4, 5.4, 6.05, .11, '#ffffff', NAME('車城'), .3); K.face(x + .5, x + 1.3, 5.4, 6.2, .11, '#ffffff', SHIELD('26'), .3); }
      yield;
      const m = K.mesh(false); if (m) group.add(m);
    },
    update(dt, state) {
      sky.uniforms.fogColor.value.copy(state.scene.fog.color); if (state.sky) sky.uniforms.sun.value.copy(state.sky.u.dir.value);
      for (const [k, e] of isles.entries()) {
        e.mesh ||= isle(e.q, sky, 40 + k); if (!e.mesh.parent) state.scene.add(e.mesh);
        e.mesh.position.set(e.x - state.o.x, -state.o.y, e.z - state.o.z); e.mesh.visible = Math.hypot(e.x - state.cam.position.x - state.o.x, e.z - state.cam.position.z - state.o.z) < e.q[3];
      }
      for (const m of marks) {
        const near = state.s > m.s - m.before && state.s < m.s + m.after;
        if (!near) { if (m.mesh && (state.s < m.s - m.before - 300 || state.s > m.s + m.after + 300)) { state.scene.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh = null; } m.gen = null; continue; }
        if (!m.mesh) {
          if (!m.gen) { const K = new Kit(), [x, y, z, a] = m.anchor(); K.at(0, 0, 0, a); const on = frameOf(K, x, y, z, a), r = m.build(K, on, x, y, z); m.gen = { K, x, y, z, r: r?.next ? r : null }; }
          const g = m.gen; let done = !g.r; if (g.r) done = g.r.next().done;
          if (!done) continue;
          m.mesh = g.K.mesh(false); m.at = [g.x, g.y, g.z]; m.gen = null; if (m.mesh) state.scene.add(m.mesh);
        }
        if (m.mesh) m.mesh.position.set(m.at[0] - state.o.x, m.at[1] - state.o.y, m.at[2] - state.o.z);
      }
    },
    dispose() { for (const e of isles) if (e.mesh) e.mesh.removeFromParent(), e.mesh.geometry.dispose(), e.mesh = null; sky.dispose(); for (const m of marks) if (m.mesh) m.mesh.removeFromParent(), m.mesh.geometry.dispose(), m.mesh = null; },
  });
}
