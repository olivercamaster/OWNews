// Dedupe por evento depois da redação (gêmea): pares REAIS do acervo (auditoria 16/12/2026).
// Uso: node --test tests/dedupe_evento_test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let W;
before(async () => {
  let src = fs.readFileSync(new URL('../worker.js', import.meta.url), 'utf8').replace(/^const ([A-Z_0-9]+) = /gm, 'var $1 = ');
  src += '\nexport { mesmoEventoRedigido, ancorasFato };\n';
  const f = path.join(os.tmpdir(), `dedupe-evento-worker-${process.pid}.mjs`);
  fs.writeFileSync(f, src);
  W = await import('file://' + f);
});

const FX = {
 "iguais": [
  [
   {
    "title": "ExxonMobil leva 1 milhão de barris da União em leilão da PPSA com mudanças nos lotes",
    "buddy_summary": "A ExxonMobil adquiriu duas cargas de cerca de 500 mil barris cada, provenientes do Campo de Búzios, no 11º Leilão Spot da União. As mudanças nos lotes ocorreram por ajustes nas datas de alívio dos FPSOs, e as próximas cargas serão leiloadas em sequência.",
    "content": "No leilão realizado em 25 de novembro, a ExxonMobil venceu duas ofertas que totalizam aproximadamente 1 milhão de barris de petróleo, extraídos das plataformas P‑74 e P‑77 do Campo de Búzios, segundo a PPSA.\n\nA composição dos lotes foi alterada porque o prazo de alívio do FPSO P‑77 foi modificado, substituindo a referência original ao FPSO P‑75.\n\nOs lotes 2 e 3, também do Campo de Búzios, não foram incluídos nesta rodada; a PPSA informou que serão ofertados em uma continuação do 11º Leilão Spot, com carregamento previsto para a segunda quinzena de janeiro de 2027.\n\nO CEO do Porto do Açu, Eugênio Figueiredo, destacou que a receita de descomissionamento de plataformas, antes cerca de 5 % da receita de serviços, agora representa metade da geração de caixa da empresa."
   },
   {
    "title": "ExxonMobil vence leilão de duas cargas de petróleo do campo de Búzios",
    "buddy_summary": "A ExxonMobil foi a única vencedora do 11º Leilão Spot da União, levando duas cargas de cerca de 500 mil barris cada, do campo de Búzios. O embarque está previsto para o início de janeiro de 2027, após ajustes nos FPSOs que compõem o lote.",
    "content": "No leilão realizado em 25 de outubro, a ExxonMobil arrematou o lote 1, que contém duas cargas de aproximadamente 500 mil barris cada, originárias do campo de Búzios, segundo a PPSA.\n\nDevido a alterações no cronograma de alívio dos FPSOs, a carga que seria da plataforma P‑75 foi substituída por volume da P‑77, enquanto o lote 2 passou a incluir petróleo da P‑75 e o lote 3 reúne 1 milhão de barris do FPSO Almirante Tamandaré.\n\nOutros lotes do mesmo campo, programados para a segunda metade de janeiro, não foram incluídos nesta rodada e deverão ser leiloados em nova etapa, ainda sem data definida.\n\nParticiparam da disputa, além da ExxonMobil, as empresas CNOOC, Equinor, Galp, Petrobras e Prio, que apresentaram propostas vinculadas à referência do Brent em reunião virtual."
   },
   "ExxonMobil/Búzios 11º Leilão Spot"
  ],
  [
   {
    "title": "Equinor e Galp arrematam bloco vizinho a Bacalhau e miram sinergia no pré-sal",
    "buddy_summary": "Equinor e Galp, sócias em Bacalhau, arremataram o bloco Rodocrosita, vizinho ao campo, no pré-sal da Bacia de Santos, com o maior ágio do leilão, de 494,64%. A Equinor levou ainda sozinha o bloco Rubi.",
    "content": "No 4º ciclo da Oferta Permanente de Partilha, em 7 de outubro, o consórcio liderado pela Equinor (70%), com a Galp (30%), ofereceu à União 15,52% de excedente em óleo por Rodocrosita, área contígua a Bacalhau. Segundo a Galp, o bônus de assinatura é de R$ 20,8 milhões. Em Rubi, também em Santos, a norueguesa entrou sozinha, com 25,02%.\n\nLetícia Andrade, vice-presidente de Gestão de Ativos da Equinor, disse à eixos que a proximidade com Bacalhau pesou na escolha, na mesma lógica de buscar áreas perto de infraestrutura que levou a empresa a arrematar Itaimbezinho, próximo ao projeto Raia, na Bacia de Campos, em 2025. Já Rubi, segundo ela, tem potencial para ser desenvolvido de forma independente.\n\nA Equinor ainda discute com os parceiros a campanha exploratória, mas a executiva espera que haja perfuração de poços. A Galp afirma que os próximos passos são formalizar o contrato de partilha e iniciar os trabalhos da fase de exploração."
   },
   {
    "title": "Equinor e GALP se Unem para Arrematar o Bloco de Rodocrosita com o Maior Ágio de Todo o Leilão",
    "buddy_summary": "Equinor e Galp ficaram com o bloco Rodocrosita, na Bacia de Santos, oferecendo 15,52% de excedente em óleo à União. O ágio de 494,6% foi o maior do 4º ciclo da Oferta Permanente de Partilha.",
    "content": "O consórcio da norueguesa Equinor com a portuguesa Galp venceu a disputa por Rodocrosita, no pré-sal da Bacia de Santos, durante a sessão da ANP no Rio de Janeiro, no dia 7. A proposta de 15,52% de excedente em óleo representou ágio de 494,6%, o mais alto da rodada. A Equinor será a operadora, com 70%, e a Galp terá 30%.\n\nA rodada ofereceu 13 blocos offshore, cinco na Bacia de Campos e oito na de Santos. Na partilha, vence quem oferece à União a maior fatia do óleo produzido."
   },
   "Equinor+Galp/Rodocrosita"
  ],
  [
   {
    "title": "Petrobras anuncia 3ª descoberta de petróleo em poço na Foz do Amazonas",
    "buddy_summary": "A Petrobras divulgou que o poço Morpho, situado no bloco FZA-M-59, registrou sua terceira descoberta de petróleo. A perfuração foi concluída e a sonda será redirecionada para a Bacia Potiguar após o abandono do poço.",
    "content": "O poço Morpho, localizado em águas ultraprofundas a 2.886 metros de profundidade na costa do Amapá, fez a terceira descoberta de petróleo no mesmo poço, segundo a presidente Magda Chambriard.\n\nCom a perfuração e a coleta de dados geológicos finalizadas, a empresa iniciará o abandono do poço, procedimento que encerra as operações naquele ponto.\n\nA sonda que operava no bloco FZA-M-59 seguirá para a Bacia Potiguar, no Rio Grande do Norte, onde começará a perfuração da locação Mãe de Ouro, conforme informado pela Petrobras.\n\nA estatal destaca que a exploração da Margem Equatorial, que inclui o bloco FZA-M-59, faz parte da estratégia de longo prazo para recompor reservas e atender à demanda energética nacional."
   },
   {
    "title": "Petrobras anuncia 3ª descoberta de petróleo em bloco na costa do Amapá",
    "buddy_summary": "A Petrobras confirmou a presença de petróleo no poço Morpho, localizado em águas ultra profundas da costa do Amapá. Essa é a terceira camada produtiva encontrada no mesmo poço, após anúncios feitos em agosto e outubro de 2026.",
    "content": "A empresa informou que o poço Morpho, perfurado a 2.886 metros de lâmina d’água, revelou mais um intervalo com petróleo, completando três descobertas no bloco FZA‑M‑59, que faz parte da Margem Equatorial.\n\nCom a perfuração e a coleta de dados concluídas, a Petrobras planeja encerrar as atividades no poço, realizando o abandono da sonda, conforme comunicado interno.\n\nA sonda será deslocada para a bacia Potiguar, na costa do Rio Grande do Norte, onde iniciará a perfuração na locação Mãe de Ouro, segundo declaração da companhia.\n\nA presidente da Petrobras, Magda Chambriard, destacou que as descobertas reforçam a estratégia de longo prazo da empresa de recompor reservas de petróleo e gás."
   },
   "Morpho/FZA-M-59 3ª descoberta"
  ],
  [
   {
    "title": "Petrobras retoma produção em Albacora e estende vida útil da P-25 e P-31",
    "buddy_summary": "A Petrobras voltou a produzir no campo Albacora, na Bacia de Campos, após concluir a recuperação das plataformas P-25 e P-31. A reativação deve gerar ao menos 30 mil barris de óleo por dia, equivalente a cerca de 10% da produção da bacia.",
    "content": "A estatal anunciou na segunda‑feira (14/12) que as plataformas P-25 e P-31 foram modernizadas e já estão operando novamente no campo Albacora, localizado na Bacia de Campos.\n\nSegundo a Petrobras, a retomada acrescenta no mínimo 30 mil barris de óleo por dia à produção, o que representa aproximadamente 10% da produção atual da bacia e gera valor estimado em US$ 460 milhões.\n\nAs unidades estavam previstas para descomissionamento, mas permaneceram no portfólio depois que a empresa desistiu da venda do campo em 2022."
   },
   {
    "title": "Petrobras retoma produção no campo Albacora com plataformas P-25 e P-31 renovadas",
    "buddy_summary": "A Petrobras reativou as plataformas P-25 e P-31 no campo Albacora, na Bacia de Campos, após um programa de restauração. O retorno deve acrescentar ao menos 30 mil barris por dia à produção da empresa.",
    "content": "A reativação das unidades P-25 e P-31, que estavam previstas para descomissionamento, foi concluída dentro do programa de Extensão da Vida Produtiva (EVPRO) da Petrobras, com investimento de cerca de US$ 400 milhões.\n\nSegundo a companhia, as plataformas permanecerão operacionais até 2030, quando deverão ser substituídas pela nova unidade P-88, programada para iniciar produção em 2031.\n\nA retomada representa aproximadamente 10 % da produção atual da Bacia de Campos e gera valor estimado em US$ 460 milhões, além de garantir a extensão da concessão do campo Albacora.\n\nMagda Chambriard, CEO da Petrobras, afirmou que a restauração reforça o compromisso da empresa com a produção nacional e a revitalização de ativos maduros offshore."
   },
   "Albacora P-25/P-31 (regra original)"
  ]
 ],
 "distintas": [
  [
   {
    "title": "Equinor Comprou o Bloco de Rubi e Amplia Sua Presença na Bacia de Santos",
    "buddy_summary": "A Equinor arrematou sozinha o bloco Rubi, no pré-sal da Bacia de Santos, com 25,02% de excedente em óleo para a União. Foi a única proposta pela área, com ágio de 91,72%.",
    "content": "Na sessão do 4º Ciclo da Oferta Permanente de Partilha, realizada pela ANP no Rio de Janeiro no dia 7, a Equinor ficou com Rubi, na Bacia de Santos. A petroleira norueguesa ofertou 25,02% do excedente em óleo, ágio de 91,72% sobre o mínimo, sem concorrentes.\n\nA rodada pôs em disputa 13 blocos offshore, cinco em Campos e oito em Santos, entre eles Rubi. No regime de partilha, o vencedor é definido pelo maior percentual de óleo destinado à União."
   },
   {
    "title": "Petrobrás Arremata o Seu Segundo Bloco no Leilão ao Adquirir Cruzeiro do Sul, na Bacia de Santos",
    "buddy_summary": "A Petrobras levou Cruzeiro do Sul, na Bacia de Santos, com 15,27% de excedente em óleo e ágio de 8,07%. Foi o segundo bloco da estatal no leilão, depois de Azurita, em Campos.",
    "content": "Sem concorrentes, a Petrobras venceu a disputa por Cruzeiro do Sul no 4º Ciclo da Oferta Permanente de Partilha, realizado pela ANP no Rio de Janeiro no dia 7. A estatal ofereceu 15,27% do excedente em óleo, ágio de 8,07%. Pouco antes, já tinha conquistado Azurita, na Bacia de Campos, com proposta de 30%.\n\nCruzeiro do Sul era um dos oito blocos de Santos na rodada, que colocou em oferta 13 áreas offshore, cinco delas em Campos. Na partilha, a vitória fica com quem destina à União o maior percentual do óleo produzido."
   },
   "blocos diferentes do mesmo leilão (Rubi x Cruzeiro)"
  ],
  [
   {
    "title": "Trabalhadores da PLANEG avaliam nova contraproposta para Acordo Coletivo 2026/2027",
    "buddy_summary": "A assembleia será realizada de forma virtual, com primeira convocação às 10h e segunda convocação às 10h15.. A pauta da assembleia prevê a apreciação da nova contraproposta apresentada para o acordo coletivo. A decisão dos trabalhadores definirá os próximos encaminhamentos da negociação referente ao ACT 2026/2027.",
    "content": "Assembleia Nacional Extraordinária será realizada virtualmente nesta quinta-feira (8); em caso de rejeição, trabalhadores poderão aprovar estado de greve para futuras mobilizações\n\nOs trabalhadores da PLANEG lotados nas bases de oito sindicatos filiados à Federação Única dos Petroleiros (FUP) participam nesta quinta-feira (8) de Assembleia Nacional Geral Extraordinária para avaliar e votar a nova contraproposta da empresa para o Acordo Coletivo de Trabalho (ACT) 2026/2027. A assembleia será realizada de forma virtual, com primeira convocação às 10h e segunda convocação às 10h15.\n\nA pauta da assembleia prevê a apreciação da nova contraproposta apresentada para o acordo coletivo. A decisão dos trabalhadores definirá os próximos encaminhamentos da negociação referente ao ACT 2026/2027. O edital estabelece ainda que, em caso de rejeição da contraproposta, será mantido o estado de Assembleia Permanente e aprovado o estado de greve para futuras mobilizações.\n\nA assembleia será realizada por meio de plataforma virtual e terá como ponto central a decisão dos trabalhadores sobre a nova contraproposta para o acordo coletivo."
   },
   {
    "title": "Trabalhadores da LS Soluções Verticais avaliam nova contraproposta para ACT 2026/2027",
    "buddy_summary": "Os trabalhadores da LS Soluções Verticais Ltda. participam nesta terça-feira (6) de Assembleia Geral Nacional Extraordinária para avaliar e votar a nova contraproposta da empresa para o Acordo Coletivo de Trabalho (ACT) 2026/2027. A assembleia será realizada de forma virtual e reúne empregados lotados nas bases dos sindicatos filiados à Federação Única dos Petroleiros (FUP)..",
    "content": "Assembleia nacional será realizada de forma virtual nesta terça-feira (6), com votação continuada por 24 horas; rejeição da proposta poderá levar à aprovação do estado de greve\n\nOs trabalhadores da LS Soluções Verticais Ltda. participam nesta terça-feira (6) de Assembleia Geral Nacional Extraordinária para avaliar e votar a nova contraproposta da empresa para o Acordo Coletivo de Trabalho (ACT) 2026/2027. A assembleia será realizada de forma virtual e reúne empregados lotados nas bases dos sindicatos filiados à Federação Única dos Petroleiros (FUP).\n\nA primeira convocação está marcada para as 16h, com segunda convocação às 16h30. Após a abertura da assembleia, a votação permanecerá disponível por 24 horas, até as 16h desta quarta-feira (7).\n\nA principal pauta da assembleia é a apreciação da nova contraproposta apresentada para o ACT 2026/2027, que será submetida à decisão dos trabalhadores. O edital também estabelece o encaminhamento para o caso de rejeição da proposta. Nessa situação, será mantido o estado de assembleia permanente e será aprovado o estado de greve para futuras deliberações e mobilizações da categoria.\n\nA participação dos trabalhadores na assembleia será fundamental para a definição dos próximos encaminhamentos da negociação coletiva com a LS Soluções Verticais."
   },
   "sindicatos de empresas diferentes (PLANEG x LS)"
  ]
 ]
};

test('mesmo fato com redações diferentes vira gêmea (nos dois sentidos)', () => {
  for (const [a, b, d] of FX.iguais) {
    assert.equal(W.mesmoEventoRedigido(a, b), true, d);
    assert.equal(W.mesmoEventoRedigido(b, a), true, d + ' (invertido)');
  }
});

test('fatos distintos do mesmo assunto continuam separados', () => {
  for (const [a, b, d] of FX.distintas) {
    assert.equal(W.mesmoEventoRedigido(a, b), false, d);
    assert.equal(W.mesmoEventoRedigido(b, a), false, d + ' (invertido)');
  }
});

test('âncoras ignoram anos e números de 1–2 dígitos até 31', () => {
  const s = W.ancorasFato({ title: 'P-77 e FZA-M-59 em 2026', buddy_summary: 'dia 7, 25 de novembro, 15,52% e 2.886 metros', content: '' });
  assert.ok(s.has('P77') && s.has('FZA-M-59') && s.has('1552') && s.has('2886'));
  assert.ok(!s.has('2026') && !s.has('25'));
});

// Quality First 1.0 (21/12/2026): par REAL que escapava — mesmo boletim da ANP contado de dois ângulos.
test('QF1: muitas âncoras em comum + Buddy parecido = mesmo evento (produção ANP, 5,851 milhões de boe/d)', () => {
  const [a, b] = JSON.parse(fs.readFileSync(new URL('./fixtures/dedupe_ancoras_2026-12-21.json', import.meta.url), 'utf8'));
  assert.equal(W.mesmoEventoRedigido(a, b), true);
  assert.equal(W.mesmoEventoRedigido(b, a), true);
});
