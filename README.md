#Sobre mim

Meu nome é Felipe e sou Product Marketing Manager no Nubank e também embaixador da Product Marketing Alliance no Brasil na cidade de São Paulo.

Meu linkedin é https://www.linkedin.com/in/felipecardosobarbosa/ e você pode entrar em contato comigo por email felipe[at]felipebarbosa.me.

# Sobre esse site

Eu sempre gostei de ter blogs, desde 2003 eu escrevo em alguma plataforma. Já escrevi no Blogger, BlogSpot, Tumblr, Medium, Ghost e em 2017 resolvi que iria procurar uma outra plataforma para publicar meu blog.

Precisava de algo que fosse flexível, custo baixo (ou gratuito) e que desse para customizar com meu domínio próprio. Depois de fazer algumas pesquisas conheci o Github Pages.

Gostei bastante da ideia porque era uma opção de hospedagem que seria gratuita e flexível na customização. Resolvi usar também para aprender mais sobre a plataforma Github (e Git) e sites estáticos.

Em 2026 o blog foi migrado do Jekyll para o [Astro](https://astro.build), com visual novo, versão em inglês (`/en/`), tema claro/escuro e busca ([Pagefind](https://pagefind.app)). O histórico da migração está em [migration/README.md](migration/README.md).

# Como o site funciona

- **Conteúdo:** Markdown em `src/content/` (`posts/pt-br`, `posts/en`, `pages/pt-br`, `pages/en`, `medium`). A URL de cada post ou página vem do campo `permalink`.
- **Textos editáveis:** `src/data/site.yml` (home, descrição, bio) e `src/data/links.yml` / `links.en.yml` (página /links).
- **CMS:** DecapCMS em `/admin/` (Netlify Identity + git-gateway, com fluxo editorial). A configuração é gerada em `src/pages/admin/config.yml.ts`.
- **Imagens de compartilhamento e arte do destaque:** geradas no build, sem serviço externo. Cada página ganha um PNG 1200×630 em `/og/<slug>.png` (`src/lib/og.ts`, `src/lib/og-render.ts`), com título, categoria, descrição e idioma. O post em destaque na home recebe uma arte geométrica que varia com o post e a categoria (`src/lib/art.ts`). Uma "Imagem de capa" preenchida no CMS tem prioridade sobre as duas.
- **Tradução automática:** posts publicados em PT ganham a versão EN sozinhos. O GitHub Action `.github/workflows/translate-posts.yml` roda `scripts/translate-post.mjs`, que traduz pela OpenRouter (secret `OPENROUTER_API_KEY`, variável `OPENROUTER_MODEL`) e faz commit em `src/content/posts/en/`. Detalhes em [CONTENT_ENGINE.md](CONTENT_ENGINE.md#tradução-automática-para-en).
- **Redirects:** os `redirect_from` do front matter viram `dist/_redirects` (301) no build.
- **Deploy:** Netlify, com `npm run build` e publicação de `dist/`. Headers de segurança e CSP ficam no `netlify.toml`.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

# Fluxo editorial

O fluxo de conteúdo assistido por IA agora usa um gate externo antes de qualquer branch `cms/posts/{slug}`. O playbook operacional está em [CONTENT_ENGINE.md](CONTENT_ENGINE.md).

# License
The MIT License (MIT)
