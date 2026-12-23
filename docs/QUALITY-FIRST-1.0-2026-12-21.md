# OWNews Quality First 1.0 — 21/12/2026

Executa as correções da auditoria [ACERVO-BAIXO-VALOR-2026-12-21](ACERVO-BAIXO-VALOR-2026-12-21.md).

Estado: **pronto em preview, sem merge e sem deploy em produção** até a autorização expressa do responsável.

Ninguém apagou nenhuma página, nenhuma linha do banco foi alterada e nenhuma data foi mexida. Cada decisão é uma linha em código: apagar a linha desfaz a decisão.

## 1. Validação da auditoria

### Os sitemaps

| | Antes | Depois |
|---|---|---|
| `sitemap.xml` | 445 URLs | 324 URLs (+ até 3 que voltam, ver §6) |
| `radar-offshore/sitemap.xml` | 154 URLs | 154 URLs (sem mudança) |
| Notícias no sitemap | 292 | 175 + até 3 que voltam |

- **445 × 263 + 181.**
  - A auditoria agrupou 444 URLs de `sitemap.xml` em A+B = 263 e C+D+E = 181.
  - A 445ª é `/radar-offshore`, contada no grupo RADAR.
  - A soma das duas listas é 599 entradas, das quais 598 são URLs únicas: `/radar-offshore` aparece nos dois sitemaps.
- **Nada foi decidido só pela classe C.** As 117 notícias que saem do índice (102 noindex + 15 duplicatas com 301) foram lidas uma a uma, resumo e corpo.
  - Revisadas e **mantidas** no índice: a986fce8, b86da403 (só o título foi corrigido), 3dad9b3c, 630bb038, d11cbd0b.
  - Também mantidos, por decisão de 19/12: os 5 boletins de royalties/PE da ANP (8a0008ff, 8b97c710, 8b3a3b4a, c89350f7, 5828a3d9).

## 2. Radar: dados corrigidos

**Causa raiz.** A ANP registra as jazidas compartilhadas como dois campos: Cessão Onerosa (`BÚZIOS`) e Excedente da Cessão Onerosa (`BÚZIOS_ECO`). O Radar mostrava só a primeira parte.

**Correção.**
- `ownews-radar/worker/jazidas.mjs` soma as duas partes **do mesmo mês**.
- Os poços usam o máximo, nunca a soma.
- O snapshot não é alterado.
- A página do campo mostra a tabela por contrato e a página `_ECO` aponta para a jazida.

Valores de outubro de 2026 (fonte: ANP, Painel Dinâmico de Produção, base mensal):

| Campo | Antes (só CO) | Depois (jazida) |
|---|---|---|
| Búzios | 289,3 mil bbl/d | 1,11 milhão bbl/d |
| Atapu | parcial | 121,0 mil bbl/d |
| Sépia | parcial | 150,6 mil bbl/d |
| Itapu (mesmo caso, achado na auditoria sistêmica) | parcial | 148,8 mil bbl/d |

Outros pontos:
- **FPSO Guanabara.** Não era erro de agregação: Mero é igual à soma das unidades. A série tem ~182 mil bbl/d por 11 meses e 9.748 bbl/d em out/26, que é o dado oficial. O número é mantido, com a nota "queda atípica", que cita a explicação genérica da ANP.
- **Capacidade nominal** nunca é usada como produção.
- **Bloqueado / em validação: nada.** O snapshot oficial do ramo `radar-estado` bastou. www.gov.br está fechado no sandbox, mas não foi necessário.
- **19 notícias** exibiam o número antigo no bloco "No Radar Offshore". Cada uma passa a ter uma nota de correção datada: a entrada `radar-jazidas-compartilhadas` em `CORRECOES_NOTICIAS` e em `/correcoes`. O bloco agora mostra o valor da jazida.
  - Ajustar a data da nota para o dia do deploy.
  - ids: 20bfae76, fa1be679, 940c2d7d, 6b62a054, 3b0cba43, 229248bf, 7942ee2f, 8354645e, 68044762, 3ae4415c, 71a46e5c, c96a177a, 999f6a0f, baf31e78, 59991d8d, 724edd6b, e0f380a1, 3ee0f3b8, 5b9dc5e8.

## 3. Redirecionamentos 301 (15)

`DUPLICATAS_CONFIRMADAS` no worker. 301 real em `/noticia?id=`. O teste `tests/acervo_qualidade_test.mjs` garante que não há cadeia nem laço e que nenhuma canônica é duplicata.

| Duplicata | Canônica | Motivo |
|---|---|---|
| 91566f57 | 99b0b760 | mesmo boletim ANP de produção |
| 640cde1c | afb8806e | mesmo estudo MME/MPOR |
| 5c893a27 | 38084b5f | mesmo anúncio da Petrobras (11 plataformas) |
| b4901132 | 224d9bfb | mesma parceria PPSA/GyP |
| 55012806, 7029d682 | f61b33be | edital do 1º leilão de gás da União |
| b0e545bd | 82a67669 | eólica offshore (MME) |
| 2b6c1ecf | a7fb4ca3 | potencial de gás da Bacia de Pelotas |
| c046b024 | d4c6d9ea | bloco Rubi (Equinor) |
| b5f34267, f5fc867d | 94ed2569 | lotes do 4º ciclo de partilha → resultado oficial |
| 1a44bf05, 52a8afe6, f49ca8fa, fc251c1f | 1b75edd2 | lotes do 6º ciclo de concessão → resultado oficial |

**72ea71c6** é 'duplicada' de 20bfae76: já era noindex e não tem 301, porque o texto é distinto. Antes recebia 28 links: Leia também e a ficha P-78. Agora nenhuma vitrine liga para duplicada:
- Leia também e a ficha `/radar/<unidade>` filtram `buddy_source=ownews`.
- A ingestão do Radar também filtra.

## 4. Índice e sitemap

- **102 noindex editoriais** em `producao-ownews-git/acervo/qualidade.js`:
  - previa_vencida 14;
  - internacional 29;
  - geopolitica 6;
  - release 14;
  - declaracao 10;
  - opiniao 3;
  - evento 11;
  - fora_escopo 8;
  - reacao_leilao 5;
  - cronograma 1;
  - titulo_contradiz_texto 1.

  A página fica no ar, com o mesmo texto e `noindex,follow`. Ela sai do sitemap, da Home, de /noticias e do Leia também.
- **Prévias vencidas com desfecho publicado** passam a mostrar "Arquivo: … O desfecho: <link>": cd5134ce, 880901d2, d62f4630, c3b061c4, 2b174d0e, 999f6a0f, 68044762, 38a08042. As outras 6 não têm desfecho publicado, e nada foi inventado.
- **Fora do sitemap, mas no ar e no menu:** /offshore-agora, /mercado, /quiz-offshore, /central-offshore. São painéis ao vivo, um quiz e um índice de links, sem texto próprio.
- **Mantidos:** Carreiras e Radar sem noindex geral. /noticias, /aeroportos, /radar, /vagas, /carreiras e /minha-escala seguem no sitemap.

## 5. Home e Leia também (visual intacto)

- **Home (Aconteceu offshore):** só entra em vaga notícia no índice ou urgente (acidente, explosão, vazamento…). Em 21/12 as 3 vagas eram noindex. A estrutura, a ordem dos blocos e o layout não mudaram.
- **Leia também:** o pool agora é de 120 matérias OWNews no índice, com relação temática real e sem enchimento. Os 275 links para 31 notícias fora do índice deixaram de existir.

## 6. Coletor: brechas fechadas

A régua única está em `producao-ownews-git/acervo/triagem.js`. Uma cópia idêntica está em `shrill-pond-a915-fix/worker.js`, e o teste confere que as duas são iguais.

1. "ANP" de Timor-Leste ou Angola não conta como Brasil.
2. Uma menção única no corpo é incidental. Ligação forte significa Brasil no título, ou duas menções distintas no texto.
3. O impacto (texto da IA) não é evidência.
4. A régua vale para qualquer idioma e fonte. Uma fonte brasileira com país estrangeiro no título também precisa provar a ligação.
5. Prévia datada ("nesta quinta", "na próxima quarta", "será realizado") fica fora do índice.
6. Relevância internacional substancial (acidente, tripulação, greve, segurança) fica no índice mesmo sem o Brasil. Notícia internacional nunca é bloqueada, só deixa de ser indexada.
7. Antes de publicar, o coletor grava `score_reason.triagem` e retém na fila `/revisao`:
   - ANP estrangeira sem outra ligação;
   - release promocional de fonte nacional não oficial.
8. Dedupe por evento: 5 ou mais âncoras de fato em comum e Buddy ≥ 0,3 passam a contar como o mesmo evento.
   - Nas 780 matérias, 0 falso positivo.
   - A régua "mesmo ciclo/leilão numerado" foi testada e **descartada**: gerava 84 pares, quase todos errados.

**Calibração nas 780 matérias publicadas:**
- Das indexadas, a régua tira 38; as 38 já estavam no noindex manual.
- Devolve ao índice 3 que a régua antiga tirava, todas legítimas:
  - 29d87f9c — Bacia de Pelotas é Brasil;
  - 222d93d9 — jack-up afundado, 110 resgatados;
  - bbb5ed53 — greve offshore.
- Teria retido 3 para revisão: 463d78ab, 238a9bb8 e b86c2c55, as três já no noindex manual.

**Testes de regressão:** `shrill-pond-a915-fix/tests/triagem_test.mjs`, 26 casos reais com o texto publicado (fixtures). `tests/dedupe_evento_test.mjs` ganhou o par real 91566f57/99b0b760.

## 7. Títulos (44, só na exibição)

`TITULOS_CORRIGIDOS`:
- Retira os sufixos " - PPSA" / "– Edição do dia".
- Completa o título truncado cb6c41c8.
- Corrige a tradução errada de b86da403.
- Corrige Title Case herdado e erros: Comparam→compram, Explotarórias→exploratórias, Eficência, concordância.

O banco não muda, a fonte e a transparência sobre IA ficam como estavam, e nenhuma data é alterada.

## 8. Integração Radar

12 pares ficha ↔ dados ANP, ligados nos dois sentidos e sem canonical entre eles:
- P-71, P-74, P-76, P-77, P-78, P-79;
- Almirante Barroso, Atlanta, Carioca, Guanabara, Maria Quitéria, Sepetiba.

A auditoria contou 11. A P-74 também tem as duas páginas.

As intenções de busca são distintas:
- a ficha responde "o que é a unidade": características, história, notícias;
- a página ANP responde "quanto produz": série oficial.

## 9. Plano de enriquecimento progressivo (sem conteúdo artificial)

Regra: uma página só ganha fonte e "revisado em" quando for **realmente** revisada. Nada é preenchido em lote.

**Funções genéricas (28).** Nenhuma é apagada. São elas:
- ab-seaman, assistant-driller, assistant-rig-manager, assistente-guindasteiro, assistente-torrista;
- bosun, driller, electrical-supervisor, eletricista, engine-room-operator;
- log-tech, material-administrator, mecanico, mechanic-supervisor, medico-offshore;
- plataformista, rig-administrator, rig-engineer, roustabout, sr-electrician;
- sr-electronic-technician, sr-mechanic, sr-toolpusher, subsea-engineer, subsea-supervisor;
- subsea-technician, torrista-derrickman, welder.

Para cada função, nesta ordem:
1. Responsabilidades reais: a descrição de vaga de pelo menos 2 empresas diferentes, citadas.
2. Exigências legais: NORMAM-01/DPC, NR-37, NR-10/NR-33/NR-35 quando aplicável, com link para o texto oficial.
3. Certificações comprovadas: STCW, CBSP/HUET, OPITO, IWCF/IADC para sonda. Só o que a norma ou o órgão exige.
4. O que varia por empresa, marcado como tal.
5. Experiência típica e trilha de carreira, só com fonte.
6. Bloco "Fontes" e "Revisado em <data real>".

Prioridade, por volume de busca e de vagas no OWNews:
- Lote 1 (sonda): plataformista, roustabout, torrista-derrickman, assistant-driller, driller.
- Lote 2: eletricista, mecanico, bosun, ab-seaman, medico-offshore.
- Lote 3: o resto.

**Fichas finas do Radar (17).** São elas:
- coral-do-atlantico, deepwater-corcovado, deepwater-orion, gold-star, laguna-star, lone-star;
- normand-sigma, normand-sirius, normand-turquesa, psv-torda;
- skandi-chieftain, skandi-commander, skandi-niteroi, skandi-olympia, skandi-salvador, skandi-vitoria;
- valaris-ds-8.

O enriquecimento:
1. Fatos de registro (IMO, bandeira, ano, estaleiro) a partir do registro público ou do site do armador, citado.
2. Contrato com a Petrobras, só com fonte (relatório de frota, comunicado).
3. As notícias do OWNews que citam a unidade.

Enquanto não houver isso, as fichas continuam fora do índice (regra `radarIndexavel`), sem mudança.

**Aviação offshore (5).** São elas:
- /aviacao-offshore/aeronaves
- /aviacao-offshore/aeronaves/airbus-h175
- /aviacao-offshore/aeronaves/leonardo-aw139
- /aviacao-offshore/aeronaves/leonardo-aw189
- /aviacao-offshore/aeronaves/sikorsky-s92

O que cada página precisa:
- Dados de fabricante (capacidade, alcance) citados.
- Operadores no Brasil com fonte (ANAC/RAB, contratos publicados).
- Data de revisão.

## 10. Rollback

| Peça | Produção hoje | Como voltar |
|---|---|---|
| Portal `ownews-git` | versão `7f2fddf3-f1b7-4418-9d76-968a3a06cb8a` (100%) | `wrangler rollback 7f2fddf3-…` ou reverter o merge (`git revert`) |
| Radar `ownews-radar` | versão `141f748c-2f05-4435-a92d-4689f624f05a` (28/11) | `wrangler rollback 141f748c-…` (deploy manual) |
| Coletor `shrill-pond-a915` | versão `15e17207-2fae-4b1b-b0be-649ba73412bb` (19/12) | `wrangler rollback 15e17207-…` (deploy manual) |

Pontos finos de reversão:
- **Decisão por decisão:** apagar a linha em `acervo/qualidade.js` (noindex, desfecho, título) ou em `DUPLICATAS_CONFIRMADAS` (301).
- **Banco:** nada foi escrito no Supabase.
- **Radar:** a soma das jazidas é feita na leitura e o snapshot está intacto. Voltar o worker basta.

## 11. Sinais de baixo valor que ficam (para a próxima rodada)

- As 28 Funções, as 17 fichas e as 5 páginas de aviação acima: noindex/thin até o enriquecimento real.
- 12 dos 17 Explica e 13 Guias sem fonte nem data de revisão (classe B, indexados). Precisam de fonte e data real quando forem revisados.
- A cobertura fragmentada de leilões (um texto por lote) continua possível no coletor: a régua automática foi descartada por falso positivo. Hoje isso é resolvido à mão (301).
- Declarações de executivo: o coletor só sinaliza (`score_reason.triagem.declaracao`), porque muitas trazem fato novo.
