/**
 * OW Market Pulse (24/12/2026): painel compacto no topo da Home, lido no SSR do snapshot do
 * MercadoPoller do collector. Usage: node tests/market_pulse_test.mjs
 * Regras: nada inventado, nada antigo apresentado como atual, nunca "tempo real", nenhum fetch
 * por visitante (zero JS do painel) e o poller do collector continua existindo (dependência protegida).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTE = fs.readFileSync(path.join(RAIZ, 'worker.js'), 'utf8');
const COL = fs.readFileSync(path.join(RAIZ, '..', 'shrill-pond-a915-fix', 'worker.js'), 'utf8');
let RESPOSTA = null; // o que o collector "devolve" em /mercado neste cenário
let chamadasMercado = 0;
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
globalThis.fetch = async (u) => {
  const url = String(u instanceof Request ? u.url : u);
  if (/\/mercado$/.test(url)) { chamadasMercado++; return RESPOSTA ? new Response(JSON.stringify(RESPOSTA), { headers: { 'content-type': 'application/json' } }) : new Response('', { status: 503 }); }
  return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
};
const W = (await import(pathToFileURL(path.join(RAIZ, 'worker.js')).href)).default;
const home = async () => (await W.fetch(new Request('https://ownews.com.br/'), {}, { waitUntil() {} })).text();
const painel = (h) => { const i = h.indexOf('<section class="owp'); return i < 0 ? '' : h.slice(i, h.indexOf('</section>', i) + 10); };

const agora = Date.now();
const item = (id, preco, pct, minAtras) => ({ id, ok: true, preco, variacao_percent: pct, source_timestamp: new Date(agora - minAtras * 60000).toISOString() });
const snap = (macro) => ({ ok: true, snapshot: { atualizado_em: new Date(agora).toISOString(), macro } });
const QUATRO = () => [item('brent', 88.04, -0.464, 20), item('wti', 80.83, -0.566, 20), item('gas_natural', 3.099, -2.578, 20), item('usd_brl', 5.6474, 0.0195, 20), item('ouro', 3647.9, 0.81, 20)];

let ok = 0, falhas = 0;
const test = async (n, f) => { try { await f(); ok++; console.log('  ✓ ' + n); } catch (e) { falhas++; console.log('  ✗ ' + n + ' — ' + e.message); } };
const expect = (c, m) => { if (!c) throw new Error(m || 'falhou'); };

await test('quatro indicadores com valor, variação e direção; só os quatro aprovados', async () => {
  RESPOSTA = snap(QUATRO());
  const p = painel(await home());
  expect(p.includes('OW Market Pulse'), 'sem título');
  for (const t of ['Brent', 'WTI', 'Gás natural', 'Dólar', '88,04', '80,83', '3,099', '5,6474', '▼ −0,46%', '▲ +0,02%', 'owp-dn', 'owp-up']) expect(p.includes(t), 'faltou ' + t);
  expect(!p.includes('Ouro'), 'indicador fora da lista apareceu');
  expect((p.match(/class="owp-i/g) || []).length === 4, 'não são 4 cartões');
});
await test('fonte e horário visíveis; nunca "tempo real" nem "ao vivo"', async () => {
  const p = painel(await home());
  expect(/Cotação de \d\d:\d\d · com atraso · fonte: Yahoo Finance/.test(p), 'rodapé: ' + p.slice(-200));
  expect(!/tempo real|ao vivo/i.test(p), 'promete tempo real');
});
await test('posição: logo abaixo do cabeçalho, antes de Minha Escala; resto da Home na mesma ordem', async () => {
  const h = await home();
  const main = h.indexOf('<main class="container" id="conteudo">'), owp = h.indexOf('<section class="owp'), me = h.indexOf('id="minhaEscalaHome"'), ae = h.indexOf('id="aeroportos"');
  expect(main > 0 && owp > main && me > owp && ae > me, [main, owp, me, ae].join(','));
  expect(h.slice(main, owp).replace(/<style>[\s\S]*?<\/style>/, '').replace(/<main[^>]*>/, '').trim() === '', 'algo entre o cabeçalho e o painel');
});
await test('sem micrográfico quando não há histórico real; com série real, desenha', async () => {
  expect(!painel(await home()).includes('owp-s'), 'gráfico sem histórico');
  const m = QUATRO(); m[0].serie = [87.9, 88.1, 88.3, 88.2, 88.0, 88.04];
  RESPOSTA = snap(m);
  const p = painel(await home());
  expect((p.match(/class="owp-s"/g) || []).length === 1, 'série real não desenhou (ou desenhou demais)');
});
await test('indicador com falha: "—" e "indisponível", sem valor inventado', async () => {
  const m = QUATRO(); m[2] = { id: 'gas_natural', ok: false, erro: 'timeout' };
  RESPOSTA = snap(m);
  const p = painel(await home());
  expect(/Gás natural[\s\S]*?—[\s\S]*?indisponível/.test(p) && !p.includes('3,099'), 'falha mal tratada');
});
await test('variação absurda (≥ 15%) não aparece; o valor continua', async () => {
  const m = QUATRO(); m[0].variacao_percent = 20.99;
  RESPOSTA = snap(m);
  const p = painel(await home());
  expect(p.includes('88,04') && !p.includes('20,99'), 'variação suspeita exibida');
});
await test('cotação de horas atrás: "Última cotação" com o horário, não "Cotação de"', async () => {
  RESPOSTA = snap(QUATRO().map((x) => Object.assign(x, { source_timestamp: new Date(agora - 6 * 3600000).toISOString() })));
  const p = painel(await home());
  expect(p.includes('Última cotação: ') && !p.includes('Cotação de '), p.slice(-200));
});
await test('cotação muito velha (> 5 dias) não é exibida como valor', async () => {
  RESPOSTA = snap(QUATRO().map((x) => Object.assign(x, { source_timestamp: '2021-08-11T02:05:52.000Z' })));
  const p = painel(await home());
  expect(p.includes('Indicadores indisponíveis no momento.') && !p.includes('88,04'), 'dado velho exibido');
});
await test('collector fora: indicação discreta, Home inteira continua', async () => {
  RESPOSTA = null;
  const h = await home();
  expect(painel(h).includes('Indicadores indisponíveis no momento.'), 'sem aviso');
  expect(h.includes('id="minhaEscalaHome"') && h.includes('id="aeroportos"'), 'Home quebrou');
});
await test('uma leitura do snapshot por montagem da Home (cache de borda 5 min) e zero JS no painel', async () => {
  chamadasMercado = 0; RESPOSTA = snap(QUATRO());
  const h = await home();
  expect(chamadasMercado === 1, 'leituras: ' + chamadasMercado);
  expect(!/<script/i.test(painel(h)), 'painel com script');
  expect(!FONTE.includes('carregarMercadoAoVivo'), 'fetch de mercado no navegador voltou');
  expect(/if \(url\.pathname === "\/"\) \{[\s\S]{0,300}respostaCacheada\(request, ctx, 300,/.test(FONTE), 'Home sem cache de borda de 5 min');
});
await test('dependência protegida: MercadoPoller e /mercado continuam no collector', () => {
  expect(COL.includes('export class MercadoPoller') && COL.includes('if (url.pathname === "/mercado")'), 'poller do collector removido');
  for (const t of ['BZ=F', 'CL=F', 'NG=F', 'USDBRL=X']) expect(COL.includes('"' + t + '"'), t + ' saiu do poller');
});

console.log('\n' + ok + ' passaram, ' + falhas + ' falharam');
process.exit(falhas ? 1 : 0);
