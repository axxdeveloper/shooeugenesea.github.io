import { signalFor } from './duo-signal.js';

const CODE = /^[A-Za-z0-9]{12}$/, SPEED = [27, 25, 23, 21], GAP = [190, 215, 240, 260];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
const hash = (...v) => v.reduce((h, x) => Math.imul(h ^ (x | 0), 2654435761) >>> 0, 2166136261);
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), v => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join('');
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const RULES = {
  s: m => Number.isInteger(m.n) && num(m.at, -60, 3600) && num(m.s, 0, 1e6) && num(m.d, -60, 90) && num(m.v, -20, 150) && num(m.vd, -60, 60) && num(m.h, -7, 7) && num(m.f, 0, 7),
  hello: m => typeof m.name === 'string' && m.name.length <= 80 && (m.car === 'f1' || m.car === 'coupe') && num(m.level, 0, 2),
  load: m => Number.isInteger(m.seed) && num(m.seed, 0, 4294967295) && Number.isInteger(m.round) && num(m.round, 1, 1000),
  loaded: m => num(m.round, 1, 1000), go: m => num(m.at, 0, 1e12) && num(m.round, 1, 1000),
  fin: m => num(m.time, 0, 3600) && typeof m.out === 'boolean' && num(m.round, 1, 1000),
  again: m => num(m.round, 1, 1000), bye: () => true, ping: m => num(m.a, 0, 1e12), pong: m => num(m.a, 0, 1e12) && num(m.b, 0, 1e12),
};

export function start(api) {
  const { G, T, course, cars, rivals, table } = api, signal = signalFor(api.signal), params = new URLSearchParams(location.search);
  const el = (tag, text, parent, css) => { const e = document.createElement(tag); if (text) e.textContent = text; if (css) e.style.cssText = css; parent?.append(e); return e; };
  const button = el('button', '和朋友對戰', null); button.className = 'sign'; button.id = 'duobtn'; document.querySelector('#quick').after(button);
  const shade = el('div', '', document.body, 'position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(6,10,14,.55)'), box = el('div', '', shade, 'box-sizing:border-box;width:min(92vw,420px);max-height:92vh;overflow:auto;padding:18px;border-radius:12px;background:#0d5c3a;color:#fff;font:16px/1.6 system-ui,sans-serif;text-align:center;border:2px solid #fff'); shade.id = 'duo'; shade.hidden = true;
  let note = null;
  const panel = (title, lines, buttons = []) => {
    box.replaceChildren(); el('h2', title, box, 'margin:0 0 8px;font-size:22px'); for (const l of lines) el('p', l, box, 'margin:6px 0;word-break:break-all');
    for (const [text, f] of buttons) { const b = el('button', text, box, 'display:block;width:100%;margin:8px 0 0;padding:10px;border-radius:8px;border:0;background:#fff;color:#0d5c3a;font:700 17px system-ui,sans-serif;cursor:pointer'); b.onclick = () => f(b); }
    shade.hidden = false;
  };
  let S = null;

  const close = () => {
    const s = S; if (!s) return; S = null; clearInterval(s.send); clearInterval(s.beat); clearTimeout(s.timeout);
    try { s.ctl?.readyState === 'open' && s.ctl.send('{"t":"bye"}'); } catch {}
    s.line?.close(); setTimeout(() => s.pc?.close(), 200); shade.hidden = true; G.duo = null; api.restore();
    const r = rivals[0]; r.remote = false; r.on = false;
  };
  const back = () => { close(); api.menu(); };
  const failed = () => { close(); panel('連不上', ['兩邊的網路沒辦法直接連線。', '請換一個網路（例如改用手機行動網路）再試一次。'], [['回選單', back]]); };
  const left = () => {
    const s = S; if (!s) return;
    if (!s.racing || G.mode === 'count') { close(); api.menu(); panel('朋友離開了', ['這場對戰取消了。'], [['回選單', () => { shade.hidden = true; }]]); return; }
    s.gone = true; rivals[0].on = false; api.toast('朋友離開了', '你可以繼續跑完', 3); if (s.mine) results();
  };

  const post = m => { if (S?.ctl?.readyState === 'open') S.ctl.send(JSON.stringify(m)); };
  const clock = () => S.zero === null ? -99 : (performance.now() - S.zero) / 1000;
  const ready = () => { const s = S; panel('朋友已就緒', [`對手：${s.peer}`, s.host ? '正在準備賽道…' : '等房主開始…']); };

  const results = () => {
    const s = S; if (!s?.mine) return;
    const other = s.theirs, rows = [['你', s.mine], [s.peer, other ?? (s.gone ? { out: true, time: 0, gone: true } : null)]];
    rows.sort((a, b) => (!a[1] || a[1].out) - (!b[1] || b[1].out) || (a[1]?.time ?? 1e9) - (b[1]?.time ?? 1e9) || (a[0] === '你' ? s.host ? -1 : 1 : s.host ? 1 : -1));
    const lines = rows.map(([who, r], i) => `${r && !r.out ? `第 ${i + 1} 名　` : ''}${who}　${!r ? '還在跑，等待中…' : r.gone ? '已離開' : r.out ? '撞車退賽' : fmt(r.time)}`);
    panel(other || s.gone ? '比賽結果' : '等朋友跑完', lines, [...(other && !s.gone ? [[s.again ? '等朋友按下「再比一次」…' : '再比一次', () => { if (s.again) return; s.again = true; post({ t: 'again', round: s.round }); if (s.host && s.theirAgain) load(); else results(); }]] : []), ['離開', back]]);
    s.order = rows.map(r => r[0]);
  };

  const load = () => { const s = S, seed = crypto.getRandomValues(new Uint32Array(1))[0], m = { t: 'load', seed, round: s.round + 1 }; post(m); begin(m); };
  const begin = m => {
    const s = S; Object.assign(s, { seed: m.seed, round: m.round, zero: null, mine: null, theirs: null, again: false, theirAgain: false, loaded: false, theirLoaded: s.theirLoadedRound === m.round, buf: [], seq: 0, seen: -1, err: null, shown: null, racing: true, gone: false });
    shade.hidden = true; G.duo = duo; duo.starting = true; api.force(s.level); api.begin(); duo.starting = false;
    G.d = api.LANE * (s.host ? 1.5 : 2.5); course.sync(G); api.count(99);
    const r = rivals[0]; Object.assign(r, { remote: true, on: true, s: G.s, d: api.LANE * (s.host ? 2.5 : 1.5), v: 0, vd: 0, br: null, via: false, u: 0, ft: 0, retired: false, acc: null, wreck: null, boost: false, spin: 0, pv: 0, ax: 0, ghost: 0 }); course.sync(r);
    table.racers[1].name = s.peer; table.map.key = ''; S.start = { s: G.s };
  };
  const go = at => { const s = S; s.zero = s.host ? at : at - s.offset; };

  const car = (slot, l, k, dir, s0, n) => {
    const real = Math.random, roll = seeded(hash(S.seed, l, k, dir)); Math.random = roll; let c;
    try { for (let i = 0; i < 6; i++) { c = api.spawn(s0, dir); if (!c.heavy || l === n - 1) break; api.drop(c); } } finally { Math.random = real; }
    Object.assign(c, { slot, s0, lane: l, d: (l + .5) * api.LANE, v: SPEED[l], cruise: SPEED[l], dir }); c.d0 = c.d; return c;
  };
  const traffic = () => {
    if (!S) return;
    const t = Math.max(0, clock()), have = new Set(), from = G.s - 190, to = G.s + 1900, origin = S.start.s;
    for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.slot === undefined || c.s < from - 20 || c.s > to + 60) api.drop(c), cars.splice(i, 1); else have.add(c.slot); }
    const n = api.lanes(origin);
    for (const dir of [1, -1]) for (let l = 0; l < Math.min(n, 3); l++) {
      const gap = GAP[l] * (dir < 0 ? 2.5 : 1), v = SPEED[l] * dir, phase = hash(S.seed, l, dir) % 1000 / 1000 * gap;
      for (let k = Math.ceil((from - phase - v * t) / gap), end = Math.floor((to - phase - v * t) / gap); k <= end; k++) {
        const s0 = k * gap + phase, slot = `${dir}:${l}:${k}`;
        if (have.has(slot) || dir > 0 && s0 - origin > -60 && s0 - origin < 90 || s0 + v * t < 5 || s0 + v * t > T.length - 5) continue;
        cars.push(car(slot, l, k, dir, s0, n));
      }
    }
    for (const c of cars) if (!c.struck) c.s = c.s0 + SPEED[c.lane] * c.dir * t, c.d = c.d0, c.v = SPEED[c.lane];
  };

  const remote = dt => {
    const s = S, r = rivals[0]; if (!s.buf.length || s.gone) return;
    const at = clock(); let a = s.buf[0], b = null;
    for (const q of s.buf) if (q.at <= at) a = q; else { b = q; break; }
    while (s.buf.length > 2 && s.buf[1].at < at - .5) s.buf.shift();
    let want;
    if (b && a.at <= at) { const u = (at - a.at) / Math.max(1e-3, b.at - a.at); want = { s: a.s + (b.s - a.s) * u, d: a.d + (b.d - a.d) * u, v: a.v + (b.v - a.v) * u, vd: a.vd + (b.vd - a.vd) * u }; }
    else { const e = clamp(at - a.at, 0, .4); want = { s: a.s + a.v * e, d: a.d + a.vd * e * .5, v: a.v, vd: a.vd }; }
    if (!s.shown) s.err = { s: 0, d: 0 };
    else { s.err.s = s.shown.s + want.v * dt - want.s; s.err.d = s.shown.d - want.d; if (Math.abs(s.err.s) > 40) s.err.s = 0; const k = Math.exp(-dt * 10); s.err.s *= k; s.err.d *= k; }
    s.shown = { s: want.s + s.err.s, d: want.d + s.err.d };
    r.s = clamp(s.shown.s, 0, T.length - 10); r.d = s.shown.d; r.v = want.v; r.vd = want.vd; course.sync(r);
  };
  const push = dt => {
    const r = rivals[0]; if (!r.on || G.mode !== 'race' || S.gone || S.theirs) return;
    const ds = r.c - G.c, dd = r.d - G.d, L = G.Lp ?? 5, W = (G.Wp ?? 1.9) + .05;
    if (Math.abs(ds) >= L || Math.abs(dd) >= W) return;
    const side = dd > 0 ? -1 : dd < 0 ? 1 : S.host ? -1 : 1, [lo, hi] = course.bounds(G);
    G.d = clamp(G.d + side * Math.min(3 * dt, (W - Math.abs(dd)) / 2), lo, hi);
  };
  const out = () => { const s = S; if (s.mine && !s.mine.soon) return; s.mine = { time: 0, out: true }; post({ t: 'fin', time: 0, out: true, round: s.round }); G.retired = true; results(); };

  const duo = {
    starting: false,
    traffic,
    gap() { const r = rivals[0]; if (!S?.racing || S.gone || !r.on || G.mode !== 'race') return ''; const d = Math.round(G.c - r.c); return Math.abs(d) < 3 ? '並排' : `${d > 0 ? '領先' : '落後'} ${Math.abs(d) >= 1000 ? (Math.abs(d) / 1000).toFixed(1) + ' km' : Math.abs(d) + ' m'}`; },
    rank() { const r = rivals[0]; return !S?.racing || S.gone || !r.on || G.mode !== 'race' ? '' : G.c >= r.c ? '1/2' : '2/2'; },
    update(dt) {
      const s = S; if (!s) return;
      if (G.mode === 'count') api.count(s.zero === null ? 99 : (s.zero - performance.now()) / 1000);
      if (!s.loaded && !api.warming()) { s.loaded = true; post({ t: 'loaded', round: s.round }); if (s.host && s.theirLoaded) starter(); }
      remote(dt); push(dt);
      if (G.mode === 'crash' && !s.mine) setTimeout(() => S === s && out(), 1500), s.mine = { time: 0, out: true, soon: true };
      if (s.mine) document.querySelector('#mid').hidden = true;
    },
    finished() { const s = S; if (s.mine) return; s.mine = { time: +clock().toFixed(3), out: false }; G.ft = s.mine.time; post({ t: 'fin', time: s.mine.time, out: false, round: s.round }); results(); },
    begun() { if (!duo.starting) close(); },
    left: () => close(),
    state: () => S && { host: S.host, round: S.round, clock: clock(), mine: S.mine, theirs: S.theirs, order: S.order, offset: S.offset, gone: S.gone, peer: S.peer },
  };
  const starter = () => { const at = performance.now() + 4600; post({ t: 'go', at, round: S.round }); go(at); };

  const receive = (kind, raw) => {
    const s = S; if (!s) return;
    if (typeof raw !== 'string' || raw.length > 300) return;
    const sec = performance.now() / 1000 | 0; if (s.sec !== sec) s.sec = sec, s.rate = { ctl: 0, state: 0 };
    if (++s.rate[kind] > (kind === 'state' ? 90 : 30)) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || !Object.hasOwn(RULES, m.t) || (kind === 'state') !== (m.t === 's') || !RULES[m.t](m)) return;
    s.heard = performance.now();
    if (m.t === 's') { if (m.n <= s.seen - 40 || !s.buf) return; s.seen = Math.max(s.seen, m.n); const i = s.buf.findIndex(q => q.at >= m.at); if (i >= 0 && s.buf[i].at === m.at) return; s.buf.splice(i < 0 ? s.buf.length : i, 0, { at: m.at, s: m.s, d: m.d, v: m.v, vd: m.vd, h: m.h, f: m.f }); return; }
    if (m.t === 'ping') return post({ t: 'pong', a: m.a, b: performance.now() });
    if (m.t === 'pong') { const now = performance.now(), rtt = now - m.a; if (rtt >= 0 && rtt <= s.rtt * 1.15) s.rtt = Math.min(s.rtt, rtt), s.offset = m.b - (m.a + now) / 2; return; }
    if (m.t === 'bye') return left();
    if (m.t === 'hello' && !s.peer) {
      s.peer = api.clean(m.name).trim() || '朋友'; clearTimeout(s.timeout);
      if (!s.host) s.level = Math.round(m.level);
      ready(); if (s.host) setTimeout(() => S === s && load(), 1500);
    }
    else if (m.t === 'load' && !s.host && m.round === s.round + 1) begin(m);
    else if (m.t === 'loaded' && s.host) { if (m.round === s.round) { s.theirLoaded = true; if (s.loaded) starter(); } else s.theirLoadedRound = m.round; }
    else if (m.t === 'go' && !s.host && m.round === s.round) go(m.at);
    else if (m.t === 'fin' && m.round === s.round && !s.theirs) { s.theirs = { time: m.time, out: m.out }; const r = rivals[0]; if (m.out) r.retired = true; else r.ft = m.time; if (s.mine && !s.mine.soon) results(); }
    else if (m.t === 'again' && m.round === s.round) { s.theirAgain = true; if (s.host && s.again) load(); }
  };

  const open = async (room, host) => {
    close();
    const s = S = { host, room, level: api.level(), round: 0, peer: '', offset: 0, rtt: 1e9, zero: null, buf: [], seen: -1, heard: performance.now() };
    const pc = s.pc = new RTCPeerConnection({ iceServers: window.DUO_ICE ?? [] }), line = s.line = signal.open(room, host);
    s.ctl = pc.createDataChannel('ctl', { negotiated: true, id: 0 }); s.state = pc.createDataChannel('state', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    s.ctl.onmessage = e => S === s && receive('ctl', e.data); s.state.onmessage = e => S === s && receive('state', e.data);
    s.ctl.onopen = () => {
      post({ t: 'hello', name: api.name(), car: api.car, level: s.level }); line.close();
      if (!host) for (let i = 0; i < 5; i++) setTimeout(() => S === s && post({ t: 'ping', a: performance.now() }), i * 120);
    };
    s.ctl.onclose = () => S === s && left();
    pc.onconnectionstatechange = () => { if (S === s && pc.connectionState === 'failed') s.peer ? left() : failed(); };
    const gathered = () => new Promise(done => { if (pc.iceGatheringState === 'complete') return done(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && done()); setTimeout(done, 3000); });
    const arm = ms => { clearTimeout(s.timeout); s.timeout = setTimeout(() => S === s && !s.peer && failed(), ms); };
    let answer = null;
    line.error(e => { if (S !== s || s.peer) return; if (e?.message !== '409') return failed(); close(); panel('房間已滿', ['這個房間已經有兩個人了。', '請朋友重新開一個房間。'], [['回選單', back]]); });
    line.receive(async m => {
      if (S !== s || !m || typeof m !== 'object') return;
      const sdp = typeof m.sdp === 'string' && m.sdp.length < 8000 ? m.sdp : null;
      try {
        if (host && m.t === 'offer' && sdp) { if (!answer) arm(25000); answer ??= (async () => { await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(); })(); await answer; if (S === s && !s.peer) line.send({ t: 'answer', sdp: pc.localDescription.sdp }); }
        else if (!host && m.t === 'answer' && sdp && !pc.remoteDescription) { arm(25000); await pc.setRemoteDescription({ type: 'answer', sdp }); }
      } catch { failed(); }
    });
    let n = 0;
    s.send = setInterval(() => {
      if (S !== s || !s.racing || s.state.readyState !== 'open' || s.zero === null) return;
      const still = G.mode === 'pause' || G.mode === 'crash' || document.hidden;
      s.state.send(JSON.stringify({ t: 's', n: ++n, at: +clock().toFixed(3), s: +clamp(G.s, 0, 1e6).toFixed(2), d: +clamp(G.d, -60, 90).toFixed(2), v: still ? 0 : +clamp(G.v, -20, 150).toFixed(2), vd: still ? 0 : +clamp(G.vd || 0, -60, 60).toFixed(2), h: +clamp(G.real?.psi || 0, -7, 7).toFixed(3), f: G.mode === 'pause' ? 1 : G.mode === 'crash' ? 2 : 0 }));
    }, 50);
    s.beat = setInterval(() => { if (S !== s || !s.peer) return; post({ t: 'ping', a: performance.now() }); if (performance.now() - s.heard > 10000) left(); }, 1000);
    if (!host) {
      arm(90000); const from = performance.now(), ask = () => { if (S !== s || s.peer || pc.remoteDescription) return; line.send({ t: 'offer', sdp: pc.localDescription.sdp }); if (performance.now() - from > 8000) panel('等朋友回到遊戲', ['朋友可能還停在聊天畫面。', '請朋友切回遊戲畫面，就會自動連上。'], [['取消', back]]); setTimeout(ask, 3000); };
      try { await pc.setLocalDescription(await pc.createOffer()); await gathered(); } catch { return failed(); } if (S !== s) return;
      ask();
    }
  };

  const link = room => `${location.origin}${location.pathname}?room=${room}&car=${api.car}`;
  button.onclick = () => panel('和朋友對戰', ['國道一號快速賽，兩人用同一種車、同一個難度。'], [['開房間', () => {
    const room = code(), url = link(room); open(room, true);
    panel('等朋友加入', ['把這個連結傳給朋友，傳完請回到這個畫面：', url, '連線時兩台裝置直接互連，對方和連線服務看得到你的網路位址（IP）。'], [['複製連結', async b => { try { await navigator.clipboard.writeText(url); b.textContent = '已複製'; } catch { b.textContent = '請長按上面的連結複製'; } }], ...(navigator.share ? [['分享', () => navigator.share({ title: '和我比一場', url }).catch(() => {})]] : []), ['取消', back]]);
  }], ['返回', () => { shade.hidden = true; }]]);
  addEventListener('pagehide', () => close());

  const asked = params.get('room'), kind = params.get('car');
  if (asked && CODE.test(asked)) {
    const clear = () => history.replaceState(null, '', location.pathname);
    panel('朋友邀請你比賽', ['國道一號快速賽', '連線時兩台裝置直接互連，對方和連線服務看得到你的網路位址（IP）。'], [['加入', () => {
      if ((kind === 'f1' || kind === 'coupe') && kind !== api.car) { api.setCar(kind); sessionStorage.setItem('duo.join', asked); location.reload(); return; }
      clear(); open(asked, false); panel('連線中', ['正在連到朋友那邊…'], [['取消', back]]);
    }], ['不要', () => { clear(); shade.hidden = true; }]]);
    if (sessionStorage.getItem('duo.join') === asked) sessionStorage.removeItem('duo.join'), box.querySelector('button').click();
  }
  return duo;
}
