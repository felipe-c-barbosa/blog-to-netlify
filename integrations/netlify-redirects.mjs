// Gera dist/_redirects (301 reais no Netlify) a partir dos `redirect_from` do conteúdo.
// No Jekyll, o jekyll-redirect-from criava páginas HTML com meta refresh.
//
// O build falha se:
// - um redirect esconde uma página que existe (o caso /portfolio/ do Jekyll);
// - um redirect aponta para uma URL que não foi gerada.
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

/** Paginação antiga do Jekyll (5 posts por página) ia até /page14/. */
const LEGACY_MAX_PAGE = 14;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

function frontMatter(file) {
  const m = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return m ? yaml.load(m[1], { schema: yaml.CORE_SCHEMA }) ?? {} : {};
}

const withSlash = (p) => (p.startsWith('/') ? p : `/${p}`);

/** Existe arquivo publicado para esta URL? (/x/ → x/index.html; /x → x.html ou x/index.html) */
function published(dist, url) {
  const clean = url.replace(/^\/+/, '');
  const candidates = url.endsWith('/') ? [join(clean, 'index.html')] : [clean, `${clean}.html`, join(clean, 'index.html')];
  if (url === '/') return existsSync(join(dist, 'index.html'));
  return candidates.some((c) => existsSync(join(dist, c)) && statSync(join(dist, c)).isFile());
}

export default function netlifyRedirects() {
  return {
    name: 'netlify-redirects',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const rules = [];
        const errors = [];

        for (const file of walk(fileURLToPath(new URL('../src/content/', import.meta.url)))) {
          const data = frontMatter(file);
          if (data.draft === true || !data.permalink || !data.redirect_from) continue;
          const to = withSlash(String(data.permalink));
          for (const from of [].concat(data.redirect_from).map((f) => withSlash(String(f)))) {
            if (published(dist, from)) errors.push(`${from} é uma página publicada, mas também está em redirect_from de ${file}`);
            rules.push([from, to]);
          }
        }

        // Paginação: agora são 10 posts por página. Páginas antigas que deixaram de existir vão para a última.
        let last = 1;
        while (existsSync(join(dist, `page${last + 1}`, 'index.html'))) last++;
        for (let n = last + 1; n <= LEGACY_MAX_PAGE; n++) rules.push([`/page${n}/`, last === 1 ? '/' : `/page${last}/`]);

        for (const [from, to] of rules) if (!published(dist, to)) errors.push(`Redirect ${from} → ${to}: destino não existe no build`);
        if (errors.length) throw new Error(`Redirects inválidos:\n- ${errors.join('\n- ')}`);

        const width = Math.max(...rules.map(([f]) => f.length));
        const body = rules.map(([from, to]) => `${from.padEnd(width)}  ${to}  301`).join('\n');
        writeFileSync(join(dist, '_redirects'), `# Gerado no build (integrations/netlify-redirects.mjs). Não editar à mão.\n${body}\n`);
        logger.info(`${rules.length} redirect(s) 301 gravados em _redirects`);
      },
    },
  };
}
