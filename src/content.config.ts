import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Jekyll aceita `redirect_from` como string ou lista.
const stringList = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v == null ? [] : Array.isArray(v) ? v : [v]));

const optionalDate = z.coerce.date().optional();

/**
 * Posts: src/content/posts/<idioma>/AAAA-MM-DD-slug.md
 * O mesmo nome de arquivo em pt-br/ e en/ liga as duas versões (modelo "multiple_folders" do Decap).
 * A data vem do campo `date` ou, como no Jekyll, do nome do arquivo.
 */
const posts = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    permalink: z.string(),
    categories: z.enum(['marketing', 'produto', 'business']),
    description: z.string().optional(),
    author: z.string().default('Felipe Barbosa'),
    date: optionalDate,
    last_modified_at: optionalDate,
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    image: z.string().optional(),
    canonical: z.string().url().optional(),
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
    description: z.string().optional(),
    canonical: z.string().url().optional(),
    redirect_from: stringList,
  }),
});

/** Páginas: src/content/pages/<idioma>/nome.md */
const pages = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    permalink: z.string(),
    description: z.string().optional(),
    menu: z.string().optional(),
    menuOrder: z.number().default(99),
    // Páginas com conteúdo gerado: "category" lista os posts de `category`; "links" renderiza src/data/links.yml
    template: z.enum(['category', 'links']).optional(),
    category: z.enum(['marketing', 'produto', 'business']).optional(),
    draft: z.boolean().default(false),
    image: z.string().optional(),
    redirect_from: stringList,
  }),
});

export const collections = { posts, medium, pages };
