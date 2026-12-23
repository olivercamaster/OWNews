/* Do Convés — Stories 2.0 (21/12/2026): os trechos das artes de Stories de cada episódio.
 *
 * Regra de ouro: só texto REAL do editorial, sem mudar uma letra. Cada trecho é um parágrafo inteiro do
 * corpo aprovado (ou a frase de destaque cadastrada pela edição). Nada é resumido, parafraseado ou gerado.
 *
 * Seleção automática (vale para os episódios antigos e para todo episódio novo cadastrado em DC_ARTIGOS,
 * sem missão extra): 5 artes, uma por aspecto — frase de impacto, reflexão, experiência profissional,
 * aprendizado e provocação/mensagem ao leitor. Determinística (mesmo texto → mesmas artes).
 *
 * Troca editorial: o responsável pode fixar trechos no próprio episódio (campo `stories` em DC_ARTIGOS)
 * ou aqui, em DC_STORIES_EDICAO, pelo slug (assim os textos aprovados em DC_ARTIGOS ficam intocados):
 *   stories: ['Parágrafo exato do corpo', { tipo: 'aprendizado', texto: 'Outro parágrafo exato' }]
 * Os fixados entram primeiro e a seleção automática completa até 5. Um trecho fixado que não exista,
 * letra por letra, no texto é ignorado — e o teste (tests/do_conves_test.js) acusa.
 */
export const DC_STORIES_EDICAO = {
  // 22/12/2026: as 5 artes definidas pelo autor para o episódio 07, nesta ordem. A arte 03 tem uma frase
  // escrita pelo próprio autor para a arte (doAutor + fonte): não está no texto e por isso não é citação
  // dele; a variação "E eu já não entregava…" é do Oliver, na missão de 22/12/2026.
  'em-2019-eu-quis-abandonar-o-offshore': [
    { tipo: 'provocacao', rotulo: 'A revelação', texto: 'Em 2019, eu quis abandonar o offshore.' },
    { tipo: 'reflexao', rotulo: 'Vulnerabilidade', texto: 'Nem sempre fui o profissional que gostaria de ter sido. E nem sempre consegui entregar o meu melhor.' },
    { tipo: 'impacto', rotulo: 'Identificação', texto: 'O salário me prendia. Os benefícios me prendiam. E eu já não entregava aquilo que sabia que podia entregar.', doAutor: true, fonte: 'Texto da arte escrito pelo autor (missão do episódio 07, 22/12/2026)' },
    { tipo: 'aprendizado', rotulo: 'Transformação', texto: 'Minha mudança não começou com uma promoção.\nComeçou dentro de mim.' },
    { tipo: 'experiencia', rotulo: 'Família', texto: 'Quero que minha esposa e minha filha olhem para mim e tenham orgulho do homem que têm dentro de casa.' }
  ],
  // 22/12/2026: as 5 artes definidas pelo autor para o episódio, nesta ordem (cada frase existe no texto).
  'voce-quer-uma-promocao-ou-esta-preparado-para-ela': [
    { tipo: 'provocacao', rotulo: 'Provocação', texto: 'Você quer uma promoção ou está preparado para ela?' },
    { tipo: 'impacto', rotulo: 'Frase de impacto', texto: 'Quem pede não tem direito de errar. Quem é convidado tem a sua segunda chance.' },
    { tipo: 'reflexao', rotulo: 'Ego e liderança', texto: 'Ter ambição não é errado. O problema é quando esse desejo nasce do ego.' },
    { tipo: 'aprendizado', rotulo: 'Desenvolvimento profissional', texto: 'O crescimento profissional não acontece apenas quando recebemos uma promoção.' },
    { tipo: 'experiencia', rotulo: 'Essência do editorial', texto: 'Quando entendemos que sozinhos nós não somos nada, tudo na nossa vida é transformado.\nEu preciso de você. E você precisa de mim.' }
  ],
  // Curadoria inicial (21/12/2026): no texto de estreia, de frases curtas em sequência, a seleção
  // automática pegava fragmentos que dependem do parágrafo anterior. Só escolha de parágrafos; nada reescrito.
  'o-offshore-nao-e-um-morango': [
    { tipo: 'reflexao', texto: 'Por isso, antes de pensar somente no salário, quem deseja essa carreira precisa compreender que existe renúncia.' },
    { tipo: 'experiencia', texto: 'Hoje a tecnologia aproximou muito as famílias. Você consegue fazer uma videoconferência e acompanhar determinados momentos de casa. Quando comecei, a realidade era outra. Houve época em que tínhamos cerca de dez minutos de telefone por dia para falar com a família.' },
    { tipo: 'aprendizado', texto: 'Ainda existem empresas pagando salários baixos na Bacia e oportunidades que talvez não sejam aquilo que a pessoa sonhou para a carreira. Só que existe algo que aprendi ao longo dos anos: para tudo na vida existe uma porta de entrada.' },
    { tipo: 'provocacao', texto: 'Estou dizendo porque quem realmente deseja construir uma carreira offshore precisa entrar sabendo que não basta arrumar a mala e embarcar.' }
  ]
};

export const DC_STORY_TIPOS = {
  impacto: 'Frase de impacto',
  reflexao: 'Reflexão',
  experiencia: 'Experiência profissional',
  aprendizado: 'Aprendizado',
  provocacao: 'Mensagem ao leitor'
};
const ORDEM = ['impacto', 'reflexao', 'experiencia', 'aprendizado', 'provocacao'];
export const DC_STORY_MIN = 5;
// Cabe na arte sem cortar (a fonte encolhe até caber; conferido no teste de navegador, tests/playwright_stories.js).
const MAX_CHARS = 280, MIN_CHARS = 24;

const semAspas = (t) => String(t || '').trim().replace(/^[“"]+|[”"]+$/g, '').trim();
const norm = (t) => semAspas(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Parágrafo que só faz sentido com o anterior ("Isso…", "Essa…", "Também…") não vira arte sozinho.
const DEPENDE_DO_CONTEXTO = /^(isso|isto|essa|esse|esses|essas|tambem|pelo contrario|muito pelo contrario|assim como|alem disso|quando essa|ali|la|ja|mas primeiro|e entao|e,)\b/;
const ASSINATURA = /^(bons ventos|oliver camacam)/;

const SINAIS = {
  reflexao: /\b(precis\w+|significa|acredito|maturidade|reflet\w+|compreend\w+|entend\w+|valor(es)?|responsabilidade\w*|verdadeir\w+|equilibrio|justo|justica|humano\w*|escolhas)\b/,
  experiencia: /\b(comecei|cheguei|aprendi|minha (carreira|trajetoria|experiencia|percepcao)|na minha|conheci|quando comecei|ha quase|anos|fui|tive|carrego comigo|ao longo d\w+|trajetoria|embarcad\w*|homem de area|costumo dizer|sempre digo|eu vejo)\b/,
  aprendizado: /\b(aprend\w+|ensin\w+|licao|licoes|descobr\w+|amadurec\w+|desenvolv\w+|crescimento|preparacao|com os (bons|maus) exemplos)\b/,
  provocacao: /(\?$)|^(construa|nunca|nao espere|escute|observe|antes de|que os|valorize|seja|tenha|comece|imagine|procure|voce|consegue|se voce|nao pense|mas primeiro)\b/
};

function candidatos(a) {
  const out = [];
  (a.corpo || []).forEach((t, i) => {
    if (/^## /.test(t)) return;
    const s = semAspas(t), n = norm(t);
    if (s.length < MIN_CHARS || s.length > MAX_CHARS) return;
    if (/:$/.test(s) || ASSINATURA.test(n) || DEPENDE_DO_CONTEXTO.test(n)) return;
    // Base: parágrafos médios (frase completa, cabe bem na arte) e destaques editoriais valem mais.
    let base = 1 + (s.length >= 50 && s.length <= 170 ? 1 : 0) + (/[.!?]$/.test(s) ? 0.5 : 0);
    if (a.realces && a.realces.includes(i)) base += 1.5;
    if (/^(mas|e|porque) /.test(n)) base -= 1.5;
    if (/^por isso\b/.test(n)) base -= 0.5;
    out.push({ i, texto: s, n, base });
  });
  return out;
}

function pontuar(c, tipo, total) {
  if (tipo === 'provocacao') {
    // Mensagem ao leitor: pergunta ou chamada direta; o fecho do texto pesa mais.
    const p = /\?$/.test(c.texto) ? 4 : SINAIS.provocacao.test(c.n) ? 3 : /\bvoce\b/.test(c.n) ? 1.5 : 0;
    return p + (c.i / Math.max(1, total)) * 1.5;
  }
  const m = c.n.match(new RegExp(SINAIS[tipo].source, 'g'));
  return (m ? Math.min(3, m.length) * 1.5 : 0);
}

function parecido(x, y) {
  return x === y || x.includes(y) || y.includes(x);
}

/* O bloco do editorial (botão + galeria). A arte é desenhada no navegador, sob demanda, só quando o
 * leitor abre a galeria (sem servidor de imagem, sem armazenamento, sem custo). O worker só passa
 * escaparHTML, a URL absoluta, o autor e a versão do JS (assim o worker.js não cresce). */
export function dcStoryHtml(a, esc, url, autor, versao, num) {
  const trechos = dcTrechosStories(a).map((t) => [t.tipo, t.rotulo, t.texto]);
  return '<section class="dc-story" id="dcStory" hidden aria-label="Compartilhar trechos nos Stories" data-frase="' + esc(a.destaque || a.titulo) +
    '" data-url="' + url + '" data-autor="' + autor + '" data-slug="' + esc(a.slug) + '" data-titulo="' + esc(a.titulo) +
    (num ? '" data-episodio="' + String(num).padStart(2, '0') : '') + '" data-trechos="' + esc(JSON.stringify(trechos)) + '">' +
    '<button type="button" class="dc-story-btn" aria-expanded="false" aria-controls="dcStoryPainel">Compartilhar trechos nos Stories</button>' +
    '<div class="dc-story-painel" id="dcStoryPainel" hidden>' +
    '<p class="dc-story-intro">' + trechos.length + ' artes com <b>trechos</b> reais deste capítulo, feitas para os Stories. Escolha uma, compartilhe ou baixe.</p>' +
    '<p class="dc-story-completo">Quer enviar a história inteira? <a href="#dcShare" data-dc-completo>Compartilhar história completa</a></p>' +
    '<div class="dc-story-galeria"><button type="button" class="dc-story-nav" data-acao="ant" aria-label="Arte anterior">‹</button>' +
    '<div class="dc-story-trilho" tabindex="0" role="group" aria-label="Artes com trechos para Stories"></div>' +
    '<button type="button" class="dc-story-nav" data-acao="prox" aria-label="Próxima arte">›</button></div>' +
    '<p class="dc-story-legenda" aria-live="polite"></p>' +
    '<div class="dc-story-acoes"><button type="button" class="dc-story-pri" data-acao="share" hidden disabled>Compartilhar esta arte</button>' +
    '<a class="dc-story-sec" data-acao="baixar" href="#" aria-disabled="true">Baixar PNG</a>' +
    '<button type="button" class="dc-story-sec" data-acao="zip" disabled>Baixar todas (ZIP)</button>' +
    '<button type="button" class="dc-story-sec" data-acao="copiar">Copiar link do capítulo</button></div>' +
    '<p class="dc-story-dica">Gerando as artes…</p><p class="dc-story-status" aria-live="polite"></p></div></section>' +
    '<script src="/js/do-conves-stories.js?v=' + versao + '" defer></script>';
}

/* Fidelidade: cada frase do trecho (até o ponto, ou a quebra de linha) existe, letra por letra, no título,
 * na frase de destaque ou no corpo aprovado. Permite juntar parágrafos seguidos e encerrar uma frase antes
 * do fim (como a edição faz numa citação), nunca trocar palavras. Frases com menos de 3 palavras não valem. */
export function dcTrechoFiel(a, texto) {
  const fonte = [a.titulo, a.destaque].concat(a.corpo || []).map((t) => norm(String(t || '').replace(/^## /, ''))).join('\n');
  const frases = semAspas(texto).split(/\n+|(?<=[.!?…])\s+/).map((f) => norm(f).replace(/[.,;:!?…\s]+$/, '')).filter(Boolean);
  return frases.length > 0 && frases.every((f) => f.split(/\s+/).length >= 3 && fonte.includes(f));
}

/* Devolve [{ tipo, rotulo, texto, origem }] com pelo menos DC_STORY_MIN itens quando o texto permite. */
export function dcTrechosStories(a) {
  const cands = candidatos(a);
  const total = (a.corpo || []).length;
  const usados = [];
  const ja = (t) => usados.some((u) => parecido(norm(u.texto), norm(t)));
  const pushar = (tipo, texto, origem, rotulo) => { if (texto && !ja(texto)) usados.push({ tipo, rotulo: rotulo || DC_STORY_TIPOS[tipo], texto: semAspas(texto), origem }); };

  // 1) Trechos fixados pela edição: só entram se cada frase existir no título ou no texto aprovado.
  const fixados = a.stories || DC_STORIES_EDICAO[a.slug] || [];
  for (const f of fixados) {
    const texto = semAspas(typeof f === 'string' ? f : f && f.texto);
    const tipo = (f && f.tipo && DC_STORY_TIPOS[f.tipo]) ? f.tipo : ORDEM[usados.length % ORDEM.length];
    if (texto && dcTrechoFiel(a, texto)) pushar(tipo, texto, 'edicao', f && f.rotulo);
    else if (texto && f && f.doAutor && f.fonte) pushar(tipo, texto, 'autor', f.rotulo); // escrito pelo autor para a arte
  }
  // Seleção completa da edição (5+ artes fixadas): vale a ordem que a edição definiu.
  if (usados.length >= DC_STORY_MIN && usados.length === fixados.length) return usados;
  // 2) Frase de impacto = a frase de destaque cadastrada (a mesma da arte única aprovada).
  if (!usados.some((u) => u.tipo === 'impacto') && a.destaque) pushar('impacto', a.destaque, 'destaque');
  // 3) Um trecho por aspecto que ainda falta, melhor pontuação; empate fica com o que vem antes no texto.
  for (const tipo of ORDEM) {
    if (usados.some((u) => u.tipo === tipo)) continue;
    let melhor = null, pts = -1;
    for (const c of cands) {
      if (ja(c.texto)) continue;
      const p = c.base + pontuar(c, tipo, total);
      if (p > pts) { melhor = c; pts = p; }
    }
    if (melhor) pushar(tipo, melhor.texto, 'auto');
  }
  // 4) Texto curto: completa com os melhores parágrafos restantes (rótulo pelo sinal mais forte).
  for (const c of cands.slice().sort((x, y) => y.base - x.base || x.i - y.i)) {
    if (usados.length >= DC_STORY_MIN) break;
    if (ja(c.texto)) continue;
    const tipo = ORDEM.slice(1).sort((x, y) => pontuar(c, y, total) - pontuar(c, x, total))[0];
    pushar(tipo, c.texto, 'auto');
  }
  // Ordem de exibição fixa: impacto, reflexão, experiência, aprendizado, mensagem (extras no fim).
  return usados.map((u, k) => ({ u, k })).sort((x, y) => {
    const ox = ORDEM.indexOf(x.u.tipo), oy = ORDEM.indexOf(y.u.tipo);
    return ox - oy || x.k - y.k;
  }).map((x) => x.u);
}
