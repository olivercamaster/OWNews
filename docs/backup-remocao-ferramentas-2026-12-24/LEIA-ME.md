# Backup — remoção de Ferramentas e Glossário (24/12/2026)

Fora do pacote de produção: nada nesta pasta é publicado. Serve para consulta ou restauração.

| Arquivo | Conteúdo |
|---|---|
| `worker-funcoes-removidas.js` | código integral retirado do `worker.js`: Glossário (página), Meus Certificados, Checklist de Embarque, Conversor, Cursos e Escolas (+ `CURSOS_REFERENCIA`, `CONVERSOR_GRUPOS`, `GLOSSARIO_CATEGORIAS`) |
| `css-glossario-removido.css` | CSS da página do Glossário (tema e Home) |
| `css-paginas-removido.css`, `css-removido-worker-e-paginas.css` | regras de CSS sem uso após a remoção (certificados, checklist, faixa de alerta e adição rápida da Central, conversor) |

Os dados `GLOSSARIO_TERMOS` **continuam no worker**: alimentam o OWNews Explica, o Pergunte ao OWNews e o HUET em /aeroportos.

Para restaurar uma seção: recolocar a função e a rota no `worker.js` (o histórico do git também guarda tudo — commit anterior à remoção: `cda327f`).
