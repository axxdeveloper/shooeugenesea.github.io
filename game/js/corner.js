import { GRIP, grade, COUPE } from './grip.js';
const A = COUPE ? .0005 : .0044, B = COUPE ? COUPE.brake * .93 : 16, USE = .6, REACT = .7;
const use = () => COUPE && !GRIP.sim ? .45 : USE, react = () => COUPE && !GRIP.sim ? 1 : REACT;
const need = (v, to, g = 1) => Math.log((B + A * v * v) / (B + A * to * to)) / (2 * A * use() * g);
const allowed = (x, to, g = 1) => x <= 0 ? to : Math.sqrt(((B + A * to * to) * Math.exp(2 * A * use() * g * x) - B) / A);
export const corner = (G, T, course, gripAt = () => 1) => {
  const v = G.v, out = { lim: Infinity, turn: null, state: 0 };
  let b = G.br, lead = 0, from = 0, to = 0, step = 0, turn, curl, hair = Infinity;
  if (!b) { const a = course.next(G.s); if (a && a.s0 - G.s < 600) b = a, lead = a.s0 - G.s; }
  if (b) { step = b.step; from = lead ? 0 : G.u; to = b.kind === 'off' ? Math.min(b.fin, b.L) : b.L; turn = b.turn; curl = b.k; }
  else if (T.vt) { step = T.step; from = G.s; to = Math.min(T.length - step, G.s + 700); turn = T.vsign; curl = T.k; hair = 36; }
  else return out;
  let slack = Infinity, seen = null; const long = 1 + 4 * Math.max(0, -(G.grade ?? grade(course, G)));
  for (let i = Math.floor(from / step); i * step <= to; i++) {
    const grip = gripAt(b ? b.s0 + i * step : i * step), vs = turn[i] * (b ? .95 : .93) * (b && G.sim ? GRIP.ROAD_SIM : 1) * Math.sqrt(grip), x = lead + i * step - from;
    if (seen && !seen.done) { if (vs < seen.v) seen.v = vs, seen.k = curl?.[i] ?? seen.k; else if (vs > seen.v * 1.2) seen.done = true; }
    if (vs >= v - 1 && (turn[i] > hair || turn[i] >= 55)) continue;
    seen ??= { v: vs, x: Math.max(0, x), k: curl?.[i] ?? T.curve(i * step), done: false };
    out.lim = Math.min(out.lim, allowed((x - v * react()) / long, vs, grip));
    if (vs < v - 1) slack = Math.min(slack, x - need(v, vs, grip) * long - v * react());
  }
  out.turn = seen; out.state = slack < v * .2 ? 2 : slack < v * 1.5 ? 1 : 0;
  return out;
};
