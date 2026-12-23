#!/usr/bin/env node
/* Do Convés Community 1.0 + Intelligence 1.0 — teste de ponta a ponta num navegador real (Chromium).
 * Sobe o worker.js local com os Durable Objects REAIS (PageViews e DoConvesComunidade) sobre SQLite em memória,
 * serve public/ como os Static Assets, simula só o Supabase (contas de teste) e nunca toca a produção.
 * Uso: node tests/playwright_comunidade.js <pasta-para-screenshots>   (não faz parte do run_all: precisa de Chromium) */
const fs = require('fs');
const path = require('path');
const http = require('http');
const { pathToFileURL } = require('url');
const { DatabaseSync } = require('node:sqlite');
const { chromium, devices } = require('playwright');

const RAIZ = path.join(__dirname, '..');
const SAIDA = process.argv[2] || path.join(require('os').tmpdir(), 'dc-comunidade');
fs.mkdirSync(SAIDA, { recursive: true });
const EP = 'em-2019-eu-quis-abandonar-o-offshore';
let ok = 0, falhas = 0;
function check(c, m) { if (c) { ok++; console.log('  ✓ ' + m); } else { falhas++; console.log('  ✗ ' + m); } }

function estado() {
  const db = new DatabaseSync(':memory:');
  let alarme = null;
  return { db, state: { storage: { sql: { exec(q, ...p) { const st = db.prepare(q); if (/^\s*(select|with|pragma)|returning/i.test(q)) return st.all(...p); st.run(...p); return []; } },
    getAlarm: async () => alarme, setAlarm: async (t) => { alarme = t; }, get: async () => undefined, put: async () => {} }, blockConcurrencyWhile: async (f) => f() } };
}
const USUARIO = { id: '55555555-5555-4555-8555-555555555555', email: 'teste@exemplo.invalid', email_confirmed_at: '2026-12-01T00:00:00Z' };
const TOKEN = 'token-de-teste-confirmado-0000000000';

(async () => {
  const W = await import(pathToFileURL(path.join(RAIZ, 'worker.js')).href);
  const worker = W.default;
  const pvE = estado(), dcE = estado();
  const pv = new W.PageViews(pvE.state, {}), dc = new W.DoConvesComunidade(dcE.state, {});
  const stub = (o) => ({ idFromName: () => 'global', get: () => ({ fetch: (u, i) => o.fetch(u instanceof Request ? u : new Request(u, i)) }) });
  const env = { PAGEVIEWS: stub(pv), DC_COMUNIDADE: stub(dc), CC_PASSWORD: 'senha-local-de-teste', CC_SESSION_SECRET: 'segredo-local-de-teste' };
  // Supabase simulado SÓ no servidor de teste (a validação do token continua no código real).
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = async (u, i) => {
    const url = String(u instanceof Request ? u.url : u);
    if (url.includes('supabase.co/auth/v1/user')) {
      const h = (i && i.headers) || {}; const auth = h.Authorization || h.authorization || '';
      return auth === 'Bearer ' + TOKEN ? new Response(JSON.stringify(USUARIO)) : new Response('{}', { status: 401 });
    }
    if (/^https?:\/\/(?!localhost)/.test(url) && !url.includes('dc.interno') && !url.includes('pageviews.interno')) return new Response('{}', { status: 503 }); // sem rede externa
    return fetchOriginal(u, i);
  };
  const TIPOS = { '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    const arq = path.join(RAIZ, 'public', decodeURIComponent(u.pathname));
    if (arq.startsWith(path.join(RAIZ, 'public')) && /\.[a-z0-9]{2,5}$/i.test(u.pathname) && fs.existsSync(arq) && fs.statSync(arq).isFile()) {
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' }); return res.end(fs.readFileSync(arq));
    }
    const corpo = await new Promise((r) => { const c = []; req.on('data', (x) => c.push(x)); req.on('end', () => r(Buffer.concat(c))); });
    const headers = Object.assign({}, req.headers, { 'cf-connecting-ip': '127.0.0.1' });
    if (process.env.DEBUG && req.url === '/api/evento') console.log('srv evento', corpo.toString().slice(0, 90), req.headers['user-agent'].slice(0, 40));
    let r;
    try { r = await worker.fetch(new Request('http://localhost:' + srv.address().port + req.url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : corpo }), env, { waitUntil() {}, passThroughOnException() {} }); }
    catch (e) { if (process.env.DEBUG) console.log('erro em', req.url, e.message); res.writeHead(500); return res.end(); }
    const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
    res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((r) => srv.listen(0, r));
  const BASE = 'http://localhost:' + srv.address().port;
  if (process.env.SO_SERVIDOR) { console.log(BASE); return; }
  const browser = await chromium.launch();
  const eventos = [];
  async function contexto(opts, { interno = false, tema = 'dark', sessao = null } = {}) {
    // UA de navegador comum: o servidor descarta "HeadlessChrome" como robô (comportamento correto, testado à parte).
    const ctx = await browser.newContext(Object.assign({ colorScheme: tema, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' }, opts));
    await ctx.addInitScript(({ interno, tema, sessao }) => {
      if (!interno) Object.defineProperty(navigator, 'webdriver', { get: () => false });
      try { if (tema === 'light') localStorage.setItem('ownews-tema', 'light'); } catch (e) {}
      if (sessao) localStorage.setItem('ownews_auth_sessao', JSON.stringify(sessao));
    }, { interno, tema, sessao });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|googlesyndication|google-analytics|doubleclick|cloudflareinsights/, (r) => r.abort());
    await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: TOKEN, refresh_token: 'r', expires_in: 3600, user: USUARIO }) }));
    ctx.on('request', (rq) => { if (rq.url().endsWith('/api/evento')) { try { eventos.push(JSON.parse(rq.postData()).name); } catch (e) {} } });
    return ctx;
  }
  const URL_EP = BASE + '/do-conves/' + EP;
  const mobile = devices['iPhone 13'];

  console.log('Fase 1 — curtidas e compartilhamento (iPhone 13, tema escuro)');
  let ctx = await contexto(mobile), p = await ctx.newPage();
  const errosJs = []; p.on('pageerror', (e) => errosJs.push(e.message));
  await p.goto(URL_EP, { waitUntil: 'load' });
  const curtir = p.locator('[data-acao="curtir"]');
  await curtir.waitFor({ state: 'visible' });
  check((await curtir.innerText()).trim() === 'Curtir', 'sem curtidas: só o convite, nunca "0"');
  check(await p.locator('#conversa').isHidden(), 'Conversa de Convés escondida enquanto a flag está desligada');
  const caixa = await curtir.boundingBox();
  check(caixa.height >= 44, 'alvo de toque do coração ≥ 44 px (' + Math.round(caixa.height) + ')');
  await curtir.click();
  await p.waitForFunction(() => document.querySelector('[data-acao="curtir"]').innerText.trim() === '1');
  check((await curtir.getAttribute('aria-pressed')) === 'true', 'curtiu: contador real 1 e aria-pressed');
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelector('[data-acao="curtir"]').innerText.trim() === '1');
  check((await curtir.getAttribute('aria-pressed')) === 'true', 'persistência após recarregar');
  await p.locator('[data-acao="compartilhar"]').click();
  const hrefs = await p.$$eval('#dcShare .dc-share-op[href]', (as) => as.map((a) => a.href));
  check(hrefs.length === 4 && hrefs.every((h) => h.includes(encodeURIComponent('https://ownews.com.br/do-conves/' + EP))), 'WhatsApp/Telegram/Facebook/LinkedIn com a URL canônica');
  const canon = await p.$eval('link[rel=canonical]', (l) => l.href);
  const og = await p.$$eval('meta[property^="og:"]', (m) => m.map((x) => x.getAttribute('property')));
  check(canon === 'https://ownews.com.br/do-conves/' + EP && ['og:title', 'og:description', 'og:url', 'og:image'].every((k) => og.includes(k)), 'canonical + Open Graph completos');
  await p.screenshot({ path: path.join(SAIDA, 'mobile-escuro-barra.png') });
  await p.locator('[data-acao="stories"]').click();
  const naGaleria = await p.waitForFunction(() => { const r = document.querySelector('.dc-story').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 8000 }).then(() => true, () => false);
  check(naGaleria, '"ou trechos nos Stories" leva à galeria das 5 artes');
  check((await p.locator('.dc-story [data-trechos]').count()) + (await p.locator('.dc-story[data-trechos]').count()) >= 1, 'galeria Stories 2.0 presente');
  await curtir.click();
  await p.waitForFunction(() => document.querySelector('[data-acao="curtir"]').innerText.trim() === 'Curtir');
  check((await curtir.getAttribute('aria-pressed')) === 'false', 'descurtir volta ao convite');
  check(!errosJs.length, 'sem erros de JavaScript (' + errosJs.join(' | ') + ')');
  await ctx.close();

  console.log('Fase 2 — Conversa de Convés (flag ligada só no banco de teste)');
  await dc.fetch(new Request('https://dc.interno/adm/flags', { method: 'POST', body: JSON.stringify({ comentarios: true }) }));
  ctx = await contexto(mobile); p = await ctx.newPage();
  await p.goto(URL_EP + '#conversa', { waitUntil: 'load' });
  await p.locator('#conversa').waitFor({ state: 'visible' });
  await p.locator('.dc-vazio').waitFor();
  check((await p.locator('.dc-vazio').innerText()).includes('Seja o primeiro a compartilhar sua experiência.'), 'estado vazio');
  check((await p.locator('.dc-pergunta').innerText()).includes('Você já pensou em deixar o offshore?'), 'pergunta contextual do episódio');
  check((await p.locator('.dc-entrar').innerText()).includes('gratuito') && (await p.locator('.dc-entrar a').getAttribute('href')).startsWith('/minha-escala'), 'sem conta: convite para a conta do Minha Escala (gratuita)');
  await p.locator('#conversa').screenshot({ path: path.join(SAIDA, 'mobile-escuro-conversa-vazia.png') });
  await ctx.close();
  ctx = await contexto(mobile, { sessao: { access_token: TOKEN, refresh_token: 'r', expires_at: Date.now() + 3600000, user: USUARIO } }); p = await ctx.newPage();
  await p.goto(URL_EP + '#conversa', { waitUntil: 'load' });
  await p.locator('.dc-form input').waitFor();
  check(!(await p.content()).includes(USUARIO.email) || !(await p.locator('#conversa').innerText()).includes(USUARIO.email), 'e-mail nunca aparece na conversa');
  await p.fill('.dc-form input', 'Marcos');
  await p.click('.dc-form button[type=submit]');
  await p.locator('.dc-form textarea').waitFor();
  await p.fill('.dc-form textarea', '<img src=x onerror="window.__xss=1"> Em 2019 eu também pensei em sair.');
  await p.click('.dc-form button[type=submit]');
  await p.waitForFunction(() => /aguardando moderação/.test(document.querySelector('.dc-form-status').textContent));
  check((await p.locator('.dc-form-status').innerText()) === 'Seu comentário foi enviado e está aguardando moderação.', 'mensagem exata de moderação');
  await p.locator('.dc-com .dc-pend').waitFor();
  check((await p.locator('.dc-com').count()) === 1 && (await p.locator('.dc-pend').innerText()).includes('só você vê'), 'pendente aparece só para o autor, marcado');
  check(!(await p.evaluate(() => window.__xss)) && (await p.locator('.dc-com-texto img').count()) === 0, 'XSS: HTML do comentário vira texto');
  await p.locator('#conversa').screenshot({ path: path.join(SAIDA, 'mobile-escuro-conversa-pendente.png') });
  await ctx.close();
  ctx = await contexto(mobile); p = await ctx.newPage();
  await p.goto(URL_EP + '#conversa', { waitUntil: 'load' });
  await p.locator('.dc-vazio').waitFor();
  check((await p.locator('.dc-com').count()) === 0, 'outro leitor não vê o pendente');
  await ctx.close();
  const pend = JSON.parse(await (await dc.fetch(new Request('https://dc.interno/adm/lista?status=pendente'))).text());
  await dc.fetch(new Request('https://dc.interno/adm/acao', { method: 'POST', body: JSON.stringify({ ids: pend.itens.map((x) => x.id), acao: 'aprovar' }) }));
  await dc.fetch(new Request('https://dc.interno/adm/resposta', { method: 'POST', body: JSON.stringify({ parent: pend.itens[0].id, ep: EP, texto: 'Obrigado por compartilhar.', autor: 'Oliver Camacam' }) }));
  for (const [nome, opts, tema] of [['mobile-escuro', mobile, 'dark'], ['mobile-claro', mobile, 'light'], ['desktop-escuro', { viewport: { width: 1280, height: 900 } }, 'dark'], ['desktop-claro', { viewport: { width: 1280, height: 900 } }, 'light']]) {
    ctx = await contexto(opts, { tema }); p = await ctx.newPage();
    await p.goto(URL_EP + '#conversa', { waitUntil: 'load' });
    await p.locator('.dc-com').first().waitFor();
    if (nome === 'mobile-escuro') {
      const tot = await p.locator('.dc-conversa-total').innerText(), barra = (await p.locator('[data-n="comentarios"]').innerText()).trim();
      check(tot === '2 comentários' && (await p.locator('.dc-selo').innerText()) === 'Autor do Convés', 'aprovado público + resposta do autor com selo; contador real = ' + tot);
      check(barra === '2', 'barra conta só mensagens aprovadas (leitor + autor): ' + barra);
    }
    if (tema === 'light') check((await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', nome + ': tema claro aplicado');
    const larg = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    check(larg, nome + ': sem rolagem horizontal');
    await p.locator('#dcInteracao').scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(SAIDA, nome + '-interacao.png') });
    await p.locator('#conversa').screenshot({ path: path.join(SAIDA, nome + '-conversa.png') });
    await ctx.close();
  }

  console.log('Intelligence — tempo ativo, conclusão, UTM, interno');
  eventos.length = 0;
  ctx = await contexto({ viewport: { width: 1280, height: 900 } }); p = await ctx.newPage();
  await p.clock.install();
  const respostas = []; p.on('response', async (r) => { if (r.url().endsWith('/api/evento')) respostas.push(r.status() + ':' + (await r.text().catch(() => '?'))); });
  p.on('requestfailed', (r) => { if (r.url().endsWith('/api/evento')) respostas.push('falhou:' + r.failure().errorText); });
  await p.goto(URL_EP + '?utm_source=instagram_offshoreworks&utm_medium=social&utm_campaign=do_conves_ep07&utm_content=arte_3', { waitUntil: 'load' });
  await p.clock.runFor(1000);
  await p.waitForFunction(() => !location.search.includes('utm_'));
  check(eventos.includes('dc_utm_ig_offshoreworks_arte3'), 'campanha UTM registrada (canal + arte 3)');
  check(!p.url().includes('utm_') && (await p.$eval('link[rel=canonical]', (l) => l.href)) === 'https://ownews.com.br/do-conves/' + EP, 'parâmetros removidos da barra; canônica intacta');
  await p.mouse.move(400, 400);
  await p.clock.runFor(60000);
  const parado = await p.evaluate(() => window.__dcMetricas());
  check(parado.ativoS <= 50 && parado.ativoS >= 15, 'tempo ativo para quando o leitor fica parado (> 45 s): ' + parado.ativoS + ' s');
  const alvo = parado.minConclusao;
  const altura = await p.evaluate(() => document.querySelector('.dc-corpo').scrollHeight + innerHeight);
  const passos = Math.ceil((alvo + 30) / 5);
  for (let i = 0; i < passos; i++) { await p.mouse.wheel(0, Math.ceil(altura / passos) + 40); await p.clock.runFor(5000); }
  const m = await p.evaluate(() => window.__dcMetricas());
  await p.clock.runFor(1000); await p.waitForTimeout(300);
  check(m.engajada && eventos.includes('dc_leitura_engajada'), 'leitura engajada (≥ 30 s ativos e ≥ 50%)');
  check(m.concluida && eventos.includes('dc_conclusao_estimada'), 'conclusão estimada (fim + ' + Math.round(alvo) + ' s ativos para ' + m.palavras + ' palavras)');
  check(['dc_ativo_15', 'dc_ativo_30', 'dc_ativo_60', 'dc_leitura_90', 'dc_leitura_100'].every((e) => eventos.includes(e)), 'marcos de tempo ativo e rolagem 90/100');
  check(eventos.filter((e) => e === 'dc_ativo_15').length === 1, 'cada marco é registrado uma vez por carregamento');
  if (process.env.DEBUG) console.log('respostas', respostas.slice(0, 30).join(' '));
  const gravados = pvE.db.prepare("SELECT name, COUNT(*) c FROM events GROUP BY name").all().map((r) => r.name);
  check(gravados.includes('dc_utm_ig_offshoreworks_arte3') && gravados.includes('dc_leitura_engajada'), 'eventos chegam ao PageViews real (' + gravados.join(',') + ' tipos; limite de 20/min por sessão pode descartar excesso)');
  await ctx.close();
  // rolagem rápida até o fim, sem tempo: NÃO é conclusão
  eventos.length = 0;
  ctx = await contexto({ viewport: { width: 1280, height: 900 } }); p = await ctx.newPage();
  await p.goto(URL_EP, { waitUntil: 'load' });
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(1500);
  check(eventos.includes('dc_leitura_100') && !eventos.includes('dc_conclusao_estimada'), 'rolar até o fim sem ler não conta como conclusão');
  await ctx.close();
  eventos.length = 0;
  ctx = await contexto({ viewport: { width: 1280, height: 900 } }, { interno: true }); p = await ctx.newPage();
  await p.goto(URL_EP, { waitUntil: 'load' }); await p.waitForTimeout(500);
  check(eventos.length === 1 && eventos[0] === 'dc_interno_view', 'tráfego interno: só o registro separado (' + eventos.join(',') + ')');
  await ctx.close();

  console.log('Command Center — painel protegido');
  ctx = await contexto({ viewport: { width: 1280, height: 900 } }); p = await ctx.newPage();
  const semLogin = await p.goto(BASE + '/command-center/do-conves');
  check(p.url().includes('/command-center/login'), 'sem sessão: redireciona para o login');
  const api = await p.evaluate(async () => (await fetch('/api/cc/dc/lista')).status);
  check(api === 401, 'API de moderação sem sessão: 401');
  void semLogin;
  await p.fill('input[name=senha]', env.CC_PASSWORD);
  await Promise.all([p.waitForNavigation(), p.click('button[type=submit], input[type=submit]')]);
  await p.goto(BASE + '/command-center/do-conves', { waitUntil: 'load' });
  await p.locator('.kpis').waitFor();
  const txt = await p.locator('main').innerText();
  check(/Carregamentos de página/.test(txt) && /Funil de leitura/.test(txt) && /primeiras 24 h, 72 h e 7 dias/.test(txt), 'painel: indicadores, funil e comparação pós-publicação');
  await p.screenshot({ path: path.join(SAIDA, 'cc-inteligencia.png'), fullPage: true });
  await p.click('[data-aba="relatorio"]'); await p.locator('pre').waitFor();
  check((await p.locator('pre').innerText()).includes('RELATÓRIO DO CONVÉS'), 'relatório editorial gerado por regras');
  await p.screenshot({ path: path.join(SAIDA, 'cc-relatorio.png'), fullPage: true });
  await p.click('[data-aba="utm"]'); await p.locator('code').first().waitFor();
  const link = await p.locator('code').nth(1).innerText();
  check(/\?utm_source=instagram_offshoreworks&utm_medium=social&utm_campaign=do_conves_ep\d\d&utm_content=arte_1$/.test(link), 'gerador UTM padronizado: ' + link);
  await p.click('[data-aba="moderacao"]'); await p.locator('.filtros').waitFor();
  await p.screenshot({ path: path.join(SAIDA, 'cc-moderacao.png'), fullPage: true });
  const painelApi = await p.evaluate(async () => (await fetch('/api/cc/dc/painel?janela=24h')).json());
  const mEp = painelApi.audiencia.atual.m['em-2019-eu-quis-abandonar-o-offshore'] || {};
  check(mEp['u:dc_conclusao_estimada'] >= 1 && mEp['u:dc_leitura_engajada'] >= 1 && mEp['e:dc_utm_ig_offshoreworks_arte3'] >= 1 && painelApi.comunidade.comentarios['em-2019-eu-quis-abandonar-o-offshore'] === 1,
    'painel agrega o que o navegador mediu (conclusão, engajada, UTM, comentário aprovado)');
  const csv = await p.evaluate(async () => { const r = await fetch('/api/cc/dc/csv'); return r.status + ' ' + (await r.text()).split('\n')[0]; });
  check(csv === '200 dia_brasilia,episodio,metrica,valor', 'exportação CSV');
  await ctx.close();

  console.log('Internet de bordo — lenta (≈ satélite) e instável');
  ctx = await contexto(mobile); p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 900, downloadThroughput: 48 * 1024, uploadThroughput: 24 * 1024 });
  const dcReqs = []; p.on('request', (rq) => { if (rq.url().includes('/api/dc/')) dcReqs.push(rq.url().replace(BASE, '')); });
  const t0 = Date.now();
  await p.goto(URL_EP, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const tTexto = Date.now() - t0;
  check(await p.locator('article.dc-art').first().isVisible(), 'texto do episódio legível em rede lenta (' + Math.round(tTexto / 1000) + ' s até o HTML)');
  await p.locator('[data-acao="curtir"]').waitFor({ state: 'visible', timeout: 60000 });
  await p.waitForTimeout(1500);
  check(dcReqs.length === 1 && dcReqs[0].startsWith('/api/dc/estado'), 'na abertura, uma única chamada da comunidade (' + dcReqs.join(', ') + ')');
  await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const antesOff = (await p.locator('[data-acao="curtir"]').innerText()).trim();
  await p.locator('[data-acao="curtir"]').click();
  await p.waitForFunction((a) => document.querySelector('[data-acao="curtir"]').innerText.trim() === a, antesOff, { timeout: 25000 });
  check(/Sem conexão/.test(await p.locator('#dcShare .dc-share-status').innerText()), 'sem sinal: curtida desfeita na tela, com aviso "Sem conexão"');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 900, downloadThroughput: 48 * 1024, uploadThroughput: 24 * 1024 });
  const nReq = dcReqs.length;
  await p.locator('[data-acao="curtir"]').click();
  await p.waitForFunction((a) => { const b = document.querySelector('[data-acao="curtir"]'); return b.getAttribute('aria-pressed') === 'true' && b.innerText.trim() !== a; }, antesOff, { timeout: 30000 });
  await p.waitForTimeout(3000);
  check(dcReqs.length - nReq === 1, 'sinal de volta: botão destravado, 1 toque = 1 requisição, sem novas tentativas automáticas');
  await p.locator('[data-acao="curtir"]').click(); // desfaz (não deixa curtida de teste)
  await p.waitForFunction(() => document.querySelector('[data-acao="curtir"]').getAttribute('aria-pressed') === 'false', null, { timeout: 30000 });
  await ctx.close();

  await browser.close(); srv.close();
  console.log('\n' + ok + ' passaram, ' + falhas + ' falharam · capturas em ' + SAIDA);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
