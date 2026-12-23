/* Do Convés Community 1.0 (22/12/2026) — Durable Object "DoConvesComunidade" (SQLite, plano free).
 *
 * Guarda curtidas, comentários, denúncias, bloqueios, perguntas, flags e o histórico de moderação.
 * NUNCA guarda e-mail, IP, nome real ou dados do Minha Escala: o usuário autenticado vira só o UUID da
 * conta Supabase (validado no Worker); o leitor anônimo vira o id aleatório de sessão que o portal já
 * usa (localStorage "ownews_sid" — não é fingerprint). O IP só entra como hash diário (sal + dia),
 * para limitar abuso, e é apagado em até 2 dias.
 *
 * Sem rota pública: só o Worker chega aqui (binding env.DC_COMUNIDADE), e o Worker valida tudo antes.
 * Isolamento "tipo RLS": o navegador nunca fala com este banco; cada operação confere dono/permissão aqui
 * dentro (editar/excluir só o próprio comentário; moderação só pela rota do Command Center).
 */
/* Limites em camadas (Release Control 1.0): conta → sessão → frequência → IP.
 * A bordo, dezenas ou centenas de pessoas saem pelo MESMO IP público (satélite/4G da unidade). Por isso o
 * IP só tem tetos altos, contra enxurrada automatizada; o limite fino é por pessoa (conta ou id anônimo).
 * Passou do teto de ids anônimos da rede no dia, a curtida anônima é recusada com 'limite_rede' e a tela
 * oferece entrar na Conta OW — curtida com conta não tem esse teto (1 por conta, por construção). */
const LIM = {
  curtirPessoaHora: 30,      // ações de curtir por conta ou id anônimo/hora
  curtirIpHora: 900,         // teto da rede inteira/hora (anti-enxurrada; uma plataforma cheia fica abaixo)
  anonimosPorIpEpDia: 80,    // ids anônimos distintos que curtem o MESMO episódio pela mesma rede no dia
  comentarHora: 5, comentarDia: 20, editarHora: 20,   // só com conta confirmada: por conta, nunca por IP
  curtirComentarioPessoaHora: 60, curtirComentarioIpHora: 1500,
  denunciarPessoaHora: 10, denunciarIpHora: 300
};
const STATUS = ['pendente', 'aprovado', 'rejeitado', 'oculto', 'excluido'];
const POR_PAGINA = 15;

export const DC_FLAGS_PADRAO = {
  curtidas: true,           // Fase 1: ligado
  comentarios: false,       // Fase 2: só liga depois de validar a autenticação (checklist no relatório)
  novosComentarios: true,   // chave de emergência (onda de spam): pausa envios/edições/respostas e mantém o publicado à vista
  autoAprovarConfiaveis: false // futura aprovação automática — desligada
};

function j(dados, status) {
  return new Response(JSON.stringify(dados), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=UTF-8' } });
}
const agora = () => Date.now();
const hora = (t) => Math.floor(t / 3600000);
const dia = (t) => new Date(t).toISOString().slice(0, 10);

export class DoConvesComunidade {
  constructor(state, env) {
    this.state = state;
    this.sql = state.storage.sql;
    const s = this.sql;
    s.exec('CREATE TABLE IF NOT EXISTS curtidas (ep TEXT NOT NULL, chave TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (ep, chave))');
    s.exec('CREATE TABLE IF NOT EXISTS comentarios (id INTEGER PRIMARY KEY AUTOINCREMENT, ep TEXT NOT NULL, uid TEXT NOT NULL, nome TEXT NOT NULL, texto TEXT NOT NULL, ' +
      'parent INTEGER, status TEXT NOT NULL, oficial INTEGER NOT NULL DEFAULT 0, criado INTEGER NOT NULL, editado INTEGER, moderado INTEGER, tem_link INTEGER NOT NULL DEFAULT 0)');
    s.exec('CREATE INDEX IF NOT EXISTS ix_com_ep ON comentarios (ep, status, parent)');
    s.exec('CREATE TABLE IF NOT EXISTS com_curtidas (cid INTEGER NOT NULL, chave TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (cid, chave))');
    s.exec('CREATE TABLE IF NOT EXISTS denuncias (id INTEGER PRIMARY KEY AUTOINCREMENT, cid INTEGER NOT NULL, chave TEXT NOT NULL, motivo TEXT NOT NULL, ts INTEGER NOT NULL, resolvida INTEGER NOT NULL DEFAULT 0, UNIQUE (cid, chave))');
    s.exec('CREATE TABLE IF NOT EXISTS bloqueados (uid TEXT PRIMARY KEY, motivo TEXT, ts INTEGER NOT NULL)');
    s.exec('CREATE TABLE IF NOT EXISTS perfis (uid TEXT PRIMARY KEY, nome TEXT NOT NULL, ts INTEGER NOT NULL)');
    s.exec('CREATE TABLE IF NOT EXISTS perguntas (ep TEXT PRIMARY KEY, texto TEXT NOT NULL, ts INTEGER NOT NULL)');
    s.exec('CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    s.exec('CREATE TABLE IF NOT EXISTS moderacao_log (id INTEGER PRIMARY KEY AUTOINCREMENT, cid INTEGER, uid TEXT, acao TEXT NOT NULL, detalhe TEXT, ts INTEGER NOT NULL)');
    s.exec('CREATE TABLE IF NOT EXISTS rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL)');
    s.exec('CREATE TABLE IF NOT EXISTS rl_sid (ip TEXT NOT NULL, ep TEXT NOT NULL, d TEXT NOT NULL, sid TEXT NOT NULL, PRIMARY KEY (ip, ep, d, sid))');
  }

  /* ---------- utilidades ---------- */
  one(q, ...p) { return [...this.sql.exec(q, ...p)][0] || null; }
  all(q, ...p) { return [...this.sql.exec(q, ...p)]; }
  limite(k, max, janelaMs) { // true = dentro do limite (e conta a tentativa)
    const t = agora(), r = this.one('SELECT n, exp FROM rl WHERE k = ?', k);
    if (!r || r.exp < t) { this.sql.exec('INSERT OR REPLACE INTO rl (k, n, exp) VALUES (?, 1, ?)', k, t + janelaMs); return true; }
    if (r.n >= max) return false;
    this.sql.exec('UPDATE rl SET n = n + 1 WHERE k = ?', k);
    return true;
  }
  flags() {
    const r = this.one("SELECT v FROM config WHERE k = 'flags'");
    let f = {};
    try { f = r ? JSON.parse(r.v) : {}; } catch (e) { f = {}; }
    return Object.assign({}, DC_FLAGS_PADRAO, f);
  }
  log(acao, cid, uid, detalhe) {
    this.sql.exec('INSERT INTO moderacao_log (cid, uid, acao, detalhe, ts) VALUES (?, ?, ?, ?, ?)', cid || null, uid || null, acao, detalhe ? String(detalhe).slice(0, 300) : null, agora());
  }
  async agendarLimpeza() {
    if (!(await this.state.storage.getAlarm())) await this.state.storage.setAlarm(agora() + 6 * 3600000);
  }
  async alarm() {
    const t = agora();
    this.sql.exec('DELETE FROM rl WHERE exp < ?', t);
    this.sql.exec('DELETE FROM rl_sid WHERE d < ?', dia(t - 2 * 86400000));
    await this.state.storage.setAlarm(t + 6 * 3600000);
  }
  publico(c, viewer) { // nunca devolve uid de terceiros
    return { id: c.id, nome: c.nome, texto: c.status === 'excluido' ? '' : c.texto, parent: c.parent, oficial: !!c.oficial, criado: c.criado, editado: c.editado || null,
      curtidas: c.curtidas || 0, curtiu: !!c.curtiu, meu: !!viewer && c.uid === viewer, status: c.status };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const p = url.pathname;
    const corpo = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    const q = (k) => url.searchParams.get(k) || '';
    await this.agendarLimpeza();
    const flags = this.flags();

    /* ---------- leitura pública ---------- */
    if (p === '/resumo') { // coleção /do-conves: os MESMOS contadores do /estado, de todos os episódios, numa leitura
      const curtidas = {}, comentarios = {};
      if (flags.curtidas) for (const r of this.all('SELECT ep, COUNT(*) c FROM curtidas GROUP BY ep')) curtidas[r.ep] = r.c;
      if (flags.comentarios) for (const r of this.all("SELECT ep, COUNT(*) c FROM comentarios WHERE status = 'aprovado' GROUP BY ep")) comentarios[r.ep] = r.c;
      return j({ curtidas, comentarios, flags: { curtidas: flags.curtidas, comentarios: flags.comentarios } });
    }
    if (p === '/estado') { // contadores reais do episódio + flags
      const ep = q('ep'), chaves = [q('u') ? 'u:' + q('u') : '', q('s') ? 's:' + q('s') : ''].filter(Boolean);
      const curtidas = this.one('SELECT COUNT(*) c FROM curtidas WHERE ep = ?', ep).c;
      const curtiu = chaves.length ? !!this.one('SELECT 1 x FROM curtidas WHERE ep = ? AND chave IN (' + chaves.map(() => '?').join(',') + ')', ep, ...chaves) : false;
      const comentarios = this.one("SELECT COUNT(*) c FROM comentarios WHERE ep = ? AND status = 'aprovado'", ep).c;
      const perg = this.one('SELECT texto FROM perguntas WHERE ep = ?', ep);
      const perfil = q('u') ? this.one('SELECT nome FROM perfis WHERE uid = ?', q('u')) : null;
      return j({ curtidas, curtiu, comentarios, pergunta: perg ? perg.texto : null, nome: perfil ? perfil.nome : null,
        bloqueado: q('u') ? !!this.one('SELECT 1 x FROM bloqueados WHERE uid = ?', q('u')) : false,
        flags: { curtidas: flags.curtidas, comentarios: flags.comentarios, novosComentarios: flags.novosComentarios } });
    }
    if (p === '/comentarios') {
      if (!flags.comentarios && !q('adm')) return j({ itens: [], total: 0, fim: true });
      const ep = q('ep'), uid = q('u') || null, sid = q('s') || null, pagina = Math.max(0, parseInt(q('pagina') || '0', 10) || 0);
      const ordem = q('ordem') === 'relevantes' ? 'curtidas DESC, c.criado DESC' : 'c.criado DESC';
      const chaves = [uid ? 'u:' + uid : '', sid ? 's:' + sid : ''].filter(Boolean);
      const curtiuSql = chaves.length ? '(SELECT COUNT(*) FROM com_curtidas cc WHERE cc.cid = c.id AND cc.chave IN (' + chaves.map(() => '?').join(',') + '))' : '0';
      const base = 'SELECT c.*, (SELECT COUNT(*) FROM com_curtidas cc WHERE cc.cid = c.id) curtidas, ' + curtiuSql + ' curtiu FROM comentarios c ';
      // Publicado = aprovado. O próprio autor do comentário também vê os seus pendentes, marcados como tal.
      const visivel = "(c.status = 'aprovado'" + (uid ? " OR (c.uid = ? AND c.status = 'pendente')" : '') + ')';
      const params = (extra) => [...chaves, ep, ...(uid ? [uid] : []), ...extra];
      const topo = this.all(base + 'WHERE c.ep = ? AND c.parent IS NULL AND ' + visivel + ' ORDER BY ' + ordem + ' LIMIT ? OFFSET ?', ...params([POR_PAGINA + 1, pagina * POR_PAGINA]));
      const fim = topo.length <= POR_PAGINA;
      const ids = topo.slice(0, POR_PAGINA).map((c) => c.id);
      const respostas = ids.length ? this.all(base + 'WHERE c.ep = ? AND c.parent IN (' + ids.map(() => '?').join(',') + ') AND ' + visivel + ' ORDER BY c.criado ASC LIMIT 300',
        ...chaves, ep, ...ids, ...(uid ? [uid] : [])) : [];
      const total = this.one("SELECT COUNT(*) c FROM comentarios WHERE ep = ? AND status = 'aprovado'", ep).c;
      return j({ itens: topo.slice(0, POR_PAGINA).map((c) => Object.assign(this.publico(c, uid), { respostas: respostas.filter((r) => r.parent === c.id).map((r) => this.publico(r, uid)) })), total, fim });
    }

    /* ---------- curtidas (sem cadastro) ---------- */
    if (p === '/curtir') {
      if (!flags.curtidas) return j({ erro: 'desativado' }, 403);
      const { ep, uid, sid, ip, on } = corpo;
      if (!ep || (!uid && !sid)) return j({ erro: 'invalido' }, 400);
      const chave = uid ? 'u:' + uid : 's:' + sid;
      if (!this.limite('curtir:p:' + chave, LIM.curtirPessoaHora, 3600000)) return j({ erro: 'limite' }, 429);
      if (!this.limite('curtir:ip:' + ip, LIM.curtirIpHora, 3600000)) return j({ erro: 'limite_rede' }, 429);
      if (!uid && on) { // anônimo: teto de ids diferentes curtindo o mesmo episódio pela mesma rede no dia
        const d = dia(agora());
        const ja = this.one('SELECT 1 x FROM rl_sid WHERE ip = ? AND ep = ? AND d = ? AND sid = ?', ip, ep, d, sid);
        if (!ja) {
          const n = this.one('SELECT COUNT(*) c FROM rl_sid WHERE ip = ? AND ep = ? AND d = ?', ip, ep, d).c;
          if (n >= LIM.anonimosPorIpEpDia) return j({ erro: 'limite_rede' }, 429);
          this.sql.exec('INSERT INTO rl_sid (ip, ep, d, sid) VALUES (?, ?, ?, ?)', ip, ep, d, sid);
        }
      }
      if (uid && sid) this.sql.exec('DELETE FROM curtidas WHERE ep = ? AND chave = ?', ep, 's:' + sid); // une anônimo → conta
      if (on) this.sql.exec('INSERT OR IGNORE INTO curtidas (ep, chave, ts) VALUES (?, ?, ?)', ep, chave, agora());
      else this.sql.exec('DELETE FROM curtidas WHERE ep = ? AND chave IN (?, ?)', ep, chave, sid ? 's:' + sid : chave);
      return j({ curtidas: this.one('SELECT COUNT(*) c FROM curtidas WHERE ep = ?', ep).c, curtiu: !!on });
    }

    /* ---------- comentários (exige conta validada no Worker) ---------- */
    if (p === '/perfil') {
      const { uid, nome } = corpo;
      if (!uid || !nome) return j({ erro: 'invalido' }, 400);
      this.sql.exec('INSERT OR REPLACE INTO perfis (uid, nome, ts) VALUES (?, ?, ?)', uid, nome, agora());
      return j({ ok: true, nome });
    }
    if (p === '/comentar') {
      if (!flags.comentarios || !flags.novosComentarios) return j({ erro: 'desativado' }, 403);
      const { ep, uid, texto, parent, temLink } = corpo;
      if (this.one('SELECT 1 x FROM bloqueados WHERE uid = ?', uid)) return j({ erro: 'bloqueado' }, 403);
      const perfil = this.one('SELECT nome FROM perfis WHERE uid = ?', uid);
      if (!perfil) return j({ erro: 'sem_nome' }, 400);
      if (!this.limite('com:h:' + uid, LIM.comentarHora, 3600000) || !this.limite('com:d:' + uid, LIM.comentarDia, 86400000)) return j({ erro: 'limite' }, 429);
      let pai = null;
      if (parent) { // profundidade máxima 1: só se responde a comentário de topo, aprovado, do mesmo episódio
        const c = this.one("SELECT id, parent, ep FROM comentarios WHERE id = ? AND status = 'aprovado'", parent);
        if (!c || c.ep !== ep || c.parent) return j({ erro: 'resposta_invalida' }, 400);
        pai = c.id;
      }
      // Aprovação prévia obrigatória (autoAprovarConfiaveis existe, mas fica desligado).
      const r = this.one("INSERT INTO comentarios (ep, uid, nome, texto, parent, status, criado, tem_link) VALUES (?, ?, ?, ?, ?, 'pendente', ?, ?) RETURNING id",
        ep, uid, perfil.nome, texto, pai, agora(), temLink ? 1 : 0);
      this.log('enviado', r.id, uid, ep);
      return j({ ok: true, id: r.id, status: 'pendente' });
    }
    if (p === '/editar') {
      if (!flags.comentarios || !flags.novosComentarios) return j({ erro: 'desativado' }, 403);
      const { id, uid, texto, temLink } = corpo;
      const c = this.one('SELECT uid, status FROM comentarios WHERE id = ?', id);
      if (!c || c.uid !== uid || c.status === 'excluido' || c.status === 'rejeitado') return j({ erro: 'nao_permitido' }, 403);
      if (!this.limite('edit:' + uid, LIM.editarHora, 3600000)) return j({ erro: 'limite' }, 429);
      // Texto editado volta para a fila: nada muda em público sem nova aprovação.
      this.sql.exec("UPDATE comentarios SET texto = ?, editado = ?, status = 'pendente', tem_link = ? WHERE id = ?", texto, agora(), temLink ? 1 : 0, id);
      this.log('editado', id, uid);
      return j({ ok: true, status: 'pendente' });
    }
    if (p === '/excluir') {
      const { id, uid } = corpo;
      const c = this.one('SELECT uid FROM comentarios WHERE id = ?', id);
      if (!c || c.uid !== uid) return j({ erro: 'nao_permitido' }, 403);
      this.sql.exec("UPDATE comentarios SET texto = '', status = 'excluido' WHERE id = ?", id);
      this.log('excluido_pelo_autor', id, uid);
      return j({ ok: true });
    }
    if (p === '/curtir-comentario') {
      const { id, uid, sid, ip, on } = corpo;
      const chave = uid ? 'u:' + uid : 's:' + sid;
      if (!this.limite('ccurtir:p:' + chave, LIM.curtirComentarioPessoaHora, 3600000)) return j({ erro: 'limite' }, 429);
      if (!this.limite('ccurtir:ip:' + ip, LIM.curtirComentarioIpHora, 3600000)) return j({ erro: 'limite_rede' }, 429);
      if (!this.one("SELECT 1 x FROM comentarios WHERE id = ? AND status = 'aprovado'", id)) return j({ erro: 'invalido' }, 400);
      if (uid && sid) this.sql.exec('DELETE FROM com_curtidas WHERE cid = ? AND chave = ?', id, 's:' + sid);
      if (on) this.sql.exec('INSERT OR IGNORE INTO com_curtidas (cid, chave, ts) VALUES (?, ?, ?)', id, chave, agora());
      else this.sql.exec('DELETE FROM com_curtidas WHERE cid = ? AND chave IN (?, ?)', id, chave, sid ? 's:' + sid : chave);
      return j({ curtidas: this.one('SELECT COUNT(*) c FROM com_curtidas WHERE cid = ?', id).c, curtiu: !!on });
    }
    if (p === '/denunciar') {
      const { id, uid, sid, ip, motivo } = corpo;
      if (!this.limite('den:p:' + (uid ? 'u:' + uid : 's:' + sid), LIM.denunciarPessoaHora, 3600000)) return j({ erro: 'limite' }, 429);
      if (!this.limite('den:ip:' + ip, LIM.denunciarIpHora, 3600000)) return j({ erro: 'limite_rede' }, 429);
      if (!this.one("SELECT 1 x FROM comentarios WHERE id = ? AND status = 'aprovado'", id)) return j({ erro: 'invalido' }, 400);
      this.sql.exec('INSERT OR IGNORE INTO denuncias (cid, chave, motivo, ts) VALUES (?, ?, ?, ?)', id, uid ? 'u:' + uid : 's:' + sid, motivo, agora());
      this.log('denunciado', id, null, motivo);
      return j({ ok: true });
    }
    if (p === '/meus-dados' && request.method === 'POST') { // LGPD: apaga tudo que é do usuário
      const { uid, contaExcluida } = corpo;
      if (!uid) return j({ erro: 'invalido' }, 400);
      const n = this.one('SELECT COUNT(*) c FROM comentarios WHERE uid = ?', uid).c;
      this.sql.exec("UPDATE moderacao_log SET uid = 'removido' WHERE uid = ?", uid);
      // Bloqueio continua valendo se a pessoa só limpou a Conversa (senão limpar = se desbloquear). Com a
      // Conta OW excluída, o id não volta a existir (conta nova = id novo): o registro sai.
      if (contaExcluida) this.sql.exec('DELETE FROM bloqueados WHERE uid = ?', uid);
      this.sql.exec("UPDATE comentarios SET texto = '', nome = 'Conta removida', status = 'excluido', uid = 'removido' WHERE uid = ?", uid);
      this.sql.exec('DELETE FROM curtidas WHERE chave = ?', 'u:' + uid);
      this.sql.exec('DELETE FROM com_curtidas WHERE chave = ?', 'u:' + uid);
      this.sql.exec('DELETE FROM denuncias WHERE chave = ?', 'u:' + uid);
      this.sql.exec('DELETE FROM perfis WHERE uid = ?', uid);
      this.log(contaExcluida ? 'conta_excluida' : 'dados_removidos', null, null, n + ' comentários');
      return j({ ok: true, comentarios: n });
    }

    /* ---------- moderação (o Worker só chega aqui com sessão do Command Center) ---------- */
    if (p === '/adm/lista') {
      const st = q('status') || 'pendente';
      let itens;
      if (st === 'denunciados') {
        itens = this.all('SELECT c.*, COUNT(d.id) denuncias, GROUP_CONCAT(d.motivo) motivos FROM comentarios c JOIN denuncias d ON d.cid = c.id AND d.resolvida = 0 GROUP BY c.id ORDER BY denuncias DESC, c.criado DESC LIMIT 200');
      } else {
        if (!STATUS.includes(st)) return j({ erro: 'status' }, 400);
        itens = this.all('SELECT c.*, (SELECT COUNT(*) FROM denuncias d WHERE d.cid = c.id AND d.resolvida = 0) denuncias FROM comentarios c WHERE c.status = ? ORDER BY c.criado ' + (st === 'pendente' ? 'ASC' : 'DESC') + ' LIMIT 200', st);
      }
      const cont = {};
      for (const r of this.all('SELECT status, COUNT(*) c FROM comentarios GROUP BY status')) cont[r.status] = r.c;
      cont.denunciados = this.one('SELECT COUNT(DISTINCT cid) c FROM denuncias WHERE resolvida = 0').c;
      return j({ itens, contagem: cont, bloqueados: this.all('SELECT * FROM bloqueados ORDER BY ts DESC'), flags });
    }
    if (p === '/adm/acao') {
      const { ids, acao } = corpo;
      const mapa = { aprovar: 'aprovado', rejeitar: 'rejeitado', ocultar: 'oculto', restaurar: 'aprovado' };
      if (!Array.isArray(ids) || !ids.length || ids.length > 100 || (!mapa[acao] && acao !== 'descartar_denuncia')) return j({ erro: 'invalido' }, 400);
      for (const id of ids) {
        if (acao === 'descartar_denuncia') { this.sql.exec('UPDATE denuncias SET resolvida = 1 WHERE cid = ?', id); this.log('denuncia_descartada', id); continue; }
        this.sql.exec("UPDATE comentarios SET status = ?, moderado = ? WHERE id = ? AND status != 'excluido'", mapa[acao], agora(), id);
        if (acao !== 'aprovar') this.sql.exec('UPDATE denuncias SET resolvida = 1 WHERE cid = ?', id);
        this.log(acao, id);
      }
      return j({ ok: true, n: ids.length });
    }
    if (p === '/adm/bloquear') {
      const { uid, motivo, desbloquear } = corpo;
      if (!uid) return j({ erro: 'invalido' }, 400);
      if (desbloquear) { this.sql.exec('DELETE FROM bloqueados WHERE uid = ?', uid); this.log('desbloqueado', null, uid); }
      else {
        this.sql.exec('INSERT OR REPLACE INTO bloqueados (uid, motivo, ts) VALUES (?, ?, ?)', uid, String(motivo || '').slice(0, 200), agora());
        this.sql.exec("UPDATE comentarios SET status = 'oculto', moderado = ? WHERE uid = ? AND status IN ('pendente', 'aprovado')", agora(), uid);
        this.log('bloqueado', null, uid, motivo);
      }
      return j({ ok: true });
    }
    if (p === '/adm/resposta') { // resposta oficial do autor: entra aprovada, marcada como oficial
      const { parent, texto, ep, autor } = corpo;
      const c = this.one('SELECT id, parent, ep FROM comentarios WHERE id = ?', parent);
      if (!c || c.parent || c.ep !== ep) return j({ erro: 'invalido' }, 400);
      if (c && !this.one("SELECT 1 x FROM comentarios WHERE id = ? AND status = 'aprovado'", parent)) this.sql.exec("UPDATE comentarios SET status = 'aprovado', moderado = ? WHERE id = ?", agora(), parent);
      const r = this.one("INSERT INTO comentarios (ep, uid, nome, texto, parent, status, oficial, criado, moderado) VALUES (?, 'autor', ?, ?, ?, 'aprovado', 1, ?, ?) RETURNING id",
        ep, autor, texto, parent, agora(), agora());
      this.log('resposta_oficial', r.id, null, 'em resposta a ' + parent);
      return j({ ok: true, id: r.id });
    }
    if (p === '/adm/pergunta') {
      const { ep, texto } = corpo;
      if (!ep) return j({ erro: 'invalido' }, 400);
      if (texto) this.sql.exec('INSERT OR REPLACE INTO perguntas (ep, texto, ts) VALUES (?, ?, ?)', ep, texto, agora());
      else this.sql.exec('DELETE FROM perguntas WHERE ep = ?', ep);
      this.log('pergunta', null, null, ep);
      return j({ ok: true });
    }
    if (p === '/adm/perguntas') return j({ itens: this.all('SELECT * FROM perguntas') });
    if (p === '/adm/flags') {
      const novo = Object.assign({}, flags);
      for (const k of Object.keys(DC_FLAGS_PADRAO)) if (typeof corpo[k] === 'boolean') novo[k] = corpo[k];
      this.sql.exec("INSERT OR REPLACE INTO config (k, v) VALUES ('flags', ?)", JSON.stringify(novo));
      this.log('flags', null, null, JSON.stringify(novo));
      return j({ ok: true, flags: novo });
    }
    if (p === '/adm/log') return j({ itens: this.all('SELECT * FROM moderacao_log ORDER BY id DESC LIMIT 200') });
    if (p === '/adm/metricas') { // só contagens reais, por episódio e por dia (dia em horário de Brasília)
      const desde = parseInt(q('desde') || '0', 10) || 0, ate = parseInt(q('ate') || '0', 10) || 9e15;
      const porEp = (sqlq) => { const o = {}; for (const r of this.all(sqlq, desde, ate)) o[r.ep] = r.c; return o; };
      const DIA_BRT = "substr(datetime((X - 10800000) / 1000, 'unixepoch'), 1, 10)";
      const out = {
        curtidas: porEp('SELECT ep, COUNT(*) c FROM curtidas WHERE ts >= ? AND ts < ? GROUP BY ep'),
        curtidasTotal: (() => { const o = {}; for (const r of this.all('SELECT ep, COUNT(*) c FROM curtidas GROUP BY ep')) o[r.ep] = r.c; return o; })(),
        comentarios: porEp("SELECT ep, COUNT(*) c FROM comentarios WHERE status = 'aprovado' AND parent IS NULL AND oficial = 0 AND criado >= ? AND criado < ? GROUP BY ep"),
        respostas: porEp("SELECT ep, COUNT(*) c FROM comentarios WHERE status = 'aprovado' AND parent IS NOT NULL AND criado >= ? AND criado < ? GROUP BY ep"),
        pendentes: porEp("SELECT ep, COUNT(*) c FROM comentarios WHERE status = 'pendente' AND criado >= ? AND criado < ? GROUP BY ep"),
        diario: this.all('SELECT ' + DIA_BRT.replace('X', 'ts') + ' d, COUNT(*) c FROM curtidas WHERE ts >= ? AND ts < ? GROUP BY d ORDER BY d', desde, ate),
        diarioComentarios: this.all('SELECT ' + DIA_BRT.replace('X', 'criado') + " d, COUNT(*) c FROM comentarios WHERE status = 'aprovado' AND criado >= ? AND criado < ? GROUP BY d ORDER BY d", desde, ate),
        aposPublicacao: {}
      };
      let eps = [];
      try { eps = JSON.parse(q('eps') || '[]'); } catch (e) {}
      for (const e of eps) { // curtidas e comentários nas primeiras 24 h / 72 h / 7 dias de cada episódio
        const pub = Date.parse(e.publicadoEm); if (!pub) continue;
        out.aposPublicacao[e.slug] = {};
        for (const [rot, h] of [['24h', 24], ['72h', 72], ['7d', 168]]) {
          const fim = pub + h * 3600000;
          out.aposPublicacao[e.slug][rot] = {
            curtidas: this.one('SELECT COUNT(*) c FROM curtidas WHERE ep = ? AND ts >= ? AND ts < ?', e.slug, pub, fim).c,
            comentarios: this.one("SELECT COUNT(*) c FROM comentarios WHERE ep = ? AND status = 'aprovado' AND oficial = 0 AND criado >= ? AND criado < ?", e.slug, pub, fim).c
          };
        }
      }
      return j(out);
    }
    return j({ erro: 'nao_encontrado' }, 404);
  }
}
