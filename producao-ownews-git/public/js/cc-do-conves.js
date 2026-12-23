/* Command Center — Do Convés: moderação da Conversa de Convés, inteligência editorial, perguntas e ativação.
 * Só funciona com a sessão do Command Center (as APIs /api/cc/dc/* recusam sem ela). Texto de usuário sempre via textContent. */
(function () {
  'use strict';
  var main = document.getElementById('ccDc');
  var EPS = JSON.parse(main.getAttribute('data-episodios') || '[]');
  var titulo = {}; EPS.forEach(function (e) { titulo[e.slug] = e.titulo; });
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function bt(txt, fn, cls) { var b = el('button', cls || '', txt); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function get(p) { return fetch('/api/cc/dc/' + p, { credentials: 'same-origin' }).then(function (r) { if (r.status === 401) location.href = '/command-center/login'; return r.json(); }); }
  function post(p, d) { return fetch('/api/cc/dc/' + p, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then(function (r) { return r.json(); }); }
  function data(ts) { return ts ? new Date(ts).toLocaleString('pt-BR') : ''; }
  function n(x) { return (x || 0).toLocaleString('pt-BR'); }

  var abas = document.querySelectorAll('[data-aba]');
  Array.prototype.forEach.call(abas, function (a) {
    a.addEventListener('click', function () {
      Array.prototype.forEach.call(abas, function (b) { b.setAttribute('aria-selected', b === a ? 'true' : 'false'); });
      ({ moderacao: moderacao, painel: painel, relatorio: relatorio, utm: utm, perguntas: perguntas, config: config })[a.getAttribute('data-aba')]();
    });
  });

  /* ---------- moderação ---------- */
  var filtro = 'pendente';
  var ROT = { pendente: 'Pendentes', aprovado: 'Aprovados', rejeitado: 'Rejeitados', denunciados: 'Denunciados', oculto: 'Ocultos', excluido: 'Excluídos pelo autor' };
  function moderacao() {
    main.textContent = 'Carregando…';
    get('lista?status=' + filtro).then(function (d) {
      main.textContent = '';
      if (!d.flags || !d.flags.comentarios) main.appendChild(el('p', 'nota', 'A Conversa de Convés está DESLIGADA para o público (aba "Ativação"). Comentários só entram com ela ligada.'));
      var f = el('div', 'filtros');
      Object.keys(ROT).forEach(function (k) { f.appendChild(bt(ROT[k] + ' (' + n((d.contagem || {})[k]) + ')', function () { filtro = k; moderacao(); }, k === filtro ? 'on' : '')); });
      main.appendChild(f);
      var itens = d.itens || [];
      var marcados = {};
      if (itens.length && (filtro === 'pendente' || filtro === 'denunciados')) {
        var lote = el('div', 'lote');
        lote.appendChild(bt('Marcar todos', function () { Array.prototype.forEach.call(main.querySelectorAll('input[data-id]'), function (c) { c.checked = true; marcados[c.getAttribute('data-id')] = true; }); }));
        lote.appendChild(bt('Aprovar marcados', function () { emLote('aprovar'); }));
        lote.appendChild(bt('Rejeitar marcados', function () { emLote('rejeitar'); }, 'perigo'));
        main.appendChild(lote);
      }
      function emLote(acao) {
        var ids = Object.keys(marcados).filter(function (k) { return marcados[k]; }).map(Number);
        if (!ids.length) return alert('Nenhum comentário marcado.');
        if (!confirm(acao + ' ' + ids.length + ' comentário(s)?')) return;
        post('acao', { ids: ids, acao: acao }).then(moderacao);
      }
      if (!itens.length) main.appendChild(el('p', 'nota', 'Nada aqui.'));
      itens.forEach(function (c) {
        var box = el('div', 'item');
        var meta = el('div', 'meta');
        var chk = el('input'); chk.type = 'checkbox'; chk.setAttribute('data-id', c.id); chk.setAttribute('aria-label', 'Marcar comentário ' + c.id);
        chk.addEventListener('change', function () { marcados[c.id] = chk.checked; });
        meta.appendChild(chk);
        meta.appendChild(el('b', null, c.nome + (c.oficial ? ' · AUTOR' : '')));
        meta.appendChild(el('span', null, titulo[c.ep] || c.ep));
        meta.appendChild(el('span', null, data(c.criado) + (c.editado ? ' · editado ' + data(c.editado) : '')));
        meta.appendChild(el('span', null, c.parent ? 'resposta ao #' + c.parent : 'comentário #' + c.id));
        meta.appendChild(el('span', null, 'conta ' + String(c.uid).slice(0, 8) + '…'));
        if (c.tem_link) meta.appendChild(el('span', 'den', 'contém link'));
        if (c.denuncias) meta.appendChild(el('span', 'den', c.denuncias + ' denúncia(s)' + (c.motivos ? ': ' + c.motivos : '')));
        box.appendChild(meta);
        box.appendChild(el('p', 'txt', c.texto || '(texto removido)'));
        var ac = el('div', 'acoes');
        function acao(a) { return function () { post('acao', { ids: [c.id], acao: a }).then(moderacao); }; }
        if (c.status !== 'aprovado' && c.status !== 'excluido') ac.appendChild(bt('Aprovar', acao('aprovar')));
        if (c.status === 'pendente') ac.appendChild(bt('Rejeitar', acao('rejeitar'), 'perigo'));
        if (c.status === 'aprovado') ac.appendChild(bt('Ocultar', acao('ocultar'), 'perigo'));
        if (c.denuncias) ac.appendChild(bt('Descartar denúncias', acao('descartar_denuncia')));
        if (!c.parent && c.status !== 'excluido' && c.status !== 'rejeitado') ac.appendChild(bt('Responder como autor', function () {
          var t = prompt('Resposta oficial (assinada como autor do Do Convés, publicada direto). Se o comentário estiver pendente, ele também é aprovado:');
          if (t && t.trim()) post('resposta', { parent: c.id, ep: c.ep, texto: t }).then(function (r) { if (!r.ok) alert('Não foi possível: ' + (r.erro || '')); moderacao(); });
        }));
        if (c.uid && c.uid !== 'autor' && c.uid !== 'removido') ac.appendChild(bt('Bloquear usuário', function () {
          var m = prompt('Motivo do bloqueio (fica no histórico). Os comentários pendentes e aprovados desta conta serão ocultados:');
          if (m !== null) post('bloquear', { uid: c.uid, motivo: m }).then(moderacao);
        }, 'perigo'));
        box.appendChild(ac);
        main.appendChild(box);
      });
    });
  }

  /* ---------- inteligência editorial (Intelligence 1.0) ---------- */
  var janela = '30d', dados = null;
  var JAN = [['24h', '24 horas'], ['7d', '7 dias'], ['30d', '30 dias'], ['90d', '90 dias'], ['tudo', 'Histórico disponível']];
  var AMOSTRA_MIN = 30;
  function carregar(cb) {
    main.textContent = 'Carregando…';
    get('painel?janela=' + janela).then(function (d) { dados = d; main.textContent = ''; cb(d); }).catch(function () { main.textContent = 'Falha ao carregar.'; });
  }
  function filtrosJanela(recarregar) {
    var f = el('div', 'filtros');
    JAN.forEach(function (j) { f.appendChild(bt(j[1], function () { janela = j[0]; recarregar(); }, j[0] === janela ? 'on' : '')); });
    var csv = el('a', null, 'Exportar histórico diário (CSV)'); csv.href = '/api/cc/dc/csv'; csv.style.cssText = 'margin-left:auto;align-self:center;color:#4aa3ff';
    f.appendChild(csv);
    main.appendChild(f);
  }
  function somaPref(m, pref) { var t = 0; Object.keys(m || {}).forEach(function (k) { if (k.indexOf(pref) === 0) t += m[k]; }); return t; }
  // Todas as métricas de um episódio a partir do bloco bruto (m) e da comunidade (cm).
  function ep(m, cm, slug) {
    m = m || {}; cm = cm || {};
    var o = { c: m.c || 0, vis: m.vis || 0, uv: m.uv || 0,
      eng: m['u:dc_leitura_engajada'] || 0, conc: m['u:dc_conclusao_estimada'] || 0,
      shareInt: somaPref(m, 'e:dc_share_intencao_') + somaPref(m, 'e:dc_compartilhar_'),
      shareNat: (m['e:dc_share_nativo_concluido'] || 0) + somaPref(m, 'e:do_conves_story_share_ok'),
      copiar: (m['e:dc_share_intencao_copiar'] || 0) + (m['e:dc_compartilhar_copiar'] || 0) + (m['e:do_conves_story_copy_link'] || 0),
      zip: m['e:do_conves_story_zip'] || 0, galeria: somaPref(m, 'e:do_conves_story_open_'),
      dl: somaPref(m, 'e:do_conves_story_download'), legado: m['e:do_conves_story_download'] || 0,
      cur: (cm.curtidas || {})[slug] || 0, curT: (cm.curtidasTotal || {})[slug] || 0, com: (cm.comentarios || {})[slug] || 0, resp: (cm.respostas || {})[slug] || 0,
      artes: [], rol: {}, ativo: {} };
    for (var a = 1; a <= 5; a++) o.artes.push({ n: a, dl: m['e:do_conves_story_download_a' + a] || 0, sh: m['e:do_conves_story_share_a' + a] || 0, ok: m['e:do_conves_story_share_ok_a' + a] || 0 });
    [25, 50, 75, 90, 100].forEach(function (p) { o.rol[p] = m['u:dc_leitura_' + p] || 0; });
    [15, 30, 60, 120, 300, 600].forEach(function (s) { o.ativo[s] = m['u:dc_ativo_' + s] || 0; });
    return o;
  }
  function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : '—'; }
  function delta(a, b) { if (b == null) return ''; if (!b) return a ? ' (novo)' : ''; var d = Math.round((a - b) / b * 100); return ' (' + (d > 0 ? '+' : '') + d + '% vs período anterior)'; }
  function linhasEp(d, bloco, com) {
    return EPS.map(function (e) { var o = ep(((bloco || {}).m || {})[e.slug], com, e.slug); o.slug = e.slug; o.titulo = e.titulo; o.tags = e.tags || []; return o; });
  }
  function tabela(cab, linhas) {
    var w = el('div', 'wrap'), t = el('table'), tr = el('tr');
    cab.forEach(function (h) { tr.appendChild(el('th', null, h)); }); t.appendChild(tr);
    linhas.forEach(function (l) { var r = el('tr'); l.forEach(function (v, i) { r.appendChild(el('td', null, typeof v === 'number' ? n(v) : v)); }); t.appendChild(r); });
    w.appendChild(t); main.appendChild(w);
  }
  function barrasH(titulo, pares) {
    main.appendChild(el('h3', null, titulo));
    var tot = pares.reduce(function (s, p) { return s + p[1]; }, 0);
    if (!tot) { main.appendChild(el('p', 'nota', 'Sem dados no período.')); return; }
    pares.sort(function (a, b) { return b[1] - a[1]; }).forEach(function (p) {
      var l = el('div'); l.style.cssText = 'display:flex;gap:8px;align-items:center;font-size:13px;margin:3px 0';
      var nome = el('span', null, p[0]); nome.style.cssText = 'flex:0 0 170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      var trilho = el('span'); trilho.style.cssText = 'flex:1;height:10px;background:#16263b;border-radius:5px;overflow:hidden';
      var barra = el('i'); barra.style.cssText = 'display:block;height:100%;background:#168bff;width:' + (p[1] / tot * 100) + '%'; trilho.appendChild(barra);
      l.appendChild(nome); l.appendChild(trilho); l.appendChild(el('span', null, n(p[1]) + ' · ' + pct(p[1], tot)));
      main.appendChild(l);
    });
  }
  function totais(linhas) { var t = ep({}, {}, ''); linhas.forEach(function (l) { Object.keys(l).forEach(function (k) { if (typeof l[k] === 'number' && typeof t[k] === 'number') t[k] += l[k]; }); [25, 50, 75, 90, 100].forEach(function (p) { t.rol[p] += l.rol[p]; }); [15, 30, 60, 120, 300, 600].forEach(function (s) { t.ativo[s] += l.ativo[s]; }); }); return t; }

  function painel() {
    carregar(function (d) {
      filtrosJanela(painel);
      var au = d.audiencia || {};
      if (!au.atual) { main.appendChild(el('p', 'nota', 'Métricas de audiência indisponíveis no momento.')); return; }
      var L = linhasEp(d, au.atual, d.comunidade), LA = au.anterior ? linhasEp(d, au.anterior, d.comunidadeAnterior) : null;
      var T = totais(L), TA = LA ? totais(LA) : null, tod = (au.atual.m || {})._todos || {}, todA = au.anterior ? ((au.anterior.m || {})._todos || {}) : null;
      if (au.inicioColeta) main.appendChild(el('p', 'nota', 'Coleta própria disponível desde ' + data(au.inicioColeta) + (au.primeiroDiaHistorico ? ' · histórico diário desde ' + au.primeiroDiaHistorico : '') + '. Períodos anteriores não têm dados (não são estimados).'));
      if (!au.atual.unicosCompletos) main.appendChild(el('p', 'nota', 'Visitantes únicos estimados cobrem só a partir de ' + data(au.atual.unicosDesde) + ' (retenção bruta de 65 dias). Não somamos únicos diários: isso contaria a mesma pessoa várias vezes.'));
      var kp = el('div', 'kpis');
      function kpi(rot, v, ant, dica) { var b = el('div', 'kpi'); b.title = dica || ''; b.appendChild(el('b', null, n(v))); b.appendChild(el('span', null, rot + delta(v, ant))); kp.appendChild(b); }
      kpi('Carregamentos de página', tod.c || 0, todA && todA.c, 'Cada vez que a página abriu num navegador real (sem robôs, sem tráfego interno).');
      kpi('Visualizações', T.vis, TA && TA.vis, 'Sessão distinta por episódio por dia: recarregar não soma.');
      kpi('Visitantes únicos estimados', tod.uv || 0, null, 'Navegadores distintos no período. Não identifica pessoas.');
      kpi('Visitantes recorrentes estimados', au.recorrentes || 0, null, 'Navegadores que voltaram ao Do Convés em 2+ dias do período.');
      kpi('Leram mais de um episódio', au.multiEpisodio || 0, null, '');
      kpi('Leituras engajadas', T.eng, TA && TA.eng, '≥ 30 s de tempo ativo e ≥ 50% do texto.');
      kpi('Conclusões estimadas', T.conc, TA && TA.conc, 'Fim do texto + tempo ativo compatível com a leitura (≥ 40% do tempo esperado).');
      kpi('Curtidas no período', T.cur, TA && TA.cur, 'Banco da Conversa de Convés.');
      kpi('Comentários aprovados', T.com, TA && TA.com, '');
      kpi('Respostas aprovadas', T.resp, TA && TA.resp, '');
      kpi('Intenções de compartilhar', T.shareInt, TA && TA.shareInt, 'Cliques nos botões de rede. O navegador não confirma o envio.');
      kpi('Downloads de artes', T.dl, TA && TA.dl, 'PNG individuais. Não prova publicação nas redes.');
      main.appendChild(kp);
      if (T.vis < AMOSTRA_MIN) main.appendChild(el('p', 'den', 'Amostra pequena (' + T.vis + ' visualizações no período): use os números como sinal, não como conclusão.'));
      // tráfego interno x externo
      main.appendChild(el('h3', null, 'Tráfego externo e interno'));
      main.appendChild(el('p', 'nota', 'Externo: ' + n(tod.c || 0) + ' carregamentos. Interno (Command Center aberto neste navegador ou navegador automatizado): ' + n((au.interno || {}).carregamentos || 0) + ' carregamentos de episódios em ' + n((au.interno || {}).sessoes || 0) + ' sessões, registrados à parte e fora de todas as outras métricas. (O interno só passa a ser registrado a partir desta versão.)'));
      // evolução
      main.appendChild(el('h3', null, janela === '24h' ? 'Carregamentos por hora (Brasília)' : 'Evolução diária (Brasília)'));
      serie(au.serie || []);
      // ranking
      main.appendChild(el('h3', null, 'Ranking de episódios'));
      var R = L.slice().sort(function (a, b) { return b.vis - a.vis || b.cur - a.cur; });
      tabela(['Episódio', 'Visualiz.', 'Visit. únicos est.', 'Engajadas', '% engaj.', 'Conclusões est.', '% concl.', 'Curtidas', 'Coment.', 'Resp.', 'Intenção compart.', 'Copiar link', 'Amostra'],
        R.map(function (l) { return [l.titulo, l.vis, l.uv, l.eng, pct(l.eng, l.vis), l.conc, pct(l.conc, l.vis), l.cur, l.com, l.resp, l.shareInt, l.copiar, l.vis < AMOSTRA_MIN ? 'pequena' : 'ok']; }));
      // funil
      main.appendChild(el('h3', null, 'Funil de leitura (todos os episódios)'));
      barrasFunil([['Carregamentos', tod.c || 0], ['Visualizações', T.vis], ['Rolou 25%', T.rol[25]], ['Rolou 50%', T.rol[50]], ['Rolou 75%', T.rol[75]], ['Rolou 90%', T.rol[90]], ['Rolou 100%', T.rol[100]], ['Leitura engajada', T.eng], ['Conclusão estimada', T.conc]]);
      main.appendChild(el('p', 'nota', 'Rolagem não é prova de leitura: mostra até onde a página desceu. "Engajada" e "conclusão" exigem tempo ativo (aba visível e leitor interagindo).'));
      main.appendChild(el('h3', null, 'Tempo ativo de leitura (sessões que atingiram cada marco)'));
      barrasFunil([['15 s', T.ativo[15]], ['30 s', T.ativo[30]], ['1 min', T.ativo[60]], ['2 min', T.ativo[120]], ['5 min', T.ativo[300]], ['10 min', T.ativo[600]]]);
      // origem e dispositivo
      var org = {}, dsp = {};
      Object.keys(au.atual.m || {}).forEach(function (s) { if (s === '_todos') return; var m = au.atual.m[s]; Object.keys(m).forEach(function (k) { if (k.indexOf('o:') === 0) org[k.slice(2)] = (org[k.slice(2)] || 0) + m[k]; if (k.indexOf('d:') === 0) dsp[k.slice(2)] = (dsp[k.slice(2)] || 0) + m[k]; }); });
      barrasH('Origem do tráfego (carregamentos)', Object.keys(org).map(function (k) { return [k, org[k]]; }));
      barrasH('Dispositivo (carregamentos)', Object.keys(dsp).map(function (k) { return [k, dsp[k]]; }));
      // artes
      main.appendChild(el('h3', null, 'Ranking das artes (Stories)'));
      var artes = [];
      L.forEach(function (l) { l.artes.forEach(function (a) { if (a.dl || a.sh) artes.push([l.titulo, 'Arte ' + a.n, a.dl, a.sh, a.ok]); }); });
      artes.sort(function (a, b) { return (b[2] + b[3]) - (a[2] + a[3]); });
      if (artes.length) tabela(['Episódio', 'Arte', 'Downloads PNG', 'Toques em compartilhar', 'Folha nativa concluída'], artes);
      else main.appendChild(el('p', 'nota', 'Nenhum uso de arte numerada no período (a numeração por arte começa nesta versão).'));
      tabela(['Episódio', 'Galeria aberta', 'Downloads (todas)', 'Downloads sem nº (antes desta versão)', 'ZIP', 'Copiar link'], L.map(function (l) { return [l.titulo, l.galeria, l.dl, l.legado, l.zip, l.copiar]; }));
      main.appendChild(el('p', 'nota', 'Download ou compartilhamento de arte não prova publicação nas redes. "Folha nativa concluída" = o leitor escolheu um destino no sistema, sem garantia de que publicou.'));
      // após publicação
      main.appendChild(el('h3', null, 'Desempenho nas primeiras 24 h, 72 h e 7 dias após a publicação'));
      var ap = au.aposPublicacao || {}, apc = (d.comunidade || {}).aposPublicacao || {};
      var linhas = [];
      EPS.forEach(function (e) { ['24h', '72h', '7d'].forEach(function (r) {
        var x = (ap[e.slug] || {})[r] || {}, c = (apc[e.slug] || {})[r] || {};
        if (x.status === 'indisponivel') { linhas.push([e.titulo, r, '—', '—', '—', '—', n(c.curtidas || 0), 'indisponível: ' + x.motivo]); return; }
        var m = x.m || {};
        linhas.push([e.titulo, r, m.vis || 0, m.uv || 0, m['u:dc_leitura_engajada'] || 0, m['u:dc_conclusao_estimada'] || 0, c.curtidas || 0, x.status === 'em_andamento' ? 'em andamento' : ((m.vis || 0) < AMOSTRA_MIN ? 'completo · amostra pequena' : 'completo')]);
      }); });
      tabela(['Episódio', 'Janela', 'Visualiz.', 'Visit. únicos est.', 'Engajadas', 'Conclusões est.', 'Curtidas', 'Situação'], linhas);
      main.appendChild(el('p', 'nota', 'Compara todos os episódios na mesma "idade", sem favorecer os mais antigos. Episódios publicados antes do início da coleta aparecem como indisponíveis.'));
    });
  }
  function barrasFunil(pares) {
    var max = Math.max.apply(null, pares.map(function (p) { return p[1]; })) || 1;
    pares.forEach(function (p) {
      var l = el('div'); l.style.cssText = 'display:flex;gap:8px;align-items:center;font-size:13px;margin:3px 0';
      var nome = el('span', null, p[0]); nome.style.cssText = 'flex:0 0 150px';
      var trilho = el('span'); trilho.style.cssText = 'flex:1;height:12px;background:#16263b;border-radius:6px;overflow:hidden';
      var b = el('i'); b.style.cssText = 'display:block;height:100%;background:#168bff;width:' + (p[1] / max * 100) + '%'; trilho.appendChild(b);
      l.appendChild(nome); l.appendChild(trilho); l.appendChild(el('span', null, n(p[1]) + ' · ' + pct(p[1], pares[0][1])));
      main.appendChild(l);
    });
  }
  function serie(s) {
    if (!s.length) { main.appendChild(el('p', 'nota', 'Sem dados no período.')); return; }
    var max = Math.max.apply(null, s.map(function (r) { return r.c || 0; })) || 1;
    var b = el('div', 'barras');
    s.forEach(function (r) {
      var i = el('i');
      if (r.semColeta) { i.style.cssText = 'height:100%;background:repeating-linear-gradient(45deg,#16263b 0 3px,transparent 3px 6px)'; i.title = r.d + ': sem coleta'; }
      else { i.style.height = ((r.c || 0) / max * 100) + '%'; i.title = r.d + ': ' + (r.c || 0) + ' carregamentos · ' + (r.uv || 0) + ' visitantes únicos est.' + (r.eng != null ? ' · ' + r.eng + ' leituras engajadas' : '') + (r.parcial ? ' (dia em andamento)' : ''); if (r.parcial) i.style.opacity = '.55'; }
      b.appendChild(i);
    });
    main.appendChild(b);
    var semColeta = s.filter(function (r) { return r.semColeta; }).length;
    main.appendChild(el('p', 'nota', s[0].d + ' → ' + s[s.length - 1].d + ' · máximo ' + n(max) + (semColeta ? ' · ' + semColeta + ' período(s) sem coleta (hachurado)' : '') + ' · barra clara = período em andamento'));
  }

  /* ---------- relatório editorial (regras fixas, sem IA) ---------- */
  function relatorio() {
    carregar(function (d) {
      filtrosJanela(relatorio);
      var au = d.audiencia || {};
      if (!au.atual) { main.appendChild(el('p', 'nota', 'Métricas indisponíveis.')); return; }
      var L = linhasEp(d, au.atual, d.comunidade), tod = (au.atual.m || {})._todos || {}, todA = au.anterior ? ((au.anterior.m || {})._todos || {}) : null;
      var txt = [], rotulo = (JAN.filter(function (j) { return j[0] === janela; })[0] || [])[1];
      txt.push('RELATÓRIO DO CONVÉS — ' + rotulo + ' (gerado em ' + new Date().toLocaleString('pt-BR') + ', regras fixas, sem IA)');
      var totalVis = L.reduce(function (s, l) { return s + l.vis; }, 0);
      if (totalVis < AMOSTRA_MIN) txt.push('ATENÇÃO: amostra pequena (' + totalVis + ' visualizações). Tendências abaixo são indícios, não conclusões.');
      var temas = {};
      L.forEach(function (l) { l.tags.forEach(function (t) { var x = temas[t] = temas[t] || { vis: 0, conc: 0, eps: 0 }; x.vis += l.vis; x.conc += l.conc; x.eps++; }); });
      var T = Object.keys(temas).map(function (k) { return [k, temas[k]]; }).sort(function (a, b) { return b[1].vis - a[1].vis; });
      txt.push('', '1. Temas que mais atraem (visualizações somadas dos episódios com o tema):');
      T.slice(0, 6).forEach(function (t) { txt.push('   - ' + t[0] + ': ' + t[1].vis + ' visualizações em ' + t[1].eps + ' episódio(s), conclusão estimada ' + pct(t[1].conc, t[1].vis)); });
      var ret = L.filter(function (l) { return l.vis >= 5; }).sort(function (a, b) { return b.conc / b.vis - a.conc / a.vis; });
      txt.push('', '2. Maior retenção (conclusão estimada ÷ visualizações; mínimo 5 visualizações):');
      if (!ret.length) txt.push('   - dados insuficientes');
      ret.slice(0, 3).forEach(function (l) { txt.push('   - ' + l.titulo + ': ' + pct(l.conc, l.vis) + ' (' + l.conc + '/' + l.vis + ')' + (l.vis < AMOSTRA_MIN ? ' · amostra pequena' : '')); });
      var sh = L.slice().sort(function (a, b) { return (b.shareInt + b.copiar) - (a.shareInt + a.copiar); }).filter(function (l) { return l.shareInt + l.copiar; });
      txt.push('', '3. Mais compartilhados (intenções: cliques em redes + copiar link; envio não verificável):');
      if (!sh.length) txt.push('   - nenhum registro no período');
      sh.slice(0, 3).forEach(function (l) { txt.push('   - ' + l.titulo + ': ' + l.shareInt + ' intenções, ' + l.copiar + ' cópias de link'); });
      var artes = [];
      L.forEach(function (l) { l.artes.forEach(function (a) { if (a.dl + a.sh) artes.push([l.titulo + ' · arte ' + a.n, a.dl + a.sh]); }); });
      artes.sort(function (a, b) { return b[1] - a[1]; });
      txt.push('', '4. Artes mais usadas (downloads + toques em compartilhar; não prova publicação):');
      if (!artes.length) txt.push('   - nenhum uso numerado no período');
      artes.slice(0, 5).forEach(function (a) { txt.push('   - ' + a[0] + ': ' + a[1]); });
      var org = {}, utm = {};
      Object.keys(au.atual.m || {}).forEach(function (s) { var m = au.atual.m[s]; Object.keys(m).forEach(function (k) { if (k.indexOf('o:') === 0) org[k.slice(2)] = (org[k.slice(2)] || 0) + m[k]; var u = /^e:dc_utm_(.+)_(arte[1-5]|link|outro)$/.exec(k); if (u) utm[u[1]] = (utm[u[1]] || 0) + m[k]; }); });
      txt.push('', '5. Canais que geram acessos (origem dos carregamentos):');
      Object.keys(org).sort(function (a, b) { return org[b] - org[a]; }).slice(0, 6).forEach(function (k) { txt.push('   - ' + k + ': ' + org[k]); });
      if (Object.keys(utm).length) { txt.push('   Campanhas UTM (acessos por canal):'); Object.keys(utm).sort(function (a, b) { return utm[b] - utm[a]; }).forEach(function (k) { txt.push('   - ' + k + ': ' + utm[k]); }); }
      txt.push('', '6. Audiência externa: ' + (tod.c || 0) + ' carregamentos' + (todA ? ' vs ' + (todA.c || 0) + ' no período anterior equivalente' + delta(tod.c || 0, todA.c || 0) : ' (sem período anterior comparável)') + '.');
      var vs = L.map(function (l) { return l.vis; }).sort(function (a, b) { return a - b; }), med = vs[Math.floor(vs.length / 2)] || 0;
      var rev = L.filter(function (l) { return l.vis >= 5 && l.vis <= med && l.conc / l.vis >= 0.25; }).sort(function (a, b) { return b.conc / b.vis - a.conc / a.vis; });
      txt.push('', '7. Merecem nova divulgação (bem lidos por quem chega, mas com pouca audiência: conclusão ≥ 25% e visualizações abaixo da mediana):');
      if (!rev.length) txt.push('   - nenhum com dados suficientes');
      rev.forEach(function (l) { txt.push('   - ' + l.titulo + ' (' + l.vis + ' visualizações, conclusão ' + pct(l.conc, l.vis) + ')'); });
      txt.push('', 'Critérios: visualização = sessão distinta por dia; conclusão estimada = fim do texto + tempo ativo compatível; visitantes são estimativas por navegador, não pessoas.');
      var pre = el('pre', null, txt.join('\n')); pre.style.cssText = 'white-space:pre-wrap;background:#0d1b2e;border:1px solid #22344c;border-radius:10px;padding:14px;font-size:13px';
      main.appendChild(bt('Copiar relatório', function () { navigator.clipboard.writeText(txt.join('\n')).then(function () { alert('Copiado.'); }); }));
      main.appendChild(pre);
    });
  }

  /* ---------- campanhas UTM ---------- */
  var CANAIS = [['instagram_offshoreworks', 'Instagram OffshoreWorks', 'social'], ['instagram_ownews', 'Instagram OWNews', 'social'], ['instagram_oliver', 'Instagram pessoal do Oliver', 'social'],
    ['whatsapp', 'WhatsApp', 'mensageiro'], ['telegram', 'Telegram', 'mensageiro'], ['facebook', 'Facebook', 'social'], ['linkedin', 'LinkedIn', 'social']];
  function utmUrl(e, canal, peca) {
    var num = String(EPS.slice().sort(function (a, b) { return Date.parse(a.publicadoEm) - Date.parse(b.publicadoEm); }).map(function (x) { return x.slug; }).indexOf(e.slug) + 1).padStart(2, '0');
    return e.url + '?utm_source=' + canal[0] + '&utm_medium=' + canal[2] + '&utm_campaign=do_conves_ep' + num + '&utm_content=' + peca;
  }
  function utm() {
    main.textContent = '';
    main.appendChild(el('p', 'nota', 'Links rastreáveis padronizados: utm_source = canal, utm_medium = social|mensageiro, utm_campaign = do_conves_epNN, utm_content = link ou arte_1…arte_5. A página registra a campanha e remove os parâmetros da barra; a URL canônica continua sem parâmetros. Um acesso pela campanha prova o clique no link, não quem publicou.'));
    var sel = el('select'); sel.setAttribute('aria-label', 'Episódio');
    EPS.forEach(function (e) { var o = el('option', null, e.titulo); o.value = e.slug; sel.appendChild(o); });
    main.appendChild(sel);
    var area = el('div'); main.appendChild(area);
    function montar() {
      area.textContent = '';
      var e = EPS.filter(function (x) { return x.slug === sel.value; })[0];
      CANAIS.forEach(function (c) {
        area.appendChild(el('h3', null, c[1]));
        ['link', 'arte_1', 'arte_2', 'arte_3', 'arte_4', 'arte_5'].forEach(function (p) {
          var u = utmUrl(e, c, p), l = el('div', 'item');
          l.style.cssText = 'display:flex;gap:8px;align-items:center;padding:6px 10px';
          var code = el('code', null, u); code.style.cssText = 'flex:1;overflow-wrap:anywhere;font-size:12px';
          l.appendChild(el('b', null, p === 'link' ? 'Link' : p.replace('arte_', 'Arte '))); l.appendChild(code);
          l.appendChild(bt('Copiar', function () { navigator.clipboard.writeText(u); }));
          area.appendChild(l);
        });
      });
    }
    sel.addEventListener('change', montar); montar();
    // desempenho das campanhas no período escolhido em "Inteligência"
    get('painel?janela=' + janela).then(function (d) {
      var m = ((d.audiencia || {}).atual || {}).m || {}, linhas = [];
      EPS.forEach(function (e) { var x = m[e.slug] || {}; Object.keys(x).forEach(function (k) { var u = /^e:dc_utm_(.+)_(arte[1-5]|link|outro)$/.exec(k); if (u) linhas.push([e.titulo, u[1], u[2].replace('arte', 'arte '), x[k], x['u:' + k.slice(2)] || 0]); }); });
      main.appendChild(el('h3', null, 'Acessos por campanha (' + janela + ')'));
      if (!linhas.length) main.appendChild(el('p', 'nota', 'Nenhum acesso por link rastreável no período.'));
      else tabela(['Episódio', 'Canal', 'Peça', 'Acessos', 'Sessões distintas'], linhas.sort(function (a, b) { return b[3] - a[3]; }));
    });
  }

  /* ---------- perguntas contextuais ---------- */
  function perguntas() {
    main.textContent = 'Carregando…';
    get('perguntas').then(function (d) {
      main.textContent = '';
      main.appendChild(el('p', 'nota', 'Pergunta que abre a Conversa de Convés de cada episódio. Em branco = usa a pergunta padrão mostrada.'));
      var atuais = {}; (d.itens || []).forEach(function (p) { atuais[p.ep] = p.texto; });
      EPS.forEach(function (e) {
        var box = el('div', 'item');
        box.appendChild(el('b', null, e.titulo));
        var ta = el('textarea'); ta.rows = 2; ta.maxLength = 220; ta.value = atuais[e.slug] || ''; ta.placeholder = e.pergunta; ta.setAttribute('aria-label', 'Pergunta de ' + e.titulo);
        box.appendChild(ta);
        var st = el('span', 'nota');
        box.appendChild(bt('Salvar', function () { post('pergunta', { ep: e.slug, texto: ta.value }).then(function (r) { st.textContent = r.ok ? ' Salvo.' : ' Erro.'; }); }));
        box.appendChild(st);
        main.appendChild(box);
      });
    });
  }

  /* ---------- ativação, bloqueios e histórico ---------- */
  function config() {
    main.textContent = 'Carregando…';
    Promise.all([get('lista?status=pendente'), get('log')]).then(function (r) {
      var d = r[0], log = r[1];
      main.textContent = '';
      main.appendChild(el('h3', null, 'Ativação gradual (efeito imediato, sem deploy)'));
      var F = [['curtidas', 'Curtidas nos episódios'], ['comentarios', 'Conversa de Convés (comentários) — ligar só depois do checklist de autenticação'],
        ['novosComentarios', 'Aceitar novos comentários (desmarque para pausar envios numa onda de spam; o que já foi aprovado continua à vista)'],
        ['autoAprovarConfiaveis', 'Aprovação automática para usuários confiáveis (ainda NÃO implementada — fica desligada)']];
      F.forEach(function (f) {
        var l = el('label', 'flag'), c = el('input'); c.type = 'checkbox'; c.checked = !!d.flags[f[0]];
        if (f[0] === 'autoAprovarConfiaveis') c.disabled = true;
        c.addEventListener('change', function () {
          var o = {}; o[f[0]] = c.checked;
          if (!confirm((c.checked ? 'LIGAR: ' : 'DESLIGAR: ') + f[1] + '?')) { c.checked = !c.checked; return; }
          post('flags', o).then(function (x) { if (!x.ok) { alert('Falhou'); c.checked = !c.checked; } });
        });
        l.appendChild(c); l.appendChild(document.createTextNode(f[1])); main.appendChild(l);
      });
      main.appendChild(el('h3', null, 'Contas bloqueadas'));
      if (!(d.bloqueados || []).length) main.appendChild(el('p', 'nota', 'Nenhuma.'));
      (d.bloqueados || []).forEach(function (b) {
        var box = el('div', 'item');
        box.appendChild(el('span', null, 'conta ' + b.uid.slice(0, 8) + '… · ' + data(b.ts) + ' · ' + (b.motivo || 'sem motivo')));
        box.appendChild(bt('Desbloquear', function () { post('bloquear', { uid: b.uid, desbloquear: true }).then(config); }));
        main.appendChild(box);
      });
      main.appendChild(el('h3', null, 'Histórico de moderação (últimas 200 ações)'));
      var w = el('div', 'wrap'), t = el('table');
      (log.itens || []).forEach(function (x) {
        var tr = el('tr');
        [data(x.ts), x.acao, x.cid ? '#' + x.cid : '', x.uid ? String(x.uid).slice(0, 8) + '…' : '', x.detalhe || ''].forEach(function (v) { tr.appendChild(el('td', null, v)); });
        t.appendChild(tr);
      });
      w.appendChild(t); main.appendChild(w);
    });
  }
  painel();
})();
