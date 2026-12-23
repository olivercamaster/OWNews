/* Do Convés Community 1.0 — barra de interação + Conversa de Convés (22/12/2026).
 * Progressivo: sem JS o editorial segue intacto (as seções nascem com "hidden").
 * Sem bibliotecas. Todo texto vindo do servidor entra por textContent (nunca HTML cru) — sem XSS.
 * Sem números inventados: contador só aparece quando o servidor devolve um valor real > 0. */
(function () {
  'use strict';
  var bar = document.getElementById('dcInteracao');
  var conv = document.getElementById('conversa');
  if (!bar || !window.fetch) return;
  var EP = bar.getAttribute('data-ep');
  var URL_C = bar.getAttribute('data-url');
  var TITULO = bar.getAttribute('data-titulo');
  var LS_SESSAO = 'ownews_auth_sessao';
  var SUPA = 'https://awyowuhwkqfyhwgdpepp.supabase.co';
  var SUPA_KEY = 'sb_publishable_9cRatirjls8SQIoHdTUkLQ_8jt6psGt';
  var AVISO = 'Seu comentário foi enviado e está aguardando moderação.';
  var estado = { curtiu: false, curtidas: 0, comentarios: 0, flags: {}, nome: null, conta: null };

  function ev(n) { if (window.ownewsEvento) window.ownewsEvento(n); }
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  // Mesmo id de sessão anônimo que o portal já usa nas métricas (aleatório; não é fingerprint).
  function sid() {
    try {
      var s = localStorage.getItem('ownews_sid');
      if (!s) { s = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem('ownews_sid', s); }
      return s;
    } catch (e) { return null; }
  }
  function sessao() { try { return JSON.parse(localStorage.getItem(LS_SESSAO) || 'null'); } catch (e) { return null; } }
  // Mesma sessão do Minha Escala; renova o token do mesmo jeito que o Minha Escala renova (e grava de volta).
  function token() {
    var s = sessao();
    if (!s || !s.access_token) return Promise.resolve(null);
    if (!s.expires_at || s.expires_at > Date.now() + 60000 || !s.refresh_token) return Promise.resolve(s.access_token);
    return fetch(SUPA + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPA_KEY }, body: JSON.stringify({ refresh_token: s.refresh_token }), signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(15000) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.ok && d.access_token) {
          try { localStorage.setItem(LS_SESSAO, JSON.stringify({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000, user: d.user })); } catch (e) {}
          return d.access_token;
        }
        // Só desconecta se o Supabase recusou o token; erro de rede/servidor não derruba a sessão.
        if (r.status === 400 || r.status === 401) { try { localStorage.removeItem(LS_SESSAO); } catch (e) {} }
        return null;
      }); }).catch(function () { return null; });
  }
  // Internet de bordo é lenta e cai: cada chamada tem prazo (nada fica "pendurado" nem trava o botão)
  // e não há nova tentativa automática — uma requisição por ação.
  function comPrazo(ms) {
    if (typeof AbortController === 'undefined') return {};
    var c = new AbortController(); setTimeout(function () { try { c.abort(); } catch (e) {} }, ms);
    return { signal: c.signal };
  }
  function api(caminho, corpo) {
    return token().then(function (t) {
      var h = { 'Content-Type': 'application/json' };
      if (t) h.Authorization = 'Bearer ' + t;
      var o = corpo ? { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ sid: sid() }, corpo)) } : { headers: h };
      return fetch('/api/dc/' + caminho, Object.assign(o, comPrazo(corpo ? 20000 : 15000)));
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._status = r.status; return d; }); });
  }
  function fmt(n) { return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',') + ' mil' : String(n); }

  /* ---------- curtir ---------- */
  var btCurtir = $('[data-acao="curtir"]', bar);
  function pintarCurtida() {
    btCurtir.setAttribute('aria-pressed', estado.curtiu ? 'true' : 'false');
    btCurtir.classList.toggle('ativo', estado.curtiu);
    // Sem curtidas, só o convite — nunca "0".
    $('[data-n="curtidas"]', btCurtir).textContent = estado.curtidas > 0 ? fmt(estado.curtidas) : 'Curtir';
    btCurtir.setAttribute('aria-label', estado.curtiu ? 'Remover curtida' + (estado.curtidas ? ' (' + estado.curtidas + ' curtidas)' : '') : 'Curtir este episódio' + (estado.curtidas ? ' (' + estado.curtidas + ' curtidas)' : ''));
  }
  var curtindo = false;
  btCurtir.addEventListener('click', function () {
    if (curtindo) return;
    curtindo = true;
    var antes = { c: estado.curtiu, n: estado.curtidas };
    estado.curtiu = !estado.curtiu;
    estado.curtidas = Math.max(0, estado.curtidas + (estado.curtiu ? 1 : -1));
    pintarCurtida();
    if (estado.curtiu) { btCurtir.classList.remove('pulso'); void btCurtir.offsetWidth; btCurtir.classList.add('pulso'); }
    api('curtir', { ep: EP, on: estado.curtiu }).then(function (d) {
      if (typeof d.curtidas === 'number') { estado.curtidas = d.curtidas; estado.curtiu = !!d.curtiu; ev(estado.curtiu ? 'dc_curtir' : 'dc_descurtir'); }
      else { estado.curtiu = antes.c; estado.curtidas = antes.n; if (d.erro === 'limite_rede') aviso(bar, 'Muita gente curtindo por esta mesma rede hoje. Entre na Conta OW para curtir.');
        else if (d._status === 429) aviso(bar, 'Muitas ações seguidas. Tente de novo mais tarde.'); }
      pintarCurtida();
    }).catch(function () { estado.curtiu = antes.c; estado.curtidas = antes.n; pintarCurtida(); aviso(bar, 'Sem conexão agora. Tente de novo.'); })
      .then(function () { curtindo = false; });
  });
  function aviso(raiz, txt) { var s = $('.dc-share-status', raiz) || $('.dc-share-status'); if (s) { s.textContent = txt; setTimeout(function () { s.textContent = ''; }, 3500); } }

  /* ---------- compartilhar a HISTÓRIA COMPLETA (URL canônica) ----------
   * Início e fim do capítulo, e o atalho dentro da galeria de Stories. No celular abre a folha nativa do
   * sistema com o link; sem ela (desktop), mostra os canais. Os trechos (artes) ficam só na galeria. */
  var texto = 'Do Convés — ' + TITULO + ' A história completa, no OWNews:';
  var LINKS = {
    whatsapp: 'https://wa.me/?text=' + encodeURIComponent(texto + ' ' + URL_C),
    telegram: 'https://t.me/share/url?url=' + encodeURIComponent(URL_C) + '&text=' + encodeURIComponent(texto),
    facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(URL_C),
    linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(URL_C)
  };
  // Os mesmos eventos do compartilhar global do portal (a barra genérica fica oculta nos capítulos).
  var GLOBAL = { whatsapp: 'compartilhado_whatsapp', telegram: 'compartilhado_telegram', facebook: 'compartilhado_facebook', copiar: 'compartilhado_copiar' };
  Array.prototype.forEach.call(document.querySelectorAll('.dc-share [data-canal]'), function (b) {
    var canal = b.getAttribute('data-canal'), painel = b.closest('.dc-share');
    if (LINKS[canal]) b.href = LINKS[canal];
    b.addEventListener('click', function (e) {
      // "intencao": o leitor abriu o canal. O navegador não confirma se a mensagem foi de fato enviada.
      ev('dc_share_intencao_' + canal);
      if (GLOBAL[canal]) ev(GLOBAL[canal]);
      if (canal === 'copiar') {
        e.preventDefault();
        copiar(URL_C).then(function (ok) { aviso(painel, ok ? 'Link da história completa copiado.' : 'Não foi possível copiar.'); if (ok) ev('dc_share_copiado'); });
      }
    });
  });
  function copiar(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return false; });
    try { var x = el('textarea'); x.value = t; x.style.position = 'fixed'; x.style.opacity = '0'; document.body.appendChild(x); x.select(); var ok = document.execCommand('copy'); x.remove(); return Promise.resolve(ok); } catch (e) { return Promise.resolve(false); }
  }
  // origem: 'fim' | 'topo' | 'stories'. canais: o painel a mostrar quando não há folha nativa.
  function historiaCompleta(origem, canais, bt) {
    ev(origem === 'fim' ? 'dc_share_abrir' : 'dc_share_abrir_' + origem);
    if (navigator.share) {
      ev('dc_share_intencao_nativo');
      // A promessa só indica que o leitor escolheu um destino — "nativo_concluido", sem afirmar que publicou.
      navigator.share({ title: TITULO, text: texto, url: URL_C }).then(function () { ev('dc_share_nativo_concluido'); }).catch(function () {});
      return;
    }
    if (canais.hidden) { canais.hidden = false; if (bt) bt.setAttribute('aria-expanded', 'true'); }
    else if (bt && bt.getAttribute('aria-expanded') === 'true' && canais.id !== 'dcShare') { canais.hidden = true; bt.setAttribute('aria-expanded', 'false'); return; }
    if (origem !== 'topo') canais.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var primeiro = canais.querySelector('[data-canal]');
    if (primeiro) setTimeout(function () { try { primeiro.focus({ preventScroll: true }); } catch (e) {} }, origem === 'topo' ? 0 : 400);
  }
  var painelFim = $('#dcShare'), topo = $('#dcShareTopo');
  $('[data-acao="compartilhar"]', bar).addEventListener('click', function () { historiaCompleta('fim', painelFim, null); });
  if (topo) {
    var btTopo = $('[data-acao="compartilhar-topo"]', topo);
    btTopo.addEventListener('click', function () { historiaCompleta('topo', $('#dcShareTopoCanais'), btTopo); });
  }
  // Atalho dentro da galeria de Stories ("Prefere enviar a história inteira?")
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('[data-dc-completo]');
    if (t) { e.preventDefault(); historiaCompleta('stories', painelFim, null); }
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-acao="stories"]'), function (a) {
    a.addEventListener('click', function (e) {
      var g = document.querySelector('.dc-story');
      ev('dc_stories_abrir');
      if (g && !g.hidden) { e.preventDefault(); g.scrollIntoView({ behavior: 'smooth', block: 'start' }); var b = g.querySelector('button'); if (b) setTimeout(function () { try { b.focus({ preventScroll: true }); } catch (x) {} }, 500); }
    });
  });
  bar.hidden = false;

  /* ---------- estado inicial ---------- */
  api('estado?ep=' + encodeURIComponent(EP) + '&s=' + encodeURIComponent(sid() || '')).then(function (d) {
    if (d._status !== 200) return;
    estado.flags = d.flags || {};
    estado.curtidas = d.curtidas || 0; estado.curtiu = !!d.curtiu; estado.comentarios = d.comentarios || 0;
    estado.nome = d.nome; estado.conta = d.conta; estado.bloqueado = d.bloqueado;
    if (estado.flags.curtidas) { btCurtir.hidden = false; pintarCurtida(); }
    if (d.pergunta && conv) $('[data-pergunta]', conv).textContent = d.pergunta;
    if (estado.flags.comentarios && conv) iniciarConversa();
  }).catch(function () {});

  /* ---------- Conversa de Convés ---------- */
  var pagina = 0, ordem = 'recentes', lista, btMais;
  function iniciarConversa() {
    conv.hidden = false;
    var irConv = $('[data-acao="conversa"]', bar);
    irConv.hidden = false;
    $('[data-n="comentarios"]', irConv).textContent = estado.comentarios > 0 ? fmt(estado.comentarios) : 'Comentar';
    irConv.setAttribute('aria-label', estado.comentarios > 0 ? estado.comentarios + ' comentários — ir para a Conversa de Convés' : 'Comentar na Conversa de Convés');
    lista = $('.dc-lista-com', conv); btMais = $('.dc-mais-com', conv);
    $('[data-ordem]', conv).addEventListener('change', function (e) { ordem = e.target.value; pagina = 0; carregar(true); });
    btMais.addEventListener('click', function () { pagina++; carregar(false); });
    montarForm();
    var sAtual = sessao();
    if (sAtual && sAtual.access_token) { // LGPD: apagar de uma vez tudo o que é seu na Conversa de Convés
      var apagar = el('button', 'dc-com-bt', 'Apagar todos os meus comentários, curtidas e nome de exibição'); apagar.type = 'button';
      apagar.addEventListener('click', function () {
        if (!confirm('Apagar todos os seus comentários, curtidas e o nome de exibição em todos os episódios? Não dá para desfazer.')) return;
        api('meus-dados', {}).then(function (d) { if (d.ok) { alert('Pronto: seus dados da Conversa de Convés foram apagados.'); location.reload(); } else alert('Não foi possível agora. Tente de novo.'); });
      });
      $('.dc-regras', conv).appendChild(apagar);
    }
    // Link direto para #conversa: a seção nasce oculta, então o navegador não rola até ela sozinho.
    if (location.hash === '#conversa' || /^#c\d+$/.test(location.hash)) setTimeout(function () { conv.scrollIntoView({ block: 'start' }); }, 50);
    // Carrega os comentários só quando a seção se aproxima da tela (não pesa no carregamento do texto).
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); carregar(true); } }, { rootMargin: '600px' });
      io.observe(conv);
    } else carregar(true);
  }
  function carregar(limpar) {
    api('comentarios?ep=' + encodeURIComponent(EP) + '&ordem=' + ordem + '&pagina=' + pagina + '&s=' + encodeURIComponent(sid() || '')).then(function (d) {
      if (limpar) lista.textContent = '';
      var itens = d.itens || [];
      $('.dc-conversa-total', conv).textContent = d.total > 0 ? (d.total === 1 ? '1 comentário' : fmt(d.total) + ' comentários') : '';
      if (!itens.length && limpar) { var v = el('li', 'dc-vazio', 'Seja o primeiro a compartilhar sua experiência.'); lista.appendChild(v); }
      itens.forEach(function (c) { lista.appendChild(itemComentario(c, false)); });
      btMais.hidden = !!d.fim;
    }).catch(function () {});
  }
  function quando(ts) {
    var d = new Date(ts), s = (Date.now() - ts) / 1000;
    if (s < 3600) return 'há ' + Math.max(1, Math.round(s / 60)) + ' min';
    if (s < 86400) return 'há ' + Math.round(s / 3600) + ' h';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function itemComentario(c, resposta) {
    var li = el('li', 'dc-com' + (resposta ? ' dc-resp' : '') + (c.oficial ? ' dc-oficial' : ''));
    li.id = 'c' + c.id;
    var cab = el('div', 'dc-com-cab');
    cab.appendChild(el('strong', 'dc-com-nome', c.nome));
    if (c.oficial) cab.appendChild(el('span', 'dc-selo', 'Autor do Convés'));
    var t = el('time', 'dc-com-data', quando(c.criado)); t.dateTime = new Date(c.criado).toISOString(); cab.appendChild(t);
    if (c.editado) cab.appendChild(el('span', 'dc-com-ed', 'editado'));
    if (c.status === 'pendente') cab.appendChild(el('span', 'dc-pend', 'Aguardando moderação — só você vê'));
    li.appendChild(cab);
    var corpo = el('p', 'dc-com-texto', c.texto); li.appendChild(corpo);
    var acoes = el('div', 'dc-com-acoes');
    if (c.status === 'aprovado') {
      var lk = el('button', 'dc-com-bt' + (c.curtiu ? ' ativo' : ''), c.curtidas > 0 ? '♥ ' + c.curtidas : '♥ Curtir');
      lk.type = 'button'; lk.setAttribute('aria-pressed', c.curtiu ? 'true' : 'false');
      lk.addEventListener('click', function () {
        api('curtir-comentario', { id: c.id, on: !c.curtiu }).then(function (d) {
          if (typeof d.curtidas !== 'number') return;
          c.curtiu = d.curtiu; c.curtidas = d.curtidas;
          lk.textContent = c.curtidas > 0 ? '♥ ' + c.curtidas : '♥ Curtir'; lk.classList.toggle('ativo', c.curtiu); lk.setAttribute('aria-pressed', c.curtiu ? 'true' : 'false');
        });
      });
      acoes.appendChild(lk);
      if (!resposta) { var rp = el('button', 'dc-com-bt', 'Responder'); rp.type = 'button'; rp.addEventListener('click', function () { abrirResposta(li, c); }); acoes.appendChild(rp); }
      if (!c.meu && !c.oficial) { var dn = el('button', 'dc-com-bt dc-com-den', 'Denunciar'); dn.type = 'button'; dn.addEventListener('click', function () { denunciar(li, c); }); acoes.appendChild(dn); }
    }
    if (c.meu) {
      var ed = el('button', 'dc-com-bt', 'Editar'); ed.type = 'button'; ed.addEventListener('click', function () { editar(li, c, corpo); }); acoes.appendChild(ed);
      var ex = el('button', 'dc-com-bt', 'Excluir'); ex.type = 'button';
      ex.addEventListener('click', function () {
        if (!confirm('Excluir este comentário? Essa ação não pode ser desfeita.')) return;
        api('excluir', { id: c.id }).then(function (d) { if (d.ok) { li.remove(); ev('dc_comentario_excluido'); } });
      });
      acoes.appendChild(ex);
    }
    li.appendChild(acoes);
    if (c.respostas && c.respostas.length) {
      var ol = el('ol', 'dc-respostas');
      c.respostas.forEach(function (r) { ol.appendChild(itemComentario(r, true)); });
      li.appendChild(ol);
    }
    return li;
  }
  var MOTIVOS = [['confidencial', 'Informação operacional confidencial'], ['seguranca', 'Compromete a segurança operacional'], ['exposicao', 'Expõe colegas'],
    ['dados_pessoais', 'Dados pessoais de terceiros'], ['ataque', 'Ataque pessoal ou discriminação'], ['assedio', 'Assédio'], ['spam', 'Spam ou publicidade'], ['outro', 'Outro motivo']];
  function denunciar(li, c) {
    if ($('.dc-den-form', li)) return;
    var f = el('form', 'dc-den-form'); var s = el('select'); s.setAttribute('aria-label', 'Motivo da denúncia');
    MOTIVOS.forEach(function (m) { var o = el('option', null, m[1]); o.value = m[0]; s.appendChild(o); });
    var b = el('button', 'dc-com-bt', 'Enviar denúncia'); b.type = 'submit';
    var x = el('button', 'dc-com-bt', 'Cancelar'); x.type = 'button'; x.onclick = function () { f.remove(); };
    f.appendChild(s); f.appendChild(b); f.appendChild(x);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      api('denunciar', { id: c.id, motivo: s.value }).then(function (d) { f.textContent = d.ok ? 'Obrigado. A moderação vai analisar.' : 'Não foi possível enviar agora.'; if (d.ok) ev('dc_comentario_denunciado'); });
    });
    li.insertBefore(f, $('.dc-respostas', li));
  }

  /* ---------- formulário (exige conta do Minha Escala) ---------- */
  function montarForm() {
    var area = $('.dc-form-area', conv);
    area.textContent = '';
    var s = sessao();
    if (!s || !s.access_token) {
      var box = el('div', 'dc-entrar');
      box.appendChild(el('p', null, 'Para comentar, entre com a sua conta OWNews — a mesma do Minha Escala. O cadastro é gratuito e ler, curtir e compartilhar continuam livres, sem conta.'));
      var a = el('a', 'dc-bt-primario', 'Entrar ou criar conta grátis'); a.href = '/minha-escala#escalaContaNaoLogado';
      a.addEventListener('click', function () { ev('dc_comentar_login'); try { sessionStorage.setItem('ownews_voltar', location.pathname + '#conversa'); } catch (e) {} });
      box.appendChild(a); area.appendChild(box); return;
    }
    if (estado.conta && !estado.conta.confirmada) { area.appendChild(el('p', 'dc-entrar', 'Confirme o seu e-mail (link enviado no cadastro) para poder comentar.')); return; }
    if (estado.bloqueado) { area.appendChild(el('p', 'dc-entrar', 'Sua participação na Conversa de Convés está suspensa.')); return; }
    if (estado.flags.novosComentarios === false) { area.appendChild(el('p', 'dc-entrar', 'Novos comentários estão pausados por alguns instantes. A conversa continua à vista.')); return; }
    if (!estado.nome) { area.appendChild(formNome(function () { montarForm(); })); return; }
    area.appendChild(formTexto(null, function () { pagina = 0; carregar(true); }));
  }
  function formNome(depois) {
    var f = el('form', 'dc-form');
    var l = el('label', null, 'Como você quer aparecer na conversa?');
    var i = el('input'); i.maxLength = 40; i.minLength = 2; i.required = true; i.autocomplete = 'nickname'; i.placeholder = 'Ex.: Marcos, ou Marcos — Sondador';
    l.appendChild(i); f.appendChild(l);
    f.appendChild(el('p', 'dc-dica', 'Pode ser um apelido. Não pedimos empresa, unidade nem função, e o seu e-mail nunca aparece.'));
    var b = el('button', 'dc-bt-primario', 'Salvar nome'); b.type = 'submit'; f.appendChild(b);
    var st = el('p', 'dc-form-status'); st.setAttribute('aria-live', 'polite'); f.appendChild(st);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      api('perfil', { nome: i.value }).then(function (d) {
        if (d.ok) { estado.nome = d.nome; depois(); }
        else st.textContent = d.erro === 'nome_reservado' ? 'Esse nome é reservado. Escolha outro.' : 'Use de 2 a 40 letras, números, espaços, ponto ou hífen.';
      });
    });
    return f;
  }
  function formTexto(pai, depois, inicial, idEdicao) {
    var f = el('form', 'dc-form');
    var ta = el('textarea'); ta.maxLength = 1500; ta.required = true; ta.rows = pai ? 3 : 4;
    ta.setAttribute('aria-label', pai ? 'Sua resposta' : 'Seu comentário');
    ta.placeholder = pai ? 'Escreva sua resposta…' : 'Conte sua experiência, com respeito e sem dados de terceiros.';
    if (inicial) ta.value = inicial;
    f.appendChild(ta);
    var rod = el('div', 'dc-form-rod');
    var cont = el('span', 'dc-cont', '0/1500'); rod.appendChild(cont);
    ta.addEventListener('input', function () { cont.textContent = ta.value.length + '/1500'; });
    if (!pai && !idEdicao) rod.appendChild(el('span', 'dc-dica', 'Comentando como ' + estado.nome));
    var b = el('button', 'dc-bt-primario', idEdicao ? 'Salvar edição' : pai ? 'Responder' : 'Enviar comentário'); b.type = 'submit'; rod.appendChild(b);
    f.appendChild(rod);
    var st = el('p', 'dc-form-status'); st.setAttribute('aria-live', 'polite'); f.appendChild(st);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      b.disabled = true;
      var req = idEdicao ? api('editar', { id: idEdicao, texto: ta.value }) : api('comentar', { ep: EP, texto: ta.value, parent: pai ? pai.id : null });
      req.then(function (d) {
        b.disabled = false;
        if (d.ok) {
          // Nunca exibido como publicado: só o aviso de moderação.
          st.textContent = AVISO; st.classList.add('ok');
          if (!idEdicao) ta.value = '';
          ev(idEdicao ? 'dc_comentario_editado' : pai ? 'dc_resposta_enviada' : 'dc_comentario_enviado');
          depois(d, ta.value);
          return;
        }
        var msg = { curto: 'Escreva um pouco mais.', longo: 'Máximo de 1500 caracteres.', links: 'Use no máximo 2 links.', limite: 'Você atingiu o limite de envios por agora. Tente mais tarde.',
          login: 'Sua sessão expirou. Entre de novo pelo Minha Escala.', email_nao_confirmado: 'Confirme seu e-mail para comentar.', bloqueado: 'Sua participação está suspensa.',
          sem_nome: 'Defina como quer aparecer.', desativado: 'A conversa está temporariamente fechada.' }[d.erro];
        st.textContent = msg || 'Não foi possível enviar agora.';
      }).catch(function () { b.disabled = false; st.textContent = 'Sem conexão. Tente de novo.'; });
    });
    return f;
  }
  function abrirResposta(li, c) {
    var s = sessao();
    if (!s || !estado.nome) { location.hash = 'conversa'; $('.dc-form-area', conv).scrollIntoView({ behavior: 'smooth' }); return; }
    if ($('.dc-form', li)) return;
    li.insertBefore(formTexto(c, function () { setTimeout(function () { pagina = 0; carregar(true); }, 1800); }), $('.dc-respostas', li));
  }
  function editar(li, c, corpo) {
    if ($('.dc-form', li)) return;
    var f = formTexto(null, function (d, t) {
      c.texto = t; corpo.textContent = t;
      if (!$('.dc-pend', li)) $('.dc-com-cab', li).appendChild(el('span', 'dc-pend', 'Aguardando moderação — só você vê'));
      setTimeout(function () { f.remove(); }, 2500);
    }, c.texto, c.id);
    li.insertBefore(f, corpo.nextSibling);
  }
})();
