// @ts-check
import { defineConfig } from 'astro/config';
import htmlPermalinks from './integrations/html-permalinks.mjs';
import netlifyRedirects from './integrations/netlify-redirects.mjs';

export default defineConfig({
  site: 'https://felipebarbosa.me',
  // URLs vêm do campo `permalink` de cada conteúdo (igual ao Jekyll): a maioria termina em "/",
  // algumas não (ex.: /livros-para-profissionais/livros-marketing). Por isso "ignore".
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  i18n: {
    locales: ['pt-br', 'en'],
    defaultLocale: 'pt-br',
    // PT-BR continua na raiz (URLs atuais intactas); EN fica em /en/.
    routing: { prefixDefaultLocale: false },
  },
  // A ordem importa: os arquivos .html precisam estar no lugar antes de validar os redirects.
  integrations: [htmlPermalinks(), netlifyRedirects()],
});
