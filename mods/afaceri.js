'use strict';
// Afaceri: generare de PDF pentru aplicația Documente (Chromium în container, fără JavaScript).
// POST /afaceri/pdf {html, path} → scrie PDF-ul (atomic) la calea din dosarul utilizatorului.
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

module.exports = ctx => {
  const { resolvePath, relOf, json, bodyJson } = ctx;
  let busy = Promise.resolve();   // un singur Chromium odată

  function render(html, out) {
    const id = crypto.randomBytes(5).toString('hex');
    const dir = path.join(os.tmpdir(), 'afaceri-pdf-' + id);
    return new Promise((resolve, reject) => {
      fs.mkdirSync(dir, { recursive: true });
      const src = path.join(dir, 'doc.html'), pdf = path.join(dir, 'doc.pdf');
      fs.writeFileSync(src, html);
      execFile(process.env.CHROME || '/usr/bin/chromium', ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-pdf-header-footer',
        '--user-data-dir=' + path.join(dir, 'p'), '--print-to-pdf=' + pdf, 'file://' + src],
      { timeout: 40000, maxBuffer: 1 << 20 }, err => {
        try {
          if (!fs.existsSync(pdf)) throw new Error('nu s-a putut genera PDF-ul' + (err ? ': ' + String(err.message).split('\n')[0] : ''));
          const data = fs.readFileSync(pdf);
          const tmp = out + '.part-' + id;
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(tmp, data); fs.renameSync(tmp, out);
          resolve(data.length);
        } catch (e) { reject(e); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
      });
    });
  }

  return {
    async apiRoute(req, res, url, route) {
      if (route !== '/afaceri/pdf' || req.method !== 'POST') return false;
      try {
        const b = await bodyJson(req);
        const html = String(b.html || '');
        if (!html || html.length > 2e6) return json(res, 400, { error: 'document gol sau prea mare' });
        if (/http-equiv\s*=\s*["']?refresh|<script|<iframe|<object|<embed/i.test(html)) return json(res, 400, { error: 'conținut nepermis în document' });
        if (!/\.pdf$/i.test(String(b.path || ''))) return json(res, 400, { error: 'calea trebuie să se termine cu .pdf' });
        const out = resolvePath(b.path);
        const safe = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">';
        const job = busy.catch(() => {}).then(() => render(/<head>/i.test(html) ? html.replace(/<head>/i, '<head>' + safe) : safe + html, out));
        busy = job;
        const size = await job;
        return json(res, 200, { ok: true, path: relOf(out), size });
      } catch (e) { return json(res, 500, { error: e.message }); }
    },
  };
};
