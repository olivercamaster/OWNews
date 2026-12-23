/* Do Convés Intelligence 1.0 — medição de leitura do editorial (22/12/2026).
 * Sem cookies novos e sem fingerprint: usa o mesmo id aleatório de sessão do portal (localStorage "ownews_sid")
 * e o mesmo canal de eventos (window.ownewsEvento → /api/evento). Critérios em docs/DO-CONVES-INTELLIGENCE-1.0.md.
 *
 * - Tempo ATIVO: só conta com a aba visível E alguma interação (rolar, tocar, teclar, mover) nos últimos 45 s.
 *   Aba em segundo plano ou leitor parado há mais de 45 s não somam tempo.
 * - Marcos de tempo ativo (1x por carregamento): dc_ativo_15, _30, _60, _120, _300, _600 (segundos).
 * - Leitura engajada (dc_leitura_engajada): ≥ 30 s ativos E ≥ 50% do texto rolado.
 * - Conclusão estimada (dc_conclusao_estimada): fim do texto alcançado E tempo ativo ≥ 40% do tempo de leitura
 *   esperado (palavras ÷ 230 por minuto), com mínimo de 45 s. É estimativa — rolagem sozinha nunca conta como leitura.
 * - Rolagem 25/50/75/90/100: já medida pelo script do artigo (não duplicada aqui).
 * - Campanhas: utm_source/utm_content padronizados viram dc_utm_<canal>_<peça>; depois os parâmetros saem da barra
 *   de endereço (a URL canônica continua sem parâmetros).
 * - Tráfego interno (Command Center aberto neste navegador ou navegador automatizado): não entra nas métricas;
 *   gera só um registro separado "dc_interno_view", para o painel mostrar interno e externo sem misturar. */
(function () {
  'use strict';
  var corpo = document.querySelector('.dc-corpo');
  if (!corpo) return;
  function ev(n) { if (window.ownewsEvento) window.ownewsEvento(n); }
  var interno = false;
  try { interno = navigator.webdriver === true || localStorage.getItem('ownews_interno') === '1'; } catch (e) {}
  if (interno) {
    try {
      var sid = localStorage.getItem('ownews_sid');
      if (sid) fetch('/api/evento', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'dc_interno_view', sessionId: sid, path: location.pathname }) }).catch(function () {});
    } catch (e) {}
    return;
  }

  /* ---------- campanhas UTM ---------- */
  var CANAIS = { instagram_offshoreworks: 'ig_offshoreworks', instagram_ownews: 'ig_ownews', instagram_oliver: 'ig_oliver', whatsapp: 'whatsapp', telegram: 'telegram', facebook: 'facebook', linkedin: 'linkedin' };
  try {
    var q = new URLSearchParams(location.search);
    var src = (q.get('utm_source') || '').toLowerCase();
    if (src) {
      var canal = CANAIS[src] || 'outro';
      var cont = (q.get('utm_content') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      var peca = /^arte[1-5]$/.test(cont) ? cont : cont === 'link' ? 'link' : 'outro';
      var disparar = function () { ev('dc_utm_' + canal + '_' + peca); };
      // ownewsEvento nasce no fim da página: espera o load, registra e só então limpa a barra de endereço.
      var limpar = function () {
        disparar();
        try {
          ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { q.delete(k); });
          var resto = q.toString();
          history.replaceState(history.state, '', location.pathname + (resto ? '?' + resto : '') + location.hash);
        } catch (e) {}
      };
      if (document.readyState === 'complete') setTimeout(limpar, 0); else window.addEventListener('load', function () { setTimeout(limpar, 0); });
    }
  } catch (e) {}

  /* ---------- tempo ativo, leitura engajada e conclusão estimada ---------- */
  var palavras = 0; // conta por bloco: textContent cola parágrafos vizinhos sem espaço
  Array.prototype.forEach.call(corpo.children, function (b) { var t = (b.textContent || '').trim(); if (t) palavras += t.split(/\s+/).length; });
  var esperadoS = palavras / 230 * 60;
  var minConclusao = Math.max(45, esperadoS * 0.4);
  var MARCOS = [15, 30, 60, 120, 300, 600], feitos = {};
  var ativoS = 0, ultimaInteracao = Date.now(), maxPct = 0, engajada = false, concluida = false;
  function interagiu() { ultimaInteracao = Date.now(); }
  ['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'].forEach(function (t) { window.addEventListener(t, interagiu, { passive: true }); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') interagiu(); });
  function pct() {
    var r = corpo.getBoundingClientRect();
    if (r.height <= 0) return 0;
    return Math.min(r.height, Math.max(0, window.innerHeight - r.top)) / r.height * 100;
  }
  var PASSO = 5;
  var tick = setInterval(function () {
    maxPct = Math.max(maxPct, pct());
    if (document.visibilityState !== 'visible' || Date.now() - ultimaInteracao > 45000) return;
    ativoS += PASSO;
    for (var i = 0; i < MARCOS.length; i++) if (ativoS >= MARCOS[i] && !feitos[MARCOS[i]]) { feitos[MARCOS[i]] = 1; ev('dc_ativo_' + MARCOS[i]); }
    if (!engajada && ativoS >= 30 && maxPct >= 50) { engajada = true; ev('dc_leitura_engajada'); }
    if (!concluida && maxPct >= 99.5 && ativoS >= minConclusao) { concluida = true; ev('dc_conclusao_estimada'); }
    if (feitos[600] && concluida) clearInterval(tick);
  }, PASSO * 1000);
  // Exposto só para o teste automatizado conferir os critérios.
  window.__dcMetricas = function () { return { ativoS: ativoS, maxPct: maxPct, engajada: engajada, concluida: concluida, minConclusao: minConclusao, palavras: palavras }; };
})();
