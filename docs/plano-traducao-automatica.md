# Plano: tradução automática PT-BR → EN dos posts (OpenRouter + GitHub Actions)

## Contexto

O blog (Astro 7, deploy no Netlify a cada push no `main`, DecapCMS com editorial workflow) já é bilíngue:
- PT-BR em `src/content/posts/pt-br/AAAA-MM-DD-slug.md`, EN em `src/content/posts/en/` **com o mesmo nome de arquivo** (é o que liga as duas versões; `translationKey()` em `src/lib/content.ts`).
- Um arquivo EN sem `title`/`permalink` é tratado como "não traduzido" e fica fora do site (`isPublishable()` em `src/lib/content.ts`). O Decap grava esse stub vazio sempre que salva um post.
- Hoje as traduções são feitas à mão (PRs #47–#49). 55 posts têm EN; **14 ainda não**.

Objetivo: o Felipe escreve só em PT; quando o post chega ao `main` (publicar no Decap = merge no `main`), um GitHub Action chama a OpenRouter, gera a versão EN, faz commit no `main` e o Netlify publica sozinho. Decisões tomadas: **publicação direta** (sem PR de revisão) e **usar o fluxo para traduzir os 14 posts pendentes** como teste final.

Por que GitHub Actions (e não Netlify Function/build plugin): a tradução precisa virar arquivo no repositório (fica editável no Decap, versionada e é traduzida uma vez só). Tradução no build do Netlify seria refeita/perdida a cada deploy.

## Fluxo final

```
Escreve em PT (Decap ou branch cms/posts/*) → Publish/merge no main
  → Netlify publica o PT (~2 min)
  → Action "translate-posts" (push no main em src/content/posts/pt-br/**)
      detecta posts PT novos/alterados sem EN válido
      → scripts/translate-post.mjs → OpenRouter → valida → grava src/content/posts/en/<mesmo-nome>.md
      → npm run build (garante que não quebra o site)
      → commit "Traduz para EN: <título>" no main
  → Netlify publica o EN (~2–3 min depois do PT)
```

Sem loop: o commit do bot só mexe em `posts/en/`, que não está no filtro `paths` do trigger.

## Pré-requisitos (feitos pelo Felipe, ~10 min)

1. OpenRouter: criar uma API key dedicada (ex.: "blog-translation") com **limite de crédito** (ex.: US$ 5).
2. GitHub → repo `felipe-c-barbosa/blog-to-netlify` → Settings → Secrets and variables → Actions:
   - Secret `OPENROUTER_API_KEY`.
   - Variable (opcional) `OPENROUTER_MODEL` — padrão no script: `anthropic/claude-sonnet-5.5`. Alternativa mais barata: `google/gemini-3.8-flash`.
3. Settings → Actions → General → Workflow permissions: **Read and write**.
4. Conferir se o `main` tem branch protection exigindo PR. Se tiver, o push do bot falha: liberar o `github-actions[bot]` no bypass da regra (ou trocar para modo PR depois).

## Implementação

### 1. `scripts/translate-post.mjs` (novo, Node 22, sem dependências novas)

Usa `fetch` nativo e `js-yaml` (já está em devDependencies; `npm ci` instala no CI).

CLI:
```
node scripts/translate-post.mjs <arquivo-pt.md>... [--force] [--dry-run]
node scripts/translate-post.mjs --all-missing [--dry-run]
```

Passos por arquivo:
1. **Elegibilidade**: pula se `draft: true` no PT (quando virar `false`, o push seguinte traduz). Pula se o EN já existe com `title` e `permalink` (protege traduções manuais) — a menos que `--force`. EN inexistente ou stub do Decap = traduzir.
2. **Mapa de links internos**: lê todos os posts/páginas PT e EN e monta `permalink PT → permalink EN` pela chave do nome do arquivo (normalizar com/sem `/` final e `.html`, como `normalizePermalink`/`routeSlug` em `src/lib/content.ts`). Esse mapa vai no prompt.
3. **Exemplo de estilo**: inclui 1 par PT/EN já existente da mesma categoria (o mais curto, < ~800 palavras) para o modelo copiar a voz e as convenções do blog.
4. **Chamada à OpenRouter**: `POST https://openrouter.ai/api/v1/chat/completions`, headers `Authorization: Bearer $OPENROUTER_API_KEY`, `HTTP-Referer: https://felipebarbosa.me`, `X-Title: felipebarbosa.me translation`; `model` = `$OPENROUTER_MODEL`, `temperature: 0.3`, `max_tokens: 16000`, `usage: { include: true }` (devolve o custo). Timeout de 3 min, 3 tentativas com backoff em 429/5xx.
5. **Prompt (system)** — regras principais:
   - Inglês americano natural, primeira pessoa, tom conversacional do autor; jargão de PMM/produto que já é em inglês fica como está.
   - Não acrescentar, resumir ou omitir conteúdo; sem comentário antes/depois.
   - Preservar Markdown exatamente: títulos, listas, ênfase, tabelas, citações, `---`, imagens, blocos de código, HTML embutido (`<iframe>`, `<script>`, etc.) e atributos intactos.
   - Não alterar URLs. Links internos: trocar pelo permalink EN do mapa; se não houver EN, manter o link PT e acrescentar " (in Portuguese)" — convenção já usada em 16 posts EN. Links externos para conteúdo em português também ganham " (in Portuguese)".
   - Saída em blocos com tags: `<title>`, `<description>` (≤ 160 caracteres), `<slug>` (kebab-case ASCII em inglês, curto) e `<body>`. Tags são mais robustas que JSON para Markdown longo.
6. **Validação** (se falhar, não grava nada e o job falha → GitHub manda e-mail):
   - os 4 blocos presentes e não vazios; tamanho do corpo EN entre 0,6× e 1,6× o PT;
   - mesma quantidade de títulos (`#`), imagens, blocos de código e tags HTML; toda URL externa do PT aparece no EN;
   - slug válido; permalink `/en/<slug>/` não pode colidir com nenhum permalink existente (sufixo `-2` se colidir).
7. **Gravação** de `src/content/posts/en/<mesmo-nome>.md` (`js-yaml` `dump` com `lineWidth: -1`). Front matter:
   - traduzidos: `title`, `description`; gerado: `permalink: /en/<slug>/`;
   - copiados do PT (são os campos `i18n: 'duplicate'` do Decap em `src/pages/admin/config.yml.ts`): `categories`, `author`, `date` (se houver), `last_modified_at`, `featured`, `image`;
   - não copiados: `redirect_from` (URLs PT), `canonical`, `draft`.
8. `--dry-run` imprime o resultado e o custo sem gravar. Ao final, escreve um resumo (post, permalink, modelo, tokens, custo) em `$GITHUB_STEP_SUMMARY` quando existir.

### 2. `.github/workflows/translate-posts.yml` (novo)

- **Triggers**:
  - `push` em `main` com `paths: ['src/content/posts/pt-br/**']`;
  - `workflow_dispatch` com inputs `files` (caminhos PT separados por espaço, opcional), `force` (bool) e `all_missing` (bool).
- `permissions: contents: write`; `concurrency: { group: translate-posts, cancel-in-progress: false }`.
- Passos:
  1. `actions/checkout@v4` com `fetch-depth: 0`.
  2. `actions/setup-node@v4` (node 22, `cache: npm`) + `npm ci`.
  3. Lista de arquivos: no push, `git diff --name-only --diff-filter=AM <before> <sha> -- src/content/posts/pt-br/` (se `before` for só zeros, usar `HEAD~1`); no dispatch, os inputs.
  4. `node scripts/translate-post.mjs <arquivos> [--force] [--all-missing]` com `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` no `env`.
  5. Se não houver mudanças em `src/content/posts/en/`, encerra.
  6. `npm run build` (falhou → sem commit, o site continua como estava).
  7. Commit como `github-actions[bot]` com mensagem `Traduz para EN: <título>` (ou `Traduz para EN N posts`) e `git push`, com `git pull --rebase` + nova tentativa se o `main` andou.

O push feito com `GITHUB_TOKEN` não dispara outros workflows, mas o Netlify (webhook do GitHub App) faz o deploy normalmente.

### 3. Documentação

- `CONTENT_ENGINE.md`: passo 6 passa a dizer que a versão EN é gerada automaticamente depois do merge no `main`; explicar como retraduzir (Actions → translate-posts → Run workflow → `files` + `force`) e que editar o EN pelo Decap é seguro (ele recarrega o arquivo traduzido).
- `README.md`: um item "Tradução automática" na seção "Como o site funciona", apontando para o workflow e o script.

## Fora do escopo da v1 (próximos passos possíveis)

- **Retradução automática quando o PT muda**: hoje um EN existente nunca é sobrescrito sem `force`. Uma v2 pode gravar um hash do PT no EN (campo novo no schema em `src/content.config.ts` + campo `hidden` no Decap) e retraduzir só quando o hash mudar.
- Opt-out por post (ex.: `translate: false` para posts que só fazem sentido no Brasil, como `pm3-curso`).
- Páginas (`src/content/pages`) — raramente mudam, continuam manuais.

## Verificação

1. **Local / sessão do Claude Code** (a OpenRouter está conectada nesta sessão via proxy, então dá para testar sem colar a key): `node scripts/translate-post.mjs src/content/posts/pt-br/2019-08-26-metricas-piratas.md --dry-run` → conferir texto, links internos trocados, " (in Portuguese)" e custo.
2. Sem `--dry-run`, gravar o arquivo, rodar `npm run build` e `npm run dev` e abrir o permalink EN; conferir que o seletor PT/EN do post aparece (hreflang via `getAlternates`).
3. **CI, um post**: commitar script + workflow, rodar `workflow_dispatch` com `files` = 1 dos 14 pendentes. Conferir: job verde, commit do bot no `main`, deploy do Netlify, página em `https://felipebarbosa.me/en/<slug>/` e na listagem `/en/`.
4. **Fluxo real**: publicar um post PT de teste (ou um post de verdade) pelo Decap; confirmar que o EN aparece sozinho ~3 min depois.
5. **Backfill**: `workflow_dispatch` com `all_missing: true` para os 13 restantes → revisar o diff do commit no GitHub e uma amostra no site; rodar `npm run check:links` localmente depois do build.
6. **Falhas**: rodar uma vez com a secret errada (ou modelo inválido) e confirmar que o job falha sem commitar nada.

## Custo estimado

Post médio ~1.900 palavras (~10 mil tokens de entrada com prompt e exemplo, ~3,5 mil de saída). Com `anthropic/claude-sonnet-5.5` (US$ 2/M entrada, US$ 10/M saída): **~US$ 0,06 por post**; o maior post (~4.300 palavras) fica em ~US$ 0,15. Backfill dos 14: **~US$ 1**. Com `google/gemini-3.8-flash`, cerca de 1/3 disso.
