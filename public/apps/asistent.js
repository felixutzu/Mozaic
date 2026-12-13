'use strict';
// Asistent — agent cu unelte (Gemini, NVIDIA, Claude sau modelul local); cheile stau doar pe server.
(() => {
P.spark = P.spark || '<path d="M12 3l1.8 5.7L19.5 10.5l-5.7 1.8L12 18l-1.8-5.7L4.5 10.5l5.7-1.8z"/><path d="M19 3v4M17 5h4M5 17v4M3 19h4"/>';
P.clipa = '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 5 5l-8.5 8.5a1.7 1.7 0 0 1-2.5-2.5L14 8"/>';
P.mic = P.mic || '<rect x="9" y="3" width="6" height="12"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
P.send = P.send || '<path d="M3 12L21 4l-6 17-3-7z"/>';
P.plus = P.plus || '<path d="M12 5v14M5 12h14"/>';
P.copy = P.copy || '<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>';
P.redo = P.redo || '<path d="M20 5v5h-5"/><path d="M20 10a8 8 0 1 0 1 5"/>';
P.speak = P.speak || '<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>';
P.back = P.back || '<path d="M15 5l-7 7 7 7"/>';
P.stopsq = '<rect x="6" y="6" width="12" height="12" fill="currentColor" stroke="none"/>';
P.trash = P.trash || '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>';
P.key = P.key || '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>';

const DIR = '/Documents/Mozaic/asistent';
const css = `
.as-root{flex:1;display:flex;flex-direction:column;min-height:0;position:relative}
.as-view{flex:1;display:none;flex-direction:column;min-height:0}
.as-view.on{display:flex}
.as-wrap{width:100%;max-width:820px;margin:0 auto}
.as-scroll{flex:1;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:6px 18px 18px}
.as-hero{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;padding:22px 8px 8px}
.as-orb{width:84px;height:84px;position:relative;display:grid;place-items:center;margin-bottom:14px}
.as-orb:before,.as-orb:after{content:"";position:absolute;inset:0;border:2px solid var(--accent);animation:asSpin 7s linear infinite}
.as-orb:after{inset:10px;border-color:transparent var(--accent);animation-duration:4.5s;animation-direction:reverse}
.as-orb svg{width:34px;height:34px;stroke:var(--accent);animation:asPulse 2.4s ease-in-out infinite}
@keyframes asSpin{to{transform:rotate(360deg)}}
@keyframes asPulse{50%{transform:scale(1.18);opacity:.7}}
.as-hero h2{font-weight:200;font-size:30px;margin:0 0 6px;letter-spacing:-.5px}
.as-hero p{color:var(--sub);margin:0 0 6px;font-size:15px;line-height:1.45;max-width:520px}
.as-steps{counter-reset:s;list-style:none;padding:0;margin:14px 0;text-align:left;width:100%;max-width:520px}
.as-steps li{counter-increment:s;display:flex;gap:14px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);font-size:15px;line-height:1.4;animation:asUp .5s both}
.as-steps li:before{content:counter(s);flex:none;width:30px;height:30px;display:grid;place-items:center;background:var(--accent);color:#fff;font-weight:300;font-size:16px}
.as-steps li:nth-child(2){animation-delay:.08s}.as-steps li:nth-child(3){animation-delay:.16s}.as-steps li:nth-child(4){animation-delay:.24s}.as-steps li:nth-child(5){animation-delay:.32s}
@keyframes asUp{from{opacity:0;transform:translateY(16px)}}
.as-note{font-size:13px;color:var(--sub);line-height:1.45;max-width:520px;margin:8px 0}
.as-key{display:flex;gap:8px;width:100%;max-width:520px;margin-top:8px}
.as-key .field{flex:1;min-width:0;font-size:16px;height:48px}
.as-key .btn{height:48px;min-width:96px}
.as-err{color:#ff6a5c;font-size:14px;min-height:20px;margin-top:6px}
.as-chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:14px 0 6px}
.as-chip{min-height:64px;padding:10px 12px;text-align:left;background:var(--panel);color:var(--fg);border:0;display:flex;flex-direction:column;gap:6px;font-size:15px;font-weight:300;transition:transform .15s}
.as-chip:active{transform:scale(.96)}
.as-chip svg{width:22px;height:22px;stroke:var(--accent)}
.as-new{display:flex;align-items:center;gap:14px;width:100%;min-height:64px;background:var(--accent);color:#fff;border:0;padding:0 18px;font-size:20px;font-weight:300;margin:6px 0 10px}
.as-new svg{width:26px;height:26px}
.as-row{display:flex;align-items:center;gap:6px;min-height:64px;border-bottom:1px solid var(--line)}
.as-row>button.t{flex:1;min-width:0;text-align:left;background:none;border:0;color:var(--fg);padding:10px 4px;min-height:64px}
.as-row .t1{font-size:17px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.as-row .t2{font-size:13px;color:var(--sub);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.as-row .x{flex:none;width:44px;height:44px;background:none;border:0;color:var(--sub)}
.as-row .x svg{width:20px;height:20px}
.as-usage{font-size:13px;color:var(--sub);padding:12px 2px 4px}
.as-usage b{color:var(--accent);font-weight:400}
.as-bar{margin-top:30px;display:flex;align-items:center;gap:6px;padding:4px 8px 4px 4px;flex:none;border-bottom:1px solid var(--line)}
.as-bar .ib{flex:none;width:44px;height:44px;background:none;border:0;color:var(--fg);display:grid;place-items:center}
.as-bar .ib svg{width:22px;height:22px}
.as-bar .tt{flex:1;min-width:0;font-size:19px;font-weight:200;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.as-model{flex:none;height:36px;padding:0 12px;background:var(--panel);border:0;color:var(--accent);font-size:13px;text-transform:lowercase}
.as-msgs{display:flex;flex-direction:column;gap:14px;padding-top:12px}
.as-m{display:flex;flex-direction:column;max-width:92%;animation:asUp .35s both}
.as-m.u{align-self:flex-end;align-items:flex-end}
.as-m.a{align-self:flex-start;max-width:100%;width:100%}
.as-bub{padding:10px 14px;line-height:1.5;font-size:16px;overflow-wrap:anywhere;word-break:break-word}
.as-m.u .as-bub{background:var(--accent);color:#fff;white-space:pre-wrap;font-weight:300}
.as-m.a .as-bub{padding:2px 0 2px 14px;border-left:3px solid var(--accent);font-weight:300}
.as-m.a.err .as-bub{border-color:#e51400;color:#ff8a7c}
.as-bub p{margin:0 0 .7em}.as-bub p:last-child{margin-bottom:0}
.as-bub h1,.as-bub h2,.as-bub h3,.as-bub h4{font-weight:300;margin:.9em 0 .4em;line-height:1.2;color:var(--accent)}
.as-bub h1{font-size:24px}.as-bub h2{font-size:21px}.as-bub h3,.as-bub h4{font-size:18px}
.as-bub ul,.as-bub ol{margin:0 0 .7em;padding-left:1.4em}.as-bub li{margin:.2em 0}
.as-bub blockquote{margin:0 0 .7em;padding-left:12px;border-left:2px solid var(--line);color:var(--sub)}
.as-bub code{font-family:ui-monospace,Consolas,monospace;font-size:.88em;background:rgba(127,127,127,.2);padding:1px 5px}
.as-bub a{color:var(--accent)}
.as-code{margin:.2em 0 .8em;background:rgba(127,127,127,.14);border:1px solid var(--line)}
.as-code .hd{display:flex;align-items:center;justify-content:space-between;padding:0 4px 0 10px;font-size:12px;color:var(--sub);min-height:36px}
.as-code .hd button{min-width:44px;height:36px;background:none;border:0;color:var(--accent);font-size:13px}
.as-code pre{margin:0;padding:8px 12px 12px;overflow-x:auto;font-family:ui-monospace,Consolas,monospace;font-size:13.5px;line-height:1.45;white-space:pre}
.as-cur:after{content:"";display:inline-block;width:8px;height:1em;background:var(--accent);margin-left:2px;vertical-align:-2px;animation:asBlink 1s steps(1) infinite}
@keyframes asBlink{50%{opacity:0}}
.as-acts{display:flex;gap:2px;margin:4px 0 0 8px;flex-wrap:wrap}
.as-acts button{height:44px;min-width:44px;padding:0 10px;background:none;border:0;color:var(--sub);display:flex;align-items:center;gap:6px;font-size:13px}
.as-acts button svg{width:18px;height:18px}
.as-acts button:active{color:var(--accent)}
.as-meta{font-size:12px;color:var(--sub);margin:2px 0 0 14px}
.as-att{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;justify-content:flex-end}
.as-att span{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.18);padding:4px 10px;font-size:13px;max-width:100%}
.as-att img{height:44px;width:44px;object-fit:cover}
.as-compose{flex:none;border-top:1px solid var(--line);background:var(--panel);padding:8px 10px 10px}
.as-pend{display:flex;gap:6px;flex-wrap:wrap;padding:0 0 6px}
.as-pend span{display:inline-flex;align-items:center;gap:4px;background:var(--bg);padding:2px 2px 2px 10px;font-size:13px;max-width:100%;min-height:36px}
.as-pend span b{font-weight:300;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px}
.as-pend span button{width:36px;height:36px;background:none;border:0;color:var(--sub);font-size:18px}
.as-in{display:flex;align-items:flex-end;gap:4px}
.as-in textarea{flex:1;min-width:0;resize:none;max-height:140px;min-height:48px;font-size:16px;line-height:1.35;padding:12px 12px;box-sizing:border-box}
.as-in .ib{flex:none;width:48px;height:48px;background:none;border:0;color:var(--fg);display:grid;place-items:center}
.as-in .ib svg{width:22px;height:22px}
.as-in .ib.go{background:var(--accent);color:#fff}
.as-in .ib.rec{color:#fff;background:#e51400;animation:asPulse 1s infinite}
.as-hint{font-size:11px;color:var(--sub);text-align:center;padding-top:6px}
.as-pick{max-height:56vh;overflow-y:auto;margin:0 -6px}
.as-pick button.r{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;background:none;border:0;color:var(--fg);text-align:left;padding:4px 6px;font-size:15px}
.as-pick button.r svg{width:20px;height:20px;flex:none;stroke:var(--accent)}
.as-pick .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.as-pick .s{color:var(--sub);font-size:12px}
.as-set{padding:6px 2px}
.as-mod{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;background:var(--panel);border:0;color:var(--fg);text-align:left;padding:8px 14px;margin:0 0 6px;font-size:16px}
.as-mod.on{outline:2px solid var(--accent)}
.as-grp{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--sub);margin:12px 0 6px}
.as-krow{display:flex;align-items:center;gap:8px;min-height:48px;border-bottom:1px solid var(--line)}
.as-krow>span{flex:1;min-width:0;font-size:14px;overflow-wrap:anywhere}
.as-krow .btn{min-width:44px;height:40px;padding:0 12px}
.as-steps2{display:flex;flex-direction:column;gap:4px;margin:0 0 8px 14px}
.as-step{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--sub);animation:asUp .3s both}
.as-step i{flex:none;width:16px;height:16px;display:grid;place-items:center;font-style:normal;font-size:12px}
.as-step.run i{border:2px solid var(--accent);border-right-color:transparent;border-radius:50%;width:12px;height:12px;animation:asSpin .8s linear infinite}
.as-step.ok i{color:var(--accent)}
.as-step.bad i{color:#ff6a5c}
.as-conf{margin:4px 0 8px 14px;padding:12px;border:1px solid var(--accent);background:var(--panel)}
.as-conf p{margin:0 0 10px;font-size:15px}
.as-conf .row{display:flex;gap:8px}
.as-plan{margin:2px 0 8px 14px;padding:10px 12px;border-left:3px solid var(--accent);background:var(--panel);font-size:14.5px}
.as-plan .ph{font-size:12px;text-transform:lowercase;color:var(--sub);margin-bottom:4px}
.as-plan .pi{display:flex;gap:8px;padding:3px 0;align-items:flex-start}
.as-plan .pi i{flex:none;width:16px;height:16px;border:1.5px solid var(--sub);margin-top:2px;display:grid;place-items:center;font-style:normal;font-size:11px}
.as-plan .pi.ok{color:var(--sub);text-decoration:line-through}.as-plan .pi.ok i{background:var(--accent);border-color:var(--accent);color:#fff}
.as-plan .pi.cur{font-weight:500}.as-plan .pi.cur i{border-color:var(--accent)}
.as-shots{display:flex;gap:8px;margin:2px 0 8px 14px;overflow-x:auto}
.as-shots img{height:150px;border:1px solid var(--line);cursor:zoom-in;flex:none;background:#111}
.as-more{background:none;border:0;color:var(--sub);font-size:12.5px;padding:2px 0 4px 14px;text-align:left}
.as-zoom{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.92);display:grid;place-items:center}
.as-zoom img{max-width:100%;max-height:100%;object-fit:contain}
.as-rt{padding:9px 0;border-bottom:1px solid var(--line);display:flex;gap:8px;align-items:center}
.as-rt .n{flex:1;min-width:0;cursor:pointer}.as-rt .n b{font-weight:400;display:block}
.as-rt .n small{display:block;color:var(--sub);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.as-rt .n small.bad{color:#e51400}
.as-rt .pl{flex:none;width:36px;height:36px;border:1px solid var(--line);background:none;color:var(--fg);display:grid;place-items:center}
.as-rt .pl svg{width:16px;height:16px}
.as-rted select,.as-rted input{width:100%;box-sizing:border-box;margin-bottom:8px}
.as-rted textarea{width:100%;min-height:120px;box-sizing:border-box;font-size:15px}
.as-rted label.ck{display:flex;gap:8px;align-items:center;margin:8px 0;font-size:14.5px}
.as-rted label.ck input{width:22px;height:22px;margin:0;flex:none;accent-color:var(--accent)}
.as-rted .as-chip{border:1px solid var(--line);background:var(--panel);padding:8px 10px}
.as-run{color:var(--accent)!important;display:flex;align-items:center;gap:6px}
.as-pulse{width:8px;height:8px;border-radius:50%;background:var(--accent);flex:none;animation:asPulse 1.2s ease-in-out infinite}
@keyframes asPulse{0%,100%{opacity:.25;transform:scale(.8)}50%{opacity:1;transform:scale(1.1)}}
.as-set{min-width:0;max-width:100%}
.as-sk{min-width:0;max-width:100%;display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)}
.as-sk .n{flex:1;min-width:0}.as-sk .n b{font-weight:400;display:block}.as-sk .n small{color:var(--sub);font-size:12.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.as-rt .tg,.as-sk .tg{width:42px;height:24px;border-radius:12px;border:2px solid var(--fg);background:none;position:relative;flex:none;padding:0}
.as-rt .tg::after,.as-sk .tg::after{content:'';position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:var(--fg);transition:left .15s}
.as-rt .tg.on,.as-sk .tg.on{background:var(--accent);border-color:var(--accent)}.as-rt .tg.on::after,.as-sk .tg.on::after{left:21px;background:#fff}
.as-sk .btn{padding:4px 12px;min-height:0;min-width:0;width:auto;flex:none}
.as-slash{display:flex;gap:6px;overflow-x:auto;padding:0 0 6px;scrollbar-width:none}.as-slash:empty{display:none}
.as-slash button{flex:none;border:1px solid var(--line);background:var(--panel);color:var(--fg);padding:6px 10px;font-size:13.5px;white-space:nowrap}
.as-sked textarea{width:100%;min-height:220px;font:13.5px/1.45 ui-monospace,monospace;box-sizing:border-box}
.as-sked input{width:100%;box-sizing:border-box;margin-bottom:8px}
.as-conf .btn{min-width:88px;height:44px}
.as-mod small{display:block;color:var(--sub);font-size:12px;margin-top:2px}
.as-view>.as-scroll:first-child .as-hero{padding-top:44px}
@media(min-width:900px){.as-scroll{padding:10px 28px 24px}.as-bub{font-size:17px}.as-compose{padding:12px 0 14px}.as-compose>*{max-width:820px;margin-left:auto;margin-right:auto}}
.as-q{display:flex;gap:6px;margin:10px 0 2px;align-items:center}
.as-q .field{flex:1;min-width:0;height:44px;font-size:16px}
.as-tpls{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}
.as-tpl{min-height:44px;padding:0 14px;background:var(--panel);color:var(--fg);border:1px solid var(--line);font-size:14px;font-weight:300;transition:transform .15s,background .2s;display:inline-flex;align-items:center;gap:6px}
.as-tpl:active{transform:scale(.95);background:var(--accent);color:#fff}
.as-tpl.add{color:var(--accent);border-style:dashed}
.as-heroc .as-tpls{justify-content:center;max-width:560px}
.as-row.pin .t1:before{content:"★ ";color:var(--accent)}
.as-row .pn{flex:none;width:44px;height:44px;background:none;border:0;color:var(--sub);font-size:20px}
.as-row .pn.on{color:var(--accent)}
.tile .as-wb{flex:none;min-width:40px;height:40px;background:rgba(255,255,255,.2);color:#fff;display:flex;gap:6px;align-items:center;padding:0 12px;font-size:14px;transition:transform .12s}
.tile .as-wb:active{transform:scale(.92)}.tile .as-wb svg{width:20px;height:20px}
.as-hub{position:absolute;inset:0;padding:12px 12px 30px;display:flex;flex-direction:column;gap:6px;text-align:left;color:#fff}
.as-hub .hi{font-size:20px;font-weight:300;line-height:1.15}
.as-hub .pts{display:flex;flex-direction:column;gap:3px;font-size:13px;line-height:1.3;opacity:.92;overflow:hidden;flex:1;min-height:0}
.as-hub .pts div{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;padding-left:10px;position:relative}
.as-hub .pts div::before{content:'';position:absolute;left:0;top:.55em;width:4px;height:4px;background:#fff;opacity:.7}
.as-hub .job{font-size:12px;background:rgba(0,0,0,.22);padding:4px 8px;display:flex;gap:6px;align-items:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.as-hub .job i{width:7px;height:7px;border-radius:50%;background:#7CFC9A;flex:none;animation:asPulse 1.2s ease-in-out infinite}
@keyframes asPulse{50%{opacity:.25}}
.as-hub .prs{display:flex;flex-direction:column;gap:4px}
.as-hub .prs button{background:rgba(255,255,255,.14);border:0;color:#fff;font:inherit;font-size:13px;text-align:left;padding:7px 9px;display:flex;gap:7px;align-items:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.as-hub .prs button svg{width:15px;height:15px;flex:none}
.as-hub .bar{display:flex;gap:6px;height:auto;margin:0;background:none;flex:none}
.tile .as-wb.mic{background:#fff;color:#6a00ff}
.as-tl{position:absolute;inset:0;padding:12px;display:flex;flex-direction:column;justify-content:flex-end;gap:4px}
.as-capbtn{display:flex;align-items:center;gap:12px;width:100%;margin:14px 0 2px;padding:14px;border:1px solid color-mix(in srgb,var(--accent) 45%,transparent);background:color-mix(in srgb,var(--accent) 12%,transparent);color:inherit;text-align:left;font:inherit;border-radius:var(--r,4px)}
.as-capbtn svg{width:26px;height:26px;flex:none;color:var(--accent)}
.as-capbtn b{display:block;font-weight:400;font-size:16px}.as-capbtn small{color:var(--sub);font-size:13px}
.as-caps{position:fixed;inset:0;z-index:8000;background:var(--bg,#000);color:var(--fg,#fff);display:flex;flex-direction:column;animation:aqF .18s}
.as-caps .hd{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line,rgba(127,127,127,.2))}
.as-caps .hd h3{flex:1;margin:0;font-weight:300;font-size:22px}
.as-caps .hd button{background:none;border:0;color:inherit;width:44px;height:44px;display:grid;place-items:center}
.as-caps .hd button svg{width:22px;height:22px}
.as-caps .bd{flex:1;overflow:auto;padding:6px 14px 40px}
.as-caps .in{max-width:760px;margin:0 auto}
.as-cap{margin:16px 0 0;padding-bottom:14px;border-bottom:1px solid var(--line,rgba(127,127,127,.15))}
.as-cap h4{margin:0 0 3px;font-weight:400;font-size:17px;display:flex;align-items:center;gap:8px}
.as-cap h4 span{font-size:20px}
.as-cap p{margin:0 0 8px;color:var(--sub);font-size:13.5px;line-height:1.45}
.as-cap .ex{display:flex;flex-wrap:wrap;gap:6px}
.as-cap .ex button{border:1px solid var(--line,rgba(127,127,127,.3));background:none;color:inherit;font:inherit;font-size:13.5px;padding:7px 11px;border-radius:16px;text-align:left;max-width:100%}
.as-cap .ex button:active{background:color-mix(in srgb,var(--accent) 25%,transparent)}
.as-cap .ex button.v::before{content:'🎧 ';}
.as-capnote{margin-top:18px;font-size:13px;color:var(--sub);line-height:1.5}

.as-home{margin:4px 0 6px;padding:16px 16px 12px;border-radius:var(--r,6px);background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 22%,transparent),color-mix(in srgb,var(--accent) 6%,transparent));border:1px solid color-mix(in srgb,var(--accent) 35%,transparent)}
.as-home h2{margin:0 0 6px;font-weight:300;font-size:22px;line-height:1.25}
.as-home ul{margin:0 0 10px;padding:0 0 0 18px;font-size:14.5px;line-height:1.45}
.as-home ul li{margin:3px 0}
.as-home .lbl{font-size:12.5px;color:var(--sub);text-transform:lowercase;margin:8px 0 6px}
.as-home .pr{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;margin:0 0 6px;border:0;border-radius:var(--r,4px);background:color-mix(in srgb,var(--fg,#fff) 7%,transparent);color:inherit;font:inherit;font-size:15px}
.as-home .pr:active{background:color-mix(in srgb,var(--accent) 35%,transparent)}
.as-home .pr svg{width:18px;height:18px;flex:none;color:var(--accent)}
.as-home .pr.do{background:var(--accent);color:#fff}.as-home .pr.do svg{color:#fff}
.as-home .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.as-home .row button{border:1px solid color-mix(in srgb,var(--fg,#fff) 25%,transparent);background:none;color:inherit;font:inherit;font-size:13px;padding:6px 11px;border-radius:16px}
.as-home .ld{color:var(--sub);font-size:14px;padding:6px 0;display:flex;gap:8px;align-items:center}

`;
document.head.append(h('style', {}, css));

const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const money = v => (v < 0.01 ? '< 0,01' : v.toFixed(2).replace('.', ',')) + ' $';
const nf = n => (n || 0).toLocaleString('ro-RO');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const sj = async (p, json) => api('/asistent' + p, json ? { json } : {});

// ---------- Markdown simplu (DOM sigur) ----------
function inline(text) {
  const frag = document.createDocumentFragment();
  const re = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\s][^*\n]*\*)|(\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))|(https?:\/\/[^\s<)]+)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) frag.append(text.slice(last, m.index));
    const t = m[0];
    if (m[1]) frag.append(h('code', {}, t.slice(1, -1)));
    else if (m[2] || m[3]) frag.append(h('b', { style: { fontWeight: 500 } }, ...[inline(t.slice(2, -2))]));
    else if (m[4]) frag.append(h('i', {}, inline(t.slice(1, -1))));
    else if (m[5]) { const mm = t.match(/^\[([^\]]+)\]\((.+)\)$/); frag.append(h('a', { href: mm[2], target: '_blank', rel: 'noopener' }, mm[1])); }
    else frag.append(h('a', { href: t, target: '_blank', rel: 'noopener' }, t));
    last = m.index + t.length;
  }
  if (last < text.length) frag.append(text.slice(last));
  return frag;
}
function copyText(t) {
  const done = () => toast('copiat');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fb());
  else fb();
  function fb() { const ta = h('textarea', { style: { position: 'fixed', opacity: 0, top: 0 } }); ta.value = t; document.body.append(ta); ta.select(); try { document.execCommand('copy'); done(); } catch { toast('nu pot copia'); } ta.remove(); }
}
function md(src, streaming) {
  const root = document.createDocumentFragment();
  const lines = src.replace(/\r/g, '').split('\n');
  let i = 0, para = [];
  const flush = () => { if (para.length) { const p = h('p', {}); para.forEach((l, k) => { if (k) p.append(h('br')); p.append(inline(l)); }); root.append(p); para = []; } };
  while (i < lines.length) {
    const ln = lines[i];
    let m;
    if ((m = ln.match(/^\s*```\s*([\w+#.-]*)/))) {
      flush(); const code = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
      const closed = i < lines.length; i++;
      const txt = code.join('\n');
      const pre = h('pre', {}, txt);
      root.append(h('div', { class: 'as-code' }, h('div', { class: 'hd' }, h('span', {}, m[1] || 'cod'),
        h('button', { onclick: e => { copyText(txt); e.currentTarget.textContent = 'copiat'; setTimeout(() => { e.currentTarget.textContent = 'copiază'; }, 1500); } }, 'copiază')), pre));
      if (!closed && streaming) pre.classList.add('as-cur');
      continue;
    }
    if ((m = ln.match(/^(#{1,4})\s+(.*)/))) { flush(); root.append(h('h' + m[1].length, {}, inline(m[2]))); i++; continue; }
    if (/^\s*([-*•])\s+/.test(ln) || /^\s*\d+[.)]\s+/.test(ln)) {
      flush(); const ord = /^\s*\d+[.)]/.test(ln); const list = h(ord ? 'ol' : 'ul', {});
      while (i < lines.length && (ord ? /^\s*\d+[.)]\s+/.test(lines[i]) : /^\s*([-*•])\s+/.test(lines[i]))) { list.append(h('li', {}, inline(lines[i].replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')))); i++; }
      root.append(list); continue;
    }
    if (/^>\s?/.test(ln)) { flush(); const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); root.append(h('blockquote', {}, inline(q.join(' ')))); continue; }
    if (/^\s*([-*_])\1\1+\s*$/.test(ln)) { flush(); root.append(h('hr', { style: { border: 0, borderTop: '1px solid var(--line)' } })); i++; continue; }
    if (!ln.trim()) { flush(); i++; continue; }
    para.push(ln); i++;
  }
  flush();
  return root;
}

// ---------- Stare și stocare ----------
const S = { st: null, conv: null, busy: false, ctl: null, pending: [], index: {}, speaking: false, rec: null, jobs: {} };
const loadIndex = async () => {
  let idx = {};
  try { const r = await fetch(fileUrl(DIR + '/index.json')); if (r.ok) idx = await r.json(); } catch {}
  let ls = { items: [] };
  try { ls = await api('/ls?path=' + encodeURIComponent(DIR)); } catch {}
  const names = ls.items.filter(i => !i.dir && /^c-.*\.json$/.test(i.name)).map(i => i.name.slice(0, -5));
  for (const k of Object.keys(idx)) if (!names.includes(k)) delete idx[k];
  for (const id of names) if (!idx[id]) {
    try { const c = await (await fetch(fileUrl(DIR + '/' + id + '.json'))).json(); idx[id] = { title: c.title, updated: c.updated, n: c.messages.length, last: lastText(c) }; } catch {}
  }
  S.index = idx; S.indexLoaded = true; return idx;
};
const lastText = c => { const m = [...c.messages].reverse().find(x => x.text); return (m?.text || '').replace(/\s+/g, ' ').slice(0, 90); };
const putJson = (p, o) => api('/file?path=' + encodeURIComponent(p), { method: 'PUT', body: JSON.stringify(o) });
async function saveConv(c) {
  c.updated = Date.now();
  S.index[c.id] = { title: c.title, updated: c.updated, n: c.messages.length, last: lastText(c), pin: S.index[c.id]?.pin || undefined };
  await putJson(DIR + '/' + c.id + '.json', c).catch(() => toast('nu am putut salva conversația'));
  await putJson(DIR + '/index.json', S.index).catch(() => {});
}
async function openConvById(id) {
  let c = null;
  try { const r = await fetch(fileUrl(DIR + '/' + id + '.json'), { cache: 'no-store' }); if (r.ok) c = await r.json(); } catch {}
  if (!c && S.jobs[id]) c = { id, title: S.jobs[id].title || 'conversație', created: Date.now(), updated: Date.now(), messages: [] };
  if (!c) { toast('nu pot deschide conversația'); return; }
  S.conv = c; showChat();
  // dacă asistentul încă lucrează la ea (pe server), ne reconectăm și vedem tot ce a făcut
  await loadJobs();
  if (S.jobs[id] && S.conv === c && !S.busy) stream({ reattach: true });
}
// lucrările care rulează pe server (continuă și când ieși din aplicație)
async function loadJobs() { try { const r = await sj('/lucrari'); S.jobs = Object.fromEntries((r.jobs || []).map(j => [j.conv, j])); } catch { S.jobs = {}; } return S.jobs; }
function pollJobs() {
  clearTimeout(S.jobT);
  if (!Object.keys(S.jobs).length) return;
  S.jobT = setTimeout(async () => {
    if (S.view !== 'list' || !V.list.isConnected) return;
    const before = Object.keys(S.jobs).join();
    await loadJobs();
    if (Object.keys(S.jobs).join() !== before) await loadIndex();
    renderList(); pollJobs();
  }, 4000);
}
async function delConv(id) {
  if (!await confirmBox('ștergi conversația?', 'Se mută la coșul de gunoi.', 'șterge')) return;
  await api('/delete', { json: { path: DIR + '/' + id + '.json' } }).catch(() => {});
  delete S.index[id]; await putJson(DIR + '/index.json', S.index).catch(() => {});
  renderList();
}

// ---------- Interfață ----------
let V = {}; // vederi
let status = null;

function view(name) { for (const k of ['setup', 'list', 'chat']) V[k].classList.toggle('on', k === name); S.view = name; }

function build(el, st) {
  S.st = st;
  const hd = appHead('ASISTENT', 'asistent');
  V.setup = h('div', { class: 'as-view' }); V.list = h('div', { class: 'as-view' }); V.chat = h('div', { class: 'as-view' });
  el.append(hd.el, h('div', { class: 'as-root' }, V.setup, V.list, V.chat));
  S.head = hd.el;
  buildChat();
  const ab = appbar([
    { icon: 'plus', label: 'nou', run: () => status?.ready && newChat() },
    { icon: 'casti', label: 'vorbește', run: () => { const c = S.view === 'chat' && !S.busy ? S.conv : null; window.MZVoce?.open({ conv: c, onClose: () => { if (c && S.conv === c && S.view === 'chat') showChat(); else if (S.view === 'list') renderList(); } }); } },
    { icon: 'key', label: 'setări', run: () => openSettings() },
  ]);
  S.bar = ab; el.append(ab);
}

async function refresh() {
  try { status = await sj('/status'); } catch (e) { status = null; }
  if (!status) { V.setup.replaceChildren(emptyState({ icon: 'spark', title: 'nu merge serverul', text: 'Nu pot vorbi cu serverul acum.', action: { label: 'încearcă din nou', run: refresh } })); view('setup'); return; }
  if (!status.ready) { renderSetup(); view('setup'); S.head.style.display = 'none'; S.bar.style.display = 'none'; return; }
  if (S.view === 'chat' && S.conv) return;
  S.head.style.display = ''; S.bar.style.display = '';
  await loadJobs();
  await loadIndex(); renderList(); view('list');
  pollJobs();
}

function renderSetup(note) {
  const PRV = [
    { id: 'google', name: 'Google AI Studio', site: 'aistudio.google.com', hint: 'gratuit cu limite · „Get API key”', ph: 'cheia Google' },
    { id: 'nvidia', name: 'NVIDIA', site: 'build.nvidia.com', hint: 'gratuit cu limite · cheia începe cu nvapi-', ph: 'nvapi-…' },
    { id: 'groq', name: 'Groq', site: 'console.groq.com', hint: 'gratuit cu limite · cel mai rapid · gsk_…', ph: 'gsk_…' },
    { id: 'cerebras', name: 'Cerebras', site: 'cloud.cerebras.ai', hint: 'gratuit cu limite · foarte rapid · csk-…', ph: 'csk-…' },
    { id: 'mistral', name: 'Mistral', site: 'console.mistral.ai', hint: 'gratuit (plan Experiment) · bun în română', ph: 'cheia Mistral' },
    { id: 'openrouter', name: 'OpenRouter', site: 'openrouter.ai', hint: 'modele mari gratuite · ~50 de cereri pe zi · sk-or-…', ph: 'sk-or-…' },
    { id: 'anthropic', name: 'Anthropic (Claude)', site: 'console.anthropic.com', hint: 'plătești cât folosești · sk-ant-…', ph: 'sk-ant-…' },
  ];
  let cur = PRV[0];
  const inp = h('input', { class: 'field', placeholder: cur.ph, type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none' });
  const err = h('div', { class: 'as-err' });
  const btn = h('button', { class: 'btn acc' }, 'salvează');
  const tabs = h('div', { class: 'as-chips' });
  const info = h('div', { class: 'as-note' });
  const drawTabs = () => { tabs.replaceChildren(...PRV.map(p => h('button', { class: 'as-chip', style: p === cur ? { outline: '2px solid var(--accent)' } : null, onclick: () => { cur = p; inp.placeholder = p.ph; drawTabs(); } }, h('b', { style: { fontWeight: 400 } }, p.name), h('small', { style: { color: 'var(--sub)' } }, p.hint)))); info.replaceChildren('Fă cheia pe ', h('b', { class: 'acc' }, cur.site), ' și lipește-o mai jos.'); };
  const go = async () => {
    err.textContent = ''; btn.disabled = true; btn.textContent = 'verific…';
    try {
      if (cur.id === 'anthropic') {
        await sj('/key', { key: inp.value });
        const t = await sj('/test', {});
        if (!t.ok) { await sj('/key/delete', {}); throw new Error(t.message); }
      } else await sj('/cheie', { prov: cur.id, key: inp.value });
      toast('gata, cheia merge'); sfx?.('ok'); S.head.style.display = ''; S.bar.style.display = ''; await refresh();
    } catch (e) { err.textContent = e.message; anim.shake(inp); btn.disabled = false; btn.textContent = 'salvează'; }
  };
  btn.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  drawTabs();
  V.setup.replaceChildren(h('div', { class: 'as-scroll' }, h('div', { class: 'as-wrap as-hero' },
    h('div', { class: 'as-orb', html: ic('spark', '') }),
    h('h2', {}, 'asistentul tău'),
    h('p', {}, 'Un asistent care face lucruri în Mozaic: îți citește fișierele și agenda, verifică serverul, ține minte ce-i spui și îți construiește aplicații. Are nevoie de un model AI — alege unul:'),
    tabs, info,
    h('div', { class: 'as-key' }, inp, btn), err,
    h('div', { class: 'as-note' }, 'Cheile se salvează doar pe serverul tău Mozaic și nu se mai afișează. Mesajele ajung la furnizorul ales ca să primești răspuns; conversațiile se păstrează în Documente/Mozaic/asistent. Dacă modelul local rulează (Stup → judecător), merge și fără nicio cheie.'))));
  anim.stagger?.(V.setup.querySelector('.as-wrap'));
}

const SHORTCUTS = [
  { icon: 'creatie', t: 'creează o aplicație', run: () => { newChat(); setInput('Fă-mi o aplicație: '); } },
  { icon: 'cal', t: 'ce am de făcut?', run: () => { newChat(); setInput('Ce am în agendă săptămâna asta și ce sarcini am rămase?'); send(); } },
  { icon: 'file', t: 'rezumă un fișier', run: () => { newChat(); pickFile().then(ok => { if (ok) { setInput('Rezumă fișierul atașat pe scurt, cu punctele principale.'); send(); } }); } },
  { icon: 'globe', t: 'traduce', run: () => { newChat(); setInput('Traduce în engleză următorul text:\n\n'); } },
  { icon: 'image', t: 'explică o poză', run: () => { newChat(); pickFile('image').then(ok => { if (ok) { setInput('Ce se vede în această poză? Explică pe scurt.'); send(); } }); } },
  { icon: 'mail', t: 'scrie un e-mail', run: () => { newChat(); setInput('Scrie un e-mail politicos despre: '); } },
];
P.cal = P.cal || '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>';
P.creatie = P.creatie || '<rect x="3" y="3" width="18" height="18"/><path d="M8 9l-3 3 3 3M16 9l3 3-3 3M13.5 7l-3 10"/>';
const TPLS = [
  { t: 'joc nou', p: 'Fă-mi un joc simplu și distractiv pentru telefon: ' },
  { t: 'tracker', p: 'Fă-mi o aplicație în care să țin evidența pentru ' },
  { t: 'explică simplu', p: 'Explică-mi pe înțelesul unui copil de 10 ani: ' },
  { t: 'corectează textul', p: 'Corectează gramatica și ortografia textului următor, fără să-i schimbi sensul:\n\n' },
  { t: 'rezumă', p: 'Rezumă pe scurt, în 5 puncte, textul următor:\n\n' },
  { t: 'ce gătesc azi?', p: 'Am în casă: . Propune-mi o rețetă simplă, cu pași scurți și timp de preparare.' },
  { t: 'plan de vacanță', p: 'Fă-mi un plan de 3 zile pentru o vacanță la/în  — cu program pe zile, buget aproximativ și sfaturi.' },
  { t: 'pro și contra', p: 'Ajută-mă să decid: care sunt avantajele și dezavantajele pentru ' },
  { t: 'explică eroarea', p: 'Ce înseamnă această eroare și cum o rezolv, pas cu pas?\n\n' },
  { t: 'idei de cadou', p: 'Dă-mi 10 idei de cadou pentru , buget maxim  lei.' },
];
const allTpls = () => TPLS.concat((prefs.as_tpl || []).map(x => ({ ...x, own: true })));
// ---------- ce poate face asistentul (pagina „ce pot face”) ----------
// ex: text → se deschide o conversație nouă cu textul pregătit; {v: text} → se trimite prin conversația vocală
const CAPS = [
  { e: '🎙', t: 'Vorbește cu mine', d: 'Apasă 🎧: vorbești, îți răspund cu voce și te ascult din nou, fără să atingi ecranul. Atinge globul ca să mă întrerupi; spune „gata” ca să închei. Merge și din panoul rapid (Ctrl+Space) și din paleta de comenzi.',
    ex: [{ v: 'Cum e vremea azi?' }, { v: 'Ce poți să faci?' }] },
  { e: '⚡', t: 'Comenzi instant', d: 'Comenzile simple le fac pe loc, pe telefon, fără model AI (sub o secundă): ora, data, alarme, minutar, muzică, notițe.',
    ex: ['Pune o alarmă la șapte și jumătate', 'Pune un minutar de 10 minute', 'Pune muzică de la Queen', 'Notează-mi să cumpăr lapte', 'Următoarea melodie', 'Cât e ora?'] },
  { e: '🌐', t: 'Internet', d: 'Caut pe internet și citesc pagini când e ceva actual sau nu știu sigur — și îți spun sursa.',
    ex: ['Cum e vremea mâine la Cluj?', 'Cât e cursul euro azi?', 'Care sunt principalele știri de azi din România?', 'Rezumă-mi articolul: '] },
  { e: '📱', t: 'Acțiuni pe telefon', d: 'Lucrez direct în aplicațiile tale: Notițe, Mesaje (cu confirmarea ta înainte de trimitere), Muzică, Ceas, Browser, Fișiere. Văd și ce ai deschis pe ecran când spui „asta”.',
    ex: ['Trimite-i un mesaj Anei că întârzii 10 minute', 'Ce e pe ecran acum? Rezumă-mi', 'Deschide dosarul Documents', 'Pune alarme la 7 în zilele lucrătoare'] },
  { e: '🧩', t: 'Aplicații create pentru tine', d: 'Construiesc aplicații care rulează în Mozaic, le testez singur (erori, aspect pe telefon) și le repar până merg. Le pot modifica oricând.',
    ex: ['Fă-mi o aplicație de numărat paharele de apă', 'Fă-mi un joc simplu de memorie cu cărți', 'Fă-mi un tracker de cheltuieli pe categorii', 'Ce aplicații mi-ai făcut până acum?'] },
  { e: '📂', t: 'Fișiere, documente și calcule', d: 'Caut, citesc, rezum și scriu fișiere; atașează un fișier sau o poză cu clipsul. Pentru calcule și tabele rulez cod în siguranță (CSV, grafice de rate, conversii).',
    ex: ['Caută fișierele PDF din Documents', 'Fă un grafic de rambursare pentru un credit de 100.000 lei pe 20 de ani la 6%', 'Ce se vede în poza atașată?', 'Scrie un e-mail politicos despre: '] },
  { e: '📅', t: 'Agendă și sarcini', d: 'Citesc și completez agenda și lista de sarcini.',
    ex: ['Ce am în agendă săptămâna asta?', 'Adaugă o întâlnire vineri la 10 cu Mihai', 'Adaugă sarcina: plătesc curentul până pe 15'] },
  { e: '⏱', t: 'Rutine — lucrez singur, la timp', d: 'Fac lucruri singur la o oră fixă (zilnic, la interval, o dată) sau când se întâmplă ceva: discul se umple, un dispozitiv iese offline, bateria scade, apare un fișier nou. Te anunț doar dacă e ceva important. Le vezi și le oprești în setări.',
    ex: ['În fiecare dimineață la 8 spune-mi vremea și ce am în agendă', 'Anunță-mă dacă discul serverului trece de 90%', 'Când apare un fișier nou în Descărcări, spune-mi ce e', 'Ce rutine am?'] },
  { e: '🤖', t: 'Lucrez ca un agent', d: 'La sarcinile cu mai mulți pași îmi fac un plan, lucrez singur până la capăt și verific rezultatul. Trimit subagenți să cerceteze mai multe lucruri în paralel. Lucrările lungi merg în fundal: poți închide aplicația, iar eu termin pe server și îți trimit notificare.',
    ex: ['Compară 3 telefoane bune sub 2000 de lei: preț, baterie, cameră', 'Fă-mi în fundal un plan de excursie de 3 zile în Maramureș', 'Cercetează ce aspirator robot merită în 2026 și fă-mi un tabel'] },
  { e: '🖥', t: 'Serverul și dispozitivele', d: 'Verific starea serverului (disc, memorie, containere) și dispozitivele din Stup.',
    ex: ['Cum stă serverul?', 'Ce dispozitive sunt online și cât au bateria?'] },
  { e: '🧠', t: 'Memorie și skill-uri', d: 'Țin minte ce îmi spui despre tine și folosesc la nevoie „skill-uri” (instrucțiuni de specialitate). Poți porni un skill scriind /nume la începutul mesajului; le vezi în setări.',
    ex: ['Ține minte că prefer răspunsuri scurte', 'Ce știi despre mine?', 'Creează-mi un skill pentru rețete rapide'] },
];
// ---------- acasă: asistentul deschide el discuția (ce e important + ce poate face acum) ----------
const DO_SOMETHING = 'Uită-te prin tot ce ai acces (agenda și sarcinile, conversațiile recente, rutinele, serverul, aplicațiile, ce știi despre mine) și fă tu, din proprie inițiativă, 1–2 lucruri concrete și utile pentru mine acum — doar lucruri sigure și reversibile (o notiță, o sarcină, o rutină utilă, un mic raport, o aplicație mică). Nu crea dubluri: dacă ceva există deja (o sarcină întârziată, o rutină), modifică-l în loc să adaugi altul. Nu ține minte deducții nesigure. Nu mă întreba înainte; apoi spune-mi pe scurt ce ai făcut și de ce.';
function acasaCard() {
  const box = h('div', { class: 'as-home' });
  const go = prompt => { newChat(); setInput(prompt); send(); };
  const draw = d => {
    if (!d) { box.replaceChildren(h('div', { class: 'ld' }, h('span', { class: 'as-pulse' }), 'mă uit ce se întâmplă și ce pot face pentru tine…')); return; }
    box.replaceChildren(
      h('h2', {}, d.salut || 'Salut!'),
      d.puncte?.length ? h('ul', {}, ...d.puncte.map(p => h('li', {}, p))) : null,
      h('div', { class: 'lbl' }, 'pot să fac acum pentru tine'),
      ...(d.propuneri || []).map(p => h('button', { class: 'pr', onclick: () => go(p.prompt), html: ic('spark', '') }, p.titlu)),
      h('button', { class: 'pr do', onclick: () => go(DO_SOMETHING), html: ic('spark', '') }, 'fă tu ceva util pentru mine'),
      h('div', { class: 'row' },
        h('button', { onclick: () => load(true) }, '↻ alte idei'),
        d.dimineata ? h('button', { onclick: async () => { await sj('/acasa/dimineata', { off: true }); d.dimineata = false; toast('rezumatul dimineții e oprit'); draw(d); } }, '☀ rezumatul dimineții: pornit · oprește')
          : h('button', { onclick: async () => { try { await sj('/acasa/dimineata', { ora: '08:00' }); d.dimineata = true; toast('în fiecare dimineață la 8 primești un rezumat'); draw(d); } catch (e) { toast(e.message); } } }, '☀ rezumat în fiecare dimineață la 8')));
  };
  async function load(fresh) {
    if (!fresh && S.acasa && Date.now() - S.acasa.t < 30 * 60000) return draw(S.acasa);
    draw(null);
    try { S.acasa = await api('/asistent/acasa' + (fresh ? '?fresh=1' : '')); draw(S.acasa); }
    catch { box.replaceChildren(h('div', { class: 'ld' }, 'nu am putut pregăti rezumatul acum.'), h('div', { class: 'row' }, h('button', { onclick: () => load(true) }, 'încearcă din nou'))); }
  }
  load(false);
  return box;
}
function capsView() {
  if (window.MZCatalog) return MZCatalog((t, k) => {
    if (k === 'v') { window.MZVoce ? MZVoce.open({ text: t }) : (newChat(), setInput(t)); return; }
    const go = () => { if (S.view !== 'chat' || S.busy) newChat(); setInput(t); if (k === 'r') send(); };
    if (S.view === 'chat' || !document.querySelector('.as-scroll') && S.ta) go(); else { openApp('asistent'); setTimeout(go, 300); }
  });
  return capsViewOld();
}
function capsViewOld() {
  const close = () => { ov.remove(); popStack?.(ov); };
  const pick = ex => { close(); if (typeof ex === 'object') { window.MZVoce?.open({ text: ex.v }); return; } if (S.view !== 'chat') newChat(); setInput(ex); };
  const ov = h('div', { class: 'as-caps' },
    h('div', { class: 'hd' }, h('h3', {}, 'ce pot face'), h('button', { 'aria-label': 'închide', onclick: close, html: ic('x', '') })),
    h('div', { class: 'bd' }, h('div', { class: 'in' },
      h('p', { class: 'as-capnote', style: { marginTop: '8px' } }, 'Atinge un exemplu ca să-l încerci (se completează în mesaj, îl poți modifica înainte să-l trimiți). Cele cu 🎧 pornesc conversația vocală.'),
      ...CAPS.map(c => h('div', { class: 'as-cap' }, h('h4', {}, h('span', {}, c.e), c.t), h('p', {}, c.d),
        h('div', { class: 'ex' }, ...c.ex.map(x => h('button', { class: typeof x === 'object' ? 'v' : '', onclick: () => pick(x) }, typeof x === 'object' ? x.v : x))))),
      h('div', { class: 'as-capnote' }, h('b', {}, 'Bine de știut. '),
        'Folosesc mai multe modele AI și trec singur la următorul dacă unul e ocupat: Groq pentru răspunsuri rapide (vocea), Gemini / Mistral / Kimi pentru munca grea, iar modelul local de pe serverul tău când nu e internet. ',
        'Cheile stau doar pe serverul tău. Acțiunile riscante (trimis mesaje, șters sau suprascris fișiere) îți cer confirmarea. ',
        'Pot greși — verifică informațiile importante.'))));
  document.body.append(ov); pushStack?.(ov, close);
}
function tplChips(onPick) {
  const box = h('div', { class: 'as-tpls' });
  const draw = () => {
    box.replaceChildren(...allTpls().map(x => {
      const b = h('button', { class: 'as-tpl', onclick: () => onPick(x.p) }, x.t);
      if (x.own) longPress?.(b, () => confirmBox('ștergi șablonul „' + x.t + '”?', '', 'șterge').then(ok => { if (ok) { prefs.as_tpl = (prefs.as_tpl || []).filter(y => y.t !== x.t); savePrefs(); draw(); } }));
      return b;
    }), h('button', { class: 'as-tpl add', onclick: async () => {
      const t = await ask('numele șablonului', ''); if (!t) return;
      const p = await ask('textul întrebării (poți completa după)', ''); if (!p) return;
      (prefs.as_tpl ||= []).push({ t: t.slice(0, 24), p }); savePrefs(); draw(); toast('șablon salvat · ține apăsat ca să-l ștergi');
    } }, '+ al meu'));
    anim.stagger?.(box);
  };
  draw(); return box;
}
P.mail = P.mail || '<rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/>';
P.file = P.file || '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>';
P.image = P.image || '<rect x="3" y="4" width="18" height="16"/><circle cx="9" cy="10" r="2"/><path d="M3 18l6-5 4 3 3-2 5 4"/>';
P.globe = P.globe || '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3.5-3 14.5 0 18M12 3c3 3.5 3 14.5 0 18"/>';

function renderList() {
  const items = Object.entries(S.index);
  for (const [id, j] of Object.entries(S.jobs)) if (!S.index[id]) items.push([id, { title: j.title || 'conversație nouă', updated: j.started, last: '' }]);
  items.sort((a, b) => (b[1].pin ? 1 : 0) - (a[1].pin ? 1 : 0) || b[1].updated - a[1].updated);
  const u = status.usage;
  const qIn = h('input', { class: 'field', type: 'search', placeholder: 'caută în conversații…', autocomplete: 'off', value: S.q || '', oninput: () => { S.q = qIn.value; drawRows(); } });
  const rowsBox = h('div', { class: 'as-rows' });
  const pinIt = async id => { S.index[id].pin = !S.index[id].pin || undefined; await putJson(DIR + '/index.json', S.index).catch(() => {}); renderList(); };
  const drawRows = () => {
    const q = (S.q || '').trim().toLowerCase();
    const m = items.filter(([, c]) => !q || ((c.title || '') + ' ' + (c.last || '')).toLowerCase().includes(q));
    rowsBox.replaceChildren(...(m.length ? m.map(([id, c]) => h('div', { class: 'as-row' + (c.pin ? ' pin' : '') },
      h('button', { class: 't', onclick: () => openConvById(id) }, h('div', { class: 't1' }, c.title || 'conversație'), S.jobs[id] ? h('div', { class: 't2 as-run' }, h('span', { class: 'as-pulse' }), 'lucrează… ' + (S.jobs[id].last || '')) : h('div', { class: 't2' }, new Date(c.updated).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' }) + ' · ' + (c.last || ''))),
      h('button', { class: 'pn' + (c.pin ? ' on' : ''), 'aria-label': c.pin ? 'scoate fixarea' : 'fixează sus', onclick: () => pinIt(id) }, c.pin ? '★' : '☆'),
      h('button', { class: 'x', 'aria-label': 'șterge', onclick: () => delConv(id), html: ic('trash', '') }))) :
      [h('div', { class: 'as-note', style: { padding: '8px 2px' } }, q ? 'Nicio conversație nu se potrivește.' : 'Nicio conversație încă. Alege un șablon sau scrie prima întrebare.')]));
    if (!q) anim.stagger?.(rowsBox);
  };
  const box = h('div', { class: 'as-scroll' }, h('div', { class: 'as-wrap' },
    (!S.homeEl || Date.now() - S.homeT > 30 * 60000) ? (S.homeT = Date.now(), S.homeEl = acasaCard()) : S.homeEl,
    h('button', { class: 'as-new', onclick: () => newChat(), html: ic('spark', '') + '<span>conversație nouă</span>' }),
    h('button', { class: 'as-capbtn', onclick: () => capsView(), html: ic('spark', '') }, h('div', {}, h('b', {}, 'toate comenzile'), h('small', {}, 'peste 200 de lucruri pe care le pot face, pe dosare, cu căutare'))),
    h('div', { class: 'as-chips' }, ...SHORTCUTS.map(s => h('button', { class: 'as-chip', onclick: s.run }, h('span', { html: ic(s.icon, '') }), s.t))),
    h('h4', { style: { margin: '18px 0 2px', fontWeight: 300, color: 'var(--sub)' } }, 'șabloane de întrebări'),
    tplChips(p => { newChat(); setInput(p); }),
    h('h4', { style: { margin: '18px 0 2px', fontWeight: 300, color: 'var(--sub)' } }, 'conversații'),
    items.length > 4 ? h('div', { class: 'as-q' }, qIn) : null,
    rowsBox,
    h('div', { class: 'as-usage' }, 'luna asta: ', h('b', {}, nf(u.inTokens + u.outTokens)), ' tokeni · cost estimat ', h('b', {}, money(u.costUsd)))));
  const oldTop = V.list.querySelector('.as-scroll')?.scrollTop || 0;
  V.list.replaceChildren(box);
  if (oldTop) box.scrollTop = oldTop;
  // prima dată când intri: arată ce poate face
  drawRows(); anim.stagger?.(box.querySelector('.as-chips'));
}

function newChat() {
  S.conv = { id: 'c-' + uid(), title: 'conversație nouă', model: status?.model, created: Date.now(), updated: Date.now(), messages: [] };
  showChat();
}

function openSettings() {
  if (!status) return;
  dialog((box, close) => {
    const draw = () => {
      const groups = [['Google · gratuit', m => m.prov === 'google'], ['NVIDIA · gratuit', m => m.prov === 'nvidia'], ['rapide · gratuit', m => m.prov === 'groq' || m.prov === 'cerebras'], ['Mistral și OpenRouter · gratuit', m => m.prov === 'openrouter' || m.prov === 'mistral'], ['Anthropic · Claude', m => m.prov === 'anthropic'], ['pe serverul tău', m => m.local]];
      const modBtn = m => h('button', { class: 'as-mod' + (m.id === status.model ? ' on' : ''), onclick: async () => { status = Object.assign(status, await sj('/model', { model: m.id })); if (S.conv) S.conv.model = m.id; updModel(); draw(); } },
        h('div', {}, m.name, h('small', {}, m.note + (m.inUsd ? ' · estimat ' + m.inUsd + ' / ' + m.outUsd + ' $ pe milion de tokeni' : ''))));
      const keyRow = (prov, name) => h('div', { class: 'as-krow' }, h('span', {}, name + ': ', h('b', {}, (prov === 'anthropic' ? status.masked : status.keys?.[prov]) || 'fără cheie')),
        h('button', { class: 'btn', onclick: async () => {
          const k = await ask('cheia ' + name, ''); if (!k) return;
          try {
            if (prov === 'anthropic') { await sj('/key', { key: k }); const t = await sj('/test', {}); if (!t.ok) toast(t.message, 5000); else toast('cheie salvată'); status = await sj('/status'); }
            else { status = await sj('/cheie', { prov, key: k }); toast('cheie salvată'); }
            draw();
          } catch (e) { toast(e.message, 4000); } } }, 'schimbă'),
        ((prov === 'anthropic' ? status.hasKey : status.keys?.[prov]) ? h('button', { class: 'btn', onclick: async () => {
          if (!await confirmBox('ștergi cheia ' + name + '?', 'Conversațiile rămân.', 'șterge')) return;
          status = prov === 'anthropic' ? await sj('/key/delete', {}) : await sj('/cheie', { prov, delete: true }); draw(); } }, 'șterge') : null));
      const mem = status.memory || [];
      box.replaceChildren(h('h3', {}, 'asistent — setări'),
        h('div', { class: 'as-set' },
          h('div', { class: 'sub', style: { marginBottom: '8px' } }, 'model'),
          ...groups.flatMap(([g, f]) => { const l = status.models.filter(f); return l.length ? [h('div', { class: 'as-grp' }, g), ...l.map(modBtn)] : []; }),
          h('div', { class: 'as-note' }, 'Dacă modelul ales e ocupat sau ai atins limita gratuită, asistentul trece singur la următorul.'),
          h('div', { class: 'sub', style: { margin: '14px 0 6px' } }, 'chei'),
          keyRow('google', 'Google'), keyRow('nvidia', 'NVIDIA'), keyRow('groq', 'Groq'), keyRow('cerebras', 'Cerebras'), keyRow('mistral', 'Mistral'), keyRow('openrouter', 'OpenRouter'), keyRow('anthropic', 'Anthropic'),
          h('div', { class: 'as-note' }, 'Groq și Cerebras (gratuite, cheie de pe console.groq.com / cloud.cerebras.ai) răspund cel mai repede — ideale pentru conversația vocală. Asistentul le folosește singur și ca subagenți.'),
          h('div', { class: 'sub', style: { margin: '14px 0 2px' } }, 'skill-uri'),
          h('div', { class: 'as-note', style: { marginTop: 0 } }, 'Instrucțiuni de specialitate pe care asistentul le folosește singur când se potrivesc. Le poți porni și direct, scriind /nume la începutul mesajului.'),
          ...(S.skills || []).map(k => h('div', { class: 'as-sk' },
            h('div', { class: 'n' }, h('b', {}, k.nume, h('span', { style: { color: 'var(--sub)', fontSize: '12.5px' } }, '  /' + k.id + (k.builtin ? '' : ' · al tău'))), h('small', {}, k.descriere)),
            h('button', { class: 'btn', onclick: () => skillEditor(k, draw) }, k.builtin ? 'vezi' : 'editează'),
            h('button', { class: 'tg' + (k.activ ? ' on' : ''), 'aria-label': k.activ ? 'oprește' : 'pornește', onclick: async () => { S.skills = (await sj('/skill', { action: 'comuta', id: k.id, activ: !k.activ })).skills; draw(); } }))),
          h('button', { class: 'btn', style: { marginTop: '8px' }, onclick: () => skillEditor(null, draw) }, '+ skill nou'),
          h('div', { class: 'sub', style: { margin: '14px 0 2px' } }, 'rutine'),
          h('div', { class: 'as-note', style: { marginTop: 0 } }, 'Lucruri pe care asistentul le face singur, la o oră sau când se întâmplă ceva, și te anunță. Le poți cere și în chat: „în fiecare dimineață la 8…”.'),
          ...(S.rutine || []).map(r => h('div', { class: 'as-rt' },
            h('div', { class: 'n', onclick: () => routineEditor(r, draw) }, h('b', {}, r.nume), h('small', {}, r.cum + (r.notifica === 'important' ? ' · doar important' : '')),
              r.ultima ? h('small', { class: r.ultima.ok ? '' : 'bad' }, new Date(r.ultima.t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' — ' + r.ultima.rezumat) : null),
            h('button', { class: 'pl', 'aria-label': 'rulează acum', onclick: async () => { try { S.rutine = (await sj('/rutina', { action: 'ruleaza', id: r.id })).rutine; toast('rutina rulează — vezi rezultatul în conversația ei'); } catch (e) { toast(e.message); } }, html: ic('play', '') }),
            h('button', { class: 'tg' + (r.activ ? ' on' : ''), style: { flex: 'none' }, 'aria-label': r.activ ? 'oprește' : 'pornește', onclick: async () => { S.rutine = (await sj('/rutina', { action: 'comuta', id: r.id, activ: !r.activ })).rutine; draw(); } }))),
          h('button', { class: 'btn', style: { marginTop: '8px' }, onclick: () => routineEditor(null, draw) }, '+ rutină nouă'),
          h('div', { class: 'sub', style: { margin: '14px 0 6px' } }, 'ce ține minte despre tine (' + mem.length + ')'),
          ...mem.map(x => h('div', { class: 'as-krow' }, h('span', {}, x.text, x.sursa === 'auto' ? h('small', { style: { marginLeft: '6px', padding: '0 5px', borderRadius: '6px', background: 'rgba(255,255,255,.14)', fontSize: '10px', opacity: '.8' } }, 'auto') : null), h('button', { class: 'btn', 'aria-label': 'uită', onclick: async () => { status.memory = (await sj('/memorie', { action: 'sterge', t: x.t })).memory; draw(); } }, '×'))),
          h('button', { class: 'btn', style: { marginTop: '6px' }, onclick: async () => { const t = await ask('ce să țină minte?', ''); if (!t) return; status.memory = (await sj('/memorie', { action: 'adauga', text: t })).memory; draw(); } }, '+ adaugă'),
          h('div', { class: 'as-note' }, 'Luna asta: ', nf(status.usage.inTokens + status.usage.outTokens), ' tokeni', status.usage.costUsd ? ' · cost Claude estimat ' + money(status.usage.costUsd) : '', '.')),
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => close() }, 'închide')));
    };
    draw();
    sj('/skilluri').then(r => { S.skills = r.skills; if (box.isConnected) draw(); }).catch(() => {});
    sj('/rutine').then(r => { S.rutine = r.rutine; if (box.isConnected) draw(); }).catch(() => {});
  });
}
// editor de rutină
const RT_TPL = [
  { nume: 'Rezumatul dimineții', cand: { tip: 'zilnic', ora: '08:00', zile: [] }, notifica: 'mereu', instructiuni: 'Fă-mi rezumatul zilei: ce am în agendă și ce sarcini am azi, vremea de azi în orașul meu (caută pe internet), și starea serverului dacă e ceva neobișnuit. Scurt, ca pentru o notificare.' },
  { nume: 'Paza serverului', cand: { tip: 'interval', minute: 60 }, notifica: 'important', instructiuni: 'Verifică starea serverului (CPU, memorie, disc, containere). Anunță-mă doar dacă ceva e oprit, plin sau neobișnuit, cu ce recomanzi să fac.' },
  { nume: 'Fișiere primite', cand: { tip: 'eveniment', eveniment: 'fisier_nou', dosar: '/Primite' }, notifica: 'mereu', instructiuni: 'Uită-te la fișierele noi și spune-mi pe scurt ce sunt (citește-le dacă sunt text sau documente).' },
  { nume: 'Telefon descărcat', cand: { tip: 'eveniment', eveniment: 'baterie', prag: 15 }, notifica: 'mereu', instructiuni: 'Anunță-mă scurt că bateria e pe terminate, pe ce dispozitiv.' },
];
function routineEditor(r, redraw) {
  dialog((box, close) => {
    const c0 = r?.cand || { tip: 'zilnic', ora: '08:00', zile: [] };
    const opts = [['zi', 'în fiecare zi'], ['lucru', 'în zilele lucrătoare'], ['weekend', 'în weekend'], ['interval', 'la un interval'], ['o_data', 'o singură dată'], ['disc', 'când discul serverului se umple'], ['dispozitiv_offline', 'când un dispozitiv iese offline'], ['baterie', 'când bateria e descărcată'], ['fisier_nou', 'când apare un fișier nou într-un dosar']];
    const kindOf = c => c.tip === 'zilnic' ? (!c.zile?.length || c.zile.length === 7 ? 'zi' : c.zile.join() === '1,2,3,4,5' ? 'lucru' : c.zile.join() === '0,6' ? 'weekend' : 'zi') : c.tip === 'eveniment' ? c.eveniment : c.tip;
    const nm = h('input', { class: 'field', placeholder: 'nume (ex. Rezumatul dimineții)', value: r?.nume || '' });
    const sel = h('select', { class: 'field' }, ...opts.map(([v, t]) => h('option', { value: v }, t))); sel.value = kindOf(c0);
    const ora = h('input', { class: 'field', type: 'time', value: c0.ora || '08:00' });
    const min = h('input', { class: 'field', type: 'number', min: 15, step: 15, value: c0.minute || 60, placeholder: 'minute' });
    const la = h('input', { class: 'field', type: 'datetime-local', value: c0.la ? new Date(new Date(c0.la) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '' });
    const prag = h('input', { class: 'field', type: 'number', min: 5, max: 99, value: c0.prag || '' , placeholder: 'prag %' });
    const dosar = h('input', { class: 'field', placeholder: 'dosar, ex. /Primite', value: c0.dosar || '/Primite' });
    const lbl = t => h('div', { class: 'as-note', style: { margin: '0 0 4px' } }, t);
    const dyn = h('div');
    const drawDyn = () => {
      const k = sel.value;
      dyn.replaceChildren(...(['zi', 'lucru', 'weekend'].includes(k) ? [lbl('la ora'), ora] : k === 'interval' ? [lbl('la fiecare … minute (minim 15)'), min] : k === 'o_data' ? [lbl('când'), la] :
        k === 'disc' ? [lbl('prag de ocupare (%)'), Object.assign(prag, { value: prag.value || 90 })] : k === 'dispozitiv_offline' ? [lbl('offline de cel puțin … minute'), Object.assign(min, { value: c0.eveniment === 'dispozitiv_offline' ? c0.minute : 30 })] :
        k === 'baterie' ? [lbl('sub … %'), Object.assign(prag, { value: prag.value || 15 })] : [lbl('dosarul urmărit'), dosar]));
    };
    sel.addEventListener('change', drawDyn); drawDyn();
    const tx = h('textarea', { class: 'field', placeholder: 'Ce să facă asistentul, ex.: „Spune-mi ce am în agendă azi și vremea în Cluj.”' }); tx.value = r?.instructiuni || '';
    const ck = h('input', { type: 'checkbox' }); ck.checked = r?.notifica === 'important';
    const cand = () => {
      const k = sel.value;
      if (k === 'zi') return { tip: 'zilnic', ora: ora.value, zile: [] };
      if (k === 'lucru') return { tip: 'zilnic', ora: ora.value, zile: [1, 2, 3, 4, 5] };
      if (k === 'weekend') return { tip: 'zilnic', ora: ora.value, zile: [0, 6] };
      if (k === 'interval') return { tip: 'interval', minute: +min.value };
      if (k === 'o_data') return { tip: 'o_data', la: la.value ? new Date(la.value).toISOString() : '' };
      if (k === 'disc' || k === 'baterie') return { tip: 'eveniment', eveniment: k, prag: +prag.value };
      if (k === 'dispozitiv_offline') return { tip: 'eveniment', eveniment: k, minute: +min.value };
      return { tip: 'eveniment', eveniment: 'fisier_nou', dosar: dosar.value };
    };
    const fill = t => { nm.value = t.nume; sel.value = kindOf(t.cand); if (t.cand.ora) ora.value = t.cand.ora; if (t.cand.minute) min.value = t.cand.minute; if (t.cand.prag) prag.value = t.cand.prag; if (t.cand.dosar) dosar.value = t.cand.dosar; tx.value = t.instructiuni; ck.checked = t.notifica === 'important'; drawDyn(); };
    const save = async () => {
      try { S.rutine = (await sj('/rutina', { action: 'salveaza', id: r?.id, nume: nm.value || 'rutină', cand: cand(), instructiuni: tx.value, notifica: ck.checked ? 'important' : 'mereu', activ: r ? r.activ : true })).rutine; toast('rutină salvată'); close(); redraw(); }
      catch (e) { toast(e.message, 4000); }
    };
    box.replaceChildren(h('h3', {}, r ? 'rutină' : 'rutină nouă'),
      h('div', { class: 'as-rted' },
        r ? null : h('div', { class: 'as-chips', style: { marginBottom: '10px' } }, ...RT_TPL.map(t => h('button', { class: 'as-chip', onclick: () => fill(t) }, t.nume))),
        nm, lbl('când'), sel, dyn, lbl('ce face'), tx,
        h('label', { class: 'ck' }, ck, 'anunță-mă doar când e ceva important'),
        r ? h('div', { class: 'as-note' }, 'Rezultatele apar în conversația „Rutină: ' + r.nume + '” și ca notificare.') : null),
      h('div', { class: 'row' },
        h('button', { class: 'btn acc', onclick: save }, 'salvează'),
        r ? h('button', { class: 'btn', onclick: () => { close(); openConvById('c-r' + r.id); } }, 'rezultate') : null,
        r ? h('button', { class: 'btn', onclick: async () => { if (!await confirmBox('ștergi rutina „' + r.nume + '”?', '', 'șterge')) return; S.rutine = (await sj('/rutina', { action: 'sterge', id: r.id })).rutine; close(); redraw(); } }, 'șterge') : null,
        h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
  });
}
// editor de skill: predefinitele se pot copia ca să le modifici (copia ta are prioritate)
async function skillEditor(k, redraw) {
  let full = null;
  if (k) { try { full = await sj('/skill?id=' + encodeURIComponent(k.id)); } catch {} }
  const body = full?.body ?? '';
  dialog((box, close) => {
    const nm = h('input', { class: 'field', placeholder: 'nume (ex. Rețete)', value: k?.nume || '' });
    const ds = h('input', { class: 'field', placeholder: 'când se folosește, într-o propoziție', value: k?.descriere || '' });
    const tx = h('textarea', { class: 'field', placeholder: 'Instrucțiunile, pas cu pas. Ex.: „Când îți cer o rețetă, dă-mi ingredientele pentru 2 persoane, apoi pașii numerotați…”' });
    tx.value = body;
    const save = async () => {
      if (!nm.value.trim() || !tx.value.trim()) { anim.shake?.(tx); return; }
      try { S.skills = (await sj('/skill', { action: 'salveaza', id: k?.id, nume: nm.value, descriere: ds.value, instructiuni: tx.value })).skills; toast('skill salvat'); close(); redraw(); } catch (e) { toast(e.message, 4000); }
    };
    box.replaceChildren(h('h3', {}, k ? (k.builtin ? 'skill: ' + k.nume : 'editează skill-ul') : 'skill nou'),
      h('div', { class: 'as-sked' }, nm, ds, tx,
        k?.builtin ? h('div', { class: 'as-note' }, 'E un skill predefinit. Dacă îl salvezi, se face o copie a ta, care îl înlocuiește.') : null,
        h('div', { class: 'as-note' }, 'Sfat: poți cere și asistentului „învață să…” — își scrie singur skill-ul.')),
      h('div', { class: 'row' },
        h('button', { class: 'btn acc', onclick: save }, 'salvează'),
        k && !k.builtin ? h('button', { class: 'btn', onclick: async () => { if (!await confirmBox('ștergi skill-ul „' + k.nume + '”?', '', 'șterge')) return; S.skills = (await sj('/skill', { action: 'sterge', id: k.id })).skills; close(); redraw(); } }, k.peste ? 'revino la original' : 'șterge') : null,
        h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
  });
}
const updModel = () => { if (S.modelBtn) S.modelBtn.textContent = (status.models.find(m => m.id === (S.conv?.model || status.model)) || {}).name || ''; };

// ---------- Chat ----------
function buildChat() {
  const back = h('button', { class: 'ib', 'aria-label': 'înapoi', onclick: () => leaveChat(), html: ic('back', '') });
  S.title = h('div', { class: 'tt' }, '');
  S.modelBtn = h('button', { class: 'as-model', onclick: () => modelSheet() }, '');
  S.msgs = h('div', { class: 'as-msgs as-wrap' });
  S.scroll = h('div', { class: 'as-scroll' }, S.msgs);
  S.slash = h('div', { class: 'as-slash' });
  S.ta = h('textarea', { class: 'field', rows: 1, placeholder: 'scrie un mesaj…', oninput: () => { autosize(); updGo(); slashHints(); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && innerWidth >= 900) { e.preventDefault(); send(); } } });
  S.pendBox = h('div', { class: 'as-pend' });
  S.goBtn = h('button', { class: 'ib go', 'aria-label': 'trimite', onclick: () => (S.busy ? stop() : send()), html: ic('send', '') });
  const hasSR = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  S.micBtn = hasSR ? h('button', { class: 'ib', 'aria-label': 'dictare', onclick: dictate, html: ic('mic', '') }) : null;
  S.compose = h('div', { class: 'as-compose' }, S.slash, S.pendBox, h('div', { class: 'as-in' },
    h('button', { class: 'ib', 'aria-label': 'atașează', onclick: () => pickFile(), html: ic('clipa', '') }), S.ta, S.micBtn, S.goBtn),
    h('div', { class: 'as-hint' }, 'Asistentul poate greși — verifică informațiile importante.'));
  const more = h('button', { class: 'ib', 'aria-label': 'mai multe', onclick: () => chatMenu(), html: ic('more', '') });
  const voiceBtn = h('button', { class: 'ib', 'aria-label': 'conversație vocală', onclick: () => { if (S.busy) return toast('așteaptă să termine'); const c = S.conv; window.MZVoce?.open({ conv: c.messages.length ? c : null, onClose: () => { if (S.conv === c && S.view === 'chat') showChat(); } }); }, html: ic('casti', '') });
  V.chat.append(h('div', { class: 'as-bar' }, back, S.title, S.modelBtn, voiceBtn, more), S.scroll, S.compose);
}
P.more = P.more || '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>';
const convText = c => c.messages.map(m => (m.role === 'user' ? '## Eu\n\n' : '## Asistent\n\n') + (m.text || '') + (m.attachments?.length ? '\n\n(atașamente: ' + m.attachments.map(a => a.name).join(', ') + ')' : '')).join('\n\n');
function chatMenu() {
  const c = S.conv; if (!c) return;
  const has = c.messages.length > 0;
  sheet('conversație', [
    { label: 'redenumește', run: async () => { const t = await ask('titlul conversației', c.title); if (t) { c.title = t.slice(0, 60); S.title.textContent = c.title; if (has) saveConv(c); } } },
    ...(has ? [
      { label: 'copiază toată conversația', run: () => copyText(c.title + '\n\n' + convText(c)) },
      { label: 'salvează ca document (.md)', run: async () => {
        const name = (c.title || 'conversație').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 50) + ' ' + new Date().toISOString().slice(0, 10) + '.md';
        try { await api('/file?path=' + encodeURIComponent('/Documents/' + name), { method: 'PUT', body: '# ' + c.title + '\n\n' + convText(c) }); toast('salvat în Documents/' + name); } catch (e) { toast('nu am putut salva'); }
      } },
      { label: 'cât a costat', run: () => { const u = c.messages.reduce((a, m) => a + (m.usage ? m.usage.in + m.usage.out : 0), 0), d = c.messages.reduce((a, m) => a + (m.usage?.costUsd || 0), 0); toast(nf(u) + ' tokeni · estimat ' + money(d), 4000); } },
    ] : []),
  ]);
}
// „/” la începutul mesajului: sugestii de skill-uri
async function slashHints() {
  const v = S.ta.value, m = v.match(/^\/([a-z0-9-]*)$/i);
  if (!m) { S.slash.replaceChildren(); return; }
  if (!S.skills) { try { S.skills = (await sj('/skilluri')).skills; } catch { S.skills = []; } }
  const l = S.skills.filter(k => k.activ && k.id.startsWith(m[1].toLowerCase()));
  S.slash.replaceChildren(...l.map(k => h('button', { onclick: () => { setInput('/' + k.id + ' '); S.slash.replaceChildren(); } }, '/' + k.id + ' · ' + k.nume)));
}
function autosize() { S.ta.style.height = 'auto'; S.ta.style.height = Math.min(140, S.ta.scrollHeight + 2) + 'px'; }
function updGo() { document.documentElement.classList.toggle('mz-gen', !!S.busy); S.goBtn.innerHTML = ic(S.busy ? 'stopsq' : 'send', ''); S.goBtn.style.opacity = (S.busy || S.ta.value.trim() || S.pending.length) ? 1 : .45; S.goBtn.setAttribute('aria-label', S.busy ? 'stop' : 'trimite'); }
function setInput(t) { S.ta.value = t; autosize(); updGo(); S.ta.focus(); S.ta.setSelectionRange(t.length, t.length); }
function modelSheet() { if (S.busy) return; sheet('model', status.models.map(m => ({ label: m.name + ' — ' + m.note, run: async () => { status = Object.assign(status, await sj('/model', { model: m.id })); S.conv.model = m.id; updModel(); } }))); }

function showChat() {
  S.head.style.display = 'none'; S.bar.style.display = 'none';
  S.title.textContent = S.conv.title; updModel(); S.pending = []; renderPending(); S.ta.value = ''; autosize(); S.slash.replaceChildren();
  S.msgs.replaceChildren();
  if (!S.conv.messages.length) S.msgs.append(hero());
  S.conv.messages.forEach((m, i) => S.msgs.append(msgEl(m, i)));
  view('chat'); updGo(); scrollDown(true);
}
function hero() {
  return h('div', { class: 'as-hero as-heroc' }, h('div', { class: 'as-orb', html: ic('spark', '') }), h('h2', {}, 'cu ce te ajut?'),
    h('p', {}, 'Întreabă orice, lipește un text sau atașează un fișier ori o poză (clipsul de jos).'),
    tplChips(p => setInput(p)),
    h('button', { class: 'as-capbtn', style: { maxWidth: '420px', margin: '16px auto 0' }, onclick: () => capsView(), html: ic('spark', '') }, h('div', {}, h('b', {}, 'ce pot face'), h('small', {}, 'toate abilitățile, cu exemple'))));
}
function leaveChat() {
  // nu oprim asistentul: doar ne deconectăm; lucrarea continuă pe server și răspunsul se salvează
  if (S.busy) { S.detach = true; S.ctl?.abort(); toast('asistentul lucrează mai departe — te anunț când termină', 3500); }
  stopSpeak(); stopDictate();
  S.conv = null; refresh();
}
const scrollDown = force => { const s = S.scroll; if (force || s.scrollHeight - s.scrollTop - s.clientHeight < 140) requestAnimationFrame(() => { s.scrollTop = s.scrollHeight; }); };

// plan (listă de sarcini), capturi, pași restrânși
function planEl(items, live) {
  const cur = live ? items.findIndex(x => !x.gata) : -1;
  return h('div', { class: 'as-plan' }, h('div', { class: 'ph' }, 'plan · ' + items.filter(x => x.gata).length + '/' + items.length),
    ...items.map((x, k) => h('div', { class: 'pi' + (x.gata ? ' ok' : '') + (k === cur ? ' cur' : '') }, h('i', {}, x.gata ? '✓' : ''), x.text)));
}
function zoom(src) { const o = h('div', { class: 'as-zoom', onclick: () => o.remove() }, h('img', { src })); document.body.append(o); }
function shotsEl(paths, v) { return h('div', { class: 'as-shots' }, ...paths.map(p => { const src = fileUrl(p) + (fileUrl(p).includes('?') ? '&' : '?') + 'v=' + (v || 1); return h('img', { src, alt: 'captură', loading: 'lazy', onclick: () => zoom(src) }); })); }
function stepsList(box, steps, mk) {
  const N = 5;
  if (steps.length <= N + 1 || box._open) { box.replaceChildren(...steps.map(mk)); return; }
  const hidden = steps.length - N;
  box.replaceChildren(h('button', { class: 'as-more', onclick: () => { box._open = true; stepsList(box, steps, mk); } }, '… încă ' + hidden + ' pași (arată tot)'), ...steps.slice(-N).map(mk));
}
function msgEl(m, i) {
  if (m.role === 'user') {
    const att = (m.attachments || []);
    return h('div', { class: 'as-m u' },
      att.length ? h('div', { class: 'as-att' }, ...att.map(a => a.kind === 'image' ? h('img', { src: 'data:' + a.media_type + ';base64,' + a.data, alt: a.name }) : h('span', { html: ic('file', 'ic') + '' }, h('i', { style: { fontStyle: 'normal' } }, a.name)))) : null,
      m.text ? h('div', { class: 'as-bub' }, m.text) : null);
  }
  const el = h('div', { class: 'as-m a' + (m.err ? ' err' : '') });
  if (m.steps?.length) { const sb = h('div', { class: 'as-steps2' }); stepsList(sb, m.steps, st => h('div', { class: 'as-step ' + (st.ok ? 'ok' : 'bad'), style: { animation: 'none' } }, h('i', {}, st.ok ? '✓' : '×'), st.label)); el.append(sb); }
  if (m.plan?.length) el.append(planEl(m.plan));
  if (m.images?.length) el.append(shotsEl(m.images, m.updated || i));
  const bub = h('div', { class: 'as-bub' }); bub.append(m.err ? document.createTextNode(m.text) : md(m.text));
  el.append(bub);
  if (m.usage && m.usage.in + m.usage.out > 0) el.append(h('div', { class: 'as-meta' }, (m.model ? (status?.models?.find(x => x.id === m.model)?.name || m.model) + ' · ' : '') + nf(m.usage.in + m.usage.out) + ' tokeni' + (m.usage.costUsd ? ' · estimat ' + money(m.usage.costUsd) : '')));
  el.append(actions(m, i, el));
  return el;
}
function actions(m, i, el) {
  const last = !!S.conv && i === S.conv.messages.length - 1;
  return h('div', { class: 'as-acts' },
    m.text && !m.err ? h('button', { onclick: () => copyText(m.text), html: ic('copy', '') + '<span>copiază</span>' }) : null,
    m.text && !m.err ? h('button', { onclick: () => speak(m.text), 'aria-label': 'citește', html: ic('speak', '') + '<span>ascultă</span>' }) : null,
    last ? h('button', { class: 'rg', onclick: () => regenerate(), html: ic('redo', '') + '<span>' + (m.err ? 'încearcă din nou' : 'regenerează') + '</span>' }) : null);
}

// ---------- atașare fișiere ----------
function pickFile(only) {
  return new Promise(resolve => {
    dialog((box, close) => {
      let cur = '/';
      const list = h('div', { class: 'as-pick' });
      const up = h('input', { type: 'file', accept: only === 'image' ? 'image/*' : '', style: { display: 'none' } });
      up.onchange = async () => {
        const f = up.files[0]; if (!f) return;
        const dest = DIR + '/atasamente'; await uploadFiles([f], dest); close(); resolve(await attachPath(dest + '/' + f.name));
      };
      const draw = async () => {
        list.replaceChildren(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
        let r; try { r = await api('/ls?path=' + encodeURIComponent(cur)); } catch (e) { list.replaceChildren(h('p', { class: 'sub' }, e.message)); return; }
        const rows = [];
        if (cur !== '/') rows.push(h('button', { class: 'r', onclick: () => { cur = cur.replace(/\/[^/]+\/?$/, '') || '/'; draw(); }, html: ic('back', '') + '<span class="n">..</span>' }));
        for (const it of r.items) {
          const isImg = /\.(jpe?g|png|webp|gif)$/i.test(it.name);
          if (!it.dir && only === 'image' && !isImg) continue;
          rows.push(h('button', { class: 'r', onclick: async () => { if (it.dir) { cur = joinPath(cur, it.name); draw(); } else { close(); resolve(await attachPath(joinPath(cur, it.name))); } },
            html: ic(it.dir ? 'folder' : isImg ? 'image' : 'file', '') + '<span class="n">' + esc(it.name) + '</span>' + (it.dir ? '' : '<span class="s">' + (it.size > 1e6 ? (it.size / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(it.size / 1024)) + ' KB') + '</span>') }));
        }
        list.replaceChildren(...(rows.length ? rows : [h('p', { class: 'sub' }, 'Dosarul e gol.')]));
      };
      box.append(h('h3', {}, 'atașează' + (only === 'image' ? ' o poză' : ' un fișier')), h('p', { class: 'sub', style: { margin: '0 0 6px' } }, 'txt, md, cod, pdf, docx sau imagini'), list, up,
        h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => up.click() }, 'de pe telefon'), h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
      draw();
    }).then(v => { if (v === null) resolve(false); });
  });
}
async function attachPath(p) {
  const t = toast('citesc fișierul…', 60000);
  try {
    const a = await sj('/attach', { path: p });
    S.pending.push(a); renderPending(); updGo(); t.remove();
    toast(a.truncated ? 'fișier mare — am păstrat începutul (~150 KB)' : 'atașat: ' + a.name);
    return true;
  } catch (e) { toast(e.message, 4500); return false; }
}
function renderPending() {
  S.pendBox.replaceChildren(...S.pending.map((a, i) => h('span', {}, h('b', {}, (a.kind === 'image' ? '🖼 ' : '') + a.name), h('button', { 'aria-label': 'scoate', onclick: () => { S.pending.splice(i, 1); renderPending(); updGo(); } }, '×'))));
  S.pendBox.style.display = S.pending.length ? '' : 'none';
}

// ---------- trimitere / flux ----------
function toApi(msgs) {
  const out = [];
  for (const m of msgs.filter(m => !m.err && (m.text || m.attachments?.length))) {
    const x = one(m), p = out[out.length - 1];
    if (p && p.role === x.role && x.role === 'user') p.content = p.content.concat(x.content); else out.push(x);
  }
  return out;
  function one(m) {
    if (m.role === 'assistant') return { role: 'assistant', content: m.text };
    const blocks = [];
    for (const a of m.attachments || []) {
      if (a.kind === 'image') blocks.push({ type: 'image', source: { type: 'base64', media_type: a.media_type, data: a.data } });
      else blocks.push({ type: 'text', text: 'Fișier atașat „' + a.name + '”' + (a.truncated ? ' (doar începutul)' : '') + ':\n\n' + a.text });
    }
    blocks.push({ type: 'text', text: m.text || 'Te rog, uită-te la ce am atașat.' });
    return { role: 'user', content: blocks };
  }
}
async function send() {
  if (S.busy) return;
  const text = S.ta.value.trim();
  if (!text && !S.pending.length) { anim.shake(S.ta); return; }
  window.MZActions?.raspuns(text);
  stopDictate(); stopSpeak();
  const c = S.conv;
  const first = !c.messages.length;
  c.messages.push({ role: 'user', text, attachments: S.pending.slice() });
  if (first) { c.title = (text || S.pending[0]?.name || 'conversație').replace(/\s+/g, ' ').slice(0, 48); S.title.textContent = c.title; S.msgs.querySelector('.as-heroc')?.remove(); }
  const um = msgEl(c.messages[c.messages.length - 1]); S.msgs.append(um);
  S.ta.value = ''; autosize(); S.pending = []; renderPending(); S.slash.replaceChildren();
  await saveConv(c); // întâi salvăm întrebarea, ca să nu se piardă dacă ieși
  await stream();
}
async function regenerate() {
  if (S.busy) return;
  const c = S.conv;
  while (c.messages.length && c.messages[c.messages.length - 1].role === 'assistant') c.messages.pop();
  if (!c.messages.length) return;
  S.msgs.querySelectorAll('.as-m.a').forEach((e, k, all) => { if (k === all.length - 1) e.remove(); });
  await saveConv(c);
  await stream();
}
function stop() {
  const c = S.conv, ctl = S.ctl; if (!c) return;
  sj('/stop', { conv: c.id }).catch(() => {});
  setTimeout(() => { if (S.ctl === ctl && ctl) ctl.abort(); }, 4000); // dacă serverul nu răspunde
}

async function stream(opt = {}) {
  const c = S.conv;
  S.detach = false;
  S.busy = true; updGo();
  S.msgs.querySelectorAll('.rg').forEach(b => b.remove());
  const el = h('div', { class: 'as-m a' });
  const bub = h('div', { class: 'as-bub' }); el.append(bub); S.msgs.append(el);
  const stepsEl = h('div', { class: 'as-steps2' }); el.prepend(stepsEl);
  const steps = []; let usedModel = null;
  const stepEl = st => h('div', { class: 'as-step ' + (st.ok == null ? 'run' : st.ok ? 'ok' : 'bad') }, h('i', {}, st.ok == null ? '' : st.ok ? '✓' : '×'), st.label);
  const drawSteps = () => { stepsList(stepsEl, steps, stepEl); scrollDown(); };
  let planBox = null, shotBox = null; const shots = [];
  const onPlan = items => { const n = planEl(items, true); if (planBox) planBox.replaceWith(n); else stepsEl.after(n); planBox = n; scrollDown(); };
  const onImage = j => { const i = shots.indexOf(j.path); if (i < 0) shots.push(j.path); const n = shotsEl(shots, j.v); if (shotBox) shotBox.replaceWith(n); else (planBox || stepsEl).after(n); shotBox = n; scrollDown(); };
  const onAction = a => {
    if (a.type === 'open' && APPS[a.id]) setTimeout(() => openApp(a.id), 300);
    else if (a.type === 'app') window.MZCreatii?.created(a.id, a.nou);
    else if (a.type === 'look') {
      if (a.tema) { prefs.light = a.tema === 'luminoasa'; savePrefs(); applyPrefs?.(); }
      if (a.stil && window.MZFluent) MZFluent.setStyle(a.stil === 'fluent' ? 'fluent' : 'classic');
    }
  };
  const onConfirm = j => {
    const card = h('div', { class: 'as-conf', 'data-id': j.id }, h('p', {}, j.text));
    const answer = ok => { card.replaceChildren(h('p', { style: { margin: 0, color: 'var(--sub)' } }, ok ? 'aprobat' : 'refuzat')); api('/asistent/confirm', { json: { id: j.id, ok } }).catch(() => toast('cererea a expirat')); };
    card.append(h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => answer(true) }, 'da'), h('button', { class: 'btn', onclick: () => answer(false) }, 'nu')));
    stepsEl.after(card); vibrate?.(20); scrollDown(true);
  };
  bub.append(h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i')));
  scrollDown(true);
  let shown = '', queue = '', netDone = false, usage = null, error = null, cut = false, started = false;
  const ctl = S.ctl = new AbortController();
  let timer = 0;
  const render = () => { bub.replaceChildren(md(shown, true)); if (!/```/.test(shown) || (shown.match(/```/g).length % 2 === 0)) { const l = bub.lastElementChild; if (l && l.tagName !== 'DIV') l.classList.add('as-cur'); else if (!l) bub.classList.add('as-cur'); } scrollDown(); };
  const pump = () => {
    if (queue) {
      const want = queue.length > 600 ? 12 : queue.length > 200 ? 4 : queue.length > 60 ? 2 : 1;
      let pos = 0, words = 0;
      while (pos < queue.length && words < want) { const m = /\S+\s+/.exec(queue.slice(pos)); if (!m) break; pos += m.index + m[0].length; words++; }
      if (!words && netDone) pos = queue.length;
      if (pos) { shown += queue.slice(0, pos); queue = queue.slice(pos); render(); }
    }
    if (queue || !netDone) timer = setTimeout(pump, 34); else finish();
  };
  let finished = false, srvMsg, gotDone = false, lastN = -1, gone = false;
  async function finish() {
    if (finished) return; finished = true; clearTimeout(timer);
    if (S.ctl === ctl) { S.busy = false; S.ctl = null; }
    const aborted = ctl.signal.aborted;
    delete S.jobs[c.id];
    if (aborted && S.detach) { el.remove(); return; } // am ieșit din chat: serverul termină și salvează
    if (gone) { // lucrarea s-a terminat cât timp nu eram conectați: citim conversația salvată
      if (c === S.conv) { el.remove(); updGo(); await openConvById(c.id); }
      return;
    }
    if (gotDone) { // serverul a salvat deja răspunsul în conversație
      if (!srvMsg) { el.remove(); updGo(); return; }
      c.messages.push(srvMsg); c.updated = Date.now();
      S.index[c.id] = { title: c.title, updated: c.updated, n: c.messages.length, last: lastText(c), pin: S.index[c.id]?.pin || undefined };
      if (c !== S.conv) return;
      const ne = msgEl(srvMsg, c.messages.length - 1); el.replaceWith(ne); if (srvMsg.err) anim.shake?.(ne); updGo(); scrollDown(true);
      status.usage = (await sj('/status').catch(() => status)).usage;
      return;
    }
    const m = { role: 'assistant', text: shown + queue };
    if (error && !m.text) { m.text = error; m.err = true; }
    else if (error) m.text += '\n\n— ' + error;
    if (usage) m.usage = usage;
    const sv = steps.filter(x => !x.prog).map(x => ({ label: x.label, ok: x.ok !== false }));
    if (sv.length) m.steps = sv;
    if (usedModel) m.model = usedModel;
    if (!m.text && sv.length && !error) m.text = 'Gata.';
    if (cut) m.text += '\n\n… (răspunsul a fost tăiat la limita de lungime)';
    if (aborted && !m.text) { el.remove(); updGo(); return; }
    if (aborted) m.text += ' …';
    c.messages.push(m);
    if (c !== S.conv) { await saveConv(c); return; }
    const ne = msgEl(m, c.messages.length - 1); el.replaceWith(ne); if (m.err) anim.shake?.(ne); updGo(); scrollDown(true);
    await saveConv(c);
    if (c === S.conv) { status.usage = (await sj('/status').catch(() => status)).usage; }
  }
  const body = opt.reattach ? null : JSON.stringify({ conv: c.id, title: c.title, model: c.model || status.model, messages: toApi(c.messages), actions: window.MZActions?.list() || [],
      apps: Object.values(APPS).filter(a => a.id !== 'asistent' && !a.url).map(a => ({ id: a.id, name: a.name })),
      screen: [...running.values()].filter(r => r.app.id !== 'asistent').map(r => r.app.name).slice(-3).join(', ') });
  const H = { 'x-mozaic': '1', 'content-type': 'application/json' };
  let pumping = false, tries = 0, follow = !!opt.reattach;
  try {
   // dacă legătura cade (ecran stins, rețea), ne reconectăm la aceeași lucrare de unde am rămas
   while (!gotDone && !ctl.signal.aborted) {
    const r = follow
      ? await fetch('/api/asistent/urmareste?conv=' + encodeURIComponent(c.id) + '&from=' + (lastN + 1), { signal: ctl.signal, headers: H, cache: 'no-store' })
      : await fetch('/api/asistent/chat', { method: 'POST', signal: ctl.signal, headers: H, body });
    if (follow && r.status === 404) { gone = true; break; }
    if (!follow && r.status === 409) { follow = true; continue; } // deja lucrează: ne atașăm
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch {} throw new Error(r.status === 401 ? 'Sesiunea a expirat.' : (j.error || 'Eroare ' + r.status)); }
    follow = true;
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    if (!pumping) { pumping = true; pump(); }
    try {
    for (;;) {
      const { value, done } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const line = chunk.split('\n').find(l => l.startsWith('data:')); if (!line) continue;
        let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
        if (typeof j.n === 'number') { if (j.n <= lastN) continue; lastN = j.n; }
        if (j.t === 'text') { if (!started) { started = true; bub.replaceChildren(); } queue += j.text; }
        else if (j.t === 'error') error = j.message;
        else if (j.t === 'cut') cut = true;
        else if (j.t === 'done') { usage = j.usage; if (j.model) usedModel = j.model; gotDone = true; srvMsg = j.saved ? j.message : null; }
        else if (j.t === 'tool') { const pg = steps.find(x => x.prog && x.ok == null); if (pg) pg.ok = true; steps.push({ id: j.id, label: j.label }); drawSteps(); }
        else if (j.t === 'tool_done') { const st = steps.find(x => x.id === j.id); if (st) { st.ok = j.ok; delete st.kb; } drawSteps(); }
        else if (j.t === 'progress') { const lab = j.think != null ? 'mă gândesc… (' + Math.round(j.think / 1000) + 'k)' : 'scriu codul… ' + Math.round(j.chars / 1024) + ' KB'; const st = steps.find(x => x.prog); if (st) st.label = lab; else steps.push({ id: 'p' + steps.length, prog: true, label: lab }); drawSteps(); }
        else if (j.t === 'action') { if (!j.ts || Date.now() - j.ts < 8000) onAction(j.action); else if (j.action?.type === 'app') window.MZCreatii?.reload(); }
        else if (j.t === 'background') toast('lucrare pornită în fundal: ' + j.title + ' — te anunț când e gata', 3500);
        else if (j.t === 'confirm') onConfirm(j);
        else if (j.t === 'plan') onPlan(j.items);
        else if (j.t === 'call') window.MZActions?.handle(j);
        else if (j.t === 'image') onImage(j);
        else if (j.t === 'confirm_done') { const cd = el.querySelector('.as-conf[data-id="' + j.id + '"]'); if (cd) cd.replaceChildren(h('p', { style: { margin: 0, color: 'var(--sub)' } }, j.ok ? 'aprobat' : 'refuzat')); }
        else if (j.t === 'model') { steps.push({ id: 'm' + steps.length, label: 'trec pe ' + j.name + ' (celălalt era ocupat)', ok: true }); drawSteps(); }
      }
    }
    } catch (e) { if (e.name === 'AbortError') throw e; }
    if (!gotDone && !ctl.signal.aborted) { if (++tries > 8) throw new Error('Failed to fetch'); await new Promise(z => setTimeout(z, Math.min(8000, 800 * tries))); }
   }
  } catch (e) { if (e.name !== 'AbortError') error = e.message === 'Failed to fetch' || /network|load failed/i.test(e.message) ? 'Nu pot ajunge la server. Verifică conexiunea și încearcă din nou.' : e.message; }
  if (!started && !error && !ctl.signal.aborted && !gotDone && !gone) error = 'Nu a venit niciun răspuns. Încearcă din nou.';
  netDone = true; if (ctl.signal.aborted) { shown += queue; queue = ''; }
  clearTimeout(timer); pump();
}

// ---------- voce ----------
function dictate() {
  if (S.rec) return stopDictate();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const r = new SR(); r.lang = 'ro-RO'; r.interimResults = true; r.continuous = true;
  const base = S.ta.value ? S.ta.value.replace(/\s*$/, ' ') : '';
  r.onresult = e => { let t = ''; for (const x of e.results) t += x[0].transcript; S.ta.value = base + t; autosize(); updGo(); };
  r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('microfonul nu e permis'); stopDictate(); };
  r.onend = () => stopDictate();
  try { r.start(); S.rec = r; S.micBtn.classList.add('rec'); vibrate?.(10); } catch { toast('nu pot porni microfonul'); }
}
function stopDictate() { const r = S.rec; S.rec = null; S.micBtn?.classList.remove('rec'); try { r?.stop(); } catch {} }
function plain(t) { return t.replace(/```[\s\S]*?```/g, ' (cod) ').replace(/[`*#_>]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'); }
function speak(t) {
  if (S.speaking) { stopSpeak(); return; }
  S.speaking = true;
  const txt = plain(t);
  if (window.mzSpeak) { try { const r = window.mzSpeak(txt, { lang: 'ro-RO' }); if (r && r.then) r.finally(() => { S.speaking = false; }); else setTimeout(() => { S.speaking = false; }, 500); } catch { S.speaking = false; } return; }
  if (!('speechSynthesis' in window)) { toast('citirea cu voce nu merge pe acest telefon'); S.speaking = false; return; }
  const u = new SpeechSynthesisUtterance(txt); u.lang = 'ro-RO';
  u.onend = u.onerror = () => { S.speaking = false; };
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function stopSpeak() { S.speaking = false; try { speechSynthesis.cancel(); window.mzSpeak?.stop?.(); } catch {} }

// ---------- înregistrare ----------
// ---------- asistentul rapid: din orice aplicație (apăsare lungă pe Start sau Ctrl+Spațiu) ----------
const QCSS = `
.aq-ov{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.35);display:flex;align-items:flex-end;justify-content:center;animation:aqF .18s}
@keyframes aqF{from{opacity:0}}
@keyframes aqU{from{transform:translateY(40px);opacity:0}}
.aq{width:100%;max-width:640px;max-height:78vh;display:flex;flex-direction:column;background:var(--bg,#111);color:var(--fg);border-top:3px solid var(--accent);box-shadow:0 -10px 40px rgba(0,0,0,.5);animation:aqU .22s ease-out;padding-bottom:env(safe-area-inset-bottom)}
.aq-h{display:flex;align-items:center;gap:8px;padding:10px 10px 4px 14px}
.aq-h .t{flex:1;min-width:0;font-size:20px;font-weight:300;display:flex;align-items:center;gap:8px}
.aq-h .t svg{width:20px;height:20px;color:var(--accent)}
.aq-h button{background:none;border:0;color:var(--fg);min-width:40px;height:40px;display:grid;place-items:center}
.aq-h button svg{width:20px;height:20px}
.aq-cx{display:flex;gap:6px;flex-wrap:wrap;padding:0 14px 6px}
.aq-cx span{font-size:12.5px;padding:3px 8px;border:1px solid var(--line);color:var(--sub);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aq-cx span.on{border-color:var(--accent);color:var(--fg)}
.aq-body{flex:1;overflow:auto;padding:0 14px;min-height:0}
.aq-body .as-m{margin:6px 0}
.aq-body .as-m.u .as-bub{margin-left:auto}
.aq-in{display:flex;gap:6px;align-items:flex-end;padding:8px 10px 10px}
.aq-in textarea{flex:1;resize:none;max-height:120px;font-size:16px}
.aq-in button{flex:none;width:44px;height:44px;border:0;background:none;color:var(--fg);display:grid;place-items:center}
.aq-in button.go{background:var(--accent);color:#fff}
.aq-in button svg{width:22px;height:22px}
.aq-in button.rec{color:#e51400}
.aq-sug{display:flex;gap:6px;overflow-x:auto;padding:2px 10px 0;scrollbar-width:none}
.aq-sug button{flex:none;border:1px solid var(--line);background:var(--panel);color:var(--fg);padding:7px 11px;font-size:13.5px}`;
P.expand = P.expand || '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>';
let quickOpen = null;
async function quick(prefill) {
  if (quickOpen) { quickOpen.ta.focus(); return; }
  if (!document.getElementById('aq-css')) document.head.append(h('style', { id: 'aq-css' }, QCSS));
  // starea o cerem în fundal: panoul apare imediat
  const stP = status ? Promise.resolve(status) : sj('/status').then(x => (status = x)).catch(() => null);
  const cx = window.MZActions?.context(true) || {};
  let useCx = !!(cx.selection || cx.app);
  const Q = { conv: null, busy: false, ctl: null };
  const body = h('div', { class: 'aq-body' });
  const ta = h('textarea', { class: 'field', rows: 1, placeholder: cx.selection ? 'ce fac cu textul selectat?' : cx.app ? 'întreabă sau cere ceva despre ' + cx.app + '…' : 'cere-mi orice: notiță, alarmă, muzică, o aplicație…',
    oninput: () => grow(),
    onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } if (e.key === 'Escape') close(); } });
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight + 2) + 'px'; };
  const goBtn = h('button', { class: 'go', 'aria-label': 'trimite', onclick: () => Q.busy ? stopQ() : go(), html: ic('send', '') });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  const mic = SR ? h('button', { 'aria-label': 'dictare', html: ic('mic', ''), onclick: () => {
    if (rec) { try { rec.stop(); } catch {} return; }
    rec = new SR(); rec.lang = 'ro-RO'; rec.interimResults = true;
    rec.onresult = e => { let t = ''; for (const x of e.results) t += x[0].transcript; ta.value = t; grow(); if (e.results[e.results.length - 1].isFinal) setTimeout(() => { if (ta.value.trim() && !Q.busy) go(); }, 400); };
    rec.onend = () => { rec = null; mic.classList.remove('rec'); };
    try { rec.start(); mic.classList.add('rec'); vibrate?.(10); } catch { rec = null; }
  } }) : null;
  const chips = h('div', { class: 'aq-cx' });
  const drawChips = () => chips.replaceChildren(
    ...(cx.app ? [h('span', { class: useCx ? 'on' : '', onclick: () => { useCx = !useCx; drawChips(); } }, (useCx ? '✓ ' : '') + 'din ' + cx.app)] : []),
    ...(cx.selection ? [h('span', { class: useCx ? 'on' : '' }, '„' + cx.selection.slice(0, 40) + (cx.selection.length > 40 ? '…' : '') + '”')] : []));
  drawChips();
  const sugg = cx.selection ? ['rezumă', 'tradu în engleză', 'corectează', 'explică'] : cx.app ? ['ce e pe ecran?', 'pune o notiță', 'pornește muzică', 'alarmă la 7:00'] : ['ce am de făcut azi?', 'pune o notiță', 'pornește muzică', 'fă-mi o aplicație'];
  const sug = h('div', { class: 'aq-sug' }, ...sugg.map(t => h('button', { onclick: () => { ta.value = t + (/notiță|aplicație/.test(t) ? ': ' : ''); ta.focus(); if (!/: $/.test(ta.value)) go(); } }, t)));
  const openFull = () => { const id = Q.conv?.id; close(); if (id) openApp('asistent', { conv: id }); else openApp('asistent'); };
  const panel = h('div', { class: 'aq', onclick: e => e.stopPropagation() },
    h('div', { class: 'aq-h' }, h('div', { class: 't', html: ic('spark', '') + '<span>asistent</span>' }),
      h('button', { 'aria-label': 'conversație vocală', onclick: () => { close(); window.MZVoce?.open(); }, html: ic('casti', '') }),
      h('button', { 'aria-label': 'deschide în asistent', onclick: openFull, html: ic('expand', '') }),
      h('button', { 'aria-label': 'închide', onclick: () => close(), html: ic('x', '') })),
    chips, body, sug, h('div', { class: 'aq-in' }, ta, mic, goBtn));
  const ov = h('div', { class: 'aq-ov', onclick: () => close() }, panel);
  document.body.append(ov);
  const close = () => { try { rec?.stop(); } catch {} if (Q.busy) { Q.detach = true; Q.ctl?.abort(); toast('asistentul lucrează mai departe — te anunț când termină', 3000); } ov.remove(); quickOpen = null; };
  quickOpen = { ta, close };
  if (prefill) ta.value = prefill;
  setTimeout(() => ta.focus(), 60);
  const stopQ = () => { if (Q.conv) sj('/stop', { conv: Q.conv.id }).catch(() => {}); };
  const upd = () => { goBtn.innerHTML = ic(Q.busy ? 'stopsq' : 'send', ''); };
  async function go() {
    const text = ta.value.trim(); if (!text || Q.busy) return;
    if (!(await stP)?.ready) { close(); openApp('asistent'); return; }
    sug.remove();
    if (!S.indexLoaded) await loadIndex().catch(() => {});
    if (!Q.conv) Q.conv = { id: 'c-' + uid(), title: text.replace(/\s+/g, ' ').slice(0, 48), model: status.model, created: Date.now(), updated: Date.now(), messages: [] };
    const c = Q.conv;
    c.messages.push({ role: 'user', text: useCx && cx.selection && c.messages.length === 0 ? text + '\n\n„' + cx.selection.slice(0, 3000) + '”' : text });
    body.append(msgEl({ role: 'user', text }));
    ta.value = ''; grow();
    await saveConv(c);
    const el = h('div', { class: 'as-m a' }), stepsEl = h('div', { class: 'as-steps2' }), bub = h('div', { class: 'as-bub' }, h('div', { class: 'dots' }, h('i'), h('i'), h('i')));
    el.append(stepsEl, bub); body.append(el); body.scrollTop = body.scrollHeight;
    const steps = []; let text2 = '', err = null, final = null;
    // comenzi simple (alarmă, minutar, muzică, notiță, ora): direct, fără model
    const fast = !useCx && window.MZFast?.(text);
    if (fast) {
      let out; try { out = await fast.run(); } catch (e) { out = 'Eroare: ' + e.message; }
      out = String(out || 'Gata.').replace(/^Eroare: /, 'Nu am putut: ');
      const m = { role: 'assistant', text: out, steps: [{ label: '⚡ ' + fast.label, ok: !/^Nu am putut/.test(out) }], model: 'rapid' };
      el.replaceWith(msgEl(m, c.messages.length)); c.messages.push(m); saveConv(c).catch(() => {}); body.scrollTop = body.scrollHeight;
      return;
    }
    const drawSteps = () => stepsList(stepsEl, steps, st => h('div', { class: 'as-step ' + (st.ok == null ? 'run' : st.ok ? 'ok' : 'bad') }, h('i', {}, st.ok == null ? '' : st.ok ? '✓' : '×'), st.label));
    Q.busy = true; upd(); const ctl = Q.ctl = new AbortController(); Q.detach = false;
    try {
      const r = await fetch('/api/asistent/chat', { method: 'POST', signal: ctl.signal, headers: { 'x-mozaic': '1', 'content-type': 'application/json' }, body: JSON.stringify({
        conv: c.id, title: c.title, model: status.model, messages: toApi(c.messages), actions: window.MZActions?.list() || [],
        context: useCx ? { app: cx.app, selection: cx.selection, text: cx.text } : null,
        apps: Object.values(APPS).filter(a => a.id !== 'asistent' && !a.url).map(a => ({ id: a.id, name: a.name })) }) });
      if (!r.ok) { let j = {}; try { j = await r.json(); } catch {} throw new Error(j.error || 'Eroare ' + r.status); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, i).split('\n').find(l => l.startsWith('data:')); buf = buf.slice(i + 2); if (!line) continue;
          let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
          if (j.t === 'text') { text2 += j.text; bub.replaceChildren(md(text2, true)); body.scrollTop = body.scrollHeight; }
          else if (j.t === 'tool') { steps.push({ id: j.id, label: j.label }); drawSteps(); }
          else if (j.t === 'tool_done') { const st = steps.find(x => x.id === j.id); if (st) st.ok = j.ok; drawSteps(); }
          else if (j.t === 'call') window.MZActions?.handle(j);
          else if (j.t === 'action') { const a = j.action; if (a.type === 'open' && APPS[a.id]) { close(); openApp(a.id); } else if (a.type === 'app') { window.MZCreatii?.created(a.id, a.nou); } else if (a.type === 'look') { if (a.tema) { prefs.light = a.tema === 'luminoasa'; savePrefs(); applyPrefs?.(); } if (a.stil && window.MZFluent) MZFluent.setStyle(a.stil === 'fluent' ? 'fluent' : 'classic'); } }
          else if (j.t === 'background') toast('lucrare pornită în fundal: ' + j.title, 3500);
          else if (j.t === 'confirm') { const card = h('div', { class: 'as-conf' }, h('p', {}, j.text)); const ans = ok => { card.replaceChildren(h('p', { style: { margin: 0, color: 'var(--sub)' } }, ok ? 'aprobat' : 'refuzat')); api('/asistent/confirm', { json: { id: j.id, ok } }).catch(() => {}); }; card.append(h('div', { class: 'row' }, h('button', { class: 'btn acc', onclick: () => ans(true) }, 'da'), h('button', { class: 'btn', onclick: () => ans(false) }, 'nu'))); stepsEl.after(card); vibrate?.(20); }
          else if (j.t === 'progress') { const lab = j.think != null ? 'mă gândesc…' : 'scriu codul… ' + Math.round(j.chars / 1024) + ' KB'; const st = steps.find(x => x.prog); if (st) st.label = lab; else steps.push({ id: 'p', prog: true, label: lab }); drawSteps(); }
          else if (j.t === 'plan') { const pd = j.items.filter(x => x.gata).length; const st = steps.find(x => x.plan); if (st) st.label = 'plan ' + pd + '/' + j.items.length; else steps.push({ id: 'pl', plan: true, ok: true, label: 'plan ' + pd + '/' + j.items.length }); drawSteps(); }
          else if (j.t === 'error') err = j.message;
          else if (j.t === 'done') final = j.saved ? j.message : null;
        }
      }
    } catch (e) { if (e.name !== 'AbortError') err = e.message; }
    Q.busy = false; Q.ctl = null; if (!ov.isConnected) return;
    upd();
    if (final) { c.messages.push(final); S.index[c.id] = { title: c.title, updated: Date.now(), n: c.messages.length, last: lastText(c) }; el.replaceWith(msgEl(final, -1)); }
    else if (!Q.detach) { bub.replaceChildren(document.createTextNode(err || text2 || 'Nu a venit niciun răspuns.')); }
    body.scrollTop = body.scrollHeight; ta.focus();
  }
  if (prefill && /\S/.test(prefill)) go();
}
window.MZQuick = quick;
// o singură dată: Asistentul devine placa mare din capul ecranului de start
(function pinHub() {
  if (!window.ME || !prefsSynced) return setTimeout(pinHub, 1500);
  if (prefs.asHub) return;
  prefs.asHub = 1;
  const list = tileList(); const k = list.findIndex(t => t.id === 'asistent' && !t.path);
  const t = k >= 0 ? list.splice(k, 1)[0] : { id: 'asistent' };
  t.size = 'l'; list.unshift(t); prefs.tiles = list; savePrefs(); buildStart();
})();
// punte pentru modul vocal (lib/vorbeste.js)
(window.MZ_ACTIONS ||= []).push({ k: 'ce poate face asistentul abilități ajutor ai', icon: 'spark', t1: 'ce poate face asistentul', t2: 'toate abilitățile, cu exemple', run: () => { openApp('asistent'); setTimeout(capsView, 400); } });
window.MZAsist = { capsView, S, saveConv, loadIndex, toApi, uid, lastText, openConvById, status: async () => status?.ready ? status : (status = await sj('/status').catch(() => null)), apps: () => Object.values(APPS).filter(a => a.id !== 'asistent' && !a.url).map(a => ({ id: a.id, name: a.name })) };
// Ctrl/⌘ + Spațiu pe tastatură → asistentul rapid
(() => {
  // apăsarea lungă pe Start deschide paleta de comenzi (centru.js), care are intrarea „întreabă asistentul”
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.code === 'Space') { e.preventDefault(); if (quickOpen) quickOpen.close(); else quick(); } });
})();

// link „/#asistent=<conversație>” (din notificări)
const deep = u => { const m = String(u || '').match(/#asistent=(c-[a-z0-9]+)/); if (!m) return false; const go = () => window.ME ? openApp('asistent', { conv: m[1] }) : setTimeout(go, 600); go(); return true; };
if (deep(location.hash)) history.replaceState(null, '', location.pathname + location.search);
addEventListener('hashchange', () => { if (deep(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.t === 'open') deep(e.data.url); });

register({
  id: 'asistent', name: 'Asistent', icon: 'spark', color: '#6a00ff',
  build,
  show(el, st, arg) {
    const text = typeof arg === 'string' ? arg : arg && arg.text;
    if (arg && arg.conv) { // deschis din notificare: mergem direct la conversație
      refresh().then(() => { if (!status?.ready) return; if (S.conv?.id === arg.conv && S.view === 'chat') return; if (S.busy) { S.detach = true; S.ctl?.abort(); } openConvById(arg.conv); });
      return;
    }
    refresh().then(() => {
      if (!text || S.busy || !status?.ready) return;
      newChat(); setInput(text);
      if (arg.send || arg.ask) setTimeout(() => send(), 250);
    });
  },
  hide() { stopDictate(); stopSpeak(); },
  kill() { S.detach = true; S.ctl?.abort(); stopDictate(); stopSpeak(); },
  async live(L) {
    let s = null; try { s = await sj('/status'); } catch { return; }
    const badge = L.tile.querySelector('.badge'); if (badge) badge.textContent = '';
    L.hasBack = false;
    if (!s.ready) {
      L.front.replaceChildren(h('div', { class: 'as-tl', style: { padding: '10px 10px 30px', alignItems: 'flex-start', textAlign: 'left' } }, h('div', { class: 'small' }, 'asistent'), h('div', { class: 'mid clip' }, 'pune o cheie AI și vorbește cu asistentul')));
      return;
    }
    // ce lucrează acum (rutine, lucrări în fundal)
    let jobs = []; try { jobs = (await sj('/lucrari')).jobs || []; } catch { /* nimic */ }
    if (badge) badge.textContent = jobs.length || '';
    if (L.size === 's') return;
    const big = L.tile._t?.size === 'l', wide = L.size === 'w';
    // briefing-ul „acasă”: serverul îl ține 30 min; aici îl cerem cel mult o dată la 10 min
    const T = window.__asHub ||= { t: 0, d: null };
    if (wide && Date.now() - T.t > 600000) { T.t = Date.now(); sj('/acasa').then(d => { T.d = d; L._sig = ''; this.live(L); }).catch(() => {}); }
    const d = T.d;
    const sig = [L.size, big, jobs.map(j => j.conv + j.last).join(), d && d.salut].join('|');
    if (L._sig === sig) return; L._sig = sig;
    const stop = e => { e.stopPropagation(); e.preventDefault(); vibrate?.(8); };
    const btn = (icon, label, run, cls = '') => h('button', { class: 'as-wb ' + cls, 'aria-label': label, onpointerdown: e => e.stopPropagation(), onclick: e => { stop(e); run(); } }, h('span', { html: ic(icon, '') }), label ? h('span', {}, label) : null);
    const mic = btn('mic', wide ? 'vorbește' : '', () => window.MZVoce ? MZVoce.open({}) : openApp('asistent'), 'mic');
    const askB = btn('spark', 'întreabă', () => window.MZQuick ? MZQuick() : openApp('asistent'));
    const job = jobs[0] ? h('div', { class: 'job' }, h('i'), (jobs.length > 1 ? jobs.length + ' lucrări · ' : 'lucrez: ') + (jobs[0].last || jobs[0].title || '…')) : null;
    if (!wide) {
      L.front.replaceChildren(h('div', { class: 'as-hub' }, h('div', { class: 'small' }, 'asistent'), h('div', { class: 'hi', style: { flex: 1 } }, jobs.length ? 'lucrez…' : 'te ascult'), h('div', { class: 'bar' }, mic, askB)));
      return;
    }
    const pts = (d?.puncte || []).slice(0, big ? 4 : 2);
    const prs = big ? (d?.propuneri || []).slice(0, 2).map(p => h('button', { onpointerdown: e => e.stopPropagation(), onclick: e => { stop(e); openApp('asistent', { text: p.prompt, send: true }); } }, h('span', { html: ic('spark', '') }), p.titlu)) : [];
    L.front.replaceChildren(h('div', { class: 'as-hub' },
      h('div', { class: 'hi clip', style: { WebkitLineClamp: 1 } }, d?.salut || 'Salut! Cu ce te ajut?'),
      job,
      h('div', { class: 'pts' }, ...(pts.length ? pts.map(p => h('div', {}, p)) : [h('div', {}, d ? 'Nimic urgent azi.' : 'pregătesc rezumatul zilei…')])),
      prs.length ? h('div', { class: 'prs' }, ...prs) : null,
      h('div', { class: 'bar' }, mic, askB, big ? btn('list', '', () => openApp('asistent')) : null)));
  },
});
})();
