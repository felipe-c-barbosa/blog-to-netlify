import { texts } from './settings';
import { getCollection, type CollectionEntry } from 'astro:content';
import { site } from '../site.config';
import { defaultLang, languages, type Lang } from '../i18n/ui';

type Required<E extends { data: object }> = E & { data: E['data'] & { title: string; permalink: string } };
/** Post/página com título e permalink (versões sem tradução ficam de fora das listas). */
export type Post = Required<CollectionEntry<'posts'>>;
export type PageEntry = Required<CollectionEntry<'pages'>>;
export type MediumEntry = CollectionEntry<'medium'>;
type Localized = Post | PageEntry;

const showDrafts = import.meta.env.DEV;

/** Idioma pela pasta: posts/pt-br/... ou posts/en/... (Medium só existe em PT). */
export function langOf(entry: { id: string; collection: string }): Lang {
  if (entry.collection === 'medium') return defaultLang;
  const first = entry.id.split('/')[0] as Lang;
  return languages.includes(first) ? first : defaultLang;
}

/** Nome do arquivo sem a pasta do idioma: é a chave que liga PT e EN. */
export function translationKey(entry: { id: string }) {
  return entry.id.split('/').slice(1).join('/') || entry.id;
}

/** Data do post: campo `date` ou, como no Jekyll, o prefixo AAAA-MM-DD do nome do arquivo. */
export function entryDate(entry: Post | MediumEntry): Date {
  if (entry.data.date) return entry.data.date;
  const m = entry.id.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) throw new Error(`Sem data em ${entry.id}: adicione "date" no front matter`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

/** Data no formato do Jekyll (date_to_xmlschema): 2026-04-12T00:00:00+00:00 */
export function xmlDate(d: Date) {
  return d.toISOString().replace(/\.\d{3}Z$/, '+00:00');
}

/** Permalink sempre com "/" inicial (um post antigo tinha "drops-reativando-substack"). */
export function normalizePermalink(p: string) {
  return p.startsWith('/') ? p : `/${p}`;
}

/**
 * Parâmetro da rota [...slug] para um permalink, reproduzindo os arquivos que o Jekyll gera:
 *   /sobre/                  → "sobre"          → sobre/index.html
 *   /drops-reativando-substack → "drops-reativando-substack.html" → arquivo .html
 *   /404.html                → "404.html"
 */
export function routeSlug(permalink: string): string | undefined {
  const p = normalizePermalink(permalink);
  if (p === '/') return undefined;
  const trimmed = p.replace(/^\/+/, '');
  if (trimmed.endsWith('/')) return trimmed.replace(/\/+$/, '');
  return trimmed.endsWith('.html') ? trimmed : `${trimmed}.html`;
}

export function absoluteUrl(path: string) {
  return new URL(normalizePermalink(path), site.url).href;
}

const byDateDesc = (a: Post, b: Post) => entryDate(b).getTime() - entryDate(a).getTime();

/**
 * Versão publicável: tem título e permalink. No idioma padrão isso é obrigatório (erro de build);
 * em EN, um arquivo sem título/permalink é um post ainda não traduzido e fica de fora.
 */
function isPublishable<E extends CollectionEntry<'posts'> | CollectionEntry<'pages'>>(entry: E): entry is E & Required<E> {
  if (entry.data.draft && !showDrafts) return false;
  const ok = Boolean(entry.data.title && entry.data.permalink);
  if (!ok && langOf(entry) === defaultLang) throw new Error(`${entry.collection}/${entry.id}: "title" e "permalink" são obrigatórios em português`);
  return ok;
}

export async function getPosts(lang: Lang): Promise<Post[]> {
  const all = (await getCollection('posts')).filter((p) => langOf(p) === lang && isPublishable(p)) as Post[];
  return all.sort(byDateDesc);
}

export async function getPages(lang: Lang): Promise<PageEntry[]> {
  return (await getCollection('pages')).filter((p) => langOf(p) === lang && isPublishable(p)) as PageEntry[];
}

/** Itens do menu do header: páginas com `menu`, na ordem de `menuOrder`. */
export async function getMenu(lang: Lang) {
  const pages = await getPages(lang);
  return pages
    .filter((p) => p.data.menu)
    .sort((a, b) => a.data.menuOrder - b.data.menuOrder)
    .map((p) => ({ label: p.data.menu as string, href: normalizePermalink(p.data.permalink) }));
}

/** Versões do mesmo conteúdo em cada idioma, para hreflang e para o seletor PT/EN. */
export async function getAlternates(entry: Localized): Promise<Partial<Record<Lang, string>>> {
  const key = translationKey(entry);
  const siblings = (await getCollection(entry.collection)).filter((p) => translationKey(p) === key && isPublishable(p));
  return Object.fromEntries(siblings.map((s) => [langOf(s), normalizePermalink(s.data.permalink as string)]));
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
function decodeEntities(s: string) {
  return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, code: string) => {
    if (code[0] === '#') return String.fromCodePoint(code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10));
    return ENTITIES[code] ?? m;
  });
}

/**
 * Texto puro do primeiro bloco do conteúdo renderizado: o `excerpt` do Jekyll
 * (com as aspas tipográficas que o Markdown aplica, igual ao kramdown).
 */
export function excerpt(entry: { rendered?: { html?: string } }) {
  const html = entry.rendered?.html ?? '';
  const first = html.trim().match(/^<(\w+)[^>]*>[\s\S]*?<\/\1>/)?.[0] ?? html.split(/\n\s*\n/)[0] ?? '';
  return decodeEntities(first.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

/** `truncate: 160` do Liquid: corta em 157 caracteres e adiciona "...". */
export function truncate(text: string, max = 160) {
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

/** Meta description igual ao head.html: description → excerpt (só posts) → descrição do site. */
export function metaDescription(entry: Post | PageEntry | MediumEntry, lang: Lang) {
  if (entry.data.description) return entry.data.description.replace(/\s+/g, ' ').trim();
  if (entry.collection === 'posts') return truncate(excerpt(entry));
  return texts(lang).description;
}

/** Tempo de leitura como no post.html: palavras / 265, mínimo 1. */
export function readingTime(body = '') {
  const words = body
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`>\[\]()!-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return { words, minutes: Math.max(1, Math.floor(words / 265)) };
}
