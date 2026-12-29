# Modularização, Fase A: dados puros fora do worker.js (29/12/2026)

Plano de origem: `docs/ARQUITETURA-WORKER-MARGEM-2026-12-23.md`.
Regra: nenhuma alteração funcional. Cada declaração foi copiada byte a byte de `worker.js` para `dados/<grupo>.js` (só ganhou `export`). O `worker.js` passou a importá-la.

## O que mudou de arquivo
| Módulo | Declarações | Bytes |
|---|---|---:|
| `dados/radar.js` | `UNIDADES_RADAR` + 6 textos de licença/fonte usados nas fichas | 105.913 |
| `dados/funcoes.js` | `FUNCOES_OFFSHORE`, `SONDA_FUNCAO_EXTRA`, 6 trilhas `CAMINHO_*` | 82.254 |
| `dados/explica.js` | `EXPLICA_ARTIGOS` | 38.095 |
| `dados/glossario.js` | `GLOSSARIO_TERMOS` (busca e contexto do OWBuddy) | 25.302 |
| `dados/salario.js` | `DADOS_SALARIO`, `ADICIONAIS_PADRAO` | 14.860 |
| **Total** | | **266.424** |

- As dependências entraram junto (ex.: `RADAR_LIC_IMPRENSA`): cada módulo carrega sozinho, sem importar nada.
- O teste `worker_size_test.js` confere isso: em `dados/` não pode haver `import` nem função.
- Ficaram de fora:
  - **Capítulos 01–05 do Do Convés (`DC_ARTIGOS`, 24,5 KB):** texto autoral com hash conferido pelos testes e misturado à lógica da coleção. Vai em PR próprio (Fase A2), para não juntar risco editorial a uma mudança mecânica.
  - Páginas com HTML e JS embutidos (`renderMinhaEscala`, Home estática, Command Center): Fase B, já não é dado puro.

## Medidas (antes = produção 27e9256; depois = este PR)
| # | Medida | Antes | Depois |
|---|---|---:|---:|
| 1 | `worker.js` | 1.677.076 B | **1.414.046 B** (−263.030) |
| 2 | Módulos `dados/` | — | 266.424 B |
| 3 | Pacote final (wrangler) | 1.686,73 KiB | 1.686,84 KiB (+0,11) |
| 4 | Pacote comprimido (gzip) | 454,26 KiB | 453,29 KiB |
| 5 | Limite interno (worker.js + dados/ ≤ 1.760.000 B) | margem 82.924 B | margem **79.530 B** |
| 6 | Limite efetivo da Cloudflare (plano Free: 3 MB comprimido) | ~2.618 KiB livres | ~2.619 KiB livres |
| 7 | Carga do módulo (local, 3 medições) | 53,7–57,3 ms | 53,3–54,5 ms |
| 8 | CPU por requisição | — | sem mudança esperada: mesmo código, mesmos caminhos |
| 9 | Publicação de capítulo novo | 0 B no worker.js | igual (capítulos já vivem em `do-conves/episodios/`) |

**Leitura honesta:**
- O **pacote** não diminuiu e não devia diminuir: é o mesmo conteúdo em outro arquivo.
- O ganho real é de **organização e de revisão**. O `worker.js` voltou a ter ~25% de folga, e os dados editoriais podem ser revisados sem abrir o monólito.
- A capacidade continua medida sobre o total.

## O guard não esconde crescimento
- `worker_size_test.js` passa a ter duas regras:
  - `worker.js` ≤ 1.760.000 B (a de antes);
  - **`worker.js` + `dados/` ≤ 1.760.000 B**, o mesmo limite sobre o total.
  Mover bytes para `dados/` não libera capacidade.
- O limite interno **não** foi reduzido nesta etapa. Proposta para decidir depois da Fase A2:
  - catraca de `worker.js` ≤ 1.450.000 B, para o monólito não voltar a crescer;
  - manter o total ≤ 1.760.000 B até existir um guard do pacote completo (saída do `wrangler --dry-run`).
- `production_guard.py` e `editorial_layer_test.js` leem a "fonte do Worker" como `worker.js` + `dados/*.js`. Nenhuma checagem foi removida ou relaxada.

## Prova de equivalência
- Duas instâncias locais: produção (27e9256) e este PR.
- 343 URLs comparadas byte a byte: todas do sitemap (incluindo 97 páginas de Radar, Funções e Explica), mais busca, `/api/contexto`, Buddy explica e salários.
- **343/343 idênticas.**
- `run_all.sh`: 28/28 ok, guard ok.

## Rollback
Revert do merge em `owbuddy/dev`; o build publica sozinho. Ou, na Cloudflare, voltar para a versão anterior (Deployments).
