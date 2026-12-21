/* Do Convés — "Compartilhar nos Stories" (21/12/2026).
   Sem biblioteca e sem terceiros. A arte 9:16 (1080×1920) é desenhada em <canvas> no próprio
   navegador, só quando o leitor abre o painel, com a frase de destaque do editorial (data-frase).
   Limites reais (ver relatório): um site não consegue abrir o fluxo nativo "Sharing to Stories" da
   Meta (exclusivo de apps nativos com App ID) nem colocar link clicável no Story. Então:
   - celular com Web Share API de arquivos: abre a folha de compartilhamento do sistema com a imagem
     (o leitor escolhe Instagram › Stories) e copia o link do artigo no mesmo toque, para colar no
     adesivo "Link";
   - demais casos (desktop, navegador sem suporte): baixar a arte + copiar o link.
   Métricas pela infra própria (window.ownewsEvento → /api/evento; o artigo vai no path). */
(function () {
  var raiz = document.getElementById('dcStory');
  if (!raiz) return;
  var btn = raiz.querySelector('.dc-story-btn');
  var painel = raiz.querySelector('.dc-story-painel');
  var prev = raiz.querySelector('.dc-story-prev');
  var bShare = raiz.querySelector('[data-acao="share"]');
  var aBaixar = raiz.querySelector('[data-acao="baixar"]');
  var bCopiar = raiz.querySelector('[data-acao="copiar"]');
  var dica = raiz.querySelector('.dc-story-dica');
  var status = raiz.querySelector('.dc-story-status');
  var frase = raiz.getAttribute('data-frase') || '';
  var url = raiz.getAttribute('data-url') || location.href;
  var autor = raiz.getAttribute('data-autor') || '';
  var slug = raiz.getAttribute('data-slug') || 'editorial';
  var arquivo = null, blobUrl = null, gerando = null;

  function ev(n) { if (window.ownewsEvento) window.ownewsEvento(n); }
  var ua = navigator.userAgent || '';
  var plat = /android/i.test(ua) ? 'android'
    : (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) ? 'ios' : 'desktop';

  function aviso(t) { if (status) { status.textContent = t; } }

  function copiarLink() {
    var ok = function () { aviso('Link do artigo copiado.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(url).then(ok, function () { aviso(url); });
    }
    aviso(url);
    return Promise.resolve();
  }

  /* ---------- arte ---------- */
  var W = 1080, H = 1920, M = 96;
  var SERIF = '"Source Serif 4", Georgia, "Times New Roman", serif';
  var SANS = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif';

  function espacado(ctx, texto, x, y, esp) { // letter-spacing manual (ctx.letterSpacing não é universal)
    for (var i = 0; i < texto.length; i++) { ctx.fillText(texto[i], x, y); x += ctx.measureText(texto[i]).width + esp; }
    return x;
  }
  function quebrar(ctx, texto, larg) {
    var palavras = texto.split(/\s+/), linhas = [], atual = '';
    for (var i = 0; i < palavras.length; i++) {
      var teste = atual ? atual + ' ' + palavras[i] : palavras[i];
      if (ctx.measureText(teste).width > larg && atual) { linhas.push(atual); atual = palavras[i]; } else { atual = teste; }
    }
    if (atual) linhas.push(atual);
    return linhas;
  }
  function fontes() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var lista = ['600 80px "Source Serif 4"', '400 40px "Source Serif 4"', '800 32px Archivo', '700 40px Archivo', '500 30px Archivo'];
    var carga = Promise.all(lista.map(function (f) { return document.fonts.load(f).catch(function () {}); }));
    return Promise.race([carga, new Promise(function (r) { setTimeout(r, 2500); })]);
  }

  function desenhar() {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, W * 0.6, H);
    g.addColorStop(0, '#0e2638'); g.addColorStop(0.55, '#0a1824'); g.addColorStop(1, '#07111a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // moldura discreta
    ctx.strokeStyle = 'rgba(216,180,106,0.22)'; ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.textBaseline = 'alphabetic';

    // topo (abaixo da faixa que o Instagram cobre com o perfil)
    ctx.fillStyle = '#d8b46a'; ctx.font = '800 32px ' + SANS;
    espacado(ctx, 'DO CONVÉS', M, 300, 9);
    ctx.fillStyle = '#9fb4c4'; ctx.font = '400 40px ' + SERIF;
    ctx.fillText('A visão de quem vive o offshore.', M, 362);
    ctx.fillStyle = '#d8b46a'; ctx.fillRect(M, 408, 96, 4);

    // frase: maior tamanho que cabe em até 8 linhas na área central
    var larg = W - 2 * M, tam = 84, linhas, alt;
    for (; tam >= 44; tam -= 4) {
      ctx.font = '600 ' + tam + 'px ' + SERIF;
      linhas = quebrar(ctx, '“' + frase + '”', larg);
      alt = linhas.length * tam * 1.24;
      if (linhas.length <= 8 && alt <= 760) break;
    }
    var topoArea = 500, fundoArea = 1270;
    var y = topoArea + Math.max(0, (fundoArea - topoArea - alt) / 2) + tam;
    ctx.fillStyle = '#f4f7fa';
    for (var i = 0; i < linhas.length; i++) { ctx.fillText(linhas[i], M, y); y += tam * 1.24; }

    // autor
    ctx.fillStyle = '#f4f7fa'; ctx.font = '700 40px ' + SANS;
    ctx.fillText(autor, M, 1362);
    ctx.fillStyle = '#9fb4c4'; ctx.font = '500 30px ' + SANS;
    ctx.fillText('Profissional offshore desde 2009', M, 1408);

    // CTA (contorno, sem cara de banner)
    var cta = 'Leia o editorial completo no OWNews';
    ctx.font = '700 34px ' + SANS;
    var wc = ctx.measureText(cta).width + 2 * 36, yc = 1478, hc = 84;
    ctx.strokeStyle = '#d8b46a'; ctx.lineWidth = 3;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(M, yc, wc, hc, 42); ctx.stroke(); } else { ctx.strokeRect(M, yc, wc, hc); }
    ctx.fillStyle = '#f4f7fa'; ctx.fillText(cta, M + 36, yc + 54);

    // assinatura da marca (acima da faixa inferior que o Instagram cobre)
    ctx.fillStyle = 'rgba(244,247,250,0.78)'; ctx.font = '800 28px ' + SANS;
    espacado(ctx, 'DO CONVÉS — OWNEWS', M, 1640, 6);
    return new Promise(function (r) { c.toBlob(r, 'image/png'); });
  }

  function gerar() {
    if (gerando) return gerando;
    gerando = fontes().then(desenhar).then(function (blob) {
      if (!blob) throw new Error('sem blob');
      var nome = 'do-conves-' + slug + '-stories.png';
      try { arquivo = new File([blob], nome, { type: 'image/png' }); } catch (e) { arquivo = null; }
      blobUrl = URL.createObjectURL(blob);
      prev.src = blobUrl; prev.hidden = false;
      aBaixar.href = blobUrl; aBaixar.setAttribute('download', nome);
      aBaixar.removeAttribute('aria-disabled');
      var podeShare = plat !== 'desktop' && arquivo && navigator.canShare && navigator.share && navigator.canShare({ files: [arquivo] });
      if (podeShare) {
        bShare.hidden = false; bShare.disabled = false;
        dica.textContent = 'Toque em “Compartilhar arte”, escolha Instagram › Stories. O link do artigo já vai copiado: no Story, use o adesivo “Link” e cole.';
      } else {
        dica.textContent = plat === 'desktop'
          ? 'Baixe a arte (1080×1920) para postar nos Stories pelo celular e copie o link do artigo para o adesivo “Link”.'
          : 'Baixe a arte e publique nos Stories pelo Instagram. Copie o link do artigo para o adesivo “Link”.';
      }
    }).catch(function () {
      gerando = null;
      dica.textContent = 'Não foi possível gerar a arte neste navegador. Copie o link do artigo para compartilhar.';
    });
    return gerando;
  }

  btn.addEventListener('click', function () {
    var abrir = painel.hidden;
    painel.hidden = !abrir;
    btn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) { ev('do_conves_story_open_' + plat); gerar(); }
  });
  bShare.addEventListener('click', function () {
    if (!arquivo) return;
    ev('do_conves_story_share');
    copiarLink(); // no mesmo toque, antes de sair para o app
    navigator.share({ files: [arquivo] }).then(function () { ev('do_conves_story_share_ok'); }, function () {});
  });
  aBaixar.addEventListener('click', function (e) {
    if (!blobUrl) { e.preventDefault(); return; }
    ev('do_conves_story_download');
  });
  bCopiar.addEventListener('click', function () { ev('do_conves_story_copy_link'); copiarLink(); });
  raiz.hidden = false; // sem JS, o bloco nunca aparece quebrado
})();
