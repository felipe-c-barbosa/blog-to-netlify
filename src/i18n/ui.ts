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
    heroTitle: 'Um blog sobre <em>Marketing</em>, Produto e Estratégia.',
    heroSub: 'Textos sobre Product Marketing, Go-to-Market, posicionamento e o dia a dia de times de produto em empresas B2B e SaaS.',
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
    authorBio: 'Marketing Manager no Nubank, instrutor de Product Marketing na PM3 e embaixador da Product Marketing Alliance no Brasil.',
    authorMore: 'Mais sobre mim →',
    aboutPath: '/sobre/',
    notFoundTitle: 'Alguma coisa errada aconteceu!',
    notFoundText: 'Desculpa, a URL que era pra estar aqui sumiu. Mas não fique triste: estes são os textos mais recentes.',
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
    heroTitle: 'Writing on <em>Marketing</em>, Product and Strategy.',
    heroSub: 'Notes on Product Marketing, Go-to-Market, positioning and the day-to-day of product teams at B2B and SaaS companies.',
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
    authorBio: 'Marketing Manager at Nubank, Product Marketing instructor at PM3 and Product Marketing Alliance ambassador in Brazil.',
    authorMore: 'More about me →',
    aboutPath: '/en/about/',
    notFoundTitle: 'Something went wrong!',
    notFoundText: 'Sorry, the page that should be here is gone. Here are the latest posts instead.',
  },
} as const;

export const categoryLabel: Record<Lang, Record<string, string>> = {
  'pt-br': { marketing: 'Marketing', produto: 'Produto', business: 'Business' },
  en: { marketing: 'Marketing', produto: 'Product', business: 'Business' },
};

export function t(lang: Lang) {
  return ui[lang];
}

export function formatDate(date: Date, lang: Lang) {
  return date
    .toLocaleDateString(lang === 'en' ? 'en-US' : 'pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .replace('.', '')
    .replace(/ de /g, ' ');
}
