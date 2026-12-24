export const LEVELS = ['輕鬆', '一般', '困難'];
export const QUICK = { wuling: { s: 48720, len: 4000, title: '昆陽直上武嶺' }, ali: { s: 22400, len: 4200, title: '隙頂雲海茶園' }, west: { s: 125200, len: 7600, title: '火炎山下坡到后里' }, east: { s: 153600, len: 5200, title: '清水斷崖' }, nine: { s: 47000, len: 4600, title: '九彎十八拐下山' }, suhua: { s: 153600, len: 5200, title: '清水斷崖' }, central: { s: 168000, len: 5000, title: '九曲洞' }, south: { s: 139700, len: 4400, title: '霧鹿峽谷・天龍吊橋' } };
export const skill = (r, level, east) => {
  if (east) {
    const [corner, launch, ers] = [[.885, .9, 0], [.97, .975, .45], [1.015, 1, .8]][level];
    Object.assign(r, { corner: corner + (r.corner - 1) * .3, launch: Math.min(1, launch + (r.launch - .965) * .3), ers, hold: r.hold + (level ? 0 : .35) });
  } else {
    const [pow, corner, nerve, when, gain, hold] = [[.93, .93, .75, .8, 3, .6], [.982, .985, .95, .2, 1, .12], [.997, 1.006, 1.1, 0, -1, 0]][level];
    Object.assign(r, { pow: pow + (r.pow - 1.008) * .3, corner: corner + (r.corner - 1.0075) * .5, nerve: r.nerve * nerve, when: r.when + when, gain: Math.max(1, r.gain + gain), hold: r.hold + hold });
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
export const earned = (rivals, place, hits, best, east) => (rivals && place <= 3 ? 1 : 0) | (hits <= 3 ? 2 : 0) | (best >= goal(east) ? 4 : 0);
export const stars = mask => [1, 2, 4].map(k => mask & k ? '★' : '☆').join('');
export const terms = east => ['前三名', '碰撞 3 次以內', `連續超車 x${goal(east)}`];
