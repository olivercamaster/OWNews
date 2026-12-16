# OWNews — Auditoria AdSense / conteúdo de baixo valor (16/12/2026)

Medido nos dados reais: sitemaps servidos por ownews.com.br, tabela `articles` do Supabase (leitura com a chave
pública do site) e a regra de indexação do próprio `producao-ownews-git/worker.js` executada sobre esses dados.
A reprodução local da regra bate 100% com o sitemap de produção (295 = 295, mesmo conjunto de IDs).

## 1. Inventário (antes das correções desta auditoria)

| Grupo | No catálogo / banco | Indexável (sitemap) | Classe interna |
|---|---|---|---|
| Notícias | 975 publicadas | 295 | B/C (ver abaixo); 680 já em noindex,follow |
| Radar Offshore `/radar-offshore` (dados ANP: unidades, campos, operadores) | — | 154 | A |
| Radar fichas `/radar/<slug>` | 73 | 44 (+ índice) | B (29 fichas curtas já fora) |
| Funções `/funcoes/<slug>` | 58 | 36 (+ índice) | B (22 já fora: < 900 caracteres ou < 5 pilares) |
| Explica | 17 | 17 (+ índice) | A |
| Guias | 13 + índice | 14 | A |
| Aviação offshore | 4 aeronaves + 2 índices | 6 | B |
| Carreiras | 4 | 4 | B |
| Ferramentas (Minha Escala, Meus Certificados, Checklist, Aeroportos, Mercado, Offshore Agora, Quiz, Central) | — | 9 | A |
| Institucionais (Sobre, Contato, Privacidade, Política Editorial, Correções, Termos, OWBuddy, Comece aqui, Glossário, Certificados, Vagas, Empresas, Agenda) | — | 13 | institucional |
| Empresas `/empresas/<slug>` | 30 | 0 | D (stubs, noindex — correto) |
| Agenda `/agenda/<slug>` | 9 | 0 | D (sem descrição própria, noindex — correto) |
| Salários | — | 0 | fora do ar, noindex — correto |
| Do Convés | 1 editorial | 0 em produção | A — **não publicado ainda** (deploy pendente) |
| **Total** | | **595** | |

Notícias por motivo de exclusão (680): material insuficiente 134 (buddy_source=insuficiente), duplicada pelo collector 65,
fora de escopo 21+, internacional sem ligação com o Brasil, tema vizinho ao offshore (varejo, biometano, tarifas, portos,
agenda), editorial incompleto 7. O filtro por escopo/fonte/tipo está funcionando: amostras de produção conferidas saem com
`noindex,follow` e as indexáveis sem meta robots.

Classificação das notícias indexáveis: nenhuma das 288 tem contexto próprio registrado (Radar, histórico, documento
primário) porque o pipeline v2 está desligado (`PIPELINE_V2_ATIVO = false`, desde 03/11 "até o teste com pautas reais").
Elas são redação própria com checagens de fidelidade sobre fonte única → classe **C** (derivado útil). Não foram
desindexadas em massa: a regra já exige texto próprio, escopo offshore e ligação com o Brasil.

## 2. Duplicatas por FATO (confirmadas por leitura, não por título)

A auditoria externa citou Albacora/P-25/P-31 e Constellation/Foresea. Ambas confirmadas. Uma varredura das 295
indexáveis (janela de 5 dias, sobreposição de vocabulário + números em comum, seguida de leitura) achou mais 6.
Sequências de um mesmo processo (pré-edital → edital → adiamento → resultado de leilão) são fatos diferentes e ficaram.

| duplicate_url | canonical_url | motivo | ação |
|---|---|---|---|
| /noticia?id=4c8c7dd7-7154-43a5-a4f8-e87d6966a352 (PetroNotícias) | /noticia?id=8a7af7a0-8834-42aa-892c-da4d4239a3ce (Eixos) | Retomada de Albacora com P-25/P-31; a duplicata diz "após a conclusão da venda do ativo em 2022" — as outras dizem que a venda foi abandonada | 301 + fora do índice |
| /noticia?id=8a06ba81-f0ba-439c-94d0-45c162dd4c42 (OE Digital) | idem Eixos | mesmo fato; já marcada `duplicada` pelo collector | 301 |
| /noticia?id=5f1c0e8a-95cb-40ac-afa9-0fe19b919d50 (Eixos) | /noticia?id=e8b4014c-57c0-4f99-9e01-1175842ed825 (World Oil) | Fusão Constellation/Foresea; canônica tem relação de troca, frota, CEO, sinergias, Cade | 301 |
| /noticia?id=f029a595-2a4a-4319-9b08-cd3894210a10 (PetroNotícias) | /noticia?id=7942ee2f-3455-4d16-bde0-607345f9105e (MegaWhat) | ExxonMobil no 11º Leilão Spot (Búzios); duplicata diz "25 de outubro" (foi novembro) | 301 |
| /noticia?id=9b79c9ec-bdfa-491d-a857-001b0e82d22e (PetroNotícias) | /noticia?id=d4c6d9ea-4cf1-4c43-8769-c34496fe049a (Eixos) | Equinor+Galp arrematam Rodocrosita; canônica também cobre Rubi | 301 |
| /noticia?id=13a1147e-249a-44c8-8b19-172b0c706471 (Eixos) | /noticia?id=a7fb4ca3-cc05-47b6-9cb4-4ad06262904c (MegaWhat) | Estimativa da EPE de > 1 tri m³ de gás em Pelotas | 301 |
| /noticia?id=997c14fa-18f5-4ed0-9b59-ad2dbc5decdf (Portos e Navios) | /noticia?id=ea68f9ad-c14f-40b9-a622-15b31f7a3f74 (Agência Brasil) | 3ª descoberta no poço Morpho (FZA-M-59); duplicata diz "abandono da sonda" (é do poço) | 301 |
| /noticia?id=5b5e64f9-8a60-4a55-88f5-92aedc3b6b72 (Eixos) | /noticia?id=5327d7e4-4320-420b-953a-c32c09fbc26c (ANP) | ANP aprova estudos do bloco Oeste de Jubarte; canônica é a fonte primária | 301 |
| /noticia?id=f83ad146-14e8-44bf-9773-f217b1393de0 (PetroNotícias) | /noticia?id=d2778353-34e2-4e80-8bd7-bc7517f9bb5e (Eixos) | Chambriard sobre o gas release, mesma coletiva | 301 |

Implementação: `DUPLICATAS_CONFIRMADAS` em `producao-ownews-git/worker.js` (301 na rota `/noticia`, fora de
`noticiaNoIndice` → fora dos sitemaps, fora da Home pelo servidor). Nada foi apagado do banco.

Resíduo conhecido: o JavaScript da Home no navegador relê as 40 últimas do Supabase e não conhece esse mapa; uma
duplicata recente pode aparecer numa lista da Home até sair da janela, e o clique leva à canônica pelo 301.

## 3. Collector — dedupe por evento

Funciona (65 notas marcadas `duplicada`), mas a regra Buddy ≥ 0,6 ou (Buddy ≥ 0,4 e corpo ≥ 0,4) deixou passar os 8
pares acima (Buddy 0,26–0,59, corpo 0,17–0,61). Melhoria aplicada (`mesmoEventoRedigido`): também é gêmea quando
Buddy ≥ 0,4 e há ≥ 2 âncoras factuais em comum (números específicos, códigos P-xx / FZA-M-59), ou Buddy ≥ 0,25 com
título ≥ 0,5 e ≥ 2 âncoras. Calibrada em 307 pares do acervo: pega 3 dos 8 pares reais e não gerou falso positivo.
Afrouxar só o limiar (0,38/0,38) foi testado e descartado (casava Rubi × Cruzeiro, blocos diferentes do mesmo leilão).
Os 5 pares restantes não têm sinal automático seguro; ficam no mapa manual. Teste: `tests/dedupe_evento_test.mjs`.

## 4. Quality gate — impacto

Contradição corrigida: o prompt mandava devolver impacto "" sem consequência concreta, mas `validarMateriaOWNews`
reprovava o vazio (`impacto:vazio`) e `classificarIndexacaoNoticia` exigia impacto para indexar — só passava a nota
que inventava impacto. Agora o impacto é opcional nos dois Workers (bloco de paridade idêntico); impacto presente
continua passando pelo gate inteiro (especulativo, clichê, número sem fonte, "não afeta o offshore" → reprova).
A página já só renderiza "O que isso impacta" quando o campo existe. Política Editorial atualizada nos 4 trechos.

## 5. Transparência — "equipe"

Funcionamento real verificado: os 274 commits de `owbuddy/dev` desde setembro vêm de uma única conta humana (Oliver
Camacam), escritos com assistentes de IA; o monitoramento é automático (`/saude`, alerta de fonte parada); auditorias
do acervo são pontuais (sessões como esta), não rotina de amostragem. Não há equipe. Corrigidos: "Somos uma equipe
pequena" (/sobre), "a equipe acompanha os indicadores… audita amostras" e "operado por uma equipe pequena" e
"tratadas pela equipe" (/politica-editorial), "Nossa equipe editorial analisará" (/agenda/submeter); "Quem faz" agora
diz que as notícias são Redação OWNews e o Do Convés é do autor.

## 6. PIPELINE V2 — CANDIDATO FUTURO (não ativado)

Simulação controlada, só leitura, com a função real `montarPacoteContexto` sobre as 40 últimas notas publicadas
(API de contexto do Radar em produção + acervo do Supabase). A redação com contexto (Workers AI) e o documento
primário (download do site da fonte) não rodam fora do Worker: só `/admin/simular-pauta` mede essa parte.

| Medida | Resultado |
|---|---|
| Pautas com algum contexto | 4 de 40 (10%) |
| Entidades do Radar corretamente citadas na matéria | 5 de 5 |
| Itens de histórico | 7, dos quais 3 a ≤ 3 dias da pauta |

Riscos encontrados (bloqueiam a ativação):
1. Número conflitante: "Búzios ultrapassa 1,3 milhão de barris/dia" recebe do Radar "289,3 mil barris/dia em outubro"
   (recorte ANP diferente). Lado a lado, confunde o leitor.
2. Mesmo fato como "cobertura anterior": a pauta Albacora (PetroNotícias) recebe a nota do Eixos de 1 dia antes sobre o
   mesmo fato → "o OWNews noticiou que…" repetiria a notícia.
3. Histórico fraco: para Búzios entram leilão de cargas e sísmica 4D — mesma entidade, sem relação com o fato; convida
   a enchimento.

Antes de ligar: excluir do histórico o que `mesmoEventoRedigido` considera o mesmo fato e o que tem < 7 dias; não
oferecer dado do Radar cuja métrica conflite com número da própria pauta; exigir relação de fato (não só de entidade)
para o histórico; e então rodar `/admin/simular-pauta` em ≥ 20 pautas comparando com e sem contexto (fidelidade,
repetição, texto genérico, tamanho, impacto inventado). `PIPELINE_V2_ATIVO` continua `false`.

## 7. Pendências humanas / próximos passos

- **Deploy**: `ownews-git` (Do Convés, Redação OWNews e estas correções) e `shrill-pond-a915` (dedupe e impacto).
  Diagnóstico da integração Git da Cloudflare (Workers Builds): existe só para `ownews-git`, roda a cada push e
  **falhou em todos os commits desde pelo menos 09/12** (2762166, 42affaf, aff3d0c, 7535a31 e o PR #1); produção
  ainda é a versão publicada à mão antes do VPS cair (tem OE Digital, não tem Do Convés). `wrangler deploy --dry-run`
  na raiz do repositório monta o stub antigo `worker.js` de 24 KB sem nenhum binding; em `producao-ownews-git/` monta
  o portal real (1.604 KiB, Durable Objects PRESENCA/PAGEVIEWS/PESQUISA, KV, AI, RADAR, assets). Causa provável: a
  integração builda na raiz, e a Cloudflare recusa um deploy que apagaria os Durable Objects. Correção: no painel,
  Root directory = `producao-ownews-git`. O collector `shrill-pond-a915` não tem integração Git.
- **Pipeline v2 (contexto verificável)**: rodar `/admin/simular-pauta` com pautas reais e, aprovado, ligar
  `PIPELINE_V2_ATIVO`. É o que transformaria notícias C em B com contexto verificável.
- **EMAIL_EDITORIAL**: segue vazio; o texto público só aparece quando houver valor. Não foi inventado.
- **Política Editorial**: trechos sobre "equipe" corrigidos (seção 5).
- Dois Radares (`/radar/<slug>` ficha da embarcação e `/radar-offshore/unidades/<slug>` produção ANP) têm 4 slugs em
  comum, com conteúdo complementar e canonical própria; avaliar ligação/consolidação numa missão própria.
