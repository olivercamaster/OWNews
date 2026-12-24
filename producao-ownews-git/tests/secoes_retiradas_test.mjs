/**
 * Seções retiradas do OWNews: as URLs respondem com o código certo, saem do sitemap e
 * não recebem link interno. Usage: node tests/secoes_retiradas_test.mjs
 *
 * 24/12/2026 — PR #20: Glossário, Meus Certificados, Checklist de Embarque, Conversor (410), Cursos (301).
 * 24/12/2026 — Consolidação 2027, PR 1: Quiz Offshore e Mercado Offshore (410).
 * Roda o worker.js local, sem rede: fetch externo devolve lista vazia.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
globalThis.fetch = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
const W = (await import(pathToFileURL(path.join(RAIZ, 'worker.js')).href)).default;
const FONTE = fs.readFileSync(path.join(RAIZ, 'worker.js'), 'utf8');
const env = { SUPABASE_URL: 'x' };
const get = (p) => W.fetch(new Request('https://ownews.com.br' + p, { redirect: 'manual' }), env, { waitUntil() {} });

let ok = 0, falhas = 0;
const test = async (n, f) => { try { await f(); ok++; console.log('  ✓ ' + n); } catch (e) { falhas++; console.log('  ✗ ' + n + ' — ' + e.message); } };
const expect = (c, m) => { if (!c) throw new Error(m || 'falhou'); };

const RETIRADAS_410 = ['/glossario', '/meus-certificados', '/checklist-embarque', '/conversor', '/quiz-offshore', '/mercado'];
const REDIRECIONADAS = { '/cursos': '/guias/cursos-offshore' };
const TODAS = RETIRADAS_410.concat(Object.keys(REDIRECIONADAS));

for (const p of RETIRADAS_410) {
  await test(p + ' → 410, noindex e caminhos úteis (nunca a Home sozinha)', async () => {
    const r = await get(p);
    expect(r.status === 410, 'status ' + r.status);
    expect((r.headers.get('x-robots-tag') || '').includes('noindex'), 'sem noindex');
    const h = await r.text();
    expect(/saiu do OWNews/.test(h), 'sem aviso');
    expect(h.includes('hub-continue'), 'sem links úteis');
  });
}
for (const [de, para] of Object.entries(REDIRECIONADAS)) {
  await test(de + ' → 301 ' + para, async () => {
    const r = await get(de);
    expect(r.status === 301 && (r.headers.get('location') || '').endsWith(para), r.status + ' ' + r.headers.get('location'));
    expect((await get(para)).status === 200, para + ' não responde 200');
  });
}
await test('sitemap não lista nenhuma seção retirada', async () => {
  const sm = await (await get('/sitemap.xml')).text();
  for (const p of TODAS) expect(!sm.includes('ownews.com.br' + p + '<'), p + ' no sitemap');
});
await test('código das páginas retiradas não volta ao pacote', () => {
  for (const f of ['renderGlossario', 'renderMeusCertificados', 'renderChecklistEmbarque', 'renderConversor', 'renderCursosEscolas', 'renderQuizOffshore', 'renderMercadoOffshore', 'carregarMercadoAoVivo', 'QUIZ_JS_VERSAO'])
    expect(!new RegExp('\\b' + f + '\\b').test(FONTE), f + ' voltou');
  expect(!fs.existsSync(path.join(RAIZ, 'public', 'js', 'quiz.js')), 'public/js/quiz.js voltou ao pacote');
});
await test('nenhum link interno para seção retirada (menu, rodapé, Home, notícias e páginas preservadas)', async () => {
  const paginas = ['/', '/noticias', '/minha-escala', '/aeroportos', '/vagas', '/do-conves', '/explica', '/guias', '/central-offshore', '/offshore-agora', '/comece-aqui', '/buscar', '/sobre', '/owbuddy', '/central-do-trabalhador'];
  for (const p of paginas) {
    const r = await get(p);
    expect(r.status === 200, p + ' ' + r.status);
    const h = await r.text();
    for (const b of TODAS) expect(!h.includes('href="' + b + '"') && !h.includes('href="' + b + '?'), 'link para ' + b + ' em ' + p);
  }
  for (const b of TODAS) expect(!FONTE.includes("a('" + b + "'"), 'menu ainda tem ' + b);
});

console.log('\n' + ok + ' passaram, ' + falhas + ' falharam');
process.exit(falhas ? 1 : 0);
