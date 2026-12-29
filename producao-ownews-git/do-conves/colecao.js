/* Do Convés — Identidade dos Capítulos 2.0 (23/12/2026).
 * A coleção (/do-conves) como um livro em crescimento: capítulos numerados, cards independentes,
 * ordenação "mais recentes" / "desde o primeiro" e navegação entre capítulos dentro do editorial.
 * Fica fora do worker.js (limite de tamanho). Não toca em texto autoral, título, URL nem data.
 */

// Numeração PERMANENTE, na ordem cronológica original de publicação. Fixada aqui para nunca mudar
// (nem com reordenação da página, nem com capítulos novos, nem com ajuste posterior de data).
// Capítulo novo (arquivo em do-conves/episodios/) NÃO precisa entrar aqui: recebe sozinho o próximo número, pela
// ordem de publicação (ou o do campo `capitulo`, se o arquivo trouxer). O teste recusa data retroativa anterior
// ao último capítulo já numerado, que é o único jeito de um número mudar.
export const DC_CAPITULOS = {
  'o-offshore-nao-e-um-morango': 1,
  'o-offshore-que-construimos-para-as-proximas-geracoes': 2,
  'sem-o-meu-time-eu-nao-sou-ninguem': 3,
  'voce-tem-psicologico-para-trabalhar-offshore': 4,
  'seu-amigo-de-embarque-e-realmente-seu-amigo': 5,
  'voce-quer-uma-promocao-ou-esta-preparado-para-ela': 6,
  'em-2019-eu-quis-abandonar-o-offshore': 7,
  'quanto-custa-nao-estar-em-casa': 8, // 23/12/2026: número congelado na publicação
  'nenhuma-operacao-vale-uma-vida': 9, // 24/12/2026: número congelado na publicação
  'o-certificado-te-habilita': 10, // 27/12/2026: número congelado na publicação
  'quem-cuida-de-quem-lidera': 11, // 27/12/2026: número congelado na publicação
  'voce-foi-promovido-e-agora': 12 // 29/12/2026: número congelado na publicação
};
// Categoria temática (classificação editorial; o texto não muda). Sem categoria → "Do Convés".
export const DC_CATEGORIAS = {
  'o-offshore-nao-e-um-morango': 'Realidade offshore',
  'o-offshore-que-construimos-para-as-proximas-geracoes': 'Segurança e legado',
  'sem-o-meu-time-eu-nao-sou-ninguem': 'Liderança e equipe',
  'voce-tem-psicologico-para-trabalhar-offshore': 'Vida embarcada',
  'seu-amigo-de-embarque-e-realmente-seu-amigo': 'Ética profissional',
  'voce-quer-uma-promocao-ou-esta-preparado-para-ela': 'Carreira',
  'em-2019-eu-quis-abandonar-o-offshore': 'Trajetória'
};
export const DC_COLECAO_JS_VERSAO = '34bbc2dcf6'; // sha256(public/js/do-conves-colecao.js)[0:10] — o teste confere
// Imagem de apresentação (Open Graph, 1200×630) de cada capítulo: tipográfica (título aprovado, número,
// categoria, autor — sem foto e sem IA), DESENHADA NO BUILD por do-conves/publicacao/preparar.mjs em
// public/img/do-conves/og/<slug>.png (não vai para o git). É a prévia do link no WhatsApp, Telegram, Facebook
// e LinkedIn. O ?v= muda sozinho quando título, número, categoria ou a arte (DC_OG_VERSAO) mudam — as redes
// guardam a prévia pela URL e passam a buscar a nova.
export const DC_OG_VERSAO = '2';
function hash36(t) { let x = 2166136261; for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }
export const dcOgImagem = (a, num) => 'https://ownews.com.br/img/do-conves/og/' + a.slug + '.png?v=' + hash36([DC_OG_VERSAO, a.titulo, num, dcCategoria(a)].join('|'));
export const DC_NOVO_DIAS = 7; // "Novo capítulo" por 7 dias; depois, "Último capítulo"

const cron = (a, b) => a.publicadoEm.localeCompare(b.publicadoEm) || a.slug.localeCompare(b.slug);
/** Mapa slug → número permanente para todos os capítulos (fixos + automáticos). */
export function dcNumeracao(artigos) {
  const m = {};
  let maior = 0;
  for (const a of artigos) { const n = DC_CAPITULOS[a.slug] || a.capitulo; if (n) { m[a.slug] = n; maior = Math.max(maior, n); } }
  for (const a of artigos.slice().sort(cron)) if (!m[a.slug]) m[a.slug] = ++maior;
  return m;
}
export const dcNum2 = (n) => String(n).padStart(2, '0');
export const dcCategoria = (a) => a.categoria || DC_CATEGORIAS[a.slug] || 'Do Convés';
// Temas válidos para o campo `categoria` de um capítulo novo (o teste recusa outro valor, para a taxonomia não se
// espalhar por erro de digitação). Tema novo de verdade: acrescentar aqui.
export const DC_TEMAS = [...new Set(Object.values(DC_CATEGORIAS))];

const ICO_COR = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 20.3 4.4 12.9a4.7 4.7 0 0 1 6.6-6.7L12 7.2l1-1a4.7 4.7 0 0 1 6.6 6.7Z"/></svg>';
const ICO_BAL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 5.5h16v10H9l-5 4Z"/></svg>';
const ICO_ENV = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M20.5 3.5 3.5 10.6l6.8 2.6 2.6 6.8Zm-10.2 9.7 4.4-4.4"/></svg>';

/**
 * Conteúdo da página /do-conves.
 * h: { esc, url(a), data(a), leitura(a), autor, cab (HTML do cabeçalho atual), autorBloco (HTML), jsVersao }
 */
export function dcColecaoHtml(artigos, ordem, agora, h) {
  const num = dcNumeracao(artigos);
  const recentes = artigos.slice().sort((a, b) => cron(b, a));
  const primeiro = ordem === 'primeiro';
  const lista = primeiro ? recentes.slice().reverse() : recentes;
  const ultimo = recentes[0];
  const novo = ultimo && agora - Date.parse(ultimo.publicadoEm) <= DC_NOVO_DIAS * 864e5;
  const total = artigos.length;
  const card = (a, i) => {
    const n = dcNum2(num[a.slug]), u = h.url(a), dest = !primeiro && i === 0;
    const rotulo = a === ultimo ? '<span class="dc-cap-selo">' + (novo ? 'Novo capítulo' : 'Último capítulo') + '</span>' : '';
    return '<li class="dc-cap' + (dest ? ' dc-cap-destaque' : '') + '" data-ep="' + h.esc(a.slug) + '" data-n="' + n + '">' +
      '<span class="dc-cap-marca" aria-hidden="true">' + n + '</span>' +
      '<p class="dc-cap-id"><span class="dc-cap-num">Capítulo ' + n + '</span><span class="dc-cap-cat">' + h.esc(dcCategoria(a)) + '</span>' + rotulo + '</p>' +
      '<h2><a href="' + u + '" data-dc="' + h.esc(a.chave || a.slug) + '">' + h.esc(a.titulo) + '</a></h2>' +
      '<p class="dc-fina">' + h.esc(a.linhaFina) + '</p>' +
      '<p class="dc-meta">Por <b>' + h.esc(h.autor) + '</b> · <time datetime="' + h.esc(a.publicadoEm) + '">' + h.data(a) + '</time> · ' + h.leitura(a) + '&nbsp;min de leitura</p>' +
      '<div class="dc-cap-rodape">' +
      '<a class="dc-cap-ler" href="' + u + '" aria-label="Ler o capítulo ' + n + ': ' + h.esc(a.titulo) + '">Ler capítulo</a>' +
      '<span class="dc-cap-sociais">' +
      // Contadores reais da comunidade (preenchidos por /api/dc/resumo); nascem ocultos, nunca mostram 0.
      '<a class="dc-cap-cont" data-cont="curtidas" href="' + u + '#dcInteracao" hidden>' + ICO_COR + '<span></span></a>' +
      '<a class="dc-cap-cont" data-cont="comentarios" href="' + u + '#conversa" hidden>' + ICO_BAL + '<span></span></a>' +
      '<button type="button" class="dc-cap-share" data-url="https://ownews.com.br' + u + '" data-titulo="' + h.esc(a.titulo) + '" aria-label="Compartilhar o capítulo ' + n + '">' + ICO_ENV + '<span>Compartilhar</span></button>' +
      '</span></div></li>';
  };
  const ordemLink = (v, txt) => (ordem === v || (v === 'recentes' && !primeiro)
    ? '<span aria-current="true">' + txt + '</span>'
    : '<a href="/do-conves' + (v === 'primeiro' ? '?ordem=primeiro' : '') + '" rel="nofollow">' + txt + '</a>');
  return h.cab +
    '<div class="dc-colecao-topo"><p class="dc-colecao-total"><b>' + total + '</b> ' + (total === 1 ? 'capítulo publicado' : 'capítulos publicados') + '</p>' +
    '<nav class="dc-colecao-ordem" aria-label="Ordem dos capítulos">' + ordemLink('recentes', 'Mais recentes') + ordemLink('primeiro', 'Desde o primeiro capítulo') + '</nav></div>' +
    '<ol class="dc-colecao' + (primeiro ? ' dc-colecao-cron' : '') + '">' + lista.map(card).join('') + '</ol>' +
    '<p class="dc-share-status dc-colecao-status" aria-live="polite"></p>' +
    h.autorBloco +
    '<script src="/js/do-conves-colecao.js?v=' + DC_COLECAO_JS_VERSAO + '" defer></script>';
}

/** Identificação no topo do editorial: "Capítulo 07 · Trajetória". */
export function dcCapituloRotulo(a, artigos, esc) {
  const n = dcNumeracao(artigos)[a.slug];
  return '<p class="dc-cap-id dc-cap-id-art"><span class="dc-cap-num">Capítulo ' + dcNum2(n) + '</span><span class="dc-cap-cat">' + esc(dcCategoria(a)) + '</span></p>';
}

/** Navegação ao fim do editorial: anterior, próximo (ordem dos capítulos) e todos. */
export function dcNavCapitulos(a, artigos, h) {
  const num = dcNumeracao(artigos);
  const ord = artigos.slice().sort((x, y) => num[x.slug] - num[y.slug]);
  const i = ord.indexOf(a), ant = ord[i - 1], prox = ord[i + 1];
  const item = (x, cls, rot) => '<a class="dc-nav-cap ' + cls + '" href="' + h.url(x) + '" data-dcnav="' + h.esc(x.chave || x.slug) + '" rel="' + (cls === 'dc-nav-ant' ? 'prev' : 'next') + '">' +
    '<span class="dc-nav-rot">' + rot + ' · Capítulo ' + dcNum2(num[x.slug]) + '</span><span class="dc-nav-tit">' + h.esc(x.titulo) + '</span></a>';
  return '<nav class="dc-nav-caps" aria-label="Navegar entre os capítulos">' +
    (ant ? item(ant, 'dc-nav-ant', '← Anterior') : '<span class="dc-nav-cap dc-nav-vazio"><span class="dc-nav-rot">Este é o primeiro capítulo</span></span>') +
    (prox ? item(prox, 'dc-nav-prox', 'Próximo →') : '<span class="dc-nav-cap dc-nav-vazio"><span class="dc-nav-rot">Este é o capítulo mais recente</span><span class="dc-nav-tit">O próximo chega em breve.</span></span>') +
    '<a class="dc-nav-todos" href="/do-conves">Ver todos os ' + artigos.length + ' capítulos</a></nav>';
}

/* Home (23/12/2026, adendo do Oliver): a seção Do Convés em cards — o capítulo principal com borda dourada fina
 * e dois secundários com linha vertical dourada, cada um com fundo próprio e o número do capítulo em dourado.
 * Mesmo formato (1 principal + 2 secundários), mesmos textos, mesma tipografia serifada, mesmas métricas.
 * h = { esc, url, meta, chamada, capa, lema, script, max } (funções do worker, para não duplicar regra). */
export function dcHomeHtml(artigos, h) {
  const todos = artigos.slice().sort((a, b) => b.publicadoEm.localeCompare(a.publicadoEm));
  const v = todos.slice(0, h.max);
  if (!v.length) return '';
  const num = dcNumeracao(artigos), p = v[0], sec = v.slice(1);
  const rot = (a) => '<p class="dc-h-num">Capítulo ' + dcNum2(num[a.slug]) + '</p>';
  const link = (a, txt, cls) => '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + h.url(a) + '" data-dc="' + a.chave + '">' + txt + '</a>';
  const topo = '<div class="dc-top"><a class="dc-marca" href="/do-conves">Do Convés</a><span class="dc-autoral">Conteúdo autoral</span><span class="dc-ass">' + h.esc(h.lema) + '</span></div>';
  const principal = '<article class="dc-p dc-hcard"><a class="dc-p-capa" href="' + h.url(p) + '" data-dc="' + p.chave + '" tabindex="-1" aria-hidden="true">' + h.capa(p) + '</a>' +
    '<div class="dc-p-txt">' + rot(p) + '<h2>' + link(p, h.esc(p.titulo)) + '</h2><p class="dc-fina">' + h.esc(h.chamada(p)) + '</p>' + h.meta(p) +
    link(p, 'Ler editorial →', 'dc-ler') + '</div></article>';
  const secundarios = sec.length ? '<div class="dc-sec">' + sec.map((a) => '<article class="dc-s dc-hcard">' + rot(a) + h.meta(a) + '<h3>' + link(a, h.esc(a.titulo)) + '</h3><p class="dc-fina">' + h.esc(h.chamada(a)) + '</p></article>').join('') + '</div>' : '';
  return '<section class="dc-home dc-home2 dc-home3" id="do-conves" aria-label="Do Convés">' + topo +
    '<div class="dc-grade' + (sec.length ? '' : ' dc-grade-1') + '">' + principal + secundarios + '</div>' +
    '<a class="dc-todos" href="/do-conves" data-dc="todos">Explorar todos os capítulos →</a></section>' + h.script;
}
