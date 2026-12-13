'use strict';
// Browser „pe telefon”: serverul aduce doar documentul HTML (ca să scoată interdicțiile de afișare în cadru),
// iar telefonul îl afișează și încarcă singur imaginile, stilurile și scripturile — derulare nativă, text clar.
//
// Siguranță: pagina străină rulează într-un iframe cu `sandbox` FĂRĂ allow-same-origin, iar răspunsul are și antetul
// `Content-Security-Policy: sandbox …` — deci are o origine opacă, chiar dacă cineva deschide adresa direct:
// nu poate citi cookie-ul Mozaic, nu poate apela /api (cookie-ul e SameSite=Strict și antetul x-mozaic cere CORS).
// Accesul la proxy se face cu un jeton (capabilitate) cu durată limitată, emis doar utilizatorului autentificat.
const crypto = require('crypto');
const { Readable } = require('stream');

const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const TOKEN_MS = 12 * 3600e3;
const SANDBOX = 'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads';
const tokens = new Map(); // jeton -> expirare
const jar = new Map();    // domeniu -> Map(nume -> { v, exp })

function newToken() {
  const t = crypto.randomBytes(18).toString('base64url');
  tokens.set(t, Date.now() + TOKEN_MS);
  for (const [k, e] of tokens) if (e < Date.now()) tokens.delete(k);
  return t;
}
const tokenOk = t => (tokens.get(t) || 0) > Date.now();

// ---- borcan de cookie-uri pe server (paginile nu văd cookie-uri reale; serverul le ține per domeniu) ----
function storeCookies(u, headers) {
  const list = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  for (const line of list) {
    const [nv, ...attrs] = line.split(';');
    const i = nv.indexOf('=');
    if (i < 1) continue;
    const name = nv.slice(0, i).trim(), v = nv.slice(i + 1).trim();
    let dom = u.hostname, exp = 0;
    for (const a of attrs) {
      const [k, x = ''] = a.split('=');
      const key = k.trim().toLowerCase();
      if (key === 'domain' && x.trim()) { const d = x.trim().replace(/^\./, '').toLowerCase(); if (u.hostname === d || u.hostname.endsWith('.' + d)) dom = d; }
      else if (key === 'max-age') exp = Date.now() + (+x) * 1000;
      else if (key === 'expires' && !exp) { const t = Date.parse(x); if (t) exp = t; }
    }
    if (!jar.has(dom)) jar.set(dom, new Map());
    if (exp && exp < Date.now()) jar.get(dom).delete(name); else jar.get(dom).set(name, { v, exp });
  }
}
function cookieHeader(u) {
  const out = [];
  for (const [dom, m] of jar) {
    if (u.hostname !== dom && !u.hostname.endsWith('.' + dom)) continue;
    for (const [n, c] of m) { if (c.exp && c.exp < Date.now()) { m.delete(n); continue; } out.push(n + '=' + c.v); }
  }
  return out.join('; ');
}

async function upstream(req, target, body) {
  let u = new URL(target), method = req.method === 'POST' ? 'POST' : req.method === 'HEAD' ? 'HEAD' : req.method === 'GET' ? 'GET' : req.method;
  for (let hop = 0; hop < 10; hop++) {
    const h = { 'User-Agent': UA, 'Accept-Language': 'ro-RO,ro;q=0.9,en;q=0.7', 'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8', 'Upgrade-Insecure-Requests': '1' };
    if (req.headers.accept) h.Accept = req.headers.accept;
    for (const k of ['content-type', 'range', 'authorization', 'x-requested-with']) if (req.headers[k]) h[k] = req.headers[k];
    for (const [k, v] of Object.entries(req.headers)) if (/^x-(?!mozaic|forwarded)/i.test(k) && !h[k]) h[k] = v;
    const ck = cookieHeader(u); if (ck) h.Cookie = ck;
    h.Referer = u.origin + '/';
    const r = await fetch(u, { method, headers: h, body: method === 'GET' || method === 'HEAD' ? undefined : body, redirect: 'manual', signal: AbortSignal.timeout(25000) });
    storeCookies(u, r.headers);
    const loc = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && loc) {
      u = new URL(loc, u);
      if (r.status === 303 || ((r.status === 301 || r.status === 302) && method === 'POST')) { method = 'GET'; body = undefined; }
      continue;
    }
    return { r, url: u };
  }
  throw new Error('prea multe redirecționări');
}

const readBody = req => new Promise((res, rej) => { const a = []; let n = 0; req.on('data', c => { n += c.length; if (n > 20e6) { req.destroy(); rej(new Error('prea mare')); } else a.push(c); }); req.on('end', () => res(Buffer.concat(a))); req.on('error', rej); });

// scriptul injectat în fiecare pagină: rescrie navigarea, fetch/XHR, formularele; înlocuiește stocarea care nu merge într-o origine opacă
function shim(srv, tok, base) {
  const cfg = JSON.stringify({ srv, tok, base });
  return `<script>(function(){var C=${cfg.replace(/</g, '\\u003c')};
var D=C.srv+'/w/'+C.tok+'/d?u=',R=C.srv+'/w/'+C.tok+'/r?u=';
function abs(u){try{return new URL(u,document.baseURI).href}catch(e){return null}}
function ok(a){return a&&/^https?:/i.test(a)&&a.indexOf(C.srv+'/w/')!==0}
function nav(u){var a=abs(u);if(!ok(a))return false;post({t:'nav',url:a});location.href=D+encodeURIComponent(a);return true}
function post(m){m.mz=1;try{parent.postMessage(m,'*')}catch(e){}}
function mem(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}
try{window.localStorage.length}catch(e){try{Object.defineProperty(window,'localStorage',{value:mem(),configurable:true});Object.defineProperty(window,'sessionStorage',{value:mem(),configurable:true})}catch(e2){}}
try{document.cookie}catch(e){var J={};try{Object.defineProperty(document,'cookie',{configurable:true,get:function(){return Object.keys(J).map(function(k){return k+'='+J[k]}).join('; ')},set:function(v){var p=String(v).split(';')[0],i=p.indexOf('=');if(i>0)J[p.slice(0,i).trim()]=p.slice(i+1).trim()}})}catch(e3){}}
var of=window.fetch;if(of)window.fetch=function(i,o){try{var isR=typeof Request!=='undefined'&&i instanceof Request;var a=abs(isR?i.url:String(i));if(ok(a)){if(isR){i=new Request(R+encodeURIComponent(a),i);i=new Request(i,{credentials:'omit',mode:'cors'})}else{i=R+encodeURIComponent(a);o=Object.assign({},o||{},{credentials:'omit',mode:'cors'})}}}catch(e){}return of.call(this,i,o)};
var XO=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){var a=abs(u);var args=[].slice.call(arguments);if(ok(a))args[1]=R+encodeURIComponent(a);return XO.apply(this,args)};
try{Object.defineProperty(XMLHttpRequest.prototype,'withCredentials',{configurable:true,get:function(){return false},set:function(){}})}catch(e){}
if(navigator.sendBeacon){navigator.sendBeacon=function(){return true}}
['pushState','replaceState'].forEach(function(f){var o=history[f];history[f]=function(s,t,u){if(u!=null){var a=abs(u);post({t:'url',url:a,title:document.title});try{return o.call(history,s,t)}catch(e){}return}try{return o.apply(history,arguments)}catch(e){}}});
var wo=window.open;window.open=function(u){var a=abs(u||'');if(ok(a)){post({t:'open',url:a});return null}return wo.apply(window,arguments)};
addEventListener('click',function(e){if(e.defaultPrevented||e.button)return;var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a)return;var hr=a.getAttribute('href')||'';if(!hr||hr.charAt(0)==='#'||/^(javascript|mailto|tel|sms|intent|data|blob):/i.test(hr))return;if(a.hasAttribute('download'))return;var x=abs(hr);if(!ok(x))return;e.preventDefault();if(a.target==='_blank'||e.ctrlKey||e.metaKey)post({t:'open',url:x});else nav(x)},false);
function fixForm(f){var act=abs(f.getAttribute('action')||C.base);if(!ok(act))return false;if((f.method||'get').toLowerCase()==='get'){var q=new URLSearchParams(new FormData(f)).toString();var u=new URL(act);u.search=q;nav(u.href);return true}f.action=D+encodeURIComponent(act);f.target='_self';return false}
addEventListener('submit',function(e){if(e.defaultPrevented)return;if(fixForm(e.target))e.preventDefault()},false);
var FS=HTMLFormElement.prototype.submit;HTMLFormElement.prototype.submit=function(){if(!fixForm(this))FS.call(this)};
addEventListener('message',function(e){if(e.source!==parent||!e.data||!e.data.mz)return;var m=e.data;if(m.t==='back')history.back();else if(m.t==='fwd')history.forward();else if(m.t==='zoom'){document.documentElement.style.zoom=m.v}else if(m.t==='find'){try{window.find(m.q)}catch(x){}}});
function hello(){var ic=document.querySelector('link[rel~="icon"]');post({t:'page',url:C.base,title:document.title,icon:ic?abs(ic.getAttribute('href')):null,theme:(document.querySelector('meta[name=theme-color]')||{}).content||null})}
document.addEventListener('DOMContentLoaded',hello);addEventListener('load',hello);
var lastS=0;addEventListener('scroll',function(){var y=scrollY;if(Math.abs(y-lastS)>30){post({t:'scroll',dir:y>lastS?1:-1,y:y});lastS=y}},{passive:true});
})();</script>`;
}

function rewriteHtml(html, srv, tok, baseUrl) {
  // <base> existent: îl rezolvăm față de adresa reală și îl folosim pe al nostru
  let base = baseUrl;
  html = html.replace(/<base\b[^>]*href\s*=\s*["']?([^"' >]+)["']?[^>]*>/i, (_, hr) => { try { base = new URL(hr, baseUrl).href; } catch { /* rămâne */ } return ''; });
  // interdicțiile din pagină care ne-ar bloca
  html = html.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?(content-security-policy|x-frame-options)["']?[^>]*>/gi, '');
  html = html.replace(/<meta\b[^>]*charset[^>]*>/gi, '');
  html = html.replace(/(<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*content\s*=\s*["']\s*\d+\s*;\s*url\s*=\s*)([^"']+)/gi,
    (_, a, u) => { try { return a + srv + '/w/' + tok + '/d?u=' + encodeURIComponent(new URL(u.trim(), base).href); } catch { return _; } });
  // integritatea (SRI) nu se schimbă; scoatem doar crossorigin="use-credentials" care ar eșua
  html = html.replace(/crossorigin\s*=\s*["']use-credentials["']/gi, 'crossorigin="anonymous"');
  const head = `<meta charset="utf-8"><base href="${base.replace(/"/g, '&quot;')}">` + shim(srv, tok, baseUrl);
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, m => m + head);
  if (/<html\b[^>]*>/i.test(html)) return html.replace(/<html\b[^>]*>/i, m => m + '<head>' + head + '</head>');
  return head + html;
}

function errorPage(res, msg, target) {
  res.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': SANDBOX, 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><meta name="viewport" content="width=device-width"><body style="font:16px system-ui;padding:24px;color:#333">
<h2 style="font-weight:300">pagina nu se poate deschide pe telefon</h2><p>${String(msg).replace(/[<&]/g, '')}</p>
<p>Încearcă modul „server” din browser.</p><script>parent.postMessage({mz:1,t:'fail',url:${JSON.stringify(target || '').replace(/</g, '\\u003c')}},'*')</script>`);
}

async function handle(req, res, url, srvOrigin) {
  const m = /^\/w\/([\w-]{20,40})\/(d|r)$/.exec(url.pathname);
  if (!m) return false;
  const [, tok, kind] = m;
  const target = url.searchParams.get('u') || '';
  if (kind === 'r') { // CORS pentru fetch/XHR din pagina opacă
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(), true; }
  }
  if (!tokenOk(tok)) { if (kind === 'd') errorPage(res, 'Sesiunea browserului a expirat. Redeschide aplicația.', target); else { res.writeHead(403); res.end(); } return true; }
  if (!/^https?:\/\//i.test(target)) { res.writeHead(400); res.end('adresă invalidă'); return true; }
  let h0;
  try { h0 = new URL(target).hostname; } catch { res.writeHead(400); res.end(); return true; }
  // nu lăsăm proxy-ul să ajungă în rețeaua internă a serverului
  if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$|\[?f[cd])/i.test(h0) || h0 === process.env.MOZAIC_PUBLIC_IP || /\.local$/i.test(h0)) {
    if (kind === 'd') errorPage(res, 'Adresele interne nu se deschid prin modul telefon.', target); else { res.writeHead(403); res.end(); }
    return true;
  }
  try {
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req);
    const { r, url: final } = await upstream(req, target, body);
    const type = r.headers.get('content-type') || '';
    if (kind === 'd' && /text\/html|application\/xhtml/i.test(type)) {
      const buf = Buffer.from(await r.arrayBuffer());
      const cs = /charset=([\w-]+)/i.exec(type)?.[1] || /<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.subarray(0, 4096).toString('latin1'))?.[1] || 'utf-8';
      let html; try { html = new TextDecoder(cs).decode(buf); } catch { html = buf.toString('utf8'); }
      res.writeHead(r.status, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': SANDBOX, 'Cache-Control': 'no-store', 'X-Mozaic-Url': encodeURI(final.href) });
      return res.end(rewriteHtml(html, srvOrigin, tok, final.href)), true;
    }
    const hd = { 'Content-Type': type || 'application/octet-stream', 'Cache-Control': 'no-store' };
    if (kind === 'd') hd['Content-Security-Policy'] = SANDBOX;
    for (const k of ['content-range', 'accept-ranges', 'content-disposition', 'last-modified', 'etag']) { const v = r.headers.get(k); if (v) hd[k] = v; }
    if (!r.headers.get('content-encoding') && r.headers.get('content-length')) hd['Content-Length'] = r.headers.get('content-length');
    res.writeHead(r.status, hd);
    if (!r.body || req.method === 'HEAD') return res.end(), true;
    Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res);
    return true;
  } catch (e) {
    if (res.headersSent) { res.end(); return true; }
    if (kind === 'd') errorPage(res, e.name === 'TimeoutError' ? 'Site-ul nu a răspuns la timp.' : e.message, target);
    else { res.writeHead(502); res.end(); }
    return true;
  }
}

module.exports = { handle, newToken };
