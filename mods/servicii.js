// Servicii pe gazdă: WebSocket prin tunelul /p/<port>/ + starea containerelor (citită prin tunel)
const net = require('net');
const tls = require('tls');
const fs = require('fs');
const path = require('path');
const http = require('http');

module.exports = ctx => {
  let gw = '172.17.0.1';
  try {
    const line = fs.readFileSync('/proc/net/route', 'utf8').split('\n').find(l => l.split('\t')[1] === '00000000');
    if (line) { const hex = line.split('\t')[2]; gw = [3, 2, 1, 0].map(i => parseInt(hex.substr(i * 2, 2), 16)).join('.'); }
  } catch { /* implicit */ }
  const DEFAULT = [{ port: 80, name: 'Tărâm (jocul)', tls: false }, { port: 3001, name: 'Desktop', tls: true }];
  const known = () => { try { const a = JSON.parse(fs.readFileSync(path.join(ctx.STATE, 'tunnels.json'), 'utf8')); return Array.isArray(a) ? a : DEFAULT; } catch { return DEFAULT; } };

  function probe(port, p, timeout = 2500) {
    return new Promise(resolve => {
      const r = http.request({ host: gw, port, path: p, method: 'GET', timeout }, x => {
        let n = 0; x.on('data', c => { n += c.length; if (n > 4096) x.destroy(); }); x.on('end', () => resolve(x.statusCode)); x.on('close', () => resolve(x.statusCode));
      });
      r.on('error', () => resolve(0)); r.on('timeout', () => { r.destroy(); resolve(0); }); r.end();
    });
  }

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/servicii/stare') return false;
      const [kiwix, cod] = await Promise.all([probe(8085, '/'), probe(8086, '/')]);
      let dl = null; try { dl = JSON.parse(fs.readFileSync(path.join(ctx.STATE, 'kiwix.json'), 'utf8')); } catch { /* fără */ }
      let st = null; try { st = JSON.parse(fs.readFileSync(path.join(ctx.STATE, 'servicii.json'), 'utf8')); } catch { /* fără */ }
      const want = ['taram', 'desktop', 'mozaic', 'kiwix', 'cod'];
      const items = st ? st.items.filter(i => want.includes(i.name)) : [];
      return ctx.json(res, 200, { gw, kiwix: kiwix > 0 && kiwix < 500, cod: cod > 0 && cod < 500, dl, items, age: st ? Math.round(Date.now() / 1000 - st.t) : null });
    },
    upgrade(req, sock, head, url) {
      const m = /^\/p\/(\d{1,5})(\/.*)?$/.exec(url.pathname);
      if (!m) return false;
      const port = +m[1];
      const t = known().find(x => x.port === port);
      if (!t) { sock.write('HTTP/1.1 403 Forbidden\r\n\r\n'); sock.destroy(); return true; }
      const rest = (m[2] || '/') + url.search;
      const headers = { ...req.headers, host: `${gw}:${port}`, origin: `${t.tls ? 'https' : 'http'}://${gw}:${port}` };
      delete headers.cookie; delete headers.referer;
      let lines = `${req.method} ${rest} HTTP/1.1\r\n`;
      for (const [k, v] of Object.entries(headers)) for (const x of [].concat(v)) lines += `${k}: ${x}\r\n`;
      lines += '\r\n';
      const up = t.tls ? tls.connect({ host: gw, port, rejectUnauthorized: false }) : net.connect(port, gw);
      const ev = t.tls ? 'secureConnect' : 'connect';
      const close = () => { try { sock.destroy(); } catch { /* */ } try { up.destroy(); } catch { /* */ } };
      up.once(ev, () => {
        up.write(lines);
        if (head && head.length) up.write(head);
        sock.pipe(up); up.pipe(sock);
      });
      up.on('error', () => { try { sock.write('HTTP/1.1 502 Bad Gateway\r\n\r\n'); } catch { /* */ } close(); });
      sock.on('error', close); up.on('close', close); sock.on('close', close);
      sock.setNoDelay(true); sock.setKeepAlive(true, 30000);
      return true;
    },
  };
};
