'use strict';
/**
 * Orient AI — servidor (Node puro, zero dependências).
 *
 * - Serve o frontend estático de ../public
 * - GET  /api/health  → estado do provedor (sem expor a chave)
 * - POST /api/chat    → streaming SSE, proxy para qualquer API
 *                       compatível com OpenAI (Groq, OpenRouter,
 *                       Ollama, OpenAI, etc.) configurada via env.
 *
 * A chave do provedor vive só aqui (variável de ambiente), nunca
 * é enviada ao navegador.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const { createAgent } = require('./agent');
const EMBEDDED_ASSETS = require('./assets-data');

const ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

/* ------------------------------------------------------------------ */
/* .env simples (sem dependência) — variáveis reais têm prioridade     */
/* ------------------------------------------------------------------ */
function loadDotEnv() {
  const file = path.join(ROOT, '.env');
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const [, key, valueRaw] = m;
    if (process.env[key] !== undefined) continue;
    process.env[key] = valueRaw.replace(/^["']|["']$/g, '');
  }
}
loadDotEnv();

const PORT = Number(process.env.PORT) || 3000;
// Provedor padrão: Ollama local (API compatível com OpenAI, sem chave real).
// A arquitetura é agnóstica: qualquer API compatível (OpenRouter, Groq,
// OpenAI…) funciona trocando as variáveis de ambiente — veja .env.example.
const AI_BASE_URL = (process.env.AI_BASE_URL || 'http://localhost:11434/v1').trim().replace(/\/+$/, '');
const IS_OLLAMA = /:11434(\/|$)/.test(AI_BASE_URL);
const AI_API_KEY = (process.env.AI_API_KEY || process.env.OPENROUTER_API_KEY || (IS_OLLAMA ? 'ollama' : '')).trim();
const SEARCH_API_KEY = (process.env.SEARCH_API_KEY || '').trim();
const DEFAULT_MODEL = process.env.AI_MODEL || 'qwen3:8b';
// Modelo de visão: usado quando a conversa tem imagem. No Ollama o padrão
// é qwen3-vl:8b; em outros provedores só entra se AI_MODEL_VISION for definido.
const VISION_MODEL = process.env.AI_MODEL_VISION || (IS_OLLAMA ? 'qwen3-vl:8b' : '');

const MODELS = {
  fast: process.env.AI_MODEL_FAST || DEFAULT_MODEL,
  smart: process.env.AI_MODEL_SMART || DEFAULT_MODEL,
  reasoning: process.env.AI_MODEL_REASONING || DEFAULT_MODEL,
  // A busca web é separada e opcional, via SEARCH_API_KEY (sem sufixos
  // pagos de provedor).
  search: process.env.AI_MODEL_SEARCH || process.env.AI_MODEL_SMART || DEFAULT_MODEL,
  code: process.env.AI_MODEL_CODE || DEFAULT_MODEL,
};
const MODES = Object.keys(MODELS);

function isLocalBase(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(url);
}
/** Provedor utilizável: precisa de base URL, um modelo e (chave ou servidor local tipo Ollama). */
function providerConfigured() {
  return Boolean(AI_BASE_URL && MODELS.smart && (AI_API_KEY || isLocalBase(AI_BASE_URL)));
}

const agent = createAgent({
  root: ROOT,
  config: {
    baseUrl: AI_BASE_URL,
    apiKey: AI_API_KEY,
    isOllama: IS_OLLAMA,
    models: MODELS,
    visionModel: VISION_MODEL,
    searchApiKey: SEARCH_API_KEY,
    githubToken: (process.env.GITHUB_TOKEN || '').trim(),
    providerConfigured,
  },
});

/* ------------------------------------------------------------------ */
/* Rate limit básico por IP (janela deslizante em memória)             */
/* ------------------------------------------------------------------ */
const RATE_LIMIT = 30;           // requisições de chat
const RATE_WINDOW_MS = 60_000;   // por minuto
const rateBuckets = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const hits = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  hits.push(now);
  rateBuckets.set(ip, hits);
  if (rateBuckets.size > 5000) rateBuckets.clear();
  return hits.length > RATE_LIMIT;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
}

function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('Corpo da requisição muito grande.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** Valida e normaliza as mensagens vindas do cliente. */
function validateMessages(input) {
  if (!Array.isArray(input) || input.length === 0) return null;
  if (input.length > 100) return null;
  const out = [];
  for (const msg of input) {
    if (!msg || (msg.role !== 'user' && msg.role !== 'assistant')) return null;
    if (typeof msg.content === 'string') {
      if (msg.content.length > 200_000) return null;
      out.push({ role: msg.role, content: msg.content });
    } else if (Array.isArray(msg.content)) {
      // Conteúdo multimodal: partes de texto e image_url (data URL ou https)
      const parts = [];
      for (const part of msg.content.slice(0, 10)) {
        if (part && part.type === 'text' && typeof part.text === 'string' && part.text.length <= 200_000) {
          parts.push({ type: 'text', text: part.text });
        } else if (
          part && part.type === 'image_url' && part.image_url &&
          typeof part.image_url.url === 'string' &&
          /^(data:image\/(png|jpe?g|gif|webp);base64,|https:\/\/)/.test(part.image_url.url) &&
          part.image_url.url.length <= 6_000_000
        ) {
          parts.push({ type: 'image_url', image_url: { url: part.image_url.url } });
        } else {
          return null;
        }
      }
      if (!parts.length) return null;
      out.push({ role: msg.role, content: parts });
    } else {
      return null;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* /api/chat — agente pessoal com streaming SSE                         */
/* ------------------------------------------------------------------ */
async function handleChat(req, res) {
  const ip = req.socket.remoteAddress || 'unknown';
  if (rateLimited(ip)) {
    return sendJson(res, 429, { error: 'Muitas requisições. Aguarde um minuto e tente de novo.' });
  }

  let payload;
  try {
    payload = JSON.parse(await readBody(req, 10 * 1024 * 1024));
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.status ? err.message : 'JSON inválido.' });
  }

  const mode = MODES.includes(payload.mode) ? payload.mode : 'smart';
  const messages = validateMessages(payload.messages);
  if (!messages) return sendJson(res, 400, { error: 'Mensagens inválidas ou muito longas.' });

  if (!providerConfigured()) {
    return sendJson(res, 503, {
      error: 'provedor_nao_configurado',
      message:
        'Nenhum provedor de IA configurado no servidor (falta a chave para ' + AI_BASE_URL + '). ' +
        'Defina AI_API_KEY/OPENROUTER_API_KEY no .env, ou volte ao padrão Ollama local ' +
        '(instale em ollama.com e rode `ollama pull qwen3:8b`). Veja .env.example e o README.',
    });
  }

  const hasImage = messages.some(
    (m) => Array.isArray(m.content) && m.content.some((p) => p.type === 'image_url')
  );
  const model = hasImage && VISION_MODEL ? VISION_MODEL : MODELS[mode];

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const emit = (obj) => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(obj)}\n\n`); };
  const abort = new AbortController();
  req.on('close', () => abort.abort());

  try {
    await agent.runChat({ payload, messages, model, mode, emit, signal: abort.signal });
  } catch (err) {
    if (!res.writableEnded) {
      emit({ type: 'error', message: err.name === 'AbortError' ? 'Geração interrompida.' : err.message });
    }
  }
  if (!res.writableEnded) res.end();
}

/* ------------------------------------------------------------------ */
/* Arquivos estáticos                                                  */
/* ------------------------------------------------------------------ */
function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err && EMBEDDED_ASSETS[rel]) {
      // Logo/ícones oficiais embutidos (clone sem os PNGs em disco).
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=3600',
      });
      return res.end(req.method === 'HEAD' ? undefined : Buffer.from(EMBEDDED_ASSETS[rel], 'base64'));
    }
    if (err) {
      // SPA fallback: rotas desconhecidas voltam para o index.
      if (path.extname(rel)) { res.writeHead(404); return res.end('Not found'); }
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, index) => {
        if (e2) { res.writeHead(500); return res.end('Erro interno'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(index);
      });
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': rel === 'index.html' ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

/* ------------------------------------------------------------------ */
async function requestHandler(req, res) {
  securityHeaders(res);
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end(); }

  if (url.pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      app: 'orient-ai',
      version: '0.2.0',
      providerConfigured: providerConfigured(),
      provider: IS_OLLAMA ? 'ollama' : 'openai-compatible',
      searchConfigured: Boolean(SEARCH_API_KEY),
      models: { ...Object.fromEntries(MODES.map((m) => [m, MODELS[m] || null])), vision: VISION_MODEL || null },
      ...agent.healthExtras(),
    });
  }
  if (url.pathname === '/api/chat') {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
    try { return await handleChat(req, res); }
    catch (err) {
      console.error('[orient] erro em /api/chat:', err);
      if (!res.headersSent) return sendJson(res, 500, { error: 'Erro interno do servidor.' });
      if (!res.writableEnded) res.end();
    }
  }
  if (url.pathname.startsWith('/api/agent/')) {
    try { return await agent.handleApi(req, res, url, { readBody, sendJson }); }
    catch (err) {
      console.error('[orient] erro em /api/agent:', err);
      if (!res.headersSent) return sendJson(res, 500, { error: 'Erro interno do servidor.' });
      if (!res.writableEnded) res.end();
    }
  }
  if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'Rota não encontrada.' });
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  return serveStatic(req, res, decodeURIComponent(url.pathname));
}

const server = http.createServer(requestHandler);

// Local: sobe o servidor e o agendador. Na Vercel (api/index.js importa
// este módulo), só o handler é usado, sem listen nem scheduler.
if (require.main === module) {
  agent.startScheduler();
  server.listen(PORT, () => {
  console.log(`ORIENT AI rodando em http://localhost:${PORT}`);
  console.log(providerConfigured()
    ? `   Provedor: ${AI_BASE_URL}${IS_OLLAMA ? ' (Ollama local)' : ''} · modelo: ${MODELS.smart} · visão: ${VISION_MODEL || '—'}`
    : '   ⚠️  Provedor sem chave configurada — veja .env.example (padrão: Ollama local, sem chave).');
  console.log(SEARCH_API_KEY ? '   Pesquisa web: ativa (Tavily).' : '   Pesquisa web: desativada (sem SEARCH_API_KEY).');
    console.log('   Agente pessoal: memória em data/, ferramentas, habilidades, agendamentos (só com o servidor ligado).');
  });
}

module.exports = requestHandler;
