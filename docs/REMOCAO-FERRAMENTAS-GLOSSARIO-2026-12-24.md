# Remoção das seções Ferramentas e Glossário — 24/12/2026

Decisão do Oliver: retirar Ferramentas e Glossário. Escolha confirmada: sai também Meus Certificados e Checklist de Embarque; **só a Minha Escala permanece**.

## O que saiu
| URL | Antes | Agora | Por quê |
|---|---|---|---|
| /glossario | página (sitemap) | **410** + caminhos úteis (Explica, Funções, Certificados Offshore) | sem conteúdo equivalente |
| /meus-certificados | ferramenta (sitemap) | **410** + Certificados Offshore, Minha Escala | sem ferramenta equivalente |
| /checklist-embarque | ferramenta (sitemap) | **410** + Checklist de documentos, Minha Escala | o guia não é a mesma ferramenta |
| /conversor | ferramenta (noindex) | **410** | sem equivalente |
| /cursos | lista (noindex) | **301 → /guias/cursos-offshore** | mesmo assunto, guia mais completo |
| /ferramentas, /calculadora-embarque, /comparador-escalas, /horarios | já eram 301 | sem mudança | já apontavam para o equivalente |

O 410 vai com `X-Robots-Tag: noindex`. Nada redireciona para a Home sem motivo.

## Onde mais mexeu
- **Menu "Mais":** o grupo "Ferramentas" virou "Embarque" (Minha Escala, Meus Alertas). Em "Aprender", o Glossário deu lugar aos Guias.
- **Busca, Central Offshore, Home (#carreiras), Sobre, OWBuddy, Pergunte, Explica, Buscar, Quiz, Certificados Offshore:** links trocados por destinos que continuam no ar.
- **Sitemap:** saíram 3 URLs. **Atalhos do app (manifest):** saíram 2.
- **Central do Trabalhador:** saíram o card de certificados, a faixa de vencimento e o módulo de checklist. Continuam Escala, Vagas e Carreira.
- **Meus Alertas:** fica só o lembrete de embarque. O servidor não guarda nem processa mais certificados e listas.
- **Correções (/correcoes):** o registro histórico continua; o link aponta para /certificados-offshore, que tem o texto corrigido.
- **Eventos:** os eventos das ferramentas deixam de ser emitidos. Rótulos e histórico no Command Center foram mantidos.

## Preservado (sem mudança no HTML, fora do menu)
Minha Escala, Vagas, Do Convés, Radar Offshore, Carreiras, Mercado, Command Center, Aeroportos, Notícias e Offshore Agora (comparação automática antes × depois).
Modo Embarcado, canal do Telegram e redes sociais: intactos.

## Tráfego e indexação
- **Tráfego:** não verificável daqui (o token não tem leitura de analytics da zona). Para conferir, use o Command Center ou o Search Console.
- **Indexação:** Glossário, Meus Certificados e Checklist estavam no sitemap. Cursos e Conversor já eram noindex.
- **Histórico de audiência:** nada foi apagado.
