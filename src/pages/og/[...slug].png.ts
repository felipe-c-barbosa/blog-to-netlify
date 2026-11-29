// Gera no build um PNG de compartilhamento por página: /og/<slug>.png (ver src/lib/og.ts).
import type { APIRoute, GetStaticPaths } from 'astro';
import { getOgCards, type OgCard } from '../../lib/og';
import { renderOgPng } from '../../lib/og-render';

export const getStaticPaths: GetStaticPaths = async () =>
  (await getOgCards()).map((card) => ({ params: { slug: card.slug }, props: { card } }));

export const GET: APIRoute = ({ props }) =>
  new Response(renderOgPng((props as { card: OgCard }).card) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
