/* Do Convés Intelligence 1.0 (22/12/2026) — roda DENTRO do Durable Object PageViews (recebe o this.sql dele).
 * Só lê as tabelas que já existem (pageviews_raw, events) e mantém UMA tabela nova e compacta de histórico
 * diário (dc_diario), para preservar as métricas do Do Convés além da retenção bruta de 65 dias.
 *
 * Critérios (detalhes em docs/DO-CONVES-INTELLIGENCE-1.0.md):
 * - Carregamento de página = 1 linha em pageviews_raw (navegador real executou o script; robôs e tráfego
 *   interno já ficam fora na origem).
 * - Visualização = sessão distinta que carregou o episódio no dia (recarregar a página não soma).
 * - Sessão = par (id de sessão, dia em Brasília). Visitante único estimado = id de sessão distinto no período
 *   (um navegador; não identifica pessoas: a mesma pessoa em dois aparelhos conta duas vezes; limpar o
 *   navegador gera um id novo).
 * - Visitante recorrente estimado = id que voltou ao Do Convés em 2+ dias do período.
 * - Leitura engajada / conclusão estimada / tempo ativo = eventos do navegador (do-conves-metricas.js).
 * - Dias em horário de Brasília (UTC−3, sem horário de verão desde 2019).
 * - Consolidação idempotente: o dia é recalculado inteiro (apaga e grava) — rodar 2x não duplica nada.
 * - Visitantes únicos NÃO são somados entre dias: em períodos além da retenção bruta o painel avisa.
 */
const DIA = 86400000, BRT = 3 * 3600000;
export const DC_RETENCAO_DIAS = 65; // igual a RETENCAO_COMMAND_CENTER_MS do worker.js
export const diaBRT = (ts) => new Date(ts - BRT).toISOString().slice(0, 10);
export const inicioDiaBRT = (dia) => Date.parse(dia + 'T00:00:00Z') + BRT;
const EV_DISTINTOS = /^(dc_leitura_|dc_ativo_|dc_leitura_engajada|dc_conclusao_estimada|dc_utm_)/;
const EV_FILTRO = "(name GLOB 'dc_*' OR name GLOB 'do_conves_*') AND name != 'dc_interno_view'"; // interno fica à parte

function preparar(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS dc_diario (dia TEXT NOT NULL, ep TEXT NOT NULL, m TEXT NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (dia, ep, m))');
  sql.exec('CREATE TABLE IF NOT EXISTS dc_diario_dias (dia TEXT PRIMARY KEY, ts INTEGER NOT NULL, linhas INTEGER NOT NULL)');
  // Prefixo GLOB (sensível a maiúsculas) usa os índices (path, ts): o painel lê só as linhas do Do Convés,
  // não o site inteiro — importante para o limite gratuito de linhas lidas dos Durable Objects.
  sql.exec('CREATE INDEX IF NOT EXISTS idx_dc_events_path_ts ON events(path, ts)');
}
const epDoPath = (p) => { const m = /^\/do-conves(?:\/([a-z0-9-]+))?$/.exec(p || ''); return m ? (m[1] || '_indice') : null; };
const rows = (sql, q, ...p) => [...sql.exec(q, ...p)];

// Métricas por episódio num intervalo [ini, fim). Mesma função para o painel ao vivo e para a consolidação.
// Retorna { ep: { m: v } } com: c (carregamentos), vis (visualizações = sessões distintas por dia), uv (ids distintos
// no intervalo), o:<origem>, d:<dispositivo>, e:<evento> (contagem), u:<evento> (sessões distintas).
export function agregar(sql, ini, fim, apenasEp) {
  const out = {};
  const put = (ep, m, v) => { if (!ep || !v) return; (out[ep] = out[ep] || {})[m] = ((out[ep] || {})[m] || 0) + v; };
  const filtroPath = apenasEp ? 'path = ?' : "path GLOB '/do-conves*'";
  const pp = apenasEp ? ['/do-conves/' + apenasEp] : [];
  for (const r of rows(sql, 'SELECT path, COUNT(*) c, COUNT(DISTINCT session_id) uv, COUNT(DISTINCT session_id || \'|\' || ((ts - ' + BRT + ') / ' + DIA + ')) vis FROM pageviews_raw WHERE ts >= ? AND ts < ? AND ' + filtroPath + ' GROUP BY path', ini, fim, ...pp)) {
    const ep = epDoPath(r.path); put(ep, 'c', r.c); put(ep, 'uv', r.uv); put(ep, 'vis', r.vis);
  }
  for (const r of rows(sql, 'SELECT path, ref_tipo o, COUNT(*) c FROM pageviews_raw WHERE ts >= ? AND ts < ? AND ' + filtroPath + ' GROUP BY path, ref_tipo', ini, fim, ...pp)) put(epDoPath(r.path), 'o:' + (r.o || 'Desconhecida'), r.c);
  for (const r of rows(sql, 'SELECT path, dispositivo d, COUNT(*) c FROM pageviews_raw WHERE ts >= ? AND ts < ? AND ' + filtroPath + ' GROUP BY path, dispositivo', ini, fim, ...pp)) put(epDoPath(r.path), 'd:' + (r.d || 'desconhecido'), r.c);
  for (const r of rows(sql, 'SELECT path, name, COUNT(*) c, COUNT(DISTINCT session_id) u FROM events WHERE ts >= ? AND ts < ? AND ' + filtroPath + ' AND ' + EV_FILTRO + ' GROUP BY path, name', ini, fim, ...pp)) {
    const ep = epDoPath(r.path); put(ep, 'e:' + r.name, r.c); if (EV_DISTINTOS.test(r.name)) put(ep, 'u:' + r.name, r.u);
  }
  if (!apenasEp) { // total do Do Convés (artigos + índice) — ids distintos não se somam entre episódios
    const t = rows(sql, "SELECT COUNT(*) c, COUNT(DISTINCT session_id) uv, COUNT(DISTINCT session_id || '|' || ((ts - " + BRT + ') / ' + DIA + ")) vis FROM pageviews_raw WHERE ts >= ? AND ts < ? AND path GLOB '/do-conves*'", ini, fim)[0];
    if (t && t.c) out._todos = { c: t.c, uv: t.uv, vis: t.vis };
  }
  return out;
}

function inicioColeta(sql) {
  const r = rows(sql, "SELECT MIN(ts) t FROM pageviews_raw WHERE path GLOB '/do-conves*'")[0];
  return r && r.t ? r.t : null;
}

// Consolida os dias COMPLETOS (em Brasília) que ainda estão inteiros na retenção bruta.
// Recalcula sempre os 3 últimos dias (eventos atrasados) e os que nunca foram consolidados. Idempotente.
export function dcConsolidar(sql, agora) {
  preparar(sql);
  const t = agora || Date.now();
  const ini = inicioColeta(sql);
  if (!ini) return { dias: 0 };
  const hoje = diaBRT(t);
  // Primeiro dia integralmente coberto: o dia seguinte ao do registro mais antigo (que pode ter sido cortado
  // pela limpeza) — a não ser que a coleta tenha começado depois da retenção (então o 1º dia está inteiro).
  const limiteRet = t - DC_RETENCAO_DIAS * DIA;
  let d = diaBRT(ini);
  if (ini < limiteRet + DIA) d = diaBRT(inicioDiaBRT(d) + DIA);
  const feitos = new Set(rows(sql, 'SELECT dia FROM dc_diario_dias').map((r) => r.dia));
  const recentes = diaBRT(t - 3 * DIA);
  let n = 0;
  for (; d < hoje; d = diaBRT(inicioDiaBRT(d) + DIA + 3600000)) {
    if (feitos.has(d) && d < recentes) continue;
    const a = inicioDiaBRT(d);
    const ag = agregar(sql, a, a + DIA);
    sql.exec('DELETE FROM dc_diario WHERE dia = ?', d);
    let linhas = 0;
    for (const ep of Object.keys(ag)) for (const m of Object.keys(ag[ep])) { sql.exec('INSERT INTO dc_diario (dia, ep, m, v) VALUES (?, ?, ?, ?)', d, ep, m, ag[ep][m]); linhas++; }
    sql.exec('INSERT OR REPLACE INTO dc_diario_dias (dia, ts, linhas) VALUES (?, ?, ?)', d, t, linhas);
    n++;
  }
  return { dias: n };
}

function somarDiario(sql, diaIni, diaFim) { // [diaIni, diaFim) — só métricas aditivas (uv não entra)
  const out = {};
  for (const r of rows(sql, "SELECT ep, m, SUM(v) v FROM dc_diario WHERE dia >= ? AND dia < ? AND m != 'uv' GROUP BY ep, m", diaIni, diaFim)) (out[r.ep] = out[r.ep] || {})[r.m] = r.v;
  return out;
}
function mesclar(a, b) {
  const o = JSON.parse(JSON.stringify(a));
  for (const ep of Object.keys(b)) for (const m of Object.keys(b[ep])) { if (m === 'uv') continue; (o[ep] = o[ep] || {})[m] = ((o[ep] || {})[m] || 0) + b[ep][m]; }
  return o;
}

// Período [ini, fim): usa o bruto quando ele cobre tudo; senão soma o histórico diário anterior + bruto.
function periodo(sql, ini, fim, t) {
  const coleta = inicioColeta(sql);
  // Houve limpeza se o histórico diário tem dias anteriores ao registro bruto mais antigo. Sem limpeza, o bruto
  // tem tudo desde o início da coleta e basta sozinho (inclusive para visitantes únicos).
  const primeiroHist = (rows(sql, 'SELECT MIN(dia) d FROM dc_diario_dias')[0] || {}).d;
  const houveLimpeza = !!primeiroHist && primeiroHist < diaBRT(coleta || t);
  // Primeiro dia inteiro no bruto: o dia seguinte ao do registro mais antigo (que pode ter sido cortado).
  const corte = coleta ? inicioDiaBRT(diaBRT(coleta)) + DIA : inicioDiaBRT(diaBRT(t));
  if (!houveLimpeza || ini >= corte) return { m: agregar(sql, ini, fim), unicosCompletos: true };
  const hist = somarDiario(sql, diaBRT(ini), diaBRT(corte));
  const bruto = agregar(sql, corte, fim);
  const m = mesclar(hist, bruto);
  for (const ep of Object.keys(m)) m[ep].uv = (bruto[ep] && bruto[ep].uv) || 0; // uv só do trecho bruto
  return { m, unicosCompletos: false, unicosDesde: corte };
}

function serieDiaria(sql, ini, t) {
  preparar(sql);
  const dias = new Map(rows(sql, 'SELECT dia, linhas FROM dc_diario_dias WHERE dia >= ?', diaBRT(ini)).map((r) => [r.dia, r.linhas]));
  const valores = {};
  for (const r of rows(sql, "SELECT dia, m, v FROM dc_diario WHERE ep = '_todos' AND dia >= ? AND m IN ('c','uv','vis')", diaBRT(ini))) (valores[r.dia] = valores[r.dia] || {})[r.m] = r.v;
  const ext = {};
  for (const r of rows(sql, "SELECT dia, SUM(v) v FROM dc_diario WHERE dia >= ? AND m = 'e:dc_leitura_engajada' GROUP BY dia", diaBRT(ini))) ext[r.dia] = r.v;
  const out = [], hoje = diaBRT(t);
  for (let d = diaBRT(ini); d <= hoje; d = diaBRT(inicioDiaBRT(d) + DIA + 3600000)) {
    if (d === hoje) { const a = agregar(sql, inicioDiaBRT(d), t); const v = a._todos || {}; out.push({ d, c: v.c || 0, uv: v.uv || 0, eng: Object.keys(a).reduce((s, k) => s + ((a[k] || {})['e:dc_leitura_engajada'] || 0), 0), parcial: true }); continue; }
    if (!dias.has(d)) { out.push({ d, semColeta: true }); continue; }
    const v = valores[d] || {};
    out.push({ d, c: v.c || 0, uv: v.uv || 0, eng: ext[d] || 0, semDados: !dias.get(d) });
  }
  return out;
}
function serieHoraria(sql, t) {
  const r = rows(sql, "SELECT (ts - ?) / 3600000 h, COUNT(*) c, COUNT(DISTINCT session_id) uv FROM pageviews_raw WHERE ts >= ? AND path GLOB '/do-conves*' GROUP BY h", t - DIA, t - DIA);
  const m = new Map(r.map((x) => [x.h, x]));
  return Array.from({ length: 24 }, (_, h) => ({ d: new Date(t - DIA + h * 3600000 - BRT).toISOString().slice(11, 13) + 'h', c: (m.get(h) || {}).c || 0, uv: (m.get(h) || {}).uv || 0 }));
}

// Primeiras 24 h / 72 h / 7 dias após a publicação — compara episódios na mesma "idade".
function aposPublicacao(sql, eps, t) {
  const coleta = inicioColeta(sql);
  const limiteBruto = Math.max(t - DC_RETENCAO_DIAS * DIA, coleta || t);
  const out = {};
  for (const e of eps) {
    const pub = Date.parse(e.publicadoEm);
    if (!pub) continue;
    out[e.slug] = {};
    for (const [rot, h] of [['24h', 24], ['72h', 72], ['7d', 168]]) {
      const fim = pub + h * 3600000;
      if (pub >= limiteBruto) {
        const a = agregar(sql, pub, Math.min(fim, t), e.slug)[e.slug] || {};
        out[e.slug][rot] = { m: a, status: fim > t ? 'em_andamento' : 'completo', fonte: 'bruto' };
      } else out[e.slug][rot] = { status: 'indisponivel', motivo: coleta && pub < coleta ? 'publicado antes do início da coleta' : 'fora da retenção bruta (65 dias); o histórico diário não tem resolução por hora' };
    }
  }
  return out;
}

export function dcIntelRota(sql, url) {
  preparar(sql);
  const t = Date.now();
  if (url.pathname === '/dc-intel/consolidar') return json(dcConsolidar(sql, t));
  if (url.pathname === '/dc-intel/csv') {
    dcConsolidar(sql, t);
    const linhas = ['dia_brasilia,episodio,metrica,valor'];
    const dias = rows(sql, 'SELECT dia, linhas FROM dc_diario_dias ORDER BY dia');
    const porDia = new Map();
    for (const r of rows(sql, 'SELECT dia, ep, m, v FROM dc_diario ORDER BY dia, ep, m')) { if (!porDia.has(r.dia)) porDia.set(r.dia, []); porDia.get(r.dia).push(r); }
    for (const d of dias) {
      const rs = porDia.get(d.dia) || [];
      if (!rs.length) linhas.push(d.dia + ',_sem_dados,_dia_consolidado_sem_registros,0');
      for (const r of rs) linhas.push([r.dia, r.ep, '"' + String(r.m).replace(/"/g, '""') + '"', r.v].join(','));
    }
    return new Response(linhas.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=UTF-8', 'Content-Disposition': 'attachment; filename="do-conves-diario.csv"' } });
  }
  if (url.pathname === '/dc-intel/painel') {
    dcConsolidar(sql, t);
    const janela = url.searchParams.get('janela') || '30d';
    let eps = [];
    try { eps = JSON.parse(url.searchParams.get('eps') || '[]'); } catch (e) {}
    const coleta = inicioColeta(sql);
    const primeiroHist = (rows(sql, 'SELECT MIN(dia) d FROM dc_diario_dias')[0] || {}).d;
    const inicioDisponivel = Math.min(coleta || t, primeiroHist ? inicioDiaBRT(primeiroHist) : t);
    const dur = { '24h': DIA, '7d': 7 * DIA, '30d': 30 * DIA, '90d': 90 * DIA }[janela];
    const ini = dur ? t - dur : inicioDisponivel;
    const atual = periodo(sql, Math.max(ini, 0), t, t);
    const anterior = dur && t - 2 * dur >= inicioDisponivel - DIA ? periodo(sql, t - 2 * dur, ini, t) : null;
    const recorr = rows(sql, "SELECT COUNT(*) n FROM (SELECT session_id FROM pageviews_raw WHERE ts >= ? AND path GLOB '/do-conves*' GROUP BY session_id HAVING COUNT(DISTINCT (ts - " + BRT + ') / ' + DIA + ') > 1)', Math.max(ini, t - DC_RETENCAO_DIAS * DIA))[0];
    const multi = rows(sql, "SELECT COUNT(*) n FROM (SELECT session_id FROM pageviews_raw WHERE ts >= ? AND path GLOB '/do-conves/*' GROUP BY session_id HAVING COUNT(DISTINCT path) > 1)", Math.max(ini, t - DC_RETENCAO_DIAS * DIA))[0];
    const interno = rows(sql, "SELECT COUNT(*) c, COUNT(DISTINCT session_id) s FROM events WHERE ts >= ? AND name = 'dc_interno_view'", ini)[0];
    return json({
      janela, agora: t, ini, inicioColeta: coleta, inicioDisponivel, primeiroDiaHistorico: primeiroHist || null,
      atual, anterior, recorrentes: recorr ? recorr.n : 0, multiEpisodio: multi ? multi.n : 0,
      interno: { carregamentos: interno ? interno.c : 0, sessoes: interno ? interno.s : 0 },
      serie: janela === '24h' ? serieHoraria(sql, t) : serieDiaria(sql, ini, t),
      aposPublicacao: aposPublicacao(sql, eps, t)
    });
  }
  return json({ erro: 'nao_encontrado' }, 404);
}
function json(d, s) { return new Response(JSON.stringify(d), { status: s || 200, headers: { 'Content-Type': 'application/json' } }); }
