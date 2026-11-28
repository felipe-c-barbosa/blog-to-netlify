import { site } from '../site.config';

const ownHost = new URL(site.url).hostname;

/**
 * Ajustes no HTML renderizado dos posts e páginas:
 * - links externos abrem em nova aba com rel="noopener noreferrer" (substitui os ~470 `{:target="_blank"}` do kramdown);
 * - iframes ganham carregamento sob demanda.
 */
export function enhanceHtml(html: string): string {
  return html
    .replace(/<a\s([^>]*?)href="(https?:\/\/[^"]+)"([^>]*)>/gi, (tag, before: string, href: string, after: string) => {
      let host = '';
      try { host = new URL(href).hostname.replace(/^www\./, ''); } catch { return tag; }
      if (host === ownHost) return tag;
      const attrs = `${before}${after}`;
      if (/\starget=/i.test(` ${attrs}`)) return tag;
      return `<a ${before}href="${href}"${after} target="_blank" rel="noopener noreferrer">`;
    })
    .replace(/<iframe(?![^>]*\sloading=)/gi, '<iframe loading="lazy"');
}
