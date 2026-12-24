import { STAGES } from './track.js';
import { NOSE } from './wuyang.js';

export const BUILD = '1224-fb1';
const NEAR = 700, EVERY = 5, KEEP = 12, HARD = 25;
const KIND = { wall: '撞護欄', head: '對撞', rear: '追撞', side: '擦撞', crash: '撞毀', stuck: '卡住' };

export function recorder({ G, T, course, crash, sights, national, params }) {
  const now = {}, trail = [], impacts = [];
  let race = null, next = 0, slow = 0, seen = 0, hit = null, error = '', dead = false;
  const note = m => { error = String(m ?? '').replace(/\b(https?|file|blob):\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120); };
  addEventListener('error', e => note(e.message));
  addEventListener('unhandledrejection', e => note(e.reason?.message ?? e.reason));

  const spot = () => ({ s: Math.round(G.s), d: +G.d.toFixed(1), u: G.br ? Math.round(G.u) : null, ramp: G.br ? G.br.kind || 'rest' : '', name: G.br?.name ?? '', via: !!G.via });
  const high = (s, via) => national && (via && s > NOSE + 300 || T.at(T.up, s) > 5);
  const km = s => {
    if (!national) return T.label?.(s) ?? `${(s / 1000).toFixed(1)} 公里處`;
    const marks = T.ic.map(q => [q[0], parseInt(String(q[2]).replace(/^高架/, ''), 10)]).filter(q => q[1] >= 0), a = marks.findLast(q => q[0] <= s) ?? marks[0], b = marks.find(q => q[0] > s);
    return `K${Math.round(b && a[0] <= s ? a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]) : a[1] + (s - a[0]) / 1000)}`;
  };
  const tunnels = () => [...T.tunnels ?? [], ...T.gorgeTunnels ?? []].filter(q => q.name?.includes('隧道'));
  const points = () => [...T.ic.map(q => [q[0], q[1]]), ...sights.map(q => [q.s, q.name]), ...tunnels().map(q => [(q.s0 + q.s1) / 2, q.name])].filter(q => q[1]).sort((a, b) => a[0] - b[0]);
  const end = stage => race.wy && stage === 0 ? '湖口' : STAGES[stage]?.[3] ?? '';
  const nameAt = (q, stage) => {
    if (q.ramp === 'rest') return `${q.name}休息站`;
    if (q.ramp) return q.ramp === 'on' ? `${STAGES[stage]?.[2] ?? ''}上匝道` : `${end(stage)}下匝道`;
    const up = high(q.s, q.via) ? '五楊高架・' : '', inside = tunnels().find(t => q.s >= t.s0 && q.s <= t.s1);
    if (inside) return `${inside.name}裡`;
    const near = points().reduce((best, p) => Math.abs(p[0] - q.s) < Math.abs((best?.[0] ?? 1e9) - q.s) ? p : best, null);
    return up + (near && Math.abs(near[0] - q.s) < NEAR ? `${near[1]}附近` : `${km(q.s)}附近`);
  };
  const passed = (s, from, here) => {
    const out = [];
    for (const [at, name] of points().filter(p => p[0] > from && p[0] < s - 50).reverse()) { if (!here.includes(name) && !out.some(q => q[1] === name)) out.push([Math.round(at), name]); if (out.length === 4) break; }
    return out;
  };

  return {
    reset() { race = null; next = 0; slow = 0; hit = null; dead = false; trail.length = 0; impacts.length = 0; seen = crash.impacts.length; },
    step(dt) {
      if (crash.impacts.length < seen) seen = 0;
      if (G.mode === 'crash' && !dead && race) { dead = true; hit = { kind: 'crash', ...spot() }; impacts.push({ kind: 'crash', s: hit.s }); }
      if (G.mode !== 'race') return;
      race ??= { from: G.br ? 0 : Math.round(G.s) };
      race.stage = G.stage; race.full = !!G.full; race.quick = !!G.quick; race.tour = G.tour ?? 0; race.card = !!G.card; race.wy = !!G.wy;
      now.s = G.s; now.d = G.d; now.u = G.u; now.br = G.br; now.via = !!G.via; now.v = G.v; now.t = G.t;
      while (seen < crash.impacts.length) { const q = crash.impacts[seen++]; impacts.push({ kind: q.kind, s: Math.round(G.s) }); if (q.dv >= HARD) hit = { kind: q.kind, ...spot() }; }
      if (impacts.length > 4) impacts.splice(0, impacts.length - 4);
      if (G.t > 8 && G.v < 3) { slow += dt; if (slow > 3 && slow - dt <= 3) hit = { kind: 'stuck', ...spot() }; } else slow = 0;
      if (G.t >= next) { next = G.t + EVERY; trail.push([Math.round(G.s), +G.d.toFixed(1), Math.round(G.v * 3.6)]); if (trail.length > KEEP) trail.shift(); }
    },
    info(fps) {
      const p = params(), device = p.phone ? '手機' : '電腦';
      const screen = `畫面=${innerWidth}x${innerHeight}@${+devicePixelRatio.toFixed(2)} ${fps} 版本=${BUILD}`, tail = error ? [`錯誤：${error}`] : [];
      if (!race || now.s === undefined) return { line: `${p.title}・${device}`, data: [`${p.title}｜${p.menu ? '選單（本次還沒比賽）' : '起跑前'}｜${device}`, `route=${p.route}`, screen, ...tail].join('\n') };
      const q = { s: Math.round(now.s), d: +now.d.toFixed(1), u: now.br ? Math.round(now.u) : null, ramp: now.br ? now.br.kind || 'rest' : '', name: now.br?.name ?? '', via: now.via };
      const here = nameAt(q, race.stage), before = passed(q.s, race.from, here), stage = STAGES[race.stage], label = race.quick ? '快速賽' : race.full ? '全程' : `${stage[2]} → ${end(race.stage)}`;
      const where = o => `s=${o.s} d=${o.d}${o.ramp ? ` 匝道=${o.ramp} u=${o.u}${o.ramp === 'rest' ? ` 名=${o.name}` : ''}` : ''}${o.via ? ' 高架' : ''}`;
      const data = [
        `${p.title}｜${label}｜${device}｜${p.menu ? '上一場比賽（已回選單）' : p.state}`,
        `地點：${here}（s ${q.s}）`,
        ...before.length ? [`經過：${before.map(([s, n]) => `${n}（s ${s}）`).join('、')}`] : [],
        ...hit ? [`${KIND[hit.kind] ?? '撞擊'}處：${nameAt(hit, race.stage)}（s ${hit.s}）`] : [],
        `位置：${where(q)} v=${Math.round(now.v * 3.6)} t=${Math.round(now.t)}`,
        `route=${p.route} st=${race.stage} full=${+race.full} quick=${+race.quick} tour=${Math.round(race.tour)} card=${+race.card} wy=${+race.wy} cam=${p.cam} lv=${p.level} hm=${p.handling}`,
        `設定：${p.view}・${p.levelName}・${p.handlingName}`,
        screen,
        `軌跡：${trail.map(t => t.join(',')).join(';')}`,
        ...impacts.length ? [`撞擊：${impacts.map(i => `${i.kind}@${i.s}`).join(' ')}`] : [],
        ...tail,
      ].join('\n');
      return { line: `${p.title}・${here}・最近一分鐘的行車位置・${device}`, data: data.slice(0, 900) };
    },
  };
}
