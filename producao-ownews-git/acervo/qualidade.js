/* OWNews — Quality First 1.0 (21/12/2026): decisões editoriais sobre o acervo de notícias, revisadas
 * URL por URL (resumo + corpo lidos), nunca por regra em massa. Ficam fora do worker.js para não pesar
 * no guard de tamanho. Tudo aqui é reversível linha a linha: apagar a linha desfaz a decisão.
 * Relatório: docs/QUALITY-FIRST-1.0-2026-12-21.md.
 */

/* NOINDEX EDITORIAL. A página continua no ar, acessível e com o mesmo texto; sai do índice, do sitemap,
   da Home, da vitrine /noticias e do "Leia também". Motivos: previa_vencida (agenda datada que já
   passou), internacional (sem ligação real com o offshore brasileiro), geopolitica, release (produto/
   empresa sem fato relevante), declaracao (opinião de executivo sem informação nova), opiniao (reescrita
   de artigo de opinião), evento (participação/agenda institucional), fora_escopo, reacao_leilao
   (repercussão do leilão de 07/10, coberto pelos resultados oficiais), cronograma, titulo_contradiz_texto
   (título diz "fora da América do Sul", o texto diz "na América do Sul"; fonte não conferível daqui).
   Preservados por decisão de 19/12: os 5 boletins de royalties/PE da ANP. */
const POR_MOTIVO = {
  previa_vencida: [
    '396ce162-c120-44f5-a647-bf250aaf2d4f', '68044762-f966-40ac-9850-7035c337c135',
    '43d41408-a6da-4394-b935-be69d5a032aa', '999f6a0f-08fb-4735-a6bf-d7ddd7a5fb45',
    '2b174d0e-78b2-4e46-bdfd-68c3cbcde8d1', '38a08042-5e4f-4a53-a34d-b7dd923a7000',
    'c3b061c4-ce75-44eb-8190-e612299f762c', '880901d2-58f6-464f-830b-bb5c21dc4652',
    'd62f4630-3b7d-4653-ad0e-16a89e2ca352', 'cd5134ce-03d6-43b3-8042-5caee8fb7bc7',
    '7964a7fa-081d-40d3-b441-014195ea2879', '1ce050f1-b2db-41f9-a589-cc42654a7819',
    '4b3e6a78-05cf-4c9d-b8cd-a9c1f1ab9223', 'd03480b1-bd15-41c8-b1a1-cfed3b2efd07'
  ],
  internacional: [
    '2224eba0-b020-413c-bfb1-6ec28f9cfdd9', '180785bb-79a0-4a6b-affd-f3d7f98f1468',
    '368a3006-4b84-4525-bce9-525e195feb80', '8f1bd4d0-4a4f-422a-894a-a14fdc6f8b31',
    '9879d9fc-9418-4491-ad6c-22c3576c2a41', '59c8e951-ba2a-426b-b387-8ddbcd2c85d5',
    '22445b74-e4b5-412c-9b8e-58cfeab7f660', '26032c67-74de-4f58-9067-fa61ea829445',
    '72066842-34cd-4813-b737-c0c8740aa529', '9ec80306-7532-4066-a73e-cccae932137a',
    '4de434ae-8c6f-4430-9be6-591934398ec2', '49102db3-94a9-49e9-92bd-2c64f5f8ecb9',
    '463d78ab-8c7c-4320-8b09-0bf4642e9057', '268e6894-b497-4c93-8b78-4f70af345185',
    '84a72c14-74c4-4f34-b91d-7ced1c22ec85', '650334b0-5ba4-4de6-8ae4-aa77250a2ef3',
    '17675a74-e302-49e9-a241-10eebf136ab0', '897f3a63-4113-48b3-8a4a-2793ed4a4c96',
    'dcc010b8-2353-48e9-b403-905343d54df9', 'd989d1d1-fed9-47ae-883e-e800582be3e6',
    'dfbdae36-dd89-4dfa-a093-2db863d24987', '10a0a883-99dd-4983-9c3e-3389ff44af39',
    '1f2e05f1-a0f6-45fc-9b6b-c49a9f34e5b5', '238a9bb8-165f-4247-9326-029157cabc1a',
    'df06db6c-c8ca-47fb-bb46-ccb35f40984b', '387ba4f4-ad09-4b46-bf0e-ffb0b2c82c91',
    'e4e2402b-c9aa-4fdf-b4ee-f53a4cb95f97', 'ee5e4098-d136-4114-a680-bdf9516eb2db',
    '8bb22419-7fc5-4f05-88a4-9c04c0882297'
  ],
  geopolitica: [
    'e8761d3c-ea0e-40eb-9c22-60d52c6f953e', 'c90f4c56-ed85-44b6-b8d2-57092e34ca34',
    'e7889128-0a22-42c1-897a-85b18586dcbf', '7eb34087-17a1-4810-8027-e42670eeaf63',
    '49f56514-2eed-4953-aeaa-1501ed04a610', 'bc652abd-54fc-4d22-ac8b-763145c63f83'
  ],
  release: [
    'fd2e5630-7f83-4251-af30-5bda14ffbe7e', 'f28629d5-36d7-4aed-b493-5ea1ad6b03a5',
    'aa1d0009-adbc-4df9-a19b-d760cc49cbee', '97711bdd-4f26-4989-b32d-06c3126ea25b',
    'd887c680-00ae-44b5-b4cb-9e9977a2fddf', '503496d5-6dcc-4de1-b04a-44bb2f8ec30c',
    'b86c2c55-27a0-4cd7-b918-2c6b552d1bd2', '11586271-8a8b-4abd-a81b-c5516143f130',
    '298dd607-31df-4093-a8fa-1ee691e74840', '9ee33e60-b303-4146-b563-5f1da687469c',
    '831a1926-e201-43e4-b3ce-2c8bc055b5cf', '6a4b8dcb-6e21-4efe-8a28-65f33b3a7e2a',
    '89cc4ca9-5627-4034-90ea-bf2c10faa66f', '96e981cb-8f80-4dfc-9152-392c71bc39b3'
  ],
  declaracao: [
    'db0676bb-b2f0-4b70-a66d-7586e339826a', '538800b5-f0ad-4d13-8593-d9e37f6cf119',
    'a8f33091-faa0-412c-935b-a5b98d138f28', 'a3cb28e3-8f5e-444d-a5e2-9346162cc4fc',
    'bac2d70a-b709-4908-ada3-8cb8816b0d8b', 'd7724b45-2474-47ce-a7b8-beac11b7ac80',
    '3eeaba59-83a6-4980-82e0-6ad047be2b1b', '60f063bd-77c1-416d-bbc8-06c9441d0370',
    '3a389c2c-11a0-47ec-967f-b508cb5981c7', 'c1fa539b-e13d-4156-99a8-1c3107f3b56d'
  ],
  opiniao: [
    'f3a15291-01fc-4e73-a1e5-706409e2e9bb', '6f770be8-9274-4ed6-8cc0-7c17106faa5c',
    'ca9a3d22-536a-469e-b5b6-89f2c2266db6'
  ],
  evento: [
    'a1e42dce-3789-457a-b51d-d7dc7a66805a', '527634b3-be02-4ed8-9294-132bb4bedc19',
    '5a691857-cd1a-4d80-a7b0-c0f09f3cbf5a', '63bb869e-a856-474d-af05-db2fba2d9f57',
    '2e09e231-e576-4729-9b13-212fbe0583ab', '4e0dd97d-1ae2-45ec-88c0-8d27c0aa4250',
    'e56d9432-e387-4bcb-9bd1-de4f7b992055', '8f5a9023-ae14-45bf-b6f1-f6da8a8d6fc6',
    '9bbfa8a3-7f06-444e-8b6b-a2ba39f18f61', '82b67763-0324-4b6f-8643-f945f28d1ec3',
    '2753a015-41d8-41da-814f-6aab6616f2a5'
  ],
  fora_escopo: [
    'c7008eba-cef0-4e49-82f5-1ff7cd78bab0', 'c5816dd7-9908-48b2-b7d5-ee9a12f4424f',
    'bb14aea2-0782-45a9-b007-c98ae94cf516', '60ccba75-2e2a-409d-a8ad-30cf253845be',
    '103d12ad-11c8-422a-be45-e21611527a70', '123dbd98-1447-4b1e-b902-bdef8c373c17',
    'abf97668-95da-4991-aa12-28068d37aee4', 'e683febd-2b17-488d-9d8c-155a2c3cd628'
  ],
  reacao_leilao: [
    '95807cef-9031-40ed-9371-66a026d16b24', '3b85a8f9-5e8d-4b26-b511-41d8cf8d679c',
    '0160c2ee-faa0-401e-a5df-0f11e9700266', '11e01813-48f2-4ba2-b55a-42c4d0263c35',
    'ff49ecf5-eb23-4c59-b5d7-92795e8d0236'
  ],
  cronograma: ['3e37a9a4-d5bd-4b6c-8dc2-4580c3f9aa51'],
  titulo_contradiz_texto: ['1271d9ce-1f07-4abe-aa9f-97502209c8ad']
};
export const NOINDEX_EDITORIAL = {};
for (const [motivo, ids] of Object.entries(POR_MOTIVO)) for (const id of ids) NOINDEX_EDITORIAL[id] = motivo;

/* Desfecho das prévias vencidas: a página continua como arquivo e aponta para o que aconteceu de fato.
   Só quando o desfecho está publicado no OWNews; sem desfecho, nada é inventado. */
const OFERTA_PERMANENTE = ['94ed2569-16d5-4f73-85a4-ae36a3b1d4f2', '1b75edd2-b22b-460e-ad0f-9dfae5034d5d'];
const LEILAO_GAS_UNIAO = ['cc9b577d-935f-4621-a6dc-9c1c624beee2'];
export const DESFECHOS_NOTICIAS = {
  'cd5134ce-03d6-43b3-8042-5caee8fb7bc7': OFERTA_PERMANENTE,
  '880901d2-58f6-464f-830b-bb5c21dc4652': OFERTA_PERMANENTE,
  'd62f4630-3b7d-4653-ad0e-16a89e2ca352': OFERTA_PERMANENTE,
  'c3b061c4-ce75-44eb-8190-e612299f762c': LEILAO_GAS_UNIAO,
  '2b174d0e-78b2-4e46-bdfd-68c3cbcde8d1': LEILAO_GAS_UNIAO,
  '999f6a0f-08fb-4735-a6bf-d7ddd7a5fb45': ['5aaebc26-6256-482f-9f6c-b0aa34c0c1f2'],
  '68044762-f966-40ac-9850-7035c337c135': ['8354645e-63dd-4f75-b903-49024759b88f'],
  '38a08042-5e4f-4a53-a34d-b7dd923a7000': ['3e37a9a4-d5bd-4b6c-8dc2-4580c3f9aa51']
};
export const TITULOS_DESFECHO = {
  '94ed2569-16d5-4f73-85a4-ae36a3b1d4f2': '4º Ciclo da Oferta Permanente de Partilha da ANP tem sete blocos no Pré-Sal arrematados',
  '1b75edd2-b22b-460e-ad0f-9dfae5034d5d': 'Oferta Permanente de Concessão (OPC): 6º Ciclo tem maior arrecadação desde o início desse modelo de licitação',
  'cc9b577d-935f-4621-a6dc-9c1c624beee2': 'Leilão do gás da União vende todo o volume e fatura mais que o preço de partida',
  '5aaebc26-6256-482f-9f6c-b0aa34c0c1f2': 'Petrochina, CNOOC e Petrobras vencem 10º Leilão Spot da PPSA',
  '8354645e-63dd-4f75-b903-49024759b88f': 'Prio e ExxonMobil arrematam cargas de petróleo de Búzios em leilão da PPSA',
  '3e37a9a4-d5bd-4b6c-8dc2-4580c3f9aa51': 'Petrobras adia para 1º de novembro o acostamento da P-35 no Estaleiro Inhaúma'
};

/* Títulos com defeito objetivo herdado da fonte: sufixo do site de origem, título truncado, Title Case,
   erro de digitação, concordância, tradução errada. Exibição apenas — o banco não muda. Nenhum fato
   novo: cada título usa só o que o próprio texto diz. */
export const TITULOS_CORRIGIDOS = {
  '53b86eb7-8df1-4e84-b253-7e7a94e3e18b': 'TotalEnergies e Petrobras vencem lotes do 8º Leilão Spot da PPSA',
  '3ee0f3b8-ab1b-4599-b873-b33bd12da165': 'Petrobras e Petrochina arrematam cargas do Campo de Búzios',
  '4826d489-64b4-48e8-995b-8d5b49934147': 'PPSA firma acordo para contratar Petrobras como agente comercializadora do gás natural da União',
  'e0f380a1-ad8d-4b31-8605-c2ec1481d49c': '9º Leilão Spot: PPSA comercializa cargas dos Campos de Búzios e de Bacalhau',
  'd03480b1-bd15-41c8-b1a1-cfed3b2efd07': 'PPSA realiza 12 palestras na ROG.e sobre próximos leilões e o potencial do pré-sal',
  '7029d682-4527-4a35-9d7c-80ac83151f76': 'PPSA define cotas por setor e pagamento mínimo em leilão de gás da União',
  'cb6c41c8-5e96-45b4-a831-ec27ed4d0b57': 'PSV híbrido Starnav Elektra navega de Santa Catarina ao Rio com tripulação formada só por mulheres',
  'b86da403-f5a4-4288-9d5f-563297807490': 'Navio-sonda Noble Faye Kozack, hoje a serviço da Petrobras, vai perfurar até dez poços em Gana',
  '64fe2318-1eb3-41f6-863f-7588bc36a837': 'BP anuncia descoberta no bloco de Tupinambá, na Bacia de Santos',
  '97711bdd-4f26-4989-b32d-06c3126ea25b': 'Tecnologia da Dow é aprovada em teste numa plataforma de petróleo para controle de espuma',
  '38a08042-5e4f-4a53-a34d-b7dd923a7000': 'Estaleiro Inhaúma voltará à ativa na segunda-feira, quando receberá a plataforma P-35 para reparos e modernização',
  '60ccba75-2e2a-409d-a8ad-30cf253845be': 'Abpip apresenta oito propostas ao governo da Bahia para ampliar investimentos em petróleo e gás',
  'e7889128-0a22-42c1-897a-85b18586dcbf': 'Houthis voltam a ameaçar o aeroporto de Riade e instalações da Saudi Aramco',
  'b86c2c55-27a0-4cd7-b918-2c6b552d1bd2': 'Engelink chega ao mercado de óleo e gás para ampliar oferta de equipamentos industriais e investir em treinamento',
  '538800b5-f0ad-4d13-8593-d9e37f6cf119': 'Carlos Mastrangelo aponta disputa por equipamentos com data centers e adoção de novas tecnologias como desafios do mercado de FPSOs',
  '95807cef-9031-40ed-9371-66a026d16b24': 'Após o resultado do leilão da ANP, mercado avalia que Bacia de Campos ainda tem muito a contribuir com a economia brasileira',
  '52a8afe6-51f8-4cc8-837d-83d9d97c19b7': 'Petrobras e QatarEnergy arrematam sete blocos na Bacia do Ceará, na Margem Equatorial',
  'f49ca8fa-7c0d-4493-af3b-cef0e136bf69': 'Bacias do Espírito Santo e de Santos não receberam lances no leilão da ANP',
  '0160c2ee-faa0-401e-a5df-0f11e9700266': 'Firjan comemora interesse pelo pré-sal no leilão da ANP e ressalta que seis blocos arrematados estão em águas fluminenses',
  'ae1a1e7d-8dd1-434b-b267-c7736dabff87': 'Prio vê potencial de tieback para novos blocos na Bacia de Campos adquiridos no leilão da ANP',
  'c046b024-f8f1-4041-bfc5-8202904a71e2': 'Equinor compra o bloco de Rubi e amplia sua presença na Bacia de Santos',
  'b5f34267-0feb-4ac8-aaf8-307588656f0f': 'Petrobras arremata seu segundo bloco no leilão ao adquirir Cruzeiro do Sul, na Bacia de Santos',
  'f5fc867d-1092-4c64-a2d7-76053fb757d5': 'Chinesas CNOOC e Sinopec compram o bloco de Jade, na Bacia de Santos',
  '1a44bf05-e2dd-4bfc-b7cd-d6aac2009f4a': 'Prio começa com forte apetite no leilão e arremata os blocos Magnetita e Hematita, na Bacia de Campos',
  '11e01813-48f2-4ba2-b55a-42c4d0263c35': 'Na abertura da Oferta Permanente, Artur Watt reforça importância das atividades exploratórias no Brasil',
  'd62f4630-3b7d-4653-ad0e-16a89e2ca352': 'Leilões da ANP desta quarta-feira vão revelar o apetite das petroleiras por áreas fora da Margem Equatorial',
  '85976959-7598-4744-a0dc-792dabdff5a8': 'PPSA poderá leiloar o gás argentino de Vaca Muerta que chega ao Brasil por uma rede de gasodutos',
  '7eb34087-17a1-4810-8027-e42670eeaf63': 'OPEP+ alerta para impactos de ataques à infraestrutura de energia e mantém suas metas de produção',
  '298dd607-31df-4093-a8fa-1ee691e74840': 'Cladtek assina contrato no Brasil para testar o conector RapidPipe em dutos offshore',
  '514bac39-ce72-4022-b5e9-c721c4f89e7f': 'Presidente da Petrobras diz que resultados do poço Morpho aumentam valor do Amapá e indicam abertura de uma nova fronteira',
  '49f56514-2eed-4953-aeaa-1501ed04a610': 'Construção de plataformas de GNL ganha força após restrição de oferta do Golfo Pérsico',
  '90af914e-db83-46be-af95-0c3b3f52756d': 'Brava Energia inicia produção de novo poço no campo de Papa-Terra',
  '59991d8d-23ef-4d66-9701-71b857dd4260': 'Petrobras escolhe a CHC Helicópteros entre as melhores fornecedoras e concede contrato de cinco anos para o campo de Búzios',
  '9ee33e60-b303-4146-b563-5f1da687469c': 'Shape Digital avança para nova geração de agentes de IA voltados à engenharia de óleo e gás',
  '10a0a883-99dd-4983-9c3e-3389ff44af39': 'ExxonMobil chega à marca de 1 bilhão de barris produzidos na Guiana',
  'd33c8a3a-8a22-4795-a596-d87fbc84c2e6': 'Camorim vê demanda offshore aquecida e prepara novos investimentos em embarcações',
  '831a1926-e201-43e4-b3ce-2c8bc055b5cf': 'Engeman conquista novos contratos para serviços em duas refinarias e prevê mobilizar 350 pessoas',
  '6a4b8dcb-6e21-4efe-8a28-65f33b3a7e2a': 'Constellation vence prêmio de melhor fornecedora de sondas offshore da Petrobras',
  '89cc4ca9-5627-4034-90ea-bf2c10faa66f': 'Castrol lança tecnologia de monitoramento em tempo real no Brasil de olho no setor offshore',
  '8a47474a-5d5c-42d9-9cc2-9e7bc75ad73e': 'Petrobras vai comercializar o gás do pré-sal que pertence à União, via PPSA',
  '776f75c9-5ecc-4d95-9e75-f2aaa831af49': 'Petrobras reduz custos em obras com FPSOs',
  'eb6d6dd8-a8bf-4013-a97b-a3f920234187': 'Sonda Amaralina Star, da Constellation, vai substituir a sonda da Foresea na Margem Equatorial',
  '96e981cb-8f80-4dfc-9152-392c71bc39b3': 'IA da Shape Digital já evita emissões de gases de efeito estufa em dez FPSOs da MODEC',
  '1f2e05f1-a0f6-45fc-9b6b-c49a9f34e5b5': 'TotalEnergies prevê investir até US$ 17 bilhões por ano de 2027 a 2032'
};
export function tituloCorrigido(id, titulo) {
  return (id && TITULOS_CORRIGIDOS[String(id).toLowerCase()]) || titulo;
}

/* Ficha da unidade (/radar/<slug>) → página de dados ANP (/radar-offshore/unidades/<slug>). Propósitos
   distintos (características/histórico × produção oficial): links nos dois sentidos, sem canonical entre
   elas. Pares conferidos nas duas pontas em 21/12/2026; o inverso é FICHA_PORTAL em
   ownews-radar/worker/paginas.mjs (tests/radar_test.mjs confere que batem). */
export const RADAR_ANP_UNIDADE = {
  'p-71': 'petrobras-71', 'p-74': 'petrobras-74', 'p-76': 'petrobras-76', 'p-77': 'petrobras-77', 'p-78': 'petrobras-78', 'p-79': 'petrobras-79',
  'fpso-almirante-barroso': 'fpso-almirante-barroso', 'fpso-atlanta': 'fpso-atlanta', 'fpso-carioca-mv30': 'fpso-carioca',
  'fpso-guanabara-mv31': 'fpso-guanabara', 'fpso-maria-quiteria': 'fpso-maria-quiteria', 'fpso-sepetiba': 'fpso-sepetiba'
};
