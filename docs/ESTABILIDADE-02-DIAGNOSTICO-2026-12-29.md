# Estabilidade 02: diagnóstico e proposta (29/12/2026)

Só diagnóstico. Nenhum código desta etapa foi alterado ou publicado.
Base: produção 27e9256 (versão 50187a8a), cache de borda do PR #23.

## 1. Sitemap: por que a geração a frio custa caro
`gerarSitemap()`:
1. monta as rotas fixas, Funções, Radar, Empresas, Do Convés, Explica, Agenda e Aviação a partir dos dados em memória (barato);
2. **baixa do Supabase as 1.000 matérias mais recentes com o texto completo** (`select=id,title,published_at,summary,content,buddy_summary,why_it_matters,…&limit=1000`);
3. para cada matéria roda `resolverCamadaEditorial()` e `noticiaNoIndice()`, para saber se ela entra no índice.

Medido hoje:
- a resposta do Supabase tem **1,85 MB de JSON** (0,68 s);
- o parse e a camada editorial de 1.000 matérias explicam os ~1,9 s do MISS e o único 503 por CPU após o deploy de 28/12.

**Achado extra (bug de cobertura):**
- o banco tem **1.052** matérias publicadas;
- com `limit=1000`, as **52 mais antigas não entram no sitemap**, mesmo indexáveis.
- Hoje não é grave (são as mais antigas), mas cresce todo dia.

### Proposta
| Opção | O que faz | Custo | Risco |
|---|---|---|---|
| **A (recomendada)** | Gerar o sitemap fora do caminho do visitante e servir pronto. Um cron horário no `ownews-git` grava o XML em KV (já existe `PERGUNTE_IA_KV`). `/sitemap.xml` lê do KV (uma leitura, sem Supabase, sem CPU); se o KV estiver vazio, gera como hoje. | 1 cron (a conta usa **4 de 5** no plano Free); 24 escritas de KV/dia (limite Free: 1.000/dia) | Baixo; é o único cron livre da conta, e a decisão é do Oliver |
| B | Stale-while-revalidate: cache de 6 h na borda e, passados 30 min, regenera em segundo plano (`ctx.waitUntil`) e devolve o antigo na hora | Nenhum serviço novo | O cache é por servidor da Cloudflare: cada região ainda paga uma geração a frio |
| C | Reduzir o payload: paginar (`Range`) para cobrir as 1.052+ e pedir só as colunas necessárias | — | Exige reescrever com cuidado o teste "thin" da camada editorial, que hoje compara `content` com `summary`, para não mudar o que é indexável |

**Recomendação:**
- **A + correção da cobertura (paginação)**;
- C depois, num PR próprio, comparando a lista de URLs antes e depois.

## 2. Chaves de cache
Hoje (`chaveCacheBorda`):
- tira só os parâmetros de campanha (`utm_*`, `fbclid`, `gclid`, …);
- **qualquer outro parâmetro** (`?x=1`, `?v=2`, `?ownews_interno=1`) cria outra chave e **pula o cache**, gerando a página do zero.
- Um robô ou um link com parâmetros aleatórios anula a proteção de CPU.

Parâmetros que as rotas em cache usam no **servidor** (conferido no código):
| Rota | Parâmetros funcionais |
|---|---|
| `/noticia` | `id` |
| `/do-conves` | `ordem` |
| `/noticias`, `/vagas`, `/do-conves/<slug>`, `/api/buddy/feed`, `/` | nenhum |

O HTML dessas rotas não depende de outros parâmetros. Filtros feitos pelo navegador (JS lendo `location.search`) continuam funcionando, porque a página é a mesma.

**Proposta:** chave = caminho + **só** os parâmetros da lista da rota, em ordem alfabética.
- Tudo o mais é ignorado na chave.
- A resposta ao visitante não muda, e a URL do navegador continua igual.
- Teste: para cada rota, a mesma página com parâmetros aleatórios dá HIT, e `id`/`ordem` diferentes dão chaves diferentes.

## 3. Invalidação após publicação
Hoje:
- o deploy não limpa o `caches.default`;
- um capítulo novo aparece na hora na própria página (antes ela dava 404, e 404 não entra no cache);
- `/do-conves`, a Home e o "próximo" do capítulo anterior levam **até 5 min** (o TTL), por servidor da Cloudflare.

**Proposta (versionamento, sem API de purge):**
- incluir na chave de cache uma **versão de conteúdo** gerada no build: hash da lista de capítulos (`do-conves/episodios/index.js`: slug + data);
- capítulo novo → versão nova → chave nova → todas as páginas do Do Convés e a Home saem frescas no primeiro acesso depois do deploy;
- as chaves antigas expiram sozinhas.
- Vale para notícias? Não: o TTL de 5 min já é o combinado para notícias.

Alternativa: purge por URL na API da Cloudflare. Exige um token com permissão de cache, que hoje não existe, então não foi proposta.

## 4. Privacidade e métricas
- Nada aqui liga observabilidade com IP.
- As medidas usam só métricas agregadas da Cloudflare (`workersInvocationsAdaptive`: requisições, status, CPU por versão) e amostras de cabeçalho `X-OWNews-Cache`.
- Proposta para medir HIT/MISS sem IP:
  - contador agregado por hora em KV (`hit`/`miss` por rota), sem nenhum dado do visitante;
  - 1 escrita por hora com soma em memória do isolate;
  - aproximado, mas suficiente.

## Ordem sugerida (PRs independentes)
1. Sitemap A + cobertura das 1.052+ (maior risco de CPU hoje).
2. Normalização das chaves por lista de parâmetros.
3. Versionamento do cache do Do Convés/Home.
4. Contador agregado HIT/MISS (opcional).
