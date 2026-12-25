# Consolidação 2027 — PR 1: retirada do Quiz e do Mercado (24/12/2026)

## Estado inicial
- Produção: versão **901244e9** (100%, desde 24/12 01:28 UTC), commit `d7ff44a`. Rollback deste PR: voltar para 901244e9.
- `worker.js` 1.681.620 B; pacote 1.661,80 KiB / gzip 446,85 KiB.
- PRs anteriores: #14–#20 mergeados; nenhum PR aberto.
- Ferramentas e Glossário: retirados e confirmados em produção (410/301).
- Teste da Minha Escala atualizado: 30/30 local e 30/30 em produção. Contrato OWBuddy em produção: OK.

## O que saiu
| URL | Agora | Caminhos oferecidos |
|---|---|---|
| /quiz-offshore | 410 + noindex | OWNews Explica, Guias |
| /mercado | 410 + noindex | Notícias, Empresas do setor |

Ambas já estavam fora do sitemap desde 21/12 (QF1). Sem conteúdo equivalente: 410, não 301.

## Links removidos
Menu "Mais" (Agora), rodapé (Quiz e Mercado), "Comece por aqui", busca interna, lateral da página de notícia ("Mercado Offshore — VER MERCADO"), link "Mercado Offshore completo" no Offshore Agora e "mercado" na meta descrição da Home.

## Dependências preservadas
- Poller do Mercado no collector: **dependência protegida do OW Market Pulse**. Também alimenta o Offshore Agora até o PR 3 e a saúde no Command Center. Não sai no PR 3. **Aeroportos não depende dele** (usa o poller do OffVoos).
- O collector não muda neste PR.
- APIs do OWBuddy (`/api/buddy/*`), manifest e sitemap: respostas idênticas às de antes.

## Tamanho (wrangler dry-run)
| | antes | depois | diferença |
|---|---:|---:|---:|
| worker.js | 1.681.620 B | 1.658.851 B | −22.769 B (−1,35%) |
| pacote | 1.661,80 KiB | 1.640,55 KiB | −21,25 KiB (−1,28%) |
| gzip | 446,85 KiB | 441,11 KiB | −5,74 KiB |
| public/ | 840.087 B | 827.598 B | −12.489 B (quiz.js e CSS) |
| margem até 1.760.000 B | 78.380 B | 101.149 B | |

## Ajuste aprovado: OW Market Pulse (24/12/2026)
A página /mercado continua retirada. No lugar dela, entra um painel compacto no topo da Home, logo abaixo do cabeçalho e antes de Minha Escala.

**Indicadores** (confirmados no snapshot de produção): Brent (BZ=F), WTI (CL=F), Gás natural (NG=F) e Dólar (USDBRL=X).
- Cada um mostra cotação, variação percentual e direção (▲/▼).
- A fonte também tem EUR/BRL, ouro, prata e minério de ferro. O minério está parado desde 2021 na fonte e não deve ser usado.

**Fonte e frequência.** O MercadoPoller do collector consulta a API pública de gráfico da Yahoo Finance.
- O alarme roda a cada 10 min e atualiza metade da lista por vez. Cada indicador é renovado a cada ~20 min.
- A cotação já chega com ~10 min de atraso da fonte. Por isso o painel diz "com atraso", nunca "tempo real".

**Infraestrutura.** Nada novo.
- O painel é montado no servidor (SSR) junto com a Home, que já tem cache de borda de 5 min. Isso dá uma leitura do snapshot do collector por renovação de cache.
- Nenhuma requisição por visitante, nenhum JS, nenhum salto de layout.
- Sem novo Worker, sem API contratada, sem mudar a frequência do poller.

**Dados ausentes ou velhos:**
- indicador com falha mostra "— indisponível";
- cotação com mais de 3 h mostra "Última cotação: <data/hora>";
- cotação com mais de 5 dias não é exibida;
- collector fora do ar mostra "Indicadores indisponíveis no momento.";
- variação ≥ 15% é escondida (regra que já existia na Home).

**Micrográficos.** O snapshot guarda só o último valor; não há histórico real, então o painel não desenha gráfico. Se o collector passar a gravar uma série (`serie`) do próprio retorno da Yahoo, o gráfico aparece sozinho. Isso fica como proposta separada, porque exige mudar e publicar o collector.

**Altura:** 162 px no iPhone 13 (e numa tela de 360 px); 119 px no computador, com os 4 indicadores lado a lado.

**Teste:** `tests/market_pulse_test.mjs` (11 casos).

## Tamanho final do PR (Quiz + Mercado + Market Pulse)
| | antes (produção) | depois |
|---|---:|---:|
| worker.js | 1.681.620 B | 1.666.863 B (−14.757 B) |
| pacote | 1.661,80 KiB | 1.647,53 KiB (−14,27 KiB) |
| gzip | 446,85 KiB | 443,54 KiB (−3,31 KiB) |
| margem até 1.760.000 B | 78.380 B | 93.137 B |

## Complemento obrigatório: Giro 24h no topo da Home (25/12/2026)
**Funcionalidade protegida**, junto com o OW Market Pulse.

**Ordem do topo:** cabeçalho → Giro 24h → OW Market Pulse → Minha Escala → Aeroportos → atalhos → Do Convés → Vagas → demais conteúdos.

**Regra.** Usa `selecionarGiroOA`, a mesma do Offshore Agora:
- matérias de até 24 h;
- com menos de 3, completa com 24–48 h e o rótulo vira "GIRO 48H";
- acima de 48 h, nunca;
- cada manchete mostra a hora real (Brasília).

**Seleção.**
- Só matérias OWNews, em português, sem título repetido.
- Fora as rejeitadas pela revisão editorial (duplicatas confirmadas, NOINDEX_EDITORIAL).
- As que passaram no controle de qualidade (ligação com o Brasil) abrem o giro.

**Dados.** A mesma leitura de notícias que a Home já fazia, no SSR com cache de borda de 5 min.
- Nenhuma consulta nova, nenhuma por visitante.
- Atualiza sozinho conforme o collector publica.
- Não depende do Offshore Agora: continua quando ele sair.

**Interação.**
- Troca a cada 6 s, com fade curto.
- Botões ‹ ›.
- Pausa com mouse, foco, toque ou aba oculta.
- Com "movimento reduzido", não troca sozinho.
- Sem JS, fica a primeira manchete.

**Altura fixa:** 56 px no celular, 40 px no computador. Não mexe na página ao trocar.

**Sem manchete em 48 h ou falha nas notícias:** a faixa não aparece; a Home e o Market Pulse seguem.

**Ajuste junto:** as leituras do mercado e das notícias da Home agora correm em paralelo (antes, em série).

**Mantidos:** a migração do Giro para a página Notícias segue no PR 2, e a remoção do Offshore Agora no PR 3. Não desligar:
- o collector e seus agendamentos de notícias;
- o poller do Mercado.

O teste `tests/giro_home_test.mjs` (11 casos) garante as duas dependências.

**Tamanho:** worker.js 1.673.082 B (+6.219 B com o Giro) · pacote 1.652,29 KiB · gzip 445,07 KiB · margem 86.918 B.
