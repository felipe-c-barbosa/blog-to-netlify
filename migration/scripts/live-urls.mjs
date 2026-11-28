// Confere, no ar, todas as URLs do baseline em produção e num deploy do Astro (preview ou o próprio site após a virada).
// Uso: NODE_USE_ENV_PROXY=1 PREVIEW=https://deploy-preview-41--felipebarbosablog.netlify.app node migration/scripts/live-urls.mjs
import { readFileSync } from 'node:fs';
const base = JSON.parse(readFileSync('migration/baseline/jekyll-urls.json', 'utf8'));
const PROD = 'https://felipebarbosa.me', PREV = process.env.PREVIEW ?? 'https://deploy-preview-41--felipebarbosablog.netlify.app';
async function probe(origin, path) {
  const r = await fetch(origin + path, { redirect: 'manual' });
  const loc = r.headers.get('location');
  let body = '';
  if (r.status === 200 && r.headers.get('content-type')?.includes('html')) body = await r.text(); else await r.arrayBuffer().catch(() => {});
  const refresh = body.match(/http-equiv="refresh"[^>]*url=([^"]+)/i)?.[1];
  return { status: r.status, to: (loc ?? refresh ?? '').replace(origin, '').replace(PROD, ''), refresh: !!refresh, robots: body.match(/<meta name="robots" content="([^"]+)"/)?.[1] };
}
const rows = [];
const queue = [...base];
async function worker() { while (queue.length) { const e = queue.shift(); rows.push({ e, prod: await probe(PROD, e.url), prev: await probe(PREV, e.url) }); } }
await Promise.all(Array.from({ length: 6 }, worker));
rows.sort((a, b) => a.e.url.localeCompare(b.e.url));
const norm = (s) => s.replace(/\/$/, '');
let bad = 0, prodDiff = 0;
for (const { e, prod, prev } of rows) {
  const prodOk = e.kind === 'redirect' ? (prod.refresh || prod.status === 301) && norm(prod.to) === norm(e.target) : prod.status === 200;
  if (!prodOk) { prodDiff++; console.log(`PRODUÇÃO difere do baseline: ${e.url} → ${prod.status} ${prod.to}`); }
  const expectRedirect = e.kind === 'redirect' && e.url !== '/desconto-curso-pm3/';
  const pageNum = +(e.url.match(/^\/page(\d+)\/$/)?.[1] ?? 0);
  let ok;
  if (expectRedirect) ok = prev.status === 301 && norm(prev.to) === norm(e.target);
  else if (pageNum > 7) ok = prev.status === 301 && prev.to === '/page7/';
  else ok = prev.status === 200;
  if (!ok) { bad++; console.log(`PREVIEW com problema: ${e.url} → ${prev.status} ${prev.to}`); }
}
const html = rows.filter((r) => r.prev.status === 200 && r.e.kind === 'page');
console.log(`\nProdução: ${rows.length - prodDiff}/${rows.length} batem com o baseline local do Jekyll`);
console.log(`Preview:  ${rows.length - bad}/${rows.length} com o status esperado (200, ou 301 para o destino certo)`);
console.log(`Preview com noindex: ${html.filter((r) => r.prev.robots === 'noindex').length}/${html.length} páginas HTML`);
console.log(`Redirects no preview: ${rows.filter((r) => r.prev.status === 301).length} (301 reais) | em produção: ${rows.filter((r) => r.prod.refresh).length} meta refresh`);
