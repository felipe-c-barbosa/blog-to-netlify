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

### Redirects atuais (devem virar 301 no `_redirects`)

| De | Para |
|---|---|
| `/startups/`, `/b2b/`, `/data/` | `/business/` |
| `/leituras-recomendadas/` | `/leituras-recentes/` |
| `/linktree/`, `/social/` | `/links/` |
| `/ferramentas/`, `/portfolio/`, `/product-stars-materiais/` | `/sobre/` |
| `/desconto-curso-pm3/` | `/curso-pm3-review/` |
| `/product-marketing/vagas-html.html` | `/product-marketing/vagas.html` |
