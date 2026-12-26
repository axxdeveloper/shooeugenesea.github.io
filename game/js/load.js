(() => {
  const $ = id => document.getElementById(id), box = $('boot'), fill = $('bootfill'), pct = $('bootpct'), word = $('bootword');
  let at = 0, last = performance.now(), live = 'first', dead = false, again = () => location.reload();
  const set = (p, text) => { if (p > at) { at = p; last = performance.now(); } fill.style.transform = `scaleX(${at / 100})`; pct.textContent = `${Math.floor(at)}%`; if (text && !box.classList.contains('bad')) word.textContent = text; };
  // A stall clears when progress comes back; a file or script that failed stays on screen.
  const fail = hard => { if (!live) return; dead ||= hard === true; box.classList.add('bad'); word.textContent = '載入失敗，重新整理再試一次'; };
  const close = () => { live = null; dead = false; box.hidden = true; box.classList.remove('bad'); };
  const open = (kind, name) => { dead = false; live = kind; at = 0; last = performance.now(); box.hidden = false; box.classList.remove('bad'); if (name) $('bootname').textContent = name; set(0); };
  $('bootretry').onclick = () => again();
  setInterval(() => { if (live && performance.now() - last > 15000) fail(); else if (live && !dead && box.classList.contains('bad') && performance.now() - last < 1000) box.classList.remove('bad'); }, 500);

  // First load. Weights are uncompressed KB; a file that is not listed still loads, it only does not move the bar.
  const route = new URLSearchParams(location.search).get('route'), east = ['east', 'nine', 'suhua', 'central', 'south', 'ali', 'wuling', 'guo5', 'guo3', 'guo3n', 'guo3c', 'guo6', 'guo10', 'yangjin', 'neicoast', 'nanhui', 'penghu', 'mazu', 'lanyu', 'kinmen', 'kenting', 'sunmoon'].includes(route), own = ['central', 'south', 'ali', 'wuling', 'guo5', 'guo3', 'guo3n', 'guo3c', 'guo6', 'guo10', 'yangjin', 'neicoast', 'nanhui', 'penghu', 'mazu', 'lanyu', 'kinmen', 'kenting', 'sunmoon'].includes(route) ? route : 'east';
  const code = { coupe: 34, cardata: 1, chassis: 9, 'chassis-sim': 9, main: 78, trains: 24, railview: 5, raildata: 89, crowd: 15, feel: 2, handling: 5, mirror: 3, crash: 9, accident: 5, rivalacc: 4, vtraffic: 1, warn: 2, cliff: 6, game: 2, landmarks: 24, place: 1, tilt: 2, pad: 9, feedback: 7, wildlife: 19, ui: 14, routes: 7, report: 5, engine: 13, names: 1, stats: 1, sfx: 6, track: 13, corner: 1, grip: 1, body: 3, real: 9, closures: 8, weather: 14, cars: 6, vehicles: 30, world: 65, hud: 6, rest: 7, f1: 45, perf: 2, ramps: 27, wuyang: 4, entry: 36, relief: 17, facades: 6, verge: 11, routemap: 15, stations: 109, livery: 23 };
  if (east) Object.assign(code, { 'east/index': 1, 'east/etrack': 18, 'east/eworld': 18, 'east/edrive': 14, 'east/sights': 4, 'east/cfg': 1, 'east/eterrain': 27, 'east/layers': 1, 'east/barrier': 11, 'east/furniture': 4, 'east/shore': 17, 'east/erelief': 3, 'east/coast': 13, 'east/tunnel': 16, 'east/verge-e': 69, 'east/towns': 51, 'east/marks-e': 49, 'east/suhua': 1, 'east/sea': 7, 'east/real': 2, 'east/hamlet': 8, 'central/config': 7, 'central/gorge': 30, 'central/scenery': 44, 'central/flora': 10, 'south/config': 8, 'south/scenery': 47, 'ali/config': 6, 'ali/scenery': 25, 'wuling/config': 7, 'wuling/scenery': 28, 'guo5/config': 6, 'guo5/scenery': 30, 'guo3/config': 6, 'guo3/scenery': 21, 'freeway/scenery': 36, 'guo6/config': 4, 'guo6/scenery': 13, 'guo10/config': 2, 'guo10/scenery': 5, 'guo10/badland': 3, 'guo10/city': 4, 'guo10/fields': 3, 'guo10/plants': 3, 'guo3c/config': 4, 'guo3c/scenery': 12, 'guo3n/config': 5, 'guo3n/scenery': 17, 'yangjin/config': 6, 'neicoast/config': 1, 'neicoast/coast': 1, 'neicoast/scenery': 1, 'neicoast/data': 1, 'lanyu/config': 2, 'lanyu/coast': 4, 'lanyu/scenery': 5, 'lanyu/rocks': 2, 'lanyu/ground': 1, 'lanyu/data': 1, 'lanyu/houses': 1,
    'sunmoon/config': 2, 'sunmoon/scenery': 14, 'sunmoon/data': 3, 'sunmoon/houses': 3, 'kenting/config': 2, 'kenting/coast': 4, 'kenting/scenery': 10, 'kenting/rocks': 3, 'kenting/ground': 1, 'kenting/data': 2, 'kenting/houses': 4, 'mazu/config': 2, 'mazu/coast': 4, 'mazu/scenery': 6, 'mazu/data': 5, 'mazu/houses': 8, 'kinmen/config': 2, 'kinmen/coast': 4, 'kinmen/scenery': 8, 'kinmen/rocks': 2, 'kinmen/ground': 1, 'kinmen/data': 1, 'kinmen/houses': 2, 'kinmen/lakes': 4, 'kinmen/trees': 3,
    'penghu/config': 2, 'penghu/coast': 4, 'penghu/scenery': 4, 'penghu/data': 5, 'nanhui/config': 2, 'nanhui/coast': 4, 'nanhui/scenery': 4, 'nanhui/data': 3, 'yangjin/scenery': 42 });
  const cdn = 'https://cdn.jsdelivr.net/npm/three@0.180.0/', sizes = { ali: [163, 27, 64], central: [344, 67, 144], south: [344, 59, 129], east: [781, 206, 242], wuling: [186, 28, 52], guo5: [371, 38, 22], guo3: [156, 64, 28], guo6: [122, 27, 15], guo10: [97, 29, 16], guo3c: [134, 48, 21], guo3n: [261, 81, 43], yangjin: [80, 16, 27], neicoast: [84, 33, 41], mazu: [19, 19, 20], lanyu: [26, 12, 13], penghu: [19, 19, 20], nanhui: [156, 52, 26],
    kinmen: [19, 19, 36] ,
    kenting: [28, 64, 22], sunmoon: [30, 70, 24] }[own];
  const data = east ? { [`${own}/relief_${own}.bin`]: sizes[0], [`${own}/${own}.json`]: sizes[1], [`${own}/${own}.bin`]: sizes[2] } : { 'relief.bin': 540, 'route.json': 343, 'rest.json': 46, 'ramps.json': 418 };
  const art = { 'textures/asphalt.webp': 409, 'textures/concrete.webp': 323, ...(east ? {} : { 'textures/ground.webp': 496 }) };
  const files = [], by = new Map(), add = (url, kb, group) => { const f = { url: new URL(url, location.href).href, kb, group, got: 0 }; files.push(f); by.set(f.url, f); return f; };
  const total = () => files.reduce((v, f) => v + f.kb, 0);
  const tick = () => {
    if (live !== 'first') return;
    const left = g => files.some(f => f.group === g && f.got < 1);
    set(files.reduce((v, f) => v + f.kb * f.got, 0) / total() * 90, left('route') ? '載入路線' : left('art') ? '載入風景' : '準備賽道');
  };
  const got = (f, v) => { if (f && v > f.got) { f.got = Math.min(1, v); last = performance.now(); tick(); } };
  for (const [url, kb] of [[cdn + 'build/three.module.min.js', 330], [cdn + 'build/three.core.min.js', 372], [cdn + 'examples/jsm/utils/BufferGeometryUtils.js', 34], ...Object.entries(code).map(([n, kb]) => [`js/${n}.js`, kb])]) {
    add(url, kb, 'route'); const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = url; document.head.append(l);
  }
  const real = window.fetch.bind(window), early = new Map();
  for (const [url, kb] of Object.entries(data)) {
    const f = add(url, kb, 'route'), p = real(url).then(async r => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      if (!r.body) return r;
      const parts = [], read = r.body.getReader(); let n = 0;
      for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); n += value.length; got(f, Math.min(.99, n / 1024 / kb)); }
      got(f, 1); return new Response(new Blob(parts), { status: r.status, headers: r.headers });
    });
    p.catch(() => fail(true)); early.set(url, p);
  }
  window.fetch = (url, opt) => { const p = !opt && early.get(url); if (!p) return real(url, opt); early.delete(url); return p; };
  for (const [url, kb] of Object.entries(art)) { const f = add(url, kb, 'art'), im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => got(f, 1); im.onerror = () => fail(true); im.src = url; }
  const seen = list => { for (const e of list) { const f = by.get(e.name); if (f && /\.js$/.test(f.url)) got(f, 1); } };
  try { new PerformanceObserver(l => seen(l.getEntries())).observe({ type: 'resource', buffered: true }); } catch {}
  // Capture also sees element errors: a module that cannot load counts, a web font that cannot load does not.
  addEventListener('error', e => { if (live === 'first' && (e.target === window || e.target.tagName === 'SCRIPT')) fail(true); }, true); addEventListener('unhandledrejection', () => live === 'first' && fail(true));
  const ready = () => {
    if (live !== 'first') return;
    if (!window.__game?.ready || files.some(f => f.group === 'art' && f.got < 1)) return void setTimeout(ready, 60);
    set(95, '準備賽道'); requestAnimationFrame(() => requestAnimationFrame(() => { set(100); setTimeout(() => live === 'first' && close(), 120); }));
  };
  tick(); ready();

  addEventListener('click', e => {
    const a = e.target.closest?.('#routes a'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
    open('route', a.querySelector('b').textContent); word.textContent = '載入路線'; again = () => location.assign(a.href);
  });
  addEventListener('pageshow', e => { if (e.persisted) close(); });

  window.__boot = {
    stage(G) {
      open('stage'); again = () => location.reload(); word.textContent = '準備賽道';
      const watch = () => { if (live !== 'stage') return; if (G.warm && G.mode !== 'menu') return void requestAnimationFrame(watch); set(100); close(); };
      requestAnimationFrame(watch);
    },
    at(p, text) { if (live === 'stage') set(p, text); },
    creep(to) { if (live === 'stage') set(at + (to - at) * .08); },
  };
})();
