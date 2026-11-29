// Abre páginas com embeds e confere GA4 (page_view + eventos de track()), a ausência de Segment e HubSpot e violações de CSP.
// Uso: ONLY=prev PREVIEW=https://... node migration/scripts/live-browser.cjs   (ONLY=prod para produção)
const { chromium } = require('playwright');
const ORIGINS = { prod: 'https://felipebarbosa.me', prev: process.env.PREVIEW ?? 'https://deploy-preview-41--felipebarbosablog.netlify.app' };
const PAGES = ['/', '/en/', '/startups-negocios-politica-sociedade/', '/medium/route-setup-javascript/', '/segura-o-churn/', '/desmistificando-product-led-growth/', '/cursos-growth/', '/miopia-em-marketing-e-posicionamento/', '/links/', '/desconto-curso-pm3/'];
const TRACK = { gtag: /googletagmanager\.com\/gtag\/js/, ga4_hit: /(google-analytics\.com|www\.google\.com)\/g\/collect/, segment: /segment\.(com|io)/, hubspot: /hs-scripts\.com|hubspot\.com|hsappstatic\.net|usemessages\.com/ };
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY } });
  for (const [env, origin] of Object.entries(ORIGINS).filter(([e]) => e === (process.env.ONLY ?? e))) {
    console.log(`\n===== ${env.toUpperCase()} ${origin}`);
    for (const path of PAGES) {
      if (env === 'prod' && path.startsWith('/en/')) continue;
      const ctx = await b.newContext({ ignoreHTTPSErrors: true });
      const p = await ctx.newPage();
      const seen = Object.fromEntries(Object.keys(TRACK).map((k) => [k, 0]));
      const csp = new Set();
      p.on('request', (r) => { for (const [k, re] of Object.entries(TRACK)) if (re.test(r.url())) seen[k]++; });
      p.on('console', (m) => { const t = m.text(); if (/Content Security Policy/i.test(t) && !/app\.netlify\.com/.test(t)) csp.add(t.replace(/\s+/g, ' ').slice(0, 170)); });
      // O GA4 manda o nome do evento como en=... na URL ou no corpo (quando agrupa vários eventos)
      const gaHits = [];
      p.on('request', (r) => { if (TRACK.ga4_hit.test(r.url())) gaHits.push(decodeURIComponent(r.url() + '\n' + (r.postData() ?? ''))); });
      const sent = (name) => gaHits.some((x) => x.includes(`en=${name}`));
      try { await p.goto(origin + path, { waitUntil: 'load', timeout: 45000 }); } catch (e) { console.log(`${path}: ERRO ${e.message.split('\n')[0]}`); await ctx.close(); continue; }
      await p.waitForTimeout(4000);
      let extra = '';
      if (path === '/desconto-curso-pm3/') {
        const link = p.locator('a[onclick*="clicked_desconto"]').first();
        if (await link.count()) { await link.click(); await p.waitForTimeout(7000); extra = ` | clicked_desconto enviado: ${sent('clicked_desconto')}`; }
      }
      if (path === '/links/') {
        await p.evaluate(() => { const a = document.querySelector('.link-card[href^="/"]'); a?.addEventListener('click', (e) => e.preventDefault(), { once: true }); a?.click(); });
        await p.waitForTimeout(7000); // o GA4 agrupa eventos e envia em lote alguns segundos depois
        extra = ` | links_page_click enviado: ${sent('links_page_click')}`;
      }
      const tracked = Object.entries(seen).map(([k, n]) => (['segment', 'hubspot'].includes(k) ? `${k}:${n ? 'AINDA CARREGA' : 'removido'}` : `${k}:${n ? 'ok' : '—'}`)).join(' ');
      console.log(`${path}  ${tracked}${extra}`);
      for (const c of csp) console.log(`   CSP: ${c}`);
      await ctx.close();
    }
  }
  await b.close();
})();
