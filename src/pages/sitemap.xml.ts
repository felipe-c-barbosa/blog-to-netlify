// /sitemap.xml no mesmo endereço do jekyll-sitemap (referenciado no robots.txt e no Search Console),
// agora com os pares PT/EN (xhtml:link hreflang).
import { categoryPath, languages, pagePath, type Lang } from '../i18n/ui';
import { absoluteUrl, entryDate, getPages, getPosts, normalizePermalink, translationKey, xmlDate } from '../lib/content';
import { getListing } from '../lib/listing';

type Url = { loc: string; lastmod?: Date; alternates?: Partial<Record<Lang, string>> };

export async function GET() {
  const urls: Url[] = [];
  const byKey = new Map<string, Partial<Record<Lang, string>>>();
  const pair = (key: string, lang: Lang, path: string) => byKey.set(key, { ...byKey.get(key), [lang]: path });

  for (const lang of languages) {
    for (const p of await getPosts(lang)) pair(`post:${translationKey(p)}`, lang, normalizePermalink(p.data.permalink));
    for (const p of await getPages(lang)) pair(`page:${translationKey(p)}`, lang, normalizePermalink(p.data.permalink));
  }

  for (const lang of languages) {
    for (const p of await getPosts(lang)) {
      if (p.data.canonical) continue; // canonical aponta para outro site
      urls.push({ loc: normalizePermalink(p.data.permalink), lastmod: p.data.last_modified_at ?? entryDate(p), alternates: byKey.get(`post:${translationKey(p)}`) });
    }
    for (const p of await getPages(lang)) {
      const alternates = p.data.template === 'category' && p.data.category
        ? { 'pt-br': categoryPath('pt-br', p.data.category), en: categoryPath('en', p.data.category) }
        : byKey.get(`page:${translationKey(p)}`);
      urls.push({ loc: normalizePermalink(p.data.permalink), alternates });
    }
    const { totalPages } = await getListing(lang);
    for (let n = 1; n <= totalPages; n++) {
      urls.push({ loc: pagePath(lang, n), alternates: n === 1 ? { 'pt-br': '/', en: '/en/' } : undefined });
    }
  }
  for (const c of ['marketing', 'produto', 'business'] as const) {
    urls.push({ loc: categoryPath('en', c), alternates: { 'pt-br': categoryPath('pt-br', c), en: categoryPath('en', c) } });
  }
  // Artigos do Medium ficam fora: o canonical deles aponta para o Medium.

  const body = urls
    .map((u) => {
      const alts = u.alternates && Object.keys(u.alternates).length > 1
        ? Object.entries(u.alternates).map(([l, href]) => `\n<xhtml:link rel="alternate" hreflang="${l === 'pt-br' ? 'pt-BR' : l}" href="${absoluteUrl(href as string)}"/>`).join('')
        : '';
      return `<url>\n<loc>${absoluteUrl(u.loc)}</loc>${u.lastmod ? `\n<lastmod>${xmlDate(u.lastmod)}</lastmod>` : ''}${alts}\n</url>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${body}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
