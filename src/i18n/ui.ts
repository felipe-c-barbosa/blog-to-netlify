export const languages = ['pt-br', 'en'] as const;
export type Lang = (typeof languages)[number];
export const defaultLang: Lang = 'pt-br';

export const htmlLang: Record<Lang, string> = { 'pt-br': 'pt-BR', en: 'en' };
export const ogLocale: Record<Lang, string> = { 'pt-br': 'pt_BR', en: 'en_US' };
export const homePath: Record<Lang, string> = { 'pt-br': '/', en: '/en/' };

export const ui = {
  'pt-br': {
    skip: 'Pular para o conteúdo',
    homeAria: 'Felipe Barbosa, página inicial',
    navMain: 'Principal',
    consulting: 'Consultoria',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    theme: 'Tema',
    toggleTheme: 'Alternar tema claro/escuro',
    language: 'Idioma',
    allPosts: 'Todos os textos',
    filterAria: 'Filtrar por categoria',
    all: 'Todos',
    minRead: 'min de leitura',
    empty: 'Nenhum texto nessa categoria por aqui ainda.',
    readOther: 'Read in English',
    onThisPage: 'Neste texto',
    prev: '← Anterior',
    next: 'Próximo →',
    postNav: 'Navegação entre posts',
    authorMore: 'Mais sobre mim →',
    fomPortal: 'Conheça meu lado máquina: felipeomatic.xyz (abre em nova aba)',
    fomPortalHint: 'Conheça meu lado máquina ↗',
    aboutPath: '/sobre/',
    notFoundTitle: 'Alguma coisa errada aconteceu!',
    notFoundText: 'Desculpa, a URL que era pra estar aqui sumiu. Mas não fique triste: estes são os textos mais recentes.',
    pageLabel: 'Página',
    pageOf: 'Página {n} de {total}',
    pagination: 'Paginação',
    newer: 'Mais recentes',
    older: 'Mais antigos',
    categoryTitle: 'Artigos sobre {cat}',
    categoryIntro: 'Aqui você encontrará todos os meus artigos sobre {cat}.',
    search: 'Buscar',
    searchLabel: 'Buscar no blog',
    searchPlaceholder: 'Buscar textos…',
    searchEmpty: 'Nada encontrado para essa busca.',
    searchHint: 'Use ↑ ↓ para navegar e Enter para abrir',
    searchResults: 'resultados',
    searchClose: 'Fechar busca',
    formName: 'Nome',
    formEmail: 'Email',
    formSubmit: 'Enviar',
    formSending: 'Enviando…',
    formSuccess: 'Recebi seu contato, obrigado! Respondo assim que puder.',
    formError: 'Não consegui enviar agora. Tente de novo em instantes ou me chame no LinkedIn.',
    formLegal: 'Uso seu nome e email só para responder ao seu contato. Nada de spam.',
    formHoneypot: 'Não preencha este campo:',
  },
  en: {
    skip: 'Skip to content',
    homeAria: 'Felipe Barbosa, home',
    navMain: 'Main',
    consulting: 'Consulting',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    theme: 'Theme',
    toggleTheme: 'Toggle light/dark theme',
    language: 'Language',
    allPosts: 'All writing',
    filterAria: 'Filter by category',
    all: 'All',
    minRead: 'min read',
    empty: 'No English posts in this category yet.',
    readOther: 'Ler em português',
    onThisPage: 'On this page',
    prev: '← Previous',
    next: 'Next →',
    postNav: 'Post navigation',
    authorMore: 'More about me →',
    fomPortal: 'Meet my machine side: felipeomatic.xyz (opens in a new tab)',
    fomPortalHint: 'Meet my machine side ↗',
    aboutPath: '/en/about/',
    notFoundTitle: 'Something went wrong!',
    notFoundText: 'Sorry, the page that should be here is gone. Here are the latest posts instead.',
    pageLabel: 'Page',
    pageOf: 'Page {n} of {total}',
    pagination: 'Pagination',
    newer: 'Newer',
    older: 'Older',
    categoryTitle: 'Posts about {cat}',
    categoryIntro: 'All my writing about {cat}, in English.',
    search: 'Search',
    searchLabel: 'Search the blog',
    searchPlaceholder: 'Search posts…',
    searchEmpty: 'Nothing found for that search.',
    searchHint: 'Use ↑ ↓ to navigate and Enter to open',
    searchResults: 'results',
    searchClose: 'Close search',
    formName: 'Name',
    formEmail: 'Email',
    formSubmit: 'Send',
    formSending: 'Sending…',
    formSuccess: 'Got it, thanks! I will get back to you soon.',
    formError: 'Could not send right now. Please try again in a moment or reach me on LinkedIn.',
    formLegal: 'I only use your name and email to reply to you. No spam.',
    formHoneypot: 'Leave this field empty:',
  },
} as const;

export const categoryLabel: Record<Lang, Record<string, string>> = {
  'pt-br': { marketing: 'Marketing', produto: 'Produto', business: 'Business' },
  en: { marketing: 'Marketing', produto: 'Product', business: 'Business' },
};

/** Slug das páginas de categoria em cada idioma (PT mantém as URLs atuais). */
export const categorySlug: Record<Lang, Record<string, string>> = {
  'pt-br': { marketing: 'marketing', produto: 'produto', business: 'business' },
  en: { marketing: 'marketing', produto: 'product', business: 'business' },
};
export function categoryPath(lang: Lang, category: string) {
  return `${homePath[lang]}${categorySlug[lang][category]}/`;
}

export const POSTS_PER_PAGE = 10;
/** URL da página N da listagem (como no Jekyll: /page2/, /page3/...). */
export function pagePath(lang: Lang, n: number) {
  return n <= 1 ? homePath[lang] : `${homePath[lang]}page${n}/`;
}

export function t(lang: Lang) {
  return ui[lang];
}

export function formatDate(date: Date, lang: Lang) {
  return date
    .toLocaleDateString(lang === 'en' ? 'en-US' : 'pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .replace('.', '')
    .replace(/ de /g, ' ');
}
