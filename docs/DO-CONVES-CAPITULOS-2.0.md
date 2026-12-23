# Do Convés — Identidade dos Capítulos 2.0 (23/12/2026)

Estado: pronto em preview, **sem merge e sem deploy**. A branch sai do PR #14 (Community 1.0), porque os cards usam os contadores reais da comunidade.

## O que muda
- **Numeração permanente** (`do-conves/colecao.js`, `DC_CAPITULOS`), na ordem cronológica original:
  01 Morango · 02 Gerações · 03 Meu time · 04 Psicológico · 05 Amigo de embarque · 06 Promoção · 07 Em 2019.
  - O número nunca muda: nem por ordenação, nem com capítulo novo, nem com data retroativa.
  - Capítulo novo sem número recebe o próximo sozinho.
  - O teste exige registrar número e categoria no mesmo commit da publicação.
- **Categorias temáticas** (`DC_CATEGORIAS`, só classificação; texto intacto). Ajustáveis pelo Oliver:
  - Realidade offshore
  - Segurança e legado
  - Liderança e equipe
  - Vida embarcada
  - Ética profissional
  - Carreira
  - Trajetória
- **/do-conves.** Cada capítulo é um card independente com:
  - "Capítulo NN", a categoria e a marca-d'água numérica discreta;
  - título serifado, resumo (linha fina original), autor, data e tempo de leitura;
  - LER CAPÍTULO;
  - curtidas e comentários reais (só quando há número e a flag está ligada; nunca "0");
  - compartilhar (folha nativa no celular; link copiado no desktop).
  - O mais recente tem card maior e o selo "Novo capítulo" (até 7 dias) ou "Último capítulo".
  - O cabeçalho mostra o total real de capítulos.
  - Ordem "Mais recentes" (padrão) ou "Desde o primeiro capítulo" (`?ordem=primeiro`, nofollow, canonical continua `/do-conves`).
- **No editorial:**
  - "Capítulo NN · Categoria" no topo;
  - no fim, Anterior / Próximo / Ver todos os capítulos (substitui o "← Voltar");
  - "Mais do Convés", a Conversa, as curtidas, o compartilhar e as 5 artes continuam.
- **Stories:** o rótulo que já existia ("Episódio 7 · …", número calculado) virou "Capítulo 07 · …" com o número permanente. O resto da arte é o mesmo.
- **Contadores:** `/api/dc/resumo` lê as MESMAS tabelas do `/estado`, numa chamada para todos os capítulos.
  - Respeita as flags; não traz dado pessoal.
  - Cache de 60 s.
  - Nenhum contador novo.

## Visual
Mesmas cores (azul-marinho, azul OWNews, cobre/dourado do Do Convés), serifa editorial e marca-d'água OffshoreWorks do fundo das páginas.
- Fundo próprio e borda fina em cada card.
- Sem sombra, brilho, gradiente novo ou imagem genérica.
- Temas claro e escuro com tokens próprios.
- No celular, a marca numérica vai para baixo, fora do caminho do título.

## Testes
- **do_conves_test:** 45/45. Inclui numeração, automação, data retroativa, ordenação, selo, navegação, Stories, títulos/URLs intactos e canonical.
- **do_conves_comunidade_test:** 42/42 (resumo respeita flags e não expõe identificador).
- **playwright_capitulos:** 36/36 (iPhone 13 e desktop, escuro e claro):
  - 1 chamada de contadores;
  - nunca "0";
  - sem rolagem lateral;
  - ordenação, compartilhar, anterior/próximo e as 5 artes.
- **playwright_comunidade** 48/48 · **playwright_stories** 281/281 · **run_all** + guard 106/106.
- **Home:** HTML idêntico (hash) ao do PR #14.
- `worker.js`: 1.759.303 B (+128 B; abaixo do limite interno de 1.760.000).

Prévias: `docs/do-conves-capitulos-previews/`. Curtidas nas prévias são **dados de teste locais**.
