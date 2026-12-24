# Do Convés — como publicar um capítulo novo (a partir de 23/12/2026)

**Um passo só:** criar `producao-ownews-git/do-conves/episodios/<slug>.js` com o texto aprovado e publicar (PR → merge).
Nenhum comando manual. O build da Cloudflare (`tests/run_all.sh`) faz o resto antes do deploy.

## O arquivo
```js
// Do Convés — DD/MM/AAAA: texto integral aprovado pelo Oliver. Não editar.
export default {
  slug: 'titulo-do-capitulo-em-minusculas',   // vira a URL: /do-conves/<slug> (não mudar depois de publicado)
  chave: 'palavra',                           // identificador curto, para métricas (único)
  titulo: 'Título aprovado.',
  linhaFina: 'Subtítulo aprovado.',
  categoria: 'Carreira',                      // um destes temas: Realidade offshore, Segurança e legado, Liderança e equipe,
                                              // Vida embarcada, Ética profissional, Carreira, Trajetória
  metaDescricao: 'Resumo para Google/WhatsApp (opcional; sem ele, usa a linha fina).',
  tags: ['Carreira offshore', '...'],
  publicadoEm: '2027-01-05T18:00:00-03:00',   // data real da publicação (nunca retroativa)
  destaque: 'Frase de destaque (aparece no texto e nas artes).',
  chamada: 'Chamada da Home (opcional).',
  pergunta: 'Pergunta da Conversa de Convés (opcional).',
  corpo: ['parágrafo 1', '## Intertítulo', 'parágrafo 2', '...']
};
```

## O que acontece sozinho
| Item | Como |
|---|---|
| Lista de capítulos | `do-conves/episodios/index.js` é regenerado no build (o worker importa a lista; o `worker.js` não cresce) |
| Número permanente | próximo número pela ordem de publicação (os 01–07 são fixos em `colecao.js`); data retroativa é recusada pelo teste |
| Categoria temática | campo `categoria`; o teste recusa ausente ou fora dos temas (evita erro de digitação) |
| Pergunta da Conversa | campo `pergunta`; sem ele, uma pergunta que cita o próprio título (editável no Command Center) |
| 5 artes para Stories | escolhidas do próprio texto, com o número do capítulo |
| Imagem de apresentação (OG) | desenhada no build (1200×630, fontes do site) e publicada junto; a URL muda sozinha se o título mudar |
| Metadados | canonical, Open Graph, Twitter, JSON-LD, sitemap |
| Navegação | anterior/próximo, "Ver todos os N capítulos", coleção (/do-conves), destaque e selo "Novo capítulo" na coleção e na Home |
| Inteligência editorial | o Command Center e o relatório recebem o capítulo pela mesma lista |
| Compartilhar | "Compartilhar história completa" (início e fim) e "trechos nos Stories" |

Se algo faltar (categoria fora dos temas, data retroativa, arquivo com erro), o build **falha antes do deploy** e a produção fica como estava.

## Depois de publicado (opcional, recomendado)
Para o número nunca mudar, mesmo que alguém crie depois um arquivo com data anterior, acrescente `'<slug>': N` em `DC_CAPITULOS` (`do-conves/colecao.js`). Foi feito com o Capítulo 08. O campo opcional `tituloSeo` troca o título da aba e do Google ("… | OWNews").
