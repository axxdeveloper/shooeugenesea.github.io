import * as THREE from 'three';
import { clamp, lerp, smooth, noise, rng, geo } from '../track.js';
import { M, tools } from '../world.js';
import { Kit } from '../east/towns.js';
import { night as dark } from '../relief.js';
import { bushes } from '../flora-tex.js';

const FONT = '"PingFang TC", "Noto Sans TC", sans-serif';
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

const lining = band => canvasTex(1024, 512, (x, w, h) => {
  const R = rng(17 + (band ? band.length : 0));
  const sym = f => { f(); x.save(); x.translate(0, h); x.scale(1, -1); f(); x.restore(); };
  x.fillStyle = '#9da0a3'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${R() < .5 ? '60,62,66' : '210,212,216'},${R() * .12})`; x.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 4); }
  sym(() => {
    const Y = v => h - v * h;
    x.fillStyle = '#d9d6c9'; x.fillRect(0, Y(.2), w, .2 * h);
    x.fillStyle = 'rgba(70,66,56,.55)'; x.fillRect(0, Y(.035), w, .035 * h);
    x.fillStyle = 'rgba(90,86,72,.22)'; x.fillRect(0, Y(.07), w, .035 * h);
    x.fillStyle = 'rgba(0,0,0,.22)'; for (let px = 0; px < w; px += 128) x.fillRect(px, Y(.2), 2, .2 * h);
    x.fillStyle = '#8b8d8c'; x.fillRect(0, Y(.215), w, .015 * h);
    if (band) {
      const [a, b, c] = band;
      x.fillStyle = a; x.fillRect(0, Y(.185), w, .11 * h);
      x.fillStyle = b; for (let px = 0; px < w; px += 64) { x.beginPath(); x.moveTo(px, Y(.085)); x.lineTo(px + 32, Y(.175)); x.lineTo(px + 64, Y(.085)); x.fill(); }
      x.fillStyle = c; for (let px = 0; px < w; px += 64) { x.beginPath(); x.moveTo(px + 16, Y(.13)); x.lineTo(px + 32, Y(.158)); x.lineTo(px + 48, Y(.13)); x.lineTo(px + 32, Y(.102)); x.fill(); }
      x.fillStyle = c; x.fillRect(0, Y(.185), w, .008 * h); x.fillRect(0, Y(.083), w, .008 * h);
    }
    for (let px = 128; px < w + 1; px += 256) { const g = x.createRadialGradient(px, Y(.3), 0, px, Y(.3), 90); g.addColorStop(0, 'rgba(255,246,222,.42)'); g.addColorStop(1, 'rgba(255,246,222,0)'); x.fillStyle = g; x.fillRect(px - 95, Y(.3) - 95, 190, 190); }
  });
  x.fillStyle = 'rgba(0,0,0,.14)'; for (let px = 0; px < w; px += 256) x.fillRect(px, h * .26, 3, h * .48);
});

const board = (w, h, bg, draw) => { const m = tools.panel(w, h, bg, draw); m.material.side = THREE.DoubleSide; return m; };
const text = (x, t, cx, cy, max, size, col = '#fff', wt = 900) => { x.fillStyle = col; tools.fit(x, t, cx, cy, max, size, wt); };
const shield = (x, cx, cy, r) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = '#0a5c36'; x.lineWidth = r * .14; x.beginPath(); x.arc(cx, cy, r * .8, 0, 7); x.stroke(); x.fillStyle = '#0a5c36'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${r * 1.15}px ${FONT}`; x.fillText('5', cx, cy + r * .06); };
const GREEN = '#0b6b41', TARMAC = [1, 1, 1];

const RIVERS = [[29970, '猴洞坑溪', 40], [34090, '得子口溪', 110], [39370, '宜蘭河', 240], [44240, '蘭陽溪', 900], [50820, '冬山河', 180]];

export default function (world) {
  const T = world.T, P = {};
  const tunnels = T.tunnels, snow = tunnels.reduce((a, b) => b.len > a.len ? b : a);
  const X0 = snow.s0, X1 = snow.s1, L = T.length;
  const inSnow = s => s >= X0 && s <= X1;
  const W = s => T.width(s), Y = s => T.roadY(s);

  const opp = T.data.opp;
  const offAt = s => {
    const f = clamp(s / 10, 0, opp.length - 1.001), i = f | 0, a = opp[i], b = opp[i + 1];
    if (!a || !b || T.inTunnel(s) || T.inTunnel(s + 25) || T.inTunnel(s - 25) || s < 960 || s > L - 700) return 0;
    const v = lerp(a, b, f - i); return Math.abs(v) > 45 ? 0 : -Math.max(11.4, Math.abs(v));
  };
  const oppGrid = new Map(), cell = (x, z) => Math.floor(x / 40) * 65536 + Math.floor(z / 40);
  for (let s = 960; s < L - 700; s += 6) {
    const o = offAt(s); if (!o) continue; const p = T.pos(s, T.axis(s) + o, {}), q = { x: p.x, z: p.z, y: Y(s), bridge: T.onBridge(s) };
    const k = cell(p.x, p.z); (oppGrid.get(k) ?? oppGrid.set(k, []).get(k)).push(q);
  }
  const oppNear = (x, z) => {
    let best = null, d = 1e9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of oppGrid.get(cell(x + a * 40, z + b * 40)) ?? []) { const e = (q.x - x) ** 2 + (q.z - z) ** 2; if (e < d) d = e, best = q; }
    return best && { q: best, d: Math.sqrt(d) };
  };
  world.shapers.push((x, z, h) => {
    const m = oppNear(x, z); if (!m || m.d > 26) return h;
    const t = 1 - smooth(9, 26, m.d), { q } = m;
    if (q.bridge) return h > q.y - 3 ? lerp(h, q.y - 3, t) : h;
    return lerp(h, q.y - 1.1, t);
  });
  const roadDist = world.roadDist.bind(world);
  world.roadDist = (x, z, skip) => { const m = oppNear(x, z), v = roadDist(x, z, skip); return m ? Math.min(v, m.d - 5.2) : v; };
  const view = T.view; T.view = (s, side) => view?.(s, side) || s > X1 - 50 && noise(s / 160, side * 3.1) < .9;
  const bare = T.bare; T.bare = (s, side) => bare?.(s, side) || side < 0 && offAt(s) !== 0 || s > X1;
  world.ownWall = (s, side) => side < 0 ? .05 : 0;

  const near = (s, x, a, b) => s > x - a && s < x + b;
  world.paint.push((w, x, z, h, slope, s) => {
    if (w[3] >= 1.5 || h < -.4) return;
    if (s > X1 - 300 && h < 55 && slope < .16) {
      const city = smooth(2600, 500, Math.abs(s - 39800)) || smooth(1800, 400, Math.abs(s - 47600));
      const m = T.near(x, z), r = m.dist > 420 && city * noise(x / 260, z / 260) > .28;
      w[0] = r ? .2 : 1; w[1] = r ? .9 : 0; w[2] = 0; w[3] = 0;
    } else if (s > X1 - 300) { w[0] = 0; w[1] = 0; w[2] = 1; }
    else w[1] *= .15;
  });

  const plain = lining(), BANDS = [['#8e1f1c', '#f0e6d2', '#141414'], ['#17365e', '#e9dfc6', '#b4231e'], ['#141414', '#c9342a', '#f2c14e'], ['#1d5c4a', '#f0e6d2', '#c9342a']].map(lining);
  const basic = (map, c = 1) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false, color: new THREE.Color(c, c, c) });
  const plainM = basic(plain, .82), brightM = basic(plain, 1.15), otherM = basic(plain, .8), bandM = BANDS.map(t => basic(t));
  const coolM = basic(plain); coolM.color.setRGB(.44, .66, 1.08);
  const warmM = basic(plain); warmM.color.setRGB(1.05, .8, .44);
  const zoneAt = (tn, s) => Math.floor((s - tn.s0) / 1100) % 4;
  const flat = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  const ledC = flat('#7fd0ff', 1.6), ledW = flat('#ffb347', 1.7), ledM = flat('#fff4dc', 2.1), greenM = flat('#2cff7a', 1.5), redM = new THREE.MeshLambertMaterial({ color: '#b02a22', emissive: '#4a100c' }), darkM = flat('#14161a'), doorM = flat('#2b7a4e', .85), hollowM = flat('#08090b'), amberM = flat('#f2b21c'), guideG = flat('#00d455', 1.05), guideB = flat('#1270ff', 1.25), winM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc774').multiplyScalar(1.3), transparent: true, opacity: 0, depthWrite: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const lampGeo = new THREE.BoxGeometry(.16, .1, 1);

  const arrow = canvasTex(64, 64, x => { x.fillStyle = '#0c0d0f'; x.fillRect(0, 0, 64, 64); x.strokeStyle = x.fillStyle = '#3dff85'; x.lineWidth = 11; x.beginPath(); x.moveTo(32, 8); x.lineTo(32, 40); x.stroke(); x.beginPath(); x.moveTo(12, 30); x.lineTo(32, 56); x.lineTo(52, 30); x.fill(); });
  const arrowM = new THREE.MeshBasicMaterial({ map: arrow, side: THREE.DoubleSide, color: new THREE.Color(1.4, 1.4, 1.4) });
  const arrowGeo = new THREE.PlaneGeometry(.66, .66);

  const made = new Map(), once = (key, f) => { let m = made.get(key); if (!m) { const p = f(); made.set(key, m = [p.geometry, p.material]); } const mesh = new THREE.Mesh(m[0], m[1]); return mesh; };
  const face = (q, m, s, d, y, turn = 0) => { const p = q.at(s, d, y); m.position.set(p.x, p.y, p.z); m.rotation.set(0, -p.h + turn, 0); q.group.add(m); return m; };
  const tag = (key, w, h, bg, draw) => once(key, () => board(w, h, bg, draw));

  const every = (from, step, a, b, f) => { for (let s = from + Math.max(0, Math.ceil((a - from) / step)) * step; s < b; s += step) f(s); };

  function tube(q) {
    const { s0, s1, strip, inst, at } = q;
    for (const tn of tunnels) {
      const a = Math.max(s0, tn.s0), b = Math.min(s1, tn.s1); if (b - a < 1) continue;
      const main = tn === snow;
      const wall = s => { const w = W(s), y = Y(s), c = w / 2, r = w / 2 + 1.13; return [[-1.13, y - .2], [-1.13, y + 1], [-1.13, y + 2.6], [-1.13, y + 3.4], ...[1, 2, 3, 4, 5, 6, 7].map(k => { const g = Math.PI * (1 - k / 8); return [c + Math.cos(g) * r, y + 3.4 + Math.sin(g) * 2.76]; }), [w + 1.13, y + 3.4], [w + 1.13, y + 2.6], [w + 1.13, y + 1], [w + 1.13, y - .2]]; };
      const V = [0, .07, .2, .26, .32, .38, .44, .5, .56, .62, .68, .74, .8, .93, 1];
      const uv = (s, d, y) => { const pr = wall(s); let k = 0, e = 1e9; pr.forEach((p, i) => { const g = Math.abs(p[0] - d) + Math.abs(p[1] - y); if (g < e) e = g, k = i; }); return [(s - s0) / 24, V[k]]; };
      const kind = s => {
        if (s < tn.s0 + 220 || s > tn.s1 - 320) return brightM;
        if (!main) return otherM;
        const u = (s - tn.s0 - 600) % 800; return u >= 0 && u < 200 ? bandM[Math.floor((s - tn.s0 - 600) / 800) % 4] : [plainM, coolM, plainM, warmM][zoneAt(tn, s)];
      };
      let from = a, cur = kind(a + 1);
      for (let s = a + 5; ; s += 5) {
        const v = Math.min(s, b), m = v >= b ? null : kind(v);
        if (m !== cur) { strip(wall, cur, { a: from, b: v, uv }); from = v; cur = m; }
        if (v >= b) break;
      }
      const leds = [], ledsC = [], ledsW = [];
      every(tn.s0, 4.8, a, b, s => { const w = W(s), r = w / 2 + 1.02; for (const g of [.8, .2]) { const k = Math.PI * g; (!main || zoneAt(tn, s) % 2 === 0 ? leds : zoneAt(tn, s) === 1 ? ledsC : ledsW).push([s, w / 2 + Math.cos(k) * r, Y(s) + 3.4 + Math.sin(k) * 2.66, 1, 1, main ? 2.1 : 1.6]); } });
      inst(lampGeo, ledM, leds); inst(lampGeo, ledC, ledsC); inst(lampGeo, ledW, ledsW);
      if (!main) continue;
      for (const e of [-.11, .11]) strip(s => [[W(s) / 2 + e - .05, Y(s) + .03], [W(s) / 2 + e + .05, Y(s) + .03]], M.white, { a, b });
      const guide = [], lime = [], cab = [], doors = [], frames = [], holes = [], glowG = [];
      every(X0 + 350, 350, a, b, s => {
        const big = Math.round((s - X0) / 350) % 4 === 0;
        if (big) {
          holes.push([s, -1.08, Y(s) + 1.6, .06, 3.3, 4.6]);
          for (const [ds, dy, sy, sz] of [[-2.45, 1.75, 3.6, .32], [2.45, 1.75, 3.6, .32], [0, 3.45, .32, 5.2]]) frames.push([s + ds, -1.06, Y(s) + dy, .07, sy, sz]);
          face(q, tag('veh', 3, .62, '#f2b21c', (x, w, h) => text(x, '車行聯絡道', w / 2, h * .54, w - 30, h * .7, '#161616')), s, -1.02, Y(s) + 3.95, .95);
          for (let k = -36; k <= 36; k += 3) if (s + k > X0 + 4 && s + k < X1 - 4) glowG.push([s + k, -1.09, Y(s) + 2.62, .05, .09, 2.2]);
        } else {
          doors.push([s, -1.09, Y(s) + 1.1, .05, 2.2, 1.5]);
          for (const ds of [-.85, .85]) glowG.push([s + ds, -1.06, Y(s) + 1.2, .05, 2.45, .14]);
          glowG.push([s, -1.06, Y(s) + 2.42, .05, .14, 1.85]);
          face(q, tag('exit', 1.9, .6, '#12a453', (x, w, h) => text(x, '緊急出口 ◀', w / 2, h * .54, w - 20, h * .66)), s, -1.0, Y(s) + 2.85, .95);
        }
      });
      every(X0 + 175, 350, a, b, s => face(q, tag('dist', 2.6, .5, '#f1f2ec', (x, w, h) => text(x, '◀ 175m　出口　175m ▶', w / 2, h * .54, w - 24, h * .64, '#0a6b3a')), s, -1.02, Y(s) + 1.75, .95));
      every(X0, 50, a, b, s => { if (s + 20 < X1 - 2) cab.push([s + 20, W(s) + 1.09, Y(s) + .75, .1, .95, .7]); });
      every(X0 + 250, 5, a, b, s => { const u = (s - X0 - 250) % 800; if (u >= 190) return; const green = Math.floor((s - X0 - 250) / 800) % 2; for (const d of [-1.08, W(s) + 1.08]) (green ? lime : guide).push([s, d, Y(s) + 2.95, .06, .26, 3.6]); });
      inst(box, hollowM, holes); inst(box, amberM, frames); inst(box, doorM, doors); inst(box, greenM, glowG); inst(box, redM, cab); inst(box, guideB, guide); inst(box, guideG, lime);
      every(X0 + 120, 600, a, b, s => {
        const y = Y(s) + 5.05;
        for (let l = 0; l < 2; l++) { const d = T.laneD(s, l); inst(box, darkM, [[s + .08, d, y, .86, .86, .14]]); face(q, new THREE.Mesh(arrowGeo, arrowM), s - .02, d, y); }
      });
      const wallSigns = [['speed', 1.15, 1.15, '#ffffff', (x, w, h) => { x.strokeStyle = '#d0201c'; x.lineWidth = w * .12; x.beginPath(); x.arc(w / 2, h / 2, w * .4, 0, 7); x.stroke(); text(x, '90', w / 2, h * .54, w * .6, h * .46, '#141414'); }],
        ['gap', 2.6, .9, '#f4f4ee', (x, w, h) => { text(x, '保持車距', w / 2, h * .32, w - 20, h * .36, '#141414'); text(x, '50 公尺', w / 2, h * .73, w - 20, h * .38, '#c4231c'); }],
        ['lane', 2.6, .9, '#f4f4ee', (x, w, h) => { text(x, '隧道內', w / 2, h * .32, w - 20, h * .34, '#141414'); text(x, '禁止變換車道', w / 2, h * .73, w - 20, h * .38, '#c4231c'); }],
        ['radio', 2.6, .9, GREEN, (x, w, h) => { text(x, '隧道內請收聽', w / 2, h * .32, w - 20, h * .34); text(x, '廣播 RADIO', w / 2, h * .73, w - 20, h * .38); }]];
      every(X0 + 260, 430, a, b, s => { const k = Math.round((s - X0 - 260) / 430), [id, sw, sh, bg, draw] = wallSigns[k % 4]; face(q, tag(id, sw, sh, bg, draw), s, W(s) + .98, Y(s) + 2.45, -.5); });
      for (let km = 12; km >= 1; km--) { const s = X1 - km * 1000; if (s >= a && s < b && s > X0 + 200) face(q, tag('km' + km, 3.6, 1.15, GREEN, (x, w, h) => { text(x, '頭城出口', w / 2, h * .3, w - 24, h * .32); text(x, `${km} km`, w / 2, h * .72, w - 24, h * .46); }), s, W(s) / 2, Y(s) + 5.25); }
    }
  }

  const gantry = (q, s, key, wide, tall, draw) => {
    const w = W(s), y = Y(s), steel = [], deep = T.onBridge(s) ? y - 2 : Math.min(y, q.ground(s, -1.6));
    for (const d of [-1.55, w + 1.7]) for (const ds of [0, .9]) steel.push([s + ds, d, (y + 8.3 + deep) / 2, .2, y + 8.3 - deep, .2]);
    for (const h of [6, 7.1, 8.3]) for (const ds of [0, .9]) steel.push([s + ds, w / 2, y + h, w + 3.45, .12, .12]);
    for (let d = -1.55; d <= w + 1.7; d += 1.25) steel.push([s + .9, d, y + 7.15, .08, 2.3, .08], [s + .45, d, y + 8.3, .08, .08, .9]);
    q.inst(box, M.steel, steel, true);
    face(q, tag(key, wide, tall, /^v/.test(key) ? '#0b0c0e' : GREEN, draw), s - .1, w / 2, y + 6.1 + tall / 2);
  };
  const frame = (x, w, h) => { x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(7, 7, w - 14, h - 14); };
  const exitSign = (rows, gap, no) => (x, w, h) => { frame(x, w, h); rows.forEach(([zh, en], i) => { const cx = w * (rows.length > 1 ? .27 + i * .46 : .5); text(x, zh, cx, h * .28, w * .42, h * .34); text(x, en, cx, h * .55, w * .4, h * .18, '#fff', 700); }); text(x, gap, w / 2, h * .8, w - 60, h * .24); };
  const list = rows => (x, w, h) => { frame(x, w, h); rows.forEach(([zh, en, n], i) => { const y = h * (rows.length > 2 ? .2 + i * .3 : .28 + i * .44); text(x, zh, w * .3, y - h * .05, w * .4, h * (rows.length > 2 ? .17 : .25)); text(x, en, w * .3, y + h * .11, w * .4, h * .11, '#fff', 700); text(x, n, w * .76, y + h * .02, w * .32, h * .24); }); };
  const vms = words => (x, w, h) => text(x, words, w / 2, h * .53, w - 30, h * .5, '#ffb21c');
  const title = (a, b) => (x, w, h) => { frame(x, w, h); text(x, a, w / 2, h * .36, w - 40, h * .38); text(x, b, w / 2, h * .74, w - 40, h * .2, '#fff', 700); };
  const SIGNS = [];
  const open = s => s > 60 && s < L - 60 && !T.inTunnel(s) && !T.inTunnel(s + 40);
  const sign = (s, w, h, draw, key = 's' + s) => SIGNS.push([s, key, w, h, draw]);
  const ics = [[5150, [['石碇', 'Shiding']]], [15500, [['坪林', 'Pinglin']]], [30900, [['礁溪', 'Jiaoxi'], ['頭城', 'Toucheng']]], [39300, [['宜蘭', 'Yilan']]], [47500, [['羅東', 'Luodong']]], [L - 650, [['蘇澳', 'Suao']]]];
  for (const [s, rows] of ics) for (const [off, gap] of [[1000, '出口 EXIT 1 公里'], [300, '出口 ↗ 300 m']]) if (open(s - off)) sign(s - off, 7, 2.6, exitSign(rows, gap));
  sign(1050, 8, 2.5, title('蔣渭水高速公路', 'Chiang Wei-shui Freeway'));
  sign(15700, 8, 2.5, title('雪山隧道 12.9 公里', '開頭燈 · 保持車距 · 限速 90'));
  sign(X1 + 420, 8, 2.5, title('蔣渭水高速公路', 'Chiang Wei-shui Freeway'));
  sign(32300, 8.4, 1.4, vms('注意橫風'), 'v1'); sign(35500, 8.4, 1.4, vms('保持安全距離'), 'v2'); sign(42500, 8.4, 1.4, vms('蘭陽溪橋 注意橫風'), 'v3'); sign(49200, 8.4, 1.4, vms('切勿疲勞駕駛'), 'v4'); sign(53400, 8.4, 1.4, vms('前方蘇澳端出口'), 'v5');
  sign(33300, 6.4, 3, list([['宜蘭', 'Yilan', '6'], ['羅東', 'Luodong', '14'], ['蘇澳', 'Suao', '22']]));
  sign(41200, 6.4, 2.7, list([['羅東', 'Luodong', '6'], ['蘇澳', 'Suao', '14']]));
  sign(51600, 6.4, 2.7, list([['蘇澳', 'Suao', '4'], ['花蓮', 'Hualien', '→']]));
  sign(36600, 7, 2.4, title('宜蘭平原', '頭城 ← → 羅東')); sign(45400, 7, 2.4, title('冬山 · 羅東', 'Dongshan · Luodong'));
  for (const [c, name, w] of RIVERS) sign(c - w / 2 - 30, 4.2, 1.5, title(name, c === 44240 ? 'Lanyang River' : 'River'), 'r' + c);

  function monument(q, s) {
    if (s < q.s0 || s >= q.s1) return;
    const d = W(s) + 8, y = Math.max(q.ground(s, d), Y(s) - 1);
    q.inst(box, new THREE.MeshLambertMaterial({ color: '#8d8a84' }), [[s, d, y + .5, 4.6, 1, 2], [s, d, y + 2.6, 3.6, 3.2, .8]], true);
    face(q, tag('chiang', 3.2, 1.2, '#5d5a54', (x, w, h) => text(x, '蔣渭水紀念碑', w / 2, h * .54, w - 40, h * .5, '#f1e3b4')), s - .45, d, y + 2.9);
  }

  const water = new THREE.MeshStandardMaterial({ color: '#3f7894', roughness: .08, metalness: .45, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const riceTex = canvasTex(256, 256, (x, w, h) => { const R = rng(5); x.fillStyle = '#4f8c24'; x.fillRect(0, 0, w, h); for (let px = 0; px < w; px += 16) { x.fillStyle = '#41651f'; x.fillRect(px, 0, 4, h); for (let i = 0; i < 90; i++) { x.fillStyle = R() < .5 ? '#8cb04a' : '#709a3a'; x.fillRect(px + 5 + R() * 9, R() * h, 2, 5); } } });
  const rice = new THREE.MeshLambertMaterial({ map: riceTex, side: THREE.DoubleSide });
  const young = new THREE.MeshLambertMaterial({ map: riceTex, color: '#cfe59a', side: THREE.DoubleSide });
  const bank = new THREE.MeshLambertMaterial({ color: '#8b8466', side: THREE.DoubleSide });
  const WALL = ['#ece8de', '#e7d9c3', '#c9b3a2', '#dfe3e2', '#cdbb9d', '#b59a8c'], ROOF = ['#9a4438', '#3f6d8c', '#7b8084', '#8a3f34', '#2f6e5c'];

  function farm(q) {
    const { s0, s1 } = q; if (s1 < X1 + 60) return;
    const R = rng(q.i * 977 + 3), bags = [water, rice, young, bank].map(() => ({ p: [], u: [], i: [] }));
    const quad = (b, pts, uvs) => { if ((pts[1].z - pts[0].z) * (pts[2].x - pts[0].x) - (pts[1].x - pts[0].x) * (pts[2].z - pts[0].z) < 0) pts = [...pts].reverse(); const n = b.p.length / 3; for (const p of pts) b.p.push(p.x, p.y, p.z); b.u.push(...uvs); b.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const ground = (s, d) => { const p = q.at(s, d, 0); return world.land.meshY(p.x + q.origin.x, p.z + q.origin.z); };
    const clearOf = (s, d, m) => { const p = T.pos(clamp(s, 0, L - 1), d, {}); return world.roadDist(p.x, p.z) > m; };
    for (let a = Math.ceil(Math.max(s0, X1 + 60) / 40) * 40; a < s1; a += 40) for (const side of [-1, 1]) for (let row = 0; row < 12; row++) {
      const e0 = 5 + row * 19, e1 = e0 + 17.6, d = e => side > 0 ? W(a) + e : -e, b = Math.min(a + 37.5, L - 2), off = side < 0 && offAt(a) ? 24 : 0;
      const c = [[a, e0 + off], [b, e0 + off], [b, e1 + off], [a, e1 + off]];
      if (inRiver(a + 19) || T.curve(a) * side > 1 / (e1 + off + 40) || c.some(([s, e]) => !clearOf(s, d(e), 2.5))) continue;
      const h = c.map(([s, e]) => ground(s, d(e))); if (h.some(v => v === null || v < .3 || v > 45) || Math.max(...h) - Math.min(...h) > .9) continue;
      const top = Math.max(...h) + .12, zone = Math.floor(a / 1000) % 4, pick = R(), k = zone === 0 ? pick < .62 ? 0 : pick < .85 ? 1 : 2 : zone === 1 ? pick < .15 ? 0 : pick < .75 ? 1 : 2 : zone === 2 ? pick < .3 ? 0 : pick < .45 ? 1 : pick < .92 ? 2 : -1 : pick < .75 ? 0 : 2; if (k < 0) continue;
      const pts = c.map(([s, e]) => q.at(s, d(e), top));
      quad(bags[k], pts, [0, 0, 9, 0, 9, 4, 0, 4]);
      for (let j = 0; j < 4; j++) {
        const u = pts[j], v = pts[(j + 1) % 4], nx = v.z - u.z, nz = u.x - v.x, n = Math.hypot(nx, nz) || 1, ox = nx / n * .55, oz = nz / n * .55;
        quad(bags[3], [{ x: u.x - ox, y: u.y + .07, z: u.z - oz }, { x: v.x - ox, y: v.y + .07, z: v.z - oz }, { x: v.x + ox, y: v.y + .07, z: v.z + oz }, { x: u.x + ox, y: u.y + .07, z: u.z + oz }], [0, 0, 1, 0, 1, 1, 0, 1]);
      }
    }
    [water, rice, young, bank].forEach((m, k) => {
      const b = bags[k]; if (!b.i.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); g.computeVertexNormals();
      const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
      const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; q.group.add(mesh);
    });
    const K = new Kit(), trees = [], lit = [];
    for (let n = 0; n < 22; n++) {
      const side = R() < .5 ? -1 : 1, s = s0 + R() * (s1 - s0), e = (n < 12 ? 14 + R() * 60 : 90 + R() * R() * 420) + (side < 0 ? 26 : 0);
      if (s < X1 + 90 || s > L - 100 || inRiver(s) || T.curve(s) * side > 1 / (e + 30)) continue;
      const d = side > 0 ? W(s) + e : -e; if (!clearOf(s, d, 14)) continue;
      const y = ground(s, d); if (y === null || y < .4 || y > 50) continue;
      const p = q.at(s, d, y), yaw = -p.h + (R() < .5 ? 0 : Math.PI / 2) + (R() - .5) * .2;
      K.at(p.x, p.y, p.z, yaw);
      const w = 8 + R() * 7, dp = 7 + R() * 4, fl = 1 + (R() * 3 | 0), hh = fl * 3.1, wall = WALL[R() * WALL.length | 0], roof = ROOF[R() * ROOF.length | 0];
      K.box(-w / 2 - 3, w / 2 + 3, -.6, .12, -dp / 2 - 4, dp / 2 + 3, '#a8a498');
      K.box(-w / 2, w / 2, 0, hh, -dp / 2, dp / 2, wall);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let f = 0; f < fl; f++) for (let u = -w / 2 + .8; u < w / 2 - 1.5; u += 2.6) if (R() < .4) for (const z of [dp / 2 + .08, -dp / 2 - .08]) lit.push([p.x + (u + .75) * cy + z * sy, p.y + f * 3.1 + 1.6, p.z - (u + .75) * sy + z * cy, yaw]);
      for (let f = 0; f < fl; f++) for (let u = -w / 2 + .8; u < w / 2 - 1.5; u += 2.6) for (const z of [dp / 2 + .03, -dp / 2 - .03]) { K.face(u, u + 1.5, f * 3.1 + .9, f * 3.1 + 2.3, z, '#3d4d58'); K.quad([u + 1.5, f * 3.1 + .9, z], [u, f * 3.1 + .9, z], [u, f * 3.1 + 2.3, z], [u + 1.5, f * 3.1 + 2.3, z], '#3d4d58'); }
      if (R() < .7) {
        const a_ = w / 2 + .5, b_ = dp / 2 + .6, t = hh + 1.6 + R();
        K.quad([-a_, hh, b_], [a_, hh, b_], [a_ * .8, t, 0], [-a_ * .8, t, 0], roof); K.quad([a_, hh, -b_], [-a_, hh, -b_], [-a_ * .8, t, 0], [a_ * .8, t, 0], roof);
        for (const u of [-1, 1]) K.quad(...(u > 0 ? [[a_, hh, b_], [a_, hh, -b_], [a_ * .8, t, 0], [a_ * .8, t, 0]] : [[-a_, hh, -b_], [-a_, hh, b_], [-a_ * .8, t, 0], [-a_ * .8, t, 0]]), wall);
      } else { K.box(-w / 2, w / 2, hh, hh + .5, -dp / 2, dp / 2, '#9b978c'); K.cyl(w / 4, 0, hh + .5, hh + 2, .7, .7, '#c3c9cc'); }
      for (let t = 0; t < 7; t++) { const s2 = s + (R() - .5) * 30, d2 = d + (R() - .5) * 30; if (Math.abs(s2 - s) < 9 && Math.abs(d2 - d) < 9 || !clearOf(s2, d2, 6)) continue; const size = 1.4 + R() * 1.8; trees.push([clamp(s2, s0, L - 1), d2, y + size * .5, size, size * 1.4, size, R() * 6]); }
    }
    const m = K.mesh(false); if (m) q.group.add(m);
    if (lit.length) {
      const w = new THREE.InstancedMesh(box, winM, lit.length), o = new THREE.Object3D();
      lit.forEach(([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.y = a; o.scale.set(1.5, 1.4, .05); o.updateMatrix(); w.setMatrixAt(i, o.matrix); });
      w.computeBoundingSphere(); w.userData.shared = true; q.group.add(w);
    }
    const t = q.inst(bushes.g, bushes.mat, trees); if (t) t.userData.shared = true;
  }

  const trunk = new THREE.CylinderGeometry(.11, .17, 1, 5).translate(0, .5, 0);
  const crown = (() => { const p = [], ix = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, c = Math.cos(a), s = Math.sin(a), n = p.length / 3; p.push(0, 0, 0, c * 1.3 - s * .42, .55, s * 1.3 + c * .42, c * 2.7, -.5, s * 2.7, c * 1.3 + s * .42, .55, s * 1.3 - c * .42); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  const trunkM = new THREE.MeshLambertMaterial({ color: '#8d8a72' }), leafM = new THREE.MeshLambertMaterial({ color: '#6aa848', emissive: '#243f16', side: THREE.DoubleSide });
  const screenM = new THREE.MeshLambertMaterial({ color: '#46b86c', emissive: '#1b5a34' }), wallM = new THREE.MeshLambertMaterial({ color: '#7fb3a8', transparent: true, opacity: .8 }), postM = new THREE.MeshLambertMaterial({ color: '#7e8488' }), white = new THREE.MeshLambertMaterial({ color: '#e6eae6' }), stone = new THREE.MeshLambertMaterial({ color: '#d9d5c8', emissive: '#4a483f' }), channel = new THREE.MeshStandardMaterial({ color: '#4d86a0', roughness: .15, metalness: .35, side: THREE.DoubleSide }), gravel = new THREE.MeshLambertMaterial({ color: '#b3ab99', side: THREE.DoubleSide });
  const tube_ = new THREE.CylinderGeometry(.5, .5, 1, 8, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), tank = new THREE.CylinderGeometry(.5, .5, 1, 14).translate(0, .5, 0);
  const inRiver = s => RIVERS.some(([c, , w]) => Math.abs(s - c) < w / 2 + 12);

  function river(q) {
    const { s0, s1, at } = q;
    for (const [c, , w] of RIVERS) {
      const a = Math.max(s0, c - w / 2), b = Math.min(s1, c + w / 2); if (b - a < 2) continue;
      for (const side of [-1, 1]) for (const [mat, lift, inner] of [[gravel, .25, 0], [channel, .4, 1]]) {
        const p = [], ix = [], n = Math.ceil((b - a) / 10), E = [24, 70, 140, 240, 360, 500];
        for (let i = 0; i <= n; i++) {
          const s = a + (b - a) * i / n, u = (s - c) / (w / 2);
          E.forEach((e, j) => {
            const flow = inner ? u * .55 + .35 * Math.sin(e / 110 + side * 2) : 0, s2 = inner ? c + (flow + (u > 0 ? .0 : 0)) * w / 2 : s;
            const ss = clamp(s2 + (inner ? 0 : noise(e / 60, i) * 8), 0, L - 1), d = side > 0 ? W(ss) + e - 20 : 20 - e - (e > 20 ? 14 : 0), o = at(ss, d, 0), h = world.land.meshY(o.x + q.origin.x, o.z + q.origin.z), v = at(ss, d, Math.max(h ?? 0, .2) + lift);
            p.push(v.x, v.y, v.z);
            if (i && j) { const k = i * E.length + j; ix.push(k - E.length - 1, k - E.length, k - 1, k - E.length, k, k - 1); }
          });
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const nm = g.attributes.normal; for (let i = 0; i < nm.count; i++) nm.setXYZ(i, 0, 1, 0);
        q.group.add(new THREE.Mesh(g, mat));
      }
    }
  }

  function yilan(q) {
    const { s0, s1, inst } = q; if (s1 < 29600) return;
    const R = rng(q.i * 613 + 7), a0 = Math.max(s0, 29600);
    const screens = [], walls = [], posts = [], trunks = [], crowns = [], houses = [], arches = [], silos = [], K = new Kit();
    every(0, 4, Math.max(s0, 31000), s1, s => { if (offAt(s)) screens.push([s, -1.05, Y(s) + 1.2, .3, 1.15, .06]); });
    for (const [a, b] of [[38700, 39100], [40000, 40600], [46800, 47150], [47900, 48500]]) every(a, 4, Math.max(s0, a), Math.min(s1, b), s => { walls.push([s, W(s) + 1.45, Y(s) + 1.8, .1, 2.6, 3.8]); posts.push([s + 2, W(s) + 1.45, Y(s) + 1.7, .18, 3.4, .18]); });
    const clear = (s, d, m) => { const p = T.pos(clamp(s, 0, L - 1), d, {}); return world.roadDist(p.x, p.z) > m; };
    const ground = (s, d) => { const p = q.at(s, d, 0); return world.land.meshY(p.x + q.origin.x, p.z + q.origin.z); };
    const spot = (s, side, e) => { const d = side > 0 ? W(s) + e : -e - 14, y = ground(s, d); return clear(s, d, 6) && !inRiver(s) && y !== null && y > .2 && y < 60 && T.curve(s) * side < 1 / (e + 40) ? [d, y] : null; };
    every(90, 310, a0, s1, s => {
      const k = Math.round((s - 90) / 310), side = k % 3 ? 1 : -1, e = 7 + (k * 37 % 5) * 9;
      for (let i = 0; i < 46; i++) { const s2 = s + (i % 9) * 3.6 + R() * 1.5, at_ = spot(s2, side, e + (i / 9 | 0) * 3.8 + R()); if (!at_) continue; const h = 10 + R() * 5; trunks.push([s2, at_[0], at_[1], 1, h, 1]); crowns.push([s2, at_[0], at_[1] + h, 1, 1, 1, R() * 6]); }
    });
    every(500, 1000, a0, s1, s => {
      const k = Math.floor(s / 1000), kind = k % 4;
      if (kind === 1) for (let i = 0; i < 14; i++) { const s2 = s + (i % 7) * 9, at_ = spot(s2, k % 8 < 4 ? 1 : -1, 16 + (i / 7 | 0) * 34); if (at_) arches.push([s2, at_[0], at_[1], 8, 7, 30]); }
      if (kind === 2) {
        const at_ = spot(s, 1, 30); if (!at_) return; const p = q.at(s, at_[0], at_[1]); K.at(p.x, p.y, p.z, -p.h + Math.PI / 2);
        K.box(-10, 10, -.4, .5, -7, 8, '#b7afa0'); K.box(-8, 8, .5, 6, -5, 4, '#a2584a'); for (let u = -7; u < 7; u += 3.2) K.cyl(u + .6, 5.6, .5, 6, .3, .3, '#c9452f');
        for (const [y, sp, col] of [[6, 10, '#e08a1e'], [9, 6.5, '#e79a22']]) { K.quad([-sp, y, 7], [sp, y, 7], [sp * .7, y + 2.6, 0], [-sp * .7, y + 2.6, 0], col); K.quad([sp, y, -7], [-sp, y, -7], [-sp * .7, y + 2.6, 0], [sp * .7, y + 2.6, 0], col); K.box(-sp * .75, sp * .75, y + 2.5, y + 2.9, -.3, .3, '#2f7a52'); for (const u of [-1, 1]) K.box(u * sp * .75 - .25, u * sp * .75 + .25, y + 2.6, y + 3.9, -.2, .2, '#e8c14a'); }
      }
      if (kind === 3) { const at_ = spot(s + 140, -1, 60); if (at_) silos.push([s + 140, at_[0], at_[1], 3.4, 17, 3.4], [s + 150, at_[0] - 6, at_[1], 3.4, 17, 3.4]); }
    });
    every(54600, 1000, Math.max(s0, 54600), Math.min(s1, 54800), s => {
      const at_ = spot(s, 1, 130); if (!at_) return; const [d, y] = at_;
      for (let i = 0; i < 4; i++) silos.push([s + i * 13, d, y, 11, 26, 11]);
      const p = q.at(s + 75, d, y); K.at(p.x, p.y, p.z, -p.h); K.box(-9, 9, 0, 34, -11, 11, '#c4bfb2'); K.box(-12, 12, 0, 13, -30, -11, '#b9b4a8'); K.box(-5, 5, 34, 40, -5, 5, '#aaa59a'); K.cyl(0, 18, 0, 52, 1.6, 1.3, '#d6d2c6');
    });
    inst(box, screenM, screens); inst(box, wallM, walls); inst(box, postM, posts, true); inst(trunk, trunkM, trunks); inst(crown, leafM, crowns); inst(tube_, white, arches); inst(tank, stone, silos);
    const m = K.mesh(false); if (m) q.group.add(m);
    river(q);
  }
  function other(q) {
    const { s0, s1, strip, inst } = q;
    let any = false; for (let s = s0; s <= s1; s += 10) any ||= offAt(s) !== 0; if (!any) return;
    const c = s => T.axis(s) + offAt(s), lay = prof => s => offAt(s) ? prof(s, c(s), Y(s)) : null;
    strip(lay((s, c, y) => [[c - 5.2, y, TARMAC], [c, y, TARMAC], [c + 5.2, y, TARMAC]]), M.road);
    for (const e of [-4.4, 4.5]) strip(lay((s, c, y) => [[c + e - .07, y + .025], [c + e + .07, y + .025]]), M.white);
    for (let s = Math.ceil(s0 / 10) * 10; s < s1 - 4; s += 10) strip(lay((s, c, y) => [[c - .07, y + .025], [c + .07, y + .025]]), M.white, { a: s, b: s + 4 });
    for (const e of [5.3, -5.3]) strip(lay((s, c, y) => { const tall = e < 0 && s > 29200 ? .25 : .55; return [[c + e - .22, y - .05], [c + e - .12, y + tall], [c + e + .12, y + tall], [c + e + .22, y - .05]]; }), M.conc, { uv: (s, d, y) => [s / 4, (d + y) / 3] });
    strip(lay((s, c, y) => T.onBridge(s) ? [[c - 5.5, y], [c - 5.5, y - .6], [c - 4.2, y - 1.7], [c + 4.2, y - 1.7], [c + 5.5, y - .6], [c + 5.5, y]] : [[c - 6.6, y - 1.8], [c - 5.4, y - .05], [c + 5.4, y - .05], [c + 6.6, y - 1.8]]), M.conc, { uv: (s, d, y) => [s / 6, (d + y) / 6], shadow: true });
    const piers = [];
    every(15, 30, s0, s1, s => { if (!offAt(s) || !T.onBridge(s)) return; const d = c(s), g = Math.max(q.ground(s, d), -3) - 1.5, top = Y(s) - 1.6; if (top - g > 1.5) piers.push([s, d, (top + g) / 2, 4, top - g, 1.8]); });
    inst(box, M.conc, piers, true);
  }

  function* build(q) {
    const { s0, s1 } = q;
    tube(q); yield;
    other(q); yield;
    for (const [s, key, w, h, draw] of SIGNS) if (s >= s0 && s < s1 && open(s)) gantry(q, s, key, w, h, draw);
    monument(q, X1 + 60);
    farm(q); yield;
    yilan(q); yield;
  }

  const COAST = [[24.56,121.8705],[24.565,121.8707],[24.57,121.8693],[24.575,121.8701],[24.58,121.8768],[24.585,121.8725],[24.59,121.8785],[24.595,121.8819],[24.6,121.8858],[24.605,121.881],[24.61,121.8647],[24.615,121.86],[24.62,121.8564],[24.625,121.8536],[24.63,121.8509],[24.635,121.8487],[24.64,121.8468],[24.645,121.8449],[24.65,121.8432],[24.655,121.8416],[24.66,121.8404],[24.665,121.8394],[24.67,121.8386],[24.675,121.8378],[24.68,121.8372],[24.685,121.837],[24.69,121.8366],[24.695,121.8366],[24.7,121.8366],[24.705,121.8367],[24.71,121.8372],[24.715,121.8359],[24.72,121.8329],[24.725,121.8301],[24.73,121.8272],[24.735,121.8249],[24.74,121.8231],[24.745,121.8216],[24.75,121.8206],[24.755,121.8196],[24.76,121.8189],[24.765,121.8185],[24.77,121.8181],[24.775,121.8179],[24.78,121.8177],[24.785,121.8179],[24.79,121.8184],[24.795,121.8188],[24.8,121.8194],[24.805,121.8201],[24.81,121.8209],[24.815,121.8216],[24.82,121.8224],[24.825,121.8233],[24.83,121.8245],[24.835,121.8256],[24.84,121.8266],[24.845,121.8283],[24.85,121.8299],[24.855,121.832],[24.86,121.8375],[24.865,121.8404],[24.87,121.8424],[24.875,121.8432],[24.88,121.8452],[24.885,121.8487],[24.89,121.8508],[24.895,121.8597],[24.9,121.8639],[24.905,121.8721],[24.91,121.8762],[24.915,121.8818],[24.92,121.8844],[24.925,121.8862],[24.93,121.8858],[24.935,121.8878],[24.94,121.9047],[24.945,121.905]];
  const seaAir = { value: new THREE.Color('#aac4d8') };
  const ocean = () => {
    const p = [], ix = [];
    COAST.forEach(([la, lo], i) => { const [x, z] = geo(la, lo); for (const e of [40, 1500, 5000, 45000]) p.push(x + e, 0, z); if (i) for (let j = 0; j < 3; j++) { const a = (i - 1) * 4 + j, b = i * 4 + j; ix.push(a, a + 1, b, a + 1, b + 1, b); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const mat = new THREE.MeshBasicMaterial({ color: '#356783', side: THREE.DoubleSide, depthWrite: false, fog: false });
    mat.onBeforeCompile = s => {
      s.uniforms.uAir = seaAir;
      s.vertexShader = 'varying vec2 vSea;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 w4 = modelMatrix * vec4(transformed, 1.); vSea = vec2(length(w4.xz - cameraPosition.xz), 0.); gl_Position.z = (clamp(vSea.x / 200000., 0., 1.) * 2. - 1.) * gl_Position.w;');
      s.fragmentShader = 'uniform vec3 uAir; varying vec2 vSea;\n' + s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uAir, .1 + .55 * smoothstep(5000., 45000., vSea.x));');
    };
    mat.customProgramCacheKey = () => 'guo5-sea';
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -.8; return m;
  };
  const sea = ocean();
  const shape = [[-1550, 0, 20], [-1350, 7, 60], [-1000, 14, 90], [-820, 110, 260], [-660, 141, 300], [-480, 60, 250], [-250, 200, 600], [40, 370, 780], [210, 398, 800], [420, 330, 740], [700, 160, 450], [920, 205, 420], [1120, 239, 350], [1300, 150, 250], [1550, 0, 40]];
  const island = () => {
    const at = u => { let i = 0; while (i < shape.length - 2 && u > shape[i + 1][0]) i++; const [a, b] = [shape[i], shape[i + 1]], t = clamp((u - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
    const NU = 90, NV = 18, p = [], c = [], ix = [], col = new THREE.Color();
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = -1550 + i / NU * 3100, v = j / NV * 2 - 1, [h, w] = at(u), rough = .82 + .36 * noise(u / 120, v * 5);
      const y = h * Math.pow(Math.max(0, 1 - v * v), .55) * rough - (Math.abs(v) > .99 ? 4 : 0);
      p.push(u, y, v * w);
      col.set(noise(u / 90, v * 7) > .66 || u > 900 && y > 40 && Math.abs(v) > .55 ? '#7d776a' : '#33503c').multiplyScalar(.8 + .35 * noise(u / 60, v * 11));
      if (y < 8) col.set('#a8a396');
      c.push(col.r, col.g, col.b);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false });
    const air = { value: new THREE.Color('#aac4d8') };
    mat.onBeforeCompile = s => {
      s.uniforms.uAir = air;
      s.vertexShader = 'varying float vH;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vH = transformed.y; vec4 w4 = modelMatrix * vec4(transformed, 1.); gl_Position.z = (clamp(length(w4.xz - cameraPosition.xz) / 200000., 0., 1.) * 2. - 1.) * gl_Position.w;');
      s.fragmentShader = 'uniform vec3 uAir; varying float vH;\n' + s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uAir, .42 + .25 * (1. - smoothstep(0., 90., vH)));');
    };
    mat.customProgramCacheKey = () => 'guishan';
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -.5; return { m, air };
  };
  const [ix_, iz_] = geo(24.8431, 121.9515), guishan = island();

  const CARS = 10, carM = new THREE.MeshStandardMaterial({ roughness: .35, metalness: .3 }), glassM = new THREE.MeshStandardMaterial({ color: '#56707f', roughness: .15, metalness: .5 }), tyreM = new THREE.MeshLambertMaterial({ color: '#141416' });
  const fleet = [[box, carM, [0, .68, 0, 1.86, .66, 4.5]], [box, glassM, [0, 1.24, .25, 1.7, .5, 2.3]], [box, carM, [0, 1.53, .3, 1.66, .1, 1.7]], [box, tyreM, [0, .34, -1.45, 1.94, .66, .7]], [box, tyreM, [0, .34, 1.45, 1.94, .66, .7]], [box, ledM, [0, .72, -2.27, 1.5, .14, .04]]]
    .map(([g, m, t]) => { const mesh = new THREE.InstancedMesh(g, m, CARS); mesh.frustumCulled = false; mesh.count = 0; return { mesh, t }; });
  const tints = ['#eef0ec', '#c4c9ce', '#a8adb2', '#b8362c', '#3f7ab5'].map(c => new THREE.Color(c));
  const cars = Array.from({ length: CARS }, (_, i) => ({ s: -1e9, lane: i % 2 ? 2.2 : -2.2, v: 24 + i % 4 * 2, tint: tints[i % 5] }));
  const dummy = new THREE.Object3D(), tmp = new THREE.Object3D(), base = new THREE.Matrix4(), out = new THREE.Matrix4(), air = new THREE.Color();

  let added = false, said = -1e9;
  let adapt = 9, before = 0;
  world.layers.push({
    build,
    update(dt, st) {
      if (!st.scene) return;
      if (before < X1 && st.s >= X1 && st.s - before < 200) adapt = 0; before = st.s; adapt += Math.min(dt || 0, .05); if (adapt < 1.6 && st.renderer) st.renderer.toneMappingExposure *= 1 + 1.3 * Math.exp(-adapt / .34);
      if (!added) added = true, st.scene.add(sea, guishan.m, ...fleet.map(f => f.mesh));
      screenM.emissive.set('#1b5a34').multiplyScalar(1 - .85 * dark.value); leafM.emissive.set('#243f16').multiplyScalar(1 - .85 * dark.value); stone.emissive.set('#4a483f').multiplyScalar(1 - .85 * dark.value);
      const seen = !st.scene.fog || st.scene.fog.far > 5000; winM.opacity = dark.value; sea.visible = guishan.m.visible = st.s > X1 - 40 && seen;
      sea.position.set(-st.o.x, .6 - st.o.y, -st.o.z); sea.material.color.set('#356783').multiplyScalar(1 - .85 * dark.value); seaAir.value.copy(guishan.air.value);
      guishan.m.position.set(ix_ - st.o.x, -st.o.y - 2, iz_ - st.o.z);
      if (st.scene.fog) guishan.air.value.copy(st.scene.fog.color).lerp(air.set('#7f9fbc'), .35 * (1 - dark.value));
      let n = 0;
      for (const c of cars) {
        const rel = c.s - st.s;
        if (rel < -120 || rel > 1500) c.s = st.s + (rel < -1e8 ? 40 + Math.random() * 1200 : 900 + Math.random() * 500);
        c.s -= c.v * Math.min(dt || 0, .05);
        if (c.s < 0 || c.s > L - 1 || !offAt(c.s)) continue;
        const d = T.axis(c.s) + offAt(c.s) + c.lane; T.pos(c.s, d, P);
        dummy.position.set(P.x - st.o.x, P.y - st.o.y, P.z - st.o.z); dummy.rotation.set(0, -P.h + Math.PI, 0); dummy.updateMatrix(); base.copy(dummy.matrix);
        for (const { mesh, t } of fleet) { tmp.position.set(t[0], t[1], t[2]); tmp.scale.set(t[3], t[4], t[5]); tmp.updateMatrix(); mesh.setMatrixAt(n, out.multiplyMatrices(base, tmp.matrix)); if (mesh.material === carM) mesh.setColorAt(n, c.tint); }
        n++;
      }
      for (const { mesh } of fleet) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
      if (st.G?.mode === 'race' && said < X1 && st.s >= X1 && st.s - said < 200) st.G.say?.('蘭陽平原', '右側是雪山山脈', 3.5);
      said = st.s;
    },
  });
}
