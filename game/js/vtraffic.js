import { COUPE } from './grip.js';

const LOSS = {
  national: [[4000, .33, [.035, .2, .26]], [5000, .26, [.013, .072, .270]]],
  guo5: [[800, .3, [.106, .370, .702]], [800, .25, [.074, .297, .513]]],
  guo10: [[400, .12, [.294, .419, .320]], [1800, .42, [.101, .355, .356]]],
  guo6: [[400, .12, [.294, .419, .320]], [1800, .42, [.101, .355, .356]]],
  guo3: [[400, .12, [.308, .345, .341]], [2500, .25, [.048, .082, .086]]],
};
const route = globalThis.location && new URLSearchParams(location.search).get('route') || 'national';
const NEAR = route === 'national' && !COUPE ? -400 : -200, FAR = 900, BLEND = 200;
export const trafficNerve = route === 'national' && !COUPE ? [.3, .3, .45] : [1, 1, 1];
const [cycle, depth, covers] = LOSS[route]?.[COUPE ? 1 : 0] ?? [];
const DENSITIES = [0, .4, 1, 1.7];
const coverAt = d => { const i = Math.max(1, DENSITIES.findIndex(q => q >= d)), a = DENSITIES[i - 1], f = Math.min(1, (d - a) / (DENSITIES[i] - a)); return (i > 1 ? covers[i - 2] : 0) * (1 - f) + covers[i - 1] * f; };
const noise = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = t => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

export const unseenTraffic = (r, rel, density = 1) => {
  const away = Math.max(ease((NEAR + BLEND - rel) / BLEND), ease((rel - FAR) / BLEND));
  if (!cycle || !density || !away) return r.ref = Infinity;
  const cover = coverAt(density), seed = r.seed || 0;
  let slow = 0;
  for (let k = Math.floor(r.s / cycle) - 2; k <= Math.floor(r.s / cycle); k++) {
    const from = (k + noise(seed, k) * Math.max(0, 1 - cover)) * cycle, to = from + cover * cycle * (.5 + noise(seed + 1, k));
    if (r.s > from && r.s < to) slow = Math.max(slow, depth * (.7 + .6 * noise(seed + 2, k)) * ease((r.s - from) / 40) * ease((to - r.s) / 40));
  }
  if (!slow) return r.ref = Infinity;
  if (!(r.ref < Infinity)) r.ref = Math.max(30, r.v);
  return r.ref * (1 - Math.min(.6, slow) * away);
};
