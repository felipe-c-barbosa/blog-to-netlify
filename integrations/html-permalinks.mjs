// Mantém as URLs que o Jekyll publica como arquivo .html.
//
// No Jekyll, um permalink sem barra final (ex.: /drops-reativando-substack ou
// /livros-para-profissionais/livros-marketing) vira o arquivo `drops-reativando-substack.html`,
// que o Netlify serve tanto em /x quanto em /x.html. Com build.format "directory", o Astro gera
// `x.html/index.html`. Esta integração move esses arquivos para `x.html` ao fim do build.
import { readdirSync, renameSync, rmdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function collect(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    if (name.endsWith('.html') && existsSync(join(full, 'index.html'))) found.push(full);
    else collect(full, found);
  }
  return found;
}

export default function htmlPermalinks() {
  return {
    name: 'html-permalinks',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const dirs = collect(root);
        for (const d of dirs) {
          const tmp = `${d}.__tmp`;
          renameSync(join(d, 'index.html'), tmp);
          rmdirSync(d);
          renameSync(tmp, d);
        }
        if (dirs.length) logger.info(`${dirs.length} página(s) movida(s) para URL .html`);
      },
    },
  };
}
