import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// O Decap grava campos opcionais vazios como `null` (ex.: `image: null`, `last_modified_at: null`).
const emptyToUndefined = (v: unknown) => (v === null || v === '' ? undefined : v);
const optionalDate = z.preprocess(emptyToUndefined, z.coerce.date().optional());

// Jekyll aceita `redirect_from` como string ou lista.
const stringList = z
  .preprocess(emptyToUndefined, z.union([z.string(), z.array(z.string())]).optional())
  .transform((v) => (v == null ? [] : Array.isArray(v) ? v : [v]));

// O Decap sempre grava o arquivo de cada idioma, mesmo sem tradução: o arquivo EN de um post não
// traduzido sai sem título/permalink. Por isso eles são opcionais no schema; src/lib/content.ts
// ignora versões sem tradução e exige os dois campos no idioma padrão (pt-br).
const translatable = z.preprocess(emptyToUndefined, z.string().trim().optional()).transform((v) => v || undefined);
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalBool = z.preprocess(emptyToUndefined, z.boolean().default(false));
const optionalEnum = <T extends [string, ...string[]]>(values: T) => z.preprocess(emptyToUndefined, z.enum(values).optional());

/**
 * Posts: src/content/posts/<idioma>/AAAA-MM-DD-slug.md
 * O mesmo nome de arquivo em pt-br/ e en/ liga as duas versões (modelo "multiple_folders" do Decap).
 * A data vem do campo `date` ou, como no Jekyll, do nome do arquivo.
 */
const posts = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/posts' }),
  schema: z.object({
    title: translatable,
    permalink: translatable,
    categories: z.enum(['marketing', 'produto', 'business']),
    description: translatable,
    author: z.string().default('Felipe Barbosa'),
    date: optionalDate,
    last_modified_at: optionalDate,
    featured: optionalBool,
    draft: optionalBool,
    image: translatable,
    canonical: optionalUrl,
    redirect_from: stringList,
  }),
});

/** Artigos antigos do Medium: datados, mas renderizados como página e com canonical para o Medium. */
const medium = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/medium' }),
  schema: z.object({
    title: z.string(),
    permalink: z.string(),
    author: z.string().default('Felipe Barbosa'),
    date: optionalDate,
    description: translatable,
    canonical: optionalUrl,
    redirect_from: stringList,
  }),
});

/** Páginas: src/content/pages/<idioma>/nome.md */
const pages = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/pages' }),
  schema: z.object({
    title: translatable,
    permalink: translatable,
    description: translatable,
    menu: translatable,
    menuOrder: z.preprocess(emptyToUndefined, z.number().default(99)),
    // Páginas com conteúdo gerado: "category" lista os posts de `category`; "links" renderiza src/data/links.yml;
    // "contact" mostra o formulário de contato (Netlify Forms, src/components/ContactForm.astro)
    template: optionalEnum(['category', 'links', 'contact']),
    category: optionalEnum(['marketing', 'produto', 'business']),
    draft: optionalBool,
    image: translatable,
    redirect_from: stringList,
  }),
});

export const collections = { posts, medium, pages };
