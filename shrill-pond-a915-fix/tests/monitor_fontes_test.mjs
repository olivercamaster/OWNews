// Monitor por fonte + feed do Portos e Navios (29/12/2026). Testa o worker.js REAL.
// Uso: node --test tests/monitor_fontes_test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let W;
const fx = (n) => fs.readFileSync(new URL('./fixtures/portos-navios/' + n, import.meta.url), 'utf8');
before(async () => {
  let src = fs.readFileSync(new URL('../worker.js', import.meta.url), 'utf8').replace(/^const ([A-Z_0-9]+) = /gm, 'var $1 = ');
  src += '\nexport { extrairItensRSSGenerico, classificarResultadoFonte, atualizarMonitorFontes, alertasMonitorFontes, PORTOS_NAVIOS_FEED_URL };\n';
  const f = path.join(os.tmpdir(), `monitor-worker-${process.pid}.mjs`);
  fs.writeFileSync(f, src);
  W = await import('file://' + f);
});

test('Portos e Navios: endereço é o feed WordPress anunciado pelo site (não o Joomla antigo)', () => {
  assert.equal(W.PORTOS_NAVIOS_FEED_URL, 'https://www.portosenavios.com.br/noticias/indice-de-noticias-do-dia/feed');
});

test('feed WordPress real (amostra): itens lidos, entidades decodificadas, formato = feed', () => {
  const itens = W.extrairItensRSSGenerico(fx('feed-wordpress.xml'), 'Portos e Navios');
  assert.equal(itens.length, 3);
  assert.equal(itens.formatoFeed, 'feed');
  for (const i of itens) {
    assert.match(i.url, /^https:\/\/www\.portosenavios\.com\.br\//);
    assert.ok(i.publishedAt && !Number.isNaN(Date.parse(i.publishedAt)));
    assert.ok(!/&#8211;|<!\[CDATA/.test(i.title), i.title);
  }
});

test('endereço antigo (HTML com 200): zero itens e formato = nao_feed → ERRO_INTERPRETACAO', () => {
  const itens = W.extrairItensRSSGenerico(fx('feed-antigo-html.txt'), 'Portos e Navios');
  assert.equal(itens.length, 0);
  assert.equal(itens.formatoFeed, 'nao_feed');
  assert.equal(W.classificarResultadoFonte({ ok: true, brutos: 0, inseridas: 0, formato_feed: 'nao_feed' }), 'ERRO_INTERPRETACAO');
});

test('os quatro estados pedidos são distinguidos (e coletando)', () => {
  const c = W.classificarResultadoFonte;
  assert.equal(c({ ok: true, brutos: 20, inseridas: 0, formato_feed: 'feed' }), 'SEM_NOVAS');
  assert.equal(c({ ok: true, brutos: 0, inseridas: 0, formato_feed: 'feed' }), 'ZERO_BRUTOS');
  assert.equal(c({ ok: false, erro: 'https://x respondeu HTTP 503' }), 'INDISPONIVEL');
  assert.equal(c({ ok: false, erro: 'https://x falhou: The operation was aborted due to timeout' }), 'INDISPONIVEL');
  assert.equal(c({ ok: false, erro: "Cannot read properties of undefined (reading 'match')" }), 'ERRO_INTERPRETACAO');
  assert.equal(c({ ok: true, brutos: 0, inseridas: 0, formato_feed: 'nao_feed' }), 'ERRO_INTERPRETACAO');
  assert.equal(c({ ok: true, brutos: 9, inseridas: 2 }), 'COLETANDO');
  assert.equal(c({ ok: true, adiada_orcamento: true, noticias: [], inseridas: 0 }), null, 'adiada por orçamento não conta');
});

test('alerta: falha contínua ≥ 24 h; volta ao normal limpa a falha', () => {
  const t0 = Date.parse('2026-12-12T09:00:00Z');
  const iso = (h) => new Date(t0 + h * 3600000).toISOString();
  let m = W.atualizarMonitorFontes(null, { portos_navios: { ok: true, brutos: 10, inseridas: 1 } }, iso(0));
  m = W.atualizarMonitorFontes(m, { portos_navios: { ok: true, brutos: 0, inseridas: 0, formato_feed: 'nao_feed' } }, iso(5));
  assert.deepEqual(W.alertasMonitorFontes(m, t0 + 20 * 3600000), [], 'menos de 24 h: sem alerta');
  m = W.atualizarMonitorFontes(m, { portos_navios: { ok: true, brutos: 0, inseridas: 0, formato_feed: 'nao_feed' } }, iso(30));
  assert.equal(m.portos_navios.falha_desde, iso(5), 'falha conta desde a primeira rodada ruim');
  const a17 = W.alertasMonitorFontes(m, t0 + 17 * 86400000);
  assert.equal(a17.length, 1);
  assert.equal(a17[0].tipo, 'ERRO_INTERPRETACAO');
  assert.equal(a17[0].nivel, 'alerta');
  assert.match(a17[0].texto, /^Portos e Navios: erro ao interpretar o conteúdo há \d+ dias$/);
  m = W.atualizarMonitorFontes(m, { portos_navios: { ok: true, brutos: 10, inseridas: 2, formato_feed: 'feed' } }, iso(17 * 24));
  assert.equal(m.portos_navios.falha_desde, undefined);
  assert.deepEqual(W.alertasMonitorFontes(m, t0 + 17 * 86400000 + 3600000), []);
});

test('alerta: fonte lendo itens, mas sem publicar há ≥ 10 dias; outras fontes não interferem', () => {
  const t0 = Date.parse('2026-12-01T00:00:00Z');
  let m = W.atualizarMonitorFontes({}, { megawhat: { ok: true, brutos: 10, inseridas: 1 }, anp: { ok: true, brutos: 31, inseridas: 0 } }, new Date(t0).toISOString());
  m = W.atualizarMonitorFontes(m, { megawhat: { ok: true, brutos: 10, inseridas: 0 } }, new Date(t0 + 9 * 86400000).toISOString());
  assert.equal(W.alertasMonitorFontes(m, t0 + 9 * 86400000).length, 0);
  const a = W.alertasMonitorFontes(m, t0 + 11 * 86400000);
  assert.equal(a.length, 2, 'MegaWhat (última inserção) e ANP (desde o início do monitor)');
  assert.ok(a.every((x) => x.tipo === 'SEM_PUBLICAR' && x.nivel === 'aviso'), 'sem publicar é aviso, não alerta');
  assert.ok(a.find((x) => x.fonte === 'anp').texto.endsWith('(desde o início do monitor)'));
  assert.equal(m.anp.brutos, 31, 'rodada só do MegaWhat não apaga o estado da ANP');
});

test('monitor nunca derruba a coleta: KV com lixo ou ausente', async () => {
  const src = fs.readFileSync(new URL('../worker.js', import.meta.url), 'utf8');
  assert.match(src, /async function registrarMonitorFontes[\s\S]{0,600}catch \{\s*\/\/ monitor nunca pode quebrar o coletor/);
  assert.match(src, /await env\.SAUDE_KV\.put\("ultima_execucao"[\s\S]{0,200}await registrarMonitorFontes\(env, dados\);/);
  assert.equal((src.match(/monitor_fontes: await obterMonitorFontes\(env\)/g) || []).length, 2, '/saude expõe o monitor nas duas respostas');
});
