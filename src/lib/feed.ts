import { texts } from './settings';
import { site } from '../site.config';
import { homePath, type Lang } from '../i18n/ui';
import { absoluteUrl, entryDate, getPosts } from './content';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rfc822 = (d: Date) => d.toUTCString().replace('GMT', '+0000');

/** RSS no mesmo formato do feed.xml do Jekyll: 15 posts mais recentes com o conteúdo completo. */
export async function rss(lang: Lang) {
  const posts = (await getPosts(lang)).slice(0, 15);
  const self = absoluteUrl(lang === 'en' ? '/en/feed.xml' : '/feed.xml');
  const items = posts
    .map((p) => {
      const url = absoluteUrl(p.data.permalink);
      return `
      <item>
        <title>${esc(p.data.title)}</title>
        <link>${url}</link>
        <guid isPermaLink="true">${url}</guid>
        <description>${esc(p.rendered?.html ?? '')}</description>
        <pubDate>${rfc822(entryDate(p))}</pubDate>
      </item>`;
    })
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(site.title)}</title>
    <atom:link href="${self}" rel="self" type="application/rss+xml"/>
    <link>${absoluteUrl(homePath[lang])}</link>
    <description>${esc(texts(lang).description)}</description>
    <language>${lang === 'en' ? 'en' : 'pt-BR'}</language>
    <pubDate>${rfc822(new Date())}</pubDate>${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
