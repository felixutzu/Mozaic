'use strict';
// Forja: surse din comunitate: Show HN (Algolia) și lobste.rs.
// Ambele întorc ProiectParțial[]; cheia de deduplicare vine din linkul GitHub, dacă există.

const MIN = 60 * 1000;
const OWNERI_INTERZISI = new Set(['orgs', 'sponsors', 'topics', 'settings', 'marketplace', 'features', 'about',
  'login', 'search', 'explore', 'collections', 'trending', 'apps', 'enterprise', 'pricing', 'security',
  'site', 'readme', 'notifications', 'join', 'signup', 'new', 'contact', 'customer-stories', 'resources',
  'solutions', 'readme', 'team', 'users', 'pulls', 'issues', 'codespaces', 'github', 'models']);

// Găsește primul link către un repo GitHub în text. Întoarce 'owner/repo' (minuscule) sau null.
// Ignoră github.com/orgs, /sponsors, /topics etc., gist.github.com și owner.github.io.
function extrageGithub(text) {
  if (!text || typeof text !== 'string') return null;
  const re = /(?:^|[^a-z0-9.-])(?:www\.)?github\.com\/([a-z0-9][a-z0-9-]*)\/([a-z0-9._-]+)/gi;
  let m;
  while ((m = re.exec(text))) {
    const owner = m[1].toLowerCase();
    const repo = m[2].toLowerCase().replace(/\.git$/, '').replace(/[.,;:_-]+$/, '');
    if (OWNERI_INTERZISI.has(owner) || !repo || /^\.+$/.test(repo)) continue;
    return owner + '/' + repo;
  }
  return null;
}

// url:<host+path fără www și fără / final> (fără query și fragment).
function cheieUrl(url) {
  if (!url || typeof url !== 'string') return null;
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(url) ? url : 'https://' + url); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const cale = u.pathname.replace(/\/+$/, '');
  return 'url:' + host + cale;
}

// Cheia unui element după toate textele date (primul cu link GitHub câștigă).
function cheieDin(...texte) {
  for (const t of texte) {
    const g = extrageGithub(t);
    if (g) return { cheie: 'gh:' + g, gh: g };
  }
  const c = cheieUrl(texte[0]); // doar primul argument e un url
  return c ? { cheie: c, gh: null } : null;
}

// Împarte titlul „Show HN: Nume – descriere” în nume și descriere.
function imparteTitlu(titlu) {
  const rest = String(titlu || '').replace(/^\s*show\s*hn\s*[:\-–—]?\s*/i, '').trim();
  const m = rest.match(/^(.{1,60}?)\s+(?:[-–—]+|:)\s+(.+)$/) || rest.match(/^([^:]{1,60}):\s+(.+)$/);
  if (m) return { nume: m[1].trim(), descriere: m[2].trim() };
  const nume = rest.length > 60 ? rest.slice(0, 57).trim() + '…' : rest;
  return { nume, descriere: rest };
}

function adauga(map, p) {
  const v = map.get(p.cheie);
  if (!v) { map.set(p.cheie, p); return; }
  for (const s of p.surse) if (!v.surse.includes(s)) v.surse.push(s);
  if (p.vitrina) v.vitrina = true;
  if (p.hn && !v.hn) v.hn = p.hn;
  if (p.gasit && (!v.gasit || p.gasit < v.gasit)) v.gasit = p.gasit;
}

module.exports = ({ http, db, log, topicuri } = {}) => {
  const L = (m) => { try { typeof log === 'function' ? log(m) : log?.warn?.(m); } catch { /* fără log */ } };

  async function showHN() {
    const r = await http.get('https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=points%3E5&hitsPerPage=50',
      { sursa: 'hn', json: true, ttl: 30 * MIN });
    const hits = r && r.status === 200 && r.data && r.data.hits;
    if (!Array.isArray(hits)) { L('forja/hn: răspuns lipsă (status ' + (r && r.status) + ')'); return []; }
    const map = new Map();
    for (const h of hits) {
      if (!h || !h.title || !h.objectID) continue;
      const { nume, descriere } = imparteTitlu(h.title);
      const k = cheieDin(h.url, h.story_text) ||
        { cheie: 'url:news.ycombinator.com/item?id=' + h.objectID, gh: null };
      const gasit = Date.parse(h.created_at) || Date.now();
      const [owner, repo] = k.gh ? k.gh.split('/') : [null, null];
      adauga(map, {
        cheie: k.cheie,
        nume: nume || (k.gh ? repo : h.title),
        owner, repo,
        url: k.gh ? 'https://github.com/' + k.gh : (h.url || 'https://news.ycombinator.com/item?id=' + h.objectID),
        homepage: k.gh && h.url && !/github\.com/i.test(h.url) ? h.url : null,
        descriere,
        surse: ['hn'],
        gasit,
        hn: { id: Number(h.objectID) || h.objectID, puncte: h.points || 0, comentarii: h.num_comments || 0, titlu: h.title },
        vitrina: true,
      });
    }
    return [...map.values()];
  }

  async function lobsters() {
    const map = new Map();
    const BUNE = /^(show|programming|release|devops|ai)$/;
    for (const cale of ['hottest', 'newest']) {
      let r;
      try { r = await http.get('https://lobste.rs/' + cale + '.json', { sursa: 'lobsters', json: true, ttl: 30 * MIN }); }
      catch (e) { L('forja/lobsters ' + cale + ': ' + (e && e.message)); continue; }
      if (!r || r.status !== 200 || !Array.isArray(r.data)) { L('forja/lobsters ' + cale + ': status ' + (r && r.status)); continue; }
      for (const it of r.data) {
        if (!it || !it.title) continue;
        const tags = Array.isArray(it.tags) ? it.tags : [];
        const k = cheieDin(it.url, it.description, it.description_plain);
        if (!(k && k.gh) && !tags.some((t) => BUNE.test(t))) continue;
        const kk = k || cheieDin(it.short_id_url);
        if (!kk) continue;
        const [owner, repo] = kk.gh ? kk.gh.split('/') : [null, null];
        adauga(map, {
          cheie: kk.cheie,
          nume: kk.gh ? repo : it.title,
          owner, repo,
          url: kk.gh ? 'https://github.com/' + kk.gh : (it.url || it.short_id_url),
          homepage: kk.gh && it.url && !/github\.com/i.test(it.url) ? it.url : null,
          descriere: it.title,
          surse: ['lobsters'],
          gasit: Date.parse(it.created_at) || Date.now(),
          hn: null,
          vitrina: tags.includes('show'),
        });
      }
    }
    return [...map.values()];
  }

  async function colecteaza() {
    const rez = [];
    for (const f of [showHN, lobsters]) {
      try { rez.push(...await f()); } catch (e) { L('forja/comunitate: ' + (e && e.message)); }
    }
    return rez;
  }

  return { colecteaza };
};

module.exports.extrageGithub = extrageGithub;
module.exports.cheieUrl = cheieUrl;
module.exports.cheieDin = cheieDin;
module.exports.imparteTitlu = imparteTitlu;
