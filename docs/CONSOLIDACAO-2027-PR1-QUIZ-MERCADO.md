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
- Poller do Mercado no collector: segue para o Offshore Agora (até o PR 3) e para a saúde no Command Center. **Aeroportos não depende dele** (usa o poller do OffVoos).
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
