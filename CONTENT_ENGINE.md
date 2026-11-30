# Content Engine Workflow

Este repositório continua sendo a última milha editorial do blog. A geração e a reescrita acontecem antes, no Marketing Brain e no `revisor-anti-ia`.

## Regra de entrada

Um draft só pode virar branch `cms/posts/{slug}` quando cumprir todos os pontos abaixo:

1. Brief preenchido no Marketing Brain.
2. Comparação com o corpus de estilo do Felipe.
3. `anti-ai-lint --profile felipe_barbosa --report --gate blog-publish` com gate aprovado.
4. Front matter pronto com `title`, `author`, `permalink` e `categories` (o campo `layout` deixou de existir na versão em Astro).

## Fluxo recomendado

1. Idear e priorizar no backlog editorial.
2. Montar o brief/evidence pack.
3. Gerar o draft em `temp/` no Marketing Brain.
4. Rodar o scorecard e o gate no `revisor-anti-ia`.
5. Criar a branch `cms/posts/{slug}`.
6. Salvar o post em `src/content/posts/pt-br/AAAA-MM-DD-{slug}.md`. Não é preciso escrever a versão em inglês: ela é gerada automaticamente (ver abaixo).
7. Abrir e revisar no DecapCMS.

## Tradução automática para EN

Quando um post PT chega ao `main` (publicar no Decap = merge no `main`), o workflow `.github/workflows/translate-posts.yml` roda `scripts/translate-post.mjs`:

1. Traduz pela OpenRouter (modelo na variável `OPENROUTER_MODEL`; padrão `anthropic/claude-sonnet-5.5`), usando um post já traduzido como referência de estilo e trocando os links internos pelas versões EN.
2. Valida a tradução (títulos, imagens, HTML, URLs e tamanho iguais ao original) e confere o build.
3. Faz commit de `src/content/posts/en/<mesmo-nome>.md` com permalink `/en/<slug-em-ingles>/`. O Netlify publica a versão EN uns minutos depois da PT.

Regras:

- Só traduz posts sem versão EN (arquivo inexistente ou o stub vazio que o Decap grava). Uma versão EN existente nunca é sobrescrita automaticamente, então editar o PT depois não muda o EN.
- Rascunhos (`draft: true`) são ignorados; o post é traduzido quando deixar de ser rascunho.
- Para corrigir uma tradução, edite a aba EN no Decap normalmente.
- Para refazer uma tradução ou traduzir posts antigos: GitHub → Actions → "Traduz posts para EN" → Run workflow, informando os arquivos PT em `files` e marcando `force` (refazer) ou `all_missing` (todos os pendentes). Refazer mantém o permalink EN.
- Depois de traduzir, o workflow também atualiza as versões EN existentes (posts e páginas) que linkavam para a versão PT de algo que acabou de ganhar tradução: o link passa a apontar para o EN e o " (in Portuguese)" logo depois dele sai. Avisos escritos de outro jeito (ex.: "(both in Portuguese)") ficam no texto e aparecem no resumo do job para revisão manual. Rodar o workflow sem nenhuma opção faz só essa atualização de links.
- Se a tradução falhar na validação, nada é publicado e o GitHub avisa por e-mail; o resumo do job mostra o motivo.
- Localmente: `node scripts/translate-post.mjs src/content/posts/pt-br/<arquivo>.md --dry-run` (precisa de `OPENROUTER_API_KEY` no ambiente).

## Revisão humana de 10-20 minutos

Use o tempo manual para:

- cortar gordura
- trocar abstração por caso real
- revisar a tese dos primeiros parágrafos
- revisar o fechamento
- decidir se publica ou se volta para reescrita

## O que não fazer aqui

- Não usar o Decap para "dar cara humana" a texto que ainda está genérico.
- Não criar branch de publicação antes do gate.
- Não tratar o `anti-ai-lint` como árbitro final; ele é um controle de qualidade, não um substituto da edição.
