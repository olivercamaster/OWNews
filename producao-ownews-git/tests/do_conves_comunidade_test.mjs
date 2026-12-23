// Do Convés Community 1.0 + Intelligence 1.0 — testes de servidor.
// Roda os Durable Objects reais (comunidade-do.js e as consultas de inteligencia.js) sobre SQLite em memória
// (node:sqlite), e as rotas do Worker (comunidade.js) com Supabase simulado. Nada toca a produção.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DoConvesComunidade } from '../do-conves/comunidade-do.js';
import { dcRotaPublica, dcRotaAdmin, dcExcluirConta, dcUsuario, dcInteracaoHtml, dcValidarTexto, dcValidarNome, dcPergunta, DC_AVISO_MODERACAO, DC_COM_JS_VERSAO, DC_MET_JS_VERSAO, DC_CC_JS_VERSAO } from '../do-conves/comunidade.js';
import { dcConsolidar, dcIntelRota, diaBRT, agregar } from '../do-conves/inteligencia.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, falhas = 0;
async function test(nome, fn) { try { await fn(); ok++; console.log('  ✓ ' + nome); } catch (e) { falhas++; console.log('  ✗ ' + nome + '\n      ' + (e && e.message)); } }
function expect(c, m) { if (!c) throw new Error(m || 'falhou'); }

function sqlDe(db) {
  return { exec(q, ...p) { const st = db.prepare(q); if (/^\s*(select|with)|returning/i.test(q)) return st.all(...p); st.run(...p); return []; } };
}
function novoDO(db) {
  let alarme = null;
  return new DoConvesComunidade({ storage: { sql: sqlDe(db), getAlarm: async () => alarme, setAlarm: async (t) => { alarme = t; } } }, {});
}
async function chamarDO(o, p, corpo) {
  const r = await o.fetch(new Request('https://dc.interno' + p, corpo ? { method: 'POST', body: JSON.stringify(corpo) } : undefined));
  return Object.assign(await r.json(), { _s: r.status });
}
const EP = 'em-2019-eu-quis-abandonar-o-offshore', EP2 = 'o-offshore-nao-e-um-morango';
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222', U3 = '33333333-3333-4333-8333-333333333333';

console.log('Do Convés Community 1.0 — Durable Object');
const db = new DatabaseSync(':memory:');
let D = novoDO(db);

await test('curtir sem cadastro: conta real, sem duplicar, descurtir', async () => {
  let r = await chamarDO(D, '/curtir', { ep: EP, sid: 'sess-aaaaaaaa', ip: 'ip1', on: true });
  expect(r.curtidas === 1 && r.curtiu, JSON.stringify(r));
  r = await chamarDO(D, '/curtir', { ep: EP, sid: 'sess-aaaaaaaa', ip: 'ip1', on: true });
  expect(r.curtidas === 1, 'curtir 2x não duplica');
  r = await chamarDO(D, '/curtir', { ep: EP, sid: 'sess-bbbbbbbb', ip: 'ip2', on: true });
  expect(r.curtidas === 2);
  r = await chamarDO(D, '/curtir', { ep: EP, sid: 'sess-bbbbbbbb', ip: 'ip2', on: false });
  expect(r.curtidas === 1 && !r.curtiu, 'descurtir');
  const e = await chamarDO(D, '/estado?ep=' + EP + '&s=sess-aaaaaaaa');
  expect(e.curtidas === 1 && e.curtiu === true && e.comentarios === 0);
  const e2 = await chamarDO(D, '/estado?ep=' + EP2 + '&s=sess-aaaaaaaa');
  expect(e2.curtidas === 0 && e2.curtiu === false, 'episódios independentes');
});
await test('persistência: nova instância do DO lê o mesmo banco', async () => {
  D = novoDO(db);
  const e = await chamarDO(D, '/estado?ep=' + EP + '&s=sess-aaaaaaaa');
  expect(e.curtidas === 1 && e.curtiu);
});
await test('anônimo → conta: a curtida migra e não duplica', async () => {
  let r = await chamarDO(D, '/curtir', { ep: EP, uid: U1, sid: 'sess-aaaaaaaa', ip: 'ip1', on: true });
  expect(r.curtidas === 1, 'continua 1 (era a mesma pessoa): ' + r.curtidas);
  const e = await chamarDO(D, '/estado?ep=' + EP + '&u=' + U1);
  expect(e.curtiu, 'reconhecida pela conta em outro aparelho');
  r = await chamarDO(D, '/curtir', { ep: EP, uid: U1, sid: 'sess-novoaparelho', ip: 'ip9', on: false });
  expect(r.curtidas === 0, 'descurtir pela conta');
});
await test('rede de bordo: 60 trabalhadores no MESMO IP curtem o mesmo episódio sem bloqueio', async () => {
  for (let i = 0; i < 60; i++) {
    const r = await chamarDO(D, '/curtir', { ep: EP2, sid: 'bordo-' + String(i).padStart(6, '0'), ip: 'ipPlataforma', on: true });
    expect(r._s === 200, 'trabalhador ' + i + ' barrado: ' + r._s);
  }
  expect((await chamarDO(D, '/estado?ep=' + EP2)).curtidas === 60);
});
await test('anti-abuso: enxurrada de ids anônimos pela mesma rede para no teto; com conta continua curtindo', async () => {
  let ultimo;
  for (let i = 60; i < 85; i++) ultimo = await chamarDO(D, '/curtir', { ep: EP2, sid: 'bordo-' + String(i).padStart(6, '0'), ip: 'ipPlataforma', on: true });
  expect(ultimo._s === 429 && ultimo.erro === 'limite_rede', 'status ' + ultimo._s + ' ' + ultimo.erro);
  expect((await chamarDO(D, '/estado?ep=' + EP2)).curtidas === 80, 'teto de 80 anônimos por rede/episódio/dia');
  const c = await chamarDO(D, '/curtir', { ep: EP2, uid: U2, sid: null, ip: 'ipPlataforma', on: true });
  expect(c._s === 200 && c.curtidas === 81, 'curtida com conta não tem o teto da rede: ' + c._s);
  await chamarDO(D, '/curtir', { ep: EP2, uid: U2, sid: null, ip: 'ipPlataforma', on: false });
  const d = await chamarDO(D, '/curtir', { ep: EP2, sid: 'bordo-000001', ip: 'ipPlataforma', on: false });
  expect(d._s === 200, 'descurtir nunca esbarra no teto da rede');
  await chamarDO(D, '/curtir', { ep: EP2, sid: 'bordo-000001', ip: 'ipPlataforma', on: true });
});
await test('limite por pessoa (30 ações/hora), independente do IP', async () => {
  let s429 = 0;
  for (let i = 0; i < 35; i++) { const r = await chamarDO(D, '/curtir', { ep: EP, sid: 'sess-rajada1', ip: 'ip-' + i, on: i % 2 === 0 }); if (r._s === 429) s429++; }
  expect(s429 === 5, 'esperado 5 recusas, veio ' + s429);
  const outro = await chamarDO(D, '/curtir', { ep: EP, sid: 'sess-vizinho1', ip: 'ip-1', on: true });
  expect(outro._s === 200, 'o vizinho de rede não paga pela rajada de outro');
  await chamarDO(D, '/curtir', { ep: EP, sid: 'sess-vizinho1', ip: 'ip-1', on: false });
});
await test('comentários começam DESLIGADOS (feature flag) e a leitura pública vem vazia', async () => {
  const r = await chamarDO(D, '/comentar', { ep: EP, uid: U1, texto: 'teste' });
  expect(r._s === 403 && r.erro === 'desativado');
  const l = await chamarDO(D, '/comentarios?ep=' + EP);
  expect(l.itens.length === 0);
  const e = await chamarDO(D, '/estado?ep=' + EP);
  expect(e.flags.comentarios === false && e.flags.curtidas === true);
});
let C1, C2;
await test('fluxo: liga flag → nome → comentário fica PENDENTE e não aparece como publicado', async () => {
  await chamarDO(D, '/adm/flags', { comentarios: true });
  let r = await chamarDO(D, '/comentar', { ep: EP, uid: U1, texto: 'Primeiro embarque foi duro.' });
  expect(r.erro === 'sem_nome', 'exige nome de exibição');
  await chamarDO(D, '/perfil', { uid: U1, nome: 'Marcos' });
  await chamarDO(D, '/perfil', { uid: U2, nome: 'Ana' });
  r = await chamarDO(D, '/comentar', { ep: EP, uid: U1, texto: 'Primeiro embarque foi duro.' });
  expect(r.ok && r.status === 'pendente'); C1 = r.id;
  const pub = await chamarDO(D, '/comentarios?ep=' + EP);
  expect(pub.itens.length === 0 && pub.total === 0, 'pendente não é público');
  const dono = await chamarDO(D, '/comentarios?ep=' + EP + '&u=' + U1);
  expect(dono.itens.length === 1 && dono.itens[0].status === 'pendente' && dono.itens[0].meu, 'o autor vê o próprio, marcado como pendente');
  const outro = await chamarDO(D, '/comentarios?ep=' + EP + '&u=' + U2);
  expect(outro.itens.length === 0, 'outra conta não vê');
  expect((await chamarDO(D, '/estado?ep=' + EP)).comentarios === 0, 'contador só conta aprovados');
});
await test('moderação: aprovar → público; contador real; uid nunca exposto', async () => {
  await chamarDO(D, '/adm/acao', { ids: [C1], acao: 'aprovar' });
  const pub = await chamarDO(D, '/comentarios?ep=' + EP);
  expect(pub.total === 1 && pub.itens[0].texto === 'Primeiro embarque foi duro.');
  expect(!JSON.stringify(pub).includes(U1), 'uid de terceiros não sai');
  expect((await chamarDO(D, '/estado?ep=' + EP)).comentarios === 1);
});
await test('respostas: profundidade máxima 1', async () => {
  let r = await chamarDO(D, '/comentar', { ep: EP, uid: U2, texto: 'Também passei por isso.', parent: C1 });
  expect(r.ok); C2 = r.id;
  await chamarDO(D, '/adm/acao', { ids: [C2], acao: 'aprovar' });
  r = await chamarDO(D, '/comentar', { ep: EP, uid: U1, texto: 'Resposta da resposta', parent: C2 });
  expect(r.erro === 'resposta_invalida', 'não responde a resposta');
  r = await chamarDO(D, '/comentar', { ep: EP2, uid: U1, texto: 'Outro episódio', parent: C1 });
  expect(r.erro === 'resposta_invalida', 'pai precisa ser do mesmo episódio');
  const pub = await chamarDO(D, '/comentarios?ep=' + EP);
  expect(pub.itens[0].respostas.length === 1 && pub.itens[0].respostas[0].texto === 'Também passei por isso.');
});
await test('curtir comentário: real, sem duplicar; ordenar por relevância', async () => {
  const c3 = (await chamarDO(D, '/comentar', { ep: EP, uid: U2, texto: 'Comentário mais novo.' })).id;
  await chamarDO(D, '/adm/acao', { ids: [c3], acao: 'aprovar' });
  await chamarDO(D, '/curtir-comentario', { id: C1, sid: 'sess-x1', ip: 'i', on: true });
  const r = await chamarDO(D, '/curtir-comentario', { id: C1, sid: 'sess-x1', ip: 'i', on: true });
  expect(r.curtidas === 1);
  const rec = await chamarDO(D, '/comentarios?ep=' + EP + '&ordem=recentes');
  const rel = await chamarDO(D, '/comentarios?ep=' + EP + '&ordem=relevantes');
  expect(rec.itens[0].id === c3 && rel.itens[0].id === C1, 'ordem');
});
await test('editar: só o dono; volta para a fila (não muda em público sem nova aprovação)', async () => {
  let r = await chamarDO(D, '/editar', { id: C1, uid: U2, texto: 'invasão' });
  expect(r._s === 403);
  r = await chamarDO(D, '/editar', { id: C1, uid: U1, texto: 'Primeiro embarque foi duro, mas ensinou.' });
  expect(r.ok && r.status === 'pendente');
  const pub = await chamarDO(D, '/comentarios?ep=' + EP);
  expect(!pub.itens.some((c) => c.id === C1), 'editado sai do público até reaprovar');
  await chamarDO(D, '/adm/acao', { ids: [C1], acao: 'aprovar' });
});
await test('denunciar + fila de denunciados + descartar', async () => {
  await chamarDO(D, '/denunciar', { id: C2, sid: 'sess-den', ip: 'ipd', motivo: 'exposicao' });
  await chamarDO(D, '/denunciar', { id: C2, sid: 'sess-den', ip: 'ipd', motivo: 'exposicao' });
  let l = await chamarDO(D, '/adm/lista?status=denunciados');
  expect(l.itens.length === 1 && l.itens[0].denuncias === 1, 'denúncia repetida não duplica');
  await chamarDO(D, '/adm/acao', { ids: [C2], acao: 'descartar_denuncia' });
  l = await chamarDO(D, '/adm/lista?status=denunciados');
  expect(l.itens.length === 0);
});
await test('resposta oficial do autor: aprovada, com selo, e excluir próprio comentário', async () => {
  const r = await chamarDO(D, '/adm/resposta', { parent: C1, ep: EP, texto: 'Obrigado por contar.', autor: 'Oliver Camacam' });
  expect(r.ok);
  const pub = await chamarDO(D, '/comentarios?ep=' + EP);
  const c1 = pub.itens.find((c) => c.id === C1);
  expect(c1.respostas.some((x) => x.oficial && x.nome === 'Oliver Camacam'), 'selo oficial');
  let ex = await chamarDO(D, '/excluir', { id: C2, uid: U1 });
  expect(ex._s === 403, 'não exclui o de outro');
  ex = await chamarDO(D, '/excluir', { id: C2, uid: U2 });
  expect(ex.ok);
});
await test('bloquear usuário oculta os comentários e impede novos', async () => {
  const c = (await chamarDO(D, '/comentar', { ep: EP, uid: U2, texto: 'Spam spam spam' })).id;
  await chamarDO(D, '/adm/acao', { ids: [c], acao: 'aprovar' });
  await chamarDO(D, '/adm/bloquear', { uid: U2, motivo: 'spam' });
  const pub = await chamarDO(D, '/comentarios?ep=' + EP);
  expect(!pub.itens.some((x) => x.id === c), 'ocultado');
  const r = await chamarDO(D, '/comentar', { ep: EP, uid: U2, texto: 'de novo' });
  expect(r.erro === 'bloqueado');
  const log = await chamarDO(D, '/adm/log');
  expect(log.itens.some((x) => x.acao === 'bloqueado') && log.itens.some((x) => x.acao === 'aprovar'), 'histórico de moderação');
});
await test('limite de comentários por conta (5/hora)', async () => {
  await chamarDO(D, '/perfil', { uid: U3, nome: 'Rui' });
  let r;
  for (let i = 0; i < 6; i++) r = await chamarDO(D, '/comentar', { ep: EP2, uid: U3, texto: 'msg ' + i });
  expect(r.erro === 'limite');
});
await test('LGPD: apagar meus dados remove texto, nome, curtidas e perfil', async () => {
  await chamarDO(D, '/curtir', { ep: EP2, uid: U1, sid: null, ip: 'z', on: true });
  const r = await chamarDO(D, '/meus-dados', { uid: U1 });
  expect(r.ok && r.comentarios >= 1);
  const linhas = db.prepare('SELECT COUNT(*) c FROM comentarios WHERE uid = ?').get(U1).c;
  const perfil = db.prepare('SELECT COUNT(*) c FROM perfis WHERE uid = ?').get(U1).c;
  const curt = db.prepare("SELECT COUNT(*) c FROM curtidas WHERE chave = ?").get('u:' + U1).c;
  expect(linhas === 0 && perfil === 0 && curt === 0);
  const log = db.prepare('SELECT COUNT(*) c FROM moderacao_log WHERE uid = ?').get(U1).c;
  expect(log === 0, 'id da conta some também do histórico de moderação');
});
await test('LGPD: limpar a Conversa NÃO desbloqueia; excluir a conta apaga o registro de bloqueio', async () => {
  const UB = '55555555-5555-4555-8555-555555555555';
  await chamarDO(D, '/adm/bloquear', { uid: UB, motivo: 'teste' });
  await chamarDO(D, '/meus-dados', { uid: UB });
  expect(db.prepare('SELECT COUNT(*) c FROM bloqueados WHERE uid = ?').get(UB).c === 1, 'continuou bloqueado');
  await chamarDO(D, '/meus-dados', { uid: UB, contaExcluida: true });
  expect(db.prepare('SELECT COUNT(*) c FROM bloqueados WHERE uid = ?').get(UB).c === 0, 'registro removido');
});
await test('métricas da comunidade: só contagens reais, janelas após publicação', async () => {
  const m = await chamarDO(D, '/adm/metricas?desde=0&eps=' + encodeURIComponent(JSON.stringify([{ slug: EP, publicadoEm: new Date(Date.now() - 3600000).toISOString() }])));
  expect(typeof m.curtidasTotal === 'object' && m.aposPublicacao[EP]['24h'].curtidas >= 0 && Array.isArray(m.diario));
});

console.log('Worker: rotas públicas, autenticação e validação');
const env = { DC_COMUNIDADE: { idFromName: () => 'x', get: () => ({ fetch: (u, i) => D.fetch(new Request(u, i)) }) }, CC_SESSION_SECRET: 'teste' };
const SUPA_USERS = { 'tok-confirmado-aaaaaaaaaaaaaaaa': { id: U3, email: 'nao-aparece@exemplo.com', email_confirmed_at: '2026-01-01' }, 'tok-sem-confirmar-aaaaaaaaaaaaaa': { id: '44444444-4444-4444-8444-444444444444', email: 'x@y.z' } };
const fetcher = async (url, init) => { const t = (init.headers.Authorization || '').slice(7); const u = SUPA_USERS[t]; return u ? new Response(JSON.stringify(u)) : new Response('{}', { status: 401 }); };
const deps = { slugs: new Set([EP, EP2]), ehBot: (ua) => !ua || /bot|headless/i.test(ua), ccAutenticado: async (r) => r.headers.get('Cookie') === 'cc=ok', autor: 'Oliver Camacam', fetcher,
  episodios: [{ slug: EP, titulo: 'Em 2019', publicadoEm: '2026-12-22T18:00:00-03:00', tags: [] }] };
const H = { 'Content-Type': 'application/json', Origin: 'https://ownews.com.br', 'User-Agent': 'Mozilla/5.0 (iPhone)', 'CF-Connecting-IP': '203.0.113.9' };
async function pub(caminho, corpo, extra) {
  const url = new URL('https://ownews.com.br/api/dc/' + caminho);
  const r = await dcRotaPublica(new Request(url, corpo ? { method: 'POST', headers: Object.assign({}, H, extra || {}), body: JSON.stringify(corpo) } : { headers: extra || {} }), env, url, deps);
  return Object.assign(await r.json(), { _s: r.status });
}
await test('POST de outro site é recusado (Origin)', async () => {
  const r = await pub('curtir', { ep: EP, sid: 'sess-zzzzzzzz', on: true }, { Origin: 'https://malicioso.example' });
  expect(r._s === 403 && r.erro === 'origem');
});
await test('robô (User-Agent) não curte', async () => {
  const r = await pub('curtir', { ep: EP, sid: 'sess-zzzzzzzz', on: true }, { 'User-Agent': 'Googlebot/2.1' });
  expect(r._s === 403);
});
await test('episódio inexistente e id de sessão inválido são recusados', async () => {
  expect((await pub('curtir', { ep: 'nao-existe', sid: 'sess-zzzzzzzz', on: true }))._s === 400);
  expect((await pub('curtir', { ep: EP, sid: '<script>', on: true }))._s === 400);
});
await test('comentar exige conta (401) e e-mail confirmado (403); e-mail nunca volta na resposta', async () => {
  expect((await pub('comentar', { ep: EP, texto: 'oi pessoal' }))._s === 401);
  const r = await pub('comentar', { ep: EP, texto: 'oi pessoal' }, { Authorization: 'Bearer tok-sem-confirmar-aaaaaaaaaaaaaa' });
  expect(r._s === 403 && r.erro === 'email_nao_confirmado');
  const e = await pub('estado?ep=' + EP, null, { Authorization: 'Bearer tok-confirmado-aaaaaaaaaaaaaaaa' });
  expect(e.conta && e.conta.confirmada && !JSON.stringify(e).includes('@'), 'sem e-mail');
});
await test('comentário com conta válida → mensagem de moderação exata', async () => {
  await D.fetch(new Request('https://dc.interno/adm/flags', { method: 'POST', body: JSON.stringify({ comentarios: true }) }));
  db.exec("DELETE FROM rl WHERE k LIKE 'com:%'");
  const r = await pub('comentar', { ep: EP, texto: '<img src=x onerror=alert(1)> olá' }, { Authorization: 'Bearer tok-confirmado-aaaaaaaaaaaaaaaa' });
  expect(r.ok && r.mensagem === DC_AVISO_MODERACAO, JSON.stringify(r));
  expect(DC_AVISO_MODERACAO === 'Seu comentário foi enviado e está aguardando moderação.');
  const salvo = db.prepare('SELECT texto FROM comentarios WHERE id = ?').get(r.id).texto;
  expect(salvo === '<img src=x onerror=alert(1)> olá', 'guardado como texto puro; a página usa textContent');
});
await test('validação server-side: tamanho, links, caracteres de controle, nomes reservados', async () => {
  expect(dcValidarTexto('a').erro === 'curto' && dcValidarTexto('x'.repeat(1501)).erro === 'longo');
  expect(dcValidarTexto('https://a.com https://b.com https://c.com').erro === 'links');
  expect(dcValidarTexto('oi\u202Eabc\u0000 tudo bem').texto === 'oiabc tudo bem');
  expect(dcValidarNome('Oliver Camacam').erro === 'nome_reservado' && dcValidarNome('Moderação OWNews').erro === 'nome_reservado');
  expect(dcValidarNome('<b>x</b>').erro === 'nome' && dcValidarNome('Marcos — Sondador').erro === 'nome' && dcValidarNome('Marcos - Sondador').nome === 'Marcos - Sondador');
});
await test('admin: sem sessão do Command Center → 401/302; com sessão → ok; POST exige Origin', async () => {
  const u = new URL('https://ownews.com.br/api/cc/dc/lista');
  let r = await dcRotaAdmin(new Request(u), env, u, deps);
  expect(r.status === 401);
  const pg = new URL('https://ownews.com.br/command-center/do-conves');
  r = await dcRotaAdmin(new Request(pg), env, pg, deps);
  expect(r.status === 302);
  r = await dcRotaAdmin(new Request(pg, { headers: { Cookie: 'cc=ok' } }), env, pg, deps);
  const html = await r.text();
  expect(r.status === 200 && r.headers.get('X-Robots-Tag').includes('noindex') && html.includes('cc-do-conves.js?v=' + DC_CC_JS_VERSAO));
  r = await dcRotaAdmin(new Request(u, { headers: { Cookie: 'cc=ok' } }), env, u, deps);
  expect(r.status === 200);
  const ua = new URL('https://ownews.com.br/api/cc/dc/acao');
  r = await dcRotaAdmin(new Request(ua, { method: 'POST', headers: { Cookie: 'cc=ok' }, body: '{"ids":[1],"acao":"aprovar"}' }), env, ua, deps);
  expect(r.status === 403, 'sem Origin = recusado (CSRF)');
});
await test('admin não aceita flag desconhecida nem ação inválida', async () => {
  const u = new URL('https://ownews.com.br/api/cc/dc/flags');
  const r = await dcRotaAdmin(new Request(u, { method: 'POST', headers: { Cookie: 'cc=ok', Origin: 'https://ownews.com.br' }, body: '{"comentarios":false,"virarAdmin":true}' }), env, u, deps);
  const d = await r.json();
  expect(d.flags && d.flags.comentarios === false && !('virarAdmin' in d.flags));
});
await test('HTML da barra: escapado, nasce oculto (sem JS não aparece nada quebrado) e sem contador fixo', async () => {
  const h = dcInteracaoHtml({ slug: 'x', titulo: 'A "B" <c>' }, (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), 'https://ownews.com.br/do-conves/x');
  expect(!h.includes('<c>') && h.includes('id="dcInteracao" hidden') && h.includes('id="conversa" hidden'));
  expect(h.includes('Conversa de Convés') && h.includes('Quem vive o offshore também tem voz.'));
  expect(!/>\s*0\s*</.test(h), 'nenhum "0" fixo');
  expect(dcPergunta({ slug: 'novo', titulo: 'T' }).includes('“T”'), 'episódio novo ganha pergunta contextual');
});
await test('assets versionados = sha256 dos arquivos', async () => {
  const h = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(RAIZ, f))).digest('hex').slice(0, 10);
  expect(DC_COM_JS_VERSAO === h('public/js/do-conves-comunidade.js'), 'comunidade');
  expect(DC_MET_JS_VERSAO === h('public/js/do-conves-metricas.js'), 'métricas');
  expect(DC_CC_JS_VERSAO === h('public/js/cc-do-conves.js'), 'painel');
});
await test('front-end nunca usa innerHTML com dado do servidor e não carrega terceiros', async () => {
  for (const f of ['public/js/do-conves-comunidade.js', 'public/js/cc-do-conves.js', 'public/js/do-conves-metricas.js']) {
    const s = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    expect(!/innerHTML|insertAdjacentHTML|document\.write|eval\(/.test(s), f + ': API de HTML cru');
    expect(!/<script|cdn\.|googletagmanager|facebook\.net/.test(s), f + ': terceiros');
    expect(!/service_role|sb_secret_/.test(s), f + ': chave privilegiada');
  }
});

await test('exclusão integrada: confirma o token, apaga a Conversa e só então exclui a conta', async () => {
  const UE = '66666666-6666-4666-8666-666666666666', TOK = 'tok-excluir-aaaaaaaaaaaaaaaaaa';
  SUPA_USERS[TOK] = { id: UE, email: 'quem@exemplo.com', email_confirmed_at: '2026-01-01' };
  db.prepare("INSERT INTO perfis (uid, nome, ts) VALUES (?, 'Ze', 1)").run(UE);
  db.prepare("INSERT INTO comentarios (ep, uid, nome, texto, status, criado) VALUES (?, ?, 'Ze', 'meu relato', 'aprovado', 1)").run(EP, UE);
  db.prepare('INSERT INTO curtidas (ep, chave, ts) VALUES (?, ?, 1)').run(EP, 'u:' + UE);
  const ordem = [];
  const fx = async (url, init) => {
    if (String(url).includes('/auth/v1/user')) { ordem.push('auth'); return fetcher(url, init); }
    ordem.push('coletor:' + (db.prepare('SELECT COUNT(*) c FROM perfis WHERE uid = ?').get(UE).c === 0 ? 'conversa-ja-apagada' : 'conversa-ainda-la'));
    expect(init.headers.Authorization === 'Bearer ' + TOK, 'repassa o mesmo token ao coletor');
    return new Response('{"ok":true}', { status: 200 });
  };
  const req = () => new Request('https://ownews.com.br/api/conta/excluir', { method: 'POST', headers: { Authorization: 'Bearer ' + TOK } });
  const r = await dcExcluirConta(req(), env, 'https://coletor.teste', fx);
  const d = await r.json();
  expect(r.status === 200 && d.ok && d.conversa.apagada && d.conversa.comentarios === 1, JSON.stringify(d));
  expect(ordem.join(',') === 'auth,coletor:conversa-ja-apagada', ordem.join(','));
  const c = db.prepare('SELECT texto, uid FROM comentarios WHERE nome = ? ORDER BY id DESC').get('Conta removida');
  expect(c && c.texto === '' && c.uid === 'removido', 'comentário anonimizado');
  expect(db.prepare('SELECT COUNT(*) c FROM curtidas WHERE chave = ?').get('u:' + UE).c === 0);
  expect(!JSON.stringify(d).includes('quem@exemplo.com'), 'e-mail não volta');
  // token inválido: nada é apagado e o coletor nem é chamado
  ordem.length = 0;
  const r2 = await dcExcluirConta(new Request('https://ownews.com.br/api/conta/excluir', { method: 'POST', headers: { Authorization: 'Bearer tok-falso-aaaaaaaaaaaaaaaaaaaa' } }), env, 'https://coletor.teste', fx);
  expect(r2.status === 401 && ordem.join(',') === 'auth', 'sem token válido: ' + r2.status + ' ' + ordem);
  expect((await dcExcluirConta(new Request('https://x/api/conta/excluir'), env, 'https://coletor.teste', fx)).status === 405);
});
await test('exclusão integrada: se a Conversa não puder ser apagada, a conta NÃO é excluída', async () => {
  const TOK = 'tok-excluir2-aaaaaaaaaaaaaaaaa'; SUPA_USERS[TOK] = { id: '77777777-7777-4777-8777-777777777777', email_confirmed_at: '2026-01-01' };
  let coletor = 0;
  const fx = async (url, init) => String(url).includes('/auth/v1/user') ? fetcher(url, init) : (coletor++, new Response('{"ok":true}'));
  const envQuebrado = { DC_COMUNIDADE: { idFromName: () => 'x', get: () => ({ fetch: async () => new Response('{}', { status: 500 }) }) } };
  const r = await dcExcluirConta(new Request('https://ownews.com.br/api/conta/excluir', { method: 'POST', headers: { Authorization: 'Bearer ' + TOK } }), envQuebrado, 'https://coletor.teste', fx);
  expect(r.status === 503 && coletor === 0, 'status ' + r.status + ', coletor chamado ' + coletor + 'x');
});
await test('token: cache nunca passa do vencimento do próprio token; vencido não entra', async () => {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const vivo = 'h.' + b64({ exp: Math.floor(Date.now() / 1000) + 3600 }) + '.assinatura-aaaaaaaa';
  let chamadas = 0, valido = true;
  const fx = async () => { chamadas++; return valido ? new Response(JSON.stringify({ id: U3, email_confirmed_at: 'x' })) : new Response('{}', { status: 401 }); };
  const rq = (t) => new Request('https://x', { headers: { Authorization: 'Bearer ' + t } });
  await dcUsuario(rq(vivo), fx); await dcUsuario(rq(vivo), fx);
  expect(chamadas === 1, 'cache de até 60 s para token válido: ' + chamadas);
  valido = false;
  expect((await dcUsuario(rq(vivo), fx, true)) === null, 'sem cache: revogação vale na hora');
  const venceu = 'h.' + b64({ exp: Math.floor(Date.now() / 1000) - 5 }) + '.assinatura-bbbbbbbb';
  valido = true; chamadas = 0;
  await dcUsuario(rq(venceu), fx); await dcUsuario(rq(venceu), fx);
  expect(chamadas === 2, 'token vencido nunca fica em cache (o Supabase decide a cada vez)');
});
await test('flag de emergência: pausa novos comentários e edições, mantém o publicado', async () => {
  db.prepare("INSERT INTO comentarios (ep, uid, nome, texto, status, criado) VALUES (?, ?, 'Leitor', 'já aprovado', 'aprovado', ?)").run(EP, U2, Date.now());
  await chamarDO(D, '/adm/flags', { comentarios: true, novosComentarios: false });
  const e = await chamarDO(D, '/estado?ep=' + EP);
  expect(e.flags.comentarios === true && e.flags.novosComentarios === false);
  expect((await chamarDO(D, '/comentar', { ep: EP, uid: U2, texto: 'durante a pausa' }))._s === 403);
  expect((await chamarDO(D, '/editar', { id: 1, uid: U2, texto: 'durante a pausa' }))._s === 403);
  expect((await chamarDO(D, '/comentarios?ep=' + EP + '&ordem=recentes&pagina=0')).itens.length >= 1, 'aprovados continuam à vista');
  await chamarDO(D, '/adm/flags', { novosComentarios: true });
});

await test('coleção: /api/dc/resumo = os mesmos contadores do /estado, sem dado pessoal, respeitando as flags', async () => {
  await chamarDO(D, '/adm/flags', { curtidas: true, comentarios: false });
  db.prepare("INSERT OR IGNORE INTO curtidas (ep, chave, ts) VALUES ('slug-que-nao-existe', 's:x', 1)").run();
  const r = await pub('resumo');
  const e1 = await chamarDO(D, '/estado?ep=' + EP), e2 = await chamarDO(D, '/estado?ep=' + EP2);
  expect(r._s === 200 && (r.curtidas[EP] || 0) === e1.curtidas && (r.curtidas[EP2] || 0) === e2.curtidas, JSON.stringify(r.curtidas));
  expect(Object.keys(r.comentarios).length === 0 && r.flags.comentarios === false, 'comentários desligados: nenhum número sai');
  expect(!('slug-que-nao-existe' in r.curtidas), 'só episódios publicados');
  expect(!/uid|chave|sid|@/.test(JSON.stringify(r)), 'sem identificador nem e-mail');
  const url = new URL('https://ownews.com.br/api/dc/resumo');
  const resp = await dcRotaPublica(new Request(url), env, url, deps);
  expect(resp.headers.get('Cache-Control') === 'public, max-age=60', 'cache curto');
  await chamarDO(D, '/adm/flags', { comentarios: true });
  const r2 = await pub('resumo');
  expect(r2.flags.comentarios === true && typeof r2.comentarios === 'object', 'comentários ligados: aprovados contam');
  await chamarDO(D, '/adm/flags', { comentarios: false });
});

console.log('Intelligence 1.0: consolidação diária, Brasília, deduplicação, CSV');
const pv = new DatabaseSync(':memory:');
pv.exec('CREATE TABLE pageviews_raw (path TEXT, session_id TEXT, ref_tipo TEXT, dispositivo TEXT, ts INTEGER NOT NULL)');
pv.exec('CREATE TABLE events (name TEXT NOT NULL, path TEXT, session_id TEXT, ts INTEGER NOT NULL)');
const S = sqlDe(pv);
const AGORA = Date.parse('2026-12-22T15:00:00Z');
const ins = (p, s, ts, o = 'Direto', d = 'mobile') => pv.prepare('INSERT INTO pageviews_raw VALUES (?,?,?,?,?)').run(p, s, o, d, ts);
const evt = (n, p, s, ts) => pv.prepare('INSERT INTO events VALUES (?,?,?,?)').run(n, p, s, ts);
const P = '/do-conves/' + EP;
// 20/12 (BRT): sessão A carrega 2x (recarregou), B 1x vinda do Facebook. 02:00 UTC do dia 21 ainda é dia 20 em Brasília.
ins(P, 'A', Date.parse('2026-12-20T13:00:00Z')); ins(P, 'A', Date.parse('2026-12-20T13:05:00Z')); ins(P, 'B', Date.parse('2026-12-21T02:00:00Z'), 'Facebook');
evt('dc_leitura_50', P, 'A', Date.parse('2026-12-20T13:01:00Z')); evt('dc_leitura_50', P, 'A', Date.parse('2026-12-20T13:06:00Z'));
evt('dc_leitura_engajada', P, 'A', Date.parse('2026-12-20T13:02:00Z')); evt('do_conves_story_download_a3', P, 'A', Date.parse('2026-12-20T13:03:00Z'));
evt('compartilhado_whatsapp', P, 'A', Date.parse('2026-12-20T13:03:00Z')); // evento genérico do portal: fora do Do Convés Intelligence
// 21/12 (BRT): A volta (recorrente). 22/12 = hoje (parcial). Interno registrado à parte.
ins(P, 'A', Date.parse('2026-12-21T12:00:00Z')); ins('/do-conves', 'C', Date.parse('2026-12-21T12:00:00Z'));
ins(P, 'D', Date.parse('2026-12-22T12:00:00Z'), 'Instagram'); evt('dc_utm_ig_offshoreworks_arte3', P, 'D', Date.parse('2026-12-22T12:00:01Z'));
evt('dc_interno_view', P, 'INT', Date.parse('2026-12-22T12:30:00Z'));

await test('dia em horário de Brasília', async () => {
  expect(diaBRT(Date.parse('2026-12-21T02:00:00Z')) === '2026-12-20' && diaBRT(Date.parse('2026-12-21T03:00:00Z')) === '2026-12-21');
});
await test('visualização deduplica recarregamento; carregamento não', async () => {
  const a = agregar(S, Date.parse('2026-12-20T03:00:00Z'), Date.parse('2026-12-21T03:00:00Z'));
  expect(a[EP].c === 3 && a[EP].vis === 2 && a[EP].uv === 2, JSON.stringify(a[EP]));
  expect(a[EP]['e:dc_leitura_50'] === 2 && a[EP]['u:dc_leitura_50'] === 1, 'rolagem: 2 eventos, 1 sessão');
  expect(a[EP]['o:Facebook'] === 1 && !a[EP]['e:compartilhado_whatsapp'], 'origem e filtro de eventos');
});
await test('consolidação idempotente: rodar 2x não duplica; só dias completos; hoje fica de fora', async () => {
  dcConsolidar(S, AGORA);
  const n1 = pv.prepare('SELECT COUNT(*) c, SUM(v) s FROM dc_diario').get();
  dcConsolidar(S, AGORA);
  const n2 = pv.prepare('SELECT COUNT(*) c, SUM(v) s FROM dc_diario').get();
  expect(n1.c === n2.c && n1.s === n2.s && n1.c > 0, JSON.stringify([n1, n2]));
  const dias = pv.prepare('SELECT dia FROM dc_diario_dias ORDER BY dia').all().map((r) => r.dia);
  expect(dias.join() === '2026-12-20,2026-12-21', dias.join());
  const c20 = pv.prepare("SELECT v FROM dc_diario WHERE dia='2026-12-20' AND ep=? AND m='c'").get(EP).v;
  expect(c20 === 3, 'carregamentos do dia 20 (inclui 02:00 UTC do dia 21)');
});
await test('coleta recente dentro da janela: usa o bruto inteiro (não zera os totais)', async () => {
  const r = await dcIntelRota(S, new URL('https://pv/dc-intel/painel?janela=30d&eps=[]')).json();
  expect(r.atual.unicosCompletos === true && r.atual.m[EP].c >= 4 && r.atual.m._todos.uv >= 3, JSON.stringify(r.atual.m._todos));
});
await test('histórico sobrevive à limpeza de 65 dias e não inventa únicos', async () => {
  const futuro = AGORA + 70 * 86400000;
  dcConsolidar(S, AGORA); // consolida antes da limpeza (o alarm do PageViews faz isso)
  pv.exec('DELETE FROM pageviews_raw'); pv.exec('DELETE FROM events');
  const r = await dcIntelRota(S, new URL('https://pv/dc-intel/painel?janela=tudo&eps=[]')).json();
  // Independe da data em que o teste roda: tem de bater com o que foi consolidado (≥ os 4 carregamentos de 20 e 21/12).
  const consolidado = pv.prepare("SELECT SUM(v) s FROM dc_diario WHERE ep = ? AND m = 'c'").get(EP).s;
  expect(r.atual.m[EP].c === consolidado && consolidado >= 4, 'carregamentos vêm do histórico: ' + JSON.stringify(r.atual.m[EP]) + ' vs ' + consolidado);
  expect(r.atual.unicosCompletos === false && r.atual.m[EP].uv === 0, 'únicos não são somados de dias');
  void futuro;
});
await test('painel: séries com dias sem coleta marcados; interno separado; CSV', async () => {
  ins(P, 'E', Date.now() - 3600000); evt('dc_interno_view', P, 'INT', Date.now() - 1000);
  const r = await dcIntelRota(S, new URL('https://pv/dc-intel/painel?janela=90d&eps=' + encodeURIComponent(JSON.stringify([{ slug: EP, publicadoEm: new Date(Date.now() - 1800000).toISOString() }])))).json();
  expect(r.serie.some((x) => x.semColeta) && r.serie[r.serie.length - 1].parcial, 'dias sem coleta + hoje parcial');
  expect(r.interno.carregamentos === 1 && r.interno.sessoes === 1, 'interno: ' + JSON.stringify(r.interno));
  expect(!(r.atual.m[EP] || {})['e:dc_interno_view'], 'interno fora das métricas do episódio');
  expect(r.aposPublicacao[EP]['24h'].status === 'em_andamento');
  const csv = await dcIntelRota(S, new URL('https://pv/dc-intel/csv')).text();
  expect(csv.startsWith('dia_brasilia,episodio,metrica,valor\n') && csv.includes('2026-12-20,' + EP + ',"c",3'), csv.slice(0, 200));
});
await test('tráfego interno nunca entra nas métricas externas', async () => {
  const a = agregar(S, 0, Date.now() + 1);
  expect(!Object.values(a).some((m) => 'e:dc_interno_view' in m) && (a[EP] || {}).c === 1, JSON.stringify(a[EP]));
});

console.log('\n' + ok + ' passaram, ' + falhas + ' falharam');
process.exit(falhas ? 1 : 0);
