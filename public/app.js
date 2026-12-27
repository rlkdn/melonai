'use strict';
/* Orient AI — frontend (sem dependências). Dados locais em localStorage. */
const $ = (sel) => document.querySelector(sel);
const LS = {
  conversations: 'orient.conversations.v1',
  settings: 'orient.settings.v1',
  memory: 'orient.memory.v1',
  projects: 'orient.projects.v1',
  lastGreeting: 'orient.lastGreeting',
};
/* Migração de identidade (2026-12-27): quem já usava o app com o nome
   anterior tinha os dados nas chaves "melon.*". Copia para as chaves
   "orient.*" sem apagar as antigas, para não perder conversas,
   configurações, memória nem projetos. */
(function migrateLegacyStorage() {
  try {
    for (const key of Object.values(LS)) {
      const legacyKey = key.replace(/^orient\./, 'melon.');
      if (localStorage.getItem(key) === null && localStorage.getItem(legacyKey) !== null) {
        localStorage.setItem(key, localStorage.getItem(legacyKey));
      }
    }
    const saved = JSON.parse(localStorage.getItem(LS.settings) || '{}');
    if (saved && saved.agentName === 'MELON') {
      saved.agentName = 'ORIENT';
      localStorage.setItem(LS.settings, JSON.stringify(saved));
    }
  } catch { /* armazenamento indisponível: segue com os padrões */ }
})();

/* Ícones SVG (traço, currentColor) — sem emojis na interface. */
const ICONS = {
  chat: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/></svg>',
  folder: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>',
  image: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-5 3 3 4-4 4 4"/></svg>',
  file: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h8l5 5v15H6Z"/><path d="M14 2v5h5"/></svg>',
  layers: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  speak: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z"/><path d="M7 10l4.2-7.2c1.6 0 2.8 1.2 2.8 2.8L13.4 10H20a2 2 0 0 1 2 2.4l-1.2 7A2 2 0 0 1 18.8 21H7"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1Z"/><path d="M17 14l-4.2 7.2c-1.6 0-2.8-1.2-2.8-2.8l.6-4.4H4a2 2 0 0 1-2-2.4l1.2-7A2 2 0 0 1 5.2 3H17"/></svg>',
  regen: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  code: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
  clip: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 12.5-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L13 5a3.7 3.7 0 0 1 5.2 5.2l-8.2 8.2a1.85 1.85 0 0 1-2.6-2.6L14 9.2"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2Z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  brain: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a4 4 0 0 0-4 4 4 4 0 0 0-2 7.5A4 4 0 0 0 9 21c1.7 0 3-1.3 3-3Z"/><path d="M12 3a4 4 0 0 1 4 4 4 4 0 0 1 2 7.5A4 4 0 0 1 15 21c-1.7 0-3-1.3-3-3Z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6Z"/></svg>',
  spark: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/></svg>',
  compose: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  target: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>',
  tasks: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 6.5 2 2 3.5-4"/><path d="M12 6h8.5"/><path d="m3.5 12.5 2 2 3.5-4"/><path d="M12 12h8.5"/><path d="m3.5 18.5 2 2 3.5-4"/><path d="M12 18h8.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  plug: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7V3.5M15 7V3.5M6.5 7h11V11a5.5 5.5 0 0 1-11 0Z"/><path d="M12 16.5V21"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 8h9M17.5 8H20M4 16h3.5M12 16h8"/><circle cx="15" cy="8" r="2.4"/><circle cx="9.5" cy="16" r="2.4"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/></svg>',
  monitor: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M6.5 10.5 12 16l5.5-5.5"/><path d="M4 20h16"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/></svg>',
  archive: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9"/><path d="M10 13.5h4"/></svg>',
  dots: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  chevD: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  activity: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2.5 3h5L17 12h4"/><path d="M5.5 4.5h13L21 12v6.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V12Z"/></svg>',
};

/* Modos de inteligência (o modelo real de cada um vem de /api/health). */
const MODES = [
  { id: 'fast', icon: 'bolt', title: 'Rápido', text: 'Respostas curtas e diretas, com o menor tempo de espera.' },
  { id: 'smart', icon: 'spark', title: 'Inteligente', text: 'O equilíbrio padrão para conversar, escrever e aprender.' },
  { id: 'reasoning', icon: 'brain', title: 'Raciocínio avançado', text: 'Mais tempo pensando em problemas difíceis, passo a passo.' },
  { id: 'search', icon: 'globe', title: 'Pesquisa', text: 'Busca na internet com fontes, quando a busca está configurada no servidor.' },
  { id: 'code', icon: 'code', title: 'Programador', text: 'Código, depuração e explicações técnicas.' },
];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function loadJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
}

const state = {
  conversations: loadJSON(LS.conversations, []),
  settings: Object.assign(
    { name: '', theme: 'dark', personality: 'equilibrada', voiceAuto: false, mode: 'smart', agentName: 'ORIENT', toolsEnabled: true, agentMaxSteps: 8, proactivity: false, proactiveTime: '08:00' },
    loadJSON(LS.settings, {})
  ),
  memory: loadJSON(LS.memory, []),
  projects: loadJSON(LS.projects, []),
  projectFilter: null,
  nav: 'chats',
  currentId: null,
  showArchived: false,
  search: '',
  attachments: [],
  generating: false,
  abort: null,
  health: null,
  agent: null, // estado do agente vindo do servidor (/api/agent/state)
};

function save() {
  localStorage.setItem(LS.conversations, JSON.stringify(state.conversations));
  localStorage.setItem(LS.settings, JSON.stringify(state.settings));
  localStorage.setItem(LS.memory, JSON.stringify(state.memory));
  localStorage.setItem(LS.projects, JSON.stringify(state.projects));
}
function projectName(id) {
  const proj = state.projects.find((pr) => pr.id === id);
  return proj ? proj.name : '';
}
function currentChat() { return state.conversations.find((c) => c.id === state.currentId) || null; }

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3400);
}

/* ------------------------------------------------------------------ */
/* Saudação da tela inicial                                                   */
/* ------------------------------------------------------------------ */
function pickGreeting() {
  const name = state.settings.name.trim();
  $('#greeting').textContent = name ? `Bom ter você por aqui, ${name}.` : 'Bom ter você por aqui.';
  $('#greetingSub').textContent = 'Em que posso ajudar hoje?';
}

const SUGGESTIONS = [
  { icon: 'pen', title: 'Escrever algo', text: 'Um texto, e-mail ou história a partir de uma ideia', prompt: 'Me ajude a escrever ' },
  { icon: 'code', title: 'Programar', text: 'Código, depuração e explicação passo a passo', prompt: 'Escreva um código que ', mode: 'code' },
  { icon: 'book', title: 'Aprender alguma coisa', text: 'Explique qualquer tema no meu ritmo', prompt: 'Me explique de forma simples: ' },
  { icon: 'clip', title: 'Analisar um arquivo', text: 'Anexe texto, CSV, JSON ou imagem pelo botão de anexo', prompt: 'Analise o arquivo que vou anexar e resuma os pontos principais.' },
  { icon: 'globe', title: 'Pesquisar na internet', text: 'Respostas com fontes (requer busca configurada)', prompt: 'Pesquise sobre ', mode: 'search' },
  { icon: 'bulb', title: 'Criar uma ideia', text: 'Brainstorm sem julgamento', prompt: 'Me dê ideias criativas para ' },
];
function renderSuggestions() {
  $('#suggestions').innerHTML = SUGGESTIONS.map((s, i) => `
    <button class="suggestion-card" data-suggestion="${i}">
      <span class="s-icon" aria-hidden="true">${ICONS[s.icon] || ''}</span>
      <span class="s-title">${esc(s.title)}</span>
      <span class="s-text">${esc(s.text)}</span>
    </button>`).join('');
  document.querySelectorAll('[data-suggestion]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = SUGGESTIONS[Number(btn.dataset.suggestion)];
      if (s.mode) setMode(s.mode);
      const input = $('#input');
      input.value = s.prompt;
      autogrow();
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  });
}

/* ------------------------------------------------------------------ */
/* Markdown seguro (escapa HTML antes de formatar)                     */
/* ------------------------------------------------------------------ */
function inlineMd(text) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return s;
}
function renderMarkdown(src) {
  const lines = String(src || '').split('\n');
  const out = [];
  let i = 0;
  let list = null; // 'ul' | 'ol'
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };

  while (i < lines.length) {
    const line = lines[i];

    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      closeList();
      const lang = fence[1] || 'código';
      const code = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++]);
      i++; // fecha a cerca
      out.push(
        `<div class="code-block"><div class="code-head"><span>${esc(lang)}</span>` +
        `<button data-copy-code>Copiar</button></div>` +
        `<pre><code>${esc(code.join('\n'))}</code></pre></div>`
      );
      continue;
    }

    // Tabela: linha com | seguida de linha separadora |---|
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      closeList();
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push('<div class="table-wrap"><table><thead><tr>' +
        head.map((c) => `<th>${inlineMd(c)}</th>`).join('') + '</tr></thead><tbody>' +
        rows.map((r) => '<tr>' + r.map((c) => `<td>${inlineMd(c)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) { closeList(); const n = heading[1].length; out.push(`<h${n}>${inlineMd(heading[2])}</h${n}>`); i++; continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { closeList(); out.push('<hr>'); i++; continue; }
    if (/^\s*>\s?/.test(line)) {
      closeList();
      const quote = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${quote.map(inlineMd).join('<br>')}</blockquote>`);
      continue;
    }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      const kind = ul ? 'ul' : 'ol';
      if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inlineMd((ul || ol)[1])}</li>`);
      i++; continue;
    }
    closeList();
    if (line.trim() === '') { i++; continue; }
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== '' &&
           !/^(#{1,4}\s|```|\s*[-*+]\s|\s*\d+[.)]\s|\s*>)/.test(lines[i])) {
      para.push(lines[i++]);
    }
    out.push(`<p>${para.map(inlineMd).join('<br>')}</p>`);
  }
  closeList();
  return out.join('');
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */
function renderSidebar() {
  const q = state.search.trim().toLowerCase();
  const archived = state.conversations.filter((c) => c.archived);
  $('#archivedCount').textContent = archived.length ? String(archived.length) : '';
  $('#archivedToggle').setAttribute('aria-pressed', String(state.showArchived));

  const chip = $('#projectFilterChip');
  if (state.projectFilter && projectName(state.projectFilter)) {
    chip.hidden = false;
    $('#projectFilterName').textContent = 'Projeto: ' + projectName(state.projectFilter);
  } else {
    chip.hidden = true;
    state.projectFilter = null;
  }

  let list = state.conversations
    .filter((c) => c.archived === state.showArchived)
    .filter((c) => !state.projectFilter || c.projectId === state.projectFilter)
    .filter((c) => !q || c.title.toLowerCase().includes(q) ||
      c.messages.some((m) => (m.content || '').toLowerCase().includes(q)))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const groups = state.showArchived
    ? [['Arquivadas', list]]
    : [['Hoje', list.filter((c) => c.updatedAt >= today.getTime())],
       ['Anteriores', list.filter((c) => c.updatedAt < today.getTime())]];

  const html = groups.filter(([, items]) => items.length).map(([label, items]) =>
    `<div class="chat-group-label">${label}</div>` + items.map((c) => `
      <div class="chat-item ${c.id === state.currentId ? 'active' : ''}" data-chat="${c.id}" role="button" tabindex="0">
        <span class="chat-icon" aria-hidden="true">${ICONS.chat}</span>
        <span class="chat-title" title="${esc(c.title)}">${esc(c.title)}</span>
        ${c.projectId && projectName(c.projectId) ? `<span class="chat-project-tag" title="Projeto">${esc(projectName(c.projectId))}</span>` : ''}
        <button class="chat-menu-btn" data-menu="${c.id}" title="Opções da conversa" aria-label="Opções da conversa" aria-haspopup="menu" aria-expanded="false">${ICONS.dots}</button>
      </div>`).join('')
  ).join('');

  $('#chatList').innerHTML = html || `<p class="empty-list">${
    q ? 'Nenhuma conversa encontrada para essa busca.'
      : state.projectFilter ? 'Nenhuma conversa neste projeto ainda.'
      : state.showArchived ? 'Nenhuma conversa arquivada.'
      : 'Nenhuma conversa ainda.<br>Comece pela tela inicial.'}</p>`;

  document.querySelectorAll('[data-chat]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-menu]')) return;
      openChat(el.dataset.chat);
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') openChat(el.dataset.chat); });
  });
  document.querySelectorAll('[data-menu]').forEach((btn) => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); openChatMenu(btn.dataset.menu, btn); });
  });
}

function chatAction(act, id, arg) {
  closeChatMenu();
  const chat = state.conversations.find((c) => c.id === id);
  if (!chat) return;
  if (act === 'project') {
    chat.projectId = arg || null;
    save(); renderSidebar();
    toast(arg ? `Conversa movida para "${projectName(arg)}".` : 'Conversa removida do projeto.');
    return;
  }
  if (act === 'export') {
    exportChatMd(chat);
  } else if (act === 'rename') {
    const title = prompt('Novo título da conversa:', chat.title);
    if (title && title.trim()) { chat.title = title.trim().slice(0, 120); save(); renderSidebar(); renderTopbar(); }
  } else if (act === 'archive') {
    chat.archived = !chat.archived;
    save(); renderSidebar(); renderTopbar();
    toast(chat.archived ? 'Conversa arquivada.' : 'Conversa desarquivada.');
  } else if (act === 'delete') {
    if (!confirm(`Excluir a conversa "${chat.title}"? Isso não tem volta.`)) return;
    state.conversations = state.conversations.filter((c) => c.id !== id);
    if (state.currentId === id) { state.currentId = null; pickGreeting(); renderMessages(); }
    save(); renderSidebar(); renderTopbar();
    toast('Conversa excluída.');
  }
}

function closeChatMenu() { closeDropdown($('#chatMenu')); }
function openChatMenu(id, anchor) {
  const chat = state.conversations.find((c) => c.id === id);
  if (!chat) return;
  const menu = $('#chatMenu');
  const projectItems = state.projects.map((pr) => `
    <button class="menu-item ${chat.projectId === pr.id ? 'active' : ''}" data-menu-act="project" data-arg="${pr.id}" role="menuitem">
      <span class="menu-ic">${ICONS.folder}</span><span>${esc(pr.name)}</span><span class="menu-check">${ICONS.check}</span>
    </button>`).join('');
  menu.innerHTML = `
    <button class="menu-item" data-menu-act="rename" role="menuitem"><span class="menu-ic">${ICONS.edit}</span><span>Renomear</span></button>
    <button class="menu-item" data-menu-act="archive" role="menuitem"><span class="menu-ic">${ICONS.archive}</span><span>${chat.archived ? 'Desarquivar' : 'Arquivar'}</span></button>
    <button class="menu-item" data-menu-act="export" role="menuitem"><span class="menu-ic">${ICONS.download}</span><span>Exportar conversa</span><small class="menu-hint">Markdown</small></button>
    <div class="menu-sep"></div>
    <p class="menu-label">Mover para projeto</p>
    ${projectItems || '<p class="menu-label">Nenhum projeto ainda — crie em "Meus projetos".</p>'}
    ${chat.projectId ? '<button class="menu-item" data-menu-act="project" data-arg="" role="menuitem"><span class="menu-ic">${ICONS.x}</span><span>Remover do projeto</span></button>' : ''}
    <div class="menu-sep"></div>
    <button class="menu-item danger" data-menu-act="delete" role="menuitem"><span class="menu-ic">${ICONS.trash}</span><span>Excluir conversa</span></button>`;
  openDropdown(menu, anchor, { align: 'right' });
  menu.querySelectorAll('[data-menu-act]').forEach((btn) => {
    btn.addEventListener('click', () => chatAction(btn.dataset.menuAct, id, btn.dataset.arg));
  });
}

function openChat(id) {
  if (state.generating) stopGeneration();
  state.currentId = id;
  renderSidebar();
  renderMessages();
  closeSidebarMobile();
}
function newChat() {
  if (state.generating) stopGeneration();
  state.currentId = null;
  state.showArchived = false;
  pickGreeting();
  renderSidebar();
  renderMessages();
  closeSidebarMobile();
  if (!IS_MOBILE()) $('#input').focus();
}

/* ------------------------------------------------------------------ */
/* Mensagens                                                           */
/* ------------------------------------------------------------------ */
function renderMessages() {
  renderTopbar();
  const chat = currentChat();
  const has = Boolean(chat && chat.messages.length);
  $('#welcome').hidden = has;
  $('#main').classList.toggle('is-welcome', !has);
  const box = $('#messages');
  if (typeof syncMobileHome === 'function') syncMobileHome();
  if (!has) { box.innerHTML = ''; return; }
  box.innerHTML = chat.messages.map((m, idx) => messageHtml(m, idx)).join('');
  bindMessageActions();
  scrollToBottom(false);
}

function messageHtml(m, idx) {
  const images = (m.images || []).length
    ? `<div class="msg-images">${m.images.map((src) => `<img src="${src}" alt="Imagem anexada">`).join('')}</div>` : '';
  const files = (m.files || []).length
    ? `<div class="msg-files">Anexos: ${m.files.map(esc).join(' · ')}</div>` : '';
  const warnings = (m.warnings || []).map((w) => `<div class="warning-note">${esc(w)}</div>`).join('');

  if (m.role === 'user') {
    return `<div class="msg user" data-msg="${idx}">
      ${images}${files}
      <div class="bubble">${esc(m.content)}</div>
      <div class="msg-actions">
        <button data-mact="copy" data-idx="${idx}" title="Copiar" aria-label="Copiar mensagem">${ICONS.copy}</button>
        <button data-mact="edit" data-idx="${idx}" title="Editar e reenviar" aria-label="Editar mensagem">${ICONS.edit}</button>
      </div></div>`;
  }
  const body = m.error
    ? `<div class="error-note">${esc(m.error)}</div>`
    : m.content
      ? `<div class="md">${renderMarkdown(m.content)}</div>`
      : (m.activity && m.activity.status ? '' : `<div class="typing" aria-label="Gerando resposta"><img class="typing-symbol orient-symbol" src="/assets/orient-symbol.png" alt="" aria-hidden="true"><span></span><span></span><span></span><em>${esc(state.settings.agentName || 'ORIENT')} está pensando</em></div>`);
  return `<div class="msg assistant" data-msg="${idx}">
    <span class="msg-avatar" aria-hidden="true"><img class="orient-symbol" src="/assets/orient-symbol.png" alt=""></span>
    <div class="msg-main">
    <div class="bubble">${warnings}${agentActivityHtml(m, idx)}${body}${agentOptionsHtml(m, idx)}</div>
    <div class="msg-actions">
      <button data-mact="copy" data-idx="${idx}" title="Copiar resposta" aria-label="Copiar resposta">${ICONS.copy}</button>
      <button data-mact="speak" data-idx="${idx}" title="Ouvir resposta" aria-label="Ouvir resposta">${ICONS.speak}</button>
      <button data-mact="up" data-idx="${idx}" class="${m.feedback === 'up' ? 'voted' : ''}" title="Boa resposta" aria-label="Boa resposta">${ICONS.up}</button>
      <button data-mact="down" data-idx="${idx}" class="${m.feedback === 'down' ? 'voted' : ''}" title="Resposta ruim" aria-label="Resposta ruim">${ICONS.down}</button>
      <button data-mact="regen" data-idx="${idx}" title="Regenerar resposta" aria-label="Regenerar resposta">${ICONS.regen}</button>
    </div></div></div>`;
}

function bindMessageActions() {
  document.querySelectorAll('[data-copy-code]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.closest('.code-block').querySelector('code').textContent;
      await copyText(code);
      btn.textContent = 'Copiado!';
      setTimeout(() => { btn.textContent = 'Copiar'; }, 1500);
    });
  });
  document.querySelectorAll('[data-mact]').forEach((btn) => {
    btn.addEventListener('click', () => messageAction(btn.dataset.mact, Number(btn.dataset.idx)));
  });
  document.querySelectorAll('[data-agent-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.generating) return;
      const chat = currentChat();
      const msg = chat && chat.messages[Number(btn.dataset.idx)];
      if (msg && msg.options) msg.options.answered = btn.dataset.agentOption;
      $('#input').value = btn.dataset.agentOption;
      autogrow();
      send();
    });
  });
}

function agentActivityHtml(m, idx) {
  const a = m.activity;
  if (!a || (!a.status && !(a.tools || []).length && !(a.todo || []).length && !(a.subagents || []).length)) return '';
  const tools = (a.tools || []).map((t) => `
    <details class="agent-tool ${t.done ? '' : 'running'} ${t.error ? 'failed' : ''}">
      <summary><span class="tool-dot" aria-hidden="true">${t.done ? (t.error ? '✕' : '✓') : '…'}</span><span>${esc(t.summary || t.name)}</span></summary>
      ${t.detail ? `<pre>${esc(t.detail)}</pre>` : ''}
      ${t.url ? `<p style="margin:6px 0 2px 16px"><a href="${esc(t.url)}" target="_blank" rel="noopener">Abrir arquivo</a> · <a href="${esc(t.url)}&download=1">Baixar</a></p>` : ''}
    </details>`).join('');
  const todo = (a.todo || []).length ? `<div class="agent-todo">${a.todo.map((it) => `
    <div class="todo-item ${it.status}"><span class="todo-check" aria-hidden="true">${it.status === 'done' ? '✓' : it.status === 'doing' ? '◐' : '○'}</span><span class="todo-text">${esc(it.text)}</span></div>`).join('')}</div>` : '';
  const subs = (a.subagents || []).length ? `<div class="agent-subagents">${a.subagents.map((sa) =>
    `<div>${sa.status === 'done' ? '✓' : sa.status === 'error' ? '✕' : '…'} Subagente: ${esc(sa.title)}${sa.status === 'running' ? ' (trabalhando…)' : ''}</div>`).join('')}</div>` : '';
  const detailCount = (a.tools || []).length + (a.subagents || []).length;
  const details = (tools || todo || subs)
    ? `<details class="agent-details" ${a.status ? 'open' : ''}>
        <summary><span>Atividade do agente${detailCount ? ` · ${detailCount} ${detailCount === 1 ? 'ação' : 'ações'}` : ''}</span>${ICONS.chevD}</summary>
        ${tools ? `<div class="agent-tools">${tools}</div>` : ''}${todo}${subs}
      </details>` : '';
  return `<div class="agent-activity" aria-label="Atividade do agente">
    ${a.status ? `<div class="agent-status"><span class="pulse" aria-hidden="true"></span>${esc(a.status)}</div>` : ''}
    ${details}
  </div>`;
}
function agentOptionsHtml(m, idx) {
  if (!m.options || !(m.options.options || []).length) return '';
  const answered = m.options.answered;
  return `<div class="agent-options">
    ${m.options.question ? `<div class="opt-question">${esc(m.options.question)}</div>` : ''}
    <div class="opt-row">${m.options.options.map((o) =>
      `<button class="opt-btn" data-agent-option="${esc(o)}" data-idx="${idx}" ${answered ? 'disabled' : ''}>${esc(o)}${answered === o ? `<span class="opt-check">${ICONS.check}</span>` : ''}</button>`).join('')}</div>
  </div>`;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copiado.'); }
  catch { toast('Não consegui copiar automaticamente.'); }
}

function messageAction(act, idx) {
  const chat = currentChat();
  if (!chat) return;
  const m = chat.messages[idx];
  if (!m) return;
  if (act === 'copy') copyText(m.content || '');
  else if (act === 'speak') speak(m.content || '');
  else if (act === 'up' || act === 'down') {
    m.feedback = m.feedback === act ? null : act;
    save(); renderMessages();
  } else if (act === 'regen') {
    if (state.generating) return;
    chat.messages = chat.messages.slice(0, idx); // volta até a pergunta anterior
    save(); renderMessages();
    generate();
  } else if (act === 'edit') {
    if (state.generating) return;
    const wrap = document.querySelector(`[data-msg="${idx}"]`);
    wrap.innerHTML = `<div class="edit-box">
      <textarea id="editArea">${esc(m.content)}</textarea>
      <div class="btn-row">
        <button class="btn" id="editCancel">Cancelar</button>
        <button class="btn primary" id="editSave">Salvar e reenviar</button>
      </div></div>`;
    const area = $('#editArea');
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
    $('#editCancel').addEventListener('click', renderMessages);
    $('#editSave').addEventListener('click', () => {
      const text = area.value.trim();
      if (!text) return;
      m.content = text;
      chat.messages = chat.messages.slice(0, idx + 1);
      chat.updatedAt = Date.now();
      save(); renderMessages();
      generate();
    });
  }
}

function scrollToBottom(smooth = true) {
  const area = $('#scrollArea');
  area.scrollTo({ top: area.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
}

/* ------------------------------------------------------------------ */
/* Envio + streaming                                                   */
/* ------------------------------------------------------------------ */
function ensureChat(firstText) {
  let chat = currentChat();
  if (!chat) {
    chat = {
      id: uid(),
      title: firstText.replace(/\s+/g, ' ').slice(0, 48) || 'Nova conversa',
      archived: false,
      projectId: state.projectFilter || null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    state.conversations.unshift(chat);
    state.currentId = chat.id;
  }
  return chat;
}

function apiMessages(chat) {
  return chat.messages
    .filter((m) => !m.error && (m.content || (m.images || []).length))
    .map((m) => {
      const text = m.role === 'user' && m.attachmentText
        ? `${m.content}\n\n--- Conteúdo dos arquivos anexados ---\n${m.attachmentText}`
        : m.content;
      if ((m.images || []).length) {
        return {
          role: m.role,
          content: [
            { type: 'text', text: text || 'Descreva esta imagem.' },
            ...m.images.map((url) => ({ type: 'image_url', image_url: { url } })),
          ],
        };
      }
      return { role: m.role, content: text };
    });
}

async function send() {
  if (!navigator.onLine) { toast('Sem conexão: a interface abre offline, mas a ORIENT precisa de internet para responder.'); return; }
  const input = $('#input');
  const text = input.value.trim();
  if ((!text && !state.attachments.length) || state.generating) return;

  const chat = ensureChat(text || 'Arquivo anexado');
  const images = state.attachments.filter((a) => a.kind === 'image').map((a) => a.dataUrl);
  const textFiles = state.attachments.filter((a) => a.kind === 'text');
  chat.messages.push({
    role: 'user',
    content: text,
    images,
    files: state.attachments.map((a) => a.name),
    attachmentText: textFiles.map((a) => `### ${a.name}\n${a.text}`).join('\n\n') || undefined,
  });
  chat.updatedAt = Date.now();
  state.attachments = [];
  renderAttachments();
  input.value = '';
  autogrow();
  save(); renderSidebar(); renderMessages();
  await generate();
}

async function generate() {
  const chat = currentChat();
  if (!chat || state.generating) return;
  const assistant = { role: 'assistant', content: '', warnings: [], activity: { status: '', tools: [], todo: [], subagents: [] } };
  chat.messages.push(assistant);
  renderMessages();

  state.generating = true;
  state.abort = new AbortController();
  updateComposerState();

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: state.settings.mode,
        personality: state.settings.personality,
        memory: state.memory,
        agentName: state.settings.agentName,
        toolsEnabled: state.settings.toolsEnabled !== false,
        maxSteps: state.settings.agentMaxSteps,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo',
        messages: apiMessages({ messages: chat.messages.slice(0, -1) }),
      }),
      signal: state.abort.signal,
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      assistant.error = data.message || data.error || `Erro HTTP ${res.status} ao falar com o servidor.`;
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n\n')) >= 0) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data:')) continue;
          let event;
          try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }
          if (event.type === 'delta') {
            assistant.content += event.text;
            assistant.activity.status = '';
            renderStreaming(chat, assistant);
          } else if (event.type === 'status') {
            assistant.activity.status = event.message || 'Trabalhando…';
            renderStreaming(chat, assistant);
          } else if (event.type === 'tool_start') {
            assistant.activity.tools.push({ name: event.name, summary: event.summary, done: false });
            renderStreaming(chat, assistant);
          } else if (event.type === 'tool_result') {
            const tool = [...assistant.activity.tools].reverse().find((t) => t.name === event.name && !t.done);
            if (tool) Object.assign(tool, { summary: event.summary, detail: event.detail, url: event.url, error: event.error, done: true });
            else assistant.activity.tools.push({ name: event.name, summary: event.summary, detail: event.detail, url: event.url, error: event.error, done: true });
            renderStreaming(chat, assistant);
          } else if (event.type === 'todo') {
            assistant.activity.todo = event.items || [];
            renderStreaming(chat, assistant);
          } else if (event.type === 'subagent') {
            const sub = assistant.activity.subagents.find((x) => x.title === event.title);
            if (sub) sub.status = event.status;
            else assistant.activity.subagents.push({ title: event.title, status: event.status });
            renderStreaming(chat, assistant);
          } else if (event.type === 'options') {
            assistant.options = { question: event.question, options: event.options || [] };
            renderStreaming(chat, assistant);
          } else if (event.type === 'warning') {
            assistant.warnings.push(event.message);
            renderStreaming(chat, assistant);
          } else if (event.type === 'error') {
            assistant.error = event.message;
          } else if (event.type === 'meta' && event.model) {
            $('#modelLabel').textContent = event.model;
          }
        }
      }
    }
    assistant.activity.status = '';
    if (!assistant.content && !assistant.error && !assistant.options) {
      assistant.error = 'O provedor encerrou sem enviar texto. Tente regenerar.';
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      if (!assistant.content) assistant.error = 'Geração interrompida.';
      else assistant.warnings.push('Geração interrompida por você — resposta parcial acima.');
    } else {
      assistant.error = navigator.onLine
        ? 'Não consegui falar com o servidor do Orient AI. Ele está rodando? (npm start)'
        : 'Sem conexão: a ORIENT precisa de internet para responder. Sua mensagem ficou salva na conversa.';
    }
  } finally {
    state.generating = false;
    state.abort = null;
    if (assistant.activity) assistant.activity.status = '';
    loadAgentState();
    chat.updatedAt = Date.now();
    save(); renderSidebar(); renderMessages(); updateComposerState();
    if (state.settings.voiceAuto && assistant.content) speak(assistant.content);
    if (!IS_MOBILE()) $('#input').focus();
  }
}

/** Atualiza só a última bolha durante o streaming (sem re-render total). */
function renderStreaming(chat, assistant) {
  const idx = chat.messages.indexOf(assistant);
  const el = document.querySelector(`[data-msg="${idx}"]`);
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = messageHtml(assistant, idx);
  el.replaceWith(tmp.firstElementChild);
  bindMessageActions();
  scrollToBottom(false);
}

function stopGeneration() {
  if (state.abort) state.abort.abort();
}

/* ------------------------------------------------------------------ */
/* Composer, anexos e voz                                              */
/* ------------------------------------------------------------------ */
function autogrow() {
  const input = $('#input');
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 200) + 'px';
  updateComposerState();
}
function updateComposerState() {
  const hasText = $('#input').value.trim().length > 0 || state.attachments.length > 0;
  $('#sendBtn').disabled = !hasText || state.generating;
  $('#sendBtn').hidden = state.generating;
  $('#stopBtn').hidden = !state.generating;
}

const TEXT_EXT = /\.(txt|md|csv|json|js|ts|jsx|tsx|py|html|css|java|c|cpp|h|go|rs|rb|php|sh|xml|yml|yaml|log|sql)$/i;
async function handleFiles(fileList) {
  for (const file of fileList) {
    if (state.attachments.length >= 5) { toast('Máximo de 5 anexos por mensagem.'); break; }
    if (file.type.startsWith('image/')) {
      if (file.size > 4 * 1024 * 1024) { toast(`"${file.name}" passa de 4 MB — imagem não anexada.`); continue; }
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
      }).catch(() => null);
      if (dataUrl) state.attachments.push({ kind: 'image', name: file.name, dataUrl });
      else toast(`Não consegui ler "${file.name}".`);
    } else if (TEXT_EXT.test(file.name) || file.type.startsWith('text/') || file.type === 'application/json') {
      if (file.size > 200 * 1024) { toast(`"${file.name}" passa de 200 KB — arquivo de texto não anexado.`); continue; }
      const text = await file.text().catch(() => null);
      if (text !== null) state.attachments.push({ kind: 'text', name: file.name, text });
      else toast(`Não consegui ler "${file.name}".`);
    } else {
      toast(`"${file.name}": formato ainda não suportado. Nesta versão: texto, código, CSV, JSON e imagens. PDF/DOCX/planilha estão no roadmap.`);
    }
  }
  renderAttachments();
  updateComposerState();
}
function renderAttachments() {
  const box = $('#attachments');
  box.hidden = !state.attachments.length;
  box.innerHTML = state.attachments.map((a, i) => `
    <span class="attachment-chip">
      ${a.kind === 'image' ? `<img src="${a.dataUrl}" alt="">` : ICONS.file}
      <span class="chip-name" title="${esc(a.name)}">${esc(a.name)}</span>
      <button data-remove-attachment="${i}" aria-label="Remover anexo">${ICONS.x}</button>
    </span>`).join('');
  document.querySelectorAll('[data-remove-attachment]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.attachments.splice(Number(btn.dataset.removeAttachment), 1);
      renderAttachments(); updateComposerState();
    });
  });
}

function speak(text) {
  if (!('speechSynthesis' in window)) { toast('Leitura em voz alta não é suportada neste navegador.'); return; }
  speechSynthesis.cancel();
  const clean = text.replace(/```[\s\S]*?```/g, ' (bloco de código) ').replace(/[#>*_`|[\]()]/g, ' ');
  const utter = new SpeechSynthesisUtterance(clean.slice(0, 4000));
  utter.lang = 'pt-BR';
  speechSynthesis.speak(utter);
}

let recognition = null;
function toggleMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Entrada de voz não é suportada neste navegador (tente o Chrome).'); return; }
  const btn = $('#micBtn');
  if (recognition) { recognition.stop(); return; }
  recognition = new SR();
  recognition.lang = 'pt-BR';
  recognition.interimResults = true;
  const base = $('#input').value;
  recognition.onresult = (e) => {
    let transcript = '';
    for (const result of e.results) transcript += result[0].transcript;
    $('#input').value = (base ? base + ' ' : '') + transcript;
    autogrow();
  };
  recognition.onend = () => { recognition = null; btn.classList.remove('listening'); $('#input').focus(); };
  recognition.onerror = () => { recognition = null; btn.classList.remove('listening'); toast('Não consegui ouvir — confira a permissão do microfone.'); };
  btn.classList.add('listening');
  recognition.start();
}

/* ------------------------------------------------------------------ */
/* Modo, tema, saúde do provedor                                       */
/* ------------------------------------------------------------------ */
function setMode(mode) {
  state.settings.mode = mode;
  $('#modeSelect').value = mode;
  const info = MODES.find((m) => m.id === mode);
  if (info) {
    $('#modePillLabel').textContent = info.title;
    $('#modePillIcon').innerHTML = ICONS[info.icon] || '';
  }
  save();
  if (state.health) updateHealthUI();
}
function renderTopbar() {
  const chat = currentChat();
  $('#topChatTitle').textContent = chat ? chat.title : (state.settings.agentName || 'ORIENT');
  $('#topChatTitle').title = chat ? chat.title : '';
  $('#chatOptionsBtn').hidden = !chat;
}
function applyTheme() {
  const pref = state.settings.theme;
  const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  /* Símbolo oficial: branco no tema escuro, preto (inversão monocromática)
     no tema claro — mesmo desenho, sem redesenho. */
  const symbolSrc = dark ? '/assets/orient-symbol.png' : '/assets/orient-symbol-black.png';
  document.querySelectorAll('img.orient-symbol').forEach((img) => {
    if (!img.src.endsWith(symbolSrc)) img.src = symbolSrc;
  });
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', dark ? '#050505' : '#F5F5F5');
}
async function loadHealth() {
  try {
    const res = await fetch('/api/health');
    state.health = await res.json();
  } catch { state.health = null; }
  updateHealthUI();
}
function updateHealthUI() {
  const h = state.health;
  const pill = $('#providerPill');
  const status = $('#agentStatus');
  if (!h) {
    pill.textContent = 'servidor offline?';
    pill.className = 'provider-pill warn';
    if (status) { status.innerHTML = '<span class="status-dot warn" aria-hidden="true"></span>servidor offline'; }
    $('#providerInfo').textContent = 'Não consegui falar com o servidor (/api/health).';
    return;
  }
  if (status) {
    status.innerHTML = h.providerConfigured
      ? `<span class="status-dot ok" aria-hidden="true"></span>${h.provider === 'ollama' ? 'Ollama local' : 'provedor conectado'}`
      : '<span class="status-dot warn" aria-hidden="true"></span>provedor não configurado';
  }
  $('#providerBanner').hidden = h.providerConfigured;
  $('#searchBanner').hidden = !(state.settings.mode === 'search' && !h.searchConfigured);
  pill.textContent = h.providerConfigured
    ? (h.provider === 'ollama' ? '● Ollama local' : '● provedor conectado')
    : '● provedor não configurado';
  pill.className = 'provider-pill ' + (h.providerConfigured ? 'ok' : 'warn');
  const model = h.models && h.models[state.settings.mode];
  if (model) $('#modelLabel').textContent = model;
  if (typeof h.inboxUnread === 'number') updateInboxBadge(h.inboxUnread);
  $('#providerInfo').innerHTML = h.providerConfigured
    ? `Conectado via servidor (${h.provider === 'ollama' ? 'Ollama local' : 'API compatível com OpenAI'}). ` +
      `Modelos: ${Object.entries(h.models || {}).filter(([, v]) => v).map(([k, v]) => `${k}: <code>${esc(v)}</code>`).join(' · ')}. ` +
      `Pesquisa web: ${h.searchConfigured ? 'ativa' : 'não configurada (SEARCH_API_KEY)'}. ` +
      (h.agent ? `Agente pessoal ativo: ${(h.tools || []).length} ferramentas, ${(h.skills || []).filter((sk) => sk.active).length} habilidades ativas, ${h.schedules || 0} agendamento(s), ${h.goalsOpen || 0} objetivo(s) aberto(s).` : '')
    : 'Nenhum provedor configurado. Padrão: Ollama local — instale em ollama.com, rode ' +
      '<code>ollama pull qwen3:8b</code> na máquina do servidor e reinicie. Alternativas no README.';
}

/* ------------------------------------------------------------------ */
/* Configurações, memória, exportação                                  */
/* ------------------------------------------------------------------ */
function renderProfile() {
  const name = state.settings.name.trim();
  $('#profileName').textContent = name || 'Perfil local';
  const initial = name ? esc(name[0].toUpperCase()) : ICONS.user;
  $('#profileAvatar').innerHTML = initial;
  $('#topAvatar').innerHTML = initial;
  if (typeof renderMobileGreeting === 'function') renderMobileGreeting();
  const brand = $('#brandName');
  if (brand) brand.textContent = (state.settings.agentName || 'ORIENT').toUpperCase();
  renderTopbar();
}
function renderMemory() {
  $('#memoryList').innerHTML = state.memory.length
    ? state.memory.map((m, i) => `
      <div class="memory-item"><span>${esc(m)}</span>
        <button data-memory-edit="${i}" title="Editar" aria-label="Editar memória">${ICONS.edit}</button>
        <button data-memory-del="${i}" title="Excluir" aria-label="Excluir memória">Excluir</button>
      </div>`).join('')
    : '<p class="muted">Nada memorizado ainda.</p>';
  document.querySelectorAll('[data-memory-edit]').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.memoryEdit);
    const value = prompt('Editar memória:', state.memory[i]);
    if (value && value.trim()) { state.memory[i] = value.trim().slice(0, 500); save(); renderMemory(); }
  }));
  document.querySelectorAll('[data-memory-del]').forEach((b) => b.addEventListener('click', () => {
    state.memory.splice(Number(b.dataset.memoryDel), 1);
    save(); renderMemory();
  }));
}
function openSettings(focusName = false) {
  $('#setName').value = state.settings.name;
  $('#setTheme').value = state.settings.theme;
  $('#setPersonality').value = state.settings.personality;
  $('#setVoice').checked = state.settings.voiceAuto;
  $('#setAgentName').value = state.settings.agentName || 'ORIENT';
  $('#setTools').checked = state.settings.toolsEnabled !== false;
  $('#setMaxSteps').value = state.settings.agentMaxSteps || 8;
  $('#setProactivity').checked = Boolean(state.settings.proactivity);
  $('#setProactiveTime').value = state.settings.proactiveTime || '08:00';
  renderMemory();
  updateHealthUI();
  $('#settingsOverlay').hidden = false;
  if (focusName) setTimeout(() => { const el = $('#setName'); el.focus(); el.select(); }, 60);
}
function exportAllJson() {
  download('orient-ai-conversas.json',
    JSON.stringify({ exportedAt: new Date().toISOString(), conversations: state.conversations, projects: state.projects, memory: state.memory }, null, 2),
    'application/json');
  toast('Conversas exportadas (JSON).');
}
function exportChatMd(chat) {
  if (!chat) { toast('Abra uma conversa para exportar em Markdown.'); return; }
  const md = `# ${chat.title}\n\n` + chat.messages
    .map((m) => `**${m.role === 'user' ? 'Você' : 'Orient AI'}:**\n\n${m.error || m.content}`)
    .join('\n\n---\n\n');
  download('orient-ai-conversa.md', md, 'text/markdown');
  toast('Conversa exportada (Markdown).');
}
function wipeLocalData() {
  if (!confirm('Apagar TODAS as conversas, memória e configurações deste navegador?')) return;
  Object.values(LS).forEach((k) => localStorage.removeItem(k));
  location.reload();
}
function download(filename, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}


/* ------------------------------------------------------------------ */
/* Navegação e painéis: projetos, biblioteca, modelos                  */
/* ------------------------------------------------------------------ */
function setNav(nav) {
  state.nav = nav;
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    const active = btn.dataset.nav === nav;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
  });
}
function closePanel() {
  $('#panelOverlay').hidden = true;
  if (state.nav !== 'chats') setNav('chats');
}
function openPanel(kind) {
  setNav(kind);
  const titles = { projects: 'Meus projetos', library: 'Biblioteca', models: 'Explorar modelos',
    goals: 'Objetivos', tasks: 'Tarefas e lembretes', schedules: 'Agendamentos', skills: 'Habilidades',
    agentMemory: 'Memória do agente', files: 'Arquivos e artefatos', inbox: 'Atividade', connectors: 'Conectores' };
  $('#panelTitle').textContent = titles[kind] || 'Painel';
  const panelIcons = { projects: 'folder', library: 'book', models: 'layers', goals: 'target', tasks: 'tasks',
    schedules: 'clock', skills: 'spark', agentMemory: 'brain', files: 'file', inbox: 'activity', connectors: 'plug' };
  $('#panelIcon').innerHTML = ICONS[panelIcons[kind]] || ICONS.spark;
  if (kind === 'projects') renderProjectsPanel();
  else if (kind === 'library') renderLibraryPanel();
  else if (kind === 'models') renderModelsPanel();
  else renderAgentPanel(kind);
  $('#panelOverlay').hidden = false;
}

function renderProjectsPanel() {
  const chat = currentChat();
  const items = state.projects.map((pr) => {
    const count = state.conversations.filter((c) => c.projectId === pr.id).length;
    const isCurrent = chat && chat.projectId === pr.id;
    return `<div class="panel-item ${state.projectFilter === pr.id ? 'active' : ''}">
      <span class="p-icon" aria-hidden="true">${ICONS.folder}</span>
      <span class="p-main">
        <span class="p-title">${esc(pr.name)}</span>
        <span class="p-sub">${count} conversa${count === 1 ? '' : 's'}${isCurrent ? ' · conversa atual aqui' : ''}</span>
      </span>
      <span class="p-actions">
        ${chat ? `<button data-proj-assign="${pr.id}">${isCurrent ? 'Remover atual' : 'Adicionar atual'}</button>` : ''}
        <button data-proj-filter="${pr.id}">${state.projectFilter === pr.id ? 'Limpar filtro' : 'Ver conversas'}</button>
        <button data-proj-rename="${pr.id}" aria-label="Renomear projeto">${ICONS.edit}</button>
        <button data-proj-delete="${pr.id}">Excluir</button>
      </span>
    </div>`;
  }).join('');
  $('#panelBody').innerHTML = `
    <div class="panel-add">
      <input id="projectNameInput" type="text" maxlength="60" placeholder="Nome do novo projeto" aria-label="Nome do novo projeto">
      <button id="projectCreateBtn" class="btn primary">Criar projeto</button>
    </div>
    ${items || `<div class="empty-state"><span class="empty-ic">${ICONS.folder}</span><p>Nenhum projeto ainda. Crie um para agrupar conversas relacionadas — elas continuam salvas neste aparelho.</p></div>`}
    <p class="muted">Conversas novas criadas com um filtro de projeto ativo já nascem dentro dele. Você também pode mover qualquer conversa pelo menu ··· na lista.</p>`;

  const create = () => {
    const name = $('#projectNameInput').value.trim();
    if (!name) { toast('Dê um nome ao projeto.'); return; }
    state.projects.push({ id: uid(), name: name.slice(0, 60), createdAt: Date.now() });
    save(); renderProjectsPanel(); renderSidebar();
    toast(`Projeto "${name}" criado.`);
  };
  $('#projectCreateBtn').addEventListener('click', create);
  $('#projectNameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') create(); });
  document.querySelectorAll('[data-proj-assign]').forEach((btn) => btn.addEventListener('click', () => {
    const c = currentChat(); if (!c) return;
    c.projectId = c.projectId === btn.dataset.projAssign ? null : btn.dataset.projAssign;
    save(); renderProjectsPanel(); renderSidebar();
  }));
  document.querySelectorAll('[data-proj-filter]').forEach((btn) => btn.addEventListener('click', () => {
    state.projectFilter = state.projectFilter === btn.dataset.projFilter ? null : btn.dataset.projFilter;
    state.showArchived = false;
    renderSidebar(); renderProjectsPanel();
    if (state.projectFilter) { closePanel(); closeSidebarMobile(); }
  }));
  document.querySelectorAll('[data-proj-rename]').forEach((btn) => btn.addEventListener('click', () => {
    const pr = state.projects.find((x) => x.id === btn.dataset.projRename); if (!pr) return;
    const name = prompt('Novo nome do projeto:', pr.name);
    if (name && name.trim()) { pr.name = name.trim().slice(0, 60); save(); renderProjectsPanel(); renderSidebar(); }
  }));
  document.querySelectorAll('[data-proj-delete]').forEach((btn) => btn.addEventListener('click', () => {
    const pr = state.projects.find((x) => x.id === btn.dataset.projDelete); if (!pr) return;
    if (!confirm(`Excluir o projeto "${pr.name}"? As conversas dele são mantidas, só saem do projeto.`)) return;
    state.conversations.forEach((c) => { if (c.projectId === pr.id) c.projectId = null; });
    state.projects = state.projects.filter((x) => x.id !== pr.id);
    if (state.projectFilter === pr.id) state.projectFilter = null;
    save(); renderProjectsPanel(); renderSidebar();
    toast('Projeto excluído.');
  }));
}

function renderLibraryPanel() {
  const images = [];
  const files = [];
  for (const c of state.conversations) {
    for (const m of c.messages) {
      (m.images || []).forEach((src) => images.push({ src, chatId: c.id, title: c.title }));
      (m.files || []).forEach((name) => {
        if (!/\.(png|jpe?g|gif|webp)$/i.test(name)) files.push({ name, chatId: c.id, title: c.title });
      });
    }
  }
  const imgHtml = images.length ? `<p class="panel-section-label">Imagens anexadas</p>` + images.map((it, i) => `
    <button class="panel-item" data-lib-chat="${it.chatId}">
      <img class="p-thumb" src="${it.src}" alt="Imagem anexada ${i + 1}">
      <span class="p-main"><span class="p-title">Imagem</span>
      <span class="p-sub">em "${esc(it.title)}" — toque para abrir a conversa</span></span>
    </button>`).join('') : '';
  const fileHtml = files.length ? `<p class="panel-section-label">Arquivos anexados</p>` + files.map((it) => `
    <button class="panel-item" data-lib-chat="${it.chatId}">
      <span class="p-icon" aria-hidden="true">${ICONS.file}</span>
      <span class="p-main"><span class="p-title">${esc(it.name)}</span>
      <span class="p-sub">em "${esc(it.title)}" — toque para abrir a conversa</span></span>
    </button>`).join('') : '';
  const memHtml = state.memory.length ? `<p class="panel-section-label">Memórias salvas</p>` + state.memory.map((m) => `
    <div class="panel-item"><span class="p-icon" aria-hidden="true">${ICONS.bulb}</span>
      <span class="p-main"><span class="p-sub" style="font-size:14px;color:var(--text)">${esc(m)}</span></span>
    </div>`).join('') +
    '<p class="muted">Editar ou excluir memórias: Configurações → Memória.</p>' : '';
  $('#panelBody').innerHTML = (imgHtml + fileHtml + memHtml) ||
    `<div class="empty-state"><span class="empty-ic">${ICONS.book}</span><p>Sua biblioteca está vazia. Anexos enviados nas conversas e memórias salvas aparecem aqui.</p></div>`;
  document.querySelectorAll('[data-lib-chat]').forEach((btn) => btn.addEventListener('click', () => {
    closePanel();
    openChat(btn.dataset.libChat);
  }));
}

function renderModelsPanel() {
  const h = state.health;
  const items = MODES.map((mode) => {
    const model = h && h.models ? h.models[mode.id] : null;
    const active = state.settings.mode === mode.id;
    return `<button class="panel-item ${active ? 'active' : ''}" data-model-mode="${mode.id}" aria-pressed="${active}">
      <span class="p-icon" aria-hidden="true">${ICONS[mode.icon]}</span>
      <span class="p-main">
        <span class="p-title">${mode.title}</span>
        <span class="p-sub">${mode.text}</span>
      </span>
      ${model ? `<span class="model-badge">${esc(model)}</span>` : ''}
      ${active ? `<span class="p-icon" aria-hidden="true">${ICONS.check}</span>` : ''}
    </button>`;
  }).join('');
  const vision = h && h.models ? h.models.vision : null;
  $('#panelBody').innerHTML = items + `
    <p class="muted">${h
      ? `Provedor: ${h.provider === 'ollama' ? 'Ollama local' : 'API compatível com OpenAI'}${vision ? ` · modelo de visão (imagens): <code>${esc(vision)}</code>` : ''}. Os modelos de cada modo são definidos no servidor (variáveis <code>AI_MODEL_*</code>); aqui você escolhe qual modo usar.`
      : 'Não consegui falar com o servidor para listar os modelos (/api/health). Os modos continuam selecionáveis.'}</p>`;
  document.querySelectorAll('[data-model-mode]').forEach((btn) => btn.addEventListener('click', () => {
    setMode(btn.dataset.modelMode);
    renderModelsPanel();
    toast('Modo: ' + MODES.find((m) => m.id === btn.dataset.modelMode).title);
  }));
}


/* ------------------------------------------------------------------ */
/* Painéis do agente pessoal (estado no servidor: /api/agent/*)        */
/* ------------------------------------------------------------------ */
async function agentApi(pathname, options = {}) {
  const res = await fetch(pathname, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro HTTP ${res.status}`);
  return data;
}
function updateInboxBadge(n) {
  const badge = $('#inboxBadge');
  if (!badge) return;
  badge.hidden = !n;
  badge.textContent = n > 99 ? '99+' : String(n || '');
  const dot = $('#mhDot');
  if (dot) dot.hidden = !n;
}
async function loadAgentState() {
  try {
    state.agent = await agentApi('/api/agent/state');
    updateInboxBadge(state.agent.unread);
    // Servidor é a fonte das configurações do agente (proatividade etc.).
    const s = state.agent.settings || {};
    if (s.agentName) state.settings.agentName = s.agentName === 'MELON' ? 'ORIENT' : s.agentName; // nome anterior salvo no servidor
    if (typeof s.toolsEnabled === 'boolean') state.settings.toolsEnabled = s.toolsEnabled;
    if (s.agentMaxSteps) state.settings.agentMaxSteps = s.agentMaxSteps;
    if (typeof s.proactivity === 'boolean') state.settings.proactivity = s.proactivity;
    if (s.proactiveTime) state.settings.proactiveTime = s.proactiveTime;
  } catch { state.agent = null; }
  return state.agent;
}
const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

async function renderAgentPanel(kind) {
  const body = $('#panelBody');
  body.innerHTML = '<div class="skeleton" aria-label="Carregando"><span></span><span></span><span></span></div>';
  const agent = await loadAgentState();
  if (!agent) {
    body.innerHTML = '<p class="panel-empty">Não consegui falar com o servidor do agente (/api/agent/state). Ele está rodando? (npm start)</p>';
    return;
  }
  ({ goals: renderGoalsPanel, tasks: renderTasksPanel, schedules: renderSchedulesPanel,
     skills: renderSkillsPanel, agentMemory: renderAgentMemoryPanel, files: renderFilesPanel,
     inbox: renderInboxPanel, connectors: renderConnectorsPanel }[kind] || (() => {}))(agent);
}

function renderGoalsPanel(agent) {
  const items = agent.goals.map((g) => `
    <div class="panel-item ${g.status === 'done' ? '' : 'active'}">
      <span class="p-main">
        <span class="p-title">${esc(g.title)}${g.status === 'done' ? ' — concluído' : ''}</span>
        ${g.detail ? `<span class="p-sub">${esc(g.detail)}</span>` : ''}
        <span class="progress-track"><span class="progress-fill" style="display:block;width:${g.progress || 0}%"></span></span>
        <span class="p-sub">${g.progress || 0}% · atualizado em ${fmtDate(g.updatedAt)}</span>
      </span>
      <span class="p-actions">
        ${g.status !== 'done' ? `<button data-goal-progress="${g.id}">Progresso</button><button data-goal-done="${g.id}">Concluir</button>` : `<button data-goal-reopen="${g.id}">Reabrir</button>`}
        <button data-goal-delete="${g.id}">Excluir</button>
      </span>
    </div>`).join('');
  $('#panelBody').innerHTML = `
    <form class="panel-form" id="goalForm">
      <input type="text" id="goalTitle" maxlength="200" placeholder="Novo objetivo (ex.: correr 10 km até dezembro)" aria-label="Título do objetivo" required>
      <input type="text" id="goalDetail" maxlength="2000" placeholder="Detalhe (opcional)" aria-label="Detalhe do objetivo">
      <button class="btn primary" type="submit">Criar objetivo</button>
    </form>
    ${items || '<p class="panel-empty">Nenhum objetivo ainda. Crie um aqui ou peça na conversa: "crie um objetivo para…". O agente acompanha até concluir.</p>'}`;
  $('#goalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await agentApi('/api/agent/goals', { method: 'POST', body: { title: $('#goalTitle').value, detail: $('#goalDetail').value } });
      toast('Objetivo criado.');
      renderAgentPanel('goals');
    } catch (err) { toast(err.message); }
  });
  const patch = async (id, body) => { try { await agentApi(`/api/agent/goals/${id}`, { method: 'PATCH', body }); renderAgentPanel('goals'); } catch (err) { toast(err.message); } };
  document.querySelectorAll('[data-goal-done]').forEach((b) => b.addEventListener('click', () => patch(b.dataset.goalDone, { status: 'done' })));
  document.querySelectorAll('[data-goal-reopen]').forEach((b) => b.addEventListener('click', () => patch(b.dataset.goalReopen, { status: 'open', progress: 0 })));
  document.querySelectorAll('[data-goal-progress]').forEach((b) => b.addEventListener('click', () => {
    const g = agent.goals.find((x) => x.id === b.dataset.goalProgress);
    const v = prompt('Progresso de 0 a 100:', String(g ? g.progress || 0 : 0));
    if (v !== null) patch(b.dataset.goalProgress, { progress: Math.max(0, Math.min(100, Number(v) || 0)) });
  }));
  document.querySelectorAll('[data-goal-delete]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Excluir este objetivo?')) return;
    try { await agentApi(`/api/agent/goals/${b.dataset.goalDelete}`, { method: 'DELETE' }); renderAgentPanel('goals'); } catch (err) { toast(err.message); }
  }));
}

function renderTasksPanel(agent) {
  const taskItems = agent.tasks.map((t) => `
    <div class="panel-item ${t.status === 'done' ? '' : 'active'}">
      <span class="p-main">
        <span class="p-title">${esc(t.title)}${t.status === 'done' ? ' — feita' : ''}</span>
        <span class="p-sub">${t.detail ? esc(t.detail) + ' · ' : ''}${t.dueAt ? 'prazo: ' + esc(t.dueAt) : 'sem prazo'}</span>
      </span>
      <span class="p-actions">
        ${t.status !== 'done' ? `<button data-task-done="${t.id}">Concluir</button>` : `<button data-task-reopen="${t.id}">Reabrir</button>`}
        <button data-task-delete="${t.id}">Excluir</button>
      </span>
    </div>`).join('');
  const remItems = agent.reminders.map((r) => `
    <div class="panel-item">
      <span class="p-main">
        <span class="p-title">${esc(r.text)}</span>
        <span class="p-sub">${fmtDate(r.at)}${r.notified ? ' · já avisado na caixa de entrada' : ' · aguardando o horário (servidor ligado)'}</span>
      </span>
      <span class="p-actions"><button data-rem-delete="${r.id}">Excluir</button></span>
    </div>`).join('');
  $('#panelBody').innerHTML = `
    <form class="panel-form" id="taskForm">
      <input type="text" id="taskTitle" maxlength="200" placeholder="Nova tarefa ou compromisso" aria-label="Título da tarefa" required>
      <div class="form-row">
        <input type="text" id="taskDue" maxlength="80" placeholder="Prazo (opcional, ex.: sexta 18h)" aria-label="Prazo">
        <button class="btn primary" type="submit">Criar tarefa</button>
      </div>
    </form>
    ${taskItems || '<p class="panel-empty">Nenhuma tarefa aberta por aqui.</p>'}
    <p class="panel-section-label">Lembretes</p>
    <form class="panel-form" id="reminderForm">
      <input type="text" id="remText" maxlength="300" placeholder="Lembrar de…" aria-label="Texto do lembrete" required>
      <div class="form-row">
        <input type="datetime-local" id="remAt" aria-label="Horário do lembrete" required>
        <button class="btn primary" type="submit">Criar lembrete</button>
      </div>
    </form>
    ${remItems || '<p class="panel-empty">Nenhum lembrete. Quando vencer, ele aparece em Atividade — se o servidor estiver ligado.</p>'}`;
  $('#taskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await agentApi('/api/agent/tasks', { method: 'POST', body: { title: $('#taskTitle').value, dueAt: $('#taskDue').value } }); renderAgentPanel('tasks'); }
    catch (err) { toast(err.message); }
  });
  $('#reminderForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const at = new Date($('#remAt').value);
    if (Number.isNaN(at.getTime())) { toast('Escolha um horário válido.'); return; }
    try { await agentApi('/api/agent/reminders', { method: 'POST', body: { text: $('#remText').value, at: at.toISOString() } }); toast('Lembrete criado.'); renderAgentPanel('tasks'); }
    catch (err) { toast(err.message); }
  });
  const patchTask = async (id, body) => { try { await agentApi(`/api/agent/tasks/${id}`, { method: 'PATCH', body }); renderAgentPanel('tasks'); } catch (err) { toast(err.message); } };
  document.querySelectorAll('[data-task-done]').forEach((b) => b.addEventListener('click', () => patchTask(b.dataset.taskDone, { status: 'done' })));
  document.querySelectorAll('[data-task-reopen]').forEach((b) => b.addEventListener('click', () => patchTask(b.dataset.taskReopen, { status: 'open' })));
  document.querySelectorAll('[data-task-delete]').forEach((b) => b.addEventListener('click', async () => {
    try { await agentApi(`/api/agent/tasks/${b.dataset.taskDelete}`, { method: 'DELETE' }); renderAgentPanel('tasks'); } catch (err) { toast(err.message); }
  }));
  document.querySelectorAll('[data-rem-delete]').forEach((b) => b.addEventListener('click', async () => {
    try { await agentApi(`/api/agent/reminders/${b.dataset.remDelete}`, { method: 'DELETE' }); renderAgentPanel('tasks'); } catch (err) { toast(err.message); }
  }));
}

function renderSchedulesPanel(agent) {
  const items = agent.schedules.map((sch) => `
    <div class="panel-item ${sch.enabled ? 'active' : ''}">
      <span class="p-main">
        <span class="p-title">${esc(sch.title)}</span>
        <span class="p-sub">${sch.kind === 'daily' ? `Todo dia às ${esc(sch.dailyTime)}` : `A cada ${sch.intervalMinutes} min${sch.nextRunAt ? ' · próximo: ' + fmtDate(sch.nextRunAt) : ''}`}
        ${sch.lastRunAt ? ' · última execução: ' + fmtDate(sch.lastRunAt) : ''}</span>
        <span class="p-sub">${esc(sch.prompt)}</span>
      </span>
      <span class="p-actions">
        <button data-sch-toggle="${sch.id}">${sch.enabled ? 'Pausar' : 'Ativar'}</button>
        <button data-sch-delete="${sch.id}">Excluir</button>
      </span>
    </div>`).join('');
  $('#panelBody').innerHTML = `
    <form class="panel-form" id="scheduleForm">
      <input type="text" id="schTitle" maxlength="160" placeholder="Título (ex.: Resumo da manhã)" aria-label="Título do agendamento" required>
      <textarea id="schPrompt" maxlength="4000" placeholder="O que o agente deve fazer (ex.: resuma meus objetivos e tarefas abertos)" aria-label="Instrução do agendamento" required></textarea>
      <div class="form-row">
        <select id="schKind" aria-label="Tipo de agendamento">
          <option value="daily">Todo dia em um horário</option>
          <option value="interval">A cada N minutos</option>
        </select>
        <input type="time" id="schTime" value="08:00" aria-label="Horário diário">
        <input type="number" id="schInterval" min="5" step="5" value="60" aria-label="Intervalo em minutos" hidden>
      </div>
      <button class="btn primary" type="submit">Criar agendamento</button>
    </form>
    ${items || '<p class="panel-empty">Nenhum agendamento ainda.</p>'}
    <p class="muted">Agendamentos rodam apenas com o servidor ligado; o resultado cai em Atividade (caixa de entrada).</p>`;
  $('#schKind').addEventListener('change', (e) => {
    $('#schTime').hidden = e.target.value !== 'daily';
    $('#schInterval').hidden = e.target.value !== 'interval';
  });
  $('#scheduleForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const kind = $('#schKind').value;
    const body = { title: $('#schTitle').value, prompt: $('#schPrompt').value };
    if (kind === 'daily') body.dailyTime = $('#schTime').value;
    else body.intervalMinutes = Number($('#schInterval').value);
    try { await agentApi('/api/agent/schedules', { method: 'POST', body }); toast('Agendamento criado.'); renderAgentPanel('schedules'); }
    catch (err) { toast(err.message); }
  });
  document.querySelectorAll('[data-sch-toggle]').forEach((b) => b.addEventListener('click', async () => {
    const sch = agent.schedules.find((x) => x.id === b.dataset.schToggle);
    try { await agentApi(`/api/agent/schedules/${b.dataset.schToggle}`, { method: 'PATCH', body: { enabled: !(sch && sch.enabled) } }); renderAgentPanel('schedules'); }
    catch (err) { toast(err.message); }
  }));
  document.querySelectorAll('[data-sch-delete]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Excluir este agendamento?')) return;
    try { await agentApi(`/api/agent/schedules/${b.dataset.schDelete}`, { method: 'DELETE' }); renderAgentPanel('schedules'); } catch (err) { toast(err.message); }
  }));
}

function renderSkillsPanel(agent) {
  $('#panelBody').innerHTML = agent.skills.map((sk) => `
    <div class="panel-item ${sk.active ? 'active' : ''}">
      <span class="p-main">
        <span class="p-title">${esc(sk.name)}</span>
        <span class="p-sub">${esc(sk.description)}</span>
        <span class="p-sub">skills/${esc(sk.slug)}/SKILL.md</span>
      </span>
      <label class="switch" aria-label="Ativar habilidade ${esc(sk.name)}">
        <input type="checkbox" data-skill-toggle="${esc(sk.slug)}" ${sk.active ? 'checked' : ''}>
        <span class="track"></span>
      </label>
    </div>`).join('') +
    '<p class="muted">Habilidades ativas entram no contexto do agente e podem ser carregadas por completo quando relevantes. Para criar uma nova, adicione uma pasta em <code>skills/</code> com um <code>SKILL.md</code>.</p>';
  document.querySelectorAll('[data-skill-toggle]').forEach((input) => input.addEventListener('change', async () => {
    try {
      await agentApi(`/api/agent/skills/${input.dataset.skillToggle}`, { method: 'POST', body: { active: input.checked } });
      toast(input.checked ? 'Habilidade ativada.' : 'Habilidade desativada.');
      loadAgentState();
    } catch (err) { toast(err.message); input.checked = !input.checked; }
  }));
}

async function renderAgentMemoryPanel() {
  const body = $('#panelBody');
  let files = {};
  try { files = (await agentApi('/api/agent/memory')).files || {}; }
  catch (err) { body.innerHTML = `<p class="panel-empty">${esc(err.message)}</p>`; return; }
  const names = Object.keys(files);
  body.innerHTML = `
    <div class="panel-form">
      <select id="memFileSelect" aria-label="Arquivo de memória">
        ${names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}
      </select>
      <textarea id="memFileEditor" class="memory-editor" aria-label="Conteúdo do arquivo"></textarea>
      <button class="btn primary" id="memFileSave">Salvar arquivo</button>
    </div>
    <p class="muted"><strong>SOUL.md</strong> personalidade · <strong>USER.md</strong> sobre você ·
    <strong>MEMORY.md</strong> memória de longo prazo · <strong>AGENTS.md</strong> instruções do workspace.
    Ficam em <code>data/</code> no servidor e entram no contexto de toda conversa. O agente também escreve
    neles quando você pede para lembrar de algo.</p>`;
  const select = $('#memFileSelect');
  const editor = $('#memFileEditor');
  const show = () => { editor.value = files[select.value] || ''; };
  select.value = names.includes('MEMORY.md') ? 'MEMORY.md' : names[0];
  show();
  select.addEventListener('change', show);
  $('#memFileSave').addEventListener('click', async () => {
    try {
      await agentApi(`/api/agent/memory/${encodeURIComponent(select.value)}`, { method: 'PUT', body: { content: editor.value } });
      files[select.value] = editor.value;
      toast(`${select.value} salvo.`);
    } catch (err) { toast(err.message); }
  });
}

function renderFilesPanel(agent) {
  const section = (label, area, files) => `
    <p class="panel-section-label">${label}</p>
    ${files.length ? files.map((f) => `
      <div class="panel-item">
        <span class="p-icon" aria-hidden="true">${ICONS.file}</span>
        <span class="p-main">
          <span class="p-title">${esc(f.path)}</span>
          <span class="p-sub">${(f.size / 1024).toFixed(1)} KB · ${fmtDate(f.modifiedAt)}</span>
        </span>
        <span class="p-actions">
          <a class="btn" href="/api/agent/files?area=${area}&path=${encodeURIComponent(f.path)}" target="_blank" rel="noopener">Abrir</a>
          <a class="btn" href="/api/agent/files?area=${area}&path=${encodeURIComponent(f.path)}&download=1">Baixar</a>
        </span>
      </div>`).join('') : '<p class="panel-empty">Nada aqui ainda. Peça na conversa: "crie um documento com…".</p>'}`;
  $('#panelBody').innerHTML =
    section('Artefatos entregáveis (data/artifacts)', 'artifacts', agent.files.artifacts) +
    section('Workspace do agente (data/workspace)', 'workspace', agent.files.workspace) +
    '<p class="muted">O agente só lê e escreve dentro dessas pastas (sandbox no servidor).</p>';
}

function renderInboxPanel(agent) {
  const items = agent.inbox.map((item) => `
    <div class="panel-item inbox-item ${item.read ? '' : 'unread'}">
      <span class="p-main">
        <span class="p-title">${esc(item.title)}</span>
        <span class="p-sub">${esc(item.source)} · ${fmtDate(item.createdAt)}${item.read ? '' : ' · não lido'}</span>
        <span class="inbox-body" style="display:block">${esc(item.body)}</span>
      </span>
      ${item.read ? '' : `<span class="p-actions"><button data-inbox-read="${item.id}">Marcar lido</button></span>`}
    </div>`).join('');
  const activity = agent.activity.slice(0, 30).map((a) => `
    <div class="panel-item"><span class="p-main">
      <span class="p-sub" style="font-size:13.5px;color:var(--text)">${esc(a.text)}</span>
      <span class="p-sub">${fmtDate(a.createdAt)}</span>
    </span></div>`).join('');
  $('#panelBody').innerHTML = `
    ${agent.unread ? '<div class="btn-row" style="margin-bottom:14px"><button class="btn" id="inboxReadAll">Marcar tudo como lido</button></div>' : ''}
    <p class="panel-section-label">Caixa de entrada</p>
    ${items || '<p class="panel-empty">Nada por aqui. Resultados de agendamentos, lembretes e o resumo proativo aparecem nesta caixa.</p>'}
    <p class="panel-section-label">Atividade recente do agente</p>
    ${activity || '<p class="panel-empty">Sem atividade registrada ainda.</p>'}`;
  const readAll = $('#inboxReadAll');
  if (readAll) readAll.addEventListener('click', async () => {
    try { await agentApi('/api/agent/inbox/read', { method: 'POST', body: { all: true } }); renderAgentPanel('inbox'); }
    catch (err) { toast(err.message); }
  });
  document.querySelectorAll('[data-inbox-read]').forEach((b) => b.addEventListener('click', async () => {
    try { await agentApi('/api/agent/inbox/read', { method: 'POST', body: { id: b.dataset.inboxRead } }); renderAgentPanel('inbox'); }
    catch (err) { toast(err.message); }
  }));
}

function renderConnectorsPanel(agent) {
  $('#panelBody').innerHTML = agent.connectors.map((c) => `
    <div class="panel-item ${c.configured ? 'active' : ''}">
      <span class="p-main">
        <span class="p-title">${esc(c.name)}</span>
        <span class="p-sub">${esc(c.detail)}</span>
        ${c.configured ? '' : `<span class="p-sub">Como configurar: ${esc(c.setup)}</span>`}
      </span>
      <span class="${c.configured ? 'connector-ok' : 'connector-off'}">${c.configured ? 'Conectado' : 'Não configurado'}</span>
    </div>`).join('') +
    `<p class="muted">Credenciais vivem só no <code>.env</code> do servidor — nunca cole tokens ou chaves no chat.
    Ferramentas disponíveis agora: ${agent.tools.map(esc).join(', ')}.</p>`;
}


/* ------------------------------------------------------------------ */
/* Menus flutuantes uniformes (perfil, modo, conversa, ferramentas)    */
/* ------------------------------------------------------------------ */
const DROPDOWNS = ['#chatMenu', '#profileMenu', '#modeMenu', '#toolsMenu'];
let dropdownAnchor = null;
function closeDropdown(menu) {
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  document.querySelectorAll('[aria-haspopup="menu"][aria-expanded="true"]')
    .forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
function closeAllDropdowns() { DROPDOWNS.forEach((sel) => closeDropdown($(sel))); }
function openDropdown(menu, anchor, { align = 'left', above = false } = {}) {
  const wasOpen = !menu.hidden;
  closeAllDropdowns();
  if (wasOpen) return false;
  dropdownAnchor = anchor;
  menu.hidden = false;
  if (anchor) anchor.setAttribute('aria-expanded', 'true');
  if (anchor && getComputedStyle(menu).position === 'fixed') {
    const rect = anchor.getBoundingClientRect();
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    let left = align === 'right' ? rect.right - w : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    let top = above ? rect.top - h - 8 : rect.bottom + 8;
    top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }
  const first = menu.querySelector('.menu-item:not([disabled])');
  if (first) first.focus({ preventScroll: true });
  return true;
}
function menuKeyNav(e) {
  const menu = e.target.closest('.dropdown');
  if (!menu) return;
  const items = [...menu.querySelectorAll('.menu-item:not([disabled])')];
  if (!items.length) return;
  const idx = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(idx + 1) % items.length].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); items[(idx - 1 + items.length) % items.length].focus(); }
  else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
  else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); closeAllDropdowns(); if (dropdownAnchor) dropdownAnchor.focus(); }
}

function openProfileMenu(anchor, above = false) {
  const menu = $('#profileMenu');
  const name = state.settings.name.trim();
  const theme = state.settings.theme;
  const themeItem = (value, icon, label) => `
    <button class="menu-item ${theme === value ? 'active' : ''}" data-profile-theme="${value}" role="menuitemradio" aria-checked="${theme === value}">
      <span class="menu-ic">${ICONS[icon]}</span><span>${label}</span><span class="menu-check">${ICONS.check}</span>
    </button>`;
  menu.innerHTML = `
    <div class="menu-profile-head">
      <span class="avatar user-avatar" aria-hidden="true">${name ? esc(name[0].toUpperCase()) : ICONS.user}</span>
      <span class="menu-profile-meta"><strong>${esc(name || 'Perfil local')}</strong><small>Perfil local · dados neste aparelho</small></span>
    </div>
    <div class="menu-sep"></div>
    <button class="menu-item" data-profile-act="edit" role="menuitem"><span class="menu-ic">${ICONS.user}</span><span>Editar perfil</span></button>
    <button class="menu-item" data-profile-act="settings" role="menuitem"><span class="menu-ic">${ICONS.gear}</span><span>Configurações</span></button>
    <button class="menu-item" data-profile-act="agentMemory" role="menuitem"><span class="menu-ic">${ICONS.brain}</span><span>Memória do agente</span></button>
    <button class="menu-item" data-profile-act="connectors" role="menuitem"><span class="menu-ic">${ICONS.plug}</span><span>Conectores</span></button>
    <div class="menu-sep"></div>
    <p class="menu-label">Tema</p>
    ${themeItem('dark', 'moon', 'Escuro (Obsidian)')}
    ${themeItem('light', 'sun', 'Claro')}
    ${themeItem('auto', 'monitor', 'Automático')}
    <div class="menu-sep"></div>
    ${!IS_STANDALONE() ? `<button class="menu-item" data-profile-act="install" role="menuitem"><span class="menu-ic">${ICONS.download}</span><span>Instalar app</span><small class="menu-hint">tela cheia</small></button>` : ''}
    <button class="menu-item" data-profile-act="export" role="menuitem"><span class="menu-ic">${ICONS.download}</span><span>Exportar conversas</span><small class="menu-hint">JSON</small></button>
    <button class="menu-item danger" data-profile-act="wipe" role="menuitem"><span class="menu-ic">${ICONS.trash}</span><span>Apagar dados locais</span></button>`;
  if (!openDropdown(menu, anchor, { align: above ? 'left' : 'right', above })) return;
  menu.querySelectorAll('[data-profile-theme]').forEach((btn) => btn.addEventListener('click', () => {
    state.settings.theme = btn.dataset.profileTheme;
    save(); applyTheme();
    const sel = $('#setTheme'); if (sel) sel.value = state.settings.theme;
    toast('Tema: ' + btn.textContent.trim());
    openProfileMenu(anchor, above); // reabre mostrando o check (fecha e reabre)
    openProfileMenu(anchor, above);
  }));
  menu.querySelectorAll('[data-profile-act]').forEach((btn) => btn.addEventListener('click', () => {
    const act = btn.dataset.profileAct;
    closeAllDropdowns();
    if (act === 'edit') openSettings(true);
    else if (act === 'settings') openSettings();
    else if (act === 'agentMemory' || act === 'connectors') { openPanel(act); closeSidebarMobile(); }
    else if (act === 'install') promptInstall();
    else if (act === 'export') exportAllJson();
    else if (act === 'wipe') wipeLocalData();
  }));
}

function openModeMenu(anchor) {
  const menu = $('#modeMenu');
  const h = state.health;
  menu.innerHTML = `<p class="menu-label">Modo de inteligência</p>` + MODES.map((mode) => {
    const model = h && h.models ? h.models[mode.id] : null;
    const active = state.settings.mode === mode.id;
    return `<button class="menu-item mode-item ${active ? 'active' : ''}" data-mode-pick="${mode.id}" role="menuitemradio" aria-checked="${active}">
      <span class="menu-ic">${ICONS[mode.icon]}</span>
      <span class="menu-main"><span>${mode.title}${model ? ` <small class="menu-model">${esc(model)}</small>` : ''}</span><small>${esc(mode.text)}</small></span>
      <span class="menu-check">${ICONS.check}</span>
    </button>`;
  }).join('') + `<div class="menu-sep"></div>
    <button class="menu-item" data-mode-explore role="menuitem"><span class="menu-ic">${ICONS.layers}</span><span>Explorar modelos</span></button>`;
  if (!openDropdown(menu, anchor, { align: 'right' })) return;
  menu.querySelectorAll('[data-mode-pick]').forEach((btn) => btn.addEventListener('click', () => {
    setMode(btn.dataset.modePick);
    closeAllDropdowns();
    toast('Modo: ' + MODES.find((m) => m.id === btn.dataset.modePick).title);
    $('#input').focus();
  }));
  menu.querySelector('[data-mode-explore]').addEventListener('click', () => {
    closeAllDropdowns();
    openPanel('models');
  });
}

/* Menu de ferramentas do composer */
function closeToolsMenu() { closeDropdown($('#toolsMenu')); }
function toggleToolsMenu() {
  const menu = $('#toolsMenu');
  if (!menu.hidden) { closeToolsMenu(); return; }
  menu.innerHTML = `
    <p class="menu-label">Modo de inteligência</p>
    ${MODES.map((mode) => `
      <button class="menu-item ${state.settings.mode === mode.id ? 'active' : ''}" data-tool-mode="${mode.id}" role="menuitemradio" aria-checked="${state.settings.mode === mode.id}">
        <span class="menu-ic" aria-hidden="true">${ICONS[mode.icon]}</span>
        <span class="menu-main"><span>${mode.title}</span><small>${esc(mode.text)}</small></span>
        <span class="menu-check">${ICONS.check}</span>
      </button>`).join('')}
    <div class="menu-sep"></div>
    <button class="menu-item" data-tool="attach" role="menuitem"><span class="menu-ic" aria-hidden="true">${ICONS.clip}</span><span>Anexar arquivo</span></button>
    <button class="menu-item" data-tool="mic" role="menuitem"><span class="menu-ic" aria-hidden="true">${ICONS.mic}</span><span>Entrada de voz</span></button>`;
  openDropdown(menu, $('#toolsBtn'));
  menu.querySelectorAll('[data-tool-mode]').forEach((btn) => btn.addEventListener('click', () => {
    setMode(btn.dataset.toolMode);
    closeToolsMenu();
    $('#input').focus();
  }));
  menu.querySelectorAll('[data-tool]').forEach((btn) => btn.addEventListener('click', () => {
    closeToolsMenu();
    if (btn.dataset.tool === 'attach') $('#fileInput').click();
    else toggleMic();
  }));
}

/* ------------------------------------------------------------------ */
/* Sidebar mobile                                                      */
/* ------------------------------------------------------------------ */
function closeSidebarMobile() {
  $('#app').classList.remove('sidebar-open');
  $('#sidebarOverlay').hidden = true;
}

/* ------------------------------------------------------------------ */
/* Inicialização                                                       */
/* ------------------------------------------------------------------ */
/* Tela cheia (Fullscreen API): botão no cabeçalho e Ctrl/Cmd+Shift+F. */
const FS_ICON_EXPAND = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
const FS_ICON_COMPRESS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h3a2 2 0 0 1 2 2v3M21 8h-3a2 2 0 0 0-2 2v3M3 16h3a2 2 0 0 0 2-2v-3M21 16h-3a2 2 0 0 1-2-2v-3"/></svg>';
function syncFullscreenBtn() {
  const btn = $('#fullscreenBtn');
  if (!btn) return;
  const active = !!document.fullscreenElement;
  btn.innerHTML = active ? FS_ICON_COMPRESS : FS_ICON_EXPAND;
  btn.title = active ? 'Sair da tela cheia (Esc)' : 'Abrir em tela cheia (Ctrl+Shift+F)';
  btn.setAttribute('aria-label', active ? 'Sair da tela cheia' : 'Abrir em tela cheia');
  btn.setAttribute('aria-pressed', String(active));
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      const el = $('#app');
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else { toast('Este navegador não suporta tela cheia aqui.'); return; }
    }
  } catch {
    toast('Não consegui abrir em tela cheia neste navegador.');
  }
  syncFullscreenBtn();
}

/* ------------------------------------------------------------------ */
/* App instalável (PWA) + experiência mobile das referências           */
/* ------------------------------------------------------------------ */
const IS_MOBILE = () => window.matchMedia('(max-width: 820px)').matches;
const IS_STANDALONE = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  navigator.standalone === true;
const IS_IOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let deferredInstallPrompt = null;

function registerServiceWorker() {
  try {
    if (!('serviceWorker' in navigator)) return;
    if (!window.isSecureContext) return; // https ou localhost
    if (window.top !== window.self) return; // prévia em iframe: não registrar
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  } catch { /* sem SW o app segue funcionando no navegador */ }
}

function installDismissed() {
  try { return localStorage.getItem('orient.installDismissed') === '1'; } catch { return false; }
}
function canOfferInstall() {
  return !IS_STANDALONE() && !installDismissed() && (Boolean(deferredInstallPrompt) || IS_IOS());
}
function refreshInstallUI() {
  const card = $('#installCard');
  if (card) {
    card.hidden = !canOfferInstall();
    const hint = $('#installHint');
    if (hint && IS_IOS() && !deferredInstallPrompt) {
      hint.textContent = 'No Safari: Compartilhar → Adicionar à Tela de Início.';
    }
  }
}
async function promptInstall() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    try {
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') toast('ORIENT instalada. Bem-vindo ao app.');
    } catch { /* usuário fechou o diálogo */ }
    deferredInstallPrompt = null;
    refreshInstallUI();
  } else if (IS_IOS()) {
    toast('No Safari: toque em Compartilhar e depois em "Adicionar à Tela de Início".');
  } else {
    toast('Neste navegador: menu ⋮ → "Instalar app" ou "Adicionar à tela inicial".');
  }
}
function setupInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    refreshInstallUI();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    try { localStorage.setItem('orient.installDismissed', '1'); } catch {}
    refreshInstallUI();
    toast('ORIENT instalada. Bem-vindo ao app.');
  });
  const btn = $('#installBtn');
  if (btn) btn.addEventListener('click', promptInstall);
  const dismiss = $('#installDismiss');
  if (dismiss) dismiss.addEventListener('click', () => {
    try { localStorage.setItem('orient.installDismissed', '1'); } catch {}
    refreshInstallUI();
  });
  refreshInstallUI();
}

/* Splash breve: some assim que a interface está pronta. */
function hideSplash() {
  const splash = $('#splash');
  if (!splash) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    splash.classList.add('done');
    setTimeout(() => splash.remove(), reduced ? 0 : 500);
  }, reduced ? 0 : 450);
}

/* Saudação da home mobile por horário, com o nome salvo. */
function renderMobileGreeting() {
  const hour = new Date().getHours();
  const line = hour >= 5 && hour < 12 ? 'Bom dia,' : hour >= 12 && hour < 18 ? 'Boa tarde,' : 'Boa noite,';
  const name = state.settings.name.trim();
  const lineEl = $('#mhGreetLine');
  const nameEl = $('#mhGreetName');
  if (lineEl) lineEl.textContent = line;
  if (nameEl) nameEl.textContent = name || 'bem-vindo';
  const avatar = $('#mhAvatar');
  if (avatar) avatar.innerHTML = name ? esc(name[0].toUpperCase()) : ICONS.user;
}

/* Clima real (Open-Meteo, sem chave) — só com geolocalização permitida.
   Sem permissão ou sem dado, o bloco simplesmente não aparece. */
let weatherTried = false;
function loadWeather() {
  if (weatherTried || !IS_MOBILE() || !('geolocation' in navigator)) return;
  weatherTried = true;
  const show = (temp) => {
    const box = $('#mhWeather');
    const el = $('#mhTemp');
    if (!box || !el || typeof temp !== 'number') return;
    el.textContent = `${Math.round(temp)}°C`;
    box.hidden = false;
  };
  try {
    const cached = JSON.parse(localStorage.getItem('orient.weather') || 'null');
    if (cached && Date.now() - cached.at < 30 * 60 * 1000) show(cached.temp);
  } catch {}
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const { latitude, longitude } = pos.coords;
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(3)}&longitude=${longitude.toFixed(3)}&current=temperature_2m`
      );
      const data = await res.json();
      const temp = data && data.current && data.current.temperature_2m;
      if (typeof temp === 'number') {
        show(temp);
        try { localStorage.setItem('orient.weather', JSON.stringify({ temp, at: Date.now() })); } catch {}
      }
    } catch { /* sem dado real, sem bloco de clima */ }
  }, () => {}, { timeout: 6000, maximumAge: 30 * 60 * 1000 });
}

/* Home mobile aparece na tela inicial (sem conversa aberta) no celular. */
function syncMobileHome() {
  const chat = currentChat();
  const has = Boolean(chat && chat.messages.length);
  const open = IS_MOBILE() && !has && !document.body.classList.contains('mc-open');
  document.body.classList.toggle('mh-open', open);
  const home = $('#mobileHome');
  if (home) home.hidden = !open;
  if (open) { renderMobileGreeting(); refreshInstallUI(); loadWeather(); }
}

/* Tela de digitar em tela cheia (referência): texto grande + orbe. */
function syncMobileCompose() {
  const mc = $('#mobileCompose');
  const input = $('#mcInput');
  if (!mc || !input) return;
  const has = input.value.trim().length > 0 || state.attachments.length > 0;
  mc.classList.toggle('has-text', has);
  $('#mcSendBtn').hidden = !has;
  $('#mcMicBtn').hidden = has;
  const box = $('#mcAttachments');
  box.innerHTML = state.attachments.map((a, i) => `
    <span class="attachment-chip">
      ${a.kind === 'image' ? `<img src="${a.dataUrl}" alt="">` : ICONS.file}
      <span class="chip-name" title="${esc(a.name)}">${esc(a.name)}</span>
      <button data-mc-remove="${i}" aria-label="Remover anexo">${ICONS.x}</button>
    </span>`).join('');
  box.querySelectorAll('[data-mc-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.attachments.splice(Number(btn.dataset.mcRemove), 1);
      renderAttachments(); updateComposerState(); syncMobileCompose();
    });
  });
}
function openMobileCompose() {
  const input = $('#mcInput');
  input.value = $('#input').value;
  document.body.classList.add('mc-open');
  $('#mobileCompose').hidden = false;
  syncMobileHome();
  syncMobileCompose();
  setTimeout(() => input.focus(), 60);
}
function closeMobileCompose() {
  $('#input').value = $('#mcInput').value;
  autogrow();
  document.body.classList.remove('mc-open');
  $('#mobileCompose').hidden = true;
  syncMobileHome();
}
async function sendFromMobileCompose() {
  const text = $('#mcInput').value;
  if (!text.trim() && !state.attachments.length) return;
  if (!navigator.onLine) { toast('Sem conexão: a ORIENT precisa de internet para responder.'); return; }
  $('#input').value = text;
  $('#mcInput').value = '';
  document.body.classList.remove('mc-open');
  $('#mobileCompose').hidden = true;
  syncMobileHome();
  await send();
}

/* Ações reais das pílulas da home. */
function mobileHomeAction(action) {
  const prompts = {
    focus: 'Me ajude a planejar meu foco de hoje: veja minhas tarefas e objetivos abertos e monte blocos de foco realistas.',
    tasks: 'Resuma minhas tarefas e lembretes abertos, destacando o que é mais urgente.',
    day: 'Organize meu dia: considere minhas tarefas, objetivos e agendamentos e proponha uma ordem prática para hoje.',
  };
  if (action === 'goals') { openPanel('goals'); return; }
  const prompt = prompts[action];
  if (!prompt) return;
  if (!navigator.onLine) { toast('Sem conexão: a ORIENT precisa de internet para responder.'); return; }
  newChat();
  $('#input').value = prompt;
  autogrow();
  send();
}

function setupMobile() {
  const typeBtn = $('#mhTypeBtn');
  if (typeBtn) typeBtn.addEventListener('click', openMobileCompose);
  document.querySelectorAll('[data-mh-action]').forEach((btn) => {
    btn.addEventListener('click', () => mobileHomeAction(btn.dataset.mhAction));
  });
  const avatarBtn = $('#mhAvatarBtn');
  if (avatarBtn) avatarBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openProfileMenu(e.currentTarget);
  });
  $('#mcClose').addEventListener('click', closeMobileCompose);
  $('#mcAttachBtn').addEventListener('click', () => $('#fileInput').click());
  $('#mcMicBtn').addEventListener('click', () => {
    $('#input').value = $('#mcInput').value;
    toggleMic();
    const sync = setInterval(() => {
      if (!document.body.classList.contains('mc-open')) { clearInterval(sync); return; }
      $('#mcInput').value = $('#input').value;
      syncMobileCompose();
      if (!recognition) clearInterval(sync);
    }, 250);
  });
  $('#mcSendBtn').addEventListener('click', sendFromMobileCompose);
  const mcInput = $('#mcInput');
  mcInput.addEventListener('input', syncMobileCompose);
  mcInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendFromMobileCompose(); }
    if (e.key === 'Escape') closeMobileCompose();
  });
  /* Anexos escolhidos com a tela de digitar aberta refletem nela. */
  $('#fileInput').addEventListener('change', () => setTimeout(syncMobileCompose, 350));

  /* Gaveta: arrastar para a esquerda fecha; da borda esquerda abre. */
  const sidebar = $('#sidebar');
  let drag = null;
  sidebar.addEventListener('touchstart', (e) => {
    if (!IS_MOBILE() || !$('#app').classList.contains('sidebar-open')) return;
    drag = { x: e.touches[0].clientX, dx: 0 };
  }, { passive: true });
  sidebar.addEventListener('touchmove', (e) => {
    if (!drag) return;
    drag.dx = Math.min(0, e.touches[0].clientX - drag.x);
    sidebar.classList.add('dragging');
    sidebar.style.transform = `translateX(${drag.dx}px)`;
  }, { passive: true });
  const endDrag = () => {
    if (!drag) return;
    sidebar.classList.remove('dragging');
    sidebar.style.transform = '';
    if (drag.dx < -70) closeSidebarMobile();
    drag = null;
  };
  sidebar.addEventListener('touchend', endDrag);
  sidebar.addEventListener('touchcancel', endDrag);
  let edge = null;
  document.addEventListener('touchstart', (e) => {
    if (!IS_MOBILE() || $('#app').classList.contains('sidebar-open')) return;
    if (document.body.classList.contains('mc-open')) return;
    const x = e.touches[0].clientX;
    edge = x <= 24 ? { x } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!edge) return;
    const dx = e.changedTouches[0].clientX - edge.x;
    edge = null;
    if (dx > 70) {
      $('#app').classList.add('sidebar-open');
      $('#sidebarOverlay').hidden = false;
    }
  }, { passive: true });

  window.addEventListener('resize', syncMobileHome);
  const updateOffline = () => { $('#offlineBar').hidden = navigator.onLine; };
  window.addEventListener('online', updateOffline);
  window.addEventListener('offline', updateOffline);
  updateOffline();
  syncMobileHome();
}

/* Atalhos do manifest: /?nova=1 e /?painel=biblioteca */
function handleLaunchParams() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.has('nova')) newChat();
    else if (params.get('painel') === 'biblioteca') openPanel('library');
    if (params.has('nova') || params.has('painel')) {
      history.replaceState(null, '', location.pathname);
    }
  } catch {}
}

function init() {
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  setMode(state.settings.mode || 'smart');
  pickGreeting();
  renderSuggestions();
  renderSidebar();
  renderMessages();
  renderProfile();
  loadHealth();
  loadAgentState();

  $('#newChatBtn').addEventListener('click', newChat);
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nav = btn.dataset.nav;
      if (nav === 'chats') { setNav('chats'); closeSidebarMobile(); }
      else if (nav === 'settings') { openSettings(); closeSidebarMobile(); }
      else { openPanel(nav); closeSidebarMobile(); }
    });
  });
  $('#panelClose').addEventListener('click', closePanel);
  $('#panelOverlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closePanel();
  });
  $('#projectFilterClear').addEventListener('click', () => {
    state.projectFilter = null;
    renderSidebar();
  });
  $('#toolsBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleToolsMenu(); });
  $('#modePillBtn').addEventListener('click', (e) => { e.stopPropagation(); openModeMenu(e.currentTarget); });
  $('#chatOptionsBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const chat = currentChat();
    if (chat) openChatMenu(chat.id, e.currentTarget);
  });
  $('#topAvatarBtn').addEventListener('click', (e) => { e.stopPropagation(); openProfileMenu(e.currentTarget); });
  $('#fullscreenBtn').addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenBtn);
  document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);
  syncFullscreenBtn();
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dropdown') &&
        !e.target.closest('[data-menu]') &&
        !e.target.closest('#toolsBtn, #modePillBtn, #chatOptionsBtn, #profileBtn, #topAvatarBtn')) {
      closeAllDropdowns();
    }
  });
  document.addEventListener('keydown', menuKeyNav);
  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (window.innerWidth <= 820) { $('#app').classList.add('sidebar-open'); $('#sidebarOverlay').hidden = false; }
      else $('#app').classList.remove('sidebar-collapsed');
      $('#searchInput').focus();
      $('#searchInput').select();
    } else if (mod && e.shiftKey && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      newChat();
    } else if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFullscreen();
    }
  });
  $('#searchInput').addEventListener('input', (e) => { state.search = e.target.value; renderSidebar(); });
  $('#archivedToggle').addEventListener('click', () => { state.showArchived = !state.showArchived; renderSidebar(); });
  $('#collapseBtn').addEventListener('click', () => $('#app').classList.add('sidebar-collapsed'));
  $('#openSidebarBtn').addEventListener('click', () => {
    if (window.innerWidth <= 820) {
      $('#app').classList.add('sidebar-open');
      $('#sidebarOverlay').hidden = false;
    } else {
      $('#app').classList.remove('sidebar-collapsed');
    }
  });
  $('#sidebarOverlay').addEventListener('click', closeSidebarMobile);

  $('#modeSelect').addEventListener('change', (e) => setMode(e.target.value));

  const input = $('#input');
  input.addEventListener('input', autogrow);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
  });
  input.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); handleFiles(files); }
  });
  $('#sendBtn').addEventListener('click', send);
  $('#stopBtn').addEventListener('click', stopGeneration);
  $('#attachBtn').addEventListener('click', () => $('#fileInput').click());
  $('#fileInput').addEventListener('change', (e) => { handleFiles([...e.target.files]); e.target.value = ''; });
  $('#micBtn').addEventListener('click', toggleMic);

  $('#profileBtn').addEventListener('click', (e) => { e.stopPropagation(); openProfileMenu(e.currentTarget, true); });
  $('#settingsClose').addEventListener('click', () => { $('#settingsOverlay').hidden = true; });
  $('#settingsOverlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('#settingsOverlay').hidden = true;
      closePanel(); closeAllDropdowns(); closeSidebarMobile();
    }
  });

  $('#setName').addEventListener('input', (e) => {
    state.settings.name = e.target.value;
    save(); renderProfile();
    pickGreeting();
  });
  $('#setTheme').addEventListener('change', (e) => { state.settings.theme = e.target.value; save(); applyTheme(); });
  $('#setPersonality').addEventListener('change', (e) => { state.settings.personality = e.target.value; save(); });
  $('#setVoice').addEventListener('change', (e) => { state.settings.voiceAuto = e.target.checked; save(); });
  const syncAgentSettings = () => {
    save();
    fetch('/api/agent/settings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentName: state.settings.agentName, toolsEnabled: state.settings.toolsEnabled,
        agentMaxSteps: state.settings.agentMaxSteps, proactivity: state.settings.proactivity,
        proactiveTime: state.settings.proactiveTime,
      }),
    }).catch(() => {});
  };
  $('#setAgentName').addEventListener('input', (e) => { state.settings.agentName = e.target.value.trim() || 'ORIENT'; renderProfile(); syncAgentSettings(); });
  $('#setTools').addEventListener('change', (e) => { state.settings.toolsEnabled = e.target.checked; syncAgentSettings(); });
  $('#setMaxSteps').addEventListener('change', (e) => {
    state.settings.agentMaxSteps = Math.max(1, Math.min(20, Number(e.target.value) || 8));
    e.target.value = state.settings.agentMaxSteps;
    syncAgentSettings();
  });
  $('#setProactivity').addEventListener('change', (e) => { state.settings.proactivity = e.target.checked; syncAgentSettings(); });
  $('#setProactiveTime').addEventListener('change', (e) => { state.settings.proactiveTime = e.target.value || '08:00'; syncAgentSettings(); });

  const addMemory = () => {
    const value = $('#memoryInput').value.trim();
    if (!value) return;
    if (state.memory.length >= 50) { toast('Limite de 50 memórias.'); return; }
    state.memory.push(value.slice(0, 500));
    $('#memoryInput').value = '';
    save(); renderMemory();
    toast('Memorizado.');
  };
  $('#memoryAddBtn').addEventListener('click', addMemory);
  $('#memoryInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') addMemory(); });

  $('#exportJsonBtn').addEventListener('click', exportAllJson);
  $('#exportMdBtn').addEventListener('click', () => exportChatMd(currentChat()));
  $('#wipeBtn').addEventListener('click', wipeLocalData);

  autogrow();
  registerServiceWorker();
  setupInstall();
  setupMobile();
  handleLaunchParams();
  hideSplash();
  if (!IS_MOBILE()) input.focus();
}
document.addEventListener('DOMContentLoaded', init);
