#!/usr/bin/env node
// Tradução automática PT-BR → EN dos posts via OpenRouter.
//
//   node scripts/translate-post.mjs <src/content/posts/pt-br/arquivo.md>... [--force] [--dry-run]
//   node scripts/translate-post.mjs --all-missing [--dry-run]
//
// Para cada post PT sem versão EN publicável (arquivo inexistente ou stub do Decap sem título/permalink),
// pede a tradução ao modelo em OPENROUTER_MODEL, valida o resultado e grava src/content/posts/en/<mesmo-nome>.md.
// Uma versão EN que já tem título e permalink nunca é sobrescrita sem --force (protege traduções manuais).
// No fim, as versões EN existentes que linkam para a versão PT de algo já traduzido passam a linkar o EN
// (sem as instruções acima, só esse passo roda).
// Usado pelo workflow .github/workflows/translate-posts.yml; também roda localmente.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const PAGES_DIR = path.join(ROOT, 'src/content/pages');
const MEDIUM_DIR = path.join(ROOT, 'src/content/medium');
const PT = 'pt-br';
const EN = 'en';

const MODEL = process.env.OPENROUTER_MODEL || 'anthropic/claude-sonnet-5.5';
const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const SITE_URL = 'https://felipebarbosa.me';
// Páginas de categoria: em PT são páginas do CMS; em EN são rotas fixas (src/pages/en/[category].astro).
const CATEGORY_PATHS = { '/marketing/': '/en/marketing/', '/produto/': '/en/product/', '/business/': '/en/business/', '/': '/en/' };
// Campos copiados do PT (são os `i18n: 'duplicate'` do Decap, src/pages/admin/config.yml.ts).
const COPIED_FIELDS = ['categories', 'author', 'date', 'last_modified_at', 'featured', 'image'];

// ---------- arquivos e front matter ----------

// CORE_SCHEMA não converte datas em Date: `last_modified_at: 2026-08-26` continua igual ao ser regravado.
function readEntry(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: raw };
  return { data: yaml.load(m[1], { schema: yaml.CORE_SCHEMA }) ?? {}, body: m[2] };
}

function writeEntry(file, data, body) {
  const fm = yaml.dump(data, { schema: yaml.CORE_SCHEMA, lineWidth: -1, quotingType: '"' });
  fs.writeFileSync(file, `---\n${fm}---\n${body.replace(/^\n+/, '').replace(/\s*$/, '\n')}`);
}

const listMd = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort() : []);
const isTranslated = (data) => Boolean(String(data.title ?? '').trim() && String(data.permalink ?? '').trim());
const words = (s) => s.split(/\s+/).filter(Boolean).length;

/** Chave de comparação de URLs internas: sem barras nas pontas e sem .html. */
function pathKey(p) {
  return String(p).split('#')[0].split('?')[0].replace(/^\/+|\/+$/g, '').replace(/\.html$/, '');
}

/** Mapa PT → EN de todas as URLs internas, e o conjunto de permalinks já usados. */
function buildLinkIndex() {
  const ptToEn = new Map();
  const used = new Set();
  const add = (p) => p && used.add(pathKey(p));
  for (const [pt, en] of Object.entries(CATEGORY_PATHS)) ptToEn.set(pathKey(pt), en);

  for (const base of [POSTS_DIR, PAGES_DIR]) {
    for (const file of listMd(path.join(base, PT))) {
      const pt = readEntry(path.join(base, PT, file)).data;
      add(pt.permalink);
      const enFile = path.join(base, EN, file);
      const en = fs.existsSync(enFile) ? readEntry(enFile).data : {};
      add(en.permalink);
      if (!pt.permalink || !isTranslated(en)) continue;
      const enPath = `/${String(en.permalink).replace(/^\/+/, '')}`;
      for (const from of [pt.permalink, ...[].concat(pt.redirect_from ?? [])]) ptToEn.set(pathKey(from), enPath);
    }
    for (const file of listMd(path.join(base, EN))) add(readEntry(path.join(base, EN, file)).data.permalink);
  }
  for (const file of listMd(MEDIUM_DIR)) add(readEntry(path.join(MEDIUM_DIR, file)).data.permalink);
  for (const en of Object.values(CATEGORY_PATHS)) add(en);
  return { ptToEn, used };
}

// Links para o próprio blog: relativos (/post/) ou absolutos (https://www.felipebarbosa.me/post/).
const OWN_SITE = /^https?:\/\/(?:www\.)?felipebarbosa\.me(?=\/|$)/i;
const LINK_RE = /\]\(((?:https?:\/\/(?:www\.)?felipebarbosa\.me)?\/[^)\s]*)\)|href="((?:https?:\/\/(?:www\.)?felipebarbosa\.me)?\/[^"]*)"/gi;
const sitePath = (url) => url.replace(OWN_SITE, '') || '/';
const isAsset = (p) => /^\/(en|images|og|css|pagefind)\//.test(p) || /\.(png|jpe?g|gif|svg|webp|pdf|xml)$/i.test(p);

/** Links internos do texto PT, com o destino EN quando existe (null = só existe em PT). */
function internalLinks(body, ptToEn) {
  const found = new Map();
  for (const m of body.matchAll(LINK_RE)) {
    const url = m[1] ?? m[2];
    if (isAsset(sitePath(url))) continue;
    found.set(url, ptToEn.get(pathKey(sitePath(url))) ?? null);
  }
  return found;
}

/** Par PT/EN já publicado (o mais curto da mesma categoria, entre 300 e 1.200 palavras; senão, de qualquer categoria) como referência de estilo. */
function styleExample(category, excludeFile) {
  let best = null;
  for (const file of listMd(path.join(POSTS_DIR, PT))) {
    if (file === excludeFile) continue;
    const enFile = path.join(POSTS_DIR, EN, file);
    if (!fs.existsSync(enFile)) continue;
    const pt = readEntry(path.join(POSTS_DIR, PT, file));
    const en = readEntry(enFile);
    if (!isTranslated(en.data) || (category && pt.data.categories !== category)) continue;
    const n = words(pt.body);
    if (n < 300 || n > 1200) continue;
    if (!best || n < best.n) best = { n, pt, en };
  }
  return best ?? (category ? styleExample(null, excludeFile) : null);
}

// ---------- prompt ----------

const SYSTEM_PROMPT = `You translate blog posts by Felipe Barbosa, a Brazilian Product Marketing Manager, from Brazilian Portuguese into English for the English edition of his blog (felipebarbosa.me/en/).

Voice and style
- Natural, idiomatic American English that reads as if Felipe wrote it in English: first person, conversational, direct, keeping his humor, irony and opinions.
- Keep product/marketing/business jargon that is already in English (Product Marketing, go-to-market, PLG, churn, onboarding, Jobs to be Done…) exactly as written.
- Proper names, company names, book titles that are already in English, and quotes originally in English stay as they are. Translate Portuguese quotes and explain Brazil-specific references only by translating them faithfully, never by adding new sentences.
- Do not add, summarize, soften or omit any content. No translator notes, no preface, no closing remarks.

Markdown must be preserved exactly
- Same number and level of headings, same lists, emphasis, tables, blockquotes, horizontal rules (---), line breaks between blocks, images and code blocks.
- Embedded HTML (<iframe>, <script>, <img>, <a id="...">, <div>, etc.) is copied verbatim, attributes untouched; only visible text between tags may be translated.
- Code blocks, URLs, image paths and anchors (#...) are never changed. Image alt text is translated.

Links
- Never alter external URLs. When an external link points to content in Portuguese, add " (in Portuguese)" right after the link, as the blog already does.
- Internal links (to this blog: starting with "/" or with https://felipebarbosa.me / https://www.felipebarbosa.me) must use the mapping provided in the request: replace a mapped URL with its English URL. For internal URLs marked as having no English version, keep the URL unchanged and add " (in Portuguese)" right after the link.

Output format — exactly these four blocks and nothing else:
<title>English title</title>
<description>SEO meta description in English, at most 160 characters</description>
<slug>short-english-url-slug in lowercase ascii kebab-case, 2 to 7 words, no dates</slug>
<body>
the full translated Markdown body
</body>`;

function userPrompt({ pt, links, example }) {
  const parts = [];
  if (example) {
    parts.push(
      'Here is a previously published translation of one of Felipe\'s posts. Match its voice and conventions.',
      `<example_portuguese>\n# ${example.pt.data.title}\n\n${example.pt.body.trim()}\n</example_portuguese>`,
      `<example_english>\n# ${example.en.data.title}\n\n${example.en.body.trim()}\n</example_english>`,
    );
  }
  if (links.size) {
    const lines = [...links].map(([from, to]) => (to ? `${from} → ${to}` : `${from} → (no English version: keep URL, add " (in Portuguese)")`));
    parts.push(`Internal link mapping for this post:\n${lines.join('\n')}`);
  }
  parts.push(
    'Translate the following post.',
    `<post_title>${pt.data.title}</post_title>`,
    pt.data.description ? `<post_description>${pt.data.description}</post_description>` : '<post_description>(none: write one from the opening of the post)</post_description>',
    `<post_body>\n${pt.body.trim()}\n</post_body>`,
  );
  return parts.join('\n\n');
}

// ---------- OpenRouter ----------

async function callModel(messages) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY não definida');
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': SITE_URL,
          'X-Title': 'felipebarbosa.me translation',
        },
        body: JSON.stringify({ model: MODEL, messages, temperature: 0.3, max_tokens: 16000, usage: { include: true } }),
        signal: AbortSignal.timeout(300_000),
      });
      const text = await res.text();
      if (res.status === 429 || res.status >= 500) throw Object.assign(new Error(`OpenRouter ${res.status}: ${text.slice(0, 300)}`), { retry: true });
      if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 500)}`);
      const json = JSON.parse(text);
      if (json.error) throw Object.assign(new Error(`OpenRouter: ${JSON.stringify(json.error).slice(0, 500)}`), { retry: true });
      const choice = json.choices?.[0];
      if (choice?.finish_reason === 'length') throw new Error('Resposta cortada (max_tokens): post longo demais para uma chamada');
      return { content: choice?.message?.content ?? '', usage: json.usage ?? {}, model: json.model ?? MODEL };
    } catch (err) {
      lastError = err;
      const retry = err.retry || err.name === 'TimeoutError' || err.name === 'TypeError';
      if (!retry || attempt === 3) break;
      const wait = 5000 * 2 ** (attempt - 1);
      console.warn(`  tentativa ${attempt} falhou (${err.message}); nova tentativa em ${wait / 1000}s`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw lastError;
}

function parseOutput(content) {
  const tag = (name) => content.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]?.trim() ?? '';
  const start = content.indexOf('<body>');
  const end = content.lastIndexOf('</body>');
  let body = start >= 0 && end > start ? content.slice(start + 6, end) : '';
  body = body.replace(/^\s*```(?:markdown|md)?\n([\s\S]*?)\n```\s*$/, '$1').trim();
  return { title: tag('title'), description: tag('description'), slug: tag('slug'), body };
}

// ---------- validação ----------

/** Elementos estruturais do Markdown, ignorando o conteúdo dos blocos de código. */
function structure(md) {
  const s = { headings: [], images: 0, fences: 0, rules: 0, tags: [] };
  let inFence = false;
  for (const line of md.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      s.fences++;
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h = line.match(/^(#{1,6})\s/);
    if (h) s.headings.push(h[1].length);
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) s.rules++;
    s.images += (line.match(/!\[/g) ?? []).length;
    for (const t of line.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)[\s>/]/g)) s.tags.push(t[1].toLowerCase());
  }
  s.tags.sort();
  return s;
}

// Links para o próprio blog ficam de fora: eles são trocados pela versão EN.
const externalUrls = (md) =>
  new Set([...md.matchAll(/https?:\/\/[^\s)"'<>\]]+/g)].map((m) => m[0].replace(/[.,;:!?]+$/, '')).filter((u) => !OWN_SITE.test(u)));

/** Destinos de imagens (Markdown e src="..."), que devem ficar idênticos; o texto alternativo pode mudar. */
const imageTargets = (md) =>
  [...md.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?|\ssrc="([^"]+)"/g)].map((m) => m[1] ?? m[2]).sort();

function validate(ptBody, out) {
  const errors = [];
  if (!out.title) errors.push('título vazio');
  if (!out.description) errors.push('description vazia');
  if (!out.body) errors.push('corpo vazio');
  if (errors.length) return errors;
  if (out.description.length > 200) errors.push(`description com ${out.description.length} caracteres`);

  const ratio = out.body.length / ptBody.trim().length;
  if (ratio < 0.6 || ratio > 1.6) errors.push(`tamanho do corpo fora do esperado (EN/PT = ${ratio.toFixed(2)})`);

  const a = structure(ptBody);
  const b = structure(out.body);
  if (a.headings.join() !== b.headings.join()) errors.push(`títulos diferentes (PT ${a.headings.length}, EN ${b.headings.length})`);
  for (const k of ['images', 'fences', 'rules']) if (a[k] !== b[k]) errors.push(`${k}: PT ${a[k]}, EN ${b[k]}`);
  if (a.tags.join() !== b.tags.join()) errors.push(`tags HTML diferentes (PT ${a.tags.length}, EN ${b.tags.length})`);

  const enUrls = externalUrls(out.body);
  const missing = [...externalUrls(ptBody)].filter((u) => !enUrls.has(u));
  if (missing.length) errors.push(`URLs externas ausentes: ${missing.slice(0, 5).join(', ')}`);

  const enImages = imageTargets(out.body);
  const changed = imageTargets(ptBody).filter((src, i) => src !== enImages[i]);
  if (changed.length) errors.push(`imagens com caminho alterado: ${changed.slice(0, 5).join(', ')}`);
  return errors;
}

function slugify(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .split('-')
    .slice(0, 8)
    .join('-')
    .slice(0, 70)
    .replace(/-+$/, '');
}

/** Troca links internos PT que tenham versão EN e o modelo tenha deixado passar. */
function fixInternalLinks(body, ptToEn) {
  const swap = (url) => {
    const p = sitePath(url);
    if (isAsset(p)) return url;
    const en = ptToEn.get(pathKey(p));
    if (!en) return url;
    const hash = p.includes('#') ? p.slice(p.indexOf('#')) : '';
    return en + hash;
  };
  return body.replace(LINK_RE, (match, md, href) => (md ? `](${swap(md)})` : `href="${swap(href)}"`));
}

// ---------- links das traduções existentes ----------

// Link para o próprio blog (Markdown ou <a href>), seguido ou não do aviso " (in Portuguese)".
const URL_GROUP = String.raw`((?:https?:\/\/(?:www\.)?felipebarbosa\.me)?\/[^)\s"]*)`;
const NOTE_GROUP = String.raw`(\s*\(in Portuguese\))?`;
const RELINK_RE = new RegExp(
  String.raw`(\[[^\]]*\]\()${URL_GROUP}(\))${NOTE_GROUP}|(href=")${URL_GROUP}("[^>]*>[\s\S]*?<\/a>)${NOTE_GROUP}`,
  'gi',
);

/**
 * Versões EN já publicadas que linkam para a versão PT de um conteúdo que agora tem tradução:
 * o link passa a apontar para o permalink EN e o " (in Portuguese)" logo depois dele sai.
 * Roda depois das traduções, então um post recém-traduzido já corrige os links que apontam para ele.
 */
function relinkTranslations(ptToEn, { dryRun }) {
  const changed = [];
  for (const base of [POSTS_DIR, PAGES_DIR]) {
    for (const file of listMd(path.join(base, EN))) {
      const full = path.join(base, EN, file);
      const raw = fs.readFileSync(full, 'utf8');
      let links = 0;
      const out = raw.replace(RELINK_RE, (match, mdOpen, mdUrl, mdClose, _mdNote, hOpen, hUrl, hRest) => {
        const url = mdUrl ?? hUrl;
        const p = sitePath(url);
        if (isAsset(p)) return match;
        const en = ptToEn.get(pathKey(p));
        if (!en) return match;
        links++;
        const target = en + (p.includes('#') ? p.slice(p.indexOf('#')) : '');
        return mdUrl ? `${mdOpen}${target}${mdClose}` : `${hOpen}${target}${hRest}`;
      });
      if (!links) continue;
      // Avisos escritos de outro jeito (", in Portuguese," / "(both in Portuguese)") ficam para revisão manual.
      const before = raw.split('\n');
      const review = out.split('\n').some((line, i) => line !== before[i] && /in Portuguese/i.test(line));
      if (!dryRun) fs.writeFileSync(full, out);
      changed.push({ file: path.relative(ROOT, full), links, review });
    }
  }
  return changed;
}

// ---------- tradução de um post ----------

async function translate(ptFile, { force, dryRun, index }) {
  const file = path.basename(ptFile);
  const ptPath = path.join(POSTS_DIR, PT, file);
  const enPath = path.join(POSTS_DIR, EN, file);
  if (!fs.existsSync(ptPath)) throw new Error(`não existe: ${path.relative(ROOT, ptPath)}`);

  const pt = readEntry(ptPath);
  const existing = fs.existsSync(enPath) ? readEntry(enPath) : null;
  if (pt.data.draft === true) return { file, skipped: 'rascunho em PT' };
  if (!isTranslated(pt.data)) throw new Error('post PT sem título/permalink');
  if (existing && isTranslated(existing.data) && !force) return { file, skipped: 'já tem versão EN (use --force para refazer)' };

  const links = internalLinks(pt.body, index.ptToEn);
  const example = styleExample(pt.data.categories, file);
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt({ pt, links, example }) },
  ];

  let out;
  let errors = [];
  const usage = { prompt_tokens: 0, completion_tokens: 0, cost: 0 };
  let model = MODEL;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await callModel(messages);
    model = res.model;
    usage.prompt_tokens += res.usage.prompt_tokens ?? 0;
    usage.completion_tokens += res.usage.completion_tokens ?? 0;
    usage.cost += res.usage.cost ?? 0;
    out = parseOutput(res.content);
    errors = validate(pt.body, out);
    if (!errors.length) break;
    console.warn(`  validação falhou (tentativa ${attempt}): ${errors.join('; ')}`);
  }
  if (errors.length) throw new Error(`tradução reprovada na validação: ${errors.join('; ')}`);

  // Permalink: reaproveita o EN existente (mudar URL publicada quebra links); senão, /en/<slug>/ sem colisão.
  let permalink = existing && String(existing.data.permalink ?? '').trim();
  if (!permalink) {
    const base = slugify(out.slug) || slugify(out.title);
    if (!base) throw new Error('slug inválido');
    let slug = base;
    for (let n = 2; index.used.has(pathKey(`/en/${slug}/`)); n++) slug = `${base}-${n}`;
    permalink = `/en/${slug}/`;
    index.used.add(pathKey(permalink));
  }

  const data = { title: out.title, permalink, ...(pt.data.categories ? { categories: pt.data.categories } : {}), description: out.description };
  for (const k of COPIED_FIELDS) if (k !== 'categories' && pt.data[k] != null && pt.data[k] !== '') data[k] = pt.data[k];
  const body = fixInternalLinks(out.body, index.ptToEn);

  if (dryRun) {
    console.log(`\n----- ${path.relative(ROOT, enPath)} (dry-run) -----`);
    console.log(yaml.dump(data, { schema: yaml.CORE_SCHEMA, lineWidth: -1, quotingType: '"' }));
    console.log(body);
    console.log('----- fim -----\n');
  } else {
    writeEntry(enPath, data, body);
    // Posts seguintes do mesmo lote já linkam para esta tradução.
    for (const from of [pt.data.permalink, ...[].concat(pt.data.redirect_from ?? [])]) index.ptToEn.set(pathKey(from), permalink);
  }
  return { file, title: out.title, permalink, model, usage, example: example?.en.data.title };
}

// ---------- CLI ----------

function missingTranslations() {
  return listMd(path.join(POSTS_DIR, PT)).filter((file) => {
    const enFile = path.join(POSTS_DIR, EN, file);
    return !fs.existsSync(enFile) || !isTranslated(readEntry(enFile).data);
  });
}

function summary(results, failures, relinked) {
  const lines = ['## Tradução PT-BR → EN', '', `Modelo: \`${MODEL}\``, ''];
  const done = results.filter((r) => !r.skipped);
  if (done.length) {
    lines.push('| Post | Permalink EN | Tokens (entrada/saída) | Custo |', '|---|---|---|---|');
    for (const r of done) lines.push(`| ${r.title} | \`${r.permalink}\` | ${r.usage.prompt_tokens}/${r.usage.completion_tokens} | US$ ${r.usage.cost.toFixed(4)} |`);
    lines.push('', `Total: US$ ${done.reduce((s, r) => s + r.usage.cost, 0).toFixed(4)}`, '');
  }
  for (const r of results.filter((r) => r.skipped)) lines.push(`- Pulado: \`${r.file}\` (${r.skipped})`);
  for (const f of failures) lines.push(`- **Falhou:** \`${f.file}\`: ${f.error}`);
  if (relinked.length) {
    lines.push('', '### Links atualizados nas traduções existentes', '');
    for (const r of relinked) lines.push(`- \`${r.file}\`: ${r.links} link(s)${r.review ? ' — ainda menciona "in Portuguese" perto do link, vale revisar' : ''}`);
  }
  return lines.join('\n');
}

/** Mensagem do commit feito pelo workflow (arquivo em COMMIT_MESSAGE_FILE). */
function commitMessage(results, relinked) {
  const done = results.filter((r) => !r.skipped);
  const subject =
    done.length === 1 ? `Traduz para EN: ${done[0].title}` : done.length ? `Traduz para EN ${done.length} posts` : 'Atualiza links das traduções EN';
  const body = [];
  if (done.length) body.push(`Tradução automática com ${MODEL} via OpenRouter (.github/workflows/translate-posts.yml).`, '', ...done.map((r) => `- ${r.title}`));
  if (relinked.length) {
    if (body.length) body.push('');
    body.push('Links que apontavam para a versão PT de conteúdos já traduzidos:', '', ...relinked.map((r) => `- ${r.file} (${r.links})`));
  }
  return `${subject}\n\n${body.join('\n')}\n`;
}

async function main() {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const unknown = [...flags].filter((f) => !['--force', '--dry-run', '--all-missing'].includes(f));
  if (unknown.length) throw new Error(`opção desconhecida: ${unknown.join(', ')}`);
  const files = args.filter((a) => !a.startsWith('--'));
  if (flags.has('--all-missing')) files.push(...missingTranslations());
  const unique = [...new Set(files.map((f) => path.basename(f)))];
  const dryRun = flags.has('--dry-run');
  if (!unique.length) console.log('Nenhum post para traduzir.');

  const index = buildLinkIndex();
  const results = [];
  const failures = [];
  for (const file of unique) {
    console.log(`→ ${file}`);
    try {
      const r = await translate(file, { force: flags.has('--force'), dryRun, index });
      results.push(r);
      if (r.skipped) console.log(`  pulado: ${r.skipped}`);
      else console.log(`  ok: "${r.title}" → ${r.permalink} (${r.usage.prompt_tokens}/${r.usage.completion_tokens} tokens, US$ ${r.usage.cost.toFixed(4)})`);
      if (r.example) console.log(`  exemplo de estilo: "${r.example}"`);
    } catch (err) {
      failures.push({ file, error: err.message });
      console.error(`  ERRO: ${err.message}`);
    }
  }

  const relinked = relinkTranslations(index.ptToEn, { dryRun });
  for (const r of relinked) console.log(`links atualizados: ${r.file} (${r.links})${r.review ? ' — revisar "in Portuguese"' : ''}`);

  if (process.env.COMMIT_MESSAGE_FILE) fs.writeFileSync(process.env.COMMIT_MESSAGE_FILE, commitMessage(results, relinked));
  const md = summary(results, failures, relinked);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
  else console.log(`\n${md}`);
  return failures.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err.message);
    process.exit(1);
  },
);
