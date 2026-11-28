#!/usr/bin/env node
// Gera o inventário de URLs + metadados SEO de um build estático (Jekyll _site ou Astro dist).
// Uso: node migration/scripts/baseline.mjs <dir-do-build> <saida.json>
// Mesma saída para os dois builds => o diff de paridade (Fase 4) compara arquivo com arquivo.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';

const [, , siteDir, outFile] = process.argv;
if (!siteDir || !outFile) {
  console.error('Uso: node baseline.mjs <dir-do-build> <saida.json>');
  process.exit(1);
}

const SKIP = [/^admin\//, /^css\//, /^files\//, /^images\//, /^_astro\//, /^pagefind\//];
const KEEP_NON_HTML = new Set(['feed.xml', 'sitemap.xml', 'robots.txt', 'llms.txt']);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const decode = (s) =>
  s?.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

function meta(html, attr, key) {
  const re = new RegExp(`<meta[^>]*${attr}=["']${key}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return decode(tag?.match(/content=["']([^"']*)["']/i)?.[1]);
}

function toUrl(rel) {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

const entries = [];
for (const file of walk(siteDir)) {
  const rel = relative(siteDir, file).split('\\').join('/');
  if (SKIP.some((re) => re.test(rel))) continue;
  const isHtml = rel.endsWith('.html');
  if (!isHtml && !KEEP_NON_HTML.has(rel)) continue;

  const url = toUrl(rel);
  if (!isHtml) {
    entries.push({ url, kind: 'file' });
    continue;
  }
  const html = readFileSync(file, 'utf8');
  const refresh = html.match(/http-equiv=["']refresh["'][^>]*url=([^"']+)/i)?.[1];
  if (refresh) {
    entries.push({ url, kind: 'redirect', target: refresh.replace(/^https?:\/\/[^/]+/, '') });
    continue;
  }
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap((m) => {
      try {
        const v = JSON.parse(m[1]);
        return (Array.isArray(v) ? v : [v]).map((x) => x['@type']);
      } catch {
        return ['INVALID_JSON'];
      }
    })
    .sort();
  entries.push({
    url,
    kind: 'page',
    lang: html.match(/<html[^>]*lang=["']([^"']+)/i)?.[1],
    title: decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]),
    description: meta(html, 'name', 'description'),
    canonical: html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1],
    robots: meta(html, 'name', 'robots'),
    ogType: meta(html, 'property', 'og:type'),
    ogImage: meta(html, 'property', 'og:image'),
    h1: decode(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '')),
    jsonLd,
  });
}

entries.sort((a, b) => a.url.localeCompare(b.url));
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(entries, null, 2) + '\n');
const count = (k) => entries.filter((e) => e.kind === k).length;
console.log(`${entries.length} URLs → ${outFile} (pages: ${count('page')}, redirects: ${count('redirect')}, files: ${count('file')})`);
