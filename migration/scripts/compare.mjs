#!/usr/bin/env node
// Compara o build do Astro com o baseline do Jekyll: URLs, redirects e metadados de SEO.
//
// Uso: npm run build && npm run parity
// Sai com código 1 se alguma URL do baseline deixou de existir sem redirect.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const BASELINE = join(ROOT, 'migration/baseline/jekyll-urls.json');
const OUT = join(ROOT, 'migration/baseline/astro-urls.json');

execFileSync('node', [join(ROOT, 'migration/scripts/baseline.mjs'), DIST, OUT], { stdio: 'inherit' });
const before = JSON.parse(readFileSync(BASELINE, 'utf8'));
const after = new Map(JSON.parse(readFileSync(OUT, 'utf8')).map((e) => [e.url, e]));

// _redirects do Netlify (o Netlify ignora a barra final ao casar regras)
const redirects = new Map();
const rf = join(DIST, '_redirects');
if (existsSync(rf)) {
  for (const line of readFileSync(rf, 'utf8').split('\n')) {
    const [from, to, code] = line.trim().split(/\s+/);
    if (from && !from.startsWith('#')) redirects.set(from.replace(/\/$/, ''), { to, code });
  }
}
const redirectFor = (url) => redirects.get(url.replace(/\/$/, ''));

// Diferenças intencionais, decididas e registradas em migration/README.md
const EXPECTED = {
  // Página da PM3 reativada (antes era redirect para /curso-pm3-review/)
  '/desconto-curso-pm3/': ['kind'],
  // 404 deixou de ser indexável e ganhou texto próprio
  '/404.html': ['description'],
};
// Paginação: 10 posts por página (antes 5), título próprio por página; /page8/ em diante vira 301.
for (let n = 2; n <= 14; n++) EXPECTED[`/page${n}/`] = ['title', 'h1', 'redirect'];
const FIELDS = ['title', 'description', 'canonical', 'ogType', 'ogImage', 'h1', 'jsonLd'];

// Imagem de compartilhamento: a imagem única do Cloudinary virou uma imagem gerada por página
// (/og/<slug>.png, ver src/lib/og.ts). Compara já com a URL nova esperada.
const OLD_OG = 'https://res.cloudinary.com/felipe-barbosa/image/upload/v1677306860/Brand%20Assets/social-image-og-alternative-b.png';
const ogSlug = (path) => {
  let p = path.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '');
  if (p === '404') p = '';
  p = p.replace(/^(en\/)?page\d+$/, (_, en) => (en ? 'en' : ''));
  return p === '' ? 'index' : p;
};
const withNewOg = (entry) => {
  const og = `https://felipebarbosa.me/og/${ogSlug(entry.url)}.png`;
  return JSON.parse(JSON.stringify(entry).replaceAll(OLD_OG, og));
};

const missing = [];
const diffs = [];
const ok = { same: 0, redirect: 0 };

for (const original of before) {
  const old = withNewOg(original);
  const now = after.get(old.url);
  const rule = redirectFor(old.url);
  const expected = EXPECTED[old.url] ?? [];

  if (old.kind === 'redirect') {
    const target = rule?.to ?? (now?.kind === 'redirect' ? now.target : undefined);
    if (expected.includes('kind') && now?.kind === 'page') { ok.same++; continue; }
    if (!target) missing.push(`${old.url} (era redirect para ${old.target})`);
    else if (target.replace(/\/$/, '') !== old.target.replace(/\/$/, '')) diffs.push(`${old.url}: redirect agora vai para ${target} (antes ${old.target})`);
    else ok.redirect++;
    continue;
  }
  if (!now) {
    if (rule) { ok.redirect++; if (!expected.includes('redirect')) diffs.push(`${old.url}: agora é redirect ${rule.code} para ${rule.to}`); }
    else missing.push(old.url);
    continue;
  }
  if (old.kind === 'file') { ok.same++; continue; }
  const changed = FIELDS.filter((f) => !expected.includes(f) && JSON.stringify(old[f]) !== JSON.stringify(now[f]));
  if (changed.length) {
    diffs.push(`${old.url}\n${changed.map((f) => `    ${f}:\n      jekyll: ${JSON.stringify(old[f])}\n      astro:  ${JSON.stringify(now[f])}`).join('\n')}`);
  } else ok.same++;
}

const added = [...after.keys()].filter((u) => !before.some((b) => b.url === u));

console.log(`\nBaseline: ${before.length} URLs | iguais: ${ok.same} | redirects corretos: ${ok.redirect} | com diferenças: ${diffs.length} | faltando: ${missing.length}`);
if (diffs.length) console.log(`\n## Diferenças (revisar)\n${diffs.join('\n')}`);
if (added.length) console.log(`\n## URLs novas (${added.length})\n${added.join('\n')}`);
if (missing.length) {
  console.log(`\n## FALTANDO sem redirect (${missing.length})\n${missing.join('\n')}`);
  process.exit(1);
}
