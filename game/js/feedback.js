const FORM = { id: '1FAIpQLSdP9WKOcD4KjHYDobf0kRTfMdL-lxkpU97XBStGFHdpVgrIFw', entry: '391928681' };
const TAGS = ['好玩', '太難', '太簡單', '會卡頓', '操控不順', '聲音', '風景', '其他'], GAP = 30000;
const CSS = `#fb{position:fixed;left:0;right:0;top:0;height:100%;z-index:36;display:flex;align-items:center;justify-content:center;background:#04110bd9;padding:calc(8px + var(--st)) calc(8px + var(--sr)) calc(8px + var(--sb)) calc(8px + var(--sl))}
#fb *{touch-action:pan-y}#fb form{display:flex;flex-direction:column;width:min(520px,100%);max-height:100%;padding:10px 14px;text-align:center}#fbb{flex:0 1 auto;min-height:0;overflow-y:auto;padding:3px}#fb h2{margin:0;font-size:22px}
#fbs button{font-size:30px;line-height:1;min-width:44px;min-height:40px;color:#fff6}#fbs button.on{color:var(--y)}#fbt{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:4px 0 8px}#fbt button{min-height:36px;padding:2px 12px;border:1px solid #fff9;border-radius:18px;font-size:15px}#fbt button[aria-pressed=true]{background:var(--w);color:#0b3a25;font-weight:900}
#fbm{display:block;width:100%;height:84px;min-height:44px;resize:none;border:0;border-radius:5px;padding:7px 9px;background:var(--w);color:#10241a;font:500 16px/1.4 "Noto Sans TC","PingFang TC",sans-serif;user-select:text;-webkit-user-select:text}#fb small{display:block;font-size:12px;line-height:1.4;margin-top:4px}#fbw{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
#fbn{margin:4px 0 0;font-weight:700;color:var(--y)}#fbn:empty{display:none}#fbf{flex:none;display:flex;gap:10px;margin-top:8px}#fbf button{flex:1;min-height:44px;border-radius:5px;background:var(--w);color:#0b3a25;font-weight:900;font-size:17px}#fbf #fbx{background:none;color:var(--w);border:2px solid var(--w)}
#fb.done #fbb>:not(#fbn),#fb.done #fbgo{display:none}#fb.done #fbn{font-size:22px;padding:14px 0}#fb.kb h2,#fb.kb #fbs,#fb.kb #fbt,#fb.kb #fbi{display:none}#fb.kb{align-items:flex-start;padding-top:4px;padding-bottom:4px}#fb.kb form{padding:4px 10px}#fb.kb #fbm{height:52px}#fb.kb #fbf{margin-top:4px}#fb.kb #fbf button{min-height:38px}
@media(max-height:420px){#fb h2{font-size:17px}#fbs button{font-size:24px;min-height:32px}#fbt{margin:2px 0 4px;gap:4px}#fbt button{min-height:30px;padding:0 9px;font-size:13px}#fbm{height:56px}#fb form{padding:6px 12px}#fbf{margin-top:4px}#fbf button{min-height:38px}}
#mid #fb1{background:none;color:var(--w);text-decoration:underline;min-height:40px;font-size:15px}`;
export function feedback(info) {
  const $ = s => document.querySelector(s), on = !!(FORM.id && FORM.entry), frames = [];
  let last = 0, stars = 0, busy = false, sentAt = 0, context = '', from = null;
  const tick = now => { const d = now - last; last = now; if (d > 0 && d < 250 && !document.hidden) { frames.push(d); if (frames.length > 180) frames.shift(); } requestAnimationFrame(tick); };
  const rate = () => { const a = [...frames].sort((x, y) => x - y), m = a[a.length >> 1] ?? 16.7; return m < 20 ? '順暢' : m < 34 ? '普通' : '卡頓'; };
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  document.body.insertAdjacentHTML('beforeend', `<section id="fb" hidden role="dialog" aria-modal="true" aria-label="給意見"><form class="sign" novalidate><div id="fbb"><h2>給意見</h2><div id="fbs" aria-label="評分（可不填）">${[1, 2, 3, 4, 5].map(n => `<button type="button" aria-label="${n} 顆星">★</button>`).join('')}</div><div id="fbt">${TAGS.map(t => `<button type="button" aria-pressed="false">${t}</button>`).join('')}</div><textarea id="fbm" maxlength="500" placeholder="想說的話（500 字內）" aria-label="意見內容"></textarea><input id="fbw" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><small>匿名送出，請不要填寫個人資料</small><small id="fbi"></small><p id="fbn" role="status"></p></div><div id="fbf"><button type="button" id="fbx">取消</button><button type="submit" id="fbgo">送出</button></div></form></section>`);
  const box = $('#fb'), text = $('#fbm'), note = $('#fbn'), go = $('#fbgo'), starred = [...$('#fbs').children], tagged = [...$('#fbt').children];
  const paint = () => starred.forEach((b, i) => { b.classList.toggle('on', i < stars); b.setAttribute('aria-pressed', i < stars); });
  const fit = () => { const v = window.visualViewport; if (!v || box.hidden) return; box.style.height = v.height + 'px'; box.style.top = v.offsetTop + 'px'; box.classList.toggle('kb', document.activeElement === text && v.height < 430); };
  const open = e => { from = e?.currentTarget ?? null; const q = info(rate()); context = q.data; $('#fbi').textContent = '一併送出：' + q.line; box.classList.remove('done'); note.textContent = ''; go.textContent = '送出'; $('#fbx').textContent = '取消'; box.hidden = false; paint(); fit(); $('#fbx').focus(); };
  const close = () => { box.hidden = true; box.classList.remove('kb'); text.blur(); if (from?.getClientRects().length) from.focus(); };
  const clear = () => { stars = 0; text.value = ''; tagged.forEach(b => b.setAttribute('aria-pressed', 'false')); paint(); };
  const done = () => { clear(); box.classList.add('done'); box.classList.remove('kb'); note.textContent = '已送出，謝謝'; $('#fbx').textContent = '關閉'; $('#fbx').focus(); };
  const send = async e => {
    e.preventDefault(); if (busy) return;
    const tags = tagged.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent), words = text.value.trim().slice(0, 500);
    if ($('#fbw').value) return done();
    if (!stars && !tags.length && !words) return void (note.textContent = '請先給星星、選標籤或寫幾個字');
    const wait = Math.ceil((sentAt + GAP - Date.now()) / 1000); if (wait > 0) return void (note.textContent = `剛送過了，請 ${wait} 秒後再送`);
    busy = true; go.disabled = true; note.textContent = '傳送中';
    const url = FORM.id.startsWith('http') ? FORM.id : `https://docs.google.com/forms/d/e/${FORM.id}/formResponse`, stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      await fetch(url, { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal, body: new URLSearchParams({ ['entry.' + FORM.entry]: `評分：${stars ? stars + '/5' : '未填'}\n標籤：${tags.join('、') || '未選'}\n內容：${words || '未填'}\n資訊：${context}` }) });
      sentAt = Date.now(); done();
    } catch { note.textContent = '沒有送出去，文字還在。請檢查網路後再試一次'; go.textContent = '再試一次'; }
    clearTimeout(timer); busy = false; go.disabled = false;
  };
  const EMPTY = '請先給星星、選標籤或寫幾個字', filled = () => { if (note.textContent === EMPTY) note.textContent = ''; };
  starred.forEach((b, i) => b.onclick = () => { stars = stars === i + 1 ? 0 : i + 1; paint(); filled(); });
  for (const b of tagged) b.onclick = () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); filled(); };
  text.addEventListener('input', filled);
  box.querySelector('form').onsubmit = send; $('#fbx').onclick = close;
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !e.isComposing) close(); });
  text.addEventListener('focus', () => setTimeout(fit)); text.addEventListener('blur', () => setTimeout(fit, 150));
  window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit);
  if (on) { requestAnimationFrame(tick); for (const id of ['#fb0', '#fb1']) $(id).onclick = open; $('#fb0').hidden = false; }
  return { on, get open() { return !box.hidden; } };
}
