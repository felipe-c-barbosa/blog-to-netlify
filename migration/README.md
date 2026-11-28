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
- O processador de Markdown padrão (Sätteri) foi testado com trechos reais dos posts. Ele preserva HTML bruto (iframes, scripts de tweet, `onclick` do Segment), tabelas GFM, âncoras nos títulos, destaque de código e aspas/travessões tipográficos.
- **URLs:** cada conteúdo é publicado no `permalink` do front matter (`src/pages/[...slug].astro`). Permalinks sem barra final viram arquivo `.html`, como no Jekyll (`integrations/html-permalinks.mjs`).
- **SEO:** `src/components/SEO.astro` reproduz o `head.html`. Na amostra, title, description, canonical, og:type, og:image, H1 e os tipos de JSON-LD ficaram idênticos ao baseline. Entraram também hreflang e og:locale:alternate.
- **Tracking:** `src/components/Tracking.astro`, com GA4, HubSpot e Segment copiados literalmente.
- **Footer:** `src/components/SharedFooter.astro`, com o mesmo HTML, classes e CSS do `_includes/shared-footer.html`. Só os textos mudam em EN.
- **Indexação:** em deploy preview e branch deploy (`CONTEXT` do Netlify) toda página recebe `noindex`. Produção é indexada normalmente.
- **CSP:** `gist.github.com` foi adicionado ao `script-src`.
- **Conteúdo de amostra:** 4 posts, as 4 páginas do menu e `/en/contact/`. São substituídos pela importação completa na Fase 3.

### Pendências mapeadas para a Fase 3

- Script de importação com parser YAML de verdade (há títulos e descrições em várias linhas), removendo `layout:` e os `{:target=...}`.
- Abrir links externos em nova aba no lugar dos `{:target="_blank"}`.
- Paginação `/pageN/`, páginas de categoria (`/marketing/`, `/produto/`, `/business/`, e as versões EN), Medium, Links, Livros, Vagas, feed, sitemap, robots, llms.txt, `_redirects`.
- Copiar `images/` e `files/` para `public/`.
- IDs dos títulos: o kramdown remove acentos (ex.: `#ttulo`), e o Sätteri os mantém. É preciso conferir as âncoras usadas em links internos (ex.: `#desconto` na página da PM3).
- Gists: o embed carrega CSS de `github.githubassets.com`, que hoje é bloqueado pelo `style-src`.

### Redirects atuais (devem virar 301 no `_redirects`)

| De | Para |
|---|---|
| `/startups/`, `/b2b/`, `/data/` | `/business/` |
| `/leituras-recomendadas/` | `/leituras-recentes/` |
| `/linktree/`, `/social/` | `/links/` |
| `/ferramentas/`, `/portfolio/`, `/product-stars-materiais/` | `/sobre/` |
| ~~`/desconto-curso-pm3/`~~ | ~~`/curso-pm3-review/`~~ (removido: página reativada) |
| `/product-marketing/vagas-html.html` | `/product-marketing/vagas.html` |
