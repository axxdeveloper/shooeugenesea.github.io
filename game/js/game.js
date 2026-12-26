export const LEVELS = ['輕鬆', '一般', '困難'];
export const QUICK = { lanyu: { s: 10200, len: 4700, title: '雙獅岩到東清灣' }, mazu: { s: 103565, len: 4600, title: '衝過西螺大橋' }, penghu: { s: 19700, len: 5000, title: '飛越澎湖跨海大橋' }, guo10: { s: 17500, len: 7000, title: '穿過燕巢泥岩、跨旗山溪' }, guo6: { s: 14300, len: 5900, title: '九九峰下鑽進山洞' }, guo3c: { s: 29200, len: 7000, title: '火炎山下過大安溪' }, guo3n: { s: 19900, len: 7000, title: '飛越碧潭' }, guo3: { s: 25600, len: 6600, title: '飛越高屏溪' }, guo5: { s: 25800, len: 6700, title: '衝出雪山隧道' }, nanhui: { s: 33200, len: 3600, title: '壽卡髮夾彎下山' }, neicoast: { s: 46600, len: 5900, title: '龜山島在前' }, yangjin: { s: 13300, len: 4200, title: '小油坑噴煙衝頂' }, wuling: { s: 48720, len: 3400, title: '昆陽直上武嶺' }, ali: { s: 22400, len: 4000, title: '隙頂雲海茶園' }, west: { s: 125200, len: 6500, title: '火炎山下坡到后里' }, east: { s: 153600, len: 3800, title: '清水斷崖' }, nine: { s: 47000, len: 4200, title: '九彎十八拐下山' }, suhua: { s: 153600, len: 3800, title: '清水斷崖' }, central: { s: 168000, len: 5000, title: '九曲洞' }, south: { s: 139700, len: 4400, title: '霧鹿峽谷・天龍吊橋' } };
QUICK.kinmen = { s: 8300, len: 4200, title: '慈堤看鸕鶿' };
QUICK.kenting = { s: 32800, len: 4200, title: '墾丁大街到船帆石' }; QUICK.sunmoon = { s: 15000, len: 4200, title: '朝霧碼頭到向山' };
const ROUTE = globalThis.location && new URLSearchParams(location.search).get('route');
const ROUTE_PACE = { central: 1.05, south: 1 }[ROUTE] ?? 1;
const TAIL = 1, LONG = { east: 1.04, suhua: 1.045, nine: 1.05, ali: 1.02, south: 1.02, wuling: 1.03, yangjin: 1.055, neicoast: 1.075, kenting: 1.05, sunmoon: 1.03, nanhui: 1.11, guo3: 1.02, guo3c: 1.025, mazu: .98, lanyu: 1.045 }[ROUTE] ?? 1;
const FORM = [1, .75, .45, .2, 0];
const CAPS = [[83, 80.5, 78, 75.5, 73], [91, 88, 84.5, 79, 74], [92, 89.5, 87, 84, 80]];
export const skill = (r, level, east, i, quick, free) => {
  const tail = quick ? 1 : TAIL, long = quick ? 1 : LONG, f = 1 - (1 - FORM[i]) * tail; Object.assign(r, { rank: i, mood: 0, moodT: 0, fault: undefined });
  if (east) {
    const [corner, span, launch, spread, ers, regen, bold, late] = [[.765, .1, .87, .06, .4, .006, .4, 17], [.84, .16, .925, .1, 1, .02, .8, 27], [.865, .07, .94, .042, 1, .04, 1, 34]][level];
    const k = (free?.pace ?? ROUTE_PACE) * long; Object.assign(r, { corner: Math.min(1, (corner - span * (1 - f) + (r.corner - 1) * .2) * k), launch: Math.min(1, (launch - spread * (1 - f)) * k), ers, regen, bold: bold * (.5 + .5 * f), late: late + 2 * (f - .5), hold: r.hold + (level ? 0 : .35) });
    if (free) { const race = quick ? 'quick' : 'stage'; Object.assign(r, { top: (free[race][level] - free.span[level] * (1 - f)) * long, launch: free.launch[level] }); }
  } else {
    const [pow, span, corner, nerve, when, gain, hold, regen, tows] = [[.945, .03, .945, .82, .6, 3, .6, 0, .15], [.985, .022, .99, .95, .15, 1, .12, .002, .45], [1, .006, 1.006, 1.1, 0, -1, 0, .014, 1]][level];
    Object.assign(r, { pow: pow + span * f + (r.pow - 1.008) * .1, corner: Math.min(1, corner + (r.corner - 1.0075) * .5), nerve: r.nerve * nerve, when: r.when + when, gain: Math.max(1, r.gain + gain), hold: r.hold + hold, regen, tows, cap: CAPS[level][0] - (CAPS[level][0] - CAPS[level][i]) * tail + (quick ? 0 : [3, 0, 1][level]) });
  }
};
export const WINDOW = 4;
export const combo = () => ({ n: 0, best: 0, last: -9, near: 0, hits: 0, rank: 0 });
export const tally = (c, t, near, hits, rank) => {
  let step = 0;
  if (hits > c.hits) c.n = 0;
  else if (near > c.near || rank && rank < c.rank && t > 8) { c.n = t - c.last < WINDOW ? c.n + 1 : 1; c.last = t; c.best = Math.max(c.best, c.n); step = c.n; }
  if (t - c.last >= WINDOW) c.n = 0;
  Object.assign(c, { near, hits, rank });
  return step;
};
export const goal = east => east ? 3 : 5;
export const earned = (rivals, place, hits, best, east, most = 3) => (rivals && place <= 3 ? 1 : 0) | (hits <= most ? 2 : 0) | (best >= goal(east) ? 4 : 0);
export const stars = mask => [1, 2, 4].map(k => mask & k ? '★' : '☆').join('');
export const terms = (east, most = 3) => ['前三名', `碰撞 ${most} 次以內`, `連續超車 x${goal(east)}`];
