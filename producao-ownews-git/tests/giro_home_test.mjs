/**
 * Giro 24h da Home (25/12/2026, Consolidação 2027) — FUNCIONALIDADE PROTEGIDA.
 * Usage: node tests/giro_home_test.mjs
 * Regras: faixa logo abaixo do cabeçalho e antes do OW Market Pulse; regra selecionarGiroOA (24 h; com
 * menos de 3, completa até 48 h e diz "48H"; acima de 48 h nunca); sem repetição; só OWNews; títulos em
 * português; nenhuma consulta nova (a mesma leitura de notícias da Home); não depende do Offshore Agora;
 * o collector que grava as notícias e o poller do Market Pulse continuam existindo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTE = fs.readFileSync(path.join(RAIZ, 'worker.js'), 'utf8');
const COL = fs.readFileSync(path.join(RAIZ, '..', 'shrill-pond-a915-fix', 'worker.js'), 'utf8');
const COL_CFG = fs.readFileSync(path.join(RAIZ, '..', 'shrill-pond-a915-fix', 'wrangler.jsonc'), 'utf8');
const REAIS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'dados', 'giro_home_artigos.json'), 'utf8'));
let ARTIGOS = []; let falhaArtigos = false; let leiturasArtigos = 0;
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
globalThis.fetch = async (u) => {
  const url = String(u instanceof Request ? u.url : u);
  if (url.includes('/rest/v1/articles')) { leiturasArtigos++; return falhaArtigos ? new Response('', { status: 500 }) : Response.json(ARTIGOS); }
  if (/\/mercado$/.test(url)) return Response.json({ ok: true, snapshot: { macro: [{ id: 'brent', ok: true, preco: 88, variacao_percent: 0.1, source_timestamp: new Date().toISOString() }] } });
  return Response.json([]);
};
const W = (await import(pathToFileURL(path.join(RAIZ, 'worker.js')).href)).default;
const home = async () => { const r = await W.fetch(new Request('https://ownews.com.br/'), {}, { waitUntil() {} }); return [r.status, await r.text()]; };
const giro = (h) => { const i = h.indexOf('<section class="g24"'); return i < 0 ? '' : h.slice(i, h.indexOf('</section>', i) + 10); };
const titulos = (g) => [...g.matchAll(/<\/time><span>([^<]*)<\/span>/g)].map((m) => m[1]);

const agora = Date.now();
const art = (id, titulo, horas, extra) => Object.assign({ id, title: titulo, summary: 'Resumo.', published_at: new Date(agora - horas * 3600000).toISOString(), buddy_source: 'ownews' }, extra || {});

let ok = 0, falhas = 0;
const test = async (n, f) => { try { await f(); ok++; console.log('  ✓ ' + n); } catch (e) { falhas++; console.log('  ✗ ' + n + ' — ' + e.message); } };
const expect = (c, m) => { if (!c) throw new Error(m || 'falhou'); };

await test('posição: logo abaixo do cabeçalho, antes do Market Pulse e de Minha Escala', async () => {
  ARTIGOS = [art('a', 'Petrobras contrata nova sonda', 1), art('b', 'ANP aprova plano de Búzios', 2), art('c', 'Sindicato fecha acordo', 3)];
  const [, h] = await home();
  const main = h.indexOf('<main class="container" id="conteudo">'), g = h.indexOf('<section class="g24"'), p = h.indexOf('<section class="owp'), me = h.indexOf('id="minhaEscalaHome"');
  expect(main > 0 && g > main && p > g && me > p, 'ordem errada: main ' + main + ' giro ' + g + ' pulse ' + p + ' escala ' + me);
  expect(h.slice(main, g).replace(/<style>[\s\S]*?<\/style>/g, '').trim().length === 38, 'há algo entre o cabeçalho e o Giro');
});

await test('janela de 24 h: "GIRO 24H", só matérias de até 24 h, mais nova primeiro, links para a matéria', async () => {
  ARTIGOS = [art('a', 'Primeira', 1), art('b', 'Segunda', 5), art('c', 'Terceira', 20), art('d', 'Velha de 30 h', 30)];
  const g = giro((await home())[1]);
  expect(g.includes('>GIRO 24H<'), 'rótulo');
  expect(JSON.stringify(titulos(g)) === JSON.stringify(['Primeira', 'Segunda', 'Terceira']), 'itens: ' + titulos(g));
  expect(g.includes('href="/noticia?id=a"') && g.includes('href="/noticias"'), 'links');
});

await test('menos de 3 em 24 h: completa até 48 h, diz "GIRO 48H" e mostra a data real; acima de 48 h nunca', async () => {
  ARTIGOS = [art('a', 'Recente', 2), art('b', 'De ontem', 30), art('c', 'Velha demais', 49)];
  const g = giro((await home())[1]);
  expect(g.includes('>GIRO 48H<'), 'rótulo 48H');
  expect(JSON.stringify(titulos(g)) === JSON.stringify(['Recente', 'De ontem']), 'itens: ' + titulos(g));
  expect(/<time datetime="[^"]+">(ontem, |\d\d\/\d\d, )\d\d:\d\d<\/time><span>De ontem/.test(g), 'data real da matéria de 24–48 h');
});

await test('nada em 48 h: sem faixa (nada inventado), Home e Market Pulse seguem', async () => {
  ARTIGOS = [art('a', 'Muito velha', 60)];
  const [st, h] = await home();
  expect(st === 200 && !giro(h) && !h.includes('JS_GIRO') && h.includes('<section class="owp'), 'faixa apareceu vazia ou Home quebrou');
});

await test('sem repetição: mesmo título em duas matérias aparece uma vez; matéria repetida por id também', async () => {
  ARTIGOS = [art('a', 'Petrobras assina contrato da P-88', 1), art('b', 'Petrobras assina contrato da P-88.', 2), art('c', 'Outra', 3), art('c', 'Outra', 3), art('d', 'Mais uma', 4)];
  const t = titulos(giro((await home())[1]));
  expect(JSON.stringify(t) === JSON.stringify(['Petrobras assina contrato da P-88', 'Outra', 'Mais uma']), 'itens: ' + t);
});

await test('só OWNews e só em português; título com HTML é escapado', async () => {
  ARTIGOS = [art('a', 'Fonte externa', 1, { buddy_source: 'externo' }), art('b', 'Petrobras signs a new drilling contract with Transocean for Brazil', 2), art('c', 'Sonda <b>chega</b> a Macaé', 3), art('d', 'Plataforma volta a produzir', 4)];
  const g = giro((await home())[1]);
  expect(!g.includes('Fonte externa') && !g.includes('signs a new'), 'entrou fonte externa ou título em inglês');
  expect(g.includes('Sonda &lt;b&gt;chega&lt;/b&gt; a Macaé'), 'HTML não escapado');
});

await test('relevância: matéria com ligação com o Brasil abre o giro antes da internacional', async () => {
  const [br, intl] = [REAIS.find((x) => /P-79/.test(x.title)), REAIS.find((x) => /Perenco/.test(x.title))];
  ARTIGOS = [Object.assign({}, intl, { published_at: new Date(agora - 1 * 3600000).toISOString() }), Object.assign({}, br, { published_at: new Date(agora - 2 * 3600000).toISOString() }), art('z', 'Terceira', 3)];
  const t = titulos(giro((await home())[1]));
  expect(t[0].includes('P-79') && t.indexOf(t.find((x) => x.includes('Perenco'))) > 0, 'ordem: ' + t);
});

await test('falha ao ler notícias: Home responde sem a faixa, com Market Pulse', async () => {
  falhaArtigos = true; const [st, h] = await home(); falhaArtigos = false;
  expect(st === 200 && !giro(h) && h.includes('<section class="owp'), 'Home quebrou');
});

await test('nenhuma consulta nova: uma leitura de notícias por montagem da Home (a que já existia), cache de 5 min', async () => {
  ARTIGOS = [art('a', 'Um', 1), art('b', 'Dois', 2), art('c', 'Três', 3)];
  leiturasArtigos = 0; await home();
  expect(leiturasArtigos === 1, 'leituras: ' + leiturasArtigos);
  expect(/respostaCacheada\(request, ctx, 300, [^\n]*renderHomeServidor/.test(FONTE), 'Home sem cache de 5 min');
  const js = (FONTE.match(/const JS_GIRO_HOME = ([\s\S]*?)<\/script>';/) || [])[1] || '';
  expect(js && !/fetch|XMLHttpRequest/.test(js), 'o script do Giro busca dados');
});

await test('interação: alterna a cada 6 s, pausa (mouse, foco, toque, aba oculta), botões, movimento reduzido', async () => {
  const js = (FONTE.match(/const JS_GIRO_HOME = ([\s\S]*?)<\/script>';/) || [])[1] || '';
  for (const t of ['6000', 'prefers-reduced-motion: reduce', 'mouseenter', 'focusin', 'touchstart', 'document.hidden', 'data-g24']) expect(js.includes(t), 'faltou ' + t);
  ARTIGOS = [art('a', 'Um', 1), art('b', 'Dois', 2), art('c', 'Três', 3)];
  const g = giro((await home())[1]);
  expect(g.includes('aria-label="Próxima manchete"') && g.includes('aria-label="Manchete anterior"') && (g.match(/<li class="g24-i" hidden>/g) || []).length === 2, 'botões ou itens');
  expect(/@media\(prefers-reduced-motion:reduce\)\{\.g24-i:not\(\[hidden\]\)\{animation:none\}\}/.test(FONTE) && /@media\(max-width:520px\)\{\.g24\{height:56px\}/.test(FONTE), 'CSS de movimento reduzido ou altura fixa no celular');
});

await test('dependências protegidas: Giro independe do Offshore Agora; collector de notícias e poller do Market Pulse ficam', async () => {
  const bloco = FONTE.slice(FONTE.indexOf('function blocoGiroHome'), FONTE.indexOf('const JS_GIRO_HOME'));
  expect(bloco && !/renderOffshoreAgora|oaGiro|offshore-agora/.test(bloco), 'Giro depende do Offshore Agora');
  expect(/^function selecionarGiroOA\(/m.test(FONTE), 'regra selecionarGiroOA sumiu');
  expect(/async scheduled\(/.test(COL) && /"crons":\s*\[/.test(COL_CFG), 'rotinas de notícias do collector sumiram');
  expect(/export class MercadoPoller/.test(COL), 'poller do Market Pulse sumiu');
});

console.log('\nGIRO 24H DA HOME: ' + ok + ' passaram, ' + falhas + ' falharam');
if (falhas) process.exit(1);
