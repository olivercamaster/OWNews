# OWNews Release Control 1.0 — 23/12/2026

Publicação controlada do Quality First 1.0 (PR #11), do Radar por jazida, da triagem do coletor e do
Do Convés Community + Intelligence 1.0 (PR #14). Comentários (Conversa de Convés) **continuam desligados**.

## 1. Estado de partida (verificado em 23/12)

| Serviço | Em produção | Origem confirmada |
|---|---|---|
| Portal `ownews-git` | versão `e9a12b2a` (22/12 20:53) | `owbuddy/dev` 567527b (episódio 07) |
| Radar `ownews-radar` | versão `141f748c` (28/11) | 05f8817 — depois disso só mudou script de ingestão (d4f182d), nada do worker |
| Coletor `shrill-pond-a915` | versão `15e17207` (19/12) | 04c6cdb, contido em `owbuddy/dev`, sem mudança posterior |

- As configurações vivas (bindings, KV, DOs, crons, compatibility_date) batem com os `wrangler.jsonc` do repositório.
  Nenhum deploy sobrescreve algo feito fora do Git.
- PR #11 já contém a produção atual.
- O merge PR #11 + PR #14 sobre a produção não teve conflito (branch local `rc1-integracao`).

## 2. Testes sobre o código integrado (produção + PR #11 + PR #14)

| Suíte | Resultado |
|---|---|
| `producao-ownews-git/tests/run_all.sh` (inclui o production guard) | todos passaram · guard 106/106 |
| `do_conves_comunidade_test.mjs` | 41/41 |
| `playwright_comunidade.js` (iPhone 13 e desktop, claro e escuro, rede lenta e sem sinal) | 48/48 |
| `playwright_stories.js` (7 episódios × 5 artes, PNG e ZIP) | 281/281 |
| `ownews-radar/tests/radar_test.mjs` | 37/37 |
| `shrill-pond-a915-fix/tests/*_test.mjs` | todos passaram |
| Radar novo × snapshot REAL de produção (KV lido, sem escrita) | Búzios 1,11 milhão · Atapu 121,0 mil · Sépia 150,6 mil · Itapu 148,8 mil bbl/d (= soma CO + ECO da ANP, out/2026); Mero inalterado; mesmas rotas e status do Radar atual |

`shrill-pond-a915-fix/tests/medir_subrequests.mjs` não é teste: é a ferramenta manual de medição, que exige argumentos e rede. Falha igual na produção.

## 3. Ordem de publicação (com 1 ajuste documentado)

1. **Radar** (`wrangler deploy` manual).
   - Vem ANTES do PR #11 porque o PR #11 publica, em 19 notícias, a nota de correção "o Radar agora exibe o total".
   - Publicar o portal antes deixaria no ar uma afirmação ainda falsa.
   - O Radar não depende do portal: o contexto `/api/contexto` tem o mesmo formato.
2. **PR #11** (merge em `owbuddy/dev` → Workers Builds roda `tests/run_all.sh` e `wrangler deploy`).
   - Antes do merge: trocar a data da nota `radar-jazidas-compartilhadas` (`'2026-12-21'`) pelo dia real do deploy.
3. **Coletor** (`wrangler deploy` manual a partir de `shrill-pond-a915-fix`).
   - Independe dos outros: tem a própria cópia da triagem.
   - Se falhar, os passos 2 e 4 seguem.
4. **PR #14** (merge em `owbuddy/dev` depois do PR #11).
   - O `wrangler deploy` do build aplica a migração `v4-dc-comunidade`, que só cria a classe nova e não mexe nas outras.
   - Curtidas ligadas, comentários desligados.
5. **Smoke tests após cada etapa:** `smoke_prod.js base|qf1|comunidade`.
   - Somente leitura; bloqueia `/api/*` e analytics.
   - Não curte nem comenta.
   - Linha de base antes de tudo: **42/42**.

Se uma etapa falhar, só as dependentes param: o PR #11 depende do Radar, e o PR #14 do PR #11 (pela ordem do Git). O coletor é independente.

## 4. Rollback

| Serviço | Voltar para | Como |
|---|---|---|
| Radar | `141f748c` | `wrangler rollback 141f748c…` (instantâneo; o snapshot não muda) |
| Portal | `e9a12b2a` (antes do PR #11) ou a versão pós-PR #11 | `wrangler rollback <versão>` ou `git revert -m 1 <merge>` |
| Coletor | `15e17207` | `wrangler rollback 15e17207…` |
| Comunidade | — | Flags no Command Center → Do Convés → Ativação (imediato, sem deploy) |

**Nunca** remover a migração `v4-dc-comunidade` do `wrangler.jsonc` depois de publicada. Um rollback de versão do portal mantém o DO, que fica só sem uso.

## 5. Tamanho do Worker — investigação

- **Origem do limite interno.** `tests/worker_size_test.js` (20/10/2026) exige `worker.js ≤ 1.760.000 B`, ou seja, "12% de margem abaixo do guard de 2 MB". O guard (`production_guard.py`) exige `< 2.000.000 B`, rotulado "limite Cloudflare".
- **Limite real da Cloudflare hoje.**
  - 64 MiB **não comprimido**, no plano Free e no Paid.
  - O antigo limite de 3 MB comprimido do Free foi removido em 04/09/2026 (changelog oficial). Não existe mais limite comprimido.
  - O que importa na prática é o **startup** (1 s para executar o escopo global).
- **Medições sobre o código integrado:**

| | Produção atual | Integrado |
|---|---|---|
| `worker.js` | 1.752.245 B | 1.759.169 B (831 B abaixo do limite interno) |
| Bundle enviado (`wrangler deploy --dry-run`, todos os módulos) | 1.630,18 KiB | 1.708,97 KiB = 2,6% de 64 MiB |
| gzip | 430,03 KiB | 456,48 KiB |
| Startup local (`wrangler check startup`) | 16,4 ms ativos | 17,2 ms ativos (limite 1.000 ms) |

- **Conclusão.**
  - O risco real é baixo.
  - O limite de 1,76 MB não é da Cloudflare; ele serve de **freio de crescimento do arquivo monolítico**, e isso continua útil: obriga as funções novas a irem para módulos, como `do-conves/`.
  - Não foi aumentado.
- **Modularização possível sem mudar comportamento** (blocos de dados puros, ~262 KB):
  - `UNIDADES_RADAR` 104,6 KB
  - `SONDA_FUNCAO_EXTRA` 49,7 KB
  - `EXPLICA_ARTIGOS` 37,9 KB
  - `FUNCOES_OFFSHORE` 31,6 KB
  - `GLOSSARIO_TERMOS` 25,0 KB
  - `DADOS_SALARIO` 13,9 KB
- **Duplicação** detectável por linhas longas repetidas: ~10,9 KB (41 linhas). Fica para depois: não vale o risco agora.
- **Proposta de margem sustentável (Release Control 1.1, fora desta publicação):**
  1. Mover os 6 blocos de dados para `dados/*.js`, um por commit, com os testes atuais. `worker.js` cai para cerca de 1,50 MB: 260 KB de folga sob o mesmo 1,76 MB, cerca de 15%.
  2. Acrescentar um teste de orçamento do **bundle total**: até 3 MB, cerca de 4,7% de 64 MiB, o que cobre módulos novos que o teste atual não vê. Acrescentar também o startup ≤ 100 ms no `wrangler check startup`.
  3. Regra para missões futuras: função nova entra em módulo; `worker.js` só recebe a ligação.

## 6. Segurança e privacidade (revisão do PR #14)

- **Exclusão integrada da Conta OW.** `/api/conta/excluir` → `dcExcluirConta`, em três passos:
  1. Valida o token no Supabase, sem cache.
  2. Apaga a Conversa de Convés dessa conta: comentários (anonimizados como "Conta removida"), curtidas com conta, nome de exibição, denúncias, bloqueio e id no histórico de moderação.
  3. Só então pede ao coletor a exclusão da conta.
  - Se o passo 2 falhar, a conta **não** é excluída (503, "tente de novo"), e nada fica órfão.
  - `/excluir-conta`, `/privacidade` e a própria Conversa explicam isso ao usuário.
  - Curtidas sem conta ficam só com o id aleatório do navegador, que não identifica ninguém.
- **Tokens Supabase.**
  - O Worker consulta `/auth/v1/user` (assinatura, expiração e revogação atestadas pelo Supabase).
  - O cache por isolate passou a respeitar o `exp` do próprio token: máximo 60 s, nunca além do vencimento; token vencido não entra no cache.
  - Usa só `id` e `email_confirmed_at`.
  - Nenhuma chave privilegiada no portal; ela continua só no coletor.
- **Administração.**
  - Toda rota `/command-center/do-conves` e `/api/cc/dc/*` exige a sessão do Command Center (cookie HttpOnly e Secure, assinado).
  - Sem sessão: 302/401.
  - POST exige Origin; `X-Frame-Options: DENY`; noindex.
- **Spam e automação.** Origin e User-Agent são só filtros de ruído, não autenticação. A proteção real:
  - comentar exige conta com e-mail confirmado;
  - pré-moderação obrigatória: nada aparece sem aprovação;
  - limites por conta (5/h e 20/dia) e bloqueio de conta;
  - denúncia não esconde nada sozinha;
  - curtidas: limites em camadas (abaixo).
- **Integridade dos contadores.**
  - 1 curtida por (episódio, conta) ou por (episódio, id anônimo), garantido pela chave primária no banco.
  - Ao logar, a curtida anônima migra sem duplicar.
  - Contagem sempre `COUNT(*)` real.
  - Nada é exibido com zero ("Curtir").
- **Migração.** `v4-dc-comunidade` só cria a classe nova, sem renomear nem apagar nenhuma classe existente. As tabelas nascem com `CREATE TABLE IF NOT EXISTS`.
- **Flags independentes:**
  - `curtidas`;
  - `comentarios` (exibir e enviar; **desligado**);
  - `novosComentarios`: chave de emergência que pausa envios e edições numa onda de spam, mantendo à vista o que já foi aprovado;
  - `autoAprovarConfiaveis`: desligada e travada no painel.

## 7. Público offshore — rede compartilhada

A bordo, dezenas ou centenas de pessoas saem pelo mesmo IP público. Limites antes × depois:

| | Antes | Depois |
|---|---|---|
| Ids anônimos curtindo o mesmo episódio pela mesma rede/dia | 4 (o 5º trabalhador era barrado) | 80; acima disso a tela oferece curtir com a Conta OW, sem teto de rede |
| Ações de curtir | 40/h **por IP** | 30/h por pessoa (conta ou id) + teto de 900/h por rede (anti-enxurrada) |
| Curtir comentário | 80/h por IP | 60/h por pessoa + 1.500/h por rede |
| Denunciar | 10/h por IP | 10/h por pessoa + 300/h por rede |
| Comentar e editar | por conta | por conta (nunca por IP) |
| Descurtir | contava no limite | nunca esbarra no teto da rede |

- O IP só entra como hash diário (com segredo), apagado em até 2 dias. Sem fingerprinting.
- **Rede lenta e instável** (teste com 900 ms de latência e 48 KB/s, e queda total):
  - o texto abre antes de tudo;
  - na abertura há **uma** chamada da comunidade (`/api/dc/estado`); a Conversa só carrega perto dela;
  - toda chamada tem prazo (15 a 20 s), então o botão nunca trava;
  - sem sinal, a curtida é desfeita na tela com o aviso "Sem conexão";
  - não há novas tentativas automáticas;
  - erro de rede ao renovar o token não derruba a sessão (só 400/401 do Supabase).

## 8. Autenticação e Resend — situação

- Verificado (somente leitura, configuração pública do Supabase Auth):
  - cadastro por e-mail ligado;
  - **confirmação de e-mail obrigatória** (`mailer_autoconfirm: false`);
  - login anônimo desligado.
- **Não verificável daqui:**
  - se o SMTP do Supabase usa a Resend;
  - a reputação e entrega dos e-mails;
  - os registros DNS da Resend (o token disponível não tem leitura de DNS).
  - Esses pontos são o objeto do checklist abaixo.

### Checklist para o Oliver (com uma conta de teste sua; nenhuma senha passa pelo chat)

1. **Cadastro.** Em `ownews.com.br/minha-escala` → Criar conta, com um e-mail seu que ainda não tenha conta.
2. **E-mail.** Chega em até 5 min? Olhe também spam e promoções. Remetente e domínio são os do OWNews/Resend? O link aponta para ownews.com.br?
3. **Confirmação.** Clicar no link abre o site já confirmado. Antes de confirmar, o login deve ser recusado.
4. **Login.** Entrar, sair e entrar de novo.
5. **Recuperação de senha.** "Esqueci minha senha" → o e-mail chega → trocar a senha → entrar com a nova (a antiga não entra).
6. **Persistência.** Fechar o navegador, voltar depois de 1 h (o token renova sozinho) e continuar logado. Abrir um episódio do Do Convés logado.
7. **Minha Escala.** A escala da conta de teste continua lá depois de sair e entrar.
8. **Isolamento.** Numa janela anônima, sem login, o episódio não mostra nada da conta (nome, e-mail, escala). No Command Center → Do Convés, nenhum e-mail aparece.
9. **Exclusão.** Em `/excluir-conta`, excluir a conta de teste → mensagem de sucesso → o login com ela é recusado.
10. **Só depois de 1 a 9 OK:** Command Center → DO CONVÉS ↗ → Ativação → ligar "Conversa de Convés". Faça um comentário de teste, aprove, veja publicado e exclua.

## 9. Custos (plano gratuito)

- Sem serviço novo, sem mudança de plano.
- Worker: +1 requisição por leitura de episódio (`/api/dc/estado`) e +1 quando a Conversa está ligada e o leitor chega perto dela.
- Durable Objects:
  - um objeto `DoConvesComunidade` (SQLite, Free);
  - consultas do painel por índice, lendo só as linhas do Do Convés;
  - consolidação diária de algumas dezenas de linhas.
- Monitorar no painel da Cloudflare: Workers & Pages → `ownews-git` → Métricas (requisições/dia, limite Free de 100 mil) e Durable Objects (requisições e armazenamento).
