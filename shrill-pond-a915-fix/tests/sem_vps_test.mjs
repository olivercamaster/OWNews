// 06/12/2026 — pós-migração sem VPS. (1) "OWNews opera sem VPS": nenhum código de produção pode voltar a depender do
// servidor antigo. (2) Brava/produção de petróleo julgada "fora do setor de energia" ganha a 2ª redação. (3) Fonte sem
// nenhum dado e com erro nas 24 h inteiras (Offshore Energy, HTTP 429 por 8 dias) aparece no health.
// Uso: node --test tests/sem_vps_test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RAIZ = new URL('../../', import.meta.url);
let W;
before(async () => {
  let src = fs.readFileSync(new URL('../worker.js', import.meta.url), 'utf8').replace(/^const ([A-Z_0-9]+) = /gm, 'var $1 = ');
  src += '\nexport { gerarCamadaEditorialIA, calcularSaudeEditorial, SINAL_OFFSHORE_FORTE };\n';
  const f = path.join(os.tmpdir(), `semvps-worker-${process.pid}.mjs`);
  fs.writeFileSync(f, src);
  W = await import('file://' + f);
});

test('OWNews opera sem VPS: nenhum componente crítico cita o servidor antigo, seus caminhos, localhost, crontab ou systemd', () => {
  const arquivos = ['producao-ownews-git/worker.js', 'shrill-pond-a915-fix/worker.js', 'ownews-instagram-publisher/worker.js',
    'ownews-instagram-render-vps/poll-and-render.js', 'ownews-instagram-render-vps/render.js', 'ownews-radar/fontes.mjs',
    ...fs.readdirSync(new URL('ownews-radar/worker/', RAIZ)).filter((f) => f.endsWith('.mjs')).map((f) => 'ownews-radar/worker/' + f),
    ...fs.readdirSync(new URL('ownews-radar/ingestao/', RAIZ)).map((f) => 'ownews-radar/ingestao/' + f)];
  const proibido = /195\.35\.42\.216|2a02:4780|srv1975390|\/srv\/offshoreworks|\/home\/offshore|127\.0\.0\.1|localhost|crontab|systemctl|systemd/;
  for (const a of arquivos) {
    const texto = fs.readFileSync(new URL(a, RAIZ), 'utf8');
    const linha = texto.split('\n').findIndex((l) => proibido.test(l));
    assert.equal(linha, -1, `${a}:${linha + 1} depende do VPS: ${texto.split('\n')[linha]}`);
  }
  assert.ok(!fs.existsSync(new URL('ownews-radar/ingestao/radar-cron.sh', RAIZ)), 'script do crontab do VPS voltou');
});

test('produção de petróleo julgada "nenhuma" ganha 2ª redação (Brava, 04/12)', async () => {
  assert.ok(W.SINAL_OFFSHORE_FORTE.test('Brava Energia Registra Queda de 24% em Sua Produção no Mês de Novembro. A produção de petróleo da companhia caiu para 61 mil barris por dia.'));
  assert.ok(!W.SINAL_OFFSHORE_FORTE.test('Segundo leilão de baterias contrata 824 MW e tem lance a R$ 1 por ano'), 'bateria não é sinal offshore');
  let chamadas = 0;
  const env = { AI: { run: async () => { chamadas++; return { response: JSON.stringify({ relacao_offshore: 'nenhuma', titulo: 'x', buddy: 'x', corpo: ['x'], impacto: '' }) }; } } };
  await W.gerarCamadaEditorialIA(env, { title: 'BRAVA ENERGIA REGISTRA QUEDA DE 24% EM SUA PRODUÇÃO NO MÊS DE NOVEMBRO', summary: '' },
    'A Brava Energia informou que a produção de petróleo e gás natural somou 61 mil barris de óleo equivalente por dia em novembro. '.repeat(4), 1, {});
  assert.equal(chamadas, 2);
});

test('health: fonte sem dados e com erro nas 24 h inteiras vira alerta; fonte com dados ou desativada não', () => {
  const agora = Date.parse('2026-12-06T08:00:00Z');
  const art = [{ buddy_source: 'ownews', published_at: new Date(agora - 26 * 3600e3).toISOString(), created_at: new Date(agora - 26 * 3600e3).toISOString(), image_credit: 'Eixos', title: 'x' }];
  const g24 = { execucoes: 51, ia_avaliadas: 2, internacional_rotina: 12, fontes: { eixos: {}, epe: {} },
    ultimo_erro_fonte: { offshore_energy: { erro: 'https://www.offshore-energy.biz/feed/ respondeu HTTP 429' }, epe: { erro: 'HTTP 500' }, noticias_macae: { erro: 'DESATIVADO_403: bloqueou Workers' } } };
  const s = W.calcularSaudeEditorial({ agora, artigos: art, gate: { '24h': g24, '7d': {}, janelas: { '6h': {} } }, automacao: {} });
  const m = s.motivos.join(' | ');
  assert.equal(s.status, 'AMARELO', m);
  assert.match(m, /FONTE SEM DADOS EM 24 h: offshore_energy \(.*HTTP 429\)/);
  assert.ok(!/epe \(|noticias_macae/.test(m.split('FONTE SEM DADOS')[1]), 'EPE teve dados; Macaé é desativada de propósito');
});
