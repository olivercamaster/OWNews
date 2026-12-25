# Backup — Consolidação 2027, PR 1: Quiz e Mercado (24/12/2026)

Fora do pacote de produção: nada aqui é publicado.

| Arquivo | Conteúdo |
|---|---|
| `worker-codigo-removido.js` | página /mercado (servidor), página /quiz-offshore, `QUIZ_JS_VERSAO` e o script de cotações da Home (morto desde 19/12) |
| `quiz.js` | o jogo do Quiz (antes em `public/js/quiz.js`, asset estático) |
| `quiz_offshore_test.js` | teste do Quiz (perguntas só das Dicas validadas) |
| `css-removido.css` | 71 regras de CSS sem uso: `ma-`, `mo-`, `mk-` (só as do /mercado) |

**Não saiu (dependência compartilhada):**
- poller do Mercado no collector (`MERCADO_DO`, rota `/mercado` do collector): **dependência protegida do OW Market Pulse** (Home). Alimenta também o Offshore Agora até o PR 3 e a saúde no Command Center. Não sai no PR 3;
- classes `mk-ancoras`, `mk-ind*`, `var-*`: usadas pelo Offshore Agora;
- classificação editorial "mercado" das notícias (`PALAVRAS_MERCADO*`): é categoria de notícia, não a seção;
- evento `mercado_aberto` no Command Center (histórico).

**Restaurar:** `git revert` do commit deste PR, ou recolocar os trechos acima (commit anterior: `d7ff44a`).
