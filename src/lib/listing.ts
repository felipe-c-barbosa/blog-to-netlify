import { POSTS_PER_PAGE, type Lang } from '../i18n/ui';
import { getPosts } from './content';

/** Divide a listagem da home em páginas. O post em destaque aparece só no topo da página 1. */
export async function getListing(lang: Lang) {
  const posts = await getPosts(lang);
  const featured = posts.find((p) => p.data.featured) ?? posts[0];
  const rest = posts.filter((p) => p !== featured);
  const totalPages = Math.max(1, Math.ceil(rest.length / POSTS_PER_PAGE));
  const pageOf = (n: number) => rest.slice((n - 1) * POSTS_PER_PAGE, n * POSTS_PER_PAGE);
  return { featured, totalPages, pageOf };
}
