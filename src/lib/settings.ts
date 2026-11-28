import yaml from 'js-yaml';
import raw from '../data/site.yml?raw';
import type { Lang } from '../i18n/ui';

export interface SiteTexts { hero_title: string; hero_subtitle: string; description: string; author_bio: string }

const data = yaml.load(raw) as Record<Lang, SiteTexts>;

/** Textos do site editáveis pelo CMS (src/data/site.yml). */
export function texts(lang: Lang): SiteTexts {
  return data[lang];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** "*palavra*" vira <em>palavra</em> (destaque na cor da marca no título da home). */
export function emphasis(text: string) {
  return esc(text).replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
