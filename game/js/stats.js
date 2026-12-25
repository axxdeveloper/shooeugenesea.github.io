const ID = 'G-0J8SWP88Y4';
export function stats(G, info) {
  if (!['isaacnote.com', 'www.isaacnote.com'].includes(location.hostname) || navigator.webdriver !== false) return;
  window.dataLayer = window.dataLayer || [];
  const gtag = function () { window.dataLayer.push(arguments); };
  gtag('js', new Date()); gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false }); const route = new URLSearchParams(location.search).get('route'); gtag('config', ID, { page_location: location.origin + location.pathname + (route ? '?route=' + encodeURIComponent(route) : ''), allow_google_signals: false, allow_ad_personalization_signals: false });
  requestAnimationFrame(() => setTimeout(() => document.head.append(Object.assign(document.createElement('script'), { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=' + ID }))));
  let began = G.began, run = null;
  const send = (name, more) => { try { gtag('event', name, { ...run, ...more }); } catch {} };
  const quit = () => { if (!run) return; send('race_quit', { transport_type: 'beacon' }); run = null; };
  const watch = () => {
    requestAnimationFrame(watch);
    if (G.began !== began) { quit(); began = G.began; run = info(); send('race_start'); }
    if (run && G.mode === 'done') { const me = G.final?.find(q => q.me); send('race_finish', { race_time: Math.round(G.ft * 10) / 10, ...me && { race_rank: me.i } }); run = null; }
    else if (run && G.mode === 'crash') { try { gtag('event', 'crash', { route: run.route, cause: G.crashFx.info?.cause }); } catch {} run = null; }
    else if (G.mode === 'menu') quit();
  };
  requestAnimationFrame(watch); addEventListener('pagehide', quit);
}
