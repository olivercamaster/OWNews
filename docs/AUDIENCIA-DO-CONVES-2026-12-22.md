# Audiência do Do Convés — diagnóstico (22/12/2026, 21h55 UTC)

Somente diagnóstico. Nenhuma alteração de código, Home ou Command Center.

## 1. Fontes de dados e o que cada uma mede

| Fonte | Acesso nesta auditoria | Mede | Não mede |
|---|---|---|---|
| **Cloudflare Web Analytics** (RUM, beacon automático) | Sim, pela API GraphQL | Carregamentos de página por caminho, entradas de fora do site ("visits"), origem (referer), dispositivo, país, navegador | Visitantes únicos, tempo na página, rolagem, compartilhamentos. **Não separa tráfego interno.** |
| **Command Center** (Durable Object `PAGEVIEWS`) | **Não.** O painel exige senha + cookie de sessão, e não há API de leitura. Não pedi a senha. | Tabela `pageviews_raw` (caminho, sessão, origem, dispositivo; retenção de 65 dias) e tabela `events` (nome, caminho, sessão; 65 dias). Já grava: rolagem `dc_leitura_25/50/75/100`, `dc_compartilhar_<canal>`, `dc_outro_editorial_<chave>`, `dc_home_impressao`, `dc_home_clique_<chave>` e `do_conves_story_*` | Tempo ativo, rolagem de 90%, qual arte foi baixada ou compartilhada, campanha UTM (só `utm_source` entra na classificação da origem) |
| Analytics HTTP da zona | Não: o token não tem `Zone Analytics: Read` | Requisições brutas, sem amostragem | — |

**Tráfego interno**
- No Command Center, já fica de fora: navegador automatizado (`navigator.webdriver`) e navegador que abriu o `/command-center` (marca local `ownews_interno`). Celular e computador do autor só são excluídos se cada um tiver aberto o Command Center pelo menos uma vez.
- No Cloudflare Web Analytics, nada é excluído.
- As validações de navegador desta sessão não entraram em nenhuma das duas fontes: o beacon da Cloudflare foi bloqueado no ambiente de teste, e as chamadas `/api/*` foram bloqueadas de propósito.

## 2. Números reais — Cloudflare Web Analytics

Janela: 15/12 22h → 22/12 22h UTC, sem amostragem (`sampleInterval = 1`).
- Em consultas mais longas, a Cloudflare passa a amostrar (intervalo 10) e o resultado deixa de ser confiável. Por isso, os 30 dias foram consultados em blocos de 7.
- Antes de 15/12 não há nenhum carregamento em `/do-conves*`. O primeiro episódio saiu em 14/12.

**"Carregamento de página" não é leitura nem visitante único.**

| # | Episódio (publicação) | 24 h | 7 dias | 30 dias | Entradas de fora | Origem | Observação |
|---|---|---|---|---|---|---|---|
| 1 | Você tem psicológico… | 0 | **10** | 10 | 8 | Facebook 4 (www 2, m. 2), direto 3, Instagram 1, navegação interna 2 | 8 dos 10 em 21/12, entre 17h e 20h UTC. País informado: 8 EUA, 2 BR (o país pode refletir VPN, *relay* ou rede da operadora). |
| 2 | O offshore não é um morango | 0 | 2 | 2 | 0 | navegação interna | Desktop, EUA, Chrome/Linux, 19/12. Pode ser robô ou ferramenta, não dá para afirmar. |
| 3 | Sem o meu time, eu não sou ninguém | 0 | 1 | 1 | 0 | navegação interna | Desktop BR Safari/macOS, mesmo horário de uma visita ao episódio "psicológico": **possivelmente interno** |
| 4 | Em 2019, eu quis abandonar o offshore. (22/12) | 1 | 1 | 1 | 0 | Home | Android BR, ~18h BRT, minutos depois da publicação: **possivelmente interno** |
| 5 | O offshore que construímos… | 0 | 0 | 0 | — | — | — |
| 6 | Seu amigo de embarque… (21/12) | 0 | 0 | 0 | — | — | — |
| 7 | Você quer uma promoção… (22/12) | 0 | 0 | 0 | — | — | — |
| — | Índice `/do-conves` | 0 | 2 | 2 | 0 | — | — |

Contexto do site (7 dias): 483 carregamentos e 272 entradas de fora.
- Do Convés: 16 carregamentos, cerca de 3% do site.
- Ranking das páginas: `/vagas` 150, `/` 67, `/minha-escala` 63, `/aeroportos` 43. O episódio "psicológico" está em 9º, com 10.
- Origens do site: navegação interna 212, direto 197, Google 48, Bing 13, ChatGPT 7, Facebook 4, Instagram 4.

**Não disponível nesta auditoria:**
- visitantes únicos;
- tempo de permanência (não existe em nenhuma fonte);
- compartilhamentos, downloads das artes e rolagem (estão no Command Center, sem acesso por episódio);
- origem por campanha UTM.

**Leitura honesta dos números:**
- A audiência medida dos editoriais ainda é muito pequena.
- O único episódio com tráfego vindo de fora é "Você tem psicológico…". O pico em 21/12 coincide com tráfego do Facebook e do Instagram, o que é compatível com uma divulgação nas redes.
- Os episódios 05 a 07 saíram há menos de 48 horas e ainda não têm tráfego externo registrado.
- O beacon da Cloudflare não roda com bloqueador de anúncios nem com JavaScript desligado. O número real pode ser um pouco maior, mas não muito.

**Como ver agora os números do Command Center:**
- Abra `/command-center`, período 7d ou 30d.
- "Páginas mais vistas" mostra só o top 15 do site inteiro. Um episódio só aparece se estiver nesse top.
- "Eventos" mostra os totais, sem separar episódio: `dc_leitura_*`, `dc_compartilhar_*`, `do_conves_story_*`.

## 3. Proposta — aba "Do Convés" no Command Center

**Princípios:**
- só leitura, dentro do painel privado já existente (mesma autenticação);
- nenhum serviço novo e nenhum contador público;
- a Home não muda;
- nenhum cookie novo, nenhuma impressão digital de navegador, nenhum terceiro: usa a sessão anônima que já existe (`ownews_sid`);
- sem IP e sem texto livre.

**Limite do Worker:**
- `worker.js` está com 1.752.245 B em produção, folga de cerca de 7,7 KB. No ramo do PR #11 está com 1.758.979 B, folga de **apenas cerca de 1 KB**.
- Por isso, a lógica nova vai para módulos:
  - `cc/do-conves-dados.js`: consultas SQL, chamadas pelo Durable Object com `this.sql`;
  - `public/js/cc-do-conves.js`: interface da aba, como asset estático.
- No `worker.js` entram só a rota `/api/cc/do-conves` e o encaixe da aba: cerca de 0,6 KB.

| Indicador | Situação | Como medir |
|---|---|---|
| Visualizações por episódio (24h/7d/30d) | **Já gravado** | `COUNT(*)` em `pageviews_raw` com `path LIKE '/do-conves/%'`, agrupado por caminho |
| Visitantes únicos | **Já gravado** | `COUNT(DISTINCT session_id)`, que conta navegadores, não pessoas |
| Origem do tráfego | **Já gravado** (categoria) | `ref_tipo` por episódio |
| Leitores recorrentes | **Já gravado** | Sessões com mais de um dia de visita ou mais de um episódio lido, dentro de 65 dias |
| Rolagem 25/50/75% | **Já gravado** | Eventos `dc_leitura_*` por caminho |
| Rolagem 90% | Falta | Trocar o marco 100 por 90 + 100 no script do artigo (+3 B) |
| Tempo ativo de leitura | Falta | Contar só com a aba visível e o leitor interagindo, pausando depois de 30 s sem ação. Enviar **um** evento por visita ao sair da página: `dc_tempo_<faixa>` (0-15s, 15-30, 30-60, 60-120, 120-300, 300+) |
| Conclusão estimada | Falta | Evento `dc_conclusao_estimada` quando a rolagem passa de 90% **e** o tempo ativo passa de 40% do tempo estimado de leitura (palavras ÷ 230/min). É sempre rotulado como **estimativa**. |
| Cliques em compartilhar | **Já gravado** | `dc_compartilhar_<canal>`, `do_conves_story_share` / `_share_ok`, `_copy_link` |
| Downloads de cada arte | Parcial | Hoje é `do_conves_story_download`, sem saber qual arte. Passa a ser `do_conves_story_download_<n>` e `do_conves_story_share_<n>`, com n = 1 a 5. |
| Downloads do ZIP | **Já gravado** | `do_conves_story_zip` |
| Ranking das artes | Falta | Vem dos eventos acima, com n de 1 a 5 |
| Campanha UTM | Falta | Evento `dc_utm_<campanha>` (só a-z, 0-9 e "_", até 40 caracteres) quando a página do Do Convés abre com `utm_campaign` |
| Evolução diária, semanal e mensal | Parcial | Por dia a partir de `pageviews_raw`, que guarda 65 dias. Para guardar mais tempo, um resumo diário mínimo (`dc_diario`: dia, caminho, visualizações, únicos), gravado pelo alarme do Durable Object, que já existe. |

**Desempenho:**
- Os eventos novos saem só nos marcos de rolagem e uma vez ao sair da página (`keepalive`).
- Não há medição contínua.
- O script novo do artigo tem menos de 1 KB e só roda nas páginas do Do Convés.

**Antes de confiar nos números:**
- Abrir `/command-center` uma vez em cada aparelho da equipe, incluindo o celular do autor, para que esses aparelhos sejam marcados como internos.
- Para ver os números brutos da zona, sem amostragem, é preciso dar ao token da Cloudflare a permissão `Zone › Analytics › Read`. É opcional.

**Etapas sugeridas (cada uma em PR próprio, depois da sua autorização):**
1. Aba "Do Convés" só com o que já é gravado (visualizações, únicos, origem, recorrentes, rolagem, compartilhamentos, ZIP).
2. Medição nova: tempo ativo, rolagem de 90%, conclusão estimada, artes de 1 a 5, campanha UTM.
3. Resumo diário de longo prazo.
