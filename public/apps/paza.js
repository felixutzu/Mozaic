'use strict';
// Mozaic — trei aplicații Metro: Coș (fișiere șterse și versiuni), Securitate și Scanner (PDF din fotografii).
(() => {
  // ---------- iconițe suplimentare ----------
  Object.assign(P, {
    shield: '<path d="M12 2.5l8 3v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10v-6z"/><path d="M8.5 12.2l2.4 2.4 4.6-4.8"/>',
    scan: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M7 12h10"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    tablet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M11 18h2"/>',
  });

  // ---------- stiluri ----------
  const CSS = `
@keyframes pzIn{from{opacity:0;transform:translateX(36px)}to{opacity:1;transform:none}}
@keyframes pzPop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.06);opacity:1}100%{transform:none}}
@keyframes pzShake{0%,100%{transform:none}20%{transform:translateX(-9px)}40%{transform:translateX(9px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}
@keyframes pzPulse{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes pzBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
@keyframes pzDot{0%,80%,100%{transform:scale(.35);opacity:.25}40%{transform:scale(1);opacity:1}}
@keyframes pzSweep{from{top:0}to{top:100%}}
.dots{display:flex;justify-content:center;gap:12px;padding:30px 0}
.dots i{width:12px;height:12px;background:var(--accent);animation:pzDot 1.2s infinite ease-in-out}
.dots i:nth-child(2){animation-delay:.12s}.dots i:nth-child(3){animation-delay:.24s}
.dots i:nth-child(4){animation-delay:.36s}.dots i:nth-child(5){animation-delay:.48s}
.pz-t1{font-size:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pz-t2{font-size:13px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.pz-tx{min-width:0;flex:1}
.pz-big{font-size:58px;font-weight:200;line-height:1;font-variant-numeric:tabular-nums}
.pz-thead{padding:6px 0 14px;border-bottom:1px solid var(--line);margin-bottom:6px;display:grid;gap:6px}
.pz-list{display:grid}
.pz-empty-note{color:var(--sub)}
/* glisare pe rânduri */
.pz-sw{position:relative;overflow:hidden;background:var(--bg)}
.pz-sw .pz-bg{position:absolute;inset:0;display:flex;align-items:center;padding:0 22px;font-size:20px;font-weight:300;opacity:0;transition:opacity .15s;text-transform:lowercase;color:#fff}
.pz-sw .pz-ok{background:#1e7145;justify-content:flex-start}
.pz-sw .pz-del{background:#e51400;justify-content:flex-end}
.pz-sw[data-side=ok] .pz-ok,.pz-sw[data-side=del] .pz-del{opacity:1}
.pz-row{position:relative;background:var(--bg);touch-action:pan-y;transition:transform .3s cubic-bezier(.2,.8,.2,1);width:100%;padding:10px 0;display:flex;align-items:center;gap:14px;text-align:left}
.pz-row:active{opacity:.75}
.pz-sz{font-size:14px;color:var(--sub);font-variant-numeric:tabular-nums;flex:none}
.pz-vrow{width:100%;background:none}
/* mașina timpului */
.pz-tm-body{flex:1;min-height:0;display:flex;flex-direction:column;gap:12px;padding:6px 20px 16px;overflow:hidden}
.pz-tm-stage{position:relative;flex:none;height:44vh;min-height:250px;perspective:900px;touch-action:pan-y;user-select:none;-webkit-user-select:none}
.pz-tm-stage.snap .pz-card{transition:transform .38s cubic-bezier(.2,.8,.2,1),opacity .38s}
.pz-card{position:absolute;left:50%;top:50%;width:60%;max-width:250px;aspect-ratio:3/4;background:var(--panel);box-shadow:0 22px 50px rgba(0,0,0,.65);border-top:4px solid var(--accent);padding:16px;display:flex;flex-direction:column;justify-content:space-between;will-change:transform}
.pz-cd{font-size:38px;font-weight:200;line-height:1.05}
.pz-cy{font-size:20px;font-weight:300;font-variant-numeric:tabular-nums}
.pz-tm-info{font-size:14px;text-align:center}
.pz-tm-prev{flex:none;height:26vh;overflow:auto;background:var(--panel);padding:12px}
.pz-tm-prev pre{font-family:ui-monospace,Consolas,monospace;font-size:13px;line-height:1.45;white-space:pre-wrap;word-break:break-word}
.pz-tm-prev img{display:block;max-width:100%;max-height:100%;margin:auto;object-fit:contain}
.pz-tm-x{position:absolute;right:14px;top:30px;z-index:3}
.pz-tm-body .btn{flex:none}
/* securitate */
.pz-stop{display:flex;align-items:center;gap:20px;padding:4px 20px 6px;flex:none}
.pz-shield{width:116px;height:116px;flex:none;display:grid;place-items:center;background:#1e7145;color:#fff;animation:pzBreathe 3.2s ease-in-out infinite;transition:background .6s,color .6s}
.pz-shield.warn{background:#e6b800;color:#1a1a1a}
.pz-shield svg{width:66px;height:66px}
.pz-sbig{font-size:40px;font-weight:300;line-height:1.05}
.pz-ssub{font-size:14px;color:var(--sub);margin-top:4px}
.pz-dev{padding:12px 0}
.pz-dic{width:62px;height:62px;flex:none;background:var(--panel);display:grid;place-items:center}
.pz-dic svg{width:34px;height:34px}
.pz-dev.me .pz-dic{background:var(--accent);color:#fff}
.pz-tag{font-size:13px;color:var(--accent);margin-top:2px}
.pz-x{width:44px;height:44px;flex:none}
.pz-x svg{width:18px;height:18px}
.pz-tl{position:relative}
.pz-tl::before{content:'';position:absolute;left:19px;top:20px;bottom:20px;width:2px;background:var(--line)}
.pz-ev{display:flex;align-items:center;gap:14px;padding:8px 0;position:relative}
.pz-ei{width:40px;height:40px;flex:none;display:grid;place-items:center;position:relative;z-index:1}
.pz-ei svg{width:20px;height:20px;color:#fff}
.pz-sh{font-size:14px;color:var(--sub);margin:4px 0 10px}
.pz-bars{display:flex;gap:6px;height:228px}
.pz-col{flex:1;min-width:44px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;background:none}
.pz-num{font-size:14px;color:var(--sub);font-variant-numeric:tabular-nums;min-height:18px}
.pz-bw{width:100%;height:160px;display:flex;align-items:flex-end}
.pz-bar{width:100%;height:0;background:var(--accent);opacity:.5;transition:height .8s cubic-bezier(.2,.8,.2,1),opacity .2s}
.pz-col.on .pz-bar{opacity:1}
.pz-day{font-size:13px;color:var(--sub)}
.pz-col.on .pz-day{color:var(--fg)}
.pz-ips{display:grid;margin-top:12px}
.pz-ip{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--line);font-size:18px;font-variant-numeric:tabular-nums}
.pz-ipn{font-weight:300;font-size:22px}
.pz-askdev{display:flex;align-items:center;gap:14px}
.pz-code{display:flex;justify-content:center;gap:8px}
.pz-cell{width:46px;height:60px;border-bottom:2px solid var(--line);display:grid;place-items:center;font-size:38px;font-weight:300;font-variant-numeric:tabular-nums}
.pz-cell.on{border-color:var(--accent)}
.pz-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.pz-key{height:64px;background:var(--bg);font-size:30px;font-weight:300;display:grid;place-items:center}
.pz-key svg{width:26px;height:26px}
.pz-key:active{background:var(--accent);color:#fff}
.pz-msg{font-size:15px;color:var(--sub);text-align:center;min-height:20px}
.pz-okbox{display:grid;justify-items:center;gap:14px;padding:10px 0}
.pz-okbox .pz-shield{width:150px;height:150px}
.pz-okbox .pz-shield svg{width:90px;height:90px}
.pz-lshield{width:72px;height:72px;display:grid;place-items:center;background:rgba(0,0,0,.18);color:#fff}
.pz-lshield.warn{background:#e6b800;color:#1a1a1a}
.pz-lshield svg{width:56px;height:56px}
/* scanner */
.pz-sgrid{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding-bottom:12px}
.pz-plate{grid-column:1/-1;height:124px;background:var(--accent);color:#fff;display:flex;align-items:center;gap:18px;padding:0 22px;text-align:left;box-shadow:0 10px 26px rgba(0,0,0,.45)}
.pz-plate:active{filter:brightness(.85)}
.pz-pico{width:58px;height:58px;flex:none;display:grid;place-items:center;border:2px solid #fff;border-radius:50%}
.pz-pico svg{width:28px;height:28px}
.pz-pt{font-size:30px;font-weight:300;text-transform:lowercase;line-height:1.1}
.pz-ps{font-size:14px;opacity:.85}
.pz-tile{position:relative;aspect-ratio:3/4;background:var(--panel);box-shadow:0 10px 24px rgba(0,0,0,.6);overflow:hidden;touch-action:pan-y;display:flex;align-items:center;justify-content:center;transition:box-shadow .2s}
.pz-tile img{width:100%;height:100%;object-fit:contain;display:block}
.pz-tile.lift{z-index:4;box-shadow:0 22px 46px rgba(0,0,0,.85)}
.pz-tile.over{outline:3px solid var(--accent);outline-offset:-3px}
.pz-cap{position:absolute;left:0;right:0;bottom:0;padding:6px 10px;font-size:14px;background:rgba(0,0,0,.55);color:#fff}
.pz-full .es-t{color:var(--fg)}
.pz-full{grid-column:1/-1;color:var(--sub);font-size:18px;font-weight:300;padding:24px 0}
.pz-scn .app-title{padding-right:70px}
.pz-fold{position:absolute;top:36px;right:18px;width:50px;height:50px;background:var(--accent);color:#fff;display:grid;place-items:center;z-index:2}
.pz-fold svg{width:26px;height:26px}
.pz-ed-body{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:14px;padding:6px 20px 16px}
.pz-ed-stage{position:relative;flex:none;display:flex;justify-content:center;align-items:center;height:44vh;background:#0c0c0c}
.pz-ed-wrap{position:relative;overflow:visible}
.pz-ed-wrap canvas{position:absolute;left:0;top:0}
.pz-crect{position:absolute;border:2px solid var(--accent);box-shadow:0 0 0 999px rgba(0,0,0,.55);pointer-events:none}
.pz-hd{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;background:var(--accent);border:3px solid #fff;touch-action:none;z-index:2}
.pz-loupe{position:absolute;width:104px;height:104px;border:2px solid #fff;background-repeat:no-repeat;box-shadow:0 8px 24px rgba(0,0,0,.7);pointer-events:none;z-index:5}
.pz-tools{display:flex;gap:10px}
.pz-tool{flex:1;min-height:58px;display:grid;justify-items:center;align-content:center;gap:4px;font-size:13px;background:var(--panel);text-transform:lowercase}
.pz-tool svg{width:22px;height:22px}
.pz-tool.on{background:var(--accent);color:#fff}
.pz-seg{display:flex}
.pz-segb{flex:1;min-height:48px;background:var(--panel);font-size:17px;font-weight:300;text-transform:lowercase}
.pz-segb.on{background:var(--fg);color:var(--bg)}
.pz-foot{display:flex;gap:10px;padding:10px 20px calc(16px + var(--safe-b))}
.pz-foot .btn{flex:1;min-height:50px}
.pz-scanl{align-items:stretch}
.pz-scan{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#000;margin:20px}
.pz-scan img{max-width:100%;max-height:100%;object-fit:contain}
.pz-line{position:absolute;left:0;right:0;height:4px;background:var(--accent);box-shadow:0 0 22px 4px var(--accent);animation:pzSweep 1.2s linear infinite}
.pz-scan-t{position:absolute;left:0;right:0;bottom:12px;text-align:center;font-size:16px;font-weight:300}
.pz-tact{pointer-events:auto;display:flex;justify-content:space-between;align-items:center;gap:12px}
.pz-tbtn{background:#fff;color:var(--accent);padding:8px 14px;font-size:15px;font-weight:600;min-height:40px}
`;
  document.head.append(h('style', { id: 'pz-css' }, CSS));
  document.head.append(h('style', {}, `
.tile .pzw-b{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:grid;place-items:center;flex:none;transition:transform .12s}
.tile .pzw-b:active{transform:scale(.88)}.tile .pzw-b svg{width:20px;height:20px}
.tile .pzw-r{display:flex;align-items:center;gap:8px;min-height:44px;width:100%;text-align:left;color:#fff;font-size:15px;font-weight:300;overflow:hidden;white-space:nowrap;border-bottom:1px solid rgba(255,255,255,.18)}
.tile .pzw-r:last-child{border-bottom:0}.tile .pzw-r>span{flex:1;overflow:hidden;text-overflow:ellipsis;min-width:0}.tile .pzw-r em{font-style:normal;font-size:12px;opacity:.85;flex:none}
.tile .pzw-r i.d{width:9px;height:9px;border-radius:50%;flex:none;background:#7CFC00}.tile .pzw-r i.d.bad{background:#ff4d4d}.tile .pzw-r i.d.warn{background:#ffd23f}
.tile .pzw-top{display:flex;align-items:center;justify-content:space-between;min-height:40px;padding-left:2px;font-size:13px}
`));
  const wFace = 'align-items:stretch;justify-content:flex-start;padding:6px 8px 24px 10px;text-align:left';

  // ---------- animații (locale, cu numele din APPS.md) ----------
  const play = (el, val) => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = val; };
  const anim = {
    stagger(root, step = 42) {
      [...root.children].forEach((c, i) => {
        c.style.animation = 'pzIn .42s cubic-bezier(.2,.8,.2,1) both';
        c.style.animationDelay = Math.min(i * step, 520) + 'ms';
      });
    },
    pop: el => play(el, 'pzPop .42s cubic-bezier(.2,.8,.2,1)'),
    shake: el => play(el, 'pzShake .42s'),
    pulse: el => play(el, 'pzPulse .6s ease-out'),
    count(el, a, b, ms = 900, fmt = v => Math.round(v)) {
      const tok = (el._ct = {});
      const t0 = performance.now();
      const step = now => {
        if (el._ct !== tok) return;
        const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(a + (b - a) * e);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
  };

  // ---------- utilitare comune ----------
  const DAY = 864e5;
  const p2 = n => String(n).padStart(2, '0');
  const enc = encodeURIComponent;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const dots = () => h('div', { class: 'dots' }, h('i'), h('i'), h('i'), h('i'), h('i'));
  const DAYS_S = ['du', 'lu', 'ma', 'mi', 'jo', 'vi', 'sâ'];
  const pzAgo = t => {
    if (!t) return '';
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'acum o clipă';
    if (m < 60) return `acum ${m} min`;
    const hr = Math.floor(m / 60);
    if (hr < 24) return `acum ${hr} h`;
    const d = Math.floor(hr / 24);
    return `acum ${d} ${d === 1 ? 'zi' : 'zile'}`;
  };
  const pzDate = t => { const d = new Date(t); return `${d.getDate()} ${LUNI[d.getMonth()].slice(0, 3)} · ${hm(d)}`; };
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const devName = ua => {
    if (!ua) return 'dispozitiv necunoscut';
    let os = 'dispozitiv';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone/.test(ua)) os = 'iPhone';
    else if (/iPad/.test(ua)) os = 'iPad';
    else if (/Windows/.test(ua)) os = 'Windows';
    else if (/Macintosh|Mac OS/.test(ua)) os = 'Mac';
    else if (/CrOS/.test(ua)) os = 'ChromeOS';
    else if (/Linux/.test(ua)) os = 'Linux';
    let br = 'browser';
    if (/Edg\//.test(ua)) br = 'Edge';
    else if (/OPR\/|Opera/.test(ua)) br = 'Opera';
    else if (/Firefox\/|FxiOS/.test(ua)) br = 'Firefox';
    else if (/Chrome\/|CriOS/.test(ua)) br = 'Chrome';
    else if (/Safari\//.test(ua)) br = 'Safari';
    return `${os} · ${br}`;
  };
  const devKind = ua => {
    if (/iPad|Tablet/i.test(ua || '') || (/Android/i.test(ua || '') && !/Mobile/i.test(ua))) return 'tablet';
    if (/iPhone|Mobile|Android/i.test(ua || '')) return 'phone';
    return 'monitor';
  };
  const shieldSvg = warn => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M12 2.5l8 3v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10v-6z"/>${warn ? '<path d="M12 7.5v6M12 16.8v.2" stroke-width="2.4"/>' : '<path d="M8.4 12.3l2.5 2.5 4.7-4.9"/>'}</svg>`;

  // strânge un rând din listă cu animație de micșorare
  function collapse(w) {
    if (!w) return Promise.resolve();
    const hh = w.offsetHeight;
    return new Promise(res => {
      const a = w.animate([{ height: hh + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => { w.remove(); res(); };
    });
  }

  // glisare pe rând: o.right / o.left = acțiuni (async, întorc true dacă rândul a fost scos), o.tap = atingere
  function swipeRow(wrap, row, o) {
    let x0 = 0, dx = 0, on = false, moved = false, id = 0;
    const W = () => wrap.clientWidth || 320;
    const snap = () => { row.style.transition = ''; row.style.transform = ''; wrap.dataset.side = ''; };
    row.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      on = true; moved = false; dx = 0; x0 = e.clientX; id = e.pointerId;
      row.style.transition = 'none';
    });
    row.addEventListener('pointermove', e => {
      if (!on) return;
      const d = e.clientX - x0;
      if (!moved) {
        if (Math.abs(d) < 8) return;
        moved = true;
        try { row.setPointerCapture(id); } catch (_) { /* ignorat */ }
      }
      dx = d;
      if ((dx > 0 && !o.right) || (dx < 0 && !o.left)) dx *= 0.25;
      row.style.transform = `translateX(${dx}px)`;
      wrap.dataset.side = dx > 8 ? 'ok' : dx < -8 ? 'del' : '';
    });
    const fly = (dir, fn) => {
      row.style.transition = '';
      row.style.transform = `translateX(${dir * W()}px)`;
      setTimeout(async () => {
        let ok = false;
        try { ok = await fn(); } catch (_) { ok = false; }
        if (!ok) snap();
      }, 200);
    };
    const end = () => {
      if (!on) return;
      on = false;
      if (!moved) { row.style.transition = ''; return; }
      const th = Math.min(120, W() * 0.3);
      if (dx > th && o.right) return fly(1, o.right);
      if (dx < -th && o.left) return fly(-1, o.left);
      snap();
    };
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
    row.addEventListener('click', () => { if (!moved) o.tap?.(); });
  }

  // =====================================================================
  // 1) Coș
  // =====================================================================
  const cosTotal = st => st.trash.reduce((a, it) => a + (it.size || 0), 0);

  function cosHead(st) {
    const tot = cosTotal(st), n = st.trash.length;
    anim.count(st.totEl, st.shown || 0, tot, 900, v => size(Math.round(v)));
    st.shown = tot;
    st.cntEl.textContent = n ? `${n} ${n === 1 ? 'element' : 'elemente'} în coș` : 'coșul e gol';
  }

  function cosRender(st) {
    cosHead(st);
    st.list.replaceChildren();
    if (!st.trash.length) { st.list.append(emptyState({ icon: 'trash', color: '#008a00', title: 'coșul e curat', text: 'fișierele șterse stau aici o vreme, ca să le poți recupera dacă te răzgândești.' })); return; }
    for (const it of st.trash) st.list.append(cosRow(st, it));
    anim.stagger(st.list);
  }

  function cosRow(st, it) {
    const row = h('div', { class: 'item pz-row' },
      h('div', { class: 'sq', html: ic(kindIcon(kindOf(it.name)), '') }),
      h('div', { class: 'pz-tx' },
        h('div', { class: 'pz-t1' }, it.name),
        h('div', { class: 'pz-t2' }, `din ${it.dir || '/'} · ${pzAgo(it.t)}`)),
      h('div', { class: 'pz-sz' }, size(it.size)));
    const wrap = h('div', { class: 'pz-sw' }, h('div', { class: 'pz-bg pz-ok' }, 'restaurează'), h('div', { class: 'pz-bg pz-del' }, 'șterge'), row);
    it._wrap = wrap;
    swipeRow(wrap, row, {
      right: () => cosRestore(st, it),
      left: () => cosPurge(st, it),
      tap: () => sheet(it.name, [
        { label: 'restaurează', run: () => cosRestore(st, it) },
        { label: 'șterge definitiv', danger: true, run: () => cosPurge(st, it) },
      ]),
    });
    return wrap;
  }

  async function cosGone(st, it, msg) {
    st.trash = st.trash.filter(x => x !== it);
    await collapse(it._wrap);
    if (st.trash.length) cosHead(st); else cosRender(st);
    toast(msg);
    return true;
  }

  async function cosRestore(st, it) {
    try { await api('/trash/restore', { json: { id: it.id } }); } catch (e) { toast(e.message); return false; }
    return cosGone(st, it, 'restaurat în ' + (it.dir || '/'));
  }

  async function cosPurge(st, it) {
    if (!await confirmBox('Ștergi definitiv?', `„${it.name}” nu mai poate fi recuperat.`, 'șterge')) return false;
    try { await api('/trash/delete', { json: { id: it.id } }); } catch (e) { toast(e.message); return false; }
    return cosGone(st, it, 'șters definitiv');
  }

  async function cosEmpty(st) {
    const n = st.trash.length;
    if (!n) return toast('coșul e deja gol');
    if (!await confirmBox('Golești coșul?', `${n} ${n === 1 ? 'element se șterge' : 'elemente se șterg'} definitiv.`, 'golește')) return;
    const rows = [...st.list.querySelectorAll('.pz-sw')];
    const anims = rows.map((w, i) => w.animate(
      [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(160px)', opacity: 0 }],
      { duration: 420, delay: i * 70, easing: 'cubic-bezier(.5,0,1,.6)', fill: 'forwards' }));
    const req = api('/trash/delete', { json: { all: true } });
    try {
      await Promise.all([req, ...anims.map(a => a.finished)]);
    } catch (e) {
      anims.forEach(a => a.cancel());
      return toast(e.message);
    }
    st.trash = [];
    cosRender(st);
    toast('coșul a fost golit');
  }

  async function cosLoad(st) {
    if (!st.loaded) st.list.replaceChildren(dots());
    try { st.trash = (await api('/trash')).items || []; st.loaded = true; }
    catch (e) { toast(e.message); }
    cosRender(st);
  }

  async function cosVers(st) {
    st.vlist.replaceChildren(dots());
    try { st.vers = (await api('/versions/all')).items || []; }
    catch (e) { toast(e.message); st.vers = []; }
    st.vlist.replaceChildren();
    if (!st.vers.length) { st.vlist.append(emptyState({ icon: 'clock', color: '#1ba1e2', title: 'nicio versiune salvată', text: 'când modifici un fișier, versiunile vechi se păstrează aici și le poți reface.' })); return; }
    for (const v of st.vers) {
      st.vlist.append(h('button', { class: 'item pz-vrow', onclick: () => cosMachine(st, v.path) },
        h('div', { class: 'sq alt', html: ic(kindIcon(kindOf(baseName(v.path))), '') }),
        h('div', { class: 'pz-tx' },
          h('div', { class: 'pz-t1' }, baseName(v.path)),
          h('div', { class: 'pz-t2' }, `${v.count} ${v.count === 1 ? 'versiune' : 'versiuni'} · ${pzAgo(v.last)} · ${parentOf(v.path)}`))));
    }
    anim.stagger(st.vlist);
  }

  // „mașina timpului”: cărți suprapuse în perspectivă, glisate cu degetul
  function cosMachine(st, path) {
    const name = baseName(path);
    const kind = kindOf(name);
    const fmtT = t => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    layer((el, close) => {
      const stage = h('div', { class: 'pz-tm-stage snap' }, dots());
      const info = h('div', { class: 'sub pz-tm-info' }, '');
      const prev = h('div', { class: 'pz-tm-prev' });
      const btn = h('button', { class: 'btn acc', disabled: true }, 'restaurează această versiune');
      el.append(
        h('div', { class: 'app-head' },
          h('div', { class: 'app-name' }, 'mașina timpului'),
          h('div', { class: 'app-title', style: { fontSize: '38px' } }, name)),
        h('button', { class: 'round pz-tm-x', 'aria-label': 'închide', html: ic('x', ''), onclick: () => close() }),
        h('div', { class: 'pz-tm-body' }, stage, info, prev, btn));

      let vers = [], cards = [], pos = 0, cur = -1, sx = 0, p0 = 0, drag = false;
      const cache = new Map();
      const url = t => '/api/versions/get?path=' + enc(path) + '&t=' + t;

      const render = snap => {
        stage.classList.toggle('snap', !!snap);
        cards.forEach((c, k) => {
          const dd = k - pos, a = Math.abs(dd);
          c.style.transform = `translate(calc(-50% + ${(dd * 58).toFixed(1)}%), -50%) translateZ(${(-a * 120).toFixed(0)}px) rotateY(${(-dd * 28).toFixed(1)}deg)`;
          c.style.opacity = a > 2.4 ? '0' : String(Math.max(0.15, 1 - a * 0.42));
          c.style.zIndex = String(100 - Math.round(a * 10));
        });
      };

      async function showPrev() {
        const v = vers[cur];
        if (!v) return;
        btn.disabled = false;
        info.textContent = `${fmtT(v.t)} · ${size(v.size)}`;
        prev.replaceChildren(dots());
        let node;
        if (kind === 'image') node = h('img', { src: url(v.t), alt: name });
        else if (kind === 'text') {
          if (!cache.has(v.t)) {
            cache.set(v.t, fetch(url(v.t), { headers: { 'x-mozaic': '1' } })
              .then(r => { if (!r.ok) throw new Error(); return r.text(); })
              .catch(() => 'nu se poate citi această versiune.'));
          }
          const txt = await cache.get(v.t);
          node = h('pre', {}, txt.slice(0, 5000));
        } else node = h('div', { class: 'empty' }, 'fără previzualizare pentru acest tip de fișier');
        if (vers[cur] !== v) return;
        prev.replaceChildren(node);
        anim.pop(node);
      }

      const go = (k, snap) => {
        pos = Math.max(0, Math.min(vers.length - 1, k));
        const idx = Math.round(pos), changed = idx !== cur;
        cur = idx;
        render(snap);
        if (changed) showPrev();
      };

      stage.addEventListener('pointerdown', e => {
        if (!vers.length) return;
        drag = true; sx = e.clientX; p0 = pos;
        try { stage.setPointerCapture(e.pointerId); } catch (_) { /* ignorat */ }
      });
      stage.addEventListener('pointermove', e => {
        if (!drag) return;
        const step = stage.clientWidth * 0.36 || 1;
        pos = Math.max(-0.35, Math.min(vers.length - 0.65, p0 - (e.clientX - sx) / step));
        render(false);
      });
      const endDrag = () => { if (!drag) return; drag = false; go(Math.round(pos), true); };
      stage.addEventListener('pointerup', endDrag);
      stage.addEventListener('pointercancel', endDrag);

      const kd = e => {
        if (!el.isConnected) return removeEventListener('keydown', kd);
        if (e.key === 'ArrowLeft') go(cur + 1, true);
        else if (e.key === 'ArrowRight') go(cur - 1, true);
      };
      addEventListener('keydown', kd);

      btn.addEventListener('click', async () => {
        const v = vers[cur];
        if (!v) return;
        if (!await confirmBox('Restaurezi versiunea?', `„${name}” revine la versiunea din ${fmtT(v.t)}. Fișierul de acum se înlocuiește.`, 'restaurează')) return;
        try {
          await api('/versions/restore', { json: { path, t: v.t } });
          toast('versiunea a fost restaurată');
          close();
          cosVers(st);
        } catch (e) { toast(e.message); }
      });

      (async () => {
        try { vers = ((await api('/versions?path=' + enc(path))).items || []).slice().sort((a, b) => b.t - a.t); }
        catch (e) { toast(e.message); vers = []; }
        stage.replaceChildren();
        if (!vers.length) {
          stage.append(h('div', { class: 'empty' }, 'nu există versiuni pentru acest fișier'));
          return;
        }
        cards = vers.map((v, k) => {
          const d = new Date(v.t);
          const c = h('div', { class: 'pz-card' },
            h('div', { class: 'small' }, `versiunea ${vers.length - k}`),
            h('div', {},
              h('div', { class: 'pz-cd' }, `${d.getDate()} ${LUNI[d.getMonth()]}`),
              h('div', { class: 'pz-cy' }, `${d.getFullYear()} · ${hm(d)}`)),
            h('div', { class: 'small' }, `${size(v.size)} · ${pzAgo(v.t)}`));
          stage.append(c);
          return c;
        });
        go(0, false);
        stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 });
      })();
    }, 'pz-tm');
  }

  register({
    id: 'cos',
    name: 'Coș',
    icon: 'trash',
    color: '#825a2c',
    build(el, st) {
      st.shown = 0; st.trash = []; st.vers = [];
      st.totEl = h('div', { class: 'pz-big' }, '0 B');
      st.cntEl = h('div', { class: 'sub' }, '');
      st.list = h('div', { class: 'pz-list' });
      st.vlist = h('div', { class: 'pz-list' });
      st.barT = appbar([
        { icon: 'trash', label: 'golește', run: () => cosEmpty(st) },
        { icon: 'refresh', label: 'reîncarcă', run: () => cosLoad(st) },
      ]);
      st.barV = appbar([{ icon: 'refresh', label: 'reîncarcă', run: () => cosVers(st) }]);
      st.barV.classList.add('hidden');
      st.pv = pivot('coș', [
        {
          title: 'coș',
          el: h('div', {}, h('div', { class: 'pz-thead' }, st.totEl, st.cntEl), st.list),
          onShow: () => { st.barT.classList.remove('hidden'); st.barV.classList.add('hidden'); },
        },
        {
          title: 'versiuni',
          el: st.vlist,
          onShow: () => { st.barV.classList.remove('hidden'); st.barT.classList.add('hidden'); cosVers(st); },
        },
      ]);
      st.box = st.pv.querySelector('.pv-pages');
      el.append(st.pv, st.barT, st.barV);
    },
    show(el, st, arg) {
      cosLoad(st);
      if (arg && arg.versions) {
        st.box.scrollLeft = st.box.clientWidth;
        st.barV.classList.remove('hidden');
        st.barT.classList.add('hidden');
        cosVers(st);
        cosMachine(st, String(arg.versions));
      }
    },
    live: cosTile,
  });

  async function cosTile(L) {
    const items = ((await api('/trash')).items || []).slice().sort((a, b) => (b.t || b.deletedAt || 0) - (a.t || a.deletedAt || 0));
    const total = items.reduce((a, it) => a + (it.size || 0), 0);
    L.tile.querySelector('.badge').textContent = items.length || '';
    L.hasBack = false; L.tile.classList.remove('flip');
    if (L.size === 's') { L.front.style.cssText = ''; return; }
    const w = L.size === 'w';
    const rows = items.slice(0, w ? 3 : 2).map(it => {
      const b = h('button', { class: 'pzw-b', style: { width: '36px', height: '36px' }, 'aria-label': 'restaurează ' + it.name, html: ic('back', ''), onclick: async e => {
        e.stopPropagation(); vibrate(12);
        try { await api('/trash/restore', { json: { id: it.id } }); toast('restaurat în ' + (it.dir || '/')); } catch (err) { toast(err.message); }
        cosTile(L);
      } });
      return h('div', { class: 'pzw-r' }, h('span', {}, it.name), h('em', {}, size(it.size || 0)), b);
    });
    L.front.style.cssText = wFace;
    L.front.replaceChildren(h('div', { class: 'pzw-top', style: { minHeight: '30px' } }, h('span', {}, items.length ? `${items.length} ${items.length === 1 ? 'element' : 'elemente'} · ${size(total)}` : 'coșul e gol')),
      ...(rows.length ? rows : [h('div', { class: 'small', style: { padding: '8px 2px' } }, 'fișierele șterse pot fi aduse înapoi de aici')]));
  }

  // =====================================================================
  // 2) Securitate
  // =====================================================================
  const EVK = {
    login: { i: 'lock', c: '#1e7145', l: 'conectare' },
    fail: { i: 'x', c: '#e51400', l: 'parolă greșită' },
    ssh: { i: 'term', c: '#c99a00', l: 'conectare SSH' },
  };

  const secAlerts = s => (s.events || []).filter(e => e.t >= Date.now() - DAY && (e.kind === 'fail' || e.kind === 'ssh'));

  function secTop(st) {
    const n = secAlerts(st.sec).length, warn = n > 0;
    st.shield.className = 'pz-shield' + (warn ? ' warn' : '');
    st.shield.innerHTML = shieldSvg(warn);
    st.big.replaceChildren();
    if (warn) {
      const num = h('span', {}, '0');
      st.big.append(num, n === 1 ? ' alertă' : ' alerte');
      anim.count(num, 0, n, 800);
      st.sub.textContent = 'în ultimele 24 de ore';
    } else {
      st.big.textContent = 'sigur';
      st.sub.textContent = 'nicio alertă în ultimele 24 de ore';
    }
  }

  async function secRevoke(st, s) {
    if (!await confirmBox('Deconectezi dispozitivul?', `${devName(s.ua)} · IP ${s.ip || '—'} trebuie să se conecteze din nou.`, 'deconectează')) return false;
    try { await api('/sessions/revoke', { json: { id: s.id } }); } catch (e) { toast(e.message); return false; }
    st.sec.sessions = (st.sec.sessions || []).filter(x => x !== s);
    await collapse(s._wrap);
    toast('dispozitiv deconectat');
    return true;
  }

  async function secRevokeAll(st) {
    const others = (st.sec.sessions || []).filter(s => !s.current).length;
    if (!others) return toast('nu ai alte sesiuni active');
    if (!await confirmBox('Deconectezi celelalte?', `${others} ${others === 1 ? 'sesiune se închide' : 'sesiuni se închid'}, în afară de cea de aici.`, 'deconectează')) return;
    try { await api('/sessions/revoke', { json: { all: true } }); toast('celelalte sesiuni au fost închise'); }
    catch (e) { toast(e.message); }
    secLoad(st);
  }

  function secDevices(st) {
    const box = st.pDev;
    box.replaceChildren();
    const ss = st.sec.sessions || [];
    if (!ss.length) { box.append(emptyState({ icon: 'monitor', color: '#1ba1e2', title: 'nicio sesiune activă', text: 'dispozitivele conectate apar aici.' })); return; }
    for (const s of ss) {
      const row = h('div', { class: 'pz-row pz-dev' + (s.current ? ' me' : '') },
        h('div', { class: 'pz-dic', html: ic(devKind(s.ua), '') }),
        h('div', { class: 'pz-tx' },
          h('div', { class: 'pz-t1' }, devName(s.ua)),
          h('div', { class: 'pz-t2' }, `IP ${s.ip || '—'} · activ ${pzAgo(s.last || s.t)}`),
          s.current ? h('div', { class: 'pz-tag' }, 'acesta') : null));
      if (!s.current) {
        row.append(h('button', { class: 'round pz-x', 'aria-label': 'deconectează', html: ic('x', ''),
          onclick: e => { e.stopPropagation(); secRevoke(st, s); } }));
      }
      const wrap = h('div', { class: 'pz-sw' }, h('div', { class: 'pz-bg pz-del' }, 'deconectează'), row);
      s._wrap = wrap;
      swipeRow(wrap, row, { left: s.current ? null : () => secRevoke(st, s) });
      box.append(wrap);
    }
    anim.stagger(box);
  }

  function secJournal(st) {
    const list = st.pJr;
    list.replaceChildren();
    const ev = (st.sec.events || []).slice().sort((a, b) => b.t - a.t).slice(0, 200);
    if (!ev.length) { list.append(emptyState({ icon: 'check', color: '#00a300', title: 'jurnal liniștit', text: 'nicio autentificare sau alertă de raportat.' })); return; }
    const tl = h('div', { class: 'pz-tl' });
    for (const e of ev) {
      const m = EVK[e.kind] || EVK.login;
      tl.append(h('div', { class: 'pz-ev' },
        h('div', { class: 'pz-ei', style: { background: m.c }, html: ic(m.i, '') }),
        h('div', { class: 'pz-tx' },
          h('div', { class: 'pz-t1' }, e.text || m.l),
          h('div', { class: 'pz-t2' }, `${pzDate(e.t)}${e.ip ? ' · ' + e.ip : ''}`))));
    }
    list.append(tl);
    anim.stagger(tl);
  }

  function secSsh(st) {
    const box = st.pSsh;
    box.replaceChildren();
    if (!st.sec.sshWatch) { box.append(h('div', { class: 'empty' }, 'monitorizarea SSH nu e activată pe server')); return; }
    const ssh = st.sec.ssh || {};
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const t = Date.now() - i * DAY, k = dayKey(t), d = new Date(t);
      days.push({ d, n: (ssh[k] && ssh[k].n) || 0, ips: (ssh[k] && ssh[k].ips) || {} });
    }
    const max = Math.max(1, ...days.map(x => x.n));
    let sel = days.length - 1;
    const title = h('div', { class: 'pz-sh' }, '');
    const ipsBox = h('div', { class: 'pz-ips' });
    const bars = h('div', { class: 'pz-bars' });
    const renderIps = () => {
      const x = days[sel];
      ipsBox.replaceChildren();
      title.textContent = `${x.d.getDate()} ${LUNI[x.d.getMonth()]} · top IP-uri`;
      const top = Object.entries(x.ips).sort((a, b) => b[1] - a[1]).slice(0, 5);
      if (!top.length) ipsBox.append(h('div', { class: 'empty' }, 'nicio încercare în această zi'));
      for (const [ip, n] of top) ipsBox.append(h('div', { class: 'pz-ip' }, h('span', {}, ip), h('b', { class: 'pz-ipn' }, String(n))));
      anim.stagger(ipsBox, 60);
    };
    const cols = days.map((x, i) => {
      const bar = h('div', { class: 'pz-bar' });
      const num = h('div', { class: 'pz-num' }, '0');
      const col = h('button', { class: 'pz-col', 'aria-label': `ziua ${x.d.getDate()}`, onclick: () => pick(i) },
        num,
        h('div', { class: 'pz-bw' }, bar),
        h('div', { class: 'pz-day' }, DAYS_S[x.d.getDay()]));
      bars.append(col);
      return { col, bar, num, x };
    });
    const pick = i => {
      sel = i;
      cols.forEach((c, k) => c.col.classList.toggle('on', k === i));
      renderIps();
    };
    box.append(h('div', { class: 'pz-sh' }, 'ultimele 7 zile · încercări eșuate'), bars, title, ipsBox);
    pick(sel);
    setTimeout(() => cols.forEach(c => {
      c.bar.style.height = (c.x.n / max * 100).toFixed(1) + '%';
      anim.count(c.num, 0, c.x.n, 700);
    }), 60);
  }

  async function secLoad(st) {
    if (!st.loaded) [st.pDev, st.pJr, st.pSsh].forEach(p => p.replaceChildren(dots()));
    try { st.sec = await api('/security'); st.loaded = true; }
    catch (e) { toast(e.message); return; }
    secTop(st);
    secDevices(st);
    secJournal(st);
    secSsh(st);
  }

  // dialog de conectare a unui calculator: cod din 6 cifre, apoi permiți / refuzi
  function secPair(st) {
    dialog((box, close) => {
      let code = '', busy = false;
      const cells = Array.from({ length: 6 }, () => h('div', { class: 'pz-cell' }));
      const codeEl = h('div', { class: 'pz-code' }, cells);
      const msg = h('p', { class: 'pz-msg' }, 'scrie cele 6 cifre afișate pe calculator');
      const draw = () => cells.forEach((c, i) => {
        const was = c.textContent, now = code[i] || '';
        c.textContent = now;
        c.classList.toggle('on', i === code.length);
        if (now && now !== was) anim.pop(c);
      });
      const press = k => {
        if (busy) return;
        if (k === 'del') code = code.slice(0, -1);
        else if (/^\d$/.test(k) && code.length < 6) code += k;
        else return;
        draw();
        if (code.length === 6) check();
      };
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(k => k === ''
        ? h('span')
        : h('button', { class: 'pz-key', 'aria-label': k === 'del' ? 'șterge' : k, html: k === 'del' ? ic('back', '') : k, onclick: () => press(k) }));
      const kd = e => {
        if (!box.isConnected) return removeEventListener('keydown', kd);
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') press('del');
      };
      addEventListener('keydown', kd);

      const check = async () => {
        busy = true;
        msg.textContent = 'se verifică…';
        let res = null, err = '';
        try { res = await api('/pair/approve', { json: { code } }); } catch (e) { err = e.message; }
        if (!res || !res.pending) {
          busy = false; code = ''; draw();
          anim.shake(codeEl);
          msg.textContent = err || 'codul nu e valid sau a expirat';
          return;
        }
        box.replaceChildren(
          h('h3', {}, 'permiți conectarea?'),
          h('div', { class: 'pz-askdev' },
            h('div', { class: 'pz-dic', html: ic(devKind(res.ua), '') }),
            h('div', { class: 'pz-tx' },
              h('div', { class: 'pz-t1' }, devName(res.ua)),
              h('div', { class: 'pz-t2' }, `IP ${res.ip || '—'}`))),
          h('div', { class: 'row' },
            h('button', { class: 'btn acc', onclick: () => finish(true) }, 'permite'),
            h('button', { class: 'btn', onclick: () => finish(false) }, 'refuză')));
        const finish = async ok => {
          try { await api('/pair/approve', { json: ok ? { code, confirm: true } : { code, deny: true } }); }
          catch (e) { return toast(e.message); }
          if (!ok) { close(); toast('conectarea a fost refuzată'); return; }
          const sh = h('div', { class: 'pz-shield', html: shieldSvg(false) });
          box.replaceChildren(h('div', { class: 'pz-okbox' }, sh, h('div', { class: 'pz-sbig' }, 'conectat')));
          anim.pop(sh);
          setTimeout(() => anim.pulse(sh), 420);
          setTimeout(() => { close(); secLoad(st); }, 1700);
        };
      };

      box.append(
        h('h3', {}, 'conectează un pc'),
        msg, codeEl,
        h('div', { class: 'pz-pad' }, keys),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => close() }, 'anulează')));
    });
  }

  register({
    id: 'securitate',
    name: 'Securitate',
    icon: 'shield',
    color: '#1e7145',
    build(el, st) {
      st.sec = { sessions: [], events: [], ssh: {}, sshWatch: false };
      st.shield = h('div', { class: 'pz-shield' });
      st.big = h('div', { class: 'pz-sbig' }, '…');
      st.sub = h('div', { class: 'pz-ssub' }, '');
      st.top = h('div', { class: 'pz-stop' }, st.shield, h('div', {}, st.big, st.sub));
      st.pDev = h('div', { class: 'pz-list' });
      st.pJr = h('div', { class: 'pz-list' });
      st.pSsh = h('div', {});
      st.pv = pivot('securitate', [
        { title: 'dispozitive', el: st.pDev },
        { title: 'jurnal', el: st.pJr },
        { title: 'ssh', el: st.pSsh, onShow: () => secSsh(st) },
      ]);
      st.bar = appbar([
        { icon: 'monitor', label: 'conectează un pc', run: () => secPair(st) },
        { icon: 'logout', label: 'deconectează celelalte', run: () => secRevokeAll(st) },
        { icon: 'refresh', label: 'reîncarcă', run: () => secLoad(st) },
      ]);
      el.append(st.top, st.pv, st.bar);
    },
    show(el, st, arg) {
      secLoad(st);
      if (arg && arg.pair) secPair(st);
    },
    live: secTile,
  });

  async function secTile(L) {
    const s = await api('/security');
    const al = secAlerts(s);
    const n = al.length;
    // notificare la alerte noi (parolă greșită, SSH)
    const seen = prefs.secSeen || 0, fresh = al.filter(e => e.t > seen);
    if (seen && fresh.length) notify('Securitate: ' + (fresh.length === 1 ? 'o alertă nouă' : fresh.length + ' alerte noi'), fresh[0].text || (EVK[fresh[0].kind] || EVK.login).l + (fresh[0].ip ? ' · ' + fresh[0].ip : ''));
    const maxT = Math.max(seen, ...(s.events || []).map(e => e.t || 0));
    if (maxT !== seen) { prefs.secSeen = maxT; savePrefs(); }
    L.tile.querySelector('.badge').textContent = n || '';
    L.hasBack = false; L.tile.classList.remove('flip');
    if (L.size === 's') { L.front.style.cssText = ''; L.front.replaceChildren(h('div', { class: 'pz-lshield' + (n ? ' warn' : ''), html: shieldSvg(n > 0) })); return; }
    const w = L.size === 'w', devs = (s.sessions || []).length;
    const rows = (s.events || []).slice().sort((a, b) => b.t - a.t).slice(0, w ? 3 : 2).map(e => {
      const m = EVK[e.kind] || EVK.login;
      return h('button', { class: 'pzw-r', onclick: ev => { ev.stopPropagation(); vibrate(10); openApp('securitate'); } },
        h('i', { class: 'd ' + (e.kind === 'fail' ? 'bad' : e.kind === 'ssh' ? 'warn' : '') }), h('span', {}, e.text || m.l), h('em', {}, pzDate(e.t)));
    });
    L.front.style.cssText = wFace;
    L.front.replaceChildren(h('div', { class: 'pzw-top' }, h('span', {}, n ? `${n} ${n === 1 ? 'alertă' : 'alerte'} în 24 h` : `sigur · ${devs} ${devs === 1 ? 'dispozitiv' : 'dispozitive'}`),
      h('div', { class: 'pz-lshield' + (n ? ' warn' : ''), style: { width: '40px', height: '40px' }, html: shieldSvg(n > 0) })), ...rows);
    const sv = L.front.querySelector('.pz-lshield svg'); if (sv) { sv.style.width = '30px'; sv.style.height = '30px'; }
  }

  // =====================================================================
  // 3) Scanner
  // =====================================================================
  const SAVE_DIR = '/Documents/Scanări/';

  const mk = (w, hh) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(hh));
    return c;
  };

  async function loadBase(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { bmp = await createImageBitmap(file); }
    const s = Math.min(1, 1700 / Math.max(bmp.width, bmp.height));
    const c = mk(bmp.width * s, bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    return c;
  }

  function scaleTo(c, max) {
    const s = Math.min(1, max / Math.max(c.width, c.height));
    const o = mk(c.width * s, c.height * s);
    o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
    return o;
  }

  // rotește cu k sferturi de tur (1 = în sensul acelor de ceas)
  function rotCanvas(c, k) {
    k = ((k % 4) + 4) % 4;
    if (!k) return c;
    const sw = k % 2 === 1;
    const o = mk(sw ? c.height : c.width, sw ? c.width : c.height);
    const x = o.getContext('2d');
    x.translate(o.width / 2, o.height / 2);
    x.rotate(k * Math.PI / 2);
    x.drawImage(c, -c.width / 2, -c.height / 2);
    return o;
  }

  // decupajul e în fracții (0..1) din imaginea rotită; îl transformăm la rotire
  function rotCrop(cr, dk) {
    if (!cr) return null;
    if (dk === 1) return { x0: 1 - cr.y1, x1: 1 - cr.y0, y0: cr.x0, y1: cr.x1 };
    return { x0: cr.y0, x1: cr.y1, y0: 1 - cr.x1, y1: 1 - cr.x0 };
  }

  function cropCanvas(c, cr) {
    const x = Math.min(c.width - 1, Math.max(0, Math.round(cr.x0 * c.width)));
    const y = Math.min(c.height - 1, Math.max(0, Math.round(cr.y0 * c.height)));
    const w = Math.max(1, Math.min(c.width - x, Math.round((cr.x1 - cr.x0) * c.width)));
    const hh = Math.max(1, Math.min(c.height - y, Math.round((cr.y1 - cr.y0) * c.height)));
    const o = mk(w, hh);
    o.getContext('2d').drawImage(c, x, y, w, hh, 0, 0, w, hh);
    return o;
  }

  // filtrul Gri și Document: gri, contrast pe percentilele 2–98, curbă care albește fundalul
  function filterCanvas(c, doc) {
    const w = c.width, hh = c.height, n = w * hh;
    const img = c.getContext('2d').getImageData(0, 0, w, hh);
    const d = img.data;
    const L = new Float32Array(n);
    for (let i = 0; i < n; i++) L[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    let lo = 0, hi = 255;
    if (doc) {
      const hist = new Uint32Array(256);
      for (let i = 0; i < n; i++) hist[Math.min(255, Math.max(0, Math.round(L[i])))]++;
      const pct = q => {
        const target = n * q;
        let acc = 0;
        for (let b = 0; b < 256; b++) { acc += hist[b]; if (acc >= target) return b; }
        return 255;
      };
      lo = pct(0.02);
      hi = pct(0.98);
      if (hi <= lo + 1) hi = lo + 1;
    }
    for (let i = 0; i < n; i++) {
      let out;
      if (doc) {
        const v = Math.min(1, Math.max(0, (L[i] - lo) / (hi - lo)));
        const x = Math.min(1, Math.max(0, (v - 0.40) / 0.48));
        out = Math.round(255 * Math.pow(x, 0.8));
      } else {
        out = Math.round(L[i]);
      }
      d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = out;
    }
    const o = mk(w, hh);
    o.getContext('2d').putImageData(img, 0, 0);
    return o;
  }

  // imaginea finală dintr-o pagină și setările (rot, filter, crop)
  function renderImg(base, d) {
    let c = rotCanvas(base, d.rot);
    if (d.crop) c = cropCanvas(c, d.crop);
    if (d.filter === 'gray') c = filterCanvas(c, false);
    else if (d.filter === 'doc') c = filterCanvas(c, true);
    return c;
  }

  // decupare automată: pornește de la marginile imaginii (fundal) și caută conținutul diferit
  function detectCrop(c) {
    const s = Math.min(1, 200 / Math.max(c.width, c.height));
    const t = mk(c.width * s, c.height * s);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    const W = t.width, H = t.height;
    const d = t.getContext('2d').getImageData(0, 0, W, H).data;
    const L = (x, y) => { const i = 4 * (y * W + x); return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
    const border = [];
    for (let x = 0; x < W; x++) { border.push(L(x, 0), L(x, H - 1)); }
    for (let y = 0; y < H; y++) { border.push(L(0, y), L(W - 1, y)); }
    border.sort((a, b) => a - b);
    const bg = border[border.length >> 1];
    const rows = new Float32Array(H), cols = new Float32Array(W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (Math.abs(L(x, y) - bg) > 40) { rows[y]++; cols[x]++; }
    }
    const thr = 0.05;
    let y0 = -1, y1 = -1, x0 = -1, x1 = -1;
    for (let y = 0; y < H; y++) if (rows[y] / W > thr) { if (y0 < 0) y0 = y; y1 = y; }
    for (let x = 0; x < W; x++) if (cols[x] / H > thr) { if (x0 < 0) x0 = x; x1 = x; }
    if (y0 < 0 || x0 < 0 || x1 <= x0 || y1 <= y0) return null;
    const area = ((x1 - x0 + 1) * (y1 - y0 + 1)) / (W * H);
    if (area < 0.2 || area > 0.97) return null;
    const pad = 0.01;
    return {
      x0: Math.max(0, x0 / W - pad),
      y0: Math.max(0, y0 / H - pad),
      x1: Math.min(1, (x1 + 1) / W + pad),
      y1: Math.min(1, (y1 + 1) / H + pad),
    };
  }

  const toJpegBlob = c => new Promise((resolve, reject) => {
    c.toBlob(b => (b ? resolve(b) : reject(new Error('Pagina nu poate fi codificată.'))), 'image/jpeg', 0.82);
  });

  // generator minimal de PDF (fără biblioteci): fiecare pagină A4 cu o imagine JPEG (DCTDecode) centrată
  function buildPdf(imgs) {
    const n = imgs.length;
    const N = 2 + 3 * n;
    const enc8 = new TextEncoder();
    const parts = [];
    const offs = new Array(N + 1).fill(0);
    let off = 0;
    const put = x => {
      const b = typeof x === 'string' ? enc8.encode(x) : x;
      parts.push(b);
      off += b.length;
    };
    const obj = (id, body) => { offs[id] = off; put(`${id} 0 obj\n`); put(body); put('\nendobj\n'); };
    const f2 = v => v.toFixed(2);

    put('%PDF-1.4\n');
    put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    const kids = imgs.map((_, i) => `${3 + 3 * i} 0 R`).join(' ');
    obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
    imgs.forEach((im, i) => {
      const pgId = 3 + 3 * i, ctId = 4 + 3 * i, imId = 5 + 3 * i;
      const s = Math.min(595 / im.w, 842 / im.h);
      const dw = im.w * s, dh = im.h * s;
      const x = (595 - dw) / 2, y = (842 - dh) / 2;
      obj(pgId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imId} 0 R >> >> /Contents ${ctId} 0 R >>`);
      const cs = `q ${f2(dw)} 0 0 ${f2(dh)} ${f2(x)} ${f2(y)} cm /Im0 Do Q\n`;
      obj(ctId, `<< /Length ${cs.length} >>\nstream\n${cs}endstream`);
      offs[imId] = off;
      put(`${imId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`);
      put(im.data);
      put('\nendstream\nendobj\n');
    });
    const xref = off;
    let tab = `xref\n0 ${N + 1}\n0000000000 65535 f \n`;
    for (let id = 1; id <= N; id++) tab += `${String(offs[id]).padStart(10, '0')} 00000 n \n`;
    put(tab);
    put(`trailer\n<< /Size ${N + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  const scName = () => {
    const d = new Date();
    return `Scanare ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}-${p2(d.getMinutes())}`;
  };

  function scTitle(st) {
    const n = st.pages.length;
    st.title.textContent = n ? `${n} ${n === 1 ? 'pagină' : 'pagini'}` : 'scanează';
  }

  function scRender(st, animate = true) {
    scTitle(st);
    const g = st.grid;
    g.replaceChildren();
    g.append(h('button', { class: 'pz-plate', onclick: () => scAdd(st) },
      h('div', { class: 'pz-pico', html: ic('camera', '') }),
      h('div', {}, h('div', { class: 'pz-pt' }, 'pagină nouă'), h('div', { class: 'pz-ps' }, 'fotografiază o pagină'))));
    if (!st.pages.length) g.append(h('div', { class: 'pz-full' }, emptyState({ icon: 'camera', color: '#1ba1e2', title: 'nicio pagină scanată', text: 'fotografiază un document, o factură sau o notiță. îl îndrept și îl salvez ca PDF sau imagine.' })));
    st.pages.forEach((p, i) => g.append(scTile(st, p, i)));
    if (animate) anim.stagger(g);
  }

  function scTile(st, p, i) {
    const tile = h('div', { class: 'pz-tile', 'data-i': i },
      h('img', { src: p.thumbUrl, alt: `pagina ${i + 1}`, draggable: 'false' }),
      h('span', { class: 'pz-cap' }, `pagina ${i + 1}`));
    let t = 0, sx = 0, sy = 0, on = false, over = -1, suppress = false;
    tile.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      sx = e.clientX; sy = e.clientY; on = false; suppress = false;
      clearTimeout(t);
      t = setTimeout(() => {
        t = 0; on = true; suppress = true; over = -1;
        vibrate(20);
        tile.classList.add('lift');
        tile.style.pointerEvents = 'none';
        try { tile.setPointerCapture(e.pointerId); } catch (_) { /* ignorat */ }
      }, 420);
    });
    tile.addEventListener('pointermove', e => {
      if (!on) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(t); return; }
      tile.style.transform = `translate(${e.clientX - sx}px,${e.clientY - sy}px) scale(1.06)`;
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pz-tile');
      over = under && under !== tile ? +under.dataset.i : -1;
      st.grid.querySelectorAll('.pz-tile').forEach(x => x.classList.toggle('over', +x.dataset.i === over));
    });
    tile.addEventListener('touchmove', e => { if (on) e.preventDefault(); }, { passive: false });
    const end = () => {
      clearTimeout(t);
      if (!on) return;
      on = false;
      tile.classList.remove('lift');
      tile.style.pointerEvents = '';
      if (over >= 0 && over !== i) {
        const [pg] = st.pages.splice(i, 1);
        st.pages.splice(over, 0, pg);
        scRender(st, false);
      } else {
        tile.style.transition = 'transform .25s';
        tile.style.transform = '';
        setTimeout(() => { tile.style.transition = ''; }, 260);
      }
      over = -1;
    };
    tile.addEventListener('pointerup', end);
    tile.addEventListener('pointercancel', end);
    tile.addEventListener('click', () => { if (!suppress) scEdit(st, p); suppress = false; });
    tile.addEventListener('contextmenu', e => {
      e.preventDefault();
      sheet(`pagina ${i + 1}`, [
        { label: 'editează', run: () => scEdit(st, p) },
        { label: 'mută înainte', run: () => { if (i < st.pages.length - 1) { [st.pages[i], st.pages[i + 1]] = [st.pages[i + 1], st.pages[i]]; scRender(st, false); } } },
        { label: 'mută înapoi', run: () => { if (i > 0) { [st.pages[i], st.pages[i - 1]] = [st.pages[i - 1], st.pages[i]]; scRender(st, false); } } },
        { label: 'șterge pagina', danger: true, run: () => { st.pages.splice(i, 1); scRender(st, false); } },
      ]);
    });
    return tile;
  }

  function scAdd(st) {
    const inp = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
    $('#device').append(inp);
    inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.remove(); if (f) scProcess(st, f); });
    inp.addEventListener('cancel', () => inp.remove());
    inp.click();
  }

  // animația de scanare: o linie de lumină trece peste imagine în timp ce se aplică filtrul
  async function scProcess(st, file) {
    const url = URL.createObjectURL(file);
    const lay = layer((el) => {
      el.append(h('div', { class: 'pz-scan' },
        h('img', { src: url, alt: '' }),
        h('div', { class: 'pz-line' }),
        h('div', { class: 'pz-scan-t' }, 'se scanează…')));
    }, 'pz-scanl');
    const t0 = performance.now();
    let p = null;
    try {
      await new Promise(r => requestAnimationFrame(() => r()));
      const base = await loadBase(file);
      const small = scaleTo(base, 640);
      const d = { rot: 0, filter: 'doc', crop: detectCrop(small) };
      const thumb = scaleTo(renderImg(small, d), 420);
      p = { base, small, d, thumbUrl: thumb.toDataURL('image/jpeg', 0.8) };
      await new Promise(r => setTimeout(r, Math.max(0, 1600 - (performance.now() - t0))));
    } catch (e) {
      toast('imaginea nu s-a putut încărca');
    }
    lay._close();
    URL.revokeObjectURL(url);
    if (!p) return;
    st.pages.push(p);
    scRender(st, false);
    const tiles = st.grid.querySelectorAll('.pz-tile');
    if (tiles.length) anim.pop(tiles[tiles.length - 1]);
  }

  // editorul: rotire, filtru, decupare (4 colțuri cu lupă), gata
  function scEdit(st, p) {
    const d = JSON.parse(JSON.stringify(p.d));
    const idx = st.pages.indexOf(p);
    let mode = 'view', orig = null, origRot = -1, origUrl = '';
    const getOrig = () => {
      if (!orig || origRot !== d.rot) { orig = renderImg(p.small, { rot: d.rot, filter: 'orig', crop: null }); origRot = d.rot; origUrl = ''; }
      return orig;
    };
    layer((el, close) => {
      const FL = [['orig', 'original'], ['gray', 'gri'], ['doc', 'document']];
      const stage = h('div', { class: 'pz-ed-stage' });
      const wrap = h('div', { class: 'pz-ed-wrap' });
      const loupe = h('div', { class: 'pz-loupe hidden' });
      stage.append(wrap, loupe);
      let rectEl = null, hds = {};

      const sizeWrap = c => {
        const maxW = stage.clientWidth - 40, maxH = innerHeight * 0.4;
        const s = Math.min(maxW / c.width, maxH / c.height, 2);
        wrap.style.width = Math.round(c.width * s) + 'px';
        wrap.style.height = Math.round(c.height * s) + 'px';
      };
      const placeCrop = () => {
        const c = d.crop;
        if (!rectEl || !c) return;
        rectEl.style.left = c.x0 * 100 + '%';
        rectEl.style.top = c.y0 * 100 + '%';
        rectEl.style.width = (c.x1 - c.x0) * 100 + '%';
        rectEl.style.height = (c.y1 - c.y0) * 100 + '%';
        const pos = { tl: [c.x0, c.y0], tr: [c.x1, c.y0], bl: [c.x0, c.y1], br: [c.x1, c.y1] };
        for (const k in hds) { hds[k].style.left = pos[k][0] * 100 + '%'; hds[k].style.top = pos[k][1] * 100 + '%'; }
      };
      const showLoupe = (ev, r, fx, fy) => {
        const S = 104, Z = 2.6, sr = stage.getBoundingClientRect();
        const o = getOrig();
        if (!origUrl) origUrl = `url(${o.toDataURL('image/jpeg', 0.9)})`;
        loupe.style.backgroundImage = origUrl;
        loupe.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`;
        loupe.style.backgroundPosition = `${-(fx * r.width * Z - S / 2)}px ${-(fy * r.height * Z - S / 2)}px`;
        loupe.style.width = S + 'px';
        loupe.style.height = S + 'px';
        let lx = ev.clientX - sr.left - S / 2, ly = ev.clientY - sr.top - S - 50;
        lx = Math.max(4, Math.min(sr.width - S - 4, lx));
        ly = Math.max(4, ly);
        loupe.style.left = lx + 'px';
        loupe.style.top = ly + 'px';
        loupe.classList.remove('hidden');
      };
      const handle = k => {
        const hd = h('div', { class: 'pz-hd' });
        hd.addEventListener('pointerdown', e => {
          e.preventDefault();
          try { hd.setPointerCapture(e.pointerId); } catch (_) { /* ignorat */ }
          const move = ev => {
            const r = wrap.getBoundingClientRect(), c = d.crop;
            const fx = clamp01((ev.clientX - r.left) / r.width), fy = clamp01((ev.clientY - r.top) / r.height);
            const MIN = 0.08;
            if (k[1] === 'l') c.x0 = Math.min(fx, c.x1 - MIN); else c.x1 = Math.max(fx, c.x0 + MIN);
            if (k[0] === 't') c.y0 = Math.min(fy, c.y1 - MIN); else c.y1 = Math.max(fy, c.y0 + MIN);
            placeCrop();
            showLoupe(ev, r, fx, fy);
          };
          const up = () => {
            hd.removeEventListener('pointermove', move);
            hd.removeEventListener('pointerup', up);
            hd.removeEventListener('pointercancel', up);
            loupe.classList.add('hidden');
          };
          hd.addEventListener('pointermove', move);
          hd.addEventListener('pointerup', up);
          hd.addEventListener('pointercancel', up);
        });
        return hd;
      };

      const draw = () => {
        const crop = mode === 'crop';
        filtBtns.forEach((b, i) => b.classList.toggle('on', FL[i][0] === d.filter));
        toolCrop.classList.toggle('on', crop);
        toolAuto.classList.toggle('hidden', !crop);
        let c;
        if (crop) {
          c = getOrig();
          if (!d.crop) d.crop = { x0: 0, y0: 0, x1: 1, y1: 1 };
        } else c = renderImg(p.small, d);
        sizeWrap(c);
        c.style.width = '100%';
        c.style.height = '100%';
        c.style.display = 'block';
        wrap.replaceChildren(c);
        rectEl = null; hds = {};
        if (crop) {
          rectEl = h('div', { class: 'pz-crect' });
          wrap.append(rectEl);
          for (const k of ['tl', 'tr', 'bl', 'br']) { hds[k] = handle(k); wrap.append(hds[k]); }
          placeCrop();
        }
      };

      const filtBtns = FL.map(([v, t]) => h('button', { class: 'pz-segb', onclick: () => { d.filter = v; draw(); } }, t));
      const toolRot = h('button', { class: 'pz-tool', html: ic('refresh', '') + '<span>rotește</span>', onclick: () => {
        d.rot = (d.rot + 1) % 4;
        if (d.crop) d.crop = rotCrop(d.crop, 1);
        orig = null;
        draw();
      } });
      const toolCrop = h('button', { class: 'pz-tool', html: ic('resize', '') + '<span>decupează</span>', onclick: () => {
        mode = mode === 'crop' ? 'view' : 'crop';
        draw();
      } });
      const toolAuto = h('button', { class: 'pz-tool hidden', html: ic('expand', '') + '<span>automat</span>', onclick: () => {
        const c = detectCrop(getOrig());
        if (!c) return toast('nu am găsit marginile paginii');
        d.crop = c;
        placeCrop();
      } });
      const finish = () => {
        p.d = d;
        p.thumbUrl = scaleTo(renderImg(p.small, d), 420).toDataURL('image/jpeg', 0.8);
        scRender(st, false);
        close();
      };

      el.append(
        h('div', { class: 'app-head' },
          h('div', { class: 'app-name' }, 'editare'),
          h('div', { class: 'app-title', style: { fontSize: '40px' } }, `pagina ${idx + 1}`)),
        h('div', { class: 'pz-ed-body' },
          stage,
          h('div', { class: 'pz-tools' }, toolRot, toolCrop, toolAuto),
          h('div', { class: 'pz-seg' }, filtBtns)),
        h('div', { class: 'pz-foot' },
          h('button', { class: 'btn', onclick: () => close() }, 'anulează'),
          h('button', { class: 'btn acc', onclick: finish }, 'gata')));
      draw();
    }, 'pz-ed');
  }

  // salvare PDF: generare, scriere, animație spre dosar și toast cu „deschide”
  async function scSavePdf(st) {
    if (!st.pages.length) return toast('nu ai nicio pagină');
    let name = await ask('Salvare PDF', scName(), 'salvează');
    if (!name) return;
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    toast('se generează PDF-ul…', 60000);
    try {
      const imgs = [];
      for (const p of st.pages) {
        const c = renderImg(p.base, p.d);
        const blob = await toJpegBlob(c);
        imgs.push({ w: c.width, h: c.height, data: new Uint8Array(await blob.arrayBuffer()) });
      }
      const pdf = buildPdf(imgs);
      await api('/file?path=' + enc(SAVE_DIR + name), { method: 'PUT', body: pdf });
    } catch (e) {
      return toast(e.message);
    }
    prefs.scanner_last = name;
    savePrefs();
    await scFly(st, name);
  }

  async function scFly(st, name) {
    const fr = st.fold.getBoundingClientRect();
    const fx = fr.left + fr.width / 2, fy = fr.top + fr.height / 2;
    const cx = innerWidth / 2, cy = innerHeight / 2;
    const anims = [...st.grid.querySelectorAll('.pz-tile')].map((t, i) => {
      const r = t.getBoundingClientRect();
      const rx = r.left + r.width / 2, ry = r.top + r.height / 2;
      const c = t.cloneNode(true);
      c.classList.remove('lift', 'over');
      c.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:95;pointer-events:none;box-shadow:0 10px 24px rgba(0,0,0,.6);transition:none`;
      document.body.append(c);
      const stack = `translate(${cx - rx}px,${cy - ry}px) scale(.7)`;
      const toFold = `translate(${fx - rx}px,${fy - ry}px) scale(.08)`;
      return c.animate(
        [{ transform: 'none', opacity: 1 }, { transform: stack, opacity: 1, offset: 0.4 }, { transform: toFold, opacity: 0 }],
        { duration: 950, delay: i * 50, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished.then(() => c.remove());
    });
    await Promise.all(anims);
    anim.pulse(st.fold);
    document.querySelectorAll('#device .toast').forEach(x => x.remove());
    const t = h('div', { class: 'toast pz-tact' },
      h('span', {}, `salvat: ${name}`),
      h('button', { class: 'pz-tbtn', onclick: () => { t.remove(); openFile(SAVE_DIR + name, { name }); } }, 'deschide'));
    $('#device').append(t);
    setTimeout(() => t.remove(), 6000);
  }

  async function scSaveImgs(st) {
    if (!st.pages.length) return toast('nu ai nicio pagină');
    const base = scName();
    toast('se salvează imaginile…', 60000);
    try {
      for (let i = 0; i < st.pages.length; i++) {
        const blob = await toJpegBlob(renderImg(st.pages[i].base, st.pages[i].d));
        await api('/file?path=' + enc(SAVE_DIR + `${base} ${i + 1}.jpg`), { method: 'PUT', body: blob });
      }
    } catch (e) { return toast(e.message); }
    prefs.scanner_last = base;
    savePrefs();
    toast(`${st.pages.length} ${st.pages.length === 1 ? 'imagine salvată' : 'imagini salvate'} în Scanări`);
  }

  // OCR: paginile (după filtre) se urcă temporar pe server, tesseract (ron+eng) întoarce textul
  async function scText(st) {
    if (!st.pages.length) return toast('nu ai nicio pagină');
    if (!window.mzVoceJob) return toast('modulul Voce nu e încărcat');
    toast('pregătesc paginile…', 60000);
    try {
      const ids = [];
      for (const p of st.pages) {
        const blob = await toJpegBlob(renderImg(p.base, p.d));
        ids.push((await api('/voce/upload', { method: 'PUT', body: blob })).id);
      }
      const r = await api('/voce/ocr', { json: { tmp: ids } });
      const j = await window.mzVoceJob(r.job, 'Citesc textul din scanare…');
      window.mzVoceText('scanare ' + new Date().toLocaleDateString('ro-RO'), j.text || '', {});
    } catch (e) { if (e.message !== 'anulat') toast(e.message); }
  }

  async function scClear(st) {
    if (!st.pages.length) return toast('nu sunt pagini de golit');
    if (!await confirmBox('Golești paginile?', `${st.pages.length} pagini scanate se pierd. Fișierele salvate rămân.`, 'golește')) return;
    st.pages = [];
    scRender(st);
  }

  register({
    id: 'scanner',
    name: 'Scanner',
    icon: 'scan',
    color: '#d80073',
    build(el, st) {
      el.classList.add('pz-scn');
      st.pages = [];
      const hd = appHead('scanner', 'scanează');
      st.title = hd.title;
      st.grid = h('div', { class: 'pz-sgrid' });
      st.fold = h('button', { class: 'pz-fold', 'aria-label': 'dosarul scanărilor', html: ic('folder', ''), onclick: () => openApp('fisiere', SAVE_DIR) });
      st.bar = appbar([
        { icon: 'save', label: 'salvează pdf', run: () => scSavePdf(st) },
        { icon: 'image', label: 'imagini', run: () => scSaveImgs(st) },
        { icon: 'note', label: 'text', run: () => scText(st) },
        { icon: 'trash', label: 'golește', run: () => scClear(st) },
      ]);
      el.append(hd.el, st.fold, h('div', { class: 'app-body' }, st.grid), st.bar);
    },
    show(el, st) { scRender(st); },
    live(L) {
      const last = prefs.scanner_last;
      L.back.replaceChildren();
      if (last) L.back.append(h('div', { class: 'small' }, 'ultima scanare'), h('div', { class: 'mid clip' }, last));
      L.hasBack = !!last;
    },
  });
})();
