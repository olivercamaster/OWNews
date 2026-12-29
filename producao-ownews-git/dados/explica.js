// OW Explica: artigos (EXPLICA_ARTIGOS).
// Fase A da modularização (29/12/2026): dado puro, copiado byte a byte do worker.js.
// O worker.js importa daqui; nenhum valor mudou. Ver docs/MODULARIZACAO-FASE-A-2026-12-29.md.

export const EXPLICA_ARTIGOS = [
  {
    slug: "fpso", titulo: "O que é um FPSO?", categoria: "Produção",
    respostaCurta: "FPSO (Floating Production Storage and Offloading) é uma unidade flutuante que produz, processa, armazena e transfere petróleo e gás — funciona como plataforma de produção e navio-tanque ao mesmo tempo.",
    explicacao: "É a solução de produção predominante nos campos do pré-sal brasileiro. Muitos FPSOs nascem da conversão de um navio-tanque (VLCC), mas também existem projetos construídos como unidade nova (newbuild).",
    comoFunciona: "O óleo e o gás chegam da cabeça do poço, no fundo do mar, através de risers. A bordo, passam por vasos separadores (o \"topside\") que dividem a produção em óleo, gás e água. O óleo tratado é armazenado nos tanques do próprio casco até ser transferido (offloading) para um navio aliviador, que o leva a um terminal em terra.",
    porQueImporta: "Dispensa duto até a costa — importante em campos de águas ultraprofundas e distantes — e pode ser desconectado e realocado para outro campo ao final da vida útil de um reservatório.",
    aprofundamento: [["As partes de um FPSO", "O casco abriga os tanques de carga e os sistemas marítimos (lastro, geração de energia, acomodações). Sobre ele fica o topside, com as plantas de processo: separação de óleo, gás e água, tratamento do óleo, compressão do gás e tratamento da água produzida, que pode ser reinjetada no reservatório. A unidade fica presa ao fundo por um sistema de ancoragem — distribuído ao redor do casco ou concentrado em uma torre giratória (turret), que deixa o navio girar com o vento e a corrente. Risers e umbilicais ligam o FPSO aos poços e equipamentos submarinos."], ["Quem trabalha a bordo", "A tripulação reúne operação de produção, manutenção mecânica, elétrica e de instrumentação, equipe marítima (estabilidade e lastro), segurança, saúde e hotelaria, sob a coordenação do OIM. Como o número de pessoas a bordo (POB) é limitado pela capacidade de acomodação e de abandono, as equipes se revezam em regime de embarque."], ["FPSO, FSO e plataforma fixa", "O FSO só armazena e transfere o óleo, sem processar. Plataformas fixas (jaquetas) ficam apoiadas no fundo e são usadas em águas rasas. No Brasil, a Petrobras opera FPSOs próprios e também afretados de empresas especializadas, que constroem, possuem e às vezes operam a unidade."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["FPSO", "FSO", "FLNG", "Topside", "Riser"],
    relacionado: { label: "Ver FPSOs no Radar Offshore", href: "/radar" }
  },
  {
    slug: "sonda-de-perfuracao", titulo: "O que é uma sonda de perfuração?", categoria: "Perfuração",
    respostaCurta: "Sonda de perfuração é o termo genérico para qualquer unidade — fixa ou móvel — equipada para perfurar poços de petróleo e gás.",
    explicacao: "No universo offshore, o termo mais técnico é MODU (Mobile Offshore Drilling Unit), que reúne as unidades móveis: jack-ups (pernas apoiadas no fundo, águas rasas), semissubmersíveis (flutuantes, ancoradas ou com Posicionamento Dinâmico) e drillships (navios-sonda, autopropelidos).",
    comoFunciona: "A sonda sustenta a torre (derrick), o sistema de içamento e a coluna de perfuração, que gira e avança a broca através das camadas de rocha. Um drillship ou semissubmersível de águas profundas normalmente opera com BOP no fundo do mar e riser conectando a unidade ao poço.",
    porQueImporta: "A escolha do tipo de sonda depende basicamente da lâmina d'água e das condições do campo — é por isso que o Brasil, com poços em águas ultraprofundas do pré-sal, concentra majoritariamente drillships e semissubmersíveis, não jack-ups.",
    aprofundamento: [["Os principais sistemas", "Toda sonda combina um sistema de içamento (torre ou mastro e guincho), que sustenta e movimenta a coluna de perfuração; um sistema de rotação (top drive ou mesa rotativa), que gira a broca; um sistema de fluido de perfuração (bombas e tanques de lama), que resfria a broca, carrega os cascalhos e controla a pressão do poço; e o sistema de segurança de poço, cujo coração é o BOP. Em unidades flutuantes, o BOP fica no fundo do mar e se liga à sonda por um riser de perfuração."], ["Como um poço é construído", "O poço é perfurado em fases, com diâmetros cada vez menores. Ao fim de cada fase, desce-se um revestimento de aço que é cimentado para isolar as formações. Durante o processo, ferramentas de perfilagem medem as propriedades das rochas. Concluída a perfuração, o poço segue para completação, se for produzir, ou é tamponado e abandonado com segurança."], ["Quem opera a sonda", "A sonda normalmente pertence a uma empresa de perfuração contratada pela operadora do campo, que paga uma taxa diária. A equipe da sonda inclui OIM ou rig manager, toolpusher, sondador, assistente de sondador, torrista e plataformistas, além de manutenção e equipe marítima. A operadora mantém representantes a bordo para acompanhar o programa do poço."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["MODU", "Drillship", "Semisub", "Jack-up", "Derrick"],
    relacionado: { label: "Ver sondas no Radar Offshore", href: "/radar" }
  },
  {
    slug: "bop", titulo: "O que é BOP?", categoria: "Perfuração",
    respostaCurta: "BOP (Blowout Preventer) é o equipamento de segurança que veda o poço e previne uma erupção descontrolada de óleo ou gás (blowout).",
    explicacao: "Em operações offshore de águas profundas, o BOP costuma ficar instalado no fundo do mar, sobre a cabeça do poço, conectado à unidade de perfuração pelo riser.",
    comoFunciona: "O BOP é composto por um conjunto de válvulas e gavetas (rams) capazes de fechar ao redor da coluna de perfuração ou cisalhá-la completamente em uma emergência, isolando o poço da superfície. Ele entra em ação quando a equipe de sonda identifica um kick (entrada indesejada de fluido da formação) que não pode ser controlado pelos métodos normais.",
    porQueImporta: "É a última linha de defesa do controle de poço — sua falha foi um fator central em acidentes graves da indústria, por isso é um dos equipamentos mais testados e regulados de toda a operação de perfuração.",
    aprofundamento: [["Os componentes", "Um BOP é uma pilha de válvulas de grande porte. Os preventores anulares vedam ao redor de tubos de diferentes diâmetros; as gavetas (rams) de tubo vedam em torno da coluna; as gavetas cegas e cisalhantes cortam a coluna e fecham o poço por completo. Linhas de choke e kill permitem circular fluidos e controlar a pressão com o poço fechado. Em águas profundas, o BOP é acionado por um sistema de controle redundante e por acumuladores hidráulicos que garantem energia mesmo em falha."], ["Kick e controle de poço", "Kick é a entrada de fluidos da formação no poço quando a pressão dentro dele fica menor que a da rocha. A primeira barreira é o próprio fluido de perfuração, com densidade calculada para conter essa pressão; o BOP é a barreira de segurança seguinte. Quando um kick é detectado, a equipe fecha o poço e circula o influxo para fora de forma controlada."], ["Testes e treinamento", "O BOP passa por testes periódicos de pressão e de funcionamento definidos em normas e nos procedimentos da operadora. As empresas costumam exigir certificação em controle de poço para funções ligadas à perfuração."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["BOP", "Well Control", "Kick", "Blowout", "Riser"],
    relacionado: { label: "Funções a Bordo →", href: "/funcoes" }
  },
  {
    slug: "npt", titulo: "O que significa NPT?", categoria: "Perfuração",
    respostaCurta: "NPT (Non-Productive Time) é o tempo de operação perdido por paradas não planejadas — falhas de equipamento, condições climáticas adversas, problemas técnicos ou de procedimento.",
    explicacao: "É um dos indicadores mais acompanhados na perfuração e na produção offshore, porque cada dia de operação de uma sonda ou unidade tem custo altíssimo.",
    comoFunciona: "Toda parada é classificada: tempo produtivo (a operação avançando conforme planejado) versus NPT (parada que não deveria ter acontecido). Empresas de perfuração e operadoras reportam o NPT como métrica de eficiência operacional e de gestão de risco.",
    porQueImporta: "Reduzir NPT é uma das formas mais diretas de baixar o custo de um poço — e é por isso que aparece com frequência em notícias e relatórios do setor sobre eficiência de operações.",
    aprofundamento: [["Como o NPT é medido", "O tempo da sonda é registrado no relatório diário de perfuração e classificado por atividade: o que avança o poço conta como tempo produtivo; paradas e retrabalho entram como NPT. Algumas empresas também acompanham o chamado tempo perdido invisível — operações que aconteceram, mas mais devagar do que o padrão."], ["Causas mais comuns", "Falha de equipamento da sonda, espera por condições de mar e vento, espera por material, embarcação ou equipe de serviço, e problemas de poço, como prisão da coluna ou perda de circulação do fluido de perfuração."], ["Por que pesa tanto", "Sondas offshore são contratadas por taxa diária elevada, e cada hora parada é paga sem avançar o poço. Por isso NPT é um indicador acompanhado de perto por operadoras e empresas de perfuração e influencia contratos, planos de manutenção e a rotina das equipes a bordo."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["NPT", "ROP", "WOB", "MODU"],
    relacionado: null
  },
  {
    slug: "troca-de-turma-offshore", titulo: "Como funciona uma troca de turma offshore?", categoria: "Rotina a bordo",
    respostaCurta: "Troca de turma (crew change) é o processo de substituição da tripulação embarcada por outra equipe, geralmente ao final de um período de escala (ex.: 14x14, 14x21).",
    explicacao: "Como a unidade fica no mar, a troca depende de transporte — normalmente helicóptero, partindo de uma base/aeroporto de apoio em terra (no Brasil, hubs como Macaé, Jacarepaguá, Cabo Frio e Vitória concentram esse fluxo).",
    comoFunciona: "Antes de embarcar, o trabalhador passa por check-in, pesagem de bagagem, treinamento de segurança válido (como HUET) e, em muitos casos, teste de alcoolemia. O voo leva a tripulação que está desembarcando de volta à base e traz a nova equipe. A operação é sequenciada para minimizar o tempo que a unidade fica com equipe reduzida.",
    porQueImporta: "Condições meteorológicas na base ou na unidade podem atrasar a troca de turma — por isso o OWNews acompanha o status dos aeroportos de apoio offshore em tempo real.",
    aprofundamento: [["Como é o dia da troca", "No dia marcado, o trabalhador se apresenta no aeroporto ou heliponto no horário informado pela empresa, faz check-in, pesa a bagagem, assiste ao briefing de segurança e recebe os equipamentos exigidos para o voo. Ao chegar à unidade, ocorre a passagem de serviço com quem está desembarcando: situação dos equipamentos, trabalhos em andamento e pontos de atenção."], ["Quando a troca atrasa", "Condições meteorológicas (teto, visibilidade, vento), manutenção de aeronave e restrições no helideck podem adiar voos. Atrasos no embarque costumam estender a permanência de quem já está a bordo. As regras de compensação dependem do acordo coletivo e da empresa."], ["Como se preparar", "Manter documentos e certificados exigidos pela empresa dentro da validade, conferir a lista do que levar e acompanhar a própria escala evita surpresas no dia. Ferramentas como Minha Escala, Meus Certificados e Checklist de Embarque ajudam nessa organização."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: [],
    relacionado: { label: "Ver condição dos aeroportos agora →", href: "/aeroportos" }
  },
  {
    slug: "plsv", titulo: "O que é uma embarcação PLSV?", categoria: "Subsea",
    respostaCurta: "PLSV (Pipe Laying Support Vessel) é uma embarcação especializada no lançamento de dutos flexíveis e rígidos no fundo do mar.",
    explicacao: "É um dos principais tipos de embarcação de apoio subsea usados na instalação de sistemas de produção submarinos, ao lado de outras como RSV (embarcação de reparo de risers) e navios de construção offshore em geral.",
    comoFunciona: "O duto é armazenado a bordo (em carretéis ou em compartimentos verticais) e lançado progressivamente enquanto a embarcação avança sobre a rota planejada, geralmente usando Posicionamento Dinâmico para manter a trajetória com precisão.",
    porQueImporta: "Sem essas embarcações, não é possível conectar poços submarinos, manifolds e unidades de produção — são parte essencial da infraestrutura que liga o poço ao FPSO ou plataforma.",
    aprofundamento: [["Como o PLSV lança as linhas", "As linhas flexíveis e umbilicais ficam armazenadas em carrosséis ou bobinas no convés. Durante o lançamento, a linha passa por um sistema vertical com tensionadores que controlam a descida até o fundo, enquanto ROVs acompanham a operação e fazem as conexões com equipamentos submarinos. O navio usa posicionamento dinâmico para se manter na rota exata."], ["Diferença para outras embarcações", "O PSV transporta suprimentos; o AHTS manuseia âncoras e reboca unidades; o RSV dá suporte a ROVs em inspeção e intervenção. O PLSV é o especialista em instalar dutos e umbilicais — função central no Brasil, onde os campos do pré-sal usam extensamente linhas flexíveis."], ["Quem trabalha a bordo", "Além da tripulação marítima, há equipes de projeto submarino, técnicos de ROV, operadores de guindaste e de sistemas de lançamento, que se revezam em turnos para manter a operação contínua."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["Umbilical", "Manifold", "Flowline"],
    relacionado: { label: "Ver Diretório Offshore (Subsea/ROV) →", href: "/empresas" }
  },
  {
    slug: "rov", titulo: "O que é ROV?", categoria: "Subsea",
    respostaCurta: "ROV (Remotely Operated Vehicle) é um veículo submarino não tripulado, operado remotamente da superfície, usado para inspeção, manutenção e intervenção em equipamentos subsea.",
    explicacao: "É controlado por um piloto a bordo de uma embarcação ou unidade, através de um cabo umbilical que transmite energia, comandos e imagem de vídeo em tempo real.",
    comoFunciona: "Equipado com câmeras, luzes, sonares e braços manipuladores, o ROV realiza tarefas como inspeção visual de estruturas, abertura/fechamento de válvulas subsea e apoio a operações de lançamento de linhas — em profundidades onde o mergulho humano não é viável.",
    porQueImporta: "É a principal forma de \"enxergar e agir\" no fundo do mar em águas profundas, essencial para a manutenção de todo o sistema submarino de produção do pré-sal.",
    aprofundamento: [["Tipos de ROV", "ROVs de observação são menores e carregam basicamente câmeras e sensores. ROVs work class têm braços manipuladores, ferramentas hidráulicas e potência para tarefas pesadas, como operar válvulas e auxiliar instalações. O veículo é lançado por um sistema de lançamento e recuperação e, em muitos casos, usa um módulo intermediário que gerencia o cabo."], ["A equipe de ROV", "A operação é contínua e feita por equipes com supervisor, pilotos e técnicos, que se alternam nos controles e na manutenção elétrica, eletrônica e hidráulica do sistema. Formação técnica em mecânica, eletrônica ou eletroeletrônica é comum na porta de entrada da função."], ["Onde o ROV trabalha", "Em navios de apoio a ROV, em embarcações de instalação como os PLSVs e em sondas de perfuração, onde acompanha o BOP e o riser no fundo do mar."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["Umbilical"],
    relacionado: { label: "Ver função ROV em Funções a Bordo →", href: "/funcoes/rov" }
  },
  {
    slug: "completacao", titulo: "O que é completação de poço?", categoria: "Produção",
    respostaCurta: "Completação é o conjunto de operações que transforma um poço recém-perfurado em um poço pronto para produzir (ou injetar), instalando os equipamentos definitivos de fundo e de superfície.",
    explicacao: "Vem depois da fase de perfuração propriamente dita e antes do início da produção comercial do poço.",
    comoFunciona: "Inclui a descida da coluna de produção, instalação de equipamentos de segurança de subsuperfície, canhoneio (perfuração controlada do revestimento para conectar o poço ao reservatório) e, na cabeça do poço, a instalação da árvore de natal, que controla o fluxo.",
    porQueImporta: "Uma completação bem projetada afeta diretamente a produtividade do poço ao longo de toda sua vida útil — é uma das decisões de engenharia mais determinantes do projeto.",
    aprofundamento: [["As principais etapas", "Depois da perfuração, o poço é limpo e recebe a coluna de produção, com equipamentos como packers, que isolam trechos do poço, e a válvula de segurança de subsuperfície. O canhoneio abre furos no revestimento para ligar o reservatório ao poço. Em alguns casos, a rocha é estimulada para melhorar o fluxo. Por fim, instala-se a árvore de natal — em poços submarinos, a árvore de natal molhada, no fundo do mar."], ["Completação inteligente", "Muitos poços do pré-sal usam válvulas de controle de fluxo e sensores permanentes de pressão e temperatura, que permitem gerenciar diferentes zonas do reservatório a partir da superfície, sem nova intervenção com sonda."], ["Quem participa", "A sonda, a equipe de completação da operadora e empresas de serviços de poço, que fornecem equipamentos e especialistas para cada etapa."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["Christmas Tree", "Casing", "Liner"],
    relacionado: null
  },
  {
    slug: "descomissionamento", titulo: "O que é descomissionamento offshore?", categoria: "Produção",
    respostaCurta: "Descomissionamento é o processo de encerrar com segurança a operação de um poço, unidade ou infraestrutura offshore ao final de sua vida útil.",
    explicacao: "Envolve, entre outras etapas, o tamponamento definitivo dos poços, a remoção ou o abandono seguro de equipamentos submarinos e, no caso de plataformas fixas ou unidades flutuantes, sua retirada, reciclagem ou (em alguns países) conversão em recife artificial, conforme a regulação aplicável.",
    comoFunciona: "É um processo regulado, que exige planejamento técnico e ambiental específico para cada unidade — o método e o cronograma variam conforme o tipo de instalação e a legislação do país.",
    porQueImporta: "Com o amadurecimento de campos historicamente importantes (como a Bacia de Campos), o descomissionamento vem se tornando uma frente de trabalho crescente no setor offshore brasileiro.",
    aprofundamento: [["Como o processo acontece no Brasil", "O descomissionamento começa anos antes, com um programa de descomissionamento apresentado à ANP e avaliado também por órgãos como Ibama e Marinha. As etapas incluem o tamponamento e abandono definitivo dos poços, a retirada ou o tratamento de linhas e equipamentos submarinos, a desconexão e o reboque da unidade e a destinação final, como desmantelamento e reciclagem em estaleiro."], ["Por que gera trabalho", "A Bacia de Campos concentra muitas unidades e poços maduros. O descomissionamento demanda sondas e embarcações para abandono de poços, serviços submarinos, estaleiros de desmantelamento e monitoramento ambiental — uma frente de trabalho que cresce à medida que campos antigos encerram a produção."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: ["Casing", "Christmas Tree"],
    relacionado: null
  },
  {
    slug: "transporte-aereo-offshore", titulo: "Como funciona o transporte aéreo offshore?", categoria: "Rotina a bordo",
    respostaCurta: "O transporte de trabalhadores entre a base em terra e as unidades offshore é feito majoritariamente de helicóptero, operado por empresas especializadas em aviação offshore.",
    explicacao: "No Brasil, esse fluxo se concentra em aeroportos e heliportos de apoio à Bacia de Campos, ao pré-sal e às demais bacias produtoras — bases como Macaé, Jacarepaguá, Cabo Frio, Maricá, Farol de São Tomé e Vitória.",
    comoFunciona: "Antes do voo, o passageiro passa por check-in, pesagem de bagagem e conferência dos certificados que a operadora contratante exige — o treinamento de escape de aeronave submersa (HUET ou T-HUET) válido costuma estar entre eles. A exigência vem da empresa e do contrato, não de uma norma geral da ANAC. O voo segue rotas e janelas meteorológicas monitoradas, podendo ser adiado por condições de tempo desfavoráveis.",
    porQueImporta: "É o elo logístico que viabiliza toda a operação com tripulação embarcada — por isso o OWNews acompanha em tempo real a condição meteorológica e operacional desses aeroportos.",
    aprofundamento: [["As etapas do voo", "O passageiro faz check-in, tem bagagem e peso conferidos, assiste ao vídeo ou briefing de segurança e recebe os equipamentos definidos pela operadora para o voo sobre o mar. O pouso é em helideck, onde a equipe da unidade coordena desembarque, bagagem e carga."], ["O que pode impedir o voo", "Teto e visibilidade baixos, vento forte, condições do helideck, limitação de peso (passageiros, bagagem e combustível) e manutenção das aeronaves. Por isso os aeroportos e helipontos que atendem as bacias acompanham de perto a meteorologia aeronáutica."], ["Quem opera", "Empresas de táxi aéreo especializadas operam os helicópteros sob contrato com as operadoras de petróleo, a partir de bases como Jacarepaguá, Macaé, Cabo Frio, Maricá, Farol de São Tomé e Vitória. O painel de Aeroportos do OWNews mostra as condições dessas bases."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: [],
    relacionado: { label: "Ver condição dos aeroportos agora →", href: "/aeroportos" }
  },
  {
    slug: "bacias-sedimentares", titulo: "O que são bacias sedimentares?", categoria: "Geologia",
    respostaCurta: "Bacia sedimentar é uma grande depressão da crosta terrestre onde se acumularam camadas de sedimentos ao longo de milhões de anos — o ambiente geológico onde o petróleo e o gás se formam e ficam armazenados.",
    explicacao: "No Brasil, as principais bacias produtoras de petróleo e gás ficam na margem continental (offshore): Campos, Santos (onde está a maior parte do pré-sal), Espírito Santo, entre outras ao longo da costa.",
    comoFunciona: "Ao longo do tempo geológico, matéria orgânica soterrada sob camadas sucessivas de sedimento, sob pressão e temperatura específicas, se transforma em óleo e gás — que depois migram e ficam retidos em rochas-reservatório sob uma camada selante (como o sal, no caso do pré-sal).",
    porQueImporta: "Entender a bacia de um campo ajuda a explicar escolhas de engenharia inteiras — profundidade de lâmina d'água, tipo de unidade usada, distância até a costa — que aparecem constantemente nas notícias do setor.",
    aprofundamento: [["As principais bacias offshore do Brasil", "Santos concentra o pré-sal e a maior parte da produção atual. Campos é a bacia histórica, com grande número de unidades e campos maduros. Espírito Santo, Sergipe-Alagoas e Potiguar também têm produção marítima. A Margem Equatorial — que inclui Foz do Amazonas, Pará-Maranhão, Barreirinhas, Ceará e Potiguar — é a principal fronteira exploratória."], ["Pré-sal e pós-sal", "O pré-sal é formado por reservatórios carbonáticos abaixo de uma espessa camada de sal, em águas ultraprofundas, revelados a partir de meados dos anos 2000. O pós-sal reúne reservatórios acima dessa camada, base da produção da Bacia de Campos por décadas."], ["Por que isso importa para quem trabalha", "A geografia das bacias define onde ficam bases, aeroportos e estaleiros — e, portanto, onde estão as oportunidades. Rio de Janeiro e Espírito Santo concentram a operação atual; novas fronteiras podem levar atividade a estados do Norte e do Nordeste."]],
    atualizadoEm: "2026-10-17",
    termosRelacionados: [],
    relacionado: { label: "Ver unidades no Radar Offshore →", href: "/radar" }
  },
  {
    slug: "diferenca-plataforma-sonda-fpso", titulo: "Qual a diferença entre plataforma, sonda e FPSO?", categoria: "Comparativo",
    respostaCurta: "Sonda perfura o poço; plataforma fixa e FPSO produzem o que o poço já perfurado libera — cada termo descreve uma função diferente no ciclo de vida de um campo, mesmo quando leigos os usam como sinônimos.",
    explicacao: "\"Sonda\" (ou MODU) é a unidade que perfura o poço e depois normalmente vai embora — pode ser um drillship, uma semissubmersível ou um jack-up. \"Plataforma\" é um termo genérico para uma unidade de produção, que pode ser fixa (apoiada no fundo, típica de águas rasas) ou flutuante. \"FPSO\" é um tipo específico de unidade de produção flutuante, que além de produzir também armazena e transfere o óleo — diferente de uma plataforma fixa, que normalmente escoa a produção por duto.",
    comoFunciona: "Na prática, o ciclo típico de um campo é: a sonda perfura o poço → a completação prepara o poço para produzir → uma unidade de produção (plataforma fixa, FPSO ou outra) recebe o óleo e o gás e os processa/escoa.",
    porQueImporta: "Confundir os três é um erro comum em quem está começando no setor — e entender a diferença ajuda a interpretar corretamente qualquer notícia sobre uma nova descoberta, contrato ou projeto offshore.",
    termosRelacionados: ["FPSO", "MODU", "Drillship"],
    relacionado: { label: "Ver todas as unidades no Radar Offshore →", href: "/radar" }
  },
  /* ---- Missão AdSense Recovery 1.0 (2026-10-06) — verbetes novos ----
     Cada verbete abaixo tem `fontes` (documentos públicos que sustentam o
     texto) e `atualizadoEm`. Onde o conteúdo depende de experiência de
     quem trabalha a bordo, `contribuicaoHumanaPendente: true` deixa isso
     explícito na página — a lógica geral está escrita; relato pessoal,
     números e procedimentos específicos NÃO foram inventados. */
  {
    slug: "margem-equatorial", titulo: "O que é a Margem Equatorial?", categoria: "Exploração",
    respostaCurta: "Margem Equatorial é o nome dado ao conjunto de bacias sedimentares da costa norte e nordeste do Brasil — Foz do Amazonas, Pará-Maranhão, Barreirinhas, Ceará e Potiguar — considerado a principal nova fronteira exploratória do país.",
    explicacao: "O interesse na região cresceu com as descobertas na Guiana e no Suriname, que compartilham a mesma geologia do outro lado da fronteira marítima. No Brasil, o bloco mais acompanhado é o FZA-M-59, na bacia da Foz do Amazonas, onde a Petrobras perfura o poço Morpho (1-BRSA-1405-APS) em lâmina d'água de 2.886 metros, na costa do Amapá. A empresa anunciou uma descoberta de petróleo no poço em agosto de 2026 e, em outubro, um segundo intervalo com óleo em profundidade maior.",
    comoFunciona: "Uma descoberta não é um campo. Depois do poço pioneiro, a operadora precisa perfurar poços de delimitação para medir o tamanho e a qualidade do reservatório, e só então decidir se o projeto é comercial. No FZA-M-59, o Ibama já licenciou três novos poços, previstos para o primeiro trimestre de 2027. Em paralelo, a ANP aprovou em outubro de 2026 o desenho de 11 novos setores exploratórios (501 blocos, lâmina d'água acima de 3.000 metros) na região, que ainda dependem de avaliação ambiental antes de entrar em qualquer leilão.",
    porQueImporta: "Para quem trabalha offshore, a Margem Equatorial significa operação de águas ultraprofundas, longe das bases tradicionais do Sudeste: navios-sonda, embarcações de apoio e logística aérea a partir do Norte e Nordeste. O Plano de Negócios da Petrobras prevê 15 poços na região, com US$ 2,5 bilhões reservados para isso. O que ainda não existe é produção: tudo até aqui é exploração e avaliação.",
    termosRelacionados: ["LDA", "Drillship", "MODU"],
    relacionado: { label: "Como funciona uma sonda de perfuração →", href: "/explica/sonda-de-perfuracao" },
    fontes: [
      { nome: "Agência Petrobras — Petrobras descobre petróleo em novo intervalo na Margem Equatorial (out/2026)", url: "https://agencia.petrobras.com.br/" },
      { nome: "ANP — Diretoria aprova 11 novos setores exploratórios na Margem Equatorial (2/10/2026)", url: "https://www.gov.br/anp/pt-br" }
    ],
    atualizadoEm: "2026-10-06"
  },
  {
    slug: "oferta-permanente", titulo: "O que é a Oferta Permanente da ANP?", categoria: "Exploração",
    respostaCurta: "Oferta Permanente é o modelo pelo qual a ANP disponibiliza blocos exploratórios de forma contínua: as áreas ficam em oferta o tempo todo e os leilões (chamados de ciclos) acontecem quando há empresas interessadas.",
    explicacao: "Antes, a ANP realizava rodadas de licitação em datas fixas, com um conjunto fechado de blocos. Na Oferta Permanente, o estoque de áreas fica publicado e qualquer empresa habilitada pode manifestar interesse; a agência então organiza um ciclo de ofertas. Existem duas modalidades: a Oferta Permanente de Concessão (OPC), para áreas fora do polígono do pré-sal, e a Oferta Permanente de Partilha (OPP), para áreas do pré-sal, em que a União recebe parte do óleo produzido.",
    comoFunciona: "A empresa apresenta garantia de oferta e, na sessão pública, vence quem oferece o maior bônus de assinatura (concessão) ou o maior excedente em óleo para a União (partilha), respeitando o programa exploratório mínimo. O 6º Ciclo da OPC, em 7 de outubro de 2026, ofertou 313 blocos em nove bacias; a 4ª OPP, 13 áreas do pré-sal. Nem todo bloco aprovado pela ANP entra automaticamente: setores novos, como os da Margem Equatorial, ainda passam por avaliação ambiental e manifestação dos ministérios de Minas e Energia e do Meio Ambiente.",
    porQueImporta: "Cada ciclo define onde haverá sísmica, perfuração e, anos depois, produção — ou seja, onde estarão as sondas, as embarcações e as vagas. Blocos arrematados não geram emprego imediato: o programa exploratório mínimo costuma levar anos entre a assinatura do contrato e o primeiro poço.",
    termosRelacionados: ["ANP", "Bônus de assinatura"],
    relacionado: { label: "O que são bacias sedimentares →", href: "/explica/bacias-sedimentares" },
    fontes: [
      { nome: "ANP — Oferta Permanente (página oficial)", url: "https://www.gov.br/anp/pt-br/assuntos/exploracao-e-producao-de-oleo-e-gas/rodadas-anp/oferta-permanente" }
    ],
    atualizadoEm: "2026-10-06"
  },
  {
    slug: "leilao-spot-ppsa", titulo: "O que é o leilão spot da PPSA?", categoria: "Mercado",
    respostaCurta: "Nos contratos de partilha do pré-sal, parte do petróleo e do gás produzidos pertence à União. A PPSA (Pré-Sal Petróleo S.A.) é a empresa pública que gerencia esses contratos e vende esse óleo — e o leilão spot é a venda de cargas avulsas, uma a uma.",
    explicacao: "Diferentemente de um contrato de longo prazo, no leilão spot a PPSA oferta cargas específicas (um volume de um campo, para carregamento em determinado mês) e as empresas habilitadas dão lances em sessão pública, por viva voz. O preço é referenciado ao Brent datado, com um diferencial ofertado por cada participante. Pode acontecer de parte das cargas não encontrar comprador e voltar a leilão em sessão posterior, como ocorreu com cargas de Búzios em setembro e outubro de 2026.",
    comoFunciona: "A PPSA publica o edital com os lotes (campo, unidade de produção, janela de carregamento e volume estimado). No dia, as empresas habilitadas — petroleiras e tradings — competem pelo lote; a vencedora retira a carga diretamente na unidade (um FPSO, por exemplo) com navio aliviador, dentro da janela combinada. Os valores finais só são divulgados depois do embarque. Em 2026 a PPSA também passou a leiloar o gás da União: o primeiro leilão de gás, em 22 de outubro, ofertou 1,1 milhão de metros cúbicos por dia para 2027.",
    porQueImporta: "O que para o mercado é uma carga vendida, para quem está a bordo é um offloading programado: operação de transferência de óleo para o navio aliviador, com data e volume definidos pelo resultado do leilão. É também um indicador de quanto o pré-sal rende para a União além dos royalties.",
    termosRelacionados: ["FPSO", "Offloading", "Brent"],
    relacionado: { label: "O que é um FPSO →", href: "/explica/fpso" },
    fontes: [
      { nome: "PPSA — Comercialização do petróleo e gás da União (página oficial)", url: "https://www.presalpetroleo.gov.br/" }
    ],
    atualizadoEm: "2026-10-06"
  },
  {
    slug: "areas-da-sonda", titulo: "Quais são as áreas de uma sonda de perfuração?", categoria: "Perfuração",
    respostaCurta: "Uma sonda offshore é dividida em áreas com funções distintas: piso de perfuração (drill floor), convés e área de tubos, sistema de lama, praça de máquinas, passadiço (em navios-sonda e semissubmersíveis com posicionamento dinâmico), acomodações e heliponto.",
    explicacao: "Saber onde cada área fica ajuda a entender as funções a bordo. O drill floor é onde a coluna de perfuração é montada e descida; ali trabalham plataformistas, torristas e sondadores. O convés (deck) concentra movimentação de carga, guindastes e armazenagem de tubos — é a área do roustabout, do assistente de guindasteiro, do guindasteiro e do deck pusher. O sistema de lama (tanques, bombas, peneiras) prepara e trata o fluido de perfuração. Em unidades flutuantes, o moonpool é a abertura no casco por onde passam o riser e o BOP.",
    comoFunciona: "As áreas se encadeiam durante a perfuração: tubos saem do convés para o drill floor, o fluido de perfuração circula entre o sistema de lama e o poço, o BOP fica no fundo do mar ligado à sonda pelo riser, e o passadiço mantém a posição da unidade sobre o poço. Acomodações, refeitório e heliponto formam a área de vivência, separada da área industrial por regras de acesso e de EPI definidas pela operadora.",
    porQueImporta: "Vagas offshore são anunciadas por função, e cada função pertence a uma dessas áreas. Entender a divisão ajuda a ler a descrição de uma vaga, a saber a quem cada cargo reporta e a enxergar o caminho de progressão — por exemplo, de roustabout a deck pusher na trilha de convés.",
    termosRelacionados: ["BOP", "Riser", "MODU", "Drillship"],
    relacionado: { label: "Funções a bordo de uma sonda →", href: "/carreiras/sonda-de-perfuracao" },
    fontes: [
      { nome: "OWNews — Carreiras: sonda de perfuração (estrutura organizacional por área)", url: "https://ownews.com.br/carreiras/sonda-de-perfuracao" }
    ],
    atualizadoEm: "2026-10-06",
    contribuicaoHumanaPendente: true
  },
  {
    slug: "logistica-embarque-desembarque", titulo: "Como funciona a logística de embarque e desembarque?", categoria: "Vida a bordo",
    respostaCurta: "O embarque offshore começa em terra: convocação pela empresa, apresentação na base de embarque com documentos e certificados em dia, briefing de segurança e, na maioria das unidades, voo de helicóptero até a plataforma, FPSO ou sonda. O desembarque é o caminho inverso, na troca de turma.",
    explicacao: "A empresa contratante informa data, horário e local de apresentação. As bases aéreas mais citadas no Sudeste são Macaé, Cabo Frio e Vitória; em 2026 a Petrobras contratou também voos de troca de turma para Búzios a partir de Maricá (RJ). Na base, há conferência de documentos e dos certificados exigidos para aquela unidade — geralmente treinamento básico de segurança e escape de helicóptero (HUET) estão entre eles —, pesagem de bagagem e briefing. Para unidades mais próximas da costa ou em determinadas operações, o transporte pode ser marítimo.",
    comoFunciona: "No dia da troca de turma, quem está de folga embarca e quem está embarcado desembarca, normalmente no mesmo voo. Atrasos por condição meteorológica, manutenção da aeronave ou operação na unidade são comuns e fazem parte da rotina; a informação oficial vem sempre da empresa. Ao chegar, há uma indução de segurança da unidade antes de iniciar o trabalho. Quem embarca pela primeira vez costuma receber orientação específica da empresa sobre o que pode e o que não pode levar.",
    porQueImporta: "Perder a apresentação na base, chegar com certificado vencido ou com bagagem fora do padrão da empresa pode significar não embarcar — e isso afeta toda a equipe, porque a troca de turma depende de o substituto chegar. Organizar certificados e escala com antecedência é a parte do processo que depende só do trabalhador.",
    termosRelacionados: ["HUET", "CBSP"],
    relacionado: { label: "Certificados Offshore: como pensar a validade →", href: "/certificados-offshore" },
    fontes: [
      { nome: "OWNews — Guia: embarque de helicóptero", url: "https://ownews.com.br/guias/embarque-de-helicoptero" },
      { nome: "PetroNotícias — CHC: contrato de troca de equipes em Búzios a partir de Maricá (out/2026)", url: "https://petronoticias.com.br/" }
    ],
    atualizadoEm: "2026-10-06",
    contribuicaoHumanaPendente: true
  }
];
