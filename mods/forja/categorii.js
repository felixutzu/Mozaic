'use strict';
// Clasificare după reguli (topicuri, limbaj, descriere), cuvinte-cheie RO + EN.
const CATEGORII = {
  selfhosted: 'Self-hosted', ai: 'AI și LLM local', dev: 'Unelte pentru dezvoltatori', cli: 'Linie de comandă',
  media: 'Media', auto: 'Automatizări și casă', sec: 'Securitate', mobil: 'Android și mobil',
  web: 'Interfețe web', jocuri: 'Jocuri', date: 'Date și grafice',
};

// Cuvintele-cheie sunt minuscule; cele ≥ 5 litere se potrivesc și ca prefix (stream → streaming).
const CUVINTE = {
  selfhosted: ['self-hosted', 'selfhosted', 'self-host', 'selfhost', 'homelab', 'home-lab', 'docker-compose', 'self hosted',
    'autogăzduit', 'auto-găzduit', 'găzduire proprie', 'nas', 'reverse-proxy', 'proxmox', 'unraid', 'synology', 'dashboard-homelab'],
  ai: ['llm', 'llms', 'ollama', 'llama', 'llama-cpp', 'llamacpp', 'gguf', 'rag', 'gpt', 'chatgpt', 'openai', 'anthropic', 'claude',
    'gemma', 'mistral', 'qwen', 'deepseek', 'machine-learning', 'deep-learning', 'neural', 'transformers', 'diffusion',
    'stable-diffusion', 'embedding', 'embeddings', 'vector-database', 'langchain', 'ai-agent', 'ai-agents', 'agents', 'agent',
    'artificial-intelligence', 'generative-ai', 'genai', 'local-llm', 'inteligență artificială', 'învățare automată',
    'model de limbaj', 'whisper', 'speech-to-text', 'text-to-speech', 'tts', 'mcp', 'copilot', 'prompt', 'fine-tuning', 'pytorch'],
  dev: ['devtools', 'developer-tools', 'developer tools', 'sdk', 'library', 'framework', 'compiler', 'linter', 'formatter', 'debugger',
    'ide', 'editor', 'vscode', 'neovim', 'git', 'ci-cd', 'cicd', 'testing', 'api', 'rest-api', 'graphql', 'orm', 'monorepo',
    'build-tool', 'bundler', 'package-manager', 'devops', 'kubernetes', 'terraform', 'unelte pentru dezvoltatori', 'bibliotecă',
    'dezvoltatori', 'programare', 'webassembly', 'wasm', 'rust', 'golang', 'typescript', 'code-review', 'documentation'],
  cli: ['cli', 'terminal', 'command-line', 'commandline', 'command line', 'shell', 'bash', 'zsh', 'fish', 'tui', 'tmux', 'console',
    'linie de comandă', 'terminale', 'ncurses', 'powershell', 'dotfiles'],
  media: ['media', 'video', 'audio', 'music', 'muzică', 'streaming', 'podcast', 'photo', 'photos', 'foto', 'imagini', 'jellyfin', 'plex',
    'emby', 'subtitles', 'ffmpeg', 'youtube', 'torrent', 'ebook', 'comics', 'manga', 'anime', 'movies', 'filme', 'player', 'radio',
    'gallery', 'galerie', 'downloader', 'yt-dlp', 'transcoding', 'booklore', 'calibre', 'immich'],
  auto: ['home-assistant', 'homeassistant', 'home-automation', 'smart-home', 'smarthome', 'iot', 'automation', 'automatizări', 'casă inteligentă',
    'mqtt', 'zigbee', 'z-wave', 'esphome', 'domotica', 'raspberry-pi', 'arduino', 'esp32', 'workflow', 'n8n', 'zapier', 'cron',
    'scheduler', 'node-red', 'openhab', 'sensors', 'senzori', 'robot', 'rpa'],
  sec: ['security', 'securitate', 'pentest', 'pentesting', 'penetration-testing', 'hacking', 'infosec', 'cybersecurity', 'vulnerability',
    'vulnerabilități', 'exploit', 'malware', 'osint', 'encryption', 'criptare', 'password', 'parolă', 'parole', 'password-manager', 'vpn',
    'wireguard', 'firewall', 'privacy', 'confidențialitate', 'authentication', 'autentificare', 'oauth', 'ctf', 'forensics', 'red-team',
    'blue-team', '2fa', 'totp', 'passkey', 'secrets', 'tor', 'adblock', 'ad-blocker', 'antivirus'],
  mobil: ['android', 'kotlin', 'flutter', 'ios', 'swift', 'swiftui', 'react-native', 'mobile', 'mobil', 'termux', 'apk', 'jetpack-compose',
    'jetpack', 'xposed', 'magisk', 'lineageos', 'fdroid', 'f-droid', 'smartphone', 'telefon', 'dart', 'capacitor', 'ionic', 'pwa',
    'wear-os', 'android-app'],
  web: ['react', 'vue', 'svelte', 'sveltekit', 'angular', 'nextjs', 'next.js', 'nuxt', 'solidjs', 'htmx', 'tailwind', 'tailwindcss', 'css',
    'html', 'frontend', 'front-end', 'web-app', 'webapp', 'website', 'web-ui', 'webui', 'ui', 'ui-components', 'components', 'design-system',
    'interfață web', 'interfețe web', 'browser', 'browser-extension', 'chrome-extension', 'extension', 'javascript', 'astro', 'vite',
    'web-components', 'responsive', 'spa', 'cms', 'wordpress'],
  jocuri: ['game', 'games', 'game-engine', 'gamedev', 'game-development', 'gaming', 'joc', 'jocuri', 'unity', 'unreal', 'godot', 'bevy', 'pygame',
    'emulator', 'roguelike', 'rpg', 'fps', 'minecraft', 'steam', 'retro', 'arcade', 'puzzle', 'chess', 'șah', 'sandbox', 'voxel', 'opengl',
    'vulkan', 'raylib', 'sdl', 'sdl2', 'playstation', 'nintendo', 'mmo', 'multiplayer'],
  date: ['dataviz', 'data-visualization', 'visualization', 'vizualizare', 'charts', 'chart', 'grafice', 'graph', 'plot', 'plotting', 'dashboard',
    'database', 'databases', 'bază de date', 'baze de date', 'sql', 'sqlite', 'postgres', 'postgresql', 'mysql', 'mongodb', 'duckdb', 'redis',
    'clickhouse', 'analytics', 'analiză', 'data-science', 'data-analysis', 'data-engineering', 'etl', 'pandas', 'jupyter', 'grafana',
    'prometheus', 'observability', 'monitoring', 'time-series', 'timeseries', 'csv', 'spreadsheet', 'tabel', 'bi', 'metabase', 'd3',
    'visualisation', 'olap', 'data-pipeline', 'big-data', 'vector-db'],
};

// Limbajul dă un indiciu slab (1 punct), nu hotărăște singur.
const LIMBAJ = { kotlin: 'mobil', swift: 'mobil', dart: 'mobil', 'objective-c': 'mobil', shell: 'cli', powershell: 'cli',
  html: 'web', css: 'web', vue: 'web', svelte: 'web', typescript: 'web', gdscript: 'jocuri', 'c#': 'jocuri', jupyter: 'date',
  'jupyter notebook': 'date', sql: 'date', r: 'date' };
// Limbajele ambigue (c#, typescript) valorează 0.5; cele univoce 1.
const LIMBAJ_SLAB = new Set(['c#', 'typescript', 'html', 'css', 'r']);

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reCache = new Map();
function re(kw) {
  let r = reCache.get(kw);
  if (!r) {
    const scurt = kw.length < 5;
    r = new RegExp('(^|[^a-z0-9ăâîșț])' + esc(kw).replace(/[-_ ]/g, '[-_ ]?') + (scurt ? '($|[^a-z0-9ăâîșț])' : ''), 'i');
    reCache.set(kw, r);
  }
  return r;
}

function scoruri(p) {
  const sc = {};
  const topicuri = (p.topicuri || []).map(t => String(t).toLowerCase());
  const nume = String(p.nume || p.repo || '').toLowerCase();
  const text = (nume + ' . ' + String(p.descriere || '').toLowerCase());
  for (const id of Object.keys(CUVINTE)) {
    let s = 0;
    for (const kw of CUVINTE[id]) {
      const kn = kw.replace(/ /g, '-');
      if (topicuri.some(t => t === kn || t === kw)) s += 3;       // topic exact: indiciu puternic
      else if (kw.length >= 5 && topicuri.some(t => t.includes(kn))) s += 1.5;
      if (re(kw).test(text)) s += 1;
    }
    if (s) sc[id] = s;
  }
  const lb = LIMBAJ[String(p.limbaj || '').toLowerCase()];
  if (lb) sc[lb] = (sc[lb] || 0) + (LIMBAJ_SLAB.has(String(p.limbaj).toLowerCase()) ? 0.5 : 1);
  return sc;
}

function clasifica(p) {
  p = p || {};
  const sugerate = (p.categoriiSugerate || []).filter(c => CATEGORII[c]);
  if (sugerate.length) return { categorii: sugerate.slice(0, 2), sigur: true };
  const sc = scoruri(p);
  const ord = Object.entries(sc).sort((a, b) => b[1] - a[1]);
  if (!ord.length) return { categorii: [], sigur: false };
  const [id1, s1] = ord[0];
  const categorii = [id1];
  if (ord[1] && ord[1][1] >= 2 && ord[1][1] >= 0.6 * s1) categorii.push(ord[1][0]);
  // Sigur: un topic exact sau cel puțin două indicii și un câștigător clar față de al doilea.
  const clar = !ord[1] || s1 >= ord[1][1] * 1.5 || categorii.length === 2;
  return { categorii, sigur: s1 >= 2 && clar };
}

module.exports = { CATEGORII, clasifica };
