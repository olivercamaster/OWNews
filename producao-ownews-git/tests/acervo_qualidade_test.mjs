#!/usr/bin/env node
/* Quality First 1.0 (21/12/2026) — decisões sobre o acervo: 301 sem cadeia nem laço, noindex editorial
 * revisado, desfechos que apontam para páginas no índice, títulos corrigidos só na exibição, sitemap sem
 * as 4 páginas de painel e régua única de ligação com o Brasil (acervo/triagem.js).
 * Uso: node tests/acervo_qualidade_test.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const W = fs.readFileSync(path.join(DIR, '..', 'worker.js'), 'utf8');
const Q = await import(pathToFileURL(path.join(DIR, '..', 'acervo', 'qualidade.js')).href);
const T = await import(pathToFileURL(path.join(DIR, '..', 'acervo', 'triagem.js')).href);

let pass = 0, fail = 0;
function test(nome, fn) {
  try { fn(); pass++; console.log('  ✓ ' + nome); }
  catch (e) { fail++; console.log('  ✗ ' + nome + '\n      ' + e.message); }
}
function expect(c, msg) { if (!c) throw new Error(msg || 'falhou'); }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const ini = W.indexOf('const DUPLICATAS_CONFIRMADAS = {');
const DUP = {};
for (const m of W.slice(ini, W.indexOf('\n};', ini)).matchAll(/'([0-9a-f-]{36})':\s*'([0-9a-f-]{36})'/g)) DUP[m[1]] = m[2];

test('301: toda duplicata aponta para canônica que não é duplicata (sem cadeia, sem laço)', () => {
  expect(Object.keys(DUP).length >= 15, 'mapa curto: ' + Object.keys(DUP).length);
  for (const [de, para] of Object.entries(DUP)) {
    expect(UUID.test(de) && UUID.test(para), 'id inválido ' + de);
    expect(de !== para, 'laço ' + de);
    expect(!DUP[para], 'cadeia ' + de + ' → ' + para + ' → ' + DUP[para]);
    expect(!Q.NOINDEX_EDITORIAL[para], 'canônica em noindex editorial: ' + para);
  }
});
test('301: as 15 duplicatas da auditoria de 21/12 estão no mapa', () => {
  ['91566f57', '640cde1c', '5c893a27', 'b4901132', '55012806', '7029d682', 'b0e545bd', '2b6c1ecf', 'c046b024', 'b5f34267', 'f5fc867d', '1a44bf05', '52a8afe6', 'f49ca8fa', 'fc251c1f']
    .forEach((p) => expect(Object.keys(DUP).some((k) => k.startsWith(p)), 'falta ' + p));
});
test('rota /noticia responde 301 para a canônica da duplicata', () => {
  expect(W.includes("const canonicaDuplicata = DUPLICATAS_CONFIRMADAS[id.toLowerCase()];") && W.includes("Response.redirect('https://ownews.com.br/noticia?id=' + canonicaDuplicata, 301)"));
});
test('noindex editorial: 102 revisadas, motivos conhecidos, royalties preservados', () => {
  const ids = Object.keys(Q.NOINDEX_EDITORIAL);
  expect(ids.length === 102, 'total ' + ids.length);
  const motivos = new Set(['previa_vencida', 'internacional', 'geopolitica', 'release', 'declaracao', 'opiniao', 'evento', 'fora_escopo', 'reacao_leilao', 'cronograma', 'titulo_contradiz_texto']);
  ids.forEach((id) => { expect(UUID.test(id), id); expect(motivos.has(Q.NOINDEX_EDITORIAL[id]), id + ' ' + Q.NOINDEX_EDITORIAL[id]); expect(!DUP[id], 'também é 301: ' + id); });
  ['8a0008ff', '8b97c710', '8b3a3b4a', 'c89350f7', '5828a3d9'].forEach((p) => expect(!ids.some((k) => k.startsWith(p)), 'boletim de royalties em noindex: ' + p));
  expect(ids.filter((k) => Q.NOINDEX_EDITORIAL[k] === 'previa_vencida').length === 14, 'prévias vencidas');
});
test('noticiaNoIndice: duplicata, noindex editorial e régua de triagem antes de liberar', () => {
  const i = W.indexOf('function noticiaNoIndice(artigo, camada)');
  const f = W.slice(i, W.indexOf('\n}', i));
  expect(f.includes('DUPLICATAS_CONFIRMADAS[artigo.id]') && f.includes('NOINDEX_EDITORIAL[artigo.id]') && f.includes('triagemEditorial({'), f);
  expect(!/why_it_matters/.test(f), 'impacto (texto da IA) voltou a contar como evidência');
});
test('desfecho: só para prévia vencida, aponta para notícia publicada e indexável', () => {
  for (const [de, alvos] of Object.entries(Q.DESFECHOS_NOTICIAS)) {
    expect(Q.NOINDEX_EDITORIAL[de] === 'previa_vencida', 'desfecho em não-prévia ' + de);
    alvos.forEach((a) => { expect(Q.TITULOS_DESFECHO[a], 'sem título ' + a); expect(!Q.NOINDEX_EDITORIAL[a] || Q.NOINDEX_EDITORIAL[a] === 'cronograma', 'alvo fora do índice ' + a); expect(!DUP[a], 'alvo é duplicata ' + a); });
  }
  expect(W.includes('blocoDesfechoNoticia(artigo.id)'), 'bloco não renderiza');
});
test('títulos corrigidos: só exibição, sem data nova, sem sufixo de site, sem Title Case', () => {
  for (const [id, t] of Object.entries(Q.TITULOS_CORRIGIDOS)) {
    expect(UUID.test(id) && t.length >= 20 && t.length <= 140, id);
    expect(!/\s[-–]\s(PPSA|Edição do dia)$/.test(t), 'sufixo herdado ' + id);
    // Title Case herdado ("Chega ao Mercado de Óleo e Gás para Ampliar"): quase nenhuma palavra comum minúscula.
    expect(t.split(' ').filter((w) => /^[a-zà-ú]{4,}$/.test(w)).length >= 2, 'Title Case ' + id);
    expect(!/\b(19|20)\d\d-\d\d-\d\d\b/.test(t), 'data no título ' + id);
  }
  expect(Q.tituloCorrigido('53b86eb7-8df1-4e84-b253-7e7a94e3e18b', 'x') !== 'x' && Q.tituloCorrigido('00000000-0000-0000-0000-000000000000', 'igual') === 'igual');
  expect(!/UPDATE|PATCH/.test(fs.readFileSync(path.join(DIR, '..', 'acervo', 'qualidade.js'), 'utf8')), 'módulo não escreve no banco');
});
test('sitemap: painéis sem texto próprio fora; páginas continuam no menu', () => {
  const i = W.indexOf('const ROTAS_ESTATICAS_SITEMAP = [');
  const lista = W.slice(i, W.indexOf('];', i));
  ['/offshore-agora', '/central-offshore'].forEach((r) => { // /quiz-offshore e /mercado: retirados em 24/12/2026 (tests/secoes_retiradas_test.mjs)
    expect(!lista.includes('"' + r + '"'), r + ' no sitemap');
    expect(W.includes("href=\"" + r + "\"") || W.includes("'" + r + "'"), r + ' sumiu do site');
  });
  ['/noticias', '/aeroportos', '/radar', '/vagas', '/carreiras', '/minha-escala'].forEach((r) => expect(lista.includes('"' + r + '"'), r + ' saiu do sitemap'));
});
test('Home (26/12): vitrine aberta — no índice, na vitrine (internacional OWNews) ou urgente; manchete prefere o índice', () => {
  const i = W.indexOf('function selecionarHomeServidor(');
  const f = W.slice(i, W.indexOf('\nfunction ', i + 10));
  expect(f.includes("n._noIndice !== false || n._naVitrine === true || urgenteHome(n)"), 'vaga');
  expect(f.includes("const vitrine = (n) => n._noIndice !== false ||"), 'manchete prefere o índice');
  const v = W.slice(W.indexOf('function noticiaNaVitrine('), W.indexOf('function descricaoMetaSegura('));
  expect(v.includes('DUPLICATAS_CONFIRMADAS[artigo.id]') && v.includes('NOINDEX_EDITORIAL[artigo.id]') && v.includes("estado !== 'INDEXABLE'") && v.includes('noticiaNoEscopo('), 'vitrine mantém duplicata, noindex revisado, incompleta e fora de escopo fora');
  expect(!v.includes('triagemEditorial('), 'só a ligação com o Brasil sai da vitrine');
  expect(/robotsNoticia = indexacaoNoticia\.estado === 'INDEXABLE' && noticiaNoIndice\(artigo, camadaEditorial\)/.test(W), 'noindex da notícia não muda');
});
test('Leia também: pool só com OWNews indexável', () => {
  expect(W.includes('buddy_source=eq.ownews') && /noticiaNoIndice\(n, resolverCamadaEditorial\(n\)\)/.test(W));
});
test('triagem: régua exportada e determinística', () => {
  const r1 = T.triagemEditorial({ titulo: 'Petrobras contrata FPSO para Búzios', corpo: '', buddy: '', fonte: 'Petrobras' });
  const r2 = T.triagemEditorial({ titulo: 'Petrobras contrata FPSO para Búzios', corpo: '', buddy: '', fonte: 'Petrobras' });
  expect(r1.indexavel && JSON.stringify(r1) === JSON.stringify(r2));
});

console.log('\n' + pass + ' passaram, ' + fail + ' falharam');
process.exit(fail ? 1 : 0);
