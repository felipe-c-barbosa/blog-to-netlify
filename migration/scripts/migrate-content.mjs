#!/usr/bin/env node
// Importa o conteúdo do Jekyll (fonte de verdade até a virada) para as coleções do Astro.
//
// Uso: npm run migrate:content
//
// É idempotente: apaga e recria src/content/{posts,pages}/pt-br e src/content/medium.
// Nunca mexe nas pastas en/ (traduções são escritas direto no Astro).
// Rodar sempre que o main receber conteúdo novo pelo Decap atual, e uma última vez na virada.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync, cpSync } from 'node:fs';
import { join, basename } from 'node:path';
import yaml from 'js-yaml';

const ROOT = new URL('../../', import.meta.url).pathname;
const r = (...p) => join(ROOT, ...p);

// Histórico: este script importou o conteúdo do Jekyll até a virada (Fase 8). Os arquivos do Jekyll foram
// apagados e src/content/ passou a ser a fonte. Rodar agora apagaria o conteúdo, então ele para aqui.
if (!existsSync(r('_posts'))) {
  console.error('Os arquivos do Jekyll (_posts/) não existem mais: src/content/ é a fonte do conteúdo. Nada foi alterado.');
  process.exit(1);
}

// ---------- Decisões registradas em migration/README.md ----------
const FEATURED_POST = '2026-04-12-o-que-e-go-to-market.md';
// Página do desconto PM3 reativada: o post deixa de redirecionar /desconto-curso-pm3/ para ele.
const DROP_REDIRECTS = { '2020-08-18-pm3-curso.md': ['/desconto-curso-pm3/'] };

// Correções feitas só na versão migrada: links já quebrados no Jekyll (README, Fase 4) e ordem de títulos (Fase 7).
// Cada `from` precisa existir no arquivo de origem: se o texto mudar no main, o script avisa.
const MEDIUM_GONE = [
  'lead-nurturing-o-que-é-de-onde-vem-do-que-se-alimenta',
  'the-hard-things-about-hard-things-de-verdade',
  '5-conteudos-sobre-google-analytics-para-profissionais-de-marketing',
  'o-que-fazer-para-ser-featured-no-product-hunt',
  'o-mercado-irracional-das-startups',
];
const ROI_MEDIUM = 'https://felipecbarbosa.medium.com/how-will-marketing-automation-help-boost-your-roi-a67518e53b1a';
const LINK_FIXES = {
  '_posts/2023-02-08-chatgpt-gtm.md': [['(/produto.md)', '(/produto/)']],
  // Acessibilidade (ordem dos títulos): o texto pulava de ## para ####
  '_posts/2026-04-12-o-que-e-go-to-market.md': [
    ['#### Métricas de lançamento', '### Métricas de lançamento'],
    ['#### Métricas de habilitação', '### Métricas de habilitação'],
    ['#### Métricas de longo prazo', '### Métricas de longo prazo'],
  ],
  '_posts/2020-07-09-usando-jtbd-plg.md': [['https://www.felipebarbosa.me/produto-led-growth-estrategia-operacoes-tatica/', '/product-led-growth-estrategia-operacoes-tatica/']],
  '_posts/2020-10-28-automacao-marketing-101.md': [['(/medium/how-will-marketing-automation-help-boost-your-roi/)', `(${ROI_MEDIUM})`]],
  '_data/links.yml': [['url: "/product-marketing/vagas/"', 'url: "/product-marketing/vagas.html"']],
  'medium.md': [
    ['href="/medium/how-will-marketing-automation-help-boost-your-roi/"', `href="${ROI_MEDIUM}"`],
    ['href="/medium/marketing-e-posicionamento-o-que-a-ia-do-chatgpt-tem-a-dizer/"', 'href="https://felipecbarbosa.medium.com/marketing-e-posicionamento-o-que-a-ia-do-chatgpt-tem-a-dizer-99bdd2b92004"'],
    // Artigos que não existem mais (nem no blog nem no Medium) saem da lista
    ...MEDIUM_GONE.map((slug) => [new RegExp(`\\n\\s*<li>\\s*<a href="/medium/${slug}/">[^<]*</a>\\s*</li>`), '']),
  ],
};
let fixesApplied = 0;
function applyFixes(src, text) {
  for (const [from, to] of LINK_FIXES[src] ?? []) {
    const found = typeof from === 'string' ? text.includes(from) : from.test(text);
    if (!found) throw new Error(`Correção de link não encontrada em ${src}: ${from}. O texto mudou no main?`);
    text = typeof from === 'string' ? text.split(from).join(to) : text.replace(from, to);
    fixesApplied++;
  }
  return text;
}

/** Páginas da raiz do Jekyll → src/content/pages/pt-br. Chave = arquivo de origem. */
const PAGES = {
  'sobre.md': { menuOrder: 1 },
  'leituras.md': { menuOrder: 2 },
  'colaboration.md': { menuOrder: 3 },
  'contato.md': { menuOrder: 4 },
  'links.md': { template: 'links', body: '' },
  'medium.md': {},
  'marketing.md': { template: 'category', category: 'marketing', introOnly: true },
  'produto.md': { template: 'category', category: 'produto', introOnly: true },
  'business.md': { template: 'category', category: 'business', introOnly: true },
  'livros-profissionais.md': {},
  'livros-profissionais-marketing.md': {},
  'livros-profissionais-produto.md': {},
  'livros-profissionais-startups.md': {},
  'desconto-curso-pm3.md': {},
  // Hoje ocultas por redirects para /sobre/ (ver README): ficam como rascunho no CMS.
  'portfolio.md': { draft: true },
  'product-stars.md': { draft: true },
  'product-marketing/vagas.md': { out: 'vagas.md', permalink: '/product-marketing/vagas.html', jobs: true },
};
// 404.md vira src/pages/404.astro; index.html, feed.xml e robots.txt viram rotas do Astro.

// Ordem das chaves no front matter gerado (o resto vai no fim).
const KEY_ORDER = ['title', 'permalink', 'categories', 'description', 'author', 'date', 'last_modified_at', 'featured', 'menu', 'menuOrder', 'template', 'category', 'canonical', 'image', 'draft', 'redirect_from'];

function parse(file) {
  const raw = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`Sem front matter: ${file}`);
  // CORE_SCHEMA mantém datas como texto (ex.: last_modified_at: 2026-08-26)
  return { data: yaml.load(m[1], { schema: yaml.CORE_SCHEMA }) ?? {}, body: m[2] };
}

function serialize(data, body) {
  const ordered = {};
  for (const k of KEY_ORDER) if (data[k] !== undefined && data[k] !== null) ordered[k] = data[k];
  for (const [k, v] of Object.entries(data)) if (!(k in ordered) && v !== undefined && v !== null) ordered[k] = v;
  const fm = yaml.dump(ordered, { lineWidth: -1, schema: yaml.CORE_SCHEMA, quotingType: '"' }).trimEnd();
  return `---\n${fm}\n---\n${body.replace(/^\n+/, '\n')}`;
}

const stats = { ial: 0, headingIds: 0 };

/** Limpa sintaxe específica do kramdown que o Markdown do Astro não entende. */
function cleanBody(body, file) {
  let out = body;
  // Eventos do Segment no conteúdo → window.track (GA4); nomes de evento do GA4 usam "_" em vez de "-"
  out = out.replace(/analytics\.track\('([\w-]+)'\)/g, (_, name) => `track('${name.replace(/-/g, '_')}')`);
  // `## Título {#id}` → âncora explícita + título (o kramdown aceitava o id no próprio título)
  out = out.replace(/^(#{1,6})\s+(.*?)\s*\{#([\w-]+)\}\s*$/gm, (_, hashes, text, id) => {
    stats.headingIds++;
    return `<a id="${id}"></a>\n\n${hashes} ${text}`;
  });
  // Atributos IAL: {:target="_blank"}, {:target=""_blank}, {target="_blank"}, {: .classe} etc. Links externos passam a
  // abrir em nova aba automaticamente no Astro (src/lib/html.ts).
  out = out.replace(/\{:[^}\n]*\}|\{target\s*=\s*"[^"]*"\}/g, () => {
    stats.ial++;
    return '';
  });
  const liquid = out.match(/\{%|\{\{/);
  if (liquid) throw new Error(`Liquid restante em ${file}: trate o caso no script antes de importar`);
  return out;
}

function normalizePermalink(p) {
  return p.startsWith('/') ? p : `/${p}`;
}

function resetDir(dir) {
  if (existsSync(dir)) {
    for (const f of readdirSync(dir)) if (f.endsWith('.md')) rmSync(join(dir, f));
  } else mkdirSync(dir, { recursive: true });
}

// ---------- Posts ----------
const postsOut = r('src/content/posts/pt-br');
resetDir(postsOut);
let posts = 0;
for (const f of readdirSync(r('_posts')).filter((f) => f.endsWith('.md')).sort()) {
  const { data, body } = parse(r('_posts', f));
  delete data.layout;
  data.permalink = normalizePermalink(String(data.permalink));
  if (Array.isArray(data.categories)) data.categories = data.categories[0];
  if (data['feature-img']) { data.image = data['feature-img']; delete data['feature-img']; }
  if (f === FEATURED_POST) data.featured = true;
  if (DROP_REDIRECTS[f] && data.redirect_from) {
    const list = [].concat(data.redirect_from).filter((u) => !DROP_REDIRECTS[f].includes(u));
    data.redirect_from = list.length ? list : undefined;
  }
  writeFileSync(join(postsOut, f), serialize(data, cleanBody(applyFixes(`_posts/${f}`, body), f)));
  posts++;
}

// ---------- Medium ----------
const mediumOut = r('src/content/medium');
resetDir(mediumOut);
let medium = 0;
for (const f of readdirSync(r('medium')).filter((f) => f.endsWith('.md')).sort()) {
  const { data, body } = parse(r('medium', f));
  delete data.layout;
  delete data.categories;
  data.permalink = normalizePermalink(String(data.permalink));
  writeFileSync(join(mediumOut, f), serialize(data, cleanBody(body, f)));
  medium++;
}

// ---------- Páginas ----------
const pagesOut = r('src/content/pages/pt-br');
resetDir(pagesOut);
const jobs = JSON.parse(readFileSync(r('_data/job.json'), 'utf8'));
let pages = 0;
for (const [src, cfg] of Object.entries(PAGES)) {
  const { data, body: rawBody } = parse(r(src));
  delete data.layout;
  delete data.hide;
  let body = rawBody;
  if (cfg.introOnly) body = body.split(/\n<ul>/)[0].trimEnd() + '\n'; // lista agora vem do template
  if (cfg.body !== undefined) body = cfg.body;
  if (cfg.jobs) {
    // Lista de vagas (_data/job.json) congelada em HTML; editável depois pelo CMS como texto da página.
    const items = jobs
      .map((j) => `  <li>\n    <p class="job-title"><a href="${j.url}" onclick="track('clicked_job_${String(j.track).replace(/-/g, '_')}')" target="_blank" rel="noopener">${j.title}</a></p>\n    <p class="job-meta">${j.location} · ${j.date}</p>\n  </li>`)
      .join('\n');
    body = body.replace(/\{% if site\.data\.job %\}[\s\S]*?\{% endif %\}/, `<ul class="jobs">\n${items}\n</ul>`);
  }
  if (cfg.permalink) data.permalink = cfg.permalink;
  data.permalink = normalizePermalink(String(data.permalink));
  for (const k of ['menuOrder', 'template', 'category', 'draft']) if (cfg[k] !== undefined) data[k] = cfg[k];
  writeFileSync(join(pagesOut, cfg.out ?? basename(src)), serialize(data, cleanBody(applyFixes(src, body), src)));
  pages++;
}

// ---------- Dados e arquivos estáticos ----------
mkdirSync(r('src/data'), { recursive: true });
writeFileSync(r('src/data/links.yml'), applyFixes('_data/links.yml', readFileSync(r('_data/links.yml'), 'utf8')));
for (const dir of ['images', 'files']) cpSync(r(dir), r('public', dir), { recursive: true });
cpSync(r('llms.txt'), r('public/llms.txt'));

console.log(`Importados: ${posts} posts, ${medium} artigos do Medium, ${pages} páginas.`);
console.log(`Links corrigidos: ${fixesApplied} de ${Object.values(LINK_FIXES).flat().length}.`);
console.log(`Limpeza: ${stats.ial} atributos {:...} removidos, ${stats.headingIds} títulos com {#id} convertidos.`);
