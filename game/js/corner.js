const A = .0044, B = 16, USE = .7;
const need = (v, to, g = 1) => Math.log((B + A * v * v) / (B + A * to * to)) / (2 * A * USE * g);
const allowed = (x, to, g = 1) => x <= 0 ? to : Math.sqrt(((B + A * to * to) * Math.exp(2 * A * USE * g * x) - B) / A);
export const corner = (G, T, course, grip = 1) => {
  const v = G.v, out = { lim: Infinity, turn: null, state: 0 };
  let b = G.br, lead = 0, from = 0, to = 0, step = 0, turn, curl, hair = Infinity;
  if (!b) { const a = course.next(G.s); if (a && a.s0 - G.s < 600) b = a, lead = a.s0 - G.s; }
  if (b) { step = b.step; from = lead ? 0 : G.u; to = b.kind === 'off' ? Math.min(b.fin, b.L) : b.L; turn = b.turn; curl = b.k; }
  else if (T.vt) { step = T.step; from = G.s; to = Math.min(T.length - step, G.s + 600); turn = T.vt; curl = T.k; hair = 36; }
  else return out;
  let slack = Infinity, seen = null;
  for (let i = Math.floor(from / step); i * step <= to; i++) {
    const wet = Math.sqrt(grip), vs = turn[i] * .97 * wet, x = lead + i * step - from;
    if (seen && !seen.done) { if (turn[i] * .97 * wet < seen.v) seen.v = vs, seen.k = curl?.[i] ?? seen.k; else if (turn[i] * .97 * wet > seen.v * 1.2) seen.done = true; }
    if (turn[i] > hair || turn[i] >= 55) continue;
    seen ??= { v: vs, x: Math.max(0, x), k: curl?.[i] ?? T.curve(i * step), done: false };
    out.lim = Math.min(out.lim, allowed(x - v * .05, vs, grip));
    if (vs < v - 1) slack = Math.min(slack, x - need(v, vs, grip));
  }
  out.turn = seen; out.state = slack < v * .4 ? 2 : slack < v * 1.5 ? 1 : 0;
  return out;
};
