#!/usr/bin/env node
/* Quality First 1.0 (21/12/2026) — triagem editorial de escopo, regressão com casos REAIS da auditoria
 * do acervo (docs/ACERVO-BAIXO-VALOR-2026-12-21.md). Os textos em tests/fixtures/ são os publicados
 * no OWNews (título, corpo, Buddy, impacto, fonte), copiados do banco em 21/12/2026.
 *
 * 1. A cópia da régua no coletor (worker.js) é idêntica ao módulo do portal (acervo/triagem.js).
 * 2. Cada caso real cai onde a revisão humana o colocou (índice / fora do índice / revisão).
 * 3. O impacto (texto da IA) nunca é evidência de ligação com o Brasil.
 * 4. O coletor grava o veredito e retém para revisão ANTES da publicação.
 * Uso: node tests/triagem_test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const MOD = path.join(DIR, '..', '..', 'producao-ownews-git', 'acervo', 'triagem.js');
const W = fs.readFileSync(path.join(DIR, '..', 'worker.js'), 'utf8');
const T = await import(pathToFileURL(MOD).href);
const CASOS = JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures', 'triagem_auditoria_2026-12-21.json'), 'utf8'));

let pass = 0, fail = 0;
function test(nome, fn) {
  try { fn(); pass++; console.log('  ✓ ' + nome); }
  catch (e) { fail++; console.log('  ✗ ' + nome + '\n      ' + e.message); }
}
function expect(c, msg) { if (!c) throw new Error(msg || 'falhou'); }

test('cópia do coletor idêntica ao módulo do portal', () => {
  const m = fs.readFileSync(MOD, 'utf8');
  const doModulo = m.slice(m.indexOf('*/') + 2).replace(/export (const|function) /g, '$1 ').trim();
  const i = W.indexOf('/* ==== TRIAGEM EDITORIAL DE ESCOPO');
  const j = W.indexOf('/* ==== TRIAGEM EDITORIAL: FIM ==== */');
  expect(i > 0 && j > i, 'bloco da triagem ausente no worker.js');
  const doColetor = W.slice(W.indexOf('*/', i) + 2, j).trim();
  expect(doColetor === doModulo, 'as duas cópias divergiram: atualize uma a partir da outra');
});

for (const c of CASOS) {
  test(c.id.slice(0, 8) + ' — ' + c.obs, () => {
    const r = T.triagemEditorial({ titulo: c.titulo, corpo: c.corpo, buddy: c.buddy, fonte: c.fonte });
    expect(r.indexavel === c.espera_indexavel, 'indexavel=' + r.indexavel + ' motivos=' + r.motivos.join(','));
    expect(r.revisar === c.espera_revisar, 'revisar=' + r.revisar);
  });
}

test('impacto escrito pela IA não é evidência: "Brasil" só no impacto não salva internacional', () => {
  const c = CASOS.find((x) => x.id.startsWith('22445b74'));
  const comImpactoNoCorpo = T.triagemEditorial({ titulo: c.titulo, corpo: c.corpo, buddy: c.buddy, fonte: c.fonte });
  expect(!comImpactoNoCorpo.indexavel, 'base');
  // A função não aceita o impacto: mesmo que o chamador o passe num campo extra, nada muda.
  const extra = T.triagemEditorial({ titulo: c.titulo, corpo: c.corpo, buddy: c.buddy, fonte: c.fonte, impacto: 'Para o Brasil, a Petrobras e a Bacia de Santos, isso importa.' });
  expect(!extra.indexavel, 'impacto virou evidência');
});

test('mesma régua em qualquer idioma/fonte: o mesmo texto sobre Suriname cai igual na fonte EN e na brasileira', () => {
  const c = CASOS.find((x) => x.id.startsWith('2224eba0'));
  const pt = T.triagemEditorial({ titulo: c.titulo, corpo: c.corpo, buddy: c.buddy, fonte: 'PetroNotícias' });
  const en = T.triagemEditorial({ titulo: c.titulo, corpo: c.corpo, buddy: c.buddy, fonte: 'Offshore Energy' });
  expect(!pt.indexavel && !en.indexavel, 'pt=' + pt.indexavel + ' en=' + en.indexavel);
});

test('fonte brasileira sem país estrangeiro no título não precisa provar o Brasil (não é regra em massa)', () => {
  const r = T.triagemEditorial({ titulo: 'Operadora contrata navio de apoio para campanha de perfuração', corpo: 'Contrato de três anos.', buddy: '', fonte: 'PetroNotícias' });
  expect(r.indexavel, r.motivos.join(','));
});

test('órgão oficial brasileiro não é tratado como release promocional', () => {
  const r = T.triagemEditorial({ titulo: 'ANP, em parceria com o Banco Mundial, lança campanha de medição de metano', corpo: 'A ANP lançou campanha.', buddy: '', fonte: 'ANP' });
  expect(!r.release && !r.revisar, JSON.stringify(r));
});

test('coletor: triagem roda antes de inserir, grava veredito e retém para revisão', () => {
  const i = W.indexOf('const tri = triagemEditorial({ titulo: artigo.title, corpo: artigo.content, buddy: artigo.buddy_summary, fonte });');
  const ins = W.indexOf('await inserirArtigo(env, artigo);', i);
  expect(i > 0 && ins > i, 'triagem fora do caminho de publicação');
  const trecho = W.slice(i, ins);
  expect(trecho.includes('score_reason.triagem') && trecho.includes("artigo.status = 'rejected'") && trecho.includes('artigo.is_sensitive = true'), 'não grava/retém');
  expect(!/why_it_matters/.test(W.slice(i, i + 200)), 'impacto entrou na triagem');
});

console.log('\n' + pass + ' passaram, ' + fail + ' falharam');
process.exit(fail ? 1 : 0);
