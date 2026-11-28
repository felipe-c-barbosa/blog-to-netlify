import yaml from 'js-yaml';
import raw from '../data/links.yml?raw';

export interface LinkItem { label: string; url: string; description?: string; icon?: string; featured?: boolean; sameas?: boolean }
export interface LinksData { profile?: { intro?: string }; groups: { title: string; items: LinkItem[] }[] }

/** Conteúdo de /links, editável pelo Decap (antes _data/links.yml). */
export function getLinks(): LinksData {
  return yaml.load(raw) as LinksData;
}
