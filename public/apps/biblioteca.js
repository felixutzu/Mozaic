'use strict';
// Bibliotecă — librărie gratuită: Project Gutenberg (Gutendex) + clasici români de pe Wikisource,
// raft pe server (/Cărți), cititor EPUB/TXT/HTML propriu (fără biblioteci externe), progres sincronizat pe server.
(() => {

// ---------- iconițe ----------
P.bbook = P.bbook || '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3M9 7h6M9 10h4"/>';
P.bmenu = P.bmenu || '<path d="M4 6h16M4 12h16M4 18h10"/>';
P.btext = P.btext || '<path d="M3 19L8.5 5 14 19M5 14h7M15 19l3.5-9L22 19M16.2 16.5h4.6"/>';
P.bmark = P.bmark || '<path d="M6 3h12v18l-6-4-6 4z"/>';
P.bmarkf = P.bmarkf || '<path d="M6 3h12v18l-6-4-6 4z" fill="currentColor"/>';
P.bspeak = P.bspeak || '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>';

const enc = encodeURIComponent;
const DIR = '/Cărți', SF = DIR + '/.biblioteca.json';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const E = (tag, cls, ...kids) => h(tag, { class: cls }, ...kids);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = s => { let x = 7; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
const nameOk = s => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
const BOOK_RE = /\.(epub|txt|md|html?|pdf|cbz|cbr)$/i;
const CBX = /\.(cbz|cbr)$/i, PDFX = /\.pdf$/i;

// =====================================================================
// CSS
// =====================================================================
document.head.append(h('style', {}, `
.bb-sc { display: flex; flex-direction: column; min-height: 100%; }
.bb-cv { position: relative; width: 100%; aspect-ratio: 2 / 3; background: #222; overflow: hidden; box-shadow: 0 14px 20px -10px rgba(0,0,0,.85), 0 3px 6px rgba(0,0,0,.55); contain: paint; }
.bb-cv img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .35s; }
.bb-cv img.ld { opacity: 1; }
.bb-cv::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(0,0,0,.45) 0, rgba(255,255,255,.18) 2.5%, rgba(0,0,0,.18) 5%, transparent 9%, transparent 94%, rgba(0,0,0,.22)); }
.bb-gc { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 12% 11% 10% 14%; color: #fff; text-align: center; }
.bb-gc::before { content: ''; position: absolute; inset: 5% 5% 5% 8%; border: 1px solid rgba(255,255,255,.35); pointer-events: none; }
.bb-gc .t { font-family: Georgia, 'Times New Roman', serif; font-weight: 400; line-height: 1.25; margin: auto 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; text-shadow: 0 1px 3px rgba(0,0,0,.5); }
.bb-gc .a { font-size: 9px; letter-spacing: 1.6px; text-transform: uppercase; opacity: .85; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-height: 11px; }
.bb-gc .o { width: 28px; height: 1px; background: rgba(255,255,255,.6); margin: 0 auto 10px; }
.bb-prog { position: absolute; left: 0; right: 0; bottom: 0; height: 5px; background: rgba(0,0,0,.55); z-index: 2; }
.bb-prog i { display: block; height: 100%; background: var(--accent); transform-origin: 0 0; transition: transform .7s cubic-bezier(.2,.8,.2,1); }
.bb-new { position: absolute; top: 8px; left: 8px; z-index: 2; background: var(--accent); color: #fff; font-size: 11px; padding: 2px 7px; letter-spacing: .5px; }
.bb-hero { display: flex; gap: 16px; padding: 14px; margin-bottom: 24px; position: relative; overflow: hidden; background: color-mix(in srgb, var(--accent) 22%, #161616); text-align: left; width: 100%; color: var(--fg); }
.bb-hero .bb-cv { width: 104px; flex: none; }
.bb-hero .bi { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 4px; }
.bb-hero .k { font-size: 12px; letter-spacing: 1.4px; text-transform: uppercase; color: var(--accent); }
.bb-hero .ti { font-size: 24px; font-weight: 300; line-height: 1.12; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.bb-hero .au { color: var(--sub); font-size: 14px; }
.bb-hero .pb { height: 4px; background: rgba(255,255,255,.18); margin-top: 8px; }
.bb-hero .pb i { display: block; height: 100%; background: var(--accent); }
.bb-hero .pc { font-size: 13px; color: var(--sub); margin-top: 4px; }
.bb-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 26px 18px; padding-top: 4px; }
.bb-card { position: relative; text-align: left; color: var(--fg); transition: transform .15s; min-width: 0; }
.bb-card:active { transform: scale(.96); }
.bb-card .ti { font-size: 15px; margin-top: 10px; line-height: 1.2; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.bb-card .au { font-size: 12.5px; color: var(--sub); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bb-more { position: absolute; top: -2px; right: -2px; width: 44px; height: 44px; z-index: 3; display: grid; place-items: center; color: #fff; font-size: 22px; text-shadow: 0 1px 4px #000; }
.bb-h4 { font-size: 13px; letter-spacing: 1.5px; text-transform: uppercase; color: var(--sub); margin: 4px 0 12px; font-weight: 400; }
.tile .bb-wa { position: absolute; right: 8px; top: 8px; z-index: 3; }
.tile .bb-wb { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: rgba(0,0,0,.45); color: #fff; border: 0; padding: 0; transition: transform .15s; }
.tile .bb-wb:active { transform: scale(.9); }
.tile .bb-wb svg { width: 20px; height: 20px; }
.bb-chips { display: flex; gap: 8px; flex-wrap: wrap; margin: 0 0 18px; }
.bb-chip { min-height: 44px; padding: 0 16px; border: 1px solid rgba(255,255,255,.28); color: var(--fg); font-size: 15px; transition: background .2s; }
.bb-chip.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.bb-rt { font-size: 26px; font-weight: 200; margin: 6px 0 12px; }
.bb-rs { display: flex; gap: 14px; overflow-x: auto; margin: 0 -20px 24px; padding: 4px 20px 16px; scrollbar-width: none; scroll-snap-type: x proximity; }
.bb-rs::-webkit-scrollbar { display: none; }
.bb-rs .bb-card { flex: 0 0 112px; scroll-snap-align: start; }
.bb-rs .bb-card .ti { font-size: 13.5px; }
.bb-rs .bb-card .au { font-size: 12px; }
.bb-sk { flex: 0 0 112px; aspect-ratio: 2/3; background: rgba(255,255,255,.07); animation: bbSk 1.3s ease-in-out infinite alternate; }
@keyframes bbSk { to { opacity: .45; } }
.bb-err { padding: 14px 0; color: var(--sub); display: grid; gap: 10px; justify-items: start; font-size: 15px; line-height: 1.4; }
.bb-q { display: flex; gap: 8px; margin-bottom: 14px; align-items: center; }
.bb-q .field { flex: 1; min-width: 0; font-size: 17px; min-height: 48px; }
.bb-q .round { flex: none; }
.bb-res { display: flex; gap: 14px; align-items: center; width: 100%; text-align: left; color: var(--fg); padding: 8px 0; min-height: 96px; }
.bb-res .bb-cv { width: 56px; flex: none; }
.bb-res .bi { flex: 1; min-width: 0; }
.bb-res .ti { font-size: 17px; line-height: 1.2; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.bb-res .au { color: var(--sub); font-size: 13.5px; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bb-res .tg { color: var(--accent); font-size: 12px; margin-top: 3px; }
.bb-dt { flex: 1; overflow-y: auto; padding: 10px 22px 24px; overscroll-behavior: contain; }
.bb-dt .top { display: flex; justify-content: center; padding: 14px 0 22px; perspective: 900px; }
.bb-dt .top .bb-cv { width: 52%; max-width: 220px; transform: rotateY(-10deg); transform-origin: 0 50%; animation: bbTilt .8s cubic-bezier(.2,1.2,.3,1) backwards; }
@keyframes bbTilt { from { transform: rotateY(-70deg) scale(.8); opacity: 0; } }
.bb-dt .ti { font-size: 30px; font-weight: 300; line-height: 1.1; text-align: center; }
.bb-dt .au { font-size: 17px; color: var(--accent); text-align: center; margin: 8px 0 14px; }
.bb-dt .mt { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; color: var(--sub); font-size: 13.5px; margin-bottom: 16px; }
.bb-dt .mt span { padding: 3px 10px; border: 1px solid rgba(255,255,255,.2); }
.bb-dt .sb { color: var(--sub); font-size: 14px; line-height: 1.5; text-align: center; margin-bottom: 20px; }
.bb-dt .bt { display: grid; gap: 10px; max-width: 360px; margin: 0 auto; }
.bb-dt .bt .btn { min-height: 50px; font-size: 17px; width: 100%; }
.bb-dt .dp { height: 4px; background: rgba(255,255,255,.15); overflow: hidden; display: none; }
.bb-dt .dp i { display: block; height: 100%; width: 0; background: var(--accent); transition: width .2s; }
.bb-dt .nt { text-align: center; color: var(--sub); font-size: 12.5px; margin-top: 6px; line-height: 1.4; }
.bb-flyp { position: fixed; z-index: 90; pointer-events: none; perspective: 1500px; perspective-origin: 0 50%; }
.bb-fly { position: absolute; left: 0; top: 0; transform-origin: 0 50%; box-shadow: 0 10px 40px rgba(0,0,0,.8); background: #111; overflow: hidden; backface-visibility: hidden; }
.bb-fly .bb-cv { position: absolute; inset: 0; width: 100%; height: 100%; aspect-ratio: auto; box-shadow: none; }
.bb-rd { position: absolute; inset: 28px 0 0 0; background: var(--rb); color: var(--rf); overflow: hidden; font-family: var(--rff); transition: background .3s, color .3s; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.bb-rd[data-th=night] { --rb: #101114; --rf: #c4c7cc; --rs: #7d8187; --rl: rgba(255,255,255,.14); --rp: #1a1c20; }
.bb-rd[data-th=sepia] { --rb: #f0e2c4; --rf: #46361f; --rs: #8d7653; --rl: rgba(70,54,31,.2); --rp: #e7d6b2; }
.bb-rd[data-th=day] { --rb: #fbfaf6; --rf: #1d1d1f; --rs: #7a7a7e; --rl: rgba(0,0,0,.14); --rp: #eeede8; }
.bb-rd[data-ff=serif] { --rff: Georgia, 'Noto Serif', 'Times New Roman', serif; }
.bb-rd[data-ff=sans] { --rff: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
.bb-view { position: absolute; left: 0; right: 0; top: 34px; bottom: 34px; overflow: hidden; touch-action: none; }
.bb-flow { position: absolute; top: 0; left: 0; height: 100%; column-fill: auto; will-change: transform; font-size: var(--rfs, 19px); line-height: var(--rlh, 1.55); text-align: justify; hyphens: auto; -webkit-hyphens: auto; overflow-wrap: break-word; orphans: 2; widows: 2; backface-visibility: hidden; }
.bb-flow * { max-width: 100%; box-sizing: border-box; }
.bb-flow p { margin: 0; text-indent: 1.3em; }
.bb-flow h1 + p, .bb-flow h2 + p, .bb-flow h3 + p, .bb-flow hr + p, .bb-flow blockquote p, .bb-flow li p, .bb-flow td p, .bb-flow p:first-child { text-indent: 0; }
.bb-flow h1, .bb-flow h2, .bb-flow h3, .bb-flow h4, .bb-flow h5, .bb-flow h6 { text-align: center; font-weight: 400; line-height: 1.2; margin: 1.1em 0 .7em; break-after: avoid; -webkit-column-break-after: avoid; hyphens: manual; }
.bb-flow h1 { font-size: 1.6em; } .bb-flow h2 { font-size: 1.38em; } .bb-flow h3 { font-size: 1.18em; } .bb-flow h4, .bb-flow h5, .bb-flow h6 { font-size: 1.05em; font-style: italic; }
.bb-flow blockquote { margin: .8em 0 .8em 1.2em; font-style: italic; opacity: .92; }
.bb-flow ul, .bb-flow ol { margin: .5em 0; padding-left: 1.5em; }
.bb-flow li { margin: .15em 0; }
.bb-flow a { color: inherit; text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent); text-underline-offset: 3px; }
.bb-flow [data-al=center] { text-align: center; text-indent: 0; } .bb-flow [data-al=right] { text-align: right; text-indent: 0; }
.bb-flow hr { border: 0; height: 1px; background: var(--rl); margin: 1.4em 30%; }
.bb-flow img { display: block; margin: .6em auto; height: auto; max-height: calc(var(--rh, 600px) * .86); width: auto; object-fit: contain; break-inside: avoid; -webkit-column-break-inside: avoid; }
.bb-flow figure { margin: .6em 0; break-inside: avoid; } .bb-flow figcaption { font-size: .85em; text-align: center; color: var(--rs); }
.bb-flow pre { white-space: pre-wrap; font-size: .85em; text-align: left; font-family: ui-monospace, Menlo, monospace; }
.bb-flow table { border-collapse: collapse; width: 100%; font-size: .9em; table-layout: fixed; } .bb-flow td, .bb-flow th { border: 1px solid var(--rl); padding: 3px 6px; vertical-align: top; word-break: break-word; }
.bb-flow sup, .bb-flow sub { font-size: .7em; line-height: 0; }
.bb-flow mark.bb-hl { background: color-mix(in srgb, var(--accent) 55%, transparent); color: inherit; padding: 0 1px; }
.bb-flow .bb-tts { background: color-mix(in srgb, var(--accent) 28%, transparent); }
.bb-run { position: absolute; top: 0; left: 0; right: 0; height: 34px; display: flex; align-items: flex-end; justify-content: center; padding: 0 56px 6px; font-size: 12px; letter-spacing: .4px; color: var(--rs); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: 'Segoe UI', Roboto, sans-serif; }
.bb-foot { position: absolute; bottom: 0; left: 0; right: 0; height: 34px; display: flex; align-items: flex-start; justify-content: space-between; padding: 6px 22px 0; font-size: 12px; color: var(--rs); font-family: 'Segoe UI', Roboto, sans-serif; }
.bb-shade { position: absolute; top: 34px; bottom: 34px; left: 0; right: 0; pointer-events: none; opacity: 0; background: linear-gradient(90deg, rgba(0,0,0,.28), transparent 35%, transparent 65%, rgba(0,0,0,.28)); }
.bb-top, .bb-bot { position: absolute; left: 0; right: 0; z-index: 5; background: var(--rp); color: var(--rf); font-family: 'Segoe UI', Roboto, sans-serif; transition: transform .28s cubic-bezier(.2,.8,.2,1); box-shadow: 0 0 24px rgba(0,0,0,.4); }
.bb-top { top: 0; display: flex; align-items: center; padding: env(safe-area-inset-top, 0) 4px 0; min-height: 56px; transform: translateY(-110%); }
.bb-bot { bottom: 0; padding: 12px 20px 14px; transform: translateY(110%); }
.bb-rd.chrome .bb-top, .bb-rd.chrome .bb-bot { transform: none; }
.bb-top .tt { flex: 1; min-width: 0; padding: 0 6px; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bb-ib { width: 46px; height: 46px; flex: none; display: grid; place-items: center; color: inherit; position: relative; }
.bb-ib svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.6; }
.bb-ib.on { color: var(--accent); }
.bb-ib.pl::after { content: ''; position: absolute; right: 9px; top: 9px; width: 8px; height: 8px; background: var(--accent); animation: bbPl 1s ease-in-out infinite alternate; }
@keyframes bbPl { to { transform: scale(.4); opacity: .5; } }
.bb-bot .lb { display: flex; justify-content: space-between; font-size: 13px; color: var(--rs); margin-bottom: 4px; gap: 12px; }
.bb-bot .lb span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bb-bot input[type=range] { width: 100%; height: 36px; accent-color: var(--accent); background: transparent; }
.bb-panel, .bb-set { position: absolute; left: 0; right: 0; bottom: 0; z-index: 8; background: var(--rp); color: var(--rf); transform: translateY(105%); transition: transform .32s cubic-bezier(.2,.8,.2,1); display: flex; flex-direction: column; font-family: 'Segoe UI', Roboto, sans-serif; box-shadow: 0 -10px 30px rgba(0,0,0,.45); }
.bb-panel { top: 12%; }
.bb-panel.open, .bb-set.open { transform: none; }
.bb-tabs { display: flex; flex: none; border-bottom: 1px solid var(--rl); }
.bb-tabs button { flex: 1; min-height: 52px; font-size: 16px; color: var(--rs); border-bottom: 2px solid transparent; }
.bb-tabs button.on { color: var(--rf); border-color: var(--accent); }
.bb-tabs .x { flex: none; width: 52px; }
.bb-tabs .x svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.6; }
.bb-pl { flex: 1; overflow-y: auto; overscroll-behavior: contain; }
.bb-li { display: flex; align-items: center; width: 100%; text-align: left; min-height: 48px; padding: 8px 20px; font-size: 16px; line-height: 1.25; color: var(--rf); border-bottom: 1px solid var(--rl); gap: 10px; }
.bb-li.cur { color: var(--accent); }
.bb-li .s { display: block; font-size: 12.5px; color: var(--rs); margin-top: 2px; }
.bb-li .g { flex: 1; min-width: 0; }
.bb-li mark { background: color-mix(in srgb, var(--accent) 50%, transparent); color: inherit; }
.bb-sq { display: flex; gap: 8px; padding: 10px 16px; flex: none; }
.bb-sq input { flex: 1; min-width: 0; min-height: 46px; padding: 0 12px; font-size: 17px; background: transparent; color: var(--rf); border: 1px solid var(--rl); border-radius: 0; }
.bb-sq input:focus { border-color: var(--accent); outline: none; }
.bb-emp { padding: 40px 24px; text-align: center; color: var(--rs); font-size: 15px; line-height: 1.5; white-space: pre-line; }
.bb-set { padding: 8px 20px 22px; }
.bb-set .rw { display: flex; align-items: center; gap: 10px; min-height: 56px; border-bottom: 1px solid var(--rl); }
.bb-set .rw > label { width: 74px; flex: none; font-size: 13px; color: var(--rs); letter-spacing: .6px; text-transform: uppercase; }
.bb-set .rw .ch { flex: 1; display: flex; gap: 8px; }
.bb-set .rw .ch button { flex: 1; min-height: 44px; border: 1px solid var(--rl); color: var(--rf); font-size: 15px; transition: background .2s; }
.bb-set .rw .ch button.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 22%, transparent); }
.bb-set .ch button.th-n { background: #101114; color: #c4c7cc; } .bb-set .ch button.th-s { background: #f0e2c4; color: #46361f; } .bb-set .ch button.th-d { background: #fbfaf6; color: #1d1d1f; }
.bb-set .ch button.th-n.on, .bb-set .ch button.th-s.on, .bb-set .ch button.th-d.on { border: 2px solid var(--accent); }
.bb-ld { position: absolute; inset: 0; z-index: 7; display: grid; place-items: center; background: var(--rb); transition: opacity .35s; }
.bb-ld.off { opacity: 0; pointer-events: none; }
.bb-ld .dots { width: 120px; }
.bb-ld .tx { text-align: center; color: var(--rs); margin-top: 6px; font: 14px 'Segoe UI', Roboto, sans-serif; }
.bb-toast { position: absolute; left: 50%; bottom: 70px; transform: translateX(-50%); z-index: 9; background: var(--rp); color: var(--rf); padding: 10px 18px; font: 14px 'Segoe UI', Roboto, sans-serif; box-shadow: 0 4px 20px rgba(0,0,0,.4); animation: fxPop .3s backwards; white-space: nowrap; }
.bb-lv { position: absolute; inset: 0; overflow: hidden; animation: bbLv .7s cubic-bezier(.2,.8,.2,1) both; background: #222; }
@keyframes bbLv { from { opacity: 0; transform: scale(1.08); } }
.bb-lv .ph { position: absolute; inset: 0; background-size: cover; background-position: center top; }
.bb-lv .sh { position: absolute; left: 0; right: 0; bottom: 0; padding: 36px 8px 28px; background: linear-gradient(transparent, rgba(0,0,0,.88)); color: #fff; }
.bb-lv .t1 { font-size: 15px; line-height: 1.15; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.bb-lv .t2 { font-size: 12px; opacity: .85; margin-top: 2px; }
.bb-lv .pbar { position: absolute; left: 0; right: 0; bottom: 0; height: 6px; background: rgba(255,255,255,.3); }
.bb-lv .pbar i { display: block; height: 100%; background: #fff; }
.bb-lw { display: flex; gap: 12px; align-items: center; padding: 10px 12px 10px 10px; height: 100%; width: 100%; }
.bb-lw .bb-cv { width: 78px; flex: none; }
.bb-lw .tx { min-width: 0; flex: 1; text-align: left; }
.bb-lw .t1 { font-size: 17px; line-height: 1.15; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.bb-lw .t2 { font-size: 12.5px; opacity: .85; margin-top: 4px; }
`));

// =====================================================================
// Starea: progres, semne de carte, setări — local + pe server (/Cărți/.biblioteca.json)
// =====================================================================
const LKEY = 'bib_state_v1', CKEY = 'bib_covers_v1';
const SET0 = { th: 'night', ff: 'serif', fs: 19, lh: 1.55, langs: ['ro', 'en', 'fr'] };
let S; try { S = JSON.parse(localStorage.getItem(LKEY)); } catch { /* nou */ }
S = S && S.books ? S : { v: 1, books: {}, set: {}, st: 0 };
const cfg = () => Object.assign({}, SET0, S.set || {});
const rec = n => (S.books[n] = S.books[n] || {});
let COV = {}; try { COV = JSON.parse(localStorage.getItem(CKEY)) || {}; } catch { /* gol */ }
const saveLocal = () => { try { localStorage.setItem(LKEY, JSON.stringify(S)); } catch { /* plin */ } };
let pushT = 0;
function persist(now) { saveLocal(); clearTimeout(pushT); pushT = setTimeout(pushServer, now ? 50 : 2500); }
async function pushServer() {
  clearTimeout(pushT);
  try { await api('/file?path=' + enc(SF), { method: 'PUT', body: JSON.stringify(S) }); } catch { /* reîncercăm la următoarea salvare */ }
}
function mergeState(R) {
  if (!R || !R.books) return;
  for (const [n, b] of Object.entries(R.books)) {
    const a = S.books[n];
    if (!a) { S.books[n] = b; continue; }
    for (const k of ['title', 'author', 'cover', 'lang', 'src']) a[k] = a[k] || b[k];
    if ((b.pt || 0) > (a.pt || 0)) { a.pos = b.pos; a.pt = b.pt; }
    if ((b.mt || 0) > (a.mt || 0)) { a.marks = b.marks; a.mt = b.mt; }
    a.last = Math.max(a.last || 0, b.last || 0);
  }
  if ((R.st || 0) > (S.st || 0)) { S.set = R.set; S.st = R.st; }
}
let pulled = 0;
async function pullServer(force) {
  if (!force && Date.now() - pulled < 45000) return;
  pulled = Date.now();
  try {
    const r = await fetch(fileUrl(SF) + '&_=' + Date.now(), { headers: { 'x-mozaic': '1' } });
    if (r.ok) { mergeState(await r.json()); saveLocal(); }
  } catch { /* fără server: rămâne local */ }
}

// =====================================================================
// Rețea: Gutendex + Wikisource (prin serverul Mozaic, fără CORS)
// =====================================================================
const NET = new Map();
let gutDown = 0;   // când Gutenberg pică, nu-l mai întrebăm 2 minute (altfel ocupă toate conexiunile browserului)
async function jget(url, ttl = 600000) {
  const c = NET.get(url);
  if (c && Date.now() - c.t < ttl) return c.v;
  const isGut = /gutendex|gutenberg/.test(url);
  if (isGut && Date.now() - gutDown < 120000) throw new Error('Gutenberg nu răspunde acum (probabil e în mentenanță) — încearcă peste câteva minute');
  const r = await Promise.race([api('/fetch?url=' + enc(url)).catch(e => { if (isGut) gutDown = Date.now(); throw e; }), new Promise((_, no) => setTimeout(() => { if (isGut) gutDown = Date.now(); no(new Error(isGut ? 'Gutenberg nu răspunde acum (probabil e în mentenanță)' : 'serviciul nu răspunde')); }, 12000))]);
  if (r.status !== 200 && isGut && r.status >= 500) gutDown = Date.now();
  if (r.status !== 200) throw new Error(r.status === 503 ? 'serviciul e în mentenanță' : r.status === 429 ? 'prea multe cereri, încearcă peste un minut' : 'serviciul a răspuns cu eroarea ' + r.status);
  let v; try { v = JSON.parse(r.text); } catch { throw new Error('răspuns neașteptat de la serviciu'); }
  NET.set(url, { t: Date.now(), v });
  return v;
}
const GUT = 'https://gutendex.com/books';
const fixName = n => { n = String(n || '').trim(); const m = /^([^,]+),\s*(.+)$/.exec(n); return (m ? m[2] + ' ' + m[1] : n).replace(/\s*\(.*?\)\s*$/, ''); };
function gbItem(b) {
  const f = b.formats || {};
  const pick = re => { const k = Object.keys(f).find(x => re.test(x)); return k ? f[k] : ''; };
  return {
    kind: 'gb', id: b.id, title: String(b.title || 'fără titlu').replace(/\s*\r?\n\s*/g, ' '),
    author: (b.authors || []).map(a => fixName(a.name)).join(', ') || 'autor necunoscut',
    cover: f['image/jpeg'] || '', epub: f['application/epub+zip'] || '',
    html: pick(/^text\/html/), txt: pick(/^text\/plain/), langs: b.languages || [], subjects: b.subjects || [], dl: b.download_count || 0,
    key: 'gb:' + b.id,
  };
}
async function gbList(qs) {
  const j = await jget(GUT + '?' + qs);
  return { items: (j.results || []).map(gbItem), next: j.next || null };
}
async function gbNext(u) { const j = await jget(u); return { items: (j.results || []).map(gbItem), next: j.next || null }; }
const WS = 'https://ro.wikisource.org/w/api.php';
const wsItem = (page, author, size) => ({ kind: 'ws', title: page.replace(/\s*\(.*?\)$/, ''), page, author: author || 'Wikisource', cover: '', size, key: 'ws:' + page, langs: ['ro'], subjects: [] });
const WS_CLASICI = [
  ['Amintiri din copilărie', 'Ion Creangă'], ['Povestea lui Harap-Alb', 'Ion Creangă'], ['Moara cu noroc', 'Ioan Slavici'],
  ['Ion (Rebreanu)', 'Liviu Rebreanu'], ['O scrisoare pierdută', 'I. L. Caragiale'], ["D'ale carnavalului", 'I. L. Caragiale'],
  ['Sărmanul Dionis', 'Mihai Eminescu'], ['Luceafărul (Eminescu)', 'Mihai Eminescu'], ['Capra cu trei iezi', 'Ion Creangă'],
  ['Dănilă Prepeleac', 'Ion Creangă'], ['Ivan Turbincă', 'Ion Creangă'], ['Punguța cu doi bani', 'Ion Creangă'],
  ['Soacra cu trei nurori', 'Ion Creangă'], ['Fata babei și fata moșneagului', 'Ion Creangă'], ['Popa Tanda', 'Ioan Slavici'],
  ['Năpasta', 'I. L. Caragiale'], ['Craii de Curtea-Veche', 'Mateiu Caragiale'], ['Prâslea cel voinic și merele de aur', 'Petre Ispirescu'],
  ['Moș Nichifor Coțcariul', 'Ion Creangă'], ['Scrisoarea III', 'Mihai Eminescu'],
].map(([p, a]) => wsItem(p, a, 0));
async function wsSearch(q) {
  const j = await jget(WS + '?action=query&list=search&srnamespace=0&srlimit=30&format=json&srsearch=' + enc(q));
  const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const nq = norm(q);
  // operele cunoscute ale autorului căutat vin primele (ex. „creanga” → Amintiri din copilărie, Harap-Alb…)
  const known = WS_CLASICI.filter(([t, a]) => norm(a).includes(nq) || norm(t).includes(nq)).map(([t, a]) => wsItem(t, a));
  const found = ((j.query || {}).search || []).filter(x => x.size > 800 && !/^Scrisori|^Autor:/i.test(x.title)).map(x => wsItem(x.title, 'Wikisource', x.size));
  const seen = new Set(known.map(k => k.page));
  return [...known, ...found.filter(f => !seen.has(f.page))];
}
const WS_AUTORI = ['Eminescu', 'Creangă', 'Caragiale', 'Slavici', 'Rebreanu', 'Coșbuc', 'Blaga', 'Sadoveanu', 'Ispirescu', 'Arghezi'];
const ROWS = [
  { id: 'ro', title: 'clasici români', items: WS_CLASICI },
  { id: 'pop', title: 'populare acum', qs: '' },
  { id: 'adv', title: 'aventură', qs: 'topic=adventure' },
  { id: 'sf', title: 'science fiction', qs: 'topic=science%20fiction' },
  { id: 'fil', title: 'filosofie', qs: 'topic=philosophy' },
  { id: 'kid', title: 'pentru copii', qs: 'topic=children' },
  { id: 'tale', title: 'povești și basme', qs: 'topic=fairy%20tales' },
  { id: 'poe', title: 'poezie', qs: 'topic=poetry' },
  { id: 'mys', title: 'mister și detectivi', qs: 'topic=detective' },
  { id: 'his', title: 'istorie', qs: 'topic=history' },
  { id: 'gro', title: 'în română, de pe Gutenberg', qs: 'languages=ro', fixed: true },
];
const LANGS = [['ro', 'română'], ['en', 'engleză'], ['fr', 'franceză'], ['de', 'germană'], ['es', 'spaniolă'], ['it', 'italiană']];
const LANGN = Object.fromEntries(LANGS);
const gbCover = id => `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;
const RECS = [[1342, 'Mândrie și prejudecată', 'Jane Austen'], [84, 'Frankenstein', 'Mary Shelley'], [11, 'Alice în Țara Minunilor', 'Lewis Carroll'], [2701, 'Moby Dick', 'Herman Melville'],
  [1661, 'Aventurile lui Sherlock Holmes', 'Arthur Conan Doyle'], [345, 'Dracula', 'Bram Stoker'], [174, 'Portretul lui Dorian Gray', 'Oscar Wilde'], [2554, 'Crimă și pedeapsă', 'F. M. Dostoievski'],
  [35, 'Mașina timpului', 'H. G. Wells'], [164, '20.000 de leghe sub mări', 'Jules Verne'], [103, 'Ocolul Pământului în 80 de zile', 'Jules Verne'], [1232, 'Principele', 'Niccolò Machiavelli'],
  [1260, 'Jane Eyre', 'Charlotte Brontë'], [215, 'Chemarea sălbăticiei', 'Jack London']];

// =====================================================================
// ZIP (director central) + DecompressionStream
// =====================================================================
async function openZip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let e = u8.length - 22;
  for (; e >= Math.max(0, u8.length - 65600); e--) if (dv.getUint32(e, true) === 0x06054b50) break;
  if (e < 0 || dv.getUint32(e, true) !== 0x06054b50) throw new Error('fișierul nu e un EPUB valid (nu e arhivă ZIP)');
  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const dec = new TextDecoder('utf-8'), map = new Map();
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    map.set(dec.decode(u8.subarray(p + 46, p + 46 + nl)), { method, csize, usize, lho });
    p += 46 + nl + el + cl;
  }
  const find = name => {
    if (map.has(name)) return map.get(name);
    const l = name.toLowerCase();
    for (const [k, v] of map) if (k.toLowerCase() === l) return v;
    return null;
  };
  async function read(name) {
    const en = find(name);
    if (!en) throw new Error('lipsește din EPUB: ' + name);
    const nl = dv.getUint16(en.lho + 26, true), el = dv.getUint16(en.lho + 28, true);
    const s = en.lho + 30 + nl + el, data = u8.subarray(s, s + en.csize);
    if (en.method === 0) return data;
    if (en.method !== 8) throw new Error('compresie neacceptată în EPUB');
    if (typeof DecompressionStream === 'undefined') throw new Error('browserul e prea vechi pentru EPUB (lipsește DecompressionStream)');
    const ds = new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')));
    return new Uint8Array(await ds.arrayBuffer());
  }
  return { size: n2 => (find(n2) || {}).usize || 0, read, text: async n2 => dec.decode(await read(n2)) };
}
const dirOf = p => (p.lastIndexOf('/') >= 0 ? p.slice(0, p.lastIndexOf('/') + 1) : '');
function resolve(base, rel) {
  rel = String(rel || '');
  const hashAt = rel.indexOf('#'), frag = hashAt >= 0 ? rel.slice(hashAt) : '';
  let path = hashAt >= 0 ? rel.slice(0, hashAt) : rel;
  try { path = decodeURI(path); } catch { /* lăsăm */ }
  if (!path) return base.path + frag;
  const parts = (path.startsWith('/') ? path.slice(1) : dirOf(base.path) + path).split('/'), out = [];
  for (const s of parts) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); }
  return out.join('/') + frag;
}
const MIMEI = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp' };

// =====================================================================
// Curățare conținut (fără scripturi, fără stiluri, fără atribute) → HTML propriu
// =====================================================================
const DROP = new Set(['script', 'style', 'link', 'meta', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'select', 'textarea', 'audio', 'video', 'canvas', 'head', 'title', 'noscript', 'map', 'math', 'template', 'frame', 'frameset']);
const ALLOW = new Set(['p', 'div', 'span', 'em', 'i', 'strong', 'b', 'u', 's', 'sub', 'sup', 'br', 'hr', 'blockquote', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'a', 'img', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'figure', 'figcaption', 'pre', 'code', 'small', 'cite', 'q', 'abbr', 'mark', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const REMAP = { section: 'div', article: 'div', aside: 'div', header: 'div', footer: 'div', main: 'div', nav: 'div', center: 'div', strike: 's', del: 's', ins: 'u', big: 'span', tt: 'code', font: 'span', kbd: 'code', samp: 'code', var: 'i', dfn: 'i', address: 'div', details: 'div', summary: 'div', label: 'span', body: 'div', html: 'div', fieldset: 'div', legend: 'div', ruby: 'span', rt: 'span', rb: 'span', bdi: 'span', bdo: 'span', time: 'span', data: 'span', output: 'span', picture: 'span', source: 'span' };
function alignOf(node) {
  const st = (node.getAttribute('style') || '').toLowerCase(), cl = (node.getAttribute('class') || '').toLowerCase(), al = (node.getAttribute('align') || '').toLowerCase();
  if (/text-align\s*:\s*center/.test(st) || al === 'center' || /(^|[\s_-])(cent(er|ered|re)|centrat)/.test(cl)) return 'center';
  if (/text-align\s*:\s*right/.test(st) || al === 'right' || /(^|[\s_-])(right|dreapta)/.test(cl)) return 'right';
  return '';
}
function sanitize(src, out, base, depth) {
  for (const n of src.childNodes) {
    if (n.nodeType === 3) { out.appendChild(document.createTextNode(n.data)); continue; }
    if (n.nodeType !== 1) continue;
    const tag = (n.localName || '').toLowerCase();
    if (/(^|\s)(licensetpl|mw-empty-elt|navbox|navbox-styles|ws-noexport|noprint|metadata|mw-editsection|ws-header|reference-text)(\s|$)/.test(n.getAttribute('class') || '')) continue;
    if (DROP.has(tag) || n.hasAttribute('hidden') || /display\s*:\s*none/i.test(n.getAttribute('style') || '')) continue;
    if (tag === 'svg') {
      const im = n.querySelector('image');
      const href = im && (im.getAttribute('href') || im.getAttribute('xlink:href'));
      if (href && base) { const x = document.createElement('img'); x.setAttribute('data-p', resolve(base, href)); x.setAttribute('alt', ''); out.appendChild(x); }
      continue;
    }
    const t = ALLOW.has(tag) ? tag : REMAP[tag];
    if (!t || depth > 120) { sanitize(n, out, base, depth + 1); continue; }
    const el = document.createElement(t);
    const id = n.getAttribute('id') || (tag === 'a' ? n.getAttribute('name') : '');
    if (id) el.setAttribute('data-id', id);
    if (t === 'a') {
      const hr = n.getAttribute('href') || '';
      if (/^(https?:|mailto:)/i.test(hr)) el.setAttribute('data-x', hr);
      else if (hr && !/^[a-z][a-z0-9+.-]*:/i.test(hr) && base) el.setAttribute('data-h', resolve(base, hr));
    } else if (t === 'img') {
      const s = n.getAttribute('src') || n.getAttribute('data-src') || '';
      if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(s)) el.setAttribute('src', s);
      else if (s && base) el.setAttribute('data-p', resolve(base, s));
      else continue;
      el.setAttribute('alt', n.getAttribute('alt') || '');
      out.appendChild(el); continue;
    } else if (t === 'td' || t === 'th') {
      for (const k of ['colspan', 'rowspan']) { const v = parseInt(n.getAttribute(k), 10); if (v > 1 && v < 20) el.setAttribute(k, v); }
    }
    const al = alignOf(n);
    if (al) el.setAttribute('data-al', al);
    if (t !== 'br' && t !== 'hr') sanitize(n, el, base, depth + 1);
    out.appendChild(el);
  }
  return out;
}
// un „capitol” = bucăți HTML de mărime rezonabilă (paginare rapidă pe telefon)
const PART_MAX = 42000;
function finishChapter(box) {
  let root = box;
  for (let k = 0; k < 10; k++) {
    const els = [...root.children];
    const txt = [...root.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (els.length === 1 && els[0].tagName === 'DIV' && !txt) root = els[0]; else break;
  }
  const parts = [], texts = [], lens = [], idPart = {};
  let cur = [], curText = '';
  const flush = () => { if (!cur.length) return; parts.push(cur.join('')); texts.push(curText.toLowerCase()); lens.push(Math.max(1, curText.length)); cur = []; curText = ''; };
  for (const n of [...root.childNodes]) {
    let html, tx;
    if (n.nodeType === 3) { if (!n.data.trim()) continue; html = esc(n.data); tx = n.data; }
    else if (n.nodeType === 1) { html = n.outerHTML; tx = n.textContent; }
    else continue;
    if (curText.length > 0 && (curText.length + tx.length > PART_MAX || (curText.length > 16000 && /^H[12]$/.test(n.tagName || '')))) flush();
    if (n.nodeType === 1) {
      if (n.getAttribute('data-id')) idPart[n.getAttribute('data-id')] = parts.length;
      for (const d of n.querySelectorAll('[data-id]')) idPart[d.getAttribute('data-id')] = parts.length;
    }
    cur.push(html); curText += tx;
  }
  flush();
  const hasImg = !!root.querySelector('img');
  if (!parts.length) { parts.push(''); texts.push(''); lens.push(1); }
  const cum = []; let tot = 0;
  for (const l of lens) { cum.push(tot); tot += l; }
  return { parts, texts, lens, cum, total: Math.max(1, tot), idPart, hasImg, empty: tot < 2 && !hasImg };
}
function txtToDom(text) {
  const box = document.createElement('div');
  text = text.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
  const dbl = /\n\s*\n/.test(text);
  const paras = dbl ? text.split(/\n\s*\n/) : text.split('\n');
  const CH = /^\s*(CHAPTER|Chapter|CAPITOLUL|Capitolul|PARTEA|Partea|PART|Part|BOOK|Book|CARTEA|Cartea|ACT|Actul|LIVRE|Chapitre|CHAPITRE|KAPITEL|Kapitel)\b[\s\S]{0,70}$/;
  let n = 0;
  for (const p0 of paras) {
    const p = p0.trim();
    if (!p) continue;
    const one = p.replace(/\s*\n\s*/g, ' ');
    if (one.length < 80 && CH.test(one)) { const hh = document.createElement('h2'); hh.setAttribute('data-id', 't' + n++); hh.textContent = one; box.appendChild(hh); continue; }
    const el = document.createElement('p');
    el.textContent = dbl ? one : p;
    box.appendChild(el);
  }
  return box;
}

// =====================================================================
// Încărcarea unei cărți: EPUB / TXT / HTML → obiect „book”
// =====================================================================
async function loadBook(name) {
  const ext = (/\.([^.]+)$/.exec(name) || [])[1].toLowerCase();
  const r = await fetch(fileUrl(DIR + '/' + name), { headers: { 'x-mozaic': '1' } });
  if (!r.ok) throw new Error('nu pot citi fișierul din biblioteca ta');
  const buf = await r.arrayBuffer();
  if (ext === 'epub') return parseEpub(buf);
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('windows-1252').decode(buf); }
  return plainBook(name, text, ext);
}
function plainBook(name, text, ext) {
  let box, title = noExt(name), lang = '';
  if (ext === 'html' || ext === 'htm') {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    title = (doc.title || title).trim();
    lang = (doc.documentElement.getAttribute('lang') || '').slice(0, 2);
    box = sanitize(doc.body, document.createElement('div'), null, 0);
    let k = 0;
    for (const hd of box.querySelectorAll('h1,h2,h3')) if (!hd.getAttribute('data-id')) hd.setAttribute('data-id', 'h' + k++);
  } else box = txtToDom(text);
  const ch = finishChapter(box);
  const toc = [...box.querySelectorAll('h1,h2,h3')].filter(x => x.getAttribute('data-id') && x.textContent.trim()).map(x => ({ title: x.textContent.trim().replace(/\s+/g, ' ').slice(0, 90), sec: 0, frag: x.getAttribute('data-id'), depth: x.tagName === 'H3' ? 1 : 0 }));
  return { title, author: '', lang, secs: [{ path: name, w: ch.total }], toc, chapter: async () => ch, imgUrl: async () => null, close() { } };
}
async function parseEpub(buf) {
  const zip = await openZip(buf);
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const kidsOf = (el, nm) => [...el.children].filter(c => c.localName === nm);
  const cont = xml(await zip.text('META-INF/container.xml'));
  const rf = cont.getElementsByTagName('rootfile')[0];
  if (!rf) throw new Error('EPUB fără container valid');
  const opfPath = decodeURI(rf.getAttribute('full-path'));
  const opf = xml(await zip.text(opfPath));
  if (opf.getElementsByTagName('parsererror').length) throw new Error('EPUB cu descriere deteriorată');
  const base = { path: opfPath };
  const man = {};
  for (const it of opf.getElementsByTagName('item')) man[it.getAttribute('id')] = { href: resolve(base, it.getAttribute('href')), type: it.getAttribute('media-type') || '', props: it.getAttribute('properties') || '' };
  const meta = nm => { const e = opf.getElementsByTagNameNS('*', nm)[0]; return e ? e.textContent.trim().replace(/\s+/g, ' ') : ''; };
  const spine = [...opf.getElementsByTagName('itemref')].map(x => man[x.getAttribute('idref')]).filter(x => x && /html|xml/.test(x.type));
  if (!spine.length) throw new Error('EPUB fără capitole');
  const secs = spine.map(x => ({ path: x.href, w: Math.max(200, zip.size(x.href)) }));
  const secIdx = {}; secs.forEach((s, i) => { secIdx[s.path] = i; });
  let coverPath = '';
  const cm = [...opf.getElementsByTagName('meta')].find(m => m.getAttribute('name') === 'cover');
  const ci = Object.values(man).find(x => /cover-image/.test(x.props)) || (cm && man[cm.getAttribute('content')]);
  if (ci && /image/.test(ci.type)) coverPath = ci.href;
  const toc = [];
  try {
    const nav = Object.values(man).find(x => /\bnav\b/.test(x.props));
    const ncx = Object.values(man).find(x => /ncx/.test(x.type));
    const addTo = (title, href, depth, bp) => {
      const full = resolve(bp, href), at = full.indexOf('#'), pth = at >= 0 ? full.slice(0, at) : full;
      if (pth in secIdx) toc.push({ title: title.trim().replace(/\s+/g, ' ').slice(0, 100) || 'fără titlu', sec: secIdx[pth], frag: at >= 0 ? full.slice(at + 1) : '', depth });
    };
    if (nav) {
      const doc = new DOMParser().parseFromString(await zip.text(nav.href), 'text/html');
      const navs = [...doc.querySelectorAll('nav')];
      const nv = navs.find(x => /toc/.test(x.getAttribute('epub:type') || x.getAttribute('type') || '')) || navs[0];
      const walk = (ol, d) => {
        for (const li of ol.children) {
          if (li.localName !== 'li') continue;
          const a = li.querySelector(':scope > a') || li.querySelector(':scope > span');
          if (a && a.getAttribute('href')) addTo(a.textContent, a.getAttribute('href'), d, { path: nav.href });
          const sub = li.querySelector(':scope > ol'); if (sub) walk(sub, d + 1);
        }
      };
      const ol = nv && nv.querySelector('ol'); if (ol) walk(ol, 0);
    }
    if (!toc.length && ncx) {
      const d = xml(await zip.text(ncx.href));
      const walk = (pt, dp) => {
        for (const np of kidsOf(pt, 'navPoint')) {
          const lb = np.getElementsByTagName('text')[0], ct = kidsOf(np, 'content')[0];
          if (lb && ct) addTo(lb.textContent, ct.getAttribute('src'), dp, { path: ncx.href });
          walk(np, dp + 1);
        }
      };
      const nm = d.getElementsByTagName('navMap')[0]; if (nm) walk(nm, 0);
    }
  } catch { /* fără cuprins */ }
  if (!toc.length) secs.forEach((s, i) => { if (s.w > 1500) toc.push({ title: 'Partea ' + (i + 1), sec: i, frag: '', depth: 0 }); });
  const cache = new Map(), imgs = new Map();
  const chapter = async i => {
    if (cache.has(i)) return cache.get(i);
    const sp = secs[i].path, raw = await zip.text(sp);
    let doc = new DOMParser().parseFromString(raw, 'application/xhtml+xml');
    if (doc.getElementsByTagName('parsererror').length) doc = new DOMParser().parseFromString(raw, 'text/html');
    const body = doc.querySelector('body') || doc.documentElement;
    const ch = finishChapter(sanitize(body, document.createElement('div'), { path: sp }, 0));
    cache.set(i, ch);
    if (cache.size > 12) cache.delete(cache.keys().next().value);
    return ch;
  };
  const imgUrl = async p => {
    if (imgs.has(p)) return imgs.get(p);
    let u = null;
    try {
      const data = await zip.read(p), ext = (/\.([a-z0-9]+)$/i.exec(p) || [])[1];
      u = URL.createObjectURL(new Blob([data], { type: MIMEI[(ext || '').toLowerCase()] || 'image/jpeg' }));
    } catch { /* imagine lipsă */ }
    imgs.set(p, u);
    return u;
  };
  return {
    title: meta('title'), author: meta('creator'), lang: meta('language').slice(0, 2), secs, toc, chapter, imgUrl,
    coverBlob: async () => { if (!coverPath) return null; try { return await zip.read(coverPath); } catch { return null; } },
    close() { for (const u of imgs.values()) if (u) URL.revokeObjectURL(u); imgs.clear(); },
  };
}
// copertă + titlu pentru EPUB-urile puse de utilizator (în fundal, pe rând)
const coverQ = []; let coverBusy = false; const coverTried = new Set();
function queueCover(name, size, done) {
  if (!/\.epub$/i.test(name) || coverTried.has(name) || size > 30e6 || rec(name).nocov) return;
  coverTried.add(name); coverQ.push({ name, done });
  if (!coverBusy) coverLoop();
}
async function coverLoop() {
  coverBusy = true;
  while (coverQ.length) {
    const { name, done } = coverQ.shift();
    const rc = rec(name);
    try {
      const r = await fetch(fileUrl(DIR + '/' + name), { headers: { 'x-mozaic': '1' } });
      const b = await parseEpub(await r.arrayBuffer());
      rc.title = rc.title || b.title; rc.author = rc.author || b.author; rc.lang = rc.lang || b.lang;
      const data = await b.coverBlob();
      if (data) {
        const bm = await createImageBitmap(new Blob([data]));
        const sc = Math.min(1, 260 / bm.width), cv = document.createElement('canvas');
        cv.width = Math.round(bm.width * sc); cv.height = Math.round(bm.height * sc);
        cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
        COV[name] = cv.toDataURL('image/jpeg', .78);
        const ks = Object.keys(COV); if (ks.length > 60) delete COV[ks[0]];
        try { localStorage.setItem(CKEY, JSON.stringify(COV)); } catch { /* plin */ }
      } else rc.nocov = true;
      b.close(); saveLocal(); done && done(name);
    } catch { rc.nocov = true; }
    await sleep(80);
  }
  coverBusy = false;
}

// =====================================================================
// Copertă (imagine + copertă generată dedesubt)
// =====================================================================
function genCover(title, author) {
  const hu = hash(title) % 360, len = String(title).length;
  const g = E('div', 'bb-gc');
  g.style.background = `linear-gradient(160deg, hsl(${hu} 42% 30%), hsl(${(hu + 35) % 360} 46% 13%))`;
  const t = E('div', 't', title); t.style.fontSize = len > 50 ? '11px' : len > 28 ? '13.5px' : len > 14 ? '16px' : '19px';
  g.append(t, E('div', 'o'), E('div', 'a', author || ''));
  return g;
}
function coverEl(o) { // o: { title, author, cover (url sau data:) }
  const wrap = E('div', 'bb-cv');
  wrap.append(genCover(o.title, o.author));
  if (o.cover) {
    const im = h('img', { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' });
    let tried = false;
    im.onload = () => im.classList.add('ld');
    im.onerror = () => { if (!tried && /^http/.test(o.cover)) { tried = true; im.src = '/api/pipe?url=' + enc(o.cover); } else im.remove(); };
    im.src = o.cover;
    wrap.append(im);
  }
  return wrap;
}
const bookView = n => { const r = S.books[n] || {}; return { title: r.title || noExt(n), author: r.author || '', cover: r.cover || COV[n] || ((PDFX.test(n) || CBX.test(n)) ? '/api/arhive/cover?path=' + enc(DIR + '/' + n) : '') }; };

// =====================================================================
// CITITORUL
// =====================================================================
const APP = { refresh: null };
function openReader(name, from) {
  const bv = bookView(name);
  let fly = null, flyAnimDone = Promise.resolve();
  if (from && from.isConnected) {
    const lr = document.getElementById('layers').getBoundingClientRect(), s = from.getBoundingClientRect();
    const pers = E('div', 'bb-flyp'); pers.style.cssText = `left:${lr.left}px;top:${lr.top}px;width:${lr.width}px;height:${lr.height}px`;
    fly = E('div', 'bb-fly'); fly.style.cssText = `width:${lr.width}px;height:${lr.height}px`;
    fly.append(coverEl(bv));
    pers.append(fly); document.body.append(pers); fly._pers = pers;
    const a = fly.animate([{ transformOrigin: '0 0', transform: `translate(${s.left - lr.left}px,${s.top - lr.top}px) scale(${s.width / lr.width},${s.height / lr.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' });
    flyAnimDone = a.finished.catch(() => { });
  }
  const finishFly = async () => {
    if (!fly) return;
    await flyAnimDone;
    fly.style.transformOrigin = '0 50%';
    const a = fly.animate([{ transform: 'none', opacity: 1 }, { transform: 'rotateY(-112deg)', opacity: 1, offset: .85 }, { transform: 'rotateY(-118deg)', opacity: 0 }], { duration: 640, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
    await a.finished.catch(() => { });
    killFly();
  };
  const killFly = () => { if (fly) { fly._pers.remove(); fly = null; } };
  setTimeout(() => { if (fly) finishFly(); }, 7000);    // plasă de siguranță: coperta nu rămâne niciodată blocată
  return layer((el, close) => buildReader(el, close, name, finishFly, killFly), 'bb-layer');
}

function buildReader(layerEl, close, name, finishFly, killFly) {
  const C = cfg(), rcd = rec(name);
  const R = { book: null, i: 0, j: 0, ch: null, page: 0, pages: 1, W: 0, step: 0, colW: 0, gap: 0, H: 0, tok: 0, busy: true, tts: false, spoken: new WeakSet(), closed: false, panelTab: 'toc', sliding: false };
  const root = E('div', 'bb-rd'); root.dataset.th = C.th; root.dataset.ff = C.ff;
  const flow = E('div', 'bb-flow'); flow.style.setProperty('--rfs', C.fs + 'px'); flow.style.setProperty('--rlh', C.lh);
  const view = E('div', 'bb-view', flow);
  const run = E('div', 'bb-run'), foot = E('div', 'bb-foot'), fl = E('span'), fr = E('span'); foot.append(fl, fr);
  const shade = E('div', 'bb-shade');
  const ib = (icon, label, fn) => h('button', { class: 'bb-ib', 'aria-label': label, html: ic(icon, ''), onclick: e => { e.stopPropagation(); fn(); } });
  const ttl = E('div', 'tt');
  const bBack = ib('back', 'înapoi', () => close());
  const bFind = ib('search', 'caută în carte', () => openPanel('find'));
  const bToc = ib('bmenu', 'cuprins', () => openPanel('toc'));
  const bAa = ib('btext', 'aspect', () => toggleSet());
  const bMark = ib('bmark', 'semn de carte', () => toggleMark());
  const bTts = ib('bspeak', 'citește-mi', () => toggleTts());
  const top = E('div', 'bb-top', bBack, ttl, bFind, bToc, bAa, bMark, bTts);
  const slider = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'poziția în carte' });
  const lbl1 = E('span'), lbl2 = E('span');
  const bot = E('div', 'bb-bot', E('div', 'lb', lbl1, lbl2), slider);
  const loadEl = E('div', 'bb-ld', E('div', '', anim.dots(), E('div', 'tx', 'deschid cartea…')));
  const panel = E('div', 'bb-panel'), setp = E('div', 'bb-set');
  root.append(view, shade, run, foot, top, bot, panel, setp, loadEl);
  layerEl.append(root);

  const toast2 = t => { const d = E('div', 'bb-toast', t); root.append(d); setTimeout(() => d.remove(), 1800); };
  const sizeIt = () => {
    const w = view.clientWidth, hgt = view.clientHeight, pad = Math.round(clamp(w * 0.06, 18, 34));
    R.colW = Math.max(120, w - pad * 2); R.gap = pad * 2; R.step = R.colW + R.gap; R.H = hgt;
    flow.style.left = pad + 'px'; flow.style.width = R.colW + 'px'; flow.style.columnWidth = R.colW + 'px'; flow.style.columnGap = R.gap + 'px'; flow.style.height = hgt + 'px';
    flow.style.setProperty('--rh', hgt + 'px');
  };
  const setX = (x, an) => { flow.style.transition = an ? 'transform .34s cubic-bezier(.22,.8,.25,1)' : 'none'; flow.style.transform = `translate3d(${x}px,0,0)`; };
  const setPage = (n, an, dir) => {
    R.page = clamp(n, 0, R.pages - 1);
    setX(-R.page * R.step, an);
    if (an && dir) shade.animate([{ opacity: 0 }, { opacity: .55, offset: .4 }, { opacity: 0 }], { duration: 340 });
    update();
  };
  const sizesBefore = i => { let s = 0; for (let k = 0; k < i; k++) s += R.book.secs[k].w; return s; };
  const totalW = () => R.book.secs.reduce((a, s) => a + s.w, 0);
  const fNow = end => R.ch ? (R.ch.cum[R.j] + ((R.page + (end ? 1 : 0)) / R.pages) * R.ch.lens[R.j]) / R.ch.total : 0;
  const pctNow = () => clamp((sizesBefore(R.i) + fNow(true) * R.book.secs[R.i].w) / totalW(), 0, 1);
  const titleNow = () => {
    let t = '';
    for (const e of R.book.toc) {
      if (e.sec < R.i) t = e.title;
      else if (e.sec === R.i) { if (!e.frag || (R.ch.idPart[e.frag] ?? 0) <= R.j) t = e.title; else break; }
      else break;
    }
    return t || R.book.title;
  };
  const marksHere = () => { const f0 = fNow(false), f1 = fNow(true); return (rcd.marks || []).filter(x => x.i === R.i && x.f >= f0 - 1e-6 && x.f < f1 - 1e-6); };
  function update() {
    if (!R.ch) return;
    const p = pctNow(), pg = `pagina ${R.page + 1} din ${R.pages} · capitolul ${R.i + 1} din ${R.book.secs.length}`, t = titleNow();
    run.textContent = t; ttl.textContent = R.book.title;
    fl.textContent = pg; fr.textContent = Math.round(p * 100) + '%';
    lbl1.textContent = t + ' · ' + pg; lbl2.textContent = Math.round(p * 100) + '%';
    if (!R.sliding) slider.value = Math.round(p * 1000);
    const has = marksHere().length > 0;
    bMark.classList.toggle('on', has); bMark.innerHTML = ic(has ? 'bmarkf' : 'bmark', '');
    rcd.pos = { i: R.i, f: +fNow(false).toFixed(5), pct: +p.toFixed(4), t }; rcd.pt = Date.now(); rcd.last = Date.now();
    persist();
  }
  async function fillImages() {
    await Promise.all([...flow.querySelectorAll('img[data-p]')].map(async im => {
      const u = await Promise.race([R.book.imgUrl(im.getAttribute('data-p')).catch(() => null), sleep(4000).then(() => null)]);
      if (!u) { im.remove(); return; }
      im.src = u;
      await Promise.race([im.decode().catch(() => { }), sleep(4000)]);
    }));
  }
  async function renderPart(ch, j) {
    flow.lang = R.book.lang || 'ro';
    flow.innerHTML = ch.parts[j];
    R.spoken = new WeakSet();
    sizeIt(); R.page = 0; setX(0, false);
    await Promise.race([fillImages(), sleep(5000)]);   // o imagine lipsă nu blochează deschiderea
    await new Promise(r => requestAnimationFrame(r));
    R.pages = Math.max(1, Math.round((flow.scrollWidth + R.gap) / R.step));
  }
  function pageOf(el) {
    if (!el) return 0;
    const r = el.getClientRects()[0] || el.getBoundingClientRect();
    return clamp(Math.floor((r.left - flow.getBoundingClientRect().left + 2) / R.step), 0, R.pages - 1);
  }
  async function load(i, o = {}) {
    const tok = ++R.tok; R.busy = true;
    stopSpeech(false);
    let ch;
    try { ch = await R.book.chapter(i); } catch { R.busy = false; toast2('nu pot deschide capitolul'); return; }
    if (tok !== R.tok) return;
    if (ch.empty && o.dir && i + o.dir >= 0 && i + o.dir < R.book.secs.length) return load(i + o.dir, { ...o, last: o.dir < 0 });
    let j = 0;
    if (o.last) j = ch.parts.length - 1;
    else if (o.f != null) { const T = o.f * ch.total; for (let k = 0; k < ch.parts.length; k++) if (ch.cum[k] <= T + 1e-6) j = k; }
    else if (o.frag) j = ch.idPart[o.frag] || 0;
    else if (o.pj != null) j = o.pj;
    else if (o.j != null) j = o.j;
    await renderPart(ch, j);
    if (tok !== R.tok) return;
    let page = 0;
    if (o.last) page = R.pages - 1;
    else if (o.f != null) { const fr2 = (o.f * ch.total - ch.cum[j]) / Math.max(1, ch.lens[j]); page = clamp(Math.floor(fr2 * R.pages + 1e-6), 0, R.pages - 1); }
    else if (o.frag) { let t = null; try { t = flow.querySelector('[data-id="' + CSS.escape(o.frag) + '"]'); } catch { /* id ciudat */ } page = pageOf(t); }
    else if (o.off != null) page = highlightAt(o.off, o.q);
    R.i = i; R.j = j; R.ch = ch; R.busy = false;
    setPage(page, false);
    if (o.fade) flow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    if (o.resume) resumeSpeech();
  }
  function highlightAt(off, q) {
    const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
    let acc = 0, n;
    while ((n = walker.nextNode())) {
      const len = n.data.length;
      if (off >= acc && off < acc + len) {
        const lo = off - acc;
        try {
          const rg = document.createRange(); rg.setStart(n, lo); rg.setEnd(n, Math.min(len, lo + (q ? q.length : 1)));
          const pg = pageOf({ getClientRects: () => rg.getClientRects(), getBoundingClientRect: () => rg.getBoundingClientRect() });
          if (q && lo + q.length <= len) { const mk = document.createElement('mark'); mk.className = 'bb-hl'; rg.surroundContents(mk); }
          return pg;
        } catch { return 0; }
      }
      acc += len;
    }
    return 0;
  }
  const bounce = d => { flow.style.transition = 'transform .12s'; flow.style.transform = `translate3d(${-R.page * R.step + d * 26}px,0,0)`; setTimeout(() => setX(-R.page * R.step, true), 130); };
  function next() {
    if (R.busy) return;
    if (R.page < R.pages - 1) { setPage(R.page + 1, true, 1); resumeSpeech(); return; }
    if (R.j < R.ch.parts.length - 1) return load(R.i, { j: R.j + 1, fade: true, resume: R.tts });
    if (R.i < R.book.secs.length - 1) return load(R.i + 1, { dir: 1, fade: true, resume: R.tts });
    bounce(-1); toast2('sfârșitul cărții');
  }
  function prev() {
    if (R.busy) return;
    if (R.page > 0) { setPage(R.page - 1, true, -1); resumeSpeech(); return; }
    if (R.j > 0) return load(R.i, { j: R.j - 1, last: true, fade: true, resume: R.tts });
    if (R.i > 0) return load(R.i - 1, { dir: -1, last: true, fade: true, resume: R.tts });
    bounce(1);
  }
  const goFrac = p => {
    const T = p * totalW(); let i = 0, acc = 0;
    for (; i < R.book.secs.length - 1; i++) { if (acc + R.book.secs[i].w > T) break; acc += R.book.secs[i].w; }
    load(i, { f: clamp((T - acc) / R.book.secs[i].w, 0, .9999), fade: true, dir: 1 });
  };
  // ---- gesturi ----
  let g = null;
  view.addEventListener('pointerdown', e => {
    if (R.busy || e.button > 0) return;
    g = { x: e.clientX, y: e.clientY, t: performance.now(), drag: false, id: e.pointerId, lx: e.clientX, lt: performance.now(), v: 0 };
  });
  view.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.drag && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.2) { g.drag = true; try { view.setPointerCapture(g.id); } catch { /* ok */ } }
    if (!g.drag) return;
    const now = performance.now();
    g.v = (e.clientX - g.lx) / Math.max(1, now - g.lt); g.lx = e.clientX; g.lt = now;
    let off = dx;
    const atStart = R.page === 0 && R.i === 0 && R.j === 0, atEnd = R.page === R.pages - 1 && R.i === R.book.secs.length - 1 && R.j === R.ch.parts.length - 1;
    if ((dx > 0 && atStart) || (dx < 0 && atEnd)) off = dx * .25;
    flow.style.transition = 'none'; flow.style.transform = `translate3d(${-R.page * R.step + off}px,0,0)`;
  });
  view.addEventListener('pointerup', e => {
    if (!g || e.pointerId !== g.id) return;
    const gg = g; g = null;
    const dx = e.clientX - gg.x;
    if (gg.drag) {
      if (dx < -60 || (gg.v < -.5 && dx < -16)) next();
      else if (dx > 60 || (gg.v > .5 && dx > 16)) prev();
      else setX(-R.page * R.step, true);
    } else if (performance.now() - gg.t < 600 && Math.abs(dx) < 10) tap(e);
  });
  view.addEventListener('pointercancel', () => { if (g) { g = null; setX(-R.page * R.step, true); } });
  const panelOpen = () => panel.classList.contains('open');
  function tap(e) {
    if (panelOpen() || setp.classList.contains('open')) { closePanels(); return; }
    const a = e.target && e.target.closest && e.target.closest('a');
    if (a) { link(a); return; }
    const w = view.clientWidth, x = e.clientX - view.getBoundingClientRect().left;
    if (root.classList.contains('chrome')) { showChrome(false); return; }
    if (x < w * .3) prev(); else if (x > w * .7) next(); else showChrome(true);
  }
  async function link(a) {
    const x = a.getAttribute('data-x'), hh = a.getAttribute('data-h');
    if (x) { if (await confirmBox('Deschid linkul?', x.slice(0, 120), 'deschide')) window.open(x, '_blank', 'noopener'); return; }
    if (!hh) return;
    const at = hh.indexOf('#'), p = at >= 0 ? hh.slice(0, at) : hh, frag = at >= 0 ? hh.slice(at + 1) : '';
    const i = p ? R.book.secs.findIndex(s => s.path === p) : R.i;
    if (i < 0) { toast2('legătura duce în afara cărții'); return; }
    if (i === R.i && frag && (R.ch.idPart[frag] || 0) === R.j) {
      let t = null; try { t = flow.querySelector('[data-id="' + CSS.escape(frag) + '"]'); } catch { /* ok */ }
      if (t) { setPage(pageOf(t), true, 1); return; }
    }
    load(i, { frag, fade: true });
  }
  const showChrome = on => { root.classList.toggle('chrome', on); };
  const keyH = e => {
    if (!layerEl.isConnected || panelOpen() || /INPUT/.test((document.activeElement || {}).tagName || '')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') next(); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev();
  };
  document.addEventListener('keydown', keyH);
  slider.addEventListener('input', () => { R.sliding = true; lbl2.textContent = Math.round(slider.value / 10) + '%'; });
  slider.addEventListener('change', () => { R.sliding = false; goFrac(slider.value / 1000); });
  // ---- semne de carte ----
  function toggleMark() {
    const here = marksHere();
    if (here.length) { rcd.marks = (rcd.marks || []).filter(m => !here.includes(m)); toast2('semn de carte șters'); }
    else {
      const txt = pageText().replace(/\s+/g, ' ').trim().slice(0, 70);
      (rcd.marks = rcd.marks || []).push({ i: R.i, f: +fNow(false).toFixed(5), l: txt || R.book.title, c: titleNow(), t: Date.now() });
      toast2('semn de carte adăugat');
    }
    rcd.mt = Date.now(); persist(); update(); if (panelOpen() && R.panelTab === 'marks') drawPanel();
  }
  // ---- panou: cuprins / semne / căutare ----
  function closePanels() { panel.classList.remove('open'); setp.classList.remove('open'); const a = document.activeElement; if (a && a.blur) a.blur(); }
  function openPanel(tab) { setp.classList.remove('open'); R.panelTab = tab; drawPanel(); requestAnimationFrame(() => panel.classList.add('open')); }
  function drawPanel() {
    const tabs = E('div', 'bb-tabs');
    for (const [k, t] of [['toc', 'cuprins'], ['marks', 'semne'], ['find', 'caută']]) tabs.append(h('button', { class: R.panelTab === k ? 'on' : '', onclick: () => { R.panelTab = k; drawPanel(); } }, t));
    tabs.append(h('button', { class: 'x', 'aria-label': 'închide', html: ic('x', ''), onclick: closePanels }));
    const body = E('div', 'bb-pl');
    panel.replaceChildren(tabs);
    panel.append(R.panelTab === 'find' ? drawFind(body) : body);
    if (R.panelTab === 'toc') {
      if (!R.book.toc.length) body.append(E('div', 'bb-emp', 'Cartea nu are cuprins.'));
      const t0 = titleNow(); let curIdx = -1;
      R.book.toc.forEach((e, k) => { if (e.title === t0) curIdx = k; });
      R.book.toc.forEach((e, k) => body.append(h('button', { class: 'bb-li' + (k === curIdx ? ' cur' : ''), style: { paddingLeft: (20 + e.depth * 18) + 'px' }, onclick: () => { closePanels(); load(e.sec, { frag: e.frag, fade: true, dir: 1 }); } }, E('span', 'g', e.title))));
      setTimeout(() => { const c = body.querySelector('.cur'); if (c) body.scrollTop = Math.max(0, c.offsetTop - 120); }, 30);
    } else if (R.panelTab === 'marks') {
      const ms = (rcd.marks || []).slice().sort((a, b) => a.i - b.i || a.f - b.f);
      if (!ms.length) body.append(E('div', 'bb-emp', 'Niciun semn de carte încă.\nFolosește iconița de semn din bara de sus ca să marchezi pagina.'));
      for (const m of ms) {
        const row = E('div', 'bb-li');
        const go = h('button', { class: 'g', style: { textAlign: 'left', color: 'inherit', minHeight: '44px' }, onclick: () => { closePanels(); load(m.i, { f: m.f, fade: true, dir: 1 }); } }, m.l || 'pagină marcată', E('span', 's', (m.c || '') + ' · ' + Math.round(((sizesBefore(m.i) + m.f * R.book.secs[m.i].w) / totalW()) * 100) + '%'));
        row.append(go, h('button', { class: 'bb-ib', 'aria-label': 'șterge', html: ic('x', ''), onclick: () => { rcd.marks = rcd.marks.filter(x => x !== m); rcd.mt = Date.now(); persist(); update(); drawPanel(); } }));
        body.append(row);
      }
    }
  }
  let findState = { q: '', res: [], busy: false };
  function drawFind(body) {
    const inp = h('input', { type: 'search', placeholder: 'caută în carte…', value: findState.q, enterkeyhint: 'search', 'aria-label': 'caută în carte' });
    const go = h('button', { class: 'bb-ib', 'aria-label': 'caută', html: ic('search', ''), onclick: () => doFind() });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') doFind(); });
    const wrap = E('div', '', E('div', 'bb-sq', inp, go), body); wrap.style.cssText = 'display:flex;flex-direction:column;flex:1;min-height:0';
    const show = () => {
      body.replaceChildren();
      if (findState.busy && !findState.res.length) body.append(E('div', 'bb-emp', 'caut…'));
      else if (findState.q && !findState.busy && !findState.res.length) body.append(E('div', 'bb-emp', 'Nicio potrivire pentru „' + findState.q + '”.'));
      else if (!findState.q) body.append(E('div', 'bb-emp', 'Scrie un cuvânt sau o frază.'));
      for (const r of findState.res) {
        const q = findState.q, b = h('button', { class: 'bb-li', onclick: () => { closePanels(); load(r.i, { off: r.off, pj: r.j, q, fade: true }); } });
        const g2 = E('span', 'g'); g2.innerHTML = esc(r.pre) + '<mark>' + esc(r.hit) + '</mark>' + esc(r.post);
        g2.append(E('span', 's', r.title));
        b.append(g2); body.append(b);
      }
    };
    async function doFind() {
      const q = inp.value.trim().toLowerCase(); if (q.length < 2) return;
      findState = { q, res: [], busy: true }; show(); inp.blur();
      const res = [];
      for (let i = 0; i < R.book.secs.length && res.length < 120 && !R.closed; i++) {
        let ch; try { ch = await R.book.chapter(i); } catch { continue; }
        const title = (R.book.toc.filter(e => e.sec <= i).slice(-1)[0] || {}).title || '';
        for (let j = 0; j < ch.parts.length; j++) {
          const t = ch.texts[j]; let at = 0, c = 0;
          while ((at = t.indexOf(q, at)) >= 0 && res.length < 120 && c < 40) {
            res.push({ i, j, off: at, pre: '…' + t.slice(Math.max(0, at - 36), at), hit: t.slice(at, at + q.length), post: t.slice(at + q.length, at + q.length + 50) + '…', title });
            at += q.length; c++;
          }
        }
        if (i % 5 === 4 && findState.q === q) { findState.res = res.slice(); show(); await sleep(0); }
      }
      findState = { q, res, busy: false }; show();
    }
    show();
    if (!findState.q) setTimeout(() => inp.focus(), 380);
    return wrap;
  }
  // ---- aspect ----
  function toggleSet() {
    panel.classList.remove('open');
    if (setp.classList.contains('open')) { setp.classList.remove('open'); return; }
    const row = (lab, ...btns) => E('div', 'rw', E('label', '', lab), E('div', 'ch', ...btns));
    const cb = (txt, on, f, cls) => h('button', { class: (on ? 'on ' : '') + (cls || ''), onclick: f }, txt);
    const draw = () => {
      const c = cfg(), mid = E('div', '', c.fs + ' px'); mid.style.cssText = 'flex:1;text-align:center;align-self:center;color:var(--rs)';
      setp.replaceChildren(
        row('temă', cb('noapte', c.th === 'night', () => save({ th: 'night' }), 'th-n'), cb('sepia', c.th === 'sepia', () => save({ th: 'sepia' }), 'th-s'), cb('zi', c.th === 'day', () => save({ th: 'day' }), 'th-d')),
        row('literă', cb('cu serife', c.ff === 'serif', () => save({ ff: 'serif' })), cb('fără serife', c.ff === 'sans', () => save({ ff: 'sans' }))),
        row('mărime', cb('A−', false, () => save({ fs: clamp(c.fs - 1, 13, 32) })), mid, cb('A+', false, () => save({ fs: clamp(c.fs + 1, 13, 32) }))),
        row('spațiu', cb('strâns', c.lh < 1.5, () => save({ lh: 1.4 })), cb('normal', c.lh >= 1.5 && c.lh < 1.7, () => save({ lh: 1.55 })), cb('aerisit', c.lh >= 1.7, () => save({ lh: 1.8 }))));
    };
    const save = patch => {
      S.set = Object.assign({}, cfg(), patch); S.st = Date.now(); persist();
      const c = cfg(); root.dataset.th = c.th; root.dataset.ff = c.ff;
      flow.style.setProperty('--rfs', c.fs + 'px'); flow.style.setProperty('--rlh', c.lh);
      draw();
      if (patch.fs || patch.lh || patch.ff) relayout();
    };
    draw(); requestAnimationFrame(() => setp.classList.add('open'));
  }
  let relT = 0;
  function relayout() { if (!R.ch) return; clearTimeout(relT); relT = setTimeout(() => load(R.i, { f: fNow(false) }), 60); }
  const ro = new ResizeObserver(() => { if (R.ch && view.clientWidth !== R.W) { R.W = view.clientWidth; relayout(); } });
  // ---- citește-mi ----
  const ss = window.speechSynthesis;
  function pageBlocks() {
    const fx = flow.getBoundingClientRect().left + R.page * R.step - 0, out = [];
    for (const el of flow.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,pre,dd,dt,td,figcaption,blockquote,div')) {
      if ((el.tagName === 'DIV' || el.tagName === 'BLOCKQUOTE' || el.tagName === 'LI') && el.querySelector('p,div,li,h1,h2,h3,h4,h5,h6,blockquote')) continue;
      for (const r of el.getClientRects()) { const x = r.left - fx; if (r.width > 0 && x >= -R.gap / 2 && x < R.colW) { out.push(el); break; } }
    }
    return out.filter(e => e.textContent.trim());
  }
  const pageText = () => pageBlocks().map(e => e.textContent.trim()).join(' ');
  function voiceFor(lang) {
    const vs = ss.getVoices(), l = (lang || 'ro').slice(0, 2).toLowerCase();
    return vs.find(v => v.lang.toLowerCase().startsWith(l)) || null;
  }
  let speakTok = 0;
  function speakPage() {
    if (!ss || !R.tts) return;
    ss.cancel(); const tok = ++speakTok;
    const blocks = pageBlocks().filter(b => !R.spoken.has(b));
    const lang = R.book.lang || 'ro', v = voiceFor(lang);
    let k = 0;
    const one = () => {
      if (tok !== speakTok || !R.tts) return;
      const b = blocks[k++];
      if (!b) { advanceSpeech(tok); return; }
      R.spoken.add(b);
      const u = new SpeechSynthesisUtterance(b.textContent.trim().replace(/\s+/g, ' ').slice(0, 1500));
      u.lang = v ? v.lang : (lang === 'ro' ? 'ro-RO' : lang); if (v) u.voice = v;
      u.onstart = () => b.classList.add('bb-tts');
      u.onend = () => { b.classList.remove('bb-tts'); one(); };
      u.onerror = () => b.classList.remove('bb-tts');
      ss.speak(u);
    };
    one();
  }
  function advanceSpeech(tok) {
    if (tok !== speakTok || !R.tts) return;
    if (R.page < R.pages - 1) { setPage(R.page + 1, true, 1); setTimeout(speakPage, 400); }
    else if (R.j < R.ch.parts.length - 1 || R.i < R.book.secs.length - 1) next();
    else stopSpeech(true);
  }
  function resumeSpeech() { if (R.tts && ss) { speakTok++; ss.cancel(); setTimeout(speakPage, 420); } }
  function stopSpeech(off) { speakTok++; if (ss) ss.cancel(); flow.querySelectorAll('.bb-tts').forEach(e => e.classList.remove('bb-tts')); if (off) { R.tts = false; bTts.classList.remove('on', 'pl'); } }
  function toggleTts() {
    if (!ss) { toast2('citirea cu voce nu e disponibilă pe acest browser'); return; }
    if (R.tts) { stopSpeech(true); toast2('citirea s-a oprit'); return; }
    R.tts = true; bTts.classList.add('on', 'pl'); showChrome(false);
    const go = () => { if (!voiceFor(R.book.lang || 'ro')) toast2('nu găsesc voce pentru limba cărții; folosesc vocea implicită'); speakPage(); };
    if (ss.getVoices().length) go(); else { let d = false; ss.onvoiceschanged = () => { if (!d) { d = true; go(); } }; setTimeout(() => { if (!d) { d = true; go(); } }, 600); }
  }
  // ---- închidere ----
  layerEl._onclose = () => {
    R.closed = true; R.tok++; clearTimeout(relT);
    stopSpeech(true); document.removeEventListener('keydown', keyH); ro.disconnect();
    if (R.ch) { update(); persist(true); }
    try { R.book && R.book.close(); } catch { /* ok */ }
    killFly();
    APP.refresh && APP.refresh();
  };
  // ---- pornire ----
  (async () => {
    try {
      R.book = await loadBook(name);
      if (R.closed) { R.book.close(); return; }
      if (!rcd.title && R.book.title) rcd.title = R.book.title;
      if (!rcd.author && R.book.author) rcd.author = R.book.author;
      if (!rcd.lang && R.book.lang) rcd.lang = R.book.lang;
      if (!R.book.title) R.book.title = rcd.title || noExt(name);
      sizeIt(); R.W = view.clientWidth;
      const pos = rcd.pos;
      await load(pos && pos.i < R.book.secs.length ? pos.i : 0, pos ? { f: pos.f, dir: 1 } : { dir: 1 });
      if (R.closed) return;
      ro.observe(view);
      await finishFly();
      loadEl.classList.add('off'); setTimeout(() => loadEl.remove(), 400);
      showChrome(true); setTimeout(() => { if (!panelOpen()) showChrome(false); }, 2600);
    } catch (e) {
      killFly();
      loadEl.replaceChildren(E('div', '', E('div', 'tx', 'Nu pot deschide cartea.'), E('div', 'tx', String(e.message || e)), h('button', { class: 'btn', style: { margin: '14px auto 0', display: 'block' }, onclick: () => close() }, 'înapoi')));
      loadEl.style.padding = '30px';
    }
  })();
}

// =====================================================================
// Descărcare în /Cărți
// =====================================================================
async function pipeBlob(url, onProg) {
  const r = await fetch('/api/pipe?url=' + enc(url), { headers: { 'x-mozaic': '1' } });
  if (!r.ok) throw new Error(r.status === 503 || r.status === 502 ? 'serverul cărții nu răspunde acum' : r.status === 429 ? 'prea multe cereri, încearcă peste un minut' : 'descărcarea a eșuat (' + r.status + ')');
  const tot = +r.headers.get('content-length') || 0;
  if (!r.body || !r.body.getReader) return await r.blob();
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProg && onProg(tot ? got / tot : -1); }
  return new Blob(parts, { type: r.headers.get('content-type') || '' });
}
const isZip = async b => { const x = new Uint8Array(await b.slice(0, 2).arrayBuffer()); return x[0] === 0x50 && x[1] === 0x4b; };
function libNameFor(it, files) { return Object.keys(S.books).find(n => S.books[n].src && S.books[n].src.k === it.key && files.some(f => f.name === n)); }
async function download(it, onProg) {
  const base = nameOk(it.title + (it.kind === 'gb' ? ' - ' + it.author : '')) || 'carte';
  let blob, ext;
  if (it.kind === 'gb') {
    const cands = [[it.epub, 'epub'], [it.html, 'html'], [it.txt, 'txt']].filter(x => x[0]);
    if (!cands.length) throw new Error('cartea nu are un format de citit online');
    let err;
    for (const [u, e] of cands) {
      try {
        const b = await pipeBlob(u.replace(/^http:/, 'https:'), onProg);
        if (e === 'epub' && !(await isZip(b))) throw new Error('fișier EPUB invalid');
        if (b.size < 500) throw new Error('fișier gol');
        blob = b; ext = e; break;
      } catch (x) { err = x; }
    }
    if (!blob) throw err || new Error('descărcarea a eșuat');
  } else {
    try {
      const b = await pipeBlob('https://ws-export.wmcloud.org/?format=epub&lang=ro&page=' + enc(it.page.replace(/ /g, '_')), onProg);
      if (!(await isZip(b)) || b.size < 3000) throw new Error('nu e EPUB');
      blob = b; ext = 'epub';
    } catch {
      const j = await jget(WS + '?action=parse&prop=text&disablelimitreport=1&format=json&redirects=1&page=' + enc(it.page), 0);
      const html = j && j.parse && j.parse.text && j.parse.text['*'];
      if (!html) throw new Error('nu găsesc textul pe Wikisource');
      blob = new Blob(['<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><title>' + esc(it.title) + '</title></head><body><h1>' + esc(it.title) + '</h1>' + html + '</body></html>'], { type: 'text/html' });
      ext = 'html';
    }
  }
  let fname = base + '.' + ext, k = 2;
  while (S.books[fname] && !(S.books[fname].src && S.books[fname].src.k === it.key)) fname = base + ' (' + k++ + ').' + ext;
  await api('/file?path=' + enc(DIR + '/' + fname), { method: 'PUT', body: blob });
  Object.assign(rec(fname), { title: it.title, author: it.author === 'Wikisource' ? '' : it.author, cover: it.cover || '', lang: (it.langs || [])[0] || '', src: { k: it.key } });
  persist(true);
  return fname;
}

// =====================================================================
// Interfața aplicației
// =====================================================================
const fmtN = n => n >= 1000 ? Math.round(n / 100) / 10 + 'k' : String(n);
const remoteView = it => ({ title: it.title, author: it.author === 'Wikisource' ? '' : it.author, cover: it.cover });
function cardRemote(it, onOpen) {
  const c = h('button', { class: 'bb-card', onclick: () => onOpen(it, c) });
  c.append(coverEl(remoteView(it)), E('div', 'ti', it.title), E('div', 'au', it.kind === 'ws' ? 'domeniu public · ' + it.author : it.author));
  return c;
}
function openDetail(it, st) {
  layer((el, close) => {
    const body = E('div', 'bb-dt'), dp = E('div', 'dp', E('i')), dbar = dp.firstChild, act = E('div', 'bt');
    const subj = [...new Set((it.subjects || []).flatMap(s => s.split(' -- ')).filter(s => !/^(fiction|juvenile fiction)$/i.test(s)))].slice(0, 5);
    const meta = E('div', 'mt');
    if (it.kind === 'ws') meta.append(E('span', '', 'Wikisource'), E('span', '', 'română'), E('span', '', 'domeniu public'));
    else { for (const l of (it.langs || []).slice(0, 2)) meta.append(E('span', '', LANGN[l] || l)); if (it.dl) meta.append(E('span', '', fmtN(it.dl) + ' descărcări')); meta.append(E('span', '', 'Gutenberg')); }
    const draw = () => {
      act.replaceChildren();
      const hv = libNameFor(it, st.files || []);
      if (hv) {
        const pct = Math.round((((S.books[hv] || {}).pos || {}).pct || 0) * 100);
        act.append(h('button', { class: 'btn acc', onclick: () => { close(); setTimeout(() => openReader(hv), 260); } }, pct ? `continuă · ${pct}%` : 'citește acum'), E('div', 'nt', 'E deja pe raftul tău, în dosarul Cărți.'));
      } else {
        const b = h('button', { class: 'btn acc', onclick: async () => {
          b.disabled = true; b.textContent = 'descarc…'; dp.style.display = 'block'; dbar.classList.add('fx-stripes'); dbar.style.width = '100%';
          try {
            await download(it, p => { if (p >= 0) { dbar.classList.remove('fx-stripes'); dbar.style.width = Math.round(p * 100) + '%'; } });
            st.files = await listLib(); st.drawShelf(st.files);
            sfx('ok'); toast('adăugat pe raft'); draw(); anim.pop(act);
          } catch (e) {
            dp.style.display = 'none'; b.disabled = false; b.textContent = 'încearcă din nou'; anim.shake(b);
            toast(String(e.message || e).slice(0, 80));
          }
        } }, 'descarcă în biblioteca mea');
        act.append(b, dp, E('div', 'nt', it.kind === 'ws' ? 'Text în domeniul public de pe Wikisource, salvat ca EPUB în /Cărți.' : 'Project Gutenberg · domeniu public. Se salvează în /Cărți pe serverul tău, ca să-l citești de pe orice dispozitiv.'));
      }
    };
    body.append(E('div', 'top', coverEl(remoteView(it))), E('div', 'ti', it.title), E('div', 'au', it.kind === 'ws' ? 'domeniu public' : it.author), meta, ...(subj.length ? [E('div', 'sb', subj.join(' · '))] : []), act);
    draw();
    el.append(appHead('BIBLIOTECĂ', 'detalii').el, body, appbar([{ icon: 'back', label: 'înapoi', run: close }]));
  });
}
async function listLib() {
  try { const j = await api('/ls?path=' + enc(DIR)); return (j.items || []).filter(x => !x.dir && BOOK_RE.test(x.name)); } catch { return []; }
}
function buildShelf(st) {
  const page = E('div', 'bb-sc'), hero = E('div'), grid = E('div', 'bb-grid'), emptyBox = E('div'), bar = E('div'), chipsBox = E('div', 'bb-chips');
  st.f = 'toate'; st.q = '';
  const qin = h('input', { class: 'field', type: 'search', placeholder: 'caută pe raft…', autocomplete: 'off', style: { margin: '0 0 8px', display: 'none', width: '100%', boxSizing: 'border-box' }, oninput: () => { st.q = qin.value.trim().toLowerCase(); clearTimeout(st.qT); st.qT = setTimeout(() => st.drawShelf(st.files), 200); } });
  bar.append(qin, chipsBox);
  page.append(bar, hero, grid, emptyBox);
  const stare = n => { const p = (S.books[n] || {}).pos; return !p || !(p.pct > 0) ? 'nou' : p.pct >= .985 ? 'gata' : 'curs'; };
  const openBook = (n, from) => {
    if (PDFX.test(n)) { if (window.mzOpenPdf) window.mzOpenPdf(DIR + '/' + n, n); else openFile(DIR + '/' + n, { name: n, size: 0, mime: 'application/pdf' }); return; }
    if (CBX.test(n)) { if (window.mzOpenComic) window.mzOpenComic(DIR + '/' + n, n); else openFile(DIR + '/' + n, { name: n, size: 0, mime: 'application/octet-stream' }); return; }
    openReader(n, from);
  };
  const menu = n => sheet(bookView(n).title, [
    { label: 'deschide', run: () => openBook(n) },
    { label: 'marchează ca necitită', run: () => { const r = rec(n); delete r.pos; r.pt = Date.now(); persist(); st.drawShelf(st.files); } },
    { label: 'scoate de pe raft (în coș)', danger: true, run: async () => {
      if (!(await confirmBox('Scot cartea?', bookView(n).title + ' se mută în coșul de gunoi.', 'scoate'))) return;
      try { await api('/delete', { json: { path: DIR + '/' + n } }); delete S.books[n]; persist(true); toast('cartea a fost scoasă'); st.files = await listLib(); st.drawShelf(st.files); } catch (e) { toast('nu s-a putut: ' + e.message); }
    } },
  ]);
  st.drawShelf = files => {
    const all = files.map(f => ({ n: f.name, f }));
    const cnt = { toate: all.length, curs: 0, nou: 0, gata: 0 };
    for (const b of all) cnt[stare(b.n)]++;
    qin.style.display = all.length > 8 ? '' : 'none';
    chipsBox.replaceChildren(...(all.length > 4 ? [['toate', 'toate'], ['curs', 'în curs'], ['nou', 'necitite'], ['gata', 'terminate']].filter(([k]) => k === 'toate' || cnt[k]).map(([k, t]) =>
      h('button', { class: 'bb-chip' + (st.f === k ? ' on' : ''), onclick: () => { st.f = k; st.drawShelf(st.files); } }, t + ' ' + cnt[k])) : []));
    if (!cnt[st.f]) st.f = 'toate';
    const books = all.filter(b => (st.f === 'toate' || stare(b.n) === st.f) && (!st.q || (bookView(b.n).title + ' ' + (bookView(b.n).author || '') + ' ' + b.n).toLowerCase().includes(st.q))).sort((a, b) => ((S.books[b.n] || {}).last || b.f.mtime || 0) - ((S.books[a.n] || {}).last || a.f.mtime || 0));
    hero.replaceChildren(); grid.replaceChildren(); emptyBox.replaceChildren();
    if (!books.length) {
      emptyBox.append(emptyState({ icon: 'bbook', title: 'raftul e gol', text: 'Alege o carte gratuită din zeci de mii (Project Gutenberg și clasici românești) sau pune propriile EPUB-uri în dosarul „Cărți”.', action: { label: 'descoperă cărți', run: () => st.go(1) }, color: '#c0561b' }));
      return;
    }
    if (!books.length) { emptyBox.append(emptyState({ icon: 'search', title: 'nimic găsit', text: 'Nicio carte nu se potrivește cu filtrul ales.', color: '#c0561b' })); return; }
    const cur = st.f === 'toate' && !st.q && books.find(b => { const p = (S.books[b.n] || {}).pos; return p && p.pct > 0 && p.pct < .985 && !/\.pdf$/i.test(b.n); });
    if (cur) {
      const v = bookView(cur.n), p = S.books[cur.n].pos, cvh = coverEl(v);
      const hb = h('button', { class: 'bb-hero', onclick: () => openBook(cur.n, cvh) });
      hb.append(cvh, E('div', 'bi', E('div', 'k', 'continuă să citești'), E('div', 'ti', v.title), E('div', 'au', v.author), E('div', 'pb', E('i')), E('div', 'pc', Math.round(p.pct * 100) + '%' + (p.t ? ' · ' + p.t : ''))));
      hb.querySelector('.pb i').style.width = Math.round(p.pct * 100) + '%';
      hero.append(hb);
    }
    for (const { n, f } of books) {
      const v = bookView(n), r = S.books[n] || {}, p = r.pos, cv = coverEl(v);
      if (PDFX.test(n)) cv.append(E('div', 'bb-new', 'PDF'));
      else if (CBX.test(n)) cv.append(E('div', 'bb-new', 'BD'));
      else if (!p && !r.last) cv.append(E('div', 'bb-new', 'nou'));
      if (p && p.pct > 0) { const pr = E('div', 'bb-prog', E('i')); pr.firstChild.style.transform = `scaleX(${p.pct})`; cv.append(pr); }
      const c = h('button', { class: 'bb-card', onclick: () => openBook(n, cv) }, cv, E('div', 'ti', v.title), E('div', 'au', v.author || (p ? Math.round(p.pct * 100) + '% citit' : (CBX.test(n) && window.mzComicInfo && window.mzComicInfo(DIR + '/' + n)) || n.split('.').pop().toUpperCase())));
      c.append(h('span', { class: 'bb-more', role: 'button', 'aria-label': 'opțiuni', onclick: e => { e.stopPropagation(); menu(n); } }, '⋮'));
      grid.append(c);
      if (!v.cover) queueCover(n, f.size, () => { clearTimeout(st.rsT); st.rsT = setTimeout(() => st.shelfVisible && st.drawShelf(st.files), 500); });
    }
    anim.stagger(grid);
  };
  return page;
}
function buildDiscover(st) {
  const page = E('div'), chips = E('div'), rowsBox = E('div'), rowEls = new Map(), loaded = new Set();
  const langQ = () => 'languages=' + cfg().langs.join(',');
  const open = it => openDetail(it, st);
  async function fillRow(r, force) {
    const sc = rowEls.get(r.id).querySelector('.bb-rs');
    if (!force && loaded.has(r.id)) return;
    loaded.add(r.id);
    if (r.items) { sc.replaceChildren(...r.items.map(it => cardRemote(it, open))); return; }
    sc.replaceChildren(...[0, 1, 2, 3].map(() => E('div', 'bb-sk')));
    try {
      const { items } = await gbList(r.fixed ? r.qs : [r.qs, langQ()].filter(Boolean).join('&'));
      const its = items.filter(x => x.epub || x.html || x.txt);
      if (!its.length) { sc.replaceChildren(E('div', 'bb-err', 'Nimic găsit pentru limbile alese.')); return; }
      sc.replaceChildren(...its.slice(0, 20).map(it => cardRemote(it, open)));
      anim.stagger(sc);
    } catch (e) {
      loaded.delete(r.id);
      sc.replaceChildren(E('div', 'bb-err', 'Nu pot încărca acum: ' + (e.message || 'eroare de rețea'), h('button', { class: 'btn', onclick: () => fillRow(r, true) }, 'încearcă din nou')));
    }
  }
  const drawChips = () => {
    const wrap = E('div', 'bb-chips');
    for (const [k, n] of LANGS) {
      wrap.append(h('button', { class: 'bb-chip' + (cfg().langs.includes(k) ? ' on' : ''), onclick: async () => {
        let ls = cfg().langs.includes(k) ? cfg().langs.filter(x => x !== k) : [...cfg().langs, k]; if (!ls.length) ls = [k];
        S.set = Object.assign({}, cfg(), { langs: ls }); S.st = Date.now(); persist(); drawChips();
        if (st.rowsStarted) for (const r of ROWS) if (r.qs !== undefined && !r.fixed) await fillRow(r, true);
      } }, n));
    }
    chips.replaceChildren(E('div', 'bb-h4', 'limbile cărților'), wrap);
  };
  for (const r of ROWS) { const row = E('div', '', E('div', 'bb-rt', r.title), E('div', 'bb-rs')); rowEls.set(r.id, row); rowsBox.append(row); }
  st.loadRows = async () => { if (st.rowsStarted) return; st.rowsStarted = true; for (const r of ROWS) await fillRow(r); };
  drawChips();
  page.append(chips, rowsBox);
  return page;
}
function buildSearch(st) {
  const page = E('div');
  const inp = h('input', { class: 'field', type: 'search', placeholder: 'titlu, autor sau cuvinte…', enterkeyhint: 'search', 'aria-label': 'caută cărți', autocomplete: 'off' });
  const go = h('button', { class: 'round', 'aria-label': 'caută', html: ic('search', ''), onclick: () => run() });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  const out = E('div'), authors = E('div', 'bb-chips');
  for (const a of WS_AUTORI) authors.append(h('button', { class: 'bb-chip', onclick: () => { inp.value = a; run(); } }, a));
  const sugg = E('div', 'bb-chips');
  for (const a of ['Jules Verne', 'Sherlock Holmes', 'Dostoievski', 'Shakespeare', 'basme', 'filosofie']) sugg.append(h('button', { class: 'bb-chip', onclick: () => { inp.value = a; run(); } }, a));
  const idle = E('div', '', E('div', 'bb-h4', 'autori români (Wikisource)'), authors, E('div', 'bb-h4', 'sugestii'), sugg);
  inp.addEventListener('input', () => { if (!inp.value.trim()) { idle.style.display = ''; out.replaceChildren(); } });
  page.append(E('div', 'bb-q', inp, go), idle, out);
  const res = it => {
    const b = h('button', { class: 'bb-res', onclick: () => openDetail(it, st) });
    b.append(coverEl(remoteView(it)), E('div', 'bi', E('div', 'ti', it.title), E('div', 'au', it.kind === 'ws' ? 'Wikisource' + (it.size ? ' · ' + Math.round(it.size / 1000) + ' mii de caractere' : '') : it.author), E('div', 'tg', it.kind === 'ws' ? 'text românesc · domeniu public' : (it.langs || []).map(l => LANGN[l] || l).join(', ') + ' · Gutenberg')));
    return b;
  };
  let tok = 0;
  async function run() {
    const q = inp.value.trim(); if (!q) { anim.shake(inp); return; }
    inp.blur(); const my = ++tok; idle.style.display = 'none';
    out.replaceChildren(anim.dots());
    const gP = gbList('search=' + enc(q) + '&languages=' + enc(cfg().langs.join(','))), wP = wsSearch(q);
    // rezultatele românești (Wikisource) apar imediat, fără să aștepte Gutenberg
    wP.then(ws => {
      if (my !== tok || !ws.length || out.querySelector('.bb-res')) return;
      out.replaceChildren(...ws.slice(0, 8).map(res), E('div', 'bb-err bb-wait', 'caut și în Gutenberg…'));
      anim.stagger(out);
    }).catch(() => {});
    const [g, w] = await Promise.allSettled([gP, wP]);
    if (my !== tok) return;
    out.replaceChildren();
    if (g.status === 'rejected' && w.status === 'rejected') { out.append(E('div', 'bb-err', 'Nu pot căuta acum: ' + (g.reason.message || 'eroare de rețea'), h('button', { class: 'btn', onclick: run }, 'încearcă din nou'))); return; }
    if (g.status === 'rejected') out.append(E('div', 'bb-err', 'Gutenberg nu răspunde acum (' + (g.reason.message || 'eroare') + '); arăt doar Wikisource.'));
    const items = [...(w.status === 'fulfilled' ? w.value.slice(0, 8) : []), ...(g.status === 'fulfilled' ? g.value.items : [])];
    if (!items.length) { out.append(E('div', 'bb-err', 'Nu am găsit nimic pentru „' + q + '”. Încearcă alt cuvânt sau alte limbi (în „descoperă”).')); return; }
    for (const it of items) out.append(res(it));
    if (g.status === 'fulfilled' && g.value.next) {
      let next = g.value.next;
      const more = h('button', { class: 'btn', style: { margin: '12px 0' }, onclick: async () => {
        more.disabled = true;
        try { const r = await gbNext(next); next = r.next; more.before(...r.items.map(res)); if (!next) more.remove(); else more.disabled = false; } catch (e) { more.disabled = false; toast('nu pot încărca: ' + e.message); }
      } }, 'mai multe rezultate');
      out.append(more);
    }
    anim.stagger(out);
  }
  st.doSearch = q => { inp.value = q; run(); };
  return page;
}

register({
  id: 'biblioteca', name: 'Bibliotecă', icon: 'bbook', color: '#c0561b',
  build(el, st) {
    st.files = [];
    st.shelf = buildShelf(st); st.disc = buildDiscover(st); st.srch = buildSearch(st);
    st.pv = pivot('BIBLIOTECĂ', [
      { title: 'raft', el: st.shelf, onShow: () => { st.shelfVisible = true; } },
      { title: 'descoperă', el: st.disc, onShow: () => { st.shelfVisible = false; st.loadRows(); } },
      { title: 'caută', el: st.srch, onShow: () => { st.shelfVisible = false; } },
    ]);
    st.go = i => { const b = st.pv.querySelector('.pv-pages'); b && b.go(i); };
    st.refresh = async () => { await pullServer(); st.files = await listLib(); st.drawShelf(st.files); };
    APP.refresh = () => { if (el.isConnected) { pulled = Date.now(); listLib().then(f => { st.files = f; st.drawShelf(f); }); } };
    el.append(st.pv, appbar([
      { icon: 'bbook', label: 'raft', run: () => st.go(0) },
      { icon: 'plus', label: 'descoperă', run: () => st.go(1) },
      { icon: 'search', label: 'caută', run: () => st.go(2) },
      { icon: 'refresh', label: 'reîncarcă', run: () => { pulled = 0; st.refresh(); toast('raftul s-a reîmprospătat'); } },
    ]));
  },
  async show(el, st, arg) {
    st.shelfVisible = true; pulled = 0;
    await st.refresh();
    if (arg && arg.open) openReader(arg.open);
    else if (arg && arg.discover) st.go(1);
    else if (arg && arg.q) { st.go(2); st.doSearch(arg.q); }
    else if (!st.files.length && !st.seenEmpty) { st.seenEmpty = true; st.loadRows(); }
  },
  hide(el, st) { st.shelfVisible = false; pushServer(); },
  kill() { pushServer(); },
  async live(L) {
    await pullServer();
    const cur = Object.keys(S.books).filter(n => { const r = S.books[n]; return r.pos && r.pos.pct > 0 && r.pos.pct < .985 && r.last; }).sort((a, b) => S.books[b].last - S.books[a].last)[0];
    let o;
    if (cur) { const r = S.books[cur]; o = { cur: true, title: r.title || noExt(cur), author: r.author || '', cover: r.cover || COV[cur] || '', pct: Math.round(r.pos.pct * 100), where: r.pos.t || '' }; }
    else {
      L.idx = L.idx === undefined ? (new Date().getDate() % RECS.length) : (L.idx + 1) % RECS.length;
      const [id, t, a] = RECS[L.idx];
      o = { cur: false, title: t, author: a, cover: gbCover(id), pct: 0 };
    }
    const bd = L.tile.querySelector('.badge');
    if (bd) bd.textContent = o.cur ? o.pct + '%' : '';
    if (L.size === 's') { L.hasBack = false; return; }
    if (L.size === 'w') {
      L.front.replaceChildren(E('div', 'bb-lv', E('div', 'bb-lw', coverEl(o), E('div', 'tx', E('div', 't1', o.title), E('div', 't2', o.cur ? o.pct + '% citit' : 'recomandare · ' + o.author)))));
    } else {
      const ph = E('div', 'ph', o.cover ? null : genCover(o.title, o.author));
      if (o.cover) ph.style.backgroundImage = `url("${o.cover}")`;
      const lv = E('div', 'bb-lv', ph, E('div', 'sh', E('div', 't1', o.title), E('div', 't2', o.cur ? o.pct + '% citit' : o.author)));
      if (o.cur) { const pb = E('div', 'pbar', E('i')); pb.firstChild.style.width = o.pct + '%'; lv.append(pb); }
      L.front.replaceChildren(lv);
    }
    const wbtn = (ico, lbl, fn) => h('button', { class: 'bb-wb', 'aria-label': lbl, html: ic(ico, ''), onclick: e => { e.stopPropagation(); vibrate(12); fn(); } });
    const act = o.cur ? wbtn('play', 'continuă să citești', () => openApp('biblioteca', { open: cur })) : wbtn('refresh', 'altă recomandare', () => APPS.biblioteca.live(L));
    L.front.append(E('div', 'bb-wa', act));
    L.back.replaceChildren(E('div', 'small', o.cur ? 'continuă să citești' : 'de citit azi'), E('div', 'mid clip', o.title), E('div', 'small', o.cur ? (o.where || o.author) : o.author));
    L.hasBack = true;
  },
});

})();
