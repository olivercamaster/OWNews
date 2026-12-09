// 09/12/2026 — OE Digital e World Oil (imprensa internacional com RSS aberto). Uso: node --test tests/fontes_novas_test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SRC = fs.readFileSync(new URL('../worker.js', import.meta.url), 'utf8');
const PORTAL = fs.readFileSync(new URL('../../producao-ownews-git/worker.js', import.meta.url), 'utf8');
let W;
before(async () => {
  let src = SRC.replace(/^const ([A-Z_0-9]+) = /gm, 'var $1 = ');
  src += '\nexport { coletarOEDigital, coletarWorldOil, FONTES_IDIOMA_EN, FONTES_INTERNACIONAIS_NOMES, escolherDataEditorial };\n';
  src = src.replace('async function processarNoticiasComDedupe(', 'async function processarNoticiasComDedupe(...a) { return globalThis.__PROC(...a); }\nasync function __procOriginal(');
  const f = path.join(os.tmpdir(), `fontesnovas-${process.pid}.mjs`);
  fs.writeFileSync(f, src);
  W = await import('file://' + f);
});
const env = { SUPABASE_URL: 'https://sb', SUPABASE_SERVICE_ROLE_KEY: 'k' };
const rss = (itens) => '<rss><channel>' + itens.map(([t, u, d]) => `<item><title>${t}</title><link>${u}</link>${d ? `<pubDate>${d}</pubDate>` : ''}<description>x</description></item>`).join('') + '</channel></rss>';

test('pré-filtro: entra ativo offshore / Brasil / empresa do setor; negócio em terra nos EUA não', async () => {
  let recebidos = null;
  globalThis.__PROC = async (_e, fonte, noticias) => { recebidos = { fonte, titulos: noticias.map((n) => n.title) }; return { ok: true }; };
  globalThis.fetch = async () => new Response(rss([
    ["DOF Group Awards Pipe Laying Support Vessel Contracts to Petrobas", 'https://www.oedigital.com/news/1-a', 'Wed, 09 Dec 2026 14:11:31 Z'],
    ["Noble’s Ultra-Deepwater Drillship Lands Two Drilling Jobs in US Gulf", 'https://www.oedigital.com/news/2-b', 'Wed, 09 Dec 2026 12:00:00 Z'],
    ['Ovintiv to acquire CSV Midstream for $1.2bn in all-cash deal', 'https://www.oedigital.com/news/3-c', 'Wed, 09 Dec 2026 11:00:00 Z'],
    ['Iron Horse completes $1.5bn Anadarko asset sale to Howard Energy', 'https://www.oedigital.com/news/4-d', 'Wed, 09 Dec 2026 10:00:00 Z']]), { status: 200 });
  await W.coletarOEDigital(env);
  assert.equal(recebidos.fonte, 'OE Digital');
  assert.deepEqual(recebidos.titulos, ['DOF Group Awards Pipe Laying Support Vessel Contracts to Petrobas', 'Noble’s Ultra-Deepwater Drillship Lands Two Drilling Jobs in US Gulf']);
});

test('World Oil: sem pubDate no RSS, a data vem da URL /news/AAAA/M/D/', async () => {
  let itens = null;
  globalThis.__PROC = async (_e, _f, noticias) => { itens = noticias; return { ok: true }; };
  globalThis.fetch = async () => new Response(rss([["Petrobras deploys SLB's electric intelligent completion in Búzios field", 'https://www.worldoil.com/news/2026/12/9/petrobras-deploys-slb/']]), { status: 200 });
  await W.coletarWorldOil(env);
  assert.equal(itens.length, 1); assert.equal(itens[0].publishedAt, '2026-12-09T12:00:00Z');
});

test('as fontes novas são internacionais em inglês no coletor e no portal (índice, rótulo e fotos via /img)', () => {
  for (const n of ['OE Digital', 'World Oil']) {
    assert.ok(W.FONTES_IDIOMA_EN.has(n) && W.FONTES_INTERNACIONAIS_NOMES.has(n), n);
    for (const lista of ['const FONTES_INTERNACIONAIS = ', 'const FONTES_INTERNACIONAIS_SERVIDOR = ', 'const FONTES_INTERNACIONAIS_EN = ', "'var FONTES_INTERNACIONAIS=[", "'var FONTES_INTERNACIONAIS_B=["]) {
      const linha = PORTAL.slice(PORTAL.indexOf(lista), PORTAL.indexOf('\n', PORTAL.indexOf(lista)));
      assert.ok(linha.includes(n), `${lista} sem ${n}`);
    }
  }
  assert.match(PORTAL, /HOSTS_IMG_PROXY = \/[^\n]*oedigital\\\.com\|worldoil\\\.com/);
  assert.match(SRC, /resultados\.oe_digital = await comSaldoFonte\(env, "oe_digital"/);
  assert.match(SRC, /resultados\.world_oil = await comSaldoFonte\(env, "world_oil"/);
});

test('data: fuso rotulado errado na página (horas cheias, mesmos min:s) → vale o RSS; demais casos, a página', () => {
  assert.equal(W.escolherDataEditorial('2026-12-09T09:11:31.000Z', '2026-12-09T14:11:31.000Z'), '2026-12-09T14:11:31.000Z', 'OE Digital real');
  assert.equal(W.escolherDataEditorial('2026-12-09T09:11:31.000Z', '2026-12-09T09:40:02.000Z'), '2026-12-09T09:11:31.000Z', 'diferença que não é fuso');
  assert.equal(W.escolherDataEditorial('2026-12-08T15:20:10Z', '2026-12-08T12:00:00Z'), '2026-12-08T15:20:10Z', 'RSS sem hora própria (World Oil, URL)');
  assert.equal(W.escolherDataEditorial(null, '2026-12-09T14:11:31Z'), '2026-12-09T14:11:31Z');
  assert.equal(W.escolherDataEditorial('2026-12-09T09:11:31Z', null), '2026-12-09T09:11:31Z');
});
