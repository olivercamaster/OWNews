/**
 * Estabilidade 01 (25/12/2026): cache de borda nas rotas públicas pesadas.
 * Usage: node tests/cache_borda_test.mjs
 * Regras: /noticias, /vagas, /noticia, /do-conves e /do-conves/* (5 min) e /api/buddy/feed (2 min)
 * passam pelo cache de borda; parâmetros de campanha (utm_*, fbclid, gclid...) não criam entrada nova;
 * parâmetros de conteúdo (id, ordem) criam; 404, redirecionamento, erro, POST, outro domínio, resposta
 * degradada e resposta com cookie nunca entram no cache; rotas pessoais/admin não passam pelo cache.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTE = fs.readFileSync(path.join(RAIZ, 'worker.js'), 'utf8');

const guardado = new Map();
globalThis.caches = { default: {
  match: async (req) => { const r = guardado.get(req.url); return r ? r.clone() : undefined; },
  put: async (req, resp) => { guardado.set(req.url, resp.clone()); }
} };
let feedVazio = false; let leituras = 0;
globalThis.fetch = async (u) => {
  const url = String(u instanceof Request ? u.url : u);
  if (url.includes('/rest/v1/articles')) { leituras++; return Response.json(feedVazio ? [] : []); }
  return Response.json([]);
};
const W = (await import(pathToFileURL(path.join(RAIZ, 'worker.js')).href)).default;
const ctx = { waitUntil(p) { return p; } };
const pedir = async (caminho, init) => {
  const r = await W.fetch(new Request('https://ownews.com.br' + caminho, init), {}, ctx);
  await r.text();
  return r;
};
const estado = (r) => r.headers.get('X-OWNews-Cache');
const EP = 'nenhuma-operacao-vale-uma-vida'; // capítulo 09, já publicado

let ok = 0, falhas = 0;
const test = async (n, f) => { try { await f(); ok++; console.log('  ✓ ' + n); } catch (e) { falhas++; console.log('  ✗ ' + n + ' — ' + e.message); } };
const expect = (c, m) => { if (!c) throw new Error(m || 'falhou'); };

await test('capítulo do Do Convés: 1ª visita gera (MISS), 2ª vem do cache (HIT)', async () => {
  expect(EP, 'capítulo de referência não encontrado');
  const a = await pedir('/do-conves/' + EP), b = await pedir('/do-conves/' + EP);
  expect(a.status === 200 && estado(a) === 'MISS', 'primeira: ' + a.status + ' ' + estado(a));
  expect(b.status === 200 && estado(b) === 'HIT', 'segunda: ' + b.status + ' ' + estado(b));
});

await test('parâmetros de campanha (utm_*, fbclid, gclid) não furam o cache', async () => {
  const r = await pedir('/do-conves/' + EP + '?utm_source=whatsapp&utm_medium=social&fbclid=abc123&gclid=x');
  expect(estado(r) === 'HIT', 'esperava HIT, veio ' + estado(r));
  expect(![...guardado.keys()].some((k) => /utm_|fbclid|gclid/.test(k)), 'chave com parâmetro de campanha');
});

await test('parâmetro de conteúdo cria entrada própria (/do-conves?ordem=...)', async () => {
  const a = await pedir('/do-conves'), b = await pedir('/do-conves?ordem=antigos'), c = await pedir('/do-conves?ordem=antigos');
  expect(estado(a) === 'MISS' && estado(b) === 'MISS' && estado(c) === 'HIT', [estado(a), estado(b), estado(c)].join(','));
});

await test('404 e redirecionamento nunca entram no cache', async () => {
  const a = await pedir('/do-conves/capitulo-que-nao-existe'), b = await pedir('/do-conves/capitulo-que-nao-existe');
  expect(a.status === 404 && b.status === 404 && estado(b) !== 'HIT', '404 em cache');
  const r = await pedir('/do-conves/');
  expect(r.status === 301 && !guardado.has('https://ownews.com.br/do-conves/'), 'redirect em cache');
  const n = await pedir('/noticia?id=nao-e-uuid');
  expect(n.status === 404 && !guardado.has('https://ownews.com.br/noticia?id=nao-e-uuid'), 'notícia inválida em cache');
});

await test('/noticias: segunda visita não consulta o banco de novo', async () => {
  const antes = leituras;
  const a = await pedir('/noticias'); const meio = leituras; const b = await pedir('/noticias');
  expect(a.status === 200 && estado(a) === 'MISS' && meio > antes, 'primeira não gerou');
  expect(estado(b) === 'HIT' && leituras === meio, 'segunda consultou o banco');
});

await test('feed do OWBuddy vazio (Supabase fora) não fica no cache', async () => {
  feedVazio = true;
  const a = await pedir('/api/buddy/feed'), b = await pedir('/api/buddy/feed');
  expect(a.status === 200 && estado(a) === 'BYPASS' && estado(b) === 'BYPASS', [estado(a), estado(b)].join(','));
  expect(a.headers.get('Cache-Control') === 'no-store', 'navegador poderia guardar o feed vazio');
  expect(!a.headers.has('X-OWNews-Sem-Cache'), 'marca interna vazou para o cliente');
  const j = JSON.parse(await (await W.fetch(new Request('https://ownews.com.br/api/buddy/feed'), {}, ctx)).text());
  expect(Array.isArray(j.articles) && j.schema_version === 2, 'contrato do feed mudou');
});

await test('POST, outro domínio e rotas fora da lista não passam pelo cache', async () => {
  const p = await W.fetch(new Request('https://ownews.com.br/noticias', { method: 'POST' }), {}, ctx);
  expect(estado(p) === null, 'POST passou pelo cache');
  const o = await W.fetch(new Request('https://ownews-git.example.workers.dev/noticias'), {}, ctx);
  expect(estado(o) === null, 'domínio não oficial passou pelo cache');
  for (const c of ['/command-center', '/minha-escala', '/meu-ownews', '/api/dc/estado?ep=' + EP]) {
    const r = await W.fetch(new Request('https://ownews.com.br' + c), {}, ctx);
    expect(estado(r) === null, c + ' passou pelo cache');
  }
});

await test('salvaguardas no código: cookie e resposta degradada nunca são guardados', async () => {
  expect(/podeGuardar = resposta && resposta\.ok && !resposta\.headers\.has\('Set-Cookie'\) && !resposta\.headers\.has\('X-OWNews-Sem-Cache'\)/.test(FONTE), 'guarda ausente');
  expect(/const respostaFallbackNoticia = new Response\([\s\S]{0,2000}?'X-OWNews-Sem-Cache': '1'/.test(FONTE), 'fallback da notícia sem marca');
  expect(/if \(p === '\/noticias' \|\| p === '\/vagas' \|\| p === '\/noticia' \|\| p === '\/do-conves' \|\| p\.startsWith\('\/do-conves\/'\)\) return 300;/.test(FONTE), 'lista de rotas mudou');
  expect(/if \(p === '\/api\/buddy\/feed'\) return 120;/.test(FONTE), 'TTL do feed mudou');
});

console.log(`\n${ok} ok, ${falhas} falha(s)`);
if (falhas) process.exit(1);
