#!/usr/bin/env node
/* Compartilhar o Do Convés (23/12/2026) — fluxo completo em navegador real, sobre o Worker local
 * (mesmo servidor do playwright_comunidade.js; nunca toca a produção).
 * Feedback de leitor: "tentei compartilhar a sua história de vida ... mas só vem pedaços pequenos".
 * Confere: "história completa" (URL canônica) no início e no fim; WhatsApp, Telegram, Facebook, LinkedIn
 * e copiar link; folha nativa (Android/iOS) recebendo o LINK e não uma arte; "trechos nos Stories"
 * separados (5 artes); barra genérica do portal fora dos capítulos; og:image própria; eventos.
 * Uso: node tests/playwright_compartilhar.js [pasta-das-capturas]   (fora do run_all: precisa do Chromium) */
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { chromium, devices } = require('playwright');

const SAIDA = process.argv[2] || path.join(require('os').tmpdir(), 'dc-compartilhar');
fs.mkdirSync(SAIDA, { recursive: true });
let ok = 0, falhas = 0;
function check(c, m) { if (c) { ok++; console.log('  ✓ ' + m); } else { falhas++; console.log('  ✗ ' + m); } }
const EP = 'em-2019-eu-quis-abandonar-o-offshore';
const CANON = 'https://ownews.com.br/do-conves/' + EP;
const UA_DESK = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

(async () => {
  // PROD=https://ownews.com.br: valida a produção em modo leitura (sem /api/* e sem analytics; eventos só registrados na página).
  const PROD = process.env.PROD || '';
  const srv = PROD ? null : spawn(process.execPath, [path.join(__dirname, 'playwright_comunidade.js')], { env: Object.assign({}, process.env, { SO_SERVIDOR: '1' }), stdio: ['ignore', 'pipe', 'ignore'] });
  const BASE = PROD || await new Promise((r) => srv.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) r(m[0]); }));
  const URL_EP = BASE + '/do-conves/' + EP;
  const browser = await chromium.launch();

  // nativo: simula a folha de compartilhar do sistema e registra exatamente o que o site entrega a ela
  async function contexto(opts, nativo, js) {
    const ctx = await browser.newContext(Object.assign({}, opts, js === false ? { javaScriptEnabled: false } : {}));
    await ctx.addInitScript((temNativo) => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      window.__ev = []; window.__share = [];
      let f = null;
      Object.defineProperty(window, 'ownewsEvento', { configurable: true, get: () => (f ? function (n) { window.__ev.push(n); return f.apply(this, arguments); } : undefined), set: (v) => { f = v; } });
      if (temNativo) {
        navigator.share = (d) => { window.__share.push({ title: d.title, text: d.text, url: d.url, arquivos: d.files ? d.files.length : 0 }); return Promise.resolve(); };
        navigator.canShare = (d) => true;
      } else { try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch (e) {} }
    }, nativo);
    ctx.__externos = [];
    if (PROD) await ctx.route(/\/api\/|googletagmanager|adsbygoogle/, (r) => r.abort());
    await ctx.addInitScript(() => { try { localStorage.setItem('ownews_interno', '1'); } catch (e) {} });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|googlesyndication|google-analytics|doubleclick|cloudflareinsights|supabase\.co|wa\.me|t\.me|facebook\.com|linkedin\.com/, (r) => { ctx.__externos.push(r.request().url()); return r.abort(); });
    return ctx;
  }
  const visivel = (p, s) => p.locator(s).first().isVisible();
  const dentroDaTela = (p, s) => p.$eval(s, (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0; });

  for (const [nome, disp] of [['Android (Pixel 7)', devices['Pixel 7']], ['iOS (iPhone 13)', devices['iPhone 13']]]) {
    console.log(nome + ' — folha nativa do sistema');
    const ctx = await contexto(disp, true); const p = await ctx.newPage();
    const erros = []; p.on('pageerror', (e) => erros.push(e.message));
    await p.goto(URL_EP, { waitUntil: 'load' });
    await p.waitForFunction(() => !document.getElementById('dcInteracao').hidden);
    check(await dentroDaTela(p, '[data-acao="compartilhar-topo"]'), 'topo: "Compartilhar história completa" visível sem rolar');
    const caixa = await p.locator('[data-acao="compartilhar-topo"]').boundingBox();
    check(caixa.height >= 44, 'topo: alvo de toque ≥ 44 px (' + Math.round(caixa.height) + ')');
    if (nome.startsWith('Android')) await p.screenshot({ path: path.join(SAIDA, 'android-topo.png') });
    await p.click('[data-acao="compartilhar-topo"]');
    let s = await p.evaluate(() => window.__share.slice());
    check(s.length === 1 && s[0].url === CANON_P(s) && s[0].arquivos === 0, 'topo → folha nativa recebe o LINK canônico, sem arte (' + JSON.stringify(s[0]) + ')');
    check(/Em 2019, eu quis abandonar o offshore\./.test(s[0].title) && /história completa/i.test(s[0].text), 'título e texto "a história completa"');
    await p.locator('#dcInteracao').scrollIntoViewIfNeeded();
    check(await visivel(p, '#dcShare [data-canal="whatsapp"]'), 'fim: canais à vista (WhatsApp, Telegram, Facebook, LinkedIn, Copiar link)');
    await p.click('[data-acao="compartilhar"]');
    s = await p.evaluate(() => window.__share.slice());
    check(s.length === 2 && s[1].url === CANON && s[1].arquivos === 0, 'fim → folha nativa com o link canônico');
    await p.evaluate(() => scrollBy(0, -120));
    if (nome.startsWith('Android')) await p.screenshot({ path: path.join(SAIDA, 'android-fim.png') });
    // Stories: abrir a galeria, 5 artes; a arte é TRECHO (arquivo), e há atalho para a história completa
    await p.click('.dc-story-btn');
    await p.waitForFunction(() => { const z = document.querySelector('[data-acao="zip"]'); return z && !z.disabled; }, null, { timeout: 30000 });
    check((await p.locator('.dc-story-fig').count()) === 5, 'Stories: 5 artes preservadas');
    check(/trechos/i.test(await p.locator('.dc-story-btn').innerText()) && /trechos/.test(await p.locator('.dc-story-intro').innerText()), 'Stories: nomeado como TRECHOS');
    await p.click('[data-acao="share"]');
    s = await p.evaluate(() => window.__share.slice());
    check(s.length === 3 && s[2].arquivos === 1, 'arte nos Stories continua indo como imagem (fluxo aprovado intacto)');
    await p.locator('.dc-story-completo').scrollIntoViewIfNeeded();
    if (nome.startsWith('Android')) { await p.evaluate(() => scrollBy(0, -260)); await p.screenshot({ path: path.join(SAIDA, 'android-stories.png') }); }
    await p.click('[data-dc-completo]');
    s = await p.evaluate(() => window.__share.slice());
    check(s.length === 4 && s[3].url === CANON && s[3].arquivos === 0, 'atalho na galeria → história completa (link)');
    const ev = await p.evaluate(() => window.__ev.slice());
    check(['dc_share_abrir_topo', 'dc_share_abrir', 'dc_share_abrir_stories', 'dc_share_intencao_nativo', 'dc_share_nativo_concluido', 'do_conves_story_share_a1'].every((e) => ev.includes(e)), 'eventos: ' + ev.filter((e) => /share|stor/.test(e)).join(', '));
    check(await p.locator('.compartilhar-bloco').isHidden(), 'barra genérica "Instagram" do portal fora do capítulo');
    check(!erros.length, 'sem erro de JS ' + erros.join(' | '));
    await ctx.close();
  }
  function CANON_P() { return CANON; }

  console.log('Desktop — sem folha nativa: canais');
  let ctx = await contexto({ viewport: { width: 1280, height: 900 }, userAgent: UA_DESK }, false); let p = await ctx.newPage();
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await p.goto(URL_EP, { waitUntil: 'load' });
  await p.waitForFunction(() => !document.getElementById('dcInteracao').hidden);
  check(await p.locator('#dcShareTopoCanais').isHidden(), 'topo: canais fechados até o clique (não poluem a abertura)');
  await p.click('[data-acao="compartilhar-topo"]');
  check(await visivel(p, '#dcShareTopoCanais [data-canal="linkedin"]') && (await p.getAttribute('[data-acao="compartilhar-topo"]', 'aria-expanded')) === 'true', 'topo: clique mostra os 5 canais (aria-expanded)');
  await p.screenshot({ path: path.join(SAIDA, 'desktop-topo-aberto.png') });
  const hrefs = await p.$$eval('#dcShareTopoCanais a[data-canal]', (as) => as.map((a) => [a.getAttribute('data-canal'), a.href]));
  const enc = encodeURIComponent(CANON);
  check(hrefs.length === 4 && hrefs.every(([, h]) => h.includes(enc)), 'WhatsApp/Telegram/Facebook/LinkedIn: todos com a URL canônica');
  check(hrefs.find((x) => x[0] === 'whatsapp')[1].startsWith('https://wa.me/?text=') && decodeURIComponent(hrefs.find((x) => x[0] === 'whatsapp')[1]).includes('A história completa, no OWNews: ' + CANON), 'WhatsApp: texto + link da história completa');
  const [pop] = await Promise.all([p.waitForEvent('popup'), p.click('#dcShareTopoCanais [data-canal="whatsapp"]')]);
  await pop.waitForLoadState().catch(() => {});
  const wa = ctx.__externos.find((u) => u.startsWith('https://wa.me/'));
  check(!!wa && wa.includes(enc), 'WhatsApp abre em nova aba com o link (' + String(wa).slice(0, 48) + '…)');
  await pop.close();
  await p.click('#dcShareTopoCanais [data-canal="copiar"]');
  await p.waitForFunction(() => /copiado/.test(document.querySelector('#dcShareTopoCanais .dc-share-status').textContent));
  check((await p.evaluate(() => navigator.clipboard.readText())) === CANON, 'Copiar link: área de transferência = URL canônica');
  check(/história completa copiado/.test(await p.locator('#dcShareTopoCanais .dc-share-status').innerText()), 'aviso "Link da história completa copiado."');
  await p.click('[data-acao="compartilhar-topo"]');
  check(await p.locator('#dcShareTopoCanais').isHidden(), 'topo: segundo clique fecha');
  await p.locator('#dcInteracao').scrollIntoViewIfNeeded();
  check(await visivel(p, '#dcShare [data-canal="telegram"]'), 'fim: canais à vista sem clicar');
  await p.evaluate(() => scrollBy(0, -80));
  await p.screenshot({ path: path.join(SAIDA, 'desktop-fim.png') });
  const ev = await p.evaluate(() => window.__ev.slice());
  check(['dc_share_abrir_topo', 'dc_share_intencao_whatsapp', 'compartilhado_whatsapp', 'dc_share_intencao_copiar', 'compartilhado_copiar', 'dc_share_copiado'].every((e) => ev.includes(e)), 'eventos dc_* e do portal (compartilhado_*) registrados');
  check(await p.locator('.compartilhar-bloco').isHidden(), 'barra genérica oculta no capítulo');
  await p.click('[data-acao="stories"]');
  const chegou = await p.waitForFunction(() => { const r = document.getElementById('dcStory').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 8000 }).then(() => true, () => false);
  check(chegou, '"ou trechos nos Stories" leva à galeria');
  // Open Graph: o que o WhatsApp/Telegram/Facebook/LinkedIn leem ao receber o link
  const og = await p.$$eval('meta[property^="og:"],meta[name^="twitter:"]', (m) => Object.fromEntries(m.map((x) => [x.getAttribute('property') || x.getAttribute('name'), x.content])));
  check(og['og:url'] === CANON && /Em 2019, eu quis abandonar o offshore\./.test(og['og:title']) && og['og:description'].length > 60 && og['twitter:card'] === 'summary_large_image', 'Open Graph: URL, título e descrição do capítulo');
  check(/\/img\/do-conves\/og\/em-2019-eu-quis-abandonar-o-offshore\.png\?v=/.test(og['og:image']), 'og:image = imagem de apresentação do capítulo 07');
  const img = await p.request.get(BASE + new URL(og['og:image']).pathname);
  check(img.status() === 200 && /image\/png/.test(img.headers()['content-type'] || ''), 'imagem servida (200, image/png, ' + Math.round((await img.body()).length / 1024) + ' KB)');
  await ctx.close();

  console.log('Sem JavaScript / outras páginas');
  ctx = await contexto({ viewport: { width: 390, height: 844 }, userAgent: UA_DESK }, false, false); p = await ctx.newPage();
  await p.goto(URL_EP, { waitUntil: 'load' });
  check(await visivel(p, '.compartilhar-bloco'), 'sem JS: a barra genérica do portal continua (nunca fica sem compartilhar)');
  await ctx.close();
  ctx = await contexto({ viewport: { width: 1280, height: 900 }, userAgent: UA_DESK }, false); p = await ctx.newPage();
  await p.goto(BASE + '/do-conves', { waitUntil: 'load' });
  check(await visivel(p, '.compartilhar-bloco'), 'fora dos capítulos (/do-conves) a barra genérica segue igual');
  await ctx.close();

  await browser.close(); if (srv) srv.kill();
  console.log('\n' + ok + ' passaram, ' + falhas + ' falharam · capturas em ' + SAIDA);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
