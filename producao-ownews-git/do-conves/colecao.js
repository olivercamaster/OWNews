/* Do Convés — Identidade dos Capítulos 2.0 (23/12/2026).
 * A coleção (/do-conves) como um livro em crescimento: capítulos numerados, cards independentes,
 * ordenação "mais recentes" / "desde o primeiro" e navegação entre capítulos dentro do editorial.
 * Fica fora do worker.js (limite de tamanho). Não toca em texto autoral, título, URL nem data.
 */

// Numeração PERMANENTE, na ordem cronológica original de publicação. Fixada aqui para nunca mudar
// (nem com reordenação da página, nem com capítulos novos, nem com ajuste posterior de data).
// Capítulo novo sem número aqui recebe automaticamente o próximo (maior + 1, pela ordem de publicação);
// o teste exige que todo capítulo publicado entre nesta lista no mesmo commit da publicação.
export const DC_CAPITULOS = {
  'o-offshore-nao-e-um-morango': 1,
  'o-offshore-que-construimos-para-as-proximas-geracoes': 2,
  'sem-o-meu-time-eu-nao-sou-ninguem': 3,
  'voce-tem-psicologico-para-trabalhar-offshore': 4,
  'seu-amigo-de-embarque-e-realmente-seu-amigo': 5,
  'voce-quer-uma-promocao-ou-esta-preparado-para-ela': 6,
  'em-2019-eu-quis-abandonar-o-offshore': 7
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
// Imagem de apresentação (Open Graph, 1200×630) de cada capítulo numerado: tipográfica (título aprovado,
// número, autor — sem foto e sem IA), gerada por tests/gerar_og_do_conves.js em public/img/do-conves/og/.
// É o que aparece na prévia do link no WhatsApp, Telegram, Facebook e LinkedIn. O teste exige o arquivo de
// todo capítulo de DC_CAPITULOS. Mudou a arte? Suba DC_OG_VERSAO (as redes guardam a prévia pela URL).
export const DC_OG_VERSAO = '1';
export const dcOgImagem = (slug) => (DC_CAPITULOS[slug] ? 'https://ownews.com.br/img/do-conves/og/' + slug + '.jpg?v=' + DC_OG_VERSAO : null);
export const DC_NOVO_DIAS = 7; // "Novo capítulo" por 7 dias; depois, "Último capítulo"

const cron = (a, b) => a.publicadoEm.localeCompare(b.publicadoEm) || a.slug.localeCompare(b.slug);
/** Mapa slug → número permanente para todos os capítulos (fixos + automáticos). */
export function dcNumeracao(artigos) {
  const m = {};
  let maior = 0;
  for (const a of artigos) if (DC_CAPITULOS[a.slug]) { m[a.slug] = DC_CAPITULOS[a.slug]; maior = Math.max(maior, DC_CAPITULOS[a.slug]); }
  for (const a of artigos.slice().sort(cron)) if (!m[a.slug]) m[a.slug] = ++maior;
  return m;
}
export const dcNum2 = (n) => String(n).padStart(2, '0');
export const dcCategoria = (a) => a.categoria || DC_CATEGORIAS[a.slug] || 'Do Convés';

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
