// Mesmo conteúdo do robots.txt do Jekyll.
import { site } from '../site.config';

export function GET() {
  const body = `User-agent: *
Allow: /
Disallow: /admin/

# AI / answer-engine crawlers
${['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'Google-Extended', 'CCBot', 'anthropic-ai', 'ClaudeBot', 'Claude-Web', 'PerplexityBot', 'Applebot-Extended', 'meta-externalagent']
  .map((ua) => `User-agent: ${ua}\nAllow: /`)
  .join('\n\n')}

Sitemap: ${site.url}/sitemap.xml
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
