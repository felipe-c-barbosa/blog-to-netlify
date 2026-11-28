import yaml from 'js-yaml';
import rawPt from '../data/links.yml?raw';
import rawEn from '../data/links.en.yml?raw';
import type { Lang } from '../i18n/ui';

export interface LinkItem { label: string; url: string; description?: string; icon?: string; featured?: boolean; sameas?: boolean }
export interface LinksData { profile?: { intro?: string }; groups: { title: string; items: LinkItem[] }[] }

/** Conteúdo de /links (src/data/links.yml) e /en/links (src/data/links.en.yml), editáveis pelo Decap. */
export function getLinks(lang: Lang = 'pt-br'): LinksData {
  return yaml.load(lang === 'en' ? rawEn : rawPt) as LinksData;
}
