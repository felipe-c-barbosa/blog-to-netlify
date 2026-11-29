# Migração Jekyll → Astro

Pasta de trabalho da migração. Não é publicada pelo Jekyll (fica fora do build porque não tem front matter e está listada em `exclude`) e servirá de base para os testes de paridade.

## Fase 0: baseline

`baseline/jekyll-urls.json` é o inventário do build Jekyll de produção (`JEKYLL_ENV=production bundle exec jekyll build`), gerado por:

```bash
node migration/scripts/baseline.mjs <_site> migration/baseline/jekyll-urls.json
```

Para cada URL ele registra o tipo (`page`, `redirect`, `file`), title, description, canonical, robots, og:type, og:image, H1 e os tipos de JSON-LD. O mesmo script roda depois sobre o `dist/` do Astro, e os dois arquivos são comparados.

**Totais:** 123 URLs, sendo 108 páginas, 11 redirects e 4 arquivos (`/feed.xml`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`). A paginação da home vai até `/page14/`.

### Achados que o novo site precisa reproduzir (ou corrigir de propósito)

1. **Três páginas estão ocultas por redirects hoje.** O `jekyll-redirect-from` sobrescreve a página real:
   - `/portfolio/` → `/sobre/` (redirect em `sobre.md`), e `portfolio.md` não aparece
   - `/product-stars-materiais/` → `/sobre/` (redirect em `sobre.md`), e `product-stars.md` não aparece
   - `/desconto-curso-pm3/` → `/curso-pm3-review/` (redirect em `_posts/2020-08-18-pm3-curso.md`), e `desconto-curso-pm3.md` não aparece, incluindo os `analytics.track` dela

   **Decisão padrão:** manter o comportamento atual (301) e guardar as 3 páginas no CMS como rascunho, até o Felipe decidir se volta a publicá-las.
2. **URLs com `.html` / sem barra:** `/drops-reativando-substack.html`, `/livros-para-profissionais/livros-{marketing,produto,startups}.html` e `/product-marketing/vagas.html`. O canonical delas é a forma sem extensão (o Netlify serve `/x` a partir de `x.html`). O Astro vai gerar os mesmos arquivos `.html` para as duas formas continuarem funcionando.
3. **Medium:** 7 páginas em `/medium/...` e o post `/predictable-revenue-para-profissionais-de-marketing/` têm canonical apontando para o Medium, e isso deve ser preservado.
4. **Títulos duplicados:** a home e `/page2/`…`/page14/` têm o mesmo `<title>`. Melhoria planejada: sufixo "— Página N".
5. **Não há página sem meta description** no build atual (o fallback para o excerpt funciona). O Astro precisa manter o mesmo fallback.
6. O Jekyll publica `netlify.toml` e `redirects.json` dentro do `_site`, o que é inofensivo e não precisa ser reproduzido.

## Decisões tomadas

- **`/desconto-curso-pm3/` será reativada** (decisão do Felipe). No Astro, o `redirect_from: /desconto-curso-pm3/` sai do post `2020-08-18-pm3-curso.md` e a página `desconto-curso-pm3.md` volta a ser publicada, com os `analytics.track` funcionando.
- `/portfolio/` e `/product-stars-materiais/` continuam como 301 para `/sobre/`. As páginas ficam no CMS como rascunho (`draft: true`).
- **Escopo EN no lançamento**, escolhido por tema por falta de dados de tráfego. Os critérios: temas atemporais de PMM/posicionamento/GTM/PLG com público global, posts de referência e exclusão de conteúdo muito ligado ao contexto brasileiro ou datado.

  **Páginas:** `/sobre/`, `/links/`, `/contato/`

  **Posts (14):**

  | # | URL PT | Tema |
  |---|---|---|
  | 1 | `/o-que-e-go-to-market/` | GTM: guia e frameworks |
  | 2 | `/positioning-statement-o-que-e-como-escrever/` | Positioning statement |
  | 3 | `/essencia-estrategica-posicionamento/` | Posicionamento estratégico |
  | 4 | `/ia-product-marketing-guia-pmm/` | IA para PMMs |
  | 5 | `/definicao-produto-marketing/` | O que é um produto (literatura de marketing) |
  | 6 | `/duvidas-comuns-product-marketing/` | Dúvidas comuns sobre PMM |
  | 7 | `/repensando-area-papel-pmm/` | O papel da pessoa PMM |
  | 8 | `/product-marketing-empresas-b2b-b2c/` | PMM em B2B vs B2C |
  | 9 | `/visao-marketing-desenvolvimento-produtos/` | Marketing no desenvolvimento de produtos |
  | 10 | `/jobs-to-be-done-product-marketing/` | JTBD em Product Marketing |
  | 11 | `/desmistificando-product-led-growth/` | Product-Led Growth |
  | 12 | `/lancamento-de-novidades-produto/` | Processo de lançamentos |
  | 13 | `/naming-marcas-produtos/` | Naming de marcas e produtos |
  | 14 | `/developer-marketing/` | Developer Marketing |

  As URLs EN terão slug próprio em inglês sob `/en/` (ex.: `/en/what-is-go-to-market/`), definido na tradução.

## Fase 1: visual aprovado

O protótipo está em `prototipo/prototipo-blog.html` e é a referência dos componentes da Fase 2.

- Aprovados a paleta (base neutra, roxo `#3F04BF` como marca, laranja só como acento), a tipografia e a lista de posts em linhas.
- **Corpo dos posts com serifa** (Source Serif 4). Títulos e interface em Plus Jakarta Sans.
- **A home mantém o post em destaque.**
- A home não tem eyebrow ("Blog · desde 2017" foi removido).
- **Header:** o menu fica direto no header em desktop. O hambúrguer só aparece abaixo de 920px de largura (celular e tablet em pé). Entre 920 e 1100px a busca vira só ícone para tudo caber em uma linha.

## Fase 2: fundação Astro

- **Astro 7.4.12** (o plano falava em Astro 5, mas o 7 é a versão estável atual). Ele exige Node ≥ 22.23.4, e o Netlify usa `NODE_VERSION = "22"`.
- O processador de Markdown padrão (Sätteri) foi testado com trechos reais dos posts. Ele preserva HTML bruto (iframes, scripts de tweet, `onclick` de eventos), tabelas GFM, âncoras nos títulos, destaque de código e aspas/travessões tipográficos.
- **URLs:** cada conteúdo é publicado no `permalink` do front matter (`src/pages/[...slug].astro`). Permalinks sem barra final viram arquivo `.html`, como no Jekyll (`integrations/html-permalinks.mjs`).
- **SEO:** `src/components/SEO.astro` reproduz o `head.html`. Na amostra, title, description, canonical, og:type, og:image, H1 e os tipos de JSON-LD ficaram idênticos ao baseline. Entraram também hreflang e og:locale:alternate.
- **Tracking:** `src/components/Tracking.astro`, com GA4 (ID igual ao do Jekyll). O Segment foi removido na Fase 8 e o HubSpot depois da virada (ver abaixo).
- **Footer:** `src/components/SharedFooter.astro`, com o mesmo HTML, classes e CSS do `_includes/shared-footer.html`. Só os textos mudam em EN.
- **Indexação:** em deploy preview e branch deploy (`CONTEXT` do Netlify) toda página recebe `noindex`. Produção é indexada normalmente.
- **CSP:** `gist.github.com` foi adicionado ao `script-src`.
- **Conteúdo de amostra:** 4 posts, as 4 páginas do menu e `/en/contact/`. São substituídos pela importação completa na Fase 3.

## Fase 3: conteúdo

Importação: `npm run migrate:content` (`migration/scripts/migrate-content.mjs`). Rodar de novo sempre que o `main` receber conteúdo novo pelo Decap atual, e uma última vez na virada. Ela recria `src/content/{posts,pages}/pt-br` e `src/content/medium`, sem tocar nas pastas `en/`.

- **Volume:** 69 posts, 10 artigos do Medium e 17 páginas, com front matter lido por parser YAML (títulos e descrições em várias linhas).
- **Kramdown:** 469 atributos `{:...}` foram removidos. Links externos passam a abrir em nova aba automaticamente (`src/lib/html.ts`). 9 títulos com `{#id}` viraram âncora explícita, e âncoras como `#vagas-product-marketing` e `#desconto` continuam funcionando.
- **Liquid:**
  - as categorias (`/marketing/`, `/produto/`, `/business/`) usam `template: category`;
  - `/links/` usa `template: links` e lê `src/data/links.yml`, com os mesmos cards, eventos de clique e JSON-LD;
  - a 404 é uma rota Astro;
  - as vagas foram congeladas em HTML a partir de `_data/job.json`.
- **EN:** existem `/en/` e as categorias `/en/marketing/`, `/en/product/` e `/en/business/`. Os feeds são `/feed.xml` e `/en/feed.xml`.
- **Paginação:** agora são 10 posts por página (antes 5). `/page2/`…`/page7/` existem, cada uma com título próprio, e `/page8/`…`/page14/` fazem 301 para a última página.
- **Sitemap:** continua em `/sitemap.xml`, agora com pares hreflang. As páginas com canonical externo (Medium) ficam fora.
- **Outros arquivos:** `robots.txt` idêntico, `llms.txt` copiado. `images/` e `files/` são copiados para `public/`.
- **`_redirects`:** é gerado no build (`integrations/netlify-redirects.mjs`) com 301 reais. O build falha se um redirect esconder uma página publicada ou apontar para uma URL inexistente.

### Verificações

- `npm run build && npm run parity`: das 123 URLs do baseline, **106 estão idênticas e 17 têm redirect correto, com 0 faltando**. As únicas diferenças previstas são a paginação e a página da PM3 reativada.
- `npm run check:links`: **0 links internos quebrados.** A migração não quebrou nenhum, e os 11 que já estão quebrados no site Jekyll foram corrigidos só na versão migrada (`LINK_FIXES` em `migrate-content.mjs`; o site atual fica como está):
  - `/chatgpt-gtm/`: `/produto.md` → `/produto/`
  - `/jobs-to-be-done-product-led-growth/`: `produto-led-growth` → `/product-led-growth-estrategia-operacoes-tatica/`
  - `/links/`: `/product-marketing/vagas/` → `/product-marketing/vagas.html`
  - "How will Marketing Automation Help Boost your ROI?" (na página `/medium/` e em `/automacao-de-marketing-101/`) e "Marketing e Posicionamento: o que a IA do ChatGPT tem a dizer?" passam a apontar para os originais, que ainda existem no Medium.
  - Cinco artigos que não existem mais nem no blog nem no Medium saíram da lista `/medium/`: Lead Nurturing, The hard things about hard things, 5 conteúdos sobre Google Analytics, Product Hunt e O mercado irracional das startups.
  - A página da PM3 reativada também conserta 3 âncoras que hoje estão quebradas.
- Nenhuma das 107 páginas tem rolagem horizontal em 390px.

### Pendências

- Gists: o embed carrega CSS de `github.githubassets.com`, que é bloqueado pelo `style-src` da CSP (Fase 7).

## Fase 4: paridade no ar (Deploy Preview)

Testes feitos contra produção e contra o Deploy Preview do PR #41. Para isso, `felipebarbosa.me`, o preview e os hosts de tracking foram liberados na rede da sessão.

- **URLs** (`migration/scripts/live-urls.mjs`):
  - produção responde 123/123 igual ao baseline local, o que confirma que o baseline reflete o site no ar;
  - o preview responde 123/123 como esperado (200, ou 301 para o destino certo);
  - os 17 redirects são 301 reais (em produção, 11 são meta refresh);
  - todas as 101 páginas HTML do preview têm `noindex`.
- **Headers:** os de segurança são idênticos aos de produção, e `www` → apex continua. Os assets `/_astro/*` têm cache imutável.
- **Tracking e CSP** (`migration/scripts/live-browser.cjs`): GA4, Segment (page + `links-page-click` + `clicked-desconto`) e HubSpot disparavam em todas as páginas testadas. Não há violação de CSP nos embeds (tweet, gist, YouTube, LinkedIn, Slideshare, Giphy).
- **Dois problemas que existem hoje em produção** foram corrigidos na CSP:
  - **GA4:** o gtag envia os hits para `https://www.google.com/g/collect`, e o `connect-src` bloqueava esse destino. No teste automatizado de produção nenhum hit de GA4 saiu. `https://www.google.com` foi adicionado ao `connect-src`.
  - **Gists:** o script (`gist.github.com`, `script-src`) e o CSS (`github.githubassets.com`, `style-src`) eram bloqueados.
- O aviso de CSP sobre `app.netlify.com` aparece só em Deploy Previews (é a barra do Netlify) e não existe em produção.

## Fase 5: DecapCMS

- O `/admin/` agora vem de `public/admin/index.html`, com o Decap **fixado em 3.17.3**. A configuração é gerada no build por `src/pages/admin/config.yml.ts`.
- **Branch do CMS:** vem do Netlify (`HEAD`/`BRANCH`). Em produção é o `main`; num Deploy Preview é o branch do PR. Testar o CMS num preview nunca grava no site no ar.
- Git Gateway, Netlify Identity e `editorial_workflow` continuam iguais (branches `cms/posts/{slug}`).
- **i18n `multiple_folders`:** cada post e página tem a aba PT à esquerda e a EN à direita. O Decap sempre grava o arquivo EN, mesmo sem tradução (com `title` vazio e campos `null`). O Astro trata isso: uma versão EN sem título/permalink é considerada "não traduzida" e fica fora do site, enquanto em PT os dois campos são obrigatórios (erro de build). Valores `null` viram "vazio" no schema.
- **Coleções:**
  - **Posts:** todos os campos atuais, mais Destaque na home, Imagem de capa, Rascunho, Canonical e Redirect From.
  - **Páginas:** agora numa pasta, então dá para **criar páginas novas**. Têm Menu, Ordem no menu, Modelo (texto, lista de categoria, cards de links), Categoria, Rascunho e Redirect From.
  - **Medium (arquivo).**
  - **Configurações:** textos da home, descrição do site e bio do autor em PT/EN (`src/data/site.yml`), Links PT (`src/data/links.yml`) e Links EN (`src/data/links.en.yml`).
- **Preview:** usa o CSS do site (`/admin/preview.css`), com título, linha fina e corpo do texto como na página publicada.
- **Testado com o Decap rodando de verdade** (decap-server local, numa cópia descartável do repositório):
  - as coleções listam 69 posts, 17 páginas e 10 artigos do Medium;
  - criar um post só em PT gravou `posts/pt-br/AAAA-MM-DD-slug.md` e um `posts/en/...` vazio, e o build passou com o post no ar e sem versão EN;
  - editar a Sobre manteve `menuOrder`, `redirect_from` e o texto;
  - salvar posts e páginas com tweet, iframes e `onclick` (PM3) manteve o texto idêntico.

## Fase 6: inglês

- **Traduzidos:** Sobre (`/en/about/`), Links (`/en/links/`, com os cards em `src/data/links.en.yml`), Contato (`/en/contact/`) e os 14 posts da lista acima, com slugs em inglês (ex.: `/en/what-is-go-to-market/`). O post em destaque na home EN é o de Go-to-Market.
- **Links internos:** nos textos em inglês, links para posts que também foram traduzidos apontam para a versão EN. Os demais seguem para o original em PT, com "(in Portuguese)" quando faz sentido.
- **Contexto brasileiro:** referências a PM3, cupons e cursos em português foram mantidas, com a observação de que o curso é em português.
- **Verificado:** 124 páginas no build, hreflang PT↔EN em cada par, sitemap com 84 alternates, `/en/feed.xml` com os 14 posts, 0 links internos quebrados, paridade do PT intacta.
- **Automação de tradução** (GitHub Action com a API do Claude): decidido não fazer agora. Fica para depois da virada.

## Fase 7: busca e polimento

- **Busca:** Pagefind 1.6.0. O índice é gerado no build (`astro build && pagefind --site dist`), um por idioma, com 94 páginas em PT e 17 em EN. Entram título, categoria, data e texto de posts, páginas e artigos do Medium; ficam fora listas, menus, rodapé, bloco do autor e índice lateral.
  - **Uso:** ⌘K / Ctrl+K ou `/` abre, as setas movem o foco entre os resultados, Enter abre o resultado e Esc fecha.
  - **Tracking:** eventos `search_open` e `search_result_click` (hoje via `track()` no GA4).
  - **Corrigido no caminho:** o Pagefind passou a ser carregado uma única vez. Em conexões lentas a busca final era anulada (visto no Deploy Preview).
- **Lighthouse (mobile, Deploy Preview):**
  - **Performance:** 92–94, com LCP de 1,6–1,8 s e CLS ≈ 0.
  - **Acessibilidade e SEO:** acessibilidade 98–100 antes das correções abaixo, e SEO 100 no build local (o preview tem `noindex` de propósito).
  - **Ponto de atenção:** o que segura a performance abaixo de 95 é o tempo de bloqueio (TBT 250–320 ms), sobretudo do gtag/GA4 (~370 ms de JS) e do Segment (~200 ms). Esses scripts foram mantidos intactos de propósito (o Segment saiu depois, na Fase 8).
- **Acessibilidade:** axe-core (WCAG 2 A/AA + boas práticas) sem violações nos temas claro e escuro, inclusive com a busca aberta. Nenhuma página tem salto de nível de título.
  - **Footer:** os `<h4>` têm `aria-level="2"`, com visual e classes iguais aos da Consultoria.
  - **Listagens e 404:** ganharam um `<h2>` só para leitores de tela.
  - **Post de GTM:** o texto pulava de `##` para `####` e foi corrigido em PT (pelo script de importação) e em EN.
- **Revisão visual:** tabelas (ex.: GTM Canvas) legíveis no celular, embeds e páginas com tema escuro conferidos, sem rolagem horizontal.

## Fase 8: virada

- **Segment removido** (não é mais usado). Saíram o snippet, o `analytics.page()`, os `analytics.track()` e os hosts da CSP.
  - **`window.track(nome, params)`** (em `Tracking.astro`) passa a ser o ponto único de eventos personalizados e envia para o GA4. Para incluir o PostHog no futuro, basta acrescentar a chamada ali.
  - **Eventos (nomes no padrão do GA4, com `_`):** `clicked_desconto*` e `clicked_job_*` (no conteúdo, via `onclick="track('...')"`), `links_page_click`, `theme_toggle`, `language_switch`, `search_open`, `search_result_click`.
  - **Carregamento:** GA4 continua no `<head>`, assíncrono, como o Google recomenda. Adiar para depois do load faria o GA4 perder visitas curtas.
- **HubSpot removido (depois da virada):** saíram o script (chat, forms e tracking), os hosts da CSP e a exceção das âncoras `#hs-` no `check:links`. Os 12 links "me chame no chat" do conteúdo (Contato, Sobre, Colaborações, desconto PM3, Product Stars e 3 posts, em PT e EN) passaram a apontar para o LinkedIn.
- **Conteúdo:** o `main` não tinha nada novo. O `src/content/` passou a ser a fonte, e o `migrate-content.mjs` virou histórico: ele se recusa a rodar sem `_posts/`.
- **Arquivos do Jekyll apagados:** `_posts`, `_layouts`, `_includes`, `_sass`, `_data`, `css`, o `admin/` antigo, `medium/`, `product-marketing/`, `images/`, `files/` (as duas pastas já estavam em `public/`), as páginas `.md` da raiz, `index.html`, `feed.xml`, `robots.txt`, `llms.txt`, `favicon.ico`, `_config.yml`, `Gemfile`, `_headers` e `.ruby-version`.
- **Verificado depois da limpeza:** paridade 123/123 (106 iguais + 17 redirects), 0 links internos quebrados, 111 páginas na busca e eventos do GA4 chegando (`page_view`, `clicked_desconto`, `theme_toggle`), sem nenhuma requisição ao Segment.
- **Depois do merge:**
  - testes ao vivo em produção (`live-urls.mjs`, `live-browser.cjs`, login no `/admin/`);
  - reenviar o sitemap no Search Console e no Bing;
  - acompanhar cobertura, 404 e tráfego orgânico;
  - avisar o fluxo do Marketing Brain / `revisor-anti-ia`: os posts passam a ir para `src/content/posts/pt-br/` (o `CONTENT_ENGINE.md` já está atualizado).
- **Rollback:** no painel do Netlify, "Publish deploy" no último deploy do Jekyll (instantâneo), ou revert do merge.

### Redirects atuais (devem virar 301 no `_redirects`)

| De | Para |
|---|---|
| `/startups/`, `/b2b/`, `/data/` | `/business/` |
| `/leituras-recomendadas/` | `/leituras-recentes/` |
| `/linktree/`, `/social/` | `/links/` |
| `/ferramentas/`, `/portfolio/`, `/product-stars-materiais/` | `/sobre/` |
| ~~`/desconto-curso-pm3/`~~ | ~~`/curso-pm3-review/`~~ (removido: página reativada) |
| `/product-marketing/vagas-html.html` | `/product-marketing/vagas.html` |
