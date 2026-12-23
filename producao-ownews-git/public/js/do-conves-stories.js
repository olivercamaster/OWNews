/* Do Convés — "Compartilhar nos Stories" 2.0 (21/12/2026).
   Sem biblioteca e sem terceiros. Cada episódio traz (data-trechos) 5+ trechos REAIS do texto, escolhidos
   no servidor (do-conves/stories.js). As artes 9:16 (1080×1920) são desenhadas em <canvas> no próprio
   navegador, só quando o leitor abre a galeria: a 1ª na hora, as demais em seguida. Nada é armazenado.
   Mesma família visual da arte aprovada (azul OWNews, dourado, Do Convés, autor, CTA), com pequenas
   variações de composição por tipo de trecho.
   Limites reais: um site não consegue abrir o fluxo nativo "Sharing to Stories" da Meta (exclusivo de
   apps nativos com App ID) nem colocar link clicável no Story. Então:
   - celular com Web Share API de arquivos: abre a folha de compartilhamento do sistema com a arte
     escolhida e copia o link do capítulo no mesmo toque, para colar no adesivo "Link";
   - demais casos (desktop, navegador sem suporte): baixar a arte (PNG) ou todas (ZIP) + copiar o link.
   Métricas pela infra própria (window.ownewsEvento → /api/evento). */
(function () {
  var raiz = document.getElementById('dcStory');
  if (!raiz) return;
  function q(s) { return raiz.querySelector(s); }
  var btn = q('.dc-story-btn'), painel = q('.dc-story-painel'), trilho = q('.dc-story-trilho');
  var legenda = q('.dc-story-legenda'), dica = q('.dc-story-dica'), status = q('.dc-story-status');
  var bShare = q('[data-acao="share"]'), aBaixar = q('[data-acao="baixar"]'), bZip = q('[data-acao="zip"]');
  var bCopiar = q('[data-acao="copiar"]'), bAnt = q('[data-acao="ant"]'), bProx = q('[data-acao="prox"]');
  var frase = raiz.getAttribute('data-frase') || '';
  var url = raiz.getAttribute('data-url') || location.href;
  var autor = raiz.getAttribute('data-autor') || '';
  var slug = raiz.getAttribute('data-slug') || 'editorial';
  var titulo = raiz.getAttribute('data-titulo') || '';
  var episodio = raiz.getAttribute('data-episodio') || ''; // número PERMANENTE do capítulo (do-conves/colecao.js)
  var trechos;
  try { trechos = JSON.parse(raiz.getAttribute('data-trechos') || '[]'); } catch (e) { trechos = []; }
  if (!trechos.length && frase) trechos = [['impacto', 'Frase de impacto', frase]];
  var N = trechos.length, atual = 0, artes = [], gerando = null, figs = [];

  function ev(n) { if (window.ownewsEvento) window.ownewsEvento(n); }
  var ua = navigator.userAgent || '';
  var plat = /android/i.test(ua) ? 'android'
    : (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) ? 'ios' : 'desktop';
  function aviso(t) { if (status) status.textContent = t; }

  function copiarLink() {
    var ok = function () { aviso('Link do capítulo copiado.'); };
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
  var OURO = '#d8b46a', BRANCO = '#f4f7fa', CINZA = '#9fb4c4';
  // Zona útil: o Instagram cobre ~250 px no topo (perfil) e na base (resposta). Nada de texto ali.
  var Q_TOPO = 470, Q_BASE = 1130;
  var layout = window.__dcStoryLayout = [];

  function espacado(ctx, texto, x, y, esp) { // letter-spacing manual (ctx.letterSpacing não é universal)
    for (var i = 0; i < texto.length; i++) { ctx.fillText(texto[i], x, y); x += ctx.measureText(texto[i]).width + esp; }
    return x;
  }
  function quebrar(ctx, texto, larg) { // "\n" no trecho = quebra de parágrafo definida pela edição
    var linhas = [], blocos = texto.split(/\n+/);
    for (var b = 0; b < blocos.length; b++) {
      var palavras = blocos[b].trim().split(/\s+/), atualL = '';
      for (var i = 0; i < palavras.length; i++) {
        var teste = atualL ? atualL + ' ' + palavras[i] : palavras[i];
        if (ctx.measureText(teste).width > larg && atualL) { linhas.push(atualL); atualL = palavras[i]; } else { atualL = teste; }
      }
      if (atualL) linhas.push(atualL);
    }
    return linhas;
  }
  // Maior corpo que cabe inteiro (sem cortar nem estourar a largura) na área dada.
  function ajustar(ctx, texto, larg, altMax, max, min, peso, fam, lh, maxLinhas) {
    var r;
    for (var tam = max; tam >= min; tam -= 2) {
      ctx.font = peso + ' ' + tam + 'px ' + fam;
      var linhas = quebrar(ctx, texto, larg), alt = linhas.length * tam * lh, maior = 0;
      for (var i = 0; i < linhas.length; i++) maior = Math.max(maior, ctx.measureText(linhas[i]).width);
      r = { tam: tam, linhas: linhas, alt: alt, maior: maior, cabe: linhas.length <= maxLinhas && alt <= altMax && maior <= larg };
      if (r.cabe) return r;
    }
    return r;
  }
  function fontes() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var lista = ['600 80px "Source Serif 4"', '400 40px "Source Serif 4"', '800 32px Archivo', '700 40px Archivo', '500 30px Archivo'];
    var carga = Promise.all(lista.map(function (f) { return document.fonts.load(f).catch(function () {}); }));
    return Promise.race([carga, new Promise(function (r) { setTimeout(r, 2500); })]);
  }

  function desenhar(i) {
    var tipo = trechos[i][0], texto = trechos[i][2];
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, W * 0.6, H);
    g.addColorStop(0, '#0e2638'); g.addColorStop(0.55, '#0a1824'); g.addColorStop(1, '#07111a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(216,180,106,0.22)'; ctx.lineWidth = 2; // moldura discreta
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';

    // topo (abaixo da faixa que o Instagram cobre com o perfil)
    ctx.fillStyle = OURO; ctx.font = '800 32px ' + SANS;
    espacado(ctx, 'DO CONVÉS', M, 300, 9);
    ctx.fillStyle = CINZA; ctx.font = '400 40px ' + SERIF;
    ctx.fillText('A visão de quem vive o offshore.', M, 362);
    ctx.fillStyle = OURO; ctx.fillRect(M, 408, 96, 4);

    // trecho: mesma família, composição varia com o tipo
    var topo = Q_TOPO, base = Q_BASE, x = M, larg = W - 2 * M, centro = false, peso = '600', aspas = true;
    if (tipo === 'reflexao') { aspas = false; topo += 150; }
    else if (tipo === 'experiencia') { x = M + 48; larg -= 48; }
    else if (tipo === 'aprendizado') { centro = true; topo += 50; base -= 50; larg -= 40; }
    else if (tipo === 'provocacao') { x = M + 36; larg -= 72; topo += 40; base -= 40; peso = '700'; }
    var r = ajustar(ctx, aspas ? '“' + texto + '”' : texto, larg, base - topo, 92, 36, peso, SERIF, 1.24, 10);
    var lh = r.tam * 1.24, y0 = topo + Math.max(0, (base - topo - r.alt) / 2), y = y0 + r.tam;
    if (tipo === 'reflexao') { // aspa grande dourada
      ctx.fillStyle = OURO; ctx.font = '700 260px ' + SERIF; ctx.fillText('“', M - 10, Q_TOPO + 190);
    } else if (tipo === 'experiencia') { // fio vertical dourado
      ctx.fillStyle = OURO; ctx.fillRect(M, y0 + r.tam * 0.18, 6, r.alt - r.tam * 0.3);
    } else if (tipo === 'aprendizado') { // fios acima e abaixo
      ctx.fillStyle = OURO; ctx.fillRect(W / 2 - 60, y0 - 40, 120, 3); ctx.fillRect(W / 2 - 60, y0 + r.alt + 34, 120, 3);
    } else if (tipo === 'provocacao') { // cantoneiras
      var a1 = y0 - 34, a2 = y0 + r.alt + 20, L = 64;
      ctx.fillStyle = OURO;
      ctx.fillRect(M, a1, L, 5); ctx.fillRect(M, a1, 5, L);
      ctx.fillRect(W - M - L, a2 - 5, L, 5); ctx.fillRect(W - M - 5, a2 - L, 5, L);
    }
    ctx.fillStyle = BRANCO; ctx.font = peso + ' ' + r.tam + 'px ' + SERIF;
    if (centro) ctx.textAlign = 'center';
    for (var k = 0; k < r.linhas.length; k++) { ctx.fillText(r.linhas[k], centro ? W / 2 : x, y); y += lh; }
    ctx.textAlign = 'left';

    // episódio de origem (até 2 linhas)
    var t = ajustar(ctx, (episodio ? 'Capítulo ' + episodio + ' · “' : 'Do Convés · “') + titulo + '”', W - 2 * M, 80, 30, 24, '600', SANS, 1.32, 2);
    ctx.fillStyle = CINZA;
    for (var j = 0; j < t.linhas.length; j++) ctx.fillText(t.linhas[j], M, 1206 + j * t.tam * 1.32);

    // autor
    ctx.fillStyle = BRANCO; ctx.font = '700 40px ' + SANS;
    ctx.fillText(autor, M, 1340);
    ctx.fillStyle = CINZA; ctx.font = '500 30px ' + SANS;
    ctx.fillText('Profissional offshore desde 2009', M, 1386);

    // CTA (contorno, sem cara de banner)
    var cta = 'Leia o editorial completo no OWNews';
    ctx.font = '700 34px ' + SANS;
    var wc = ctx.measureText(cta).width + 2 * 36, yc = 1428, hc = 84;
    ctx.strokeStyle = OURO; ctx.lineWidth = 3;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(M, yc, wc, hc, 42); ctx.stroke(); } else { ctx.strokeRect(M, yc, wc, hc); }
    ctx.fillStyle = BRANCO; ctx.fillText(cta, M + 36, yc + 54);

    // marca + endereço (acima da faixa inferior que o Instagram cobre)
    ctx.fillStyle = 'rgba(244,247,250,0.78)'; ctx.font = '800 28px ' + SANS;
    espacado(ctx, 'DO CONVÉS — OWNEWS', M, 1592, 6);
    ctx.fillStyle = OURO; ctx.font = '700 30px ' + SANS;
    ctx.fillText('ownews.com.br/do-conves', M, 1638);

    layout[i] = { tipo: tipo, tam: r.tam, linhas: r.linhas.length, cabe: r.cabe && t.cabe, topo: y0, base: y0 + r.alt,
      limiteTopo: Q_TOPO, limiteBase: Q_BASE, maior: Math.round(r.maior), largura: larg, tituloLinhas: t.linhas.length };
    return new Promise(function (res) { c.toBlob(res, 'image/png'); });
  }

  function nomeArte(i) { return 'do-conves-' + slug + '-stories-' + (i + 1) + '-' + trechos[i][0] + '.png'; }

  /* ---------- galeria ---------- */
  function montar() {
    for (var i = 0; i < N; i++) {
      var f = document.createElement('figure');
      f.className = 'dc-story-fig'; f.setAttribute('data-i', i);
      var img = document.createElement('img');
      img.className = 'dc-story-prev'; img.width = 1080; img.height = 1920;
      img.alt = 'Arte ' + (i + 1) + ' de ' + N + ' para Stories (' + trechos[i][1] + '): “' + trechos[i][2] + '”';
      var cap = document.createElement('figcaption');
      cap.textContent = (i + 1) + '/' + N + ' · ' + trechos[i][1];
      f.appendChild(img); f.appendChild(cap); trilho.appendChild(f); figs.push(f);
      f.addEventListener('click', (function (k) { return function () { ir(k); }; })(i));
    }
  }
  function ir(i) {
    i = Math.max(0, Math.min(N - 1, i));
    var f = figs[i];
    trilho.scrollTo({ left: f.offsetLeft - (trilho.clientWidth - f.clientWidth) / 2, behavior: 'smooth' });
    marcar(i);
  }
  function marcar(i) {
    if (i === atual && figs[i].classList.contains('on')) return;
    atual = i;
    for (var k = 0; k < figs.length; k++) figs[k].classList.toggle('on', k === i);
    legenda.textContent = 'Arte ' + (i + 1) + ' de ' + N + ' · ' + trechos[i][1];
    bAnt.disabled = i === 0; bProx.disabled = i === N - 1;
    acoes();
  }
  function acoes() {
    var a = artes[atual];
    if (a) {
      aBaixar.href = a.url; aBaixar.setAttribute('download', nomeArte(atual)); aBaixar.removeAttribute('aria-disabled');
    } else {
      aBaixar.href = '#'; aBaixar.setAttribute('aria-disabled', 'true');
    }
    bShare.disabled = !(a && a.file);
  }
  var tScroll = null;
  trilho.addEventListener('scroll', function () {
    clearTimeout(tScroll);
    tScroll = setTimeout(function () {
      var meio = trilho.scrollLeft + trilho.clientWidth / 2, melhor = 0, d = 1e9;
      for (var k = 0; k < figs.length; k++) {
        var dk = Math.abs(figs[k].offsetLeft + figs[k].clientWidth / 2 - meio);
        if (dk < d) { d = dk; melhor = k; }
      }
      marcar(melhor);
    }, 80);
  });
  trilho.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); ir(atual + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); ir(atual - 1); }
  });
  bAnt.addEventListener('click', function () { ir(atual - 1); });
  bProx.addEventListener('click', function () { ir(atual + 1); });

  function podeCompartilhar(arquivo) {
    return plat !== 'desktop' && !!arquivo && !!navigator.canShare && !!navigator.share && navigator.canShare({ files: [arquivo] });
  }

  function gerar() {
    if (gerando) return gerando;
    var i = 0;
    function proxima() {
      if (i >= N) return Promise.resolve();
      var k = i++;
      return desenhar(k).then(function (blob) {
        if (!blob) throw new Error('sem blob');
        var file = null;
        try { file = new File([blob], nomeArte(k), { type: 'image/png' }); } catch (e) { file = null; }
        artes[k] = { blob: blob, file: file, url: URL.createObjectURL(blob) };
        figs[k].querySelector('img').src = artes[k].url;
        figs[k].classList.add('pronta');
        if (k === 0) primeira();
        if (k === atual) acoes();
        // cede a vez ao navegador entre uma arte e outra (não trava a rolagem do texto)
        return new Promise(function (r) { setTimeout(r, 30); }).then(proxima);
      });
    }
    gerando = fontes().then(proxima).then(function () {
      bZip.disabled = false;
    }).catch(function () {
      gerando = null;
      dica.textContent = 'Não foi possível gerar as artes neste navegador. Copie o link do capítulo para compartilhar.';
    });
    return gerando;
  }
  function primeira() {
    if (podeCompartilhar(artes[0].file)) {
      bShare.hidden = false;
      dica.textContent = 'Escolha a arte e toque em “Compartilhar esta arte” › Instagram › Stories. O link do capítulo já vai copiado: no Story, use o adesivo “Link” e cole.';
    } else if (plat === 'ios') {
      dica.textContent = 'Baixe a arte (ou toque e segure a imagem para salvar nas Fotos) e publique nos Stories. Copie o link do capítulo para o adesivo “Link”.';
    } else {
      dica.textContent = plat === 'desktop'
        ? 'Baixe a arte escolhida (PNG 1080×1920) ou todas (ZIP) para postar nos Stories pelo celular, e copie o link do capítulo para o adesivo “Link”.'
        : 'Baixe a arte e publique nos Stories pelo Instagram. Copie o link do capítulo para o adesivo “Link”.';
    }
  }

  /* ---------- ZIP (sem compressão: PNG já é comprimido), sem biblioteca ---------- */
  var CRC = null;
  function crc32(u8) {
    if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var x = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) x = CRC[(x ^ u8[i]) & 255] ^ (x >>> 8);
    return (x ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(arqs) { // arqs: [{nome, dados: Uint8Array}]
    var partes = [], central = [], off = 0, d = new Date();
    var hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var data = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    function cab(tam, assin) { var b = new DataView(new ArrayBuffer(tam)); b.setUint32(0, assin, true); return b; }
    arqs.forEach(function (a) {
      var nome = new TextEncoder().encode(a.nome), crc = crc32(a.dados), n = a.dados.length;
      var l = cab(30, 0x04034b50);
      l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(8, 0, true);
      l.setUint16(10, hora, true); l.setUint16(12, data, true); l.setUint32(14, crc, true);
      l.setUint32(18, n, true); l.setUint32(22, n, true); l.setUint16(26, nome.length, true);
      partes.push(l, nome, a.dados);
      var c = cab(46, 0x02014b50);
      c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(12, hora, true); c.setUint16(14, data, true); c.setUint32(16, crc, true);
      c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nome.length, true); c.setUint32(42, off, true);
      central.push(c, nome);
      off += 30 + nome.length + n;
    });
    var tamC = central.reduce(function (s, p) { return s + p.byteLength; }, 0);
    var fim = cab(22, 0x06054b50);
    fim.setUint16(8, arqs.length, true); fim.setUint16(10, arqs.length, true);
    fim.setUint32(12, tamC, true); fim.setUint32(16, off, true);
    return new Blob(partes.concat(central, [fim]), { type: 'application/zip' });
  }
  function baixar(blob, nome) {
    var u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = nome; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }

  /* ---------- ações ---------- */
  btn.addEventListener('click', function () {
    var abrir = painel.hidden;
    painel.hidden = !abrir;
    btn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) { ev('do_conves_story_open_' + plat); if (!figs.length) { montar(); marcar(0); } gerar(); }
  });
  bShare.addEventListener('click', function () {
    var a = artes[atual];
    if (!a || !a.file) return;
    ev('do_conves_story_share_a' + (atual + 1));
    copiarLink(); // no mesmo toque, antes de sair para o app
    var n = atual + 1;
    navigator.share({ files: [a.file] }).then(function () { ev('do_conves_story_share_ok_a' + n); }, function () {});
  });
  aBaixar.addEventListener('click', function (e) {
    if (!artes[atual]) { e.preventDefault(); return; }
    ev('do_conves_story_download_a' + (atual + 1));
  });
  bZip.addEventListener('click', function () {
    if (artes.length < N) return;
    ev('do_conves_story_zip');
    aviso('Preparando o ZIP…');
    Promise.all(artes.map(function (a) { return a.blob.arrayBuffer(); })).then(function (bufs) {
      baixar(zip(bufs.map(function (b, i) { return { nome: nomeArte(i), dados: new Uint8Array(b) }; })), 'do-conves-' + slug + '-stories.zip');
      aviso(N + ' artes no ZIP.');
    }, function () { aviso('Não foi possível montar o ZIP. Baixe as artes uma a uma.'); });
  });
  bCopiar.addEventListener('click', function () { ev('do_conves_story_copy_link'); copiarLink(); });
  raiz.hidden = false; // sem JS, o bloco nunca aparece quebrado
})();
