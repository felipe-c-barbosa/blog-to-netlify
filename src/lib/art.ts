// Arte geométrica gerada a partir do slug e da categoria: sem texto, determinística (o mesmo post
// sempre gera a mesma arte) e na identidade do site (roxo de base, círculo laranja, grade).
// Usada em dois lugares:
//  - destaque da home: SVG inline com cores em variáveis CSS, então acompanha o tema claro/escuro;
//  - imagens de compartilhamento (src/lib/og-render.ts): cores fixas, porque o rasterizador não lê CSS.

export type ArtCategory = 'marketing' | 'produto' | 'business' | 'none';

export interface ArtPalette {
  bgFrom: string; // canto superior esquerdo do gradiente
  bgTo: string; // canto inferior direito
  accent: string; // círculo
  line: string; // grade e padrões
  icon: string; // ícone da categoria
}

/** Cores da arte inline: mesmas variáveis do .featured-art original. */
export const cssPalette: ArtPalette = {
  bgFrom: 'var(--brand)',
  bgTo: 'color-mix(in srgb, var(--brand) 55%, var(--footer))',
  accent: 'var(--accent)',
  line: 'var(--bg)',
  icon: 'var(--bg)',
};

/** Cores fixas para o PNG (valores do tema claro em src/styles/global.css). */
export const hexPalette: ArtPalette = {
  bgFrom: '#3F04BF',
  bgTo: '#2A0380',
  accent: '#F25C05',
  line: '#FFFFFF',
  icon: '#FFFFFF',
};

/** FNV-1a: transforma o slug numa semente estável. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32: gerador pseudoaleatório pequeno e determinístico. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v: number) => Number(v.toFixed(1));
const paint = (prop: 'fill' | 'stroke', color: string) => `${prop}:${color}`;

function pattern(kind: number, w: number, h: number, cell: number, color: string, angle: number) {
  const parts: string[] = [];
  if (kind === 0) {
    // Grade quadrada (a do destaque original)
    for (let x = cell; x < w; x += cell) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}"/>`);
    for (let y = cell; y < h; y += cell) parts.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}"/>`);
    return `<g style="${paint('stroke', color)};stroke-width:1;opacity:.22">${parts.join('')}</g>`;
  }
  if (kind === 1) {
    // Pontos
    for (let x = cell / 2; x < w; x += cell) for (let y = cell / 2; y < h; y += cell) parts.push(`<circle cx="${n(x)}" cy="${n(y)}" r="1.8"/>`);
    return `<g style="${paint('fill', color)};opacity:.32">${parts.join('')}</g>`;
  }
  if (kind === 2) {
    // Linhas diagonais
    const span = w + h;
    for (let d = -h; d < span; d += cell * 0.7) parts.push(`<line x1="${n(d)}" y1="0" x2="${n(d - h * Math.tan(angle))}" y2="${h}"/>`);
    return `<g style="${paint('stroke', color)};stroke-width:1;opacity:.2">${parts.join('')}</g>`;
  }
  // Arcos concêntricos saindo de um canto
  const r0 = cell;
  for (let r = r0; r < Math.hypot(w, h); r += cell) parts.push(`<circle cx="0" cy="${h}" r="${r}"/>`);
  return `<g style="${paint('stroke', color)};stroke-width:1;fill:none;opacity:.22">${parts.join('')}</g>`;
}

/** Ícone geométrico por categoria, desenhado numa caixa de 100×100. */
function icon(category: ArtCategory, color: string) {
  const stroke = `style="${paint('stroke', color)};stroke-width:7;fill:none;stroke-linecap:round;stroke-linejoin:round"`;
  switch (category) {
    case 'marketing': // sinal: ponto e ondas
      return `<circle cx="18" cy="82" r="9" style="${paint('fill', color)}"/>
        <g ${stroke}><path d="M18 52a30 30 0 0 1 30 30"/><path d="M18 26a56 56 0 0 1 56 56"/><path d="M18 2a80 80 0 0 1 80 80" style="opacity:.55"/></g>`;
    case 'produto': // camadas
      return `<g ${stroke}><path d="M50 8 92 30 50 52 8 30Z"/><path d="M8 52l42 22 42-22" style="opacity:.75"/><path d="M8 72l42 22 42-22" style="opacity:.5"/></g>`;
    case 'business': // barras e tendência
      return `<g style="${paint('fill', color)}"><rect x="6" y="64" width="16" height="30" rx="3"/><rect x="32" y="48" width="16" height="46" rx="3" style="opacity:.85"/><rect x="58" y="30" width="16" height="64" rx="3" style="opacity:.7"/></g>
        <path d="M8 42 34 24l22 8L94 6" ${stroke}/>`;
    default: // marca neutra: estrela de quatro pontas
      return `<path d="M50 4C54 38 62 46 96 50 62 54 54 62 50 96 46 62 38 54 4 50 38 46 46 38 50 4Z" style="${paint('fill', color)}"/>`;
  }
}

export interface ArtOptions {
  seed: string;
  category?: ArtCategory;
  width: number;
  height: number;
  palette: ArtPalette;
  /** Prefixo dos ids internos do SVG (precisa ser único quando há mais de uma arte na página). */
  idPrefix?: string;
  /** Tamanho do ícone em relação à altura. */
  iconScale?: number;
}

/** Elementos SVG da arte (sem a tag <svg>), para compor dentro de outro SVG. */
export function artElements({ seed, category = 'none', width: w, height: h, palette, idPrefix = 'art', iconScale = 0.26 }: ArtOptions) {
  const rand = random(hash(`${category}:${seed}`));
  const kind = Math.floor(rand() * 4);
  const cell = [28, 32, 40, 48][Math.floor(rand() * 4)];
  const angle = (rand() * 0.5 + 0.2) * (rand() > 0.5 ? 1 : -1);
  const r = h * (0.13 + rand() * 0.09);
  const cx = w * (0.5 + rand() * 0.34);
  const cy = h * (0.16 + rand() * 0.42);
  const ring = rand() > 0.45;
  const ringR = r * (1.45 + rand() * 0.35);
  const ringDx = (rand() - 0.5) * r * 0.9;
  const ringDy = (rand() - 0.5) * r * 0.9;
  const gradAngle = Math.floor(rand() * 3);
  const size = h * iconScale;
  const pad = Math.min(w, h) * 0.1;
  const id = `${idPrefix}-g`;
  const [x2, y2] = [['1', '1'], ['1', '0.6'], ['0.6', '1']][gradAngle];

  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">
      <stop offset="0" style="stop-color:${palette.bgFrom}"/><stop offset="1" style="stop-color:${palette.bgTo}"/>
    </linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${id})"/>
    ${pattern(kind, w, h, cell, palette.line, angle)}
    ${ring ? `<circle cx="${n(cx + ringDx)}" cy="${n(cy + ringDy)}" r="${n(ringR)}" style="${paint('stroke', palette.accent)};stroke-width:2;fill:none;opacity:.7"/>` : ''}
    <circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" style="${paint('fill', palette.accent)}"/>
    <g transform="translate(${n(pad)} ${n(h - pad - size)}) scale(${n(size / 100 * 1000) / 1000})" style="opacity:.92">${icon(category, palette.icon)}</g>`;
}

/** SVG completo, que preenche o espaço disponível (corta as bordas como object-fit: cover). */
export function artSvg(options: Omit<ArtOptions, 'palette'> & { palette?: ArtPalette }) {
  const { width, height } = options;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${artElements({ palette: cssPalette, ...options })}</svg>`;
}
