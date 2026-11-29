#!/usr/bin/env node
// Verifica links internos (e âncoras #id) em todas as páginas de um build estático.
// Uso: node migration/scripts/check-links.mjs <dir-do-build> [saida.json]
// Considera o _redirects do Netlify e as URLs "bonitas" (/x serve x.html ou x/index.html).
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const [, , dir, out] = process.argv;
if (!dir) { console.error('Uso: node check-links.mjs <dir-do-build> [saida.json]'); process.exit(1); }
const HOSTS = ['felipebarbosa.me', 'www.felipebarbosa.me'];
const SKIP = [/^\/admin\//, /^\/feed\.xml$/, /^\/en\/feed\.xml$/];

function walk(d, acc = []) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (n.endsWith('.html')) acc.push(p);
  }
  return acc;
}

const redirects = new Map();
if (existsSync(join(dir, '_redirects'))) {
  for (const line of readFileSync(join(dir, '_redirects'), 'utf8').split('\n')) {
    const [from, to] = line.trim().split(/\s+/);
    if (from && !from.startsWith('#')) redirects.set(from.replace(/\/$/, ''), to);
  }
}

function fileFor(path) {
  const clean = decodeURIComponent(path).replace(/^\/+/, '');
  const options = path.endsWith('/') || clean === '' ? [join(clean, 'index.html')] : [clean, `${clean}.html`, join(clean, 'index.html')];
  return options.map((o) => join(dir, o)).find((f) => existsSync(f) && statSync(f).isFile());
}

function resolve(path, hops = 0) {
  const file = fileFor(path);
  if (file) return { file };
  const to = redirects.get(path.replace(/\/$/, ''));
  if (to && hops < 3) return resolve(to, hops + 1);
  // Páginas de redirect do Jekyll (meta refresh)
  return null;
}

const idCache = new Map();
function ids(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

const problems = [];
for (const file of walk(dir)) {
  const html = readFileSync(file, 'utf8');
  const page = '/' + relative(dir, file).replace(/index\.html$/, '');
  // Imagem de compartilhamento gerada no build (/og/...png) precisa existir
  for (const [, src] of html.matchAll(/<meta property="og:image" content="([^"]+)"/g)) {
    const url = new URL(src, 'https://felipebarbosa.me');
    if (HOSTS.includes(url.hostname) && !existsSync(join(dir, decodeURIComponent(url.pathname)))) problems.push({ page, href: src, problem: 'og:image não existe' });
  }
  const main = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? html.match(/<div id="main"[\s\S]*<footer/)?.[0] ?? html;
  for (const [, href] of main.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    let url;
    try { url = new URL(href.replace(/&amp;/g, '&'), `https://felipebarbosa.me${page}`); } catch { continue; }
    if (!HOSTS.includes(url.hostname) || !/^https?:$/.test(url.protocol)) continue;
    if (SKIP.some((re) => re.test(url.pathname))) continue;
    const target = url.pathname === page && url.hash ? { file } : resolve(url.pathname);
    if (!target) { problems.push({ page, href, problem: 'página não existe' }); continue; }
    const hash = decodeURIComponent(url.hash.slice(1));
    if (hash && !hash.startsWith('hs-') && !ids(target.file).has(hash)) problems.push({ page, href, problem: `âncora #${hash} não existe` });
  }
}

const key = (p) => `${p.page} → ${p.href} (${p.problem})`;
if (out) writeFileSync(out, JSON.stringify(problems.map(key).sort(), null, 2) + '\n');
console.log(`${problems.length} link(s) interno(s) com problema em ${dir}`);
for (const p of problems) console.log(`  ${key(p)}`);
