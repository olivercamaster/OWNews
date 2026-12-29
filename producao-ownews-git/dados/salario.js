// Pesquisa salarial: dados de referência (DADOS_SALARIO) e texto padrão de adicionais.
// Fase A da modularização (29/12/2026): dado puro, copiado byte a byte do worker.js.
// O worker.js importa daqui; nenhum valor mudou. Ver docs/MODULARIZACAO-FASE-A-2026-12-29.md.

export const ADICIONAIS_PADRAO = "Periculosidade: quando a atividade se enquadra como perigosa pela NR-16 (CLT art. 193) — o que costuma ser o caso em operações offshore de óleo e gás —, a lei prevê adicional de 30% sobre o salário-base. A aplicação depende do laudo técnico (PGR/LTCAT) e do enquadramento contratual de cada função e empresa; nem todo contrato garante o percentual cheio. Confinamento/embarque: adicional previsto em ACT/CCT das empresas do setor, mas o percentual exato não foi confirmado diretamente nesta apuração (não tivemos acesso à cláusula na íntegra) — consulte o acordo coletivo da sua empresa.";

export const DADOS_SALARIO = {
  guindasteiro: {
    clt: { media: 3489, piso: 3505, teto: 4456, n: 4839, cbo: "782110", cboDenominacao: "Operador de Guindaste (Fixo)", dataConsulta: "2026-09-13", nota: "Jornada de referência 43h/semana. Inclui operações onshore e offshore." },
    confianca: "referencia_clt",
    salarioBase: {
      valor: "R$ 3.488,76 em média (piso salarial médio R$ 3.504,54 · teto salarial R$ 4.455,55)",
      contexto: "CBO 7822-10 — Operador de Guindaste (Fixo), jornada de referência 43h/semana. É salário-base CLT (CAGED), não é remuneração offshore.",
      fonte: "salario.com.br — CBO 782110, amostra de 4.839 profissionais (admissões e desligamentos, CAGED 08/2025–07/2026), consultado em 13/09/2026"
    },
    faixaOffshore: {
      valor: null,
      contexto: "As estimativas de mercado localizadas (petrosolgas.com.br, 2023; Monitor do Mercado, 2026) divergem entre si na definição dos níveis júnior/pleno/sênior e nenhuma cita fonte primária — não atendem ao padrão de confiabilidade do OWNews.",
      fonte: null
    },
    adicionais: ADICIONAIS_PADRAO,
    escala: "14x14 (14 dias embarcado por 14 de folga), turnos de até 12h — regime amplamente citado no setor, sem fonte oficial única confirmada por esta apuração.",
    oQueFaz: "Opera guindastes de bordo (fixos, tipo pedestal) para movimentar cargas entre o convés, embarcações de apoio e outras estruturas, seguindo procedimentos de içamento e sinalização.",
    requisitos: "Formação técnica em áreas como mecânica, eletrônica ou automação industrial, mais experiência prévia em operação de equipamentos de içamento.",
    cursos: "Curso de operador de guindaste (NR-11), CBSP (Curso Básico de Segurança de Plataforma) e HUET (escape de helicóptero submerso) — normalmente exigidos pelas empresas para embarcar.",
    experiencia: "Empresas costumam exigir experiência prévia com equipamentos de içamento antes de aceitar candidatos para o regime offshore.",
    carreira: "Fontes de mercado descrevem progressão interna dentro da própria função — de operador júnior a sênior — mas sem uma fonte primária que documente essa trajetória; tratamos como referência informal, não como fato apurado.",
    mercado: "Publicações do setor relatam grande volume de vagas para esta função, mas não encontramos estatística oficial que confirme isso especificamente para o regime offshore.",
    metodologia: "Salário-base: CAGED via salario.com.br (CBO 782110), consultado diretamente em 13/09/2026. Faixa offshore removida nesta versão por falta de fonte primária e por divergência entre as estimativas de mercado encontradas. Percentual de confinamento/embarque removido por não termos confirmado a cláusula diretamente no ACT/CCT.",
    fontes: [
      { nome: "salario.com.br — CBO 782110 (Operador de Guindaste Fixo)", url: "https://www.salario.com.br/profissao/operador-de-guindaste-fixo-cbo-782110/" }
    ]
  },

  plataformista: {
    clt: { media: 2172, piso: 2120, teto: 3008, n: 2090, cbo: "711325", cboDenominacao: "Plataformista (Petróleo)", dataConsulta: "2026-09-13", nota: "Jornada de referência 39h/semana. Inclui operações onshore e offshore." },
    confianca: "referencia_clt",
    salarioBase: {
      valor: "R$ 2.171,98 em média (piso salarial médio R$ 2.119,94 · teto salarial R$ 3.008,34)",
      contexto: "CBO 7113-25 — Plataformista (Petróleo), jornada de referência 39h/semana. É salário-base CLT (CAGED), não é remuneração offshore.",
      fonte: "salario.com.br — CBO 711325, amostra de 2.090 profissionais (CAGED 08/2025–07/2026), consultado em 13/09/2026"
    },
    faixaOffshore: {
      valor: null,
      contexto: "A única referência de mercado localizada citava um valor isolado de entrada, sem faixa consolidada por nível de experiência nem fonte primária — não é suficiente para publicar.",
      fonte: null
    },
    adicionais: ADICIONAIS_PADRAO,
    escala: "14x14 (14 dias embarcado por 14 de folga) — regime amplamente citado no setor, sem fonte oficial única confirmada por esta apuração.",
    oQueFaz: "Função de entrada na equipe de convés/sonda: apoio a operações de carga e descarga, transporte de materiais e serviços gerais, com exposição a esforço físico e trabalho em altura.",
    requisitos: "Ensino médio completo; não exige curso superior.",
    cursos: "CBSP (Segurança de Plataforma), HUET (escape de helicóptero), NR-33 (espaço confinado) e NR-35 (trabalho em altura).",
    experiencia: "Função tipicamente de entrada — poucas empresas exigem experiência offshore prévia, mas dão preferência a quem já tem os cursos obrigatórios em dia.",
    carreira: "Descrita informalmente pelo mercado como porta de entrada para a carreira offshore, com possibilidade de especialização em funções de convés e sonda ao longo do tempo — sem uma progressão única e documentada por fonte primária.",
    mercado: "Publicações do setor (Indeed) descrevem alta rotatividade e grande volume de vagas de entrada; não é uma estatística com metodologia divulgada.",
    metodologia: "Salário-base: CAGED via salario.com.br (CBO 711325), consultado diretamente em 13/09/2026. Faixa offshore mantida como 'Em atualização' — dado insuficiente para consolidar, conforme regra de não inventar valores.",
    fontes: [
      { nome: "salario.com.br — CBO 711325 (Plataformista, Petróleo)", url: "https://www.salario.com.br/profissao/plataformista-petroleo-cbo-711325/" }
    ]
  },

  "tecnico-seguranca-trabalho": {
    clt: { media: 3948, piso: 3508, teto: 6353, n: 146982, cbo: "351605", cboDenominacao: "Técnico em Segurança do Trabalho", dataConsulta: "2026-09-13", nota: "Jornada de referência 43h/semana. Amostra grande inclui todos os setores, não apenas offshore." },
    confianca: "referencia_clt",
    salarioBase: {
      valor: "R$ 3.948,44 em média (piso salarial médio R$ 3.507,90 · teto salarial R$ 6.353,13)",
      contexto: "CBO 3516-05 — Técnico em Segurança do Trabalho, jornada de referência 43h/semana. É salário-base CLT (CAGED), não é remuneração offshore.",
      fonte: "salario.com.br — CBO 351605, amostra de 146.982 profissionais (CAGED 08/2025–07/2026), consultado em 13/09/2026"
    },
    faixaOffshore: {
      valor: null,
      contexto: "A única estimativa de mercado localizada (Monitor do Mercado, 2026) não cita fonte primária e não foi confirmada por uma segunda fonte independente — não é suficiente para publicar.",
      fonte: null
    },
    adicionais: ADICIONAIS_PADRAO,
    escala: "14x14 ou 28x28, conforme empresa e contrato — regimes citados no setor, sem fonte oficial única confirmada por esta apuração.",
    oQueFaz: "Acompanha e fiscaliza o cumprimento das Normas Regulamentadoras a bordo, participa de auditorias, treinamentos e resposta a emergências.",
    requisitos: "Curso técnico em Segurança do Trabalho com registro profissional.",
    cursos: "CBSP, HUET, e normas complementares como NR-37 (plataformas), NR-33 (espaço confinado) e NR-35 (trabalho em altura).",
    experiencia: "Experiência em auditorias e resposta a emergências costuma valorizar a remuneração, segundo relatos do setor — sem estatística que quantifique esse efeito.",
    carreira: "Não encontramos uma sequência de cargos formalmente documentada para esta função dentro do nosso próprio mapeamento — tratada como 'Em atualização'.",
    mercado: "Fontes do setor descrevem demanda estável ligada à conformidade regulatória das operações offshore, sem estatística oficial que sustente números específicos.",
    metodologia: "Salário-base: CAGED via salario.com.br (CBO 351605), consultado diretamente em 13/09/2026. Faixa offshore removida nesta versão: única fonte encontrada, sem sustentação primária e sem confirmação independente.",
    fontes: [
      { nome: "salario.com.br — CBO 351605 (Técnico em Segurança no Trabalho)", url: "https://www.salario.com.br/profissao/tecnico-em-seguranca-no-trabalho-cbo-351605/" }
    ]
  },

  rov: {
    clt: { media: 5217, piso: 3531, teto: 8337, n: 1126, cbo: "781305", cboDenominacao: "Piloto/Operador de ROV", dataConsulta: "2026-09-13", nota: "Jornada de referência 41h/semana. CBO próprio confirmado — não é equivalência forçada." },
    confianca: "referencia_clt",
    salarioBase: {
      valor: "R$ 5.217,49 em média (piso salarial médio R$ 3.531,06 · teto salarial R$ 8.337,13)",
      contexto: "CBO 7813-05 — Piloto/Operador de ROV (ocupação própria, não é equivalência forçada com outro CBO), jornada de referência 41h/semana. É salário-base CLT (CAGED), não é remuneração offshore.",
      fonte: "salario.com.br — CBO 781305, amostra de 1.126 profissionais (646 admissões + 480 desligamentos, CAGED 08/2025–07/2026), consultado em 13/09/2026"
    },
    faixaOffshore: {
      valor: null,
      contexto: "As estimativas de mercado localizadas não citam fonte primária; uma delas ficou indisponível (404) numa nova verificação — não atendem ao padrão de confiabilidade do OWNews.",
      fonte: null
    },
    adicionais: ADICIONAIS_PADRAO,
    escala: "14x14 na maioria das empresas, com relatos de folgas de até 21 dias — regime citado no setor, sem fonte oficial única confirmada por esta apuração.",
    oQueFaz: "Pilota veículos subaquáticos remotamente operados (ROVs) para inspeção, manutenção e apoio a operações submarinas de produção.",
    requisitos: "Curso técnico em Eletrônica, Mecânica, Elétrica ou Mecatrônica, com registro no CREA.",
    cursos: "CBSP, HUET, especialização/curso específico em operação de ROV; inglês técnico é diferencial.",
    experiencia: "Relatos do setor associam progressão de trainee a piloto pleno e depois supervisor a tempo de operação autônoma e gestão de equipe — sem fonte primária que documente prazos.",
    carreira: "Sequência trainee → piloto pleno → supervisor de ROV é citada por publicações do setor, dentro da própria função — sem cargos formalmente cadastrados em nosso mapeamento de Funções a Bordo.",
    mercado: null,
    metodologia: "Salário-base: CAGED via salario.com.br (CBO 781305), consultado diretamente em 13/09/2026. Faixa offshore removida por falta de fonte primária. Removemos também uma afirmação anterior de alta no volume de contratações: uma nova verificação direta da mesma fonte mostrou o oposto (retração), então o dado foi retirado por segurança.",
    fontes: [
      { nome: "salario.com.br — CBO 781305 (Piloto de ROV)", url: "https://www.salario.com.br/profissao/piloto-de-rov-cbo-781305/" }
    ]
  },

  driller: {
    clt: { media: 4019, piso: 2863, teto: 5297, n: 1164, cbo: "711315", cboDenominacao: "Sondador (Poços de Petróleo e Gás)", dataConsulta: "2026-09-13", nota: "Jornada de referência 41h/semana. 'Driller' é a tradução operacional de 'Sondador' — não é equivalência forçada. Inclui operações terrestres." },
    confianca: "referencia_clt",
    salarioBase: {
      valor: "R$ 4.018,78 em média (piso R$ 2.862,77 · teto R$ 5.297,37)",
      contexto: "CBO 7113-15 — Sondador (Poços de Petróleo e Gás). 'Driller' é o termo em inglês usado pela indústria para o Sondador — não é uma equivalência forçada, é a tradução operacional consolidada no setor. Jornada de referência 41h/semana. É salário-base CLT (CAGED, inclui operação terrestre), não é remuneração offshore.",
      fonte: "salario.com.br — CBO 711315, amostra de 1.164 profissionais (CAGED 08/2025–07/2026), consultado em 13/09/2026"
    },
    faixaOffshore: {
      valor: null,
      contexto: "As duas estimativas de mercado localizadas (Monitor do Mercado e Monitor Econômico) trazem números idênticos sem metodologia nomeada em nenhuma das duas — mais consistente com conteúdo replicado do que com confirmação independente, por isso não usamos.",
      fonte: null
    },
    adicionais: ADICIONAIS_PADRAO,
    escala: "14x14, turnos de 12h — regime amplamente citado no setor, sem fonte oficial única confirmada por esta apuração.",
    oQueFaz: "Opera o sistema de perfuração a partir do painel de controle da sonda, comandando descida/subida da coluna e o processo de perfuração do poço.",
    requisitos: "Curso técnico em Mecânica, Petróleo e Gás ou Eletrotécnica.",
    cursos: "CBSP, HUET, certificação Well Control em nível Sondador e IWCF (International Well Control Forum); inglês fluente para operar sistemas internacionais (ex. NOV, Aker Solutions).",
    experiencia: "Relatos do setor associam a progressão de Assistente de Sondador para Sondador e depois Sondador Sênior a tempo de operação e responsabilidade sobre turno e segurança do poço.",
    carreira: "Sequência Assistente de Sondador → Sondador → Sondador Sênior é citada por publicações do setor — corresponde à hierarquia de sonda amplamente documentada internacionalmente (Torrista/Assistant Driller/Driller/Toolpusher), embora não tenhamos fonte primária nacional que quantifique cada degrau.",
    mercado: "Fontes do setor relatam demanda aquecida ligada à expansão do pré-sal e de novos campos na Margem Equatorial, sem estatística oficial que confirme isso especificamente para esta função.",
    metodologia: "Salário-base: CAGED via salario.com.br (CBO 711315), consultado diretamente em 13/09/2026. Faixa offshore removida: as duas fontes de mercado encontradas convergem número por número sem metodologia nomeada, o que sugere conteúdo replicado, não confirmação independente.",
    fontes: [
      { nome: "salario.com.br — CBO 711315 (Sondador, Poços de Petróleo e Gás)", url: "https://www.salario.com.br/profissao/sondador-pocos-de-petroleo-e-gas-cbo-711315/" }
    ]
  }
};
