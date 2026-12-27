# ORIENT AI

Plataforma de inteligência artificial multimodal, gratuita e independente de
provedor — organização e conversação no estilo das grandes plataformas de
chat, tela inicial minimalista e identidade visual própria premium:
logo oficial ORIENT (símbolo orbital branco com estrela central, sem texto),
paleta Obsidian Monochrome e tipografia Space Grotesk.

## Identidade visual

- **Logo oficial** em `public/assets/`: `orient-symbol.png` (símbolo orbital
  branco transparente, recortado da arte original sem redesenho),
  `orient-symbol-black.png` (inversão monocromática para fundo claro),
  `favicon.png`, `apple-touch-icon.png` e `icon-192.png`/`icon-512.png`
  (símbolo branco sobre `#050505`), ligados ao `manifest.webmanifest`
  (nome ORIENT AI, theme/background `#050505`). O símbolo aparece na
  sidebar, no cabeçalho, discreto acima da saudação inicial, no avatar das
  respostas, no indicador "ORIENT está pensando", nas configurações e no
  mobile — nunca como marca d'água no fundo das conversas. Os mesmos
  arquivos vão embutidos em base64 em `server/assets-data.js`: se os PNGs
  não estiverem em disco (clone do repositório), o servidor entrega a
  cópia embutida, idêntica ao original.
- **Paleta Obsidian Monochrome**: fundo `#050505`, secundário `#0B0B0B`,
  cards `#111111`, superfícies elevadas `#171717`, texto `#F5F5F5`, texto
  secundário `#A3A3A3`, bordas `#252525`, botões principais `#F5F5F5` com
  texto `#050505`. Tema claro é a inversão monocromática coerente.
- **Tipografia**: Space Grotesk (400/500/600/700) via Google Fonts, com
  fallback de sistema se estiver offline.
- **Layout (experiência de agente pessoal)**: sidebar escura fixa (~265px)
  com avatar circular do agente + nome e status do provedor no topo, botão
  principal "Nova conversa", busca (atalho `⌘K`/`Ctrl+K`; nova conversa com
  `⇧⌘O`/`Ctrl+Shift+O`; tela cheia pelo botão no cabeçalho ou
  `⇧⌘F`/`Ctrl+Shift+F`, sair com `Esc`), navegação agrupada com ícones de traço próprios
  (Conversas, Meus projetos, Biblioteca, Explorar modelos + seção "Agente
  pessoal": Objetivos, Tarefas e lembretes, Agendamentos, Habilidades,
  Memória do agente, Arquivos e artefatos, Atividade com badge, Conectores),
  histórico agrupado (Hoje / Anteriores / Arquivadas) com menu ··· por
  conversa (renomear, arquivar, exportar, mover para projeto, excluir) e
  cartão de perfil no rodapé — avatar com inicial, nome e chevron — que abre
  o menu de perfil (editar perfil, configurações, memória do agente,
  conectores, tema claro/escuro/automático com check, exportar conversas,
  apagar dados locais). Cabeçalho leve com título da conversa + opções à
  esquerda e, à direita, pill de modo/modelo com dropdown dos 5 modos,
  indicador do provedor e avatar do usuário (mesmo menu de perfil). Área de
  chat ampla com coluna central (~760px): usuário em bolha arredondada à
  direita, agente sem caixa à esquerda com avatar pequeno, ações em hover,
  atividade do agente em cartão colapsável e opções como chips clicáveis.
  Composer em pill premium (anexar `+`, ferramentas/modo, microfone, enviar
  circular branco com seta preta), menus uniformes em `#171717` com animação leve,
  clique fora/Esc/setas do teclado, painéis e configurações no mesmo sistema
  visual (ajustes por seções: Perfil, Agente, Aparência, Voz, Memória,
  Dados), drawer no mobile com safe-area e `prefers-reduced-motion`. Tema
  escuro é o visual principal; o tema claro é a inversão monocromática (fundo claro, símbolo e botões pretos).

**Provedor padrão: [Ollama](https://ollama.com)** — modelos rodando na sua
própria máquina, sem chave e sem custo. A arquitetura é agnóstica: qualquer
API compatível com OpenAI (OpenRouter, Groq, OpenAI…) entra só trocando
variáveis de ambiente.

> Sem provedor acessível, o Orient AI **não finge**: a interface mostra o
> estado e o comando para resolver. Não existem respostas pré-programadas.

## Como rodar

Pré-requisitos: **Node.js 20+** e **Ollama** na mesma máquina.

```bash
# 1. Instale o Ollama: https://ollama.com  (Windows, macOS ou Linux)
# 2. Baixe os modelos (uma vez só):
ollama pull qwen3:8b        # texto — padrão de todos os modos
ollama pull qwen3-vl:8b     # visão — usado quando há imagem na conversa

# 3. Rode o Orient AI (zero dependências, sem npm install):
npm start
# → http://localhost:3000
```

Modelos menores para máquinas fracas: `ollama pull qwen3:4b` (ou `qwen3:1.7b`)
e `AI_MODEL=qwen3:4b npm start`. Veja `.env.example` para todas as opções
(modelo por modo: `AI_MODEL_FAST`, `AI_MODEL_CODE`, etc.).

## Instalar como app (PWA)

A ORIENT é um **app instalável**: abre em tela cheia, sem barra do
navegador, com ícone próprio, tela de abertura com o símbolo orbital e a
interface disponível offline (a conversa em si precisa de internet e do
servidor/provedor acessível). Requer **HTTPS** (ou `localhost`).

- **Android / Chrome**: abra o endereço da ORIENT, toque em **Instalar**
  no convite da tela inicial (ou menu ⋮ → **Instalar app**). Também há
  **Instalar app** no menu de perfil.
- **iPhone / Safari**: toque em **Compartilhar** → **Adicionar à Tela de
  Início**. O iOS não mostra convite automático; o passo é manual mesmo.
- **Desktop (Chrome/Edge)**: ícone de instalar na barra de endereço, ou
  menu de perfil → **Instalar app**.

No celular, a experiência é a de app: tela inicial preta com saudação
pelo horário e seu nome, ações rápidas do agente, "Toque para digitar"
abrindo a escrita em tela cheia com a orbe orbital, gaveta de conversas
por gesto (arrastar da borda esquerda; arrastar a gaveta fecha) e
painéis como folhas deslizantes. O clima na tela inicial só aparece com
dado real (geolocalização permitida + Open-Meteo, sem chave); sem
permissão, nada é inventado. Atalhos do app instalado: **Nova conversa**
e **Biblioteca** (pressionar e segurar o ícone, onde o sistema suporta).

Limites honestos: offline a interface e o histórico local abrem, mas
responder exige conexão com o servidor e o provedor de IA; no iOS a
instalação depende do Safari e alguns recursos (convite automático,
atalhos) não existem; notificações push ainda não fazem parte.

## ⚠️ Hospedar online (leia antes)

Com Ollama, **o servidor precisa alcançar uma máquina com Ollama rodando**.
O `localhost` de quem visita o site é o computador do visitante — não
funciona. Opções reais:

1. **Uso pessoal/local** (recomendado para começar): rode na sua máquina e
   acesse de outros aparelhos da sua rede/Tailscale.
2. **Servidor próprio/VPS com GPU ou CPU forte**: Ollama + Orient AI na mesma
   máquina. **Não exponha a porta 11434 publicamente sem autenticação** — o
   Ollama não tem senha por padrão; quem alcançar a porta usa seus modelos.
   Deixe o Ollama só em `localhost` e exponha apenas o Orient AI (atrás de
   HTTPS e, idealmente, login).
3. **Provedor hospedado gratuito**: troque o provedor por variáveis de
   ambiente (abaixo) e hospede só o Orient AI em qualquer lugar que rode Node.

### Alternativa: OpenRouter (modelos gratuitos hospedados)

1. Crie uma conta e uma chave em https://openrouter.ai/settings/keys
2. Copie `.env.example` para `.env` e defina:

```ini
AI_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_API_KEY=sua-chave
AI_MODEL=openrouter/free
```

`openrouter/free` é o router gratuito oficial: escolhe automaticamente um
modelo `:free` disponível (inclusive com visão quando há imagem). A lista de
modelos gratuitos gira com o tempo — por isso o padrão é o router, não um
modelo fixo. Limites atuais sem créditos comprados: cerca de **20
requisições/minuto e 50/dia** — gratuito, mas não ilimitado.
A chave vive **só no servidor** (`.env`, que está no `.gitignore`): nunca vai
para o repositório nem para o navegador.

### Deploy na Vercel

O projeto já vem pronto: `api/index.js` expõe o servidor como função
serverless e `vercel.json` roteia tudo para ela (interface, `/api/chat`,
`/api/agent/*` e a logo embutida). Importe o repositório na Vercel e
configure as variáveis do provedor em nuvem (ex.: `AI_BASE_URL`,
`AI_API_KEY`, `AI_MODEL`) em Settings → Environment Variables — o Ollama
local não é alcançável de lá. Limites honestos do serverless: os dados do
agente ficam em `/tmp` (efêmeros entre instâncias, sem persistência
garantida) e agendamentos/proatividade não rodam em segundo plano; para
memória durável e scheduler, rode local ou numa VPS.

## O que já funciona (v1)

- **Tela inicial** minimalista, fundo limpo sem logo, saudação "Bom ter você
  por aqui." (personalizada com seu nome, se salvo) + "Em que posso ajudar
  hoje?", composer centralizado e cartões de sugestão que preenchem o campo.
- **Conversação com streaming** (SSE), Markdown seguro (código com botão de
  copiar, tabelas, listas, citações, links), mensagens do usuário à direita e
  da IA à esquerda, editar e reenviar, regenerar, parar geração, copiar,
  feedback 👍/👎 e leitura em voz alta.
- **Sidebar** recolhível (drawer no mobile): logo, nova conversa, busca no
  histórico, navegação completa, recentes agrupadas (Hoje/Anteriores),
  arquivadas e menu de opções por conversa (renomear, arquivar, mover para
  projeto, excluir).
- **Meus projetos**: criar, renomear e excluir projetos locais, adicionar a
  conversa atual a um projeto, filtrar a lista por projeto (conversas novas
  com filtro ativo já nascem no projeto). Tudo persistido no navegador.
- **Biblioteca**: imagens e arquivos anexados nas conversas salvas e as
  memórias, clicáveis para abrir a conversa de origem.
- **Explorar modelos**: os 5 modos com o modelo real de cada um (vindo de
  `/api/health`, incluindo o modelo de visão), selecionáveis na hora.
- **Ferramentas do composer**: menu com modos, anexo e entrada de voz.
- **Modos**: Rápido, Inteligente, Raciocínio avançado, Pesquisa e
  Programador — cada um pode apontar para um modelo diferente via env, com
  fallback para o modelo padrão. O modelo em uso aparece na tela.
- **Anexos**: texto, código, CSV e JSON entram no contexto (até 200 KB cada);
  imagens têm preview e são enviadas ao modelo de visão (`AI_MODEL_VISION`,
  padrão `qwen3-vl:8b` no Ollama). Colar imagem no campo também funciona.
- **Voz**: entrada por microfone e leitura das respostas via Web Speech API
  do navegador (quando o navegador suporta; Chrome é o mais completo).
- **Memória persistente local**: tela para ver, adicionar, editar e excluir;
  o que estiver lá vai como contexto em toda conversa.
- **Configurações**: tema claro/escuro/automático, nome, personalidade da IA,
  voz automática, exportar conversas (JSON) e conversa atual (Markdown),
  apagar todos os dados locais.
- **Persistência** de conversas/memória/preferências em `localStorage`.
- **Servidor**: Node puro, zero dependências; chave só no servidor, rate
  limit básico por IP, validação de entrada, limites de tamanho, headers de
  segurança. `GET /api/health` mostra provedor e capacidades do agente.
- **Responsivo** (celular, tablet, desktop), sem rolagem horizontal,
  animações leves e respeito a `prefers-reduced-motion`.

## Agente pessoal (v0.2)

Além de conversar, a ORIENT agora funciona como **agente pessoal**: lembra,
planeja, usa ferramentas, acompanha objetivos, delega subtarefas e entrega
arquivos — tudo local, com o modelo do Ollama (ou qualquer API compatível
com tool calling; sem suporte a ferramentas, ela cai para conversa simples
com aviso na tela).

### Como funciona

- **Loop de agente**: `/api/chat` roda um loop (limite de passos
  configurável) chamando o modelo com `tools`, executando as ferramentas
  pedidas e transmitindo eventos SSE para a interface: status, ferramentas
  usadas (com resumo expansível), plano/todo com checks, subagentes,
  botões de opção rápida e o texto em streaming.
- **Identidade e memória em arquivos** (`data/`, criado na primeira subida,
  fora do Git): `SOUL.md` (personalidade), `USER.md` (sobre você),
  `MEMORY.md` (memória de longo prazo) e `AGENTS.md` (instruções do
  workspace). Editáveis na interface (Memória do agente) ou em qualquer
  editor; entram no contexto de toda conversa, junto com data/hora, modo,
  habilidades ativas e objetivos/tarefas abertos.
- **Estado persistente** em `data/state.json` (escrita atômica): objetivos,
  tarefas, lembretes, agendamentos, caixa de entrada, atividade e
  configurações do agente. Conversas continuam no navegador.
- **Compactação de contexto**: conversas longas têm as mensagens antigas
  resumidas pelo modelo (com aviso), mantendo as recentes.

### Ferramentas reais do agente

| Área | Ferramentas |
|---|---|
| Memória | `remember`, `memory_search`, `memory_read`, `memory_update` |
| Arquivos (sandbox em `data/workspace` e `data/artifacts`) | `file_list/read/write/edit/search`, `artifact_create` (documentos com link para abrir/baixar) |
| Web | `web_search` (Tavily, com `SEARCH_API_KEY`), `web_fetch` (páginas públicas, com proteção SSRF) |
| Utilidades | `calculator` (parser seguro, sem `eval`), `date_time`, `todo_write` |
| Acompanhamento | `goal_create/list/update`, `task_create/list/update`, `reminder_create` |
| Agendamento | `schedule_create/list/delete` (intervalo ou horário diário) |
| Delegação | `delegate_task` (subagentes em paralelo, com atividade visível) |
| Habilidades | `skill_list`, `skill_read` |
| Conectores | `connectors_status`, `github_search_repositories` (só com `GITHUB_TOKEN` no servidor) |
| Interação | `ask_options` (botões de escolha rápida na conversa) |

**Sem shell**: o agente não executa comandos arbitrários, por segurança.
Arquivos só dentro da área do agente, com proteção contra path traversal.

### Habilidades

Pastas em `skills/` com `SKILL.md` (frontmatter `nome`/`descrição` +
instruções). Incluídas: **pesquisa-web, escrita, programacao, planejamento,
financas-pessoais, estudos**. Ative/desative no painel Habilidades; as
ativas entram no contexto e o agente carrega as instruções completas quando
relevantes. Crie as suas copiando uma pasta.

### Objetivos, agendamentos e proatividade

- **Objetivos/tarefas/lembretes**: CRUD completo nos painéis e pelas
  ferramentas; o agente acompanha até concluir.
- **Agendamentos**: recorrentes (a cada N minutos ou todo dia em um
  horário), executados pelo servidor enquanto ele estiver ligado; o
  resultado cai na **caixa de entrada** (painel Atividade).
- **Proatividade** (opcional, desligada por padrão): resumo diário com
  objetivos, tarefas e lembretes na caixa de entrada, no horário escolhido
  nas configurações.
- **Conectores**: painel com o estado honesto de cada integração (Ollama,
  pesquisa web, GitHub, e-mail, calendário) e como configurar. Credenciais
  só no `.env` do servidor — nunca no chat.

### Limites honestos do agente

- A **qualidade depende do modelo local**: modelos pequenos erram mais no
  uso de ferramentas. `qwen3:8b` é o mínimo recomendado; modelos maiores
  (ex.: `qwen3:14b/32b`, se a máquina aguentar) agem bem melhor.
- **Agendamentos, lembretes e proatividade só rodam com o servidor ligado.**
- E-mail e calendário **não estão conectados** (exigem credenciais próprias);
  o painel Conectores mostra isso sem fingir.
- Subagentes são chamadas de modelo separadas sem ferramentas próprias
  (evita recursão); eles pesquisam/escrevem a partir do contexto dado.


### Modo Pesquisa

A busca web é **separada e opcional**: com `SEARCH_API_KEY` (Tavily, tem plano
gratuito — https://tavily.com), o servidor pesquisa de verdade, injeta as
fontes no contexto e a IA cita com links. **Sem a chave, o modo avisa na tela
que falta configurar e responde sem fontes — nada é inventado.** Não usamos
sufixos pagos de provedor (ex.: `:online`) por padrão.

## Arquitetura

```
orient-ai/
├── server/
│   ├── index.js      # Node puro: estáticos + /api/health + /api/chat (SSE)
│   └── agent.js      # agente pessoal: loop, ferramentas, memória, estado,
│                     # habilidades, subagentes, agendamentos, API /api/agent/*
├── skills/           # habilidades (*/SKILL.md): pesquisa, escrita, código…
├── data/             # criado na 1ª subida, FORA do Git: SOUL/USER/MEMORY/
│                     # AGENTS.md, state.json, workspace/, artifacts/
├── public/
│   ├── index.html    # estrutura da interface
│   ├── styles.css    # identidade ORIENT (Obsidian Monochrome), temas, responsivo, temas, responsivo
│   ├── app.js        # conversas, projetos, painéis do agente, streaming, voz
│   └── assets/       # logo oficial (símbolo orbital, favicon e ícones do app)
├── .env.example      # configuração documentada (sem segredos)
└── package.json      # npm start / npm run dev (node --watch)
```

Fluxo: navegador → `POST /api/chat` → servidor monta o prompt do agente
(identidade, memória, objetivos, habilidades), roda o loop de ferramentas
contra `{AI_BASE_URL}/chat/completions` e transmite eventos SSE (status,
ferramentas, todo, subagentes, opções, texto). `GET /api/health` mostra
capacidades (ferramentas, habilidades, conectores, agendamentos);
`/api/agent/*` expõe estado, CRUD, memória, arquivos e configurações.
Erros do provedor (Ollama desligado, modelo não baixado, chave inválida)
voltam como mensagem clara com o comando para resolver.

## O que falta (próximos passos — e o que é necessário)

| Item | O que falta | Necessário de você |
|---|---|---|
| Repositório no GitHub + push | Código pronto localmente | Liberar o acesso do app do GitHub ao repositório (seleção/instalação pendente) |
| Login (Google OAuth), sincronização entre aparelhos, histórico na nuvem | Hoje o perfil é **local** (rotulado como tal) | Credenciais OAuth do Google + um banco de dados hospedado |
| PDF, DOCX e planilhas (.xlsx) | Hoje: texto/código/CSV/JSON/imagem | Nada além de desenvolvimento (parser no servidor) |
| Geração de imagens | Não incluída na v1 | Um modelo de imagem local (ex.: via ComfyUI) ou chave de provedor |
| Pesquisa web ativa | Código pronto, desligado sem chave | Chave gratuita da Tavily (`SEARCH_API_KEY`) |
| E-mail e calendário reais | Painel mostra "não configurado" | Credenciais próprias de um provedor no servidor |
| Agendamentos com o servidor desligado | Só rodam com o servidor ligado | Manter o servidor no ar (máquina/VPS sempre ligada) |
| Hospedagem pública | Roda em qualquer Node | Uma máquina com Ollama acessível ao servidor **ou** provedor hospedado (OpenRouter) + onde hospedar |
| Equações matemáticas renderizadas (LaTeX) | Markdown cobre o restante | Desenvolvimento (KaTeX/MathJax) |

## Segurança

- Chaves só em variáveis de ambiente do servidor; `.env` fora do Git.
- Rate limit de 30 mensagens/minuto por IP no `/api/chat`.
- Validação e limites de tamanho em mensagens e anexos.
- Markdown renderizado com escape de HTML (sem injeção de script).
- Ferramentas de arquivo presas a `data/workspace` e `data/artifacts`
  (sandbox contra path traversal); `web_fetch` bloqueia localhost e IPs
  privados (SSRF); calculadora sem `eval`; **sem shell/comandos**.
- `data/` (memória e estado pessoais) está no `.gitignore`.
- Não exponha a porta do Ollama (11434) sem autenticação.

## Licença

Uso pessoal do projeto ORIENT AI. Defina a licença ao publicar o repositório.
