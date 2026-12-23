// Smoke test de produção — SOMENTE LEITURA. Bloqueia /api/* e analytics (não polui métricas,
// não curte, não comenta). Uso: node smoke_prod.js [fase]   fase: base | qf1 | comunidade
const { chromium, devices } = require('playwright');
const BASE = 'https://ownews.com.br';
const FASE = process.argv[2] || 'base';
let ok = 0, falhas = 0; const notas = [];
function check(c, m) { if (c) { ok++; console.log('  ✓ ' + m); } else { falhas++; console.log('  ✗ ' + m); notas.push(m); } }

(async () => {
  const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
  const get = (u, o) => fetch(BASE + u, Object.assign({ redirect: 'manual', headers: { 'User-Agent': UA } }, o || {}));

  console.log('HTTP — status, canonical, noindex, sitemaps, redirecionamentos');
  const paginas = ['/', '/minha-escala', '/aeroportos', '/vagas', '/radar-offshore', '/radar-offshore/campos/buzios', '/carreiras', '/noticias', '/do-conves',
    '/do-conves/em-2019-eu-quis-abandonar-o-offshore', '/privacidade', '/termos-de-uso', '/correcoes'];
  for (const p of ['/excluir-conta']) { const r = await get(p); check(r.status === 200 && /noindex/.test(r.headers.get('x-robots-tag') || ''), p + ' → 200 e noindex (página utilitária)'); }
  for (const p of paginas) {
    const r = await get(p); const h = await r.text();
    const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    const robots = (h.match(/<meta name="robots" content="([^"]+)"/) || [])[1] || r.headers.get('x-robots-tag') || '';
    check(r.status === 200 && h.length > 3000 && !/noindex/i.test(robots), p + ' → ' + r.status + ', ' + h.length + ' B, canonical ' + (canon || '—'));
  }
  const sm = await (await get('/sitemap.xml')).text(), smr = await (await get('/radar-offshore/sitemap.xml')).text();
  const nSm = (sm.match(/<loc>/g) || []).length, nSmr = (smr.match(/<loc>/g) || []).length;
  check(nSm > 100 && nSmr > 100, 'sitemaps: ' + nSm + ' + ' + nSmr + ' URLs');
  check(sm.includes('/do-conves/em-2019-eu-quis-abandonar-o-offshore'), 'sitemap inclui o Do Convés ep. 07');
  const rob = await (await get('/robots.txt')).text();
  check(/Sitemap: https:\/\/ownews\.com\.br\/sitemap\.xml/.test(rob) && /Disallow: \/command-center/.test(rob), 'robots.txt com sitemap e /command-center fora');
  const cc = await get('/command-center');
  check([301, 302, 303].includes(cc.status) || cc.status === 200 && /senha/i.test(await cc.text()), 'Command Center exige login (' + cc.status + ')');
  const lg = await get('/noticia?id=00000000-0000-4000-8000-000000000000');
  check(lg.status === 404 || lg.status === 410 || lg.status === 301 || lg.status === 200, 'notícia inexistente não quebra (' + lg.status + ')');
  const red = await get('/radar'); check([200, 301, 302, 308].includes(red.status), '/radar responde (' + red.status + (red.headers.get('location') ? ' → ' + red.headers.get('location') : '') + ')');
  if (FASE !== 'base') {
    const d = await get('/noticia?id=91566f57-a883-467e-b0de-0d13d7ad034d');
    check(d.status === 301 && /99b0b760/.test(d.headers.get('location') || ''), 'QF1: duplicata → 301 para a canônica (' + d.status + ')');
    const ni = await (await get('/radar-offshore/campos/buzios')).text();
    check(/1,1\d milhão de barris\/dia/.test(ni), 'Radar: Búzios mostra o total da jazida');
    check(!sm.includes('/quiz-offshore') && !sm.includes('/central-offshore'), 'QF1: quiz/central fora do sitemap');
  }
  if (FASE === 'comunidade') {
    const ccdc = await get('/command-center/do-conves');
    check(ccdc.status === 302, 'CC Do Convés sem sessão → 302 (' + ccdc.status + ')');
    const api = await get('/api/cc/dc/painel?janela=7d');
    check(api.status === 401, 'API do painel sem sessão → 401 (' + api.status + ')');
    const ep = await (await get('/do-conves/em-2019-eu-quis-abandonar-o-offshore')).text();
    check(ep.includes('id="dcInteracao"') && ep.includes('do-conves-comunidade.js'), 'barra de interação presente no episódio');
    const est = await get('/api/dc/estado?ep=em-2019-eu-quis-abandonar-o-offshore');
    const e = await est.json();
    check(est.status === 200 && e.flags && e.flags.curtidas === true && e.flags.comentarios === false, 'flags reais: curtidas ON, comentários OFF (' + JSON.stringify(e.flags) + ')');
    const out = await get('/api/dc/curtir', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: '{}' });
    check(out.status === 403, 'POST de outro site recusado (' + out.status + ')');
    const ex = await get('/excluir-conta'); const exh = await ex.text();
    check(/Conversa de Conv/.test(exh), '/excluir-conta informa que a Conversa é apagada junto');
  }

  console.log('Navegador — mobile e desktop, erros de JS, Do Convés (sem /api/*)');
  const browser = await chromium.launch();
  for (const [nome, opts] of [['iPhone 13', devices['iPhone 13']], ['desktop', { viewport: { width: 1366, height: 900 }, userAgent: UA }]]) {
    const ctx = await browser.newContext(opts);
    await ctx.addInitScript(() => { try { localStorage.setItem('ownews_interno', '1'); } catch (e) {} });
    await ctx.route(/\/api\/|googlesyndication|google-analytics|googletagmanager|doubleclick|cloudflareinsights/, (r) => r.abort());
    for (const p of ['/', '/minha-escala', '/aeroportos', '/vagas', '/radar-offshore', '/carreiras', '/noticias', '/do-conves/em-2019-eu-quis-abandonar-o-offshore']) {
      const pg = await ctx.newPage(); const erros = [];
      pg.on('pageerror', (e) => erros.push(e.message));
      const r = await pg.goto(BASE + p, { waitUntil: 'load', timeout: 60000 });
      const larg = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(r.status() === 200 && erros.length === 0 && larg <= 1, nome + ' ' + p + ' — ' + r.status() + (erros.length ? ' ERROS: ' + erros.join(' | ').slice(0, 200) : '') + (larg > 1 ? ' rolagem lateral ' + larg + 'px' : ''));
      if (p.startsWith('/do-conves/')) {
        await pg.waitForSelector('#dcStory:not([hidden]) .dc-story-btn', { timeout: 30000 });
        await pg.click('.dc-story-btn');
        await pg.waitForFunction(() => { const z = document.querySelector('[data-acao="zip"]'); return z && !z.disabled; }, null, { timeout: 45000 }).catch(() => null);
        const artes = await pg.locator('.dc-story-fig').count();
        check(artes === 5, nome + ': galeria com 5 artes (' + artes + ')');
        const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 20000 }).catch(() => null), pg.click('[data-acao="baixar"]').catch(() => null)]);
        check(!!dl && /\.png$/i.test(dl.suggestedFilename()), nome + ': download PNG da arte (' + (dl ? dl.suggestedFilename() : 'nenhum') + ')');
        const [zip] = await Promise.all([pg.waitForEvent('download', { timeout: 30000 }).catch(() => null), pg.click('[data-acao="zip"]').catch(() => null)]);
        check(!!zip && /\.zip$/i.test(zip.suggestedFilename()), nome + ': download ZIP das 5 artes (' + (zip ? zip.suggestedFilename() : 'nenhum') + ')');
      }
      await pg.close();
    }
    await ctx.close();
  }
  await browser.close();
  console.log('\n' + ok + ' passaram, ' + falhas + ' falharam' + (notas.length ? '\nFALHAS:\n- ' + notas.join('\n- ') : ''));
  process.exit(falhas ? 1 : 0);
})();
