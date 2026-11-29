// Dados fixos do site (antes em _config.yml). Os textos editáveis pelo CMS ficam em src/data/site.yml (src/lib/settings.ts).
export const site = {
  url: 'https://felipebarbosa.me',
  title: 'Felipe Barbosa',
  author: 'Felipe Barbosa',
  // Título da home no Jekyll (head.html, quando a página não tem title)
  homeTitle: {
    'pt-br': 'Felipe Barbosa - Marketing, Produto e Estratégia de Negócios.',
    en: 'Felipe Barbosa - Marketing, Product and Business Strategy.',
  },
  image: 'https://res.cloudinary.com/felipe-barbosa/image/upload/v1677306860/Brand%20Assets/social-image-og-alternative-b.png',
  logo: 'https://res.cloudinary.com/felipe-barbosa/image/upload/v1677279984/Brand%20Assets/felipe_barbosa-logo-icon-alternative.png',
  twitter: 'felipecb_',
  linkedin: 'https://www.linkedin.com/in/felipecardosobarbosa/',
  consulting: 'https://consultoria.felipebarbosa.me',
  sameAs: [
    'https://twitter.com/felipecb_',
    'https://www.linkedin.com/in/felipecardosobarbosa',
    'https://github.com/felipe-c-barbosa',
  ],
} as const;
