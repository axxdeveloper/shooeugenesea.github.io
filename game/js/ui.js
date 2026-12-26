import { ROUTES } from './routes.js';
import { CAR } from './cardata.js';

const $ = s => document.querySelector(s), ROUTE = new URLSearchParams(location.search).get('route') ?? '';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('n2.' + k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem('n2.' + k, JSON.stringify(v)); } catch {} };
const node = (tag, props = {}, kids = []) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const svg = (body, box = '0 0 24 24', cls = '') => `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${body}</svg>`;
const ICON = {
  gear: svg('<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>', '0 0 24 24', 'ic'),
  pin: svg('<path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>', '0 0 24 24', 'ic'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>', '0 0 24 24', 'ic'),
  go: svg('<path d="M8 5l11 7-11 7z"/>', '0 0 24 24', 'fill'),
};
const shield = (kind, num) => kind === 'county' ? svg(`<rect x="3" y="6" width="34" height="28" rx="5" fill="#f6f6f0" stroke="#16181a" stroke-width="2.5"/><text x="20" y="25" style="fill:#16181a;font-size:13px">${num}</text>`, '0 0 40 40', 'shield county') : kind === 'nat'
  ? svg(`<path class="sh" d="M20 3c5 0 7 3 8 6 4 0 9 3 9 8 0 3-2 5-3 6 2 3 2 9-2 12-3 2-7 1-8 0-1 2-2 3-4 3s-3-1-4-3c-1 1-5 2-8 0-4-3-4-9-2-12-1-1-3-3-3-6 0-5 5-8 9-8 1-3 3-6 8-6z"/><text x="20" y="28">${num}</text>`, '0 0 40 40', 'shield nat')
  : svg(`<path class="sh" d="M5 5q7 3 15-2 8 5 15 2 3 8 1 17-3 11-16 16C7 33 4 23 4 22 2 13 5 5 5 5z"/><text x="20" y="27" ${num.length > 2 ? 'class="small"' : ''}>${num}</text>`, '0 0 40 40', 'shield prov');
const ROADS = { lanyu: ['county', '80'], mazu: ['nat', '1'], penghu: ['county', '203'], '': ['nat', '1'], east: ['prov', '9'], nine: ['prov', '9'], suhua: ['prov', '9'], central: ['prov', '8'], south: ['prov', '20'], ali: ['prov', '18'], wuling: ['prov', '14甲'], guo5: ['nat', '5'], guo3: ['nat', '3'], guo3n: ['nat', '3'], guo3c: ['nat', '3'], guo6: ['nat', '6'], guo10: ['nat', '10'], yangjin: ['prov', '2甲'], neicoast: ['prov', '2'], nanhui: ['prov', '9'] };
ROADS.kinmen = ['county', '環'];
ROADS.kenting = ['prov', '26']; ROADS.sunmoon = ['prov', '21'];

const fmt = t => { t = Math.round(t * 100) / 100; const h = t / 3600 | 0, m = (t / 60 | 0) % 60, s = (t % 60).toFixed(2).padStart(5, '0'); return h ? `${h}:${String(m).padStart(2, 0)}:${s}` : `${m}:${s}`; };
function record(id) {
  const key = ROUTES[id].key.replace(/\./g, '\\.'), mine = new RegExp(`^n2\\.(stars\\.)?${CAR.prefix.replace('.', '\\.')}${key}(race|best)\\.(ic|g)\\.(.+)$`);
  let stars = 0, full = null;
  for (let i = 0; i < localStorage.length; i++) {
    const m = mine.exec(localStorage.key(i)); if (!m) continue;
    const v = read(localStorage.key(i).slice(3), 0);
    if (m[1]) stars += [v & 1, v & 2, v & 4].filter(Boolean).length; else if (/^full.*\.p2$/.test(m[4])) full = full == null ? v : Math.min(full, v);
  }
  return full != null ? `全程 ${fmt(full)}` : stars ? `已拿 ${stars} 顆星` : '還沒跑過';
}

function routeCards() {
  const nav = $('#routes');
  for (const a of nav.children) {
    const id = a.dataset.r, r = ROUTES[id], pts = r.line, profile = r.ele.map((v, i) => `${(i * 100 / 90).toFixed(1)},${22 - v}`).join(' ');
    a.className = a.classList.contains('on') ? 'on' : '';
    a.insertAdjacentHTML('afterbegin', shield(...ROADS[id]) + svg(`<polyline points="${pts}"/><circle class="from" cx="${pts.split(' ')[0].split(',')[0]}" cy="${pts.split(' ')[0].split(',')[1]}" r="4"/><circle class="to" cx="${pts.split(' ').at(-1).split(',')[0]}" cy="${pts.split(' ').at(-1).split(',')[1]}" r="4"/>`, `-6 -6 ${r.w + 12} ${r.h + 12}`, 'map'));
    a.insertAdjacentHTML('beforeend', svg(`<polygon points="0,24 ${profile} 100,24"/>`, '0 0 100 24', 'ele').replace('<svg', '<svg preserveAspectRatio="none"'));
    a.append(node('span', { className: 'meta' }, [node('b', { textContent: `${r.km} km` }), node('span', { textContent: record(id) })]));
  }
}

const list = $('#list'), quick = $('#quick');
const stages = node('div', { id: 'stages' }), detail = node('div', { id: 'detail' }, [node('strong'), node('p'), node('span')]);
const start = node('button', { id: 'start', innerHTML: ICON.go + '<b>開始</b>' }), options = node('div', { id: 'startopts' });
let picked = null;
const choices = () => [quick, ...list.children];
const idOf = b => { const t = b === quick ? 'quick' : b.querySelector('strong')?.textContent ?? ''; return t.startsWith('繼續') ? '繼續' : t; };

function quickLabel() {
  if (quick.firstElementChild || !quick.textContent) return;
  const m = /^(快速賽[^：]*)：([^　]+)　([★☆]+)(?:，(.*))?$/.exec(quick.textContent); if (!m) return;
  quick.replaceChildren(node('strong', { textContent: '快速賽' }), node('em', { textContent: m[2] }), node('span', { textContent: m[3] }));
  quick.dataset.meta = `90 秒　${m[3]}${m[4] ? '　' + m[4] : ''}`;
}
function show(b) {
  if (!b) return;
  for (const c of choices()) c.classList.toggle('sel', c === b), c.setAttribute('aria-pressed', c === b);
  picked = b;
  const [name, text, meta] = ['strong', 'em', 'span'].map(q => b.querySelector(q)?.textContent ?? '');
  detail.children[0].textContent = b === quick ? `快速賽：${text}` : name;
  detail.children[1].textContent = b === quick ? '90 秒一段，最快上手' : text;
  detail.children[2].textContent = b === quick ? b.dataset.meta ?? meta : meta;
}
function profile() {
  const ele = ROUTES[ROUTE].ele, total = ROUTES[ROUTE].km, at = km => ele[Math.max(0, Math.min(90, Math.round(km / total * 90)))] / 20;
  let km = 0;
  for (const b of list.children) {
    const full = b.classList.contains('full'), name = b.querySelector('strong').textContent, side = name.includes('五楊高架');
    if (full) { b.dataset.short = name.startsWith('繼續') ? '繼續' : '全程'; continue; }
    const len = parseFloat(b.querySelector('span').textContent) || 0, a = at(km), z = at(km + len);
    b.style.setProperty('--a', a); b.style.setProperty('--b', z); b.dataset.short = side ? '上五楊' : name.split('→').at(-1).trim();
    if (!side) km += len;
  }
}
function fill() {
  if (!list.children.length) return;
  quickLabel(); profile();
  const saved = read('ui.pick', {})[ROUTE];
  const b = [...list.children].find(c => idOf(c) === saved) ?? quick;
  show(b);
  requestAnimationFrame(() => { b.scrollIntoView({ block: 'nearest', inline: 'center' }); $('#routes a.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); });
}
for (const box of [$('#routes'), list]) box.addEventListener('wheel', e => { if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || box.scrollWidth <= box.clientWidth) return; e.preventDefault(); box.scrollLeft += e.deltaY * (e.deltaMode ? 30 : 1); }, { passive: false });
stages.addEventListener('click', e => {
  const b = e.target.closest('#quick, #list button'); if (!b) return;
  const all = read('ui.pick', {}); all[ROUTE] = idOf(b); write('ui.pick', all);
  if (b === picked) return;
  e.stopImmediatePropagation(); e.preventDefault(); show(b);
}, true);
start.onclick = () => picked?.onclick?.();

const SETTINGS = [
  ['車輛', [['car', '車種', ['方程式', '山路跑車'], '換車會重新載入畫面。成績與星星依車種分開保存。']]],
  ['操控', [['handle', '操控', ['一般', '擬真'], '一般：好上手。擬真：有抓地力、胎溫與打滑。'], ['tc', '循跡', ['開', '關'], '擬真模式：限制後輪打滑。'], ['abs', 'ABS', ['開', '關'], '擬真模式：重踩煞車時車輪不鎖死。'], ['aid', '煞車輔助', ['開', '關'], '彎前自動幫你減速。'], ['gas', '自動油門', ['開', '關'], '開著就不用按油門。'], ['steer', '手機轉向', ['滑動', '按鈕', '傾斜'], '左手滑、按按鈕，或傾斜手機。'], ['sens', '傾斜靈敏度', ['低', '中', '高'], '手機傾斜多少算打滿。'], ['rumble', '搖桿震動', ['開', '關'], '碰撞與擦牆時震動。']]],
  ['電腦與車流', [['level', '難度', ['輕鬆', '一般', '困難'], '對手車的速度與積極度。'], ['riv', '對手', ['5 台', '關'], '關掉就是自己跑計時。'], ['cars', '車流', ['無', '少', '一般', '多'], '路上一般車輛的多寡。'], ['pit', '休息站賽道', ['開', '關'], '經過休息站時可以開進去。']]],
  ['畫面', [['mirror', '後照鏡', ['自動', '一直顯示', '關閉'], '畫面上方的後方影像。自動：後面有車才出現。'], ['viewpick', '視角', CAR.id === 'coupe' ? ['車內', '引擎蓋', '跟車', '車頭'] : ['車載', '駕駛艙', '跟車', '車頭'], '比賽中按 C 或相機鍵也能換。'], ['q', '畫質', ['自動', '省電', '高'], '卡頓時選省電。'], ['lens', '鏡頭雨滴', ['開', '關'], '下雨時鏡頭上的水滴。'], ['cliffx', '墜崖畫面', ['開', '關'], '衝出懸崖時播放墜落畫面。']]],
  ['聲音', [['mute', '音量', ['關', '小', '中', '大'], '引擎、風聲與提示音。']]],
];
const sheet = node('section', { id: 'settings', hidden: true }), body = node('div', { className: 'sheet' }), rows = [];
const current = b => b.textContent.split('：')[1] ?? '';
function sync() {
  for (const { src, seg, row, values } of rows) {
    row.hidden = src.hidden;
    const now = current(src), all = values.includes(now) ? values : [now];
    if (seg.dataset.all !== all.join()) seg.dataset.all = all.join(), seg.replaceChildren(...all.map(v => node('button', { textContent: v, type: 'button', onclick: () => { for (let i = 0; i < 6 && current(src) !== v; i++) src.click(); if (all.length === 1) src.click(); sync(); } })));
    for (const b of seg.children) b.setAttribute('aria-pressed', b.textContent === now);
  }
}
function settings() {
  const old = $('#menu .row'), close = node('button', { id: 'setclose', innerHTML: ICON.close, ariaLabel: '關閉設定', onclick: () => open(false) });
  body.append(node('header', {}, [node('h2', { textContent: '設定' }), close]));
  for (const [title, items] of SETTINGS) {
    const group = node('fieldset', {}, [node('legend', { textContent: title })]);
    for (const [id, label, values, help] of items) {
      const src = $('#' + id); if (!src) continue;
      const seg = node('div', { className: 'seg', role: 'group', ariaLabel: label }), row = node('div', { className: 'opt' }, [node('div', {}, [node('b', { textContent: label }), node('small', { textContent: help })]), seg]);
      group.append(row); rows.push({ src, seg, row, values });
    }
    if (title === '操控') group.append($('#padset'), old.querySelector('.keys'));
    body.append(group);
  }
  body.append(node('div', { className: 'about' }, [$('#nickrow'), $('#fb0')]));
  sheet.append(body); $('#menu').append(sheet);
  sheet.addEventListener('click', e => { if (e.target === sheet) open(false); });
  for (const { src } of rows) new MutationObserver(sync).observe(src, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  sync();
}
let opener = null;
function open(on) {
  if (on === !sheet.hidden) return;
  sheet.hidden = !on; sync();
  if (on) opener = document.activeElement, $('#setclose').focus(); else opener?.focus?.();
}

const CHOICES = [['時間', 'button#time, select#time, #daytime', [['自動', '清晨', '白天', '午後', '黃昏', '夜間']]], ['天氣', '#wx', [['晴', '小雨', '暴雨', '起霧', '自動'], ['白天', '夜間', '夜間下雨', '山上起霧', '隨機']]]];
const adopted = new Set();
function weather() {
  for (const [label, q, lists] of CHOICES) {
    const src = $(q); if (!src || adopted.has(src)) continue;
    adopted.add(src);
    const pick = node('select', { ariaLabel: label }), box = node('label', { className: 'choice' }, [node('span', { textContent: label }), pick]);
    const sync = () => {
      const now = current(src), values = lists.find(l => l.includes(now)) ?? [now];
      if (pick.dataset.all !== values.join()) pick.dataset.all = values.join(), pick.replaceChildren(...values.map(v => node('option', { textContent: v, value: v })));
      pick.value = now; box.hidden = src.hidden;
      const name = values.includes('夜間下雨') ? '時間天氣' : label; box.firstChild.textContent = name; pick.ariaLabel = name;
    };
    if (src.tagName === 'SELECT') box.replaceChildren(node('span', { textContent: label }), src);
    else {
      pick.onchange = () => { const v = pick.value; for (let i = 0; i < 6 && current(src) !== v; i++) src.click(); sync(); };
      new MutationObserver(sync).observe(src, { childList: true, attributes: true, attributeFilter: ['hidden'] });
      src.style.display = 'none'; sync();
    }
    options.append(box);
  }
}
function count() {
  const all = [...$('#routes').children];
  $('#routecount').textContent = `路線 ${all.findIndex(a => a.classList.contains('on')) + 1}/${all.length}`;
  $('#dots').replaceChildren(...all.map(a => node('i', { className: a.classList.contains('on') ? 'on' : '' })));
}
function accident() {
  const hook = () => {
    const box = $('#acc'); if (!box) return false;
    const arrow = node('div', { className: 'side', innerHTML: svg('<path d="M6 24h32M26 10l14 14-14 14"/>', '0 0 48 48') });
    box.append(arrow);
    const tip = box.children[1], bar = box.children[2];
    let side = 0, timer = 0, held = 0, from = null;
    const draw = () => {
      side = tip.textContent.includes('向右') ? 1 : tip.textContent.includes('向左') ? -1 : 0;
      const off = !side || bar.hidden; if (arrow.hidden !== off) arrow.hidden = off;
      box.classList.toggle('left', side < 0);
    };
    const press = way => {
      if (box.hidden || arrow.hidden || way === side) return;
      arrow.classList.remove('wrong'); void arrow.offsetWidth; arrow.classList.add('wrong');
      clearTimeout(timer); timer = setTimeout(() => arrow.classList.remove('wrong'), 320);
    };
    for (const part of [tip, bar]) new MutationObserver(draw).observe(part, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    addEventListener('keydown', e => { const way = /^(ArrowLeft|KeyA)$/.test(e.code) ? -1 : /^(ArrowRight|KeyD)$/.test(e.code) ? 1 : 0; if (way && !e.repeat) press(way); });
    addEventListener('pointerdown', e => { const k = e.target.closest?.('#touch div')?.dataset.k; if (k === 'left' || k === 'right') press(k === 'left' ? -1 : 1); from = e.clientX < innerWidth / 2 && e.target.closest?.('#touch') ? e.clientX : null; }, true);
    addEventListener('pointerup', e => { if (from != null && Math.abs(e.clientX - from) > 16) press(Math.sign(e.clientX - from)); from = null; }, true);
    setInterval(() => { if (box.hidden) return; const x = [...navigator.getGamepads?.() ?? []].find(q => q)?.axes[0] ?? 0, way = x > .5 ? 1 : x < -.5 ? -1 : 0; if (way && way !== held) press(way); held = way; }, 100);
    draw(); return true;
  };
  if (!hook()) { const wait = new MutationObserver(() => hook() && wait.disconnect()); wait.observe(document.body, { childList: true }); }
}
function streak() {
  const combo = $('#combo'), out = node('div', { id: 'streak', hidden: true });
  let timer = 0;
  $('#hud').append(out);
  new MutationObserver(() => { const text = combo.textContent; clearTimeout(timer); out.hidden = !text; out.textContent = text; timer = setTimeout(() => out.hidden = true, 1400); }).observe(combo, { childList: true });
}

function menu() {
  const root = $('#menu'), header = root.querySelector('header'), nav = $('#routes'), old = root.querySelector('.row');
  const gear = node('button', { id: 'gear-open', innerHTML: ICON.gear + '<span>設定</span>', onclick: () => open(true) });
  const see = $('#see'); see.innerHTML = ICON.pin + '<span>景點</span>';
  header.append(node('div', { id: 'tools' }, [see, gear]));
  stages.append(quick, list);
  const credit = old.querySelector('span:last-child'); credit.id = 'credit';
  root.append(node('div', { id: 'routehead' }, [node('span', { id: 'routecount' }), node('span', { id: 'dots' })]), nav, stages, node('div', { id: 'gorow' }, [detail, options, start]), $('#padhint'), $('#hint'), credit);
  settings(); old.hidden = true;
  routeCards(); count(); weather();
  new MutationObserver(count).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
  addEventListener('load', weather);
  new MutationObserver(fill).observe(list, { childList: true });
  new MutationObserver(quickLabel).observe(quick, { childList: true });
  fill();
}

function cue() {
  const src = $('#corner'), out = node('div', { id: 'cue', hidden: true });
  out.innerHTML = svg('<path/>', '0 0 48 48', 'bend') + '<div><b></b><small>km/h</small><span></span><i><u></u></i></div>';
  $('#hud').append(out);
  const PATHS = { r0: 'M16 42V28q0-12 14-18m-9-1 10 0-1 10', r1: 'M14 42V22q0-6 6-6h16m-8-8 8 8-8 8', r2: 'M14 42V18a9 9 0 0 1 18 0v18m-7-7 7 8 7-8' };
  const path = out.querySelector('path'), speed = out.querySelector('b'), dist = out.querySelector('span'), bar = out.querySelector('u'), shape = out.querySelector('svg');
  const draw = () => {
    out.hidden = src.hidden; if (src.hidden) return;
    const m = /^([↱↰]) (\d+) km\/h　(\d+) m/.exec(src.textContent); if (!m) return;
    const v = +m[2], x = +m[3], d = PATHS['r' + (v < 50 ? 2 : v < 100 ? 1 : 0)];
    if (path.getAttribute('d') !== d) path.setAttribute('d', d);
    shape.classList.toggle('left', m[1] === '↰');
    if (speed.textContent !== m[2]) speed.textContent = m[2];
    const text = src.className === 'red' ? `煞車　${x} m` : `${x} m`; if (dist.textContent !== text) dist.textContent = text;
    bar.style.transform = `scaleX(${Math.min(1, x / 350).toFixed(2)})`;
    if (out.className !== src.className) out.className = src.className;
  };
  new MutationObserver(draw).observe(src, { childList: true, attributes: true });
}
function slope() {
  const g = $('#grade');
  new MutationObserver(() => { const m = /([↗↘]) (\d+)%/.exec(g.textContent); if (m) g.style.setProperty('--tilt', `${(m[1] === '↗' ? -1 : 1) * Math.min(30, +m[2] * 2.5)}deg`); }).observe(g, { childList: true });
}
function junction() {
  const next = $('#next'), mark = () => next.classList.toggle('junction', next.classList.contains('blue') || /出口|匝道|入口|↗|休息站/.test(next.textContent));
  new MutationObserver(mark).observe(next, { childList: true, subtree: true, characterData: true });
}
function result() {
  const p = $('#mid p'), head = $('#mid h2');
  new MutationObserver(() => {
    $('#mid').dataset.kind = head.textContent === '完賽' || head.textContent === '新紀錄' ? 'done' : '';
    if ($('#mid').dataset.kind !== 'done' || p.firstElementChild) return;
    const lines = p.textContent.split('\n');
    p.replaceChildren(...lines.flatMap((t, i) => {
      const kind = /^[★☆]+$/.test(t) ? 'stars' : /^[✓✗]/.test(t) ? 'terms' : /^第 /.test(t) ? 'place' : /^[\d:.]+$/.test(t) ? 'clock' : /^(原紀錄|最佳)/.test(t) ? 'best' : 'note';
      return [node('span', { className: kind, textContent: t }), ...i < lines.length - 1 ? ['\n'] : []];
    }));
  }).observe(p, { childList: true });
}

addEventListener('keydown', e => {
  const game = window.__game; if (!game || $('#fb:not([hidden])')) return;
  if (game.mode !== 'menu') { if (e.code === 'Tab' && (game.mode === 'race' || game.mode === 'count')) e.preventDefault(), document.body.classList.toggle('board'); return; }
  if (e.code === 'Escape' && !sheet.hidden) return void open(false);
  const dx = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0, dy = e.code === 'ArrowUp' ? -1 : e.code === 'ArrowDown' ? 1 : 0;
  const at = document.activeElement, root = !sheet.hidden ? sheet : !$('#sights').hidden ? $('#sights') : $('#menu');
  if (e.code === 'Enter' && (at === document.body || !at) && root.id === 'menu') return void start.click();
  if (!dx && !dy) return;
  e.preventDefault();
  if (!root.contains(at)) return void (root.id === 'menu' ? start : root.querySelector('button')).focus();
  const mid = q => { const r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = mid(at);
  const next = [...root.querySelectorAll('button, a[href]')].filter(q => q !== at && q.getClientRects().length && (root === sheet || !sheet.contains(q))).map(q => { const [a, b] = mid(q), along = (a - x) * dx + (b - y) * dy; return { q, along, cost: along + 3 * Math.abs((a - x) * dy + (b - y) * dx) }; }).filter(c => c.along > 4).sort((a, b) => a.cost - b.cost)[0]?.q;
  next?.focus(); next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});

menu(); cue(); slope(); junction(); result(); accident(); streak();
