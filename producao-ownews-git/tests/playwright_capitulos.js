#!/usr/bin/env node
/* Identidade dos Capítulos 2.0 — navegador real sobre o Worker local (mesmo servidor do
 * playwright_comunidade.js, com DOs em SQLite de memória). Curtidas aqui são DADOS DE TESTE locais.
 * Uso: node tests/playwright_capitulos.js [pasta-das-capturas]   (fora do run_all: precisa do Chromium) */
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { chromium, devices } = require('playwright');

const SAIDA = process.argv[2] || path.join(require('os').tmpdir(), 'dc-capitulos');
fs.mkdirSync(SAIDA, { recursive: true });
let ok = 0, falhas = 0;
function check(c, m) { if (c) { ok++; console.log('  ✓ ' + m); } else { falhas++; console.log('  ✗ ' + m); } }
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, 'playwright_comunidade.js')], { env: Object.assign({}, process.env, { SO_SERVIDOR: '1' }), stdio: ['ignore', 'pipe', 'ignore'] });
  const BASE = await new Promise((r) => srv.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) r(m[0]); }));
  const browser = await chromium.launch();
  async function contexto(opts, tema) {
    const ctx = await browser.newContext(Object.assign({ userAgent: UA }, opts));
    await ctx.addInitScript((t) => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); if (t === 'light') localStorage.setItem('ownews-tema', 'light'); }, tema);
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|googlesyndication|google-analytics|doubleclick|cloudflareinsights|supabase\.co/, (r) => r.abort());
    return ctx;
  }
  const mobile = devices['iPhone 13'];

  console.log('Coleção /do-conves — sem curtidas ainda (estado real de um site novo)');
  let ctx = await contexto(mobile, 'dark'), p = await ctx.newPage();
  const dcReq = []; p.on('request', (q) => { if (q.url().includes('/api/dc/')) dcReq.push(q.url().replace(BASE, '')); });
  const erros = []; p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(BASE + '/do-conves', { waitUntil: 'load' });
  await p.waitForTimeout(800);
  const nums = await p.$$eval('.dc-cap', (l) => l.map((x) => x.getAttribute('data-n')));
  const N = nums.length, desc = Array.from({ length: N }, (_, i) => String(N - i).padStart(2, '0'));
  check(N >= 7 && nums.join(',') === desc.join(','), 'ordem padrão: mais recente primeiro (' + nums + ')');
  check(dcReq.length === 1 && dcReq[0] === '/api/dc/resumo', 'uma única leitura dos contadores (' + dcReq.join(', ') + ')');
  check((await p.locator('.dc-cap-cont:visible').count()) === 0, 'sem curtidas: nenhum contador "0" aparece');
  check((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1, 'sem rolagem lateral no celular');
  const alvo = await p.locator('.dc-cap-ler').first().boundingBox();
  check(alvo.height >= 44, 'botão LER CAPÍTULO ≥ 44 px (' + Math.round(alvo.height) + ')');
  check(new RegExp('Capítulo ' + desc[0], 'i').test(await p.locator('.dc-cap').first().innerText()) && /capítulo/i.test(await p.locator('.dc-cap-selo').innerText()), 'identificação + selo no capítulo mais recente');
  check(erros.length === 0, 'sem erro de JS');
  await ctx.close();

  // curtidas de TESTE no banco local (cap. 07: 3, cap. 04: 1), por sessões diferentes
  for (const [ep, n] of [['em-2019-eu-quis-abandonar-o-offshore', 3], ['voce-tem-psicologico-para-trabalhar-offshore', 1]]) {
    for (let i = 0; i < n; i++) await fetch(BASE + '/api/dc/curtir', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE, 'User-Agent': UA }, body: JSON.stringify({ ep, sid: 'preview-' + ep.slice(0, 6) + '-' + i, on: true }) });
  }

  console.log('Previews — celular e desktop, escuro e claro');
  for (const [nome, opts] of [['mobile', mobile], ['desktop', { viewport: { width: 1280, height: 900 } }]]) {
    for (const tema of ['dark', 'light']) {
      ctx = await contexto(opts, tema); p = await ctx.newPage();
      await p.goto(BASE + '/do-conves', { waitUntil: 'load' });
      await p.waitForFunction(() => !document.querySelector('[data-ep="em-2019-eu-quis-abandonar-o-offshore"] [data-cont="curtidas"]').hidden, null, { timeout: 10000 }).catch(() => {});
      const c7 = await p.locator('[data-ep="em-2019-eu-quis-abandonar-o-offshore"] [data-cont="curtidas"]').innerText().catch(() => '');
      const visiveis = await p.locator('[data-cont="curtidas"]:visible').count();
      check(c7.trim() === '3' && visiveis === 2, nome + '/' + tema + ': contadores reais só onde há curtida (cap. 07 = ' + c7.trim() + ', visíveis ' + visiveis + ')');
      check((await p.locator('[data-cont="comentarios"]:visible').count()) === 0, nome + '/' + tema + ': comentários desligados → sem contador de comentários');
      if (tema === 'light') check(await p.evaluate(() => document.documentElement.getAttribute('data-theme') === 'light'), nome + ': tema claro aplicado');
      check((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1, nome + '/' + tema + ': sem rolagem lateral');
      await p.screenshot({ path: path.join(SAIDA, nome + '-' + tema + '-colecao-topo.png') });
      if (nome === 'mobile') await p.screenshot({ path: path.join(SAIDA, nome + '-' + tema + '-colecao-inteira.png'), fullPage: true });
      await ctx.close();
    }
  }

  console.log('Ordenação "Desde o primeiro capítulo"');
  ctx = await contexto({ viewport: { width: 1280, height: 900 } }, 'dark'); p = await ctx.newPage();
  await p.goto(BASE + '/do-conves', { waitUntil: 'load' });
  await p.click('text=Desde o primeiro capítulo');
  await p.waitForURL(/ordem=primeiro/);
  const n2 = await p.$$eval('.dc-cap', (l) => l.map((x) => x.getAttribute('data-n')));
  check(n2.join(',') === desc.slice().reverse().join(','), 'do 01 ao ' + desc[0] + ' (' + n2 + ')');
  check((await p.$eval('link[rel=canonical]', (l) => l.href)) === 'https://ownews.com.br/do-conves', 'canonical continua /do-conves');
  await p.screenshot({ path: path.join(SAIDA, 'desktop-dark-desde-o-primeiro.png') });

  console.log('Compartilhar pelo card (desktop sem Web Share → copia o link)');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await p.evaluate(() => { try { delete Navigator.prototype.share; } catch (e) {} });
  await p.locator('[data-ep="voce-tem-psicologico-para-trabalhar-offshore"] .dc-cap-share').click();
  await p.waitForFunction(() => /copiado/.test(document.querySelector('.dc-colecao-status').textContent), null, { timeout: 5000 }).catch(() => {});
  const copiado = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  check(copiado === 'https://ownews.com.br/do-conves/voce-tem-psicologico-para-trabalhar-offshore', 'link canônico do capítulo copiado (' + copiado + ')');
  await ctx.close();

  console.log('Dentro do capítulo — identificação, navegação, comunidade e Stories');
  for (const [nome, opts] of [['mobile', mobile], ['desktop', { viewport: { width: 1280, height: 900 } }]]) {
    ctx = await contexto(opts, 'dark'); p = await ctx.newPage();
    await p.goto(BASE + '/do-conves/voce-tem-psicologico-para-trabalhar-offshore', { waitUntil: 'load' });
    check(/Capítulo 04/i.test(await p.locator('.dc-art .dc-cab .dc-cap-id').innerText()), nome + ': "Capítulo 04 · Vida embarcada" no topo');
    const nav = p.locator('.dc-nav-caps');
    check(/Capítulo 03/i.test(await nav.locator('[rel=prev]').innerText()) && /Capítulo 05/i.test(await nav.locator('[rel=next]').innerText()), nome + ': anterior 03 e próximo 05');
    check((await p.locator('[data-acao="curtir"]').isVisible()) && (await p.locator('[data-acao="stories"]').isVisible()), nome + ': curtir e Stories preservados');
    check(await p.locator('#conversa').isHidden(), nome + ': Conversa de Convés continua desligada');
    await nav.scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(SAIDA, nome + '-capitulo-navegacao.png') });
    await p.screenshot({ path: path.join(SAIDA, nome + '-capitulo-topo.png'), clip: undefined });
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({ path: path.join(SAIDA, nome + '-capitulo-topo.png') });
    if (nome === 'mobile') {
      await nav.locator('[rel=next]').click();
      await p.waitForURL(/seu-amigo-de-embarque/);
      check(/Capítulo 05/i.test(await p.locator('.dc-art .dc-cab .dc-cap-id').innerText()), 'mobile: o "Próximo" leva ao capítulo 05');
    }
    await ctx.close();
  }
  ctx = await contexto(mobile, 'dark'); p = await ctx.newPage();
  await p.goto(BASE + '/do-conves/em-2019-eu-quis-abandonar-o-offshore', { waitUntil: 'load' });
  check((await p.getAttribute('.dc-story', 'data-episodio')) === '07', 'Stories recebe o número permanente 07');
  await p.waitForSelector('#dcStory:not([hidden]) .dc-story-btn');
  await p.click('.dc-story-btn');
  await p.waitForFunction(() => { const z = document.querySelector('[data-acao="zip"]'); return z && !z.disabled; }, null, { timeout: 30000 });
  check((await p.locator('.dc-story-fig').count()) === 5, '5 artes geradas');
  const src = await p.$eval('.dc-story-fig img', (i) => i.src);
  const png = await p.evaluate(async (s) => { const b = new Uint8Array(await (await fetch(s)).arrayBuffer()); let x = ''; for (let i = 0; i < b.length; i += 8192) x += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(x); }, src);
  fs.writeFileSync(path.join(SAIDA, 'stories-capitulo-07-arte1.png'), Buffer.from(png, 'base64'));
  const p1 = await p.goto(BASE + '/do-conves/o-offshore-nao-e-um-morango', { waitUntil: 'load' });
  check(p1.status() === 200 && /primeiro capítulo/i.test(await p.locator('.dc-nav-caps').innerText()), 'capítulo 01: sem "anterior", avisa que é o primeiro');
  await ctx.close();

  await browser.close(); srv.kill();
  console.log('\n' + ok + ' passaram, ' + falhas + ' falharam · capturas em ' + SAIDA);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
