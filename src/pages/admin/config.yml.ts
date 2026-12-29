// Configuração do Decap CMS (/admin/config.yml), gerada no build.
//
// O branch vem do Netlify: em produção é o `main`; num Deploy Preview é o branch do PR. Assim, testar
// o CMS num preview nunca grava conteúdo no site no ar.
import yaml from 'js-yaml';
import { site } from '../../site.config';

const branch = process.env.HEAD || process.env.BRANCH || 'main';
const categoryOptions = [
  { label: 'Marketing', value: 'marketing' },
  { label: 'Produto', value: 'produto' },
  { label: 'Business', value: 'business' },
];
const optionalDate = { widget: 'datetime', required: false, date_format: 'YYYY-MM-DD', time_format: false, format: 'YYYY-MM-DD' };

const linkFields = [
  { label: 'Perfil', name: 'profile', widget: 'object', fields: [{ label: 'Intro', name: 'intro', widget: 'text', required: false, hint: 'Frase curta exibida abaixo do título da página.' }] },
  {
    label: 'Grupos de links', name: 'groups', widget: 'list', label_singular: 'Grupo', summary: '{{fields.title}}',
    fields: [
      { label: 'Título do grupo', name: 'title', widget: 'string' },
      {
        label: 'Links', name: 'items', widget: 'list', label_singular: 'Link', summary: '{{fields.label}}',
        fields: [
          { label: 'Texto', name: 'label', widget: 'string' },
          { label: 'URL', name: 'url', widget: 'string', hint: 'Interna começa com / (ex: /sobre/). Externa começa com https:// e abre em nova aba.' },
          { label: 'Descrição', name: 'description', widget: 'string', required: false },
          { label: 'Ícone', name: 'icon', widget: 'select', required: false, options: ['linkedin', 'twitter', 'github', 'mail', 'rss', 'briefcase', 'user', 'folder', 'pencil', 'book', 'mic', 'substack', 'bot', 'chart'] },
          { label: 'Destaque', name: 'featured', widget: 'boolean', required: false, default: false, hint: 'Card com fundo roxo, para o link mais importante do grupo.' },
          { label: 'Incluir no schema.org (sameAs)', name: 'sameas', widget: 'boolean', required: false, default: false, hint: 'Marque só para perfis seus em outras redes (LinkedIn, X, GitHub).' },
        ],
      },
    ],
  },
];

const siteTextFields = (lang: string) => ({
  label: lang === 'en' ? 'English' : 'Português',
  name: lang,
  widget: 'object',
  collapsed: lang === 'en',
  fields: [
    { label: 'Título da home', name: 'hero_title', widget: 'string', hint: 'Use *asteriscos* para destacar uma palavra na cor da marca.' },
    { label: 'Subtítulo da home', name: 'hero_subtitle', widget: 'text' },
    { label: 'Descrição do site (SEO)', name: 'description', widget: 'text', hint: 'Usada nas páginas sem description própria e no feed RSS.' },
    { label: 'Bio do autor (fim dos posts)', name: 'author_bio', widget: 'text' },
  ],
});

const config = {
  backend: { name: 'git-gateway', branch },
  publish_mode: 'editorial_workflow',
  local_backend: true,
  site_url: site.url,
  display_url: site.url,
  locale: 'pt',
  media_folder: 'public/images/uploads',
  public_folder: '/images/uploads',
  slug: { encoding: 'ascii', clean_accents: true, sanitize_replacement: '-' },
  i18n: { structure: 'multiple_folders', locales: ['pt-br', 'en'], default_locale: 'pt-br' },
  collections: [
    {
      name: 'posts',
      label: 'Posts',
      label_singular: 'Post',
      description: 'Cada post tem uma aba PT e uma EN. Deixe a aba EN vazia (título e permalink) enquanto não houver tradução: o post só aparece em /en/ quando estiver traduzido.',
      folder: 'src/content/posts',
      create: true,
      i18n: true,
      slug: '{{year}}-{{month}}-{{day}}-{{slug}}',
      summary: '{{title}}',
      view_filters: [
        ...categoryOptions.map((c) => ({ label: c.label, field: 'categories', pattern: c.value })),
        { label: 'Rascunhos', field: 'draft', pattern: true },
        { label: 'Em destaque', field: 'featured', pattern: true },
      ],
      fields: [
        { label: 'Título', name: 'title', widget: 'string', i18n: true },
        { label: 'Permalink', name: 'permalink', widget: 'string', i18n: true, pattern: ['^/', 'Comece com /'], hint: 'URL do post. PT: /meu-artigo/ · EN: /en/my-article/. Depois de publicado, não mude (ou adicione o antigo em "Redirect From").' },
        { label: 'Categoria', name: 'categories', widget: 'select', options: categoryOptions, i18n: 'duplicate' },
        { label: 'Description (SEO)', name: 'description', widget: 'text', required: false, i18n: true, hint: 'Meta description ~150–160 caracteres. Se vazio, usa o primeiro parágrafo.' },
        { label: 'Autor', name: 'author', widget: 'hidden', default: site.author, i18n: 'duplicate' },
        { label: 'Destaque na home', name: 'featured', widget: 'boolean', required: false, default: false, i18n: 'duplicate', hint: 'O post marcado mais recente aparece em destaque no topo da home.' },
        { label: 'Imagem de capa', name: 'image', widget: 'image', required: false, i18n: 'duplicate', hint: 'Opcional. Se ficar vazia, a imagem de compartilhamento e a arte do destaque na home são geradas automaticamente.' },
        { label: 'Last modified at', name: 'last_modified_at', ...optionalDate, i18n: 'duplicate', hint: 'Preencher só quando o conteúdo for de fato atualizado.' },
        { label: 'Rascunho', name: 'draft', widget: 'boolean', required: false, default: false, i18n: 'duplicate', hint: 'Publicado no repositório, mas fora do site.' },
        { label: 'Canonical', name: 'canonical', widget: 'string', required: false, i18n: true, hint: 'Só se o texto foi publicado primeiro em outro site (URL completa).' },
        { label: 'Redirect From', name: 'redirect_from', widget: 'list', required: false, hint: 'URLs antigas que devem redirecionar (301) para este post.' },
        { label: 'Conteúdo', name: 'body', widget: 'markdown', i18n: true },
      ],
    },
    {
      name: 'pages',
      label: 'Páginas',
      label_singular: 'Página',
      description: 'Páginas fixas (Sobre, Contato, Links, categorias…). "Menu" coloca a página no header, na ordem de "Ordem no menu".',
      folder: 'src/content/pages',
      create: true,
      i18n: true,
      slug: '{{slug}}',
      summary: '{{title}} — {{permalink}}',
      fields: [
        { label: 'Título', name: 'title', widget: 'string', i18n: true },
        { label: 'Permalink', name: 'permalink', widget: 'string', i18n: true, pattern: ['^/', 'Comece com /'], hint: 'PT: /minha-pagina/ · EN: /en/my-page/' },
        { label: 'Description (SEO)', name: 'description', widget: 'text', required: false, i18n: true },
        { label: 'Menu', name: 'menu', widget: 'string', required: false, i18n: true, hint: 'Texto do link no header. Vazio = fora do menu.' },
        { label: 'Ordem no menu', name: 'menuOrder', widget: 'number', value_type: 'int', required: false, default: 99, i18n: 'duplicate' },
        {
          label: 'Modelo', name: 'template', widget: 'select', required: false, i18n: 'duplicate',
          options: [{ label: 'Lista de posts de uma categoria', value: 'category' }, { label: 'Cards de /links', value: 'links' }, { label: 'Formulário de contato', value: 'contact' }],
          hint: 'Vazio = página de texto. "Lista de posts" mostra, depois do texto, os posts da categoria escolhida abaixo.',
        },
        { label: 'Categoria (para "Lista de posts")', name: 'category', widget: 'select', required: false, options: categoryOptions, i18n: 'duplicate' },
        { label: 'Imagem de compartilhamento', name: 'image', widget: 'image', required: false, i18n: 'duplicate' },
        { label: 'Rascunho', name: 'draft', widget: 'boolean', required: false, default: false, i18n: 'duplicate' },
        { label: 'Redirect From', name: 'redirect_from', widget: 'list', required: false, hint: 'URLs antigas que devem redirecionar (301) para esta página.' },
        { label: 'Conteúdo', name: 'body', widget: 'markdown', required: false, i18n: true },
      ],
    },
    {
      name: 'medium',
      label: 'Medium (arquivo)',
      label_singular: 'Artigo do Medium',
      description: 'Artigos antigos trazidos do Medium. O canonical aponta para o original.',
      folder: 'src/content/medium',
      create: false,
      slug: '{{year}}-{{month}}-{{day}}-{{slug}}',
      fields: [
        { label: 'Título', name: 'title', widget: 'string' },
        { label: 'Permalink', name: 'permalink', widget: 'string' },
        { label: 'Autor', name: 'author', widget: 'hidden', default: site.author },
        { label: 'Canonical', name: 'canonical', widget: 'string', required: false },
        { label: 'Description (SEO)', name: 'description', widget: 'text', required: false },
        { label: 'Conteúdo', name: 'body', widget: 'markdown' },
      ],
    },
    {
      name: 'settings',
      label: 'Configurações',
      editor: { preview: false },
      files: [
        { name: 'site', label: 'Site (textos da home, descrição, bio)', file: 'src/data/site.yml', fields: [siteTextFields('pt-br'), siteTextFields('en')] },
        { name: 'links', label: 'Links (/links)', file: 'src/data/links.yml', description: 'Cards da página felipebarbosa.me/links', fields: linkFields },
        { name: 'links-en', label: 'Links (EN, /en/links)', file: 'src/data/links.en.yml', description: 'Versão em inglês dos cards de /links', fields: linkFields },
      ],
    },
  ],
};

export function GET() {
  const body = `# Gerado no build a partir de src/pages/admin/config.yml.ts. Não editar este arquivo.\n${yaml.dump(config, { lineWidth: -1, noRefs: true })}`;
  return new Response(body, { headers: { 'Content-Type': 'text/yaml; charset=utf-8' } });
}
