'use strict';
// Nucleul browserului la distanță, folosit de ambele interfețe (Mozaic și Clasic).
// - desenează cadrele de pe server într-un canvas la rezoluția ecranului
// - scroll „prezis”: pagina se mișcă imediat sub deget, apoi se aliniază cu cadrele reale
// - trimite atingerile, rotița, tastele și textul
class RemoteBrowser {
  constructor(stage, cb = {}) {
    this.stage = stage; this.cb = cb;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;will-change:transform;transform-origin:0 0';
    this.g = this.canvas.getContext('2d');
    this.kbd = document.createElement('input');
    this.kbd.setAttribute('autocapitalize', 'off'); this.kbd.setAttribute('autocomplete', 'off'); this.kbd.spellcheck = false;
    this.kbd.style.cssText = 'position:absolute;opacity:0;left:0;bottom:0;width:1px;height:1px;border:0;padding:0;font-size:16px';
    stage.style.touchAction = 'none';
    stage.style.overflow = 'hidden';
    if (getComputedStyle(stage).position === 'static') stage.style.position = 'relative';
    stage.append(this.canvas, this.kbd);
    this.meta = { sx: 0, sy: 0, ps: 1 };
    this.off = { x: 0, y: 0 };
    this.drag = null;
    this.pts = new Map();
    this.mobile = undefined;
    this._bind();
    new ResizeObserver(() => { clearTimeout(this._rt); this._rt = setTimeout(() => this.hello(), 200); }).observe(stage);
  }
  get open() { return this.ws && this.ws.readyState === 1; }
  send(m) { if (this.open) this.ws.send(JSON.stringify(m)); }
  dims() {
    const r = this.stage.getBoundingClientRect();
    // atenție la `zoom` CSS (interfața clasică): mărimea reală în pixeli CSS ai paginii
    const z = this.pk();
    return { w: Math.round(r.width / z), h: Math.round(r.height / z), dpr: Math.min((devicePixelRatio || 1) * z, 2.5) };
  }
  // pixeli de ecran per pixel de pagină. Cu `native`, pagina folosește lățimea reală a ecranului (nu cei 240 px logici ai interfeței clasice).
  pk() { return this.cb.native ? 1 : this.cssZoom(); }
  cssZoom() {
    // raportul dintre mărimea pe ecran și mărimea CSS a elementului (ține cont de `zoom`/`transform: scale`)
    const w = this.stage.offsetWidth;
    return w ? this.stage.getBoundingClientRect().width / w : 1;
  }
  hello() {
    const d = this.dims();
    if (d.w > 50 && d.h > 50) this.send({ t: 'hello', ...d, ...(this.mobile !== undefined ? { mobile: this.mobile } : {}) });
  }
  connect() {
    if (this.ws && this.ws.readyState < 2) return;
    const ws = new WebSocket(`wss://${location.host}/api/browser`);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    this.cb.status?.('pornesc browserul…');
    ws.onopen = () => this.hello();
    ws.onmessage = e => typeof e.data === 'string' ? this._msg(JSON.parse(e.data)) : this._frame(e.data);
    ws.onclose = () => this.cb.status?.('conexiunea s-a închis. atinge ca să reconectezi.');
  }
  close() { this.ws?.close(); }
  // ---- comenzi ----
  nav(url) { this.send({ t: 'nav', url }); }
  back() { this.send({ t: 'back' }); }
  fwd() { this.send({ t: 'fwd' }); }
  reload() { this.send({ t: 'reload' }); }
  stop() { this.send({ t: 'stop' }); }
  home() { this.send({ t: 'home' }); }
  newTab(url = '') { this.send({ t: 'newtab', url }); }
  tab(i) { this.send({ t: 'tab', i }); }
  closeTab(i) { this.send({ t: 'close', i }); }
  setMobile(m) { this.mobile = m; this.send({ t: 'mode', mobile: m }); }
  text(s) { this.send({ t: 'text', s }); }
  key(k) { this.send({ t: 'key', key: k }); }
  showKeyboard() { this.kbd.focus({ preventScroll: true }); }

  _msg(m) {
    if (m.t === 'state') { this.state = m; this.cb.state?.(m); }
    else if (m.t === 'toast') this.cb.toast?.(m.m);
    else if (m.t === 'downloaded') this.cb.download?.(m.name);
    else if (m.t === 'focus' && m.editable) { this.kbd.focus({ preventScroll: true }); this.cb.focus?.(true); }
  }
  async _frame(buf) {
    const dv = new DataView(buf);
    if (dv.getUint8(0) !== 1) return;
    const n = dv.getUint16(1);
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 3, n)));
    // după o imagine clară, ignorăm cadrele rapide identice ca poziție (ar strica claritatea)
    if (meta.k === 'f' && this.crisp && Math.abs(meta.sy - this.meta.sy) < 0.5 && Math.abs(meta.sx - this.meta.sx) < 0.5 && !this.drag && Date.now() - this.crispAt < 400) return;
    let bmp;
    try { bmp = await createImageBitmap(new Blob([new Uint8Array(buf, 3 + n)], { type: 'image/jpeg' })); } catch { return; }
    const r = this.stage.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.g.imageSmoothingQuality = 'high';
    this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, W, H);
    // cadrul acoperă tot ecranul paginii: îl scalăm la mărimea canvas-ului, păstrând proporțiile
    const s = Math.min(W / bmp.width, H / bmp.height);
    this.g.drawImage(bmp, 0, 0, bmp.width * s, bmp.height * s);
    bmp.close();
    this.meta = meta;
    this.crisp = meta.k === 's'; if (this.crisp) this.crispAt = Date.now();
    this.cb.status?.(null);
    this._applyOffset();
  }
  // ---- scroll prezis ----
  _applyOffset() {
    let ox = 0, oy = 0;
    if (this.drag) {
      const ps = this.meta.ps || 1;
      // cât ar trebui să fie derulat (în px CSS de pagină) minus cât arată cadrul
      oy = (this.meta.sy - this.drag.sy0) * ps + this.drag.dy;
      ox = (this.meta.sx - this.drag.sx0) * ps + this.drag.dx;
      const z = this.cssZoom(), f = this.pk() / z;
      ox *= f; oy *= f;
      const lim = this.stage.getBoundingClientRect().height / z;
      oy = Math.max(-lim, Math.min(lim, oy)); ox = Math.max(-lim, Math.min(lim, ox));
      if (Math.abs(ox) < 12 && Math.abs(this.drag.dx) < 12) ox = 0;
    } else if (this.settling) {
      return;
    }
    this.canvas.style.transition = 'none';
    this.canvas.style.transform = ox || oy ? `translate(${ox}px, ${oy}px)` : '';
  }
  _settle() {
    // după ce ridici degetul, lăsăm cadrele să ajungă din urmă, apoi aliniem lin
    this.settling = true;
    clearTimeout(this._st);
    this._st = setTimeout(() => {
      this.settling = false;
      this.canvas.style.transition = 'transform .18s ease-out';
      this.canvas.style.transform = '';
    }, 160);
  }
  _pos(e) {
    const r = this.stage.getBoundingClientRect(), z = this.pk();
    return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z };
  }
  _bind() {
    const st = this.stage, list = () => [...this.pts.entries()].map(([id, p]) => ({ id, ...p }));
    st.addEventListener('pointerdown', e => {
      if (!this.open) { this.connect(); return; }
      if (e.target === this.kbd) return;
      e.stopPropagation();
      st.setPointerCapture(e.pointerId);
      if (document.activeElement === this.kbd) this.kbd.blur();
      const p = this._pos(e);
      if (e.pointerType === 'mouse') { this.send({ t: 'mouse', type: 'down', ...p }); this.mouseDown = true; return; }
      this.pts.set(e.pointerId, p);
      if (this.pts.size === 1) this.drag = { x0: p.x, y0: p.y, dx: 0, dy: 0, sy0: this.meta.sy, sx0: this.meta.sx, id: e.pointerId };
      else this.drag = null; // două degete: zoom, fără predicție
      this.send({ t: 'touch', type: 'start', pts: list() });
    });
    st.addEventListener('pointermove', e => {
      const p = this._pos(e);
      if (e.pointerType === 'mouse') { if (this.mouseDown) this.send({ t: 'mouse', type: 'move', ...p }); return; }
      if (!this.pts.has(e.pointerId)) return;
      this.pts.set(e.pointerId, p);
      if (this.drag && this.drag.id === e.pointerId) { this.drag.dx = p.x - this.drag.x0; this.drag.dy = p.y - this.drag.y0; this._applyOffset(); }
      if (this._mq) return;
      this._mq = true;
      requestAnimationFrame(() => { this._mq = false; if (this.pts.size) this.send({ t: 'touch', type: 'move', pts: list() }); });
    });
    const up = e => {
      if (e.pointerType === 'mouse') { if (this.mouseDown) this.send({ t: 'mouse', type: 'up', ...this._pos(e) }); this.mouseDown = false; return; }
      if (!this.pts.has(e.pointerId)) return;
      this.pts.delete(e.pointerId);
      this.send({ t: 'touch', type: this.pts.size ? 'move' : 'end', pts: list() });
      if (!this.pts.size && this.drag) { this.drag = null; this._settle(); }
    };
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
    st.addEventListener('wheel', e => { e.preventDefault(); this.send({ t: 'wheel', ...this._pos(e), dx: e.deltaX, dy: e.deltaY }); }, { passive: false });
    // tastatura telefonului, printr-un câmp invizibil
    const k = this.kbd;
    k.addEventListener('beforeinput', e => {
      if ((e.inputType === 'insertText' || e.inputType === 'insertReplacementText') && e.data) { this.text(e.data); e.preventDefault(); }
      else if (e.inputType === 'deleteContentBackward') { this.key('Backspace'); e.preventDefault(); }
      else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { this.key('Enter'); e.preventDefault(); }
    });
    k.addEventListener('compositionend', e => { if (e.data) this.text(e.data); k.value = ''; });
    k.addEventListener('keydown', e => {
      if (['Enter', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Home', 'End'].includes(e.key) ||
          (e.key === 'Backspace' && !e.isComposing && k.value === '')) { e.preventDefault(); this.key(e.key); }
    });
  }
  // tastare directă de pe calculator (când zona browserului are focus)
  attachDesktopKeys(el) {
    el.tabIndex = -1;
    el.addEventListener('keydown', e => {
      if (e.target === this.kbd || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { this.text(e.key); e.preventDefault(); }
      else if (['Enter', 'Backspace', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) { this.key(e.key); e.preventDefault(); }
    });
    this.stage.addEventListener('pointerup', () => { if (matchMedia('(pointer: fine)').matches) el.focus({ preventScroll: true }); });
  }
}
window.RemoteBrowser = RemoteBrowser;
