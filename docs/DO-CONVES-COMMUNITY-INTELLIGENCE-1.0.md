# Do Convés Community 1.0 + Intelligence 1.0 (22–23/12/2026)

Status: **implementado e testado em branch; sem merge e sem deploy** (restrições das missões em vigor).

## 1. O que foi feito

| Fase | Entrega | Estado ao publicar |
|---|---|---|
| 1 | Curtidas (coração, contador real, animação discreta, descurtir), sem cadastro | **ligado** (flag `curtidas`) |
| 1 | Barra de interação: curtir · comentários · compartilhar (WhatsApp, Telegram, Facebook, LinkedIn, copiar link, compartilhamento nativo) · Stories (leva à galeria Stories 2.0 das 5 artes) | ligado |
| 2 | Conversa de Convés: pergunta contextual por episódio, comentários, respostas (1 nível), curtir comentário, editar/excluir o próprio, denunciar, selo "Autor do Convés", ordenar por recentes/relevantes, paginação | **desligado** (flag `comentarios`) até o checklist de autenticação |
| 2 | Moderação no Command Center: pendentes, aprovados, rejeitados, denunciados, ocultos, excluídos; aprovar/rejeitar em lote; ocultar; bloquear conta; resposta oficial do autor; histórico | protegido pela sessão do Command Center |
| 3 + Intelligence | Painel "Do Convés" no Command Center: indicadores, evolução diária, ranking, origem, dispositivo, funil de leitura, tempo ativo, artes, campanhas UTM, comparação 24 h/72 h/7 dias após a publicação, relatório editorial por regras, CSV | protegido |

Não foi alterado: a Home (HTML idêntico, conferido por hash), as notícias automáticas (nada disso aparece nelas), Radar, collector, AdSense, o PR #11.

## 2. Arquitetura (gratuita, sem serviço novo)

- **Durable Object novo `DoConvesComunidade`** (`do-conves/comunidade-do.js`, SQLite, plano Free como os outros 3 DOs; migração `v4-dc-comunidade` no `wrangler.jsonc`). Guarda curtidas, comentários, denúncias, bloqueios, nomes de exibição, perguntas, flags e o histórico de moderação.
  - Por que não tabelas no Supabase: o Worker não tem (e não deve ter) chave privilegiada do Supabase; com só a chave pública, a moderação exigiria políticas RLS de administrador e migrações manuais. No DO, **o navegador nunca acessa o banco**: todas as regras (dono do comentário, moderação, limites) rodam no servidor — isolamento equivalente a RLS, sem expor chave.
  - O Supabase continua sendo **a autenticação** (a mesma conta do Minha Escala): o Worker valida o token em `/auth/v1/user` e usa apenas o `id` da conta e se o e-mail está confirmado. Nenhum dado do Minha Escala (escala, metadados, e-mail) é lido, guardado ou exibido.
- **Intelligence** roda dentro do DO `PageViews` já existente (`do-conves/inteligencia.js`): lê `pageviews_raw` e `events` (já existentes) e mantém **uma** tabela compacta nova, `dc_diario`.
- Lógica em módulos (`do-conves/*.js`) e telas em Static Assets (`public/js/*.js`, CSS em `public/css/do-conves.css`). **worker.js: 1.752.824 B** (produção: 1.752.245 B; +579 B). Para compensar, o script de métricas do artigo saiu do worker.js para `do-conves/scripts.js`. Somado ao PR #11 (+6.734 B), fica em ≈1.759.558 B, abaixo do limite de 1.760.000 B do teste.

### Estrutura de dados

`DoConvesComunidade` (SQLite):

| Tabela | Conteúdo |
|---|---|
| `curtidas(ep, chave, ts)` | chave = `u:<uuid da conta>` ou `s:<id aleatório de sessão>`; PK (ep, chave) impede duplicata |
| `comentarios(id, ep, uid, nome, texto, parent, status, oficial, criado, editado, moderado, tem_link)` | status: pendente, aprovado, rejeitado, oculto, excluido |
| `com_curtidas(cid, chave, ts)` | curtidas de comentários |
| `denuncias(id, cid, chave, motivo, ts, resolvida)` | UNIQUE (cid, chave) |
| `bloqueados(uid, motivo, ts)`, `perfis(uid, nome, ts)`, `perguntas(ep, texto, ts)`, `config(k, v)` | |
| `moderacao_log(id, cid, uid, acao, detalhe, ts)` | histórico de moderação |
| `rl(k, n, exp)`, `rl_sid(ip, ep, d, sid)` | limites de taxa; IP só como hash diário com sal, apagado em até 2 dias |

`PageViews` (novo): `dc_diario(dia, ep, m, v)` com PK (dia, ep, m), `dc_diario_dias(dia, ts, linhas)` e índice `idx_dc_events_path_ts`.

"Migrações": as do Durable Object são automáticas (`CREATE TABLE IF NOT EXISTS` no construtor) e a de classe vai no `wrangler.jsonc`. **Nenhuma migração manual no Supabase.**

## 3. Segurança e privacidade

- Escritas exigem `Origin` do próprio site (CSRF), bloqueiam robôs pelo User-Agent e passam por limites no servidor:
  - curtir: 40/h por IP;
  - curtir anonimamente: 4 ids de sessão por IP, por episódio e por dia;
  - comentar: 5/h e 20/dia por conta;
  - denunciar: 10/h;
  - editar: 20/h.
- Comentar exige conta com **e-mail confirmado**.
- Textos:
  - limites: 3 a 1.500 caracteres; no máximo 2 links;
  - caracteres de controle e de direção (bidi) são removidos;
  - nomes: 2 a 40 caracteres, sem HTML; nomes reservados (Oliver Camacam, OWNews, Do Convés, Moderação) são recusados.
- XSS: o texto é guardado puro e exibido só com `textContent`; o teste confirma que nenhuma API de HTML cru é usada.
- Moderação: aprovação prévia obrigatória.
  - Um comentário editado volta para a fila.
  - O pendente só aparece para o próprio autor, com o aviso "Aguardando moderação — só você vê".
  - O aviso é exatamente "Seu comentário foi enviado e está aguardando moderação.".
- O `uid` de terceiros nunca sai nas respostas públicas; o e-mail nunca é guardado nem exibido.
- Admin: o painel usa a sessão do Command Center (cookie HttpOnly já existente), devolve 401/302 sem ela, envia `noindex` e `X-Frame-Options: DENY`, e o POST exige `Origin`.
- LGPD: o botão "Apagar todos os meus comentários, curtidas e nome de exibição" fica na própria Conversa. `/privacidade` e `/termos-de-uso` ganharam as seções da Conversa de Convés e das curtidas.
- Sem cookies novos, sem fingerprint. O id anônimo é o mesmo `ownews_sid` (localStorage) que o portal já usa.

## 4. Critérios das métricas (Intelligence)

| Termo | Definição |
|---|---|
| Carregamento de página | linha em `pageviews_raw`: a página abriu num navegador real (o script rodou) |
| Visualização | sessão distinta por episódio por dia (recarregar não soma) |
| Sessão | par (id de sessão, dia em Brasília) |
| Visitante único estimado | id de sessão distinto no período (é um navegador, não uma pessoa: dois aparelhos contam 2 vezes; limpar o navegador gera outro id) |
| Visitante recorrente estimado | id que voltou ao Do Convés em 2 ou mais dias do período |
| Tempo ativo | só conta com a aba visível **e** interação (rolar, tocar, teclar, mover) nos últimos 45 s. Marcos: 15 s, 30 s, 1, 2, 5 e 10 min |
| Rolagem | 25, 50, 75, 90 e 100% do texto. **Não é prova de leitura** |
| Leitura engajada | ≥ 30 s ativos **e** ≥ 50% do texto |
| Conclusão estimada | fim do texto **e** tempo ativo ≥ 40% do tempo esperado (palavras ÷ 230/min), mínimo de 45 s. Rolar direto até o fim não conta (testado) |
| Intenção de compartilhamento | clique num botão de rede; o navegador **não** confirma o envio |
| Compartilhamento confirmado | **não verificável** na web. "Folha nativa concluída" = o leitor escolheu um destino no sistema, sem garantia de publicação |
| Download de arte | PNG baixado (por arte 1–5), ZIP ou cópia de link. Não prova publicação |
| Tráfego interno | navegador com o Command Center aberto ou automatizado. Fica fora de todas as métricas e é registrado à parte (`dc_interno_view`, a partir desta versão) |

Outros critérios:
- Datas em horário de Brasília (UTC−3).
- Amostra com menos de 30 visualizações é sinalizada como pequena.
- Visitantes únicos diários nunca são somados entre dias.
- Períodos sem coleta aparecem hachurados no gráfico; não são estimados.

### Eventos

Os eventos existentes foram validados antes de criar novos. Os de arte mudaram só pelo sufixo do número: `do_conves_story_download_aN`, `_share_aN` e `_share_ok_aN`. O painel soma os antigos, sem número, como "antes desta versão".

Novos eventos:
- `dc_ativo_*`, `dc_leitura_90`, `dc_leitura_engajada`, `dc_conclusao_estimada`;
- `dc_utm_<canal>_<peça>`;
- `dc_share_intencao_<canal>`, `dc_share_copiado`, `dc_share_nativo_concluido`;
- `dc_curtir`/`dc_descurtir`, `dc_comentario_*`, `dc_interno_view`.

### Histórico além de 65 dias

O alarme horário do PageViews consolida os dias completos **antes** da limpeza de 65 dias:
- a consolidação é idempotente (apaga e regrava o dia; rodar 2 vezes não duplica nada, testado);
- os 3 últimos dias são recalculados;
- a exportação CSV inclui os dias consolidados sem registros.

### Campanhas UTM

Formato: `utm_source=<canal>&utm_medium=social|mensageiro&utm_campaign=do_conves_epNN&utm_content=link|arte_1…arte_5`.

Canais:
- `instagram_offshoreworks`, `instagram_ownews`, `instagram_oliver`;
- `whatsapp`, `telegram`, `facebook`, `linkedin`.

A página registra a campanha e remove os parâmetros da barra de endereço. A URL canônica continua sem parâmetros.

## 5. Custos e limites do plano gratuito

- Workers Free: 100 mil requisições/dia. Cada leitura do editorial faz +1 GET de estado (e +1 de comentários, só quando a Conversa estiver ligada e o leitor chegar perto dela), além de alguns eventos que já existiam.
- Durable Objects Free (backend SQLite): requisições e linhas lidas/gravadas têm cota diária (confira os valores atuais no painel da Cloudflare: Workers & Pages → Durable Objects).
  - O painel lê só as linhas do Do Convés (consulta por índice `path`, verificada com `EXPLAIN QUERY PLAN`).
  - A consolidação grava algumas dezenas de linhas por dia.
  - O primeiro uso cria o índice `idx_dc_events_path_ts` na tabela `events` (gravação única, proporcional ao tamanho da tabela).
- Armazenamento: comentários e curtidas são texto curto (KB); `dc_diario` ≈ 30–60 linhas por dia.
- Riscos e alternativas gratuitas:
  - um ataque de curtidas esbarra nos limites por IP;
  - se o volume crescer muito, a alternativa gratuita é cachear `/api/dc/estado` por 30–60 s na borda.
- Nenhum plano foi alterado e nenhum serviço foi contratado.

## 6. Ativação gradual e rollback

1. Merge e deploy (exigem a sua autorização). A curtida e a barra já entram ligadas; a Conversa de Convés, desligada.
2. **Checklist de autenticação**, numa conta de teste sua e não em produção automatizada:
   - cadastro;
   - e-mail de confirmação chega (remetente via Resend/SMTP do Supabase);
   - login;
   - recuperação de senha;
   - sessão persiste entre páginas;
   - a escala da conta não aparece na conversa.

   Verificado daqui, só leitura: o Supabase exige confirmação de e-mail (`mailer_autoconfirm: false`), cadastro por e-mail habilitado, login anônimo desligado. **Não deu para verificar daqui** se o SMTP do Supabase usa a Resend nem se os e-mails chegam (é preciso o painel do Supabase).
3. Command Center → Do Convés → "Ativação e histórico" → ligar "Conversa de Convés". Efeito imediato, sem deploy.

Rollback:
- desligar a flag no painel (imediato);
- ou `git revert` do merge: o DO fica órfão e inofensivo; **não** remova a migração `v4` do `wrangler.jsonc` depois de publicada;
- a flag `curtidas` também pode ser desligada sozinha.

## 7. Testes

- `tests/do_conves_comunidade_test.mjs` (35 testes; DOs reais sobre SQLite em memória):
  - curtir/descurtir, persistência, duplicatas, anônimo→conta, anti-abuso e limites;
  - flag, pendente nunca público, aprovação, profundidade de respostas, edição volta para a fila;
  - denúncias, selo do autor, bloqueio, LGPD;
  - Origin/robô, 401/403 de conta, XSS, validação, admin sem sessão;
  - hashes dos assets;
  - consolidação idempotente, horário de Brasília, únicos não somados, histórico após a limpeza, CSV, tráfego interno separado.
- `tests/playwright_comunidade.js` (44 verificações, Chromium real em iPhone 13 e desktop, temas escuro e claro):
  - curtir, persistir e descurtir; alvo de toque de 44 px; sem "0"; canonical e Open Graph; links de compartilhamento; botão Stories;
  - fluxo completo de comentário com conta simulada, mensagem de moderação, XSS e pendente invisível para outro leitor;
  - aprovado público com selo; sem rolagem horizontal;
  - UTM e limpeza da URL; tempo ativo parado; engajada; conclusão; rolagem rápida sem conclusão; tráfego interno;
  - painel protegido, relatório, gerador UTM, CSV; eventos chegam ao PageViews real e ao painel.
- Regressão:
  - `tests/run_all.sh`: todos os testes + production_guard 106/106;
  - `tests/playwright_stories.js`: 281/281 (7 episódios, 5 artes, 3 perfis).

## 8. Pendências e limitações

- Checklist de autenticação e e-mails (item 6.2) antes de ligar os comentários.
- Os 5 episódios mais antigos foram publicados antes da coleta própria cobrir 24/72 h: aparecem como "indisponível" na comparação pós-publicação (sem estimar).
- O limite atual do PageViews é de 20 eventos/min por sessão. Uma leitura normal fica abaixo dele; rajadas acima disso são descartadas (comportamento anterior, mantido).
- Aprovação automática para usuários confiáveis: só a flag existe (desligada); a regra fica para depois.
- Excluir a Conta OW não apaga automaticamente os dados da Conversa (a exclusão de conta roda no Supabase). O usuário usa o botão da Conversa antes, ou pede pelo contato. Integrar isso exige acesso ao fluxo de exclusão.
