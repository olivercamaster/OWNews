# worker.js — a margem de 626 bytes e uma proposta de modularização sustentável (23/12/2026)

## Diagnóstico
- **Limite interno:** `tests/worker_size_test.js` limita o `worker.js` a **1.760.000 B**, 12% abaixo de um guarda de 2 MB.
  - **Não é limite da Cloudflare.** O teto real é 64 MiB descomprimido e 1 s de inicialização.
  - É um **freio de crescimento do monólito**, para obrigar código novo a nascer em módulo.
  - Por isso não proponho só aumentar o número.
- **Hoje:**
  - antes desta missão: 1.759.374 B (sobravam 626 B);
  - PR de automação: **1.759.286 B (sobram 714 B)**;
  - com o PR do visual da Home: **1.758.020 B (sobram 1.980 B)**.
  - Bundle completo: 1.720 KiB (gzip 460 KiB); inicialização ≈ 17 ms.
- **De onde vêm os bytes do `worker.js`:**

| Bloco | Tamanho | Natureza |
|---|---:|---|
| `renderMinhaEscala` | 148 KB | página (HTML+JS embutidos) |
| `HTML` (Home estática) | 109 KB | modelo de página |
| `UNIDADES_RADAR` | 105 KB | **dado puro** |
| `renderCCDashboard` | 66 KB | página |
| `SONDA_FUNCAO_EXTRA` | 50 KB | **dado puro** |
| `renderMeuOwnews` | 49 KB | página |
| `EXPLICA_ARTIGOS` | 38 KB | **dado puro** |
| `FUNCOES_OFFSHORE` | 32 KB | **dado puro** |
| `GLOSSARIO_TERMOS` | 26 KB | **dado puro** |
| `DC_ARTIGOS` (capítulos 01–05) | 24 KB | **texto autoral** |
| `DADOS_SALARIO` | 14 KB | **dado puro** |
| comentários | ~190 KB | documentação no código |

## O que esta missão já fez (sem refatoração ampla)
- **Lista de episódios do Do Convés:** um `import` só (`do-conves/episodios/index.js`, gerado no build).
  - Capítulo novo agora custa **0 B** no `worker.js`. Antes eram ~100 B cada, o que dava 6 capítulos até o limite.
- **Seção Do Convés da Home** (PR separado, aguardando aprovação do visual): vai para `do-conves/colecao.js` (`dcHomeHtml`), **−1.354 B**.
- **Imagem de apresentação dos capítulos:** gerada no build (`do-conves/publicacao/preparar.mjs`).
  - Não entra no bundle; satori e resvg ficam só no build.

## Proposta (em fases curtas, cada uma num PR próprio e reversível)
**Regra permanente:** o `worker.js` só cresce com roteamento e "cola". Funcionalidade nova nasce em módulo (`do-conves/`, `ao-vivo/`, `acervo/`…), como o Do Convés já faz.

**Fase A — dados puros para módulos** (baixo risco, mecânico, ≈ 290 KB)
- Mover para `dados/*.js` (ES modules, `export const …`), um bloco por PR:
  - `UNIDADES_RADAR`, `SONDA_FUNCAO_EXTRA`, `EXPLICA_ARTIGOS`, `FUNCOES_OFFSHORE`, `GLOSSARIO_TERMOS`, `DADOS_SALARIO`;
  - os capítulos 01–05 para `do-conves/episodios/`. O texto é copiado byte a byte; o hash de cada texto já é conferido pelos testes.
- **Prova de segurança:** antes e depois, renderizar as páginas que usam o bloco e comparar o HTML (mesmo hash). O bundle e a inicialização não mudam, porque é o mesmo código em outro arquivo.
- **Ao fim**, rebaixar o limite interno ("catraca") para ~1.500.000 B, para a margem não ser consumida de novo sem perceber.

**Fase B — guarda do conjunto**
- Novo teste com o tamanho do **bundle total** (`wrangler deploy --dry-run`) e um teto de inicialização, por exemplo ≤ 2,5 MB e ≤ 200 ms.
- Assim os módulos também têm freio. Com isso, o limite do `worker.js` mede só o monólito, e o do bundle mede o custo real.

**Fase C — páginas grandes** (missões futuras, uma área por vez)
- Minha Escala (148 KB), Command Center (66 KB) e Meu OWNews (49 KB) para módulos por área.
- Os mesmos testes de página que já existem servem de rede de proteção.

## O que não fazer
- Não subir o limite sem a Fase A: só adia o problema.
- Não apagar comentários para ganhar bytes: eles documentam decisões editoriais e jurídicas.
- Não mover tudo de uma vez: o risco de regressão cresce com o tamanho do PR.
