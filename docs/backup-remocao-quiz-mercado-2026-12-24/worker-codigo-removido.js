// Backup — código retirado do worker.js na Consolidação 2027, PR 1 (Quiz e Mercado), 24/12/2026.
// Fora do pacote de produção. Commit anterior: d7ff44a.

/* ===== página /mercado (servidor) ===== */
/* ---------- /mercado ----------
   MERCADO OFFSHORE (item 10 da missão) — commodities, moedas e o universo
   completo de empresas monitoradas (públicas com cotação real + privadas
   sem cotação, nunca inventada). Dados vêm ao vivo do mesmo endpoint
   /mercado do coletor (arquitetura idêntica a /aeroportos): fonte →
   coletor (Durable Object Alarm, ~5-10min) → cache (KV) → esta página.
   Renderização client-side pra sempre refletir o cache mais recente sem
   precisar de novo deploy a cada atualização de preço. */
/* AdSense 3.0 (2026-10-17): painel por categoria real em vez de uma
   coluna estreita por país. Indicadores em Energia/Moedas/Metais; empresas
   pelos setores do próprio snapshot do coletor (campo `categoria`). O
   contexto de cada grupo é renderizado no servidor (só afirmações gerais e
   sustentáveis, sem recomendação); cotações continuam client-side. */
const MERCADO_GRUPOS_MACRO = [
  { id: 'energia', t: 'Energia', ids: ['brent', 'wti', 'gas_natural'], d: 'O Brent é a principal referência de preço para o petróleo produzido no Brasil e entra no cálculo do preço de referência usado pela ANP para royalties e participação especial. Preço sustentado tende a favorecer decisões de investimento em novos projetos; queda prolongada costuma adiar campanhas de perfuração.' },
  { id: 'moedas', t: 'Moedas', ids: ['usd_brl', 'eur_brl'], d: 'Afretamento de sondas e embarcações, equipamentos importados e boa parte dos contratos do setor são cotados em dólar. A variação do câmbio afeta custos das operadoras no Brasil e a receita em reais de quem exporta petróleo.' },
  { id: 'metais', t: 'Metais', ids: ['ouro', 'prata', 'minerio_ferro'], d: 'Referências globais de commodities acompanhadas como contexto macroeconômico. O minério de ferro é relevante para o aço usado em cascos, estruturas e dutos.' }
];
const MERCADO_SETORES = [
  ['operadoras', 'Operadoras e petroleiras', 'Empresas que detêm concessões e partilhas e respondem pela produção. Os planos de investimento delas definem a demanda por sondas, FPSOs, embarcações e mão de obra.'],
  ['perfuracao', 'Perfuração', 'Donas de sondas e navios-sonda. A taxa diária e a ocupação da frota acompanham as campanhas de perfuração das operadoras.'],
  ['producao_fpso', 'Produção e FPSO', 'Construção, afretamento e operação de unidades de produção (FPSO), base dos grandes campos do pré-sal.'],
  ['subsea_rov', 'Subsea e ROV', 'Equipamentos submarinos, instalação de linhas e serviços com ROV — etapa que liga o poço à unidade de produção.'],
  ['apoio_maritimo', 'Apoio marítimo', 'Embarcações de apoio (PSV, AHTS, RSV, PLSV) que abastecem unidades, ancoram, instalam e fazem a logística no mar.'],
  ['servicos_poco', 'Serviços de poço', 'Perfilagem, cimentação, completação, estimulação e tecnologia de reservatório contratadas pelas operadoras.'],
  ['engenharia_epc', 'Engenharia e EPC', 'Projeto, construção e integração de unidades e grandes pacotes de equipamentos.']
];
function renderMercadoOffshore(){
  const conteudo =
    breadcrumb([{ nome: "Home", href: "/" }, { nome: "Mercado Offshore" }]) +
    '<div class="hub-hero">' +
    '<span class="eyebrow">Mercado Offshore</span>' +
    '<h1>Mercado Offshore</h1>' +
    '<p class="hub-lead">Petróleo, câmbio e as ações das empresas que movem o offshore, organizadas por setor. Cotações de referência com atraso, nunca em tempo real, e nenhuma recomendação de investimento.</p>' +
    '<p class="mk-atualizado" id="mpAtualizado"></p>' +
    '</div>' +
    '<nav class="mk-ancoras" aria-label="Seções do Mercado"><a href="#indicadores">Indicadores</a>' + MERCADO_SETORES.map((x) => '<a href="#setor-' + x[0] + '">' + x[1] + '</a>').join('') + '</nav>' +
    '<section id="indicadores" class="mk-macro">' + MERCADO_GRUPOS_MACRO.map((g) =>
      '<div class="mk-grupo"><h2>' + g.t + '</h2><div class="mk-ind" id="mk-' + g.id + '" data-ids="' + g.ids.join(',') + '"><p class="agora-carregando">Carregando…</p></div><p class="mk-ctx">' + g.d + '</p></div>').join('') + '</section>' +
    MERCADO_SETORES.map((x) => '<section class="mk-setor" id="setor-' + x[0] + '"><div class="mk-setor-head"><h2>' + x[1] + '</h2><p>' + x[2] + '</p></div><div class="mk-cards" data-setor="' + x[0] + '"></div></section>').join('') +
    '<p class="mo-indisponivel" style="margin-top:16px">Fonte das cotações: Yahoo Finance (referência com atraso). Câmbio: referência diária. Empresas sem ticker são de capital fechado, subsidiárias ou estatais e aparecem sem preço — nunca estimamos valor. Variação exibida é a do último pregão disponível; “Fechado” indica bolsa sem negociação no momento.</p>' +
    '<div class="hub-continue">' +
    '<span class="hub-continue-label">Continue no OWNews</span>' +
    '<a href="/offshore-agora">Offshore Agora →</a>' +
    '<a href="/explica/oferta-permanente">Como funciona a Oferta Permanente →</a>' +
    '<a href="/empresas">Empresas Offshore →</a>' +
    '</div>' +
    '<script>' +
    '(function(){' +
    'function esc(t){return String(t||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}' +
    'function fmtPreco(p,m){if(typeof p!=="number")return "—";var s=m==="BRL"?"R$":m==="EUR"?"€":m==="USD"?"US$":(m||"");return s+" "+p.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});}' +
    'function fechado(it){return it&&(it.market_state==="CLOSED"||it.market_state==="POST"||it.market_state==="PRE");}' +
    'function varHtml(it){if(!it||it.ok!==true||typeof it.variacao_percent!=="number")return "<span class=var-neutro>—</span>";if(fechado(it))return "<span class=var-neutro>Fechado</span>";var v=it.variacao_percent;var c=v>0.005?"var-alta":v<-0.005?"var-queda":"var-neutro";var s=v>0.005?"▲":v<-0.005?"▼":"●";return "<span class="+c+">"+s+" "+(v>0?"+":"")+v.toFixed(2)+"%</span>";}' +
    'function card(e){var sem=e.sem_cotacao||e.ok!==true;var tag=e.ticker?esc(e.ticker)+(e.bolsa?" · "+esc(e.bolsa):""):(e.ownership==="SUBSIDIARY"?"Subsidiária":e.ownership==="JV"?"Joint venture":"Capital fechado");return "<div class=mk-card><div class=mk-card-top><span class=mk-nome>"+esc(e.nome)+"</span><span class=mk-tag>"+tag+"</span></div>"+(sem?"<div class=mk-sem>Sem cotação pública</div>":"<div class=mk-preco-row><span class=mk-preco>"+fmtPreco(e.preco,e.moeda)+"</span>"+varHtml(e)+"</div>")+"</div>";}' +
    'function aplicar(snap){' +
    'var at=document.getElementById("mpAtualizado");if(at&&snap.atualizado_em){at.textContent="Cotações coletadas às "+new Date(snap.atualizado_em).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"})+" (horário de Brasília)";}' +
    'var mm={};(snap.macro||[]).forEach(function(m){mm[m.id]=m;});' +
    'Array.prototype.slice.call(document.querySelectorAll(".mk-ind")).forEach(function(el){var itens=el.getAttribute("data-ids").split(",").map(function(id){return mm[id];}).filter(function(m){return m&&m.ok===true;});el.innerHTML=itens.length?itens.map(function(m){return "<div class=mk-ind-item><span class=mk-nome>"+esc(m.nome)+"</span><span class=mk-preco>"+fmtPreco(m.preco,m.moeda)+"</span>"+varHtml(m)+"</div>";}).join(""):"<p class=agora-carregando>Sem cotação válida agora.</p>";});' +
    'var ps={};(snap.empresas||[]).forEach(function(e){(ps[e.categoria]=ps[e.categoria]||[]).push(e);});' +
    'Array.prototype.slice.call(document.querySelectorAll(".mk-cards")).forEach(function(el){var l=(ps[el.getAttribute("data-setor")]||[]).slice().sort(function(a,b){return (a.ok===true?0:1)-(b.ok===true?0:1);});el.innerHTML=l.map(card).join("");if(!l.length)el.parentNode.hidden=true;});' +
    '}' +
    'fetch("https://shrill-pond-a915.olivercamaster.workers.dev/mercado").then(function(r){if(!r.ok)throw new Error("mercado "+r.status);return r.json();}).then(function(d){if(d&&d.snapshot)aplicar(d.snapshot);else throw new Error("sem snapshot");}).catch(function(e){Array.prototype.slice.call(document.querySelectorAll(".mk-ind")).forEach(function(el){el.innerHTML="<p class=agora-carregando>Cotações indisponíveis no momento.</p>";});console.warn("OWNews: mercado indisponível.",e);});' +
    '})();' +
    '</script>';

  return paginaChrome(
    "Mercado Offshore",
    "Petróleo, câmbio e ações das empresas do offshore organizadas por setor — perfuração, FPSO, subsea, apoio marítimo e operadoras — com cotação de referência e contexto.",
    conteudo,
    "/mercado",
    { eventoAbertura: "mercado_aberto" }
  );
}



/* ===== página /quiz-offshore (servidor) ===== */
/* Quiz Offshore (05/12/2026): perguntas só das Dicas Offshore validadas, com a fonte de cada resposta. O jogo roda
   em /js/quiz.js (asset estático, fora do worker); aqui ficam o texto da página e o ponto de montagem. */
function renderQuizOffshore() {
  const conteudo = breadcrumb([{ nome: "Home", href: "/" }, { nome: "Quiz Offshore" }]) +
    '<div class="hub-hero"><span class="eyebrow">Quiz Offshore</span><h1>Quiz Offshore</h1>' +
    '<p class="hub-lead">Dez perguntas sobre segurança, normas e rotina a bordo: NR-37, NR-35, CIPLAT, POB, CIR, Lei 5.811 e o vocabulário do dia a dia. Cada resposta vem com a explicação e a fonte.</p></div>' +
    '<div id="quizApp"><noscript><p class="area-desc">O quiz precisa de JavaScript. As mesmas informações estão no <a href="/explica">OWNews Explica</a> e nas <a href="/funcoes">Funções a Bordo</a>.</p></noscript></div>' +
    '<p class="area-desc" style="margin-top:18px">As perguntas saem das Dicas Offshore que o OWNews publica no Telegram, conferidas com a fonte oficial (normas do Ministério do Trabalho, Marinha do Brasil, Planalto, DECEA) ou com boa prática de segurança. Normas mudam: na dúvida, vale o procedimento da sua unidade.</p>' +
    '<script src="/js/quiz.js?v=' + QUIZ_JS_VERSAO + '" defer></script>';
  return paginaChrome("Quiz Offshore", "Teste o que você sabe sobre segurança, normas e rotina offshore: NR-37, NR-35, CIPLAT, POB, CIR e Lei 5.811, com explicação e fonte em cada resposta.", conteudo, "/quiz-offshore");
}


/* QUIZ_JS_VERSAO */
const QUIZ_JS_VERSAO = 'e83339c18a'; // sha256(public/js/quiz.js)[0:10]

/* ===== script do Mercado na Home (morto desde 19/12) ===== */
/* ---------- Mercado (Home 3.0, 2026-09-18) ----------
   Mesma arquitetura de aeroportos/OffVoos: coletor → cache (KV) → este
   fetch, nunca o contrário. "fresco" aqui só quer dizer "dentro da janela
   de cache do próprio coletor" (~15min) — nunca chamado de "tempo real"
   (item 12/41 da missão): mercado fechado mostra "Fechado", cotação sem
   confirmação nunca vira "0" (item 21/82, mesmo princípio já usado em
   OffVoos: ausência ≠ zero). */
const MERCADO_URL = 'https://shrill-pond-a915.olivercamaster.workers.dev/mercado';
const MERCADO_HOME_IDS = ['petrobras','prio','brava-energia','seadrill','transocean','valaris','subsea7','technipfmc','slb','equinor','shell'];
let MERCADO_DATA = null;

function formatarPreco(preco, moeda){
  if (typeof preco !== 'number') return '—';
  const simbolo = moeda === 'BRL' ? 'R$' : moeda === 'EUR' ? '€' : moeda === 'USD' ? 'US$' : (moeda || '');
  return simbolo + ' ' + preco.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fechado(item){
  return item && (item.market_state === 'CLOSED' || item.market_state === 'POST' || item.market_state === 'PRE');
}

function variacaoHtml(item){
  if (!item || item.ok !== true || typeof item.variacao_percent !== 'number') {
    return '<span class="var-neutro">—</span>';
  }
  if (fechado(item)) return '<span class="var-neutro">Fechado</span>';
  const v = item.variacao_percent;
  const classe = v > 0.005 ? 'var-alta' : v < -0.005 ? 'var-queda' : 'var-neutro';
  const seta = v > 0.005 ? '▲' : v < -0.005 ? '▼' : '●';
  return '<span class="' + classe + '">' + seta + ' ' + (v > 0 ? '+' : '') + v.toFixed(2) + '%</span>';
}

function renderMercadoAgora(macro){
  const strip = document.getElementById('maStrip');
  if (!strip) return;
  if (!macro || !macro.length) { strip.innerHTML = '<span class="ma-indisponivel">Mercado agora indisponível no momento.</span>'; return; }
  strip.innerHTML = macro.map((m) => {
    if (m.ok !== true) return '';
    // Câmbio/commodity não anda 15% num dia: é cotação errada da fonte
    // (26/10/2026: TIO=F veio 161,91 com série em ~90,8). Não exibe.
    if (typeof m.variacao_percent === 'number' && Math.abs(m.variacao_percent) >= 15) return '';
    return '<div class="ma-item"><span class="ma-nome">' + escaparHTML(m.nome) + '</span>' +
      '<span class="ma-preco">' + formatarPreco(m.preco, m.moeda) + '</span>' +
      variacaoHtml(m) + '</div>';
  }).join('');
}

// Etapa 16.1 (2026-09-25): país só por dedução da bolsa real do ativo
// (nunca nacionalidade jurídica da empresa — regra explícita da missão).
// Mapa pequeno e estático; bolsa sem entrada aqui simplesmente não mostra
// país (nunca "desconhecido" inventado).
const BOLSA_PAIS = {
  'B3': 'BRASIL', 'NYSE': 'EUA', 'Nasdaq': 'EUA', 'Oslo': 'NORUEGA',
  'Euronext Amsterdam': 'HOLANDA', 'Bursa Malaysia': 'MALÁSIA', 'Milão': 'ITÁLIA',
  'Lisboa': 'PORTUGAL', 'Madri': 'ESPANHA', 'ASX': 'AUSTRÁLIA', 'Frankfurt': 'ALEMANHA',
  'Hong Kong': 'HONG KONG'
};
function cardEmpresaMercado(e){
  const semCotacao = e.sem_cotacao || e.ok !== true;
  const paisBolsa = e.bolsa ? ((BOLSA_PAIS[e.bolsa] ? BOLSA_PAIS[e.bolsa] + ' · ' : '') + e.bolsa) : '';
  return '<div class="mo-card">' +
    '<div class="mo-card-top"><span class="mo-nome">' + escaparHTML(e.nome) + '</span>' +
    (e.ticker ? '<span class="mo-ticker">' + escaparHTML(e.ticker) + '</span>' : '<span class="mo-ticker mo-privada">PRIVADA</span>') + '</div>' +
    (semCotacao
      ? '<div class="mo-sem-cotacao">Sem cotação pública</div>'
      : '<div class="mo-preco-row"><span class="mo-preco">' + formatarPreco(e.preco, e.moeda) + '</span>' + variacaoHtml(e) + '</div><span class="mo-cotacao-meta">' + (paisBolsa ? escaparHTML(paisBolsa) + ' · ' : '') + escaparHTML(e.fonte || 'Fonte do mercado') + (MERCADO_DATA && MERCADO_DATA.atualizado_em ? ' · ' + escaparHTML(new Date(MERCADO_DATA.atualizado_em).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit', timeZone:'America/Sao_Paulo'})) : '') + '</span>') +
    '</div>';
}

// Faixa compacta mobile (item Fase 4 da missão): 1 linha, só ticker+seta+%,
// nunca sidebar no celular. Só entram empresas com cotação real confirmada
// — privada/sem cotação não vira ruído numa faixa que é só números.
function tickerItemMercado(e){
  if (e.ok !== true || typeof e.variacao_percent !== 'number') return '';
  const fechadoFlag = fechado(e);
  const v = e.variacao_percent;
  const classe = fechadoFlag ? 'var-neutro' : v > 0.005 ? 'var-alta' : v < -0.005 ? 'var-queda' : 'var-neutro';
  const seta = fechadoFlag ? '' : v > 0.005 ? '▲' : v < -0.005 ? '▼' : '●';
  const texto = fechadoFlag ? (e.ticker || e.nome) + ' Fechado' : (e.ticker || e.nome) + ' ' + seta + (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  return '<span class="' + classe + '">' + escaparHTML(texto) + '</span>';
}

function renderMercadoOffshore(empresas){
  const strip = document.getElementById('moStrip');
  const tickerMobile = document.getElementById('moTickerMobile');
  if (!strip && !tickerMobile) return;
  if (!empresas || !empresas.length) {
    if (strip) strip.innerHTML = '<p class="mo-indisponivel">Mercado Offshore indisponível no momento.</p>';
    if (tickerMobile) tickerMobile.innerHTML = '';
    return;
  }
  const mapa = {};
  empresas.forEach((e) => { mapa[e.id] = e; });
  const destaque = MERCADO_HOME_IDS.map((id) => mapa[id]).filter(e => e && e.ok === true && typeof e.preco === 'number').slice(0, 7);
  if (strip) strip.innerHTML = destaque.map(cardEmpresaMercado).join('');
  if (tickerMobile) {
    const itens = destaque.map(tickerItemMercado).filter(Boolean);
    tickerMobile.innerHTML = itens.length ? itens.join('<span class="mo-ticker-sep">·</span>') : '';
  }
}

async function carregarMercadoAoVivo(){
  try {
    const resposta = await fetch(MERCADO_URL);
    if (!resposta.ok) throw new Error('mercado ' + resposta.status);
    const retorno = await resposta.json();
    const snapshot = retorno && retorno.snapshot;
    if (!snapshot) throw new Error('sem snapshot');
    MERCADO_DATA = snapshot;
    renderMercadoAgora(snapshot.macro);
    renderMercadoOffshore(snapshot.empresas);
    const atEl = document.getElementById('maAtualizado');
    if (atEl && snapshot.atualizado_em) {
      const idadeMin = (Date.now() - new Date(snapshot.atualizado_em).getTime()) / 60000;
      if (idadeMin <= 20) {
        atEl.textContent = 'Atualizado ' + new Date(snapshot.atualizado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
      } else {
        atEl.textContent = '';
      }
    }
  } catch (erro) {
    const strip = document.getElementById('maStrip');
    if (strip && !strip.innerHTML) strip.innerHTML = '<span class="ma-indisponivel">Mercado agora indisponível no momento.</span>';
    console.warn('OWNews: mercado indisponível no momento.', erro);
  }
}


