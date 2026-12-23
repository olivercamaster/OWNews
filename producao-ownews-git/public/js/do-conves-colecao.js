/* Do Convés — coleção de capítulos (/do-conves). Uma única leitura dos contadores reais da comunidade
 * (/api/dc/resumo, os mesmos de cada episódio) e compartilhamento por card. Sem dado pessoal, sem cookie,
 * sem nova tentativa automática. Sem JS, a página continua completa (só sem os contadores). */
(function () {
  'use strict';
  var lista = document.querySelector('.dc-colecao');
  if (!lista) return;
  var status = document.querySelector('.dc-colecao-status');
  function ev(n) { if (window.ownewsEvento) window.ownewsEvento(n); }
  function fmt(n) { return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',') + ' mil' : String(n); }
  function aviso(t) { if (!status) return; status.textContent = t; setTimeout(function () { status.textContent = ''; }, 3500); }
  function chave(li) { var a = li.querySelector('h2 a'); return (a && a.getAttribute('data-dc') || 'cap').replace(/[^a-z0-9_]/g, '_'); }

  var opc = {};
  if (typeof AbortController !== 'undefined') { var c = new AbortController(); setTimeout(function () { try { c.abort(); } catch (e) {} }, 15000); opc.signal = c.signal; }
  fetch('/api/dc/resumo', opc).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d) return;
    var itens = lista.querySelectorAll('.dc-cap');
    for (var i = 0; i < itens.length; i++) {
      var ep = itens[i].getAttribute('data-ep');
      [['curtidas', ' curtidas', ' curtida'], ['comentarios', ' comentários', ' comentário']].forEach(function (k) {
        var n = d[k[0]] && d[k[0]][ep];
        if (!d.flags || !d.flags[k[0]] || !n) return; // desligado ou zero: não mostra nada
        var el = itens[i].querySelector('[data-cont="' + k[0] + '"]');
        el.querySelector('span').textContent = fmt(n);
        el.setAttribute('aria-label', n + (n === 1 ? k[2] : k[1]));
        el.hidden = false;
      });
    }
  }).catch(function () {});

  lista.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : null;
    if (!t) return;
    var li = t.closest('.dc-cap');
    if (!li) return;
    var a = t.closest('a');
    if (a && (a.classList.contains('dc-cap-ler') || a.parentNode.tagName === 'H2')) ev('dc_colecao_clique_' + chave(li));
    var b = t.closest('.dc-cap-share');
    if (!b) return;
    var url = b.getAttribute('data-url'), tit = b.getAttribute('data-titulo');
    ev('dc_colecao_share_' + chave(li));
    if (navigator.share) {
      navigator.share({ title: tit, text: tit + ' — Do Convés', url: url }).then(function () { ev('dc_share_nativo_concluido'); }).catch(function () {});
      return;
    }
    var feito = function () { aviso('Link do capítulo copiado.'); ev('dc_share_copiado'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(feito, function () { aviso(url); });
    else aviso(url);
  });
})();
