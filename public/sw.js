'use strict';
// Mozaic — service worker: notificări push și „Trimite la Mozaic” din meniul Partajare.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: 'Mozaic', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // dacă aplicația e deschisă și vizibilă, îi spunem ei (arată bula ei), fără notificare de sistem
    const vis = wins.find(w => w.visibilityState === 'visible' && w.focused && new URL(w.url).pathname.startsWith('/clasic'));
    if (vis && d.kind !== 'alarm') { vis.postMessage({ t: 'push', d }); return; }
    await self.registration.showNotification(d.title || 'Mozaic', {
      body: d.body || '', tag: d.tag, data: { url: d.url || '/clasic/' },
      icon: '/icon-192.png', badge: '/icon-192.png',
      renotify: !!d.tag, requireInteraction: d.kind === 'alarm' || d.kind === 'security',
      vibrate: d.kind === 'alarm' ? [400, 200, 400, 200, 400, 200, 800] : [80, 60, 80],
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || '/clasic/';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = wins.find(w => new URL(w.url).pathname.startsWith(new URL(url, self.location.origin).pathname.split('#')[0]));
    if (same) { await same.focus(); same.postMessage({ t: 'open', url }); return; }
    await self.clients.openWindow(url);
  })());
});

// „Partajare → Mozaic”: fișierele merg în /Primite, textul și linkul în lista Primite
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.pathname !== '/share-target' || e.request.method !== 'POST') return;
  e.respondWith((async () => {
    const back = '/clasic/#primite';
    try {
      const fd = await e.request.formData();
      const files = [];
      const stamp = new Date().toISOString().slice(0, 10);
      for (const f of fd.getAll('files')) {
        if (!(f instanceof File) || !f.size && !f.name) continue;
        const name = (f.name || 'fișier').replace(/[\\/]/g, '_');
        const p = `/Primite/${stamp}/${name}`;
        const r = await fetch('/api/file?path=' + encodeURIComponent(p), { method: 'PUT', headers: { 'x-mozaic': '1' }, body: f, credentials: 'same-origin' });
        if (r.status === 401) return Response.redirect('/clasic/', 303);
        files.push(p);
      }
      await fetch('/api/inbox/add', { method: 'POST', credentials: 'same-origin', headers: { 'x-mozaic': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: fd.get('title') || '', text: fd.get('text') || '', url: fd.get('url') || '', files }) });
    } catch { /* afișăm oricum lista */ }
    return Response.redirect(back, 303);
  })());
});
