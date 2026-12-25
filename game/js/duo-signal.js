const relay = base => ({
  open(room, host) {
    const id = q => `twroad-${room}-${q ? 'h' : 'g'}`, to = id(!host), token = Array.from(crypto.getRandomValues(new Uint8Array(12)), v => (v % 36).toString(36)).join(''), wait = [];
    let link = 'dc_' + token, ws = null, live = false, over = false, tries = 0, beat = 0, again = 0, hidden = 0, got = () => {}, failed = () => {};
    const put = m => ws.send(JSON.stringify({ type: m.t.toUpperCase(), dst: to, payload: { sdp: { type: m.t, sdp: m.sdp }, type: 'data', connectionId: link, ...(m.t === 'offer' && { label: link, reliable: false, serialization: 'binary' }) } }));
    const drop = () => { live = false; clearInterval(beat); clearTimeout(again); const w = ws; ws = null; if (w) { w.onopen = w.onmessage = w.onclose = null; try { w.close(); } catch {} } };
    const fail = e => { if (over) return; over = true; drop(); failed(e); };
    const connect = () => {
      drop(); if (over) return;
      ws = new WebSocket(`${base}?key=peerjs&id=${id(host)}&token=${token}&version=1.5.4`);
      ws.onmessage = e => {
        if (typeof e.data !== 'string' || e.data.length > 20000) return;
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m?.type === 'OPEN') { live = true; tries = 0; clearInterval(beat); beat = setInterval(() => live && ws.send('{"type":"HEARTBEAT"}'), 5000); for (const q of wait.splice(0)) put(q); }
        else if (m?.type === 'ID-TAKEN') fail(new Error('409'));
        else if (m?.type === 'ERROR') fail(new Error('relay'));
        else if ((m?.type === 'OFFER' || m?.type === 'ANSWER') && m.src === to && typeof m.payload?.sdp?.sdp === 'string') { if (m.type === 'OFFER' && typeof m.payload.connectionId === 'string') link = m.payload.connectionId.slice(0, 64); got({ t: m.type.toLowerCase(), sdp: m.payload.sdp.sdp }); }
      };
      ws.onclose = () => { live = false; clearInterval(beat); if (over || document.hidden) return; if (++tries > 6) return fail(new Error('closed')); again = setTimeout(connect, 700 * tries); };
    };
    const seen = () => { if (document.hidden) hidden = performance.now(); else if (!over && (!live || performance.now() - hidden > 4000)) tries = 0, connect(); };
    document.addEventListener('visibilitychange', seen); connect();
    return {
      send: m => { if (over) return; if (live) put(m); else { if (wait.length > 4) wait.shift(); wait.push(m); } },
      receive: f => { got = f; }, error: f => { failed = f; }, close: () => { over = true; drop(); document.removeEventListener('visibilitychange', seen); },
    };
  },
});

export function signalFor(base) {
  if (/^wss?:/.test(base)) return relay(base);
  return {
    open(room) {
      const me = Array.from(crypto.getRandomValues(new Uint8Array(12)), v => (v % 36).toString(36)).join(''), url = `${base}/room/${room}/${me}`, stop = new AbortController();
      let got = () => {}, failed = () => {};
      (async () => {
        while (!stop.signal.aborted) {
          try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error(r.status); for (const m of await r.json()) got(m); }
          catch (e) { if (!stop.signal.aborted) failed(e); return; }
        }
      })();
      return {
        send: m => fetch(url, { method: 'POST', body: JSON.stringify(m), signal: stop.signal }).catch(e => { if (!stop.signal.aborted) failed(e); }),
        receive: f => { got = f; }, error: f => { failed = f; }, close: () => stop.abort(),
      };
    },
  };
}
