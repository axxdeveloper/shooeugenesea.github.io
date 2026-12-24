import { Track, STAGES, LANE, clamp, lerp, smooth } from './track.js';
import { M, tools } from './world.js';

const OFF = [0, 14, 20, 15, 18, 30, 35, 29, 34, 39, 39, 46, 39, 39, 33, 35, 40, 42, 54, 46, 39, 41, 41, 33, 31, 22, 23, 23, 25, 25, 28, 23, 25, 26, 23, 23, 33, 37, 28, 21, 20, 23, 26, 29, 33, 37, 35, 37, 32, 26, 26, 23, 23, 19, 3, 0];
const FROM = 8400, GAP = 300, KEYS = ['x', 'z', 'ry', 'up', 'lanes', 'w', 'h', 'k', 'e0', 'gap', 'via'];
const off = s => { const u = (s - FROM) / GAP, i = Math.floor(u); return i < 0 || i >= OFF.length - 1 ? 0 : lerp(OFF[i], OFF[i + 1], u - i); };
export const WALLS = [[10600, 12000], [14200, 15200], [21000, 22200], [31600, 32600]];
const SIGNS = [[8150, '五股楊梅高架　靠右上橋 ↗', '林口　桃園　中壢　楊梅'], [9900, '國道 1 號 高架　南下', '往楊梅　中途不下橋'], [12900, '林口', '高架直行　往楊梅'], [20900, '桃園', '高架直行　往楊梅'], [31300, '中壢', '高架直行　往楊梅'], [42300, '楊梅端　高架終點', '前方下橋接主線']];

export function wuyang(T, data) {
  const pick = o => Object.fromEntries(KEYS.map(k => [k, o[k]])), base = pick(T);
  let alt = null, plain = null;
  const build = () => {
    const x = data.x.slice(), z = data.z.slice(), step = data.step;
    for (let i = 0; i < x.length; i++) { const s = i * step; if (s < FROM - 300 || s > FROM + OFF.length * GAP + 300) continue; let v = 0; for (let k = -6; k <= 6; k++) v += off(s + k * step); v /= 13; x[i] += Math.cos(T.h[i]) * v; z[i] += Math.sin(T.h[i]) * v; }
    const keep = STAGES.slice(), V = new Track({ ...data, x, z }, { e0: 9300, gap: 800, rise: [8550, 9750], lanes: s => s >= 8150 && s < 8650 ? 3 : s >= 8650 && s < 9700 ? 2 : s >= 9700 && s < 24900 ? 3 : 0 });
    STAGES.splice(0, STAGES.length, ...keep);
    return pick(V);
  };
  return (on, end) => {
    if (on) { plain ??= STAGES[0]; STAGES[0] = [plain[0], end, plain[2], '湖口', '上高架，一路不下來到楊梅']; Object.assign(T, alt ??= build()); }
    else if (plain) { STAGES[0] = plain; plain = null; Object.assign(T, base); }
    return on ? 1 : 0;
  };
}

const boards = new Map();
export function deck({ T, s0, len, o, group, strip, inst, elev }) {
  const W = s => T.width(s), Y = s => T.roadY(s), P = {};
  for (const [a, b] of WALLS) if (elev && s0 < b && s0 + len > a) strip(12.5, s => [[W(s) + 3.35, Y(s) + 2.9], [W(s) + 3.35, Y(s) + .9]], M.wallWhite, (s, _, y, j) => [(s - s0) / 4, 1 - j], null, Math.max(s0, a), Math.min(s0 + len, b));
  for (const [s, big, small] of SIGNS) if (s >= s0 && s < s0 + len) {
    const w = W(s), span = w + 5.4, posts = [[s, -1.4, Y(s) - .5, .35, 8.2, .35], [s, w + 3.6, Y(s) - .5, .35, 8.2, .35], [s, w / 2 + 1.1, Y(s) + 7.5, span, .22, .22]];
    inst(tools.unit, M.steel, posts, true);
    let p = boards.get(big);
    if (!p) boards.set(big, p = tools.panel(Math.min(11, w + 2), 2.9, '#00693e', (x, a, h) => { x.fillStyle = '#fff'; tools.fit(x, big, a / 2, h * .38, a - 50, h * .36, 900); x.fillStyle = '#ffd23a'; tools.fit(x, small, a / 2, h * .76, a - 60, h * .27, 900); }));
    const m = p.clone(); m.userData = { shared: true }; T.pos(s - .3, w / 2, P); m.position.set(P.x - o.x, Y(s) + 6 - o.y, P.z - o.z); m.rotation.set(0, -P.h, 0, 'YXZ'); group.add(m);
  }
}
