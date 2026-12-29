// Funções a bordo (FUNCOES_OFFSHORE), complemento das funções de sonda e trilhas de carreira.
// Fase A da modularização (29/12/2026): dado puro, copiado byte a byte do worker.js.
// O worker.js importa daqui; nenhum valor mudou. Ver docs/MODULARIZACAO-FASE-A-2026-12-29.md.

export const CAMINHO_DECK = ["roustabout", "assistente-guindasteiro", "guindasteiro", "deck-pusher"];

export const CAMINHO_DRILLING = ["plataformista", "plataformista-lider", "assistente-torrista", "torrista-derrickman", "assistant-driller", "driller", "toolpusher", "superintendente-perfuracao"];

export const CAMINHO_MAQUINAS_SUBALTERNOS = ["moco-de-maquinas", "marinheiro-de-maquinas", "condutor-de-maquinas"];

export const CAMINHO_MAQUINAS_OFICIAIS = ["2-oficial-de-maquinas", "1-oficial-de-maquinas", "chefe-de-maquinas"];

export const CAMINHO_NAUTICA = ["oficial-de-nautica", "imediato", "comandante"];

export const CAMINHO_DP = ["dpo", "senior-dpo"];

export const FUNCOES_OFFSHORE = [
  { slug: "roustabout", nome: "Auxiliar de Plataforma", area: "deck",
    nomeAntigo: "Antigamente conhecido como Homem de Área / Roustabout.",
    resumo: "Atua nas atividades gerais de convés, organização da área, apoio às operações e movimentação de cargas.",
    caminhoCarreira: CAMINHO_DECK },
  { slug: "assistente-guindasteiro", nome: "Assistente de Guindasteiro", area: "deck",
    resumo: "Apoia o Operador de Guindaste nas operações de movimentação de cargas, preparação das áreas e atividades de convés.",
    caminhoCarreira: CAMINHO_DECK },
  { slug: "guindasteiro", nome: "Operador de Guindaste", area: "deck",
    nomeAntigo: "Também chamado de Guindasteiro.",
    resumo: "Opera os guindastes da unidade nas movimentações de cargas, seguindo o planejamento, os procedimentos e os limites operacionais.",
    caminhoCarreira: CAMINHO_DECK },
  { slug: "deck-pusher", nome: "Deck Pusher", area: "deck",
    resumo: "Supervisiona e coordena as atividades da equipe de Deck, incluindo as operações de convés e movimentação de cargas.",
    caminhoCarreira: CAMINHO_DECK },
  /* ---------- Auditoria da trilha de Perfuração — 2026-09-17 ----------
     Feedback recebido: ausência de Night/Senior Toolpusher. Pesquisado no
     Energy Glossary (SLB, glossary.slb.com — referência técnica do setor,
     sucessor do antigo "Schlumberger Oilfield Glossary") e páginas de
     carreira de drilling contractors (Transocean, Valaris). Nenhuma dessas
     fontes lista "Night Toolpusher" ou "Senior Toolpusher" como cargo
     padronizado e distinto — o próprio verbete de Toolpusher do Energy
     Glossary não os menciona. Achado honesto: são variações reais do
     mercado (turno da noite / maior senioridade dentro da mesma função),
     não uma categoria universal documentada — tratadas como nota dentro do
     próprio Toolpusher, não como páginas/slugs separados, exatamente para
     não inventar uma hierarquia que as fontes não sustentam. Mesma fonte
     confirmou "drilling foreman" e "pusher" como sinônimos de Toolpusher,
     e a ordem Derrickman → Assistant Driller → Driller em sondas offshore
     maiores (nas menores/terrestres, Derrickman fica em segundo depois do
     Driller) — o que confirma a ordem já usada em CAMINHO_DRILLING. */
  { slug: "plataformista", nome: "Plataformista", area: "drilling",
    nomeAntigo: "Termo internacional equivalente: Roughneck.",
    resumo: "Atua diretamente no piso da sonda, apoiando as operações de perfuração e o manuseio dos equipamentos e componentes da coluna.",
    caminhoCarreira: CAMINHO_DRILLING,
    fontes: [{ label: "Energy Glossary (SLB) — Roughneck", url: "https://glossary.slb.com/en/terms/r/roughneck" }] },
  { slug: "plataformista-lider", nome: "Plataformista Líder", area: "drilling",
    nomeAntigo: "Termo internacional próximo: Lead Roughneck (correspondência não confirmada em fonte primária — é uma composição direta de \"líder\" + \"plataformista/roughneck\", não uma equivalência documentada formalmente).",
    resumo: "Função intermediária de liderança da equipe de plataformistas, apoiando a coordenação das atividades no piso da sonda. Pode variar conforme a empresa — nem toda operadora usa essa nomenclatura ou mantém esse cargo como uma posição própria.",
    caminhoCarreira: CAMINHO_DRILLING },
  { slug: "assistente-torrista", nome: "Assistente de Torrista (Bombeiro)", area: "drilling",
    nomeAntigo: "Termo internacional equivalente: Assistant Derrickman. Em algumas operações, parte destas atividades (bombas de lama) pode ser referida como \"Pumpman\" — não confirmado como cargo próprio e distinto no Brasil nesta pesquisa.",
    resumo: "Atua no suporte ao Torrista (Derrickman) e nas atividades relacionadas ao sistema de lama e aos equipamentos da área. A nomenclatura pode variar conforme a empresa.",
    caminhoCarreira: CAMINHO_DRILLING },
  { slug: "torrista-derrickman", nome: "Torrista (Derrickman)", area: "drilling",
    resumo: "Atua nas operações relacionadas à coluna de perfuração e nos sistemas de fluido de perfuração, trabalhando na plataforma elevada da torre (monkeyboard) durante as manobras de coluna.",
    caminhoCarreira: CAMINHO_DRILLING,
    fontes: [{ label: "Energy Glossary (SLB) — Derrickman", url: "https://glossary.slb.com/en/terms/d/derrickman" }] },
  { slug: "assistant-driller", nome: "Assistant Driller", area: "drilling",
    resumo: "Auxilia o Driller na condução das operações e no acompanhamento dos equipamentos e parâmetros da perfuração. Em sondas offshore de maior porte, costuma ficar posicionado entre o Torrista/Derrickman e o Driller na linha de frente da operação.",
    caminhoCarreira: CAMINHO_DRILLING },
  { slug: "driller", nome: "Driller", area: "drilling",
    resumo: "Opera e controla os principais equipamentos de perfuração (bombas, sonda de perfuração, mesa rotativa) a partir do painel de controle e conduz a operação conforme o programa do poço, supervisionando diretamente a equipe de piso.",
    caminhoCarreira: CAMINHO_DRILLING,
    fontes: [{ label: "Energy Glossary (SLB) — Driller", url: "https://glossary.slb.com/en/terms/d/driller" }] },
  { slug: "toolpusher", nome: "Toolpusher", area: "drilling",
    nomeAntigo: "Também chamado de Drilling Foreman ou Pusher. Em operações com equipe grande/24h, é comum existir uma divisão informal entre um Toolpusher do turno da noite (\"Night Toolpusher\") e um Toolpusher mais experiente/sênior (\"Senior Toolpusher\"), que pode assumir responsabilidades adicionais e interface mais direta com o Drilling Superintendent — mas isso varia por empresa/operação e NÃO foi encontrado como categoria padronizada em fontes técnicas do setor (Energy Glossary/SLB) nem em páginas de carreira de drilling contractors consultadas nesta pesquisa. Tratamos aqui como variação real de mercado, não como um degrau formal e universal da carreira.",
    resumo: "Supervisiona a equipe e as atividades de perfuração no local, administra materiais, sobressalentes e pessoal da operação, e serve de elo entre a equipe de perfuração e o representante da operadora (Company Man) a bordo.",
    caminhoCarreira: CAMINHO_DRILLING,
    fontes: [{ label: "Energy Glossary (SLB) — Tool Pusher", url: "https://glossary.slb.com/en/terms/t/toolpusher" }] },
  { slug: "superintendente-perfuracao", nome: "Superintendente de Perfuração", area: "drilling",
    resumo: "Responsável pela gestão e supervisão geral das operações de perfuração — em algumas empresas atua a partir de terra acompanhando uma ou mais sondas, em outras é uma posição embarcada; a estrutura exata varia conforme a operadora/contratada. Não foi possível confirmar nesta pesquisa a existência de um cargo formal e documentado de \"DSL/Drilling Section Leader\" como camada adicional entre Toolpusher e Superintendente — se existir, é nomenclatura específica de empresa, não um padrão de mercado confirmado.",
    caminhoCarreira: CAMINHO_DRILLING },
  { slug: "rov", nome: "ROV", area: "subsea",
    resumo: "Opera veículos subaquáticos remotamente operados (ROVs) para inspeção, manutenção e apoio a operações submarinas." },
  { slug: "subsea", nome: "Subsea", area: "subsea",
    resumo: "Atua em operações e equipamentos submarinos — árvores de natal molhadas, dutos, conexões e sistemas de produção subsea." },
  { slug: "tecnico-seguranca-trabalho", nome: "Técnico de Segurança do Trabalho", area: "seguranca",
    resumo: "Acompanha e fiscaliza o cumprimento das normas de segurança (NRs) a bordo, prevenção de acidentes e resposta a emergências." },
  { slug: "mecanico", nome: "Mecânico", area: "engine",
    resumo: "Realiza manutenção preventiva e corretiva de motores, bombas e equipamentos mecânicos da unidade." },
  { slug: "eletricista", nome: "Eletricista", area: "engine",
    resumo: "Realiza manutenção e reparo de sistemas elétricos, geradores e painéis de energia a bordo." },
  { slug: "radio-operador", nome: "Rádio Operador", area: "marine",
    resumo: "Responsável pelas comunicações da unidade — rádio, telefonia e sistemas de telecomunicação marítima." },
  { slug: "enfermeiro-offshore", nome: "Enfermeiro Offshore", area: "seguranca",
    resumo: "Presta atendimento de saúde e primeiros socorros a bordo, atua na prevenção e nas emergências médicas da tripulação." },
  /* ---------- Pesquisado em 2026-09-17 (NORMAM-101/DPC, CBO, Nautical
     Institute, vagas reais) — ver especificacoes/ para a pesquisa completa
     com fontes por atributo. NORMAM-101/DPC reorganizou e substituiu o
     antigo NORMAM-13 a partir de 02/10/2023. */
  { slug: "almoxarife", nome: "Almoxarife", area: "logistica",
    resumo: "Responsável pela gestão física e administrativa do almoxarifado/estoque a bordo: recebimento, conferência, armazenamento, controle e expedição de materiais e sobressalentes da unidade. Foco em materiais/estoque — não é a mesma função do Clerk (ver função separada).",
    certificacoes: [
      { requisito: "Ensino médio completo (frequentemente técnico em logística/administração)", classificacao: "EXIGENCIA_COMUM_EMPRESA" },
      { requisito: "Treinamento de sobrevivência/segurança offshore (NR-37) para embarque", classificacao: "OBRIGATORIO_REGULAMENTO" }
    ],
    fontes: [{ label: "Salário.com.br — CBO 414105 Almoxarife", url: "https://www.salario.com.br/ocupacao/cargos/cbo-414105-cargos/" }] },
  { slug: "clerk", nome: "Clerk (Rig Clerk / Offshore Clerk)", area: "logistica",
    resumo: "NÃO CONFIRMADO com fonte primária brasileira nesta pesquisa — nenhuma vaga real de \"Clerk offshore\" no Brasil foi localizada. Com base no entendimento geral da indústria internacional (não verificado hoje contra uma fonte primária), o Clerk costuma ser um cargo administrativo de bordo mais amplo que o Almoxarife: documentação, manifestos de carga, apoio ao controle de pessoas a bordo (POB) e interface com a base em terra. Trate esta descrição como hipótese plausível, não como fato consolidado — pesquisa adicional é necessária antes de tratá-la como definitiva.",
    certificacoes: [
      { requisito: "Ensino médio/técnico em administração", classificacao: "EXIGENCIA_COMUM_EMPRESA" },
      { requisito: "Treinamento de sobrevivência/segurança offshore (NR-37) para embarque", classificacao: "OBRIGATORIO_REGULAMENTO" }
    ] },
  { slug: "moco-de-maquinas", nome: "Moço de Máquinas", area: "engine",
    resumo: "Categoria de entrada da Seção de Máquinas: auxilia em tarefas gerais de manutenção, limpeza e apoio na praça de máquinas, sob supervisão dos oficiais. Termo de uso consolidado no setor — não localizado literalmente no trecho do NORMAM-101/DPC consultado nesta pesquisa.",
    certificacoes: [{ requisito: "Caderneta de Inscrição e Registro (CIR) como aquaviário", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_MAQUINAS_SUBALTERNOS,
    fontes: [{ label: "NORMAM-101/DPC — Marinha do Brasil", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "marinheiro-de-maquinas", nome: "Marinheiro de Máquinas", area: "engine",
    resumo: "Categoria intermediária de subalterno da Seção de Máquinas, com mais experiência que o Moço de Máquinas, realizando manutenção e operação básica de equipamentos sob supervisão.",
    certificacoes: [{ requisito: "CIR + curso de formação/ascensão de categoria", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_MAQUINAS_SUBALTERNOS,
    fontes: [{ label: "NORMAM-101/DPC — Marinha do Brasil", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "condutor-de-maquinas", nome: "Condutor de Máquinas", area: "engine",
    resumo: "Categoria confirmada explicitamente no NORMAM-101/DPC (código CDM) na Seção de Máquinas — é uma habilitação própria, tipicamente associada à condução/operação de máquinas em embarcações de apoio/menor porte, com responsabilidade sobre a praça de máquinas dentro dos limites de potência propulsora da habilitação.",
    certificacoes: [{ requisito: "Curso de formação/habilitação Condutor de Máquinas (CDM) + registro CIR", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_MAQUINAS_SUBALTERNOS,
    fontes: [{ label: "NORMAM-101/DPC — Marinha do Brasil", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "2-oficial-de-maquinas", nome: "2º Oficial de Máquinas", area: "engine",
    resumo: "Primeiro degrau da carreira de oficial de máquinas (categoria 2OM, confirmada no NORMAM-101/DPC). Na prática de bordo, faz plantão como Oficial de Quarto de Máquinas — a função de vigilância da praça de máquinas durante seu turno, equivalente na Seção de Máquinas ao que o Oficial de Quarto de Navegação é na Seção de Convés (são funções distintas, exercidas por oficiais de carreiras diferentes). Realiza manutenção e operação de sistemas de propulsão e auxiliares sob orientação do Chefe de Máquinas.",
    certificacoes: [{ requisito: "Curso de Formação de Oficial de Máquinas (Marinha/SEPM) + registro CIR como 2OM", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_MAQUINAS_OFICIAIS,
    fontes: [{ label: "NORMAM-101/DPC — Marinha do Brasil", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "1-oficial-de-maquinas", nome: "1º Oficial de Máquinas", area: "engine",
    nomeAntigo: "\"Subchefe de Máquinas\" é um apelido de mercado — não é o termo oficial do NORMAM-101 (que usa 1º Oficial de Máquinas/1OM).",
    resumo: "Segundo degrau da carreira de oficial de máquinas (categoria 1OM). Na prática de bordo assume responsabilidades de subchefia da praça de máquinas, como substituto imediato do Chefe de Máquinas.",
    certificacoes: [{ requisito: "Tempo de embarque mínimo como 2OM + curso/exame de ascensão a 1OM", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_MAQUINAS_OFICIAIS,
    fontes: [{ label: "NORMAM-101/DPC, Art. 1.13 e Anexo 2-A", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "chefe-de-maquinas", nome: "Chefe de Máquinas", area: "engine",
    nomeAntigo: "Nome usado internacionalmente: Chief Engineer.",
    resumo: "Autoridade máxima da praça de máquinas a bordo, responsável pela supervisão de toda a operação e manutenção de propulsão, geração de energia e sistemas auxiliares. O NORMAM-101/DPC tem artigo específico (~Art. 4.10, \"Das Atribuições do Chefe de Máquinas\") — é uma FUNÇÃO regulamentada, tipicamente exercida por quem detém a habilitação de Oficial Superior de Máquinas (OSM).",
    certificacoes: [{ requisito: "Habilitação Oficial Superior de Máquinas (OSM) + tempo de embarque mínimo como 1OM", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_MAQUINAS_OFICIAIS,
    fontes: [{ label: "NORMAM-101/DPC, Art. 4.10", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "eto", nome: "ETO (Eletrotécnico de Bordo)", area: "engine",
    nomeAntigo: "Nome completo da sigla internacional (STCW): Electro-Technical Officer.",
    resumo: "Oficial responsável pelos sistemas elétricos, eletrônicos e de automação a bordo (geração/distribuição de energia, automação de máquinas, sistemas de DP). \"ETO\" é categoria formal da Convenção STCW (Regra III/6, emendas de Manila 2010) a nível internacional. NÃO CONFIRMADO se a Marinha do Brasil usa literalmente a sigla \"ETO\" — o NORMAM-101/DPC apresenta a categoria \"Eletricista (ELT)\" na Seção de Máquinas; é plausível que seja o equivalente nacional, mas a correspondência exata não foi verificada num texto único que os equipare.",
    certificacoes: [{ requisito: "Certificado STCW III/6 (Electro-Technical Officer) — navegação internacional", classificacao: "OBRIGATORIO_REGULAMENTO" }, { requisito: "Categoria Eletricista (ELT) via curso ACON-B, ascensão a 2º Oficial — equivalência nacional não confirmada", classificacao: "OBRIGATORIO_REGULAMENTO" }] },
  { slug: "oficial-de-nautica", nome: "Oficial de Náutica", area: "marine",
    resumo: "Termo guarda-chuva para os oficiais do convés responsáveis pela navegação, manobra e operação náutica. O NORMAM-101/DPC confirma que a Seção de Convés é formada, em ordem crescente de habilitação, por: Segundo Oficial de Náutica (2ON), Primeiro Oficial de Náutica (1ON), Capitão de Cabotagem (CCB) e Capitão de Longo Curso (CLC).",
    certificacoes: [{ requisito: "Curso de Formação de Oficial de Náutica (Marinha/SEPM) + CIR + registro como 2ON", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_NAUTICA,
    fontes: [{ label: "NORMAM-101/DPC — Marinha do Brasil", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "imediato", nome: "Imediato", area: "marine",
    nomeAntigo: "Nome usado internacionalmente: Chief Mate / Chief Officer.",
    resumo: "Segundo em comando da unidade, substituto direto do Comandante em caso de impedimento. O NORMAM-101/DPC tem artigo dedicado (Art. 4.3, \"Das Atribuições do Imediato\") — é uma função de bordo regulamentada pela Marinha do Brasil, não apenas um título informal de empresa.",
    certificacoes: [{ requisito: "Habilitação de Oficial de Náutica (1ON, ou CCB/CLC conforme porte da unidade) + tempo de embarque", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_NAUTICA,
    fontes: [{ label: "NORMAM-101/DPC, Art. 4.3", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "comandante", nome: "Comandante", area: "marine",
    nomeAntigo: "Nome usado internacionalmente: Master / Captain.",
    resumo: "Máxima autoridade náutica e administrativa a bordo, responsável legal pela segurança da navegação, da tripulação e da carga. O NORMAM-101/DPC tem artigo dedicado (Art. 4.1, \"Das Atribuições do Comandante\"). É uma qualificação STCW/NORMAM (\"Master\") — DIFERENTE do conceito de OIM (ver função separada): Comandante é sobre a navegação e a segurança da embarcação como navio, não necessariamente sobre toda a instalação offshore.",
    certificacoes: [{ requisito: "Habilitação Capitão de Cabotagem (CCB) ou Capitão de Longo Curso (CLC), conforme área de navegação/porte", classificacao: "OBRIGATORIO_REGULAMENTO" }],
    caminhoCarreira: CAMINHO_NAUTICA,
    fontes: [{ label: "NORMAM-101/DPC, Art. 4.1", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },
  { slug: "oim", nome: "OIM (Offshore Installation Manager)", area: "gestao",
    resumo: "Autoridade máxima de segurança e operação de uma instalação offshore — conceito de origem BRITÂNICA, formalizado pelo Mineral Workings (Offshore Installations) Act 1971 do Reino Unido, após o inquérito do acidente da plataforma Sea Gem (1967) recomendar uma autoridade única e inquestionável na instalação. No Reino Unido, exige registro junto ao HSE (Health and Safety Executive) — uma exigência LEGAL BRITÂNICA, não brasileira. Uma busca dirigida no texto do NORMAM-101/DPC não encontrou nenhuma ocorrência de \"OIM\", indicando que a Marinha do Brasil não regula este título. NÃO FOI POSSÍVEL CONFIRMAR com fontes brasileiras (Petrobras, ANP, operadoras de FPSO) como a autoridade se divide entre Comandante e OIM/Gerente de Instalação numa unidade brasileira — isso é adoção corporativa/voluntária de operadoras internacionais, não uma exigência da Marinha do Brasil, e a lacuna é reportada aqui com honestidade, não preenchida por suposição.",
    certificacoes: [{ requisito: "Registro como OIM junto ao HSE britânico — obrigatório só em instalações no Reino Unido (UK Continental Shelf)", classificacao: "OBRIGATORIO_REGULAMENTO" }, { requisito: "Adoção do título/modelo OIM por operadoras fora do Reino Unido, incluindo Brasil", classificacao: "EXIGENCIA_COMUM_EMPRESA" }],
    fontes: [{ label: "Wikipedia — Offshore installation manager (cita Mineral Workings Act 1971 e inquérito Sea Gem)", url: "https://en.wikipedia.org/wiki/Offshore_installation_manager" }] },
  { slug: "dpo", nome: "DPO (Operador de Posicionamento Dinâmico)", area: "marine",
    nomeAntigo: "Nome completo da sigla internacional: Dynamic Positioning Operator.",
    resumo: "Oficial responsável pela operação do sistema de posicionamento dinâmico (DP) — manutenção de posição/proa sem âncoras, via propulsores controlados por computador. NÃO é uma porta de entrada isolada: é uma ESPECIALIZAÇÃO sobre a carreira de Oficial de Náutica. O esquema do Nautical Institute pressupõe o candidato já em exercício de quarto de serviço (DP Induction → 60 dias de mar → DP Advanced → 60 dias de quarto em navio DP → \"Statement of Suitability\" assinada pelo Comandante). O NORMAM-101/DPC também define formalmente DPO e tem um anexo próprio (\"Estrutura de Carreira de um Operador de Sistema de Posicionamento Dinâmico\") dentro do MESMO normativo que rege a carreira de oficiais — reforçando que é uma trilha de especialização, não uma categoria paralela independente.",
    certificacoes: [{ requisito: "Já ser Oficial de Náutica certificado, em exercício de quarto de serviço", classificacao: "OBRIGATORIO_REGULAMENTO" }, { requisito: "Esquema de certificação DP do Nautical Institute (indução, tempo de mar, avançado, mais tempo de mar, Statement of Suitability)", classificacao: "EXIGENCIA_COMUM_EMPRESA" }],
    caminhoCarreira: CAMINHO_DP,
    fontes: [{ label: "NORMAM-101/DPC (define DPO/SDPO e Anexo 1-P)", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }, { label: "Wikipedia — Dynamic positioning (esquema do Nautical Institute)", url: "https://en.wikipedia.org/wiki/Dynamic_positioning" }] },
  { slug: "senior-dpo", nome: "Senior DPO", area: "marine",
    resumo: "Nível avançado de DPO, com experiência e tempo de mar adicionais, habilitado a assumir a liderança do quarto de serviço de DP. O NORMAM-101/DPC define explicitamente: \"SDPO (Senior DPO): Operador de Sistema de Posicionamento Dinâmico que está capacitado a assumir o comando do quarto de serviço de DP\" — o achado mais forte e diretamente citável desta pesquisa sobre o tema.",
    certificacoes: [{ requisito: "Certificado DPO pleno + tempo de mar adicional em operações DP", classificacao: "EXIGENCIA_COMUM_EMPRESA" }],
    caminhoCarreira: CAMINHO_DP,
    fontes: [{ label: "NORMAM-101/DPC (definição textual de SDPO)", url: "https://assets.marinha.mil.br/sites/default/files/atos-normativos/dpc/normam/normam-101.pdf" }] },

  /* ---------- Sonda de Perfuração — Carreiras 2.0 (2026-09-28) ----------
     Funções específicas de sonda mapeadas na missão Carreiras Offshore 2.0.
     Mantidas na mesma estrutura de FUNCOES_OFFSHORE para reutilização em
     Minha Escala, Vagas e filtros futuros. Requisitos/certificações omitidos
     quando variam por empresa/bandeira — deixar claro no campo nomeAntigo. */

  // GESTÃO / OPERAÇÃO
  { slug: "rig-manager", nome: "Rig Manager", area: "gestao",
    nomeAntigo: "Em algumas empresas chamado de Installation Manager ou Senior OIM.",
    resumo: "Responsável pela gestão geral da unidade de perfuração. Responde pela segurança das operações, eficiência, desempenho da equipe e interface com o cliente operador." },
  { slug: "assistant-rig-manager", nome: "Assistant Rig Manager", area: "gestao",
    resumo: "Apoia o Rig Manager na gestão da instalação. Pode assumir as responsabilidades do Rig Manager durante ausências ou na rotação de turno, conforme a empresa." },
  { slug: "rig-engineer", nome: "Rig Engineer", area: "gestao",
    resumo: "Suporte técnico de engenharia à gestão da instalação. Monitora indicadores operacionais, elabora relatórios técnicos e auxilia na resolução de problemas da unidade." },

  // SUPORTE / HSE / ADMINISTRAÇÃO
  { slug: "rig-administrator", nome: "Rig Administrator", area: "logistica",
    nomeAntigo: "Também chamado de Rig Clerk, Offshore Clerk ou Administrador de Bordo conforme a empresa.",
    resumo: "Responsável pelas atividades administrativas da unidade: controle de documentação, folha de presença, logística de pessoal embarcado e comunicação com a base." },
  { slug: "medico-offshore", nome: "Médico Offshore", area: "seguranca",
    nomeAntigo: "Medic (denominação comum em plataformas operadas por empresas internacionais).",
    resumo: "Responsável pelo atendimento médico da tripulação a bordo. Realiza avaliações, atendimentos de urgência/emergência, consultas de rotina e mantém comunicação com suporte médico em terra." },
  { slug: "hse-advisor-sr", nome: "Sr. Offshore HSE Advisor", area: "seguranca",
    resumo: "Lidera a equipe de HSE da unidade. Coordena o sistema de gestão de segurança, saúde e meio ambiente, programas de treinamento e inspeções a bordo. Interface com a gestão da instalação e com o cliente." },
  { slug: "hse-advisor", nome: "Offshore HSE Advisor", area: "seguranca",
    nomeAntigo: "Em empresas brasileiras pode corresponder ao Técnico de Segurança do Trabalho Offshore — funções e exigências legais variam por empresa e contrato.",
    resumo: "Apoia as atividades de HSE da unidade: inspeções de campo, análises de risco (APR/PTW), treinamentos e monitoramento de conformidade com procedimentos de segurança." },

  // PERFURAÇÃO — DRILLING
  { slug: "sr-toolpusher", nome: "Sr. Toolpusher", area: "drilling",
    nomeAntigo: "A distinção entre Toolpusher e Sr. Toolpusher varia por empresa e pela escala da operação — não é um degrau universal padronizado.",
    resumo: "Nível sênior de Toolpusher com maior responsabilidade operacional e interface com o Drilling Section Leader e o cliente operador. Em operações com equipe grande, pode coordenar os Toolpushers de turno." },

  // TÉCNICA / MANUTENÇÃO
  { slug: "engine-room-operator", nome: "Engine Room Operator / Motorman", area: "engine",
    nomeAntigo: "Motorman é o termo histórico do setor; Engine Room Operator (ERO) é a denominação adotada por alguns drilling contractors.",
    resumo: "Opera e monitora os equipamentos da sala de máquinas: geradores, sistemas de propulsão, bombas e auxiliares. Executa manutenção de rotina sob orientação do supervisor técnico." },
  { slug: "mechanic-supervisor", nome: "Mechanic Supervisor", area: "engine",
    resumo: "Supervisiona a equipe de mecânicos da unidade. Coordena a execução e o planejamento de manutenção preventiva e corretiva de equipamentos mecânicos." },
  { slug: "sr-mechanic", nome: "Sr. Mechanic", area: "engine",
    resumo: "Mecânico sênior com maior experiência e autonomia técnica. Pode coordenar trabalhos específicos, orientar mecânicos e assistentes e executar manutenções de maior complexidade." },
  { slug: "assistant-mechanic", nome: "Assistant Mechanic", area: "engine",
    resumo: "Apoia as atividades de manutenção mecânica da unidade. Ponto de entrada na trajetória da equipe de manutenção mecânica a bordo." },
  { slug: "welder", nome: "Welder", area: "engine",
    nomeAntigo: "Soldador Offshore.",
    resumo: "Realiza serviços de soldagem e corte em estruturas, tubulações e equipamentos da unidade. Trabalha sob supervisão do Mechanic Supervisor ou do Technical Section Leader." },
  { slug: "electrical-supervisor", nome: "Electrical Supervisor", area: "engine",
    resumo: "Supervisiona as equipes de eletricistas e técnicos de eletrônica. Coordena manutenção elétrica e eletrônica e responde pela integridade dos sistemas elétricos e de instrumentação da unidade." },
  { slug: "sr-electronic-technician", nome: "Sr. Electronic Technician", area: "engine",
    resumo: "Técnico de eletrônica sênior. Atua na manutenção, diagnóstico e configuração de sistemas de controle, automação, instrumentação e comunicação da unidade." },
  { slug: "electronic-technician", nome: "Electronic Technician", area: "engine",
    resumo: "Realiza manutenção e diagnóstico de sistemas eletrônicos, de controle e instrumentação a bordo sob supervisão do Electrical Supervisor ou técnico sênior." },
  { slug: "sr-electrician", nome: "Sr. Electrician", area: "engine",
    resumo: "Eletricista sênior com maior responsabilidade técnica. Coordena trabalhos elétricos específicos, orienta eletricistas e executa manutenções de maior complexidade." },

  // SUBSEA
  { slug: "subsea-supervisor", nome: "Subsea Supervisor", area: "subsea",
    resumo: "Lidera as operações subsea da unidade. Responsável pelo planejamento e execução de trabalhos com BOP, riser, equipamentos submarinos e ROV quando aplicável. Interface com o cliente operador para as atividades subsea." },
  { slug: "subsea-engineer", nome: "Subsea Engineer", area: "subsea",
    resumo: "Suporte de engenharia às operações subsea. Analisa dados técnicos, elabora procedimentos de intervenção e acompanha trabalhos em equipamentos submarinos." },
  { slug: "subsea-technician", nome: "Subsea Technician", area: "subsea",
    resumo: "Realiza manutenção e operação de equipamentos subsea da unidade: BOP, sistemas de controle submarino, riser e conexões de fundo de poço." },

  // MARINE / DECK
  { slug: "bosun", nome: "Bosun", area: "marine",
    nomeAntigo: "Contramestre (denominação náutica em português). Em unidades de perfuração, atua principalmente como supervisor operacional da equipe de convés.",
    resumo: "Supervisiona operacionalmente a equipe de marinheiros/AB Seaman no convés. Organiza atividades de rigging, amarração, conservação de equipamentos náuticos e segurança do convés." },
  { slug: "ab-seaman", nome: "AB Seaman", area: "marine",
    nomeAntigo: "Able Bodied Seaman. Em português: Marinheiro de Convés — denominação comum em embarcações e unidades offshore.",
    resumo: "Atua nas operações de convés: rigging, amarração, conservação e atividades gerais de tripulação de convés sob orientação do Bosun ou Deck Supervisor." },

  // LOGÍSTICA / MATERIAIS
  { slug: "material-administrator", nome: "Material Administrator", area: "logistica",
    nomeAntigo: "Material Man, Almoxarife Offshore ou Warehouse Offshore — a denominação varia por empresa.",
    resumo: "Responsável pelo controle de materiais, peças e suprimentos da unidade: recebimento, armazenamento, movimentação de estoque e interface logística com a base em terra." },
  { slug: "log-tech", nome: "Log Tech", area: "logistica",
    nomeAntigo: "Logistics Technician — denominação adotada por alguns drilling contractors.",
    resumo: "Apoia as atividades de logística da unidade: controle de cargas, documentação de movimentação de materiais e apoio ao Material Administrator." }
];

export const SONDA_FUNCAO_EXTRA = {
  "rig-manager": {
    atividades: ["Gestão geral da unidade de perfuração — segurança, desempenho operacional e conformidade", "Interface com o cliente operador (company man) para planejamento e execução das operações", "Coordenação das seções técnica, de perfuração, marítima e de suporte da instalação", "Acompanhamento de indicadores de desempenho (KPIs) e reporte à base em terra", "Gestão de equipes — escalonamento, avaliação e desenvolvimento de pessoas a bordo"],
    ondeAtua: "Presente em todas as áreas da unidade durante inspeções e reuniões operacionais. Base no escritório/sala de gestão da instalação.",
    posicaoNaEstrutura: "Posição máxima da hierarquia a bordo em unidades de drilling contractors que adotam o modelo com Rig Manager. Abaixo do Rig Manager situam-se geralmente o OIM e os líderes de seção. A estrutura exata varia por contractor e contrato.",
    requisitosEntrada: "Os requisitos variam por empresa e operação. Entre os perfis frequentemente encontrados: sólido background operacional em perfuração ou nas áreas técnicas da unidade, experiência significativa em posições de liderança offshore. Certificações de gestão de segurança (OPITO e equivalentes) são comumente exigidas.",
    experienciaValorizada: "Trajetória progressiva em operações offshore com passagem por funções de supervisão e gestão de seção. Familiaridade com sistemas de gestão de segurança (SMS), gestão de contratos com cliente operador e operações de perfuração.",
    funcoesRelacionadas: ["assistant-rig-manager", "oim"]
  },
  "assistant-rig-manager": {
    atividades: ["Suporte ao Rig Manager na gestão diária da instalação", "Acompanhamento de reuniões operacionais e de segurança", "Cobertura das responsabilidades do Rig Manager durante ausências ou rotação de turno", "Coordenação de atividades administrativas e logísticas quando necessário", "Interface com as seções operacionais em nome da gestão da instalação"],
    ondeAtua: "Acompanha o Rig Manager nas diferentes áreas da instalação; base no escritório de gestão.",
    posicaoNaEstrutura: "Reporta diretamente ao Rig Manager. Em ausência do Rig Manager, pode assumir suas responsabilidades. A existência do cargo e suas atribuições variam por empresa e contrato.",
    requisitosEntrada: "Os requisitos variam. Frequentemente buscado entre profissionais com experiência consolidada em liderança offshore que estão em progressão para a posição de Rig Manager.",
    experienciaValorizada: "Experiência em posições de supervisão ou gestão offshore. Boa compreensão das operações de perfuração, sistemas de gestão de segurança e interface com cliente.",
    funcoesRelacionadas: ["rig-manager", "oim"]
  },
  "oim": {
    atividades: ["Autoridade máxima de segurança a bordo — responsável pela segurança de todas as pessoas na instalação", "Gerenciamento de emergências e evacuação: ativação do plano de emergência, coordenação de resposta e comunicação com a base", "Implementação e manutenção do sistema de gestão de segurança (SMS) da instalação", "Aprovação de permissões de trabalho críticas e autorização de atividades de alto risco", "Interface com autoridades regulatórias e com o cliente operador em assuntos de segurança"],
    ondeAtua: "Toda a instalação — da área de perfuração ao deck, da sala de controle à sala de máquinas. Presença central em emergências e situações de alto risco.",
    posicaoNaEstrutura: "Em unidades com Rig Manager, o OIM foca nos aspectos de segurança e autoridade regulatória da instalação. Em unidades sem Rig Manager, o OIM acumula gestão operacional e autoridade de segurança. A estrutura exata varia por contractor e pela legislação da bandeira da unidade.",
    requisitosEntrada: "Os requisitos variam conforme a bandeira da unidade e a legislação do país de operação. Entre as qualificações frequentemente encontradas: certificações específicas de OIM (ex.: OPITO IMIST, cursos de gestão de emergência offshore), ampla experiência em operações offshore e em posições de liderança.",
    experienciaValorizada: "Trajetória extensa em operações offshore, experiência comprovada em gestão de segurança, liderança em situações de emergência e conhecimento da legislação e regulações aplicáveis à instalação.",
    funcoesRelacionadas: ["rig-manager", "assistant-rig-manager", "hse-advisor-sr"]
  },
  "hse-advisor-sr": {
    atividades: ["Liderança do sistema de gestão de HSE da instalação — planejamento, implementação e auditoria", "Investigação de incidentes, acidentes e quase-acidentes (near miss): análise de causa raiz e plano de ação", "Condução de programas de treinamento de segurança e emergência a bordo", "Interface com o cliente operador e com as autoridades regulatórias para assuntos de HSE", "Gestão da equipe de HSE Advisors, quando houver mais de um a bordo"],
    ondeAtua: "Toda a instalação — realiza inspeções de campo regulares em todas as áreas e participa de reuniões operacionais.",
    posicaoNaEstrutura: "Lidera a função HSE da instalação, com reporte direto ao Rig Manager ou OIM.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação em segurança do trabalho, engenharia ou área correlata; certificações offshore; experiência relevante em HSE offshore.",
    experienciaValorizada: "Experiência substantiva em HSE offshore — investigação de acidentes, implementação de SMS, familiaridade com regulações brasileiras (NRs relevantes para offshore: NR-1, NR-10, NR-33, NR-34) e/ou internacionais (OPITO, ISM Code, MARPOL).",
    funcoesRelacionadas: ["hse-advisor", "oim", "rig-manager", "medico-offshore"]
  },
  "hse-advisor": {
    atividades: ["Inspeções de campo regulares — identificação de condições e comportamentos de risco nas áreas operacionais", "Elaboração e participação em análises de risco: APR (Análise Preliminar de Risco), JSA (Job Safety Analysis), revisão de PTW (Permissão de Trabalho)", "Apoio nos treinamentos de segurança e coordenação de simulacros de emergência", "Monitoramento de conformidade com procedimentos, normas e regulações de HSE", "Registro e reporte de ocorrências de segurança, saúde e meio ambiente no sistema da instalação"],
    ondeAtua: "Toda a instalação, com ênfase nas áreas operacionais de maior risco (piso de sonda, sala de máquinas, deck) durante atividades críticas.",
    posicaoNaEstrutura: "Reporta ao Sr. Offshore HSE Advisor ou diretamente ao Rig Manager/OIM, dependendo da estrutura da empresa.",
    requisitosEntrada: "Os requisitos variam por empresa e operação. Entre as qualificações frequentemente encontradas: formação em segurança do trabalho ou área correlata, certificações offshore básicas.",
    experienciaValorizada: "Experiência em HSE em ambiente industrial ou offshore. Conhecimento das NRs relevantes para o setor offshore (NR-1, NR-10, NR-33, NR-34 e outras aplicáveis à instalação).",
    funcoesRelacionadas: ["hse-advisor-sr", "medico-offshore", "oim"]
  },
  "medico-offshore": {
    atividades: ["Atendimento médico de urgência e emergência a bordo", "Consultas médicas de rotina e avaliação de condições de saúde da tripulação", "Gestão do estoque de medicamentos, materiais médicos e equipamentos da enfermaria", "Comunicação com suporte médico em terra (telemedicina marítima / TMAS) para casos que demandem orientação especializada ou remoção", "Participação no planejamento de emergências médicas da instalação (MEDEVAC)"],
    ondeAtua: "Enfermaria/sick bay da unidade. Acorre a qualquer área da instalação em emergências médicas.",
    posicaoNaEstrutura: "Reporta ao Rig Manager ou OIM. Função de staff especializado com interface direta com a equipe de HSE, mas geralmente não hierarquicamente vinculada a ela.",
    requisitosEntrada: "Os requisitos variam por empresa, bandeira e contrato. Em unidades operando longe da costa com equipes grandes, pode ser exigida formação em medicina (médico); em outras operações, enfermeiro com qualificação específica offshore pode ser admitido. Certificações de emergência médica offshore são frequentemente exigidas.",
    experienciaValorizada: "Experiência em medicina de emergência, ambiente pré-hospitalar ou offshore. Familiaridade com teleconsulta médica marítima (TMAS) é valorizada. Capacidade de trabalho autônomo em ambiente isolado.",
    funcoesRelacionadas: ["hse-advisor-sr", "hse-advisor", "rig-manager"]
  },
  "rig-engineer": {
    atividades: ["Elaboração e acompanhamento de relatórios técnicos operacionais da unidade", "Monitoramento de indicadores de desempenho (KPIs) das operações e análise de tendências", "Apoio técnico ao Rig Manager na análise de dados operacionais e identificação de oportunidades de melhoria", "Interface com a equipe de engenharia da base em terra sobre assuntos técnicos da unidade", "Apoio em aspectos de engenharia do planejamento de manutenção maior"],
    ondeAtua: "Escritório/área administrativa da instalação, com acesso às informações operacionais das diferentes seções.",
    posicaoNaEstrutura: "Reporta ao Rig Manager. Função de suporte técnico-analítico à gestão, sem linha hierárquica direta sobre as seções operacionais — a estrutura e escopo variam por empresa.",
    requisitosEntrada: "Os requisitos variam. Entre os perfis frequentemente encontrados: formação em engenharia (mecânica, elétrica, petróleo ou correlata), experiência técnica offshore.",
    experienciaValorizada: "Experiência em operações offshore ou em engenharia aplicada ao setor de óleo e gás. Capacidade analítica e habilidade com elaboração de relatórios técnicos.",
    funcoesRelacionadas: ["rig-manager"]
  },
  "rig-administrator": {
    atividades: ["Controle do People On Board (POB) — registro preciso de todos os embarcados e desembarcados", "Gestão de documentação da unidade: permissões, registros operacionais, documentos pessoais da tripulação", "Organização logística de pessoal: passagens, hospedagem em trânsito, interface com agentes de viagem offshore", "Suporte às comunicações administrativas entre a unidade e a base em terra", "Apoio ao Rig Manager em atividades administrativas e de rotina da instalação"],
    ondeAtua: "Escritório administrativo da unidade, com acesso ao sistema de gestão e comunicações da instalação.",
    posicaoNaEstrutura: "Reporta ao Rig Manager. Em algumas empresas, tem interface com o Material Administrator para aspectos logísticos.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação em administração ou área correlata, familiaridade com sistemas de gestão de POB e rotinas administrativas offshore.",
    experienciaValorizada: "Experiência em administração em ambiente industrial ou offshore. Organização, atenção a detalhes e domínio de gestão documental.",
    funcoesRelacionadas: ["rig-manager", "material-administrator", "log-tech"]
  },
  "sr-toolpusher": {
    atividades: ["Supervisão e coordenação dos Toolpushers de turno", "Interface com o Drilling Section Leader e com o cliente operador em situações que demandam maior autoridade ou experiência", "Acompanhamento do desempenho das equipes de perfuração e de indicadores da seção", "Tomada de decisão em situações de maior complexidade operacional na seção de perfuração"],
    ondeAtua: "Área de perfuração — piso de sonda, sala de controle e escritório da seção.",
    posicaoNaEstrutura: "Posição de senioridade entre Toolpusher e Drilling Section Leader. Não é um cargo padronizado universalmente — a existência e atribuições do Sr. Toolpusher variam por empresa e pela escala da operação.",
    requisitosEntrada: "Os requisitos variam. Comumente, profissionais com experiência sólida e consolidada como Toolpusher.",
    experienciaValorizada: "Experiência extensa como Toolpusher, com histórico de gestão de equipes de perfuração e desempenho operacional reconhecido.",
    funcoesRelacionadas: ["toolpusher", "driller"]
  },
  "toolpusher": {
    atividades: ["Supervisão das operações de perfuração durante o turno — garante que as atividades seguem o programa do poço com segurança e eficiência", "Gestão operacional da equipe de turno: Driller, Assistant Drillers, Derrickman e Roughnecks", "Comunicação direta com o representante do cliente operador (company man) sobre o andamento das operações", "Aprovação de permissões de trabalho e análises de risco na seção de perfuração", "Coordenação da resposta a eventos anormais do poço — acionamento dos procedimentos de controle de poço"],
    ondeAtua: "Piso de sonda (rig floor), sala de controle do Driller e área do BOP — toda a seção de perfuração.",
    posicaoNaEstrutura: "Supervisiona diretamente o Driller e, através dele, as equipes de turno. Reporta ao Sr. Toolpusher ou Drilling Section Leader.",
    requisitosEntrada: "Os requisitos variam por empresa e operação. Entre as qualificações frequentemente encontradas: certificações de Well Control (controle de poço), experiência progressiva em operações de perfuração, historicamente como Driller.",
    experienciaValorizada: "Experiência sólida como Driller, incluindo bom domínio de controle de poço, gestão de equipes e interface com cliente operador. Familiaridade com diferentes tipos de formação geológica e operações de poço.",
    funcoesRelacionadas: ["sr-toolpusher", "driller", "assistant-driller"]
  },
  "driller": {
    atividades: ["Operação do painel de controle da sonda (driller's console) durante perfuração, içamento e manobras da coluna", "Monitoramento contínuo dos parâmetros do poço e da operação: torque, peso sobre broca (WOB), pressão de bombeio, vazão, ganho ou perda de fluido", "Coordenação operacional do turno no piso de sonda: Assistant Driller, Derrickman e Roughnecks", "Detecção de eventos do poço (kick, lost circulation, stuck pipe) e acionamento dos procedimentos correspondentes", "Comunicação com o Toolpusher sobre o andamento da operação e situações que demandem autorização ou decisão superior"],
    ondeAtua: "Driller's cabin (sala de controle do Driller) — painel de operação e monitoramento da sonda. Piso de sonda durante operações que exigem presença direta.",
    posicaoNaEstrutura: "Reporta ao Toolpusher. Coordena operacionalmente o Assistant Driller Principal, Derrickman e Roughnecks.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: certificações de Well Control, experiência progressiva na área de perfuração, historicamente como Assistant Driller.",
    experienciaValorizada: "Experiência como Assistant Driller, familiaridade com diferentes equipamentos de sonda (top drive, kelly) e com situações de poço complexas.",
    funcoesRelacionadas: ["toolpusher", "assistant-driller", "torrista-derrickman"]
  },
  "assistant-driller": {
    atividades: ["Apoio ao Driller na operação do painel de controle durante manobras e operações mais exigentes", "Presença e supervisão direta no piso de sonda durante conexões, manobras de coluna e içamentos", "Coordenação dos Roughnecks e orientação do Derrickman nas atividades do turno no piso", "Monitoramento de parâmetros da operação conforme delegado pelo Driller", "Cobertura das responsabilidades do Driller quando este não está no painel"],
    ondeAtua: "Piso de sonda (rig floor) — área de manuseio de tubos, equipamentos de conexão e ferramentas de perfuração.",
    posicaoNaEstrutura: "Reporta ao Driller. Coordena operacionalmente Roughnecks e atua em conjunto com o Derrickman.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: certificações de Well Control, experiência progressiva em operações de sonda, historicamente como Derrickman.",
    experienciaValorizada: "Experiência como Derrickman, familiaridade com operações de conexão, manobra e içamento. Capacidade de liderança operacional no piso de sonda.",
    funcoesRelacionadas: ["driller", "torrista-derrickman", "plataformista", "toolpusher"]
  },
  "torrista-derrickman": {
    atividades: ["Operação e monitoramento do sistema de fluidos de perfuração (lama): controle de propriedades físico-químicas, tanques, bombas e tratamentos", "Trabalho na torre da sonda (derrick) durante manobras de coluna: posicionamento de tubos no fingerboard, travamento e liberação das hastes/tubos em stand", "Monitoramento do poço: leitura de nível nos tanques, alertas de ganho ou perda de fluido", "Preparo e mistura de fluidos de perfuração conforme as especificações do programa"],
    ondeAtua: "Torre da sonda (derrick) durante manobras; área de fluidos (mud pits, mud mixing area) durante operações de perfuração contínua.",
    posicaoNaEstrutura: "Reporta ao Assistant Driller ou ao Driller. Trabalha em conjunto com o Assistente de Torrista.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: certificação básica de Well Control, experiência progressiva como Roughneck.",
    experienciaValorizada: "Experiência no piso de sonda e familiaridade com operações de fluidos e manobras de coluna. Aptidão para trabalho em altura na torre.",
    funcoesRelacionadas: ["assistant-driller", "assistente-torrista", "driller", "plataformista"]
  },
  "assistente-torrista": {
    atividades: ["Apoio ao Derrickman nas operações de fluidos: preparo e mistura de lama, adição de produtos químicos, monitoramento dos tanques", "Manutenção das áreas de fluidos: limpeza de tanques, mud pits e equipamentos de mistura", "Apoio ao Derrickman durante manobras quando necessário", "Atividades de suporte geral na seção de perfuração conforme orientação da supervisão"],
    ondeAtua: "Área de fluidos (mud pits, mud mixing area, hopper), piso de sonda e áreas de suporte da seção de perfuração.",
    posicaoNaEstrutura: "Reporta ao Derrickman (Torrista). É o ponto de entrada na trilha de carreira do Derrickman.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: certificações offshore básicas (HUET, sobrevivência, H2S).",
    experienciaValorizada: "Experiência prévia em operações offshore ou industriais. Disposição para aprendizado técnico na área de fluidos de perfuração.",
    funcoesRelacionadas: ["torrista-derrickman", "plataformista", "assistant-driller"]
  },
  "plataformista": {
    atividades: ["Manuseio de tubos, hastes, ferramentas e equipamentos no piso de sonda durante conexões e manobras da coluna de perfuração", "Operação de chaves mecânicas e equipamentos de conexão de tubos no rig floor (make-up e break-out de tubos)", "Limpeza e manutenção das ferramentas e equipamentos do piso de sonda", "Organização e conservação do piso de sonda para garantir área segura e operacional"],
    ondeAtua: "Piso de sonda (rig floor) — área central das operações de perfuração.",
    posicaoNaEstrutura: "Ponto de entrada da carreira de perfuração. Reporta ao Assistant Driller ou Driller. Trabalha em equipe com o Derrickman.",
    requisitosEntrada: "Os requisitos variam por empresa. Entre as qualificações frequentemente encontradas: certificações offshore básicas (HUET, sobrevivência). Algumas empresas aceitam candidatos sem experiência prévia na função para treinamento a bordo.",
    experienciaValorizada: "Disposição para trabalho físico intenso em ambiente offshore. Experiência em trabalho industrial ou offshore é positiva, mas algumas empresas treinam a bordo.",
    funcoesRelacionadas: ["torrista-derrickman", "assistant-driller", "assistente-torrista"]
  },
  "engine-room-operator": {
    atividades: ["Operação e monitoramento dos sistemas de geração de energia elétrica (dieséis geradores, sistemas auxiliares) durante o turno de plantão", "Monitoramento de sistemas de propulsão (em drillships e semissubmersíveis com DP), sistemas de lastro e bombas auxiliares", "Execução de manutenção de rotina na sala de máquinas: lubrificação, troca de filtros, verificações periódicas", "Registro de leituras e parâmetros operacionais — consumo de combustível, temperaturas, pressões", "Reporte imediato de anomalias ao supervisor técnico responsável (Mechanic Supervisor ou TSL)"],
    ondeAtua: "Sala de máquinas (Engine Room) — área de geração de energia e propulsão da unidade offshore.",
    posicaoNaEstrutura: "Reporta ao Mechanic Supervisor, Electrical Supervisor ou ao TSL conforme a estrutura da empresa. Função de operação em turno.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em mecânica, eletrotécnica ou engenharia naval/mecânica, certificações offshore.",
    experienciaValorizada: "Experiência em operação ou manutenção de máquinas em ambiente industrial, naval ou offshore. Familiaridade com sistemas de geração a diesel e com painéis de controle de sala de máquinas.",
    funcoesRelacionadas: ["mechanic-supervisor", "sr-mechanic"]
  },
  "mechanic-supervisor": {
    atividades: ["Coordenação e supervisão das atividades de manutenção mecânica preventiva e corretiva da unidade", "Planejamento de trabalhos de manutenção, alocação de equipe e controle de ordens de serviço", "Orientação técnica de Sr. Mechanics e assistentes durante trabalhos complexos ou críticos", "Inspeção de qualidade dos trabalhos executados pela equipe mecânica", "Interface com o TSL para planejamento de paradas maiores e solicitação de materiais"],
    ondeAtua: "Oficinas mecânicas, sala de máquinas, piso de sonda e demais áreas com equipamentos mecânicos da unidade.",
    posicaoNaEstrutura: "Reporta ao TSL ou Assistant TSL. Lidera a equipe de mecânicos: Sr. Mechanic, Mechanic e Assistant Mechanic.",
    requisitosEntrada: "Os requisitos variam. Entre os perfis frequentemente encontrados: formação técnica em mecânica, experiência progressiva em manutenção mecânica offshore, habilidade de liderança.",
    experienciaValorizada: "Trajetória como mecânico offshore, com progressão para posições de maior responsabilidade. Conhecimento abrangente dos sistemas mecânicos de uma sonda (bombas de alta pressão, top drive, drawworks, guindastes).",
    funcoesRelacionadas: ["sr-mechanic", "mecanico", "assistant-mechanic", "welder"]
  },
  "sr-mechanic": {
    atividades: ["Execução de manutenções mecânicas de maior complexidade: bombas de alta pressão, drawworks, top drive, guindastes, sistemas de içamento", "Diagnóstico de falhas em equipamentos mecânicos da unidade e proposição de soluções", "Orientação de mecânicos e assistentes durante trabalhos específicos", "Elaboração de relatórios de manutenção e registros técnicos de anomalias"],
    ondeAtua: "Oficinas, sala de máquinas, piso de sonda e deck — onde houver equipamentos mecânicos que demandem intervenção.",
    posicaoNaEstrutura: "Reporta ao Mechanic Supervisor. Com maior autonomia técnica e responsabilidade que o Mechanic.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em mecânica, experiência consolidada em manutenção mecânica offshore.",
    experienciaValorizada: "Experiência em manutenção de equipamentos específicos de sonda — drawworks, top drive, bombas de alta pressão, guindastes pedestal. Domínio de técnicas de diagnóstico mecânico.",
    funcoesRelacionadas: ["mechanic-supervisor", "mecanico", "assistant-mechanic"]
  },
  "mecanico": {
    atividades: ["Execução de manutenção preventiva e corretiva em equipamentos mecânicos conforme ordens de serviço", "Lubrificação, troca de componentes, ajustes e reparos em bombas, motores, válvulas, sistemas hidráulicos e mecânicos da unidade", "Registro das atividades de manutenção realizadas no sistema de gestão de manutenção", "Participação em trabalhos de maior escopo sob orientação do Mechanic Supervisor ou Sr. Mechanic"],
    ondeAtua: "Oficinas mecânicas, sala de máquinas e demais áreas com equipamentos mecânicos da instalação.",
    posicaoNaEstrutura: "Reporta ao Mechanic Supervisor ou Sr. Mechanic.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em mecânica, certificações offshore básicas.",
    experienciaValorizada: "Experiência em manutenção mecânica em ambiente industrial ou offshore. Familiaridade com os sistemas mais comuns de unidades offshore.",
    funcoesRelacionadas: ["sr-mechanic", "mechanic-supervisor", "assistant-mechanic", "engine-room-operator"]
  },
  "assistant-mechanic": {
    atividades: ["Apoio nas atividades de manutenção mecânica: organização de ferramentas, limpeza de componentes e transporte de materiais", "Aprendizagem prática de técnicas de manutenção sob orientação de mecânicos experientes", "Execução de atividades de conservação e limpeza de equipamentos mecânicos"],
    ondeAtua: "Oficinas, sala de máquinas e áreas de manutenção da instalação.",
    posicaoNaEstrutura: "Reporta ao Mechanic ou Sr. Mechanic. É o ponto de entrada na trajetória mecânica a bordo.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em mecânica (às vezes em formação), certificações offshore básicas.",
    experienciaValorizada: "Disposição para aprendizado técnico em ambiente offshore. Alguma base em mecânica industrial é positiva.",
    funcoesRelacionadas: ["mecanico", "sr-mechanic", "mechanic-supervisor"]
  },
  "welder": {
    atividades: ["Execução de soldagem e corte em estruturas metálicas, tubulações e equipamentos da unidade", "Preparação de superfícies e materiais para soldagem — limpeza, esmerilhamento e controle de encaixe", "Operação de equipamentos de soldagem (eletrodo revestido, MIG/MAG, TIG) conforme o trabalho e os procedimentos da instalação", "Inspeção visual de soldas executadas e comunicação de resultado ao supervisor"],
    ondeAtua: "Oficinas, deck e áreas estruturais da unidade — onde haja necessidade de soldagem ou corte, incluindo espaços confinados com autorização e controles adequados.",
    posicaoNaEstrutura: "Reporta ao Mechanic Supervisor ou TSL. Função especializada que atende diferentes áreas da instalação sob demanda.",
    requisitosEntrada: "Os requisitos variam por empresa e pelo tipo de soldagem exigida. Entre as qualificações frequentemente encontradas: qualificação de soldador (conforme norma aplicável — AWS D1.1, ASME IX ou similar), certificações offshore básicas. Para alguns trabalhos, ensaios não destrutivos (radiografia, ultrassom) podem ser exigidos.",
    experienciaValorizada: "Experiência em soldagem em ambiente industrial, naval ou offshore. Qualificação em diferentes processos. Familiaridade com materiais especiais (aços inox, ligas especiais) é valorizada em determinadas operações.",
    funcoesRelacionadas: ["mechanic-supervisor", "sr-mechanic"]
  },
  "electrical-supervisor": {
    atividades: ["Coordenação e supervisão das atividades de manutenção elétrica e eletrônica da unidade", "Planejamento de trabalhos elétricos, inspeção de sistemas elétricos e controle de ordens de serviço", "Orientação técnica de Sr. Electricians, Electricians e técnicos de eletrônica", "Resposta a falhas elétricas críticas — análise de causa e coordenação da solução para minimizar downtime", "Interface com o TSL para planejamento de paradas elétricas e trabalhos de maior escopo"],
    ondeAtua: "Sala de quadros elétricos (MCC, switchboards de alta e baixa tensão), sala de máquinas, painéis de controle e todas as áreas da unidade com sistemas elétricos.",
    posicaoNaEstrutura: "Reporta ao TSL ou Assistant TSL. Lidera eletricistas (Sr. e júnior) e técnicos de eletrônica.",
    requisitosEntrada: "Os requisitos variam. Entre os perfis frequentemente encontrados: formação técnica em eletrotécnica ou elétrica, experiência em manutenção elétrica offshore, certificação em segurança elétrica (NR-10 com SEP ou equivalente internacional, Ex/ATEX para zonas classificadas).",
    experienciaValorizada: "Experiência em manutenção elétrica offshore, incluindo sistemas de alta tensão, painéis de controle e sistemas de automação. Liderança de equipes técnicas.",
    funcoesRelacionadas: ["sr-electrician", "eletricista", "sr-electronic-technician", "electronic-technician"]
  },
  "sr-electronic-technician": {
    atividades: ["Diagnóstico e manutenção de sistemas de controle, automação e instrumentação da unidade (DCS, PLC, SCADA)", "Manutenção de sistemas de comunicação de bordo: rádio VHF, HF, satélite, PABX offshore", "Calibração e verificação de instrumentos de processo e segurança (transmissores de pressão, temperatura, nível)", "Suporte a sistemas eletrônicos de alta complexidade ou criticidade para a operação"],
    ondeAtua: "Sala de controle, painéis de instrumentação, oficina eletrônica e salas de comunicação da unidade.",
    posicaoNaEstrutura: "Reporta ao Electrical Supervisor. Com maior autonomia técnica que o Electronic Technician.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em eletrônica, instrumentação ou telecomunicações, experiência offshore.",
    experienciaValorizada: "Experiência em sistemas de automação e controle em ambiente offshore — familiaridade com protocolos industriais (Modbus, Profibus, Foundation Fieldbus) e sistemas de instrumentação de segurança (SIS/SIL).",
    funcoesRelacionadas: ["electronic-technician", "electrical-supervisor", "sr-electrician"]
  },
  "electronic-technician": {
    atividades: ["Manutenção e diagnóstico de equipamentos eletrônicos e de instrumentação da unidade", "Verificação e calibração de instrumentos e sensores conforme plano de manutenção", "Manutenção de sistemas de comunicação de bordo", "Execução de manutenção preventiva em sistemas eletrônicos conforme cronograma da seção"],
    ondeAtua: "Sala de controle, painéis de instrumentação, oficina eletrônica e salas de comunicação.",
    posicaoNaEstrutura: "Reporta ao Electrical Supervisor ou ao Sr. Electronic Technician.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em eletrônica ou instrumentação, certificações offshore básicas.",
    experienciaValorizada: "Experiência em eletrônica industrial ou offshore. Familiaridade com equipamentos de comunicação marítima e sistemas de instrumentação.",
    funcoesRelacionadas: ["sr-electronic-technician", "electrical-supervisor", "eletricista"]
  },
  "sr-electrician": {
    atividades: ["Execução de manutenção elétrica de maior complexidade: motores elétricos, transformadores, painéis de alta e média tensão, sistemas de aterramento e proteção", "Diagnóstico de falhas elétricas e elaboração de relatórios técnicos", "Orientação de eletricistas durante trabalhos de maior complexidade", "Execução de trabalhos em áreas classificadas (Ex/ATEX) conforme certificação aplicável"],
    ondeAtua: "Sala de quadros elétricos, sala de máquinas, painéis de controle e áreas operacionais com sistemas elétricos.",
    posicaoNaEstrutura: "Reporta ao Electrical Supervisor. Com maior autonomia técnica e responsabilidade que o Electrician.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em eletrotécnica, experiência em manutenção elétrica offshore, certificação NR-10 com SEP ou equivalente.",
    experienciaValorizada: "Experiência em sistemas elétricos de potência em ambiente offshore ou naval. Qualificação para trabalho em áreas Ex/ATEX é frequentemente valorizada.",
    funcoesRelacionadas: ["eletricista", "electrical-supervisor", "sr-electronic-technician"]
  },
  "eletricista": {
    atividades: ["Manutenção preventiva e corretiva de sistemas elétricos da unidade conforme ordens de serviço", "Verificação, teste e reparo de motores elétricos, circuitos, iluminação e painéis de baixa tensão", "Participação em trabalhos elétricos de maior escopo sob orientação do Electrical Supervisor ou Sr. Electrician", "Registro das atividades de manutenção elétrica no sistema de gestão"],
    ondeAtua: "Todas as áreas da unidade com sistemas elétricos — sala de máquinas, deck, piso de sonda e áreas operacionais.",
    posicaoNaEstrutura: "Reporta ao Electrical Supervisor ou Sr. Electrician.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em eletrotécnica, certificação NR-10 ou equivalente, certificações offshore básicas.",
    experienciaValorizada: "Experiência em manutenção elétrica em ambiente industrial ou offshore. Familiaridade com sistemas de baixa e média tensão.",
    funcoesRelacionadas: ["sr-electrician", "electrical-supervisor", "electronic-technician"]
  },
  "subsea-supervisor": {
    atividades: ["Liderança e coordenação de todas as atividades subsea da unidade: operações com BOP, riser, controle submarino e ROV quando aplicável", "Interface direta com o cliente operador para planejamento e execução de atividades subsea", "Aprovação de procedimentos de intervenção em equipamentos submarinos e de controle de fundo", "Participação nas reuniões operacionais da instalação e nas análises de risco subsea"],
    ondeAtua: "Sala de controle subsea, reuniões de operação e, quando necessário, área de deck próxima ao moonpool.",
    posicaoNaEstrutura: "Reporta ao Rig Manager, OIM ou Drilling Section Leader, dependendo da estrutura da empresa e do tipo de operação.",
    requisitosEntrada: "Os requisitos variam. Entre os perfis frequentemente encontrados: trajetória em engenharia ou tecnologia subsea, experiência progressiva em operações com BOP e equipamentos submarinos.",
    experienciaValorizada: "Experiência em operações de BOP e sistemas de controle submarino. Interface com cliente operador em contexto subsea e conhecimento de controle de poço.",
    funcoesRelacionadas: ["subsea-engineer", "subsea-technician", "oim"]
  },
  "subsea-engineer": {
    atividades: ["Suporte de engenharia às operações subsea: análise de dados técnicos de BOP, riser e controle submarino", "Elaboração e revisão de procedimentos de intervenção em equipamentos submarinos", "Monitoramento e registro de parâmetros operacionais de sistemas subsea durante as operações", "Comunicação técnica com a engenharia da base em terra sobre assuntos subsea"],
    ondeAtua: "Sala de controle subsea, reuniões técnicas e área de deck próxima ao moonpool.",
    posicaoNaEstrutura: "Reporta ao Subsea Supervisor. Função de suporte técnico-analítico às operações subsea.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação em engenharia (mecânica, ocean, petróleo ou correlata) ou tecnologia subsea, experiência em sistemas de BOP e equipamentos submarinos.",
    experienciaValorizada: "Experiência técnica em sistemas subsea, especialmente BOP e controle de fundo. Capacidade analítica e comunicação técnica com equipe de base.",
    funcoesRelacionadas: ["subsea-supervisor", "subsea-technician"]
  },
  "subsea-technician": {
    atividades: ["Manutenção e operação de equipamentos subsea da unidade: BOP, sistemas de controle submarino, riser, conectores e válvulas de fundo", "Inspeção de equipamentos subsea conforme os planos de manutenção preventiva", "Apoio nas operações de descida, recuperação e reconexão do BOP e do riser", "Registro técnico de manutenções, anomalias e intervenções realizadas"],
    ondeAtua: "Área do moonpool, deck de BOP, salas de controle subsea e áreas de manutenção de equipamentos submarinos.",
    posicaoNaEstrutura: "Reporta ao Subsea Engineer ou Subsea Supervisor.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação técnica em mecânica, hidráulica ou área correlata; experiência em manutenção de equipamentos subsea ou BOP.",
    experienciaValorizada: "Experiência em manutenção de equipamentos hidráulicos, pneumáticos e subsea offshore. Treinamentos específicos de fabricantes de BOP (Cameron/SLB, TechnipFMC, NOV, etc.) são frequentemente valorizados.",
    funcoesRelacionadas: ["subsea-engineer", "subsea-supervisor"]
  },
  "bosun": {
    atividades: ["Supervisão operacional direta de AB Seamen e Roustabouts no convés durante as atividades de deck", "Organização e coordenação de atividades de rigging: preparação de eslingas, verificação de acessórios de içamento e cálculo de carga", "Manutenção e inspeção de cabos, eslingas, shackles e demais acessórios de içamento", "Atividades de conservação e manutenção de estruturas e equipamentos do convés", "Comunicação com o Deck Supervisor e com os Crane Operators durante operações de movimentação de carga"],
    ondeAtua: "Convés da unidade — deck principal, decks secundários e área de guindastes.",
    posicaoNaEstrutura: "Reporta ao Deck Supervisor. Coordena operacionalmente AB Seamen e Roustabouts.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: experiência em operações de convés offshore, certificações de rigging e movimentação de cargas, certificações offshore básicas.",
    experienciaValorizada: "Experiência como AB Seaman ou em trabalho de rigging offshore. Conhecimento de acessórios de içamento e técnicas de amarração.",
    funcoesRelacionadas: ["ab-seaman", "guindasteiro", "roustabout"]
  },
  "ab-seaman": {
    atividades: ["Atividades de rigging e movimentação de cargas no convés: preparação de cargas, posicionamento, sinalização para o guindasteiro", "Amarração, desamarração e trabalhos gerais de convés (deck work)", "Conservação e limpeza de equipamentos, cabos e estruturas do convés", "Apoio às operações de embarque e desembarque de pessoal e materiais", "Participação em simulacros de emergência e manutenção de equipamentos de salvatagem"],
    ondeAtua: "Convés da unidade — deck principal e secundário.",
    posicaoNaEstrutura: "Reporta ao Bosun. Integra a equipe de convés sob supervisão operacional do Bosun.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: certificações offshore básicas (HUET, sobrevivência), experiência em trabalho de convés ou operações de deck offshore.",
    experienciaValorizada: "Experiência em operações de deck offshore, trabalho de rigging ou em ambiente naval. Algumas empresas treinam a bordo.",
    funcoesRelacionadas: ["bosun", "roustabout", "guindasteiro"]
  },
  "guindasteiro": {
    atividades: ["Operação de guindastes da unidade nas movimentações de cargas entre o deck e embarcações de apoio (PSVs), e entre áreas da instalação", "Planejamento e checagem pré-operacional de cada içamento: verificação de peso, centro de gravidade (CG) da carga e método de içamento adequado", "Comunicação com a equipe de rigging no convés e com o sinaleiro durante as operações de içamento", "Inspeção pré-operacional do guindaste conforme procedimento padrão", "Preenchimento de registros de operação do guindaste"],
    ondeAtua: "Cabine de operação do guindaste — posicionada no alto da estrutura do pedestal, com visão do deck e da zona de operação marítima.",
    posicaoNaEstrutura: "Reporta ao Deck Supervisor ou Marine Section Leader. Trabalha em conjunto com o Assistant Crane Operator e a equipe de deck.",
    requisitosEntrada: "Os requisitos variam por empresa e tipo de guindaste. Entre as qualificações frequentemente encontradas: certificado de Operador de Guindaste emitido por órgão reconhecido (ABHO, OPITO ou equivalente conforme o contrato), certificações offshore, experiência operacional.",
    experienciaValorizada: "Experiência em operação de guindastes offshore pesados. Familiaridade com guindastes pedestal de diferentes capacidades e com operações de deck-to-vessel (deck para PSV e vice-versa).",
    funcoesRelacionadas: ["assistente-guindasteiro", "bosun", "roustabout"]
  },
  "assistente-guindasteiro": {
    atividades: ["Sinalização e rigging para o guindasteiro durante as operações de içamento", "Preparação de cargas: inspeção de eslingas e acessórios de içamento, cálculo de peso e CG estimado, montagem do ponto de içamento", "Aprendizagem progressiva da operação do guindaste sob orientação do Crane Operator", "Participação nas atividades de convés quando não estiver em atividade de içamento"],
    ondeAtua: "Convés da unidade e, progressivamente, cabine do guindaste sob supervisão do Crane Operator.",
    posicaoNaEstrutura: "Reporta ao Crane Operator e ao Deck Supervisor. É o ponto de entrada na trajetória de Crane Operator.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: certificações offshore básicas, experiência em operações de deck ou rigging.",
    experienciaValorizada: "Experiência em trabalho de convés, rigging ou como sinaleiro em operações de içamento. Certificação de Sinaleiro é frequentemente valorizada.",
    funcoesRelacionadas: ["guindasteiro", "bosun", "roustabout"]
  },
  // Missão AdSense Recovery 1.0 (2026-10-06): Deck Pusher não tinha ficha
  // detalhada (só nome + resumo). Conteúdo organizacional, sem salário, sem
  // requisito legal e sem certificação "obrigatória" inventada — o que cada
  // empresa exige está dito como "varia por empresa".
  "deck-pusher": {
    atividades: ["Coordenação diária da equipe de convés (roustabouts, assistentes de guindasteiro e, conforme a unidade, o guindasteiro) e distribuição das tarefas do turno", "Planejamento das movimentações de carga do convés: chegada e saída de embarcações de apoio, posicionamento de contêineres, tubos e materiais", "Garantia de que as operações de içamento sigam o plano de rigging e os procedimentos de permissão de trabalho da unidade", "Organização e limpeza das áreas de convés, incluindo controle de resíduos e armazenamento seguro", "Treinamento prático dos roustabouts recém-chegados e acompanhamento da evolução de cada um", "Interface com o drill floor para suprir tubos, ferramentas e materiais no ritmo da operação de perfuração"],
    ondeAtua: "Convés principal e áreas de carga da unidade; participa de reuniões de passagem de turno e de planejamento operacional.",
    posicaoNaEstrutura: "Reporta ao Barge Master / Marine Section Leader ou ao Deck Supervisor, conforme a estrutura da contratante. Lidera a equipe de convés — é o topo da trilha roustabout → assistente de guindasteiro → guindasteiro → deck pusher.",
    requisitosEntrada: "Os requisitos variam por empresa. Em geral é uma posição alcançada por progressão interna, depois de anos como roustabout e/ou guindasteiro, com histórico de liderança de pequenas equipes e domínio das operações de rigging e movimentação de carga.",
    experienciaValorizada: "Experiência consolidada em operações de convés em sonda ou plataforma; capacidade de planejar o turno, comunicar com clareza por rádio e manter a disciplina de segurança da equipe sob pressão de cronograma.",
    funcoesRelacionadas: ["roustabout", "assistente-guindasteiro", "guindasteiro"]
  },
  "roustabout": {
    atividades: ["Atividades gerais de convés: limpeza e organização das áreas de trabalho, suporte às operações de carga e descarga", "Apoio às equipes de manutenção e drilling com transporte de materiais, ferramentas e equipamentos", "Atividades de conservação — pintura, anticorrosão e manutenção preventiva leve de estruturas do deck", "Suporte à equipe de rigging durante movimentações de carga", "Apoio logístico durante operações de embarque e desembarque de pessoal e materiais"],
    ondeAtua: "Convés e área externa da unidade — deck principal, passadiços externos e demais áreas de acesso.",
    posicaoNaEstrutura: "Reporta ao Bosun ou Deck Supervisor. É o ponto de entrada na trajetória de convés/deck da sonda.",
    requisitosEntrada: "Os requisitos variam por empresa. Entre as qualificações frequentemente encontradas: certificações offshore básicas de sobrevivência e HUET. Algumas empresas admitem candidatos sem experiência prévia offshore para treinamento a bordo.",
    experienciaValorizada: "Disposição para trabalho físico intenso em ambiente offshore. Experiência em trabalho de convés, construção civil offshore ou atividades físicas correlatas é positiva.",
    funcoesRelacionadas: ["bosun", "ab-seaman", "assistente-guindasteiro"]
  },
  "dpo": {
    atividades: ["Operação do sistema de posicionamento dinâmico (DP) durante o turno de watchstanding — controle de posição, heading e modo de operação da unidade", "Monitoramento contínuo dos parâmetros do sistema DP: sensores de posição (GNSS diferencial, HPR, laser), sensores ambientais (MRU, wind, gyro), status dos thrusters", "Resposta a alertas e degradações do sistema DP — análise de causa dentro do escopo do DPO, acionamento de procedimentos quando necessário", "Interface com o Driller/Toolpusher durante atividades que demandem precisão de posicionamento (conexão de riser, watchdog em operação)", "Registro de eventos no log de operações DP e preenchimento de relatórios de watchkeeping"],
    ondeAtua: "Passadiço/DP room — console de operação do sistema de posicionamento dinâmico.",
    posicaoNaEstrutura: "Reporta ao Marine Section Leader. Trabalha em turnos com outros DPOs.",
    requisitosEntrada: "Entre as qualificações encontradas no mercado: certificado DPO emitido por organismo reconhecido (Nautical Institute, IMCA) com tempo de mar em operações DP. Progressão típica: Inwatch (familiarização) → DPO → Senior DPO. Em unidades com requisito de habilitação náutica (conforme bandeira e contrato), podem ser aplicadas exigências adicionais.",
    experienciaValorizada: "Horas de watchkeeping em sistemas DP, familiaridade com equipamentos de diferentes classes (DP1, DP2, DP3) e experiência em operações de drilling DP.",
    funcoesRelacionadas: ["senior-dpo"]
  },
  "material-administrator": {
    atividades: ["Recebimento, conferência e armazenamento de materiais, peças e equipamentos que chegam à unidade", "Controle de estoque: localização de itens, inventário periódico e identificação de necessidades de reposição", "Expedição de itens requisitados pelas seções da unidade — rastreamento de saídas e devoluções", "Interface logística com a base em terra: envio de requisições de compra e acompanhamento de entregas pendentes", "Controle e armazenamento de produtos químicos e materiais perigosos conforme procedimentos de segurança e ficha de segurança (FISPQ/SDS)"],
    ondeAtua: "Almoxarifado/warehouse da unidade e deck durante recebimento de cargas.",
    posicaoNaEstrutura: "Reporta ao Rig Manager ou Rig Administrator. Lidera o Log Tech quando houver.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: formação em logística, administração ou área correlata, familiaridade com sistemas de gestão de materiais (SAP, Maximo ou sistema próprio do contractor).",
    experienciaValorizada: "Experiência em gestão de materiais ou almoxarifado em ambiente industrial ou offshore. Organização, rastreabilidade e controle de inventário.",
    funcoesRelacionadas: ["log-tech", "rig-administrator", "rig-manager"]
  },
  "log-tech": {
    atividades: ["Apoio ao Material Administrator nas atividades de recebimento, conferência e armazenamento de materiais", "Organização física do almoxarifado: identificação, etiquetagem e disposição correta dos itens no estoque", "Registro de movimentações de estoque no sistema da instalação", "Suporte na preparação de cargas para retorno à base em terra"],
    ondeAtua: "Almoxarifado/warehouse da unidade e deck durante movimentações de carga.",
    posicaoNaEstrutura: "Reporta ao Material Administrator. É o apoio operacional da área de logística e ponto de entrada para a função.",
    requisitosEntrada: "Os requisitos variam. Entre as qualificações frequentemente encontradas: certificações offshore básicas, experiência em logística, almoxarifado ou atividade similar.",
    experienciaValorizada: "Experiência em estocagem, armazenagem ou logística. Organização e atenção a detalhes.",
    funcoesRelacionadas: ["material-administrator", "rig-administrator"]
  }
};
