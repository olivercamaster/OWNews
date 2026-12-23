/* Do Convés Community 1.0 (22/12/2026) — lado Worker: HTML da barra de interação e da Conversa de Convés,
 * rotas públicas /api/dc/*, moderação /api/cc/dc/* + página /command-center/do-conves, e as métricas
 * editoriais. Fica num módulo para o worker.js não crescer (limite de tamanho).
 *
 * Segurança (nada depende do navegador):
 * - toda escrita confere Origin (mesmo site), bloqueia robôs pelo User-Agent e passa por limite de taxa
 *   no Durable Object (IP só como hash diário, nunca guardado puro);
 * - comentar/editar/excluir exige token válido da conta Supabase do Minha Escala, conferido no servidor
 *   (/auth/v1/user) e com e-mail confirmado; nunca se guarda nem se mostra o e-mail;
 * - o texto é guardado como texto puro (sem HTML), com limites; a página só usa textContent — sem XSS;
 * - moderação só com a sessão do Command Center (mesma senha/cookie já existentes) + Origin;
 * - nenhuma chave privilegiada do Supabase: só a chave pública, que já está no portal.
 */
import { DC_FLAGS_PADRAO } from './comunidade-do.js';

const SUPA = 'https://awyowuhwkqfyhwgdpepp.supabase.co';
const SUPA_KEY = 'sb_publishable_9cRatirjls8SQIoHdTUkLQ_8jt6psGt';
export const DC_COM_JS_VERSAO = '891b80ec22'; // sha256(public/js/do-conves-comunidade.js)[0:10] — o teste confere
export const DC_MET_JS_VERSAO = '467f96ccd5'; // sha256(public/js/do-conves-metricas.js)[0:10] — o teste confere
export const DC_CC_JS_VERSAO = '162c98577b';   // sha256(public/js/cc-do-conves.js)[0:10] — o teste confere
export const DC_TEXTO_MAX = 1500, DC_TEXTO_MIN = 3, DC_NOME_MAX = 40;
export const DC_AVISO_MODERACAO = 'Seu comentário foi enviado e está aguardando moderação.';
export const DC_REGRAS = [
  'Compartilhe experiências, opiniões e aprendizados com respeito. Críticas profissionais são bem-vindas.',
  'Não divulgue informações operacionais confidenciais nem dados que possam comprometer a segurança das operações.',
  'Não exponha colegas nem dados pessoais de terceiros (nomes, fotos, documentos, telefones).',
  'Sem ataques pessoais, assédio, discriminação, spam ou publicidade.',
  'Todo comentário é lido antes de ser publicado. Você pode editar ou excluir os seus a qualquer momento.'
];

// Textos de privacidade e termos da Conversa de Convés e das curtidas (entram nas páginas /privacidade e
// /termos-de-uso; ficam aqui para o worker.js não crescer). Descrevem só o que o código faz de fato.
export const DC_PRIVACIDADE_HTML = '<div class="area-group" id="do-conves-comunidade">' +
  '<h2>Curtidas e Conversa de Convés (Do Convés)</h2>' +
  '<p class="area-desc"><strong>Curtir</strong> não exige cadastro: guardamos só que aquele identificador aleatório de sessão do seu navegador (o mesmo dos contadores anônimos) curtiu o episódio. Se você estiver na sua Conta OW, a curtida fica ligada à conta, sem nenhum outro dado. Para evitar abuso, o endereço IP é usado apenas como resumo criptográfico diário (não reversível), apagado em até 2 dias.</p>' +
  '<p class="area-desc"><strong>Comentar</strong> exige a Conta OW (a mesma do Minha Escala) com e-mail confirmado. Publicamos apenas o nome de exibição que você escolher (pode ser apelido) e o texto, depois de lido pela moderação. Seu e-mail, sua escala e os demais dados do Minha Escala nunca aparecem nem são usados na conversa. Guardamos o histórico de moderação (aprovado, rejeitado, ocultado, denúncias) para segurança da comunidade.</p>' +
  '<p class="area-desc">Você pode editar ou excluir cada comentário seu a qualquer momento e, na própria Conversa de Convés, apagar de uma vez todos os seus comentários, curtidas e o nome de exibição. Ao <a href="/excluir-conta">excluir a Conta OW</a>, tudo isso é apagado junto, automaticamente: você não precisa pedir em outro lugar. Curtidas feitas sem conta ficam só com o identificador aleatório do navegador, que não leva a você.</p>' +
  '</div>';
export const DC_TERMOS_HTML = '<div class="area-group" id="conversa-de-conves">' +
  '<h2>Conversa de Convés (comentários do Do Convés)</h2>' +
  '<p class="area-desc">Ao comentar, você continua dono do que escreveu e autoriza o OWNews a exibir o texto junto ao episódio. Todo comentário passa por moderação antes de aparecer e pode ser recusado ou ocultado se descumprir as regras: não divulgar informações operacionais confidenciais nem dados que comprometam a segurança das operações; não expor colegas nem dados pessoais de terceiros; sem ataques pessoais, assédio, discriminação, spam ou publicidade. Críticas profissionais legítimas são bem-vindas. Contas que descumprirem as regras repetidamente podem ser bloqueadas. As opiniões nos comentários são dos seus autores.</p>' +
  '</div>';

// Pergunta contextual de cada episódio (editável no painel; o painel tem prioridade sobre esta lista).
export const DC_PERGUNTAS = {
  'o-offshore-nao-e-um-morango': 'O que ninguém te contou sobre o offshore antes do seu primeiro embarque?',
  'o-offshore-que-construimos-para-as-proximas-geracoes': 'Que lição de segurança você aprendeu com os mais antigos e passa adiante hoje?',
  'sem-o-meu-time-eu-nao-sou-ninguem': 'Qual líder marcou a sua carreira a bordo, e por quê?',
  'voce-tem-psicologico-para-trabalhar-offshore': 'O que mais pesa para você na rotina embarcada, e o que te ajuda a seguir?',
  'seu-amigo-de-embarque-e-realmente-seu-amigo': 'Você já precisou separar amizade e responsabilidade profissional a bordo? Como foi?',
  'voce-quer-uma-promocao-ou-esta-preparado-para-ela': 'Na sua experiência, o que mostra que alguém está pronto para o próximo cargo?',
  'em-2019-eu-quis-abandonar-o-offshore': 'Você já pensou em deixar o offshore? O que pesou na sua decisão?'
};
export function dcPergunta(a) {
  if (a.pergunta) return a.pergunta;
  if (DC_PERGUNTAS[a.slug]) return DC_PERGUNTAS[a.slug];
  // Episódio novo sem pergunta cadastrada: a pergunta cita o próprio tema (nunca uma frase genérica igual
  // para todos). A edição troca pelo painel do Command Center.
  return 'Depois de ler “' + a.titulo + '”, que experiência sua a bordo conversa com este episódio?';
}

/* ---------- HTML do editorial ---------- */
const ICO = {
  coracao: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.4-9.3-9.2C1.5 8 3.6 4.5 7.1 4.5c2 0 3.5 1.1 4.9 2.9 1.4-1.8 2.9-2.9 4.9-2.9 3.5 0 5.6 3.5 4.4 6.8-1.8 4.8-9.3 9.2-9.3 9.2z"/></svg>',
  balao: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H9l-5 4v-14z"/></svg>',
  enviar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>'
};
/* Compartilhar (23/12/2026, feedback de leitor: "só vem pedaços pequenos"). Duas opções, com nomes distintos:
 * 1) "Compartilhar história completa" = a URL canônica do capítulo (título, resumo e imagem de apresentação via Open Graph);
 * 2) "Compartilhar trechos nos Stories" = as 5 artes (galeria do stories.js), que são TRECHOS.
 * A história completa aparece no início e no fim do capítulo; os canais ficam à vista no fim. */
const CANAIS = [['whatsapp', 'WhatsApp'], ['telegram', 'Telegram'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn']];
function dcCanaisHtml(id, oculto) {
  return '<div class="dc-share" id="' + id + '"' + (oculto ? ' hidden' : '') + '>' +
    CANAIS.map((c) => '<a class="dc-share-op" data-canal="' + c[0] + '" href="#" target="_blank" rel="noopener">' + c[1] + '</a>').join('') +
    '<button type="button" class="dc-share-op" data-canal="copiar">Copiar link</button>' +
    '<p class="dc-share-status" aria-live="polite"></p></div>';
}
/* Topo do capítulo (logo abaixo de autor/data): visível já no HTML para não empurrar o texto depois. */
export function dcShareTopoHtml() {
  return '<div class="dc-share-topo" id="dcShareTopo">' +
    '<button type="button" class="dc-bt-topo" data-acao="compartilhar-topo" aria-expanded="false" aria-controls="dcShareTopoCanais">' + ICO.enviar + '<span>Compartilhar história completa</span></button>' +
    '<a class="dc-ir-stories" href="#dcStory" data-acao="stories">ou trechos nos Stories</a>' +
    dcCanaisHtml('dcShareTopoCanais', true) + '</div>';
}
export function dcInteracaoHtml(a, esc, urlCanonica) {
  const t = esc(a.titulo), u = esc(urlCanonica);
  return '<section class="dc-interacao" id="dcInteracao" hidden aria-label="Interagir com o capítulo" data-ep="' + esc(a.slug) + '" data-url="' + u + '" data-titulo="' + t + '">' +
    '<div class="dc-share-completo">' +
    '<h2 class="dc-share-tit">Compartilhar a história completa</h2>' +
    '<p class="dc-share-sub">Envia o link do capítulo inteiro, com título, resumo e imagem de apresentação.</p>' +
    '<button type="button" class="dc-bt-primario dc-bt-completo" data-acao="compartilhar" aria-controls="dcShare">' + ICO.enviar + '<span>Compartilhar história completa</span></button>' +
    dcCanaisHtml('dcShare', false) + '</div>' +
    '<div class="dc-barra">' +
    '<button type="button" class="dc-bt dc-curtir" data-acao="curtir" aria-pressed="false" hidden>' + ICO.coracao + '<span class="dc-n" data-n="curtidas">Curtir</span></button>' +
    '<a class="dc-bt dc-ir-conversa" href="#conversa" data-acao="conversa" hidden>' + ICO.balao + '<span class="dc-n" data-n="comentarios">Comentar</span></a>' +
    '</div>' +
    '</section>' +
    '<section class="dc-conversa" id="conversa" hidden aria-labelledby="dcConversaTit" data-ep="' + esc(a.slug) + '">' +
    '<h2 id="dcConversaTit">Conversa de Convés</h2><p class="dc-conversa-sub">Quem vive o offshore também tem voz.</p>' +
    '<p class="dc-pergunta" data-pergunta>' + esc(dcPergunta(a)) + '</p>' +
    '<div class="dc-form-area"></div>' +
    '<div class="dc-conversa-topo"><span class="dc-conversa-total" aria-live="polite"></span>' +
    '<label class="dc-ordem">Ordenar <select data-ordem><option value="recentes">Mais recentes</option><option value="relevantes">Mais relevantes</option></select></label></div>' +
    '<ol class="dc-lista-com" aria-live="polite"></ol>' +
    '<button type="button" class="dc-mais-com" hidden>Carregar mais comentários</button>' +
    '<details class="dc-regras"><summary>Regras da Conversa de Convés</summary><ul>' + DC_REGRAS.map((r) => '<li>' + esc(r) + '</li>').join('') + '</ul>' +
    '<p>Dúvidas e pedidos sobre seus dados: veja a <a href="/privacidade">Política de Privacidade</a>.</p></details>' +
    '</section>' +
    '<script src="/js/do-conves-comunidade.js?v=' + DC_COM_JS_VERSAO + '" defer></script>' +
    '<script src="/js/do-conves-metricas.js?v=' + DC_MET_JS_VERSAO + '" defer></script>';
}

/* ---------- validação ---------- */
export function dcLimparTexto(t) {
  let s = String(t == null ? '' : t).normalize('NFC').replace(/\r\n?/g, '\n');
  s = s.replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, ''); // controles e bidi
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return s;
}
export function dcValidarTexto(t) {
  const s = dcLimparTexto(t);
  if (s.length < DC_TEXTO_MIN) return { erro: 'curto' };
  if (s.length > DC_TEXTO_MAX) return { erro: 'longo' };
  if ((s.match(/https?:\/\/|www\./gi) || []).length > 2) return { erro: 'links' };
  return { texto: s, temLink: /https?:\/\/|www\./i.test(s) };
}
export function dcValidarNome(n) {
  const s = dcLimparTexto(n).replace(/\s+/g, ' ');
  if (s.length < 2 || s.length > DC_NOME_MAX) return { erro: 'nome' };
  if (!/^[\p{L}\p{N} .'\-]+$/u.test(s)) return { erro: 'nome' };
  // Ninguém se passa pelo autor, pela redação ou pela moderação.
  if (/oliver\s*camacam|ownews|do\s*conv[eé]s|modera[cç][aã]o|administra/i.test(s)) return { erro: 'nome_reservado' };
  return { nome: s };
}
const MOTIVOS = ['confidencial', 'exposicao', 'dados_pessoais', 'ataque', 'assedio', 'spam', 'seguranca', 'outro'];

/* ---------- contexto da requisição ---------- */
const cacheUsuario = new Map(); // token → { exp, u } (por isolate, 60 s)
async function sha(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
// Validade declarada no próprio token (só para LIMITAR o cache; quem atesta o token é o Supabase).
function expiraEm(tok) {
  try { const p = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return typeof p.exp === 'number' ? p.exp * 1000 : 0; } catch (e) { return 0; }
}
export async function dcUsuario(request, fetcher, semCache) {
  const h = request.headers.get('Authorization') || '';
  const m = h.match(/^Bearer ([A-Za-z0-9._-]{20,4000})$/);
  if (!m) return null;
  const k = await sha(m[1]);
  const c = cacheUsuario.get(k);
  if (!semCache && c && c.exp > Date.now()) return c.u;
  try {
    const r = await (fetcher || fetch)(SUPA + '/auth/v1/user', { headers: { Authorization: 'Bearer ' + m[1], apikey: SUPA_KEY } });
    if (!r.ok) return null;
    const d = await r.json();
    if (!d || !/^[0-9a-f-]{36}$/i.test(d.id || '')) return null;
    const u = { id: d.id, confirmado: !!(d.email_confirmed_at || d.confirmed_at) }; // só isto sai daqui: sem e-mail
    if (cacheUsuario.size > 500) cacheUsuario.clear();
    // Nunca além do vencimento do próprio token; sem 'exp' legível, sem cache.
    const lim = Math.min(Date.now() + 60000, expiraEm(m[1]));
    if (lim > Date.now()) cacheUsuario.set(k, { exp: lim, u });
    return u;
  } catch (e) { return null; }
}
function json(d, status) {
  return new Response(JSON.stringify(d), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=UTF-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
const SID = /^[A-Za-z0-9-]{8,64}$/;
function mesmoSite(request, url) {
  const o = request.headers.get('Origin');
  return !!o && (o === url.origin || o === 'https://ownews.com.br');
}

/* ---------- exclusão integrada da Conta OW (Release Control 1.0) ----------
 * /api/conta/excluir: 1) o Worker confirma o token no Supabase (sem cache); 2) apaga a Conversa de Convés
 * dessa conta (comentários, curtidas, nome, denúncias, bloqueio, id no histórico de moderação); 3) só
 * então repassa ao coletor, que exclui a conta (único lugar com a chave administrativa). Se o passo 2
 * falhar, a conta NÃO é excluída — nada fica órfão de uma conta que não existe mais. */
export async function dcExcluirConta(request, env, coletorBase, fetcher) {
  if (request.method !== 'POST') return json({ ok: false, erro: 'metodo' }, 405);
  const u = await dcUsuario(request, fetcher, true);
  if (!u) return json({ ok: false, erro: 'sessao' }, 401);
  let conversa = 0;
  if (env.DC_COMUNIDADE) {
    try {
      const stub = env.DC_COMUNIDADE.get(env.DC_COMUNIDADE.idFromName('global'));
      const r = await stub.fetch('https://dc.interno/meus-dados', { method: 'POST', body: JSON.stringify({ uid: u.id, contaExcluida: true }) });
      if (!r.ok) throw new Error('dc ' + r.status);
      conversa = (await r.json()).comentarios || 0;
    } catch (e) { return json({ ok: false, erro: 'falha' }, 503); }
  }
  cacheUsuario.clear();
  try {
    const r = await (fetcher || fetch)(coletorBase + '/conta/excluir', { method: 'POST', headers: { Authorization: request.headers.get('Authorization') || '' } });
    let d = {};
    try { d = JSON.parse(await r.text()); } catch (e) { d = { ok: r.ok }; }
    d.conversa = { apagada: true, comentarios: conversa };
    return json(d, r.status);
  } catch (e) { return json({ ok: false, erro: 'falha', conversa: { apagada: true, comentarios: conversa } }, 502); }
}

/* ---------- rotas públicas /api/dc/* ---------- */
export async function dcRotaPublica(request, env, url, deps) {
  if (!url.pathname.startsWith('/api/dc/')) return null;
  if (!env.DC_COMUNIDADE) return json({ erro: 'indisponivel' }, 503);
  const acao = url.pathname.slice(8);
  const stub = env.DC_COMUNIDADE.get(env.DC_COMUNIDADE.idFromName('global'));
  const chamar = (p, corpo) => stub.fetch('https://dc.interno' + p, corpo ? { method: 'POST', body: JSON.stringify(corpo) } : undefined);
  const ua = request.headers.get('User-Agent') || '';
  const epOk = (ep) => typeof ep === 'string' && deps.slugs.has(ep);
  const usuario = await dcUsuario(request, deps.fetcher);

  if (request.method === 'GET' && acao === 'estado') {
    const ep = url.searchParams.get('ep'), s = url.searchParams.get('s') || '';
    if (!epOk(ep)) return json({ erro: 'episodio' }, 400);
    const r = await chamar('/estado?ep=' + encodeURIComponent(ep) + (usuario ? '&u=' + usuario.id : '') + (SID.test(s) ? '&s=' + s : ''));
    const d = await r.json();
    d.conta = usuario ? { confirmada: usuario.confirmado } : null;
    return json(d);
  }
  if (request.method === 'GET' && acao === 'resumo') { // sem dado pessoal: cache curto na borda e no navegador
    const r = await chamar('/resumo'), d = await r.json();
    for (const k of ['curtidas', 'comentarios']) for (const ep of Object.keys(d[k] || {})) if (!deps.slugs.has(ep)) delete d[k][ep];
    const resp = json(d, r.status);
    resp.headers.set('Cache-Control', 'public, max-age=60');
    return resp;
  }
  if (request.method === 'GET' && acao === 'comentarios') {
    const ep = url.searchParams.get('ep'), s = url.searchParams.get('s') || '';
    if (!epOk(ep)) return json({ erro: 'episodio' }, 400);
    const ordem = url.searchParams.get('ordem') === 'relevantes' ? 'relevantes' : 'recentes';
    const pagina = Math.min(200, Math.max(0, parseInt(url.searchParams.get('pagina') || '0', 10) || 0));
    const r = await chamar('/comentarios?ep=' + encodeURIComponent(ep) + '&ordem=' + ordem + '&pagina=' + pagina + (usuario ? '&u=' + usuario.id : '') + (SID.test(s) ? '&s=' + s : ''));
    return json(await r.json(), r.status);
  }
  if (request.method !== 'POST') return json({ erro: 'metodo' }, 405);
  if (!mesmoSite(request, url)) return json({ erro: 'origem' }, 403);
  if (deps.ehBot(ua)) return json({ erro: 'robo' }, 403);
  let corpo;
  try { const t = await request.text(); if (t.length > 6000) throw 0; corpo = JSON.parse(t); } catch (e) { return json({ erro: 'invalido' }, 400); }
  const ip = (await sha((request.headers.get('CF-Connecting-IP') || '0') + '|' + new Date().toISOString().slice(0, 10) + '|' + (env.CC_SESSION_SECRET || 'ownews'))).slice(0, 24);
  const sid = SID.test(corpo.sid || '') ? corpo.sid : null;
  const repassar = async (p, dados) => { const r = await chamar(p, dados); return json(await r.json(), r.status); };

  if (acao === 'curtir') {
    if (!epOk(corpo.ep) || (!sid && !usuario)) return json({ erro: 'invalido' }, 400);
    return repassar('/curtir', { ep: corpo.ep, uid: usuario ? usuario.id : null, sid, ip, on: !!corpo.on });
  }
  if (acao === 'curtir-comentario') {
    if (!Number.isInteger(corpo.id) || (!sid && !usuario)) return json({ erro: 'invalido' }, 400);
    return repassar('/curtir-comentario', { id: corpo.id, uid: usuario ? usuario.id : null, sid, ip, on: !!corpo.on });
  }
  if (acao === 'denunciar') {
    if (!Number.isInteger(corpo.id) || !MOTIVOS.includes(corpo.motivo) || (!sid && !usuario)) return json({ erro: 'invalido' }, 400);
    return repassar('/denunciar', { id: corpo.id, uid: usuario ? usuario.id : null, sid, ip, motivo: corpo.motivo });
  }
  // Daqui para baixo: conta obrigatória, com e-mail confirmado.
  if (!usuario) return json({ erro: 'login' }, 401);
  if (!usuario.confirmado) return json({ erro: 'email_nao_confirmado' }, 403);
  if (acao === 'perfil') {
    const v = dcValidarNome(corpo.nome);
    return v.erro ? json(v, 400) : repassar('/perfil', { uid: usuario.id, nome: v.nome });
  }
  if (acao === 'comentar') {
    if (!epOk(corpo.ep)) return json({ erro: 'episodio' }, 400);
    const v = dcValidarTexto(corpo.texto);
    if (v.erro) return json(v, 400);
    const r = await chamar('/comentar', { ep: corpo.ep, uid: usuario.id, texto: v.texto, temLink: v.temLink, parent: Number.isInteger(corpo.parent) ? corpo.parent : null });
    const d = await r.json();
    if (d.ok) d.mensagem = DC_AVISO_MODERACAO;
    return json(d, r.status);
  }
  if (acao === 'editar') {
    const v = dcValidarTexto(corpo.texto);
    if (v.erro || !Number.isInteger(corpo.id)) return json(v.erro ? v : { erro: 'invalido' }, 400);
    const r = await chamar('/editar', { id: corpo.id, uid: usuario.id, texto: v.texto, temLink: v.temLink });
    const d = await r.json();
    if (d.ok) d.mensagem = DC_AVISO_MODERACAO;
    return json(d, r.status);
  }
  if (acao === 'excluir') {
    if (!Number.isInteger(corpo.id)) return json({ erro: 'invalido' }, 400);
    return repassar('/excluir', { id: corpo.id, uid: usuario.id });
  }
  if (acao === 'meus-dados') return repassar('/meus-dados', { uid: usuario.id });
  return json({ erro: 'nao_encontrado' }, 404);
}

/* ---------- Command Center: moderação + inteligência editorial ---------- */
export async function dcRotaAdmin(request, env, url, deps) {
  const p = url.pathname;
  if (p !== '/command-center/do-conves' && !p.startsWith('/api/cc/dc/')) return null;
  const autenticado = await deps.ccAutenticado(request, env);
  if (p === '/command-center/do-conves') {
    if (!autenticado) return new Response(null, { status: 302, headers: { Location: '/command-center/login' } });
    return new Response(dcPaginaAdmin(deps.episodios.map((x) => Object.assign({ pergunta: dcPergunta(x) }, x))), { headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY' } });
  }
  if (!autenticado) return json({ erro: 'não autenticado' }, 401);
  if (!env.DC_COMUNIDADE) return json({ erro: 'indisponivel' }, 503);
  const stub = env.DC_COMUNIDADE.get(env.DC_COMUNIDADE.idFromName('global'));
  const chamar = async (rota, corpo) => { const r = await stub.fetch('https://dc.interno' + rota, corpo ? { method: 'POST', body: JSON.stringify(corpo) } : undefined); return json(await r.json(), r.status); };
  const acao = p.slice('/api/cc/dc/'.length);
  if (request.method === 'GET') {
    if (acao === 'lista') return chamar('/adm/lista?status=' + encodeURIComponent(url.searchParams.get('status') || 'pendente'));
    if (acao === 'log') return chamar('/adm/log');
    if (acao === 'perguntas') return chamar('/adm/perguntas');
    if (acao === 'painel') return json(await dcPainel(env, stub, deps, url.searchParams.get('janela')));
    if (acao === 'csv') {
      if (!env.PAGEVIEWS) return json({ erro: 'indisponivel' }, 503);
      const r = await env.PAGEVIEWS.get(env.PAGEVIEWS.idFromName('global')).fetch('https://pageviews.interno/dc-intel/csv');
      return new Response(r.body, { headers: { 'Content-Type': 'text/csv; charset=UTF-8', 'Content-Disposition': 'attachment; filename="do-conves-diario-' + new Date().toISOString().slice(0, 10) + '.csv"', 'Cache-Control': 'no-store' } });
    }
    return json({ erro: 'nao_encontrado' }, 404);
  }
  if (request.method !== 'POST' || !mesmoSite(request, url)) return json({ erro: 'origem' }, 403);
  let corpo;
  try { corpo = await request.json(); } catch (e) { return json({ erro: 'invalido' }, 400); }
  if (acao === 'acao') return chamar('/adm/acao', { ids: (corpo.ids || []).filter(Number.isInteger), acao: corpo.acao });
  if (acao === 'bloquear') return /^[0-9a-f-]{36}$/i.test(corpo.uid || '') ? chamar('/adm/bloquear', { uid: corpo.uid, motivo: dcLimparTexto(corpo.motivo).slice(0, 200), desbloquear: !!corpo.desbloquear }) : json({ erro: 'invalido' }, 400);
  if (acao === 'resposta') {
    const v = dcValidarTexto(corpo.texto);
    if (v.erro || !Number.isInteger(corpo.parent) || !deps.slugs.has(corpo.ep)) return json(v.erro ? v : { erro: 'invalido' }, 400);
    return chamar('/adm/resposta', { parent: corpo.parent, ep: corpo.ep, texto: v.texto, autor: deps.autor });
  }
  if (acao === 'pergunta') {
    if (!deps.slugs.has(corpo.ep)) return json({ erro: 'episodio' }, 400);
    const t = dcLimparTexto(corpo.texto).slice(0, 220);
    return chamar('/adm/pergunta', { ep: corpo.ep, texto: t });
  }
  if (acao === 'flags') {
    const f = {};
    for (const k of Object.keys(DC_FLAGS_PADRAO)) if (typeof corpo[k] === 'boolean') f[k] = corpo[k];
    return chamar('/adm/flags', f);
  }
  return json({ erro: 'nao_encontrado' }, 404);
}

// Painel editorial: só números reais, cada um com a sua fonte (audiência = PageViews; comunidade = este DO).
const JANELAS = { '24h': 86400000, '7d': 7 * 86400000, '30d': 30 * 86400000, '90d': 90 * 86400000 };
async function dcPainel(env, stub, deps, janelaPedida) {
  const janela = JANELAS[janelaPedida] || janelaPedida === 'tudo' ? janelaPedida : '30d';
  const agora = Date.now();
  const desde = JANELAS[janela] ? agora - JANELAS[janela] : 0;
  const eps = deps.episodios.map((x) => ({ slug: x.slug, publicadoEm: x.publicadoEm }));
  const qs = '?janela=' + janela + '&eps=' + encodeURIComponent(JSON.stringify(eps));
  const [audiencia, comunidade, comunidadeAnt] = await Promise.all([
    env.PAGEVIEWS ? env.PAGEVIEWS.get(env.PAGEVIEWS.idFromName('global')).fetch('https://pageviews.interno/dc-intel/painel' + qs).then((r) => r.json()).catch(() => null) : null,
    stub.fetch('https://dc.interno/adm/metricas?desde=' + desde + '&eps=' + encodeURIComponent(JSON.stringify(eps))).then((r) => r.json()).catch(() => null),
    JANELAS[janela] ? stub.fetch('https://dc.interno/adm/metricas?desde=' + (desde - JANELAS[janela]) + '&ate=' + desde).then((r) => r.json()).catch(() => null) : null
  ]);
  return { janela, agora, episodios: deps.episodios, audiencia, comunidade, comunidadeAnterior: comunidadeAnt };
}

const CC_CSS = ':root{color-scheme:dark;--bg:#07111f;--card:#0d1b2e;--line:#22344c;--tx:#e8eef3;--mu:#8ea3b8;--az:#168bff}' +
  '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
  '.cc-top{display:flex;gap:16px;align-items:center;padding:14px 18px;border-bottom:1px solid var(--line)}.cc-top a{color:var(--az)}.cc-top h1{font-size:18px;margin:0}' +
  '.cc-abas{display:flex;gap:6px;overflow-x:auto;padding:10px 18px;border-bottom:1px solid var(--line)}' +
  'button,select,input,textarea{font:inherit;color:inherit}button{min-height:38px;padding:0 12px;border:1px solid var(--line);border-radius:8px;background:transparent;cursor:pointer}' +
  'button:hover{border-color:var(--az)}button[aria-selected=true],button.on{background:var(--az);border-color:var(--az);color:#fff}button.perigo{border-color:#a94442}' +
  'main{padding:16px 18px;max-width:1100px}select,input,textarea{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px}textarea{width:100%}' +
  '.filtros,.lote{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.item{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;margin:0 0 10px}' +
  '.item .meta{font-size:12.5px;color:var(--mu);display:flex;flex-wrap:wrap;gap:4px 12px}.item .txt{white-space:pre-line;overflow-wrap:anywhere;margin:8px 0}.item .acoes{display:flex;flex-wrap:wrap;gap:6px}' +
  '.den{color:#ffb4a8}table{width:100%;border-collapse:collapse;font-size:13.5px}th,td{text-align:right;padding:7px 6px;border-bottom:1px solid var(--line)}th:first-child,td:first-child{text-align:left}' +
  '.nota{font-size:12.5px;color:var(--mu)}.kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0 0 14px}' +
  '.kpi{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px}.kpi b{display:block;font-size:22px}.kpi span{font-size:12px;color:var(--mu)}' +
  '.barras{display:flex;align-items:flex-end;gap:2px;height:120px;margin:8px 0 2px;border-bottom:1px solid var(--line)}.barras i{flex:1;background:var(--az);min-height:1px;border-radius:2px 2px 0 0}' +
  '.wrap{overflow-x:auto}label.flag{display:flex;gap:10px;align-items:center;margin:8px 0}';
function dcPaginaAdmin(episodios) {
  const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">' +
    '<title>Do Convés — Command Center</title><style>' + CC_CSS + '</style></head><body>' +
    '<header class="cc-top"><a href="/command-center">← Command Center</a><h1>Do Convés</h1></header>' +
    '<nav class="cc-abas" role="tablist">' +
    '<button role="tab" data-aba="painel" aria-selected="true">Inteligência</button><button role="tab" data-aba="relatorio">Relatório editorial</button>' +
    '<button role="tab" data-aba="utm">Campanhas UTM</button><button role="tab" data-aba="moderacao">Conversa de Convés</button>' +
    '<button role="tab" data-aba="perguntas">Perguntas</button><button role="tab" data-aba="config">Ativação e histórico</button></nav>' +
    '<main id="ccDc" data-episodios="' + e(JSON.stringify(episodios)) + '"><p>Carregando…</p></main>' +
    '<script src="/js/cc-do-conves.js?v=' + DC_CC_JS_VERSAO + '" defer></script></body></html>';
}
