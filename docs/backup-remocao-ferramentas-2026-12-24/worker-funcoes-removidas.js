function renderGlossario() {
  // AdSense 3.0: ordem alfabética com âncoras por letra, link para o
  // verbete do OWNews Explica quando existe, e grade em 2 colunas no desktop.
  const letraDe = (t) => (t.sigla || '').normalize('NFD').replace(/[^A-Za-z0-9]/g, '').charAt(0).toUpperCase() || '#';
  const ordenados = GLOSSARIO_TERMOS.slice().sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR', { sensitivity: 'base' }));
  const explicaDe = (sigla) => EXPLICA_ARTIGOS.find((e) => (e.termosRelacionados || [])[0] === sigla) || EXPLICA_ARTIGOS.find((e) => (e.termosRelacionados || []).includes(sigla));
  const letrasVistas = new Set();
  const linhas = ordenados.map((t) => {
    const l = letraDe(t);
    const ancora = letrasVistas.has(l) ? '' : ' id="letra-' + l + '"';
    letrasVistas.add(l);
    const ex = explicaDe(t.sigla);
    return '<div class="campo-row"' + ancora + ' data-categoria="' + escaparHTML(t.categoria) + '">' +
      '<span class="campo-rotulo">' + escaparHTML(t.sigla) + '</span>' +
      '<div class="campo-valor">' +
      '<p class="dado-valor">' + escaparHTML(t.nome) + ' <span class="glo-cat">' + escaparHTML(t.categoria) + '</span></p>' +
      '<p class="dado-contexto sem-margem">' + escaparHTML(t.def) + '</p>' +
      (ex ? '<a class="glo-explica" href="/explica/' + ex.slug + '">Entenda: ' + escaparHTML(ex.titulo) + ' →</a>' : '') +
      '</div>' +
      '</div>';
  }).join('');
  const letrasNav = '<nav class="glo-letras" aria-label="Navegar por letra">' + Array.from(letrasVistas).map((l) => '<a href="#letra-' + l + '">' + l + '</a>').join('') + '</nav>';

  const chips = '<button type="button" class="campo-pill glossario-chip ativo" data-categoria="todas">Todas</button>' +
    GLOSSARIO_CATEGORIAS.map((c) =>
      '<button type="button" class="campo-pill glossario-chip" data-categoria="' + escaparHTML(c) + '">' + escaparHTML(c) + '</button>'
    ).join('');

  const conteudo =
    breadcrumb([{ nome: "Home", href: "/" }, { nome: "Glossário Offshore" }]) +
    '<div class="hub-hero">' +
    '<span class="eyebrow">Referência OWNews</span>' +
    '<h1>Glossário Offshore</h1>' +
    '<p class="hub-lead">' + GLOSSARIO_TERMOS.length + ' siglas e termos comuns na rotina offshore — definições padrão da indústria, sem particularidade de empresa ou contrato.</p>' +
    '</div>' +
    '<div class="busca-empresas-row">' +
    '<input type="text" class="busca-empresas-input" id="glossarioBusca" placeholder="Buscar sigla ou termo…" autocomplete="off">' +
    '</div>' +
    '<div class="chip-list-flex" id="glossarioChips" style="margin-bottom:12px">' + chips + '</div>' +
    letrasNav +
    '<p class="glo-contagem" id="glossarioContagem" aria-live="polite"></p>' +
    '<div class="campo-grid" id="glossarioLista">' + linhas + '</div>' +
    '<p class="empresa-pendente" id="glossarioVazio" hidden>Nenhum termo encontrado. Tente outra grafia ou a categoria “Todas”.</p>' +
    '<div class="hub-continue">' +
    '<span class="hub-continue-label">Continue no OWNews</span>' +
    '<a href="/explica">OWNews Explica →</a>' +
    '<a href="/funcoes">Funções a Bordo →</a>' +
    '</div>' +
    '<script>' +
    '(function(){' +
    'var input=document.getElementById("glossarioBusca");var linhas=document.querySelectorAll("#glossarioLista .campo-row");' +
    'var chips=document.querySelectorAll("#glossarioChips .glossario-chip");var categoriaAtiva="todas";' +
    'function aplicarFiltro(){' +
    'var termo=input?input.value.toLowerCase():"";' +
    'var n=0;' +
    'linhas.forEach(function(l){' +
    'var bateCategoria=categoriaAtiva==="todas"||l.getAttribute("data-categoria")===categoriaAtiva;' +
    'var bateTermo=!termo||l.textContent.toLowerCase().indexOf(termo)!==-1;' +
    'l.hidden=!(bateCategoria&&bateTermo);if(!l.hidden)n++;' +
    '});' +
    'var c=document.getElementById("glossarioContagem");if(c)c.textContent=n+(n===1?" termo":" termos");var v=document.getElementById("glossarioVazio");if(v)v.hidden=n>0;' +
    '}' +
    'if(input)input.addEventListener("input",aplicarFiltro);' +
    'chips.forEach(function(chip){chip.addEventListener("click",function(){' +
    'chips.forEach(function(c){c.classList.remove("ativo");});chip.classList.add("ativo");' +
    'categoriaAtiva=chip.getAttribute("data-categoria");aplicarFiltro();' +
    '});});' +
    'aplicarFiltro();' +
    '})();' +
    '</script>';

  return paginaChrome(
    "Glossário Offshore",
    "Siglas e termos da indústria offshore — BOP, FPSO, DP, DPO, OIM, ROV, jack-up, semissubmersível e mais, com definições padrão da indústria.",
    conteudo,
    "/glossario"
  );
}

/* ============================================================
   renderMeusCertificados — /meus-certificados
   Gerenciamento de certificados e documentos com status de validade.
   Dados salvos em localStorage; sincroniza com conta Supabase.
   ============================================================ */
function renderMeusCertificados() {
  const CERTS_PREDEFINIDOS = [
    "CBSP","HUET","T-HUET","CIR","ASO","NR-10","NR-33","NR-35","NR-37","STCW-Basic","Passaporte","Outro"
  ];
  const conteudo =
    breadcrumb([{ nome: "Home", href: "/" }, { nome: "Central do Trabalhador", href: "/central-do-trabalhador" }, { nome: "Meus Certificados" }]) +
    '<div class="hub-hero">' +
    '<span class="eyebrow">Área Pessoal · OWNews</span>' +
    '<h1>Meus Certificados</h1>' +
    '<p class="hub-lead">CBSP, HUET, ASO, NR-37 e outros — acompanhe validades, receba alertas e saiba quando renovar em relação à sua escala.</p>' +
    '</div>' +

    '<div id="certLoginAviso" class="central-login-pill" hidden>' +
    '<p>Dados salvos neste dispositivo. Entre para sincronizar em qualquer aparelho.</p>' +
    '<a href="/meu-ownews" id="certSalvarContaBtn">Salvar na minha conta →</a>' +
    '</div>' +

    '<div id="certAlertaFaixa" class="central-alerta-strip" hidden>' +
    '<span>⚠</span>' +
    '<span id="certAlertaTexto"></span>' +
    '</div>' +

    '<button type="button" class="btn-enviar-pesquisa" id="certBtnAdicionar" style="margin-bottom:12px">+ Adicionar certificado</button>' +

    '<div class="cert-form-wrap" id="certFormWrap">' +
    '<div class="cert-form-titulo" id="certFormTitulo">Novo certificado</div>' +
    '<form class="form-pesquisa" id="certForm" style="margin:0">' +
    '<input type="hidden" id="certFormId">' +
    '<div class="campo-form">' +
    '<label for="certFormNome">Certificado / Documento</label>' +
    '<select id="certFormNome">' +
    CERTS_PREDEFINIDOS.map(function(c){ return '<option value="'+c+'">'+c+'</option>'; }).join('') +
    '</select>' +
    '</div>' +
    '<div class="campo-form" id="certFormOutroWrap" hidden>' +
    '<label for="certFormNomeOutro">Nome do certificado</label>' +
    '<input type="text" id="certFormNomeOutro" maxlength="80" placeholder="Ex: EBS, FOET…">' +
    '</div>' +
    '<div class="campo-form">' +
    '<label for="certFormValidade">Validade <span style="color:var(--muted-dim)">(obrigatória para alertas)</span></label>' +
    '<input type="date" id="certFormValidade">' +
    '</div>' +
    '<div class="campo-form">' +
    '<label for="certFormEmissao">Data de emissão <span style="color:var(--muted-dim)">(opcional)</span></label>' +
    '<input type="date" id="certFormEmissao">' +
    '</div>' +
    '<div class="campo-form">' +
    '<label for="certFormInstituicao">Instituição <span style="color:var(--muted-dim)">(opcional)</span></label>' +
    '<input type="text" id="certFormInstituicao" maxlength="100" placeholder="Ex: SENAI, Cenformar…">' +
    '</div>' +
    '<div class="campo-form">' +
    '<label for="certFormObs">Observação <span style="color:var(--muted-dim)">(opcional)</span></label>' +
    '<input type="text" id="certFormObs" maxlength="200">' +
    '</div>' +
    '<div style="display:flex;gap:8px;margin-top:4px">' +
    '<button type="submit" class="btn-enviar-pesquisa" id="certFormBtn">Salvar</button>' +
    '<button type="button" class="compartilhar-link" id="certFormCancelar">Cancelar</button>' +
    '</div>' +
    '<div class="pesquisa-status" id="certFormStatus" style="margin-top:8px"></div>' +
    '</form>' +
    '</div>' +

    '<div class="cert-lista" id="certLista">' +
    '<div class="cert-vazio cert-onb-vazio" id="certVazio"><strong>Você ainda não cadastrou nenhum certificado.</strong>' +
    '<span>Use o botão “+ Adicionar certificado” e comece pelo que vence primeiro: nome e data de validade bastam. Não pedimos CPF, número do certificado nem foto.</span></div>' +
    '</div>' +

    // AdSense 3.0: explicação sempre visível do que a ferramenta faz de fato
    // (status, cruzamento com a escala, alertas opcionais, privacidade).
    '<section class="cert-onb" aria-labelledby="certComoTitulo">' +
    '<h2 id="certComoTitulo">Como funciona</h2>' +
    '<div class="cert-onb-grid">' +
    '<div class="cert-onb-card"><h3>Validades num só lugar</h3><p>Cadastre certificados, cursos e documentos com a data de validade. A lista é ordenada pelo vencimento mais próximo e cada item mostra a situação: válido, atenção (a partir de 90 dias do vencimento), vence em até 30 dias, vence hoje ou vencido.</p></div>' +
    '<div class="cert-onb-card"><h3>Cruzamento com a sua escala</h3><p>Se você usa a <a href="/minha-escala">Minha Escala</a> neste aparelho, cada certificado indica se vence durante o embarque ou durante a folga — o que ajuda a planejar a renovação no período em que você está em terra.</p></div>' +
    '<div class="cert-onb-card"><h3>Alertas opcionais</h3><p>Em <a href="/meus-alertas">Meus Alertas</a> você pode ativar notificações no navegador para avisos 30 dias, 7 dias e 1 dia antes do vencimento, e no próprio dia. Nada é enviado sem a sua autorização.</p></div>' +
    '<div class="cert-onb-card"><h3>Privacidade</h3><p>Os dados ficam neste aparelho. Criar uma conta é opcional e serve só para sincronizar entre aparelhos. Guardamos apenas nome, datas, instituição e observação — nunca cópia do documento.</p></div>' +
    '</div>' +
    '<p class="cert-onb-ex"><strong>Exemplos do que costuma ser acompanhado:</strong> CBSP, HUET ou T-HUET, ASO, NR-33, NR-35, NR-37, STCW e passaporte. Quais são exigidos — e com que validade — depende da empresa, da função e da unidade; confirme sempre com o empregador.</p>' +
    '</section>' +

    '<div class="hub-continue" style="margin-top:32px">' +
    '<p class="campo-desc" style="font-family:var(--ui);font-size:12.5px;color:var(--muted-dim)">' +
    'O OWNews não armazena cópias de documentos, CPF, número de certificado ou foto.' +
    ' Só metadados: nome, datas, instituição e observação.' +
    ' <a href="/privacidade" style="color:var(--cyan-dim)">Política de privacidade</a></p>' +
    '</div>' +

    '<script>(function(){\n' +
    '"use strict";\n' +
    'var LS_CERTS="ownews_certificados";\n' +
    'var LS_ESCALA="ownews_minha_escala";\n' +
    'var LS_SESSAO="ownews_auth_sessao";\n' +
    'var SUPA_URL="https://awyowuhwkqfyhwgdpepp.supabase.co";\n' +
    'var SUPA_KEY="sb_publishable_9cRatirjls8SQIoHdTUkLQ_8jt6psGt";\n' +
    'var MESES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];\n' +
    'var editandoId=null;\n' +
    'function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);}\n' +
    'function diasEntre(a,b){return Math.round((b-a)/86400000);}\n' +
    'function fmtDataCurta(s){if(!s)return"";var p=s.split("-");return p[2]+"/"+p[1]+"/"+p[0];}\n' +
    'function getSessao(){try{return JSON.parse(localStorage.getItem(LS_SESSAO)||"null");}catch(e){return null;}}\n' +
    'function carregarCertsLocal(){try{var r=localStorage.getItem(LS_CERTS);return r?JSON.parse(r):[];}catch(e){return[];}}\n' +
    'function salvarCertsLocal(certs){try{localStorage.setItem(LS_CERTS,JSON.stringify(certs));}catch(e){}}\n' +
    'function mergeCerts(local,nuvem){\n' +
    '  var map={};\n' +
    '  local.concat(nuvem).forEach(function(c){\n' +
    '    if(!map[c.id]||new Date(c.updated_at)>new Date(map[c.id].updated_at))map[c.id]=c;\n' +
    '  });\n' +
    '  return Object.values(map);\n' +
    '}\n' +
    'function carregarCertsVisiveis(){\n' +
    '  var local=carregarCertsLocal();\n' +
    '  var s=getSessao();\n' +
    '  var nuvem=s&&s.user&&s.user.user_metadata&&Array.isArray(s.user.user_metadata.certificados)?s.user.user_metadata.certificados:[];\n' +
    '  return mergeCerts(local,nuvem).filter(function(c){return !c._deleted;});\n' +
    '}\n' +
    'function statusCert(c,agora){\n' +
    '  if(!c.validade)return{cls:"sem-data",txt:"Sem data de validade"};\n' +
    '  var v=new Date(c.validade).setUTCHours(12,0,0,0);\n' +
    '  var dias=diasEntre(agora,v);\n' +
    '  if(dias<0)return{cls:"vencido",txt:"Vencido há "+Math.abs(dias)+(Math.abs(dias)===1?" dia":" dias"),critico:true};\n' +
    '  if(dias===0)return{cls:"vence-hoje",txt:"VENCE HOJE",critico:true};\n' +
    '  if(dias<=7)return{cls:"atencao",txt:"Vence em "+dias+(dias===1?" dia":" dias"),critico:true};\n' +
    '  if(dias<=30)return{cls:"atencao",txt:"Vence em "+dias+" dias"};\n' +
    '  if(dias<=90)return{cls:"atencao",txt:"Atenção · "+dias+" dias"};\n' +
    '  return{cls:"valido",txt:"Válido"};\n' +
    '}\n' +
    'function carregarEscalaCalc(){\n' +
    '  try{\n' +
    '    var raw=localStorage.getItem(LS_ESCALA);\n' +
    '    var salvo=raw?JSON.parse(raw):null;\n' +
    '    if(!salvo||!salvo.data){var s=getSessao();if(s&&s.user&&s.user.user_metadata&&s.user.user_metadata.escala_config)salvo=s.user.user_metadata.escala_config;}\n' +
    '    if(!salvo||!salvo.data)return null;\n' +
    '    var d=salvo;\n' +
    '    var dEm=d.tipo==="14x14"||d.tipo==="14x21"||d.tipo==="14x28"?14:parseInt(d.diasEmbarcado,10);\n' +
    '    var dFo=d.tipo==="14x14"?14:d.tipo==="14x21"?21:d.tipo==="14x28"?28:parseInt(d.diasFolga,10);\n' +
    '    if(!dEm||!dFo||isNaN(dEm)||isNaN(dFo))return null;\n' +
    '    var refUTC=new Date(d.data).setUTCHours(12,0,0,0);\n' +
    '    if(isNaN(refUTC))return null;\n' +
    '    var anchor=d.tipoRef==="embarquei"?refUTC:refUTC-dEm*86400000;\n' +
    '    return{anchor:anchor,ciclo:dEm+dFo,dEm:dEm};\n' +
    '  }catch(e){return null;}\n' +
    '}\n' +
    'function insightEscala(c,escCalc){\n' +
    '  if(!c.validade||!escCalc)return null;\n' +
    '  var v=new Date(c.validade).setUTCHours(12,0,0,0);\n' +
    '  var fase=(Math.round((v-escCalc.anchor)/86400000)%escCalc.ciclo+escCalc.ciclo)%escCalc.ciclo;\n' +
    '  return fase>=escCalc.dEm?"Vence durante sua folga.":"Vence enquanto você está embarcado.";\n' +
    '}\n' +
    'function sinc(certs){\n' +
    '  var s=getSessao();\n' +
    '  if(!s||!s.user||!s.access_token)return;\n' +
    '  var metaAtual=Object.assign({},s.user.user_metadata||{});\n' +
    '  metaAtual.certificados=certs;\n' +
    '  fetch(SUPA_URL+"/auth/v1/user",{method:"PUT",\n' +
    '    headers:{"Content-Type":"application/json","Authorization":"Bearer "+s.access_token,"apikey":SUPA_KEY},\n' +
    '    body:JSON.stringify({data:metaAtual})}).then(function(r){return r.json().then(function(d){\n' +
    '      if(r.ok){s.user=d;try{localStorage.setItem(LS_SESSAO,JSON.stringify(s));}catch(e){}}\n' +
    '    });}).catch(function(){});\n' +
    '}\n' +
    'function renderLista(){\n' +
    '  var certs=carregarCertsVisiveis();\n' +
    '  var agora=new Date().setUTCHours(12,0,0,0);\n' +
    '  var lista=document.getElementById("certLista");\n' +
    '  var vazio=document.getElementById("certVazio");\n' +
    '  if(!lista)return;\n' +
    '  // Manter o vazio no DOM mas escondê-lo\n' +
    '  if(vazio)vazio.style.display=certs.length===0?"":"none";\n' +
    '  // Remover cards antigos (manter vazio)\n' +
    '  var filhos=Array.from(lista.children);\n' +
    '  filhos.forEach(function(f){if(!f.id||f.id!=="certVazio")f.remove();});\n' +
    '  if(certs.length===0)return;\n' +
    '  var escCalc=carregarEscalaCalc();\n' +
    '  // Ordenar por vencimento (mais próximo primeiro, sem data no final)\n' +
    '  certs.sort(function(a,b){\n' +
    '    var av=a.validade?new Date(a.validade).getTime():Infinity;\n' +
    '    var bv=b.validade?new Date(b.validade).getTime():Infinity;\n' +
    '    return av-bv;\n' +
    '  });\n' +
    '  var alertas=[];\n' +
    '  certs.forEach(function(c){\n' +
    '    var st=statusCert(c,agora);\n' +
    '    var ins=insightEscala(c,escCalc);\n' +
    '    var dias="";\n' +
    '    if(c.validade){\n' +
    '      var v=new Date(c.validade).setUTCHours(12,0,0,0);\n' +
    '      var d=diasEntre(agora,v);\n' +
    '      if(d>=0)dias=" · "+d+" dias";\n' +
    '      if((st.cls==="atencao"||st.cls==="vencido")&&d>=-30)alertas.push({nome:c.nome,d:d,data:c.validade});\n' +
    '    }\n' +
    '    var card=document.createElement("div");\n' +
    '    card.className="cert-card";\n' +
    '    card.dataset.id=c.id;\n' +
    '    card.innerHTML=\n' +
    '      "<div class=\\"cert-card-head\\">" +\n' +
    '      "<span class=\\"cert-card-nome\\">"+escHtml(c.nome)+"</span>" +\n' +
    '      "<span class=\\"cert-badge "+st.cls+"\\">"+st.txt+"</span>" +\n' +
    '      "</div>" +\n' +
    '      (c.validade?"<div class=\\"cert-card-validade\\">Válido até "+fmtDataCurta(c.validade)+dias+"</div>":"") +\n' +
    '      (ins?"<div class=\\"cert-card-insight\\">"+escHtml(ins)+"</div>":"") +\n' +
    '      (st.critico?"<button type=\\"button\\" class=\\"cert-card-acao\\" data-id=\\""+c.id+"\\">Atualizar certificado &#8594;</button>":"") +\n' +
    '      "<div class=\\"cert-card-detalhe\\" id=\\"det_"+c.id+"\\">" +\n' +
    '      (c.emissao?"<div class=\\"cert-detalhe-campo\\"><strong>Emissão:</strong> "+fmtDataCurta(c.emissao)+"</div>":"") +\n' +
    '      (c.instituicao?"<div class=\\"cert-detalhe-campo\\"><strong>Instituição:</strong> "+escHtml(c.instituicao)+"</div>":"") +\n' +
    '      (c.obs?"<div class=\\"cert-detalhe-campo\\"><strong>Obs:</strong> "+escHtml(c.obs)+"</div>":"") +\n' +
    '      "<div class=\\"cert-acoes\\">" +\n' +
    '      "<button type=\\"button\\" class=\\"cert-btn-editar\\" data-id=\\""+c.id+"\\">Editar</button>" +\n' +
    '      "<button type=\\"button\\" class=\\"cert-btn-excluir\\" data-id=\\""+c.id+"\\">Excluir</button>" +\n' +
    '      "</div></div>";\n' +
    '    lista.appendChild(card);\n' +
    '  });\n' +
    '  // Alerta faixa\n' +
    '  var faixa=document.getElementById("certAlertaFaixa");\n' +
    '  var alertaTxt=document.getElementById("certAlertaTexto");\n' +
    '  if(faixa&&alertaTxt&&alertas.length>0){\n' +
    '    var primeiro=alertas[0];\n' +
    '    var msg=primeiro.nome+(primeiro.d<0?" está vencido.":" vence em "+primeiro.d+" dias.");\n' +
    '    if(escCalc&&primeiro.d>=0){\n' +
    '      var v2=new Date(primeiro.data).setUTCHours(12,0,0,0);\n' +
    '      var fase2=(Math.round((v2-escCalc.anchor)/86400000)%escCalc.ciclo+escCalc.ciclo)%escCalc.ciclo;\n' +
    '      msg+=fase2>=escCalc.dEm?" Vence durante sua folga.":" Vence enquanto você está embarcado.";\n' +
    '    }\n' +
    '    alertaTxt.textContent=msg;\n' +
    '    faixa.hidden=false;\n' +
    '    if(window.ownewsEvento)window.ownewsEvento("certificado_alert_view");\n' +
    '  }\n' +
    '  // Login pill\n' +
    '  var s=getSessao();\n' +
    '  if(!s){var pill=document.getElementById("certLoginAviso");if(pill)pill.hidden=false;}\n' +
    '}\n' +
    'function escHtml(s){if(!s)return"";return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}\n' +
    'function abrirForm(cert){\n' +
    '  var wrap=document.getElementById("certFormWrap");\n' +
    '  var titulo=document.getElementById("certFormTitulo");\n' +
    '  var fid=document.getElementById("certFormId");\n' +
    '  var sel=document.getElementById("certFormNome");\n' +
    '  var outro=document.getElementById("certFormNomeOutro");\n' +
    '  var outroWrap=document.getElementById("certFormOutroWrap");\n' +
    '  var val=document.getElementById("certFormValidade");\n' +
    '  var em=document.getElementById("certFormEmissao");\n' +
    '  var inst=document.getElementById("certFormInstituicao");\n' +
    '  var obs=document.getElementById("certFormObs");\n' +
    '  if(!wrap)return;\n' +
    '  if(cert){\n' +
    '    editandoId=cert.id;\n' +
    '    if(titulo)titulo.textContent="Editar certificado";\n' +
    '    if(fid)fid.value=cert.id;\n' +
    '    // Preencher campos\n' +
    '    var predefs=["CBSP","HUET","T-HUET","CIR","ASO","NR-10","NR-33","NR-35","NR-37","STCW-Basic","Passaporte","Outro"];\n' +
    '    if(sel){sel.value=predefs.indexOf(cert.nome)>=0?cert.nome:"Outro";}\n' +
    '    if(outro)outro.value=predefs.indexOf(cert.nome)<0?cert.nome:"";\n' +
    '    if(outroWrap)outroWrap.hidden=predefs.indexOf(cert.nome)>=0;\n' +
    '    if(val)val.value=cert.validade||"";\n' +
    '    if(em)em.value=cert.emissao||"";\n' +
    '    if(inst)inst.value=cert.instituicao||"";\n' +
    '    if(obs)obs.value=cert.obs||"";\n' +
    '  } else {\n' +
    '    editandoId=null;\n' +
    '    if(titulo)titulo.textContent="Novo certificado";\n' +
    '    if(fid)fid.value="";\n' +
    '    if(sel)sel.value="CBSP";\n' +
    '    if(outro)outro.value="";\n' +
    '    if(outroWrap)outroWrap.hidden=true;\n' +
    '    if(val)val.value="";\n' +
    '    if(em)em.value="";\n' +
    '    if(inst)inst.value="";\n' +
    '    if(obs)obs.value="";\n' +
    '  }\n' +
    '  wrap.classList.add("aberto");\n' +
    '  wrap.scrollIntoView({behavior:"smooth",block:"nearest"});\n' +
    '  if(!cert&&window.ownewsEvento)window.ownewsEvento("certificado_add_start");\n' +
    '  if(cert&&window.ownewsEvento)window.ownewsEvento("certificado_edit");\n' +
    '}\n' +
    'function fecharForm(){\n' +
    '  var wrap=document.getElementById("certFormWrap");\n' +
    '  if(wrap)wrap.classList.remove("aberto");\n' +
    '  editandoId=null;\n' +
    '}\n' +
    '// Toggle detalhe ao clicar no card\n' +
    'document.addEventListener("click",function(e){\n' +
    '  var btnAcao=e.target.closest(".cert-card-acao");\n' +
    '  if(btnAcao){e.stopPropagation();var certs0=carregarCertsVisiveis();var c0=certs0.find(function(x){return x.id===btnAcao.dataset.id;});if(c0)abrirForm(c0);return;}\n' +
    '  var btn=e.target.closest(".cert-btn-editar");\n' +
    '  if(btn){e.stopPropagation();var certs=carregarCertsVisiveis();var c=certs.find(function(x){return x.id===btn.dataset.id;});if(c)abrirForm(c);return;}\n' +
    '  var btnEx=e.target.closest(".cert-btn-excluir");\n' +
    '  if(btnEx){e.stopPropagation();excluirCert(btnEx.dataset.id);return;}\n' +
    '  var card=e.target.closest(".cert-card");\n' +
    '  if(card){\n' +
    '    var det=document.getElementById("det_"+card.dataset.id);\n' +
    '    if(det)det.classList.toggle("aberto");\n' +
    '  }\n' +
    '});\n' +
    'function excluirCert(id){\n' +
    '  if(!confirm("Excluir este certificado?"))return;\n' +
    '  var certs=carregarCertsLocal();\n' +
    '  var s=getSessao();\n' +
    '  var nuvem=s&&s.user&&s.user.user_metadata&&Array.isArray(s.user.user_metadata.certificados)?s.user.user_metadata.certificados:[];\n' +
    '  var merged=mergeCerts(certs,nuvem);\n' +
    '  var now=new Date().toISOString();\n' +
    '  var idx=merged.findIndex(function(c){return c.id===id;});\n' +
    '  if(idx>=0){merged[idx]._deleted=true;merged[idx].updated_at=now;}\n' +
    '  salvarCertsLocal(merged);\n' +
    '  sinc(merged);\n' +
    '  renderLista();\n' +
    '  if(window.ownewsEvento)window.ownewsEvento("certificado_delete");\n' +
    '}\n' +
    'var btnAdd=document.getElementById("certBtnAdicionar");\n' +
    'if(btnAdd)btnAdd.addEventListener("click",function(){abrirForm(null);});\n' +
    'var btnCanc=document.getElementById("certFormCancelar");\n' +
    'if(btnCanc)btnCanc.addEventListener("click",fecharForm);\n' +
    'var sel2=document.getElementById("certFormNome");\n' +
    'if(sel2)sel2.addEventListener("change",function(){\n' +
    '  var ow=document.getElementById("certFormOutroWrap");\n' +
    '  if(ow)ow.hidden=this.value!=="Outro";\n' +
    '});\n' +
    'var form=document.getElementById("certForm");\n' +
    'if(form)form.addEventListener("submit",function(e){\n' +
    '  e.preventDefault();\n' +
    '  var sel3=document.getElementById("certFormNome");\n' +
    '  var outro2=document.getElementById("certFormNomeOutro");\n' +
    '  var nome=sel3?sel3.value:"";\n' +
    '  if(nome==="Outro"){nome=outro2?outro2.value.trim():"";}\n' +
    '  if(!nome){var st2=document.getElementById("certFormStatus");if(st2){st2.textContent="Informe o nome do certificado.";st2.className="pesquisa-status pesquisa-status-erro";}return;}\n' +
    '  var valEl=document.getElementById("certFormValidade");\n' +
    '  var emEl=document.getElementById("certFormEmissao");\n' +
    '  var instEl=document.getElementById("certFormInstituicao");\n' +
    '  var obsEl=document.getElementById("certFormObs");\n' +
    '  var now=new Date().toISOString();\n' +
    '  var fidEl=document.getElementById("certFormId");\n' +
    '  var isEdicao=!!(fidEl&&fidEl.value);\n' +
    '  var cert={\n' +
    '    id:isEdicao?fidEl.value:uid(),\n' +
    '    nome:nome,\n' +
    '    validade:valEl&&valEl.value?valEl.value:null,\n' +
    '    emissao:emEl&&emEl.value?emEl.value:null,\n' +
    '    instituicao:instEl&&instEl.value?instEl.value.trim():null,\n' +
    '    obs:obsEl&&obsEl.value?obsEl.value.trim():null,\n' +
    '    updated_at:now\n' +
    '  };\n' +
    '  var certs2=carregarCertsLocal();\n' +
    '  var s2=getSessao();\n' +
    '  var nuvem2=s2&&s2.user&&s2.user.user_metadata&&Array.isArray(s2.user.user_metadata.certificados)?s2.user.user_metadata.certificados:[];\n' +
    '  var merged2=mergeCerts(certs2,nuvem2);\n' +
    '  var idxE=merged2.findIndex(function(c){return c.id===cert.id;});\n' +
    '  if(idxE>=0)merged2[idxE]=cert;\n' +
    '  else merged2.push(cert);\n' +
    '  salvarCertsLocal(merged2);\n' +
    '  sinc(merged2);\n' +
    '  fecharForm();\n' +
    '  renderLista();\n' +
    '  if(window.ownewsEvento)window.ownewsEvento(isEdicao?"certificado_edit":"certificado_add");\n' +
    '});\n' +
    'var salvarContaBtn=document.getElementById("certSalvarContaBtn");\n' +
    'if(salvarContaBtn)salvarContaBtn.addEventListener("click",function(){\n' +
    '  if(window.ownewsEvento)window.ownewsEvento("certificado_account_save_click");\n' +
    '});\n' +
    'renderLista();\n' +
    'try{\n' +
    '  var _editParam=new URLSearchParams(location.search).get("edit");\n' +
    '  if(_editParam){\n' +
    '    var _cAll=carregarCertsVisiveis();\n' +
    '    var _cEdit=_cAll.find(function(x){return x.id===_editParam;});\n' +
    '    if(_cEdit)setTimeout(function(){abrirForm(_cEdit);},120);\n' +
    '  }\n' +
    '}catch(e){}\n' +
    'if(window.ownewsEvento){\n' +
    '  window.ownewsEvento("certificados_view");\n' +
    '}\n' +
    '})();</script>';

  return paginaChrome(
    "Meus Certificados Offshore",
    "Acompanhe validades de CBSP, HUET, ASO, NR-37 e outros certificados offshore. Alertas de vencimento cruzados com sua escala.",
    conteudo,
    "/meus-certificados"
  );
}

/* ============================================================
   renderChecklistEmbarque — /checklist-embarque
   Checklist de mala persistido em localStorage, ciclo automático
   vinculado à escala configurada.
   ============================================================ */
function renderChecklistEmbarque() {
  const conteudo =
    breadcrumb([{ nome: "Home", href: "/" }, { nome: "Central do Trabalhador", href: "/central-do-trabalhador" }, { nome: "Checklist de Embarque" }]) +
    '<div class="hub-hero">' +
    '<span class="eyebrow">OWNews · Central do Trabalhador</span>' +
    '<h1>Checklist de Embarque</h1>' +
    '<p class="hub-lead">Sua mala completa, toda vez. Marque, adicione e ajuste itens — o progresso fica salvo e o ciclo reseta automático no próximo embarque.</p>' +
    '</div>' +
    '<div class="ck-embarque-info" id="ckEmbarqueInfo"></div>' +
    '<div class="ck-progresso-txt" id="ckProgressoTxt">Carregando...</div>' +
    '<div class="ck-progresso-bar"><div class="ck-progresso-bar-fill" id="ckProgressoBar" style="width:0%"></div></div>' +
    '<div id="ckLista"></div>' +
    '<button type="button" class="ck-btn-add" id="ckBtnAdd">+ Adicionar item</button>' +
    '<div class="ck-add-form" id="ckAddForm">' +
    '<form id="ckAddFormEl">' +
    '<div class="ck-add-row">' +
    '<input class="ck-add-input" id="ckAddInput" type="text" placeholder="Nome do item" maxlength="60" autocomplete="off">' +
    '<select id="ckAddCat" style="background:var(--navy-950);border:1px solid var(--line-soft);border-radius:6px;padding:9px 10px;color:var(--white);font-family:var(--ui);font-size:13px;flex-shrink:0">' +
    '<option value="E">Essencial</option>' +
    '<option value="P">Pessoal</option>' +
    '</select>' +
    '<button type="submit" class="ck-add-submit">Adicionar</button>' +
    '</div>' +
    '</form>' +
    '</div>' +
    '<button type="button" class="ck-reset-btn" id="ckBtnReset">Resetar ciclo</button>' +
    '<section class="cert-onb" aria-labelledby="ckComoTitulo"><h2 id="ckComoTitulo">Como funciona</h2><div class="cert-onb-grid">' +
    '<div class="cert-onb-card"><h3>Sua lista, do seu jeito</h3><p>A lista começa com itens comuns de mala e pode ser editada à vontade: adicione o que você sempre leva, separe entre essenciais e pessoais e remova o que não usa. Toque no item para marcá-lo como pronto.</p></div>' +
    '<div class="cert-onb-card"><h3>Itens fixos e de uma vez só</h3><p>O botão ↻ mantém o item para todos os próximos embarques; 1× deixa o item só neste embarque — útil para um remédio temporário ou uma encomenda.</p></div>' +
    '<div class="cert-onb-card"><h3>Integrado à Minha Escala</h3><p>Com a <a href="/minha-escala">Minha Escala</a> configurada neste aparelho, a página mostra quantos dias faltam para o próximo embarque e desmarca a lista sozinha quando começa um novo ciclo. Sem escala, use “Resetar ciclo”.</p></div>' +
    '<div class="cert-onb-card"><h3>Documentos e certificados à parte</h3><p>Esta lista é para a mala. Para documentos, veja o <a href="/guias/checklist-documentos">checklist de documentos</a>; para validades, use <a href="/meus-certificados">Meus Certificados</a>. Primeira vez? Leia <a href="/guias/o-que-levar">o que levar para o primeiro embarque</a>.</p></div>' +
    '</div><p class="cert-onb-ex">Os itens ficam salvos só neste navegador. Regras sobre o que pode ou não ser levado a bordo variam por empresa e unidade — siga sempre as orientações do seu empregador.</p></section>' +
    '<script>(function(){\n' +
    'var LS_KEY="ownews_checklist_mala";\n' +
    'var LS_ESCALA="ownews_minha_escala";\n' +
    'var LS_SESSAO="ownews_auth_sessao";\n' +
    'var MESES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];\n' +
    'var CK_PADRAO=[\n' +
    '  {id:"ck-desod",t:"Desodorante",cat:"E"},\n' +
    '  {id:"ck-escova",t:"Escova de dentes",cat:"E"},\n' +
    '  {id:"ck-pasta",t:"Pasta de dentes",cat:"E"},\n' +
    '  {id:"ck-med",t:"Medicamentos pessoais",cat:"E"},\n' +
    '  {id:"ck-carg",t:"Carregador",cat:"E"},\n' +
    '  {id:"ck-fone",t:"Fone de ouvido",cat:"E"},\n' +
    '  {id:"ck-chinelo",t:"Chinelo",cat:"E"},\n' +
    '  {id:"ck-acad",t:"Roupa de academia",cat:"P"},\n' +
    '  {id:"ck-choc",t:"Chocolate",cat:"P"},\n' +
    '  {id:"ck-cafe",t:"Caf\\u00e9 especial",cat:"P"}\n' +
    '];\n' +
    'function loadData(){try{var r=localStorage.getItem(LS_KEY);return r?JSON.parse(r):null;}catch(e){return null;}}\n' +
    'function saveData(d){try{localStorage.setItem(LS_KEY,JSON.stringify(d));}catch(e){}}\n' +
    'function initData(){\n' +
    '  var d=loadData();\n' +
    '  if(!d||!d.items||!d.items.length){d={items:CK_PADRAO.map(function(i){return{id:i.id,t:i.t,cat:i.cat,ok:false};}),ciclo:null};saveData(d);}\n' +
    '  return d;\n' +
    '}\n' +
    'function calcNextEmbarque(){\n' +
    '  try{\n' +
    '    var raw=localStorage.getItem(LS_ESCALA);\n' +
    '    var salvo=raw?JSON.parse(raw):null;\n' +
    '    if(!salvo||!salvo.data){var s=JSON.parse(localStorage.getItem(LS_SESSAO)||"null");if(s&&s.user&&s.user.user_metadata&&s.user.user_metadata.escala_config)salvo=s.user.user_metadata.escala_config;}\n' +
    '    if(!salvo||!salvo.data)return null;\n' +
    '    var d=salvo;\n' +
    '    var dEm=d.tipo==="14x14"||d.tipo==="14x21"||d.tipo==="14x28"?14:parseInt(d.diasEmbarcado,10);\n' +
    '    var dFo=d.tipo==="14x14"?14:d.tipo==="14x21"?21:d.tipo==="14x28"?28:parseInt(d.diasFolga,10);\n' +
    '    if(!dEm||!dFo||isNaN(dEm)||isNaN(dFo))return null;\n' +
    '    var refUTC=new Date(d.data).setUTCHours(12,0,0,0);\n' +
    '    if(isNaN(refUTC))return null;\n' +
    '    var anchor=d.tipoRef==="embarquei"?refUTC:refUTC-dEm*86400000;\n' +
    '    var ciclo=dEm+dFo;\n' +
    '    var agora=new Date().setUTCHours(12,0,0,0);\n' +
    '    var fase=(Math.round((agora-anchor)/86400000)%ciclo+ciclo)%ciclo;\n' +
    '    var embarcado=fase<dEm;\n' +
    '    var diasRest=embarcado?dEm-fase:ciclo-fase;\n' +
    '    var proxMs=agora+diasRest*86400000;\n' +
    '    var nextEmbarqueMs=embarcado?proxMs+dFo*86400000:proxMs;\n' +
    '    var nextEmbarqueDate=new Date(nextEmbarqueMs);\n' +
    '    return{embarcado:embarcado,diasRestantes:diasRest,dFo:dFo,nextEmbarqueISO:nextEmbarqueDate.toISOString().slice(0,10),nextEmbarqueDias:embarcado?diasRest+dFo:diasRest};\n' +
    '  }catch(e){return null;}\n' +
    '}\n' +
    'function renderPage(){\n' +
    '  var data=initData();\n' +
    '  var esc=calcNextEmbarque();\n' +
    '  if(esc&&esc.nextEmbarqueISO&&data.ciclo!==esc.nextEmbarqueISO){\n' +
    '    data.items=data.items\n' +
    '      .filter(function(i){return i.rec!==false;})\n' +
    '      .map(function(i){return{id:i.id,t:i.t,cat:i.cat,ok:false,rec:i.rec!==false};});\n' +
    '    data.ciclo=esc.nextEmbarqueISO;\n' +
    '    if(window.ownewsEvento)window.ownewsEvento("checklist_cycle_reset");\n' +
    '    saveData(data);\n' +
    '  }\n' +
    '  var infoEl=document.getElementById("ckEmbarqueInfo");\n' +
    '  if(infoEl){\n' +
    '    if(esc){var nd=esc.nextEmbarqueDias;infoEl.textContent=nd===0?"Embarque hoje":nd===1?"Embarque amanh\\u00e3":"Embarque em "+nd+" dias";}\n' +
    '    else{infoEl.textContent="Configure Minha Escala para lembrete autom\\u00e1tico";}\n' +
    '  }\n' +
    '  var total=data.items.length;\n' +
    '  var done=data.items.filter(function(i){return i.ok;}).length;\n' +
    '  var pctEl=document.getElementById("ckProgressoTxt");\n' +
    '  var barEl=document.getElementById("ckProgressoBar");\n' +
    '  if(pctEl)pctEl.textContent=done+" de "+total+" preparados";\n' +
    '  if(barEl)barEl.style.width=(total>0?Math.round(done/total*100):0)+"%";\n' +
    '  var listaEl=document.getElementById("ckLista");\n' +
    '  if(!listaEl)return;\n' +
    '  listaEl.innerHTML="";\n' +
    '  function renderSec(items,title){\n' +
    '    if(!items.length)return;\n' +
    '    var sec=document.createElement("div");\n' +
    '    var h=document.createElement("div");h.className="ck-section-title";h.textContent=title;sec.appendChild(h);\n' +
    '    items.forEach(function(item){\n' +
    '      var isRec=item.rec!==false;\n' +
    '      var div=document.createElement("div");div.className="ck-item"+(item.ok?" checked":"");div.dataset.id=item.id;\n' +
    '      var cb=document.createElement("div");cb.className="ck-checkbox";if(item.ok)cb.textContent="\\u2713";\n' +
    '      var txt=document.createElement("span");txt.className="ck-texto";txt.textContent=item.t;\n' +
    '      var recBtn=document.createElement("button");recBtn.className="ck-btn-rec";recBtn.type="button";\n' +
    '      recBtn.title=isRec?"Manter nos pr\\u00f3ximos embarques (clique para usar s\\u00f3 neste)":"Somente este embarque (clique para manter sempre)";\n' +
    '      recBtn.setAttribute("aria-label",recBtn.title);\n' +
    '      recBtn.textContent=isRec?"\\u21bb":"1\\u00d7";\n' +
    '      recBtn.dataset.id=item.id;recBtn.dataset.rec=isRec?"1":"0";\n' +
    '      if(!isRec)recBtn.style.opacity="0.45";\n' +
    '      var rm=document.createElement("button");rm.className="ck-btn-remover";rm.type="button";rm.title="Remover";rm.setAttribute("aria-label","Remover item");rm.textContent="\\u00d7";rm.dataset.id=item.id;\n' +
    '      div.appendChild(cb);div.appendChild(txt);div.appendChild(recBtn);div.appendChild(rm);sec.appendChild(div);\n' +
    '    });\n' +
    '    listaEl.appendChild(sec);\n' +
    '  }\n' +
    '  renderSec(data.items.filter(function(i){return i.cat==="E";}),\n' +
    '    "ESSENCIAIS");\n' +
    '  renderSec(data.items.filter(function(i){return i.cat==="P";}),\n' +
    '    "PESSOAIS");\n' +
    '  if(window.ownewsEvento)window.ownewsEvento("checklist_embarque_view");\n' +
    '}\n' +
    'document.addEventListener("click",function(e){\n' +
    '  var recBtn=e.target.closest(".ck-btn-rec");\n' +
    '  if(recBtn){e.stopPropagation();var d=loadData();if(!d)return;var ix=d.items.findIndex(function(i){return i.id===recBtn.dataset.id;});if(ix>=0){d.items[ix].rec=recBtn.dataset.rec!=="1";saveData(d);renderPage();}return;}\n' +
    '  var rm=e.target.closest(".ck-btn-remover");\n' +
    '  if(rm){e.stopPropagation();var d=loadData();if(!d)return;d.items=d.items.filter(function(i){return i.id!==rm.dataset.id;});saveData(d);if(window.ownewsEvento)window.ownewsEvento("checklist_item_removed");renderPage();return;}\n' +
    '  var item=e.target.closest(".ck-item");\n' +
    '  if(item&&!e.target.closest("button")){var id=item.dataset.id;var d=loadData();if(!d)return;var ix=d.items.findIndex(function(i){return i.id===id;});if(ix>=0){var novoOk=!d.items[ix].ok;d.items[ix].ok=novoOk;saveData(d);if(window.ownewsEvento&&novoOk)window.ownewsEvento("checklist_item_completed");renderPage();}return;}\n' +
    '  if(e.target.id==="ckBtnAdd"){document.getElementById("ckAddForm").classList.toggle("aberto");if(document.getElementById("ckAddForm").classList.contains("aberto")){var ai=document.getElementById("ckAddInput");if(ai)setTimeout(function(){ai.focus();},60);}return;}\n' +
    '  if(e.target.id==="ckBtnReset"){if(!confirm("Resetar todos os itens marcados?"))return;var d=loadData();if(d){d.items=d.items.filter(function(i){return i.rec!==false;}).map(function(i){return{id:i.id,t:i.t,cat:i.cat,ok:false,rec:i.rec!==false};});d.ciclo=null;saveData(d);renderPage();}return;}\n' +
    '});\n' +
    'var frm=document.getElementById("ckAddFormEl");\n' +
    'if(frm)frm.addEventListener("submit",function(e){e.preventDefault();var inp=document.getElementById("ckAddInput");var cat=document.getElementById("ckAddCat");if(!inp||!inp.value.trim())return;var d=loadData()||{items:[],ciclo:null};d.items.push({id:"ck-"+Date.now().toString(36),t:inp.value.trim(),cat:cat?cat.value:"P",ok:false,rec:true});saveData(d);inp.value="";document.getElementById("ckAddForm").classList.remove("aberto");if(window.ownewsEvento)window.ownewsEvento("checklist_item_added");renderPage();});\n' +
    'renderPage();\n' +
    '})();</script>';

  return paginaChrome(
    "Checklist de Embarque",
    "Prepare sua mala para o próximo embarque offshore — itens essenciais e pessoais, com progresso salvo automaticamente.",
    conteudo,
    "/checklist-embarque"
  );
}

function renderConversor() {
  const gruposHtml = CONVERSOR_GRUPOS.map((g) =>
    '<div class="conversor-grupo">' +
    '<h3>' + escaparHTML(g.titulo) + '</h3>' +
    g.pares.map((p) =>
      '<div class="conversor-linha">' +
      '<div class="campo-form"><label for="conv-' + p.idA + '">' + escaparHTML(p.labelA) + '</label><input type="number" step="any" inputmode="decimal" id="conv-' + p.idA + '" data-par-b="conv-' + p.idB + '"></div>' +
      '<span class="conversor-igual">=</span>' +
      '<div class="campo-form"><label for="conv-' + p.idB + '">' + escaparHTML(p.labelB) + '</label><input type="number" step="any" inputmode="decimal" id="conv-' + p.idB + '" data-par-a="conv-' + p.idA + '"></div>' +
      '</div>'
    ).join('') +
    '</div>'
  ).join('');

  const paresJs = CONVERSOR_GRUPOS.flatMap((g) => g.pares).map((p) =>
    'ligarPar("conv-' + p.idA + '","conv-' + p.idB + '",function(v){return ' + p.aParaB + ';},function(v){return ' + p.bParaA + ';});'
  ).join('');

  const conteudo =
    breadcrumb([{ nome: "Home", href: "/" }, { nome: "Conversor Offshore" }]) +
    '<style>' +
    '.conversor-grupo{margin-top:32px}' +
    '.conversor-grupo:first-child{margin-top:8px}' +
    '.conversor-grupo h3{font-family:var(--ui);font-size:15px;font-weight:800;color:var(--white);margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--line-soft)}' +
    '.conversor-linha{display:flex;align-items:center;gap:12px;margin-bottom:12px}' +
    '.conversor-linha .campo-form{flex:1;margin:0}' +
    '.conversor-igual{font-family:var(--ui);font-weight:800;color:var(--muted-dim);flex:none;margin-top:18px}' +
    '@media(max-width:479px){.conversor-linha{flex-wrap:wrap}.conversor-igual{display:none}}' +
    '</style>' +
    '<div class="hub-hero">' +
    '<span class="eyebrow">Ferramenta OWNews · client-side</span>' +
    '<h1>Conversor Offshore</h1>' +
    '<p class="hub-lead">Unidades comuns na rotina offshore — comprimento, velocidade, pressão, massa, temperatura e volume. Digite em qualquer campo do par.</p>' +
    '</div>' +
    gruposHtml +
    '<div class="hub-continue">' +
    '<span class="hub-continue-label">Continue no OWNews</span>' +
    '<a href="/glossario">Glossário Offshore →</a>' +
    '<a href="/funcoes">Funções a Bordo →</a>' +
    '<a href="/minha-escala">Minha Escala →</a>' +
    '</div>' +
    '<script>' +
    '(function(){' +
    'function ligarPar(idA,idB,aParaB,bParaA){' +
    'var elA=document.getElementById(idA),elB=document.getElementById(idB);if(!elA||!elB)return;' +
    'var travado=false;' +
    'function arred(v){return Math.round(v*100000)/100000;}' +
    'elA.addEventListener("input",function(){if(travado)return;travado=true;var v=parseFloat(elA.value);elB.value=isFinite(v)?arred(aParaB(v)):"";travado=false;});' +
    'elB.addEventListener("input",function(){if(travado)return;travado=true;var v=parseFloat(elB.value);elA.value=isFinite(v)?arred(bParaA(v)):"";travado=false;});' +
    '}' +
    paresJs +
    '})();' +
    '</script>';

  return paginaChrome(
    "Conversor Offshore",
    "Conversor de unidades usadas no dia a dia offshore: pés, metros, nós, psi, bar, libras, barris e mais — 100% no navegador, sem enviar dados a lugar nenhum.",
    conteudo,
    "/conversor"
  );
}

function renderCursosEscolas() {
  const cards = CURSOS_REFERENCIA.map((c) =>
    '<article class="curso-card">' +
    '<h3>' + escaparHTML(c.nome) + '</h3>' +
    '<p>' + escaparHTML(c.contexto) + '</p>' +
    '<p class="curso-aviso">Exigência, validade e escola variam por empresa e função — confirme sempre no processo seletivo.</p>' +
    '</article>'
  ).join('');

  const conteudo =
    breadcrumb([{ nome: "Home", href: "/" }, { nome: "Cursos e Escolas" }]) +
    '<div class="hub-hero">' +
    '<span class="eyebrow">Referência OWNews</span>' +
    '<h1>Cursos e Escolas</h1>' +
    '<p class="hub-lead">Treinamentos comumente associados ao trabalho offshore no Brasil. Não afirmamos obrigatoriedade fechada nem preço — cada empresa define seus próprios requisitos.</p>' +
    '</div>' +
    '<div class="cursos-grid">' + cards + '</div>' +
    '<div class="hub-continue">' +
    '<span class="hub-continue-label">Continue no OWNews</span>' +
    '<a href="/funcoes">Funções a Bordo →</a>' +
    '<a href="/comece-aqui">Comece Aqui →</a>' +
    '</div>';

  return paginaChrome(
    "Cursos para trabalhar offshore",
    "Treinamentos e certificações comumente associados ao trabalho offshore no Brasil — NR-33, NR-35, HUET/BOSIET.",
    conteudo,
    "/cursos"
  );
}

/* ---------- /cursos (Cursos e Escolas) ----------
   Só termos de treinamento amplamente conhecidos e citados no setor
   (NR-33, NR-35, HUET/BOSIET) — sem preço, sem lista de escola e sem
   afirmar obrigatoriedade fechada, já que isso varia por empresa/função e
   não temos fonte primária própria para cravar. */
const CURSOS_REFERENCIA = [
  { nome: "NR-33 — Segurança em Espaços Confinados", contexto: "Norma regulamentadora citada com frequência para funções que envolvem entrada em espaços confinados a bordo." },
  { nome: "NR-35 — Trabalho em Altura", contexto: "Norma regulamentadora citada com frequência para funções com atividades em altura (torre, deck, estruturas)." },
  { nome: "HUET / BOSIET — Treinamento de sobrevivência e escape subaquático", contexto: "Treinamento de segurança e sobrevivência normalmente associado ao transporte por helicóptero até unidades offshore." }
];

/* ---------- /conversor — Conversor Offshore (Fase 25, Missão Mestre Contínua,
   2026-09-18): client-side, zero custo, zero request externo. Fatores
   físicos padrão/oficiais (nunca aproximação inventada). */
const CONVERSOR_GRUPOS = [
  {
    titulo: "Comprimento e distância",
    pares: [
      { labelA: "Pés (ft)", idA: "ft", labelB: "Metros (m)", idB: "m", aParaB: "v*0.3048", bParaA: "v/0.3048" },
      { labelA: "Polegadas (in)", idA: "inmm", labelB: "Milímetros (mm)", idB: "mm", aParaB: "v*25.4", bParaA: "v/25.4" },
      { labelA: "Polegadas (in)", idA: "incm", labelB: "Centímetros (cm)", idB: "cm", aParaB: "v*2.54", bParaA: "v/2.54" },
      { labelA: "Milhas náuticas (nm)", idA: "nm", labelB: "Quilômetros (km)", idB: "km", aParaB: "v*1.852", bParaA: "v/1.852" }
    ]
  },
  {
    titulo: "Velocidade",
    pares: [
      { labelA: "Nós (knots)", idA: "kn", labelB: "km/h", idB: "kmh", aParaB: "v*1.852", bParaA: "v/1.852" }
    ]
  },
  {
    titulo: "Pressão",
    pares: [
      { labelA: "psi", idA: "psibar", labelB: "bar", idB: "bar", aParaB: "v*0.0689476", bParaA: "v/0.0689476" },
      { labelA: "psi", idA: "psikpa", labelB: "kPa", idB: "kpa", aParaB: "v*6.89476", bParaA: "v/6.89476" },
      { labelA: "bar", idA: "bar2", labelB: "kPa", idB: "kpa2", aParaB: "v*100", bParaA: "v/100" },
      { labelA: "MPa", idA: "mpa", labelB: "psi", idB: "psi2", aParaB: "v*145.038", bParaA: "v/145.038" }
    ]
  },
  {
    titulo: "Massa",
    pares: [
      { labelA: "Libras (lb)", idA: "lb", labelB: "Quilogramas (kg)", idB: "kg", aParaB: "v*0.453592", bParaA: "v/0.453592" },
      { labelA: "Toneladas (t)", idA: "ton", labelB: "Quilogramas (kg)", idB: "kg2", aParaB: "v*1000", bParaA: "v/1000" }
    ]
  },
  {
    titulo: "Temperatura",
    pares: [
      { labelA: "Fahrenheit (°F)", idA: "f", labelB: "Celsius (°C)", idB: "c", aParaB: "(v-32)*5/9", bParaA: "v*9/5+32" }
    ]
  },
  {
    titulo: "Volume",
    pares: [
      { labelA: "Barris (bbl)", idA: "bblL", labelB: "Litros (L)", idB: "l", aParaB: "v*158.987", bParaA: "v/158.987" },
      { labelA: "Barris (bbl)", idA: "bblM3", labelB: "Metros cúbicos (m³)", idB: "m3", aParaB: "v*0.158987", bParaA: "v/0.158987" },
      { labelA: "Galões (gal US)", idA: "gal", labelB: "Litros (L)", idB: "l2", aParaB: "v*3.78541", bParaA: "v/3.78541" },
      { labelA: "Metros cúbicos (m³)", idA: "m3b", labelB: "Litros (L)", idB: "l3", aParaB: "v*1000", bParaA: "v/1000" }
    ]
  }
];

/* ---------- /glossario — Glossário Offshore (Fase 26, Missão Mestre
   Contínua, 2026-09-18). Siglas e termos padrão da indústria (definições
   consolidadas, não específicas de nenhuma empresa/contrato — nunca um
   valor/prática que varie e devemos apresentar como universal). */
// Expandido em 2026-09-19 (Missão Contínua — glossário massivo por
// categoria). Cada termo tem "categoria" pra filtro na UI. Definições
// escritas como padrão de indústria, sem particularidade de empresa/
// contrato — nunca copiadas de manual proprietário de nenhuma operadora.
const GLOSSARIO_CATEGORIAS = ["Perfuração", "Produção", "Subsea", "Marítimo", "Segurança", "Carreira"];

