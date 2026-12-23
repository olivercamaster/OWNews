# Auditoria do acervo para baixo valor — 21/12/2026

Somente auditoria. Nada foi alterado em produção, nada foi publicado, nenhum noindex/301/exclusão executado.
Lista completa, URL por URL (classe, motivo, ação proposta, canônica): `docs/ACERVO-BAIXO-VALOR-2026-12-21.csv` (598 URLs únicas).

## Método
- Baixadas as 599 entradas dos sitemaps (445 em `sitemap.xml` + 154 em `radar-offshore/sitemap.xml`; 1 URL em ambos) — todas HTTP 200.
- Notícias: HTML de produção + linha do Supabase (leitura) de cada uma das 292; título, OWBuddy resume, corpo, impacto, fonte, link, assinatura, datas, JSON-LD.
- Duplicatas confirmadas por leitura do Buddy e do corpo (não por título).
- Demais páginas: texto próprio (fora do molde repetido do grupo), fontes, data, dados; leitura de amostras de cada grupo.
- Pergunta aplicada a cada página: "se fosse a única página do OWNews encontrada, entregaria algo útil por si mesma?".
- Classificações anteriores (16/12 e 19/12) NÃO foram herdadas.
- Limite: o texto original das fontes não está acessível deste ambiente (hosts externos bloqueados) — o grau de reescrita em relação à fonte não foi medido; a classificação "commodity" vem do tipo de fato, não de comparação textual.

## Achados que não são de classificação
1. **Dado errado no Radar**: `/radar-offshore/campos/buzios` mostra 289,3 mil bbl/d (out/26). A própria ANP (boletim de julho, notícia 99b0b760) dá Búzios 1.113 mil bbl/d. A página soma só a produção registrada sob o nome "Búzios" na base por poço — provável que a parcela do Excedente da Cessão Onerosa esteja sob outro nome de campo. Mesmo padrão provável em Atapu (47,8 mil) e Sépia (47,2 mil); FPSO Guanabara mostra 9,7 mil bbl/d (FPSO de 180 mil em Mero, campo com 524 mil). O número errado de Búzios aparece no bloco "No Radar Offshore" de 18 notícias indexadas.
2. **11 unidades com duas páginas indexadas sem link entre si** (`/radar/<ficha>` e `/radar-offshore/unidades/<dados ANP>`): P-71, P-76, P-77, P-78, P-79, Carioca, Guanabara, Atlanta, Sepetiba, Maria Quitéria, Almirante Barroso.
3. **Notícias fora do índice continuam públicas e recebem links**: 1.000 notícias publicadas, 292 no índice, 708 noindex,follow (487 válidas fora de escopo, 134 "insuficiente", 66 "duplicada", 21 "ia_fora_escopo"). As 3 notícias da Home hoje são noindex (biodiesel, KOIL, JSI/REEF). "Leia também" das notícias indexadas aponta 275 vezes para 31 notícias noindex (ex.: 72ea71c6, duplicada de Búzios). `/radar/p-78` linka a duplicada; `/radar/deepwater-aquila` linka uma "insuficiente".
4. **Títulos copiados da fonte com defeito**: 6 com sufixo " - PPSA" / "– Edição do dia" (53b86eb7, 3ee0f3b8, 4826d489, e0f380a1, d03480b1, 7029d682); 1 truncado ("…é destaque do", cb6c41c8); 37 em Title Case de origem; erros da fonte mantidos ("Comparam", "Explotarórias").
5. **Evergreen sem fonte e sem data de revisão**: 13 Guias, 12 dos 17 Explica, 36 Funções.
6. `/quiz-offshore` só tem conteúdo com JavaScript; `/offshore-agora` e `/mercado` renderizam "Carregando…" no HTML.

## Modelo de notícia (autoria, fonte, datas) — sem falha sistêmica
292/292: fonte nomeada + link original; assinatura "Redação OWNews (coleta, redação com apoio de IA e checagens automáticas; não é reportagem própria)"; JSON-LD com autor Organization OWNews; canonical correto; sem robots indevido. `dateModified` = `buddy_reviewed_at` (175 páginas com 17/10 = regeneração real do texto); "Atualizado em" visível em 181. Não há manipulação de data. Nenhum jornalista inventado, nada atribuído a Oliver.

## Collector (somente leitura, nada alterado)
- Peso de C+D+E entre as notícias indexadas por mês de entrada: set 42% · out 56% · nov 33% · dez 19%.
- Dezembro: 112 publicadas, 37 indexadas, 75 noindex.
- Brechas que ainda deixam commodity entrar no índice:
  - `LIGACAO_BRASIL` casa "ANP" de outros países (ANP de Timor-Leste) e menções incidentais (Petrobras America 13,3%, "brasileira").
  - O teste também lê `why_it_matters`, que é texto escrito pela IA.
  - Fontes PT (PetroNotícias, Eixos) não passam pelo teste de ligação com o Brasil: Petronas/Suriname, bp/Venezuela, Shearwater/Angola, Houthis, OPEP+.
  - `ESCOPO_TRANSITORIO` não pega prévias ("nesta quinta", "na segunda", "será realizado", "na próxima").
  - Declarações de executivo e releases de produto com vocabulário offshore passam pelo escopo.
- O que já é barrado: duplicata por evento, "insuficiente", eventos/assembleias/webinar, combustíveis/portos/tarifas, internacional EN sem termo brasileiro.
