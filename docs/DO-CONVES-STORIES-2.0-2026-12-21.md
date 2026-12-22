# Do Convés — Stories 2.0 (21/12/2026)

## O que mudou
- "Compartilhar nos Stories" agora abre uma **galeria com 5 artes 9:16 (1080×1920)** por episódio, em vez de uma arte só.
- Cada arte traz um **trecho real** do editorial, para um aspecto diferente: frase de impacto, reflexão, experiência profissional, aprendizado e mensagem ao leitor.
- Mesma família visual da arte aprovada: azul OWNews, dourado, selo "DO CONVÉS", Oliver Camacam, "Profissional offshore desde 2009", CTA "Leia o editorial completo no OWNews", "DO CONVÉS — OWNEWS".
  - Novos elementos: o título do episódio ("Do episódio “…”") e o endereço `ownews.com.br/do-conves`.
  - Cada tipo de trecho tem uma pequena variação de composição:
    - impacto: a composição original;
    - reflexão: aspa grande dourada;
    - experiência: fio vertical dourado;
    - aprendizado: centralizado, entre fios;
    - mensagem ao leitor: cantoneiras e peso maior.
- A tipografia se ajusta ao tamanho do trecho: de 92 px a 36 px na arte, sem cortar, dentro da zona útil.
  - Todo o texto fica entre y=300 e y=1645.
  - Ficam livres os ~250 px do topo e da base que o Instagram cobre.
- Ações na galeria:
  - navegar (setas, teclado, deslizar);
  - **Compartilhar esta arte**: Web Share de arquivo. É o mesmo fluxo nativo de antes, e copia o link no mesmo toque;
  - **Baixar PNG** (individual);
  - **Baixar todas (ZIP)**;
  - **Copiar link do episódio**.
  - No iPhone, a dica também ensina a tocar e segurar a imagem para salvar nas Fotos.

## Fidelidade (regra de ouro)
- Os trechos são escolhidos no servidor (`producao-ownews-git/do-conves/stories.js`). Cada trecho é um **parágrafo inteiro do corpo aprovado** ou a **frase de destaque cadastrada**, letra por letra. Nada é resumido, parafraseado ou gerado por IA.
- Ficam de fora:
  - intertítulos;
  - a assinatura;
  - parágrafos que terminam em ":";
  - parágrafos que dependem do anterior ("Isso…", "Já…", "Muito pelo contrário"…);
  - parágrafos muito curtos ou muito longos.
- O teste `tests/do_conves_test.js` reprova qualquer trecho que não exista no texto.

## Antigos e futuros
- Vale para os 5 episódios publicados. Todo episódio novo cadastrado em `DC_ARTIGOS` ganha as 5 artes automaticamente.
- Um teste simula um episódio novo sem configuração.
- **Troca editorial:** o editor pode fixar trechos de duas formas:
  - no próprio episódio, com `stories: [{ tipo: 'aprendizado', texto: '…parágrafo exato…' }]`;
  - em `DC_STORIES_EDICAO`, pelo slug.

  Os trechos fixados entram primeiro e o automático completa até 5. Trecho inexistente é ignorado, e o teste acusa.
- Curadoria inicial: só "O offshore não é um morango" tem trechos fixados. O texto de estreia tem frases curtas em sequência, e o automático pegava fragmentos dependentes do parágrafo anterior. Foi feita só escolha de parágrafos; nada foi reescrito.

## Custo e desempenho
- Custo zero: nada de API de imagem, nada armazenado.
- As artes são desenhadas em `<canvas>` no navegador do leitor, **só quando ele abre a galeria**. A 1ª arte aparece na hora e as demais vêm em sequência, cedendo a vez ao navegador.
- O editorial não carrega nada a mais além do JS de ~17 KB, que já era carregado com `defer`.
- O ZIP é montado no navegador, sem biblioteca e sem compressão (o PNG já é comprimido).
- `worker.js` não cresceu, porque o HTML do bloco foi para o módulo.

## Validação (tests/playwright_stories.js — 201/201)
- Ambiente: 5 episódios × desktop, Android (Pixel 7) e iPhone 13 emulados. Cada página foi renderizada pelo próprio worker local.
- Resultados:
  - 5 artes PNG 1080×1920 distintas por episódio, geradas em ~0,7 s;
  - todo trecho cabe inteiro na zona útil (corpo entre 56 e 92 px);
  - navegação lateral funciona;
  - Baixar PNG entrega a arte escolhida;
  - o ZIP abre íntegro, com 5 PNG 1080×1920;
  - Compartilhar entrega 1 PNG à Web Share e copia o link;
  - Copiar link funciona;
  - as métricas próprias são disparadas;
  - não houve erro de JavaScript.
- Limite real: no navegador emulado, a folha de compartilhamento do sistema é simulada. O fluxo nativo (Instagram › Stories) só pode ser conferido num celular de verdade, depois da publicação.

## Rollback
- Os arquivos de deploy ficam no repositório de produção, `producao-ownews-git/`.
- Para voltar à versão anterior, reverter o commit do Stories 2.0. Isso restaura o `dcStoryBloco` anterior, `public/js/do-conves-stories.js` v1 e o CSS anterior.
