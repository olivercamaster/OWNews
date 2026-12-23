# Do Convés — Compartilhar a história completa (23/12/2026)

Origem: o primeiro feedback espontâneo de um leitor:
> "Rpz, tentei compartilhar a sua história de vida que vc colocou no OWNews mas só vem pedaços pequenos."

## O que estava acontecendo (produção, capítulo 07)
1. **No início do capítulo não havia como compartilhar.**
2. **No fim (≈ 9.000 px abaixo):**
   - o botão mais chamativo era o dourado "Compartilhar nos Stories", que abre as 5 artes;
   - cada arte é um TRECHO, e "Compartilhar esta arte" envia só a imagem (`navigator.share({files})`), sem link;
   - quem escolhia o WhatsApp ali mandava um pedaço da história;
   - "Compartilhar" era um botão neutro que só abria os canais num painel escondido.
3. **Mais abaixo, a barra genérica do portal tinha um grande "Instagram" azul**, uma terceira opção, confusa.
4. **A prévia do link** (WhatsApp/Telegram/Facebook/LinkedIn) usava a imagem genérica do OWNews, não a do capítulo.

## O que mudou (só experiência, nomes e visibilidade; nada reconstruído)
**Compartilhar história completa (URL canônica)**
- **Início**, logo abaixo de autor/data:
  - botão "Compartilhar história completa" + link "ou trechos nos Stories";
  - no celular abre a folha nativa do Android/iOS com o link;
  - no desktop abre WhatsApp, Telegram, Facebook, LinkedIn e Copiar link.
- **Fim:** bloco "Compartilhar a história completa" com:
  - o botão principal (azul OWNews);
  - os 5 canais sempre à vista.
- **Texto enviado:** "Do Convés — Em 2019, eu quis abandonar o offshore. A história completa, no OWNews:" + link canônico.

**Prévia do link**
- Imagem de apresentação própria por capítulo:
  - 1200×630, ~50 KB, tipográfica (título aprovado, número, categoria, autor);
  - sem foto e sem IA.
- Gerada por `tests/gerar_og_do_conves.js`; também vira a `image` do JSON-LD.

**Compartilhar trechos nos Stories**
- Mesmas 5 artes e mesmo fluxo aprovado; só os nomes mudaram ("trechos", "capítulo").
- A galeria agora tem o atalho "Quer enviar a história inteira? Compartilhar história completa".

**Barra genérica do portal**
- Sai dos capítulos só enquanto o bloco próprio está ativo.
- Sem JS, ela continua; nas outras páginas, nada muda.

## Analytics e UTM
- **Eventos mantidos:** `dc_share_abrir`, `dc_share_intencao_<canal>`, `dc_share_copiado`, `dc_share_nativo_concluido`, `dc_stories_abrir` e todos os `do_conves_story_*`.
- **Eventos novos:**
  - `dc_share_abrir_topo` e `dc_share_abrir_stories`, para saber de onde veio;
  - `dc_share_intencao_nativo`.
- Os cliques nos canais também emitem os eventos do portal (`compartilhado_whatsapp|telegram|facebook|copiar`), já que a barra genérica sai desses capítulos.
- **UTM:** os links compartilhados são a URL canônica limpa; a leitura de campanhas (`utm_source`/`utm_content` → `dc_utm_*`) não mudou.

## Para cada capítulo novo
Rodar `node tests/gerar_og_do_conves.js <slug>`. O teste falha se faltar a imagem de um capítulo numerado.

## Limites reais
- WhatsApp e Facebook guardam a prévia de um link por um tempo. Quem já compartilhou o capítulo 07 pode ver a prévia antiga até o cache deles expirar.
- O `?v=` na imagem ajuda nos compartilhamentos novos.

## Testes
- `do_conves_test` 48/48 (3 novos)
- `playwright_compartilhar` 43/43 (novo): Android e iOS com a folha nativa registrada, desktop, WhatsApp, cópia, Open Graph, imagem, eventos, sem JS
- `playwright_comunidade` 48/48 · `playwright_capitulos` 36/36 · `playwright_stories` 281/281
- `run_all` + guard 106/106 · Home: HTML idêntico
- `worker.js`: 1.759.374 B (limite interno 1.760.000)
