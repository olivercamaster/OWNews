/* OWNews — Quiz Offshore (05/12/2026). Perguntas tiradas SÓ das Dicas Offshore validadas (catálogo do collector,
   status V, com fonte oficial ou boa prática geral); a explicação de cada resposta é o texto da dica. Nada roda no
   servidor nem é gravado: a pontuação fica só na tela. */
(function () {
  var P = [
    { q: 'A NR-37 é a norma regulamentadora de quê?', c: 'Segurança e saúde em plataformas de petróleo', e: ['Trabalho em altura', 'Trabalho em espaços confinados', 'Segurança em instalações elétricas'],
      x: 'A NR-37 é a Norma Regulamentadora de Segurança e Saúde em Plataformas de Petróleo, com capítulos sobre vivência, alimentação, saúde e emergências.', f: 'NR-37 / Ministério do Trabalho e Emprego' },
    { q: 'O que significa CIPLAT?', c: 'Comissão Interna de Prevenção de Acidentes e de Assédio em Plataformas', e: ['Certificado Individual de Plataforma', 'Central de Inspeção de Plataformas', 'Comissão de Integração de Pessoal em Alto-mar'],
      x: 'Em plataformas, a comissão de prevenção é a CIPLAT, prevista no item 37.8 da NR-37.', f: 'NR-37, item 37.8' },
    { q: 'Na NR-37, como é chamado o responsável pela unidade?', c: 'Gerente da plataforma', e: ['Capitão de bordo', 'Coordenador de turno', 'Encarregado geral'],
      x: 'Na NR-37, o responsável pela unidade é o gerente da plataforma. Saiba quem ocupa a função a bordo e siga a cadeia de comando em emergência.', f: 'NR-37' },
    { q: 'A partir de qual diferença de nível a NR-35 (trabalho em altura) se aplica, quando há risco de queda?', c: 'Acima de 2,0 m', e: ['Acima de 1,0 m', 'Acima de 1,5 m', 'Acima de 3,0 m'],
      x: 'A NR-35 se aplica a toda atividade com diferença de nível acima de 2,0 m do nível inferior, onde haja risco de queda.', f: 'NR-35, item 35.2.1' },
    { q: 'Antes de um trabalho em altura, o que a NR-35 manda a organização assegurar?', c: 'Análise de Risco e, quando aplicável, a Permissão de Trabalho', e: ['Só a assinatura do supervisor', 'Apenas o uso de capacete', 'Uma autorização verbal do colega'],
      x: 'A NR-35 manda a organização assegurar a análise de risco (AR) e, quando aplicável, a emissão da permissão de trabalho (PT).', f: 'NR-35, item 35.3.1' },
    { q: 'Para que serve a lista POB (People On Board)?', c: 'É a lista de pessoas a bordo usada na contagem em emergência', e: ['É o cardápio da semana', 'É a escala de folgas', 'É a lista de bagagens do voo'],
      x: 'Ao chegar, confirme que seu nome entrou na lista de pessoas a bordo. Em emergência, é por ela que se faz a contagem.', f: 'NR-37' },
    { q: 'O que é a CIR?', c: 'Caderneta de Inscrição e Registro, documento do aquaviário cadastrado pela Marinha do Brasil', e: ['Certificado Internacional de Resgate', 'Cartão de Identificação de Refeitório', 'Curso de Introdução ao Risco'],
      x: 'A CIR é o documento do aquaviário cadastrado pela Marinha do Brasil. Se a sua função é de aquaviário, mantenha a CIR e os certificados em dia.', f: 'Marinha do Brasil (gov.br)' },
    { q: 'Pela Lei 5.811/1972, que repouso a lei prevê para cada turno de 12 horas trabalhado?', c: '24 horas consecutivas', e: ['8 horas consecutivas', '12 horas consecutivas', '48 horas consecutivas'],
      x: 'A Lei 5.811/1972 regula o revezamento nas atividades de petróleo. No turno de 12 horas, a lei prevê alojamento gratuito e repouso de 24 horas consecutivas para cada turno trabalhado (art. 4º).', f: 'Lei 5.811/1972 (Planalto)' },
    { q: 'Onde dá para acompanhar a meteorologia dos aeroportos antes do embarque?', c: 'Na REDEMET, do DECEA', e: ['No site da ANP', 'Na Capitania dos Portos', 'No site do IBAMA'],
      x: 'A REDEMET (redemet.decea.mil.br), do DECEA, mostra a meteorologia dos aeroportos. Tempo ruim pode atrasar ou suspender voos de helicóptero.', f: 'REDEMET / DECEA' },
    { q: 'O que a NR-37 exige sobre telemedicina?', c: 'Sistema de telemedicina entre a saúde a bordo e médicos em terra, a qualquer hora', e: ['Nada: telemedicina é opcional', 'Só consulta por e-mail em horário comercial', 'Apenas para a tripulação do helicóptero'],
      x: 'A NR-37 exige sistema de telemedicina entre o profissional de saúde a bordo e médicos especialistas em terra, a qualquer hora do dia ou da noite.', f: 'NR-37' },
    { q: 'Pela NR-37, com que frequência o gerente da plataforma (ou preposto) inspeciona víveres e água potável?', c: 'Semanalmente', e: ['Mensalmente', 'A cada três meses', 'Só quando há reclamação'],
      x: 'A alimentação a bordo tem capítulo próprio na NR-37 (item 37.13), com inspeções semanais do gerente da plataforma ou seu preposto sobre víveres e água potável.', f: 'NR-37, item 37.13' },
    { q: 'Durante um içamento, onde você nunca deve ficar?', c: 'Embaixo da carga suspensa ou no caminho dela', e: ['Perto do sinaleiro', 'Fora da área isolada', 'No ponto de reunião'],
      x: 'Nunca fique embaixo de carga suspensa nem no caminho dela durante o içamento. Viu eslinga ou acessório danificado? Avise antes de a operação começar.', f: 'Boa prática de segurança' },
    { q: 'O que significa FPSO?', c: 'Unidade flutuante que produz, armazena e transfere petróleo', e: ['Sonda fixa de perfuração', 'Navio que só transporta passageiros', 'Plataforma de energia eólica'],
      x: 'FPSO (Floating Production Storage and Offloading) é a unidade flutuante que produz, armazena e transfere petróleo.', f: 'Glossário offshore' },
    { q: 'Para que serve o BOP (Blowout Preventer)?', c: 'Impedir o descontrole do poço (blowout)', e: ['Bombear água para o convés', 'Gerar energia elétrica na sonda', 'Ancorar a embarcação'],
      x: 'O BOP é o equipamento de segurança do poço que serve para impedir o descontrole (blowout). Em sondas, é um dos itens mais críticos da operação.', f: 'Glossário offshore' },
    { q: 'Qual a diferença de um AHTS para um PSV?', c: 'O AHTS maneja âncoras e também faz suprimento', e: ['O AHTS só transporta passageiros', 'O AHTS é um helicóptero', 'Não há diferença: são o mesmo navio'],
      x: 'PSV (Platform Supply Vessel) leva suprimentos às unidades. AHTS (Anchor Handling Tug Supply) maneja âncoras e também faz suprimento. OSV é o termo geral para os navios de apoio.', f: 'Glossário offshore' },
    { q: 'O que é SIMOPS?', c: 'Duas operações acontecendo ao mesmo tempo na unidade', e: ['Simulado de abandono', 'Sistema de monitoramento de ondas', 'Sinal de parada de emergência'],
      x: 'SIMOPS (Simultaneous Operations): quando duas operações acontecem ao mesmo tempo na unidade, a coordenação entre as equipes precisa ser redobrada.', f: 'Glossário offshore' },
    { q: 'Por que relatar um quase acidente (near miss)?', c: 'Para corrigir o problema antes que alguém se machuque', e: ['Não precisa: ninguém se feriu', 'Só para encontrar um culpado', 'Só vale se houver dano material'],
      x: 'Relatar o que quase deu errado ajuda a corrigir o problema antes que alguém se machuque. Use o canal de relato da sua empresa.', f: 'Boa prática de segurança' },
    { q: 'Na troca de turno (handover), o que deve ser passado?', c: 'Atividades em andamento, anomalias e pendências', e: ['Só o que foi concluído', 'Nada: o próximo turno descobre', 'Apenas a lista de presença'],
      x: 'Na troca de turno, passe tudo: atividades em andamento, anomalias e pendências. Uma passagem bem feita é parte da segurança da operação.', f: 'Boa prática de segurança' }
  ];
  var RODADA = 10;
  var app = document.getElementById('quizApp');
  if (!app) return;
  var css = '.quiz-card{background:var(--navy-900,#0a2233);border:1px solid var(--line-soft,#16445e);border-radius:10px;padding:18px;margin:14px 0}' +
    '.quiz-prog{font:700 12px/1.3 var(--ui,system-ui);letter-spacing:.06em;color:var(--cyan-dim,#5fc4ee);text-transform:uppercase}' +
    '.quiz-q{font:700 19px/1.35 var(--editorial,Georgia,serif);margin:8px 0 14px}' +
    '.quiz-op{display:block;width:100%;text-align:left;margin:8px 0;padding:12px 14px;border-radius:8px;border:1px solid var(--line-soft,#16445e);background:transparent;color:inherit;font:15px/1.4 var(--ui,system-ui);cursor:pointer}' +
    '.quiz-op:disabled{cursor:default}.quiz-op.certa{border-color:#2fb37a;background:rgba(47,179,122,.14)}.quiz-op.errada{border-color:#e0605a;background:rgba(224,96,90,.12)}' +
    '.quiz-exp{margin:12px 0 0;font:15px/1.5 var(--editorial,Georgia,serif)}.quiz-fonte{display:block;margin-top:6px;font:12.5px/1.4 var(--ui,system-ui);color:var(--muted,#9eb5c5)}' +
    '.quiz-btn{margin-top:14px;padding:11px 18px;border-radius:8px;border:0;background:var(--cyan,#12a8ee);color:#04131d;font:800 14px/1 var(--ui,system-ui);cursor:pointer}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  function emb(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var rodada, i, acertos;
  function iniciar() { rodada = emb(P).slice(0, RODADA); i = 0; acertos = 0; pergunta(); }
  function pergunta() {
    var p = rodada[i], ops = emb([p.c].concat(p.e));
    app.innerHTML = '<div class="quiz-card"><div class="quiz-prog">Pergunta ' + (i + 1) + ' de ' + rodada.length + '</div><h2 class="quiz-q">' + esc(p.q) + '</h2>' +
      ops.map(function (o) { return '<button type="button" class="quiz-op" data-certa="' + (o === p.c ? 1 : 0) + '">' + esc(o) + '</button>'; }).join('') + '<div id="quizFim"></div></div>';
    app.querySelectorAll('.quiz-op').forEach(function (b) { b.addEventListener('click', function () { responder(b, p); }); });
  }
  function responder(b, p) {
    var certa = b.getAttribute('data-certa') === '1'; if (certa) acertos++;
    app.querySelectorAll('.quiz-op').forEach(function (o) { o.disabled = true; if (o.getAttribute('data-certa') === '1') o.classList.add('certa'); });
    if (!certa) b.classList.add('errada');
    var ultima = i === rodada.length - 1;
    document.getElementById('quizFim').innerHTML = '<p class="quiz-exp"><strong>' + (certa ? 'Certo!' : 'Não é essa.') + '</strong> ' + esc(p.x) + '<span class="quiz-fonte">Fonte: ' + esc(p.f) + '</span></p>' +
      '<button type="button" class="quiz-btn" id="quizProx">' + (ultima ? 'Ver resultado' : 'Próxima pergunta') + '</button>';
    document.getElementById('quizProx').addEventListener('click', function () { if (ultima) resultado(); else { i++; pergunta(); } });
  }
  function resultado() {
    var msg = acertos >= 9 ? 'Mandou muito bem: dá para ensinar a turma do próximo embarque.' : acertos >= 6 ? 'Bom resultado. Vale revisar as que errou no OWNews Explica.' : 'Ainda dá para melhorar. As explicações e fontes acima são um bom começo.';
    app.innerHTML = '<div class="quiz-card"><div class="quiz-prog">Resultado</div><h2 class="quiz-q">Você acertou ' + acertos + ' de ' + rodada.length + '</h2><p class="quiz-exp">' + msg + '</p>' +
      '<button type="button" class="quiz-btn" id="quizDeNovo">Jogar outra rodada</button></div>';
    document.getElementById('quizDeNovo').addEventListener('click', iniciar);
  }
  iniciar();
})();
