'use strict';
// Mozaic — Televizor (canale live, iptv-org), Podcasturi (iTunes + RSS, redare cu Range), Sunete (ambianță generată în Web Audio).
(() => {

// ---------- Iconițe noi (doar dacă lipsesc) ----------
const M2_ICONS = {
  tv: '<rect x="3" y="7" width="18" height="13"/><path d="M9 7L5 2M15 7l4-5"/>',
  mic2: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  wave: '<path d="M2 12c1.7-3 3.4-3 5 0s3.3 3 5 0 3.4-3 5 0 3.3 3 5 0"/>',
  star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.3l-5.6 3.1 1.1-6.3-4.5-4.4 6.2-.9z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" fill="currentColor"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3.5-3 14.5 0 18M12 3c3 3.5 3 14.5 0 18"/>',
  fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  pip: '<rect x="3" y="5" width="18" height="14"/><rect x="11" y="11" width="7" height="5" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  sn_ploaie: '<path d="M7 14a4 4 0 0 1 .6-7.95A5.5 5.5 0 0 1 18 8a3.5 3.5 0 0 1-1 6.9H7z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  sn_furtuna: '<path d="M13 2L5 14h6l-2 8 9-13h-6z"/>',
  sn_foc: '<path d="M12 21c-3.9 0-6-2.6-6-6.2 0-3.6 2.6-5.4 3.4-8.8 2.4 1.6 3.4 3.6 3.4 5.5.8-.8 1.1-1.8 1.1-2.9 1.9 1.9 3.1 4.3 3.1 6.2C17 18.2 15.2 21 12 21z"/>',
  sn_valuri: '<path d="M2 9c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.6 5-1.5M2 15c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.6 5-1.5"/>',
  sn_vant: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7"/>',
  sn_padure: '<path d="M12 2l6 8h-3l4 6H5l4-6H6z"/><path d="M12 16v6"/>',
  sn_alb: '<path d="M3 12h2M7 7v10M11 4v16M15 8v8M19 10v4"/>',
  sn_roz: '<path d="M3 16c2-6 4-6 6-1s4 5 6-1 4-5 6 1"/>',
  sn_maro: '<path d="M3 18c4-1 6-10 9-10s3 9 9 3"/>',
  sn_greieri: '<ellipse cx="12" cy="13" rx="4" ry="6"/><path d="M12 7V4M9 4l3 3 3-3M4 12h4M16 12h4"/>',
  sn_cafea: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/>',
};
for (const k of Object.keys(M2_ICONS)) P[k] = P[k] || M2_ICONS[k];

const anim = window.anim;
// reîmprospătează placa unei aplicații (după o schimbare de stare), fără să aștepte ciclul de 15 s
function m2Refresh(id) { try { if (typeof live !== 'undefined' && live[id] && APPS[id]) { live[id]._k = null; APPS[id].live(live[id]); } } catch { /* nimic */ } }

// ---------- Utilitare comune ----------
const m2Pad = n => String(n).padStart(2, '0');
const m2Url = u => 'url("' + String(u).replace(/"/g, '%22') + '")';
const m2Mesaj = e => (e && e.message && !/fetch|network|Load failed/i.test(e.message)) ? e.message : 'Verifică conexiunea la internet.';
const m2Eroare = (e, reia) => h('div', { class: 'm2-err' },
  h('div', { class: 'm2-err-t' }, 'Nu am putut încărca.'),
  h('div', { class: 'sub' }, m2Mesaj(e)),
  h('button', { class: 'btn acc', onclick: () => reia() }, 'încearcă din nou'));
async function m2Txt(url) {
  const r = await api('/fetch?url=' + encodeURIComponent(url));
  if (r.status && r.status >= 400) throw new Error('sursa a răspuns cu eroarea ' + r.status + '.');
  return r.text || '';
}
const m2Col = s => ['#d80073', '#1ba1e2', '#a4c400', '#e3a21a', '#6a00ff', '#00a300', '#f0500a', '#2d89ef'][[...String(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 8];
// logo cu fallback: dacă imaginea nu se încarcă, apar inițialele pe o culoare
function m2Logo(url, nume, cls = 'm2-logo') {
  const ini = (String(nume || '?').trim().charAt(0) || '?').toUpperCase();
  const cadru = h('span', { class: cls });
  const pica = () => { cadru.replaceChildren(ini); cadru.style.background = m2Col(nume); };
  if (url && /^https?:\/\//i.test(url)) {
    const img = h('img', { src: url, alt: '', loading: 'lazy' });
    img.addEventListener('error', () => { if (!img.dataset.pipe) { img.dataset.pipe = 1; img.src = '/api/pipe?url=' + encodeURIComponent(url); } else pica(); });
    cadru.append(img);
  } else pica();
  return cadru;
}
const m2T = s => { s = Math.max(0, Math.floor(s || 0)); const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return (hh ? hh + ':' + m2Pad(mm) : mm) + ':' + m2Pad(ss); };
const m2Data = ms => ms ? new Date(ms).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
// încarcă un script o singură dată
const m2Scripte = {};
function m2Script(src, global) {
  if (window[global]) return Promise.resolve();
  if (!m2Scripte[src]) m2Scripte[src] = new Promise((ok, bad) => {
    const s = h('script', { src });
    s.onload = ok;
    s.onerror = () => { delete m2Scripte[src]; bad(new Error('nu am putut încărca redarea.')); };
    document.head.append(s);
  });
  return m2Scripte[src];
}
// muzica și ceilalți redători se opresc reciproc (ca radioul din lume.js)
function m2OpresteAltele(cine) {
  if (cine !== 'tv' && TV.player) TV.player.video.pause();
  if (cine !== 'pod' && POD.ep) podAud.pause();
}

document.head.append(h('style', {}, `
.m2-err{padding:20px 0;display:grid;gap:10px;justify-items:start}
.m2-err-t{font-size:26px;font-weight:300;line-height:1.15}
.m2-err .sub{font-size:16px;line-height:1.4}
.m2-logo{display:grid;place-items:center;overflow:hidden;flex:none;background:#1b1b1b;color:#fff;font-weight:300;font-size:22px;position:relative}
.m2-logo img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:6px;box-sizing:border-box}
.tv-cl{background:#eceff1}
.m2-paused, .m2-paused *{animation-play-state:paused!important}
/* ---------- Televizor ---------- */
.tv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px;padding-bottom:12px}
.tv-card{display:flex;flex-direction:column;gap:8px;align-items:stretch;text-align:left;background:var(--panel);padding:10px;min-height:44px;transition:transform .15s cubic-bezier(.2,.8,.2,1)}
.tv-card:active{transform:scale(.95)}
.tv-cl{width:100%;aspect-ratio:16/10}
.tv-cn{font-size:15px;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:36px}
.tv-layer{background:#000;color:#fff}
.tv-stage{position:absolute;inset:0;overflow:hidden;background:#000}
.tv-video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.tv-static{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;opacity:0;transition:opacity .08s;pointer-events:none;z-index:2}
.tv-load{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:3}
.tv-load.hidden{display:none}
.tv-osd{position:absolute;top:14px;right:18px;text-align:right;z-index:4;opacity:0;transform:translateY(-8px);transition:opacity .3s,transform .3s;pointer-events:none}
.tv-osd.on{opacity:1;transform:none}
.tv-osd b{display:block;font-size:80px;font-weight:200;line-height:1;text-shadow:0 2px 12px rgba(0,0,0,.7)}
.tv-osd span{display:block;font-size:15px;margin-top:4px;text-shadow:0 1px 6px #000}
.tv-msg{position:absolute;left:20px;right:20px;top:50%;transform:translateY(-50%);z-index:5;display:grid;gap:12px;background:rgba(0,0,0,.8);padding:22px;text-align:left}
.tv-msg.hidden{display:none}
.tv-msg-t{font-size:24px;font-weight:300}
.tv-msg-s{font-size:15px;color:#bbb}
.tv-msg-b{display:flex;gap:10px;flex-wrap:wrap}
.tv-back{position:absolute;top:12px;left:12px;z-index:7;background:rgba(0,0,0,.45)!important;color:#fff;border-color:rgba(255,255,255,.5)!important}
.tv-bar{position:absolute;left:0;right:0;bottom:0;z-index:6;display:flex;align-items:center;gap:8px;padding:30px 10px 14px;background:linear-gradient(transparent,rgba(0,0,0,.88));transform:translateY(105%);transition:transform .32s cubic-bezier(.2,.8,.2,1)}
.tv-layer.bar-on .tv-bar{transform:none}
.tv-info{flex:1;min-width:0;display:flex;align-items:center;gap:12px}
.tv-info > div{min-width:0}
.tv-pl-logo{width:58px;height:58px;font-size:26px}
.tv-pl-name{font-size:20px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tv-pl-grp{font-size:13px;color:#aaa;margin-top:2px}
.tv-bt{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;flex:none;border:2px solid rgba(255,255,255,.55);color:#fff;background:transparent}
.tv-bt svg{width:22px;height:22px}
.tv-bt.hidden{display:none}
.tv-star path{fill:none;transition:fill .4s}
.tv-star.on{color:#ffd400;border-color:#ffd400}
.tv-star.on path{fill:currentColor}
.tv-star.spin{animation:tvSpin .6s cubic-bezier(.2,1.4,.4,1)}
@keyframes tvSpin{from{transform:rotate(-200deg) scale(.4)}to{transform:none}}
.tv-live{display:inline-flex;align-items:center;gap:7px;font-size:14px;letter-spacing:.5px}
.tv-live i{width:9px;height:9px;border-radius:50%;background:#e51400;display:block;animation:tvPulse 1.1s ease-in-out infinite}
@keyframes tvPulse{50%{transform:scale(1.6);opacity:.35}}
.tv-tfront{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%}
.tv-tile-logo{width:72%;aspect-ratio:16/10;max-height:62%}
.tile .m2-wb{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.2);color:#fff;border:0;padding:0;flex:none;transition:transform .15s}
.tile .m2-wb:active{transform:scale(.9)}
.tile .m2-wb svg{width:20px;height:20px}
.tile .m2-wrow{display:flex;gap:8px;align-items:center;justify-content:center}
.tile .m2-wcol{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;width:100%;height:100%;padding:8px 8px calc(var(--lz) + 2px);text-align:center}
.tile .m2-wt{font-size:14px;line-height:1.3;flex:none;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tile .m2-wbar{height:4px;background:rgba(255,255,255,.3);width:100%}
.tile .m2-wbar i{display:block;height:100%;background:#fff;transform-origin:left;transition:transform .5s}
.tile .m2-wchan{width:44px;height:44px;border:0;padding:0;background:rgba(255,255,255,.2);display:grid;place-items:center;overflow:hidden;flex:none}
.tv-search{margin:4px 0 10px;width:100%;box-sizing:border-box}
.tv-chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}
.tv-grid-wrap{max-width:100%}
/* ---------- Podcasturi ---------- */
.pod-srch{display:flex;gap:8px;align-items:stretch;margin-bottom:12px}
.pod-srch .field{flex:1;min-width:0}
.pod-ep{align-items:flex-start}
.pod-ep .sq{width:56px;height:56px}
.pod-ep .t1{font-size:17px;line-height:1.2;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pod-ep .t2{font-size:13px;color:var(--sub);margin-top:4px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.pod-ic{width:16px;height:16px;color:var(--accent)}
.pod-bar{height:3px;background:rgba(255,255,255,.15);margin-top:8px;overflow:hidden}
.pod-bar>i{display:block;height:100%;background:var(--accent);transform-origin:0 50%;transform:scaleX(0);transition:transform .5s ease}
.pod-layer{background:#000}
.pod-page{position:relative;flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}
.pod-bg{position:absolute;inset:-40px;background-size:cover;background-position:center;filter:blur(30px) saturate(1.3);transform:scale(1.15);opacity:.5;pointer-events:none;z-index:0}
.pod-page:after{content:'';position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.15),rgba(0,0,0,.85) 50%,#000);pointer-events:none;z-index:0}
.pod-body{position:relative;z-index:1;flex:1;min-height:0;overflow-y:auto;padding:14px 20px 24px}
.pod-cover{width:min(60vw,230px);aspect-ratio:1;margin:6px auto 18px;background:#222 center/cover no-repeat;box-shadow:0 18px 40px rgba(0,0,0,.6);overflow:hidden;position:relative}
.pod-cover img{width:100%;height:100%;object-fit:cover;display:block}
.pod-cover span{width:100%;height:100%;display:grid;place-items:center;color:#aaa}
.pod-cover span svg{width:40%;height:40%}
.pod-cover.respira{animation:podBreath 6s ease-in-out infinite}
.pod-cover.pauza{animation-play-state:paused}
@keyframes podBreath{50%{transform:scale(1.035)}}
.pod-t{font-size:30px;font-weight:300;line-height:1.1}
.pod-a{font-size:16px;color:var(--sub);margin-top:6px}
.pod-sub{margin:16px 0;transition:background .35s,color .35s}
.pod-sub.on{background:#fff;color:#000;border-color:#fff}
.pod-desc{font-size:15px;line-height:1.5;color:#ddd;margin-bottom:12px;white-space:pre-line}
.pod-pl-body{position:relative;z-index:1;flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;padding:6px 22px 16px}
.pod-pl-t{font-size:24px;font-weight:300;line-height:1.2;text-align:center}
.pod-pl-s{font-size:14px;color:var(--sub);text-align:center;margin:6px 0 4px}
.pod-prog{height:44px;position:relative;touch-action:none;display:flex;align-items:center;cursor:pointer}
.pod-track{position:relative;width:100%;height:4px;background:rgba(255,255,255,.25)}
.pod-track i{position:absolute;left:0;top:0;bottom:0;width:0;background:var(--accent)}
.pod-track b{position:absolute;top:50%;left:0;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#fff}
.pod-times{display:flex;justify-content:space-between;font-size:13px;color:var(--sub);font-variant-numeric:tabular-nums}
.pod-ctl{display:flex;justify-content:center;align-items:center;gap:20px;margin:14px 0}
.pod-side{width:68px;height:68px;border:2px solid var(--fg);border-radius:50%;font-size:16px;display:grid;place-items:center;flex:none}
.pod-big{width:86px;height:86px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;flex:none}
.pod-big svg{width:34px;height:34px}
.pod-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:4px 0;justify-content:center}
.pod-chips::-webkit-scrollbar{display:none}
.pod-chip{flex:none;min-height:44px;padding:0 12px;border:2px solid var(--line);font-size:15px}
.pod-chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.pod-lbl{font-size:13px;color:var(--sub);text-align:center;margin:12px 0 4px;min-height:18px}
/* ---------- Sunete ---------- */
.snd-bg{position:absolute;inset:0;background:#000;opacity:0;transition:opacity 3s ease;pointer-events:none;z-index:0}
.snd-wrap{position:relative;z-index:1;flex:1;min-height:0;overflow-y:auto;padding:4px 20px 20px}
.snd-pre{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:4px 0 12px}
.snd-pre::-webkit-scrollbar{display:none}
.snd-pre button,.snd-tmr button{flex:none;min-height:44px;padding:0 14px;border:2px solid var(--line);font-size:15px;background:rgba(0,0,0,.25)}
.snd-pre button.on,.snd-tmr button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.snd-timer{display:flex;align-items:center;gap:14px;margin:6px 0 14px}
.snd-timer .snd-tmr{display:flex;flex-wrap:wrap;gap:6px}
.snd-ring{width:96px;height:96px;position:relative;flex:none;transition:opacity .4s}
.snd-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.snd-ring circle{fill:none;stroke-width:6}
.snd-ring .tr{stroke:rgba(255,255,255,.15)}
.snd-ring .pr{stroke:var(--accent);stroke-linecap:round;transition:stroke-dashoffset 1s linear}
.snd-ring-t{position:absolute;inset:0;display:grid;place-items:center;font-size:16px;font-variant-numeric:tabular-nums}
.snd-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.snd-cell{display:grid;gap:4px;align-content:start}
.snd-card{position:relative;overflow:hidden;aspect-ratio:1/.82;min-height:44px;background:var(--panel);text-align:left;padding:12px;display:flex;flex-direction:column;justify-content:space-between;transition:transform .15s;color:#fff}
.snd-card::after{content:'';position:absolute;inset:0;background:rgba(0,0,0,.52);transition:opacity .6s;pointer-events:none;z-index:2}
.snd-card.on::after{opacity:0}
.snd-card.on{box-shadow:0 0 0 2px rgba(255,255,255,.55) inset}
.snd-ghost{position:absolute;right:-14%;bottom:-14%;width:78%;height:78%;opacity:.16;z-index:0;pointer-events:none}
.snd-ghost svg{width:100%;height:100%;stroke-width:1}
.snd-ico,.snd-nm{z-index:3!important}
.snd-st{position:relative;z-index:3;font-size:12px;opacity:.9;letter-spacing:.5px;text-transform:uppercase;height:14px}
.snd-eq{display:none;gap:2px;align-items:flex-end;height:14px}
.snd-card.on .snd-eq{display:flex}
.snd-eq b{width:3px;background:#fff;height:100%;transform-origin:50% 100%;animation:sndBar .5s ease-in-out infinite alternate}
.snd-eq b:nth-child(2){animation-duration:.7s}.snd-eq b:nth-child(3){animation-duration:.4s}.snd-eq b:nth-child(4){animation-duration:.6s}
.snd-now{display:flex;align-items:center;gap:10px;min-height:44px;margin:0 0 12px;padding:0 12px;background:var(--panel);font-size:15px;font-weight:300}
.snd-now .snd-eq{display:flex}
.snd-pre button{background:rgba(255,255,255,.07)!important}
.snd-pre button.on{background:var(--accent)!important}
.snd-card:active{transform:scale(.96)}
.snd-card.on{color:#fff}
.snd-ico{position:relative;z-index:1}
.snd-ico svg{width:34px;height:34px}
.snd-nm{font-size:17px;font-weight:300;line-height:1.15;position:relative;z-index:1}
.snd-anim{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .6s;overflow:hidden}
.snd-card.on .snd-anim{opacity:1}
.snd-card:not(.on) .snd-anim *{animation-play-state:paused!important}
.snd-anim i{position:absolute;display:block}
.snd-drops i{top:-12%;width:2px;height:16px;background:rgba(255,255,255,.7);animation:sndFall linear infinite}
@keyframes sndFall{to{transform:translateY(160%)}}
.snd-flames i{bottom:-4%;width:34%;height:72%;border-radius:50% 50% 25% 25%/60% 60% 30% 30%;background:radial-gradient(circle at 50% 85%,#fff3a0,#ff9a1f 45%,rgba(255,60,0,0) 75%);animation:sndFlick .45s ease-in-out infinite alternate;transform-origin:50% 100%}
@keyframes sndFlick{from{transform:scale(.82,.9)}to{transform:scale(1.1,1.18)}}
.snd-waves div{position:absolute;left:0;bottom:0;width:100%;height:60%;overflow:hidden}
.snd-waves svg{position:absolute;left:0;bottom:0;width:200%;height:100%;animation:sndWave 5s linear infinite}
.snd-waves div+div svg{animation-duration:8s;opacity:.55;bottom:-30%}
@keyframes sndWave{to{transform:translateX(-50%)}}
.snd-leaves i{width:10px;height:6px;border-radius:50% 0;background:rgba(255,255,255,.75);animation:sndLeaf linear infinite}
@keyframes sndLeaf{from{transform:translateX(-24px) rotate(0)}to{transform:translateX(230px) rotate(320deg)}}
.snd-birds i{width:14px;height:6px;border-top:2px solid rgba(255,255,255,.75);border-radius:50% 50% 0 0;animation:sndBird linear infinite}
@keyframes sndBird{from{transform:translateX(-30px)}to{transform:translateX(230px) translateY(-18px)}}
.snd-bars i{bottom:12%;height:58%;width:3.2%;background:rgba(255,255,255,.4);transform-origin:50% 100%;animation:sndBar ease-in-out infinite alternate}
@keyframes sndBar{from{transform:scaleY(.12)}to{transform:scaleY(1)}}
.snd-rings i{left:50%;top:50%;width:36px;height:36px;margin:-18px 0 0 -18px;border:2px solid rgba(255,255,255,.6);border-radius:50%;animation:sndRing 2.6s ease-out infinite}
@keyframes sndRing{from{transform:scale(.2);opacity:1}to{transform:scale(3.2);opacity:0}}
.snd-steam i{bottom:0;width:16px;height:46px;border-radius:50%;background:linear-gradient(transparent,rgba(255,255,255,.4));filter:blur(3px);animation:sndSteam 4s ease-in infinite;opacity:0}
@keyframes sndSteam{0%{transform:translateY(0);opacity:0}20%{opacity:.9}100%{transform:translateY(-130px);opacity:0}}
.snd-vol{height:0;overflow:hidden;transition:height .3s cubic-bezier(.2,.8,.2,1)}
.snd-cell.on .snd-vol{height:44px}
.snd-range{width:100%;height:44px;accent-color:var(--accent);margin:0}
.snd-lw{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;width:100%;height:100%;gap:4px}
.snd-lico{width:30%;display:grid;place-items:center;animation:sndFloat 3s ease-in-out infinite alternate}
.snd-lico svg{width:100%;height:auto;max-height:40px}
@keyframes sndFloat{from{transform:translateY(-4px)}to{transform:translateY(5px)}}
`));

// =====================================================================
// TELEVIZOR — canale live din listele iptv-org
// =====================================================================
const TV_BAZA = 'https://iptv-org.github.io/iptv/';
const TV_SURSE = [
  { k: 'romania', titlu: 'românia', url: TV_BAZA + 'countries/ro.m3u' },
  { k: 'stiri', titlu: 'știri', url: TV_BAZA + 'categories/news.m3u' },
  { k: 'muzica', titlu: 'muzică', url: TV_BAZA + 'categories/music.m3u' },
  { k: 'documentare', titlu: 'documentare', url: TV_BAZA + 'categories/documentary.m3u' },
  { k: 'copii', titlu: 'copii', url: TV_BAZA + 'categories/kids.m3u' },
  { k: 'sport', titlu: 'sport', url: TV_BAZA + 'categories/sports.m3u' },
];
const TV = { cache: {}, lista: [], idx: 0, player: null, pg: [], cur: null, favBox: null, kd: null, ms: false, hls: null };

function tvParseM3U(txt) {
  const out = [], vazut = new Set();
  let info = null;
  for (const brut of String(txt).split(/\r?\n/)) {
    const linie = brut.trim();
    if (!linie) continue;
    if (linie.startsWith('#EXTINF')) {
      const m = linie.match(/^#EXTINF:[^,]*,(.*)$/);
      const attr = nume => { const a = linie.match(new RegExp(nume + '="([^"]*)"')); return a ? a[1] : ''; };
      info = { name: (m && m[1].trim()) || 'fără nume', logo: attr('tvg-logo'), group: attr('group-title') };
    } else if (!linie.startsWith('#') && info) {
      if (/^https?:\/\//i.test(linie) && !vazut.has(linie)) { vazut.add(linie); out.push({ ...info, url: linie }); }
      info = null;
    }
  }
  return out;
}
async function tvLista(src, forta) {
  if (!forta && TV.cache[src.k]) return TV.cache[src.k];
  const lista = tvParseM3U(await m2Txt(src.url));
  if (!lista.length) throw new Error('lista de canale e goală.');
  TV.cache[src.k] = lista;
  return lista;
}
const tvFav = () => prefs.tv_fav || [];
const tvEsteFav = c => tvFav().some(f => f.url === c.url);
function tvComutaFav(c) {
  const f = tvFav();
  prefs.tv_fav = tvEsteFav(c) ? f.filter(x => x.url !== c.url) : [...f, { name: c.name, url: c.url, logo: c.logo, group: c.group }];
  savePrefs();
}
function tvArata(box, lista) {
  box.replaceChildren(...lista.map((c, i) => tvCard(c, lista, i)));
  anim.stagger(box);
}
function tvCard(c, lista, i) {
  const card = h('button', { class: 'tv-card', onclick: () => tvDeschide(lista, i) },
    m2Logo(c.logo, c.name, 'm2-logo tv-cl'), h('span', { class: 'tv-cn' }, c.name));
  longPress(card, () => sheet(c.name, [{
    label: tvEsteFav(c) ? 'scoate de la favorite' : 'adaugă la favorite',
    run: () => { tvComutaFav(c); tvFavRand(); },
  }]));
  return card;
}
function tvFavRand() {
  const box = TV.favBox;
  if (!box) return;
  const f = tvFav();
  if (!f.length) { box.replaceChildren(h('div', { class: 'empty' }, 'nicio favorită încă. ține apăsat un canal ca să-l adaugi.')); return; }
  tvArata(box, f);
}
function tvRecenteRand() {
  const box = TV.recBox;
  if (!box) return;
  const r = prefs.tv_recente || [];
  if (!r.length) { box.replaceChildren(emptyState({ icon: 'tv', color: '#2b5797', title: 'niciun canal văzut încă', text: 'canalele pe care le urmărești apar aici, ca să revii repede la ele.' })); return; }
  tvArata(box, r);
}
// căutare în toate listele (se încarcă o singură dată, apoi sunt în cache)
async function tvToate() {
  if (TV.toate) return TV.toate;
  const rez = await Promise.allSettled(TV_SURSE.map(src => tvLista(src, false)));
  const vazut = new Set(), out = [];
  for (const r of rez) if (r.status === 'fulfilled') for (const c of r.value) if (!vazut.has(c.url)) { vazut.add(c.url); out.push(c); }
  if (!out.length) throw new Error('nu am putut încărca listele de canale.');
  TV.toate = out;
  return out;
}
function tvCautaUI() {
  const rez = h('div', { class: 'tv-grid' });
  const info = h('div', { class: 'sub', style: { margin: '0 0 10px' } }, 'caută printre toate canalele (România, știri, muzică, documentare, copii, sport).');
  let t = 0, n = 0;
  const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const cauta = async () => {
    const q = norm(inp.value.trim()), my = ++n;
    if (q.length < 2) { rez.replaceChildren(); info.style.display = ''; return; }
    info.style.display = 'none';
    rez.replaceChildren(anim.dots());
    try {
      const toate = await tvToate();
      if (my !== n) return;
      const l = toate.filter(c => norm(c.name).includes(q) || norm(c.group || '').includes(q)).slice(0, 80);
      if (!l.length) { rez.replaceChildren(h('div', { class: 'empty' }, 'niciun canal pentru „' + inp.value.trim() + '”.')); return; }
      tvArata(rez, l);
    } catch (e) { if (my === n) rez.replaceChildren(m2Eroare(e, cauta)); }
  };
  const inp = h('input', { class: 'field tv-search', type: 'search', placeholder: 'caută un canal…', autocomplete: 'off', oninput: () => { clearTimeout(t); t = setTimeout(cauta, 250); } });
  return { el: h('div', {}, inp, info, rez), inp };
}
async function tvIncarca(pg, forta) {
  if (pg.busy) return;
  pg.busy = true;
  TV.cur = pg;
  pg.box.replaceChildren(anim.dots());
  try {
    const lista = await tvLista(pg.src, forta);
    pg.loaded = true;
    tvArata(pg.box, lista);
  } catch (e) {
    pg.box.replaceChildren(m2Eroare(e, () => tvIncarca(pg, true)));
  } finally { pg.busy = false; }
}

// ----- ecranul de redare -----
function tvDeschide(lista, idx) {
  if (!lista || !lista.length) return toast('nu sunt canale în lista asta.');
  TV.lista = lista; TV.idx = idx;
  if (!TV.player) tvDeschideEcran();
  tvPorneste(false);
}
function tvDeschideEcran() {
  const strat = layer((el, close) => {
    const video = h('video', { class: 'tv-video', playsinline: '', preload: 'auto' });
    video.playsInline = true;
    video.autoplay = true;
    const canvas = h('canvas', { class: 'tv-static', width: 160, height: 90 });
    const osdB = h('b', {}, '1'), osdS = h('span', {});
    const osd = h('div', { class: 'tv-osd' }, osdB, osdS);
    const load = h('div', { class: 'tv-load' }, anim.dots());
    const msg = h('div', { class: 'tv-msg hidden' });
    const stage = h('div', { class: 'tv-stage' }, video, canvas, load, msg, osd);
    const logo = h('div', { class: 'tv-logo-slot' });
    const nm = h('div', { class: 'tv-pl-name' }), grp = h('div', { class: 'tv-pl-grp' });
    const star = h('button', { class: 'tv-bt tv-star', 'aria-label': 'favorit', html: ic('star', '') });
    const pip = h('button', { class: 'tv-bt', 'aria-label': 'imagine în imagine', html: ic('pip', '') });
    const fs = h('button', { class: 'tv-bt', 'aria-label': 'ecran complet', html: ic('fullscreen', '') });
    if (!document.pictureInPictureEnabled) pip.classList.add('hidden');
    const bar = h('div', { class: 'tv-bar' },
      h('div', { class: 'tv-info' }, logo, h('div', {}, nm, grp)), star, pip, fs);
    const back = h('button', { class: 'round tv-back', 'aria-label': 'înapoi', html: ic('back', ''), onclick: () => close() });
    el.append(stage, bar, back);

    const P_ = TV.player = { el, video, canvas, osd, osdB, osdS, load, msg, logo, nm, grp, star, fs, pip,
      hls: null, gen: 0, esec: false, t12: 0, tSkip: 0, tOsd: 0, tBar: 0, raf: 0 };

    video.addEventListener('playing', () => {
      clearTimeout(P_.t12); clearInterval(P_.tSkip); P_.esec = false;
      load.classList.add('hidden'); msg.classList.add('hidden');
      audio.pause();                 // muzica se oprește când pornește televizorul
      m2OpresteAltele('tv');
    });
    video.addEventListener('waiting', () => load.classList.remove('hidden'));
    video.addEventListener('canplay', () => load.classList.add('hidden'));
    video.addEventListener('error', () => { if (video.currentSrc) tvEsec(); });

    // gesturi: glisare sus/jos = canal; atingere = bara
    let g = null;
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.tv-bar, .tv-back, .tv-msg')) return;
      g = { x: e.clientX, y: e.clientY, t: Date.now(), done: false };
    });
    el.addEventListener('pointermove', e => {
      if (!g || g.done) return;
      const dy = e.clientY - g.y;
      if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(e.clientX - g.x)) { g.done = true; tvSchimba(dy < 0 ? 1 : -1); }
    });
    const gataGest = () => { g = null; };
    el.addEventListener('pointercancel', gataGest);
    el.addEventListener('pointerup', e => {
      if (!g) return;
      const atins = !g.done && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 12 && Date.now() - g.t < 500;
      g = null;
      if (atins) tvBara();
    });
    // tastatură: săgeți = canal, spațiu = pauză
    TV.kd = e => {
      if (!TV.player) return;
      if (e.key === 'ArrowUp') tvSchimba(1);
      else if (e.key === 'ArrowDown') tvSchimba(-1);
      else if (e.key === ' ') { e.preventDefault(); if (video.paused) video.play().catch(() => {}); else video.pause(); }
    };
    document.addEventListener('keydown', TV.kd);

    star.addEventListener('click', e => {
      e.stopPropagation();
      const c = TV.lista[TV.idx];
      if (!c) return;
      tvComutaFav(c);
      tvAfiseazaStea(c);
      star.classList.remove('spin'); void star.offsetWidth; star.classList.add('spin');
    });
    pip.addEventListener('click', e => { e.stopPropagation(); tvPip(); });
    fs.addEventListener('click', e => { e.stopPropagation(); tvEcran(); });
    bar.addEventListener('click', e => e.stopPropagation());
  }, 'tv-layer');
  strat._onclose = tvInchide;
}
function tvAfiseazaStea(c) { if (TV.player) TV.player.star.classList.toggle('on', tvEsteFav(c)); }
function tvAfiseaza(c) {
  const P_ = TV.player;
  P_.logo.replaceChildren(m2Logo(c.logo, c.name, 'm2-logo tv-pl-logo'));
  P_.nm.textContent = c.name;
  P_.grp.textContent = c.group || 'canal live';
  tvAfiseazaStea(c);
  P_.osdB.textContent = String(TV.idx + 1);
  P_.osdS.textContent = c.name;
  P_.osd.classList.add('on');
  clearTimeout(P_.tOsd);
  P_.tOsd = setTimeout(() => P_.osd.classList.remove('on'), 2600);
}
function tvPorneste(efect) {
  const P_ = TV.player;
  const c = TV.lista[TV.idx];
  if (!P_ || !c) return;
  prefs.tv_ultim = c;
  prefs.tv_recente = [{ name: c.name, url: c.url, logo: c.logo, group: c.group }, ...(prefs.tv_recente || []).filter(x => x.url !== c.url)].slice(0, 16);
  savePrefs();
  tvAfiseaza(c);
  if (efect) tvStatic(300);
  tvMedia(c);
  tvSursa(c);
}
function tvSchimba(d) {
  if (!TV.player || !TV.lista.length) return;
  TV.idx = (TV.idx + d + TV.lista.length) % TV.lista.length;
  tvPorneste(true);
}
// zgomot de televizor pe canvas, 300 ms
function tvStatic(ms) {
  const P_ = TV.player;
  if (!P_) return;
  const cv = P_.canvas, cx = cv.getContext('2d');
  const t0 = performance.now();
  cancelAnimationFrame(P_.raf);
  cv.style.opacity = '1';
  const deseneaza = () => {
    if (!TV.player || TV.player !== P_) return;
    const img = cx.createImageData(cv.width, cv.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    cx.putImageData(img, 0, 0);
    if (performance.now() - t0 < ms) P_.raf = requestAnimationFrame(deseneaza);
    else cv.style.opacity = '0';
  };
  P_.raf = requestAnimationFrame(deseneaza);
}
function tvSursa(c) {
  const P_ = TV.player, v = P_.video, gen = ++P_.gen;
  tvCurataHls();
  clearTimeout(P_.t12); clearInterval(P_.tSkip);
  P_.esec = false;
  P_.msg.classList.add('hidden');
  P_.load.classList.remove('hidden');
  v.pause(); v.removeAttribute('src'); v.load();
  P_.t12 = setTimeout(() => { if (gen === P_.gen) tvEsec(); }, 12000);
  if (/m3u8/i.test(c.url)) {
    const src = '/api/hls?url=' + encodeURIComponent(c.url);
    if (v.canPlayType('application/vnd.apple.mpegurl')) v.src = src;
    else m2Script('vendor/hls.min.js', 'Hls').then(() => {
      if (gen !== P_.gen) return;
      if (!window.Hls || !window.Hls.isSupported()) throw new Error('redarea HLS nu e suportată.');
      const hls = new window.Hls();
      P_.hls = hls;
      hls.on(window.Hls.Events.ERROR, (_, d) => { if (d.fatal && gen === P_.gen) tvEsec(); });
      hls.loadSource(src);
      hls.attachMedia(v);
    }).catch(() => { if (gen === P_.gen) tvEsec(); });
  } else {
    v.src = '/api/pipe?url=' + encodeURIComponent(c.url);
  }
  v.play().catch(() => {});
}
function tvCurataHls() {
  const P_ = TV.player;
  if (P_ && P_.hls) { try { P_.hls.destroy(); } catch { /* ignorat */ } P_.hls = null; }
}
// canal care nu răspunde: mesaj + trecere automată după 3 s
function tvEsec() {
  const P_ = TV.player;
  if (!P_ || P_.esec) return;
  P_.esec = true;
  clearTimeout(P_.t12);
  tvCurataHls();
  P_.video.pause();
  P_.load.classList.add('hidden');
  let n = 3;
  const sub = h('div', { class: 'tv-msg-s' }, 'trec la următorul în 3 s');
  P_.msg.replaceChildren(
    h('div', { class: 'tv-msg-t' }, 'canalul nu răspunde acum'),
    sub,
    h('div', { class: 'tv-msg-b' },
      h('button', { class: 'btn acc', onclick: () => tvPorneste(false) }, 'încearcă din nou'),
      h('button', { class: 'btn', onclick: () => { clearInterval(P_.tSkip); P_.esec = false; P_.msg.classList.add('hidden'); } }, 'rămân aici')));
  P_.msg.classList.remove('hidden');
  clearInterval(P_.tSkip);
  P_.tSkip = setInterval(() => {
    n--;
    if (n <= 0) { clearInterval(P_.tSkip); tvSchimba(1); return; }
    sub.textContent = 'trec la următorul în ' + n + ' s';
  }, 1000);
}
function tvBara(forta) {
  const P_ = TV.player;
  if (!P_) return;
  const on = typeof forta === 'boolean' ? forta : !P_.el.classList.contains('bar-on');
  P_.el.classList.toggle('bar-on', on);
  clearTimeout(P_.tBar);
  if (on) P_.tBar = setTimeout(() => P_.el.classList.remove('bar-on'), 5000);
}
async function tvEcran() {
  const P_ = TV.player;
  if (!P_) return;
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    await P_.el.requestFullscreen();
  } catch { return toast('ecranul complet nu e disponibil.'); }
  try { await screen.orientation.lock('landscape'); } catch { /* telefonul nu permite blocarea orientării */ }
}
async function tvPip() {
  const P_ = TV.player;
  if (!P_) return;
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await P_.video.requestPictureInPicture();
  } catch { toast('imaginea în imagine nu e disponibilă.'); }
}
function tvMedia(c) {
  if (!('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;
  TV.ms = true;
  if ('MediaMetadata' in window) ms.metadata = new MediaMetadata({ title: c.name, artist: 'Televizor', album: c.group || 'live' });
  try {
    ms.setActionHandler('play', () => TV.player && TV.player.video.play().catch(() => {}));
    ms.setActionHandler('pause', () => TV.player && TV.player.video.pause());
    ms.setActionHandler('nexttrack', () => tvSchimba(1));
    ms.setActionHandler('previoustrack', () => tvSchimba(-1));
  } catch { /* nu sunt suportate toate acțiunile */ }
}
function tvMediaOff() {
  if (!TV.ms || !('mediaSession' in navigator)) return;
  TV.ms = false;
  try {
    navigator.mediaSession.metadata = null;
    for (const a of ['play', 'pause', 'nexttrack', 'previoustrack']) navigator.mediaSession.setActionHandler(a, null);
  } catch { /* ignorat */ }
}
function tvInchide() {
  const P_ = TV.player;
  if (!P_) return;
  tvCurataHls();
  clearTimeout(P_.t12); clearInterval(P_.tSkip); clearTimeout(P_.tOsd); clearTimeout(P_.tBar); cancelAnimationFrame(P_.raf);
  P_.video.pause(); P_.video.removeAttribute('src'); P_.video.load();
  document.removeEventListener('keydown', TV.kd);
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  TV.player = null;
  tvMediaOff();
}

register({
  id: 'tv', name: 'Televizor', icon: 'tv', color: '#2b5797',
  build(el, st) {
    TV.favBox = h('div', { class: 'tv-grid' });
    TV.pg = TV_SURSE.map(src => ({ src, box: h('div', { class: 'tv-grid' }), loaded: false, busy: false }));
    const pages = TV.pg.map(pg => ({
      title: pg.src.titlu, el: pg.box,
      onShow: () => { if (!pg.loaded && !pg.busy) tvIncarca(pg, false); },
    }));
    pages.push({ title: 'favorite', el: TV.favBox, onShow: () => { TV.cur = null; tvFavRand(); } });
    TV.recBox = h('div', { class: 'tv-grid' });
    pages.push({ title: 'recente', el: TV.recBox, onShow: () => { TV.cur = null; tvRecenteRand(); } });
    const cs = tvCautaUI();
    pages.push({ title: 'caută', el: cs.el, onShow: () => { TV.cur = null; tvToate().catch(() => {}); } });
    const pv = pivot('TELEVIZOR', pages);
    el.append(pv, appbar([
      { icon: 'refresh', label: 'reîmprospătează', run: () => { if (TV.cur) tvIncarca(TV.cur, true); else tvFavRand(); } },
      { icon: 'shuffle', label: 'surpriză', run: async () => { try { const t = await tvToate(); const l = t.filter(c => c.url); tvDeschide(l, Math.floor(Math.random() * l.length)); } catch (e) { toast(m2Mesaj(e)); } } },
      { icon: 'play', label: 'ultimul canal', run: () => { const c = prefs.tv_ultim; if (c) tvDeschide([c], 0); else toast('nu ai văzut încă niciun canal.'); } },
    ]));
  },
  show(el) {
    el.classList.remove('m2-paused');
    if (TV.pg[0] && !TV.pg[0].loaded && !TV.pg[0].busy) tvIncarca(TV.pg[0], false);
    tvFavRand();
  },
  hide(el) {
    el.classList.add('m2-paused');
    if (TV.player) TV.player.video.pause();
  },
  kill() { tvInchide(); },
  live(L) {
    const c = prefs.tv_ultim, fav = tvFav().slice(0, 3);
    const key = (c ? c.url : '') + '|' + fav.map(f => f.url).join(',') + '|' + L.size;
    if (L._k === key) return;
    L._k = key;
    L.hasBack = false;
    if (!c) {
      L.front.replaceChildren(h('div', { class: 'mid' }, 'televizor'), h('div', { class: 'small' }, 'alege un canal'));
      return;
    }
    const play = (ch, lista) => e => { e.stopPropagation(); vibrate && vibrate(15); tvDeschide(lista || [ch], lista ? lista.indexOf(ch) : 0); };
    const btnPlay = h('button', { class: 'm2-wb', 'aria-label': 'pornește canalul', onclick: play(c), html: ic('play', '') });
    if (L.size === 's') { L.front.replaceChildren(h('div', { class: 'tv-tfront' }, m2Logo(c.logo, c.name, 'm2-logo tv-tile-logo'))); return; }
    if (L.size === 'w') {
      const chans = fav.map(f => h('button', { class: 'm2-wchan', 'aria-label': f.name, onclick: play(f, fav) }, m2Logo(f.logo, f.name, 'm2-logo')));
      L.front.replaceChildren(h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', width: '100%', height: '100%', padding: '10px 12px 26px', boxSizing: 'border-box' } },
        h('div', { style: { width: '34%', flex: 'none' } }, m2Logo(c.logo, c.name, 'm2-logo tv-tile-logo')),
        h('div', { style: { flex: 1, minWidth: 0, display: 'grid', gap: '6px' } },
          h('span', { class: 'tv-live' }, h('i'), 'ultimul canal'),
          h('div', { class: 'm2-wt' }, c.name),
          h('div', { class: 'm2-wrow', style: { justifyContent: 'flex-start' } }, btnPlay, ...chans))));
      return;
    }
    L.front.replaceChildren(h('div', { class: 'm2-wcol' }, m2Logo(c.logo, c.name, 'm2-logo tv-tile-logo'), h('div', { class: 'm2-wt' }, c.name), h('div', { class: 'm2-wrow' }, btnPlay)));
  },
});

// =====================================================================
// PODCASTURI — iTunes (căutare, top) + RSS (episoade), redare cu <audio> propriu
// =====================================================================
const POD_TOP = 'https://itunes.apple.com/ro/rss/toppodcasts/limit=50/json';
const POD_VIT = [0.8, 1, 1.25, 1.5, 1.75, 2];
const POD = { feeds: new Map(), top: null, topBusy: false, show: null, ep: null, layer: null, ui: null, drag: null, tick: 0, somn: null, lastSave: 0, pg: {}, cauta: null };
const podAud = new Audio();
podAud.preload = 'metadata';
POD.viteza = prefs.podcast_viteza || 1;

const podAbon = () => prefs.podcast_abon || [];
const podEsteAbon = feed => podAbon().some(a => a.feed === feed);
function podComutaAbon(s) {
  const a = podAbon();
  prefs.podcast_abon = podEsteAbon(s.feed)
    ? a.filter(x => x.feed !== s.feed)
    : [...a, { feed: s.feed, titlu: s.titlu, autor: s.autor || '', art: s.art || '' }];
  savePrefs();
}
const podPoz = url => ((prefs.podcast_pos || {})[url]) || 0;
const podGata = url => !!((prefs.podcast_gata || {})[url]);
const podVazut = () => prefs.podcast_vazut || Date.now();
const podNou = feed => {
  const f = POD.feeds.get(feed);
  if (!f) return 0;
  const v = podVazut();
  return f.v.eps.filter(e => e.data > v).length;
};
function podDur(s) {
  s = String(s || '').trim();
  if (!s) return 0;
  if (s.includes(':')) return s.split(':').reduce((a, x) => a * 60 + (+x || 0), 0);
  return Math.round(+s) || 0;
}
function podText(s) {
  return new DOMParser().parseFromString(String(s || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
}
function podParse(txt) {
  const doc = new DOMParser().parseFromString(txt, 'text/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('feedul nu se poate citi.');
  const ch = doc.getElementsByTagName('channel')[0] || doc.documentElement;
  const kid = (n, nume) => [...n.children].find(c => c.localName === nume);
  const tx = (n, nume) => { const c = kid(n, nume); return c ? c.textContent.trim() : ''; };
  const imgIt = [...ch.children].find(c => c.localName === 'image' && c.getAttribute('href'));
  const imgRss = kid(kid(ch, 'image') || ch, 'url');
  const show = {
    titlu: tx(ch, 'title'),
    autor: tx(ch, 'author'),
    descriere: podText(tx(ch, 'summary') || tx(ch, 'description')),
    art: (imgIt && imgIt.getAttribute('href')) || (imgRss && imgRss.textContent.trim()) || '',
  };
  const eps = [];
  for (const it of doc.getElementsByTagName('item')) {
    const enc = kid(it, 'enclosure');
    const url = enc && enc.getAttribute('url');
    if (!url || !/^https?:\/\//i.test(url)) continue;
    eps.push({
      titlu: tx(it, 'title') || 'episod fără titlu',
      url,
      dur: podDur(tx(it, 'duration')),
      data: Date.parse(tx(it, 'pubDate')) || 0,
    });
  }
  eps.sort((a, b) => b.data - a.data);
  return { show, eps: eps.slice(0, 300) };
}
async function podFeed(url, forta) {
  const c = POD.feeds.get(url);
  if (!forta && c && Date.now() - c.t < 10 * 60 * 1000) return c.v;
  const v = podParse(await m2Txt(url));
  POD.feeds.set(url, { t: Date.now(), v });
  return v;
}
async function podFeedDe(id) {
  const j = JSON.parse(await m2Txt('https://itunes.apple.com/lookup?id=' + encodeURIComponent(id) + '&country=ro'));
  const r = (j.results || [])[0];
  if (!r || !r.feedUrl) throw new Error('podcastul nu are adresă de feed.');
  return r.feedUrl;
}
async function podBusca(q) {
  const j = JSON.parse(await m2Txt('https://itunes.apple.com/search?media=podcast&country=RO&limit=30&term=' + encodeURIComponent(q)));
  return (j.results || []).filter(r => r.feedUrl).map(r => ({
    id: String(r.collectionId), titlu: r.collectionName || 'fără nume', autor: r.artistName || '',
    art: r.artworkUrl600 || r.artworkUrl100 || '', feed: r.feedUrl,
  }));
}
async function podTopIncarca(forta) {
  const pg = POD.pg.top;
  if (POD.topBusy || (!forta && POD.top)) return;
  POD.topBusy = true;
  pg.box.replaceChildren(anim.dots());
  try {
    const j = JSON.parse(await m2Txt(POD_TOP));
    const intrari = (j.feed && j.feed.entry) || [];
    const ids = intrari.map(e => e.id.attributes['im:id']);
    const feeds = {};
    try {
      const lk = JSON.parse(await m2Txt('https://itunes.apple.com/lookup?id=' + ids.join(',') + '&country=ro'));
      for (const r of lk.results || []) if (r.feedUrl) feeds[String(r.collectionId)] = r.feedUrl;
    } catch { /* feedurile se iau pe rând, la deschidere */ }
    POD.top = intrari.map(e => {
      const id = e.id.attributes['im:id'];
      const im = Array.isArray(e['im:image']) ? e['im:image'] : [];
      return {
        id, titlu: e['im:name'].label, autor: e['im:artist'] ? e['im:artist'].label : '',
        art: im.length ? im[im.length - 1].label : '', feed: feeds[id] || '',
      };
    });
    pg.box.replaceChildren(...POD.top.map(s => podRand(s, '')));
    anim.stagger(pg.box);
  } catch (e) {
    pg.box.replaceChildren(m2Eroare(e, () => podTopIncarca(true)));
  } finally { POD.topBusy = false; }
}
function podRand(s, extra) {
  return h('button', { class: 'item', onclick: () => podPagina(s) },
    m2Logo(s.art, s.titlu, 'sq m2-logo'),
    h('span', { class: 'tx' },
      h('div', { class: 't1' }, s.titlu),
      h('div', { class: 't2' }, [s.autor, extra].filter(Boolean).join(' · '))));
}
function podEpRand(ep, show) {
  const pos = podPoz(ep.url), gata = podGata(ep.url);
  const pct = ep.dur && pos && !gata ? Math.min(1, pos / ep.dur) : (gata ? 1 : 0);
  const info = [m2Data(ep.data), ep.dur ? m2T(ep.dur) : ''].filter(Boolean).join(' · ');
  return h('button', { class: 'item pod-ep', onclick: () => podRedă(ep, show) },
    m2Logo(show.art, show.titlu, 'sq m2-logo'),
    h('span', { class: 'tx' },
      h('div', { class: 't1' }, ep.titlu),
      h('div', { class: 't2' }, h('span', {}, info), gata ? h('span', { html: ic('check', 'pod-ic') }) : null),
      h('div', { class: 'pod-bar' }, h('i', { style: { transform: `scaleX(${pct})` } }))));
}
function podAbonRand() {
  const box = POD.pg.abon;
  if (!box) return;
  const lista = podAbon();
  if (!lista.length) {
    const rec = h('div');
    const fill = () => {
      if (!POD.top || !POD.top.length) return;
      rec.replaceChildren(h('h4', { style: { margin: '14px 0 6px' } }, 'recomandate pentru tine'), ...POD.top.slice(0, 8).map(x => podRand(x, '')));
      anim.stagger(rec);
    };
    box.replaceChildren(emptyState({ icon: 'mic2', color: '#8e44ad', title: 'niciun abonament încă', text: 'abonează-te la un podcast și episoadele noi apar aici.', action: { label: 'caută un podcast', run: () => { const pv = box.closest('.pv-pages'); if (pv && pv.go) pv.go(2); } } }), rec);
    if (POD.top) fill();
    else podTopIncarca(false).then(() => { if (box.contains(rec)) fill(); });
    return;
  }
  const rows = lista.map(s => podRand(s, ''));
  box.replaceChildren(...rows);
  anim.stagger(box);
  lista.forEach(async (s, i) => {
    try { await podFeed(s.feed, false); } catch { return; }
    const n = podNou(s.feed);
    const t2 = rows[i] && rows[i].querySelector('.t2');
    if (t2 && n) t2.textContent = [s.autor, n === 1 ? '1 episod nou' : n + ' episoade noi'].filter(Boolean).join(' · ');
  });
}
function podIncRand() {
  const box = POD.pg.inc;
  if (!box) return;
  const info = prefs.podcast_info || {};
  const lista = Object.entries(info).filter(([u]) => podPoz(u) > 3 && !podGata(u)).reverse();
  if (!lista.length) { box.replaceChildren(emptyState({ icon: 'play', color: '#8e44ad', title: 'nimic în curs', text: 'episoadele pe care le începi apar aici, cu locul unde ai rămas.' })); return; }
  box.replaceChildren(...lista.map(([url, i]) => podEpRand({ url, titlu: i.titlu, dur: i.dur, data: i.data, show: i.show, art: i.art }, { titlu: i.show, art: i.art })));
  anim.stagger(box);
}

// pagina unui podcast (strat peste aplicație)
function podPagina(s) {
  layer((el, close) => {
    const bg = h('div', { class: 'pod-bg', style: s.art ? { backgroundImage: m2Url(s.art) } : {} });
    const coperta = h('div', { class: 'pod-cover' }, s.art ? h('img', { src: s.art, alt: '' }) : h('span', { html: ic('mic2', '') }));
    const desc = h('div', { class: 'pod-desc' });
    const abon = h('button', { class: 'btn pod-sub' });
    const lista = h('div', { class: 'pod-eps' });
    const setAbon = () => {
      const on = !!s.feed && podEsteAbon(s.feed);
      abon.textContent = on ? 'abonat · apasă ca să renunți' : 'abonează-te';
      abon.classList.toggle('on', on);
    };
    abon.addEventListener('click', () => {
      if (!s.feed) return toast('se încarcă episoadele…');
      podComutaAbon(s);
      setAbon();
      anim.pop(abon);
    });
    const incarca = async forta => {
      lista.replaceChildren(anim.dots());
      try {
        if (!s.feed) s.feed = await podFeedDe(s.id);
        const f = await podFeed(s.feed, forta);
        if (!s.art && f.show.art) { s.art = f.show.art; bg.style.backgroundImage = m2Url(s.art); coperta.replaceChildren(h('img', { src: s.art, alt: '' })); }
        desc.textContent = f.show.descriere;
        setAbon();
        if (!f.eps.length) { lista.replaceChildren(h('div', { class: 'empty' }, 'feedul nu are episoade.')); return; }
        lista.replaceChildren(...f.eps.map(e => podEpRand(e, { titlu: s.titlu, art: s.art })));
        anim.stagger(lista);
      } catch (e) {
        lista.replaceChildren(m2Eroare(e, () => incarca(true)));
      }
    };
    el.append(h('div', { class: 'pod-page' }, bg,
      h('div', { class: 'app-body pod-body' },
        coperta,
        h('div', { class: 'pod-t' }, s.titlu),
        h('div', { class: 'pod-a' }, s.autor || ''),
        abon, desc, lista)),
    appbar([
      { icon: 'back', label: 'înapoi', run: close },
      { icon: 'play', label: 'redare', run: () => (POD.ep ? podArata() : toast('niciun episod nu e pornit încă.')) },
    ]));
    setAbon();
    incarca(false);
  });
}

// redare: pornește episodul, reia de la poziția salvată
function podRedă(ep, show, quiet) {
  if (!ep || !ep.url) return;
  if (!POD.ep || POD.ep.url !== ep.url) {
    podSalveazaPoz(true);
    POD.ep = { ...ep, show: show.titlu || '', art: show.art || '' };
    POD.show = show;
    podInfo(POD.ep);
    podAud.pause();
    podAud.src = '/api/pipe?url=' + encodeURIComponent(ep.url);
    podAud.playbackRate = POD.viteza;
    podAud.addEventListener('loadedmetadata', () => {
      const p = podPoz(ep.url);
      if (p > 3 && p < (podAud.duration || 0) - 5) podAud.currentTime = p;
    }, { once: true });
  }
  podAud.play().catch(() => toast('episodul nu răspunde acum.'));
  if (!quiet) podArata();
  podMedia();
}
function podInfo(ep) {
  prefs.podcast_info = prefs.podcast_info || {};
  prefs.podcast_info[ep.url] = { titlu: ep.titlu, dur: ep.dur, show: ep.show, art: ep.art, data: ep.data };
  const ks = Object.keys(prefs.podcast_info);
  if (ks.length > 80) delete prefs.podcast_info[ks[0]];
  prefs.podcast_ultim = { url: ep.url, titlu: ep.titlu, show: ep.show, art: ep.art, dur: ep.dur, data: ep.data };
  savePrefs();
}
function podSalveazaPoz(forta) {
  const e = POD.ep;
  if (!e || !isFinite(podAud.duration)) return;
  if (!forta && Date.now() - POD.lastSave < 4000) return;
  POD.lastSave = Date.now();
  prefs.podcast_pos = prefs.podcast_pos || {};
  prefs.podcast_pos[e.url] = Math.floor(podAud.currentTime);
  savePrefs();
}
function podMarcheazaGata() {
  const e = POD.ep, d = podAud.duration;
  if (!e || !d || !isFinite(d) || podAud.currentTime < d * 0.95) return;
  prefs.podcast_gata = prefs.podcast_gata || {};
  prefs.podcast_gata[e.url] = true;
  prefs.podcast_pos = prefs.podcast_pos || {};
  prefs.podcast_pos[e.url] = 0;
  savePrefs();
}
function podMedia() {
  if (!('mediaSession' in navigator) || !POD.ep) return;
  const e = POD.ep, ms = navigator.mediaSession;
  if ('MediaMetadata' in window) {
    ms.metadata = new MediaMetadata({
      title: e.titlu, artist: e.show || 'Podcast', album: 'Podcasturi',
      artwork: e.art ? [{ src: e.art, sizes: '600x600', type: 'image/jpeg' }] : [],
    });
  }
  try {
    ms.setActionHandler('play', () => podAud.play().catch(() => {}));
    ms.setActionHandler('pause', () => podAud.pause());
    ms.setActionHandler('seekbackward', d => { podAud.currentTime = Math.max(0, podAud.currentTime - (d.seekOffset || 15)); });
    ms.setActionHandler('seekforward', d => { podAud.currentTime = Math.min(podAud.duration || 1e9, podAud.currentTime + (d.seekOffset || 30)); });
    ms.setActionHandler('seekto', d => { if (d.seekTime != null) podAud.currentTime = d.seekTime; });
  } catch { /* acțiuni nesuportate */ }
}

// ----- player mare -----
function podArata() {
  if (!POD.ep) return;
  if (POD.layer && POD.layer.isConnected) return;
  POD.layer = layer((el, close) => {
    const bg = h('div', { class: 'pod-bg' });
    const coperta = h('div', { class: 'pod-cover respira' });
    const tit = h('div', { class: 'pod-pl-t clip' });
    const sub = h('div', { class: 'pod-pl-s' });
    const fill = h('i'), knob = h('b');
    const prog = h('div', { class: 'pod-prog', 'aria-label': 'derulare' }, h('div', { class: 'pod-track' }, fill, knob));
    const tCur = h('span', {}), tDur = h('span', {});
    const play = h('button', { class: 'pod-big', 'aria-label': 'redare sau pauză', onclick: () => (podAud.paused ? podAud.play().catch(() => {}) : podAud.pause()) });
    const inapoi = h('button', { class: 'pod-side', onclick: () => { podAud.currentTime = Math.max(0, podAud.currentTime - 15); podUI(); } }, '−15');
    const inainte = h('button', { class: 'pod-side', onclick: () => { podAud.currentTime = Math.min(podAud.duration || 1e9, podAud.currentTime + 30); podUI(); } }, '+30');
    const viteze = POD_VIT.map(v => h('button', { class: 'pod-chip', onclick: () => {
      POD.viteza = v; podAud.playbackRate = v; prefs.podcast_viteza = v; savePrefs(); podUI();
    } }, String(v).replace('.', ',') + '×'));
    const somn = [[15, '15 min'], [30, '30 min'], [60, '60 min'], ['ep', 'sfârșitul episodului'], [0, 'oprit']].map(([m, n]) => h('button', {
      class: 'pod-chip', onclick: () => podSomn(m),
    }, n));
    const lblSomn = h('div', { class: 'pod-lbl' });

    // bara de progres: glisare cu degetul
    const pct = e => { const r = prog.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
    prog.addEventListener('pointerdown', e => { prog.setPointerCapture(e.pointerId); POD.drag = pct(e); podUI(); });
    prog.addEventListener('pointermove', e => { if (POD.drag != null) { POD.drag = pct(e); podUI(); } });
    const fineDrag = e => {
      if (POD.drag == null) return;
      const d = podAud.duration;
      if (e.type === 'pointerup' && d && isFinite(d)) podAud.currentTime = POD.drag * d;
      POD.drag = null; podUI();
    };
    prog.addEventListener('pointerup', fineDrag);
    prog.addEventListener('pointercancel', fineDrag);

    POD.ui = { el, bg, coperta, tit, sub, fill, knob, tCur, tDur, play, viteze, somn, lblSomn, art: null };
    el.append(h('div', { class: 'pod-page' }, bg,
      h('div', { class: 'pod-pl-body' },
        coperta, tit, sub, prog,
        h('div', { class: 'pod-times' }, tCur, tDur),
        h('div', { class: 'pod-ctl' }, inapoi, play, inainte),
        h('div', { class: 'pod-chips' }, ...viteze),
        h('div', { class: 'pod-lbl' }, 'temporizator de somn'),
        h('div', { class: 'pod-chips' }, ...somn),
        lblSomn)),
    appbar([
      { icon: 'back', label: 'înapoi', run: close },
      { icon: 'globe', label: 'podcastul', run: () => { if (POD.show) podPagina(POD.show); } },
    ]));
  }, 'pod-layer');
  POD.layer._onclose = () => { POD.ui = null; POD.layer = null; };
  podUI();
}
function podSomn(m) {
  if (m === 0) POD.somn = null;
  else if (m === 'ep') POD.somn = { ep: true, m };
  else POD.somn = { fin: Date.now() + m * 60000, m };
  podAud.volume = 1;
  if (POD.somn && !POD.tick) POD.tick = setInterval(podTick, 1000);
  if (!POD.somn && POD.tick) { clearInterval(POD.tick); POD.tick = 0; }
  podUI();
}
function podTick() {
  const s = POD.somn;
  if (s && !s.ep) {
    const r = s.fin - Date.now();
    if (r <= 0) {
      podAud.pause(); POD.somn = null; podAud.volume = 1;
      clearInterval(POD.tick); POD.tick = 0;
      toast('somnul: redarea s-a oprit.');
    } else if (r < 10000) podAud.volume = Math.max(0.05, r / 10000);
  }
  podUI();
}
function podUI() {
  const U = POD.ui, e = POD.ep;
  if (!U || !e || !U.el.isConnected) return;
  if (U.art !== e.art) {
    U.art = e.art;
    U.bg.style.backgroundImage = e.art ? m2Url(e.art) : '';
    U.coperta.replaceChildren(e.art ? h('img', { src: e.art, alt: '' }) : h('span', { html: ic('mic2', '') }));
  }
  U.tit.textContent = e.titlu;
  U.sub.textContent = e.show || '';
  const d = isFinite(podAud.duration) && podAud.duration ? podAud.duration : (e.dur || 0);
  const t = podAud.currentTime || 0;
  const f = POD.drag != null ? POD.drag : (d ? Math.min(1, t / d) : 0);
  U.fill.style.width = (f * 100) + '%';
  U.knob.style.left = (f * 100) + '%';
  U.tCur.textContent = m2T(POD.drag != null ? f * d : t);
  U.tDur.textContent = d ? '−' + m2T(Math.max(0, d - t)) : m2T(e.dur);
  U.play.innerHTML = ic(podAud.paused ? 'play' : 'pause', '');
  U.coperta.classList.toggle('pauza', podAud.paused);
  U.viteze.forEach((b, i) => b.classList.toggle('on', POD_VIT[i] === POD.viteza));
  U.somn.forEach((b, i) => {
    const m = [15, 30, 60, 'ep', 0][i];
    b.classList.toggle('on', POD.somn ? POD.somn.m === m : m === 0);
  });
  U.lblSomn.textContent = POD.somn
    ? (POD.somn.ep ? 'se oprește la sfârșitul episodului' : 'se oprește peste ' + m2T((POD.somn.fin - Date.now()) / 1000))
    : '';
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = podAud.paused ? 'paused' : 'playing';
}

podAud.addEventListener('play', () => {
  audio.pause();                  // muzica se oprește
  m2OpresteAltele('pod');
  podUI();
  m2Refresh('podcast');
});
podAud.addEventListener('pause', () => { podSalveazaPoz(true); podMarcheazaGata(); podUI(); m2Refresh('podcast'); });
podAud.addEventListener('timeupdate', () => { podSalveazaPoz(false); podUI(); });
podAud.addEventListener('ended', () => {
  const e = POD.ep;
  if (e) {
    prefs.podcast_gata = prefs.podcast_gata || {};
    prefs.podcast_gata[e.url] = true;
    prefs.podcast_pos = prefs.podcast_pos || {};
    prefs.podcast_pos[e.url] = 0;
    savePrefs();
  }
  if (POD.somn && POD.somn.ep) { POD.somn = null; clearInterval(POD.tick); POD.tick = 0; }
  podUI();
});
podAud.addEventListener('error', () => { if (POD.ep && podAud.currentSrc) toast('episodul nu răspunde acum.'); });
podAud.addEventListener('loadedmetadata', () => podUI());
// muzica pornită oprește podcastul (ca radioul din lume.js)
audio.addEventListener('play', () => {
  if (POD.ep) podAud.pause();
  if (TV.player) TV.player.video.pause();
});

register({
  id: 'podcast', name: 'Podcasturi', icon: 'mic2', color: '#8e44ad',
  build(el, st) {
    POD.pg.abon = h('div');
    POD.pg.top = { box: h('div') };
    POD.pg.inc = h('div');
    const inp = h('input', { class: 'field', placeholder: 'nume podcast', spellcheck: 'false', autocapitalize: 'none', enterkeyhint: 'search' });
    const res = h('div');
    const caut = async () => {
      const q = inp.value.trim();
      if (!q) return;
      res.replaceChildren(anim.dots());
      try {
        const lista = await podBusca(q);
        res.replaceChildren(...(lista.length ? lista.map(s => podRand(s, '')) : [h('div', { class: 'empty' }, 'niciun podcast cu numele acesta.')]));
        anim.stagger(res);
      } catch (e) { res.replaceChildren(m2Eroare(e, () => caut())); }
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') caut(); });
    const cautaBox = h('div', {}, h('div', { class: 'pod-srch' }, inp, h('button', { class: 'btn acc', onclick: () => caut() }, 'caută')), res);
    const pv = pivot('PODCASTURI', [
      { title: 'abonamente', el: POD.pg.abon, onShow: () => podAbonRand() },
      { title: 'top', el: POD.pg.top.box, onShow: () => podTopIncarca(false) },
      { title: 'caută', el: cautaBox },
      { title: 'în curs', el: POD.pg.inc, onShow: () => podIncRand() },
    ]);
    el.append(pv, appbar([
      { icon: 'refresh', label: 'reîmprospătează', run: () => { podAbonRand(); podTopIncarca(true); podIncRand(); } },
      { icon: 'play', label: 'redare', run: () => (POD.ep ? podArata() : toast('niciun episod nu e pornit încă.')) },
    ]));
  },
  show(el) {
    el.classList.remove('m2-paused');
    podAbonRand();
  },
  hide(el) {
    el.classList.add('m2-paused');
    prefs.podcast_vazut = Date.now(); // „nou” = episoade apărute de la ultima ieșire
    savePrefs();
    podSalveazaPoz(true);
  },
  kill() {
    podSalveazaPoz(true);
    podAud.pause();
    if (POD.tick) { clearInterval(POD.tick); POD.tick = 0; }
    POD.somn = null;
  },
  async live(L) {
    const u = prefs.podcast_ultim;
    if (!L._t || Date.now() - L._t > 180000) {
      L._t = Date.now();
      for (const s of podAbon().slice(0, 8)) { try { await podFeed(s.feed, false); } catch { /* ignorat */ } }
    }
    const nou = podAbon().reduce((n, s) => n + podNou(s.feed), 0);
    L.tile.querySelector('.badge').textContent = nou || '';
    const mine = !!(u && POD.ep && POD.ep.url === u.url);
    const playing = mine && !podAud.paused;
    const dur = u ? (mine && isFinite(podAud.duration) && podAud.duration ? podAud.duration : podDur(u.dur)) : 0;
    const pos = u ? (mine ? podAud.currentTime : podPoz(u.url)) : 0;
    const fr = dur ? Math.min(1, pos / dur) : 0;
    const key = (u ? u.url : '') + '|' + nou + '|' + L.size + '|' + playing + '|' + Math.round(fr * 100);
    if (L._k === key) return;
    L._k = key;
    if (!u) { L.front.replaceChildren(h('div', { class: 'mid' }, 'podcasturi'), h('div', { class: 'small' }, nou ? nou + ' episoade noi' : 'abonează-te la un podcast')); L.hasBack = false; return; }
    if (L.size === 's') { L.front.replaceChildren(h('div', { class: 'photo', style: u.art ? { backgroundImage: m2Url(u.art) } : {} })); L.hasBack = false; return; }
    const toggle = e => {
      e.stopPropagation(); vibrate(15);
      if (mine || (POD.ep && POD.ep.url === u.url)) { if (podAud.paused) podAud.play().catch(() => {}); else podAud.pause(); }
      else podRedă({ url: u.url, titlu: u.titlu, dur: u.dur, data: u.data }, { titlu: u.show, art: u.art }, true);
    };
    const back = e => { e.stopPropagation(); vibrate(10); if (POD.ep && POD.ep.url === u.url) podAud.currentTime = Math.max(0, podAud.currentTime - 15); else toast('pornește episodul întâi.'); };
    const bPlay = h('button', { class: 'm2-wb', 'aria-label': playing ? 'pauză' : 'redă', onclick: toggle, html: ic(playing ? 'pause' : 'play', '') });
    const bBack = h('button', { class: 'm2-wb', 'aria-label': 'înapoi 15 secunde', onclick: back, html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 3.5v4.2h4.2"/><text x="12" y="15.3" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-weight="600">15</text></svg>' });
    const bar = h('div', { class: 'm2-wbar' }, h('i', { style: { transform: `scaleX(${fr})` } }));
    const art = h('div', { class: 'photo', style: u.art ? { backgroundImage: m2Url(u.art), opacity: L.size === 'w' ? 1 : .55 } : {} });
    if (L.size === 'w') {
      L.front.replaceChildren(h('div', { style: { display: 'flex', gap: '12px', width: '100%', height: '100%', padding: '10px 12px 26px', boxSizing: 'border-box', alignItems: 'center' } },
        h('div', { style: { width: '38%', aspectRatio: '1', flex: 'none', position: 'relative', background: '#0003' } }, art),
        h('div', { style: { flex: 1, minWidth: 0, display: 'grid', gap: '6px' } },
          h('div', { class: 'small' }, u.show || 'podcast'), h('div', { class: 'm2-wt', style: { whiteSpace: 'normal', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' } }, u.titlu), bar,
          h('div', { class: 'm2-wrow', style: { justifyContent: 'flex-start' } }, bPlay, bBack))));
    } else {
      L.front.replaceChildren(art, h('div', { class: 'm2-wcol', style: { position: 'relative', justifyContent: 'flex-end', background: 'linear-gradient(transparent 30%,rgba(0,0,0,.75))' } },
        h('div', { class: 'm2-wt', style: { whiteSpace: 'normal', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', textShadow: '0 1px 5px #000' } }, u.titlu), bar,
        h('div', { class: 'm2-wrow' }, bPlay, bBack)));
    }
    L.back.replaceChildren(h('div', { class: 'small' }, u.show || ''),
      h('div', { class: 'mid' }, nou ? nou + (nou === 1 ? ' episod nou' : ' episoade noi') : 'niciun episod nou'));
    L.hasBack = true;
  },
});

// =====================================================================
// SUNETE — ambianță generată în Web Audio (fără fișiere)
// =====================================================================
const SN = { ctx: null, master: null, activ: new Map(), vol: {}, cards: {}, presets: [], ring: null, bg: null, bgI: 0, pre: null, fin: 0, total: 0, tT: 0, tI: 0 };
const snBuf = {};
function snCtx() {
  if (!SN.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    SN.ctx = new AC();
    SN.master = SN.ctx.createGain();
    SN.master.connect(SN.ctx.destination);
  }
  if (SN.ctx.state === 'suspended') SN.ctx.resume().catch(() => {});
  return SN.ctx;
}
// zgomote de 8 s, generate o singură dată: alb, roz (Paul Kellet), maro
function snRuido(tip) {
  if (snBuf[tip]) return snBuf[tip];
  const c = snCtx(), n = c.sampleRate * 8;
  const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  if (tip === 'alb') {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  } else if (tip === 'roz') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  }
  snBuf[tip] = b;
  return b;
}
function snFiltru(c, tip, f, q) { const b = c.createBiquadFilter(); b.type = tip; b.frequency.value = f; if (q) b.Q.value = q; return b; }
// buclă de zgomot prin lanț de filtre; întoarce nodul de volum și filtrele (pentru modulare)
function snBucla(c, tip, dest, st, filtre = [], vol = 1) {
  const s = c.createBufferSource();
  s.buffer = snRuido(tip); s.loop = true;
  const gn = c.createGain(); gn.gain.value = vol;
  let cur = s;
  const fl = filtre.map(f => { const b = snFiltru(c, f[0], f[1], f[2]); cur.connect(b); cur = b; return b; });
  cur.connect(gn); gn.connect(dest);
  s.start(0, Math.random() * 5);
  st.nodes.push(s, gn, ...fl);
  return { gn, fl };
}
// oscilator lent care modulează un parametru (volum, frecvență)
function snLfo(c, hz, adanc, tinta, st) {
  const o = c.createOscillator(), gn = c.createGain();
  o.frequency.value = hz; gn.gain.value = adanc;
  o.connect(gn); gn.connect(tinta); o.start();
  st.nodes.push(o, gn);
}
// eveniment aleatoriu repetat (picături, tunete, păsări…)
function snCiclu(st, min, max, fn) {
  const pas = () => {
    if (st.oprit) return;
    try { fn(); } catch { /* ignorat */ }
    st.tm = setTimeout(pas, (min + Math.random() * (max - min)) * 1000);
  };
  st.tm = setTimeout(pas, Math.random() * max * 1000);
}
function snPicatura(c, dest, f, dur, vol) {
  const t = c.currentTime, o = c.createOscillator(), gn = c.createGain();
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + dur);
  gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn); gn.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function snPocnet(c, dest, dur, f, vol) {
  const t = c.currentTime, s = c.createBufferSource();
  s.buffer = snRuido('alb');
  const fl = snFiltru(c, 'highpass', f), gn = c.createGain();
  gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(gn); gn.connect(dest);
  s.start(t, Math.random() * 7, dur + 0.02);
}
function snTunet(c, dest) {
  const t = c.currentTime, s = c.createBufferSource();
  s.buffer = snRuido('maro');
  const fl = snFiltru(c, 'lowpass', 200), gn = c.createGain();
  gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(1.2, t + 0.35); gn.gain.exponentialRampToValueAtTime(0.0001, t + 6);
  s.connect(fl); fl.connect(gn); gn.connect(dest);
  s.start(t, Math.random() * 6, 6.2);
}
function snCiocar(c, dest) {
  const n = 2 + Math.floor(Math.random() * 4), f0 = 2200 + Math.random() * 1800;
  let t = c.currentTime + 0.02;
  for (let i = 0; i < n; i++) {
    const o = c.createOscillator(), gn = c.createGain(), d = 0.08 + Math.random() * 0.1;
    o.frequency.setValueAtTime(f0 * (0.9 + Math.random() * 0.2), t);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.25 + Math.random() * 0.3), t + d);
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.12, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(gn); gn.connect(dest); o.start(t); o.stop(t + d + 0.02);
    t += d + 0.05 + Math.random() * 0.18;
  }
}
function snGreier(c, dest) {
  const t = c.currentTime + 0.02, o = c.createOscillator(), gn = c.createGain();
  const n = 6 + Math.floor(Math.random() * 8);
  o.frequency.value = 4400 + Math.random() * 200;
  gn.gain.setValueAtTime(0, t);
  for (let i = 0; i < n; i++) { const a = t + i * 0.05; gn.gain.setValueAtTime(0.15, a); gn.gain.setValueAtTime(0, a + 0.03); }
  o.connect(gn); gn.connect(dest); o.start(t); o.stop(t + n * 0.05 + 0.05);
}
function snTintit(c, dest) {
  const t = c.currentTime + 0.02, f = 2600 + Math.random() * 1600;
  for (const [m, a] of [[1, 0.08], [2.76, 0.04]]) {
    const o = c.createOscillator(), gn = c.createGain();
    o.frequency.value = f * m;
    gn.gain.setValueAtTime(a, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(gn); gn.connect(dest); o.start(t); o.stop(t + 0.65);
  }
}

// sunetele: nume, culoare, iconiță, volum implicit, animație CSS, generator
const SND = {
  ploaie: { nume: 'ploaie', col: '#2f6f9f', ico: 'sn_ploaie', vol: 0.5, anim: 'drops', porneste(c, g, st) {
    snBucla(c, 'roz', g, st, [['lowpass', 2400, 0.7]], 0.6);
    snCiclu(st, 0.03, 0.22, () => snPicatura(c, g, 2000 + Math.random() * 3000, 0.05, 0.05));
  } },
  furtuna: { nume: 'furtună', col: '#3b3f5c', ico: 'sn_furtuna', vol: 0.6, anim: 'drops', porneste(c, g, st) {
    snBucla(c, 'roz', g, st, [['lowpass', 1500, 0.6]], 0.55);
    snBucla(c, 'maro', g, st, [['lowpass', 900]], 0.25);
    snCiclu(st, 0.02, 0.12, () => snPicatura(c, g, 1500 + Math.random() * 2500, 0.05, 0.09));
    snCiclu(st, 8, 26, () => snTunet(c, g));
  } },
  foc: { nume: 'foc de tabără', col: '#b8502a', ico: 'sn_foc', vol: 0.6, anim: 'flames', porneste(c, g, st) {
    snBucla(c, 'maro', g, st, [['lowpass', 700]], 0.9);
    snCiclu(st, 0.04, 0.6, () => snPocnet(c, g, 0.03 + Math.random() * 0.05, 1200 + Math.random() * 2500, 0.5 + Math.random() * 0.4));
    snCiclu(st, 4, 9, () => snPocnet(c, g, 0.12, 800, 0.9));
  } },
  valuri: { nume: 'valuri', col: '#1f6f8b', ico: 'sn_valuri', vol: 0.6, anim: 'waves', porneste(c, g, st) {
    const a = snBucla(c, 'roz', g, st, [['lowpass', 950, 0.5]], 0.45);
    snLfo(c, 0.1, 0.32, a.gn.gain, st);
    snBucla(c, 'maro', g, st, [['lowpass', 350]], 0.3);
  } },
  vant: { nume: 'vânt', col: '#5d7f8f', ico: 'sn_vant', vol: 0.5, anim: 'leaves', porneste(c, g, st) {
    const a = snBucla(c, 'roz', g, st, [['bandpass', 500, 0.9]], 0.9);
    snLfo(c, 0.07, 320, a.fl[0].frequency, st);
    snLfo(c, 0.05, 0.15, a.gn.gain, st);
    const b = snBucla(c, 'roz', g, st, [['bandpass', 1300, 0.6]], 0.35);
    snLfo(c, 0.13, 260, b.fl[0].frequency, st);
  } },
  padure: { nume: 'pădure', col: '#2e7d4f', ico: 'sn_padure', vol: 0.6, anim: 'birds', porneste(c, g, st) {
    snBucla(c, 'roz', g, st, [['lowpass', 700]], 0.2);
    snCiclu(st, 0.6, 3.5, () => snCiocar(c, g));
  } },
  alb: { nume: 'zgomot alb', col: '#6f7b7d', ico: 'sn_alb', vol: 0.25, anim: 'bars', porneste(c, g, st) {
    snBucla(c, 'alb', g, st, [], 0.5);
  } },
  roz: { nume: 'zgomot roz', col: '#a4577f', ico: 'sn_roz', vol: 0.5, anim: 'bars', porneste(c, g, st) {
    snBucla(c, 'roz', g, st, [], 0.8);
  } },
  maro: { nume: 'zgomot maro', col: '#7a5c3e', ico: 'sn_maro', vol: 0.6, anim: 'bars', porneste(c, g, st) {
    snBucla(c, 'maro', g, st, [], 0.9);
  } },
  greieri: { nume: 'greieri', col: '#4b7d3b', ico: 'sn_greieri', vol: 0.4, anim: 'rings', porneste(c, g, st) {
    snBucla(c, 'roz', g, st, [['lowpass', 900]], 0.05);
    snCiclu(st, 1.5, 4, () => snGreier(c, g));
  } },
  cafea: { nume: 'cafenea', col: '#8b5e3c', ico: 'sn_cafea', vol: 0.5, anim: 'steam', porneste(c, g, st) {
    const a = snBucla(c, 'roz', g, st, [['bandpass', 450, 0.6]], 0.55);
    snLfo(c, 0.3, 0.2, a.gn.gain, st);
    snBucla(c, 'roz', g, st, [['lowpass', 300]], 0.25);
    snCiclu(st, 2, 6, () => snTintit(c, g));
  } },
};
const SN_PRESET = [
  { k: 'somn', n: 'somn', sun: { ploaie: 0.35, valuri: 0.3 } },
  { k: 'concentrare', n: 'concentrare', sun: { maro: 0.35, ploaie: 0.2 } },
  { k: 'furtuna', n: 'furtună la cabană', sun: { furtuna: 0.6, foc: 0.6 } },
  { k: 'plaja', n: 'plajă', sun: { valuri: 0.7, vant: 0.25 } },
  { k: 'noapte', n: 'noapte la țară', sun: { greieri: 0.5, vant: 0.2, padure: 0.2 } },
  { k: 'cafenea', n: 'cafenea ploioasă', sun: { cafea: 0.6, ploaie: 0.3 } },
  { k: 'lectura', n: 'lectură', sun: { roz: 0.25, foc: 0.35 } },
  { k: 'drum', n: 'drum prin pădure', sun: { padure: 0.6, vant: 0.3 } },
];
const snMixuri = () => (prefs.sunete_mixuri || []).map(m => ({ k: m.k, n: m.n, sun: m.sun, mine: true }));
const snToate = () => [...SN_PRESET, ...snMixuri()];
const SN_TIMP = [15, 30, 60, 90];
const SN_C = 2 * Math.PI * 44;

function snStart(id, vol, rampa = 0.8) {
  if (SN.activ.has(id)) return;
  const c = snCtx();
  const g = c.createGain();
  g.gain.value = 0;
  g.connect(SN.master);
  const st = { nodes: [], tm: 0, oprit: false };
  SND[id].porneste(c, g, st);
  const t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + rampa);
  SN.activ.set(id, { g, st, vol });
  snUI();
}
function snStop(id, fade = 0.6) {
  const a = SN.activ.get(id);
  if (!a) return;
  SN.activ.delete(id);
  const c = SN.ctx, t = c.currentTime;
  a.st.oprit = true;
  clearTimeout(a.st.tm);
  a.g.gain.cancelScheduledValues(t);
  a.g.gain.setValueAtTime(a.g.gain.value, t);
  a.g.gain.linearRampToValueAtTime(0, t + fade);
  setTimeout(() => {
    for (const n of a.st.nodes) { try { n.stop(); } catch { /* nu are stop() */ } }
    try { a.g.disconnect(); } catch { /* deja deconectat */ }
  }, fade * 1000 + 100);
  snUI();
}
function snVol(id, v, rampa = 0.15) {
  SN.vol[id] = v;
  const a = SN.activ.get(id);
  if (!a) return;
  a.vol = v;
  const t = SN.ctx.currentTime;
  a.g.gain.cancelScheduledValues(t);
  a.g.gain.setValueAtTime(a.g.gain.value, t);
  a.g.gain.linearRampToValueAtTime(v, t + rampa);
}
function snComuta(id) {
  if (SN.activ.has(id)) snStop(id, 0.6);
  else snStart(id, SN.vol[id] ?? SND[id].vol, 0.8);
}
function snPresetBar() {
  if (!SN.preBox) return;
  SN.presets = snToate().map(pr => {
    const b = h('button', { 'data-k': pr.k, onclick: () => snPreset(pr) }, pr.n);
    if (pr.mine) longPress(b, () => sheet(pr.n, [{ label: 'șterge mixul', danger: true, run: () => { prefs.sunete_mixuri = (prefs.sunete_mixuri || []).filter(m => m.k !== pr.k); savePrefs(); snPresetBar(); snUI(); } }]));
    return b;
  });
  SN.preBox.replaceChildren(...SN.presets);
}
async function snSalveazaMix() {
  if (!SN.activ.size) return toast('pornește mai întâi câteva sunete.');
  const n = await ask('numele mixului', '');
  if (!n || !n.trim()) return;
  const sun = {};
  for (const [id, a] of SN.activ) sun[id] = +a.vol.toFixed(2);
  prefs.sunete_mixuri = [...(prefs.sunete_mixuri || []).filter(m => m.n !== n.trim()), { k: 'u' + Date.now(), n: n.trim().slice(0, 28), sun }];
  savePrefs(); snPresetBar(); snUI(); toast('mix salvat');
}
function snSurpriza() {
  const ids = Object.keys(SND).filter(k => !['alb', 'roz', 'maro'].includes(k)).sort(() => Math.random() - .5).slice(0, 2 + Math.floor(Math.random() * 2));
  const sun = {};
  ids.forEach(id => { sun[id] = +(0.3 + Math.random() * 0.4).toFixed(2); });
  snPreset({ k: '', n: 'surpriză', sun });
}
function snPreset(pr) {
  SN.pre = pr.k;
  prefs.sunete_ultim = pr.n;
  savePrefs();
  for (const id of [...SN.activ.keys()]) if (!(id in pr.sun)) snStop(id, 1.5);
  for (const [id, v] of Object.entries(pr.sun)) {
    SN.vol[id] = v;
    if (SN.activ.has(id)) snVol(id, v, 1.5); else snStart(id, v, 1.5);
  }
  snUI();
}
// oprește tot (și temporizatorul); fundul se reface după stingere
function snOprestetot(fade = 1.2) {
  for (const id of [...SN.activ.keys()]) snStop(id, fade);
  clearTimeout(SN.tT); clearInterval(SN.tI);
  SN.fin = 0;
  setTimeout(() => {
    if (SN.fin || !SN.master) return;
    const t = SN.ctx.currentTime;
    SN.master.gain.cancelScheduledValues(t);
    SN.master.gain.setValueAtTime(1, t);
  }, fade * 1000 + 120);
  snUI();
}
function snTimer(min) {
  const c = snCtx();
  clearTimeout(SN.tT); clearInterval(SN.tI);
  const t = c.currentTime;
  SN.master.gain.cancelScheduledValues(t);
  SN.master.gain.setValueAtTime(1, t);
  SN.fin = 0; SN.total = 0;
  if (min) {
    const sec = min * 60;
    SN.fin = Date.now() + sec * 1000;
    SN.total = sec;
    // stingere lentă în ultimul minut
    SN.master.gain.setValueAtTime(1, t + sec - 60);
    SN.master.gain.linearRampToValueAtTime(0, t + sec);
    SN.tT = setTimeout(() => snOprestetot(1.5), sec * 1000 + 50);
    SN.tI = setInterval(snRingUI, 1000);
  }
  snRingUI();
  snUI();
}
function snRingUI() {
  const R = SN.ring;
  if (!R) return;
  const left = SN.fin ? Math.max(0, (SN.fin - Date.now()) / 1000) : 0;
  const f = SN.fin && SN.total ? left / SN.total : 0;
  R.pr.style.strokeDashoffset = String(SN_C * (1 - f));
  R.txt.textContent = SN.fin ? m2T(left) : 'timer';
  R.wrap.style.opacity = SN.fin ? '1' : '0.45';
}
function snFundal() {
  if (!SN.bg) return;
  const cols = [...SN.activ.keys()].map(k => SND[k].col);
  const grad = cols.length
    ? `radial-gradient(90% 70% at 15% 0%, ${cols[0]}aa 0%, transparent 65%), radial-gradient(80% 70% at 100% 100%, ${cols[1] || cols[0]}88 0%, transparent 62%), #000`
    : '#000';
  SN.bgI ^= 1;
  const nou = SN.bg[SN.bgI], vechi = SN.bg[SN.bgI ^ 1];
  nou.style.background = grad;
  nou.style.opacity = '1';
  vechi.style.opacity = '0';
}
function snMedia() {
  if (!('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;
  const nume = [...SN.activ.keys()].map(k => SND[k].nume);
  if (!nume.length) { try { ms.metadata = null; } catch { /* ignorat */ } return; }
  if ('MediaMetadata' in window) ms.metadata = new MediaMetadata({ title: 'Sunete · ' + nume.join(' + '), artist: 'Mozaic', album: 'Sunete' });
  try {
    ms.setActionHandler('pause', () => snOprestetot(0.8));
    ms.setActionHandler('stop', () => snOprestetot(0.8));
    ms.setActionHandler('play', () => snPreset(snToate()[0]));
  } catch { /* acțiuni nesuportate */ }
}
// starea vizuală a mixerului
function snUI() {
  for (const id of Object.keys(SND)) {
    const c = SN.cards[id];
    if (!c) continue;
    const on = SN.activ.has(id);
    c.card.classList.toggle('on', on);
    c.cell.classList.toggle('on', on);
    if (on) c.range.value = String(SN.activ.get(id).vol);
  }
  SN.presets.forEach(b => b.classList.toggle('on', b.dataset.k === SN.pre));
  snFundal();
  snMedia();
  snRingUI();
}
// animațiile din plăcile mixerului
function snAnim(tip) {
  const box = h('div', { class: 'snd-anim snd-' + tip });
  const R = Math.random;
  const n = { drops: 16, leaves: 7, birds: 4, bars: 18, rings: 3, steam: 5 }[tip] || 0;
  if (tip === 'waves') {
    const d = 'M0 20 Q25 0 50 20 T100 20 T150 20 T200 20 V40 H0 Z';
    const svg = `<svg viewBox="0 0 200 40" preserveAspectRatio="none"><path d="${d}" fill="rgba(255,255,255,.35)"/></svg>`;
    box.append(h('div', { html: svg }), h('div', { html: svg }));
    return box;
  }
  if (tip === 'flames') {
    [12, 38, 60].forEach((x, k) => box.append(h('i', { style: { left: x + '%', animationDelay: (-k * 0.17) + 's' } })));
    return box;
  }
  for (let k = 0; k < n; k++) {
    const st = {};
    if (tip === 'drops') { st.left = R() * 100 + '%'; st.animationDuration = (0.7 + R() * 0.8) + 's'; st.animationDelay = (-R() * 2) + 's'; }
    if (tip === 'leaves') { st.top = R() * 90 + '%'; st.animationDuration = (3 + R() * 3) + 's'; st.animationDelay = (-R() * 6) + 's'; }
    if (tip === 'birds') { st.top = R() * 70 + '%'; st.animationDuration = (5 + R() * 4) + 's'; st.animationDelay = (-R() * 8) + 's'; }
    if (tip === 'bars') { st.left = (k * 5.5 + 1) + '%'; st.animationDuration = (0.6 + R() * 0.8) + 's'; st.animationDelay = (-R()) + 's'; }
    if (tip === 'rings') { st.animationDelay = (-k * 0.85) + 's'; }
    if (tip === 'steam') { st.left = (14 + k * 16) + '%'; st.animationDelay = (-k * 0.8) + 's'; }
    box.append(h('i', { style: st }));
  }
  return box;
}

register({
  id: 'sunete', name: 'Sunete', icon: 'wave', color: '#1e7145',
  build(el, st) {
    SN.bg = [h('div', { class: 'snd-bg' }), h('div', { class: 'snd-bg' })];
    SN.preBox = h('div', { class: 'snd-pre' });
    snPresetBar();
    const ringTxt = h('span', {}, 'timer');
    const ringWrap = h('div', { class: 'snd-ring' },
      h('div', { style: { position: 'absolute', inset: '0' }, html: '<svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="44"/><circle class="pr" cx="50" cy="50" r="44"/></svg>' }),
      h('div', { class: 'snd-ring-t' }, ringTxt));
    const ringPr = ringWrap.querySelector('.pr');
    ringPr.style.strokeDasharray = String(SN_C);
    SN.ring = { pr: ringPr, txt: ringTxt, wrap: ringWrap };
    const grid = h('div', { class: 'snd-grid' });
    for (const id of Object.keys(SND)) {
      const d = SND[id];
      const range = h('input', { class: 'snd-range', type: 'range', min: '0', max: '1', step: '0.01', value: String(d.vol), 'aria-label': 'volumul pentru ' + d.nume });
      range.addEventListener('input', () => snVol(id, +range.value, 0.05));
      const card = h('button', { class: 'snd-card', 'aria-label': d.nume, style: { background: `linear-gradient(155deg, ${d.col}, ${d.col}88 70%, #000 140%)` }, onclick: () => snComuta(id) },
        h('span', { class: 'snd-ghost', html: ic(d.ico, '') }),
        snAnim(d.anim),
        h('span', { class: 'snd-ico', html: ic(d.ico, '') }),
        h('span', { class: 'snd-st' }, h('span', { class: 'snd-eq' }, h('b'), h('b'), h('b'), h('b'))),
        h('span', { class: 'snd-nm' }, d.nume));
      const cell = h('div', { class: 'snd-cell' }, card, h('div', { class: 'snd-vol' }, range));
      SN.cards[id] = { card, cell, range };
      grid.append(cell);
    }
    const tmr = h('div', { class: 'snd-tmr' },
      ...SN_TIMP.map(m => h('button', { onclick: () => snTimer(m) }, m + ' min')),
      h('button', { onclick: () => snTimer(0) }, 'oprit'));
    SN.nowT = h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } });
    SN.now = h('div', { class: 'snd-now', style: { display: 'none' } }, h('span', { class: 'snd-eq' }, h('b'), h('b'), h('b'), h('b')), SN.nowT);
    const body = h('div', { class: 'app-body snd-wrap' },
      SN.now,
      SN.preBox,
      h('div', { class: 'snd-timer' }, ringWrap, tmr),
      grid);
    const hd = appHead('SUNETE', 'ambianță').el; hd.style.position = 'relative'; hd.style.zIndex = '1';
    el.append(SN.bg[0], SN.bg[1], hd, body,
      appbar([
        { icon: 'stop', label: 'oprește tot', run: () => snOprestetot(1.2) },
        { icon: 'plus', label: 'salvează mixul', run: snSalveazaMix },
        { icon: 'shuffle', label: 'surpriză', run: snSurpriza },
        { icon: 'clock', label: 'temporizator', run: () => sheet('temporizator', [
          ...SN_TIMP.map(m => ({ label: m + ' minute', run: () => snTimer(m) })),
          { label: 'oprește temporizatorul', run: () => snTimer(0) },
        ]) },
      ]));
    snUI();
  },
  show(el) {
    el.classList.remove('m2-paused');
    snUI();
  },
  hide(el) {
    // sunetul continuă când aplicația e ascunsă; doar animațiile se opresc
    el.classList.add('m2-paused');
  },
  kill() { snOprestetot(0.1); },
  live(L) {
    const ids = [...SN.activ.keys()];
    const left = SN.fin ? Math.ceil((SN.fin - Date.now()) / 60000) : 0;
    const key = ids.join(',') + '|' + left + '|' + L.size + '|' + (prefs.sunete_ultim || '');
    if (L._k === key) return;
    L._k = key;
    L.hasBack = false;
    const stop = h('button', { class: 'm2-wb', 'aria-label': 'oprește tot', onclick: e => { e.stopPropagation(); vibrate(15); snOprestetot(1.2); setTimeout(() => m2Refresh('sunete'), 1400); }, html: ic('stop', '') });
    if (ids.length) {
      const icons = h('div', { class: 'snd-lw', style: { height: 'auto', flex: 1 } }, ...ids.slice(0, 4).map((id, k) => h('span', { class: 'snd-lico', style: { animationDelay: (-k * 0.6) + 's' }, html: ic(SND[id].ico, '') })));
      if (L.size === 's') { L.front.replaceChildren(icons); return; }
      L.front.replaceChildren(h('div', { class: 'm2-wcol' }, icons,
        h('div', { class: 'm2-wt' }, ids.map(i => SND[i].nume).join(' + ')),
        h('div', { class: 'm2-wrow' }, stop, SN.fin ? h('span', { class: 'small' }, 'încă ' + left + ' min') : null)));
      return;
    }
    if (L.size === 's') { L.front.replaceChildren(h('div', { class: 'big', style: { fontSize: '24px' } }, 'sunete')); return; }
    const toate = snToate();
    const last = toate.find(p => p.n === prefs.sunete_ultim) || toate[0];
    const go = pr => e => { e.stopPropagation(); vibrate(15); snPreset(pr); setTimeout(() => m2Refresh('sunete'), 300); };
    const btns = [last, ...toate.filter(p => p !== last)].slice(0, L.size === 'w' ? 3 : 2).map((pr, i) =>
      h('button', { class: 'btn', style: { minHeight: '40px', padding: '0 10px', fontSize: '13px', background: 'rgba(255,255,255,.2)', border: 0, color: '#fff', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, onclick: go(pr) }, (i ? '' : '▶ ') + pr.n));
    L.front.replaceChildren(h('div', { class: 'm2-wcol' }, h('div', { class: 'mid' }, 'sunete'), L.size === 'w' ? h('div', { class: 'small' }, 'ambianță pentru somn și concentrare') : null,
      h('div', { class: L.size === 'w' ? 'm2-wrow' : '', style: L.size === 'w' ? {} : { display: 'grid', gap: '6px', width: '100%' } }, ...btns)));
  },
});

})();
