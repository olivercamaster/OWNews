/* OWNews — triagem editorial de escopo (Quality First 1.0, 21/12/2026).
 *
 * Uma régua só, usada em dois lugares:
 *  - no portal (noticiaNoIndice): decide se a notícia entra no índice, no sitemap e nas vitrines;
 *  - no coletor (shrill-pond-a915-fix/editorial/triagem.js, cópia idêntica conferida por teste):
 *    marca a pauta ANTES de publicar e retém na fila /revisao o que pede olho humano.
 *
 * Brechas que a auditoria de 21/12 encontrou (docs/ACERVO-BAIXO-VALOR-2026-12-21.md):
 *  1. "ANP" de outro país (Autoridade Nacional do Petróleo de Timor-Leste, ANPG de Angola) contava como
 *     ligação com o Brasil.
 *  2. Uma menção incidental ("Petrobras America, 13,3%" numa lista de sócios no Golfo do México) bastava.
 *  3. O bloco de impacto, escrito pela IA, entrava como evidência ("o que isso significa para o Brasil").
 *  4. Só as fontes em inglês passavam pela checagem; fonte brasileira noticiando Suriname, Angola ou
 *     Venezuela entrava no índice sem nenhuma ligação com o offshore brasileiro.
 *  5. Prévia datada ("nesta quinta", "na próxima quarta", "será realizado na segunda") virava página
 *     indexada que vence em dias.
 *
 * A régua é a mesma para qualquer idioma e fonte. Nada aqui bloqueia notícia internacional relevante:
 * sem ligação com o Brasil ela continua PUBLICADA (página no ar, Buddy, leitura), só não pede indexação.
 * Fato que importa a quem trabalha embarcado (acidente, tripulação, segurança) conta como relevância
 * internacional substancial e fica no índice mesmo sem o Brasil.
 */

const triSa = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Ligação com o offshore brasileiro: país, operadora/órgão brasileiro, bacias, campos e polos.
export const TRI_LIGACAO_BRASIL_RE = /\bbrasil|brasileir|petrobras|\banp\b|\bppsa\b|\bmme\b|\bepe\b|pre-?sal|bacias? (?:de |do |da )?(?:campos|santos|espirito santo|sergipe|alagoas|potiguar|pelotas|ceara|barreirinhas|para-maranhao|foz do amazonas|camamu|jequitinhonha|cumuruxatiba|reconcavo|solimoes|parnaiba)|margem equatorial|foz do amazonas|macae|rio de janeiro|niteroi|buzios|\bmero\b|\bprio\b|sapinhoa|\blibra\b|\btupi\b|guanabara|amapa|bacalhau|\batapu\b|\bsepia\b|itapu|marlim|roncador|jubarte|parque das baleias|papa-terra|albacora|\bpeoni|\bfrade\b|polvo|peregrino/g;
// Sinais de que "ANP" é a autoridade de outro país: aí a sigla não conta como Brasil.
const TRI_ANP_ESTRANGEIRA_RE = /timor|autoridade nacional do petroleo|\banpg\b|angola|national petroleum authority/;
// País/região estrangeira no TÍTULO: só então uma fonte brasileira precisa provar a ligação no texto.
const TRI_EXTERIOR_RE = /\b(guiana|suriname|golfo do mexico|golfo dos eua|mar do norte|noruega|norueg\w*|reino unido|britanic\w*|escocia|angola|namibia|nigeria|mocambique|timor|australia|malasia|indonesia|india|china|chines\w*|japao|coreia|arabia saudita|saudi|catar|emirados|oriente medio|golfo persico|ormuz|iran\w*|irania\w*|teera|israel|egito|libia|argelia|africa\w*|europ\w*|uniao europeia|eua|estados unidos|texas|canada|mexico|argentin\w*|vaca muerta|venezuela|trinidad|uruguai|chile|colombia|equador|turquia|russia|ucrania|chipre|grecia|italia|holanda|dinamarca|alemanha|franca|espanha|portugal|singapura|vietna|filipinas|tailandia|bahamas|gabao|gana|senegal|costa do marfim|congo|guine|sudeste asiatico|asia)\b/;
// Relevância internacional substancial para quem trabalha embarcado (vale sem o Brasil).
const TRI_RELEVANCIA_TRABALHO_RE = /\b(acidente\w*|explos\w*|incendio\w*|vazamento\w*|naufrag\w*|afund\w*|resgat\w*|mortes?|mort[oa]s?|feridos?|desaparecid\w*|evacua\w*|tripula\w*|trabalhador\w*|marit(?:imo|imos)s? embarcad\w*|seguranca operacional|blowout|greve)\b/;
// Prévia datada: o título anuncia algo que vai acontecer em dias.
const TRI_PREVIA_RE = /\b(nest[ae] (?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?|na proxima (?:segunda|terca|quarta|quinta|sexta|semana)|amanha|sera realizad[oa]|serao realizad[oa]s|acontece (?:nesta|neste|amanha|hoje)|comeca (?:nesta|neste|amanha|hoje)|vai revelar|vao revelar)\b/;
// Release promocional: lançamento de produto/serviço, prêmio, chegada ao mercado. Órgão oficial brasileiro
// não entra. "Participa de evento" já é tratado como evento (noticiaNoEscopo).
const TRI_RELEASE_RE = /\b(lanca|lancam|patrocina|vence premio|recebe premio|premiad[oa]|chega ao mercado|inaugura escritorio|apresenta (?:solucao|tecnologia|portfolio|novidades))\b/;
// Declaração de executivo/autoridade: só sinaliza (muitas trazem fato novo — ANP cobrando a Petrobras).
const TRI_DECLARACAO_RE = /^[^:]{0,80}\b(diz|afirma|avalia|defende|destaca|ressalta|aponta|reforca|comemora|celebra|elogia|acredita)\b/;

export const TRI_FONTES_INTERNACIONAIS = new Set(['Offshore Energy', 'Marine Technology News', 'Transocean', 'SBM Offshore', 'OE Digital', 'World Oil']);
export const TRI_FONTES_OFICIAIS_BR = new Set(['ANP', 'Petrobras', 'PPSA', 'MME', 'EPE', 'Marinha do Brasil', 'ANTAQ', 'IBAMA']);

function triOcorrencias(texto) {
  let t = triSa(texto);
  if (TRI_ANP_ESTRANGEIRA_RE.test(t)) t = t.replace(/\banp\b/g, ' ');
  return t.match(TRI_LIGACAO_BRASIL_RE) || [];
}

/* Entrada: o texto PRÓPRIO da matéria (título, corpo, Buddy). O bloco de impacto (why_it_matters) é
 * análise da IA e NUNCA conta como evidência — não é aceito aqui. */
export function triagemEditorial({ titulo, corpo, buddy, fonte }) {
  const tt = triSa(titulo);
  const noTitulo = triOcorrencias(titulo);
  const noTexto = triOcorrencias(String(corpo || '') + '\n' + String(buddy || ''));
  // Forte: o título já é sobre o Brasil, ou o texto volta ao Brasil em dois pontos distintos.
  // Uma única menção no corpo é incidental (sócio minoritário, comparação, nota de rodapé).
  const ligacao = noTitulo.length ? 'forte' : new Set(noTexto).size >= 2 || noTexto.length >= 3 ? 'forte' : noTexto.length ? 'incidental' : 'nenhuma';
  const anpEstrangeira = TRI_ANP_ESTRANGEIRA_RE.test(triSa(titulo + ' ' + corpo + ' ' + buddy)) && /\banp\b/.test(triSa(titulo + ' ' + corpo + ' ' + buddy));
  const internacional = TRI_FONTES_INTERNACIONAIS.has(fonte);
  const exterior = TRI_EXTERIOR_RE.test(tt);
  const relevanciaTrabalho = TRI_RELEVANCIA_TRABALHO_RE.test(tt.replace(/\b(?:nao|un)[ -]?tripulad\w*|unmanned|uncrewed/g, ' '));
  const previa = TRI_PREVIA_RE.test(tt);
  const oficial = TRI_FONTES_OFICIAIS_BR.has(fonte);
  const release = !oficial && TRI_RELEASE_RE.test(tt);
  const declaracao = TRI_DECLARACAO_RE.test(tt);
  const motivos = [];
  const precisaProvarBrasil = internacional || exterior;
  if (precisaProvarBrasil && ligacao !== 'forte' && !relevanciaTrabalho) motivos.push(ligacao === 'incidental' ? 'ligacao_brasil_incidental' : 'sem_ligacao_brasil');
  if (previa) motivos.push('previa_datada');
  // Revisão humana antes de publicar: ANP de outro país sem outra ligação; release promocional de fonte
  // brasileira não oficial sem fato do offshore brasileiro (o internacional sem Brasil já fica fora do índice).
  const revisar = anpEstrangeira && ligacao !== 'forte' ? 'anp_estrangeira'
    : release && !internacional && !exterior && ligacao !== 'forte' ? 'release_promocional' : null;
  return { indexavel: motivos.length === 0, motivos, revisar, ligacao, anpEstrangeira, exterior, relevanciaTrabalho, previa, release, declaracao };
}
