import { geo, smooth } from '../track.js';
import { HARBOUR } from './shore.js';

export const SIGHTS = [
  { name: '蘭陽平原展望', s: 49800, side: '左', note: '彎道上俯瞰蘭陽平原與太平洋' },
  { name: '龜山島', s: 51400, side: '右', note: '九彎十八拐下山途中，外海龜形島嶼' },
  { name: '南方澳', s: 95000, side: '左', note: '漁港、跨港大橋與漁船' },
  { name: '東澳灣', s: 105100, side: '左', note: '蘇花公路看海灣' },
  { name: '清水斷崖', s: 155900, side: '左', note: '山壁直落太平洋' },
  { name: '太魯閣口', s: 169500, side: '右', note: '中橫牌樓與紅橋' },
  { name: '花蓮', s: 191500, side: '右', note: '進入花蓮市區' },
  { name: '芭崎・磯崎', s: 225700, side: '左', note: '磯崎海灣展望' },
  { name: '石梯坪', s: 258030, side: '左', note: '海蝕岩柱與涼亭' },
  { name: '北回歸線標', s: 264045, side: '右', note: '白色標塔' },
  { name: '八仙洞', s: 270400, side: '右', note: '海蝕洞岩壁' },
  { name: '三仙台', s: 302600, side: '左', note: '八拱跨海步橋' },
  { name: '東河橋', s: 324340, side: '左', note: '紅色舊拱橋' },
  { name: '都蘭', s: 339200, side: '右', note: '糖廠與煙囪' },
  { name: '水往上流', s: 339905, side: '右', note: '木牌樓與逆流水圳' },
  { name: '加路蘭', s: 349280, side: '左', note: '漂流木裝置藝術' },
  { name: '小野柳', s: 350400, side: '左', note: '蕈狀岩' },
  { name: '太麻里', s: 377600, side: '左', note: '沿海直線看太平洋' },
  { name: '金崙大橋', s: 391300, side: '右', note: '高架橋橫跨溪谷' },
  { name: '多良車站', s: 394390, side: '右', note: '紅欄杆觀景月台、南迴鐵路與隧道口' },
  { name: '南迴高橋', s: 421900, side: '右', note: '高架橋入口橋塔' },
];

const SPOTS = [
  [46400, 'G', 43600, 56300], [95000, 'H', 89600, 95200], [159400, [-7, 159405], 159000, 159400], [169600, [20, 169560], 169200, 169500],
  [258030, [-10, 258030], 257750, 258000], [264045, [20, 264045], 263750, 264020], [302600, 'L', 298500, 302900], [324390, [-30, 324395], 324100, 324360],
  [339905, [5, 339890], 339600, 339860], [339200, [30, 339230], 338900, 339180], [349280, [-9, 349280], 348980, 349250], [350400, [-11, 350390], 350100, 350360],
  [394390, [10, 394385], 394050, 394330], [421900, [0, 421900], 421600, 421880],
];

export function gaps(T) {
  const CELL = 6, cap = new Map();
  for (const [, to, a, b] of SPOTS) {
    let t; if (to === 'G') { const [x, z] = geo(24.8422, 121.95); t = { x, z, y: 120 }; } else if (to === 'H') t = { x: HARBOUR.x + 206, z: HARBOUR.z + 225, y: 20 }; else if (to === 'L') { const [x, z] = geo(23.1232, 121.4115); t = { x, z, y: 12 }; } else { const [e, s] = to, p = T.pos(s, e > 0 ? T.width(s) + e : e, {}); t = { x: p.x, z: p.z, y: p.y + 2 }; }
    for (let s = a; s <= b; s += 30) {
      const p = T.pos(s, T.axis(s), {}), dx = t.x - p.x, dz = t.z - p.z, L = Math.hypot(dx, dz), ang = Math.atan2(dx, -dz) - T.heading(s); if (Math.cos(ang) < .7 || T.inTunnel(s)) continue;
      for (let u = 8; u < Math.min(L - 8, 900); u += CELL * .7) for (const w of [-1, -.5, 0, .5, 1]) {
        const r = w * (4 + u * .03), x = p.x + dx / L * u - dz / L * r, z = p.z + dz / L * u + dx / L * r, y = p.y + (t.y - p.y) * u / L - .5, k = Math.floor(x / CELL) * 131072 + Math.floor(z / CELL), v = cap.get(k);
        if (v === undefined || y < v) cap.set(k, y);
      }
    }
  }
  return (x, z) => cap.get(Math.floor(x / CELL) * 131072 + Math.floor(z / CELL)) ?? 1e9;
}
