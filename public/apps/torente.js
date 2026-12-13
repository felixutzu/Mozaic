// Torente — bibliotecă de filme și seriale pe serverul tău.
// Lipești un magnet / deschizi un .torrent → serverul descarcă în ordine (play după câteva procente) → îl vezi cu playerul
// Mozaic (subtitrări din fișiere sau din film, subtitrarea ta, sincronizare, pistă audio, episodul următor) → „șterge de pe
// disc” eliberează spațiul, dar rămâne în istoric și îl poți redescărca oricând. Server: /app/mods/torente.js.
(() => {
  P.torrent = P.torrent || '<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M4 15v3a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-3"/><circle cx="12" cy="18" r=".6"/>';
  P.magnet = P.magnet || '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/><path d="M6 8h4M14 8h4"/>';
  P.cc = P.cc || '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17 10.2a2.3 2.3 0 1 0 0 3.6"/>';
  P.skipf = P.skipf || '<path d="M13 5a7 7 0 1 1-6.6 4.7"/><path d="M13 2v4h-4"/><text x="9" y="15.5" font-size="6.5" fill="currentColor" stroke="none" font-family="sans-serif">10</text>';
  P.skipb = P.skipb || '<path d="M11 5a7 7 0 1 0 6.6 4.7"/><path d="M11 2v4h4"/><text x="8" y="15.5" font-size="6.5" fill="currentColor" stroke="none" font-family="sans-serif">10</text>';
  P.nextep = P.nextep || '<path d="M5 5l9 7-9 7z"/><path d="M18 5v14"/>';
  P.history = P.history || '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5M12 7v5l3 2"/>';

  const css = `
.tv-root,.tv-d{--tv:#e50914}
.tile .tr-w{display:flex;flex-direction:column;gap:6px;justify-content:center;width:100%;height:100%;padding:8px 10px 26px;box-sizing:border-box}
.tile .tr-wh{display:flex;align-items:center;justify-content:space-between}
.tile .tr-wb{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.2);color:#fff;border:0;padding:0;transition:transform .15s}
.tile .tr-wb:active{transform:scale(.9)}
.tile .tr-wb svg{width:20px;height:20px}
.tr-sum{display:flex;align-items:center;gap:12px;margin:0 0 12px;padding:10px 12px;background:rgba(255,255,255,.07)}
.tr-sum b{font-size:22px;font-weight:300}
.tr-sum span{font-size:13px;color:var(--sub);flex:1}
.tr-sum button{width:44px;height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.5);display:grid;place-items:center;color:#fff;background:none}
.tr-sum button svg{width:20px;height:20px}
.tv-sec{margin:18px 0 10px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--sub);display:flex;align-items:baseline;gap:8px}
.tv-sec b{color:var(--fg);font-weight:600}
.tv-free{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--sub);margin:0 0 4px}
.tv-free .bar{flex:1;height:3px;background:rgba(255,255,255,.12);position:relative;overflow:hidden}
.tv-free .bar i{position:absolute;inset:0 auto 0 0;background:var(--accent)}
.tv-free.low .bar i{background:#e51400}
.tv-row{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;margin:0 -20px;padding:0 20px 4px;scroll-snap-type:x proximity}
.tv-row::-webkit-scrollbar{display:none}
.tv-cont{flex:none;width:min(72vw,300px);scroll-snap-align:start;text-align:left;background:#141414;position:relative;overflow:hidden}
.tv-cont .img{aspect-ratio:16/9;background:#222 center/cover;position:relative}
.tv-cont .img::after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 40%,rgba(0,0,0,.85))}
.tv-cont .pl{position:absolute;left:12px;bottom:12px;width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.5);border:2px solid #fff;display:grid;place-items:center;z-index:1}
.tv-cont .pl svg{width:16px;height:16px;color:#fff;margin-left:2px}
.tv-cont .tt{position:absolute;left:62px;right:10px;bottom:12px;z-index:1;color:#fff}
.tv-cont .tt b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tv-cont .tt span{font-size:12px;color:#ccc}
.tv-cont .pg{height:3px;background:rgba(255,255,255,.2)}.tv-cont .pg i{display:block;height:100%;background:var(--accent)}
.tv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:12px 10px}
@media (min-width:900px){.tv-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:18px 14px}}
.tv-card{text-align:left;position:relative;animation:fxIn .4s backwards;background:none;padding:0;border:0;color:inherit;display:block;width:100%}
.tv-card .po{aspect-ratio:2/3;background:#1c1c1c center/cover;position:relative;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.5);transition:transform .2s}
.tv-card:active .po{transform:scale(.96)}
@media (hover:hover){.tv-card:hover .po{transform:translateY(-3px)}}
.tv-card .po.gen{display:flex;align-items:flex-end;padding:10px;font-size:17px;font-weight:600;line-height:1.15;color:#fff;word-break:break-word}
.tv-card .badge2{position:absolute;top:6px;left:6px;font-size:10px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:3px 6px;background:var(--accent);color:#fff}
.tv-card .badge2.tv{background:#7a2bd6}
.tv-card .dl{position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.75);color:#fff;font-size:11px;padding:6px 7px 8px}
.tv-card .dl i{display:block;height:3px;background:rgba(255,255,255,.2);margin-top:4px}.tv-card .dl i b{display:block;height:100%;background:var(--accent)}
.tv-card .wpg{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.25)}.tv-card .wpg b{display:block;height:100%;background:var(--accent)}
.tv-card .n{font-size:13px;margin-top:7px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tv-card .y{font-size:11px;color:var(--sub);margin-top:2px}
.tv-dl{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:var(--panel);padding:10px;margin-bottom:8px;animation:fxIn .35s backwards}
.tv-dl .th{width:52px;aspect-ratio:2/3;flex:none;background:#222 center/cover}
.tv-dl .tx{flex:1;min-width:0}
.tv-dl .t1{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tv-dl .t2{font-size:12px;color:var(--sub);margin-top:4px;display:flex;gap:8px;flex-wrap:wrap}
.tv-dl .t2 b{color:var(--fg)}
.tv-dl .pb{height:4px;background:rgba(255,255,255,.1);margin-top:8px;overflow:hidden}.tv-dl .pb i{display:block;height:100%;background:var(--accent);transition:width .8s}
.tv-dl.done .pb i{background:#60a917}.tv-dl.stop .pb i{background:#777}
.tv-dl .go{width:44px;height:44px;flex:none;border-radius:50%;background:var(--accent);display:grid;place-items:center}
.tv-dl .go svg{width:18px;height:18px;color:#fff;margin-left:2px}
.tv-chip{font-size:10px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:2px 6px;border:1px solid currentColor}
.tv-chip.on{color:#60a917}.tv-chip.off{color:#888}.tv-chip.dl{color:var(--accent)}
.tv-add textarea{width:100%;min-height:110px;font-size:15px;word-break:break-all}
.tv-add .row{display:flex;gap:10px;margin-top:10px;flex-wrap:wrap}
.tv-add .row .btn{flex:1;min-width:140px;min-height:48px}
.tv-note{font-size:13px;color:var(--sub);line-height:1.5;margin-top:22px;padding:12px 14px;border-left:3px solid var(--accent);background:rgba(255,255,255,.04)}
/* pagina de detalii */
.tv-d{background:#000}
.tv-d .scroll{flex:1;overflow-y:auto;overscroll-behavior:contain}
.tv-hero{position:relative;min-height:330px;display:flex;align-items:flex-end;background:#111 center 20%/cover}
.tv-hero::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55) 0,rgba(0,0,0,.1) 30%,rgba(0,0,0,.75) 70%,#000 100%)}
.tv-hero .in{position:relative;padding:90px 20px 16px;display:flex;gap:16px;align-items:flex-end;width:100%;max-width:1100px;margin:0 auto}
.tv-hero .po{width:110px;aspect-ratio:2/3;flex:none;background:#222 center/cover;box-shadow:0 10px 30px rgba(0,0,0,.7)}
.tv-hero h2{font-size:30px;font-weight:300;line-height:1.1;margin:0;color:#fff}
.tv-hero .sub2{font-size:13px;color:#ccc;margin-top:6px}
.tv-back{position:absolute;top:28px;left:8px;z-index:2;width:48px;height:48px;display:grid;place-items:center;color:#fff;background:rgba(0,0,0,.35);border:0;border-radius:50%}
.tv-back svg{width:24px;height:24px}
.tv-body{padding:4px 20px 30px;max-width:1100px;margin:0 auto}
.tv-acts{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px}
.tv-acts .btn{min-height:48px;padding:0 18px;display:inline-flex;align-items:center;gap:8px}
.tv-acts .btn svg{width:18px;height:18px}
.tv-acts .main{background:#fff;color:#000;border-color:#fff;font-weight:600;flex:1;justify-content:center;min-width:180px}
.tv-sum{font-size:14px;line-height:1.55;color:#ddd;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer}
.tv-sum.open{-webkit-line-clamp:unset}
.tv-seasons{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:18px -20px 8px;padding:0 20px}
.tv-seasons button{flex:none;min-height:40px;padding:0 16px;border:1px solid rgba(255,255,255,.3);font-size:14px}
.tv-seasons button.on{background:#fff;color:#000;border-color:#fff}
.tv-ep{display:flex;gap:12px;width:100%;text-align:left;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.07);align-items:center}
.tv-ep .im{width:128px;aspect-ratio:16/9;flex:none;background:#1c1c1c center/cover;position:relative}
.tv-ep .im .pl{position:absolute;inset:0;margin:auto;width:34px;height:34px;border-radius:50%;background:rgba(0,0,0,.55);border:2px solid #fff;display:grid;place-items:center}
.tv-ep .im .pl svg{width:13px;height:13px;color:#fff;margin-left:2px}
.tv-ep .im .wpg{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.25)}.tv-ep .im .wpg b{display:block;height:100%;background:var(--accent)}
.tv-ep .tx{flex:1;min-width:0}
.tv-ep .t1{font-size:15px;line-height:1.25}
.tv-ep .t1 small{color:var(--sub);margin-right:6px}
.tv-ep .t2{font-size:12px;color:var(--sub);margin-top:4px}
.tv-ep .t3{font-size:12px;color:#aaa;margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tv-ep.miss{opacity:.45}
.tv-ep .ok{color:#60a917;font-size:12px}
.tv-files .tv-ep .im{width:56px;aspect-ratio:1}
/* player */
.tvp{background:#000;color:#fff;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden}
.tvp .zl{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,.7);padding:10px 18px;font-size:16px;border-radius:4px;pointer-events:none;opacity:0;transition:opacity .3s;z-index:2}
.tvp .zl.on{opacity:1}
.tvp video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;transform-origin:50% 50%;transition:transform .2s}
.tvp.pinch video{transition:none}
.tvp .ui{position:absolute;inset:0;transition:opacity .25s;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(rgba(0,0,0,.7),transparent 22%,transparent 62%,rgba(0,0,0,.85))}
.tvp.idle .ui{opacity:0;pointer-events:none}
.tvp.idle{cursor:none}
.tvp .top{display:flex;align-items:center;gap:6px;padding:28px 10px 0}
.tvp .top .tt{flex:1;min-width:0}
.tvp .top .tt b{display:block;font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tvp .top .tt span{font-size:12px;color:#bbb}
.tvp button.i{width:48px;height:48px;display:grid;place-items:center;flex:none;border-radius:50%}
.tvp button.i svg{width:24px;height:24px}
.tvp button.i.on{color:var(--accent)}
.tvp .mid{display:flex;align-items:center;justify-content:center;gap:36px}
.tvp .mid .big{width:76px;height:76px;border-radius:50%;background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.85);display:grid;place-items:center}
.tvp .mid .big svg{width:32px;height:32px}
.tvp .mid .i svg{width:34px;height:34px}
.tvp .bot{padding:0 14px 14px}
.tvp .seek{position:relative;height:30px;display:flex;align-items:center;cursor:pointer;touch-action:none}
.tvp .seek .tr{position:absolute;left:0;right:0;height:4px;background:rgba(255,255,255,.25);border-radius:2px;overflow:hidden}
.tvp .seek .bf{position:absolute;left:0;top:0;bottom:0;background:rgba(255,255,255,.35)}
.tvp .seek .pg{position:absolute;left:0;top:0;bottom:0;background:var(--accent)}
.tvp .seek .kn{position:absolute;width:16px;height:16px;border-radius:50%;background:var(--accent);margin-left:-8px;box-shadow:0 0 0 4px rgba(0,0,0,.3)}
.tvp .seek .tip{position:absolute;bottom:28px;transform:translateX(-50%);background:rgba(0,0,0,.8);padding:3px 7px;font-size:12px;display:none}
.tvp .seek.drag .tip{display:block}
.tvp .row{display:flex;align-items:center;gap:4px}
.tvp .row .tm{font-size:13px;color:#ddd;margin:0 8px;font-variant-numeric:tabular-nums}
.tvp .row .sp{flex:1}
.tvp .subs{position:absolute;left:0;right:0;bottom:9%;text-align:center;pointer-events:none;padding:0 6%;transition:bottom .25s}
.tvp:not(.idle) .subs{bottom:max(9%,128px)}
.tvp .subs span{display:inline;background:rgba(0,0,0,.62);color:#fff;line-height:1.45;padding:.08em .35em;box-decoration-break:clone;-webkit-box-decoration-break:clone;white-space:pre-line;text-shadow:0 1px 2px #000}
.tvp .wait{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
.tvp .wait div{text-align:center;font-size:14px;color:#ddd;max-width:80%}
.tvp .spin{width:46px;height:46px;border:3px solid rgba(255,255,255,.2);border-top-color:#fff;border-radius:50%;animation:tvspin .9s linear infinite;margin:0 auto 12px}
@keyframes tvspin{to{transform:rotate(360deg)}}
.tvp .flash{position:absolute;top:50%;transform:translateY(-50%);width:90px;height:90px;border-radius:50%;background:rgba(255,255,255,.15);display:grid;place-items:center;font-size:13px;opacity:0;pointer-events:none}
.tvp .flash.l{left:12%}.tvp .flash.r{right:12%}
.tvp .flash.go{animation:tvfl .55s}
@keyframes tvfl{0%{opacity:1}100%{opacity:0}}
.tvp .panel{z-index:6;position:absolute;right:0;top:0;bottom:0;width:min(360px,92%);background:rgba(16,16,16,.97);transform:translateX(100%);transition:transform .25s;overflow-y:auto;padding:28px 0 20px;z-index:3}
.tvp .panel.on{transform:none}
.tvp .panel h4{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#999;margin:16px 18px 6px}
.tvp .panel .op{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:12px 18px;min-height:48px;font-size:15px}
.tvp .panel .op.on{color:var(--accent)}
.tvp .panel .op small{display:block;color:#888;font-size:11px}
.tvp .panel .op[disabled]{opacity:.4}
.tvp .panel .step{display:flex;align-items:center;gap:8px;padding:4px 18px}
.tvp .panel .step span{flex:1;text-align:center;font-size:15px}
.tvp .panel .step button{width:48px;height:44px;border:1px solid rgba(255,255,255,.3);font-size:18px}
.tvp .nextc{position:absolute;right:16px;bottom:110px;background:rgba(20,20,20,.95);padding:14px;width:min(300px,80%);display:none;z-index:2}
.tvp .nextc.on{display:block;animation:fxIn .3s}
.tvp .nextc b{display:block;font-size:15px;margin:4px 0 10px}
.tvp .nextc .row button{flex:1;min-height:42px}
/* vizionare împreună */
.tvp input{user-select:text;-webkit-user-select:text}
.vz-avs{position:absolute;left:10px;top:92px;display:flex;flex-direction:column;gap:5px;z-index:3;pointer-events:none}
.vz-av{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:600;color:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.45)}
.vz-feed{position:absolute;right:64px;top:92px;max-width:min(60%,360px);display:flex;flex-direction:column;align-items:flex-end;gap:4px;z-index:3;pointer-events:none}
.vz-ln{background:rgba(0,0,0,.55);color:#fff;font-size:14px;line-height:1.3;padding:5px 10px;border-radius:12px;max-width:100%;overflow-wrap:anywhere;animation:vzln 9s forwards}
.vz-ln.sys{background:none;color:#ddd;font-size:12px;text-shadow:0 1px 3px #000}
.vz-ln.me{background:rgba(27,161,226,.55)}
@keyframes vzln{0%{opacity:0;transform:translateY(6px)}4%{opacity:1;transform:none}85%{opacity:1}100%{opacity:0}}
.vz-fl{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3}
.vz-fe{position:absolute;bottom:14%;font-size:36px;text-align:center;line-height:1;will-change:transform,opacity}
.vz-fe small{display:block;font-size:11px;color:#fff;text-shadow:0 1px 3px #000;margin-top:2px}
.vz-side{position:absolute;right:6px;top:84px;display:flex;flex-direction:column;gap:4px;z-index:4;transition:opacity .25s}
.tvp.idle .vz-side{opacity:0;pointer-events:none}
.vz-react{position:absolute;right:62px;top:84px;display:none;gap:2px;background:rgba(20,20,20,.92);padding:4px;border-radius:26px;z-index:4;flex-wrap:wrap;max-width:min(300px,70%)}
.vz-react.on{display:flex;animation:fxIn .2s}
.vz-react button{width:44px;height:44px;font-size:24px;border-radius:50%}
.vz-react button:active{transform:scale(.85)}
.vz-chat{position:absolute;left:12px;right:12px;bottom:92px;display:none;gap:6px;z-index:4;max-width:480px}
.vz-chat.on{display:flex}
.vz-in{flex:1;min-width:0;height:44px;background:rgba(20,20,20,.92);border:1px solid rgba(255,255,255,.25);color:#fff;padding:0 14px;border-radius:22px;font-size:16px}
.vz-guest .mid .big{width:64px;height:64px}
.vz-over .mid,.vz-over .bot,.vz-over .vz-side,.vz-over .vz-react,.vz-over .vz-chat{display:none!important}
.tvp .panel .vzp{display:flex;align-items:center;gap:10px;padding:8px 18px;min-height:48px;font-size:15px;width:100%;text-align:left}
.tvp .panel .vzp .vz-av{box-shadow:none}
.tvp .panel .vzp small{color:#888;font-size:11px;display:block}
.tvp .panel .vzp .ck{margin-left:auto;width:22px;height:22px;border:2px solid rgba(255,255,255,.4);border-radius:4px;display:grid;place-items:center;font-size:14px}
.tvp .panel .vzp.on .ck{background:var(--accent);border-color:var(--accent)}
.tvp .panel .vzp[disabled]{opacity:.4}
.tvp .panel .vzgo{margin:12px 18px;min-height:46px;width:calc(100% - 36px);background:var(--accent);color:#fff;font-size:15px}
.tvp .panel .vzgo.off{background:rgba(255,255,255,.12)}
.tv-ask{display:flex;gap:8px;margin:4px 0 8px}
.tv-ask .field{flex:1;min-width:0}
.tv-ask .go2{flex:none;border:0;background:var(--tv);color:#fff;font:inherit;padding:0 16px;border-radius:4px}
.tv-chips{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 12px}
.tv-chips button{border:1px solid rgba(255,255,255,.22);background:none;color:inherit;font:inherit;font-size:13px;padding:6px 11px;border-radius:16px}
.tv-say{font-size:15px;line-height:1.45;margin:6px 0 10px;opacity:.9}
.tv-rec{display:grid;grid-template-columns:92px 1fr;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08)}
.tv-rec .po{width:92px;height:136px;border-radius:4px;background:#222 center/cover;position:relative}
.tv-rec .tx{min-width:0;display:flex;flex-direction:column;gap:4px}
.tv-rec .t1{font-size:16.5px;line-height:1.25}
.tv-rec .t1 small{opacity:.6;font-size:13px;margin-left:6px}
.tv-rec .why{font-size:13.5px;color:#f0c419;line-height:1.35}
.tv-rec .sm{font-size:12.5px;opacity:.65;line-height:1.35;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.tv-rec .bt{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:4px}
.tv-rec .bt button{border:0;font:inherit;font-size:13px;padding:7px 11px;border-radius:4px;background:rgba(255,255,255,.12);color:inherit}
.tv-rec .bt button.fl{background:var(--tv);color:#fff}
.tv-rec .bt button.on{background:rgba(70,200,120,.25)}
.tv-rec .have{font-size:12px;color:#46c878}
.tv-fl{padding:76px 16px 30px;max-width:900px;margin:0 auto}
.tv-fl h2{font-weight:300;font-size:30px;margin:0 0 2px;line-height:1.1}
.tv-fl .q{color:var(--sub);font-size:13px;margin-bottom:12px}
.tv-fl .flt{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}
.tv-fl .flt button{border:1px solid rgba(255,255,255,.22);background:none;color:inherit;font:inherit;font-size:13px;padding:5px 11px;border-radius:16px}
.tv-fl .flt button.on{background:var(--tv);border-color:var(--tv);color:#fff}
.tv-fr{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.08)}
.tv-fr.off{opacity:.55}
.tv-fr .m{flex:1;min-width:0}
.tv-fr .bd{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px}
.tv-fr .bd span{font-size:11.5px;font-weight:600;padding:2px 6px;border-radius:3px;background:rgba(255,255,255,.12)}
.tv-fr .bd .r4K{background:#b8860b;color:#000}.tv-fr .bd .r1080p{background:#1f6feb;color:#fff}.tv-fr .bd .r720p{background:#2e7d32;color:#fff}
.tv-fr .bd .fr{background:#00a86b;color:#fff}.tv-fr .bd .ro{background:#0047ab;color:#ffd700}.tv-fr .bd .pk{background:#6a1b9a;color:#fff}
.tv-fr .nm{font-size:12.5px;color:var(--sub);word-break:break-all;line-height:1.3}
.tv-fr .st{font-size:13px;margin-top:3px}
.tv-fr .st b{font-weight:600}.tv-fr .st .sd{color:#4caf50}.tv-fr .st .dead{color:#e53935}
.tv-fr .gdl{flex:none;border:0;background:var(--tv);color:#fff;font:inherit;font-size:14px;padding:10px 14px;border-radius:4px}
.tv-fr .gdl[disabled]{background:rgba(255,255,255,.15)}
.tv-load{display:flex;gap:10px;align-items:center;padding:14px 2px;opacity:.75}
.tv-load i{width:10px;height:10px;border-radius:50%;background:var(--tv);animation:tvP 1s ease-in-out infinite}
@keyframes tvP{50%{opacity:.25;transform:scale(.7)}}

`;
  document.head.append(h('style', {}, css));

  // ---------------------------------------------------------------- utilitare
  const eta = s => !s || s >= 8640000 ? '' : s < 60 ? s + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + Math.round((s % 3600) / 60) + ' min';
  const pct = p => (Math.floor(p * 1000) / 10) + '%';
  const clock = s => { s = Math.max(0, Math.floor(s || 0)); const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0'); };
  const se = (s, e) => (s ? 'S' + String(s).padStart(2, '0') : '') + (e ? 'E' + String(e).padStart(2, '0') : '');
  const title = it => it.meta?.titleRo || it.meta?.title || it.name;
  const hue = s => { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % 360; };
  const poster = (el, it) => {
    const u = it.meta?.poster;
    if (u) { el.style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; return el; }
    el.classList.add('gen'); el.style.background = `linear-gradient(160deg,hsl(${hue(title(it))} 55% 32%),hsl(${(hue(title(it)) + 40) % 360} 60% 12%))`;
    el.textContent = title(it); return el;
  };
  let LIB = { items: [], disk: {} };
  const groups = () => {
    const m = new Map();
    for (const it of LIB.items) {
      const g = m.get(it.key) || { key: it.key, type: it.type, items: [], meta: null };
      g.items.push(it); if (!g.meta || it.meta?.src === 'tvmaze') g.meta = it.meta; m.set(it.key, g);
    }
    for (const g of m.values()) {
      g.it = g.items.find(i => i.meta?.poster) || g.items[0];
      g.present = g.items.some(i => i.present); g.live = g.items.some(i => i.live && !i.done);
      g.progress = g.live ? g.items.filter(i => i.live && !i.done).reduce((a, i) => a + i.progress, 0) / g.items.filter(i => i.live && !i.done).length : 1;
      g.last = g.items.map(i => i.last).filter(Boolean).sort((a, b) => b.at - a.at)[0] || null;
      g.added = Math.max(...g.items.map(i => i.added));
    }
    return [...m.values()].sort((a, b) => b.added - a.added);
  };
  async function refresh() { try { LIB = await api('/torente/lib'); } catch (e) { LIB.err = e.message; } return LIB; }

  async function addLink(url) {
    url = String(url || '').trim();
    if (!url) { toast('lipește întâi un link magnet'); return false; }
    try { const r = await api('/torente/add', { json: { url } }); toast(r.again ? 'îl redescarc' : 'adăugat — începe descărcarea'); vibrate?.(20); return true; }
    catch (e) { toast(e.message); return false; }
  }
  function pickTorrent(after) {
    const inp = h('input', { type: 'file', accept: '.torrent,application/x-bittorrent', style: { display: 'none' } });
    inp.onchange = async () => {
      if (inp.files[0]) try { const r = await api('/torente/add', { method: 'POST', body: inp.files[0] }); toast(r.again ? 'îl redescarc' : 'adăugat — începe descărcarea'); after?.(); } catch (e) { toast(e.message); }
      inp.remove();
    };
    document.body.append(inp); inp.click();
  }
  async function op(o, hashes, msg) {
    try { const r = await api('/torente/op', { json: { op: o, hashes: [].concat(hashes) } }); if (msg) toast(typeof msg === 'function' ? msg(r) : msg); await refresh(); return r; }
    catch (e) { toast(e.message); return null; }
  }
  // ce anume e un torent: „sezonul 8 · 1080p · WEB-DL · 4,1 GB”
  const itemLabel = i => {
    const q = (/\b(2160p|4k|1080p|720p|576p|480p)\b/i.exec(i.name) || [])[1], src = (/\b(web-?dl|webrip|blu-?ray|bdrip|hdtv|dvdrip|remux)\b/i.exec(i.name) || [])[1];
    const what = i.type === 'series' ? (i.season ? 'sezonul ' + i.season + (i.episode ? ', episodul ' + i.episode : '') : 'serial complet / fără sezon') : title(i);
    return [what, q, src, i.size ? size(i.size) : ''].filter(Boolean).join(' · ');
  };
  // mai multe torente în același titlu (ex. două sezoane): alegi exact ce ștergi
  const delPick = async (items, name) => {
    const pres = items.filter(i => i.present && !i.live);
    if (!pres.length) { toast('nimic de șters (se descarcă încă?)'); return false; }
    if (pres.length === 1) return delFiles([pres[0].hash], name + ' — ' + itemLabel(pres[0]), pres[0].size);
    return new Promise(res => {
      const tot = pres.reduce((a, i) => a + (i.size || 0), 0);
      sheet('ce ștergi din „' + name + '”?', [
        ...pres.sort((a, b) => (a.season || 0) - (b.season || 0) || (a.episode || 0) - (b.episode || 0)).map(i => ({ label: itemLabel(i), run: async () => res(await delFiles([i.hash], name + ' — ' + itemLabel(i), i.size)) })),
        { label: 'toate (' + pres.length + ' torente · ' + size(tot) + ')', run: async () => res(await delFiles(pres.map(i => i.hash), name + ' — toate cele ' + pres.length + ' torente', tot)) },
      ]);
    });
  };
  const delFiles = async (hashes, name, size_) => {
    if (!(await confirmBox('ștergi de pe disc?', `„${name}” se șterge de pe server${size_ ? ' (' + size(size_) + ')' : ''}. Rămâne în istoric — îl poți redescărca oricând.`, 'șterge'))) return false;
    return !!(await op('delfiles', hashes, r => 'șters' + (r.freed ? ' — ai eliberat ' + size(r.freed) : '')));
  };

  // ---------------------------------------------------------------- VIZIONARE ÎMPREUNĂ
  // Gazda (cel care deschide filmul) e autoritară: trimite prin mzLive starea {src, pos, pl, rate} la fiecare 3 s și la fiecare
  // play/pauză/săritură. Invitații citesc fluxul HLS al gazdei doar printr-un token (/api/player/shared/<token>/…, mods/player.js).
  P.users = P.users || '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c3 0 5 2 5 5"/>';
  P.vzsmile = '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9.5v.5M15 9.5v.5"/>';
  P.vzchat = '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>';
  const VZ_COL = ['#1ba1e2', '#a4c400', '#d80073', '#fa6800', '#6a00ff', '#00aba9', '#e51400', '#825a2c', '#0050ef', '#60a917'];
  const vzColor = id => VZ_COL[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % VZ_COL.length];
  const vzAv = (id, name) => h('span', { class: 'vz-av', title: name, style: { background: vzColor(id) } }, (String(name || '?').trim()[0] || '?').toUpperCase());
  const myName = () => window.ME?.name || window.ME?.user || 'eu';
  const VZ_EM = ['👍', '😂', '😮', '😢', '❤️', '👏', '🔥'];

  // elemente comune (gazdă și invitat): cine privește, „X a intrat/ieșit”, reacții plutitoare, chat scurt suprapus
  function vzKit(el, room) {
    const members = new Map();
    const avs = h('div', { class: 'vz-avs' }), feed = h('div', { class: 'vz-feed' }), fl = h('div', { class: 'vz-fl' });
    const send = (data, to) => window.mzLive.send(room, data, to).catch(() => {});
    const drawAvs = () => avs.replaceChildren(...[...members].map(([id, n]) => vzAv(id, n)));
    const line = (text, cls) => {
      const d = h('div', { class: 'vz-ln ' + (cls || '') }, text);
      feed.append(d); while (feed.children.length > 5) feed.firstChild.remove();
      d.addEventListener('animationend', () => d.remove());
    };
    const float = (e, name) => {
      const s = h('div', { class: 'vz-fe', style: { left: 8 + Math.random() * 80 + '%' } }, e, name ? h('small', {}, name) : '');
      fl.append(s);
      const a = s.animate([{ transform: 'translateY(0) scale(.6)', opacity: 0 }, { transform: 'translateY(-12vh) scale(1.1)', opacity: 1, offset: .15 }, { transform: 'translateY(-60vh) scale(1)', opacity: 0 }], { duration: 2800, easing: 'ease-out' });
      a.onfinish = () => s.remove();
      while (fl.children.length > 14) fl.firstChild.remove();
    };
    const inp = h('input', { class: 'vz-in', placeholder: 'scrie ceva…', maxlength: 140, autocomplete: 'off', enterkeyhint: 'send' });
    const sendChat = () => { const m = inp.value.trim().slice(0, 140); if (!m) return; inp.value = ''; line(myName() + ': ' + m, 'me'); send({ t: 'chat', m }); };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') sendChat(); else if (e.key === 'Escape') { chatRow.classList.remove('on'); inp.blur(); } });
    const chatRow = h('div', { class: 'vz-chat', onclick: e => e.stopPropagation() }, inp, h('button', { class: 'i', 'aria-label': 'trimite', html: ic('send', ''), onclick: e => { e.stopPropagation(); sendChat(); } }));
    const reactRow = h('div', { class: 'vz-react', onclick: e => e.stopPropagation() }, ...VZ_EM.map(e => h('button', { 'aria-label': 'reacție ' + e, onclick: () => { reactRow.classList.remove('on'); float(e, ''); send({ t: 'react', e }); } }, e)));
    const btnReact = h('button', { class: 'i', 'aria-label': 'reacții', html: ic('vzsmile', ''), onclick: e => { e.stopPropagation(); chatRow.classList.remove('on'); reactRow.classList.toggle('on'); } });
    const btnChat = h('button', { class: 'i', 'aria-label': 'chat', html: ic('vzchat', ''), onclick: e => { e.stopPropagation(); reactRow.classList.remove('on'); chatRow.classList.toggle('on'); if (chatRow.classList.contains('on')) setTimeout(() => inp.focus(), 50); } });
    const side = h('div', { class: 'vz-side' }, btnReact, btnChat);
    el.append(avs, feed, fl, side, reactRow, chatRow);
    const me = window.mzLive.me();
    members.set(me, myName()); drawAvs();
    return {
      members, send, line, float,
      setMembers(list) { for (const m of list || []) members.set(m.id, m.name || m.id); drawAvs(); },
      // întoarce 'join' / 'leave' / 'react' / 'chat' dacă evenimentul a fost tratat aici
      handle(ev) {
        const d = ev.data || {}, nm = ev.name || ev.from;
        if (d.t === 'join') { members.set(ev.from, nm); drawAvs(); line(nm + ' a intrat', 'sys'); return 'join'; }
        if (d.t === 'leave') { members.delete(ev.from); drawAvs(); line(nm + ' a ieșit', 'sys'); return 'leave'; }
        if (d.t === 'react' && VZ_EM.includes(d.e)) { float(d.e, nm); return 'react'; }
        if (d.t === 'chat' && typeof d.m === 'string') { line(nm + ': ' + d.m.slice(0, 140), ''); return 'chat'; }
        return false;
      },
    };
  }

  // invitatul: redă fluxul gazdei, sincronizat
  function watchTogether(room, from) {
    if (!window.mzLive) return toast('mesageria nu e pornită');
    layer((el, close) => {
      el.classList.add('tvp', 'vz-guest');
      const v = h('video', { playsinline: '', preload: 'auto' });
      const subsBox = h('div', { class: 'subs' });
      const waitTx = h('div', {}, h('div', { class: 'spin' }), 'aștept gazda…');
      const wait = h('div', { class: 'wait' }, waitTx);
      let src = null, hostPos = 0, hostPl = false, hostRate = 1, arrived = 0, dur = 0, subv = -1, delay = 0, cues = [], lastCue = null;
      let hls = null, over = false, needTap = false, idleT = 0, leaveT = 0, syncT = 0, helloT = 0, hostName = 'gazda';
      const pos = () => (src ? src.start : 0) + (v.currentTime || 0);
      const target = () => hostPos + (hostPl ? hostRate * (performance.now() - arrived) / 1000 : 0);
      const tmL = h('span', { class: 'tm' }, '0:00'), tmR = h('span', { class: 'tm' }, '');
      const trk = h('div', { class: 'tr' }), pg = h('div', { class: 'pg' }), kn = h('div', { class: 'kn' });
      trk.append(pg);
      const seek = h('div', { class: 'seek' }, trk, kn);
      const bigBtn = h('button', { class: 'i big', 'aria-label': 'play/pauză', html: ic('play', ''), onclick: e => { e.stopPropagation(); if (needTap) return startPlay(); kit.send({ t: 'req', a: hostPl ? 'pause' : 'play' }, from); } });
      const ttl = h('b', {}, 'vizionare împreună'), sub = h('span', {}, 'te conectezi…');
      const ui = h('div', { class: 'ui' },
        h('div', { class: 'top' },
          h('button', { class: 'i', 'aria-label': 'înapoi', html: ic('back', ''), onclick: e => { e.stopPropagation(); close(); } }),
          h('div', { class: 'tt' }, ttl, sub),
          h('button', { class: 'i', 'aria-label': 'ecran complet', html: ic('monitor', ''), onclick: e => { e.stopPropagation(); fullscreen(); } })),
        h('div', { class: 'mid' }, bigBtn),
        h('div', { class: 'bot' }, seek, h('div', { class: 'row' }, tmL, h('span', { class: 'sp' }), tmR)));
      el.append(v, subsBox, ui, wait);
      const kit = vzKit(el, room);
      const fullscreen = () => {
        const d = document;
        if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else Promise.resolve((el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
      };
      const idle = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (!v.paused) el.classList.add('idle'); }, 3500); };
      const showUi = () => { el.classList.remove('idle'); idle(); };
      el.addEventListener('click', () => { if (needTap) return startPlay(); el.classList.contains('idle') ? showUi() : el.classList.add('idle'); });
      el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') showUi(); });
      seek.addEventListener('click', e => { e.stopPropagation(); const r = trk.getBoundingClientRect(); if (dur) kit.send({ t: 'req', a: 'seek', pos: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur }, from); });
      const say = t => { waitTx.replaceChildren(h('div', { class: 'spin' }), t); wait.style.display = ''; };
      const killHls = () => { if (hls) { try { hls.destroy(); } catch { /* gata */ } hls = null; } };
      const hlsLib = () => window.Hls ? Promise.resolve() : new Promise((r, j) => { const sc = document.createElement('script'); sc.src = 'vendor/hls.min.js'; sc.onload = r; sc.onerror = j; document.head.append(sc); });
      const startPlay = () => { needTap = false; v.play().then(() => { wait.style.display = 'none'; }).catch(() => { needTap = true; waitTx.replaceChildren('atinge ecranul ca să pornești'); wait.style.display = ''; }); };
      async function attach() {
        killHls(); const my = src.token;
        const url = `/api/player/shared/${src.token}/index.m3u8`, sp = Math.max(0, target() - src.start);
        try { await hlsLib(); } catch { /* redare nativă */ }
        if (over || !src || src.token !== my) return;
        if (window.Hls && Hls.isSupported()) {
          hls = new Hls({ startPosition: sp, maxBufferLength: 45, maxMaxBufferLength: 120, backBufferLength: 90, liveDurationInfinity: false, enableWorker: true });
          let rec = 0;
          hls.on(Hls.Events.ERROR, (_, d) => {
            if (!d.fatal) return;
            if (d.type === Hls.ErrorTypes.NETWORK_ERROR && d.response?.code === 404) say('gazda a schimbat sursa… aștept');
            else if (d.type === Hls.ErrorTypes.NETWORK_ERROR && rec++ < 5) setTimeout(() => hls?.startLoad(), 1000);
            else if (d.type === Hls.ErrorTypes.MEDIA_ERROR && rec++ < 5) hls.recoverMediaError();
            else say('Redarea s-a oprit. Ieși și intră din nou.');
          });
          hls.loadSource(url); hls.attachMedia(v);
        } else { v.src = url; v.addEventListener('loadedmetadata', () => { v.currentTime = sp; }, { once: true }); }
        if (hostPl) startPlay();
      }
      async function loadSubs(tok) {
        cues = []; lastCue = null; renderSub(true);
        try { const r = await api(`/player/shared/${tok}/subs.json`); if (src?.token === tok && Array.isArray(r)) { cues = r; renderSub(true); } } catch { /* fără subtitrare */ }
      }
      const renderSub = force => {
        if (!cues.length) { if (subsBox.firstChild) subsBox.replaceChildren(); return; }
        const t = pos() - delay;
        let lo = 0, hi = cues.length - 1, f = null;
        while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m].e < t) lo = m + 1; else if (cues[m].s > t) hi = m - 1; else { f = cues[m]; break; } }
        if (f === lastCue && !force) return;
        lastCue = f;
        if (!f) return subsBox.replaceChildren();
        const span = h('span'); span.innerHTML = String(f.t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/&lt;(\/?[biu])>/g, '<$1>');
        subsBox.replaceChildren(span);
      };
      subsBox.style.fontSize = 'clamp(16px, 3.6vw, 34px)';
      // corecția derivei: > 0,7 s = săritură; mai puțin = viteză 0,95–1,05
      function sync() {
        if (over || !src || v.readyState < 2) return;
        const t = target(), p = pos(), d = t - p;
        if (!hostPl) {
          if (!v.paused) v.pause();
          if (Math.abs(d) > 0.4) v.currentTime = Math.max(0, t - src.start);
          if (v.playbackRate !== 1) v.playbackRate = 1;
          return;
        }
        if (v.paused && !needTap) startPlay();
        if (Math.abs(d) > 0.7) { v.currentTime = Math.max(0, t - src.start); v.playbackRate = hostRate; return; }
        const ad = Math.abs(d);
        if (ad < 0.05) v.playbackRate = hostRate;
        else if (ad >= 0.1) v.playbackRate = hostRate * (d > 0 ? 1.05 : 0.95);
      }
      function onState(d) {
        if (over || !d.src) return;
        hostPos = +d.pos || 0; hostPl = !!d.pl; hostRate = +d.rate || 1; arrived = performance.now(); delay = +d.dl || 0; dur = +d.dur || dur;
        clearTimeout(leaveT);
        if (!src || src.token !== d.src.token) { src = d.src; subv = d.sv; ttl.textContent = src.title || 'film'; attach(); loadSubs(src.token); }
        else if (d.sv !== subv) { subv = d.sv; loadSubs(src.token); }
        sub.textContent = 'împreună cu ' + hostName;
        bigBtn.innerHTML = ic(hostPl ? 'pause' : 'play', '');
        sync(); if (!hostPl) showUi();
      }
      function finish(msg) {
        if (over) return; over = true;
        v.pause(); killHls(); clearInterval(syncT);
        waitTx.replaceChildren(msg, h('br'), h('button', { class: 'btn', style: { marginTop: '14px', pointerEvents: 'auto' }, onclick: e => { e.stopPropagation(); close(); } }, 'închide'));
        wait.style.display = ''; wait.style.pointerEvents = 'auto'; el.classList.remove('idle'); el.classList.add('vz-over');
      }
      v.onplaying = () => { wait.style.display = 'none'; needTap = false; idle(); };
      v.onwaiting = () => { if (!over && !needTap) wait.style.display = ''; };
      v.onpause = () => { bigBtn.innerHTML = ic(hostPl ? 'pause' : 'play', ''); };
      v.ontimeupdate = () => {
        const t = pos(); renderSub();
        if (dur) { const f = Math.min(1, t / dur); pg.style.width = f * 100 + '%'; kn.style.left = f * 100 + '%'; tmL.textContent = clock(t); tmR.textContent = '-' + clock(dur - t); }
      };
      syncT = setInterval(() => { if (!el.isConnected) return clearInterval(syncT); sync(); }, 500);
      const join = () => window.mzLive.join(room).then(r => { kit.setMembers(r.members); const hm = (r.members || []).find(m => m.id === from); if (hm) hostName = hm.name || hm.id; kit.send({ t: 'need' }, from); }).catch(e => finish(e.message || 'Nu pot intra în vizionare.'));
      join();
      const off = window.mzLive.on('live', ev => {
        if (ev.room !== room) return;
        if (ev.from === from && ev.name) hostName = ev.name;
        const d = ev.data || {};
        if (ev.from === from) {
          if (d.t === 'st') return onState(d);
          if (d.t === 'end') return finish('vizionarea s-a încheiat');
          if (d.t === 'leave') { clearTimeout(leaveT); leaveT = setTimeout(() => finish('vizionarea s-a încheiat'), 9000); }
          if (d.t === 'join') clearTimeout(leaveT);
        }
        kit.handle(ev);
      });
      const offHello = window.mzLive.on('hello', () => { clearTimeout(helloT); helloT = setTimeout(join, 800); });
      // gazda nu răspunde: probabil vizionarea s-a încheiat deja
      setTimeout(() => { if (!src && !over) finish('Gazda nu mai e în cameră — vizionarea s-a încheiat.'); }, 15000);
      el._onclose = () => { over = true; off(); offHello(); clearInterval(syncT); clearTimeout(leaveT); clearTimeout(idleT); clearTimeout(helloT); killHls(); v.pause(); v.removeAttribute('src'); v.load(); window.mzLive.leave(room); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
      showUi();
    }, 'tvp-layer');
  }

  // ---------------------------------------------------------------- PLAYER
  // q = listă de episoade/fișiere {path, name, label, hash}; i = indexul de pornit
  async function play(q, i = 0) {
    const item = q[i];
    let M;
    try { M = await api('/torente/media?path=' + encodeURIComponent(item.path)); }
    catch (e) { if (window.ME?.role === 'admin') return toast(e.message); M = { direct: false, audio: [], subs: [], duration: 0, w: null }; }   // prietenii n-au biblioteca de torente: doar redare
    layer((el, close) => {
      el.classList.add('tvp');
      const v = h('video', { playsinline: '', preload: 'auto' });
      const subsBox = h('div', { class: 'subs' });
      const wait = h('div', { class: 'wait' }, h('div', {}, h('div', { class: 'spin' }), M.direct ? '' : 'pregătesc filmul…'));
      const flL = h('div', { class: 'flash l' }, '−10 s'), flR = h('div', { class: 'flash r' }, '+10 s');
      // stare
      let tg = null, direct = M.direct, offset = 0, audio = M.audio[0]?.index ?? null, cues = [], subId = '', delay = 0, idleT = 0, saveT = 0, ended = false, nextT = 0;
      const dur = () => M.duration || (isFinite(v.duration) ? v.duration : 0);
      const pos = () => direct ? v.currentTime : offset + v.currentTime;
      const subSize = () => +(localStorage.getItem('tv-subsize') || 100);
      const applySize = () => { subsBox.style.fontSize = `calc(${subSize() / 100} * clamp(16px, 3.6vw, 34px))`; };
      applySize();
      // ---- sursă
      // HLS pregătit pe server (mods/player.js) + hls.js: sunet și imagine aliniate după timpi, săritură fără repornire
      let hls = null, sess = null, gen = 0, statT = 0;
      const killHls = () => { if (hls) { try { hls.destroy(); } catch { /* gata */ } hls = null; } };
      const hlsLib = () => window.Hls ? Promise.resolve() : new Promise((r, j) => { const sc = document.createElement('script'); sc.src = 'vendor/hls.min.js'; sc.onload = r; sc.onerror = j; document.head.append(sc); });
      const playNow = () => v.play().catch(() => { wait.style.display = 'none'; showUi(); });
      const load = async t => {
        ended = false; wait.style.display = ''; t = Math.max(0, t || 0);
        if (direct) { killHls(); if (!v.src) v.src = fileUrl(item.path); if (t) v.currentTime = t; return playNow(); }
        const my = ++gen;
        if (sess && hls && sess.aud === audio && t >= sess.start && (sess.end || t <= sess.start + sess.ready - 3)) { v.currentTime = t - sess.start; return playNow(); }
        let r;
        if (tg) tg.pending = true;
        try { r = await api('/player/start?path=' + encodeURIComponent(item.path) + '&t=' + Math.floor(t) + (audio != null ? '&a=' + audio : '')); }
        catch (e) { if (tg) tg.pending = false; if (my === gen) { wait.firstChild.replaceChildren(e.message || 'Nu pot pregăti filmul.'); wait.style.display = ''; } return; }
        if (my !== gen) return;
        if (!M.duration && r.duration) M.duration = r.duration;
        const same = sess && hls && sess.id === r.id;
        sess = { ...r, aud: audio }; offset = r.start;
        tg?.onSess();
        const startPos = Math.max(0, t - r.start);
        if (same) { v.currentTime = startPos; return playNow(); }
        killHls();
        try { await hlsLib(); } catch { /* fără hls.js: încercăm redarea nativă */ }
        if (my !== gen) return;
        if (window.Hls && Hls.isSupported()) {
          hls = new Hls({ startPosition: startPos, maxBufferLength: 45, maxMaxBufferLength: 120, backBufferLength: 90, liveDurationInfinity: false, enableWorker: true });
          let rec = 0;
          hls.on(Hls.Events.ERROR, (_, d) => {
            if (!d.fatal) return;
            if (d.type === Hls.ErrorTypes.NETWORK_ERROR && rec++ < 5) setTimeout(() => hls?.startLoad(), 1000);
            else if (d.type === Hls.ErrorTypes.MEDIA_ERROR && rec++ < 5) hls.recoverMediaError();
            else { wait.firstChild.replaceChildren('Redarea s-a oprit. Încearcă din nou.'); wait.style.display = ''; }
          });
          hls.loadSource(r.url); hls.attachMedia(v);
        } else { v.src = r.url; v.addEventListener('loadedmetadata', () => { v.currentTime = startPos; }, { once: true }); }
        playNow();
        clearInterval(statT);
        statT = setInterval(async () => { if (!sess || !el.isConnected) return clearInterval(statT); try { const x = await api('/player/stat?id=' + sess.id); sess.ready = x.ready; sess.end = x.end; } catch { /* expirat */ } }, 3000);
      };
      const seekTo = t => { t = Math.max(0, Math.min(dur() ? dur() - 2 : t, t)); if (direct) v.currentTime = t; else load(t); renderSub(true); };
      v.onerror = () => {
        if (direct) { direct = false; load(v.currentTime || 0); return; }
        if (hls) return;   // hls.js își tratează singur erorile
        wait.firstChild.replaceChildren('Nu pot reda încă fișierul. Dacă abia a început descărcarea, mai așteaptă puțin și încearcă din nou.');
        wait.style.display = '';
      };
      v.onwaiting = () => { wait.style.display = ''; };
      v.onplaying = () => { wait.style.display = 'none'; bigBtn.innerHTML = ic('pause', ''); idle(); };
      v.onpause = () => { bigBtn.innerHTML = ic('play', ''); showUi(true); };
      v.onended = () => { ended = true; save(); if (q[i + 1]) showNext(); else close(); };
      // ---- subtitrări (randate de noi: merg și cu fluxul convertit, au mărime și întârziere reglabile)
      let lastCue = null;
      const renderSub = force => {
        if (!cues.length) { if (subsBox.firstChild) subsBox.replaceChildren(); return; }
        const t = pos() - delay;
        let lo = 0, hi = cues.length - 1, f = null;
        while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m].e < t) lo = m + 1; else if (cues[m].s > t) hi = m - 1; else { f = cues[m]; break; } }
        if (f === lastCue && !force) return;
        lastCue = f;
        if (!f) return subsBox.replaceChildren();
        const span = h('span'); span.innerHTML = f.t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/&lt;(\/?[biu])>/g, '<$1>');
        subsBox.replaceChildren(span);
      };
      const subKey = 'tv-sub:' + item.path.replace(/\/[^/]*$/, '');
      async function setSub(id, quiet) {
        subId = id; cues = []; lastCue = null; renderSub(true);
        localStorage.setItem(subKey, id || 'off');
        if (!id) { ccBtn.classList.remove('on'); if (!quiet) toast('subtitrări oprite'); if (tg) { tg.sv++; vzShare(); } return; }
        ccBtn.classList.add('on');
        try {
          const r = await api('/torente/sub?path=' + encodeURIComponent(item.path) + '&id=' + encodeURIComponent(id));
          if (subId !== id) return;
          cues = r.cues; renderSub(true); if (tg) { tg.sv++; vzShare(); }
          if (!quiet) toast('subtitrare: ' + (M.subs.find(s => s.id === id)?.label || 'a ta'));
        } catch (e) { toast(e.message); ccBtn.classList.remove('on'); subId = ''; }
      }
      // ---- interfață
      const bigBtn = h('button', { class: 'i big', 'aria-label': 'play/pauză', html: ic('pause', ''), onclick: e => { e.stopPropagation(); v.paused ? v.play() : v.pause(); } });
      // ---- zoom: încadrat / umple ecranul / întins + zoom fin cu două degete
      const FITS = [['contain', 'încadrat'], ['cover', 'umple ecranul'], ['fill', 'întins']];
      let fit = localStorage.getItem('tv-fit') || 'contain', zoom = 1;
      const zl = h('div', { class: 'zl' }); let zlT = 0;
      const zLabel = t => { zl.textContent = t; zl.classList.add('on'); clearTimeout(zlT); zlT = setTimeout(() => zl.classList.remove('on'), 1100); };
      const applyFit = () => { v.style.objectFit = fit; v.style.transform = zoom > 1.001 ? `scale(${zoom})` : ''; zoomBtn.innerHTML = ic(fit === 'contain' && zoom < 1.01 ? 'expand' : 'resize', ''); };
      const cycleFit = () => { const k = FITS.findIndex(f => f[0] === fit); fit = FITS[(k + 1) % FITS.length][0]; zoom = 1; localStorage.setItem('tv-fit', fit); applyFit(); zLabel(FITS.find(f => f[0] === fit)[1]); };
      const zoomBtn = h('button', { class: 'i', 'aria-label': 'zoom', onclick: e => { e.stopPropagation(); cycleFit(); showUi(); } });
      // cât trebuie mărit ca imaginea să umple ecranul (ex. film 21:9 pe un telefon 20:9)
      const coverZoom = () => { const vw = v.videoWidth || 16, vh = v.videoHeight || 9, W = el.clientWidth, H = el.clientHeight; return Math.max(W / vw, H / vh) / Math.min(W / vw, H / vh); };
      // ciupit cu două degete: depărtezi = mărești (până umple ecranul și peste), apropii = revii la încadrat
      let pz = null;
      el.addEventListener('touchstart', e => { if (e.touches.length === 2) { const [a, b] = e.touches; if (fit !== 'contain') { zoom = fit === 'cover' ? coverZoom() : 1; fit = 'contain'; applyFit(); } pz = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoom }; el.classList.add('pinch'); } }, { passive: true });
      el.addEventListener('touchmove', e => { if (pz && e.touches.length === 2) { const [a, b] = e.touches; zoom = Math.max(1, Math.min(3, pz.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pz.d)); applyFit(); zLabel(Math.round(zoom * 100) + '%'); } }, { passive: true });
      el.addEventListener('touchend', e => {
        if (!pz || e.touches.length) return;
        el.classList.remove('pinch'); const cz = coverZoom();
        if (zoom < 1.06) { zoom = 1; fit = 'contain'; zLabel('încadrat'); }
        else if (Math.abs(zoom - cz) < 0.08) { zoom = 1; fit = 'cover'; zLabel('umple ecranul'); }
        localStorage.setItem('tv-fit', fit); applyFit(); pz = null; lastTap = 0;
      });
      const vzBtn = h('button', { class: 'i', 'aria-label': 'vizionează împreună', html: ic('users', ''), onclick: e => { e.stopPropagation(); vzPanel(); } });
      const ccBtn = h('button', { class: 'i', 'aria-label': 'subtitrări', html: ic('cc', ''), onclick: e => { e.stopPropagation(); openPanel(); } });
      const tmL = h('span', { class: 'tm' }, '0:00'), tmR = h('span', { class: 'tm' }, clock(dur()));
      const trk = h('div', { class: 'tr' }), bf = h('div', { class: 'bf' }), pg = h('div', { class: 'pg' }), kn = h('div', { class: 'kn' }), tip = h('div', { class: 'tip' });
      trk.append(bf, pg);
      const seek = h('div', { class: 'seek' }, trk, kn, tip);
      const nextBtn = q[i + 1] ? h('button', { class: 'i', 'aria-label': 'episodul următor', html: ic('nextep', ''), onclick: e => { e.stopPropagation(); goNext(); } }) : '';
      const ui = h('div', { class: 'ui' },
        h('div', { class: 'top' },
          h('button', { class: 'i', 'aria-label': 'înapoi', html: ic('back', ''), onclick: e => { e.stopPropagation(); close(); } }),
          h('div', { class: 'tt' }, h('b', {}, item.label || item.name), h('span', {}, item.sub || (direct ? '' : 'pregătit pe loc pe server'))),
          vzBtn,
          ccBtn,
          zoomBtn,
          h('button', { class: 'i', 'aria-label': 'ecran complet', html: ic('monitor', ''), onclick: e => { e.stopPropagation(); fullscreen(); } })),
        h('div', { class: 'mid' },
          h('button', { class: 'i', 'aria-label': 'înapoi 10 s', html: ic('skipb', ''), onclick: e => { e.stopPropagation(); jump(-10); } }),
          bigBtn,
          h('button', { class: 'i', 'aria-label': 'înainte 10 s', html: ic('skipf', ''), onclick: e => { e.stopPropagation(); jump(10); } })),
        h('div', { class: 'bot' }, seek, h('div', { class: 'row' }, tmL, h('span', { class: 'sp' }), tmR, nextBtn)));
      const panel = h('div', { class: 'panel', onclick: e => e.stopPropagation() });
      const nextc = h('div', { class: 'nextc', onclick: e => e.stopPropagation() });
      el.append(v, subsBox, ui, wait, flL, flR, zl, nextc, panel);
      applyFit();

      const fullscreen = () => {
        const d = document;
        if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else Promise.resolve((el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
      };
      const flash = f => { f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); };
      const jump = d => { seekTo(pos() + d); flash(d < 0 ? flL : flR); showUi(); };
      function showUi(stay) { el.classList.remove('idle'); clearTimeout(idleT); if (!stay) idle(); }
      function idle() { clearTimeout(idleT); idleT = setTimeout(() => { if (!v.paused && !panel.classList.contains('on')) el.classList.add('idle'); }, 3200); }
      // atingere: o dată = arată/ascunde; de două ori pe margini = ±10 s
      let lastTap = 0, lastX = 0;
      el.addEventListener('click', e => {
        if (panel.classList.contains('on')) { panel.classList.remove('on'); return; }
        const now = Date.now(), w = el.clientWidth, x = e.clientX;
        if (now - lastTap < 300 && Math.abs(x - lastX) < 60 && (x < w * 0.35 || x > w * 0.65)) { jump(x < w / 2 ? -10 : 10); lastTap = 0; return; }
        lastTap = now; lastX = x;
        setTimeout(() => { if (lastTap === now) el.classList.contains('idle') ? showUi() : (v.paused ? null : el.classList.add('idle')); }, 280);
      });
      el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') showUi(); });
      el.addEventListener('dblclick', e => { if (e.target === v || e.target === ui) fullscreen(); });
      // bara de derulare (tragere cu degetul / mouse)
      let drag = false;
      const at = e => { const r = trk.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur(); };
      seek.addEventListener('pointerdown', e => { e.stopPropagation(); drag = true; seek.classList.add('drag'); seek.setPointerCapture(e.pointerId); move(e); showUi(true); });
      const move = e => { if (!drag) return; const t = at(e), f = dur() ? t / dur() : 0; pg.style.width = f * 100 + '%'; kn.style.left = f * 100 + '%'; tip.style.left = f * 100 + '%'; tip.textContent = clock(t); tmL.textContent = clock(t); };
      seek.addEventListener('pointermove', move);
      seek.addEventListener('pointerup', e => { if (!drag) return; drag = false; seek.classList.remove('drag'); seekTo(at(e)); idle(); });
      seek.addEventListener('click', e => e.stopPropagation());
      const tick = () => {
        const t = pos(), d = dur();
        if (!drag && d) { const f = Math.min(1, t / d); pg.style.width = f * 100 + '%'; kn.style.left = f * 100 + '%'; tmL.textContent = clock(t); tmR.textContent = '-' + clock(d - t); }
        if (direct && v.buffered.length && d) bf.style.width = (v.buffered.end(v.buffered.length - 1) / d * 100) + '%';
        else if (!direct && d) bf.style.width = ((offset + (v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0)) / d * 100) + '%';
        renderSub();
        if (q[i + 1] && d && d - t < 25 && d - t > 1 && !nextc.dataset.shown) { nextc.dataset.shown = '1'; showNext(true); }
      };
      v.ontimeupdate = tick;
      const save = () => { const t = pos(); if (t > 5) api('/torente/watch', { json: { path: item.path, t, dur: dur(), hash: item.hash } }).catch(() => {}); };
      saveT = setInterval(save, 10000);
      // ---- vizionare împreună (gazdă)
      const vzTitle = item.label || item.name;
      function vzBcast(to) {
        if (!tg || tg.pending || !tg.src) return;
        window.mzLive.send(tg.room, { t: 'st', src: tg.src, pos: pos(), pl: !v.paused && !v.seeking && v.readyState > 2, rate: v.playbackRate || 1, sv: tg.sv, dl: delay, dur: dur() }, to).catch(() => {});
      }
      const vzSoon = () => { if (!tg) return; clearTimeout(tg.soon); tg.soon = setTimeout(() => vzBcast(), 150); };
      async function vzShare() {
        if (!tg || !sess) return;
        try {
          const r = await api('/player/share', { json: { id: sess.id, cues } });
          tg.src = { token: r.token, start: sess.start, dur: dur(), title: vzTitle };
          tg.pending = false; vzBcast();
        } catch (e) { toast(e.message); }
      }
      async function vzStart() {
        if (tg) return tg;
        const room = 'vz:' + [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
        tg = { room, kit: null, src: null, pending: false, invited: new Set(), sv: 0, soon: 0 };
        try { await window.mzLive.join(room); } catch (e) { tg = null; throw e; }
        tg.kit = vzKit(el, room);
        tg.onSess = vzShare;
        const me = window.mzLive.me();
        tg.off = window.mzLive.on('live', ev => {
          if (ev.room !== room || ev.from === me) return;
          const d = ev.data || {};
          if (d.t === 'req') {
            tg.kit.line(`${ev.name || ev.from}: ${d.a === 'pause' ? 'a oprit filmul' : d.a === 'play' ? 'a pornit filmul' : 'a sărit în film'}`, 'sys');
            if (d.a === 'pause') v.pause(); else if (d.a === 'play') v.play().catch(() => {}); else if (d.a === 'seek' && isFinite(d.pos)) seekTo(+d.pos);
            return;
          }
          if (d.t === 'need') return vzBcast(ev.from);
          if (tg.kit.handle(ev) === 'join') vzBcast(ev.from);
        });
        tg.offHello = window.mzLive.on('hello', () => { setTimeout(() => window.mzLive.join(room).then(() => vzBcast()).catch(() => {}), 800); });
        for (const ev of ['play', 'pause', 'seeked', 'ratechange', 'playing', 'waiting']) v.addEventListener(ev, vzSoon);
        tg.timer = setInterval(() => { if (!el.isConnected) return vzEnd(); vzBcast(); }, 3000);
        vzBtn.classList.add('on');
        // fluxul direct (fișier brut) nu poate fi partajat: trecem pe HLS
        if (direct) { direct = false; await load(pos()); }
        else await vzShare();
        return tg;
      }
      function vzEnd() {
        if (!tg) return;
        const t = tg; tg = null; clearInterval(t.timer); clearTimeout(t.soon); t.off?.(); t.offHello?.();
        window.mzLive.send(t.room, { t: 'end' }).catch(() => {}).then(() => window.mzLive.leave(t.room));
        vzBtn.classList.remove('on');
      }
      function vzPanel() {
        if (!window.mzLive) return toast('mesageria nu e pornită');
        const people = (window.mzLive.people() || []).slice().sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name, 'ro'));
        const pick = new Set();
        const draw = () => {
          const inRoom = tg ? [...tg.kit.members].filter(([id]) => id !== window.mzLive.me()) : [];
          const cand = people.filter(p => !(tg && (tg.invited.has(p.id) || tg.kit.members.has(p.id))));
          panel.replaceChildren(
            h('h4', {}, 'vizionează împreună'),
            h('div', { style: { fontSize: '13px', color: '#999', padding: '0 18px 6px', lineHeight: 1.4 } }, 'Prietenii invitați văd filmul ' + (tg ? 'la fel ca tine' : 'sincronizat cu al tău') + ' — tu ești gazda: ce pornești, oprești sau sari se aplică pentru toți.'),
            ...(tg && inRoom.length ? [h('h4', {}, 'privesc acum'), ...inRoom.map(([id, n]) => h('div', { class: 'vzp' }, vzAv(id, n), h('span', {}, n)))] : []),
            h('h4', {}, tg ? 'invită și pe alții' : 'alege prietenii'),
            ...(cand.length ? cand.map(p => h('button', { class: 'vzp' + (pick.has(p.id) ? ' on' : ''), disabled: p.online ? null : '', onclick: () => { pick.has(p.id) ? pick.delete(p.id) : pick.add(p.id); draw(); } },
              vzAv(p.id, p.name), h('span', {}, p.name, h('small', {}, p.online ? 'online' : 'offline')), h('span', { class: 'ck' }, pick.has(p.id) ? '✓' : ''))) : [h('div', { style: { padding: '8px 18px', color: '#888', fontSize: '14px' } }, people.length ? 'Toți sunt deja invitați.' : 'Nu ai încă alți utilizatori.')]),
            cand.length ? h('button', { class: 'vzgo', disabled: pick.size ? null : '', style: { opacity: pick.size ? 1 : .5 }, onclick: async () => {
              if (!pick.size) return;
              try {
                await vzStart();
                for (const id of pick) { await window.mzLive.invite(id, 'vizionare', tg.room, `te invită să vedeți „${vzTitle}” împreună`); tg.invited.add(id); }
                toast(pick.size === 1 ? 'invitația a fost trimisă' : 'invitațiile au fost trimise');
                pick.clear(); panel.classList.remove('on');
              } catch (e) { toast(e.message); }
            } }, 'trimite invitația' + (pick.size > 1 ? 'le' : '')) : '',
            tg ? h('button', { class: 'vzgo off', onclick: () => { vzEnd(); panel.classList.remove('on'); toast('vizionarea împreună s-a încheiat'); } }, 'oprește vizionarea împreună') : '');
        };
        draw(); panel.classList.add('on'); showUi(true);
      }
      // ---- panoul de subtitrări / sunet
      function openPanel() {
        const opt = (lbl, sub, on, run, dis) => h('button', { class: 'op' + (on ? ' on' : ''), disabled: dis ? '' : null, onclick: async () => { await run(); openPanel(); } }, h('span', { style: { width: '18px' } }, on ? '✓' : ''), h('span', {}, lbl, sub ? h('small', {}, sub) : ''));
        panel.replaceChildren(
          h('h4', {}, 'subtitrări'),
          opt('fără', '', !subId, () => setSub('')),
          ...M.subs.map(s => opt(s.label, s.kind + (s.ok === false ? ' · imagine (nu se poate afișa)' : '') + (s.forced ? ' · doar replici străine' : ''), subId === s.id, () => setSub(s.id), s.ok === false)),
          h('button', { class: 'op', onclick: () => uploadSub() }, h('span', { style: { width: '18px' }, html: ic('upload', '') }), h('span', {}, 'adaugă de pe telefon', h('small', {}, '.srt, .vtt sau .ass — se salvează lângă film'))),
          window.mzPickFiles ? h('button', { class: 'op', onclick: () => pickSub() }, h('span', { style: { width: '18px' }, html: ic('folder', '') }), h('span', {}, 'alege din fișierele tale')) : '',
          h('h4', {}, 'imagine'),
          ...FITS.map(([f, l]) => opt(l, f === 'contain' ? 'tot filmul, cu benzi negre dacă e nevoie' : f === 'cover' ? 'fără benzi negre (taie puțin din margini)' : 'deformează imaginea ca să umple', fit === f && zoom < 1.01, () => { fit = f; zoom = 1; localStorage.setItem('tv-fit', fit); applyFit(); })),
          h('div', { style: { fontSize: '12px', color: '#888', padding: '4px 18px' } }, 'Sau ciupește ecranul cu două degete ca să mărești cât vrei.'),
          h('h4', {}, 'mărimea textului'),
          h('div', { class: 'step' }, h('button', { onclick: () => { localStorage.setItem('tv-subsize', Math.max(60, subSize() - 10)); applySize(); openPanel(); } }, '−'), h('span', {}, subSize() + '%'), h('button', { onclick: () => { localStorage.setItem('tv-subsize', Math.min(200, subSize() + 10)); applySize(); openPanel(); } }, '+')),
          h('h4', {}, 'sincronizare'),
          h('div', { class: 'step' }, h('button', { onclick: () => { delay = Math.round((delay - 0.5) * 10) / 10; renderSub(true); openPanel(); } }, '−'), h('span', {}, (delay > 0 ? '+' : '') + delay.toFixed(1) + ' s'), h('button', { onclick: () => { delay = Math.round((delay + 0.5) * 10) / 10; renderSub(true); openPanel(); } }, '+')),
          h('div', { style: { fontSize: '12px', color: '#888', padding: '4px 18px' } }, 'Textul apare prea devreme? Apasă +. Prea târziu? Apasă −.'),
          ...(M.audio.length > 1 ? [h('h4', {}, 'sunet'), ...M.audio.map(a => opt(a.label, '', audio === a.index, () => { audio = a.index; if (direct) { direct = false; } load(pos()); }))] : []));
        panel.classList.add('on'); showUi(true);
      }
      const dirOf = item.path.replace(/\/[^/]*$/, ''), base = item.name.replace(/\.[^.]+$/, '');
      async function addOwnSub(p, label) { M.subs.unshift({ id: 'f:' + p, label: label || p.split('/').pop(), lang: '', kind: 'a ta' }); await setSub('f:' + p); }
      function uploadSub() {
        const inp = h('input', { type: 'file', accept: '.srt,.vtt,.ass,.ssa', style: { display: 'none' } });
        inp.onchange = async () => {
          const f = inp.files[0]; inp.remove(); if (!f) return;
          const ext = (/\.[^.]+$/.exec(f.name) || ['.srt'])[0].toLowerCase();
          const p = dirOf + '/' + base + '.adaugata' + (M.subs.filter(s => s.kind === 'a ta').length || '') + ext;
          try { await api('/file?path=' + encodeURIComponent(p), { method: 'PUT', body: f }); await addOwnSub(p, 'a ta · ' + f.name); } catch (e) { toast(e.message); }
        };
        document.body.append(inp); inp.click();
      }
      async function pickSub() {
        const r = await window.mzPickFiles({ title: 'alege subtitrarea', multi: false, start: dirOf, filter: it => it.dir || /\.(srt|vtt|ass|ssa)$/i.test(it.name), verb: 'folosește' });
        const p = Array.isArray(r) ? r[0] : r; if (!p) return;
        const path = typeof p === 'string' ? p : p.path;
        await addOwnSub(path, 'a ta · ' + path.split('/').pop());
      }
      // ---- episodul următor
      function showNext(early) {
        const n = q[i + 1]; if (!n) return;
        let left = early ? 0 : 8;
        const lbl = h('span', {});
        const upd = () => { lbl.textContent = left ? `pornește în ${left} s` : ''; };
        nextc.replaceChildren(h('div', { style: { fontSize: '12px', color: '#aaa', textTransform: 'uppercase', letterSpacing: '.06em' } }, 'urmează'), h('b', {}, n.label || n.name), lbl,
          h('div', { class: 'row', style: { gap: '8px', marginTop: '10px' } },
            h('button', { class: 'btn', style: { background: '#fff', color: '#000', borderColor: '#fff' }, onclick: goNext }, 'vezi acum'),
            h('button', { class: 'btn', onclick: () => { clearInterval(nextT); nextc.classList.remove('on'); if (ended) close(); } }, early ? 'ascunde' : 'nu acum')));
        nextc.classList.add('on'); upd();
        if (!early) { clearInterval(nextT); nextT = setInterval(() => { left--; upd(); if (left <= 0) { clearInterval(nextT); goNext(); } }, 1000); }
      }
      function goNext() { clearInterval(nextT); save(); close(); setTimeout(() => play(q, i + 1), 250); }
      // ---- tastatură (desktop)
      const key = e => {
        if (!el.isConnected) return document.removeEventListener('keydown', key, true);
        const k = e.key;
        if (e.target?.tagName === 'INPUT') return;
        if (k === ' ' || k === 'k') { v.paused ? v.play() : v.pause(); }
        else if (k === 'ArrowLeft') jump(-10); else if (k === 'ArrowRight') jump(10);
        else if (k === 'f') fullscreen(); else if (k === 'c') openPanel(); else if (k === 'z') cycleFit();
        else if (k === 'n' && q[i + 1]) goNext();
        else if (k === 'Escape') { if (panel.classList.contains('on')) panel.classList.remove('on'); else close(); }
        else return;
        e.preventDefault(); e.stopPropagation(); showUi();
      };
      document.addEventListener('keydown', key, true);
      el._onclose = () => { vzEnd(); killHls(); clearInterval(statT); save(); clearInterval(saveT); clearInterval(nextT); clearTimeout(idleT); v.pause(); v.removeAttribute('src'); v.load(); document.removeEventListener('keydown', key, true); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
      // ---- pornire: de unde ai rămas + subtitrarea preferată
      const w = M.w; let start = 0;
      if (w && w.t > 30 && (!w.dur || w.t < w.dur - 60)) { start = w.t; setTimeout(() => { const t = toast(''); t.append(`continui de la ${clock(w.t)} `, h('button', { class: 'btn', style: { marginLeft: '10px', minHeight: '34px' }, onclick: () => { seekTo(0); t.remove?.(); } }, 'de la început')); }, 600); }
      load(start);
      // pornește direct pe tot ecranul, culcat (din atingerea care a deschis filmul)
      if (localStorage.getItem('tv-autofs') !== '0' && matchMedia('(pointer: coarse)').matches) fullscreen();
      const saved = localStorage.getItem(subKey);
      const pick = saved && saved !== 'off' ? M.subs.find(s => s.id === saved) : saved === 'off' ? null : (M.subs.find(s => s.lang === 'ro' && s.ok !== false) || null);
      if (pick) setSub(pick.id, true);
      if (!M.subs.length) ccBtn.style.opacity = '.6';
      showUi();
    }, 'tvp-layer');
  }

  // ---------------------------------------------------------------- pagina unui film / serial
  function details(key) {
    layer(async (el, close) => {
      el.classList.add('tv-d');
      const scroll = h('div', { class: 'scroll' });
      el.append(h('button', { class: 'tv-back', 'aria-label': 'înapoi', html: ic('back', ''), onclick: close }), scroll);
      let season = 0, timer = 0;
      const draw = async first => {
        await refresh();
        const g = groups().find(x => x.key === key);
        if (!g) { close(); return; }
        const it = g.it, m = g.meta || {};
        const hero = h('div', { class: 'tv-hero' });
        if (m.poster) hero.style.backgroundImage = `url("${m.poster.replace(/"/g, '%22')}")`;
        else hero.style.background = `linear-gradient(160deg,hsl(${hue(title(it))} 50% 25%),#000)`;
        const info = [m.year, g.type === 'series' ? 'serial' : 'film', m.network, (m.genres || []).slice(0, 3).join(', '), m.rating ? '★ ' + m.rating : ''].filter(Boolean).join(' · ');
        hero.append(h('div', { class: 'in' }, poster(h('div', { class: 'po' }), it), h('div', {}, h('h2', {}, title(it)), h('div', { class: 'sub2' }, info))));
        const body = h('div', { class: 'tv-body' });
        const sum = m.summary ? h('div', { class: 'tv-sum', onclick: () => sum.classList.toggle('open') }, m.summary) : '';
        const hashes = g.items.map(i => i.hash);
        const liveSize = g.items.filter(i => i.present).reduce((a, i) => a + (i.size || 0), 0);
        const status = g.live ? h('div', { style: { fontSize: '13px', color: 'var(--sub)', margin: '8px 0' } }, g.items.filter(i => i.live && !i.done).map(i => `${i.stateRo} ${pct(i.progress)}${i.dl ? ' · ' + size(i.dl) + '/s' : ''}${eta(i.eta) ? ' · ' + eta(i.eta) : ''}`).join(' | ')) : '';
        if (g.type === 'series') {
          let S;
          try { S = await api('/torente/show?key=' + encodeURIComponent(key)); } catch (e) { S = { files: [], eps: [] }; }
          // episoade: din TVmaze (nume, poze) + fișierele tale
          const fileBy = new Map(); for (const f of S.files) { const k = f.s + 'x' + (f.e || f.name); if (!fileBy.has(k) || f.progress > fileBy.get(k).progress) fileBy.set(k, f); }
          const seasons = [...new Set([...S.files.map(f => f.s), ...S.eps.map(e => e.s)])].filter(Boolean).sort((a, b) => a - b);
          const owned = [...new Set(S.files.map(f => f.s))];
          if (!season) season = (g.last && (S.files.find(f => f.path === g.last.path)?.s)) || owned[0] || seasons[0] || 1;
          const rows = [];
          const eps = S.eps.filter(e => e.s === season);
          const used = new Set();
          const mk = (e, f) => ({ e, f, label: `${se(f?.s || e?.s, f?.e || e?.e)} · ${e?.name || f?.name}` });
          for (const e of eps) { const f = fileBy.get(e.s + 'x' + e.e); if (f) used.add(f.path); rows.push(mk(e, f)); }
          for (const f of S.files.filter(f => f.s === season && !used.has(f.path)).sort((a, b) => (a.e || 0) - (b.e || 0) || a.name.localeCompare(b.name))) rows.push(mk(null, f));
          rows.sort((a, b) => ((a.e?.e || a.f?.e || 999) - (b.e?.e || b.f?.e || 999)));
          // coada pentru „următorul episod”: toate episoadele tale, în ordine
          const queue = S.files.filter(f => f.progress > 0).sort((a, b) => a.s - b.s || (a.e || 0) - (b.e || 0) || a.name.localeCompare(b.name))
            .map(f => { const e = S.eps.find(x => x.s === f.s && x.e === f.e); return { path: f.path, name: f.name, hash: f.hash, label: `${se(f.s, f.e)}${e ? ' · ' + e.name : ''}`, sub: title(it) }; });
          const playFile = f => { const k = queue.findIndex(x => x.path === f.path); if (k < 0) return toast('încă nu s-a descărcat'); if (f.progress < 1 && f.progress < 0.03) return toast('așteaptă puțin, abia a început (' + pct(f.progress) + ')'); play(queue, k); };
          // „continuă”: ultimul episod văzut (sau următorul, dacă l-ai terminat)
          let cont = null;
          if (g.last) { const k = queue.findIndex(x => x.path === g.last.path); if (k >= 0) cont = g.last.done && queue[k + 1] ? k + 1 : k; }
          const mainLbl = cont != null ? (g.last.done && cont !== queue.findIndex(x => x.path === g.last.path) ? 'următorul: ' : 'continuă ') + queue[cont].label.split(' · ')[0] : queue.length ? 'începe ' + queue[0].label.split(' · ')[0] : '';
          body.append(
            h('div', { class: 'tv-acts' },
              queue.length ? h('button', { class: 'btn main', onclick: () => play(queue, cont ?? 0), html: ic('play', '') + ' ' + mainLbl }) : '',
              h('button', { class: 'btn', onclick: () => flView({ q: m.title || title(it), tip: 'series', sezon: Math.max(0, ...owned) + 1, title: title(it) }) }, h('span', { html: ic('search', '') }), 'sezonul ' + (Math.max(0, ...owned) + 1) + ' pe FileList'),
              g.present ? h('button', { class: 'btn', onclick: async () => { if (await delPick(g.items, title(it))) draw(); } }, h('span', { html: ic('trash', '') }), g.items.filter(i => i.present && !i.live).length > 1 ? 'șterge… (alegi sezonul)' : 'șterge de pe disc') : '',
              !g.present && g.items.some(i => i.canRedo) ? h('button', { class: 'btn main', onclick: async () => { await op('redo', hashes.filter(x => !g.items.find(i => i.hash === x).live), 'îl redescarc'); draw(); } }, h('span', { html: ic('download', '') }), 'redescarcă') : ''),
            status, sum,
            seasons.length > 1 ? h('div', { class: 'tv-seasons' }, ...seasons.map(s => h('button', { class: s === season ? 'on' : '', onclick: () => { season = s; draw(); } }, 'sezonul ' + s + (owned.includes(s) ? '' : ' ·')))) : h('div', { class: 'tv-sec' }, 'sezonul ' + season),
            ...rows.map(({ e, f, label }) => {
              const have = f && f.progress > 0, w = f?.w;
              const im = h('div', { class: 'im' }); if (e?.img) im.style.backgroundImage = `url("${e.img}")`;
              if (have) im.append(h('span', { class: 'pl', html: ic('play', '') }));
              if (w && w.dur) im.append(h('div', { class: 'wpg' }, h('b', { style: { width: Math.min(100, w.t / w.dur * 100) + '%' } })));
              const st = !f ? 'nu e descărcat' : f.gone ? 'șters de pe disc' : f.progress >= 1 ? size(f.size) : 'se descarcă ' + pct(f.progress);
              return h('button', { class: 'tv-ep' + (have && !f.gone ? '' : ' miss'), onclick: () => have && !f.gone ? playFile(f) : toast(f?.gone ? 'redescarcă serialul ca să-l vezi' : 'episodul nu e în torentele tale') },
                im, h('div', { class: 'tx' }, h('div', { class: 't1' }, h('small', {}, se(f?.s || e?.s, f?.e || e?.e)), e?.name || f?.name),
                  h('div', { class: 't2' }, [st, e?.rt ? e.rt + ' min' : '', w?.done ? '✓ văzut' : ''].filter(Boolean).join(' · ')),
                  e?.sum ? h('div', { class: 't3' }, e.sum) : ''));
            }),
            moreBlock(g));
        } else {
          let files = [];
          try { files = (await api('/torente/files?hash=' + it.hash)).files; } catch { /* nimic */ }
          const vids = files.filter(f => f.kind === 'video' || f.kind === 'audio').sort((a, b) => b.size - a.size);
          const main = vids[0];
          const w = main?.w;
          const queue = vids.map(f => ({ path: f.path, name: f.name, hash: it.hash, label: title(it), sub: f.name }));
          const ready = main && !main.gone && (main.progress >= 1 || (it.seq && main.progress > 0.03));
          body.append(
            h('div', { class: 'tv-acts' },
              main && !main.gone ? h('button', { class: 'btn main', disabled: ready ? null : '', onclick: () => ready ? play([queue[0]], 0) : toast('așteaptă puțin, abia a început (' + pct(main.progress) + ')'), html: ic('play', '') + ' ' + (w && w.t > 30 && !w.done ? 'continuă de la ' + clock(w.t) : 'redă') }) : '',
              g.present ? h('button', { class: 'btn', onclick: async () => { if (await delFiles(hashes, title(it), it.size)) draw(); } }, h('span', { html: ic('trash', '') }), 'șterge de pe disc') : '',
              !g.present && it.canRedo ? h('button', { class: 'btn main', onclick: async () => { await op('redo', hashes, 'îl redescarc'); draw(); } }, h('span', { html: ic('download', '') }), 'redescarcă') : ''),
            status, sum,
            vids.length > 1 ? h('div', { class: 'tv-sec' }, 'fișiere video') : '',
            ...(vids.length > 1 ? vids.map((f, k) => h('button', { class: 'tv-ep' + (f.gone ? ' miss' : ''), onclick: () => !f.gone && f.progress > 0.03 ? play([queue[k]], 0) : toast('nu e disponibil') },
              h('div', { class: 'im' }, h('span', { class: 'pl', html: ic('play', '') })), h('div', { class: 'tx' }, h('div', { class: 't1' }, f.name), h('div', { class: 't2' }, size(f.size) + ' · ' + (f.gone ? 'șters' : f.progress >= 1 ? 'descărcat' : pct(f.progress)))))) : []),
            moreBlock(g));
        }
        scroll.replaceChildren(hero, body);
        if (first) scroll.scrollTop = 0;
      };
      // detalii tehnice + „nu e filmul ăsta?” + scoatere din istoric
      const moreBlock = g => h('div', { style: { marginTop: '26px' } },
        h('div', { class: 'tv-sec' }, 'torente', h('b', {}, g.items.length)),
        ...g.items.map(i => h('div', { style: { fontSize: '12px', color: 'var(--sub)', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.06)', wordBreak: 'break-word' } }, i.name + ' · ' + size(i.size || 0) + ' · ' + i.stateRo + ' · adăugat ' + new Date(i.added).toLocaleDateString('ro-RO'))),
        h('div', { class: 'tv-acts', style: { marginTop: '14px' } },
          h('button', { class: 'btn', onclick: () => fixMeta(g) }, 'nu e titlul corect?'),
          h('button', { class: 'btn', style: { color: '#ff6b5e' }, onclick: async () => {
            if (!(await confirmBox('scoți din istoric?', 'Se șterg și fișierele de pe disc, iar titlul dispare din istoric (nu-l mai poți redescărca de aici).', 'scoate'))) return;
            await op('forget', g.items.map(i => i.hash), 'scos din istoric'); el._close();
          } }, 'scoate din istoric')));
      const fixMeta = async g => {
        const t = await ask('cum se numește? (titlul în engleză merge cel mai bine)', title(g.it)); if (!t) return;
        const ser = await confirmBox('e serial?', `„${t}” — alege „serial” pentru seriale TV, altfel îl caut ca film.`, 'serial', 'film');
        try { for (const i of g.items) await api('/torente/remeta', { json: { hash: i.hash, title: t, type: ser ? 'series' : 'movie' } }); toast('actualizat'); el._close(); await refresh(); details(groups().find(x => x.items.some(i => i.hash === g.it.hash))?.key || key); } catch (e) { toast(e.message); }
      };
      await draw(true);
      timer = setInterval(() => { if (!el.isConnected) return clearInterval(timer); const g = groups().find(x => x.key === key); if (g?.live) draw(); }, 5000);
      el._onclose = () => clearInterval(timer);
    }, 'tv-d');
  }

  // ---------------------------------------------------------------- aplicația
  // ---------------------------------------------------------------- FILELIST: caută în contul tău și descarcă direct
  let FLCONT; // null = neconfigurat, {user} = configurat, undefined = încă nu știu
  const flCont = async () => { if (FLCONT === undefined) { try { FLCONT = (await api('/torente/fl/cont')).cont; } catch { FLCONT = null; } } return FLCONT; };
  const flLink = (q, an, tip) => 'https://filelist.io/browse.php?search=' + encodeURIComponent(String(q || '').replace(/[:'’!?,.&()]/g, ' ').replace(/\s+/g, ' ').trim() + (an && tip !== 'series' ? ' ' + an : '')).replace(/%20/g, '+') + '&cat=0&searchin=1&sort=2';
  function flSetup() {
    return dialog((box, close) => {
      const us = h('input', { class: 'field', placeholder: 'utilizatorul de pe FileList', autocapitalize: 'none', spellcheck: 'false', value: FLCONT?.user || '' });
      const pk = h('input', { class: 'field', type: 'password', placeholder: 'passkey (32 de caractere)', autocomplete: 'off', spellcheck: 'false' });
      const err = h('p', { style: { color: '#ff6b6b', minHeight: '1em', margin: '6px 0' } });
      const save = async () => {
        err.textContent = 'verific…';
        try { FLCONT = (await api('/torente/fl/cont', { json: { user: us.value, passkey: pk.value } })).cont; toast('cont FileList conectat'); close(true); }
        catch (e) { err.textContent = e.message; }
      };
      box.append(h('h3', {}, 'contul FileList'),
        h('p', { style: { fontSize: '14px' } }, 'Ca să caut și să descarc direct din contul tău. Passkey-ul îl găsești pe FileList în ', h('a', { href: 'https://filelist.io/my.php', target: '_blank', rel: 'noopener', style: { color: 'var(--accent)' } }, 'profilul tău (my.php)'), '. Rămâne doar pe server, nu se trimite nicăieri altundeva.'),
        us, pk, err,
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: save }, 'conectează'),
          FLCONT ? h('button', { class: 'btn', onclick: async () => { await api('/torente/fl/cont', { json: { sterge: 1 } }); FLCONT = null; toast('cont deconectat'); close(false); } }, 'deconectează') : '',
          h('button', { class: 'btn', onclick: () => close(null) }, 'anulează')));
      setTimeout(() => (FLCONT ? pk : us).focus(), 60);
    });
  }
  const BADGE = o => [o.res && h('span', { class: 'r' + o.res }, o.res), o.hdr && h('span', {}, o.hdr), o.src && h('span', {}, o.src), o.codec && h('span', {}, o.codec),
    o.pack ? h('span', { class: 'pk' }, o.complete && !o.season ? 'complet' : o.seasonTo > o.season ? 'sezoanele ' + o.season + '–' + o.seasonTo : 'sezonul ' + o.season + ' întreg') : o.episode ? h('span', {}, 'S' + o.season + ' E' + o.episode) : null,
    o.ro && h('span', { class: 'ro' }, 'subtitrare RO'), o.freeleech && h('span', { class: 'fr' }, 'freeleech'), o.doubleup && h('span', {}, '2× upload')].filter(Boolean);
  // { q, an, tip: 'movie'|'series'|'', sezon, title }
  async function flView(o) {
    if (!(await flCont())) {
      let pick = null;
      await sheet('FileList', [
        { label: 'conectează contul (caut și descarc direct de aici)', run: () => { pick = 'set'; } },
        { label: 'doar deschide căutarea pe site', run: () => { pick = 'web'; } }]);
      if (pick === 'web') { window.open(flLink(o.q, o.an, o.tip), '_blank', 'noopener'); return; }
      if (pick !== 'set' || !(await flSetup())) return;
    }
    layer(async (el, close) => {
      el.classList.add('tv-d');
      const scroll = h('div', { class: 'scroll' }), box = h('div', { class: 'tv-fl' });
      el.append(h('button', { class: 'tv-back', 'aria-label': 'înapoi', html: ic('back', ''), onclick: close }), scroll); scroll.append(box);
      let res = 'toate', sezon = o.sezon || 0, data = null;
      const series = o.tip === 'series';
      const load = async () => {
        box.replaceChildren(h('h2', {}, o.title || o.q), h('div', { class: 'tv-load' }, h('i'), 'caut pe FileList…'));
        try { data = await api('/torente/fl/cauta?' + new URLSearchParams({ q: o.q, an: o.an || '', tip: o.tip || '', sezon: sezon || '' })); draw(); }
        catch (e) { box.replaceChildren(h('h2', {}, o.title || o.q), h('div', { class: 'tv-say' }, e.message), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => window.open(flLink(o.q, o.an, o.tip), '_blank', 'noopener') }, 'deschide pe site'), h('button', { class: 'btn', onclick: async () => { if (await flSetup()) load(); } }, 'contul FileList'))); }
      };
      const dl = async (t, btn) => {
        if (!t.seeders && !(await confirmBox('fără seederi', 'Nimeni nu-l împarte acum, s-ar putea să nu se descarce. Îl adaug totuși?', 'adaugă'))) return;
        btn.disabled = true; btn.textContent = '…';
        try { const r = await api('/torente/fl/descarca', { json: { id: t.id } }); btn.textContent = '✓ pornit'; toast(r.again ? 'îl aveai deja — l-am repornit' : 'se descarcă — îl vezi în „descărcări”'); st0?.load?.(); }
        catch (e) { btn.disabled = false; btn.textContent = 'descarcă'; toast(e.message); }
      };
      const draw = () => {
        const all = data.results, R = ['4K', '1080p', '720p', 'SD'].filter(x => all.some(t => t.res === x));
        const list = all.filter(t => res === 'toate' || t.res === res);
        const seasons = series ? [...new Set(all.map(t => t.season).filter(Boolean))].sort((a, b) => a - b) : [];
        box.replaceChildren(
          h('h2', {}, o.title || o.q),
          h('div', { class: 'q' }, `FileList: „${data.query}” · ${all.length} rezultate`, h('a', { href: flLink(data.query), target: '_blank', rel: 'noopener', style: { color: 'var(--sub)', marginLeft: '8px' } }, 'pe site ↗')),
          series ? h('div', { class: 'flt' }, h('button', { class: sezon ? '' : 'on', onclick: () => { sezon = 0; load(); } }, 'toate sezoanele'),
            ...[...new Set([...seasons, ...(sezon ? [sezon] : [])])].sort((a, b) => a - b).map(n => h('button', { class: n === sezon ? 'on' : '', onclick: () => { sezon = n; load(); } }, 'S' + n))) : '',
          R.length > 1 ? h('div', { class: 'flt' }, ...['toate', ...R].map(x => h('button', { class: x === res ? 'on' : '', onclick: () => { res = x; draw(); } }, x + (x === 'toate' ? '' : ' · ' + all.filter(t => t.res === x).length)))) : '',
          ...(list.length ? list.map(t => {
            const b = h('button', { class: 'gdl', onclick: () => dl(t, b) }, 'descarcă');
            return h('div', { class: 'tv-fr' + (t.off ? ' off' : '') }, h('div', { class: 'm' },
              h('div', { class: 'bd' }, ...BADGE(t)),
              h('div', { class: 'st' }, h('b', {}, size(t.size)), ' · ', h('span', { class: t.seeders ? 'sd' : 'dead' }, '▲ ' + t.seeders), ' ▼ ' + t.leechers, t.done ? ' · ' + t.done + '× descărcat' : '', t.off ? ' · alt an (' + t.year + ')' : ''),
              h('div', { class: 'nm' }, t.name)), b);
          }) : [h('div', { class: 'tv-say' }, 'Nu am găsit nimic pe FileList' + (sezon ? ' pentru sezonul ' + sezon : '') + '. Încearcă alt nume (de obicei titlul original, în engleză).')]));
      };
      load();
    });
  }
  let st0 = null;

  // ---------------------------------------------------------------- CE VĂD? (recomandări cu AI + lista „vreau să văd”)
  function ceVad() {
    const root = h('div', { class: 'tv-ce' });
    const inp = h('input', { class: 'field', type: 'search', placeholder: 'ce ai chef să vezi?', enterkeyhint: 'search', autocomplete: 'off', onkeydown: e => { if (e.key === 'Enter') ask(); } });
    const res = h('div'), listBox = h('div'), cnt = h('b', {});
    const addIn = h('input', { class: 'field', type: 'search', placeholder: 'adaugă pe listă după nume…', enterkeyhint: 'done', autocomplete: 'off', onkeydown: e => { if (e.key === 'Enter') addByName(); } });
    const EX = ['un film SF ca Interstellar', 'o comedie bună de văzut cu familia', 'un serial scurt de crimă', 'ceva amuzant pentru diseară', 'un thriller psihologic', 'un serial animat ca Rick and Morty', 'filme noi bune din ultimul an', 'un documentar care să mă uimească'];
    let W = [];
    const openFL = o => flView({ q: o.title, an: o.year, tip: o.type === 'series' ? 'series' : 'movie', sezon: o.type === 'series' ? 1 : 0, title: o.titleRo || o.title });
    const inList = o => W.find(w => w.title.toLowerCase() === o.title.toLowerCase());
    const recEl = (o, listMode) => {
      const po = h('div', { class: 'po' });
      if (o.poster) po.style.backgroundImage = `url("${o.poster.replace(/"/g, '%22')}")`; else po.style.background = `linear-gradient(160deg,hsl(${hue(o.title)} 50% 30%),#111)`;
      const w = inList(o);
      const listBtn = listMode ? h('button', { onclick: async () => { W = (await api('/torente/lista', { json: { del: o.id } })).items; drawList(); } }, 'scoate')
        : h('button', { class: w ? 'on' : '', onclick: async e => {
          try {
            if (w) W = (await api('/torente/lista', { json: { del: w.id } })).items;
            else { W = (await api('/torente/lista', { json: { add: { title: o.title, titleRo: o.titleRo, year: o.year, type: o.type, poster: o.poster, summary: o.summary, why: o.why } } })).items; toast('pus pe lista „vreau să văd”'); }
            drawList(); e.target.replaceWith(recEl(o).querySelector('.bt button:last-child'));
          } catch (er) { toast(er.message); } } }, w ? '✓ pe listă' : '+ pe listă');
      return h('div', { class: 'tv-rec' }, po,
        h('div', { class: 'tx' },
          h('div', { class: 't1' }, o.titleRo && o.titleRo !== o.title ? o.titleRo : o.title, h('small', {}, [o.year, o.type === 'series' ? 'serial' : 'film'].filter(Boolean).join(' · '))),
          o.titleRo && o.titleRo !== o.title ? h('div', { class: 'sm', style: { WebkitLineClamp: 1 } }, o.title) : '',
          o.have ? h('div', { class: 'have' }, '✓ e deja în biblioteca ta') : '',
          o.why ? h('div', { class: 'why' }, o.why) : '',
          o.summary ? h('div', { class: 'sm' }, o.summary) : '',
          h('div', { class: 'bt' }, h('button', { class: 'fl', onclick: () => openFL(o) }, 'caută pe FileList'), listBtn)));
    };
    const drawRec = r => res.replaceChildren(
      r.cerere ? h('div', { class: 'tv-sec' }, '„' + r.cerere + '”') : '',
      r.text ? h('div', { class: 'tv-say' }, r.text) : '',
      ...(r.options.length ? r.options.map(o => recEl(o)) : [h('div', { class: 'tv-say' }, 'Nu am găsit titluri sigure pentru asta — încearcă altfel.')]));
    async function ask(q) {
      q = (q ?? inp.value).trim(); if (!q) { inp.focus(); return; }
      inp.value = q; inp.blur();
      res.replaceChildren(h('div', { class: 'tv-load' }, h('i'), 'mă gândesc ce ți s-ar potrivi și verific titlurile…'));
      res.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try { drawRec(await api('/torente/recomanda', { json: { cerere: q } })); }
      catch (e) { res.replaceChildren(h('div', { class: 'tv-say' }, e.message)); }
    }
    async function addByName() {
      const q = addIn.value.trim(); if (!q) return;
      try { W = (await api('/torente/lista', { json: { add: { q } } })).items; addIn.value = ''; drawList(); toast('adăugat'); } catch (e) { toast(e.message); }
    }
    function drawList() {
      cnt.textContent = W.length || '';
      listBox.replaceChildren(...(W.length ? W.map(o => { const el = recEl(o, true); if (o.have) el.querySelector('.tx').insertBefore(h('div', { class: 'have' }, '✓ descărcat — îl găsești în bibliotecă'), el.querySelector('.why, .sm')); return el; })
        : [h('div', { class: 'tv-say', style: { opacity: .6 } }, 'Lista e goală. Pune aici ce vrei să vezi mai târziu — din recomandări (+ pe listă) sau după nume. Când vrei să te uiți: „caută pe FileList”.')]));
    }
    root.append(
      h('div', { class: 'tv-sec' }, 'la ce să mă uit?'),
      h('div', { class: 'tv-ask' }, inp, h('button', { class: 'go2', onclick: () => ask() }, 'propune')),
      h('div', { class: 'tv-chips' }, ...EX.map(x => h('button', { onclick: () => ask(x) }, x))),
      res,
      h('div', { class: 'tv-sec', style: { marginTop: '18px' } }, 'vreau să văd', cnt),
      h('div', { class: 'tv-ask' }, addIn, h('button', { class: 'go2', onclick: addByName }, 'adaugă')),
      listBox);
    root.load = async () => { try { const r = await api('/torente/lista'); W = r.items; drawList(); if (r.last && !res.childElementCount) drawRec(r.last); } catch { /* nimic */ } };
    root.load();
    return root;
  }

  // link „/#torente=<hash>” (din notificări): deschide direct filmul/serialul
  const deepTv = u => { const m = String(u || '').match(/#torente=([a-f0-9]{40})/i); if (!m) return false; const go = () => window.ME ? openApp('torente', { open: m[1].toLowerCase() }) : setTimeout(go, 600); go(); return true; };
  if (deepTv(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  addEventListener('hashchange', () => { if (deepTv(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.t === 'open') deepTv(e.data.url); });

  register({
    id: 'torente', name: 'Torente', icon: 'torrent', color: '#b3101b',
    build(el, st) {
      el.classList.add('tv-root');
      st.lib = h('div', {}); st.dls = h('div', {}); st.hist = h('div', {});
      const ta = h('textarea', { class: 'field', placeholder: 'magnet:?xt=urn:btih:…', autocapitalize: 'none', spellcheck: 'false' });
      const flIn = h('input', { class: 'field', type: 'search', placeholder: 'ex. Home Alone, Severance S01…', enterkeyhint: 'search', autocomplete: 'off', onkeydown: e => { if (e.key === 'Enter') flGo(); } });
      const flGo = () => { const v = flIn.value.trim(); if (!v) return flIn.focus(); const m = /^(.*?)\s+s(\d{1,2})$/i.exec(v); flView(m ? { q: m[1], tip: 'series', sezon: +m[2], title: m[1] } : { q: v, title: v }); };
      const add = h('div', { class: 'tv-add' },
        h('div', { class: 'tv-sec', style: { marginTop: '0' } }, 'caută pe FileList'),
        h('div', { class: 'tv-ask' }, flIn, h('button', { class: 'go2', onclick: flGo }, 'caută')),
        h('div', { class: 'row', style: { marginBottom: '18px' } }, h('button', { class: 'btn', onclick: async () => { await flCont(); flSetup(); } }, 'contul FileList')),
        h('div', { class: 'tv-sec' }, 'link sau fișier'),
        h('div', { class: 'sub', style: { fontSize: '14px', marginBottom: '8px' } }, 'Lipește un link magnet sau adresa unui fișier .torrent, ori alege un .torrent de pe telefon.'),
        ta,
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); } catch { toast('ține apăsat în câmp și alege „lipește”'); ta.focus(); } } }, 'lipește'),
          h('button', { class: 'btn', style: { background: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff' }, onclick: async () => { if (await addLink(ta.value)) { ta.value = ''; st.go(2); st.load(); } } }, 'descarcă')),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => pickTorrent(() => { st.go(2); st.load(); }) }, 'alege fișier .torrent')),
        h('div', { class: 'tv-note' },
          'Serverul descarcă singur, chiar dacă închizi telefonul, în ordine — poți porni filmul după câteva procente. Posterul și descrierea apar singure. „Șterge de pe disc” eliberează spațiul, dar titlul rămâne în istoric și îl redescarci cu o apăsare.',
          h('br'), h('br'),
          'Folosește torente pentru ce ai voie să descarci (filme din domeniul public, filme libere, Linux, Internet Archive). Serverul e la o firmă de găzduire care poate suspenda contul pentru materiale piratate.'));
      st.ce = ceVad(); st0 = st;
      st.pv = pivot('TORENTE', [{ title: 'bibliotecă', el: st.lib }, { title: 'ce văd?', el: st.ce }, { title: 'descărcări', el: st.dls }, { title: 'istoric', el: st.hist }, { title: 'adaugă', el: add }]);
      st.go = i => st.pv.querySelector('.pv-pages').go(i);
      el.append(st.pv, appbar([
        { icon: 'plus', label: 'adaugă', run: () => st.go(4) },
        { icon: 'upload', label: '.torrent', run: () => pickTorrent(() => { st.go(2); st.load(); }) },
        { icon: 'folder', label: 'dosarul', run: () => openApp('fisiere', '/Torente') },
        { icon: 'refresh', label: 'reîmprospătează', run: () => st.load() },
      ]));

      const card = g => {
        const it = g.it, po = poster(h('div', { class: 'po' }), it);
        po.append(h('span', { class: 'badge2' + (g.type === 'series' ? ' tv' : '') }, g.type === 'series' ? 'serial' : 'film'));
        if (g.live) po.append(h('div', { class: 'dl' }, 'se descarcă ' + pct(g.progress), h('i', {}, h('b', { style: { width: g.progress * 100 + '%' } }))));
        else if (g.last?.dur) po.append(h('div', { class: 'wpg' }, h('b', { style: { width: Math.min(100, g.last.t / g.last.dur * 100) + '%' } })));
        const eps = g.type === 'series' ? g.items.reduce((a, i) => a + (i.videos || 0), 0) : 0;
        return h('button', { class: 'tv-card', onclick: () => details(g.key) }, po, h('div', { class: 'n' }, title(it)), h('div', { class: 'y' }, [g.meta?.year, eps ? eps + ' episoade' : ''].filter(Boolean).join(' · ')));
      };
      const freeBar = () => {
        const d = LIB.disk || {}; if (!d.total) return '';
        return h('div', { class: 'tv-free' + (d.free < 15e9 ? ' low' : '') }, h('span', {}, 'liber ' + size(d.free)), h('div', { class: 'bar' }, h('i', { style: { width: ((1 - d.free / d.total) * 100).toFixed(1) + '%' } })), LIB.dl ? h('span', {}, '↓ ' + size(LIB.dl) + '/s') : '');
      };
      st.render = () => {
        if (LIB.err && !LIB.items.length) {
          const es = emptyState({ icon: 'torrent', title: 'motorul nu răspunde', text: LIB.err, action: { label: 'încearcă din nou', run: () => st.load() }, color: '#b3101b' });
          st.lib.replaceChildren(es); return;
        }
        const G = groups();
        // --- bibliotecă
        const onDisk = G.filter(g => g.present);
        const cont = G.filter(g => g.present && g.last && !(g.type === 'movie' && g.last.done)).sort((a, b) => b.last.at - a.last.at).slice(0, 10);
        const lib = [freeBar()];
        if (cont.length) {
          lib.push(h('div', { class: 'tv-sec' }, 'continuă să vezi'));
          lib.push(h('div', { class: 'tv-row' }, ...cont.map(g => {
            const im = h('div', { class: 'img' }); const pu = g.meta?.poster; if (pu) im.style.backgroundImage = `url("${pu.replace(/"/g, '%22')}")`; else im.style.background = `linear-gradient(160deg,hsl(${hue(title(g.it))} 50% 30%),#111)`;
            const p = parseNameLite(g.last.name);
            return h('button', { class: 'tv-cont', onclick: () => details(g.key) }, im, h('span', { class: 'pl', html: ic('play', '') }),
              h('div', { class: 'tt' }, h('b', {}, title(g.it)), h('span', {}, (g.type === 'series' && p ? p + ' · ' : '') + 'mai sunt ' + clock(Math.max(0, (g.last.dur || 0) - g.last.t)))),
              h('div', { class: 'pg', style: { position: 'absolute', left: 0, right: 0, bottom: 0 } }, h('i', { style: { width: (g.last.dur ? g.last.t / g.last.dur * 100 : 0) + '%' } })));
          })));
        }
        const ser = onDisk.filter(g => g.type === 'series'), mov = onDisk.filter(g => g.type !== 'series');
        if (ser.length) lib.push(h('div', { class: 'tv-sec' }, 'seriale', h('b', {}, ser.length)), h('div', { class: 'tv-grid' }, ...ser.map(card)));
        if (mov.length) lib.push(h('div', { class: 'tv-sec' }, 'filme', h('b', {}, mov.length)), h('div', { class: 'tv-grid' }, ...mov.map(card)));
        if (!onDisk.length) lib.push(emptyState({ icon: 'magnet', title: G.length ? 'nimic pe disc acum' : 'biblioteca e goală', text: G.length ? 'Tot ce ai descărcat e în „istoric” — de acolo îl poți redescărca.' : 'Lipește un link magnet și serverul îl descarcă. Filmele și serialele apar aici cu poster și descriere.', action: { label: G.length ? 'vezi istoricul' : 'adaugă un torent', run: () => st.go(G.length ? 3 : 4) }, color: '#b3101b' }));
        st.lib.replaceChildren(...lib);
        // --- descărcări
        const act = LIB.items.filter(i => i.live);
        const live_ = LIB.items.filter(i => i.live && !i.done), running_ = live_.filter(i => !/^(stopped|paused)DL$/.test(i.state));
        const sum = live_.length ? h('div', { class: 'tr-sum' }, h('b', {}, running_.length ? size(LIB.dl || 0) + '/s' : 'pauză'),
          h('span', {}, `${live_.length} ${live_.length === 1 ? 'descărcare' : 'descărcări'}${running_.length && running_.length !== live_.length ? ' · ' + running_.length + ' active' : ''}`),
          h('button', { 'aria-label': running_.length ? 'pauză la toate' : 'reia toate', html: ic(running_.length ? 'pause' : 'play', ''), onclick: async () => { await op(running_.length ? 'stop' : 'start', (running_.length ? running_ : live_).map(i => i.hash)); st.render(); } })) : null;
        st.dls.replaceChildren(freeBar(), ...(sum ? [sum] : []), ...(act.length ? act.map(i => {
          const done = i.done, stop = /^(stopped|paused)DL$/.test(i.state);
          const meta = done ? [h('b', {}, size(i.size)), 'descărcat'] : [h('b', {}, pct(i.progress)), i.dl ? size(i.dl) + '/s' : '', eta(i.eta) ? eta(i.eta) + ' rămase' : '', i.state === 'metaDL' ? '' : i.seeds + ' surse'].filter(Boolean);
          const th = poster(h('div', { class: 'th' }), i); th.textContent = '';
          const row = h('div', { class: 'tv-dl' + (done ? ' done' : stop ? ' stop' : ''), role: 'button', onclick: () => details(i.key) }, th,
            h('div', { class: 'tx' }, h('div', { class: 't1' }, title(i)), h('div', { class: 't2' }, h('span', { class: 'tv-chip ' + (done ? 'on' : 'dl') }, i.stateRo), ...meta.map(m => typeof m === 'string' ? h('span', {}, m) : m)), h('div', { class: 'pb' }, h('i', { style: { width: Math.max(0.5, i.progress * 100) + '%' } }))),
            !done ? h('button', { class: 'go', style: { background: stop ? 'var(--accent)' : 'rgba(255,255,255,.12)' }, 'aria-label': stop ? 'continuă' : 'pauză', html: ic(stop ? 'play' : 'pause', ''), onclick: async e => { e.stopPropagation(); await op(stop ? 'start' : 'stop', i.hash); st.render(); } }) : '');
          return row;
        }) : [emptyState({ icon: 'download', title: 'nimic nu se descarcă', text: 'Ce adaugi apare aici cu viteza și timpul rămas.', action: { label: 'adaugă un torent', run: () => st.go(4) }, color: '#b3101b' })]));
        // --- istoric
        const H = [...LIB.items].sort((a, b) => b.added - a.added);
        st.hist.replaceChildren(...(H.length ? [h('div', { class: 'sub', style: { fontSize: '13px', marginBottom: '10px' } }, 'Tot ce ai adăugat vreodată. Ce ai șters de pe disc se poate redescărca.'), ...H.map(i => {
          const th = poster(h('div', { class: 'th' }), i); th.textContent = '';
          const chip = i.live && !i.done ? h('span', { class: 'tv-chip dl' }, pct(i.progress)) : i.present ? h('span', { class: 'tv-chip on' }, 'pe disc') : h('span', { class: 'tv-chip off' }, 'șters');
          return h('div', { class: 'tv-dl', role: 'button', onclick: () => details(i.key) }, th,
            h('div', { class: 'tx' }, h('div', { class: 't1' }, title(i) + (i.season && i.type === 'series' ? ' · ' + se(i.season, i.episode) : '')), h('div', { class: 't2' }, chip, h('span', {}, new Date(i.added).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' })), h('span', {}, size(i.size || 0)))),
            !i.present && i.canRedo ? h('button', { class: 'go', 'aria-label': 'redescarcă', html: ic('download', ''), onclick: async e => { e.stopPropagation(); await op('redo', i.hash, 'îl redescarc'); st.render(); } }) :
              i.present && !i.live ? h('button', { class: 'go', style: { background: 'rgba(255,255,255,.12)' }, 'aria-label': 'șterge de pe disc', html: ic('trash', ''), onclick: async e => { e.stopPropagation(); if (await delFiles(i.hash, title(i), i.size)) st.render(); } }) : '');
        })] : [emptyState({ icon: 'history', title: 'istoricul e gol', text: 'Fiecare torent adăugat rămâne aici, chiar după ce îl ștergi de pe disc.', color: '#b3101b' })]));
      };
      st.load = async () => { await refresh(); st.render(); };
      st.load();
    },
    show(el, st, arg) { if (arg?.join) { watchTogether(arg.join, arg.from); } st.load(); st.ce?.load(); if (arg?.page === 'ce') setTimeout(() => st.go(1), 50); if (arg?.open) (async () => { for (let i = 0; i < 25 && !LIB.items.some(x => x.hash === arg.open); i++) await new Promise(r => setTimeout(r, 300)); const it = LIB.items.find(x => x.hash === arg.open); if (it) details(it.key); })(); clearInterval(st.timer); st.timer = setInterval(() => { if (LIB.items.some(i => i.live && !i.done) || !LIB.items.length) st.load(); }, 3000); },
    hide(el, st) { clearInterval(st.timer); },
    async live(L) {
      try {
        await refresh();
        const open = LIB.items.filter(t => t.live && !t.done);
        const isStop = t => /^(stopped|paused)DL$/.test(t.state);
        const act = open.filter(t => !isStop(t)), paused = open.filter(isStop);
        L.tile.querySelector('.badge').textContent = act.length || '';
        if (L.size === 's') { L.hasBack = false; return; }
        const G = groups().filter(g => g.present), withPo = G.find(g => g.meta?.poster);
        const wb = (ico, lbl, fn) => h('button', { class: 'tr-wb', 'aria-label': lbl, html: ic(ico, ''), onclick: async e => { e.stopPropagation(); vibrate?.(15); await fn(); L._k = null; APPS.torente.live(L); } });
        const toggleAll = () => op(act.length ? 'stop' : 'start', (act.length ? act : paused).map(t => t.hash));
        if (open.length) {
          const t = act[0] || paused[0], running = act.length > 0;
          const row = x => h('div', { style: { display: 'grid', gap: '3px', width: '100%' } },
            h('div', { class: 'small', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, title(x)),
            h('div', { class: 'bar', style: { margin: 0 } }, h('i', { style: { width: Math.round(x.progress * 100) + '%' } })),
            h('div', { class: 'small', style: { opacity: .8 } }, isStop(x) ? 'în pauză · ' + pct(x.progress) : pct(x.progress) + (x.dl ? ' · ' + size(x.dl) + '/s' : '') + (eta(x.eta) ? ' · ' + eta(x.eta) : '')));
          const rows = L.size === 'w' ? open.slice(0, 2) : [t];
          L.front.replaceChildren(h('div', { class: 'tr-w' },
            h('div', { class: 'tr-wh' }, h('span', { class: 'small' }, running ? '↓ ' + (LIB.dl ? size(LIB.dl) + '/s' : 'se descarcă') : 'în pauză'), wb(running ? 'pause' : 'play', running ? 'pauză' : 'reia', toggleAll)),
            ...rows.map(row)));
        } else if (G.length) {
          L.front.replaceChildren(h('div', { class: 'small' }, 'biblioteca ta'), h('div', { class: 'big', style: { marginTop: '6px' } }, G.length), h('div', { class: 'small' }, G.length === 1 ? 'titlu pe disc' : 'titluri pe disc'));
        } else L.front.replaceChildren(h('div', { class: 'mid' }, 'torente'), h('div', { class: 'small' }, 'nicio descărcare'));
        if (withPo) { L.back.replaceChildren(h('div', { style: { position: 'absolute', inset: '0', background: `#000 url("${withPo.meta.poster}") center 25%/cover` } }), h('div', { class: 'small', style: { position: 'absolute', left: '10px', bottom: '28px', textShadow: '0 1px 4px #000' } }, title(withPo.it))); L.hasBack = true; }
        else L.hasBack = false;
      } catch { /* placa rămâne simplă */ }
    },
  });
  // intrare pentru invitații la vizionare (merge și în profilul de prieten, unde „Torente” nu există)
  register({
    id: 'vizionare', name: 'Vizionare împreună', icon: 'users', color: '#6a00ff',
    build(el) {
      const hd = appHead('FILME', 'vizionare împreună');
      el.append(hd.el, h('div', { class: 'app-body' }, emptyState({ icon: 'users', title: 'filme cu prietenii', text: 'Deschide un film (din Fișiere sau Torente), apasă butonul cu oamenii din bara de sus și alege cu cine îl vezi. Filmul rulează sincronizat la toți, cu reacții și chat.', color: '#6a00ff' })));
    },
    show(el, st, arg) { if (arg?.join) watchTogether(arg.join, arg.from); },
  });
  const parseNameLite = n => { const m = /\bS(\d{1,2})\s?E(\d{1,3})\b/i.exec(n || '') || /\b(\d{1,2})x(\d{2,3})\b/.exec(n || ''); return m ? se(+m[1], +m[2]) : ''; };

  // un .torrent deschis din Fișiere se adaugă direct
  const _of = openFile;
  openFile = function (path, it) {
    if (/\.torrent$/i.test((it && it.name) || path)) {
      confirmBox('descarc torentul?', `„${(it && it.name) || path.split('/').pop()}” — serverul îl descarcă în dosarul Torente.`, 'descarcă').then(async ok => { if (ok) { try { const r = await api('/torente/add', { json: { path } }); toast(r.again ? 'îl redescarc' : 'adăugat'); openApp('torente'); } catch (e) { toast(e.message); } } });
      return;
    }
    // filmele din Fișiere (și de oriunde) se deschid în acest player: are sunet și la mkv/avi/AC3/E-AC3/DTS, subtitrări, reluare
    const nm = (it && it.name) || path.split('/').pop();
    if (/\.(mkv|avi|mp4|m4v|mov|webm|ts|m2ts|mts|wmv|flv|mpe?g|3gp|ogv|vob)$/i.test(nm)) { play([{ path, name: nm, label: nm.replace(/\.[^.]+$/, '') }], 0); return; }
    return _of.apply(this, arguments);
  };
  window.mzVideo = (path, name) => play([{ path, name: name || path.split('/').pop(), label: (name || path.split('/').pop()).replace(/\.[^.]+$/, '') }], 0);
})();
