// Desenha o cartão de compartilhamento (1200×630) como SVG e converte para PNG no build.
// O texto vira contorno vetorial (fontkit) com as fontes do site, vindas de @fontsource em node_modules:
// nada é baixado no build e o resultado não depende das fontes instaladas na máquina.
// Mesma técnica usada no felipeomatic.xyz (src/lib/og-render.ts).
import fs from 'node:fs';
import path from 'node:path';
import * as fontkit from 'fontkit';
import { Resvg } from '@resvg/resvg-js';
import { artElements, hexPalette } from './art';
import { OG_HEIGHT, OG_WIDTH, type OgCard } from './og';

type Font = any; // fontkit não publica tipos

/** Cores fixas (o rasterizador não lê as variáveis CSS). Fundo = cor do footer compartilhado. */
const COLORS = {
  bg: '#150140',
  title: '#FFFFFF',
  text: '#CBC2EC',
  muted: '#9C90C9',
  accent: '#F25C05',
  rule: '#3A2780',
};

interface TextStyle { fonts: Font[]; size: number; tracking?: number; fill: string }
interface Fonts { display: Font[]; serif: Font[]; mono: Font[]; brand: Font[] }

let cache: Fonts | undefined;

function loadFont(pkg: string, file: string): Font {
  const created = fontkit.create(fs.readFileSync(path.join(process.cwd(), 'node_modules', '@fontsource', pkg, 'files', file)));
  if (!('layout' in created)) throw new Error(`Esperava uma única fonte em ${pkg}/${file}`);
  return created;
}

/** Cada família é [latin, latin-ext]: o glifo que faltar no primeiro subconjunto vem do segundo. */
function fonts(): Fonts {
  const pair = (pkg: string, weight: number) => ['latin', 'latin-ext'].map((subset) => loadFont(pkg, `${pkg}-${subset}-${weight}-normal.woff`));
  cache ??= {
    display: pair('plus-jakarta-sans', 800),
    brand: pair('plus-jakarta-sans', 700),
    serif: pair('source-serif-4', 400),
    mono: pair('jetbrains-mono', 500),
  };
  return cache;
}

function runs(text: string, list: Font[]) {
  const out: { font: Font; text: string }[] = [];
  for (const char of Array.from(text)) {
    const cp = char.codePointAt(0) ?? 0;
    const font = list.find((f) => f.hasGlyphForCodePoint(cp)) ?? list[0];
    const last = out[out.length - 1];
    if (last && last.font === font) last.text += char;
    else out.push({ font, text: char });
  }
  return out;
}

function layout(text: string, style: TextStyle) {
  const tracking = style.tracking ?? 0;
  const parts: { d: string; x: number; y: number; scale: number }[] = [];
  let cursor = 0;
  for (const run of runs(text, style.fonts)) {
    const scale = style.size / run.font.unitsPerEm;
    const glyphs = run.font.layout(run.text);
    glyphs.glyphs.forEach((glyph: Font, i: number) => {
      const pos = glyphs.positions[i];
      const d = glyph.path.toSVG();
      if (d) parts.push({ d, x: cursor + pos.xOffset * scale, y: -pos.yOffset * scale, scale });
      cursor += pos.xAdvance * scale + tracking;
    });
  }
  return { parts, width: Math.max(0, cursor - tracking) };
}

const measure = (text: string, style: TextStyle) => layout(text, style).width;

function draw(text: string, x: number, baseline: number, style: TextStyle, anchor: 'start' | 'end' = 'start') {
  const { parts, width } = layout(text, style);
  const ox = anchor === 'end' ? x - width : x;
  const paths = parts
    .map((p) => `<path transform="translate(${(ox + p.x).toFixed(2)} ${(baseline + p.y).toFixed(2)}) scale(${p.scale.toFixed(5)} ${(-p.scale).toFixed(5)})" d="${p.d}"/>`)
    .join('');
  return { svg: `<g fill="${style.fill}">${paths}</g>`, width };
}

/** Corta o texto e põe reticências, de preferência no fim de uma palavra. */
function ellipsize(text: string, style: TextStyle, max: number) {
  if (measure(text, style) <= max) return text;
  const chars = Array.from(text);
  for (let len = chars.length - 1; len > 0; len--) {
    let c = chars.slice(0, len).join('');
    const space = c.lastIndexOf(' ');
    if (chars[len] !== ' ' && space > c.length * 0.6) c = c.slice(0, space);
    c = c.replace(/[\s,.;:—–-]+$/u, '');
    if (c && measure(`${c}…`, style) <= max) return `${c}…`;
  }
  return '…';
}

function wrap(text: string, style: TextStyle, max: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate, style) <= max || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function clamp(text: string, style: TextStyle, max: number, maxLines: number) {
  const lines = wrap(text, style, max);
  if (lines.length <= maxLines) return lines.map((l) => ellipsize(l, style, max));
  const kept = lines.slice(0, maxLines - 1);
  kept.push(ellipsize(lines.slice(maxLines - 1).join(' '), style, max));
  return kept;
}

// Geometria: texto à esquerda, arte do post numa faixa à direita.
const ART_W = 400;
const ART_X = OG_WIDTH - ART_W;
const LEFT = 72;
const TEXT_W = ART_X - LEFT - 64;
const TITLE_SIZES = [66, 58, 52, 46];
const TITLE_MAX_LINES = 4;

export function renderOgSvg(card: OgCard): string {
  const f = fonts();
  const labelStyle: TextStyle = { fonts: f.mono, size: 22, tracking: 22 * 0.1, fill: COLORS.accent };
  const langStyle: TextStyle = { fonts: f.mono, size: 18, tracking: 18 * 0.1, fill: COLORS.text };

  // Linha de cima: categoria em laranja + selo do idioma
  const langText = card.lang === 'en' ? 'EN' : 'PT-BR';
  const langW = measure(langText, langStyle);
  const label = draw(ellipsize(card.label.toUpperCase(), labelStyle, TEXT_W - langW - 60), LEFT, 110, labelStyle);
  const badgeX = LEFT + TEXT_W - langW - 24;
  const badge = `<rect x="${badgeX}" y="84" width="${langW + 24}" height="36" rx="18" fill="none" stroke="${COLORS.rule}" stroke-width="2"/>${draw(langText, badgeX + 12, 108, langStyle).svg}`;

  // Título: maior tamanho que caiba em até 4 linhas
  let titleStyle: TextStyle = { fonts: f.display, size: TITLE_SIZES[0], fill: COLORS.title };
  for (const size of TITLE_SIZES) {
    titleStyle = { fonts: f.display, size, tracking: size * -0.02, fill: COLORS.title };
    if (wrap(card.title, titleStyle, TEXT_W).length <= TITLE_MAX_LINES) break;
  }
  const titleLines = clamp(card.title, titleStyle, TEXT_W, TITLE_MAX_LINES);
  const lineH = titleStyle.size * 1.12;
  const titleTop = 168 + titleStyle.size * 0.78;
  const title = titleLines.map((l, i) => draw(l, LEFT, titleTop + i * lineH, titleStyle).svg).join('');
  const titleBottom = titleTop + (titleLines.length - 1) * lineH;

  // Descrição: o que couber entre o título e o rodapé (até 3 linhas)
  const descStyle: TextStyle = { fonts: f.serif, size: 28, fill: COLORS.text };
  const descTop = titleBottom + 62;
  const room = Math.floor((530 - descTop) / 38) + 1;
  const descLines = room > 0 && card.description ? clamp(card.description, descStyle, TEXT_W, Math.min(3, room)) : [];
  const desc = descLines.map((l, i) => draw(l, LEFT, descTop + i * 38, descStyle).svg).join('');

  // Rodapé: nome e domínio
  const brandStyle: TextStyle = { fonts: f.brand, size: 26, fill: COLORS.title };
  const domainStyle: TextStyle = { fonts: f.mono, size: 20, tracking: 1, fill: COLORS.muted };
  const brand = draw('Felipe Barbosa', LEFT, 578, brandStyle);
  const domain = draw('felipebarbosa.me', LEFT + brand.width + 20, 577, domainStyle);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="${COLORS.bg}"/>
  <rect x="${LEFT}" y="60" width="56" height="4" rx="2" fill="${COLORS.accent}"/>
  ${label.svg}
  ${badge}
  ${title}
  ${desc}
  <rect x="${LEFT}" y="532" width="${TEXT_W}" height="2" fill="${COLORS.rule}"/>
  ${brand.svg}
  ${domain.svg}
  <svg x="${ART_X}" y="0" width="${ART_W}" height="${OG_HEIGHT}" viewBox="0 0 ${ART_W} ${OG_HEIGHT}">
    ${artElements({ seed: card.seed, category: card.category, width: ART_W, height: OG_HEIGHT, palette: hexPalette, idPrefix: 'og', iconScale: 0.2 })}
  </svg>
</svg>`;
}

export function renderOgPng(card: OgCard): Uint8Array {
  const resvg = new Resvg(renderOgSvg(card), { fitTo: { mode: 'original' }, font: { loadSystemFonts: false } });
  return new Uint8Array(resvg.render().asPng());
}
