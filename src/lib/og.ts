// Imagens de compartilhamento (Open Graph / X) geradas no build, uma por página, em PT e EN.
// A rota src/pages/og/[...slug].png.ts gera os PNGs; o SEO.astro aponta og:image para eles.
// Uma "Imagem de capa" preenchida no CMS continua tendo prioridade sobre a imagem gerada.
import { getCollection } from 'astro:content';
import { categoryLabel, categoryPath, homePath, languages, t, type Lang } from '../i18n/ui';
import { texts } from './settings';
import { getPages, getPosts, langOf, metaDescription, normalizePermalink, translationKey } from './content';
import { site } from '../site.config';
import type { ArtCategory } from './art';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export interface OgCard {
  slug: string; // caminho do PNG em /og/, sem a extensão
  path: string; // URL da página
  lang: Lang;
  label: string; // categoria ou tipo de página (linha de cima)
  title: string;
  description: string;
  category: ArtCategory;
  seed: string; // semente da arte: igual em PT e EN, para o mesmo post ter a mesma arte nos dois idiomas
}

/**
 * Página → nome da imagem: "/" → "index", "/en/" → "en", "/sobre/" → "sobre",
 * "/product-marketing/vagas.html" → "product-marketing/vagas". As páginas /pageN/ da listagem
 * e a 404 usam a imagem da home do idioma.
 */
export function ogSlug(path: string): string {
  let p = path.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '');
  if (p === '404') p = '';
  p = p.replace(/^(en\/)?page\d+$/, (_, en) => (en ? 'en' : ''));
  return p === '' ? 'index' : p;
}

export function ogImageUrl(path: string) {
  return `${site.url}/og/${ogSlug(path)}.png`;
}

const asCategory = (c?: string): ArtCategory => (c === 'marketing' || c === 'produto' || c === 'business' ? c : 'none');

/** Todas as páginas que recebem imagem, com os mesmos título e descrição usados nas meta tags. */
export async function getOgCards(): Promise<OgCard[]> {
  const cards: OgCard[] = [];
  const add = (card: Omit<OgCard, 'slug'>) => cards.push({ ...card, slug: ogSlug(card.path) });

  for (const lang of languages) {
    const s = t(lang);
    add({ path: homePath[lang], lang, label: 'Blog', title: site.homeTitle[lang].replace(/^Felipe Barbosa - /, ''), description: texts(lang).description, category: 'none', seed: 'home' });

    for (const post of await getPosts(lang)) {
      const category = asCategory(post.data.categories);
      add({ path: normalizePermalink(post.data.permalink), lang, label: categoryLabel[lang][post.data.categories] ?? 'Blog', title: post.data.title, description: metaDescription(post, lang), category, seed: translationKey(post) });
    }

    for (const page of await getPages(lang)) {
      const category = page.data.template === 'category' ? asCategory(page.data.category) : 'none';
      add({ path: normalizePermalink(page.data.permalink), lang, label: page.data.menu ?? (category !== 'none' ? categoryLabel[lang][category] : site.title), title: page.data.title, description: metaDescription(page, lang), category, seed: category !== 'none' ? `category:${category}` : translationKey(page) });
    }

    if (lang === 'en') {
      for (const category of ['marketing', 'produto', 'business'] as const) {
        const label = categoryLabel.en[category];
        add({ path: categoryPath('en', category), lang, label, title: s.categoryTitle.replace('{cat}', label), description: s.categoryIntro.replace('{cat}', label), category, seed: `category:${category}` });
      }
    }
  }

  for (const entry of await getCollection('medium')) {
    const lang = langOf(entry);
    add({ path: normalizePermalink(entry.data.permalink), lang, label: 'Medium', title: entry.data.title, description: metaDescription(entry, lang), category: 'none', seed: entry.id });
  }

  const seen = new Map<string, string>();
  for (const card of cards) {
    if (seen.has(card.slug)) throw new Error(`Imagem de compartilhamento duplicada "${card.slug}": ${seen.get(card.slug)} e ${card.path}`);
    seen.set(card.slug, card.path);
  }
  return cards;
}
