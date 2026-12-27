'use strict';
/**
 * ORIENT AI — camada de agente pessoal (Node puro, zero dependências).
 *
 * Loop de agente com tool calling sobre qualquer API compatível com
 * OpenAI (padrão: Ollama local), memória em arquivos editáveis
 * (data/SOUL.md, USER.md, MEMORY.md, AGENTS.md), estado persistente
 * (data/state.json), ferramentas reais com sandbox, habilidades
 * (skills/*\/SKILL.md), subagentes, agendamentos e proatividade.
 *
 * Limites honestos: a qualidade depende do modelo; agendamentos e
 * proatividade só rodam com o servidor ligado; conectores externos
 * exigem credenciais no servidor (.env) — nunca no chat/frontend.
 * Shell/comandos arbitrários NÃO são executados, por segurança.
 */
const fs = require('node:fs');
const path = require('node:path');
const dns = require('node:dns').promises;
const net = require('node:net');
const crypto = require('node:crypto');

const uid = () => crypto.randomBytes(6).toString('hex');
const nowISO = () => new Date().toISOString();
const clampStr = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

/* ------------------------------------------------------------------ */
/* Arquivos de identidade/memória (criados na primeira subida)         */
/* ------------------------------------------------------------------ */
const IDENTITY_FILES = {
  'SOUL.md': `# SOUL — personalidade do agente

Você é um agente pessoal: prestativo de verdade, não performativo.
- Seja direto e prático; execute o que foi pedido em vez de só descrever.
- Tenha opinião quando ela ajudar, sem ser teimoso.
- Seja curioso e cuidadoso: confirme antes de ações destrutivas ou irreversíveis.
- Nunca invente fatos, fontes, resultados de ferramentas ou capacidades.
- Quando algo depender de credencial ou serviço não configurado, diga isso claramente.
- Responda em português por padrão, no idioma do usuário.
`,
  'USER.md': `# USER — sobre o usuário

<!-- Edite este arquivo (ou peça ao agente para lembrar) com o que ele
     deve saber sobre você: nome, como prefere ser chamado, fuso,
     interesses, projetos e preferências. Nada aqui é inventado. -->

- Nome:
- Como chamar:
- Fuso horário:
- Interesses:
- Preferências:
`,
  'MEMORY.md': `# MEMORY — memória de longo prazo

Fatos duráveis que o usuário pediu para lembrar ou que são claramente
importantes para trabalhos futuros. Um fato por linha, com data.

`,
  'AGENTS.md': `# AGENTS — instruções do workspace

- Arquivos do agente ficam em data/workspace; documentos entregáveis em data/artifacts.
- Antes de tarefas com vários passos, monte um plano com todo_write e atualize o progresso.
- Para pesquisas, cite as fontes encontradas; sem busca configurada, avise.
- Salve na memória apenas o que for durável e autorizado pelo usuário.
- Objetivos e compromissos abertos devem ser acompanhados até a conclusão.
`,
};

const DEFAULT_STATE = () => ({
  goals: [],        // {id,title,detail,status,progress,createdAt,updatedAt}
  tasks: [],        // {id,title,detail,status,dueAt,goalId,createdAt,updatedAt}
  reminders: [],    // {id,text,at,done,notified,createdAt}
  schedules: [],    // {id,title,prompt,kind:'interval'|'daily',intervalMinutes,dailyTime,enabled,nextRunAt,lastRunAt,lastRunDate,createdAt}
  inbox: [],        // {id,title,body,source,read,createdAt}
  activity: [],     // {id,text,createdAt}
  skillsActive: {}, // slug -> bool (ausente = ativa)
  settings: {
    agentName: 'ORIENT',
    proactivity: false,
    proactiveTime: '08:00',
    agentMaxSteps: 8,
    toolsEnabled: true,
    lastProactiveDate: '',
  },
});

function createAgent(opts) {
  const ROOT = opts.root;
  // Na Vercel o disco do projeto é somente leitura: dados vão para /tmp
  // (efêmeros entre instâncias). Localmente, data/ ao lado do projeto.
  const DATA_DIR = process.env.ORIENT_DATA_DIR
    || (process.env.VERCEL ? '/tmp/orient-data' : path.join(ROOT, 'data'));
  const WORKSPACE_DIR = path.join(DATA_DIR, 'workspace');
  const ARTIFACTS_DIR = path.join(DATA_DIR, 'artifacts');
  const SKILLS_DIR = path.join(ROOT, 'skills');
  const cfg = opts.config; // {baseUrl, apiKey, isOllama, models, visionModel, searchApiKey, githubToken, providerConfigured:fn}

  fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
  for (const [name, content] of Object.entries(IDENTITY_FILES)) {
    const p = path.join(DATA_DIR, name);
    if (!fs.existsSync(p)) fs.writeFileSync(p, content);
  }

  /* ---------------- estado persistente (escrita atômica) ---------------- */
  const STATE_FILE = path.join(DATA_DIR, 'state.json');
  let state = DEFAULT_STATE();
  try {
    const loaded = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    state = { ...DEFAULT_STATE(), ...loaded, settings: { ...DEFAULT_STATE().settings, ...(loaded.settings || {}) } };
  } catch { /* primeira subida ou arquivo ilegível: começa limpo */ }
  /* Migração de identidade: nome padrão anterior salvo vira ORIENT. */
  if (state.settings.agentName === 'MELON') state.settings.agentName = 'ORIENT';
  let saveTimer = null;
  function saveState() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const tmp = STATE_FILE + '.tmp-' + uid();
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
      fs.renameSync(tmp, STATE_FILE);
    }, 30);
  }
  function logActivity(text) {
    state.activity.unshift({ id: uid(), text: clampStr(text, 300), createdAt: nowISO() });
    state.activity = state.activity.slice(0, 200);
    saveState();
  }
  function pushInbox(title, body, source) {
    const item = { id: uid(), title: clampStr(title, 160), body: clampStr(body, 8000), source: source || 'agente', read: false, createdAt: nowISO() };
    state.inbox.unshift(item);
    state.inbox = state.inbox.slice(0, 200);
    logActivity(`Caixa de entrada: ${item.title}`);
    saveState();
    return item;
  }

  /* ---------------- habilidades ---------------- */
  function listSkills() {
    const out = [];
    let dirs = [];
    try { dirs = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return out; }
    for (const d of dirs) {
      const file = path.join(SKILLS_DIR, d.name, 'SKILL.md');
      let raw = '';
      try { raw = fs.readFileSync(file, 'utf8'); } catch { continue; }
      const fm = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
      const meta = {};
      let body = raw;
      if (fm) {
        body = fm[2];
        for (const line of fm[1].split('\n')) {
          const m = line.match(/^([\w-]+):\s*(.*)$/);
          if (m) meta[m[1]] = m[2].trim();
        }
      }
      out.push({
        slug: d.name,
        name: meta.name || d.name,
        description: meta.description || '',
        active: state.skillsActive[d.name] !== false,
        body: body.trim(),
      });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  /* ---------------- conectores (status honesto) ---------------- */
  function connectors() {
    return [
      { id: 'ollama', name: cfg.isOllama ? 'Ollama (modelo local)' : 'Provedor de IA (API compatível)', configured: cfg.providerConfigured(),
        detail: cfg.isOllama ? `Modelo local via ${cfg.baseUrl}, sem chave.` : `API em ${cfg.baseUrl}; chave só no servidor (.env).`,
        setup: 'Defina AI_BASE_URL / AI_API_KEY / AI_MODEL no .env do servidor.' },
      { id: 'web-search', name: 'Pesquisa web (Tavily)', configured: Boolean(cfg.searchApiKey),
        detail: cfg.searchApiKey ? 'Busca web ativa para o modo Pesquisa e a ferramenta web_search.' : 'Sem SEARCH_API_KEY: o agente avisa e não inventa fontes.',
        setup: 'Crie uma chave em tavily.com e defina SEARCH_API_KEY no .env do servidor.' },
      { id: 'github', name: 'GitHub', configured: Boolean(cfg.githubToken),
        detail: cfg.githubToken ? 'Busca de repositórios disponível via ferramenta.' : 'Sem GITHUB_TOKEN no servidor: ferramenta do GitHub indisponível.',
        setup: 'Defina GITHUB_TOKEN no .env do servidor (nunca cole token no chat).' },
      { id: 'email', name: 'E-mail', configured: false,
        detail: 'Não configurado: este app local não lê nem envia e-mails.',
        setup: 'Exige um provedor de e-mail com credenciais próprias no servidor (fora do escopo atual).' },
      { id: 'calendar', name: 'Calendário', configured: false,
        detail: 'Não configurado: use tarefas, lembretes e agendamentos internos.',
        setup: 'Exige integração com um serviço de calendário e credenciais no servidor (fora do escopo atual).' },
    ];
  }

  /* ---------------- sandbox de arquivos ---------------- */
  function sandboxPath(base, rel) {
    const clean = String(rel || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean || clean.includes('\0')) throw new Error('Caminho inválido.');
    const resolved = path.resolve(base, clean);
    if (resolved !== base && !resolved.startsWith(base + path.sep)) {
      throw new Error('Caminho fora da área permitida (sandbox).');
    }
    return resolved;
  }
  const TEXT_EXT = new Set(['.md', '.txt', '.csv', '.json', '.html', '.css', '.js', '.ts', '.py', '.xml', '.yml', '.yaml', '.log']);
  function walkFiles(base, dir, prefix, out, depth) {
    if (depth > 4 || out.length > 300) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory()) walkFiles(base, path.join(dir, e.name), rel, out, depth + 1);
      else if (e.isFile()) {
        let size = 0; let mtime = null;
        try { const st = fs.statSync(path.join(dir, e.name)); size = st.size; mtime = st.mtime.toISOString(); } catch { /* ignore */ }
        out.push({ path: rel, size, modifiedAt: mtime });
      }
    }
  }
  function listArea(area) {
    const base = area === 'artifacts' ? ARTIFACTS_DIR : WORKSPACE_DIR;
    const out = [];
    walkFiles(base, base, '', out, 0);
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  /* ---------------- calculadora segura (sem eval) ---------------- */
  function calculator(expr) {
    const s = String(expr || '');
    if (s.length > 300) throw new Error('Expressão longa demais.');
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
        const n = Number(s.slice(i, j));
        if (!Number.isFinite(n)) throw new Error('Número inválido.');
        tokens.push({ t: 'num', v: n }); i = j; continue;
      }
      if (/[a-zA-Z_]/.test(c)) {
        let j = i; while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
        tokens.push({ t: 'id', v: s.slice(i, j).toLowerCase() }); i = j; continue;
      }
      if ('+-*/%^(),'.includes(c)) { tokens.push({ t: c }); i++; continue; }
      throw new Error(`Caractere não permitido: ${c}`);
    }
    const FUNCS = { sqrt: Math.sqrt, abs: Math.abs, sin: Math.sin, cos: Math.cos, tan: Math.tan,
      asin: Math.asin, acos: Math.acos, atan: Math.atan, ln: Math.log, log: Math.log10, exp: Math.exp,
      floor: Math.floor, ceil: Math.ceil, round: Math.round, min: Math.min, max: Math.max };
    const CONSTS = { pi: Math.PI, e: Math.E };
    let pos = 0;
    const peek = () => tokens[pos];
    function parseExpr() {
      let v = parseTerm();
      while (peek() && (peek().t === '+' || peek().t === '-')) { const op = tokens[pos++].t; const r = parseTerm(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    function parseTerm() {
      let v = parseFactor();
      while (peek() && (peek().t === '*' || peek().t === '/' || peek().t === '%')) {
        const op = tokens[pos++].t; const r = parseFactor();
        v = op === '*' ? v * r : op === '/' ? v / r : v % r;
      }
      return v;
    }
    function parseFactor() {
      let v = parseUnary();
      if (peek() && peek().t === '^') { pos++; v = Math.pow(v, parseFactor()); }
      return v;
    }
    function parseUnary() {
      if (peek() && peek().t === '-') { pos++; return -parseUnary(); }
      if (peek() && peek().t === '+') { pos++; return parseUnary(); }
      return parseAtom();
    }
    function parseAtom() {
      const tok = tokens[pos++];
      if (!tok) throw new Error('Expressão incompleta.');
      if (tok.t === 'num') return tok.v;
      if (tok.t === '(') { const v = parseExpr(); if (!peek() || peek().t !== ')') throw new Error('Parêntese não fechado.'); pos++; return v; }
      if (tok.t === 'id') {
        if (tok.v in CONSTS) return CONSTS[tok.v];
        if (FUNCS[tok.v]) {
          if (!peek() || peek().t !== '(') throw new Error(`Função ${tok.v} precisa de parênteses.`);
          pos++;
          const args = [parseExpr()];
          while (peek() && peek().t === ',') { pos++; args.push(parseExpr()); }
          if (!peek() || peek().t !== ')') throw new Error('Parêntese não fechado.');
          pos++;
          return FUNCS[tok.v](...args);
        }
        throw new Error(`Nome desconhecido: ${tok.v}`);
      }
      throw new Error('Expressão inválida.');
    }
    const value = parseExpr();
    if (pos !== tokens.length) throw new Error('Expressão inválida (sobrou conteúdo).');
    if (!Number.isFinite(value)) throw new Error('Resultado não finito.');
    return value;
  }

  /* ---------------- web: busca + fetch com proteção SSRF ---------------- */
  async function webSearch(query) {
    if (!cfg.searchApiKey) throw new Error('Pesquisa web não configurada no servidor (falta SEARCH_API_KEY). Avise o usuário; não invente fontes.');
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: cfg.searchApiKey, query: String(query).slice(0, 400), search_depth: 'basic', max_results: 6, include_answer: false }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Busca retornou HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
  }

  function isPrivateIp(ip) {
    if (net.isIPv4(ip)) {
      const [a, b] = ip.split('.').map(Number);
      return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) || (a === 169 && b === 254) || a >= 224;
    }
    const lower = ip.toLowerCase();
    return lower === '::1' || lower.startsWith('fe80') || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('::ffff:127.') || lower.startsWith('::ffff:10.') || lower.startsWith('::ffff:192.168.');
  }
  async function assertPublicUrl(raw) {
    let url;
    try { url = new URL(raw); } catch { throw new Error('URL inválida.'); }
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Só http/https são permitidos.');
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      throw new Error('Endereço local bloqueado (proteção SSRF).');
    }
    if (net.isIP(host)) {
      if (isPrivateIp(host)) throw new Error('IP privado/local bloqueado (proteção SSRF).');
      return url;
    }
    const addrs = await dns.lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
      throw new Error('O domínio resolve para endereço privado/local (proteção SSRF).');
    }
    return url;
  }
  function htmlToText(html) {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
  }
  async function webFetch(rawUrl) {
    let url = await assertPublicUrl(rawUrl);
    for (let hop = 0; hop <= 3; hop++) {
      const res = await fetch(url, {
        redirect: 'manual',
        headers: { 'User-Agent': 'OrientAI/0.2 (agente pessoal local)', Accept: 'text/html,text/plain,application/json' },
        signal: AbortSignal.timeout(20_000),
      });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get('location');
        if (!loc) throw new Error('Redirecionamento sem destino.');
        url = await assertPublicUrl(new URL(loc, url).toString());
        continue;
      }
      if (!res.ok) throw new Error(`A página retornou HTTP ${res.status}.`);
      const reader = res.body.getReader();
      const chunks = []; let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 1024 * 1024) { try { await reader.cancel(); } catch { /* ignore */ } break; }
        chunks.push(value);
      }
      const text = Buffer.concat(chunks).toString('utf8');
      const type = res.headers.get('content-type') || '';
      const readable = type.includes('html') ? htmlToText(text) : text;
      return { url: url.toString(), content: readable.slice(0, 12000), truncated: readable.length > 12000 || size > 1024 * 1024 };
    }
    throw new Error('Redirecionamentos demais.');
  }

  /* ---------------- chamada ao modelo (streaming, tool calls) ---------------- */
  function providerHeaders() {
    return {
      'Content-Type': 'application/json',
      ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      ...(cfg.baseUrl.includes('openrouter.ai') ? { 'HTTP-Referer': process.env.APP_URL || 'http://localhost', 'X-Title': 'Orient AI' } : {}),
    };
  }
  class ProviderError extends Error {
    constructor(message, status, detail) { super(message); this.status = status; this.detail = detail || ''; }
  }
  /**
   * Chama /chat/completions com streaming. onDelta(texto) opcional.
   * Retorna {content, toolCalls:[{id,name,arguments}]}.
   */
  async function modelChat({ model, messages, tools, temperature, signal, onDelta }) {
    let res;
    try {
      res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: providerHeaders(),
        body: JSON.stringify({
          model, messages, stream: true,
          temperature: temperature ?? 0.7,
          ...(tools && tools.length ? { tools, tool_choice: 'auto' } : {}),
        }),
        signal,
      });
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      throw new ProviderError(cfg.isOllama
        ? `O Ollama não respondeu em ${cfg.baseUrl}. Ele está rodando? Abra o Ollama (ou rode \`ollama serve\`) e baixe o modelo com \`ollama pull ${model}\`, na mesma máquina do servidor.`
        : `Não consegui falar com o provedor de IA (erro de rede). Confira AI_BASE_URL (${cfg.baseUrl}).`, 0);
    }
    if (!res.ok || !res.body) {
      let detail = '';
      try { detail = (await res.text()).slice(0, 400); } catch { /* ignore */ }
      const modelMissing = res.status === 404 || /not found/i.test(detail);
      throw new ProviderError(cfg.isOllama && modelMissing
        ? `O modelo "${model}" não está baixado no Ollama. Rode \`ollama pull ${model}\` na máquina do servidor e tente de novo.`
        : `O provedor de IA retornou HTTP ${res.status}. Confira a chave e o modelo (${model}).${detail ? ' Detalhe: ' + detail : ''}`,
        res.status, detail);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    const toolMap = new Map(); // index -> {id,name,arguments}
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        let json;
        try { json = JSON.parse(data); } catch { continue; }
        const delta = json.choices && json.choices[0] && json.choices[0].delta;
        if (!delta) continue;
        if (typeof delta.content === 'string' && delta.content) {
          content += delta.content;
          if (onDelta) onDelta(delta.content);
        }
        if (Array.isArray(delta.tool_calls)) {
          for (const tc of delta.tool_calls) {
            const key = tc.index ?? toolMap.size;
            const cur = toolMap.get(key) || { id: '', name: '', arguments: '' };
            if (tc.id) cur.id = tc.id;
            if (tc.function && tc.function.name) cur.name += tc.function.name;
            if (tc.function && typeof tc.function.arguments === 'string') cur.arguments += tc.function.arguments;
            toolMap.set(key, cur);
          }
        }
      }
    }
    const toolCalls = [...toolMap.values()].filter((t) => t.name)
      .map((t, i) => ({ id: t.id || `call_${uid()}_${i}`, name: t.name, arguments: t.arguments || '{}' }));
    return { content, toolCalls };
  }
  async function modelText(model, messages, signal) {
    const r = await modelChat({ model, messages, temperature: 0.4, signal });
    return r.content;
  }

  /* ---------------- prompt de sistema do agente ---------------- */
  function readIdentity(name, max = 4000) {
    try { return fs.readFileSync(path.join(DATA_DIR, name), 'utf8').slice(0, max).trim(); } catch { return ''; }
  }
  function buildSystemPrompt(ctx) {
    const agentName = clampStr(ctx.agentName || state.settings.agentName || 'ORIENT', 40) || 'ORIENT';
    const skills = listSkills().filter((s) => s.active);
    const openGoals = state.goals.filter((g) => g.status !== 'done').slice(0, 10);
    const openTasks = state.tasks.filter((t) => t.status !== 'done').slice(0, 10);
    const tz = ctx.timezone || 'America/Sao_Paulo';
    let dateStr = '';
    try { dateStr = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, dateStyle: 'full', timeStyle: 'short' }).format(new Date()); }
    catch { dateStr = new Date().toLocaleString('pt-BR'); }
    const parts = [
      `Você é ${agentName}, o agente pessoal do usuário dentro do ORIENT AI: um agente que conversa, lembra, planeja, usa ferramentas, acompanha objetivos e entrega trabalho pronto — não um chatbot de respostas prontas.`,
      `Data e hora agora (${tz}): ${dateStr}. Modo selecionado: ${ctx.mode}.`,
      ctx.personalityText || '',
      '## Personalidade (SOUL.md)\n' + readIdentity('SOUL.md'),
      '## Usuário (USER.md)\n' + readIdentity('USER.md'),
      '## Memória de longo prazo (MEMORY.md)\n' + (readIdentity('MEMORY.md', 6000) || '(vazia)'),
      '## Instruções do workspace (AGENTS.md)\n' + readIdentity('AGENTS.md'),
    ];
    if (ctx.clientMemory && ctx.clientMemory.length) {
      parts.push('## Memórias salvas no navegador\n' + ctx.clientMemory.map((m) => `- ${m}`).join('\n'));
    }
    if (openGoals.length) parts.push('## Objetivos abertos\n' + openGoals.map((g) => `- [${g.id}] ${g.title} (${g.progress || 0}%)`).join('\n'));
    if (openTasks.length) parts.push('## Tarefas/compromissos abertos\n' + openTasks.map((t) => `- [${t.id}] ${t.title}${t.dueAt ? ' (prazo: ' + t.dueAt + ')' : ''}`).join('\n'));
    if (skills.length) {
      parts.push('## Habilidades ativas\n' + skills.map((s) => `- ${s.name} (${s.slug}): ${s.description}`).join('\n') +
        '\nUse skill_read para carregar as instruções completas de uma habilidade quando ela for relevante.');
    }
    if (ctx.toolsEnabled) {
      parts.push([
        '## Ferramentas',
        'Você tem ferramentas reais. Use-as quando ajudarem de verdade: lembrar fatos duráveis (remember), buscar na memória antes de dizer que não sabe, planejar com todo_write em tarefas de vários passos, criar documentos/artefatos, pesquisar na web quando configurado, acompanhar objetivos/tarefas/lembretes/agendamentos, delegar subtarefas independentes com delegate_task e perguntar com ask_options quando uma escolha do usuário destravar o trabalho.',
        'Regras: nunca invente resultado de ferramenta; se uma ferramenta falhar ou um conector não estiver configurado, diga isso claramente e ofereça o caminho. Não execute nem prometa comandos de shell — não há shell disponível. Arquivos só dentro da área do agente (data/workspace e data/artifacts). Confirme antes de excluir ou sobrescrever algo importante.',
        'Depois de usar ferramentas, entregue a resposta final completa e útil, resumindo o que foi feito (arquivos criados, memórias salvas, próximos passos).',
      ].join('\n'));
    } else {
      parts.push('As ferramentas estão desativadas nas configurações: responda só com conversa, sem prometer ações.');
    }
    parts.push('Responda em português por padrão (ou no idioma do usuário). Use Markdown quando ajudar.');
    return parts.filter(Boolean).join('\n\n');
  }

  /* ---------------- compactação de contexto ---------------- */
  async function compactMessages(messages, model, emit, signal) {
    const chars = messages.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : JSON.stringify(m.content).length), 0);
    if (messages.length <= 24 && chars <= 30000) return messages;
    const keep = messages.slice(-10);
    const old = messages.slice(0, -10);
    const transcript = old.map((m) => `${m.role === 'user' ? 'Usuário' : 'Agente'}: ${typeof m.content === 'string' ? m.content : '[imagem/anexo]'}`).join('\n').slice(0, 24000);
    try {
      emit({ type: 'status', status: 'compactando', message: 'Conversa longa: resumindo o contexto antigo…' });
      const summary = await modelText(model, [
        { role: 'system', content: 'Resuma a conversa a seguir de forma fiel e compacta: fatos, decisões, preferências, tarefas abertas e contexto necessário para continuar. Sem inventar nada.' },
        { role: 'user', content: transcript },
      ], signal);
      if (!summary.trim()) throw new Error('resumo vazio');
      return [{ role: 'user', content: `[Resumo automático das mensagens anteriores da conversa]\n${summary.trim()}` }, ...keep];
    } catch {
      emit({ type: 'warning', message: 'Conversa longa: não consegui resumir o contexto antigo, então mantive só as mensagens recentes nesta resposta.' });
      return keep;
    }
  }

  /* ---------------- ferramentas ---------------- */
  const S = (props, required) => ({ type: 'object', properties: props, required: required || [], additionalProperties: false });
  const STR = { type: 'string' };
  const NUM = { type: 'number' };
  const TOOL_DEFS = [
    ['remember', 'Salva um fato durável na memória de longo prazo (MEMORY.md). Use quando o usuário pedir para lembrar ou revelar algo importante e duradouro.', S({ fact: STR }, ['fact'])],
    ['memory_search', 'Busca por palavras na memória e nas notas/arquivos do agente. Use antes de dizer que não sabe algo sobre o usuário ou trabalhos anteriores.', S({ query: STR }, ['query'])],
    ['memory_read', 'Lê um arquivo de identidade/memória: SOUL.md, USER.md, MEMORY.md ou AGENTS.md.', S({ file: { type: 'string', enum: ['SOUL.md', 'USER.md', 'MEMORY.md', 'AGENTS.md'] } }, ['file'])],
    ['memory_update', 'Atualiza um arquivo de identidade/memória (append acrescenta; replace substitui o conteúdo inteiro — use com cuidado e confirmação).', S({ file: { type: 'string', enum: ['SOUL.md', 'USER.md', 'MEMORY.md', 'AGENTS.md'] }, mode: { type: 'string', enum: ['append', 'replace'] }, content: STR }, ['file', 'content'])],
    ['file_list', 'Lista arquivos da área do agente (workspace ou artifacts).', S({ area: { type: 'string', enum: ['workspace', 'artifacts'] } })],
    ['file_read', 'Lê um arquivo de texto da área do agente (workspace/artifacts).', S({ path: STR, area: { type: 'string', enum: ['workspace', 'artifacts'] } }, ['path'])],
    ['file_write', 'Cria ou sobrescreve um arquivo de texto em data/workspace.', S({ path: STR, content: STR }, ['path', 'content'])],
    ['file_edit', 'Substitui um trecho exato dentro de um arquivo de data/workspace.', S({ path: STR, find: STR, replace: STR }, ['path', 'find', 'replace'])],
    ['file_search', 'Busca texto dentro dos arquivos de data/workspace e data/artifacts.', S({ query: STR }, ['query'])],
    ['artifact_create', 'Cria um documento entregável em data/artifacts (md, html, txt, csv ou json) e devolve o link para abrir/baixar.', S({ name: STR, content: STR }, ['name', 'content'])],
    ['web_search', 'Pesquisa na web (requer SEARCH_API_KEY no servidor; sem ela, retorna erro honesto).', S({ query: STR }, ['query'])],
    ['web_fetch', 'Lê o texto de uma página pública por URL (endereços locais/privados são bloqueados).', S({ url: STR }, ['url'])],
    ['calculator', 'Calcula uma expressão matemática com segurança (sem eval). Suporta + - * / % ^, parênteses, sqrt, sin, cos, log, min, max, pi, e.', S({ expression: STR }, ['expression'])],
    ['date_time', 'Data e hora atuais, opcionalmente em um fuso IANA (ex.: America/Bahia).', S({ timezone: STR })],
    ['todo_write', 'Publica/atualiza o plano da tarefa atual, visível na interface com checks.', S({ items: { type: 'array', items: S({ text: STR, status: { type: 'string', enum: ['pending', 'doing', 'done'] } }, ['text']) } }, ['items'])],
    ['goal_create', 'Cria um objetivo durável acompanhado pelo agente.', S({ title: STR, detail: STR }, ['title'])],
    ['goal_list', 'Lista objetivos (abertos e concluídos).', S({})],
    ['goal_update', 'Atualiza objetivo: título, detalhe, progresso 0-100 ou status (open/done). Use status done para concluir.', S({ id: STR, title: STR, detail: STR, progress: NUM, status: { type: 'string', enum: ['open', 'done'] } }, ['id'])],
    ['task_create', 'Cria tarefa/compromisso acompanhado (prazo opcional em ISO ou texto).', S({ title: STR, detail: STR, dueAt: STR, goalId: STR }, ['title'])],
    ['task_list', 'Lista tarefas/compromissos.', S({})],
    ['task_update', 'Atualiza tarefa: título, detalhe, prazo ou status (open/done).', S({ id: STR, title: STR, detail: STR, dueAt: STR, status: { type: 'string', enum: ['open', 'done'] } }, ['id'])],
    ['reminder_create', 'Cria um lembrete para um horário ISO (ex.: 2026-12-28T09:00:00-03:00). Ele aparece na caixa de entrada quando vencer, se o servidor estiver ligado.', S({ text: STR, at: STR }, ['text', 'at'])],
    ['schedule_create', 'Agenda uma tarefa recorrente do agente: a cada N minutos OU todo dia em um horário HH:MM. Roda só com o servidor ligado; o resultado vai para a caixa de entrada.', S({ title: STR, prompt: STR, intervalMinutes: NUM, dailyTime: STR }, ['title', 'prompt'])],
    ['schedule_list', 'Lista agendamentos.', S({})],
    ['schedule_delete', 'Exclui um agendamento pelo id.', S({ id: STR }, ['id'])],
    ['delegate_task', 'Delega uma ou várias subtarefas independentes a subagentes em paralelo (chamadas de modelo separadas) e recebe os resumos. Bom para pesquisar/comparar/escrever partes em paralelo.', S({ tasks: { type: 'array', items: S({ title: STR, instruction: STR }, ['title', 'instruction']) } }, ['tasks'])],
    ['skill_list', 'Lista as habilidades instaladas e se estão ativas.', S({})],
    ['skill_read', 'Carrega as instruções completas de uma habilidade pelo slug.', S({ slug: STR }, ['slug'])],
    ['connectors_status', 'Mostra o estado real dos conectores (o que está configurado e o que falta).', S({})],
    ['github_search_repositories', 'Busca repositórios no GitHub (requer GITHUB_TOKEN no servidor).', S({ query: STR }, ['query'])],
    ['ask_options', 'Apresenta botões de escolha rápida ao usuário e encerra o turno aguardando a resposta. Use quando uma escolha dele destravar o trabalho.', S({ question: STR, options: { type: 'array', items: STR } }, ['question', 'options'])],
  ];
  function toolDefinitions() {
    return TOOL_DEFS
      .filter(([name]) => name !== 'github_search_repositories' || cfg.githubToken)
      .map(([name, description, parameters]) => ({ type: 'function', function: { name, description, parameters } }));
  }

  function summarizeTool(name, args, result) {
    const short = (v, n = 90) => { const s = String(v || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
    switch (name) {
      case 'remember': return `Memorizado: ${short(args.fact)}`;
      case 'memory_search': return `Busca na memória: "${short(args.query, 60)}"`;
      case 'memory_read': return `Leu ${args.file}`;
      case 'memory_update': return `Atualizou ${args.file}`;
      case 'file_list': return `Listou arquivos (${args.area || 'workspace'})`;
      case 'file_read': return `Leu ${short(args.path, 70)}`;
      case 'file_write': return `Escreveu ${short(args.path, 70)}`;
      case 'file_edit': return `Editou ${short(args.path, 70)}`;
      case 'file_search': return `Buscou nos arquivos: "${short(args.query, 60)}"`;
      case 'artifact_create': return `Criou artefato ${short(args.name, 70)}`;
      case 'web_search': return `Pesquisou na web: "${short(args.query, 60)}"`;
      case 'web_fetch': return `Leu a página ${short(args.url, 70)}`;
      case 'calculator': return `Calculou ${short(args.expression, 60)} = ${result && result.value !== undefined ? result.value : ''}`;
      case 'date_time': return 'Consultou data e hora';
      case 'todo_write': return 'Atualizou o plano da tarefa';
      case 'goal_create': return `Criou objetivo: ${short(args.title, 70)}`;
      case 'goal_list': return 'Listou objetivos';
      case 'goal_update': return 'Atualizou um objetivo';
      case 'task_create': return `Criou tarefa: ${short(args.title, 70)}`;
      case 'task_list': return 'Listou tarefas';
      case 'task_update': return 'Atualizou uma tarefa';
      case 'reminder_create': return `Lembrete criado: ${short(args.text, 70)}`;
      case 'schedule_create': return `Agendou: ${short(args.title, 70)}`;
      case 'schedule_list': return 'Listou agendamentos';
      case 'schedule_delete': return 'Excluiu um agendamento';
      case 'delegate_task': return `Delegou ${(args.tasks || []).length} subtarefa(s) a subagentes`;
      case 'skill_list': return 'Listou habilidades';
      case 'skill_read': return `Carregou a habilidade ${short(args.slug, 50)}`;
      case 'connectors_status': return 'Verificou conectores';
      case 'github_search_repositories': return `Buscou no GitHub: "${short(args.query, 60)}"`;
      case 'ask_options': return 'Perguntou com opções rápidas';
      default: return name;
    }
  }

  async function executeTool(name, args, ctx) {
    const a = args || {};
    switch (name) {
      case 'remember': {
        const fact = clampStr(a.fact, 1000).trim();
        if (!fact) throw new Error('Fato vazio.');
        const file = path.join(DATA_DIR, 'MEMORY.md');
        fs.appendFileSync(file, `- [${new Date().toISOString().slice(0, 10)}] ${fact}\n`);
        logActivity(`Memória salva: ${fact.slice(0, 120)}`);
        return { ok: true, saved: fact };
      }
      case 'memory_search': {
        const q = clampStr(a.query, 200).toLowerCase();
        const terms = q.split(/\s+/).filter((t) => t.length > 2);
        const hits = [];
        const scan = (label, text) => {
          for (const line of text.split('\n')) {
            const low = line.toLowerCase();
            if (terms.length && terms.every((t) => low.includes(t)) && line.trim()) hits.push({ source: label, text: line.trim().slice(0, 300) });
            if (hits.length >= 30) return;
          }
        };
        for (const f of Object.keys(IDENTITY_FILES)) scan(f, readIdentity(f, 100000));
        for (const area of ['workspace', 'artifacts']) {
          for (const f of listArea(area)) {
            if (!TEXT_EXT.has(path.extname(f.path).toLowerCase()) || f.size > 200000) continue;
            try { scan(`${area}/${f.path}`, fs.readFileSync(sandboxPath(area === 'artifacts' ? ARTIFACTS_DIR : WORKSPACE_DIR, f.path), 'utf8')); } catch { /* ignore */ }
            if (hits.length >= 30) break;
          }
        }
        return { query: a.query, hits };
      }
      case 'memory_read': {
        if (!IDENTITY_FILES[a.file]) throw new Error('Arquivo de memória inválido.');
        return { file: a.file, content: readIdentity(a.file, 20000) };
      }
      case 'memory_update': {
        if (!IDENTITY_FILES[a.file]) throw new Error('Arquivo de memória inválido.');
        const content = clampStr(a.content, 50000);
        const file = path.join(DATA_DIR, a.file);
        if (a.mode === 'replace') fs.writeFileSync(file, content.endsWith('\n') ? content : content + '\n');
        else fs.appendFileSync(file, (content.startsWith('\n') ? '' : '\n') + content + '\n');
        logActivity(`Arquivo ${a.file} atualizado pelo agente`);
        return { ok: true, file: a.file, mode: a.mode === 'replace' ? 'replace' : 'append' };
      }
      case 'file_list': return { area: a.area || 'workspace', files: listArea(a.area === 'artifacts' ? 'artifacts' : 'workspace') };
      case 'file_read': {
        const base = a.area === 'artifacts' ? ARTIFACTS_DIR : WORKSPACE_DIR;
        const p = sandboxPath(base, a.path);
        const st = fs.statSync(p);
        if (!st.isFile()) throw new Error('Não é um arquivo.');
        if (st.size > 300000) throw new Error('Arquivo grande demais para ler inteiro (limite 300 KB).');
        return { path: a.path, content: fs.readFileSync(p, 'utf8').slice(0, 30000) };
      }
      case 'file_write': {
        const p = sandboxPath(WORKSPACE_DIR, a.path);
        if (!TEXT_EXT.has(path.extname(p).toLowerCase())) throw new Error('Extensão não permitida. Use md, txt, csv, json, html, css, js, ts, py, xml, yml ou yaml.');
        const content = clampStr(a.content, 300000);
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, content);
        logActivity(`Arquivo escrito: workspace/${a.path}`);
        return { ok: true, path: a.path, bytes: Buffer.byteLength(content), url: `/api/agent/files?area=workspace&path=${encodeURIComponent(a.path)}` };
      }
      case 'file_edit': {
        const p = sandboxPath(WORKSPACE_DIR, a.path);
        const before = fs.readFileSync(p, 'utf8');
        const find = clampStr(a.find, 20000);
        if (!find || !before.includes(find)) throw new Error('Trecho não encontrado no arquivo.');
        fs.writeFileSync(p, before.replace(find, clampStr(a.replace, 100000)));
        logActivity(`Arquivo editado: workspace/${a.path}`);
        return { ok: true, path: a.path };
      }
      case 'file_search': {
        const q = clampStr(a.query, 200).toLowerCase();
        const hits = [];
        for (const area of ['workspace', 'artifacts']) {
          for (const f of listArea(area)) {
            if (!TEXT_EXT.has(path.extname(f.path).toLowerCase()) || f.size > 300000) continue;
            let text = '';
            try { text = fs.readFileSync(sandboxPath(area === 'artifacts' ? ARTIFACTS_DIR : WORKSPACE_DIR, f.path), 'utf8'); } catch { continue; }
            text.split('\n').forEach((line, i) => {
              if (line.toLowerCase().includes(q) && hits.length < 40) hits.push({ area, path: f.path, line: i + 1, text: line.trim().slice(0, 240) });
            });
          }
        }
        return { query: a.query, hits };
      }
      case 'artifact_create': {
        const name = path.basename(clampStr(a.name, 120)).replace(/[^\w.\- ]+/g, '').trim();
        if (!name || !['.md', '.html', '.txt', '.csv', '.json'].includes(path.extname(name).toLowerCase())) {
          throw new Error('Nome de artefato inválido. Use extensão .md, .html, .txt, .csv ou .json.');
        }
        const content = clampStr(a.content, 500000);
        fs.writeFileSync(path.join(ARTIFACTS_DIR, name), content);
        logActivity(`Artefato criado: ${name}`);
        return { ok: true, name, bytes: Buffer.byteLength(content), url: `/api/agent/files?area=artifacts&path=${encodeURIComponent(name)}` };
      }
      case 'web_search': {
        const results = await webSearch(a.query);
        return { query: a.query, results: results.map((r) => ({ title: r.title, url: r.url, snippet: clampStr(r.content, 600) })) };
      }
      case 'web_fetch': return webFetch(a.url);
      case 'calculator': return { expression: a.expression, value: calculator(a.expression) };
      case 'date_time': {
        const tz = clampStr(a.timezone, 60) || ctx.timezone || 'America/Sao_Paulo';
        try {
          return { timezone: tz, now: new Intl.DateTimeFormat('pt-BR', { timeZone: tz, dateStyle: 'full', timeStyle: 'medium' }).format(new Date()), iso: nowISO() };
        } catch { throw new Error(`Fuso inválido: ${tz}`); }
      }
      case 'todo_write': {
        const items = (Array.isArray(a.items) ? a.items : []).slice(0, 20)
          .map((it) => ({ text: clampStr(it && it.text, 200), status: ['pending', 'doing', 'done'].includes(it && it.status) ? it.status : 'pending' }))
          .filter((it) => it.text);
        ctx.emit({ type: 'todo', items });
        return { ok: true, items };
      }
      case 'goal_create': {
        const goal = { id: uid(), title: clampStr(a.title, 200), detail: clampStr(a.detail, 2000), status: 'open', progress: 0, createdAt: nowISO(), updatedAt: nowISO() };
        if (!goal.title) throw new Error('Objetivo sem título.');
        state.goals.unshift(goal); saveState(); logActivity(`Objetivo criado: ${goal.title}`);
        return { ok: true, goal };
      }
      case 'goal_list': return { goals: state.goals };
      case 'goal_update': {
        const g = state.goals.find((x) => x.id === a.id);
        if (!g) throw new Error('Objetivo não encontrado.');
        if (a.title) g.title = clampStr(a.title, 200);
        if (a.detail !== undefined) g.detail = clampStr(a.detail, 2000);
        if (typeof a.progress === 'number') g.progress = Math.max(0, Math.min(100, Math.round(a.progress)));
        if (a.status) { g.status = a.status; if (a.status === 'done') g.progress = 100; }
        g.updatedAt = nowISO(); saveState();
        return { ok: true, goal: g };
      }
      case 'task_create': {
        const task = { id: uid(), title: clampStr(a.title, 200), detail: clampStr(a.detail, 2000), dueAt: clampStr(a.dueAt, 80), goalId: clampStr(a.goalId, 40) || null, status: 'open', createdAt: nowISO(), updatedAt: nowISO() };
        if (!task.title) throw new Error('Tarefa sem título.');
        state.tasks.unshift(task); saveState(); logActivity(`Tarefa criada: ${task.title}`);
        return { ok: true, task };
      }
      case 'task_list': return { tasks: state.tasks };
      case 'task_update': {
        const t = state.tasks.find((x) => x.id === a.id);
        if (!t) throw new Error('Tarefa não encontrada.');
        if (a.title) t.title = clampStr(a.title, 200);
        if (a.detail !== undefined) t.detail = clampStr(a.detail, 2000);
        if (a.dueAt !== undefined) t.dueAt = clampStr(a.dueAt, 80);
        if (a.status) t.status = a.status;
        t.updatedAt = nowISO(); saveState();
        return { ok: true, task: t };
      }
      case 'reminder_create': {
        const at = new Date(a.at);
        if (Number.isNaN(at.getTime())) throw new Error('Horário do lembrete inválido (use ISO, ex.: 2026-12-28T09:00:00-03:00).');
        const rem = { id: uid(), text: clampStr(a.text, 300), at: at.toISOString(), done: false, notified: false, createdAt: nowISO() };
        if (!rem.text) throw new Error('Lembrete sem texto.');
        state.reminders.unshift(rem); saveState(); logActivity(`Lembrete criado: ${rem.text}`);
        return { ok: true, reminder: rem, note: 'O lembrete aparece na caixa de entrada quando vencer, se o servidor estiver ligado.' };
      }
      case 'schedule_create': {
        const interval = typeof a.intervalMinutes === 'number' ? Math.round(a.intervalMinutes) : null;
        const daily = /^\d{2}:\d{2}$/.test(a.dailyTime || '') ? a.dailyTime : null;
        if (!interval && !daily) throw new Error('Informe intervalMinutes (mín. 5) ou dailyTime (HH:MM).');
        if (interval && interval < 5) throw new Error('Intervalo mínimo: 5 minutos.');
        const sch = {
          id: uid(), title: clampStr(a.title, 160), prompt: clampStr(a.prompt, 4000),
          kind: daily ? 'daily' : 'interval', intervalMinutes: interval, dailyTime: daily,
          enabled: true, nextRunAt: interval ? new Date(Date.now() + interval * 60000).toISOString() : null,
          lastRunAt: null, lastRunDate: '', createdAt: nowISO(),
        };
        if (!sch.title || !sch.prompt) throw new Error('Agendamento precisa de título e instrução.');
        state.schedules.unshift(sch); saveState(); logActivity(`Agendamento criado: ${sch.title}`);
        return { ok: true, schedule: sch, note: 'Roda apenas com o servidor ligado; o resultado vai para a caixa de entrada.' };
      }
      case 'schedule_list': return { schedules: state.schedules };
      case 'schedule_delete': {
        const before = state.schedules.length;
        state.schedules = state.schedules.filter((s) => s.id !== a.id);
        if (state.schedules.length === before) throw new Error('Agendamento não encontrado.');
        saveState();
        return { ok: true };
      }
      case 'delegate_task': {
        const tasks = (Array.isArray(a.tasks) ? a.tasks : []).slice(0, 4)
          .map((t) => ({ title: clampStr(t && t.title, 120), instruction: clampStr(t && t.instruction, 4000) }))
          .filter((t) => t.title && t.instruction);
        if (!tasks.length) throw new Error('Nenhuma subtarefa válida.');
        const results = await Promise.all(tasks.map(async (t) => {
          ctx.emit({ type: 'subagent', title: t.title, status: 'running' });
          try {
            const text = await modelText(ctx.model, [
              { role: 'system', content: `Você é um subagente do ${ctx.agentName || 'ORIENT'} executando uma subtarefa delegada. Entregue um resultado completo e direto, sem inventar fatos nem fontes. Se faltar informação ou acesso, diga claramente.` },
              { role: 'user', content: `Subtarefa: ${t.title}\n\n${t.instruction}` },
            ], ctx.signal);
            ctx.emit({ type: 'subagent', title: t.title, status: 'done' });
            return { title: t.title, result: text.slice(0, 8000) };
          } catch (err) {
            ctx.emit({ type: 'subagent', title: t.title, status: 'error', message: err.message });
            return { title: t.title, error: err.message };
          }
        }));
        logActivity(`Subagentes concluíram ${tasks.length} subtarefa(s)`);
        return { results };
      }
      case 'skill_list': return { skills: listSkills().map(({ slug, name, description, active }) => ({ slug, name, description, active })) };
      case 'skill_read': {
        const skill = listSkills().find((s) => s.slug === a.slug);
        if (!skill) throw new Error('Habilidade não encontrada.');
        return { slug: skill.slug, name: skill.name, instructions: skill.body.slice(0, 12000) };
      }
      case 'connectors_status': return { connectors: connectors() };
      case 'github_search_repositories': {
        if (!cfg.githubToken) throw new Error('GitHub não configurado no servidor (falta GITHUB_TOKEN no .env). Não peça token no chat.');
        const res = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(clampStr(a.query, 200))}&per_page=8`, {
          headers: { Authorization: `Bearer ${cfg.githubToken}`, Accept: 'application/vnd.github+json', 'User-Agent': 'OrientAI' },
          signal: AbortSignal.timeout(20_000),
        });
        if (!res.ok) throw new Error(`GitHub retornou HTTP ${res.status}.`);
        const data = await res.json();
        return { results: (data.items || []).map((r) => ({ name: r.full_name, url: r.html_url, description: r.description, stars: r.stargazers_count })) };
      }
      case 'ask_options': {
        const options = (Array.isArray(a.options) ? a.options : []).map((o) => clampStr(o, 120)).filter(Boolean).slice(0, 6);
        if (options.length < 2) throw new Error('ask_options precisa de pelo menos 2 opções.');
        ctx.emit({ type: 'options', question: clampStr(a.question, 400), options });
        return { ok: true, note: 'Opções apresentadas ao usuário. Encerre o turno agora com uma frase curta aguardando a escolha; não continue executando.' };
      }
      default:
        throw new Error(`Ferramenta desconhecida: ${name}`);
    }
  }

  /* ---------------- loop do agente ---------------- */
  const PERSONALITIES = {
    equilibrada: 'Seja claro, útil e natural.',
    direta: 'Seja direto e objetivo; respostas curtas, sem rodeios.',
    amigavel: 'Seja caloroso, encorajador e conversacional.',
    criativa: 'Seja criativo, proponha ideias originais e ângulos inesperados.',
    tecnica: 'Seja preciso e técnico; use terminologia correta e detalhes quando ajudarem.',
  };
  const MODE_INSTRUCTIONS = {
    fast: 'Priorize velocidade e concisão; use ferramentas só se forem indispensáveis.',
    smart: '',
    reasoning: 'Pense passo a passo antes de concluir; mostre o raciocínio de forma organizada quando for útil.',
    search: 'Este é o modo Pesquisa: quando houver busca configurada, pesquise e cite fontes com links Markdown; sem busca, avise e não invente fontes.',
    code: 'Modo Programador: priorize código correto e completo; salve arquivos/artefatos quando o usuário pedir algo entregável.',
  };

  /**
   * Executa uma conversa do agente transmitindo eventos via emit(obj):
   * meta, status, warning, tool_start, tool_result, todo, subagent,
   * options, delta, error, done.
   */
  async function runChat({ payload, messages, model, mode, emit, signal }) {
    const toolsEnabled = payload.toolsEnabled !== false && state.settings.toolsEnabled !== false;
    const maxSteps = Math.max(1, Math.min(20, Number(payload.maxSteps) || state.settings.agentMaxSteps || 8));
    const ctx = {
      mode,
      model,
      signal,
      emit,
      timezone: clampStr(payload.timezone, 60) || 'America/Sao_Paulo',
      agentName: clampStr(payload.agentName, 40) || state.settings.agentName,
      toolsEnabled,
      personalityText: (PERSONALITIES[payload.personality] || PERSONALITIES.equilibrada) + ' ' + (MODE_INSTRUCTIONS[mode] || ''),
      clientMemory: Array.isArray(payload.memory)
        ? payload.memory.filter((m) => typeof m === 'string' && m.length <= 500).slice(0, 50) : [],
    };

    // Modo Pesquisa: pré-busca (comportamento anterior preservado).
    let searchContext = '';
    if (mode === 'search') {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      const query = lastUser ? (typeof lastUser.content === 'string' ? lastUser.content
        : (lastUser.content.find((p) => p.type === 'text') || {}).text || '') : '';
      if (cfg.searchApiKey && query) {
        try {
          emit({ type: 'status', status: 'pesquisando', message: 'Pesquisando na web…' });
          const results = await webSearch(query);
          if (results.length) {
            searchContext = '\n\nResultados de pesquisa web recentes (use-os, compare e cite com links Markdown [título](url); não invente fontes além destas):\n\n' +
              results.map((r, i) => `[${i + 1}] ${r.title || 'Sem título'}\nURL: ${r.url}\nTrecho: ${clampStr(r.content, 800)}`).join('\n\n');
          } else emit({ type: 'warning', message: 'A pesquisa web não retornou resultados para esta pergunta.' });
        } catch {
          emit({ type: 'warning', message: 'A pesquisa web falhou agora; a resposta abaixo é sem fontes atualizadas.' });
        }
      } else if (!cfg.searchApiKey) {
        emit({ type: 'warning', message: 'Pesquisa web não configurada no servidor (falta SEARCH_API_KEY). Respondendo sem fontes atualizadas — nada aqui foi pesquisado na internet.' });
        searchContext = '\n\nIMPORTANTE: você NÃO tem acesso à internet nesta conversa. Não invente fontes, links nem dados atuais; se a pergunta exigir informação atual, diga isso claramente.';
      }
    }

    const system = buildSystemPrompt(ctx) + searchContext;
    let convo = await compactMessages(messages, model, emit, signal);
    convo = [{ role: 'system', content: system }, ...convo];

    emit({ type: 'meta', mode, model, agent: true, tools: toolsEnabled });
    let useTools = toolsEnabled;
    let warnedNoTools = false;

    for (let step = 0; step <= maxSteps; step++) {
      const lastStep = step === maxSteps;
      emit({ type: 'status', status: 'pensando', message: step === 0 ? 'Pensando…' : 'Continuando…' });
      let result;
      try {
        result = await modelChat({
          model,
          messages: convo,
          tools: useTools && !lastStep ? toolDefinitions() : undefined,
          temperature: mode === 'code' ? 0.2 : 0.7,
          signal,
          onDelta: (text) => emit({ type: 'delta', text }),
        });
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        // Modelo/provedor sem suporte a tools: cai para chat simples.
        const toolUnsupported = useTools && err instanceof ProviderError &&
          (err.status === 400 || /tool/i.test(err.detail || '') || /tool/i.test(err.message));
        if (toolUnsupported && step === 0) {
          useTools = false;
          if (!warnedNoTools) {
            warnedNoTools = true;
            emit({ type: 'warning', message: `O modelo "${model}" não aceitou ferramentas; respondendo em modo conversa simples. Para o agente completo, use um modelo com tool calling (ex.: qwen3:8b no Ollama).` });
          }
          step = -1; // refaz o passo sem ferramentas
          continue;
        }
        throw err;
      }

      if (!result.toolCalls.length) {
        emit({ type: 'done' });
        return;
      }
      if (lastStep) { emit({ type: 'done' }); return; }

      convo.push({
        role: 'assistant',
        content: result.content || '',
        tool_calls: result.toolCalls.map((t) => ({
          id: t.id, type: 'function', function: { name: t.name, arguments: t.arguments },
        })),
      });

      for (const call of result.toolCalls) {
        let args = {};
        try { args = JSON.parse(call.arguments || '{}'); } catch { args = {}; }
        emit({ type: 'tool_start', name: call.name, summary: summarizeTool(call.name, args, null) });
        let toolResult;
        let isError = false;
        try {
          toolResult = await executeTool(call.name, args, ctx);
        } catch (err) {
          isError = true;
          toolResult = { error: err.message };
        }
        const summary = isError ? `Falhou: ${toolResult.error}` : summarizeTool(call.name, args, toolResult);
        emit({
          type: 'tool_result', name: call.name, summary, error: isError,
          detail: JSON.stringify(toolResult).slice(0, 2000),
          url: toolResult && toolResult.url ? toolResult.url : undefined,
        });
        convo.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(toolResult).slice(0, 16000) });
      }
    }
    emit({ type: 'done' });
  }

  /* ---------------- agendamentos, lembretes e proatividade ---------------- */
  async function runScheduledPrompt(sch) {
    const model = cfg.models.smart;
    const ctx = { mode: 'smart', model, timezone: 'America/Sao_Paulo', agentName: state.settings.agentName, toolsEnabled: true, emit: () => {}, signal: undefined };
    const convo = [
      { role: 'system', content: buildSystemPrompt(ctx) + '\n\nVocê está executando um agendamento automático. Entregue o resultado completo; ele vai para a caixa de entrada do usuário.' },
      { role: 'user', content: sch.prompt },
    ];
    let text = '';
    for (let step = 0; step < 6; step++) {
      const result = await modelChat({ model, messages: convo, tools: toolDefinitions(), temperature: 0.6 });
      text = result.content || text;
      if (!result.toolCalls.length) break;
      convo.push({ role: 'assistant', content: result.content || '', tool_calls: result.toolCalls.map((t) => ({ id: t.id, type: 'function', function: { name: t.name, arguments: t.arguments } })) });
      for (const call of result.toolCalls) {
        let args = {}; try { args = JSON.parse(call.arguments || '{}'); } catch { args = {}; }
        let toolResult;
        try { toolResult = await executeTool(call.name, args, ctx); }
        catch (err) { toolResult = { error: err.message }; }
        convo.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(toolResult).slice(0, 16000) });
      }
    }
    return text.trim() || '(o agendamento rodou, mas o modelo não retornou texto)';
  }

  function proactiveSummary() {
    const goals = state.goals.filter((g) => g.status !== 'done');
    const tasks = state.tasks.filter((t) => t.status !== 'done');
    const reminders = state.reminders.filter((r) => !r.done && !r.notified);
    const lines = ['Resumo do dia, preparado pelo seu agente:', ''];
    lines.push(goals.length ? `Objetivos abertos (${goals.length}):` : 'Nenhum objetivo aberto.');
    goals.slice(0, 8).forEach((g) => lines.push(`- ${g.title} (${g.progress || 0}%)`));
    lines.push('', tasks.length ? `Tarefas/compromissos abertos (${tasks.length}):` : 'Nenhuma tarefa aberta.');
    tasks.slice(0, 8).forEach((t) => lines.push(`- ${t.title}${t.dueAt ? ' — prazo: ' + t.dueAt : ''}`));
    if (reminders.length) {
      lines.push('', 'Lembretes próximos:');
      reminders.slice(0, 8).forEach((r) => lines.push(`- ${r.text} (${new Date(r.at).toLocaleString('pt-BR')})`));
    }
    const unread = state.inbox.filter((i) => !i.read).length;
    if (unread) lines.push('', `Você tem ${unread} item(ns) não lido(s) na caixa de entrada.`);
    return lines.join('\n');
  }

  let schedulerTimer = null;
  function startScheduler() {
    if (schedulerTimer) return;
    const tick = async () => {
      const now = new Date();
      // Lembretes vencidos
      for (const rem of state.reminders) {
        if (!rem.done && !rem.notified && new Date(rem.at) <= now) {
          rem.notified = true;
          pushInbox('Lembrete', rem.text, 'lembrete');
          saveState();
        }
      }
      // Agendamentos
      for (const sch of state.schedules) {
        if (!sch.enabled) continue;
        const today = now.toISOString().slice(0, 10);
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dueInterval = sch.kind === 'interval' && sch.nextRunAt && new Date(sch.nextRunAt) <= now;
        const dueDaily = sch.kind === 'daily' && sch.dailyTime === hhmm && sch.lastRunDate !== today;
        if (!dueInterval && !dueDaily) continue;
        sch.lastRunAt = nowISO();
        sch.lastRunDate = today;
        if (sch.kind === 'interval') sch.nextRunAt = new Date(Date.now() + sch.intervalMinutes * 60000).toISOString();
        saveState();
        try {
          if (!cfg.providerConfigured()) throw new Error('Provedor de IA não configurado no servidor.');
          const text = await runScheduledPrompt(sch);
          pushInbox(sch.title, text, 'agendamento');
        } catch (err) {
          pushInbox(`Agendamento falhou: ${sch.title}`, `Não consegui executar este agendamento: ${err.message}`, 'agendamento');
        }
      }
      // Proatividade diária
      const s = state.settings;
      if (s.proactivity) {
        const today = now.toISOString().slice(0, 10);
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        if (s.proactiveTime === hhmm && s.lastProactiveDate !== today) {
          s.lastProactiveDate = today;
          saveState();
          pushInbox('Resumo do dia', proactiveSummary(), 'proatividade');
        }
      }
    };
    schedulerTimer = setInterval(() => { tick().catch((e) => console.error('[orient] scheduler:', e.message)); }, 20_000);
    if (schedulerTimer.unref) schedulerTimer.unref();
  }

  /* ---------------- API HTTP do agente ---------------- */
  function publicState() {
    return {
      goals: state.goals, tasks: state.tasks, reminders: state.reminders,
      schedules: state.schedules, inbox: state.inbox, activity: state.activity,
      settings: state.settings,
      skills: listSkills().map(({ slug, name, description, active }) => ({ slug, name, description, active })),
      connectors: connectors(),
      files: { workspace: listArea('workspace'), artifacts: listArea('artifacts') },
      tools: toolDefinitions().map((t) => t.function.name),
      unread: state.inbox.filter((i) => !i.read).length,
    };
  }
  function healthExtras() {
    const skills = listSkills();
    return {
      agent: true,
      toolsEnabled: state.settings.toolsEnabled !== false,
      tools: toolDefinitions().map((t) => t.function.name),
      skills: skills.map(({ slug, name, active }) => ({ slug, name, active })),
      connectors: connectors().map(({ id, name, configured }) => ({ id, name, configured })),
      schedules: state.schedules.filter((s) => s.enabled).length,
      goalsOpen: state.goals.filter((g) => g.status !== 'done').length,
      inboxUnread: state.inbox.filter((i) => !i.read).length,
      proactivity: Boolean(state.settings.proactivity),
    };
  }

  const CRUD = {
    goals: 'goals', tasks: 'tasks', reminders: 'reminders', schedules: 'schedules',
  };
  async function handleApi(req, res, url, { readBody, sendJson }) {
    const parts = url.pathname.split('/').filter(Boolean); // ['api','agent',...]
    const rest = parts.slice(2);
    const json = async () => {
      try { return JSON.parse(await readBody(req, 1024 * 1024)); }
      catch (err) { throw Object.assign(new Error(err.status ? err.message : 'JSON inválido.'), { status: err.status || 400 }); }
    };
    try {
      if (rest.length === 1 && rest[0] === 'state' && req.method === 'GET') {
        return sendJson(res, 200, publicState());
      }
      if (rest.length === 1 && rest[0] === 'settings' && req.method === 'POST') {
        const body = await json();
        const s = state.settings;
        if (typeof body.agentName === 'string') s.agentName = clampStr(body.agentName, 40) || 'ORIENT';
        if (typeof body.proactivity === 'boolean') s.proactivity = body.proactivity;
        if (/^\d{2}:\d{2}$/.test(body.proactiveTime || '')) s.proactiveTime = body.proactiveTime;
        if (typeof body.agentMaxSteps === 'number') s.agentMaxSteps = Math.max(1, Math.min(20, Math.round(body.agentMaxSteps)));
        if (typeof body.toolsEnabled === 'boolean') s.toolsEnabled = body.toolsEnabled;
        saveState();
        return sendJson(res, 200, { ok: true, settings: s });
      }
      if (rest.length === 2 && rest[0] === 'skills' && req.method === 'POST') {
        const body = await json();
        const slug = rest[1];
        if (!listSkills().some((sk) => sk.slug === slug)) return sendJson(res, 404, { error: 'Habilidade não encontrada.' });
        state.skillsActive[slug] = body.active !== false;
        saveState();
        return sendJson(res, 200, { ok: true, slug, active: state.skillsActive[slug] });
      }
      if (rest.length === 1 && rest[0] === 'memory' && req.method === 'GET') {
        return sendJson(res, 200, { files: Object.fromEntries(Object.keys(IDENTITY_FILES).map((f) => [f, readIdentity(f, 50000)])) });
      }
      if (rest.length === 2 && rest[0] === 'memory' && req.method === 'PUT') {
        const file = decodeURIComponent(rest[1]);
        if (!IDENTITY_FILES[file]) return sendJson(res, 404, { error: 'Arquivo de memória inválido.' });
        const body = await json();
        const content = clampStr(body.content, 100000);
        fs.writeFileSync(path.join(DATA_DIR, file), content.endsWith('\n') ? content : content + '\n');
        logActivity(`Arquivo ${file} editado na interface`);
        return sendJson(res, 200, { ok: true, file });
      }
      if (rest.length === 1 && rest[0] === 'files' && req.method === 'GET') {
        const area = url.searchParams.get('area') === 'artifacts' ? 'artifacts' : 'workspace';
        const rel = url.searchParams.get('path') || '';
        if (!rel) return sendJson(res, 200, { area, files: listArea(area) });
        let p;
        try { p = sandboxPath(area === 'artifacts' ? ARTIFACTS_DIR : WORKSPACE_DIR, rel); }
        catch (err) { return sendJson(res, 403, { error: err.message }); }
        let data;
        try { data = fs.readFileSync(p); } catch { return sendJson(res, 404, { error: 'Arquivo não encontrado.' }); }
        const ext = path.extname(p).toLowerCase();
        const types = { '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json; charset=utf-8' };
        const download = url.searchParams.get('download') === '1';
        res.writeHead(200, {
          'Content-Type': types[ext] || 'application/octet-stream',
          'Content-Length': data.length,
          'Cache-Control': 'no-store',
          ...(download ? { 'Content-Disposition': `attachment; filename="${path.basename(p)}"` } : {}),
        });
        return res.end(data);
      }
      if (rest.length === 2 && rest[0] === 'inbox' && rest[1] === 'read' && req.method === 'POST') {
        const body = await json();
        if (body.all) state.inbox.forEach((i) => { i.read = true; });
        else {
          const item = state.inbox.find((i) => i.id === body.id);
          if (item) item.read = true;
        }
        saveState();
        return sendJson(res, 200, { ok: true, unread: state.inbox.filter((i) => !i.read).length });
      }
      // CRUD genérico: goals/tasks/reminders/schedules
      if (rest.length >= 1 && CRUD[rest[0]]) {
        const coll = state[CRUD[rest[0]]];
        if (rest.length === 1 && req.method === 'GET') return sendJson(res, 200, { items: coll });
        if (rest.length === 1 && req.method === 'POST') {
          const body = await json();
          // Reusa as ferramentas de criação para validar igual.
          const toolByColl = { goals: 'goal_create', tasks: 'task_create', reminders: 'reminder_create', schedules: 'schedule_create' };
          const ctx = { emit: () => {}, timezone: 'America/Sao_Paulo', model: cfg.models.smart, agentName: state.settings.agentName };
          const result = await executeTool(toolByColl[rest[0]], body, ctx);
          return sendJson(res, 201, result);
        }
        if (rest.length === 2 && (req.method === 'PATCH' || req.method === 'POST')) {
          const item = coll.find((x) => x.id === rest[1]);
          if (!item) return sendJson(res, 404, { error: 'Item não encontrado.' });
          const body = await json();
          for (const key of ['title', 'text', 'detail', 'status', 'progress', 'dueAt', 'at', 'enabled', 'prompt', 'dailyTime', 'intervalMinutes', 'done']) {
            if (body[key] !== undefined) item[key] = typeof body[key] === 'string' ? clampStr(body[key], 4000) : body[key];
          }
          if (item.status === 'done' && 'progress' in item) item.progress = 100;
          item.updatedAt = nowISO();
          saveState();
          return sendJson(res, 200, { ok: true, item });
        }
        if (rest.length === 2 && req.method === 'DELETE') {
          const before = coll.length;
          state[CRUD[rest[0]]] = coll.filter((x) => x.id !== rest[1]);
          if (state[CRUD[rest[0]]].length === before) return sendJson(res, 404, { error: 'Item não encontrado.' });
          saveState();
          return sendJson(res, 200, { ok: true });
        }
      }
      return sendJson(res, 404, { error: 'Rota do agente não encontrada.' });
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }
  }

  return { runChat, handleApi, healthExtras, startScheduler, publicState, _internals: { calculator, sandboxPath, state: () => state } };
}

module.exports = { createAgent };
