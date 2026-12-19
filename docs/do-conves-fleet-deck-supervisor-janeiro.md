# Fleet Deck Supervisor: trechos retirados do site em 19/12/2026

Pedido do Oliver: retirar do site toda menção a "Fleet Deck Supervisor",
porque ele assume a função em janeiro. Os textos abaixo ficam guardados aqui,
exatamente como estavam, para recolocar quando ele decidir.

Local no código: `producao-ownews-git/worker.js`, módulo DO CONVÉS.

## 1. Posicionamento da seção (página /do-conves, 1º parágrafo; `DC_POSICIONAMENTO`)

Como estava:

> O Do Convés é uma seção autoral do OWNews construída a partir das experiências reais de Oliver Camacam, profissional que iniciou sua trajetória offshore em 2009 como homem de área, passou pela operação de guindastes, pela liderança de convés e atualmente exerce a função de Fleet Deck Supervisor.

Como ficou:

> O Do Convés é uma seção autoral do OWNews construída a partir das experiências reais de Oliver Camacam, profissional que iniciou sua trajetória offshore em 2009 como homem de área, passou pela operação de guindastes e pela liderança de convés.

## 2. Linha do tempo "Quem escreve" (/do-conves e páginas dos editoriais; `dcAutorBloco`)

Item retirado (era o último):

```
['Hoje', 'Fleet Deck Supervisor, no Brasil']
```

A linha do tempo agora termina em `['Dez/2022', 'Deck Pusher']`.

## 3. Teste

`producao-ownews-git/tests/do_conves_test.js` passou a exigir que a página
/do-conves NÃO mencione Fleet Deck Supervisor. Ao recolocar os textos,
troque essa condição para `html.includes("Fleet Deck Supervisor")`.
