import * as THREE from 'three';
import { clamp, lerp, smooth, rng, STAGES } from './track.js';
import { M, tools } from './world.js';
import { PLANTS, COLS, leafMat } from './verge.js';
import { merge, paint, box } from './cars.js';

export const EDGE = 5.2, WALL = 6.17;
const WIDE = 6.6, sh = e => e <= -6.19 ? e - WIDE : e, live = new Set();
const CELL = 130, key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
const hashOf = () => { const map = new Map(); return { add(p) { const k = key(p.x, p.z); (map.get(k) ?? map.set(k, []).get(k)).push(p); }, near(x, z) { let best = null, e = CELL * CELL; const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const p of map.get(i * 65536 + j) ?? []) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < e) e = q, best = p; } return best && { p: best, d: Math.sqrt(e) }; } }; };

export function townGround(T, ramps) {
  const all = hashOf(), P = {};
  for (const b of ramps) for (let i = 0; i < b.n; i += 3) all.add({ x: b.x[i], z: b.z[i], y: b.y[i], st: b.street(i * b.step) });
  const ground = T.ground.bind(T), surface = T.surface.bind(T), blocked = T.blocked.bind(T), onLoop = T.onLoop.bind(T);
  const level = (v, x, z) => { const q = all.near(x, z); if (!q || q.d > 115) return v; const to = q.p.st ? q.p.y - .45 : Math.min(v, q.p.y - .45); return lerp(v, to, 1 - smooth(45, 115, q.d)); };
  T.ground = (s, d) => { const v = ground(s, d), w = T.width(s); if (d > -w - 12 && d < w + 9) return v; const p = T.pos(s, d, P); return level(v, p.x, p.z); };
  T.surface = (x, z) => { const v = surface(x, z), far = T.near(x, z).dist; return far > 430 ? level(v, x, z) : far > 60 ? Math.min(v, level(v, x, z)) : v; };
  T.floor = (x, z) => { const q = all.near(x, z); return q && q.d < 110 && q.p.st ? q.p.y - .8 : Infinity; };
  T.town = (x, z) => { const q = all.near(x, z); return !!q && q.d < 70; };
  const close = (s, d, m) => { const p = T.pos(s, d, P), q = all.near(p.x, p.z); return !!q && q.d < m; };
  T.blocked = (s, d) => blocked(s, d) || Math.abs(d) > T.width(s) + 3 && close(s, d, 26);
  T.onLoop = (s, d, m) => onLoop(s, d, m) || Math.abs(d) > T.width(s) + 2.6 && close(s, d, (m ?? 8.6) + 3);
}

const { canvas, fit, panel, unit, lampPole, lampHead } = tools, col = h => new THREE.Color(h), DS = THREE.DoubleSide;
const std = o => new THREE.MeshStandardMaterial({ roughness: .75, ...o });
const paintM = std({}), vert = std({ vertexColors: true, roughness: .55, metalness: .15 });
const tex = (w, h, f) => { const t = canvas(w, h, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const grain = (x, w, h, n, c) => { for (let i = 0; i < n; i++) { x.fillStyle = c(Math.random()); x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
const flat = (map, o) => std({ map, roughness: 1, side: DS, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, ...o });
const walk = flat(tex(128, 128, (x, w, h) => { x.fillStyle = '#9d978c'; x.fillRect(0, 0, w, h); grain(x, w, h, 900, r => `rgba(60,55,50,${r * .4})`); x.strokeStyle = '#7d776d'; x.lineWidth = 2; for (let i = 0; i <= 128; i += 32) { x.strokeRect(i, 0, 32, 64); x.strokeRect(i - 16, 64, 32, 64); } }));
const yard = flat(tex(256, 256, (x, w, h) => { x.fillStyle = '#77736a'; x.fillRect(0, 0, w, h); grain(x, w, h, 4000, r => r < .5 ? 'rgba(40,40,36,.35)' : 'rgba(170,165,150,.3)'); }), { polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
const paddy = flat(tex(256, 256, (x, w, h) => { x.fillStyle = '#5f8a3a'; x.fillRect(0, 0, w, h); for (let i = 8; i < 256; i += 16) { x.fillStyle = '#86ac48'; x.fillRect(i, 0, 6, h); } grain(x, w, h, 2500, r => r < .5 ? 'rgba(30,70,20,.5)' : 'rgba(190,200,90,.4)'); }), { polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
const lane = flat(tex(256, 256, (x, w, h) => { x.fillStyle = '#6a6863'; x.fillRect(0, 0, w, h); grain(x, w, h, 5000, r => r < .5 ? 'rgba(30,30,30,.3)' : 'rgba(185,182,175,.25)'); }), { polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const pond = std({ color: '#2f5257', roughness: .08, metalness: .55, side: DS }), dark = std({ color: '#22252a', roughness: .5 }), glass = std({ color: '#31424d', roughness: .2, metalness: .5 });
const kerbM = std({ color: '#cfccc2', side: DS }), rail = std({ color: '#3f6f5a', metalness: .4, roughness: .5, side: DS });
const green = new THREE.MeshBasicMaterial({ color: '#2cff7a', toneMapped: false, side: DS }), off = std({ color: '#3a1c14', side: DS });
const disc = new THREE.CircleGeometry(.16, 16), tank = new THREE.CylinderGeometry(.5, .5, 1, 10).translate(0, .5, 0), tankM = std({ color: '#c4cacd', metalness: .7, roughness: .3 });
const cyl = new THREE.CylinderGeometry(.5, .5, 1, 12).translate(0, .5, 0);
const roofGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 6, 1, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, z = p.getZ(i) * 2, y = p.getY(i) + .5; p.setXYZ(i, p.getX(i) * (1 - .45 * y), y * (1 - .35 * Math.abs(x)) + .55 * z ** 4, p.getZ(i)); } g.computeVertexNormals(); return g; })();
const roofM = std({ color: '#d9622b', roughness: .45 }), red = std({ color: '#b3231b', roughness: .5 }), gold = std({ color: '#e8b733', metalness: .5, roughness: .35 });
const scooter = merge([...[-.55, .55].map(z => paint(new THREE.CylinderGeometry(.22, .22, .12, 10).rotateZ(Math.PI / 2).translate(0, .22, z), '#161616')), box(.34, .28, .8, 0, .46, .12, '#ffffff'), box(.3, .5, .2, 0, .62, -.5, '#ffffff'), box(.26, .1, .66, 0, .68, .24, '#222222'), box(.6, .05, .06, 0, .98, -.52, '#333333'), box(.07, .55, .07, 0, .55, -.56, '#555555')]);
const car = merge([box(1.75, .55, 4.2, 0, .62, 0, '#ffffff'), box(1.6, .5, 2.2, 0, 1.12, .25, '#27333d'), box(1.62, .08, 2, 0, 1.4, .3, '#ffffff'), ...[-1, 1].flatMap(x => [-1.35, 1.35].map(z => paint(new THREE.CylinderGeometry(.33, .33, .22, 12).rotateZ(Math.PI / 2).translate(x * .82, .33, z), '#141414'))), box(1.5, .14, .06, 0, .72, 2.12, '#a11a14'), box(1.4, .14, .06, 0, .7, -2.12, '#f4f1d8')]);
const wall = merge([box(.42, .34, 1.96, 0, .17, 0, '#ffffff'), box(.29, .42, 1.96, 0, .55, 0, '#ffffff'), box(.32, .12, 1.98, 0, .56, 0, '#c9c9c4')]);
const cone = merge([paint(new THREE.CylinderGeometry(.1, .17, .34, 10).translate(0, .2, 0), '#f2641a'), paint(new THREE.CylinderGeometry(.07, .1, .18, 10).translate(0, .46, 0), '#f4f4ee'), paint(new THREE.CylinderGeometry(.025, .07, .22, 10).translate(0, .66, 0), '#f2641a'), box(.42, .05, .42, 0, .025, 0, '#2a2a2c')]);
export const barrierMesh = { wall, cone, mat: vert };
const WALLS = ['#ffffff', '#f4ecda', '#dde5e8', '#f4e0d2', '#d6cdbd', '#dcbcac', '#ccdacc', '#e8d5b0', '#b9c4cc', '#d9a08a'].map(col), CARS = ['#e9ece6', '#c3c9cc', '#2a2f36', '#8f2438', '#1c3f8f', '#d8d5ce'].map(col), BIKES = ['#c8202a', '#1d5fb4', '#e9e9e2', '#22252a', '#e8a012', '#4fae8a', '#f0a0b8'].map(col);
const SIGNBG = ['#c8202a', '#1d5fb4', '#1f7a45', '#e8a012', '#f4f4ee', '#7a3a8a', '#1a1a1a', '#e85a2a'];
const signTex = (text, i, tall) => tall ? canvas(96, 320, (x, w, h) => { x.fillStyle = SIGNBG[i % 8]; x.fillRect(0, 0, w, h); x.fillStyle = i % 8 === 4 || i % 8 === 3 ? '#8a1a12' : '#fff'; const c = [...text].slice(0, 5); x.textAlign = 'center'; x.textBaseline = 'middle'; c.forEach((t, k) => fit(x, t, w / 2, h / (c.length + .4) * (k + .7), w - 14, Math.min(72, h / c.length * .8), 900)); }) : canvas(512, 96, (x, w, h) => { x.fillStyle = SIGNBG[i % 8]; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 4; x.strokeRect(5, 5, w - 10, h - 10); x.fillStyle = i % 8 === 4 || i % 8 === 3 ? '#8a1a12' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, text, w / 2, h / 2 + 2, w - 30, 66, 900); });
const SHOPS = ['阿春早餐店', '大眾機車行', '順發五金', '美味便當', '永和豆漿', '福氣檳榔', '仁心藥局', '快速輪胎', '清香茶行', '老街麵店', '日日超商', '光明眼鏡', '金龍冷氣行', '巧手美髮', '阿嬤肉圓', '好鄰居超市'];
const POI = { convenience: '便利超商', supermarket: '生鮮超市', restaurant: '家常小館', fast_food: '鹽酥雞', cafe: '巷口咖啡', pharmacy: '安康藥局', fuel: '加油站', bank: '信用合作社', car_repair: '汽車修理', motorcycle: '機車行', betel_nut: '雙星檳榔', bakery: '麵包坊', clothes: '流行服飾', beverage: '手搖茶飲', dentist: '牙醫診所', clinic: '家醫診所', hairdresser: '髮廊', electronics: '電器行', car: '汽車展示', hardware: '水電五金' };
const TOWN = [
  { b: 1, h: [3, 6], sh: ['三和夜市口', '重新豬腳飯', '台北橋米苔目', '溪美鵝肉', '大台北眼鏡'], rural: 0 },
  { b: .8, h: [3, 5], sh: ['南崁牛肉麵', '航空城房屋', '蘆竹米粉湯', '機場接送'], rural: .25, factory: .3 },
  { b: .55, h: [2, 4], sh: ['湖口老街粄條', '客家湯圓', '工業區自助餐', '湖口工具行'], rural: .4, factory: .55 },
  { b: .7, h: [2, 4], sh: ['頭份擂茶', '客家小炒', '珊瑚湖餅舖', '建國市場'], rural: .3, factory: .2 },
  { b: .35, h: [2, 3], sh: ['明德茶園', '頭屋老茶', '象山土雞城', '客家米食'], rural: .8 },
  { b: .65, h: [2, 3], sh: ['三義木雕', '巧匠藝品', '樟木佛像', '九華山雕刻', '木藝工坊', '客家板條'], rural: .45, carve: 1 },
  { b: 1, h: [4, 10], sh: ['太陽餅本舖', '珍珠奶茶創始', '中港汽車', '大墩牙醫', '逢甲雞排'], rural: 0 },
  { b: .6, h: [2, 4], sh: ['員林肉圓', '百果山蜜餞', '大村葡萄', '員鹿米糕'], rural: .5 },
  { b: .35, h: [2, 3], sh: ['虎尾毛巾', '雲林花生糖', '農機行', '虎尾糖廠冰'], rural: .85, chimney: 1 },
  { b: .65, h: [2, 4], sh: ['嘉義雞肉飯', '北港路砂鍋魚頭', '方塊酥專賣', '阿里山高山茶'], rural: .5, betel: 1 },
  { b: .4, h: [2, 3], sh: ['麻豆文旦', '碗粿之家', '虱目魚粥', '總爺米糕'], rural: .75, fish: 1, orchard: 1 },
  { b: .7, h: [2, 4], sh: ['仁德鱔魚意麵', '府城虱目魚', '保安工業社', '台南牛肉湯'], rural: .3, factory: .45, fish: .5 },
  { b: .75, h: [2, 4], sh: ['岡山羊肉爐', '正宗豆瓣醬', '蜂蜜蛋糕', '空軍眷村麵', '螺絲五金'], rural: .35, fish: 1, goat: 1 },
  { b: 1, h: [4, 11], sh: ['中山路海產', '港都鴨肉飯', '旗津魚丸', '南台灣旅行社'], rural: 0 },
];

export function buildStreet(b, g, o) {
  const T = b.T, raw = b.raw, on = b.kind === 'on', town = TOWN[b.ic], jn = b.junc, P = {}, X = new THREE.Object3D(), R = rng(911 + b.ic * 37 + (on ? 0 : 1));
  const u0 = on ? 0 : jn - 16, u1 = on ? jn + 16 : b.L;
  const hash = hashOf(); for (let i = 0; i < b.n; i += 2) hash.add({ x: b.x[i], z: b.z[i], u: i * b.step });
  const open = (x, z, r) => { const q = hash.near(x, z); if (q && q.d < r) return false; const m = T.near(x, z); return m.dist > T.width(m.s) + 14 + r * .3; };
  const spot = (u, e) => { b.pos(u, sh(e), P); return P; };
  const near = (x, z) => { const q = hash.near(x, z); if (!q || q.d > 100) return null; const h = b.at(b.h, q.p.u), u = q.p.u + (x - q.p.x) * Math.sin(h) - (z - q.p.z) * Math.cos(h), e = (x - q.p.x) * Math.cos(h) + (z - q.p.z) * Math.sin(h); return { u, e }; };
  const sides = [];
  for (const [x, z, dx, dz, cls] of raw.sides ?? []) {
    const q = near(x, z); if (!q || q.u < u0 + 8 || q.u > u1 - 4 || Math.abs(q.e) > 14) continue;
    const h = b.at(b.h, q.u), across = dx * Math.cos(h) + dz * Math.sin(h), along = dx * Math.sin(h) - dz * Math.cos(h); if (Math.abs(across) < .45) continue;
    const k = Math.sign(across), lean = clamp(along / Math.abs(across), -.6, .6); if (!sides.some(s => s.k === k && Math.abs(s.u - q.u) < 16)) sides.push({ u: q.u, k, lean, w: /primary|secondary/.test(cls) ? 11 : 7 });
  }
  const gapAt = (u, k, m = 0) => sides.some(s => s.k === k && Math.abs(s.u - u) < s.w / 2 + m);
  const pois = (raw.poi ?? []).map(([x, z, v, rel]) => ({ x, z, v, rel, at: near(x, z) })).filter(p => p.at);
  const blds = (raw.bld ?? []).map(([x, z, t, lv]) => ({ x, z, t, lv: +lv || 0 }));
  const temples = pois.filter(p => p.v === 'place_of_worship' && !/christian|muslim/.test(p.rel)).slice(0, 1).map(p => ({ u: clamp(p.at.u, u0 + 40, u1 - 60), k: Math.sign(p.at.e) || 1 }));
  if (!temples.length && town.rural > .2 && on) temples.push({ u: u0 + (u1 - u0) * .55, k: -1 });
  const landAt = (x, z) => { let best = 260, v = ''; for (const [lx, lz, t] of raw.land ?? []) { const d = Math.hypot(lx - x, lz - z); if (d < best) best = d, v = t; } return v; };
  const names = [...town.sh, ...SHOPS.slice((b.ic * 3) % 8, (b.ic * 3) % 8 + 8), ...pois.map(p => POI[p.v]).filter(Boolean)];
  const fuel = ['陽光加油站', '大順加油站', '金豐加油站'][b.ic % 3], signs = [fuel, ...[...new Set(names)].filter(t => !t.includes('加油站')).slice(0, 13)], signM = std({ map: canvas(1024, 992, x => { signs.forEach((t, i) => x.drawImage(signTex(t, i).image, i % 2 * 512, (i / 2 | 0) * 96)); signs.slice(0, 7).forEach((t, i) => x.drawImage(signTex(t, i + 3, true).image, i * 96, 672)); }), emissive: '#222', side: DS });

  let station = null;
  for (const t of on ? [.3, .45, .2, .6, .72] : [.45, .3, .6, .75, .18]) { const u = on ? u1 * t : jn + (b.fin - jn) * t; if (u < u0 + 40 || u > u1 - 30 || gapAt(u, 1, 14) || temples.some(q => q.k > 0 && Math.abs(q.u - u) < 32)) continue; const ok = [[-12, 12], [0, 12], [12, 12], [-12, 26], [0, 28], [12, 26]].every(([du, e]) => { const p = spot(u + du, e); return open(p.x, p.z, 8); }); if (ok) { station = { u }; break; } }
  traffic(b, g, o, u0, u1, u => { const p = spot(u, -9); return open(p.x, p.z, 8); }, R);

  const chunk = (a, c) => {
    const grp = new THREE.Group(), L = new Map(), R_ = new Map(), buf = mat => R_.get(mat) ?? R_.set(mat, { v: [], uv: [], ix: [] }).get(mat);
    const plate = (i, tall, u, e, y, w, h) => { const q = buf(signM), n = q.v.length / 3, x0 = tall ? i * 96 : i % 2 * 512, y0 = tall ? 672 : (i / 2 | 0) * 96, tw = tall ? 96 : 512, th = tall ? 320 : 96; for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = Math.sign(e); b.pos(u + (tall ? 0 : (a - .5) * w * k), sh(tall ? e + (a - .5) * w : e), P); q.v.push(P.x - o.x, P.y + y + c * h - o.y, P.z - o.z); q.uv.push((x0 + a * tw) / 1024, 1 - (y0 + (1 - c) * th) / 992); } q.ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
    const push = (geo, mat, u, e, y, sx = 1, sy = 1, sz = 1, color, yaw = 0, shadow = false) => { if (PLAIN.has(mat)) color ??= mat.color, mat = paintM; b.pos(u, geo === lampPole || geo === lampHead ? e : sh(e), P); const k = geo.id + ':' + mat.id + ':' + shadow; (L.get(k) ?? L.set(k, { geo, mat, shadow, list: [] }).get(k)).list.push([P.x, P.y + y, P.z, P.h + yaw, sx, sy, sz, color]); };
    const ribbon = (e0, e1, y, mat, from = a, to = c, show = () => true, st = 4, scale = [4, 4], y1 = y, keep = false) => { const { v, uv, ix } = buf(mat); let prev = -1; const n = Math.max(1, Math.ceil((to - from) / st)); for (let i = 0; i <= n; i++) { const u = lerp(from, to, i / n); if (!show(u)) { prev = -1; continue; } const k = v.length / 3; [[e0, y], [e1, y1]].forEach(([e, h]) => { b.pos(u, keep ? e : sh(e), P); v.push(P.x - o.x, P.y + h - o.y, P.z - o.z); uv.push(e / scale[0], u / scale[1]); }); if (prev >= 0) ix.push(prev, prev + 1, k, prev + 1, k + 1, k); prev = k; } };
    const clearAt = (u, e, r) => { const p = spot(u, e); return open(p.x, p.z, r); };
    for (const k of [-1, 1]) {
      const side = u => clearAt(u, k * 9, 8);
      ribbon(k * 6.45, k * 9.6, .05, walk, a, c, u => !gapAt(u, k, -3) && side(u));
      ribbon(k * 5.2, k * 12, -.06, yard, a, c, u => clearAt(u, k * 8, 7), 4, [12, 12]);
      ribbon(k * 12, k * 34, -.12, yard, a, c, u => clearAt(u, k * 23, 19) && clearAt(u, k * 34, 17), 8, [12, 12]);
      for (const [e, y0, y1] of [[6.2, 0, .2], [6.45, .2, 0]]) ribbon(k * e, k * e, y0, kerbM, a, c, u => !gapAt(u, k, -3), 3, [1, 1], y1);
      ribbon(k * 6.2, k * 6.45, .2, kerbM, a, c, u => !gapAt(u, k, -3), 3);
      for (const y of [.55, .92]) ribbon(k * 6.22, k * 6.22, y, rail, a, c, undefined, 3, [1, 1], y + .08);
      for (let u = a + 1; u < c; u += 2) push(unit, rail, u, k * 6.24, 0, .08, 1, .08);
      ribbon(k * 4.8, k * 4.96, .022, M.white, a, c);
      if (k < 0) {
        ribbon(-12.8, -6.1, .012, lane, a, c, side, 4, [8, 8], .012, true);
        for (const e of [-6.5, -12.4]) ribbon(e - .08, e + .08, .026, M.white, a, c, side, 4, [4, 4], .026, true);
        for (let u = Math.ceil(a / 8) * 8; u < c; u += 8) ribbon(-9.53, -9.37, .026, M.white, u, Math.min(c, u + 3.5), side, 4, [4, 4], .026, true);
        for (const y of [.55, .92]) ribbon(-6.22, -6.22, y, rail, a, c, undefined, 3, [1, 1], y + .08, true);
        for (let u = a + 1; u < c; u += 2) push(unit, rail, u, -6.1, 0, .08, 1, .08);
      }
    }
    for (let u = Math.ceil(a / 9) * 9; u < c; u += 9) ribbon(-.08, .08, .022, M.yellow, u, Math.min(c, u + 4));
    for (const s of sides) if (s.u >= a && s.u < c) {
      const k = s.k, W = s.w, far = 46;
      { const { v, uv, ix } = buf(M.road), n0 = v.length / 3; let rows = 0; for (let i = 0; i <= 8; i++) { const e = 6.2 + i * 5; if (i) { const p = spot(s.u + s.lean * (e - 6.2), k * e); const q = hash.near(p.x, p.z); if (q && q.d < W / 2 + 6) break; } for (const du of [-W / 2, 0, W / 2]) { const p = spot(s.u + du + s.lean * (e - 6.2), k * e); v.push(p.x - o.x, p.y + (i ? -.02 - i * .004 : .03) - o.y, p.z - o.z); uv.push(p.x / 4, p.z / 4); } rows++; if (i) { const q = n0 + i * 3; for (const j of [0, 1]) ix.push(q - 3 + j, q - 2 + j, q + j, q - 2 + j, q + j + 1, q + j); } } }
      for (let du = -W / 2 + 1, i = 0; du < W / 2; du += 2, i++) if (clearAt(s.u + du, k * 6.4, 5.9)) push(wall, vert, s.u + du, k * (WALL + .21), 0, 1, 1, 1, col(i % 2 ? '#f1f1ea' : '#d0271d'));
      for (let du = -W / 2 + .5; du < W / 2; du += 2) if (clearAt(s.u + du, k * 7.3, 6.6)) push(cone, vert, s.u + du, k * 7.3, 0);
      for (const [du, e, rot] of [[-W / 4, 11.5, -1], [W / 4, 11.5, 1], [-W / 4, 17.5, -1]]) if (R() < .75 && clearAt(s.u + du + s.lean * (e - 6.2), k * e, 9)) push(car, vert, s.u + du + s.lean * (e - 6.2), k * e, 0, 1, 1, 1, CARS[R() * CARS.length | 0], k * Math.PI / 2, false);
      ribbon(k * 8.6, k * 8.9, .03, M.white, s.u - W / 2 + .4, s.u + W / 2 - .4);
      push(unit, M.steel, s.u + W / 2 + .8, k * 7, 0, .12, 3.2, .12); push(unit, dark, s.u + W / 2 + .8, k * 7, 2.6, .35, .9, .3);
    }
    if (station && station.u >= a && station.u < c) {
      const u = station.u, green_ = col('#1f8a5a'), white = col('#f2f2ee');
      ribbon(9.6, 30, .03, yard, u - 15, u + 15, undefined, 4, [12, 12]);
      for (const du of [-6, 6]) for (const e of [13, 20]) push(unit, paintM, u + du, e, 0, .35, 5, .35, white);
      push(unit, paintM, u, 16.5, 5, 10, .55, 17, white, 0, true); push(unit, paintM, u, 16.5, 5.55, 10.2, .4, 17.2, green_);
      for (const du of [-4, 4]) { push(unit, paintM, u + du, 16.5, 0, 1.2, .2, 3, col('#c9c4ba')); for (const v of [-.8, .8]) { push(unit, paintM, u + du + v, 16.5, .2, .55, 1.4, .5, col('#d8382a')); push(unit, dark, u + du + v, 16.2, 1.1, .05, .35, .35); } }
      push(unit, M.build, u, 27, 0, 6, 3.6, 14, white, 0, true); push(unit, glass, u, 23.95, 0, .1, 2.6, 10);
      push(unit, M.steel, u - 13, 10.4, 0, .3, 6.5, .3);
      plate(0, true, u - 13, 10.3, 3.4, 1.7, 5);
      plate(0, false, u, 11.45, 4.95, 12, 1.1);
    }
    for (const k of [-1, 1]) for (let u = a + R() * 3; u < c - 5;) {
      const w = 4.4 + R() * 2.4, mid = u + w / 2, dp = 9 + R() * 3, e = 9.6 + dp / 2;
      if (station && k > 0 && Math.abs(station.u - mid) < 17 || gapAt(mid, k, w / 2 + .6) || temples.some(t => t.k === k && Math.abs(t.u - mid) < 16) || !clearAt(mid, k * e, dp / 2 + 3.4) || !clearAt(u, k * 10, 8.6) || !clearAt(u + w, k * 10, 8.6)) { u += 3; continue; }
      const p = spot(mid, k * e), use = landAt(p.x, p.z), kind = /industrial/.test(use) || R() < (town.factory ?? 0) * .45 ? 'works' : /farm|meadow|orchard|grass|forest/.test(use) && R() < .8 || R() < town.rural * .55 ? 'field' : 'house';
      const shut = k * Math.sin(b.at(b.h, mid) - T.heading(b.at(b.s, mid))) !== 0 && T.deckR(b.at(b.s, mid)) && (() => { const q = T.near(p.x, p.z), dk = T.deckR(q.s), h = T.pos(q.s, 0, {}), d = (p.x - h.x) * Math.cos(h.h) + (p.z - h.z) * Math.sin(h.h); return dk && d > dk[0] - 8 && d < dk[1] + 8; })();
      if (kind === 'field') {
        const long = 16 + R() * 18, to = Math.min(c, u + long), fish = (town.fish ?? 0) * .4 > R() || /water|aquaculture|reservoir/.test(use);
        if (clearAt(u + long / 2, k * 24, 20)) {
          ribbon(k * 11, k * 40, fish ? -.04 : .0, fish ? pond : paddy, u + 1, to - 1, v => clearAt(v, k * 25, 21) && clearAt(v, k * 40, 18), 4, [8, 8]);
          if (fish) { for (const x of [11, 40]) ribbon(k * (x - .5), k * (x + .5), .14, walk, u + 1, to - 1, v => clearAt(v, k * 26, 18)); for (let v = u + 4; v < to - 3; v += 7) push(unit, M.steel, v, k * 20, -.1, .9, .35, .9); }
          if (town.betel || town.orchard || R() < .3) for (let v = u + 2; v < to - 1; v += town.orchard ? 4.5 : 3.4) for (const x of town.orchard ? [14, 19, 24] : [10.8]) if (R() < .9 && clearAt(v, k * x, 9)) town.orchard ? push(PLANTS[1], leafMat, v, k * x, -.2, .55, .55, .55, COLS[R() * COLS.length | 0], R() * 6) : push(palmGeo, M.prop, v, k * x, -.2, .8, .7 + R() * .35, .8, undefined, R() * 6);
          if (R() < .5 && clearAt(to - 6, k * 46, 20)) { push(unit, M.build, to - 6, k * 46, -.3, 7, 4 + R() * 3, 8, WALLS[R() * WALLS.length | 0], 0, true); push(unit, red, to - 6, k * 46, 3.8 + 2, 7.6, .4, 8.6); }
        }
        u += long; continue;
      }
      if (kind === 'works') {
        const long = 14 + R() * 14, H = 6 + R() * 3;
        if (u + long < c && !gapAt(u + long / 2, k, long / 2) && clearAt(u + long / 2, k * 27, 14) && clearAt(u + long, k * 20, 12)) {
          const col_ = col(['#b9c4cc', '#d8d5ce', '#8fa6b4', '#c9b27a', '#a7b8a0'][R() * 5 | 0]);
          push(unit, paintM, u + long / 2, k * 24, -.2, 16, H, long, col_, 0, true);
          for (let v = 2; v < long - 2; v += 4) push(roofGeo, M.steel, u + v, k * 24, H - .2, 16, 1.2, 4);
          for (let v = 2; v < long - 1; v += 3) push(unit, glass, u + v, k * 15.9, H * .55, .1, 1, 1.8);
          push(unit, dark, u + long * .3, k * 15.9, 0, .15, 3.6, 4.2);
          for (let v = 0; v < long; v += 2.4) push(unit, M.conc ?? paintM, u + v, k * 10.2, 0, .25, 1.7, 2.4, col('#d8d5ce'));
          if (R() < .5) { push(cyl, paintM, u + long - 2, k * 34, 0, 1.6, H + 9, 1.6, col('#c9c4ba')); push(cyl, red, u + long - 2, k * 34, H + 7, 1.7, 1.2, 1.7); }
          if (R() < .6) push(cyl, tankM, u + 2, k * 13, 0, 3, 4.5, 3);
          u += long + 1.5; continue;
        }
      }
      if (R() > town.b + .15) { if (R() < .6 && clearAt(mid, k * 12, 9.5)) push(PLANTS[R() < .5 ? 1 : 2], leafMat, mid, k * (11 + R() * 4), -.2, .6 + R() * .3, .6 + R() * .4, .6, COLS[R() * COLS.length | 0], R() * 6); if (R() < .5) push(car, vert, mid, k * 12, 0, 1, 1, 1, CARS[R() * CARS.length | 0], k * .15); u += w + 1; continue; }
      const floors = town.h[0] + Math.floor(R() ** 1.5 * (town.h[1] - town.h[0] + 1)), H = shut ? 7.4 : 3.6 + (floors - 1) * 3.1, tint = WALLS[R() * WALLS.length | 0];
      push(unit, M.build, mid, k * e, 3.6, dp, H - 3.6, w - .08, tint, 0, true);
      push(unit, paintM, mid, k * (e + 1.1), -.3, dp - 2.2, 3.9, w - .08, tint);
      push(unit, dark, mid, k * 11.75, 0, .1, 2.9, w - .9);
      push(unit, glass, mid - w * .18, k * 11.68, .1, .08, 2.5, w * .42);
      if (R() < .5) push(unit, paintM, mid + w * .22, k * 11.66, 1.7, .08, .9, w * .3, col(SIGNBG[R() * 8 | 0]));
      for (const du of [-w / 2 + .2, w / 2 - .2]) push(unit, paintM, mid + du, k * 9.85, -.2, .38, 3.9, .38, tint);
      push(unit, paintM, mid, k * 10.7, 3.45, 2.3, .22, w, col('#d8d4ca'));
      for (let y = 6.7; y < H - 1; y += 3.1) { push(unit, paintM, mid, k * 9.35, y - 3.05, .55, .12, w * .82, col('#b9b5ac')); if (R() < .6) { for (let v = -w * .38; v <= w * .39; v += w * .095) push(unit, dark, mid + v, k * 9.12, y - 2.95, .04, 1, .04); push(unit, dark, mid, k * 9.12, y - 1.98, .06, .06, w * .82); } if (R() < .35) push(unit, paintM, mid + (R() - .5) * w * .5, k * 9.42, y - 2.1, .35, .55, .8, col('#d8d8d2')); }
      push(unit, paintM, mid, k * 9.75, H, .3, .7, w - .08, tint);
      if (R() < .55) push(tank, tankM, mid, k * (e + 2), H, 1.3, 1.5, 1.3); if (R() < .35) push(unit, M.steel, mid, k * (e - 1), H, dp * .5, 1.9, w * .7, col(['#7d8c99', '#8a5a4a', '#5f8a72'][R() * 3 | 0]));
      if (R() < .8) plate(1 + R() * (signs.length - 1) | 0, false, mid, k * 9.45, 3.55, w * .9, .8 + R() * .35);
      if (R() < .4 && H > 7) plate(1 + R() * (Math.min(7, signs.length) - 1) | 0, true, u + .4, k * 9.0, 4.6, 1.05, 2.6 + R() * .8);
      for (let j = 0, n = R() * 4 | 0; j < n; j++) push(scooter, vert, mid - w * .3 + j * .75, k * 8.4, .06, 1, 1, 1, BIKES[R() * BIKES.length | 0], k * (Math.PI / 2 + (R() - .5) * .3));
      if (R() < .12) push(unit, red, mid + 1, k * 8.9, .06, .5, 1.1, .6);
      if (town.carve && R() < .35) for (let j = 0; j < 3; j++) { push(cyl, wood, mid - 1.2 + j * 1.1, k * 8.9, .05, .5, .5 + R() * .9, .5); push(ball, wood, mid - 1.2 + j * 1.1, k * 8.9, 1 + R() * .5, .55, .7, .55); }
      u += w;
    }
    for (const t of temples) if (t.u >= a && t.u < c && clearAt(t.u, t.k * 20, 14)) {
      const k = t.k, u = t.u;
      ribbon(k * 9.6, k * 30, .06, walk, u - 15, u + 15);
      push(unit, paintM, u, k * 22, 0, 12, .9, 18, col('#b9b5ac'), 0, true); push(unit, red, u, k * 24, .9, 8, 4.6, 14, undefined, 0, true);
      for (const v of [-6.5, -2.4, 2.4, 6.5]) push(cyl, red, u + v, k * 17.4, .9, .65, 4.6, .65);
      push(roofGeo, roofM, u, k * 22, 5.3, 15, 2.8, 19, undefined, 0, true); push(unit, red, u, k * 22, 7.1, 6, 1.4, 9); push(roofGeo, roofM, u, k * 22, 8.3, 10, 2.6, 13);
      push(unit, gold, u, k * 22, 10.7, .5, .7, 7); for (const v of [-3.6, 3.6]) push(ball, gold, u + v, k * 22, 11.6, .7, 1.4, .7);
      for (const v of [-4.5, 4.5]) { push(cyl, red, u + v, k * 14.5, 2.9, .9, 1.1, .9); push(unit, M.steel, u + v, k * 14.5, 0, .1, 3, .1); }
      push(cyl, gold, u, k * 13.5, .06, 1.4, 1.4, 1.4);
    }
    for (let u = Math.ceil(a / 32) * 32; u < c; u += 32) for (const k of [-1, 1]) if (!gapAt(u, k, 1) && clearAt(u, k * 7.2, 6.8)) {
      if (k > 0) { push(cyl, paintM, u, 7, -.2, .3, 10, .3, col('#9a968c')); push(unit, dark, u, 7, 9.3, 1.4, .1, .12); for (const x of [-.55, .55]) if (u + 32 < b.L) { const p = { ...spot(u, 7 + x) }, q = spot(u + 32, 7 + x), dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, len = Math.hypot(dx, dz); (L.get('wire') ?? L.set('wire', { geo: unit, mat: dark, list: [] }).get('wire')).list.push([(p.x + q.x) / 2, (p.y + q.y) / 2 + 9.3, (p.z + q.z) / 2, Math.atan2(dx, -dz), .03, .03, len, undefined]); } if (R() < .25) push(cyl, tankM, u, 7, 6.6, .7, .9, .7); }
      else { push(lampPole, M.prop, u + 16, -7.1, 0, 1, .82, 1, undefined, Math.PI); push(lampHead, M.lamp, u + 16, -7.1, -1.8, 1, 1, 1, undefined, Math.PI); }
    }
    for (let u = a + 6; u < c - 6; u += 11) for (const k of [-1, 1]) if (R() < .12 + .1 * town.rural && !gapAt(u, k, 4) && clearAt(u, k * 8.6, 8)) push(PLANTS[2], leafMat, u, k * 8.7, -.2, .42, .55, .42, COLS[R() * COLS.length | 0], R() * 6);
    for (let u = a; u < c; u += 14) for (const k of [-1, 1]) if (R() < .35 && clearAt(u, k * 34, 26)) push(PLANTS[R() < .6 ? 0 : 1], leafMat, u, k * (44 + R() * 30), -.6, .9 + R() * .5, .9 + R() * .5, .9, COLS[R() * COLS.length | 0], R() * 6);
    for (const q of blds) { const at = near(q.x, q.z); if (!at || at.u < a || at.u >= c || Math.abs(at.e) < (at.e < 0 ? 34 + WIDE : 34) || !open(q.x, q.z, 30)) continue; const big = /industrial|warehouse|retail|commercial|school/.test(q.t), H = q.lv ? q.lv * 3.2 : big ? 7 + R() * 4 : 6 + R() * (town.h[1] * 1.6); push(unit, M.build, at.u, at.e, -1, big ? 18 : 9, H, big ? 22 : 10, WALLS[R() * WALLS.length | 0], 0, true); }
    for (const [mat, q] of R_) { if (!q.ix.length) continue; const m_ = new THREE.BufferGeometry(); m_.setAttribute('position', new THREE.Float32BufferAttribute(q.v, 3)); m_.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); m_.setIndex(q.ix); m_.computeVertexNormals(); const m = new THREE.Mesh(m_, mat); m.receiveShadow = true; grp.add(m); }
    for (const [key_, { geo, mat, list, shadow }] of L) { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, h, sx, sy, sz, c_], i) => { X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(0, -h, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(i, X.matrix); m.setColorAt(i, c_ || WHITE); }); m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); grp.add(m); }
    g.add(grp);
  };
  const jobs = []; for (let a = u0, len = on ? 700 : 260; a < u1 - 2; a += len) jobs.push([a, Math.min(u1, a + len)]);
  if (!on) jobs.reverse();
  const first = on ? 1 : 0, next = () => { const j = jobs.shift(); if (!j) return; chunk(...j); if (jobs.length) setTimeout(() => g.parent && next(), 30); };
  for (let i = 0; i < first && jobs.length; i++) chunk(...jobs.shift());
  setTimeout(() => g.parent && next(), 0);

  junction(b, g, o);
}
function traffic(b, g, o, u0, u1, ok, R) {
  const P = {}, X = new THREE.Object3D(), span = u1 - u0, free = []; for (let u = u0; u <= u1; u += 6) free.push(ok(u));
  const fleet = [[car, CARS, 5, [-8], 13, 0], [scooter, BIKES, 9, [-10.7, -11.6], 10, 1]].map(([geo, colors, n, lanes, v, bike]) => {
    const m = new THREE.InstancedMesh(geo, vert, n); m.frustumCulled = false; m.castShadow = true;
    const at = Array.from({ length: n }, (_, i) => ({ u: (i + R() * .5) / n * span, e: lanes[i % lanes.length], v: bike ? v + (i % 2) * 1.5 : v }));
    at.forEach((q, i) => m.setColorAt(i, colors[R() * colors.length | 0])); g.add(m); return { m, at };
  });
  const tick = now => {
    for (const { m, at } of fleet) {
      at.forEach((q, i) => { const u = u0 + ((q.u - q.v * now) % span + span) % span, show = free[(u - u0) / 6 | 0]; b.pos(u, q.e, P); X.position.set(P.x - o.x, P.y + .02 - o.y, P.z - o.z); X.rotation.set(0, -P.h - Math.PI, 0); X.scale.setScalar(show ? 1 : 0); X.updateMatrix(); m.setMatrixAt(i, X.matrix); });
      m.instanceMatrix.needsUpdate = true;
    }
  };
  tick(0); live.add({ g, tick, seen: false });
}

const PLAIN = new Set();
queueMicrotask(() => [dark, glass, red, rail, M.conc, M.steel, wood].forEach(m => PLAIN.add(m)));
const wood = std({ color: '#8a5a2e', roughness: .6 }), ball = new THREE.SphereGeometry(.5, 10, 8), WHITE = new THREE.Color(1, 1, 1);
const palmGeo = merge([paint(new THREE.CylinderGeometry(.12, .2, 8, 6).translate(0, 4, 0), '#a39c88'), paint(new THREE.CylinderGeometry(.17, .15, 1, 6).translate(0, 8.3, 0), '#7fa04a'), ...Array.from({ length: 9 }, (_, i) => box(.55, .06, 2.4, 0, 0, 1.2, '#4f7a30').rotateX(.35).rotateY(i * .7).translate(0, 8.9, 0))]);

const shield = (x, X, Y, r) => { x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; x.beginPath(); x.arc(X + Math.cos(a) * r * .55, Y + Math.sin(a) * r * .55, r * .52, 0, 7); x.fill(); } x.beginPath(); x.arc(X, Y, r * .6, 0, 7); x.fill(); x.fillStyle = '#111'; fit(x, '1', X, Y + r * .06, r, r * 1.15, 900); };
const roundSign = (text, ring = '#d8202a', bg = '#fff') => canvas(128, 128, (x, w) => { x.clearRect(0, 0, w, w); x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = ring; x.lineWidth = 13; x.beginPath(); x.arc(64, 64, 55, 0, 7); x.stroke(); x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, text, 64, 68, 90, 50, 900); });
const motorway = canvas(128, 160, (x, w, h) => { x.fillStyle = '#00693e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12); x.lineWidth = 9; x.beginPath(); x.moveTo(34, 140); x.lineTo(52, 40); x.moveTo(94, 140); x.lineTo(76, 40); x.stroke(); x.lineWidth = 12; x.beginPath(); x.moveTo(18, 62); x.lineTo(110, 62); x.stroke(); });

function junction(b, g, o) {
  const on = b.kind === 'on', jn = b.junc, P = {}, S = STAGES[on ? b.race : b.race - 1];
  const put = (m, u, e, y, yaw = 0) => { b.pos(u, e, P); m.position.set(P.x - o.x, P.y + y - o.y, P.z - o.z); m.rotation.set(0, -P.h - yaw, 0, 'YXZ'); g.add(m); return m; };
  const blocks = new Map(), solid = (geo, mat, u, e, y, sx, sy, sz) => { b.pos(u, e, P); const k = geo.id + ':' + mat.id; (blocks.get(k) ?? blocks.set(k, { geo, mat, list: [] }).get(k)).list.push([P.x - o.x, P.y + y - o.y, P.z - o.z, P.h, sx, sy, sz]); }, block = (mat, u, e, y, sx, sy, sz) => solid(unit, mat, u, e, y, sx, sy, sz);
  const board = (w, h, bg, u, e, y, draw) => put(panel(w, h, bg, draw), u, e, y);
  const plate = (map, w, h, u, e, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map, alphaTest: .5, side: DS })); m.userData.own = true; put(m, u, e, y); block(M.steel, u + .08, e, 0, .1, y - h / 2, .1); };
  const bar = (u, e0, e1, y, mat = M.white, len = .45) => block(mat, u, (e0 + e1) / 2, y - .012, e1 - e0, .012, len);
  const lights = u => { for (const e of [-6.6, 6.6]) block(dark, u, e, 0, .34, 6.2, .34); block(dark, u, 0, 5.9, 13.4, .24, .24); for (const [e, y] of [[-2.4, 4.9], [2.4, 4.9], [-6.6, 3.2], [6.6, 3.2]]) { block(dark, u - .05, e, y, 2.3, .95, .3); [-.7, 0, .7].forEach((dx, i) => { solid(disc, i === 2 ? green : off, u - .23, e + dx, y + .48, 1.8, 1.8, 1); }); } };
  const zebra = u => { for (let e = -4.6; e <= 4.7; e += 1.05) bar(u, e - .28, e + .28, .03, M.white, 3); };
  const stop = u => bar(u, -4.9, 4.9, .03, M.white, .45);
  const overhead = (u, draw, w = 9.5, h = 2.5) => { for (const e of [-7.3, 7.3]) block(M.steel, u, e, 0, .3, 8, .3); block(M.steel, u, 0, 7.7, 14.6, .2, .2); board(w, h, '#00693e', u - .2, 0, 6.6, draw); };
  if (on) {
    stop(jn - 24); zebra(jn - 21); lights(jn - 17);
    overhead(jn - 48, (x, w, h) => { shield(x, h * .62, h * .5, h * .34); x.fillStyle = '#fff'; fit(x, '國道1　南下', w * .6, h * .34, w * .62, h * .34, 900); x.fillStyle = '#ffd23a'; fit(x, `${S[3].replace('端', '')}方向 ↑`, w * .6, h * .73, w * .62, h * .34, 900); });
    plate(motorway, 1.3, 1.65, jn + 6, 7.3, 2.8);
    plate(roundSign('4.6m'), 1.2, 1.2, jn + 24, 7.3, 2.8);
    plate(roundSign('50'), 1.2, 1.2, 140, 7.2, 2.6);
    board(3, 1.2, '#12301f', 128, -7.4, 2.8, (x, w, h) => { x.fillStyle = '#fff'; fit(x, b.raw.road?.[0] ?? '市區道路', w / 2, h * .54, w - 40, h * .5, 900); }); block(M.steel, 128.1, -7.4, 0, .12, 2.2, .12);
  } else {
    stop(jn - 12); zebra(jn - 9); lights(jn + 14); zebra(jn + 17); stop(jn - 12);
    overhead(jn - 45, (x, w, h) => { x.fillStyle = '#fff'; fit(x, `${S[3].replace('端', '')}市區`, w / 2, h * .34, w * .7, h * .36, 900); x.fillStyle = '#ffd23a'; fit(x, `${b.raw.road?.[0] ?? '平面道路'} →　終點 ${Math.round((b.fin - jn + 45) / 10) * 10} m`, w / 2, h * .73, w - 60, h * .28, 900); });
    plate(roundSign('50'), 1.2, 1.2, jn + 40, 7.2, 2.6);
  }
  const busAt = on ? Math.max(90, jn * .45) : jn + (b.fin - jn) * .5;
  block(M.steel, busAt, 7.5, 0, .12, 3, .12); board(1.1, .8, '#1d5fb4', busAt, 7.5, 2.9, (x, w, h) => { x.fillStyle = '#fff'; fit(x, '公車站', w / 2, h / 2, w - 40, h * .4, 900); });
  for (const du of [-3, 3]) block(M.steel, busAt + du, 9.2, 0, .12, 2.4, .12); block(rail, busAt, 8.7, 2.4, 1.6, .12, 7); block(wood, busAt, 9, .45, .5, .1, 4);
  const X = new THREE.Object3D(); for (const { geo, mat, list } of blocks.values()) { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, h, sx, sy, sz], i) => { X.position.set(x, y, z); X.rotation.set(0, -h, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(i, X.matrix); }); m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); }
}

export function entryHud(G, course, toast, flashers, now) {
  for (const q of live) { if (q.g.parent) q.seen = true, q.tick(now); else if (q.seen) live.delete(q); }
  const on = Math.floor(now * 2.5) % 2; for (const m of flashers) m.color.setScalar(on ? 1 : .35);
  const x = course.exit; if (!x || G.mode !== 'race' || G.br) { if (G.br?.kind !== 'off') G.hinted = 1e9; return null; }
  const left = x.s0 - G.s; for (const [m, t] of [[2000, '出口 2 公里'], [1000, '前方封閉　出口 1 公里'], [500, '出口 500 公尺']]) if (left < m && left > m - 250 && G.hinted > m) { G.hinted = m; toast('靠右下交流道', `${t}，注意減速`, 2.2); }
  if (left > 2100) G.hinted = 1e9;
  return left < 1000 ? '靠右下交流道 ↘' : null;
}
